import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { getSafeGymCredentialStatus } from '@/lib/gym-credentials'
import { sharedAppApi } from '@/lib/shared-api'
import { successResponse, errorResponse } from '@/lib/api-response'

// GET /api/gym/health — Admin-only integration health check strictly scoped to admin's gym
export async function GET(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)

    const credentialStatus = await getSafeGymCredentialStatus(scope.gymId)

    const [sharedHealth, localPlansCount, sharedPlans] = await Promise.all([
      credentialStatus.hasApiKey && scope.gymId
        ? sharedAppApi.checkIntegrationHealth(scope.gymId)
        : Promise.resolve({
            healthy: false,
            statusCode: 503,
            boundGymId: null,
            configuredGymId: scope.gymId,
            gymIdMatches: false,
            pendingPaymentsCount: null,
            latencyMs: 0,
            error: scope.gymId
              ? 'No integration API key is configured for this gym.'
              : 'This admin account has not registered a gym yet.',
          }),
      scope.gymId
        ? prisma.membershipPlan.count({
            where: { gymId: scope.gymId, isActive: true },
          })
        : Promise.resolve(0),
      scope.gymId
        ? sharedAppApi.getMembershipPlans(scope.gymId)
        : Promise.resolve([]),
    ])

    return successResponse({
      credentials: credentialStatus,
      sharedBackend: sharedHealth,
      gymLinkage: {
        gymRecordExists: Boolean(scope.gym),
        gymName: scope.gym?.name || null,
        ownerId: scope.gym?.ownerId || null,
        currentAdminLinked: Boolean(scope.gymId),
        currentAdminGymId: scope.gymId,
        unlinkedAdminsCount: scope.gymId ? 0 : 1,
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
