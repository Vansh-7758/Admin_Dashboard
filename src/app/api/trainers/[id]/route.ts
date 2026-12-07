import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth'
import { updateTrainerSchema } from '@/lib/validators/trainer'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { successResponse, errorResponse } from '@/lib/api-response'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { id } = await params
    const trainer = await prisma.user.findFirst({
      where: { id, role: 'TRAINER', isDeleted: false },
      select: {
        id: true, memberId: true, name: true, email: true, phone: true, specialization: true,
        experience: true, status: true, avatarUrl: true, createdAt: true, updatedAt: true,
        trainerAllocations: {
          where: { isActive: true },
          select: {
            id: true, allocatedAt: true,
            client: { select: { id: true, memberId: true, name: true, email: true, status: true, avatarUrl: true } },
          },
        },
      },
    })
    if (!trainer) return errorResponse('Trainer not found', 404)
    return successResponse(trainer)
  } catch (error) {
    console.error('GET /api/trainers/[id] error:', error)
    return errorResponse('Failed to fetch trainer', 500)
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { id } = await params
    const body = await request.json()
    const parsed = updateTrainerSchema.safeParse(body)
    if (!parsed.success) return errorResponse('Validation failed', 422)

    const existing = await prisma.user.findFirst({ where: { id, role: 'TRAINER', isDeleted: false } })
    if (!existing) return errorResponse('Trainer not found', 404)

    const trainer = await prisma.user.update({
      where: { id },
      data: parsed.data,
      select: { id: true, memberId: true, name: true, email: true, phone: true, specialization: true, experience: true, status: true },
    })
    return successResponse(trainer, 'Trainer updated successfully')
  } catch (error) {
    console.error('PUT /api/trainers/[id] error:', error)
    return errorResponse('Failed to update trainer', 500)
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { id } = await params
    const existing = await prisma.user.findFirst({
      where: { id, role: 'TRAINER', isDeleted: false },
      select: { id: true, memberId: true },
    })
    if (!existing) return errorResponse('Trainer not found', 404)

    // Remove gym association in the shared Trainer/Client app without deleting the global account
    if (existing.memberId) {
      await sharedAppApi.disassociateMember(existing.memberId, 'TRAINER')
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
      })
      await tx.trainerAllocation.updateMany({
        where: { trainerId: id, isActive: true },
        data: { isActive: false },
      })
    })

    return successResponse(null, 'Trainer removed from gym successfully')
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('DELETE /api/trainers/[id] error:', error)
    return errorResponse('Failed to remove trainer from gym', 500)
  }
}
