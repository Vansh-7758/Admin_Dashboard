import { timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { signToken, COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from '@/lib/auth'
import { isAllowedLoginEmail } from '@/lib/validators/auth'
import { Role } from '@/types'
import {
  GOOGLE_CALLBACK_COOKIE,
  GOOGLE_STATE_COOKIE,
  GOOGLE_VERIFIER_COOKIE,
  getGoogleRedirectUri,
  sanitizeCallbackUrl,
} from '@/lib/google-oauth'

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

function redirectWithError(request: NextRequest, code: string): NextResponse {
  const loginUrl = new URL('/login', request.url)
  loginUrl.searchParams.set('error', code)
  const response = NextResponse.redirect(loginUrl)
  clearOAuthCookies(response)
  return response
}

function clearOAuthCookies(response: NextResponse) {
  const opts = { path: '/api/auth/google', maxAge: 0 }
  response.cookies.set(GOOGLE_STATE_COOKIE, '', opts)
  response.cookies.set(GOOGLE_VERIFIER_COOKIE, '', opts)
  response.cookies.set(GOOGLE_CALLBACK_COOKIE, '', opts)
}

// GET /api/auth/google/callback — Verify Google OAuth callback and mint admin-token JWT session
export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()

  if (!clientId || !clientSecret) {
    return redirectWithError(request, 'google_not_configured')
  }

  const oauthError = request.nextUrl.searchParams.get('error')
  if (oauthError) {
    return redirectWithError(
      request,
      oauthError === 'access_denied' ? 'google_cancelled' : 'google_failed'
    )
  }

  const code = request.nextUrl.searchParams.get('code')
  const state = request.nextUrl.searchParams.get('state')
  const storedState = request.cookies.get(GOOGLE_STATE_COOKIE)?.value
  const codeVerifier = request.cookies.get(GOOGLE_VERIFIER_COOKIE)?.value
  const callbackUrl = sanitizeCallbackUrl(
    request.cookies.get(GOOGLE_CALLBACK_COOKIE)?.value || null
  )

  if (!code || !state || !storedState || !codeVerifier || !safeEqual(state, storedState)) {
    return redirectWithError(request, 'google_state_invalid')
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: getGoogleRedirectUri(request),
        grant_type: 'authorization_code',
        code_verifier: codeVerifier,
      }),
      cache: 'no-store',
    })

    if (!tokenRes.ok) {
      console.error('[Google OAuth] Token exchange failed:', tokenRes.status)
      return redirectWithError(request, 'google_failed')
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string }
    if (!tokenData.access_token) {
      return redirectWithError(request, 'google_failed')
    }

    const profileRes = await fetch(
      'https://openidconnect.googleapis.com/v1/userinfo',
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
        cache: 'no-store',
      }
    )

    if (!profileRes.ok) {
      console.error('[Google OAuth] Userinfo fetch failed:', profileRes.status)
      return redirectWithError(request, 'google_failed')
    }

    const profile = (await profileRes.json()) as {
      email?: string
      email_verified?: boolean
      name?: string
      picture?: string
    }

    const normalizedEmail = profile.email?.trim().toLowerCase() || ''
    if (!normalizedEmail || profile.email_verified !== true) {
      return redirectWithError(request, 'google_email_unverified')
    }

    if (!isAllowedLoginEmail(normalizedEmail)) {
      return redirectWithError(request, 'google_domain_restricted')
    }

    const displayName =
      profile.name?.trim() || normalizedEmail.split('@')[0] || 'Admin'
    const googleAvatar =
      typeof profile.picture === 'string' && profile.picture.trim()
        ? profile.picture.trim()
        : null

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    })

    let user
    if (existing) {
      if (existing.isDeleted) {
        return redirectWithError(request, 'account_disabled')
      }
      if (existing.role !== 'ADMIN') {
        return redirectWithError(request, 'admin_only')
      }
      if (existing.status !== 'ACTIVE') {
        return redirectWithError(request, 'account_suspended')
      }

      // Preserve existing gym linkage & custom avatar; only backfill avatar if currently empty
      if (!existing.avatarUrl && googleAvatar) {
        user = await prisma.user.update({
          where: { id: existing.id },
          data: { avatarUrl: googleAvatar },
        })
      } else {
        user = existing
      }
    } else {
      // New admin accounts ALWAYS start strictly isolated with gymId = null and zero data
      user = await prisma.user.create({
        data: {
          name: displayName,
          email: normalizedEmail,
          passwordHash: '!GOOGLE_OAUTH_MANAGED!',
          avatarUrl: googleAvatar,
          role: 'ADMIN',
          gymId: null,
          status: 'ACTIVE',
        },
      })
    }

    const jwt = await signToken({
      userId: user.id,
      email: user.email,
      role: user.role as Role,
      name: user.name,
    })

    const response = NextResponse.redirect(new URL(callbackUrl, request.url))
    clearOAuthCookies(response)
    response.cookies.set(COOKIE_NAME, jwt, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: SESSION_MAX_AGE_SECONDS,
      path: '/',
    })
    return response
  } catch (error) {
    console.error('[Google OAuth] Callback error:', error)
    return redirectWithError(request, 'google_failed')
  }
}
