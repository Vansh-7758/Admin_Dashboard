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
  bio?: string | null
  heightCm?: number | null
  weightKg?: number | null
  goals?: string | null
  dietaryPreference?: string | null
  associatedGymId?: string | null
  activeMembership?: {
    planName?: string
    amount?: number
    startDate?: string
    endDate?: string
    status?: string
  } | null
}

export type SharedPaymentStatus =
  | 'PENDING_ADMIN_CONFIRMATION'
  | 'CONFIRMED'
  | 'REJECTED'

export interface SharedPaymentRequest {
  id: string
  clientName: string
  clientMemberId: string
  gymId?: string | null
  planId?: string | null
  planName: string
  planTier?: string | null
  duration: string
  durationMonths?: number | null
  trainerOption: string
  includesTrainer?: boolean
  amount: number
  paymentMethod: string
  status: SharedPaymentStatus
  notes?: string | null
  createdAt: string
  rejectionReason?: string | null
}

export interface SharedMembershipPlan {
  id: string
  gymId: string | null
  name: string
  tier: string
  durationMonths: number
  price: number
  includesTrainer: boolean
  benefits: string[]
  isActive: boolean
}

export interface SharedIntegrationHealth {
  healthy: boolean
  statusCode: number
  boundGymId: string | null
  configuredGymId: string | null
  gymIdMatches: boolean
  pendingPaymentsCount: number | null
  latencyMs: number
  error?: string
}

export interface SharedPaymentActionResponse {
  paymentRequestId: string
  status: SharedPaymentStatus
  message?: string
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

async function getIntegrationConfig(targetGymId?: string | null) {
  const baseUrl = getBaseUrl()
  if (!targetGymId) {
    throw new SharedApiError(
      'This account has no registered gym yet. Please register your gym in Settings first.',
      400,
      'GYM_NOT_REGISTERED'
    )
  }

  const persisted = await getPersistedGymCredentials(targetGymId)
  const envGymId = process.env.GYM_ID?.trim() || null
  const envMatchesThisGym = Boolean(envGymId && envGymId === targetGymId)
  const envApiKey = envMatchesThisGym ? process.env.SHARED_APP_API_KEY?.trim() || null : null
  const apiKey = persisted.integrationApiKey || envApiKey
  const gymId = persisted.gymId || null

  if (!apiKey || !gymId) {
    throw new SharedApiError(
      'Gym integration credentials are not configured for your gym. Please register your gym in Settings.',
      503,
      'INTEGRATION_NOT_CONFIGURED'
    )
  }

  return { baseUrl, apiKey, gymId, timeoutMs: getTimeoutMs() }
}

function sanitizeIntegrationHeaders(
  input?: HeadersInit
): Record<string, string> {
  const clean: Record<string, string> = {}
  if (!input) return clean

  const entries =
    input instanceof Headers
      ? Array.from(input.entries())
      : Array.isArray(input)
        ? input
        : Object.entries(input)

  for (const [key, value] of entries) {
    const lower = key.toLowerCase()
    // Never send a conflicting x-gym-id header; the backend resolves gym scope from X-Integration-API-Key.
    if (lower === 'x-gym-id' || lower === 'gym-id' || lower === 'x-integration-api-key') {
      continue
    }
    clean[key] = value
  }
  return clean
}

function assertNoConflictingGymIdInBody(body: BodyInit | null | undefined, boundGymId: string | null) {
  if (!body || typeof body !== 'string' || !boundGymId) return
  try {
    const parsed = JSON.parse(body) as Record<string, unknown>
    const bodyGymId =
      (typeof parsed.gym_id === 'string' && parsed.gym_id) ||
      (typeof parsed.gymId === 'string' && parsed.gymId) ||
      null
    if (bodyGymId && bodyGymId !== boundGymId) {
      throw new SharedApiError(
        'Refused to send conflicting gym_id that differs from the configured integration API key.',
        400,
        'GYM_ID_CONFLICT'
      )
    }
  } catch (err) {
    if (err instanceof SharedApiError) throw err
    // Ignore non-JSON body
  }
}

function isTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return error.name === 'TimeoutError' || error.name === 'AbortError'
}

