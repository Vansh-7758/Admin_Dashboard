import { NextRequest } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
import { successResponse, errorResponse } from '@/lib/api-response'

const confirmPaymentSchema = z.object({
  paymentRequestId: z.string().trim().min(1, 'Payment request ID is required'),
  clientMemberId: z.string().trim().optional(),
  planName: z.string().trim().optional(),
  amount: z.number().nonnegative().optional(),
  duration: z.string().trim().optional(),
})

function computeMembershipEndDate(startDate: Date, duration?: string): Date {
  const endDate = new Date(startDate)
  if (!duration) {
    endDate.setMonth(endDate.getMonth() + 1)
    return endDate
  }
  const normalized = duration.toLowerCase()
  const match = normalized.match(/\d+/)
  const value = match ? Number.parseInt(match[0], 10) : 1
  const safeVal = Number.isFinite(value) && value > 0 ? value : 1

  if (normalized.includes('year') || normalized.includes('yr')) {
    endDate.setFullYear(endDate.getFullYear() + safeVal)
  } else if (normalized.includes('month') || normalized.includes('mo')) {
    endDate.setMonth(endDate.getMonth() + safeVal)
  } else {
    endDate.setDate(endDate.getDate() + safeVal)
  }
  return endDate
}

// POST /api/payments/confirm — Confirm cash payment via shared backend and sync local projection
export async function POST(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) {
      return errorResponse('Please register your gym in Settings before confirming payments.', 400)
    }
    const session = scope.session
    const activeGymId = scope.gymId

    const body = await request.json()
    const parsed = confirmPaymentSchema.safeParse(body)
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues[0]?.message || 'Invalid payment request ID',
        422
      )
    }

    const { paymentRequestId, clientMemberId, planName, amount, duration } = parsed.data

    // 1. Authoritative confirmation on Shared Vyayamai backend
    const result = await sharedAppApi.confirmCashPayment(paymentRequestId, session.userId, activeGymId)

    // 2. Sync confirmed membership projection locally so /memberships and /allocations reflect it
    if (clientMemberId && clientMemberId !== '—') {
      try {
        let localClient = await prisma.user.findFirst({
          where: { memberId: clientMemberId, role: 'CLIENT', isDeleted: false, gymId: activeGymId },
          select: { id: true, gymId: true },
        })

        if (!localClient) {
          const profile = await sharedAppApi.getMemberProfile(clientMemberId, activeGymId)
          if (profile && profile.email && profile.name) {
            const upserted = await prisma.user.upsert({
              where: { email: profile.email },
              update: {
                memberId: profile.memberId,
                name: profile.name,
                role: 'CLIENT',
                ...(activeGymId ? { gymId: activeGymId } : {}),
                status: 'ACTIVE',
                isDeleted: false,
                deletedAt: null,
              },
              create: {
                memberId: profile.memberId,
                name: profile.name,
                email: profile.email,
                passwordHash: '!SHARED_AUTH_MANAGED!',
                phone: profile.phone ?? null,
                role: 'CLIENT',
                gymId: activeGymId,
                status: 'ACTIVE',
              },
              select: { id: true, gymId: true },
            })
            localClient = upserted
          }
        }

        if (localClient) {
          const startDate = new Date()
          const endDate = computeMembershipEndDate(startDate, duration)

          await prisma.$transaction(async (tx) => {
            if (!localClient!.gymId && activeGymId) {
              await tx.user.update({
                where: { id: localClient!.id },
                data: { gymId: activeGymId },
              })
            }

            await tx.membership.updateMany({
              where: { clientId: localClient!.id, status: 'ACTIVE', isDeleted: false },
              data: { status: 'EXPIRED' },
            })

            await tx.membership.create({
              data: {
                clientId: localClient!.id,
                planName: planName || 'Membership Plan',
                amount: amount ?? 0,
                startDate,
                endDate,
                status: 'ACTIVE',
                notes: `Confirmed via Cash Payment Request (${paymentRequestId}) by admin ${session.userId}`,
              },
            })
          })
        }
      } catch (syncError) {
        console.error('Local membership projection sync warning:', syncError)
      }
    }

    await recordAdminAuditLog({
      adminId: session.userId,
      gymId: activeGymId,
      action: 'PAYMENT_CONFIRMED',
      entityType: 'membership_payment_request',
      entityId: paymentRequestId,
      details: {
        clientMemberId: clientMemberId || null,
        planName: planName || null,
        amount: amount ?? null,
        duration: duration || null,
      },
      ipAddress: getRequestIp(request.headers),
    })

    return successResponse(
      result,
      result.message || 'Cash payment confirmed and membership activated'
    )
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('POST /api/payments/confirm error:', error)
    return errorResponse('Failed to confirm cash payment', 500)
  }
}
