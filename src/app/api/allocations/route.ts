import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth'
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

// POST /api/allocations — Assign or reassign a trainer to a client (preserving history)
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

    const [trainer, client] = await Promise.all([
      prisma.user.findFirst({
        where: { id: trainerId, role: 'TRAINER', isDeleted: false },
        select: { id: true, status: true },
      }),
      prisma.user.findFirst({
        where: { id: clientId, role: 'CLIENT', isDeleted: false },
        select: { id: true, status: true },
      }),
    ])

    if (!trainer) return errorResponse('Selected trainer is not associated with this gym', 404)
    if (!client) return errorResponse('Selected client is not associated with this gym', 404)
    if (trainer.status !== 'ACTIVE') return errorResponse('Selected trainer is not active', 422)
    if (client.status !== 'ACTIVE') return errorResponse('Selected client is not active', 422)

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
    console.error('POST /api/allocations error:', error)
    return errorResponse('Failed to assign trainer', 500)
  }
}

// DELETE /api/allocations — Deactivate active allocation while preserving history
export async function DELETE(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { searchParams } = request.nextUrl
    const id = searchParams.get('id')
    if (!id) return errorResponse('Allocation ID is required', 422)

    const existing = await prisma.trainerAllocation.findUnique({ where: { id } })
    if (!existing) return errorResponse('Allocation not found', 404)

    await prisma.trainerAllocation.update({ where: { id }, data: { isActive: false } })
    return successResponse(null, 'Allocation removed successfully')
  } catch (error) {
    console.error('DELETE /api/allocations error:', error)
    return errorResponse('Failed to remove allocation', 500)
  }
}
