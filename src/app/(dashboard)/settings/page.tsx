'use client'

import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/toast'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSettings, useUpdateSettings } from '@/hooks/use-settings'
import { Settings, Save, ShieldAlert, Building2, CheckCircle2, AlertCircle, Activity, RefreshCw } from 'lucide-react'
import { useEffect, useState, useCallback } from 'react'
import { Badge } from '@/components/ui/badge'
import { registerGymSchema, type RegisterGymInput } from '@/lib/validators/gym'

interface SettingsFormInput {
  gymName: string
  gymAddress: string
  gymPhone: string
  logoUrl: string
  notificationAlerts: boolean
  billingCurrency: string
}

interface GymRegistrationStatus {
  isRegistered: boolean
  gymId: string | null
  registeredAt: string | null
  gymIdMismatch?: boolean
  profile?: Partial<RegisterGymInput>
}

interface IntegrationHealthResult {
  credentials: {
    isRegistered: boolean
    gymId: string | null
    hasApiKey: boolean
    apiKeySource: 'database' | 'env' | 'none'
    gymIdMismatch: boolean
  }
  sharedBackend: {
    healthy: boolean
    statusCode: number
    boundGymId: string | null
    configuredGymId: string | null
    gymIdMatches: boolean
    pendingPaymentsCount: number | null
    latencyMs: number
    error?: string
  }
  gymLinkage: {
    gymRecordExists: boolean
    gymName: string | null
    ownerId: string | null
    currentAdminLinked: boolean
    unlinkedAdminsCount: number
  }
  membershipPlans: {
    localActiveCount: number
    sharedPublishedCount: number
  }
  checkedAt: string
}

