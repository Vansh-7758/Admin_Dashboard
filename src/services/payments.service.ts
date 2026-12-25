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
  planId?: string | null
  planName: string
  planTier?: string | null
  duration: string
  durationMonths?: number | null
  trainerOption: string
  includesTrainer?: boolean
  amount: number
  paymentMethod: string
  status: PaymentRequestStatus
  notes?: string | null
  createdAt: string
  rejectionReason?: string | null
}

export interface PaymentActionResult {
  paymentRequestId: string
  status: PaymentRequestStatus
  message?: string
}

export interface ConfirmCashPaymentPayload {
  paymentRequestId: string
  clientMemberId?: string
  planName?: string
  amount?: number
  duration?: string
}

export const paymentsService = {
  async getPending(): Promise<ApiResponse<CashPaymentRequest[]>> {
    return apiClient.get<ApiResponse<CashPaymentRequest[]>>('/api/payments/pending')
  },

  async confirm(
    payload: string | ConfirmCashPaymentPayload
  ): Promise<ApiResponse<PaymentActionResult>> {
    const body =
      typeof payload === 'string' ? { paymentRequestId: payload } : payload
    return apiClient.post<ApiResponse<PaymentActionResult>>('/api/payments/confirm', body)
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
