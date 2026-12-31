import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { RESERVED_CREDENTIAL_KEYS } from '@/lib/gym-credentials'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
import { successResponse, errorResponse } from '@/lib/api-response'

// GET /api/settings — Return strictly this admin's own gym settings (empty defaults for new accounts)
export async function GET(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) {
      return errorResponse('Unauthorized. Admin access only.', 401)
    }

    if (!scope.gym) {
      return successResponse({
        gymName: '',
        gymAddress: '',
        gymPhone: '',
        logoUrl: '',
        notificationAlerts: 'true',
        billingCurrency: 'INR',
      })
    }

    return successResponse({
      gymName: scope.gym.name || '',
      gymAddress: scope.gym.address || '',
      gymPhone: scope.gym.phone || '',
      logoUrl: scope.gym.logoUrl || '',
      notificationAlerts: scope.gym.notificationAlerts ? 'true' : 'false',
      billingCurrency: scope.gym.billingCurrency || 'INR',
    })
  } catch (error) {
    console.error('GET /api/settings error:', error)
    return errorResponse('Failed to fetch settings', 500)
  }
}

// PUT /api/settings — Update strictly this admin's own gym settings (never modifies global or other gyms)
export async function PUT(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) {
      return errorResponse('Unauthorized. Admin access only.', 401)
    }

    if (!scope.gymId) {
      return errorResponse('Please register your gym first before saving gym settings.', 400)
    }

    const body = (await request.json()) as Record<string, unknown>
    if (!body || typeof body !== 'object') {
      return errorResponse('Invalid settings payload', 422)
    }

    for (const key of Object.keys(body)) {
      if (RESERVED_CREDENTIAL_KEYS.has(key)) {
        return errorResponse('Credential keys cannot be modified via settings.', 403)
      }
    }

    const updateData: Record<string, unknown> = {}
    const updatedKeys: string[] = []

    if (typeof body.gymName === 'string' && body.gymName.trim()) {
      updateData.name = body.gymName.trim()
      updatedKeys.push('gymName')
    }
    if (typeof body.gymAddress === 'string') {
      updateData.address = body.gymAddress.trim() || null
      updatedKeys.push('gymAddress')
    }
    if (typeof body.gymPhone === 'string') {
      updateData.phone = body.gymPhone.trim() || null
      updatedKeys.push('gymPhone')
    }
    if (typeof body.logoUrl === 'string') {
      const trimmedLogo = body.logoUrl.trim()
      if (trimmedLogo === '') {
        updateData.logoUrl = null
        updatedKeys.push('logoUrl')
      } else if (trimmedLogo.length > 2_000_000) {
        return errorResponse('Logo image is too large (max 1 MB recommended).', 422)
      } else {
        let isValidLogoUrl = false
        if (trimmedLogo.startsWith('/') && !trimmedLogo.startsWith('//')) {
          isValidLogoUrl = true
        } else if (/^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(trimmedLogo)) {
          isValidLogoUrl = true
        } else {
          try {
            const parsedUrl = new URL(trimmedLogo)
            isValidLogoUrl = parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:'
          } catch {
            isValidLogoUrl = false
          }
        }
        if (!isValidLogoUrl) {
          return errorResponse('Logo must be a valid http(s) URL, relative path, or PNG/JPG/WEBP/GIF image.', 422)
        }
        updateData.logoUrl = trimmedLogo
        updatedKeys.push('logoUrl')
      }
    }
    if (body.notificationAlerts !== undefined) {
      updateData.notificationAlerts =
        body.notificationAlerts === true || body.notificationAlerts === 'true'
      updatedKeys.push('notificationAlerts')
    }
    if (typeof body.billingCurrency === 'string' && body.billingCurrency.trim()) {
      updateData.billingCurrency = body.billingCurrency.trim()
      updatedKeys.push('billingCurrency')
    }

    if (updatedKeys.length === 0) {
      return errorResponse('No valid updatable settings fields provided', 422)
    }

    const updated = await prisma.gym.update({
      where: { id: scope.gymId },
      data: updateData,
      select: {
        name: true,
        address: true,
        phone: true,
        logoUrl: true,
        notificationAlerts: true,
        billingCurrency: true,
      },
    })

    await recordAdminAuditLog({
      adminId: scope.adminId,
      gymId: scope.gymId,
      action: 'SETTINGS_UPDATED',
      entityType: 'gym',
      entityId: scope.gymId,
      details: { updatedKeys },
      ipAddress: getRequestIp(request.headers),
    })

    return successResponse(
      {
        gymName: updated.name,
        gymAddress: updated.address || '',
        gymPhone: updated.phone || '',
        logoUrl: updated.logoUrl || '',
        notificationAlerts: updated.notificationAlerts ? 'true' : 'false',
        billingCurrency: updated.billingCurrency,
      },
      'Settings updated successfully'
    )
  } catch (error) {
    console.error('PUT /api/settings error:', error)
    return errorResponse('Failed to save settings', 500)
  }
}
