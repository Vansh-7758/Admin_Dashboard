import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth'
import { resolveActiveGymId } from '@/lib/gym-credentials'
import { updateMembershipPlanSchema } from '@/lib/validators/membership-plan'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
import { successResponse, errorResponse } from '@/lib/api-response'

function serializePlan<T extends { price: unknown }>(plan: T) {
  return {
    ...plan,
    price: Number(plan.price),
  }
}

// GET /api/membership-plans/[id]
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { id } = await params
    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { gymId: true },
    })
    const gymId = await resolveActiveGymId(admin?.gymId)
    if (!gymId) return errorResponse('No gym registered for this admin.', 400)

    const plan = await prisma.membershipPlan.findFirst({
      where: { id, gymId },
    })
    if (!plan) return errorResponse('Membership plan not found', 404)

    return successResponse(serializePlan(plan))
  } catch (error) {
    console.error('GET /api/membership-plans/[id] error:', error)
    return errorResponse('Failed to fetch membership plan', 500)
  }
}

// PUT /api/membership-plans/[id]
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { id } = await params
    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { gymId: true },
    })
    const gymId = await resolveActiveGymId(admin?.gymId)
    if (!gymId) return errorResponse('No gym registered for this admin.', 400)

    const existing = await prisma.membershipPlan.findFirst({
      where: { id, gymId },
    })
    if (!existing) return errorResponse('Membership plan not found', 404)

    const body = await request.json()
    const parsed = updateMembershipPlanSchema.safeParse(body)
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

    const updated = await prisma.membershipPlan.update({
      where: { id },
      data: parsed.data,
    })

    await recordAdminAuditLog({
      adminId: session.userId,
      gymId,
      action: 'MEMBERSHIP_PLAN_UPDATED',
      entityType: 'membership_plan',
      entityId: updated.id,
      details: {
        name: updated.name,
        tier: updated.tier,
        durationMonths: updated.durationMonths,
        price: Number(updated.price),
        includesTrainer: updated.includesTrainer,
        isActive: updated.isActive,
      },
      ipAddress: getRequestIp(request.headers),
    })

    return successResponse(serializePlan(updated), 'Membership plan updated successfully')
  } catch (error) {
    console.error('PUT /api/membership-plans/[id] error:', error)
    return errorResponse('Failed to update membership plan', 500)
  }
}

// DELETE /api/membership-plans/[id] — Soft-deactivate plan preserving history
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { id } = await params
    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { gymId: true },
    })
    const gymId = await resolveActiveGymId(admin?.gymId)
    if (!gymId) return errorResponse('No gym registered for this admin.', 400)

    const existing = await prisma.membershipPlan.findFirst({
      where: { id, gymId },
    })
    if (!existing) return errorResponse('Membership plan not found', 404)

    const deactivated = await prisma.membershipPlan.update({
      where: { id },
      data: { isActive: false },
    })

    await recordAdminAuditLog({
      adminId: session.userId,
      gymId,
      action: 'MEMBERSHIP_PLAN_DEACTIVATED',
      entityType: 'membership_plan',
      entityId: deactivated.id,
      details: { name: deactivated.name },
      ipAddress: getRequestIp(request.headers),
    })

    return successResponse(serializePlan(deactivated), 'Membership plan deactivated')
  } catch (error) {
    console.error('DELETE /api/membership-plans/[id] error:', error)
    return errorResponse('Failed to deactivate membership plan', 500)
  }
}
