'use client'

import { useState } from 'react'
import { PageHeader } from '@/components/layout/page-header'
import { EmptyState } from '@/components/shared/empty-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/toast'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  createMembershipSchema,
  updateMembershipSchema,
  type CreateMembershipInput,
  type UpdateMembershipInput,
} from '@/lib/validators/membership'
import {
  useMemberships,
  useCreateMembership,
  useUpdateMembership,
} from '@/hooks/use-memberships'
import {
  useMembershipPlans,
  useCreateMembershipPlan,
  useUpdateMembershipPlan,
  useDeactivateMembershipPlan,
  useSeedDefaultPlans,
} from '@/hooks/use-membership-plans'
import type { MembershipPlanItem } from '@/services/membership-plans.service'
import { useMembers } from '@/hooks/use-members'
import { useDashboardStats } from '@/hooks/use-dashboard'
import {
  CreditCard,
  Plus,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Calendar,
  AlertTriangle,
  ArrowRightLeft,
  Sparkles,
  Layers,
  PowerOff,
  CheckCircle2,
} from 'lucide-react'
import { formatDate, formatCurrency } from '@/lib/utils'

const statusBadge = (status: string) => {
  switch (status) {
    case 'ACTIVE': return <Badge variant="success">Active</Badge>
    case 'EXPIRED': return <Badge variant="destructive">Expired</Badge>
    case 'FROZEN': return <Badge variant="warning">Frozen</Badge>
    default: return <Badge variant="outline">{status}</Badge>
  }
}

