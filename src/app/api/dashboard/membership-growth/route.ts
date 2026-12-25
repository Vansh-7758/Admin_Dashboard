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

    const clients = await prisma.user.findMany({
      where: {
        role: 'CLIENT',
        isDeleted: false,
        gymId: scope.gymId,
        createdAt: { gte: sixMonthsAgo },
      },
      select: { createdAt: true },
      orderBy: { createdAt: 'asc' },
    })

    clients.forEach((c) => {
      const monthName = months[c.createdAt.getMonth()]
      if (dataMap[monthName] !== undefined) {
        dataMap[monthName] += 1
      }
    })

    return successResponse(Object.entries(dataMap).map(([name, value]) => ({ name, value })))
  } catch (error) {
    console.error('GET /api/dashboard/membership-growth error:', error)
    return errorResponse('Failed to fetch membership growth data', 500)
  }
}
