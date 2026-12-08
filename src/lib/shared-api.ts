import { getPersistedGymCredentials } from '@/lib/gym-credentials'

export interface SharedMemberProfile {
  memberId: string
  name: string
  email: string
  phone?: string | null
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | null
  dateOfBirth?: string | null
  address?: string | null
  role: 'TRAINER' | 'CLIENT'
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'
  avatarUrl?: string | null
  specialization?: string | null
  experience?: number | null
  heightCm?: number | null
  weightKg?: number | null
  associatedGymId?: string | null
}

export interface SharedGymRegistrationRequest {
  name: string
  address?: string
  phone?: string
  email?: string
  city?: string
  state?: string
  pincode?: string
  logoUrl?: string
  ownerName?: string
  ownerEmail?: string
}

export interface SharedGymRegistrationResponse {
  gym: {
    id: string
    name: string
    address?: string | null
    phone?: string | null
    email?: string | null
    city?: string | null
    state?: string | null
    pincode?: string | null
    logoUrl?: string | null
  }
  integrationKey: {
    rawKey: string
  }
  owner?: {
    id?: string
    name?: string
    email?: string
  }
}

export class SharedApiError extends Error {
  public statusCode: number
  public code: string

  constructor(message: string, statusCode: number, code = 'INTEGRATION_ERROR') {
    super(message)
    this.name = 'SharedApiError'
    this.statusCode = statusCode
    this.code = code
  }
}

const DEFAULT_TIMEOUT_MS = 10_000

function getTimeoutMs(): number {
  const raw = process.env.SHARED_APP_API_TIMEOUT_MS
  if (!raw) return DEFAULT_TIMEOUT_MS
  const parsed = Number.parseInt(raw, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS
}

function getBaseUrl(): string {
  const baseUrl = process.env.SHARED_APP_API_URL?.replace(/\/+$/, '')
  if (!baseUrl) {
    throw new SharedApiError(
      'Shared Trainer/Client integration service is not configured. Please contact support.',
      503,
      'INTEGRATION_NOT_CONFIGURED'
    )
  }
  return baseUrl
}

async function getIntegrationConfig() {
  const baseUrl = getBaseUrl()
  const persisted = await getPersistedGymCredentials()
  const apiKey = persisted.integrationApiKey || process.env.SHARED_APP_API_KEY
  const gymId = persisted.gymId || process.env.GYM_ID || null

  if (!apiKey) {
    throw new SharedApiError(
      'Gym integration credentials are not configured. Please register this gym in Settings.',
      503,
      'INTEGRATION_NOT_CONFIGURED'
    )
  }

  return { baseUrl, apiKey, gymId, timeoutMs: getTimeoutMs() }
}

function isTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return error.name === 'TimeoutError' || error.name === 'AbortError'
}

async function parseErrorAndThrow(
  response: Response,
  context: 'member' | 'gym_registration' = 'member'
): Promise<never> {
  let payload: Record<string, unknown> = {}
  try {
    payload = (await response.json()) as Record<string, unknown>
  } catch {
    // Non-JSON response
  }

  const serverMessage =
    typeof payload.message === 'string'
      ? payload.message
      : typeof payload.error === 'string'
        ? payload.error
        : undefined

  if (context === 'gym_registration') {
    if (response.status === 404) {
      throw new SharedApiError(
        serverMessage ||
          'Shared gym registration endpoint was not found (HTTP 404). Verify SHARED_APP_API_URL has no trailing /api and that /api/integration/gyms/register is deployed.',
        404,
        'REGISTRATION_ENDPOINT_NOT_FOUND'
      )
    }
    if (response.status === 401 || response.status === 403) {
      throw new SharedApiError(
        serverMessage ||
          `Gym registration authorization failed (HTTP ${response.status}).`,
        response.status,
        'REGISTRATION_UNAUTHORIZED'
      )
    }
    if (response.status === 409) {
      throw new SharedApiError(
        serverMessage || 'Gym is already registered (HTTP 409).',
        409,
        'REGISTRATION_CONFLICT'
      )
    }
    if (response.status === 400 || response.status === 422) {
      throw new SharedApiError(
        serverMessage ||
          `Gym registration validation failed (HTTP ${response.status}).`,
        response.status,
        'VALIDATION_FAILED'
      )
    }

    throw new SharedApiError(
      serverMessage ||
        `Shared gym registration service returned HTTP ${response.status}.`,
      response.status,
      'UPSTREAM_ERROR'
    )
  }

  if (response.status === 404) {
    throw new SharedApiError(
      serverMessage || 'Invalid Member ID. No matching account was found.',
      404,
      'INVALID_MEMBER_ID'
    )
  }
  if (response.status === 409) {
    throw new SharedApiError(
      serverMessage || 'This record is already associated with a gym.',
      409,
      'ALREADY_ASSOCIATED'
    )
  }
  if (response.status === 401 || response.status === 403) {
    throw new SharedApiError(
      serverMessage || 'Account is not eligible or unauthorized for gym association.',
      response.status,
      'FORBIDDEN'
    )
  }
  if (response.status === 400 || response.status === 422) {
    throw new SharedApiError(
      serverMessage || 'Validation failed.',
      response.status,
      'VALIDATION_FAILED'
    )
  }

  throw new SharedApiError(
    'Shared Trainer/Client service returned an error. Please try again later.',
    502,
    'UPSTREAM_ERROR'
  )
}

