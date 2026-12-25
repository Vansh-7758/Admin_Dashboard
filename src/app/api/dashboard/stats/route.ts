import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { successResponse, errorResponse } from '@/lib/api-response'

export async function GET(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)

    // Newly registered admin with no gym yet strictly receives all zeros
    if (!scope.gymId) {
      return successResponse({
        totalMembers: 0,
        activeMembers: 0,
        activeMemberships: 0,
        expiredMemberships: 0,
        upcomingRenewals: 0,
        totalTrainers: 0,
        monthlyRevenue: 0,
        newMembersThisMonth: 0,
      })
    }

    const gymId = scope.gymId
    const today = new Date()
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(today.getDate() - 30)

    const nextThirtyDays = new Date()
    nextThirtyDays.setDate(today.getDate() + 30)

    const [
      totalMembers,
      totalTrainers,
      activeMemberships,
      expiredMemberships,
      upcomingRenewals,
      newMembersThisMonth,
      revenueSum,
    ] = await Promise.all([
      prisma.user.count({
        where: { role: 'CLIENT', isDeleted: false, gymId },
      }),
      prisma.user.count({
        where: { role: 'TRAINER', isDeleted: false, gymId },
      }),
      prisma.membership.count({
        where: { status: 'ACTIVE', isDeleted: false, client: { gymId, isDeleted: false } },
      }),
      prisma.membership.count({
        where: { status: 'EXPIRED', isDeleted: false, client: { gymId, isDeleted: false } },
      }),
      prisma.membership.count({
        where: {
          status: 'ACTIVE',
          isDeleted: false,
          client: { gymId, isDeleted: false },
          endDate: { gte: today, lte: nextThirtyDays },
        },
      }),
      prisma.user.count({
        where: {
          role: 'CLIENT',
          isDeleted: false,
          gymId,
          createdAt: { gte: thirtyDaysAgo },
        },
      }),
      prisma.membership.aggregate({
        _sum: { amount: true },
        where: {
          isDeleted: false,
          client: { gymId },
          startDate: { gte: thirtyDaysAgo },
        },
      }),
    ])

    const monthlyRevenue = revenueSum._sum.amount || 0

    return successResponse({
      totalMembers,
      activeMembers: activeMemberships,
      activeMemberships,
      expiredMemberships,
      upcomingRenewals,
      totalTrainers,
      monthlyRevenue,
      newMembersThisMonth,
    })
  } catch (error) {
    console.error('GET /api/dashboard/stats error:', error)
    return errorResponse('Failed to fetch dashboard stats', 500)
  }
}
