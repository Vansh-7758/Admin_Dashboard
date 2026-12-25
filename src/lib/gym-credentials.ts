import prisma from '@/lib/prisma'

export const GYM_CREDENTIAL_KEYS = {
  GYM_ID: 'gym_id',
  INTEGRATION_API_KEY: 'integration_api_key',
  REGISTERED_AT: 'gym_registered_at',
} as const

export const RESERVED_CREDENTIAL_KEYS = new Set<string>([
  GYM_CREDENTIAL_KEYS.GYM_ID,
  GYM_CREDENTIAL_KEYS.INTEGRATION_API_KEY,
  GYM_CREDENTIAL_KEYS.REGISTERED_AT,
])

export interface PersistedGymCredentials {
  gymId: string | null
  integrationApiKey: string | null
  registeredAt: string | null
}

export interface SafeGymCredentialStatus {
  isRegistered: boolean
  gymId: string | null
  envGymId: string | null
  hasApiKey: boolean
  apiKeySource: 'database' | 'env' | 'none'
  gymIdMismatch: boolean
  registeredAt: string | null
}

/**
 * Server-only helper to read per-gym registration credentials STRICTLY for the specified gymId.
 * Never returns another gym's credentials when gymId is null.
 */
export async function getPersistedGymCredentials(
  gymId?: string | null
): Promise<PersistedGymCredentials> {
  if (!gymId) {
    return { gymId: null, integrationApiKey: null, registeredAt: null }
  }

  const gym = await prisma.gym.findUnique({
    where: { id: gymId },
    select: {
      id: true,
      integrationApiKey: true,
      registeredAt: true,
    },
  })

  if (!gym) {
    return { gymId: null, integrationApiKey: null, registeredAt: null }
  }

  return {
    gymId: gym.id,
    integrationApiKey: gym.integrationApiKey || null,
    registeredAt: gym.registeredAt ? gym.registeredAt.toISOString() : null,
  }
}

/**
 * Safe metadata-only status suitable for Admin API responses and health checks.
 * Scoped strictly to the logged-in admin's gymId.
 */
export async function getSafeGymCredentialStatus(
  adminGymId?: string | null
): Promise<SafeGymCredentialStatus> {
  const persisted = await getPersistedGymCredentials(adminGymId)
  const envGymId = process.env.GYM_ID?.trim() || null
  const envMatchesThisGym = Boolean(adminGymId && envGymId && adminGymId === envGymId)
  const envApiKey = envMatchesThisGym ? process.env.SHARED_APP_API_KEY?.trim() || null : null
  const hasDbKey = Boolean(persisted.integrationApiKey)
  const hasApiKey = hasDbKey || Boolean(envApiKey)
  const gymId = persisted.gymId || null
  const gymIdMismatch = Boolean(persisted.gymId && envGymId && persisted.gymId !== envGymId)

  return {
    isRegistered: Boolean(gymId && hasApiKey),
    gymId,
    envGymId: adminGymId ? envGymId : null,
    hasApiKey,
    apiKeySource: hasDbKey ? 'database' : envApiKey ? 'env' : 'none',
    gymIdMismatch,
    registeredAt: persisted.registeredAt,
  }
}

/**
 * Resolve ONLY the authenticated admin's own gymId.
 * Never falls back to global gym_settings or env GYM_ID.
 */
export async function resolveActiveGymId(adminGymId?: string | null): Promise<string | null> {
  return adminGymId || null
}

export interface SaveGymRegistrationInput {
  gymId: string
  rawApiKey: string
  registeredAt: string
  ownerId?: string | null
  name: string
  address?: string
  phone?: string
  email?: string
  city?: string
  state?: string
  pincode?: string
  logoUrl?: string
}

/**
 * Persist gym registration credentials, gyms table row, and owner users.gym_id atomically.
 * Credentials are stored strictly per-gym on public.gyms (never overwriting another gym's keys).
 */
export async function saveGymRegistration(
  data: SaveGymRegistrationInput
): Promise<void> {
  const regDate = new Date(data.registeredAt)

  await prisma.$transaction(async (tx) => {
    await tx.gym.upsert({
      where: { id: data.gymId },
      update: {
        name: data.name,
        integrationApiKey: data.rawApiKey,
        registeredAt: regDate,
        ...(data.ownerId ? { ownerId: data.ownerId } : {}),
        ...(data.address !== undefined ? { address: data.address || null } : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.email !== undefined ? { email: data.email || null } : {}),
        ...(data.city !== undefined ? { city: data.city || null } : {}),
        ...(data.state !== undefined ? { state: data.state || null } : {}),
        ...(data.pincode !== undefined ? { pincode: data.pincode || null } : {}),
        ...(data.logoUrl !== undefined ? { logoUrl: data.logoUrl || null } : {}),
        isActive: true,
      },
      create: {
        id: data.gymId,
        name: data.name,
        ownerId: data.ownerId || null,
        integrationApiKey: data.rawApiKey,
        registeredAt: regDate,
        address: data.address || null,
        phone: data.phone || null,
        email: data.email || null,
        city: data.city || null,
        state: data.state || null,
        pincode: data.pincode || null,
        logoUrl: data.logoUrl || null,
        isActive: true,
      },
    })

    // Always link owner admin account to this gym
    if (data.ownerId) {
      await tx.user.update({
        where: { id: data.ownerId },
        data: { gymId: data.gymId },
      })
    }
  })
}
