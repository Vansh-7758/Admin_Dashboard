import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { getAdminScope } from '@/lib/admin-scope'
import { successResponse, errorResponse } from '@/lib/api-response'

// POST /api/notifications/send — Create and send notification strictly to recipients in this admin's gym
export async function POST(request: NextRequest) {
  try {
    const scope = await getAdminScope(request.headers.get('authorization'))
    if (!scope) {
      return errorResponse('Unauthorized. Admin access only.', 401)
    }
    if (!scope.gymId) {
      return errorResponse('Please register your gym in Settings before sending notifications.', 400)
    }

    const { title, message, type, recipientIds } = await request.json()
    if (!title || !message) {
      return errorResponse('Title and message are required', 422)
    }

    let finalRecipientIds: string[] = []

    if (!recipientIds || recipientIds.length === 0 || recipientIds.includes('ALL')) {
      const clients = await prisma.user.findMany({
        where: { role: 'CLIENT', isDeleted: false, gymId: scope.gymId },
        select: { id: true },
      })
      finalRecipientIds = clients.map((c) => c.id)
    } else {
      const scopedClients = await prisma.user.findMany({
        where: { id: { in: recipientIds }, role: 'CLIENT', isDeleted: false, gymId: scope.gymId },
        select: { id: true },
      })
      finalRecipientIds = scopedClients.map((c) => c.id)
    }

    if (finalRecipientIds.length === 0) {
      return errorResponse('No eligible recipients found in your gym.', 400)
    }

    const notification = await prisma.$transaction(async (tx) => {
      const createdNotification = await tx.notification.create({
        data: {
          gymId: scope.gymId,
          title,
          message,
          type: type || 'GENERAL',
          sentById: scope.adminId,
        },
      })

      await tx.notificationRecipient.createMany({
        data: finalRecipientIds.map((userId) => ({
          notificationId: createdNotification.id,
          userId,
        })),
      })

      return createdNotification
    })

    return successResponse(notification, 'Notification sent successfully', 201)
  } catch (error) {
    console.error('POST /api/notifications/send error:', error)
    return errorResponse('Failed to send notification', 500)
  }
}
