import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { successResponse, errorResponse } from '@/lib/api-response'

export async function GET(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)

    const today = new Date()
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const dataMap: Record<string, number> = {}
    for (let i = 0; i < 6; i++) {
      const d = new Date()
      d.setMonth(today.getMonth() - (5 - i))
      dataMap[months[d.getMonth()]] = 0
    }

    if (!scope.gymId) {
      return successResponse(Object.entries(dataMap).map(([name, value]) => ({ name, value })))
    }

    const sixMonthsAgo = new Date()
    sixMonthsAgo.setMonth(today.getMonth() - 5)
    sixMonthsAgo.setDate(1)

    const memberships = await prisma.membership.findMany({
      where: {
        isDeleted: false,
        client: { gymId: scope.gymId },
        startDate: { gte: sixMonthsAgo },
      },
      select: { amount: true, startDate: true },
      orderBy: { startDate: 'asc' },
    })

    memberships.forEach((m) => {
      const monthName = months[m.startDate.getMonth()]
      if (dataMap[monthName] !== undefined) {
        dataMap[monthName] += m.amount
      }
    })

    return successResponse(
      Object.entries(dataMap).map(([name, value]) => ({ name, value: Math.round(value) }))
    )
  } catch (error) {
    console.error('GET /api/dashboard/revenue-trend error:', error)
    return errorResponse('Failed to fetch revenue trend data', 500)
  }
}
