import { z } from 'zod'

const ALLOWED_LEGACY_LOGIN_EMAILS = new Set(['admin@gymadmin.com'])

export function isAllowedLoginEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase()
  return (
    normalized.endsWith('@gmail.com') ||
    ALLOWED_LEGACY_LOGIN_EMAILS.has(normalized)
  )
}

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Please enter a valid email address')
    .refine(isAllowedLoginEmail, {
      message: 'Please sign in with an official @gmail.com email address',
    }),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters'),
})

export const passwordComplexitySchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[a-z]/, 'Password must contain at least 1 lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least 1 uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least 1 number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least 1 special character')

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name is too long'),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Please enter a valid email address')
    .refine((val) => val.toLowerCase().endsWith('@gmail.com'), {
      message: 'Please use an official @gmail.com email address',
    }),
  password: passwordComplexitySchema,
})

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Please enter a valid email address')
    .refine(isAllowedLoginEmail, {
      message: 'Please enter an official @gmail.com email address',
    }),
})

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Invalid or missing reset token'),
  password: passwordComplexitySchema,
})

export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters'),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Please enter a valid email address'),
  phone: z.string().trim().optional(),
  subject: z
    .string()
    .trim()
    .min(3, 'Subject must be at least 3 characters'),
  message: z
    .string()
    .trim()
    .min(10, 'Message must be at least 10 characters')
    .max(2000, 'Message is too long'),
})

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type ContactInput = z.infer<typeof contactSchema>
