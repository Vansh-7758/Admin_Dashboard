'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { queryKeys } from '@/lib/query-keys'
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  type LoginInput,
  type RegisterInput,
  type ForgotPasswordInput,
} from '@/lib/validators/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Eye, EyeOff, Check, X } from 'lucide-react'
import { useToast } from '@/components/ui/toast'

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    'Google Sign-In is not configured yet. Please add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Vercel.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_state_invalid: 'Google sign-in session expired. Please try again.',
  google_email_unverified: 'Please use a Google account with a verified email address.',
  google_domain_restricted:
    'Please sign in with an official @gmail.com Google account.',
  account_disabled: 'This account is no longer active.',
  account_suspended: 'Account is suspended. Contact support.',
  admin_only: 'Access denied. Admin portal only.',
  google_failed: 'Unable to sign in with Google right now. Please try again.',
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58V6.6H1.28a12 12 0 0 0 0 10.8l4-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.11C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  )
}

function LoginPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const [forgotMessage, setForgotMessage] = useState<string | null>(null)

  const callbackUrl = searchParams.get('callbackUrl') || '/dashboard'
  const oauthError = searchParams.get('error')

  useEffect(() => {
    if (!oauthError) return
    const msg = GOOGLE_ERROR_MESSAGES[oauthError]
    if (msg) {
      toast({ title: 'Google Sign-In Failed', description: msg, variant: 'error' })
    }
    const cleanUrl = new URL(window.location.href)
    cleanUrl.searchParams.delete('error')
    window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search)
  }, [oauthError, toast])

  const handleGoogleSignIn = () => {
    setIsGoogleLoading(true)
    const target = `/api/auth/google?callbackUrl=${encodeURIComponent(callbackUrl)}`
    window.location.href = target
  }

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const registerForm = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  })

  const forgotForm = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  const onForgotSubmit = async (data: ForgotPasswordInput) => {
    setIsLoading(true)
    setForgotMessage(null)
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      const result = await res.json()
      if (!res.ok) {
        toast({ title: 'Reset Request Failed', description: result.message, variant: 'error' })
        return
      }
      setForgotMessage(result.message || 'If an account exists for that email, a reset link has been sent.')
      toast({ title: 'Reset Link Requested', description: result.message, variant: 'success' })
      forgotForm.reset()
    } catch {
      toast({ title: 'Error', description: 'Something went wrong. Please try again.', variant: 'error' })
    } finally {
      setIsLoading(false)
    }
  }

  const regPasswordValue = registerForm.watch('password') || ''
  const passwordChecks = [
    { label: 'Minimum 8 characters', ok: regPasswordValue.length >= 8 },
    { label: '1 lowercase letter (a-z)', ok: /[a-z]/.test(regPasswordValue) },
    { label: '1 uppercase letter (A-Z)', ok: /[A-Z]/.test(regPasswordValue) },
    { label: '1 number (0-9)', ok: /[0-9]/.test(regPasswordValue) },
    { label: '1 special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(regPasswordValue) },
  ]

  const onSubmit = async (data: LoginInput) => {
    setIsLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      })
      const result = await res.json()

      if (!res.ok) {
        toast({ title: 'Login Failed', description: result.message, variant: 'error' })
        return
      }

      queryClient.clear()
      if (result?.data?.user) {
        queryClient.setQueryData(queryKeys.auth.session, result.data.user)
      }
      toast({ title: 'Welcome back!', description: 'Redirecting to dashboard...', variant: 'success' })
      router.push('/dashboard')
      router.refresh()
    } catch {
      toast({ title: 'Error', description: 'Something went wrong. Please try again.', variant: 'error' })
    } finally {
      setIsLoading(false)
    }
  }

  const onRegisterSubmit = async (data: RegisterInput) => {
    setIsLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      })
      const result = await res.json()

      if (!res.ok) {
        toast({ title: 'Registration Failed', description: result.message, variant: 'error' })
        return
      }

      queryClient.clear()
      if (result?.data?.user) {
        queryClient.setQueryData(queryKeys.auth.session, result.data.user)
      }
      toast({ title: 'Account Created!', description: 'Redirecting to dashboard...', variant: 'success' })
      router.push('/dashboard')
      router.refresh()
    } catch {
      toast({ title: 'Error', description: 'Something went wrong. Please try again.', variant: 'error' })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex flex-col md:flex-row w-full h-screen overflow-hidden bg-background">
      {/* Left Section: Editorial Studio Photography with subtle slow-zoom motion */}
      <div className="relative hidden md:flex md:w-1/2 bg-[#0b0b0e] overflow-hidden flex-col justify-between p-12 select-none">
        {/* Full-bleed Hero Image */}
        <img
          src="/login-hero.jpg"
          alt="Vyayam AI modern strength studio"
          className="absolute inset-0 h-full w-full object-cover object-center animate-ken-burns"
        />

        {/* Editorial Scrim Overlay for crisp typography */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/35 via-transparent to-black/25" />

        {/* Branding */}
        <div className="relative z-10 flex items-center gap-3 animate-fade-in">
          <div className="w-10 h-10 rounded-xl overflow-hidden border border-white/25 shadow-lg shrink-0">
            <img src="/vyayam-logo.jpg" alt="Vyayam AI Logo" className="h-full w-full object-cover" />
          </div>
          <div className="flex flex-col">
            <span className="font-display text-lg font-bold text-white tracking-tight leading-none">Vyayam AI</span>
            <span className="text-[10px] font-medium text-white/65 tracking-[0.2em] uppercase mt-1">Owner Portal</span>
          </div>
        </div>

        {/* Bottom Editorial Statement */}
        <div className="relative z-10 max-w-md space-y-5 animate-fade-in">
          <div className="h-[2px] w-12 rounded-full bg-[#E8E840]" />
          <h2 className="text-4xl lg:text-[2.6rem] font-bold text-white tracking-tight leading-[1.1]">
            Built for modern<br />gym operators.
          </h2>
          <p className="text-sm text-white/75 leading-relaxed max-w-sm">
            Memberships, trainer allocations, cash approvals, and daily operations — all in one calm workspace.
          </p>
          <p className="pt-4 text-[11px] text-white/45 tracking-wide">
            © {new Date().getFullYear()} Vyayam AI. All rights reserved.
          </p>
        </div>
      </div>

      {/* Right Section: Form */}
      <div className="w-full md:w-1/2 h-full flex items-center justify-center p-8 bg-background">
        <div className="w-full max-w-md space-y-8 flex flex-col items-center">
          {/* Logo on mobile */}
          <div className="md:hidden flex items-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-primary/20 shrink-0">
              <img src="/vyayam-logo.jpg" alt="Vyayam AI Logo" className="h-full w-full object-cover" />
            </div>
            <span className="font-display text-xl font-bold text-primary tracking-tight">Vyayam AI</span>
          </div>

          <Card className="w-full glass-card border-border/40 shadow-xl bg-card/60 backdrop-blur-xl">
            <CardHeader className="text-center pb-4">
              <CardTitle className="text-xl font-bold">
                {mode === 'login'
                  ? 'Sign in to Executive Portal'
                  : mode === 'register'
                    ? 'Create Admin Account'
                    : 'Reset Password'}
              </CardTitle>
              <CardDescription>
                {mode === 'login'
                  ? 'Enter your credentials to access the admin dashboard'
                  : mode === 'register'
                    ? 'Register a new gym owner/admin account'
                    : 'Enter your official email to receive a password reset link'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {mode === 'login' ? (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Official Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="yourname@gmail.com"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      error={errors.email?.message}
                      {...register('email')}
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Password</Label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotMessage(null)
                          setMode('forgot')
                        }}
                        className="text-xs text-primary hover:underline font-medium"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="••••••••"
                        autoComplete="current-password"
                        error={errors.password?.message}
                        {...register('password')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <Button type="submit" className="w-full bg-primary hover:bg-primary/90 mt-2" isLoading={isLoading}>
                    Sign In
                  </Button>

                  <div className="relative my-3">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-border/60" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase">
                      <span className="bg-card px-2 text-muted-foreground">or</span>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    className="w-full border-border/70 bg-background/60 hover:bg-muted/60 text-foreground font-medium flex items-center justify-center gap-2.5"
                    onClick={handleGoogleSignIn}
                    isLoading={isGoogleLoading}
                    disabled={isLoading}
                  >
                    {!isGoogleLoading && <GoogleIcon />}
                    Continue with Google
                  </Button>

                  <p className="text-center text-xs text-muted-foreground mt-4">
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      onClick={() => setMode('register')}
                      className="text-primary hover:underline font-medium"
                    >
                      Create an account
                    </button>
                  </p>
                </form>
              ) : mode === 'register' ? (
                <form onSubmit={registerForm.handleSubmit(onRegisterSubmit)} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="reg-name">Full Name</Label>
                    <Input
                      id="reg-name"
                      type="text"
                      placeholder="Anshul"
                      autoComplete="name"
                      error={registerForm.formState.errors.name?.message}
                      {...registerForm.register('name')}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="reg-email">Official Gmail Address</Label>
                    <Input
                      id="reg-email"
                      type="email"
                      placeholder="yourname@gmail.com"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      error={registerForm.formState.errors.email?.message}
                      {...registerForm.register('email')}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="reg-password">Password</Label>
                    <div className="relative">
                      <Input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Min 8 chars, Aa1@"
                        autoComplete="new-password"
                        error={registerForm.formState.errors.password?.message}
                        {...registerForm.register('password')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <ul className="mt-2 grid grid-cols-1 gap-1 rounded-lg border border-border/40 bg-background/40 p-2.5 text-[11px]">
                      {passwordChecks.map((rule) => (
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

                  <Button type="submit" className="w-full bg-primary hover:bg-primary/90 mt-2" isLoading={isLoading}>
                    Create Account
                  </Button>

                  <div className="relative my-3">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-border/60" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase">
                      <span className="bg-card px-2 text-muted-foreground">or</span>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    className="w-full border-border/70 bg-background/60 hover:bg-muted/60 text-foreground font-medium flex items-center justify-center gap-2.5"
                    onClick={handleGoogleSignIn}
                    isLoading={isGoogleLoading}
                    disabled={isLoading}
                  >
                    {!isGoogleLoading && <GoogleIcon />}
                    Continue with Google
                  </Button>

                  <p className="text-center text-xs text-muted-foreground mt-4">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => setMode('login')}
                      className="text-primary hover:underline font-medium"
                    >
                      Sign in
                    </button>
                  </p>
                </form>
              ) : (
                <form onSubmit={forgotForm.handleSubmit(onForgotSubmit)} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="forgot-email">Official Email</Label>
                    <Input
                      id="forgot-email"
                      type="email"
                      placeholder="yourname@gmail.com"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      error={forgotForm.formState.errors.email?.message}
                      {...forgotForm.register('email')}
                    />
                  </div>

                  {forgotMessage && (
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-500">
                      {forgotMessage}
                    </div>
                  )}

                  <Button type="submit" className="w-full bg-primary hover:bg-primary/90 mt-2" isLoading={isLoading}>
                    Send Reset Link
                  </Button>

                  <p className="text-center text-xs text-muted-foreground mt-4">
                    Remembered your password?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMessage(null)
                        setMode('login')
                      }}
                      className="text-primary hover:underline font-medium"
                    >
                      Back to Sign in
                    </button>
                  </p>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="w-full h-screen bg-background" />}>
      <LoginPageContent />
    </Suspense>
  )
}
