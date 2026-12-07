import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth'
import { updateMembershipSchema } from '@/lib/validators/membership'
import { successResponse, errorResponse } from '@/lib/api-response'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdmin(request.headers.get('authorization'))
    if (!session) return errorResponse('Unauthorized. Admin access required.', 401)

    const { id } = await params
    const body = await request.json()
    const parsed = updateMembershipSchema.safeParse(body)
    if (!parsed.success) return errorResponse('Validation failed', 422)

    const existing = await prisma.membership.findFirst({
      where: {
        id,
        isDeleted: false,
        client: { role: 'CLIENT', isDeleted: false },
      },
    })
    if (!existing) return errorResponse('Membership not found', 404)

    const membership = await prisma.membership.update({
      where: { id },
      data: {
        ...parsed.data,
        endDate: parsed.data.endDate ? new Date(parsed.data.endDate) : undefined,
      },
      include: { client: { select: { id: true, memberId: true, name: true, email: true } } },
    })

    return successResponse(membership, 'Membership updated successfully')
  } catch (error) {
    console.error('PUT /api/memberships/[id] error:', error)
    return errorResponse('Failed to update membership', 500)
  }
}
