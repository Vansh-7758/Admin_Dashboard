import { SignJWT, jwtVerify } from 'jose'
import { hash, compare } from 'bcryptjs'
import { cookies } from 'next/headers'
import { Role } from '@/types'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface JWTPayload {
  userId: string
  email: string
  role: Role
  name: string
}

const COOKIE_NAME = 'admin-token'
const SALT_ROUNDS = 12
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30 // 30 days persistent login

// ---------------------------------------------------------------------------
// Secret key — cached as Uint8Array for jose
// ---------------------------------------------------------------------------
function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('JWT_SECRET environment variable is not set')
  return new TextEncoder().encode(secret)
}

// ---------------------------------------------------------------------------
// JWT helpers
// ---------------------------------------------------------------------------

/** Create a signed JWT that stays active for 30 days */
export async function signToken(payload: JWTPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(getSecretKey())
}

/** Verify a JWT and return the decoded payload */
export async function verifyToken(token: string): Promise<JWTPayload> {
  const { payload } = await jwtVerify(token, getSecretKey())
  return payload as unknown as JWTPayload
}

// ---------------------------------------------------------------------------
// Password helpers
// ---------------------------------------------------------------------------

export async function hashPassword(password: string): Promise<string> {
  return hash(password, SALT_ROUNDS)
}

export async function comparePassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  return compare(password, hashedPassword)
}

// ---------------------------------------------------------------------------
// Session helpers (server-side only)
// ---------------------------------------------------------------------------

/** Read the JWT from the cookie jar and verify it. Returns null on failure. */
export async function getSession(): Promise<JWTPayload | null> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get(COOKIE_NAME)?.value
    if (!token) return null
    return await verifyToken(token)
  } catch {
    return null
  }
}

/** Extract JWT from an Authorization header (Bearer scheme) and verify. */
export async function getSessionFromHeader(
  authHeader: string | null
): Promise<JWTPayload | null> {
  try {
    if (!authHeader?.startsWith('Bearer ')) return null
    const token = authHeader.slice(7)
    return await verifyToken(token)
  } catch {
    return null
  }
}

/**
 * Require an authenticated ADMIN session for Owner/Admin API routes.
 * Checks the HTTP-only cookie first, then Bearer header if present.
 */
export async function requireAdmin(
  authHeader?: string | null
): Promise<JWTPayload | null> {
  const session =
    (await getSession()) ||
    (authHeader ? await getSessionFromHeader(authHeader) : null)

  if (!session || session.role !== 'ADMIN') {
    return null
  }
  return session
}

export { COOKIE_NAME, SESSION_MAX_AGE_SECONDS }
