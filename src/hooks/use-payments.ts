'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  paymentsService,
  type ConfirmCashPaymentPayload,
} from '@/services/payments.service'
import { queryKeys } from '@/lib/query-keys'

export function usePendingPayments() {
  return useQuery({
    queryKey: queryKeys.payments.pending,
    queryFn: () => paymentsService.getPending(),
    select: (res) => res.data,
    staleTime: 30 * 1000,
  })
}

export function useConfirmCashPayment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: string | ConfirmCashPaymentPayload) =>
      paymentsService.confirm(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.memberships.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.allocations.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.members.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.stats })
    },
  })
}

export function useRejectCashPayment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      paymentRequestId,
      rejectionReason,
    }: {
      paymentRequestId: string
      rejectionReason: string
    }) => paymentsService.reject(paymentRequestId, rejectionReason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all })
    },
  })
}
