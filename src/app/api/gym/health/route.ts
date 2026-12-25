import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth'
import { getSafeGymCredentialStatus } from '@/lib/gym-credentials'
import { sharedAppApi } from '@/lib/shared-api'
import { successResponse, errorResponse } from '@/lib/api-response'

// GET /api/gym/health — Admin-only integration health check (never exposes API keys or secrets)
export async function GET(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const [credentialStatus, adminUser] = await Promise.all([
      getSafeGymCredentialStatus(),
      prisma.user.findUnique({
        where: { id: session.userId },
        select: { id: true, email: true, gymId: true },
      }),
    ])

    const [sharedHealth, localPlansCount, sharedPlans] = await Promise.all([
      credentialStatus.hasApiKey
        ? sharedAppApi.checkIntegrationHealth()
        : Promise.resolve({
            healthy: false,
            statusCode: 503,
            boundGymId: null,
            configuredGymId: credentialStatus.gymId,
            gymIdMatches: false,
            pendingPaymentsCount: null,
            latencyMs: 0,
            error: 'No integration API key is configured for this gym.',
          }),
      credentialStatus.gymId
        ? prisma.membershipPlan.count({
            where: { gymId: credentialStatus.gymId, isActive: true },
          })
        : Promise.resolve(0),
      credentialStatus.gymId
        ? sharedAppApi.getMembershipPlans(credentialStatus.gymId)
        : Promise.resolve([]),
    ])

    const unlinkedAdminsCount = await prisma.user.count({
      where: { role: 'ADMIN', isDeleted: false, gymId: null },
    })

    const gymRow = credentialStatus.gymId
      ? await prisma.gym.findUnique({
          where: { id: credentialStatus.gymId },
          select: { id: true, name: true, ownerId: true, isActive: true },
        })
      : null

    return successResponse({
      credentials: credentialStatus,
      sharedBackend: sharedHealth,
      gymLinkage: {
        gymRecordExists: Boolean(gymRow),
        gymName: gymRow?.name || null,
        ownerId: gymRow?.ownerId || null,
        currentAdminLinked: Boolean(adminUser?.gymId && (!credentialStatus.gymId || adminUser.gymId === credentialStatus.gymId)),
        currentAdminGymId: adminUser?.gymId || null,
        unlinkedAdminsCount,
      },
      membershipPlans: {
        localActiveCount: localPlansCount,
        sharedPublishedCount: sharedPlans.length,
      },
      checkedAt: new Date().toISOString(),
    })
  } catch (error) {
    console.error('GET /api/gym/health error:', error)
    return errorResponse('Failed to run integration health check', 500)
  }
}
