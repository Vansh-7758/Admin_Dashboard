import prisma from '@/lib/prisma'
import { Prisma } from '@prisma/client'

export type AdminAuditAction =
  | 'GYM_REGISTERED'
  | 'GYM_API_KEY_PROVISIONED'
  | 'MEMBER_RECRUITED'
  | 'MEMBER_DISASSOCIATED'
  | 'TRAINER_RECRUITED'
  | 'TRAINER_DISASSOCIATED'
  | 'ALLOCATION_ASSIGNED'
  | 'ALLOCATION_UNASSIGNED'
  | 'PAYMENT_CONFIRMED'
  | 'PAYMENT_REJECTED'
  | 'MEMBERSHIP_PLAN_CREATED'
  | 'MEMBERSHIP_PLAN_UPDATED'
  | 'MEMBERSHIP_PLAN_DEACTIVATED'
  | 'MEMBERSHIP_PLANS_SEEDED'
  | 'MEMBERSHIP_CREATED'
  | 'MEMBERSHIP_UPDATED'
  | 'SETTINGS_UPDATED'

export interface RecordAdminAuditLogInput {
  adminId: string
  gymId?: string | null
  action: AdminAuditAction
  entityType: string
  entityId?: string | null
  details?: Prisma.InputJsonValue
  ipAddress?: string | null
}

/**
 * Extract client IP address from a Next.js / Fetch Request header set.
 */
export function getRequestIp(headers?: Headers | null): string | null {
  if (!headers) return null
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim() || null
  return headers.get('x-real-ip')?.trim() || null
}

/**
 * Record an immutable admin audit log entry using the authenticated admin's real user ID.
 * Never falls back to hardcoded placeholder IDs such as 'admin_system'.
 */
export async function recordAdminAuditLog(
  input: RecordAdminAuditLogInput
): Promise<void> {
  if (!input.adminId || input.adminId === 'admin_system') {
    console.warn('[AuditLog] Skipped log without valid adminId:', input.action)
    return
  }

  try {
    await prisma.adminAuditLog.create({
      data: {
        adminId: input.adminId,
        gymId: input.gymId || null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId || null,
        details: input.details ?? Prisma.JsonNull,
        ipAddress: input.ipAddress || null,
      },
    })
  } catch (error) {
    // Audit log writes must not break completed upstream mutations; log loudly for observability.
    console.error('[AuditLog] Failed to persist admin audit log:', input.action, error)
  }
}
