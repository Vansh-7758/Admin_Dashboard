import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { recruitMemberSchema } from '@/lib/validators/member'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { syncUsersProfilesFromShared } from '@/lib/profile-sync'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
import { successResponse, errorResponse, paginatedResponse } from '@/lib/api-response'
import { parsePaginationParams, paginationArgs } from '@/lib/utils'

// GET /api/members — List all clients associated with this gym
export async function GET(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)

    const { page, pageSize, search, sortBy, sortOrder } = parsePaginationParams(
      request.nextUrl.searchParams
    )
    if (!scope.gymId) {
      return paginatedResponse([], 0, page, pageSize)
    }

    const status = request.nextUrl.searchParams.get('status') || undefined

    const where = {
      role: 'CLIENT' as const,
      isDeleted: false,
      gymId: scope.gymId,
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' as const } },
          { email: { contains: search, mode: 'insensitive' as const } },
          { memberId: { contains: search, mode: 'insensitive' as const } },
          { phone: { contains: search, mode: 'insensitive' as const } },
        ],
      }),
      ...(status && { status: status as 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' }),
    }

    const [members, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true, memberId: true, gymId: true, name: true, email: true, phone: true, gender: true,
          dateOfBirth: true, address: true, role: true, heightCm: true, weightKg: true,
          goals: true, dietaryPreference: true,
          status: true, avatarUrl: true, createdAt: true, updatedAt: true,
          memberships: {
            where: { isDeleted: false },
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { id: true, planName: true, status: true, startDate: true, endDate: true },
          },
          clientAllocations: {
            where: { isActive: true },
            take: 1,
            select: {
              gymId: true,
              trainer: {
                select: {
                  id: true, memberId: true, gymId: true, name: true,
                  avatarUrl: true, specialization: true, experience: true,
                },
              },
            },
          },
        },
        orderBy: { [sortBy === 'name' || sortBy === 'email' || sortBy === 'createdAt' ? sortBy : 'createdAt']: sortOrder },
        ...paginationArgs(page, pageSize),
      }),
      prisma.user.count({ where }),
    ])

    const syncedMembers = await syncUsersProfilesFromShared(members, scope.gymId)

    return paginatedResponse(syncedMembers, total, page, pageSize)
  } catch (error) {
    console.error('GET /api/members error:', error)
    return errorResponse('Failed to fetch members', 500)
  }
}

// POST /api/members — Recruit an existing client by permanent Member ID
export async function POST(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) {
      return errorResponse('Please register your gym in Settings before recruiting members.', 400)
    }
    const session = scope.session
    const activeGymId = scope.gymId

    const body = await request.json()
    const parsed = recruitMemberSchema.safeParse(body)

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
          ? 'This client is already recruited in your gym.'
          : 'This client is already associated with another gym.',
        409
      )
    }

    // Validate & associate via authoritative shared Trainer/Client backend
    const profile = await sharedAppApi.recruitMember(memberId, 'CLIENT', session.userId, activeGymId)

    // Associate or re-activate local gym projection without creating an active/paid membership
    const existingRecord = await prisma.user.findFirst({
      where: { OR: [{ memberId: profile.memberId }, { email: profile.email }] },
    })

    const resolvedGymId = activeGymId

    const member = existingRecord
      ? await prisma.user.update({
          where: { id: existingRecord.id },
          data: {
            memberId: profile.memberId,
            gymId: resolvedGymId,
            name: profile.name,
            email: profile.email,
            phone: profile.phone ?? null,
            gender: profile.gender ?? null,
            dateOfBirth: profile.dateOfBirth ? new Date(profile.dateOfBirth) : null,
            address: profile.address ?? null,
            heightCm: profile.heightCm ?? null,
            weightKg: profile.weightKg ?? null,
            goals: profile.goals ?? null,
            dietaryPreference: profile.dietaryPreference ?? null,
            avatarUrl: profile.avatarUrl ?? null,
            role: 'CLIENT',
            status: 'ACTIVE',
            isDeleted: false,
            deletedAt: null,
            ...(existingRecord.isDeleted && { createdAt: new Date() }),
          },
          select: {
            id: true, memberId: true, gymId: true, name: true, email: true, phone: true, gender: true,
            dateOfBirth: true, address: true, role: true, heightCm: true, weightKg: true,
            goals: true, dietaryPreference: true, avatarUrl: true,
            status: true, createdAt: true,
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
            gender: profile.gender ?? null,
            dateOfBirth: profile.dateOfBirth ? new Date(profile.dateOfBirth) : undefined,
            address: profile.address ?? null,
            heightCm: profile.heightCm ?? null,
            weightKg: profile.weightKg ?? null,
            goals: profile.goals ?? null,
            dietaryPreference: profile.dietaryPreference ?? null,
            avatarUrl: profile.avatarUrl ?? null,
            role: 'CLIENT',
            status: 'ACTIVE',
          },
          select: {
            id: true, memberId: true, gymId: true, name: true, email: true, phone: true, gender: true,
            dateOfBirth: true, address: true, role: true, heightCm: true, weightKg: true,
            goals: true, dietaryPreference: true, avatarUrl: true,
            status: true, createdAt: true,
          },
        })

    await recordAdminAuditLog({
      adminId: session.userId,
      gymId: resolvedGymId,
      action: 'MEMBER_RECRUITED',
      entityType: 'user',
      entityId: member.id,
      details: { memberId: profile.memberId, email: profile.email },
      ipAddress: getRequestIp(request.headers),
    })

    // Sync active membership if returned by the Shared backend
    if (profile.activeMembership?.status === 'ACTIVE') {
      const existingActiveMembership = await prisma.membership.findFirst({
        where: { clientId: member.id, status: 'ACTIVE', isDeleted: false },
        select: { id: true },
      })
      if (!existingActiveMembership) {
        const startDate = profile.activeMembership.startDate
          ? new Date(profile.activeMembership.startDate)
          : new Date()
        const endDate = profile.activeMembership.endDate
          ? new Date(profile.activeMembership.endDate)
          : new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000)

        await prisma.membership.create({
          data: {
            clientId: member.id,
            planName: profile.activeMembership.planName || 'Membership Plan',
            amount: profile.activeMembership.amount ?? 0,
            startDate,
            endDate,
            status: 'ACTIVE',
            notes: 'Synced from Shared Vyayamai platform',
          },
        })
      }
    }

    return successResponse(member, 'Client recruited successfully', 201)
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('POST /api/members error:', error)
    return errorResponse('Failed to recruit client', 500)
  }
}
