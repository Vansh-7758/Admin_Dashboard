import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { successResponse, errorResponse } from '@/lib/api-response'

// GET /api/allocations — Get all active trainer-client allocations in this gym
export async function GET(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const allocations = await prisma.trainerAllocation.findMany({
      where: {
        isActive: true,
        trainer: { role: 'TRAINER', isDeleted: false },
        client: { role: 'CLIENT', isDeleted: false },
      },
      include: {
        trainer: { select: { id: true, memberId: true, name: true, email: true, specialization: true, avatarUrl: true } },
        client: { select: { id: true, memberId: true, name: true, email: true, status: true, avatarUrl: true } },
      },
      orderBy: { allocatedAt: 'desc' },
    })
    return successResponse(allocations)
  } catch (error) {
    console.error('GET /api/allocations error:', error)
    return errorResponse('Failed to fetch allocations', 500)
  }
}

// POST /api/allocations — Assign or reassign a trainer to a client (preserving history & syncing to Shared app)
export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { trainerId, clientId } = await request.json()
    if (!trainerId || !clientId) {
      return errorResponse('trainerId and clientId are required', 422)
    }
    if (trainerId === clientId) {
      return errorResponse('Cannot assign a user to themselves', 422)
    }

    const now = new Date()
    const [trainer, client] = await Promise.all([
      prisma.user.findFirst({
        where: { id: trainerId, role: 'TRAINER', isDeleted: false },
        select: { id: true, memberId: true, status: true },
      }),
      prisma.user.findFirst({
        where: { id: clientId, role: 'CLIENT', isDeleted: false },
        select: {
          id: true,
          memberId: true,
          status: true,
          memberships: {
            where: {
              status: 'ACTIVE',
              isDeleted: false,
              endDate: { gte: now },
            },
            take: 1,
            select: { id: true },
          },
        },
      }),
    ])

    if (!trainer) return errorResponse('Selected trainer is not associated with this gym', 404)
    if (!client) return errorResponse('Selected client is not associated with this gym', 404)
    if (trainer.status !== 'ACTIVE') return errorResponse('Selected trainer is not active', 422)
    if (client.status !== 'ACTIVE') return errorResponse('Selected client is not active', 422)

    const hasLocalActiveMembership = client.memberships.length > 0

    // Sync with Shared Vyayamai backend when both users have permanent Member IDs
    // (Shared backend also authoritatively validates active membership)
    if (trainer.memberId && client.memberId) {
      await sharedAppApi.assignTrainer(trainer.memberId, client.memberId)
    } else if (!hasLocalActiveMembership) {
      return errorResponse(
        'Cannot assign a trainer until the client has an active membership.',
        422
      )
    }

    const allocation = await prisma.$transaction(async (tx) => {
      // Deactivate previous active allocation(s) for this client without overwriting timestamps
      await tx.trainerAllocation.updateMany({
        where: { clientId, isActive: true },
        data: { isActive: false },
      })

      // Create a new historical allocation record
      return tx.trainerAllocation.create({
        data: { trainerId, clientId, isActive: true },
        include: {
          trainer: { select: { id: true, memberId: true, name: true } },
          client: { select: { id: true, memberId: true, name: true } },
        },
      })
    })

    return successResponse(allocation, 'Trainer assigned successfully', 201)
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('POST /api/allocations error:', error)
    return errorResponse('Failed to assign trainer', 500)
  }
}

// DELETE /api/allocations — Deactivate active allocation while preserving history & syncing to Shared app
export async function DELETE(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { searchParams } = request.nextUrl
    const id = searchParams.get('id')
    if (!id) return errorResponse('Allocation ID is required', 422)

    const existing = await prisma.trainerAllocation.findUnique({
      where: { id },
      include: {
        trainer: { select: { memberId: true } },
        client: { select: { memberId: true } },
      },
    })
    if (!existing) return errorResponse('Allocation not found', 404)

    if (existing.trainer.memberId && existing.client.memberId) {
      await sharedAppApi.unassignTrainer(
        existing.trainer.memberId,
        existing.client.memberId
      )
    }

    await prisma.trainerAllocation.update({ where: { id }, data: { isActive: false } })
    return successResponse(null, 'Allocation removed successfully')
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('DELETE /api/allocations error:', error)
    return errorResponse('Failed to remove allocation', 500)
  }
}
