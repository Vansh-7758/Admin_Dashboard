import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { errorResponse, paginatedResponse } from '@/lib/api-response'
import { parsePaginationParams, paginationArgs } from '@/lib/utils'

// GET /api/notifications — List notifications strictly for this admin's gym (or sent by this admin)
export async function GET(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)

    const { page, pageSize } = parsePaginationParams(request.nextUrl.searchParams)
    if (!scope.gymId) {
      return paginatedResponse([], 0, page, pageSize)
    }

    const where = {
      gymId: scope.gymId,
    }

    const [notifications, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        include: {
          sentBy: { select: { id: true, name: true, email: true } },
          recipients: {
            select: {
              id: true,
              userId: true,
              readAt: true,
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        ...paginationArgs(page, pageSize),
      }),
      prisma.notification.count({ where }),
    ])

    return paginatedResponse(notifications, total, page, pageSize)
  } catch (error) {
    console.error('GET /api/notifications error:', error)
    return errorResponse('Failed to fetch notifications', 500)
  }
}
