import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { COOKIE_NAME } from '@/lib/auth'
import { getAdminScope } from '@/lib/admin-scope'
import { errorResponse } from '@/lib/api-response'

const PROTECTED_EMAILS = new Set(['admin@gymadmin.com'])

// DELETE /api/account — Permanently delete the currently authenticated admin account
// (and its owned gym if no other active admins share that gym).
export async function DELETE(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) {
      return errorResponse('Unauthorized. Admin access required.', 401)
    }

    let body: { confirm?: string } = {}
    try {
      body = (await request.json()) as { confirm?: string }
    } catch {
      // Missing JSON body
    }

    if (body.confirm !== 'DELETE') {
      return errorResponse('Please type DELETE to confirm permanent account deletion.', 422)
    }

    const email = scope.session.email.trim().toLowerCase()
    if (PROTECTED_EMAILS.has(email)) {
      return errorResponse(
        'The primary master admin account cannot be permanently deleted from self-service settings.',
        403
      )
    }

    await prisma.$transaction(async (tx) => {
      // Clean up RESTRICT foreign-key rows owned by this admin first
      await tx.adminAuditLog.deleteMany({
        where: { adminId: scope.adminId },
      })

      await tx.notification.deleteMany({
        where: { sentById: scope.adminId },
      })

      // If this admin owns a gym that no other active admin shares, remove that gym too
      if (scope.gymId) {
        const gym = await tx.gym.findUnique({
          where: { id: scope.gymId },
          select: { id: true, ownerId: true },
        })

        if (gym && gym.ownerId === scope.adminId) {
          const otherAdminsCount = await tx.user.count({
            where: {
              gymId: gym.id,
              role: 'ADMIN',
              isDeleted: false,
              id: { not: scope.adminId },
            },
          })

          if (otherAdminsCount === 0) {
            await tx.adminAuditLog.deleteMany({ where: { gymId: gym.id } })
            await tx.notification.deleteMany({ where: { gymId: gym.id } })
            await tx.gym.delete({ where: { id: gym.id } })
          }
        }
      }

      // Finally delete the user record (cascades password_reset_tokens, etc.)
      await tx.user.delete({
        where: { id: scope.adminId },
      })
    })

    const response = NextResponse.json(
      { success: true, data: null, message: 'Account permanently deleted.' },
      { status: 200 }
    )

    response.cookies.set(COOKIE_NAME, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 0,
      path: '/',
    })

    return response
  } catch (error) {
    console.error('DELETE /api/account error:', error)
    return errorResponse('Failed to permanently delete account. Please try again.', 500)
  }
}
