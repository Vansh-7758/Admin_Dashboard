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
 * Server-only helper to read persisted gym registration credentials from GymSettings.
 * Never expose integrationApiKey to client components or API responses.
 */
export async function getPersistedGymCredentials(): Promise<PersistedGymCredentials> {
  const rows = await prisma.gymSettings.findMany({
    where: {
      key: {
        in: [
          GYM_CREDENTIAL_KEYS.GYM_ID,
          GYM_CREDENTIAL_KEYS.INTEGRATION_API_KEY,
          GYM_CREDENTIAL_KEYS.REGISTERED_AT,
        ],
      },
    },
  })

  const map: Record<string, string> = {}
  for (const row of rows) {
    map[row.key] = row.value
  }

  return {
    gymId: map[GYM_CREDENTIAL_KEYS.GYM_ID] || null,
    integrationApiKey: map[GYM_CREDENTIAL_KEYS.INTEGRATION_API_KEY] || null,
    registeredAt: map[GYM_CREDENTIAL_KEYS.REGISTERED_AT] || null,
  }
}

/**
 * Safe metadata-only status suitable for Admin API responses and health checks.
 */
export async function getSafeGymCredentialStatus(): Promise<SafeGymCredentialStatus> {
  const persisted = await getPersistedGymCredentials()
  const envGymId = process.env.GYM_ID?.trim() || null
  const envApiKey = process.env.SHARED_APP_API_KEY?.trim() || null
  const hasDbKey = Boolean(persisted.integrationApiKey)
  const hasApiKey = hasDbKey || Boolean(envApiKey)
  const gymId = persisted.gymId || envGymId || null
  const gymIdMismatch = Boolean(persisted.gymId && envGymId && persisted.gymId !== envGymId)

  return {
    isRegistered: Boolean(gymId && hasApiKey),
    gymId,
    envGymId,
    hasApiKey,
    apiKeySource: hasDbKey ? 'database' : envApiKey ? 'env' : 'none',
    gymIdMismatch,
    registeredAt: persisted.registeredAt,
  }
}

/**
 * Resolve the authoritative gymId for the currently active deployment.
 */
export async function resolveActiveGymId(adminGymId?: string | null): Promise<string | null> {
  if (adminGymId) return adminGymId
  const persisted = await getPersistedGymCredentials()
  return persisted.gymId || process.env.GYM_ID?.trim() || null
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
 */
export async function saveGymRegistration(
  data: SaveGymRegistrationInput
): Promise<void> {
  const entries: Array<[string, string]> = [
    [GYM_CREDENTIAL_KEYS.GYM_ID, data.gymId],
    [GYM_CREDENTIAL_KEYS.INTEGRATION_API_KEY, data.rawApiKey],
    [GYM_CREDENTIAL_KEYS.REGISTERED_AT, data.registeredAt],
    ['gymName', data.name],
  ]

  if (data.address !== undefined) entries.push(['gymAddress', data.address])
  if (data.phone !== undefined) entries.push(['gymPhone', data.phone])
  if (data.email !== undefined) entries.push(['gymEmail', data.email])
  if (data.city !== undefined) entries.push(['gymCity', data.city])
  if (data.state !== undefined) entries.push(['gymState', data.state])
  if (data.pincode !== undefined) entries.push(['gymPincode', data.pincode])
  if (data.logoUrl !== undefined) entries.push(['gymLogoUrl', data.logoUrl])

  await prisma.$transaction(async (tx) => {
    for (const [key, value] of entries) {
      await tx.gymSettings.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      })
    }

    // Ensure canonical gym row exists with owner_id linked
    await tx.gym.upsert({
      where: { id: data.gymId },
      update: {
        name: data.name,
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
