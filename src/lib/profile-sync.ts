import prisma from '@/lib/prisma'
import { sharedAppApi, type SharedMemberProfile } from '@/lib/shared-api'

export interface SyncableUser {
  id: string
  memberId?: string | null
  name: string
  phone?: string | null
  gender?: string | null
  dateOfBirth?: Date | string | null
  address?: string | null
  avatarUrl?: string | null
  heightCm?: number | null
  weightKg?: number | null
  goals?: string | null
  dietaryPreference?: string | null
  specialization?: string | null
  experience?: number | null
  bio?: string | null
}

function normalizeDate(val?: Date | string | null): string | null {
  if (!val) return null
  const d = val instanceof Date ? val : new Date(val)
  return Number.isNaN(d.getTime()) ? null : d.toISOString().split('T')[0]
}

/**
 * Compute only changed editable profile fields between a local user row
 * and the authoritative profile returned by the shared mobile backend.
 * Never wipes a non-empty local value when the upstream omits a field.
 */
function diffProfileUpdate(
  local: SyncableUser,
  remote: SharedMemberProfile
): Record<string, unknown> {
  const patch: Record<string, unknown> = {}

  if (remote.name && remote.name.trim() && remote.name.trim() !== local.name) {
    patch.name = remote.name.trim()
  }
  if (remote.phone !== undefined && remote.phone !== (local.phone ?? null)) {
    patch.phone = remote.phone
  }
  if (remote.avatarUrl !== undefined && remote.avatarUrl !== (local.avatarUrl ?? null)) {
    patch.avatarUrl = remote.avatarUrl
  }
  if (remote.address !== undefined && remote.address !== (local.address ?? null)) {
    patch.address = remote.address
  }
  if (remote.gender !== undefined && remote.gender !== (local.gender ?? null)) {
    patch.gender = remote.gender
  }
  if (remote.dateOfBirth !== undefined) {
    const remoteDate = normalizeDate(remote.dateOfBirth)
    const localDate = normalizeDate(local.dateOfBirth)
    if (remoteDate && remoteDate !== localDate) {
      patch.dateOfBirth = new Date(remoteDate)
    }
  }
  if (remote.heightCm !== undefined && remote.heightCm !== (local.heightCm ?? null)) {
    patch.heightCm = remote.heightCm
  }
  if (remote.weightKg !== undefined && remote.weightKg !== (local.weightKg ?? null)) {
    patch.weightKg = remote.weightKg
  }
  if (remote.goals !== undefined && remote.goals !== (local.goals ?? null)) {
    patch.goals = remote.goals
  }
  if (
    remote.dietaryPreference !== undefined &&
    remote.dietaryPreference !== (local.dietaryPreference ?? null)
  ) {
    patch.dietaryPreference = remote.dietaryPreference
  }
  if (
    remote.specialization !== undefined &&
    remote.specialization !== (local.specialization ?? null)
  ) {
    patch.specialization = remote.specialization
  }
  if (remote.experience !== undefined && remote.experience !== (local.experience ?? null)) {
    patch.experience = remote.experience
  }
  if (remote.bio !== undefined && remote.bio !== (local.bio ?? null)) {
    patch.bio = remote.bio
  }

  return patch
}

/**
 * Best-effort sync of a single user's editable profile fields from the shared
 * mobile backend back into the Admin Postgres projection.
 * Safe and non-throwing: returns the original user if sync is unavailable.
 */
export async function syncUserProfileFromShared<T extends SyncableUser>(
  user: T,
  targetGymId?: string | null
): Promise<T> {
  if (!user.memberId || !targetGymId) return user
  if (!process.env.SHARED_APP_API_URL) return user

  try {
    const remote = await sharedAppApi.getMemberProfile(user.memberId, targetGymId)
    if (!remote) return user

    const patch = diffProfileUpdate(user, remote)
    if (Object.keys(patch).length === 0) return user

    await prisma.user.update({
      where: { id: user.id },
      data: patch,
    })

    return { ...user, ...patch } as T
  } catch {
    return user
  }
}

/**
 * Best-effort bounded parallel sync for a page of users (list views).
 * Silently skips if SHARED_APP_API_URL is not configured or unreachable.
 */
export async function syncUsersProfilesFromShared<T extends SyncableUser>(
  users: T[],
  targetGymId?: string | null,
  maxSyncCount = 12
): Promise<T[]> {
  if (!targetGymId || !process.env.SHARED_APP_API_URL || users.length === 0) {
    return users
  }

  const eligible = users.slice(0, maxSyncCount).filter((u) => Boolean(u.memberId))
  if (eligible.length === 0) return users

  const results = await Promise.allSettled(
    eligible.map((u) => syncUserProfileFromShared(u, targetGymId))
  )

  const updatedById = new Map<string, T>()
  results.forEach((res) => {
    if (res.status === 'fulfilled') {
      updatedById.set(res.value.id, res.value)
    }
  })

  return users.map((u) => updatedById.get(u.id) ?? u)
}