async function parseErrorAndThrow(
  response: Response,
  context: 'member' | 'gym_registration' | 'payment' | 'allocation' = 'member'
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

  if (context === 'allocation') {
    if (response.status === 404) {
      throw new SharedApiError(
        serverMessage || 'Trainer or client was not found in the shared platform.',
        404,
        'ALLOCATION_NOT_FOUND'
      )
    }
    if (response.status === 400 || response.status === 422 || response.status === 409) {
      throw new SharedApiError(
        serverMessage || 'Allocation could not be completed. Ensure the client has an active membership.',
        response.status,
        'ALLOCATION_INVALID'
      )
    }
    if (response.status === 401 || response.status === 403) {
      throw new SharedApiError(
        serverMessage || 'Unauthorized or invalid gym integration credentials.',
        response.status,
        'FORBIDDEN'
      )
    }

    throw new SharedApiError(
      serverMessage || 'Shared allocation service returned an error. Please try again later.',
      502,
      'UPSTREAM_ERROR'
    )
  }

  if (context === 'payment') {
    if (response.status === 404) {
      throw new SharedApiError(
        serverMessage || 'Payment request was not found.',
        404,
        'PAYMENT_REQUEST_NOT_FOUND'
      )
    }
    if (response.status === 409) {
      throw new SharedApiError(
        serverMessage || 'This payment request has already been processed.',
        409,
        'PAYMENT_ALREADY_PROCESSED'
      )
    }
    if (response.status === 401 || response.status === 403) {
      throw new SharedApiError(
        serverMessage || 'Unauthorized or invalid gym integration credentials.',
        response.status,
        'FORBIDDEN'
      )
    }
    if (response.status === 400 || response.status === 422) {
      throw new SharedApiError(
        serverMessage || 'Invalid payment verification request.',
        response.status,
        'VALIDATION_FAILED'
      )
    }

    throw new SharedApiError(
      serverMessage || 'Shared payment service returned an error. Please try again later.',
      502,
      'UPSTREAM_ERROR'
    )
  }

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

  const rawMembership = (
    candidate.activeMembership && typeof candidate.activeMembership === 'object'
      ? candidate.activeMembership
      : candidate.membership && typeof candidate.membership === 'object'
        ? candidate.membership
        : root.activeMembership && typeof root.activeMembership === 'object'
          ? root.activeMembership
          : root.membership && typeof root.membership === 'object'
            ? root.membership
            : null
  ) as Record<string, unknown> | null

  const pickString = (...keys: string[]): string | null | undefined => {
    for (const key of keys) {
      if (!(key in candidate)) continue
      const val = candidate[key]
      if (typeof val === 'string') {
        const trimmed = val.trim()
        return trimmed.length > 0 ? trimmed : null
      }
      if (val === null) return null
    }
    return undefined
  }

  const pickNumber = (...keys: string[]): number | null | undefined => {
    for (const key of keys) {
      if (!(key in candidate)) continue
      const val = candidate[key]
      if (val === null || val === '') return null
      const num = typeof val === 'number' ? val : Number(val)
      if (Number.isFinite(num)) return num
    }
    return undefined
  }

  const normalizeGoals = (): string | null | undefined => {
    const keys = ['goals', 'fitnessGoals', 'fitness_goals', 'fitnessGoal', 'fitness_goal', 'goal']
    for (const key of keys) {
      if (!(key in candidate)) continue
      const val = candidate[key]
      if (val === null) return null
      if (typeof val === 'string') {
        const trimmed = val.trim()
        return trimmed.length > 0 ? trimmed : null
      }
      if (Array.isArray(val)) {
        const joined = val.map((item) => String(item).trim()).filter(Boolean).join(', ')
        return joined.length > 0 ? joined : null
      }
    }
    return undefined
  }

  const rawGender = pickString('gender')
  const normalizedGender =
    rawGender && ['MALE', 'FEMALE', 'OTHER'].includes(rawGender.toUpperCase())
      ? (rawGender.toUpperCase() as 'MALE' | 'FEMALE' | 'OTHER')
      : rawGender === null
        ? null
        : undefined
  const avatarUrl = pickString('avatarUrl', 'avatar_url', 'photoUrl', 'photo_url', 'profileImage', 'profile_image')
  const phone = pickString('phone', 'phoneNumber', 'phone_number')
  const dateOfBirth = pickString('dateOfBirth', 'date_of_birth', 'dob')
  const address = pickString('address')
  const specialization = pickString('specialization', 'specialty')
  const bio = pickString('bio', 'about', 'trainerBio', 'trainer_bio')
  const dietaryPreference = pickString('dietaryPreference', 'dietary_preference', 'dietPreference', 'diet_preference')
  const goals = normalizeGoals()
  const experience = pickNumber('experience', 'experienceYears', 'experience_years', 'yearsOfExperience', 'years_of_experience')
  const heightCm = pickNumber('heightCm', 'height_cm', 'height')
  const weightKg = pickNumber('weightKg', 'weight_kg', 'weight')

  return {
    ...(candidate as unknown as SharedMemberProfile),
    memberId: resolvedMemberId,
    role: rawRole as 'TRAINER' | 'CLIENT',
    status: rawStatus as 'ACTIVE' | 'INACTIVE' | 'SUSPENDED',
    ...(phone !== undefined && { phone }),
    ...(dateOfBirth !== undefined && { dateOfBirth }),
    ...(normalizedGender !== undefined && { gender: normalizedGender }),
    ...(address !== undefined && { address }),
    ...(avatarUrl !== undefined && { avatarUrl }),
    ...(specialization !== undefined && { specialization }),
    ...(experience !== undefined && { experience: experience === null ? null : Math.round(experience) }),
    ...(bio !== undefined && { bio }),
    ...(heightCm !== undefined && { heightCm }),
    ...(weightKg !== undefined && { weightKg }),
    ...(goals !== undefined && { goals }),
    ...(dietaryPreference !== undefined && { dietaryPreference }),
    associatedGymId,
    activeMembership: rawMembership
      ? {
          planName:
            (typeof rawMembership.planName === 'string' && rawMembership.planName) ||
            (typeof rawMembership.plan_name === 'string' && rawMembership.plan_name) ||
            'Membership Plan',
          amount:
            typeof rawMembership.amount === 'number'
              ? rawMembership.amount
              : Number(rawMembership.amount) || 0,
          startDate:
            (typeof rawMembership.startDate === 'string' && rawMembership.startDate) ||
            (typeof rawMembership.start_date === 'string' && rawMembership.start_date) ||
            undefined,
          endDate:
            (typeof rawMembership.endDate === 'string' && rawMembership.endDate) ||
            (typeof rawMembership.end_date === 'string' && rawMembership.end_date) ||
            undefined,
          status:
            typeof rawMembership.status === 'string'
              ? rawMembership.status.toUpperCase()
              : 'ACTIVE',
        }
      : null,
  }
}

