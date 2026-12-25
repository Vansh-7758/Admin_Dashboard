import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { hashPassword, signToken, COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from '@/lib/auth'
import { resolveActiveGymId } from '@/lib/gym-credentials'
import { registerSchema } from '@/lib/validators/auth'
import { errorResponse } from '@/lib/api-response'
import { Role } from '@/types'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const parsed = registerSchema.safeParse(body)
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path.join('.')
        if (!fieldErrors[field]) fieldErrors[field] = []
        fieldErrors[field].push(issue.message)
      }
      return errorResponse(
        parsed.error.issues[0]?.message || 'Validation failed',
        422,
        fieldErrors
      )
    }

    const { name, email, password } = parsed.data

    const existing = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } })
    if (existing) {
      return errorResponse('An account with this email already exists', 409)
    }

    const activeGymId = await resolveActiveGymId()
    const passwordHash = await hashPassword(password)
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        passwordHash,
        role: 'ADMIN',
        gymId: activeGymId,
        status: 'ACTIVE',
      },
    })

    const token = await signToken({
      userId: user.id,
      email: user.email,
      role: user.role as Role,
      name: user.name,
    })

    const { passwordHash: _, ...safeUser } = user
    void _

    const response = NextResponse.json(
      {
        success: true,
        data: { user: safeUser, token },
        message: 'Account created successfully',
      },
      { status: 201 }
    )

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: SESSION_MAX_AGE_SECONDS,
      path: '/',
    })

    return response
  } catch (error) {
    console.error('Register error:', error)
    return errorResponse('Failed to create account', 500)
  }
}
