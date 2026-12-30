import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { recruitTrainerSchema } from '@/lib/validators/trainer'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { syncUsersProfilesFromShared } from '@/lib/profile-sync'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
import { successResponse, errorResponse, paginatedResponse } from '@/lib/api-response'
import { parsePaginationParams, paginationArgs } from '@/lib/utils'

export async function GET(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)

    const { page, pageSize, search, sortBy, sortOrder } = parsePaginationParams(request.nextUrl.searchParams)
    if (!scope.gymId) {
      return paginatedResponse([], 0, page, pageSize)
    }

    const where = {
      role: 'TRAINER' as const,
      isDeleted: false,
      gymId: scope.gymId,
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' as const } },
          { email: { contains: search, mode: 'insensitive' as const } },
          { memberId: { contains: search, mode: 'insensitive' as const } },
          { specialization: { contains: search, mode: 'insensitive' as const } },
        ],
      }),
    }

    const [trainers, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true, memberId: true, gymId: true, name: true, email: true, phone: true, specialization: true,
          experience: true, bio: true, status: true, avatarUrl: true, createdAt: true,
          _count: { select: { trainerAllocations: { where: { isActive: true } } } },
        },
        orderBy: { [sortBy === 'name' || sortBy === 'experience' ? sortBy : 'createdAt']: sortOrder },
        ...paginationArgs(page, pageSize),
      }),
      prisma.user.count({ where }),
    ])

    const syncedTrainers = await syncUsersProfilesFromShared(trainers, scope.gymId)

    return paginatedResponse(syncedTrainers, total, page, pageSize)
  } catch (error) {
    console.error('GET /api/trainers error:', error)
    return errorResponse('Failed to fetch trainers', 500)
  }
}

export async function POST(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) {
      return errorResponse('Please register your gym in Settings before recruiting trainers.', 400)
    }
    const session = scope.session
    const activeGymId = scope.gymId

    const body = await request.json()
    const parsed = recruitTrainerSchema.safeParse(body)
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path.join('.')
        if (!fieldErrors[field]) fieldErrors[field] = []
        fieldErrors[field].push(issue.message)
      }
      return errorResponse('Validation failed', 422, fieldErrors)
    }

    const { memberId } = parsed.data

    // Prevent duplicate recruitment in this gym
    const existingActive = await prisma.user.findFirst({
      where: { memberId, isDeleted: false },
    })
    if (existingActive) {
      return errorResponse(
        existingActive.gymId === activeGymId
          ? 'This trainer is already recruited in your gym.'
          : 'This trainer is already associated with another gym.',
        409
      )
    }

    // Validate & associate via authoritative shared Trainer/Client backend
    const profile = await sharedAppApi.recruitMember(memberId, 'TRAINER', session.userId, activeGymId)

    // Associate or re-activate local gym projection without creating a duplicate global account
    const existingRecord = await prisma.user.findFirst({
      where: { OR: [{ memberId: profile.memberId }, { email: profile.email }] },
    })

    const resolvedGymId = activeGymId

    const trainer = existingRecord
      ? await prisma.user.update({
          where: { id: existingRecord.id },
          data: {
            memberId: profile.memberId,
            gymId: resolvedGymId,
            name: profile.name,
            email: profile.email,
            phone: profile.phone ?? null,
            specialization: profile.specialization ?? null,
            experience: profile.experience ?? null,
            bio: profile.bio ?? null,
            avatarUrl: profile.avatarUrl ?? null,
            role: 'TRAINER',
            status: 'ACTIVE',
            isDeleted: false,
            deletedAt: null,
          },
          select: {
            id: true, memberId: true, gymId: true, name: true, email: true, phone: true,
            specialization: true, experience: true, bio: true, avatarUrl: true, status: true, createdAt: true,
          },
        })
      : await prisma.user.create({
          data: {
            memberId: profile.memberId,
            gymId: resolvedGymId,
            name: profile.name,
            email: profile.email,
            passwordHash: '!SHARED_AUTH_MANAGED!',
            phone: profile.phone ?? null,
            specialization: profile.specialization ?? null,
            experience: profile.experience ?? null,
            bio: profile.bio ?? null,
            avatarUrl: profile.avatarUrl ?? null,
            role: 'TRAINER',
            status: 'ACTIVE',
          },
          select: {
            id: true, memberId: true, gymId: true, name: true, email: true, phone: true,
            specialization: true, experience: true, bio: true, avatarUrl: true, status: true, createdAt: true,
          },
        })

    await recordAdminAuditLog({
      adminId: session.userId,
      gymId: resolvedGymId,
      action: 'TRAINER_RECRUITED',
      entityType: 'user',
      entityId: trainer.id,
      details: { memberId: profile.memberId, email: profile.email },
      ipAddress: getRequestIp(request.headers),
    })

    return successResponse(trainer, 'Trainer recruited successfully', 201)
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('POST /api/trainers error:', error)
    return errorResponse('Failed to recruit trainer', 500)
  }
}