async function callSharedApi<T>(
  path: string,
  options: RequestInit = {},
  errorContext: 'member' | 'gym_registration' | 'payment' | 'allocation' = 'member',
  adminId?: string | null,
  targetGymId?: string | null
): Promise<T> {
  const { baseUrl, apiKey, gymId, timeoutMs } = await getIntegrationConfig(targetGymId)

  assertNoConflictingGymIdInBody(options.body, gymId)
  const sanitizedHeaders = sanitizeIntegrationHeaders(options.headers)

  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'Content-Type': 'application/json',
        ...sanitizedHeaders,
        'X-Integration-API-Key': apiKey,
        ...(adminId && adminId !== 'admin_system' ? { 'X-Admin-Id': adminId } : {}),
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
    await parseErrorAndThrow(response, errorContext)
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
   * Read-only health check verifying that the configured X-Integration-API-Key
   * is accepted by the shared backend and bound to the expected gym_id.
   */
  async checkIntegrationHealth(targetGymId?: string | null): Promise<SharedIntegrationHealth> {
    const start = Date.now()
    let configuredGymId: string | null = targetGymId || null

    try {
      const { baseUrl, apiKey, gymId, timeoutMs } = await getIntegrationConfig(targetGymId)
      configuredGymId = gymId

      const response = await fetch(`${baseUrl}/api/integration/payments/pending`, {
        method: 'GET',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          'Content-Type': 'application/json',
          'X-Integration-API-Key': apiKey,
        },
        cache: 'no-store',
      })

      const latencyMs = Date.now() - start
      let payload: Record<string, unknown> = {}
      try {
        payload = (await response.json()) as Record<string, unknown>
      } catch {
        // Non-JSON response
      }

      if (!response.ok) {
        const msg =
          (typeof payload.message === 'string' && payload.message) ||
          (typeof payload.error === 'string' && payload.error) ||
          `HTTP ${response.status}`
        return {
          healthy: false,
          statusCode: response.status,
          boundGymId: null,
          configuredGymId,
          gymIdMatches: false,
          pendingPaymentsCount: null,
          latencyMs,
          error: msg,
        }
      }

      const boundGymId =
        (typeof payload.gym_id === 'string' && payload.gym_id) ||
        (typeof payload.gymId === 'string' && payload.gymId) ||
        null
      const pendingPaymentsCount =
        typeof payload.count === 'number'
          ? payload.count
          : Array.isArray(payload.data)
            ? payload.data.length
            : null
      const gymIdMatches = Boolean(
        !configuredGymId || !boundGymId || configuredGymId === boundGymId
      )

      return {
        healthy: gymIdMatches,
        statusCode: response.status,
        boundGymId,
        configuredGymId,
        gymIdMatches,
        pendingPaymentsCount,
        latencyMs,
        ...(gymIdMatches
          ? {}
          : {
              error: `API key is bound to gym ${boundGymId}, which conflicts with configured gym ${configuredGymId}.`,
            }),
      }
    } catch (err) {
      return {
        healthy: false,
        statusCode: err instanceof SharedApiError ? err.statusCode : 503,
        boundGymId: null,
        configuredGymId,
        gymIdMatches: false,
        pendingPaymentsCount: null,
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : 'Unable to reach shared backend.',
      }
    }
  },

  /**
   * Read public membership plans exposed by the shared Client app endpoint.
   */
  async getMembershipPlans(gymId?: string | null): Promise<SharedMembershipPlan[]> {
    try {
      const baseUrl = getBaseUrl()
      const query = gymId ? `?gym_id=${encodeURIComponent(gymId)}` : ''
      const response = await fetch(`${baseUrl}/api/memberships/plans${query}`, {
        method: 'GET',
        signal: AbortSignal.timeout(getTimeoutMs()),
        cache: 'no-store',
      })
      if (!response.ok) return []
      const payload = (await response.json()) as Record<string, unknown>
      const items = Array.isArray(payload.data) ? payload.data : Array.isArray(payload) ? payload : []
      return items.map((item) => {
        const raw = item as Record<string, unknown>
        return {
          id: String(raw.id || ''),
          gymId:
            (typeof raw.gym_id === 'string' && raw.gym_id) ||
            (typeof raw.gymId === 'string' && raw.gymId) ||
            null,
          name: String(raw.name || 'Membership Plan'),
          tier: String(raw.tier || 'Standard'),
          durationMonths: Number(raw.duration_months ?? raw.durationMonths ?? 1) || 1,
          price: Number(raw.price ?? 0) || 0,
          includesTrainer: Boolean(raw.includes_trainer ?? raw.includesTrainer ?? false),
          benefits: Array.isArray(raw.benefits) ? raw.benefits.map(String) : [],
          isActive: raw.is_active !== false && raw.isActive !== false,
        }
      })
    } catch {
      return []
    }
  },

  /**
   * Validate and associate an existing Trainer or Client with this gym
   * via the authoritative shared Trainer/Client application.
   */
  async recruitMember(
    memberId: string,
    expectedRole: 'TRAINER' | 'CLIENT',
    adminId?: string | null,
    targetGymId?: string | null
  ): Promise<SharedMemberProfile> {
    const { gymId: localGymId } = await getIntegrationConfig(targetGymId)
    let rawResponse: Record<string, unknown>
    try {
      rawResponse = await callSharedApi<Record<string, unknown>>(
        '/api/integration/gym/recruit',
        {
          method: 'POST',
          body: JSON.stringify({
            memberId: memberId.trim(),
            expectedRole,
          }),
        },
        'member',
        adminId,
        targetGymId
      )
    } catch (err) {
      // If already associated with THIS gym on the shared backend but missing locally,
      // fetch their profile so the Owner Dashboard can sync them into local users.
      if (err instanceof SharedApiError && err.statusCode === 409) {
        const existingProfile = await this.getMemberProfile(memberId.trim(), targetGymId)
        if (
          existingProfile &&
          (!localGymId ||
            !existingProfile.associatedGymId ||
            existingProfile.associatedGymId === localGymId)
        ) {
          rawResponse = existingProfile as unknown as Record<string, unknown>
        } else {
          throw err
        }
      } else {
        throw err
      }
    }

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
    _role?: 'TRAINER' | 'CLIENT',
    adminId?: string | null,
    targetGymId?: string | null
  ): Promise<void> {
    void _role
    await callSharedApi(
      '/api/integration/gym/disassociate',
      {
        method: 'POST',
        body: JSON.stringify({
          memberId: memberId.trim(),
        }),
      },
      'member',
      adminId,
      targetGymId
    )
  },

  /**
   * Fetch global profile and fitness metadata for an associated member.
   * Returns null if integration is unavailable so UI can degrade gracefully.
   */
  async getMemberProfile(
    memberId: string,
    targetGymId?: string | null
  ): Promise<SharedMemberProfile | null> {
    try {
      const rawResponse = await callSharedApi<Record<string, unknown>>(
        `/api/integration/members/${encodeURIComponent(memberId.trim())}`,
        { method: 'GET' },
        'member',
        null,
        targetGymId
      )
      return unwrapMemberProfile(rawResponse, memberId.trim())
    } catch {
      return null
    }
  },

  /**
   * Fetch pending cash membership payment requests for this gym.
   */
  async getPendingPayments(targetGymId?: string | null): Promise<SharedPaymentRequest[]> {
    const rawResponse = await callSharedApi<unknown>(
      '/api/integration/payments/pending',
      { method: 'GET' },
      'payment',
      null,
      targetGymId
    )

    let list: unknown[] = []
    if (Array.isArray(rawResponse)) {
      list = rawResponse
    } else if (rawResponse && typeof rawResponse === 'object') {
      const obj = rawResponse as Record<string, unknown>
      const knownKeys = [
        'requests',
        'paymentRequests',
        'payment_requests',
        'payments',
        'pendingPayments',
        'pending_payments',
        'items',
        'results',
        'rows',
      ]
      const matchedKey = knownKeys.find((k) => Array.isArray(obj[k]))
      if (matchedKey) {
        list = obj[matchedKey] as unknown[]
      } else {
        const anyArray = Object.values(obj).find((v) => Array.isArray(v))
        if (Array.isArray(anyArray)) {
          list = anyArray
        } else {
          console.warn(
            'Unexpected /api/integration/payments/pending response keys:',
            Object.keys(obj)
          )
        }
      }
    }

    return list.map((item) => normalizePaymentRequest(item as Record<string, unknown>))
  },

  /**
   * Confirm a pending cash membership payment request on the shared backend.
   */
  async confirmCashPayment(
    paymentRequestId: string,
    adminId?: string | null,
    targetGymId?: string | null
  ): Promise<SharedPaymentActionResponse> {
    const rawResponse = await callSharedApi<Record<string, unknown>>(
      '/api/integration/payments/confirm',
      {
        method: 'POST',
        body: JSON.stringify({ payment_request_id: paymentRequestId.trim() }),
      },
      'payment',
      adminId,
      targetGymId
    )

    const status = String(
      rawResponse.payment_status ?? rawResponse.status ?? 'CONFIRMED'
    ).toUpperCase() as SharedPaymentStatus

    return {
      paymentRequestId:
        (typeof rawResponse.payment_request_id === 'string' && rawResponse.payment_request_id) ||
        (typeof rawResponse.id === 'string' && rawResponse.id) ||
        paymentRequestId.trim(),
      status,
      message: typeof rawResponse.message === 'string' ? rawResponse.message : undefined,
    }
  },

  /**
   * Reject a pending cash membership payment request with a reason on the shared backend.
   */
  async rejectCashPayment(
    paymentRequestId: string,
    rejectionReason: string,
    adminId?: string | null,
    targetGymId?: string | null
  ): Promise<SharedPaymentActionResponse> {
    const rawResponse = await callSharedApi<Record<string, unknown>>(
      '/api/integration/payments/reject',
      {
        method: 'POST',
        body: JSON.stringify({
          payment_request_id: paymentRequestId.trim(),
          rejection_reason: rejectionReason.trim(),
        }),
      },
      'payment',
      adminId,
      targetGymId
    )

    const status = String(
      rawResponse.payment_status ?? rawResponse.status ?? 'REJECTED'
    ).toUpperCase() as SharedPaymentStatus

    return {
      paymentRequestId:
        (typeof rawResponse.payment_request_id === 'string' && rawResponse.payment_request_id) ||
        (typeof rawResponse.id === 'string' && rawResponse.id) ||
        paymentRequestId.trim(),
      status,
      message: typeof rawResponse.message === 'string' ? rawResponse.message : undefined,
    }
  },

  /**
   * Sync a trainer-client allocation to the shared Vyayamai backend.
   */
  async assignTrainer(
    trainerMemberId: string,
    clientMemberId: string,
    adminId?: string | null,
    targetGymId?: string | null
  ): Promise<void> {
    await callSharedApi(
      '/api/integration/allocations/assign',
      {
        method: 'POST',
        body: JSON.stringify({
          trainerMemberId: trainerMemberId.trim(),
          clientMemberId: clientMemberId.trim(),
        }),
      },
      'allocation',
      adminId,
      targetGymId
    )
  },

  /**
   * Sync trainer-client unassignment to the shared Vyayamai backend.
   */
  async unassignTrainer(
    trainerMemberId: string,
    clientMemberId: string,
    adminId?: string | null,
    targetGymId?: string | null
  ): Promise<void> {
    await callSharedApi(
      '/api/integration/allocations/unassign',
      {
        method: 'POST',
        body: JSON.stringify({
          trainerMemberId: trainerMemberId.trim(),
          clientMemberId: clientMemberId.trim(),
        }),
      },
      'allocation',
      adminId,
      targetGymId
    )
  },
}

