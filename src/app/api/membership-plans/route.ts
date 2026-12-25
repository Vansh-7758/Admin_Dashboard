import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { createMembershipPlanSchema } from '@/lib/validators/membership-plan'
import { seedDefaultPlansForGym } from '@/lib/default-plans'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
import { successResponse, errorResponse } from '@/lib/api-response'

function serializePlan<T extends { price: unknown }>(plan: T) {
  return {
    ...plan,
    price: Number(plan.price),
  }
}

// GET /api/membership-plans — List membership plans scoped strictly to the admin's gym_id
export async function GET(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)

    if (!scope.gymId) {
      return successResponse([])
    }
    const gymId = scope.gymId

    const includeInactive = request.nextUrl.searchParams.get('includeInactive') === 'true'

    const plans = await prisma.membershipPlan.findMany({
      where: {
        gymId,
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ includesTrainer: 'asc' }, { durationMonths: 'asc' }, { price: 'asc' }],
    })

    return successResponse(plans.map(serializePlan))
  } catch (error) {
    console.error('GET /api/membership-plans error:', error)
    return errorResponse('Failed to fetch membership plans', 500)
  }
}

// POST /api/membership-plans — Create a new gym membership plan (or seed defaults if requested)
export async function POST(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) return errorResponse('Unauthorized. Admin access required.', 401)
    if (!scope.gymId) {
      return errorResponse(
        'Please register your gym in Settings before creating membership plans.',
        400
      )
    }
    const session = scope.session
    const gymId = scope.gymId

    const body = await request.json()

    // Support explicit idempotent seeding action for gyms with zero plans
    if (body && body.seedDefaults === true) {
      const createdCount = await seedDefaultPlansForGym(gymId)
      const plans = await prisma.membershipPlan.findMany({
        where: { gymId },
        orderBy: [{ includesTrainer: 'asc' }, { durationMonths: 'asc' }, { price: 'asc' }],
      })

      if (createdCount > 0) {
        await recordAdminAuditLog({
          adminId: session.userId,
          gymId,
          action: 'MEMBERSHIP_PLANS_SEEDED',
          entityType: 'membership_plan',
          entityId: gymId,
          details: { createdCount },
          ipAddress: getRequestIp(request.headers),
        })
      }

      return successResponse(
        plans.map(serializePlan),
        createdCount > 0
          ? `Seeded ${createdCount} default membership plans`
          : 'Plans already exist for this gym',
        createdCount > 0 ? 201 : 200
      )
    }

    const parsed = createMembershipPlanSchema.safeParse(body)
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

    const existing = await prisma.membershipPlan.findUnique({
      where: {
        gymId_name_durationMonths_includesTrainer: {
          gymId,
          name: data.name,
          durationMonths: data.durationMonths,
          includesTrainer: data.includesTrainer,
        },
      },
    })
    if (existing) {
      return errorResponse(
        'A plan with the same name, duration, and trainer option already exists for this gym.',
        409
      )
    }

    const plan = await prisma.membershipPlan.create({
      data: {
        gymId,
        name: data.name,
        tier: data.tier,
        durationMonths: data.durationMonths,
        price: data.price,
        includesTrainer: data.includesTrainer,
        benefits: data.benefits,
        isActive: data.isActive,
      },
    })

    await recordAdminAuditLog({
      adminId: session.userId,
      gymId,
      action: 'MEMBERSHIP_PLAN_CREATED',
      entityType: 'membership_plan',
      entityId: plan.id,
      details: {
        name: plan.name,
        tier: plan.tier,
        durationMonths: plan.durationMonths,
        price: Number(plan.price),
        includesTrainer: plan.includesTrainer,
      },
      ipAddress: getRequestIp(request.headers),
    })

    return successResponse(serializePlan(plan), 'Membership plan created successfully', 201)
  } catch (error) {
    console.error('POST /api/membership-plans error:', error)
    return errorResponse('Failed to create membership plan', 500)
  }
}
