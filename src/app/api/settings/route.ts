import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth'
import { RESERVED_CREDENTIAL_KEYS, resolveActiveGymId } from '@/lib/gym-credentials'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
import { successResponse, errorResponse } from '@/lib/api-response'

const ALLOWED_SETTINGS_KEYS = new Set([
  'gymName',
  'gymAddress',
  'gymPhone',
  'gymEmail',
  'gymCity',
  'gymState',
  'gymPincode',
  'gymLogoUrl',
  'notificationAlerts',
  'billingCurrency',
])

// GET /api/settings — Retrieve safe gym configuration settings (never returns secrets)
export async function GET(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) {
      return errorResponse('Unauthorized. Admin access only.', 401)
    }

    const settingsList = await prisma.gymSettings.findMany({
      where: {
        key: { notIn: Array.from(RESERVED_CREDENTIAL_KEYS) },
      },
    })

    // Format list as a key-value record
    const settingsRecord: Record<string, string> = {}
    settingsList.forEach((s) => {
      settingsRecord[s.key] = s.value
    })

    // Return defaults if empty
    const defaults = {
      gymName: settingsRecord.gymName || 'Vyayam AI Studio',
      gymAddress: settingsRecord.gymAddress || 'Mumbai, Maharashtra, India',
      gymPhone: settingsRecord.gymPhone || '+91 98765 43210',
      notificationAlerts: settingsRecord.notificationAlerts || 'true',
      billingCurrency: settingsRecord.billingCurrency || 'INR',
    }

    return successResponse(defaults)
  } catch (error) {
    console.error('GET /api/settings error:', error)
    return errorResponse('Failed to fetch settings', 500)
  }
}

// PUT /api/settings — Bulk update non-secret configuration settings
export async function PUT(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) {
      return errorResponse('Unauthorized. Admin access only.', 401)
    }

    const body = (await request.json()) as Record<string, unknown>
    if (!body || typeof body !== 'object') {
      return errorResponse('Invalid settings payload', 422)
    }

    const entries = Object.entries(body).filter(([key]) => {
      if (RESERVED_CREDENTIAL_KEYS.has(key)) return false
      return ALLOWED_SETTINGS_KEYS.has(key)
    })

    if (entries.length === 0) {
      return errorResponse('No valid updatable settings fields provided', 422)
    }

    // Execute bulk upsert in a database transaction
    const updatedSettings = await prisma.$transaction(async (tx) => {
      const promises = entries.map(([key, value]) =>
        tx.gymSettings.upsert({
          where: { key },
          update: { value: String(value ?? '') },
          create: { key, value: String(value ?? '') },
        })
      )
      return Promise.all(promises)
    })

    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { gymId: true },
    })
    const activeGymId = await resolveActiveGymId(admin?.gymId)

    await recordAdminAuditLog({
      adminId: session.userId,
      gymId: activeGymId,
      action: 'SETTINGS_UPDATED',
      entityType: 'gym_settings',
      entityId: activeGymId,
      details: { updatedKeys: entries.map(([k]) => k) },
      ipAddress: getRequestIp(request.headers),
    })

    return successResponse(updatedSettings, 'Settings updated successfully')
  } catch (error) {
    console.error('PUT /api/settings error:', error)
    return errorResponse('Failed to save settings', 500)
  }
}