function unwrapMemberProfile(
  rawPayload: Record<string, unknown>,
  fallbackMemberId?: string
): SharedMemberProfile {
  const root = (
    rawPayload.data && typeof rawPayload.data === 'object'
      ? rawPayload.data
      : rawPayload
  ) as Record<string, unknown>

  const candidate = (
    root.member && typeof root.member === 'object'
      ? root.member
      : root.user && typeof root.user === 'object'
        ? root.user
        : root.profile && typeof root.profile === 'object'
          ? root.profile
          : root
  ) as Record<string, unknown>

  const rawRole =
    typeof candidate.role === 'string'
      ? candidate.role.toUpperCase()
      : undefined
  const rawStatus =
    typeof candidate.status === 'string'
      ? candidate.status.toUpperCase()
      : 'ACTIVE'
  const resolvedMemberId =
    (typeof candidate.memberId === 'string' && candidate.memberId) ||
    (typeof candidate.permanentMemberId === 'string' && candidate.permanentMemberId) ||
    fallbackMemberId ||
    ''
  const associatedGymId =
    (typeof candidate.associatedGymId === 'string'
      ? candidate.associatedGymId
      : undefined) ??
    (typeof candidate.gymId === 'string' ? candidate.gymId : undefined) ??
    (typeof root.gymId === 'string' ? root.gymId : null)

  return {
    ...(candidate as unknown as SharedMemberProfile),
    memberId: resolvedMemberId,
    role: rawRole as 'TRAINER' | 'CLIENT',
    status: rawStatus as 'ACTIVE' | 'INACTIVE' | 'SUSPENDED',
    associatedGymId,
  }
}

async function callSharedApi<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const { baseUrl, apiKey, timeoutMs } = await getIntegrationConfig()

  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'Content-Type': 'application/json',
        'X-Integration-API-Key': apiKey,
        ...(options.headers || {}),
      },
      cache: 'no-store',
    })
  } catch (error) {
    if (isTimeoutError(error)) {
      throw new SharedApiError(
        'Shared Trainer/Client integration service timed out. Please try again.',
        504,
        'UPSTREAM_TIMEOUT'
      )
    }

    throw new SharedApiError(
      'Shared Trainer/Client integration service is currently unavailable. Please try again later.',
      503,
      'SERVICE_UNAVAILABLE'
    )
  }

  if (!response.ok) {
    await parseErrorAndThrow(response)
  }

  const payload = (await response.json()) as Record<string, unknown>
  return (payload.data ?? payload) as T
}

