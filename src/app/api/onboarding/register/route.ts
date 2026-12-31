import { randomBytes } from 'crypto'
import { NextRequest } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { hashPassword } from '@/lib/auth'
import { passwordComplexitySchema } from '@/lib/validators/auth'
import { successResponse, errorResponse } from '@/lib/api-response'
import { DEFAULT_SUBSCRIPTION_PLANS } from '@/lib/landing-data'

const isValidLogoValue = (val: string): boolean => {
  if (val === '') return true
  if (val.startsWith('/') && !val.startsWith('//')) return true
  if (/^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(val)) return true
  try {
    const parsedUrl = new URL(val)
    return parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:'
  } catch {
    return false
  }
}

const onboardingRegisterSchema = z.object({
  planCode: z.enum(['STARTER', 'PRO', 'ENTERPRISE']),
  billingCycle: z.enum(['MONTHLY', 'ANNUAL']),
  gymName: z
    .string()
    .trim()
    .min(2, 'Gym name must be at least 2 characters')
    .max(120, 'Gym name is too long'),
  phone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid phone number')
    .max(20, 'Phone number is too long'),
  address: z
    .string()
    .trim()
    .min(3, 'Address must be at least 3 characters')
    .max(300, 'Address is too long'),
  city: z.string().trim().min(2, 'City is required').max(100),
  state: z.string().trim().max(100).optional().or(z.literal('')),
  pincode: z.string().trim().max(20).optional().or(z.literal('')),
  logoUrl: z
    .string()
    .trim()
    .max(2_000_000, 'Logo image is too large (max 1 MB recommended)')
    .refine(isValidLogoValue, 'Logo must be a valid image URL or PNG/JPG/WEBP/GIF upload')
    .optional()
    .or(z.literal('')),
  ownerName: z
    .string()
    .trim()
    .min(2, 'Owner name must be at least 2 characters')
    .max(100, 'Owner name is too long'),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Please enter a valid email address')
    .refine((val) => val.toLowerCase().endsWith('@gmail.com'), {
      message: 'Please use an official @gmail.com email address',
    }),
  password: passwordComplexitySchema,
})

// POST /api/onboarding/register — Create an isolated gym & owner ADMIN account from /onboarding
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = onboardingRegisterSchema.safeParse(body)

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

    const data = parsed.data
    const normalizedEmail = data.email.trim().toLowerCase()

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    })
    if (existingUser) {
      return errorResponse(
        'An account with this email already exists. Please sign in instead.',
        409
      )
    }

    const selectedPlan =
      DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.code === data.planCode) ||
      DEFAULT_SUBSCRIPTION_PLANS[1]

    const passwordHash = await hashPassword(data.password)
    const gymId = `gym_${Date.now()}_${randomBytes(4).toString('hex')}`

    // Create owner ADMIN and Gym atomically, strictly linked via owner_id <-> gym_id.
    // No dummy members, trainers, memberships, or allocations are inserted.
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: data.ownerName.trim(),
          email: normalizedEmail,
          passwordHash,
          phone: data.phone.trim(),
          role: 'ADMIN',
          status: 'ACTIVE',
          gymId: null,
        },
        select: { id: true, name: true, email: true, role: true },
      })

      const gym = await tx.gym.create({
        data: {
          id: gymId,
          name: data.gymName.trim(),
          ownerId: user.id,
          phone: data.phone.trim(),
          email: normalizedEmail,
          address: data.address.trim(),
          city: data.city.trim(),
          state: data.state?.trim() || null,
          pincode: data.pincode?.trim() || null,
          logoUrl: data.logoUrl?.trim() || null,
          billingCurrency: 'INR',
          isActive: true,
        },
        select: { id: true, name: true, city: true },
      })

      await tx.user.update({
        where: { id: user.id },
        data: { gymId: gym.id },
      })

      await tx.adminAuditLog.create({
        data: {
          adminId: user.id,
          gymId: gym.id,
          action: 'GYM_ONBOARDING_REGISTERED',
          entityType: 'gym',
          entityId: gym.id,
          details: {
            planCode: selectedPlan.code,
            planName: selectedPlan.name,
            billingCycle: data.billingCycle,
            paymentStatus: 'PENDING_GATEWAY_SETUP',
          },
        },
      })

      return { user, gym }
    })

    return successResponse(
      {
        gymId: result.gym.id,
        gymName: result.gym.name,
        email: result.user.email,
        plan: selectedPlan.name,
        billingCycle: data.billingCycle,
        paymentConfigured: Boolean(process.env.RAZORPAY_KEY_ID),
      },
      'Gym account registered! Please sign in to access your dashboard.',
      201
    )
  } catch (error) {
    console.error('POST /api/onboarding/register error:', error)
    return errorResponse('Failed to register gym account. Please try again.', 500)
  }
}