export default function MembershipsPage() {
  const { toast } = useToast()
  const [page, setPage] = useState(1)
  const pageSize = 8

  // Queries
  const { data: stats } = useDashboardStats()
  const { data: membershipsRes, isLoading, refetch } = useMemberships({ page, pageSize })
  const { data: clientsRes } = useMembers({ page: 1, pageSize: 100 }) // Load clients for dropdown
  const { data: plans = [], isLoading: plansLoading } = useMembershipPlans(true)

  // Mutations
  const createMembershipMutation = useCreateMembership()
  const updateMembershipMutation = useUpdateMembership()
  const createPlanMutation = useCreateMembershipPlan()
  const updatePlanMutation = useUpdateMembershipPlan()
  const deactivatePlanMutation = useDeactivateMembershipPlan()
  const seedPlansMutation = useSeedDefaultPlans()

  // Selected membership for Status update
  const [selectedMembership, setSelectedMembership] = useState<any>(null)
  
  // Modal visibility states
  const [activeTab, setActiveTab] = useState<'memberships' | 'plans'>('memberships')
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [isUpdateOpen, setIsUpdateOpen] = useState(false)
  const [isPlanDialogOpen, setIsPlanDialogOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<MembershipPlanItem | null>(null)
  const [planNameInput, setPlanNameInput] = useState('')
  const [planTierInput, setPlanTierInput] = useState('Standard')
  const [planMonthsInput, setPlanMonthsInput] = useState(1)
  const [planPriceInput, setPlanPriceInput] = useState(1499)
  const [planIncludesTrainer, setPlanIncludesTrainer] = useState(false)
  const [planBenefitsInput, setPlanBenefitsInput] = useState('')
  const [planIsActive, setPlanIsActive] = useState(true)

  const activePlans = plans.filter((p) => p.isActive)

  // React Hook Form for Add
  const addForm = useForm<CreateMembershipInput>({
    resolver: zodResolver(createMembershipSchema),
    defaultValues: {
      clientId: '',
      planName: 'Basic Monthly',
      amount: 1499,
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
    },
  })

  // React Hook Form for Update Status
  const updateForm = useForm<UpdateMembershipInput>({
    resolver: zodResolver(updateMembershipSchema),
  })

  const openCreatePlanDialog = () => {
    setEditingPlan(null)
    setPlanNameInput('')
    setPlanTierInput('Standard')
    setPlanMonthsInput(1)
    setPlanPriceInput(1499)
    setPlanIncludesTrainer(false)
    setPlanBenefitsInput('')
    setPlanIsActive(true)
    setIsPlanDialogOpen(true)
  }

  const openEditPlanDialog = (plan: MembershipPlanItem) => {
    setEditingPlan(plan)
    setPlanNameInput(plan.name)
    setPlanTierInput(plan.tier)
    setPlanMonthsInput(plan.durationMonths)
    setPlanPriceInput(plan.price)
    setPlanIncludesTrainer(plan.includesTrainer)
    setPlanBenefitsInput((plan.benefits || []).join('\n'))
    setPlanIsActive(plan.isActive)
    setIsPlanDialogOpen(true)
  }

  const handlePlanFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const benefits = planBenefitsInput
      .split('\n')
      .map((b) => b.trim())
      .filter(Boolean)

    const payload = {
      name: planNameInput.trim(),
      tier: planTierInput.trim() || 'Standard',
      durationMonths: Number(planMonthsInput) || 1,
      price: Number(planPriceInput) || 0,
      includesTrainer: planIncludesTrainer,
      benefits,
      isActive: planIsActive,
    }

    if (editingPlan) {
      updatePlanMutation.mutate(
        { id: editingPlan.id, data: payload },
        {
          onSuccess: () => {
            toast({ title: 'Plan Updated', description: `${payload.name} saved successfully`, variant: 'success' })
            setIsPlanDialogOpen(false)
          },
          onError: (err: any) => {
            toast({ title: 'Update Failed', description: err.message || 'Failed to update plan', variant: 'error' })
          },
        }
      )
    } else {
      createPlanMutation.mutate(payload, {
        onSuccess: () => {
          toast({ title: 'Plan Created', description: `${payload.name} added to gym plans`, variant: 'success' })
          setIsPlanDialogOpen(false)
        },
        onError: (err: any) => {
          toast({ title: 'Create Failed', description: err.message || 'Failed to create plan', variant: 'error' })
        },
      })
    }
  }

  const handleSeedDefaults = () => {
    seedPlansMutation.mutate(undefined, {
      onSuccess: (res) => {
        toast({ title: 'Default Plans Ready', description: res.message || 'Default plans seeded', variant: 'success' })
      },
      onError: (err: any) => {
        toast({ title: 'Error', description: err.message || 'Failed to seed plans', variant: 'error' })
      },
    })
  }

  const handleTogglePlanActive = (plan: MembershipPlanItem) => {
    if (plan.isActive) {
      deactivatePlanMutation.mutate(plan.id, {
        onSuccess: () => toast({ title: 'Plan Deactivated', description: `${plan.name} is now inactive`, variant: 'success' }),
        onError: (err: any) => toast({ title: 'Error', description: err.message || 'Failed to deactivate plan', variant: 'error' }),
      })
    } else {
      updatePlanMutation.mutate(
        { id: plan.id, data: { isActive: true } },
        {
          onSuccess: () => toast({ title: 'Plan Activated', description: `${plan.name} is now active`, variant: 'success' }),
          onError: (err: any) => toast({ title: 'Error', description: err.message || 'Failed to activate plan', variant: 'error' }),
        }
      )
    }
  }

  // Pre-fill amount & end date based on real gym plans (or fallback)
  const handlePlanChange = (planName: string) => {
    addForm.setValue('planName', planName)
    const matched = activePlans.find((p) => p.name === planName)
    const start = addForm.getValues('startDate')

    if (matched) {
      addForm.setValue('amount', matched.price)
      if (start) {
        const endDateObj = new Date(start)
        endDateObj.setMonth(endDateObj.getMonth() + matched.durationMonths)
        addForm.setValue('endDate', endDateObj.toISOString().split('T')[0])
      }
      return
    }

    let amt = 999
    let months = 1
    if (planName === 'Standard') {
      amt = 1999
      months = 3
    } else if (planName === 'Premium') {
      amt = 4999
      months = 6
    } else if (planName === 'Annual') {
      amt = 8999
      months = 12
    }

    addForm.setValue('amount', amt)
    if (start) {
      const endDateObj = new Date(start)
      endDateObj.setMonth(endDateObj.getMonth() + months)
      addForm.setValue('endDate', endDateObj.toISOString().split('T')[0])
    }
  }

  // Handle Add Submit
  const onAddSubmit = (data: CreateMembershipInput) => {
    createMembershipMutation.mutate(data, {
      onSuccess: () => {
        toast({ title: 'Success', description: 'Membership created successfully', variant: 'success' })
        setIsAddOpen(false)
        addForm.reset()
        refetch()
      },
      onError: (err: any) => {
        toast({ title: 'Error', description: err.message || 'Failed to create membership', variant: 'error' })
      },
    })
  }

  // Handle Update Submit
  const onUpdateSubmit = (data: UpdateMembershipInput) => {
    if (!selectedMembership) return
    updateMembershipMutation.mutate(
      { id: selectedMembership.id, data: data as any },
      {
        onSuccess: () => {
          toast({ title: 'Success', description: 'Membership status updated successfully', variant: 'success' })
          setIsUpdateOpen(false)
          refetch()
        },
        onError: (err: any) => {
          toast({ title: 'Error', description: err.message || 'Failed to update membership', variant: 'error' })
        },
      }
    )
  }

  const handleUpdateClick = (membership: any) => {
    setSelectedMembership(membership)
    updateForm.reset({
      status: membership.status,
      endDate: membership.endDate ? new Date(membership.endDate).toISOString().split('T')[0] : '',
      notes: membership.notes || '',
    })
    setIsUpdateOpen(true)
  }

  const memberships = membershipsRes?.data || []
  const total = membershipsRes?.pagination?.total || 0
  const totalPages = membershipsRes?.pagination?.totalPages || 1
  const clients = clientsRes?.data || []

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader title="Memberships" description="Manage member contracts and gym-configured membership plans">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-1 rounded-lg border border-border p-1 bg-muted/30">
            <Button
              type="button"
              size="sm"
              variant={activeTab === 'memberships' ? 'default' : 'ghost'}
              onClick={() => setActiveTab('memberships')}
            >
              <CreditCard className="mr-1.5 h-3.5 w-3.5" /> Contracts
            </Button>
            <Button
              type="button"
              size="sm"
              variant={activeTab === 'plans' ? 'default' : 'ghost'}
              onClick={() => setActiveTab('plans')}
            >
              <Layers className="mr-1.5 h-3.5 w-3.5" /> Plans ({activePlans.length})
            </Button>
          </div>
          {activeTab === 'plans' ? (
            <Button onClick={openCreatePlanDialog}>
              <Plus className="mr-2 h-4 w-4" /> New Plan
            </Button>
          ) : (
            <Button onClick={() => setIsAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Create Membership
            </Button>
          )}
        </div>
      </PageHeader>

      {/* Stats Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="glass-card">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Active Contracts</p>
              <h3 className="text-2xl font-bold mt-1 text-emerald-400">{stats?.activeMemberships || 0}</h3>
            </div>
            <div className="h-10 w-10 bg-emerald-500/10 rounded-full flex items-center justify-center text-emerald-400">
              <CreditCard className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Expired Contracts</p>
              <h3 className="text-2xl font-bold mt-1 text-rose-400">{stats?.expiredMemberships || 0}</h3>
            </div>
            <div className="h-10 w-10 bg-rose-500/10 rounded-full flex items-center justify-center text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Upcoming Renewals (30d)</p>
              <h3 className="text-2xl font-bold mt-1 text-amber-400">{stats?.upcomingRenewals || 0}</h3>
            </div>
            <div className="h-10 w-10 bg-amber-500/10 rounded-full flex items-center justify-center text-amber-400">
              <Calendar className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active Tab Body */}
      {activeTab === 'plans' ? (
        <Card className="glass-card">
          <CardContent className="p-0">
            {plansLoading ? (
              <div className="p-6 space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : plans.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Plan Name</TableHead>
                      <TableHead>Tier</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Trainer</TableHead>
                      <TableHead>Benefits</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {plans.map((plan) => (
                      <TableRow key={plan.id}>
                        <TableCell className="font-semibold text-sm">{plan.name}</TableCell>
                        <TableCell><Badge variant="outline">{plan.tier}</Badge></TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {plan.durationMonths} {plan.durationMonths === 1 ? 'month' : 'months'}
                        </TableCell>
                        <TableCell className="text-sm font-semibold">{formatCurrency(plan.price)}</TableCell>
                        <TableCell>
                          {plan.includesTrainer ? (
                            <Badge variant="success">With Trainer</Badge>
                          ) : (
                            <Badge variant="outline">Self-Guided</Badge>
                          )}
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <span className="text-xs text-muted-foreground line-clamp-2">
                            {(plan.benefits || []).length > 0
                              ? plan.benefits.join(' • ')
                              : '—'}
                          </span>
                        </TableCell>
                        <TableCell>
                          {plan.isActive ? (
                            <Badge variant="success">Active</Badge>
                          ) : (
                            <Badge variant="destructive">Inactive</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button variant="ghost" size="icon" onClick={() => openEditPlanDialog(plan)} title="Edit Plan">
                            <Edit2 className="h-4 w-4 text-primary" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleTogglePlanActive(plan)}
                            title={plan.isActive ? 'Deactivate Plan' : 'Activate Plan'}
                          >
                            {plan.isActive ? (
                              <PowerOff className="h-4 w-4 text-destructive" />
                            ) : (
                              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="p-8 text-center space-y-4">
                <EmptyState
                  icon={Layers}
                  title="No gym membership plans configured"
                  description="Create real membership plans for this gym or seed the default templates."
                  actionLabel="Create Plan"
                  onAction={openCreatePlanDialog}
                />
                <Button
                  variant="outline"
                  onClick={handleSeedDefaults}
                  isLoading={seedPlansMutation.isPending}
                >
                  <Sparkles className="mr-2 h-4 w-4" /> Seed Default Plans
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
      /* Memberships Table */
      <Card className="glass-card">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : memberships.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Start Date</TableHead>
                    <TableHead>End Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {memberships.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar fallback={m.client?.name || '?'} size="sm" src={m.client?.avatarUrl} />
                          <div>
                            <p className="text-sm font-medium">{m.client?.name}</p>
                            <p className="text-xs text-muted-foreground">{m.client?.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-semibold">{m.planName}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{formatCurrency(m.amount)}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">{formatDate(m.startDate).split(',')[0]}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">{formatDate(m.endDate).split(',')[0]}</span>
                      </TableCell>
                      <TableCell>{statusBadge(m.status)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => handleUpdateClick(m)} title="Update Status">
                          <ArrowRightLeft className="h-4 w-4 text-primary" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <EmptyState
              icon={CreditCard}
              title="No memberships recorded"
              description="Deploy membership plans for gym clients."
              actionLabel="Create Membership"
              onAction={() => setIsAddOpen(true)}
            />
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 py-3 md:px-6 md:py-4 border-t border-border">
              <span className="text-xs text-muted-foreground">
                Showing {Math.min((page - 1) * pageSize + 1, total)} to {Math.min(page * pageSize, total)} of {total} records
              </span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                  <ChevronLeft className="h-4 w-4 mr-1" /> Previous
                </Button>
                <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                  Next <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      )}

      {/* Create Membership Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Membership</DialogTitle>
            <DialogDescription>Assign a membership plan to a registered member</DialogDescription>
          </DialogHeader>
          <form onSubmit={addForm.handleSubmit(onAddSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="membership-client">Select Member</Label>
              <select
                id="membership-client"
                {...addForm.register('clientId')}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
              >
                <option value="">-- Choose Member --</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.email})</option>
                ))}
              </select>
              {addForm.formState.errors.clientId && (
                <p className="text-xs text-destructive mt-1">{addForm.formState.errors.clientId.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="membership-plan">Plan Type</Label>
                <select
                  id="membership-plan"
                  {...addForm.register('planName')}
                  onChange={(e) => handlePlanChange(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
                >
                  {activePlans.length > 0 ? (
                    activePlans.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name} ({p.durationMonths}m{p.includesTrainer ? ' + Trainer' : ''})
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="Basic">Basic (Monthly)</option>
                      <option value="Standard">Standard (3 Months)</option>
                      <option value="Premium">Premium (6 Months)</option>
                      <option value="Annual">Annual (1 Year)</option>
                    </>
                  )}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="membership-amount">Amount (₹)</Label>
                <Input
                  id="membership-amount"
                  type="number"
                  error={addForm.formState.errors.amount?.message}
                  {...addForm.register('amount', { valueAsNumber: true })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="membership-start">Start Date</Label>
                <Input
                  id="membership-start"
                  type="date"
                  error={addForm.formState.errors.startDate?.message}
                  {...addForm.register('startDate')}
                  onChange={(e) => {
                    const plan = addForm.getValues('planName')
                    let days = 30
                    if (plan === 'Standard') days = 90
                    else if (plan === 'Premium') days = 180
                    else if (plan === 'Annual') days = 365

                    if (e.target.value) {
                      const end = new Date(e.target.value)
                      end.setDate(end.getDate() + days)
                      addForm.setValue('endDate', end.toISOString().split('T')[0])
                    }
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="membership-end">End Date</Label>
                <Input id="membership-end" type="date" error={addForm.formState.errors.endDate?.message} {...addForm.register('endDate')} />
              </div>
            </div>

            <DialogFooter>
              <DialogClose>
                <Button variant="outline" type="button" disabled={createMembershipMutation.isPending}>Cancel</Button>
              </DialogClose>
              <Button type="submit" isLoading={createMembershipMutation.isPending}>Assign Plan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update Membership Dialog */}
      <Dialog open={isUpdateOpen} onOpenChange={setIsUpdateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Update Membership Status</DialogTitle>
            <DialogDescription>Modify status and logs for member plan</DialogDescription>
          </DialogHeader>
          <form onSubmit={updateForm.handleSubmit(onUpdateSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="update-status">Membership Status</Label>
              <select
                id="update-status"
                {...updateForm.register('status')}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
              >
                <option value="ACTIVE">Active</option>
                <option value="FROZEN">Frozen (Paused)</option>
                <option value="EXPIRED">Expired</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="update-end">End Date (Extension)</Label>
              <Input id="update-end" type="date" error={updateForm.formState.errors.endDate?.message} {...updateForm.register('endDate')} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="update-notes">Notes</Label>
              <Textarea id="update-notes" placeholder="Reason for status change..." {...updateForm.register('notes')} />
            </div>

            <DialogFooter>
              <DialogClose>
                <Button variant="outline" type="button" disabled={updateMembershipMutation.isPending}>Cancel</Button>
              </DialogClose>
              <Button type="submit" isLoading={updateMembershipMutation.isPending}>Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Membership Plan Dialog */}
      <Dialog open={isPlanDialogOpen} onOpenChange={setIsPlanDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingPlan ? 'Edit Membership Plan' : 'Create Membership Plan'}</DialogTitle>
            <DialogDescription>Configure real gym-scoped pricing, duration, trainer inclusion, and benefits.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePlanFormSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="plan-name">Plan Name *</Label>
              <Input
                id="plan-name"
                value={planNameInput}
                onChange={(e) => setPlanNameInput(e.target.value)}
                placeholder="e.g. Diamond VIP Coaching Plan"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="plan-tier">Tier *</Label>
                <select
                  id="plan-tier"
                  value={planTierInput}
                  onChange={(e) => setPlanTierInput(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
                >
                  <option value="Basic">Basic</option>
                  <option value="Standard">Standard</option>
                  <option value="Premium">Premium</option>
                  <option value="Diamond">Diamond</option>
                  <option value="Annual">Annual</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="plan-months">Duration (Months) *</Label>
                <Input
                  id="plan-months"
                  type="number"
                  min={1}
                  max={60}
                  value={planMonthsInput}
                  onChange={(e) => setPlanMonthsInput(Number(e.target.value))}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="plan-price">Price (₹) *</Label>
                <Input
                  id="plan-price"
                  type="number"
                  min={0}
                  step="0.01"
                  value={planPriceInput}
                  onChange={(e) => setPlanPriceInput(Number(e.target.value))}
                  required
                />
              </div>
              <div className="flex flex-col justify-end pb-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={planIncludesTrainer}
                    onChange={(e) => setPlanIncludesTrainer(e.target.checked)}
                    className="h-4 w-4 rounded border-border"
                  />
                  <span>Includes Trainer</span>
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="plan-benefits">Benefits (one per line)</Label>
              <Textarea
                id="plan-benefits"
                value={planBenefitsInput}
                onChange={(e) => setPlanBenefitsInput(e.target.value)}
                placeholder={'Full gym floor access\nDedicated personal trainer\nCustom workout & diet plan'}
                className="h-24"
              />
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={planIsActive}
                onChange={(e) => setPlanIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              <span>Active (visible for enrollment)</span>
            </label>

            <DialogFooter>
              <Button variant="outline" type="button" onClick={() => setIsPlanDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                isLoading={createPlanMutation.isPending || updatePlanMutation.isPending}
              >
                {editingPlan ? 'Save Plan' : 'Create Plan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
