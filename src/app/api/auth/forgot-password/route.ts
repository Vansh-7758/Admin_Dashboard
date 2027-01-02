import { createHash, randomBytes } from 'crypto'
import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { forgotPasswordSchema } from '@/lib/validators/auth'
import { sendPasswordResetEmail } from '@/lib/email'
import { successResponse, errorResponse } from '@/lib/api-response'

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000 // 30 minutes
const GENERIC_SUCCESS_MESSAGE =
  'If an active admin account exists for that email, a password reset link has been sent.'

// POST /api/auth/forgot-password
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = forgotPasswordSchema.safeParse(body)

    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues[0]?.message || 'Please enter a valid email address',
        422
      )
    }

    // Fail honestly if production email provider is not configured (never leak raw tokens or env var names)
    if (process.env.NODE_ENV === 'production' && !process.env.RESEND_API_KEY?.trim()) {
      return errorResponse(
        'Password reset email service is not active yet. Please contact support@vyayamai.logicpoint.in for assistance.',
        503
      )
    }

    const email = parsed.data.email.trim().toLowerCase()
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, role: true, status: true, isDeleted: true },
    })

    // Return identical generic response to prevent account enumeration
    if (!user || user.isDeleted || user.role !== 'ADMIN' || user.status !== 'ACTIVE') {
      return successResponse(null, GENERIC_SUCCESS_MESSAGE)
    }

    const rawToken = randomBytes(32).toString('hex')
    const tokenHash = createHash('sha256').update(rawToken).digest('hex')
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS)

    await prisma.$transaction(async (tx) => {
      // Invalidate any previous unused reset tokens for this user
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      })

      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      })
    })

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, '') ||
      request.nextUrl.origin
    const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(rawToken)}`

    const result = await sendPasswordResetEmail(user.email, user.name, resetUrl)
    if (result.configured && !result.sent) {
      return errorResponse('Unable to send reset email right now. Please try again later.', 502)
    }

    return successResponse(null, GENERIC_SUCCESS_MESSAGE)
  } catch (error) {
    console.error('POST /api/auth/forgot-password error:', error)
    return errorResponse('Failed to process password reset request', 500)
  }
}
