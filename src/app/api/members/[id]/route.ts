import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth'
import { updateMemberSchema } from '@/lib/validators/member'
import { sharedAppApi, SharedApiError } from '@/lib/shared-api'
import { resolveActiveGymId } from '@/lib/gym-credentials'
import { recordAdminAuditLog, getRequestIp } from '@/lib/audit-log'
import { successResponse, errorResponse } from '@/lib/api-response'

// GET /api/members/[id] — Get member details with gym relations & authorized global profile
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { id } = await params
    const member = await prisma.user.findFirst({
      where: { id, role: 'CLIENT', isDeleted: false },
      select: {
        id: true, memberId: true, name: true, email: true, phone: true, gender: true,
        dateOfBirth: true, address: true, role: true, heightCm: true,
        weightKg: true, status: true, avatarUrl: true, createdAt: true, updatedAt: true,
        memberships: {
          where: { isDeleted: false },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true, planName: true, amount: true, startDate: true,
            endDate: true, status: true, createdAt: true,
          },
        },
        clientAllocations: {
          where: { isActive: true },
          select: {
            id: true, allocatedAt: true,
            trainer: { select: { id: true, memberId: true, name: true, email: true, specialization: true } },
          },
        },
        healthMetrics: {
          orderBy: { recordedAt: 'desc' },
          take: 20,
          select: {
            id: true, bmi: true, weightKg: true, bodyFatPercent: true,
            notes: true, recordedAt: true, bloodReportJson: true,
          },
        },
        nutritionLogs: {
          orderBy: { loggedAt: 'desc' },
          take: 30,
          select: {
            id: true, detectedFood: true, calories: true, protein: true,
            carbs: true, fats: true, mealType: true, loggedAt: true, imageUrl: true,
          },
        },
      },
    })

    if (!member) return errorResponse('Member not found', 404)

    // Retrieve latest global profile from shared app without overwriting local records
    const sharedProfile = member.memberId
      ? await sharedAppApi.getMemberProfile(member.memberId)
      : null

    return successResponse({
      ...member,
      ...(sharedProfile && {
        name: sharedProfile.name ?? member.name,
        phone: sharedProfile.phone ?? member.phone,
        avatarUrl: sharedProfile.avatarUrl ?? member.avatarUrl,
        heightCm: sharedProfile.heightCm ?? member.heightCm,
        weightKg: sharedProfile.weightKg ?? member.weightKg,
      }),
    })
  } catch (error) {
    console.error('GET /api/members/[id] error:', error)
    return errorResponse('Failed to fetch member', 500)
  }
}

// PUT /api/members/[id] — Update member gym-level status/details
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { id } = await params
    const body = await request.json()
    const parsed = updateMemberSchema.safeParse(body)

    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path.join('.')
        if (!fieldErrors[field]) fieldErrors[field] = []
        fieldErrors[field].push(issue.message)
      }
      return errorResponse('Validation failed', 422, fieldErrors)
    }

    const existing = await prisma.user.findFirst({ where: { id, role: 'CLIENT', isDeleted: false } })
    if (!existing) return errorResponse('Member not found', 404)

    const data = parsed.data
    const member = await prisma.user.update({
      where: { id },
      data: {
        ...data,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
      },
      select: {
        id: true, memberId: true, name: true, email: true, phone: true, gender: true,
        status: true, heightCm: true, weightKg: true, updatedAt: true,
      },
    })

    return successResponse(member, 'Member updated successfully')
  } catch (error) {
    console.error('PUT /api/members/[id] error:', error)
    return errorResponse('Failed to update member', 500)
  }
}

// DELETE /api/members/[id] — Remove client association from gym (preserving global account & history)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { id } = await params
    const existing = await prisma.user.findFirst({
      where: { id, role: 'CLIENT', isDeleted: false },
      select: { id: true, memberId: true, gymId: true },
    })
    if (!existing) return errorResponse('Member not found', 404)

    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { gymId: true },
    })
    const activeGymId = await resolveActiveGymId(admin?.gymId)

    if (existing.memberId) {
      await sharedAppApi.disassociateMember(existing.memberId, 'CLIENT', session.userId)
    }

    const now = new Date()
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: { isDeleted: true, deletedAt: now, status: 'INACTIVE' },
      })
      await tx.trainerAllocation.updateMany({
        where: { clientId: id, isActive: true },
        data: { isActive: false, unallocatedAt: now },
      })
    })

    await recordAdminAuditLog({
      adminId: session.userId,
      gymId: existing.gymId || activeGymId,
      action: 'MEMBER_DISASSOCIATED',
      entityType: 'user',
      entityId: id,
      details: { memberId: existing.memberId },
      ipAddress: getRequestIp(request.headers),
    })

    return successResponse(null, 'Client removed from gym successfully')
  } catch (error) {
    if (error instanceof SharedApiError) {
      return errorResponse(error.message, error.statusCode)
    }
    console.error('DELETE /api/members/[id] error:', error)
    return errorResponse('Failed to remove client from gym', 500)
  }
}
