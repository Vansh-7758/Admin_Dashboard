import { createHash, randomBytes } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import {
  GOOGLE_CALLBACK_COOKIE,
  GOOGLE_STATE_COOKIE,
  GOOGLE_VERIFIER_COOKIE,
  getGoogleRedirectUri,
  sanitizeCallbackUrl,
} from '@/lib/google-oauth'

function base64Url(buffer: Buffer): string {
  return buffer
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

// GET /api/auth/google — Initiate Google OAuth 2.0 (Authorization Code + PKCE + CSRF state)
export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()

  if (!clientId || !clientSecret) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('error', 'google_not_configured')
    return NextResponse.redirect(loginUrl)
  }

  const state = base64Url(randomBytes(32))
  const codeVerifier = base64Url(randomBytes(48))
  const codeChallenge = base64Url(
    createHash('sha256').update(codeVerifier).digest()
  )
  const redirectUri = getGoogleRedirectUri(request)
  const safeCallback = sanitizeCallbackUrl(
    request.nextUrl.searchParams.get('callbackUrl')
  )

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  authUrl.searchParams.set('client_id', clientId)
  authUrl.searchParams.set('redirect_uri', redirectUri)
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('scope', 'openid email profile')
  authUrl.searchParams.set('state', state)
  authUrl.searchParams.set('code_challenge', codeChallenge)
  authUrl.searchParams.set('code_challenge_method', 'S256')
  authUrl.searchParams.set('prompt', 'select_account')

  const isProd = process.env.NODE_ENV === 'production'
  const cookieOpts = {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    maxAge: 60 * 10, // 10 minutes
    path: '/api/auth/google',
  }

  const response = NextResponse.redirect(authUrl)
  response.cookies.set(GOOGLE_STATE_COOKIE, state, cookieOpts)
  response.cookies.set(GOOGLE_VERIFIER_COOKIE, codeVerifier, cookieOpts)
  response.cookies.set(GOOGLE_CALLBACK_COOKIE, safeCallback, cookieOpts)
  return response
}
