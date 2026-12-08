import { NextRequest } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { successResponse, errorResponse } from '@/lib/api-response'

const confirmPaymentSchema = z.object({
  paymentRequestId: z.string().trim().min(1, 'Payment request ID is required'),
})

// POST /api/payments/confirm — Confirm cash payment via shared backend
export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const body = await request.json()
    const parsed = confirmPaymentSchema.safeParse(body)
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues[0]?.message || 'Invalid payment request ID',
        422
      )
    }

    const result = await sharedAppApi.confirmCashPayment(parsed.data.paymentRequestId)
    return successResponse(
      result,
      result.message || 'Cash payment confirmed and membership activated'
    )
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('POST /api/payments/confirm error:', error)
    return errorResponse('Failed to confirm cash payment', 500)
  }
}
