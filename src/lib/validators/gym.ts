import { z } from 'zod'

export const registerGymSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Gym name must be at least 2 characters')
    .max(120, 'Gym name is too long'),
  address: z.string().trim().max(500).optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  email: z
    .string()
    .trim()
    .email('Invalid email address')
    .optional()
    .or(z.literal('')),
  city: z.string().trim().max(100).optional().or(z.literal('')),
  state: z.string().trim().max(100).optional().or(z.literal('')),
  pincode: z.string().trim().max(20).optional().or(z.literal('')),
  logoUrl: z
    .string()
    .trim()
    .url('Logo URL must be a valid URL')
    .optional()
    .or(z.literal('')),
})

export type RegisterGymInput = z.infer<typeof registerGymSchema>
