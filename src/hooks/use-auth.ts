'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { authService } from '@/services/auth.service'
import { queryKeys } from '@/lib/query-keys'
import type { LoginCredentials } from '@/types'

export function useSession() {
  return useQuery({
    queryKey: queryKeys.auth.session,
    queryFn: async () => {
      const res = await authService.getSession()
      return res.data!
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  })
}

export function useLogin() {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: (credentials: LoginCredentials) =>
      authService.login(credentials),
    onSuccess: (res) => {
      queryClient.clear()
      if (res.data?.user) {
        queryClient.setQueryData(queryKeys.auth.session, res.data.user)
      }
      router.push('/dashboard')
      router.refresh()
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: () => {
      queryClient.clear()
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.clear()
        } catch {
          // Ignore storage errors
        }
      }
      router.push('/login')
      router.refresh()
    },
  })
}
