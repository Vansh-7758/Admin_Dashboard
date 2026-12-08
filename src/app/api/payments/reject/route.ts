import { NextRequest } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { successResponse, errorResponse } from '@/lib/api-response'

const rejectPaymentSchema = z.object({
  paymentRequestId: z.string().trim().min(1, 'Payment request ID is required'),
  rejectionReason: z
    .string()
    .trim()
    .min(3, 'Please provide a rejection reason (at least 3 characters)')
    .max(500, 'Rejection reason is too long'),
})

// POST /api/payments/reject — Reject cash payment via shared backend
export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const body = await request.json()
    const parsed = rejectPaymentSchema.safeParse(body)
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues[0]?.message || 'Validation failed',
        422
      )
    }

    const result = await sharedAppApi.rejectCashPayment(
      parsed.data.paymentRequestId,
      parsed.data.rejectionReason
    )
    return successResponse(
      result,
      result.message || 'Cash payment request rejected'
    )
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('POST /api/payments/reject error:', error)
    return errorResponse('Failed to reject cash payment', 500)
  }
}
