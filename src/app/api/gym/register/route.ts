import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth'
import { registerGymSchema } from '@/lib/validators/gym'
import {
  getSafeGymCredentialStatus,
  getPersistedGymCredentials,
  saveGymRegistration,
} from '@/lib/gym-credentials'
import { seedDefaultPlansForGym } from '@/lib/default-plans'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { successResponse, errorResponse } from '@/lib/api-response'

// GET /api/gym/register — Return safe gym registration status (never expose secrets)
export async function GET(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const [credentials, profileRows] = await Promise.all([
      getSafeGymCredentialStatus(),
      prisma.gymSettings.findMany({
        where: {
          key: {
            in: [
              'gymName',
              'gymAddress',
              'gymPhone',
              'gymEmail',
              'gymCity',
              'gymState',
              'gymPincode',
              'gymLogoUrl',
            ],
          },
        },
      }),
    ])

    const profileMap: Record<string, string> = {}
    for (const row of profileRows) {
      profileMap[row.key] = row.value
    }

    return successResponse({
      isRegistered: credentials.isRegistered,
      gymId: credentials.gymId,
      hasApiKey: credentials.hasApiKey,
      apiKeySource: credentials.apiKeySource,
      gymIdMismatch: credentials.gymIdMismatch,
      registeredAt: credentials.registeredAt,
      profile: {
        name: profileMap.gymName || '',
        address: profileMap.gymAddress || '',
        phone: profileMap.gymPhone || '',
        email: profileMap.gymEmail || '',
        city: profileMap.gymCity || '',
        state: profileMap.gymState || '',
        pincode: profileMap.gymPincode || '',
        logoUrl: profileMap.gymLogoUrl || '',
      },
    })
  } catch (error) {
    console.error('GET /api/gym/register error:', error)
    return errorResponse('Failed to fetch gym registration status', 500)
  }
}

// POST /api/gym/register — One-time gym registration against shared Vyayamai backend
export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const existing = await getPersistedGymCredentials()
    if (existing.gymId || existing.integrationApiKey) {
      return errorResponse(
        'This gym deployment is already registered. Duplicate registration is not allowed.',
        409
      )
    }

    const body = await request.json()
    const parsed = registerGymSchema.safeParse(body)
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path.join('.')
        if (!fieldErrors[field]) fieldErrors[field] = []
        fieldErrors[field].push(issue.message)
      }
      return errorResponse('Validation failed', 422, fieldErrors)
    }

    const data = parsed.data

    const result = await sharedAppApi.registerGym({
      name: data.name,
      ...(data.address && { address: data.address }),
      ...(data.phone && { phone: data.phone }),
      ...(data.email && { email: data.email }),
      ...(data.city && { city: data.city }),
      ...(data.state && { state: data.state }),
      ...(data.pincode && { pincode: data.pincode }),
      ...(data.logoUrl && { logoUrl: data.logoUrl }),
      ownerName: session.name,
      ownerEmail: session.email,
    })

    const gymId = result?.gym?.id
    const rawApiKey = result?.integrationKey?.rawKey
    if (!gymId || !rawApiKey) {
      return errorResponse(
        'Shared backend returned an incomplete gym registration response.',
        502
      )
    }

    const registeredAt = new Date().toISOString()

    try {
      await saveGymRegistration({
        gymId,
        rawApiKey,
        registeredAt,
        ownerId: session.userId,
        name: result.gym.name || data.name,
        address: data.address,
        phone: data.phone,
        email: data.email,
        city: data.city,
        state: data.state,
        pincode: data.pincode,
        logoUrl: data.logoUrl,
      })

      // Seed default membership plans idempotently for newly onboarded gym
      await seedDefaultPlansForGym(gymId)

      await recordAdminAuditLog({
        adminId: session.userId,
        gymId,
        action: 'GYM_REGISTERED',
        entityType: 'gym',
        entityId: gymId,
        details: { gymName: result.gym.name || data.name },
        ipAddress: getRequestIp(request.headers),
      })
    } catch (persistError) {
      console.error('Local gym credential persistence failed after shared registration:', persistError)
      return errorResponse(
        `Gym was registered on the shared platform (Gym ID: ${gymId}), but saving credentials locally failed. Do not retry registration; contact support to recover local settings.`,
        500
      )
    }

    return successResponse(
      {
        isRegistered: true,
        gymId,
        gymName: result.gym.name || data.name,
        registeredAt,
      },
      'Gym registered with Vyayamai shared platform successfully',
      201
    )
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('POST /api/gym/register error:', error)
    return errorResponse('Failed to register gym', 500)
  }
}
