import { apiClient } from './api-client'
import type { ApiResponse } from '@/types'

export type PaymentRequestStatus =
  | 'PENDING_ADMIN_CONFIRMATION'
  | 'CONFIRMED'
  | 'REJECTED'

export interface CashPaymentRequest {
  id: string
  clientName: string
  clientMemberId: string
  gymId?: string | null
  planName: string
  duration: string
  trainerOption: string
  amount: number
  paymentMethod: string
  status: PaymentRequestStatus
  createdAt: string
  rejectionReason?: string | null
}

export interface PaymentActionResult {
  paymentRequestId: string
  status: PaymentRequestStatus
  message?: string
}

export const paymentsService = {
  async getPending(): Promise<ApiResponse<CashPaymentRequest[]>> {
    return apiClient.get<ApiResponse<CashPaymentRequest[]>>('/api/payments/pending')
  },

  async confirm(paymentRequestId: string): Promise<ApiResponse<PaymentActionResult>> {
    return apiClient.post<ApiResponse<PaymentActionResult>>('/api/payments/confirm', {
      paymentRequestId,
    })
  },

  async reject(
    paymentRequestId: string,
    rejectionReason: string
  ): Promise<ApiResponse<PaymentActionResult>> {
    return apiClient.post<ApiResponse<PaymentActionResult>>('/api/payments/reject', {
      paymentRequestId,
      rejectionReason,
    })
  },
}