function normalizePaymentRequest(raw: Record<string, unknown>): SharedPaymentRequest {
  const client = (raw.client && typeof raw.client === 'object' ? raw.client : {}) as Record<string, unknown>
  const plan = (raw.plan && typeof raw.plan === 'object' ? raw.plan : {}) as Record<string, unknown>

  const id =
    (typeof raw.id === 'string' && raw.id) ||
    (typeof raw.payment_request_id === 'string' && raw.payment_request_id) ||
    (typeof raw.paymentRequestId === 'string' && raw.paymentRequestId) ||
    ''

  const clientName =
    (typeof raw.clientName === 'string' && raw.clientName) ||
    (typeof raw.client_name === 'string' && raw.client_name) ||
    (typeof client.name === 'string' && client.name) ||
    'Unknown Client'

  const clientMemberId =
    (typeof raw.clientMemberId === 'string' && raw.clientMemberId) ||
    (typeof raw.client_member_id === 'string' && raw.client_member_id) ||
    (typeof raw.memberId === 'string' && raw.memberId) ||
    (typeof raw.member_id === 'string' && raw.member_id) ||
    (typeof client.memberId === 'string' && client.memberId) ||
    (typeof client.member_id === 'string' && client.member_id) ||
    '—'

  const planName =
    (typeof raw.planName === 'string' && raw.planName) ||
    (typeof raw.plan_name === 'string' && raw.plan_name) ||
    (typeof raw.membership_plan === 'string' && raw.membership_plan) ||
    (typeof plan.name === 'string' && plan.name) ||
    'Membership Plan'

  const durationMonthsRaw = raw.duration_months ?? raw.durationMonths ?? plan.duration_months ?? plan.durationMonths
  const parsedMonths =
    typeof durationMonthsRaw === 'number'
      ? durationMonthsRaw
      : Number(durationMonthsRaw)
  const durationMonths =
    Number.isFinite(parsedMonths) && parsedMonths > 0 ? parsedMonths : null

  const durationRaw =
    raw.duration ??
    raw.membership_duration ??
    raw.durationDays ??
    raw.duration_days ??
    plan.durationDays ??
    plan.duration_days
  const duration = durationMonths
    ? `${durationMonths} ${durationMonths === 1 ? 'month' : 'months'}`
    : typeof durationRaw === 'number'
      ? `${durationRaw} days`
      : typeof durationRaw === 'string' && durationRaw
        ? durationRaw
        : '—'

  const trainerRaw =
    raw.includes_trainer ??
    raw.includesTrainer ??
    raw.trainerOption ??
    raw.trainer_option ??
    raw.withTrainer ??
    raw.with_trainer ??
    raw.includeTrainer
  const includesTrainer =
    typeof trainerRaw === 'boolean'
      ? trainerRaw
      : typeof trainerRaw === 'string'
        ? trainerRaw.toLowerCase().includes('with trainer')
        : false
  const trainerOption =
    typeof trainerRaw === 'boolean'
      ? trainerRaw
        ? 'With Trainer'
        : 'Without Trainer'
      : typeof trainerRaw === 'string' && trainerRaw
        ? trainerRaw
        : 'Without Trainer'

  const amountRaw = raw.amount ?? raw.payableAmount ?? raw.payable_amount ?? 0
  const amount = typeof amountRaw === 'number' ? amountRaw : Number(amountRaw) || 0

  const paymentMethod =
    (typeof raw.paymentMethod === 'string' && raw.paymentMethod) ||
    (typeof raw.payment_method === 'string' && raw.payment_method) ||
    'CASH'

  const rawStatus = String(
    raw.paymentStatus ?? raw.payment_status ?? raw.status ?? 'PENDING_ADMIN_CONFIRMATION'
  ).toUpperCase()
  const status: SharedPaymentStatus =
    rawStatus === 'CONFIRMED' || rawStatus === 'REJECTED'
      ? rawStatus
      : 'PENDING_ADMIN_CONFIRMATION'

  const createdAt =
    (typeof raw.createdAt === 'string' && raw.createdAt) ||
    (typeof raw.created_at === 'string' && raw.created_at) ||
    new Date().toISOString()

  return {
    id,
    clientName,
    clientMemberId,
    gymId:
      (typeof raw.gymId === 'string' && raw.gymId) ||
      (typeof raw.gym_id === 'string' && raw.gym_id) ||
      null,
    planId:
      (typeof raw.planId === 'string' && raw.planId) ||
      (typeof raw.plan_id === 'string' && raw.plan_id) ||
      null,
    planName,
    planTier:
      (typeof raw.planTier === 'string' && raw.planTier) ||
      (typeof raw.plan_tier === 'string' && raw.plan_tier) ||
      null,
    duration,
    durationMonths,
    trainerOption,
    includesTrainer,
    amount,
    paymentMethod,
    status,
    notes: typeof raw.notes === 'string' && raw.notes ? raw.notes : null,
    createdAt,
    rejectionReason:
      (typeof raw.rejectionReason === 'string' && raw.rejectionReason) ||
      (typeof raw.rejection_reason === 'string' && raw.rejection_reason) ||
      null,
  }
}