export default function SettingsPage() {
  const { toast } = useToast()
  
  // Queries & Mutations
  const { data: settings, isLoading, refetch: refetchSettings } = useSettings()
  const updateSettingsMutation = useUpdateSettings()

  const [regStatus, setRegStatus] = useState<GymRegistrationStatus | null>(null)
  const [regLoading, setRegLoading] = useState(true)
  const [regSubmitting, setRegSubmitting] = useState(false)
  const [regError, setRegError] = useState<string | null>(null)
  const [health, setHealth] = useState<IntegrationHealthResult | null>(null)
  const [healthLoading, setHealthLoading] = useState(false)

  const runHealthCheck = useCallback(async () => {
    setHealthLoading(true)
    try {
      const res = await fetch('/api/gym/health', { credentials: 'include' })
      const json = await res.json()
      if (res.ok && json.data) {
        setHealth(json.data)
      } else {
        toast({ title: 'Health Check Failed', description: json.message || 'Unable to verify integration', variant: 'error' })
      }
    } catch {
      toast({ title: 'Health Check Error', description: 'Failed to contact /api/gym/health', variant: 'error' })
    } finally {
      setHealthLoading(false)
    }
  }, [toast])

  const regForm = useForm<RegisterGymInput>({
    resolver: zodResolver(registerGymSchema),
    defaultValues: {
      name: '',
      address: '',
      phone: '',
      email: '',
      city: '',
      state: '',
      pincode: '',
      logoUrl: '',
    },
  })

  const fetchRegistrationStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/gym/register', { credentials: 'include' })
      const json = await res.json()
      if (res.ok && json.data) {
        setRegStatus(json.data)
      }
    } catch {
      // Non-fatal: status card will allow retry
    } finally {
      setRegLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const res = await fetch('/api/gym/register', { credentials: 'include' })
        const json = await res.json()
        if (active && res.ok && json.data) {
          setRegStatus(json.data)
        }
      } catch {
        // Non-fatal: status card will allow retry
      } finally {
        if (active) setRegLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  // Pre-fill registration defaults from existing settings when unregistered
  useEffect(() => {
    if (settings && regStatus && !regStatus.isRegistered) {
      regForm.reset({
        name: settings.gymName || '',
        address: settings.gymAddress || '',
        phone: settings.gymPhone || '',
        email: '',
        city: '',
        state: '',
        pincode: '',
        logoUrl: '',
      })
    }
  }, [settings, regStatus, regForm])

  const onRegisterSubmit = async (data: RegisterGymInput) => {
    if (regStatus?.isRegistered) return
    setRegError(null)
    setRegSubmitting(true)
    try {
      const res = await fetch('/api/gym/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      })
      const json = await res.json()
      if (!res.ok) {
        const msg = json.message || 'Failed to register gym'
        setRegError(msg)
        toast({ title: 'Registration Failed', description: msg, variant: 'error' })
        return
      }
      toast({ title: 'Success', description: 'Gym registered with Vyayamai shared platform', variant: 'success' })
      await fetchRegistrationStatus()
      await refetchSettings()
    } catch {
      const msg = 'Unable to reach registration endpoint. Please try again.'
      setRegError(msg)
      toast({ title: 'Error', description: msg, variant: 'error' })
    } finally {
      setRegSubmitting(false)
    }
  }

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { isDirty },
  } = useForm<SettingsFormInput>()

  const watchedLogoUrl = (watch('logoUrl') || '').trim()
  const [failedPreviewUrl, setFailedPreviewUrl] = useState<string | null>(null)
  const previewLogoSrc =
    watchedLogoUrl && failedPreviewUrl !== watchedLogoUrl ? watchedLogoUrl : '/vyayam-logo.jpg'

  // Sync data when loaded
  useEffect(() => {
    if (settings) {
      reset({
        gymName: settings.gymName,
        gymAddress: settings.gymAddress,
        gymPhone: settings.gymPhone,
        logoUrl: settings.logoUrl || '',
        notificationAlerts: settings.notificationAlerts === 'true',
        billingCurrency: settings.billingCurrency,
      })
    }
  }, [settings, reset])

  const onSubmit = (data: SettingsFormInput) => {
    const payload = {
      ...data,
      notificationAlerts: data.notificationAlerts ? 'true' : 'false',
    }

    updateSettingsMutation.mutate(payload, {
      onSuccess: () => {
        toast({ title: 'Success', description: 'Gym settings updated successfully', variant: 'success' })
      },
      onError: (err: any) => {
        toast({ title: 'Error', description: err.message || 'Failed to save settings', variant: 'error' })
      },
    })
  }

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader title="Settings" description="Configure gym information, notification preferences, and system parameters" />

      {isLoading ? (
        <Card className="glass-card">
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6 max-w-3xl">
          {/* Shared Platform Gym Registration */}
          <Card className="glass-card">
            <CardHeader className="flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Shared Platform Registration</CardTitle>
                  <CardDescription>One-time registration connecting this gym deployment to Vyayamai</CardDescription>
                </div>
              </div>
              {regLoading ? (
                <Skeleton className="h-6 w-24" />
              ) : regStatus?.isRegistered ? (
                <Badge variant="success">Registered</Badge>
              ) : (
                <Badge variant="warning">Not Registered</Badge>
              )}
            </CardHeader>
            <CardContent>
              {regLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-2/3" />
                </div>
              ) : regStatus?.isRegistered ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-sm">
                      <p className="font-semibold text-foreground">Gym is connected to the Vyayamai shared platform</p>
                      <p className="text-xs text-muted-foreground">
                        Permanent Gym ID: <span className="font-mono text-foreground">{regStatus.gymId}</span>
                      </p>
                      {regStatus.registeredAt && (
                        <p className="text-xs text-muted-foreground">
                          Registered on {new Date(regStatus.registeredAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>

                  {regStatus.gymIdMismatch && (
                    <div className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs text-amber-300">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>Warning: GYM_ID environment variable does not match the persisted gym_id in the database. Remove conflicting env overrides to prevent cross-gym errors.</span>
                    </div>
                  )}

                  <div className="rounded-xl border border-border/60 bg-card/40 p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <Activity className="h-4 w-4 text-primary" />
                        <span>Integration Key & Sync Health</span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={runHealthCheck}
                        disabled={healthLoading}
                      >
                        <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
                        {healthLoading ? 'Checking...' : 'Run Health Check'}
                      </Button>
                    </div>

                    {health && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-2.5 rounded-lg bg-background/60 border border-border/40">
                          <p className="text-muted-foreground">API Key Status</p>
                          <p className="font-semibold mt-0.5">
                            {health.sharedBackend.healthy ? 'Active & Verified' : 'Issue Detected'}{' '}
                            <span className="text-muted-foreground font-normal">({health.credentials.apiKeySource})</span>
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-background/60 border border-border/40">
                          <p className="text-muted-foreground">Key-to-Gym Binding</p>
                          <p className="font-mono mt-0.5 truncate">
                            {health.sharedBackend.gymIdMatches ? 'Match' : 'Conflict'}: {health.sharedBackend.boundGymId || '—'}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-background/60 border border-border/40">
                          <p className="text-muted-foreground">Shared API Latency / Pending</p>
                          <p className="font-semibold mt-0.5">
                            {health.sharedBackend.latencyMs}ms • {health.sharedBackend.pendingPaymentsCount ?? '—'} pending cash
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-background/60 border border-border/40">
                          <p className="text-muted-foreground">Membership Plans (Local / Shared)</p>
                          <p className="font-semibold mt-0.5">
                            {health.membershipPlans.localActiveCount} local / {health.membershipPlans.sharedPublishedCount} shared
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-background/60 border border-border/40 sm:col-span-2">
                          <p className="text-muted-foreground">Admin & Gym Linkage</p>
                          <p className="font-semibold mt-0.5">
                            {health.gymLinkage.currentAdminLinked ? 'Admin linked to gym' : 'Admin missing gym_id'}
                            {' • '}
                            {health.gymLinkage.gymRecordExists ? 'Gym record present' : 'Gym record missing'}
                            {health.gymLinkage.unlinkedAdminsCount > 0 ? ` • ${health.gymLinkage.unlinkedAdminsCount} unlinked admin(s)` : ''}
                          </p>
                        </div>
                        {health.sharedBackend.error && (
                          <div className="sm:col-span-2 p-2.5 rounded-lg border border-destructive/40 bg-destructive/10 text-destructive">
                            {health.sharedBackend.error}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={regForm.handleSubmit(onRegisterSubmit)} className="space-y-4">
                  {regError && (
                    <div className="flex items-start gap-2.5 p-3 rounded-lg border border-destructive/40 bg-destructive/10 text-xs text-destructive">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{regError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="reg-name">Gym Name *</Label>
                      <Input
                        id="reg-name"
                        placeholder="Vyayam AI Studio"
                        error={regForm.formState.errors.name?.message}
                        {...regForm.register('name')}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="reg-email">Gym Email</Label>
                      <Input
                        id="reg-email"
                        type="email"
                        placeholder="contact@gym.com"
                        error={regForm.formState.errors.email?.message}
                        {...regForm.register('email')}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="reg-phone">Contact Phone</Label>
                      <Input
                        id="reg-phone"
                        placeholder="+91 98765 43210"
                        error={regForm.formState.errors.phone?.message}
                        {...regForm.register('phone')}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="reg-logo">Logo URL</Label>
                      <Input
                        id="reg-logo"
                        placeholder="https://example.com/logo.png"
                        error={regForm.formState.errors.logoUrl?.message}
                        {...regForm.register('logoUrl')}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="reg-address">Address</Label>
                    <Textarea
                      id="reg-address"
                      className="h-20"
                      placeholder="Street, locality, landmark"
                      error={regForm.formState.errors.address?.message}
                      {...regForm.register('address')}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="reg-city">City</Label>
                      <Input
                        id="reg-city"
                        placeholder="Mumbai"
                        error={regForm.formState.errors.city?.message}
                        {...regForm.register('city')}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="reg-state">State</Label>
                      <Input
                        id="reg-state"
                        placeholder="Maharashtra"
                        error={regForm.formState.errors.state?.message}
                        {...regForm.register('state')}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="reg-pincode">Pincode</Label>
                      <Input
                        id="reg-pincode"
                        placeholder="400001"
                        error={regForm.formState.errors.pincode?.message}
                        {...regForm.register('pincode')}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button type="submit" isLoading={regSubmitting} disabled={regSubmitting}>
                      <Building2 className="mr-2 h-4 w-4" /> Register Gym
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Gym Information */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Gym Information</CardTitle>
              <CardDescription>Public details and business profile</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="set-name">Gym Brand Name</Label>
                  <Input id="set-name" {...register('gymName', { required: true })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="set-phone">Contact Number</Label>
                  <Input id="set-phone" {...register('gymPhone')} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="set-logo-url">Gym Logo URL</Label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl overflow-hidden border border-primary/20 bg-card shrink-0">
                    <img
                      src={previewLogoSrc}
                      alt="Gym logo preview"
                      className="h-full w-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={() => {
                        if (watchedLogoUrl && failedPreviewUrl !== watchedLogoUrl) {
                          setFailedPreviewUrl(watchedLogoUrl)
                        }
                      }}
                    />
                  </div>
                  <div className="flex-1 flex flex-col sm:flex-row gap-2">
                    <Input
                      id="set-logo-url"
                      placeholder="https://example.com/your-gym-logo.png"
                      {...register('logoUrl')}
                    />
                    <label className="inline-flex items-center justify-center px-3 py-2 rounded-lg border border-border bg-secondary/60 hover:bg-secondary text-xs font-semibold cursor-pointer shrink-0 transition-colors">
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          if (!/^image\/(?:png|jpe?g|webp|gif)$/i.test(file.type)) {
                            toast({ title: 'Unsupported File', description: 'Please upload PNG, JPG, WEBP, or GIF.', variant: 'error' })
                            return
                          }
                          if (file.size > 1024 * 1024) {
                            toast({ title: 'Image Too Large', description: 'Max logo size is 1 MB.', variant: 'error' })
                            return
                          }
                          const reader = new FileReader()
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setFailedPreviewUrl(null)
                              setValue('logoUrl', reader.result, { shouldDirty: true })
                            }
                          }
                          reader.readAsDataURL(file)
                        }}
                      />
                    </label>
                    {watchedLogoUrl && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => {
                          setValue('logoUrl', '', { shouldDirty: true })
                          setFailedPreviewUrl(null)
                        }}
                      >
                        Reset
                      </Button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Leave empty to display the default Vyayam AI logo. Updating your logo and gym name updates the header and sidebar.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="set-address">Physical Address</Label>
                <Textarea id="set-address" {...register('gymAddress')} className="h-20" />
              </div>
            </CardContent>
          </Card>

          {/* Preferences */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="text-base font-semibold">System Preferences</CardTitle>
              <CardDescription>Global defaults and toggles</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="set-currency">Billing Currency</Label>
                  <select
                    id="set-currency"
                    {...register('billingCurrency')}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
                  >
                    <option value="INR">Indian Rupee (INR - ₹)</option>
                    <option value="USD">US Dollar (USD - $)</option>
                    <option value="EUR">Euro (EUR - €)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-card/40">
                <div className="space-y-0.5">
                  <h4 className="text-sm font-semibold">Enable Automated Reminders</h4>
                  <p className="text-xs text-muted-foreground">Automatically trigger checkup cron jobs and send membership warnings.</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    {...register('notificationAlerts')}
                  />
                  <div className="w-9 h-5 bg-muted rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>
            </CardContent>
          </Card>

          {/* Security Information Info */}
          <Card className="glass-card border-warning/30 bg-warning/5">
            <CardHeader className="flex-row items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">Security Settings</CardTitle>
                <CardDescription className="text-xs">Password hashing and access rules are enforced globally using bcrypt/JWT.</CardDescription>
              </div>
            </CardHeader>
          </Card>

          {/* Actions */}
          <div className="flex justify-end gap-3">
            <Button
              type="submit"
              disabled={!isDirty || updateSettingsMutation.isPending}
              isLoading={updateSettingsMutation.isPending}
            >
              <Save className="mr-2 h-4 w-4" /> Save Changes
            </Button>
          </div>
        </form>
        </div>
      )}
    </div>
  )
}
