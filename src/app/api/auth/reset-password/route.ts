import { createHash } from 'crypto'
import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { hashPassword } from '@/lib/auth'
import { resetPasswordSchema } from '@/lib/validators/auth'
import { successResponse, errorResponse } from '@/lib/api-response'

// POST /api/auth/reset-password
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = resetPasswordSchema.safeParse(body)

    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues[0]?.message || 'Invalid password reset request',
        422
      )
    }

    const tokenHash = createHash('sha256')
      .update(parsed.data.token.trim())
      .digest('hex')

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: { id: true, role: true, status: true, isDeleted: true },
        },
      },
    })

    if (
      !record ||
      record.usedAt !== null ||
      record.expiresAt.getTime() < Date.now() ||
      !record.user ||
      record.user.isDeleted ||
      record.user.role !== 'ADMIN' ||
      record.user.status !== 'ACTIVE'
    ) {
      return errorResponse(
        'This password reset link is invalid or has expired. Please request a new one.',
        400
      )
    }

    const newPasswordHash = await hashPassword(parsed.data.password)
    const now = new Date()

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash: newPasswordHash },
      })

      await tx.passwordResetToken.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: now },
      })
    })

    return successResponse(null, 'Password reset successful. You can now sign in.')
  } catch (error) {
    console.error('POST /api/auth/reset-password error:', error)
    return errorResponse('Failed to reset password', 500)
  }
}
