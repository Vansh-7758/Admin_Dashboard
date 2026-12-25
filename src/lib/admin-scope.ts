import prisma from '@/lib/prisma'
import { requireAdmin, type JWTPayload } from '@/lib/auth'

export interface AdminScope {
  session: JWTPayload
  adminId: string
  /** Strictly the logged-in admin's own gym_id, or null if not yet registered. Never falls back to another gym! */
  gymId: string | null
  gym: {
    id: string
    name: string
    ownerId: string | null
    address: string | null
    phone: string | null
    email: string | null
    city: string | null
    state: string | null
    pincode: string | null
    logoUrl: string | null
    integrationApiKey: string | null
    registeredAt: Date | null
    notificationAlerts: boolean
    billingCurrency: string
    isActive: boolean
  } | null
}

/**
 * Authoritative multi-tenant scope resolver for Admin API routes.
 * Guarantees that every newly registered admin with gymId = null receives
 * zero/empty data and NEVER falls back to another gym's credentials or records.
 */
export async function getAdminScope(
  authHeader?: string | null
): Promise<AdminScope | null> {
  const session = await requireAdmin(authHeader)
  if (!session) return null

  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      gymId: true,
      isDeleted: true,
      status: true,
      gym: {
        select: {
          id: true,
          name: true,
          ownerId: true,
          address: true,
          phone: true,
          email: true,
          city: true,
          state: true,
          pincode: true,
          logoUrl: true,
          integrationApiKey: true,
          registeredAt: true,
          notificationAlerts: true,
          billingCurrency: true,
          isActive: true,
        },
      },
    },
  })

  if (!admin || admin.isDeleted || admin.status !== 'ACTIVE') {
    return null
  }

  return {
    session,
    adminId: admin.id,
    gymId: admin.gymId || null,
    gym: admin.gym || null,
  }
}

/**
 * Helper to execute a callback with Postgres RLS session setting inside a transaction.
 * Works cleanly alongside Prisma's application-layer gym_id filters.
 */
export async function withAdminRlsContext<T>(
  scope: AdminScope,
  fn: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_admin_id', ${scope.adminId}, true), set_config('app.current_gym_id', ${scope.gymId || ''}, true)`
    return fn(tx)
  })
}
