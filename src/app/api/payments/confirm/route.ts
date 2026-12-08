import { NextRequest } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { successResponse, errorResponse } from '@/lib/api-response'

const confirmPaymentSchema = z.object({
  paymentRequestId: z.string().trim().min(1, 'Payment request ID is required'),
  clientMemberId: z.string().trim().optional(),
  planName: z.string().trim().optional(),
  amount: z.number().nonnegative().optional(),
  duration: z.string().trim().optional(),
})

function parseDurationDays(duration?: string): number {
  if (!duration) return 30
  const match = duration.match(/\d+/)
  if (!match) return 30
  const days = Number.parseInt(match[0], 10)
  return Number.isFinite(days) && days > 0 ? days : 30
}

// POST /api/payments/confirm — Confirm cash payment via shared backend and sync local projection
export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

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
    const result = await sharedAppApi.confirmCashPayment(paymentRequestId)

    // 2. Sync confirmed membership projection locally so /memberships and /allocations reflect it
    if (clientMemberId && clientMemberId !== '—') {
      try {
        let localClient = await prisma.user.findFirst({
          where: { memberId: clientMemberId, role: 'CLIENT', isDeleted: false },
          select: { id: true },
        })

        if (!localClient) {
          const profile = await sharedAppApi.getMemberProfile(clientMemberId)
          if (profile && profile.email && profile.name) {
            const upserted = await prisma.user.upsert({
              where: { email: profile.email },
              update: {
                memberId: profile.memberId,
                name: profile.name,
                role: 'CLIENT',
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
                status: 'ACTIVE',
              },
              select: { id: true },
            })
            localClient = upserted
          }
        }

        if (localClient) {
          const startDate = new Date()
          const endDate = new Date(startDate)
          endDate.setDate(endDate.getDate() + parseDurationDays(duration))

          await prisma.$transaction(async (tx) => {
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
                notes: `Confirmed via Cash Payment Request (${paymentRequestId})`,
              },
            })
          })
        }
      } catch (syncError) {
        console.error('Local membership projection sync warning:', syncError)
      }
    }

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
