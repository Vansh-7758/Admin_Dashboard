import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { successResponse, errorResponse } from '@/lib/api-response'

// GET /api/dashboard/activity — Real recent audit activity & upcoming renewals scoped strictly to admin's gym
export async function GET(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)

    if (!scope.gymId) {
      return successResponse({
        activities: [],
        upcomingRenewals: [],
      })
    }

    const today = new Date()
    const nextThirtyDays = new Date()
    nextThirtyDays.setDate(today.getDate() + 30)

    const [auditLogs, upcomingRenewals] = await Promise.all([
      prisma.adminAuditLog.findMany({
        where: { gymId: scope.gymId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          action: true,
          entityType: true,
          createdAt: true,
          admin: { select: { name: true } },
        },
      }),
      prisma.membership.findMany({
        where: {
          status: 'ACTIVE',
          isDeleted: false,
          client: { gymId: scope.gymId, isDeleted: false },
          endDate: { gte: today, lte: nextThirtyDays },
        },
        orderBy: { endDate: 'asc' },
        take: 5,
        select: {
          id: true,
          planName: true,
          endDate: true,
          client: { select: { id: true, name: true, email: true, avatarUrl: true } },
        },
      }),
    ])

    return successResponse({
      activities: auditLogs,
      upcomingRenewals,
    })
  } catch (error) {
    console.error('GET /api/dashboard/activity error:', error)
    return errorResponse('Failed to fetch dashboard activity', 500)
  }
}
