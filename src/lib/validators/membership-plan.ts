import { z } from 'zod'

export const PLAN_TIERS = ['Basic', 'Standard', 'Premium', 'Diamond', 'Annual'] as const

export const createMembershipPlanSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Plan name must be at least 2 characters')
    .max(120, 'Plan name is too long'),
  tier: z
    .string()
    .trim()
    .min(2, 'Tier is required')
    .max(40, 'Tier is too long')
    .default('Standard'),
  durationMonths: z
    .number()
    .int('Duration must be a whole number of months')
    .min(1, 'Duration must be at least 1 month')
    .max(60, 'Duration cannot exceed 60 months'),
  price: z
    .number()
    .finite('Price must be a valid number')
    .min(0, 'Price cannot be negative')
    .max(1_000_000, 'Price is too large'),
  includesTrainer: z.boolean().default(false),
  benefits: z
    .array(z.string().trim().min(1).max(160))
    .max(20, 'Maximum 20 benefits per plan')
    .default([]),
  isActive: z.boolean().default(true),
})

export const updateMembershipPlanSchema = createMembershipPlanSchema.partial()

export type CreateMembershipPlanInput = z.infer<typeof createMembershipPlanSchema>
export type UpdateMembershipPlanInput = z.infer<typeof updateMembershipPlanSchema>
