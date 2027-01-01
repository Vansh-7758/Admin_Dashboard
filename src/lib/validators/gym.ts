import { z } from 'zod'

const isValidLogoValue = (val: string): boolean => {
  if (val === '') return true
  if (val.startsWith('/') && !val.startsWith('//')) return true
  if (/^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(val)) return true
  try {
    const parsed = new URL(val)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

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
    .max(2_000_000, 'Logo image is too large (max 1 MB recommended)')
    .refine(isValidLogoValue, 'Logo must be a valid image URL or PNG/JPG/WEBP/GIF upload')
    .optional()
    .or(z.literal('')),
})

export type RegisterGymInput = z.infer<typeof registerGymSchema>
