import { apiClient } from './api-client'
import type { ApiResponse } from '@/types'

export interface MembershipPlanItem {
  id: string
  gymId: string
  name: string
  tier: string
  durationMonths: number
  price: number
  includesTrainer: boolean
  benefits: string[]
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateMembershipPlanPayload {
  name: string
  tier: string
  durationMonths: number
  price: number
  includesTrainer: boolean
  benefits: string[]
  isActive?: boolean
}

export type UpdateMembershipPlanPayload = Partial<CreateMembershipPlanPayload>

export const membershipPlansService = {
  async getAll(includeInactive = true): Promise<ApiResponse<MembershipPlanItem[]>> {
    return apiClient.get<ApiResponse<MembershipPlanItem[]>>('/api/membership-plans', {
      includeInactive: includeInactive ? 'true' : 'false',
    })
  },

  async create(payload: CreateMembershipPlanPayload): Promise<ApiResponse<MembershipPlanItem>> {
    return apiClient.post<ApiResponse<MembershipPlanItem>>('/api/membership-plans', payload)
  },

  async update(
    id: string,
    payload: UpdateMembershipPlanPayload
  ): Promise<ApiResponse<MembershipPlanItem>> {
    return apiClient.put<ApiResponse<MembershipPlanItem>>(`/api/membership-plans/${id}`, payload)
  },

  async deactivate(id: string): Promise<ApiResponse<MembershipPlanItem>> {
    return apiClient.delete<ApiResponse<MembershipPlanItem>>(`/api/membership-plans/${id}`)
  },

  async seedDefaults(): Promise<ApiResponse<MembershipPlanItem[]>> {
    return apiClient.post<ApiResponse<MembershipPlanItem[]>>('/api/membership-plans', {
      seedDefaults: true,
    })
  },
}
