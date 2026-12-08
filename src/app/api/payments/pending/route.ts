import { NextRequest } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { successResponse, errorResponse } from '@/lib/api-response'

// GET /api/payments/pending — Fetch pending cash membership payment requests for this gym
export async function GET(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const requests = await sharedAppApi.getPendingPayments()
    return successResponse(requests)
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('GET /api/payments/pending error:', error)
    return errorResponse('Failed to fetch pending payment requests', 500)
  }
}
