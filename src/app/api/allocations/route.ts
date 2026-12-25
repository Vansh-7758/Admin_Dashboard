import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { resolveActiveGymId } from '@/lib/gym-credentials'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
import { successResponse, errorResponse } from '@/lib/api-response'

// GET /api/allocations — Get active trainer-client allocations (or history with ?includeHistory=true)
export async function GET(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const includeHistory = request.nextUrl.searchParams.get('includeHistory') === 'true'
    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { gymId: true },
    })
    const activeGymId = await resolveActiveGymId(admin?.gymId)

    const allocations = await prisma.trainerAllocation.findMany({
      where: {
        ...(includeHistory ? {} : { isActive: true }),
        ...(activeGymId ? { OR: [{ gymId: activeGymId }, { gymId: null }] } : {}),
        trainer: { role: 'TRAINER', ...(includeHistory ? {} : { isDeleted: false }) },
        client: { role: 'CLIENT', ...(includeHistory ? {} : { isDeleted: false }) },
      },
      include: {
        trainer: { select: { id: true, memberId: true, gymId: true, name: true, email: true, specialization: true, avatarUrl: true } },
        client: { select: { id: true, memberId: true, gymId: true, name: true, email: true, status: true, avatarUrl: true } },
      },
      orderBy: includeHistory
        ? [{ isActive: 'desc' }, { allocatedAt: 'desc' }]
        : { allocatedAt: 'desc' },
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

    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { gymId: true },
    })
    const activeGymId = await resolveActiveGymId(admin?.gymId)

    const now = new Date()
    const [trainer, client] = await Promise.all([
      prisma.user.findFirst({
        where: { id: trainerId, role: 'TRAINER', isDeleted: false },
        select: { id: true, memberId: true, gymId: true, role: true, status: true },
      }),
      prisma.user.findFirst({
        where: { id: clientId, role: 'CLIENT', isDeleted: false },
        select: {
          id: true,
          memberId: true,
          gymId: true,
          role: true,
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
    if (trainer.role !== 'TRAINER' || client.role !== 'CLIENT') {
      return errorResponse('Invalid role pairing: must assign a TRAINER to a CLIENT', 422)
    }
    if (trainer.status !== 'ACTIVE') return errorResponse('Selected trainer is not active', 422)
    if (client.status !== 'ACTIVE') return errorResponse('Selected client is not active', 422)

    const effectiveTrainerGymId = trainer.gymId || activeGymId
    const effectiveClientGymId = client.gymId || activeGymId
    if (!effectiveTrainerGymId || !effectiveClientGymId) {
      return errorResponse(
        'Both trainer and client must belong to a registered gym before allocation.',
        422
      )
    }
    if (effectiveTrainerGymId !== effectiveClientGymId) {
      return errorResponse(
        'Cross-gym allocation is not allowed. Trainer and client must belong to the same gym.',
        403
      )
    }
    if (activeGymId && effectiveClientGymId !== activeGymId) {
      return errorResponse('You can only allocate trainers and clients belonging to your gym.', 403)
    }

    const hasLocalActiveMembership = client.memberships.length > 0

    // Sync with Shared Vyayamai backend via authenticated /api/integration/allocations/assign
    if (trainer.memberId && client.memberId) {
      await sharedAppApi.assignTrainer(trainer.memberId, client.memberId, session.userId)
    } else if (activeGymId) {
      return errorResponse(
        'Both trainer and client must have a permanent Member ID synced with Vyayamai before assignment.',
        422
      )
    } else if (!hasLocalActiveMembership) {
      return errorResponse(
        'Cannot assign a trainer until the client has an active membership.',
        422
      )
    }

    const allocation = await prisma.$transaction(async (tx) => {
      // Backfill gymId on legacy users if missing
      if (!trainer.gymId && effectiveTrainerGymId) {
        await tx.user.update({ where: { id: trainerId }, data: { gymId: effectiveTrainerGymId } })
      }
      if (!client.gymId && effectiveClientGymId) {
        await tx.user.update({ where: { id: clientId }, data: { gymId: effectiveClientGymId } })
      }

      // Deactivate previous active allocation(s) for this client and stamp unallocated_at
      await tx.trainerAllocation.updateMany({
        where: { clientId, isActive: true },
        data: { isActive: false, unallocatedAt: now },
      })

      // Create a new active allocation record with gym_id
      return tx.trainerAllocation.create({
        data: {
          trainerId,
          clientId,
          gymId: effectiveClientGymId,
          isActive: true,
        },
        include: {
          trainer: { select: { id: true, memberId: true, gymId: true, name: true } },
          client: { select: { id: true, memberId: true, gymId: true, name: true } },
        },
      })
    })

    await recordAdminAuditLog({
      adminId: session.userId,
      gymId: effectiveClientGymId,
      action: 'ALLOCATION_ASSIGNED',
      entityType: 'trainer_allocation',
      entityId: allocation.id,
      details: {
        trainerId,
        trainerMemberId: trainer.memberId,
        clientId,
        clientMemberId: client.memberId,
      },
      ipAddress: getRequestIp(request.headers),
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
        trainer: { select: { id: true, memberId: true, gymId: true } },
        client: { select: { id: true, memberId: true, gymId: true } },
      },
    })
    if (!existing) return errorResponse('Allocation not found', 404)
    if (!existing.isActive) return errorResponse('Allocation is already inactive', 409)

    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { gymId: true },
    })
    const activeGymId = await resolveActiveGymId(admin?.gymId)
    if (existing.gymId && activeGymId && existing.gymId !== activeGymId) {
      return errorResponse('Unauthorized to modify allocations from another gym', 403)
    }

    if (existing.trainer.memberId && existing.client.memberId) {
      await sharedAppApi.unassignTrainer(
        existing.trainer.memberId,
        existing.client.memberId,
        session.userId
      )
    }

    const unallocatedAt = new Date()
    await prisma.trainerAllocation.update({
      where: { id },
      data: { isActive: false, unallocatedAt },
    })

    await recordAdminAuditLog({
      adminId: session.userId,
      gymId: existing.gymId || activeGymId,
      action: 'ALLOCATION_UNASSIGNED',
      entityType: 'trainer_allocation',
      entityId: id,
      details: {
        trainerId: existing.trainerId,
        trainerMemberId: existing.trainer.memberId,
        clientId: existing.clientId,
        clientMemberId: existing.client.memberId,
        unallocatedAt: unallocatedAt.toISOString(),
      },
      ipAddress: getRequestIp(request.headers),
    })

    return successResponse(null, 'Allocation removed successfully')
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('DELETE /api/allocations error:', error)
    return errorResponse('Failed to remove allocation', 500)
  }
}
