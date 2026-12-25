import { NextRequest } from 'next/server'
import { z } from 'zod'
import { getAdminScope } from '@/lib/admin-scope'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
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

// POST /api/payments/reject — Reject cash payment via shared backend strictly for this admin's gym
export async function POST(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) {
      return errorResponse('Please register your gym in Settings before rejecting payments.', 400)
    }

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
      parsed.data.rejectionReason,
      scope.adminId,
      scope.gymId
    )

    await recordAdminAuditLog({
      adminId: scope.adminId,
      gymId: scope.gymId,
      action: 'PAYMENT_REJECTED',
      entityType: 'membership_payment_request',
      entityId: parsed.data.paymentRequestId,
      details: { rejectionReason: parsed.data.rejectionReason },
      ipAddress: getRequestIp(request.headers),
    })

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
