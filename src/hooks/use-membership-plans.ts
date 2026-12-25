'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  membershipPlansService,
  type CreateMembershipPlanPayload,
  type UpdateMembershipPlanPayload,
} from '@/services/membership-plans.service'
import { queryKeys } from '@/lib/query-keys'

export function useMembershipPlans(includeInactive = true) {
  return useQuery({
    queryKey: [...queryKeys.membershipPlans.all, includeInactive],
    queryFn: async () => {
      const res = await membershipPlansService.getAll(includeInactive)
      return res.data || []
    },
    staleTime: 2 * 60 * 1000,
  })
}

export function useCreateMembershipPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateMembershipPlanPayload) =>
      membershipPlansService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.membershipPlans.all })
    },
  })
}

export function useUpdateMembershipPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateMembershipPlanPayload }) =>
      membershipPlansService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.membershipPlans.all })
    },
  })
}

export function useDeactivateMembershipPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => membershipPlansService.deactivate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.membershipPlans.all })
    },
  })
}

export function useSeedDefaultPlans() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => membershipPlansService.seedDefaults(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.membershipPlans.all })
    },
  })
}
