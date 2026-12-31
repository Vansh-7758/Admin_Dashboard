'use client'

import { Suspense, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/components/ui/toast'
import { FuturisticBackground } from '@/components/shared/futuristic-background'
import { ThemeTipToggle } from '@/components/motionbits/theme-tip'

const PLANS = [
  {
    code: 'STARTER' as const,
    name: 'Basic',
    tagline: 'Ideal for independent boutique gyms and fitness studios.',
    monthlyPrice: 3999,
    annualPrice: 3199,
    popular: false,
    features: [
      'Up to 250 Active Members',
      'Up to 5 Trainer Accounts',
      'Basic Health & BMI Tracking',
      'Membership Expiry Notifications',
      'Daily Revenue & Attendance Log',
    ],
  },
  {
    code: 'PRO' as const,
    name: 'Pro',
    tagline: 'The ultimate power suite for growing commercial gyms.',
    monthlyPrice: 7999,
    annualPrice: 6399,
    popular: true,
    features: [
      'Up to 1,500 Active Members',
      'Unlimited Trainer Accounts',
      'Smart Trainer Allocation Engine',
      'AI Food Vision & Macro Logging',
      'Revenue Forecasting & Alerts',
    ],
  },
  {
    code: 'ENTERPRISE' as const,
    name: 'Enterprise',
    tagline: 'Engineered for gym chains and enterprise fitness brands.',
    monthlyPrice: 15999,
    annualPrice: 12799,
    popular: false,
    features: [
      'Unlimited Members & Branches',
      'Centralized Master Dashboard',
      'Strict Multi-Tenant Isolation',
      'Custom Logo & Theme Options',
      'Dedicated Account Manager',
    ],
  },
]

type PlanCode = 'STARTER' | 'PRO' | 'ENTERPRISE'
type BillingCycle = 'MONTHLY' | 'ANNUAL'

function OnboardingContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()

  const initialPlanParam = (searchParams.get('plan') || 'PRO').toUpperCase()
  const initialPlan: PlanCode =
    initialPlanParam === 'STARTER' || initialPlanParam === 'PRO' || initialPlanParam === 'ENTERPRISE'
      ? initialPlanParam
      : 'PRO'
  const initialBilling: BillingCycle =
    (searchParams.get('billing') || 'ANNUAL').toUpperCase() === 'MONTHLY'
      ? 'MONTHLY'
      : 'ANNUAL'

  const [step, setStep] = useState<1 | 2 | 3>(
    searchParams.get('plan') ? 2 : 1
  )
  const [planCode, setPlanCode] = useState<PlanCode>(initialPlan)
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(initialBilling)

  const [gymName, setGymName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [stateName, setStateName] = useState('')
  const [pincode, setPincode] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [logoPreviewFailed, setLogoPreviewFailed] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const effectiveLogoPreview =
    logoUrl.trim() && !logoPreviewFailed ? logoUrl.trim() : '/vyayam-logo.jpg'

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!/^image\/(?:png|jpe?g|webp|gif)$/i.test(file.type)) {
      toast({
        title: 'Unsupported File',
        description: 'Please upload a PNG, JPG, WEBP, or GIF image.',
        variant: 'error',
      })
      return
    }
    if (file.size > 1024 * 1024) {
      toast({
        title: 'Image Too Large',
        description: 'Please choose a logo image smaller than 1 MB.',
        variant: 'error',
      })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoPreviewFailed(false)
        setLogoUrl(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const selectedPlan = useMemo(
    () => PLANS.find((p) => p.code === planCode) || PLANS[1],
    [planCode]
  )

  const monthlyRate =
    billingCycle === 'ANNUAL' ? selectedPlan.annualPrice : selectedPlan.monthlyPrice
  const totalAmount = billingCycle === 'ANNUAL' ? monthlyRate * 12 : monthlyRate
  const annualSavings =
    billingCycle === 'ANNUAL'
      ? (selectedPlan.monthlyPrice - selectedPlan.annualPrice) * 12
      : 0

  const passwordChecks = [
    { label: 'Minimum 8 characters', ok: password.length >= 8 },
    { label: '1 lowercase letter (a-z)', ok: /[a-z]/.test(password) },
    { label: '1 uppercase letter (A-Z)', ok: /[A-Z]/.test(password) },
    { label: '1 number (0-9)', ok: /[0-9]/.test(password) },
    { label: '1 special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(password) },
  ]
  const passwordValid = passwordChecks.every((c) => c.ok)

  const validateStep2 = () => {
    if (gymName.trim().length < 2) {
      toast({ title: 'Missing Gym Name', description: 'Please enter your gym name.', variant: 'error' })
      return false
    }
    if (phone.trim().length < 7) {
      toast({ title: 'Invalid Phone', description: 'Please enter a valid contact phone number.', variant: 'error' })
      return false
    }
    if (address.trim().length < 3 || city.trim().length < 2) {
      toast({ title: 'Missing Location', description: 'Please enter your gym address and city.', variant: 'error' })
      return false
    }
    if (ownerName.trim().length < 2) {
      toast({ title: 'Missing Owner Name', description: 'Please enter the owner full name.', variant: 'error' })
      return false
    }
    if (!email.trim().toLowerCase().endsWith('@gmail.com')) {
      toast({
        title: 'Official Gmail Required',
        description: 'Please register using an official @gmail.com email address.',
        variant: 'error',
      })
      return false
    }
    if (!passwordValid) {
      toast({
        title: 'Weak Password',
        description: 'Please satisfy all 5 password requirements.',
        variant: 'error',
      })
      return false
    }
    return true
  }

  const handleSubmit = async () => {
    if (!validateStep2()) {
      setStep(2)
      return
    }
    setIsSubmitting(true)
    try {
      const res = await fetch('/api/onboarding/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planCode,
          billingCycle,
          gymName: gymName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pincode: pincode.trim(),
          logoUrl: logoUrl.trim(),
          ownerName: ownerName.trim(),
          email: email.trim().toLowerCase(),
          password,
        }),
      })
      const result = await res.json()
      if (!res.ok) {
        toast({
          title: 'Registration Failed',
          description: result.message || 'Unable to register gym account.',
          variant: 'error',
        })
        if (res.status === 409 || res.status === 422) setStep(2)
        return
      }
      toast({
        title: 'Gym Account Created!',
        description: 'Please sign in with your new account to open your dashboard.',
        variant: 'success',
      })
      router.push('/login')
    } catch {
      toast({
        title: 'Network Error',
        description: 'Unable to submit registration. Please try again.',
        variant: 'error',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="relative min-h-screen bg-background text-foreground overflow-x-hidden">
      <FuturisticBackground />

      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Top Bar */}
        <header className="w-full border-b border-border/50 bg-card/70 backdrop-blur-xl">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="relative h-9 w-9 rounded-xl overflow-hidden border border-primary/30 bg-[#20252b] shrink-0">
                <Image
                  src="/assets/vyayam-ai-logo.png"
                  alt="VYAYAM AI"
                  width={36}
                  height={36}
                  className="h-full w-full object-cover"
                />
              </div>
              <span className="text-lg font-black tracking-tight">
                VYAYAM <span className="text-primary">AI</span>
              </span>
            </Link>

            <div className="flex items-center gap-3">
              <ThemeTipToggle label="Toggle dark theme" className="[--tip-toggle:34px]" />
              <Link href="/login">
                <Button variant="outline" size="sm">
                  Sign In
                </Button>
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
          {/* Progress Steps */}
          <div className="flex items-center justify-center gap-2 sm:gap-4 text-xs sm:text-sm">
            {[
              { id: 1 as const, label: '1. Choose Plan' },
              { id: 2 as const, label: '2. Gym Info' },
              { id: 3 as const, label: '3. Payment & Finish' },
            ].map((item, idx) => (
              <div key={item.id} className="flex items-center gap-2 sm:gap-4">
                <button
                  type="button"
                  onClick={() => {
                    if (item.id <= step) setStep(item.id)
                  }}
                  className={`px-3 py-1.5 rounded-full font-semibold transition-all cursor-pointer ${
                    step === item.id
                      ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20'
                      : step > item.id
                        ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                        : 'bg-card/60 text-muted-foreground border border-border/50'
                  }`}
                >
                  {item.label}
                </button>
                {idx < 2 && <div className="hidden sm:block w-8 h-px bg-border" />}
              </div>
            ))}
          </div>

          {/* Step 1: Choose Subscription Plan */}
          {step === 1 && (
            <div className="space-y-6 animate-fade-in">
              <div className="text-center space-y-2">
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
                  Choose Your Gym Subscription Plan
                </h1>
                <p className="text-sm sm:text-base text-muted-foreground">
                  Select a plan to begin registering your gym account.
                </p>

                <div className="pt-4 flex items-center justify-center gap-3">
                  <span
                    className={`text-sm font-semibold cursor-pointer ${
                      billingCycle === 'MONTHLY' ? 'text-foreground' : 'text-muted-foreground'
                    }`}
                    onClick={() => setBillingCycle('MONTHLY')}
                  >
                    Monthly
                  </span>
                  <button
                    type="button"
                    aria-label="Toggle billing cycle"
                    onClick={() =>
                      setBillingCycle((prev) => (prev === 'ANNUAL' ? 'MONTHLY' : 'ANNUAL'))
                    }
                    className="relative inline-flex h-7 w-14 rounded-full bg-muted p-0.5 cursor-pointer"
                  >
                    <span
                      className={`inline-block h-6 w-6 rounded-full bg-primary transition-transform ${
                        billingCycle === 'ANNUAL' ? 'translate-x-7' : 'translate-x-0'
                      }`}
                    />
                  </button>
                  <span
                    className={`text-sm font-semibold cursor-pointer flex items-center gap-1.5 ${
                      billingCycle === 'ANNUAL' ? 'text-foreground' : 'text-muted-foreground'
                    }`}
                    onClick={() => setBillingCycle('ANNUAL')}
                  >
                    Annual
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30">
                      Save 20%
                    </span>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {PLANS.map((plan) => {
                  const isSelected = planCode === plan.code
                  const price = billingCycle === 'ANNUAL' ? plan.annualPrice : plan.monthlyPrice
                  return (
                    <div
                      key={plan.code}
                      onClick={() => setPlanCode(plan.code)}
                      className={`relative rounded-2xl p-6 cursor-pointer transition-all flex flex-col justify-between ${
                        isSelected
                          ? 'border-2 border-primary bg-card shadow-xl'
                          : 'border border-border bg-card/75 hover:border-primary/40'
                      }`}
                    >
                      {plan.popular && (
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 whitespace-nowrap">
                          <Award className="h-3 w-3" /> Recommended
                        </div>
                      )}
                      <div className="space-y-4">
                        <div>
                          <h2 className="text-xl font-black">{plan.name}</h2>
                          <p className="text-xs text-muted-foreground mt-1">{plan.tagline}</p>
                        </div>
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-black">₹{price.toLocaleString('en-IN')}</span>
                          <span className="text-xs text-muted-foreground">/ month</span>
                        </div>
                        <ul className="space-y-2 pt-3 border-t border-border/50 text-xs">
                          {plan.features.map((f) => (
                            <li key={f} className="flex items-start gap-2">
                              <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <Button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setPlanCode(plan.code)
                          setStep(2)
                        }}
                        className={`w-full mt-6 font-bold ${
                          plan.popular || isSelected
                            ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                            : 'bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border'
                        }`}
                      >
                        Select {plan.name} <ArrowRight className="ml-1.5 h-4 w-4" />
                      </Button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Step 2: Gym Information & Owner Account */}
          {step === 2 && (
            <Card className="glass-card max-w-2xl mx-auto animate-fade-in">
              <CardHeader>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-primary" /> Gym & Owner Information
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Selected plan: <strong className="text-primary">{selectedPlan.name}</strong> ({billingCycle === 'ANNUAL' ? 'Annual' : 'Monthly'} · ₹{monthlyRate.toLocaleString('en-IN')}/mo)
                    </CardDescription>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                    Change Plan
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-gym-name">Gym Name *</Label>
                    <Input
                      id="ob-gym-name"
                      placeholder="e.g. Apex Fitness Studio"
                      value={gymName}
                      onChange={(e) => setGymName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-phone">Phone / WhatsApp *</Label>
                    <Input
                      id="ob-phone"
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ob-address">Gym Address *</Label>
                  <Input
                    id="ob-address"
                    placeholder="Street address, area, landmark"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-city">City *</Label>
                    <Input
                      id="ob-city"
                      placeholder="Pune"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-state">State</Label>
                    <Input
                      id="ob-state"
                      placeholder="Maharashtra"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-pin">Pincode</Label>
                    <Input
                      id="ob-pin"
                      placeholder="411001"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                    />
                  </div>
                </div>

                <div className="border-t border-border/50 pt-5 space-y-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Owner Login Credentials
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="ob-owner">Owner Full Name *</Label>
                      <Input
                        id="ob-owner"
                        placeholder="Your full name"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ob-email">Official Gmail Address *</Label>
                      <Input
                        id="ob-email"
                        type="email"
                        placeholder="yourname@gmail.com"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ob-password">Create Password *</Label>
                    <div className="relative">
                      <Input
                        id="ob-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Min 8 chars, Aa1@"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1 rounded-lg border border-border/40 bg-background/40 p-2.5 text-[11px]">
                      {passwordChecks.map((rule) => (
                        <li
                          key={rule.label}
                          className={`flex items-center gap-1.5 ${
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

                  {/* Gym Logo URL or Upload */}
                  <div className="space-y-2 pt-2">
                    <Label htmlFor="ob-logo-url">Gym Logo (URL or Upload Image)</Label>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl overflow-hidden border border-primary/30 bg-card shrink-0">
                        <img
                          src={effectiveLogoPreview}
                          alt="Gym logo preview"
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                          onError={() => setLogoPreviewFailed(true)}
                        />
                      </div>
                      <div className="flex-1 flex flex-col sm:flex-row gap-2">
                        <Input
                          id="ob-logo-url"
                          placeholder="https://example.com/your-gym-logo.png"
                          value={logoUrl.startsWith('data:image/') ? '' : logoUrl}
                          onChange={(e) => {
                            setLogoPreviewFailed(false)
                            setLogoUrl(e.target.value)
                          }}
                        />
                        <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-secondary/60 hover:bg-secondary text-xs font-semibold cursor-pointer shrink-0 transition-colors">
                          <Upload className="h-3.5 w-3.5" />
                          <span>Upload</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            className="hidden"
                            onChange={handleLogoFileChange}
                          />
                        </label>
                        {logoUrl && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="shrink-0"
                            onClick={() => {
                              setLogoUrl('')
                              setLogoPreviewFailed(false)
                            }}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Shown in your top navigation bar after signing in (replaces the default Vyayam AI icon). Optional — PNG/JPG/WEBP/GIF up to 1 MB.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2">
                  <Button variant="outline" onClick={() => setStep(1)}>
                    <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to Plans
                  </Button>
                  <Button
                    className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold"
                    onClick={() => {
                      if (validateStep2()) setStep(3)
                    }}
                  >
                    Continue to Payment <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 3: Payment Summary & Complete Registration */}
          {step === 3 && (
            <Card className="glass-card max-w-xl mx-auto animate-fade-in">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-primary" /> Order Summary & Payment
                </CardTitle>
                <CardDescription>
                  Review your subscription and gym registration details before proceeding to sign in.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="rounded-xl border border-border/60 bg-background/40 p-4 space-y-2.5 text-sm">
                  <div className="flex items-center gap-3 pb-2.5 border-b border-border/50">
                    <div className="h-10 w-10 rounded-xl overflow-hidden border border-primary/30 bg-card shrink-0">
                      <img
                        src={effectiveLogoPreview}
                        alt={`${gymName || 'Gym'} logo`}
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-foreground truncate">{gymName}</p>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Executive Portal</p>
                    </div>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Location</span>
                    <span className="text-right">{city}{stateName ? `, ${stateName}` : ''}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Owner Email</span>
                    <span className="font-medium text-right break-all">{email}</span>
                  </div>
                  <div className="border-t border-border/50 pt-2.5 flex justify-between gap-3">
                    <span className="text-muted-foreground">Selected Plan</span>
                    <span className="font-bold text-primary">
                      {selectedPlan.name} ({billingCycle === 'ANNUAL' ? 'Annual' : 'Monthly'})
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Rate</span>
                    <span>₹{monthlyRate.toLocaleString('en-IN')} / month</span>
                  </div>
                  {annualSavings > 0 && (
                    <div className="flex justify-between gap-3 text-emerald-500 text-xs font-semibold">
                      <span>Annual Savings (20%)</span>
                      <span>-₹{annualSavings.toLocaleString('en-IN')} / yr</span>
                    </div>
                  )}
                  <div className="border-t border-border/50 pt-2.5 flex justify-between gap-3 text-base font-black">
                    <span>Total {billingCycle === 'ANNUAL' ? 'Annual' : 'Monthly'}</span>
                    <span>₹{totalAmount.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-400 space-y-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 shrink-0" /> Payment Gateway Notice
                  </p>
                  <p className="opacity-90 leading-relaxed">
                    Online Razorpay checkout is not configured yet—no amount will be charged now. Submitting creates your isolated gym account with your selected plan recorded as pending payment, then takes you straight to Sign In.
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <Button variant="outline" onClick={() => setStep(2)} disabled={isSubmitting}>
                    <ArrowLeft className="mr-1.5 h-4 w-4" /> Edit Details
                  </Button>
                  <Button
                    className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold"
                    isLoading={isSubmitting}
                    onClick={handleSubmit}
                  >
                    <CheckCircle2 className="mr-1.5 h-4 w-4" /> Register Gym & Sign In
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </main>
      </div>
    </div>
  )
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <OnboardingContent />
    </Suspense>
  )
}
