import prisma from '@/lib/prisma'

export const GYM_CREDENTIAL_KEYS = {
  GYM_ID: 'gym_id',
  INTEGRATION_API_KEY: 'integration_api_key',
  REGISTERED_AT: 'gym_registered_at',
} as const

export interface PersistedGymCredentials {
  gymId: string | null
  integrationApiKey: string | null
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

export interface SaveGymRegistrationInput {
  gymId: string
  rawApiKey: string
  registeredAt: string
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
 * Persist gym registration credentials and profile atomically in GymSettings.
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
  })
}
