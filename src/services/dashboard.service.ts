import { apiClient } from './api-client'
import type { ApiResponse, DashboardStats, ChartDataPoint } from '@/types'

export interface DashboardActivityResponse {
  activities: Array<{
    id: string
    action: string
    entityType: string
    createdAt: string
    admin: { name: string }
  }>
  upcomingRenewals: Array<{
    id: string
    planName: string
    endDate: string
    client: { id: string; name: string; email: string; avatarUrl: string | null }
  }>
}

export const dashboardService = {
  async getStats(): Promise<ApiResponse<DashboardStats>> {
    return apiClient.get<ApiResponse<DashboardStats>>('/api/dashboard/stats')
  },

  async getMembershipGrowth(): Promise<ApiResponse<ChartDataPoint[]>> {
    return apiClient.get<ApiResponse<ChartDataPoint[]>>('/api/dashboard/membership-growth')
  },

  async getRevenueTrend(): Promise<ApiResponse<ChartDataPoint[]>> {
    return apiClient.get<ApiResponse<ChartDataPoint[]>>('/api/dashboard/revenue-trend')
  },

  async getActivity(): Promise<ApiResponse<DashboardActivityResponse>> {
    return apiClient.get<ApiResponse<DashboardActivityResponse>>('/api/dashboard/activity')
  },
}
