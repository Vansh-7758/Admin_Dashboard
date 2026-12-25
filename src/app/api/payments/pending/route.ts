import { NextRequest } from 'next/server'
import { getAdminScope } from '@/lib/admin-scope'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { successResponse, errorResponse } from '@/lib/api-response'

// GET /api/payments/pending — Fetch pending cash membership payment requests strictly for this admin's gym
export async function GET(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)

    if (!scope.gymId) {
      return successResponse([])
    }

    const requests = await sharedAppApi.getPendingPayments(scope.gymId)
    return successResponse(requests)
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('GET /api/payments/pending error:', error)
    return errorResponse('Failed to fetch pending payment requests', 500)
  }
}
