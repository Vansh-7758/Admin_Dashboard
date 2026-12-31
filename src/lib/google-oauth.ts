import type { NextRequest } from 'next/server'

export const GOOGLE_STATE_COOKIE = 'google-oauth-state'
export const GOOGLE_VERIFIER_COOKIE = 'google-oauth-verifier'
export const GOOGLE_CALLBACK_COOKIE = 'google-oauth-callback'

export function getGoogleRedirectUri(request: NextRequest): string {
  const explicit = process.env.GOOGLE_REDIRECT_URI?.trim()
  if (explicit) return explicit
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '') ||
    request.nextUrl.origin
  return `${origin}/api/auth/google/callback`
}

export function sanitizeCallbackUrl(raw: string | null): string {
  if (!raw) return '/dashboard'
  const trimmed = raw.trim()
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.startsWith('/login')
  ) {
    return '/dashboard'
  }
  return trimmed
}
