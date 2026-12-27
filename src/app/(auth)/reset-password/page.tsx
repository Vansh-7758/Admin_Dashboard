'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { passwordComplexitySchema } from '@/lib/validators/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Eye, EyeOff, Check, X } from 'lucide-react'
import { useToast } from '@/components/ui/toast'

const resetFormSchema = z
  .object({
    password: passwordComplexitySchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

type ResetFormInput = z.infer<typeof resetFormSchema>

function ResetPasswordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const token = searchParams.get('token') || ''
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const form = useForm<ResetFormInput>({
    resolver: zodResolver(resetFormSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  const passwordVal = form.watch('password') || ''
  const checks = [
    { label: 'Minimum 8 characters', ok: passwordVal.length >= 8 },
    { label: '1 lowercase letter (a-z)', ok: /[a-z]/.test(passwordVal) },
    { label: '1 uppercase letter (A-Z)', ok: /[A-Z]/.test(passwordVal) },
    { label: '1 number (0-9)', ok: /[0-9]/.test(passwordVal) },
    { label: '1 special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(passwordVal) },
  ]

  const onSubmit = async (data: ResetFormInput) => {
    if (!token) {
      toast({ title: 'Invalid Link', description: 'Missing password reset token.', variant: 'error' })
      return
    }
    setIsLoading(true)
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password: data.password }),
      })
      const result = await res.json()
      if (!res.ok) {
        toast({ title: 'Reset Failed', description: result.message, variant: 'error' })
        return
      }
      toast({ title: 'Password Updated', description: 'Redirecting to sign in...', variant: 'success' })
      router.push('/login')
    } catch {
      toast({ title: 'Error', description: 'Something went wrong. Please try again.', variant: 'error' })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="w-full glass-card border-border/40 shadow-xl bg-card/60 backdrop-blur-xl">
      <CardHeader className="text-center pb-4">
        <CardTitle className="text-xl font-bold">Choose a New Password</CardTitle>
        <CardDescription>
          Create a strong password to regain access to your Vyayam AI account
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!token ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-destructive">
              This reset link is missing a token or has expired.
            </p>
            <Link href="/login">
              <Button className="w-full bg-primary hover:bg-primary/90">Back to Sign In</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Min 8 chars, Aa1@"
                  autoComplete="new-password"
                  error={form.formState.errors.password?.message}
                  {...form.register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <ul className="mt-2 grid grid-cols-1 gap-1 rounded-lg border border-border/40 bg-background/40 p-2.5 text-[11px]">
                {checks.map((rule) => (
                  <li
                    key={rule.label}
                    className={`flex items-center gap-1.5 transition-colors ${
                      rule.ok ? 'text-emerald-500 font-medium' : 'text-muted-foreground'
                    }`}
                  >
                    {rule.ok ? (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <X className="h-3.5 w-3.5 shrink-0 opacity-50" />
                    )}
                    <span>{rule.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm New Password</Label>
              <Input
                id="confirm-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                error={form.formState.errors.confirmPassword?.message}
                {...form.register('confirmPassword')}
              />
            </div>

            <Button type="submit" className="w-full bg-primary hover:bg-primary/90 mt-2" isLoading={isLoading}>
              Update Password
            </Button>

            <p className="text-center text-xs text-muted-foreground mt-4">
              <Link href="/login" className="text-primary hover:underline font-medium">
                Back to Sign in
              </Link>
            </p>
          </form>
        )}
      </CardContent>
    </Card>
  )
}

export default function ResetPasswordPage() {
  return (
    <div className="flex flex-col md:flex-row w-full h-screen overflow-hidden bg-background">
      {/* Left Section: Same editorial hero as /login */}
      <div className="relative hidden md:flex md:w-1/2 bg-[#0b0b0e] overflow-hidden flex-col justify-between p-12 select-none">
        <img
          src="/login-hero.jpg"
          alt="Vyayam AI modern strength studio"
          className="absolute inset-0 h-full w-full object-cover object-center animate-ken-burns"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/45" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl overflow-hidden border border-white/25 shadow-lg shrink-0">
            <img src="/vyayam-logo.jpg" alt="Vyayam AI Logo" className="h-full w-full object-cover" />
          </div>
          <div className="flex flex-col">
            <span className="font-display text-lg font-bold text-white tracking-tight leading-none">Vyayam AI</span>
            <span className="text-[10px] font-medium text-white/65 tracking-[0.2em] uppercase mt-1">Owner Portal</span>
          </div>
        </div>
        <div className="relative z-10 max-w-md space-y-5">
          <div className="h-[2px] w-12 rounded-full bg-[#E8E840]" />
          <h2 className="text-4xl lg:text-[2.6rem] font-bold text-white tracking-tight leading-[1.1]">
            Built for modern<br />gym operators.
          </h2>
          <p className="text-sm text-white/75 leading-relaxed max-w-sm">
            Memberships, trainer allocations, cash approvals, and daily operations — all in one calm workspace.
          </p>
        </div>
      </div>

      {/* Right Section: Reset Form */}
      <div className="w-full md:w-1/2 h-full flex items-center justify-center p-8 bg-background overflow-y-auto">
        <div className="w-full max-w-md space-y-8 flex flex-col items-center">
          <div className="md:hidden flex items-center gap-2 mb-2">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-primary/20 shrink-0">
              <img src="/vyayam-logo.jpg" alt="Vyayam AI Logo" className="h-full w-full object-cover" />
            </div>
            <span className="font-display text-xl font-bold text-primary tracking-tight">Vyayam AI</span>
          </div>
          <Suspense fallback={<Card className="w-full p-8 text-center text-sm text-muted-foreground">Loading...</Card>}>
            <ResetPasswordForm />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
