import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { updateTrainerSchema } from '@/lib/validators/trainer'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { syncUserProfileFromShared, syncUsersProfilesFromShared } from '@/lib/profile-sync'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
import { successResponse, errorResponse } from '@/lib/api-response'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) return errorResponse('Trainer not found', 404)

    const { id } = await params
    const trainer = await prisma.user.findFirst({
      where: { id, role: 'TRAINER', isDeleted: false, gymId: scope.gymId },
      select: {
        id: true, memberId: true, gymId: true, name: true, email: true, phone: true, specialization: true,
        experience: true, bio: true, status: true, avatarUrl: true, createdAt: true, updatedAt: true,
        trainerAllocations: {
          where: { isActive: true },
          select: {
            id: true, gymId: true, allocatedAt: true,
            client: {
              select: {
                id: true, memberId: true, gymId: true, name: true, email: true,
                phone: true, status: true, avatarUrl: true, heightCm: true, weightKg: true,
                goals: true, dietaryPreference: true,
              },
            },
          },
        },
      },
    })
    if (!trainer) return errorResponse('Trainer not found', 404)

    const syncedTrainer = await syncUserProfileFromShared(trainer, scope.gymId)
    const allocatedClients = syncedTrainer.trainerAllocations
      .map((a) => a.client)
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
    const syncedClients = await syncUsersProfilesFromShared(allocatedClients, scope.gymId)
    const clientById = new Map(syncedClients.map((c) => [c.id, c]))

    return successResponse({
      ...syncedTrainer,
      trainerAllocations: syncedTrainer.trainerAllocations.map((a) => {
        const client = a.client ? clientById.get(a.client.id) ?? a.client : a.client
        return {
          ...a,
          isCrossGym:
            !client?.gymId || !trainer.gymId || client.gymId !== trainer.gymId,
          client,
        }
      }),
    })
  } catch (error) {
    console.error('GET /api/trainers/[id] error:', error)
    return errorResponse('Failed to fetch trainer', 500)
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) return errorResponse('Trainer not found', 404)

    const { id } = await params
    const body = await request.json()
    const parsed = updateTrainerSchema.safeParse(body)
    if (!parsed.success) return errorResponse('Validation failed', 422)

    const existing = await prisma.user.findFirst({ where: { id, role: 'TRAINER', isDeleted: false, gymId: scope.gymId } })
    if (!existing) return errorResponse('Trainer not found', 404)

    const trainer = await prisma.user.update({
      where: { id },
      data: {
        ...parsed.data,
        avatarUrl: parsed.data.avatarUrl === '' ? null : parsed.data.avatarUrl,
      },
      select: {
        id: true, memberId: true, name: true, email: true, phone: true,
        specialization: true, experience: true, bio: true, avatarUrl: true, status: true,
      },
    })
    return successResponse(trainer, 'Trainer updated successfully')
  } catch (error) {
    console.error('PUT /api/trainers/[id] error:', error)
    return errorResponse('Failed to update trainer', 500)
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) return errorResponse('Trainer not found', 404)

    const { id } = await params
    const existing = await prisma.user.findFirst({
      where: { id, role: 'TRAINER', isDeleted: false, gymId: scope.gymId },
      select: { id: true, memberId: true, gymId: true },
    })
    if (!existing) return errorResponse('Trainer not found', 404)

    // Remove gym association in the shared Trainer/Client app without deleting the global account
    if (existing.memberId) {
      await sharedAppApi.disassociateMember(existing.memberId, 'TRAINER', scope.adminId, scope.gymId)
    }

    const now = new Date()
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: { isDeleted: true, deletedAt: now, status: 'INACTIVE' },
      })
      await tx.trainerAllocation.updateMany({
        where: { trainerId: id, isActive: true },
        data: { isActive: false, unallocatedAt: now },
      })
    })

    await recordAdminAuditLog({
      adminId: scope.adminId,
      gymId: scope.gymId,
      action: 'TRAINER_DISASSOCIATED',
      entityType: 'user',
      entityId: id,
      details: { memberId: existing.memberId },
      ipAddress: getRequestIp(request.headers),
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
