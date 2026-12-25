import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { sharedAppApi } from '@/lib/shared-api'
import { createMembershipSchema } from '@/lib/validators/membership'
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

    const activeGymId = scope.gymId

    // Best-effort sync of active memberships from Shared backend strictly for THIS gym's recruited clients
    try {
      const clientsWithoutLocalActive = await prisma.user.findMany({
        where: {
          role: 'CLIENT',
          isDeleted: false,
          gymId: activeGymId,
          memberId: { not: null },
          memberships: {
            none: { status: 'ACTIVE', isDeleted: false },
          },
        },
        take: 10,
        select: { id: true, memberId: true },
      })

      if (clientsWithoutLocalActive.length > 0) {
        await Promise.allSettled(
          clientsWithoutLocalActive.map(async (c) => {
            if (!c.memberId) return
            const profile = await sharedAppApi.getMemberProfile(c.memberId, activeGymId)
            if (profile?.activeMembership?.status === 'ACTIVE') {
              const startDate = profile.activeMembership.startDate
                ? new Date(profile.activeMembership.startDate)
                : new Date()
              const endDate = profile.activeMembership.endDate
                ? new Date(profile.activeMembership.endDate)
                : new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000)

              await prisma.membership.create({
                data: {
                  clientId: c.id,
                  planName: profile.activeMembership.planName || 'Membership Plan',
                  amount: profile.activeMembership.amount ?? 0,
                  startDate,
                  endDate,
                  status: 'ACTIVE',
                  notes: 'Synced from Shared Vyayamai platform',
                },
              })
            }
          })
        )
      }
    } catch {
      // Non-fatal: continue serving local memberships
    }

    const status = request.nextUrl.searchParams.get('status') || undefined

    const where = {
      isDeleted: false,
      client: {
        role: 'CLIENT',
        isDeleted: false,
        gymId: activeGymId,
        ...(search && {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
            { memberId: { contains: search, mode: 'insensitive' as const } },
          ],
        }),
      },
      ...(status && { status: status as 'ACTIVE' | 'EXPIRED' | 'FROZEN' }),
    }

    const [memberships, total] = await Promise.all([
      prisma.membership.findMany({
        where,
        include: { client: { select: { id: true, memberId: true, name: true, email: true, avatarUrl: true } } },
        orderBy: { [sortBy === 'startDate' || sortBy === 'endDate' || sortBy === 'amount' ? sortBy : 'createdAt']: sortOrder },
        ...paginationArgs(page, pageSize),
      }),
      prisma.membership.count({ where }),
    ])

    return paginatedResponse(memberships, total, page, pageSize)
  } catch (error) {
    console.error('GET /api/memberships error:', error)
    return errorResponse('Failed to fetch memberships', 500)
  }
}

export async function POST(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) {
      return errorResponse('Please register your gym in Settings before creating memberships.', 400)
    }

    const body = await request.json()
    const parsed = createMembershipSchema.safeParse(body)
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path.join('.')
        if (!fieldErrors[field]) fieldErrors[field] = []
        fieldErrors[field].push(issue.message)
      }
      return errorResponse('Validation failed', 422, fieldErrors)
    }

    const { clientId, planName, amount, startDate, endDate } = parsed.data

    // Check client is associated and active in THIS gym
    const client = await prisma.user.findFirst({
      where: { id: clientId, role: 'CLIENT', isDeleted: false, gymId: scope.gymId },
      select: { id: true, status: true },
    })
    if (!client) return errorResponse('Client is not associated with this gym', 404)
    if (client.status !== 'ACTIVE') {
      return errorResponse('Cannot create membership for an inactive or suspended client', 422)
    }

    const membership = await prisma.$transaction(async (tx) => {
      // Preserve history by expiring previous active memberships for this client
      await tx.membership.updateMany({
        where: { clientId, status: 'ACTIVE', isDeleted: false },
        data: { status: 'EXPIRED' },
      })

      return tx.membership.create({
        data: {
          clientId,
          planName,
          amount,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          status: 'ACTIVE',
        },
        include: { client: { select: { id: true, memberId: true, name: true, email: true } } },
      })
    })

    return successResponse(membership, 'Membership created successfully', 201)
  } catch (error) {
    console.error('POST /api/memberships error:', error)
    return errorResponse('Failed to create membership', 500)
  }
}
