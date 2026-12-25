import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { successResponse, errorResponse } from '@/lib/api-response'

// GET /api/attendance — List recent check-in/out records strictly for this admin's gym
export async function GET(req: NextRequest) {
  try {
    const scope = await getAdminScope(req.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) {
      return successResponse({ records: [], totalToday: 0 })
    }

    const { searchParams } = new URL(req.url)
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '20', 10) || 20, 1), 100)

    const [records, totalToday] = await Promise.all([
      prisma.attendance.findMany({
        where: { user: { gymId: scope.gymId } },
        take: limit,
        orderBy: { checkInAt: 'desc' },
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true, role: true },
          },
        },
      }),
      prisma.attendance.count({
        where: {
          user: { gymId: scope.gymId },
          checkInAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
      }),
    ])

    return successResponse({ records, totalToday })
  } catch (error) {
    console.error('GET /api/attendance error:', error)
    return errorResponse('Failed to fetch attendance records', 500)
  }
}

// POST /api/attendance — Record member check-in strictly within this admin's gym
export async function POST(req: NextRequest) {
  try {
    const scope = await getAdminScope(req.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) {
      return errorResponse('Please register your gym in Settings before recording attendance.', 400)
    }

    const body = await req.json()
    const { userId, deviceType, notes } = body

    if (!userId) {
      return errorResponse('User ID is required for check-in', 400)
    }

    const user = await prisma.user.findFirst({
      where: { id: userId, gymId: scope.gymId, isDeleted: false },
    })
    if (!user) {
      return errorResponse('User not found in your gym', 404)
    }

    const record = await prisma.attendance.create({
      data: {
        userId,
        deviceType: deviceType || 'QR_SCANNER',
        notes: notes || 'Check-in recorded via Admin Portal',
      },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    })

    return successResponse(record, 'Check-in recorded successfully', 201)
  } catch (error) {
    console.error('POST /api/attendance error:', error)
    return errorResponse('Failed to record check-in', 500)
  }
}
