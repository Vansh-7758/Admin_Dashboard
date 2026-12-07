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

function getIntegrationConfig() {
  const baseUrl = process.env.SHARED_APP_API_URL?.replace(/\/+$/, '')
  const apiKey = process.env.SHARED_APP_API_KEY
  const gymId = process.env.GYM_ID

  if (!baseUrl || !apiKey || !gymId) {
    throw new SharedApiError(
      'Shared Trainer/Client integration service is not configured. Please contact support.',
      503,
      'INTEGRATION_NOT_CONFIGURED'
    )
  }

  return { baseUrl, apiKey, gymId }
}

async function callSharedApi<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const { baseUrl, apiKey, gymId } = getIntegrationConfig()

  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'x-gym-id': gymId,
        ...(options.headers || {}),
      },
      cache: 'no-store',
    })
  } catch {
    throw new SharedApiError(
      'Shared Trainer/Client integration service is currently unavailable. Please try again later.',
      503,
      'SERVICE_UNAVAILABLE'
    )
  }

  let payload: Record<string, unknown> = {}
  try {
    payload = (await response.json()) as Record<string, unknown>
  } catch {
    // Non-JSON response
  }

  if (!response.ok) {
    const serverMessage =
      typeof payload.message === 'string' ? payload.message : undefined

    if (response.status === 404) {
      throw new SharedApiError(
        serverMessage || 'Invalid Member ID. No matching account was found.',
        404,
        'INVALID_MEMBER_ID'
      )
    }
    if (response.status === 409) {
      throw new SharedApiError(
        serverMessage || 'This member is already associated with a gym.',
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
        serverMessage || 'Member validation failed.',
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

  return (payload.data ?? payload) as T
}

export const sharedAppApi = {
  getGymId(): string | null {
    return process.env.GYM_ID || null
  },

  /**
   * Validate and associate an existing Trainer or Client with this gym
   * via the authoritative shared Trainer/Client application.
   */
  async recruitMember(
    memberId: string,
    expectedRole: 'TRAINER' | 'CLIENT'
  ): Promise<SharedMemberProfile> {
    const { gymId } = getIntegrationConfig()
    const profile = await callSharedApi<SharedMemberProfile>(
      '/api/integration/gym/recruit',
      {
        method: 'POST',
        body: JSON.stringify({
          memberId: memberId.trim(),
          expectedRole,
          gymId,
        }),
      }
    )

    if (profile.role !== expectedRole) {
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

    if (profile.associatedGymId && profile.associatedGymId !== gymId) {
      throw new SharedApiError(
        'This account is already associated with another gym.',
        409,
        'EXISTING_GYM_ASSOCIATION'
      )
    }

    return profile
  },

  /**
   * Remove a trainer or client's association with this gym without deleting
   * their global account in the shared application.
   */
  async disassociateMember(
    memberId: string,
    role: 'TRAINER' | 'CLIENT'
  ): Promise<void> {
    const { gymId } = getIntegrationConfig()
    await callSharedApi('/api/integration/gym/disassociate', {
      method: 'POST',
      body: JSON.stringify({
        memberId,
        role,
        gymId,
      }),
    })
  },

  /**
   * Fetch global profile and fitness metadata for an associated member.
   * Returns null if integration is unavailable so UI can degrade gracefully.
   */
  async getMemberProfile(memberId: string): Promise<SharedMemberProfile | null> {
    try {
      return await callSharedApi<SharedMemberProfile>(
        `/api/integration/members/${encodeURIComponent(memberId)}`,
        { method: 'GET' }
      )
    } catch {
      return null
    }
  },
}