export const sharedAppApi = {
  getGymId(): string | null {
    return process.env.GYM_ID || null
  },

  /**
   * Register this gym deployment with the shared Vyayamai backend using
   * the server-only bootstrap secret.
   */
  async registerGym(
    input: SharedGymRegistrationRequest
  ): Promise<SharedGymRegistrationResponse> {
    const baseUrl = getBaseUrl()
    const bootstrapSecret = process.env.GYM_REGISTRATION_BOOTSTRAP_SECRET

    if (!bootstrapSecret) {
      throw new SharedApiError(
        'Gym registration bootstrap secret is not configured on the server.',
        503,
        'BOOTSTRAP_NOT_CONFIGURED'
      )
    }

    let response: Response
    try {
      response = await fetch(`${baseUrl}/api/integration/gyms/register`, {
        method: 'POST',
        signal: AbortSignal.timeout(getTimeoutMs()),
        headers: {
          'Content-Type': 'application/json',
          'X-Gym-Registration-Secret': bootstrapSecret,
        },
        body: JSON.stringify(input),
        cache: 'no-store',
      })
    } catch (error) {
      if (isTimeoutError(error)) {
        throw new SharedApiError(
          'Shared gym registration service timed out. Please try again.',
          504,
          'UPSTREAM_TIMEOUT'
        )
      }

      throw new SharedApiError(
        'Shared gym registration service is currently unavailable. Please try again later.',
        503,
        'SERVICE_UNAVAILABLE'
      )
    }

    if (!response.ok) {
      await parseErrorAndThrow(response, 'gym_registration')
    }

    const payload = (await response.json()) as Record<string, unknown>
    return (payload.data ?? payload) as SharedGymRegistrationResponse
  },

  /**
   * Validate and associate an existing Trainer or Client with this gym
   * via the authoritative shared Trainer/Client application.
   */
  async recruitMember(
    memberId: string,
    expectedRole: 'TRAINER' | 'CLIENT'
  ): Promise<SharedMemberProfile> {
    const { gymId: localGymId } = await getIntegrationConfig()
    const rawResponse = await callSharedApi<Record<string, unknown>>(
      '/api/integration/gym/recruit',
      {
        method: 'POST',
        body: JSON.stringify({
          memberId: memberId.trim(),
          expectedRole,
        }),
      }
    )

    const profile = unwrapMemberProfile(rawResponse, memberId.trim())

    if (!profile.memberId || !profile.email || !profile.name) {
      console.error(
        'Incomplete member profile keys from shared recruit endpoint:',
        Object.keys(rawResponse || {})
      )
      throw new SharedApiError(
        'Shared backend returned an incomplete member profile.',
        502,
        'INCOMPLETE_PROFILE'
      )
    }

    if (profile.role && profile.role !== expectedRole) {
      throw new SharedApiError(
        `Invalid role: Member ID belongs to a ${profile.role}, expected ${expectedRole}.`,
        422,
        'ROLE_MISMATCH'
      )
    }

    if (profile.status !== 'ACTIVE') {
      throw new SharedApiError(
        `Account is currently ${profile.status.toLowerCase()} and cannot be recruited.`,
        422,
        'INACTIVE_ACCOUNT'
      )
    }

    if (
      localGymId &&
      profile.associatedGymId &&
      profile.associatedGymId !== localGymId
    ) {
      throw new SharedApiError(
        'This account is already associated with another gym.',
        409,
        'EXISTING_GYM_ASSOCIATION'
      )
    }

    return {
      ...profile,
      role: expectedRole,
    }
  },

  /**
   * Remove a trainer or client's association with this gym without deleting
   * their global account in the shared application.
   */
  async disassociateMember(
    memberId: string,
    _role?: 'TRAINER' | 'CLIENT'
  ): Promise<void> {
    void _role
    await callSharedApi('/api/integration/gym/disassociate', {
      method: 'POST',
      body: JSON.stringify({
        memberId: memberId.trim(),
      }),
    })
  },

  /**
   * Fetch global profile and fitness metadata for an associated member.
   * Returns null if integration is unavailable so UI can degrade gracefully.
   */
  async getMemberProfile(memberId: string): Promise<SharedMemberProfile | null> {
    try {
      const rawResponse = await callSharedApi<Record<string, unknown>>(
        `/api/integration/members/${encodeURIComponent(memberId.trim())}`,
        { method: 'GET' }
      )
      return unwrapMemberProfile(rawResponse, memberId.trim())
    } catch {
      return null
    }
  },
}
