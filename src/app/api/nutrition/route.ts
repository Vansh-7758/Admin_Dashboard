import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { createNutritionLogSchema } from '@/lib/validators/nutrition'
import { successResponse, errorResponse, paginatedResponse } from '@/lib/api-response'
import { parsePaginationParams, paginationArgs } from '@/lib/utils'

export async function GET(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)

    const { page, pageSize } = parsePaginationParams(request.nextUrl.searchParams)
    if (!scope.gymId) {
      return paginatedResponse([], 0, page, pageSize)
    }

    const clientId = request.nextUrl.searchParams.get('clientId') || undefined

    const where = {
      client: { gymId: scope.gymId, isDeleted: false },
      ...(clientId && { clientId }),
    }

    const [logs, total] = await Promise.all([
      prisma.dailyNutrition.findMany({
        where,
        include: { client: { select: { id: true, name: true, email: true, avatarUrl: true } } },
        orderBy: { loggedAt: 'desc' },
        ...paginationArgs(page, pageSize),
      }),
      prisma.dailyNutrition.count({ where }),
    ])

    return paginatedResponse(logs, total, page, pageSize)
  } catch (error) {
    console.error('GET /api/nutrition error:', error)
    return errorResponse('Failed to fetch nutrition logs', 500)
  }
}

export async function POST(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) {
      return errorResponse('Please register your gym in Settings before logging nutrition.', 400)
    }

    const body = await request.json()
    const parsed = createNutritionLogSchema.safeParse(body)
    if (!parsed.success) return errorResponse('Validation failed', 422)

    const client = await prisma.user.findFirst({
      where: { id: parsed.data.clientId, role: 'CLIENT', isDeleted: false, gymId: scope.gymId },
      select: { id: true },
    })
    if (!client) return errorResponse('Client not found in your gym', 404)

    const log = await prisma.dailyNutrition.create({
      data: parsed.data,
      include: { client: { select: { id: true, name: true, email: true } } },
    })

    return successResponse(log, 'Nutrition log created', 201)
  } catch (error) {
    console.error('POST /api/nutrition error:', error)
    return errorResponse('Failed to create nutrition log', 500)
  }
}
