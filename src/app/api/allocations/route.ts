import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { syncUsersProfilesFromShared } from '@/lib/profile-sync'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
import { successResponse, errorResponse } from '@/lib/api-response'

// GET /api/allocations — Get active trainer-client allocations (or history with ?includeHistory=true)
export async function GET(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)

    if (!scope.gymId) {
      return successResponse([])
    }

    const includeHistory = request.nextUrl.searchParams.get('includeHistory') === 'true'
    const activeGymId = scope.gymId

    // Include all allocations involving this gym's trainers or clients so
    // cross-gym or no-gym pairings created via Member ID recruitment remain intact & visible,
    // while strictly hiding allocations belonging exclusively to other gyms.
    const allocations = await prisma.trainerAllocation.findMany({
      where: {
        ...(includeHistory ? {} : { isActive: true }),
        OR: [
          { gymId: activeGymId },
          { trainer: { gymId: activeGymId } },
          { client: { gymId: activeGymId } },
        ],
        trainer: { role: 'TRAINER', ...(includeHistory ? {} : { isDeleted: false }) },
        client: { role: 'CLIENT', ...(includeHistory ? {} : { isDeleted: false }) },
      },
      include: {
        trainer: {
          select: {
            id: true, memberId: true, gymId: true, name: true, email: true,
            phone: true, specialization: true, experience: true, bio: true, avatarUrl: true,
          },
        },
        client: {
          select: {
            id: true, memberId: true, gymId: true, name: true, email: true,
            phone: true, status: true, avatarUrl: true, goals: true, dietaryPreference: true,
          },
        },
      },
      orderBy: includeHistory
        ? [{ isActive: 'desc' }, { allocatedAt: 'desc' }]
        : { allocatedAt: 'desc' },
    })

    // Sync unique participating trainer & client profiles (including base64 avatars)
    // from the shared mobile backend when available so /allocations stays fresh.
    const uniqueUsers = Array.from(
      new Map(
        allocations
          .flatMap((a) => [a.trainer, a.client])
          .filter((u): u is NonNullable<typeof u> => Boolean(u))
          .map((u) => [u.id, u])
      ).values()
    )
    const syncedUsers = await syncUsersProfilesFromShared(uniqueUsers, activeGymId, 24)
    const syncedById = new Map(syncedUsers.map((u) => [u.id, u]))

    const enriched = allocations.map((a) => {
      const trainer = a.trainer ? (syncedById.get(a.trainer.id) ?? a.trainer) : a.trainer
      const client = a.client ? (syncedById.get(a.client.id) ?? a.client) : a.client
      return {
        ...a,
        trainer,
        client,
        isCrossGym:
          !trainer?.gymId || !client?.gymId || trainer.gymId !== client.gymId,
      }
    })

    return successResponse(enriched)
  } catch (error) {
    console.error('GET /api/allocations error:', error)
    return errorResponse('Failed to fetch allocations', 500)
  }
}

// POST /api/allocations — Assign or reassign a trainer to a client (preserving history & syncing to Shared app)
export async function POST(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) {
      return errorResponse('Please register your gym in Settings before assigning trainers.', 400)
    }
    const session = scope.session
    const activeGymId = scope.gymId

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
        where: { id: trainerId, role: 'TRAINER', isDeleted: false, gymId: activeGymId },
        select: { id: true, memberId: true, gymId: true, role: true, status: true },
      }),
      prisma.user.findFirst({
        where: { id: clientId, role: 'CLIENT', isDeleted: false, gymId: activeGymId },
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

    const effectiveTrainerGymId = trainer.gymId
    const effectiveClientGymId = client.gymId
    if (!effectiveTrainerGymId || !effectiveClientGymId || effectiveTrainerGymId !== effectiveClientGymId) {
      return errorResponse(
        'Cross-gym allocation is not allowed. Trainer and client must belong to your gym.',
        403
      )
    }

    const hasLocalActiveMembership = client.memberships.length > 0

    // Sync with Shared Vyayamai backend via authenticated /api/integration/allocations/assign
    if (trainer.memberId && client.memberId) {
      await sharedAppApi.assignTrainer(trainer.memberId, client.memberId, session.userId, activeGymId)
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
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) return errorResponse('Allocation not found', 404)
    const session = scope.session
    const activeGymId = scope.gymId

    const { searchParams } = request.nextUrl
    const id = searchParams.get('id')
    if (!id) return errorResponse('Allocation ID is required', 422)

    const existing = await prisma.trainerAllocation.findFirst({
      where: {
        id,
        OR: [
          { gymId: activeGymId },
          { trainer: { gymId: activeGymId } },
          { client: { gymId: activeGymId } },
        ],
      },
      include: {
        trainer: { select: { id: true, memberId: true, gymId: true } },
        client: { select: { id: true, memberId: true, gymId: true } },
      },
    })
    if (!existing) return errorResponse('Allocation not found', 404)
    if (!existing.isActive) return errorResponse('Allocation is already inactive', 409)

    if (existing.trainer.memberId && existing.client.memberId) {
      await sharedAppApi.unassignTrainer(
        existing.trainer.memberId,
        existing.client.memberId,
        session.userId,
        activeGymId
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
