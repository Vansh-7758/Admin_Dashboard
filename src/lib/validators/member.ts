import { z } from 'zod'

export const createMemberSchema = z.object({
  name: z
    .string()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name is too long'),
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Please enter a valid email'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain an uppercase letter')
    .regex(/[0-9]/, 'Must contain a number'),
  phone: z.string().max(20).optional().or(z.literal('')),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  dateOfBirth: z.string().optional().or(z.literal('')),
  address: z.string().max(500).optional().or(z.literal('')),
  heightCm: z
    .number()
    .positive('Height must be positive')
    .max(300, 'Invalid height')
    .optional()
    .or(z.nan())
    .transform((v) => (Number.isNaN(v) ? undefined : v)),
  weightKg: z
    .number()
    .positive('Weight must be positive')
    .max(500, 'Invalid weight')
    .optional()
    .or(z.nan())
    .transform((v) => (Number.isNaN(v) ? undefined : v)),
})

export const updateMemberSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(20).optional().or(z.literal('')),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  dateOfBirth: z.string().optional().or(z.literal('')),
  address: z.string().max(500).optional().or(z.literal('')),
  heightCm: z
    .number()
    .positive()
    .max(300)
    .optional()
    .or(z.nan())
    .transform((v) => (Number.isNaN(v) ? undefined : v)),
  weightKg: z
    .number()
    .positive()
    .max(500)
    .optional()
    .or(z.nan())
    .transform((v) => (Number.isNaN(v) ? undefined : v)),
  goals: z.string().max(1000).optional().or(z.literal('')),
  dietaryPreference: z.string().max(100).optional().or(z.literal('')),
  avatarUrl: z
    .string()
    .trim()
    .max(2_000_000, 'Avatar image is too large')
    .refine(
      (val) =>
        val === '' ||
        /^https?:\/\//i.test(val) ||
        val.startsWith('/') ||
        /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(val),
      'Avatar must be a valid http(s) URL, relative path, or base64 image data URI'
    )
    .nullable()
    .optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
})

export const recruitMemberSchema = z.object({
  memberId: z
    .string()
    .trim()
    .min(3, 'Client Member ID is required')
    .max(100, 'Member ID is too long'),
})

export type RecruitMemberInput = z.infer<typeof recruitMemberSchema>
export type CreateMemberInput = z.infer<typeof createMemberSchema>
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>
