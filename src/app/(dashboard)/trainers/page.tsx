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
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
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
  recruitTrainerSchema,
  updateTrainerSchema,
} from '@/lib/validators/trainer'
import {
  useTrainers,
  useTrainer,
  useCreateTrainer,
  useUpdateTrainer,
  useDeleteTrainer,
} from '@/hooks/use-trainers'
import {
  Dumbbell,
  Plus,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Trash2,
  Award,
  BookOpen,
  Eye,
  Phone,
  Mail,
} from 'lucide-react'

const statusBadge = (status: string) => {
  switch (status) {
    case 'ACTIVE': return <Badge variant="success">Active</Badge>
    case 'INACTIVE': return <Badge variant="secondary">Inactive</Badge>
    case 'SUSPENDED': return <Badge variant="destructive">Suspended</Badge>
    default: return <Badge variant="outline">{status}</Badge>
  }
}

export default function TrainersPage() {
  const { toast } = useToast()
  const [page, setPage] = useState(1)
  const pageSize = 8

  // Queries
  const { data: trainersRes, isLoading, refetch } = useTrainers({ page, pageSize })

  // Mutations
  const createTrainerMutation = useCreateTrainer()
  const updateTrainerMutation = useUpdateTrainer()
  const deleteTrainerMutation = useDeleteTrainer()

  // Selected trainer for View/Edit/Delete
  const [selectedTrainer, setSelectedTrainer] = useState<any>(null)
  const [viewTrainerId, setViewTrainerId] = useState<string | null>(null)
  const { data: viewTrainerRes, isLoading: viewTrainerLoading } = useTrainer(viewTrainerId || '')
  const viewedTrainer = viewTrainerRes?.data as any

  // Modal visibility states
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isViewOpen, setIsViewOpen] = useState(false)

  // React Hook Form for Recruit by Member ID
  const addForm = useForm<any>({
    resolver: zodResolver(recruitTrainerSchema),
    defaultValues: {
      memberId: '',
    },
  })

  // React Hook Form for Edit
  const editForm = useForm<any>({
    resolver: zodResolver(updateTrainerSchema),
  })

  // Handle Recruit Submit
  const onAddSubmit = (data: any) => {
    createTrainerMutation.mutate(data, {
      onSuccess: () => {
        toast({ title: 'Success', description: 'Trainer recruited successfully', variant: 'success' })
        setIsAddOpen(false)
        addForm.reset()
        refetch()
      },
      onError: (err: any) => {
        toast({ title: 'Error', description: err.message || 'Failed to recruit trainer', variant: 'error' })
      },
    })
  }

  // Handle Edit Submit
  const onEditSubmit = (data: any) => {
    if (!selectedTrainer) return
    updateTrainerMutation.mutate(
      { id: selectedTrainer.id, data: data as any },
      {
        onSuccess: () => {
          toast({ title: 'Success', description: 'Trainer updated successfully', variant: 'success' })
          setIsEditOpen(false)
          refetch()
        },
        onError: (err: any) => {
          toast({ title: 'Error', description: err.message || 'Failed to update trainer', variant: 'error' })
        },
      }
    )
  }

  // Handle Delete Confirm
  const onDeleteConfirm = () => {
    if (!selectedTrainer) return
    deleteTrainerMutation.mutate(selectedTrainer.id, {
      onSuccess: () => {
        toast({ title: 'Success', description: 'Trainer deleted successfully', variant: 'success' })
        refetch()
      },
      onError: (err: any) => {
        toast({ title: 'Error', description: err.message || 'Failed to delete trainer', variant: 'error' })
      },
    })
  }

  const handleEditClick = (trainer: any) => {
    setSelectedTrainer(trainer)
    editForm.reset({
      name: trainer.name,
      email: trainer.email,
      phone: trainer.phone || '',
      specialization: trainer.specialization || '',
      experience: trainer.experience || undefined,
      bio: trainer.bio || '',
      status: trainer.status,
    })
    setIsEditOpen(true)
  }

  const handleViewClick = (trainer: any) => {
    setViewTrainerId(trainer.id)
    setSelectedTrainer(trainer)
    setIsViewOpen(true)
  }

  const handleDeleteClick = (trainer: any) => {
    setSelectedTrainer(trainer)
    setIsDeleteOpen(true)
  }

  const trainers = trainersRes?.data || []
  const total = trainersRes?.pagination?.total || 0
  const totalPages = trainersRes?.pagination?.totalPages || 1

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader title="Trainers" description="Manage trainers, coaching staff, and assignments">
        <Button onClick={() => setIsAddOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Add Trainer
        </Button>
      </PageHeader>

      {/* Trainers Table */}
      <Card className="glass-card">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : trainers.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Trainer</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Specialization</TableHead>
                    <TableHead>Experience</TableHead>
                    <TableHead>Active Clients</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trainers.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar fallback={t.name} size="sm" src={t.avatarUrl} />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => handleViewClick(t)}
                              className="text-sm font-medium hover:text-primary transition-colors text-left cursor-pointer"
                            >
                              {t.name}
                            </button>
                            <p className="text-xs text-muted-foreground">{t.email}</p>
                            {t.bio && (
                              <p className="text-[11px] text-muted-foreground/80 line-clamp-1 max-w-[240px] mt-0.5" title={t.bio}>
                                {t.bio}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{t.phone || 'N/A'}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-sm">
                          <BookOpen className="h-3.5 w-3.5 text-primary" />
                          <span>{t.specialization || 'General'}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-sm">
                          <Award className="h-3.5 w-3.5 text-amber-400" />
                          <span>{t.experience ? `${t.experience} Years` : 'N/A'}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-semibold text-foreground">
                          {(t as any)._count?.trainerAllocations || 0} Clients
                        </span>
                      </TableCell>
                      <TableCell>{statusBadge(t.status)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => handleViewClick(t)} title="View Profile">
                            <Eye className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleEditClick(t)} title="Edit">
                            <Edit2 className="h-4 w-4 text-primary" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDeleteClick(t)} title="Delete">
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <EmptyState
              icon={Dumbbell}
              title="No trainers found"
              description="Register new fitness instructors to assign to gym members."
              actionLabel="Add Trainer"
              onAction={() => setIsAddOpen(true)}
            />
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 py-3 md:px-6 md:py-4 border-t border-border">
              <span className="text-xs text-muted-foreground">
                Showing {Math.min((page - 1) * pageSize + 1, total)} to {Math.min(page * pageSize, total)} of {total} trainers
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

      {/* Recruit Trainer Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Recruit Trainer</DialogTitle>
            <DialogDescription>Associate an existing trainer using their permanent Trainer Member ID</DialogDescription>
          </DialogHeader>
          <form onSubmit={addForm.handleSubmit(onAddSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="trainer-member-id">Trainer Member ID</Label>
              <Input
                id="trainer-member-id"
                placeholder="e.g. TRN-102938"
                error={addForm.formState.errors.memberId?.message as any}
                {...addForm.register('memberId')}
              />
            </div>

            <DialogFooter>
              <DialogClose>
                <Button variant="outline" type="button" disabled={createTrainerMutation.isPending}>Cancel</Button>
              </DialogClose>
              <Button type="submit" isLoading={createTrainerMutation.isPending}>Recruit Trainer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Trainer Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Trainer Details</DialogTitle>
            <DialogDescription>Update info and status of the instructor</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Full Name</Label>
              <Input id="edit-name" error={editForm.formState.errors.name?.message as any} {...editForm.register('name')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-email">Email Address</Label>
              <Input id="edit-email" type="email" error={editForm.formState.errors.email?.message as any} {...editForm.register('email')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-phone">Phone Number</Label>
              <Input id="edit-phone" error={editForm.formState.errors.phone?.message as any} {...editForm.register('phone')} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-spec">Specialization</Label>
                <Input id="edit-spec" error={editForm.formState.errors.specialization?.message as any} {...editForm.register('specialization')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-exp">Experience (Years)</Label>
                <Input
                  id="edit-exp"
                  type="number"
                  error={editForm.formState.errors.experience?.message as any}
                  {...editForm.register('experience', { valueAsNumber: true })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-bio">Bio</Label>
              <Textarea id="edit-bio" placeholder="Short coaching background and focus areas..." {...editForm.register('bio')} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-status">Status</Label>
              <select
                id="edit-status"
                {...editForm.register('status')}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>

            <DialogFooter>
              <DialogClose>
                <Button variant="outline" type="button" disabled={updateTrainerMutation.isPending}>Cancel</Button>
              </DialogClose>
              <Button type="submit" isLoading={updateTrainerMutation.isPending}>Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Trainer Profile Dialog (live synced from mobile app when available) */}
      <Dialog open={isViewOpen} onOpenChange={(open) => { setIsViewOpen(open); if (!open) setViewTrainerId(null) }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Trainer Profile</DialogTitle>
            <DialogDescription>Synced profile details and active client pairings</DialogDescription>
          </DialogHeader>
          {viewTrainerLoading && !viewedTrainer ? (
            <div className="space-y-4 py-4">
              <Skeleton className="h-16 w-16 rounded-full mx-auto" />
              <Skeleton className="h-4 w-1/2 mx-auto" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : (() => {
            const detail = viewedTrainer || selectedTrainer
            if (!detail) return null
            const assignedClients = viewedTrainer?.trainerAllocations || []
            return (
              <div className="space-y-5">
                <div className="flex items-center gap-4">
                  <Avatar fallback={detail.name} src={detail.avatarUrl} size="lg" className="h-16 w-16 ring-2 ring-primary/20 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-bold text-foreground truncate">{detail.name}</h3>
                      {statusBadge(detail.status)}
                    </div>
                    {detail.memberId && (
                      <p className="text-xs font-mono text-muted-foreground mt-0.5">{detail.memberId}</p>
                    )}
                    <p className="text-xs text-primary font-medium mt-1">
                      {detail.specialization || 'General Coaching'}
                      {detail.experience ? ` • ${detail.experience} Years Experience` : ''}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm rounded-xl border border-border/50 bg-muted/20 p-3.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="truncate">{detail.email}</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="truncate">{detail.phone || 'N/A'}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Bio</p>
                  <p className="text-sm text-foreground/90 rounded-xl border border-border/40 bg-card/50 p-3 leading-relaxed">
                    {detail.bio || 'No bio provided yet.'}
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Assigned Clients ({assignedClients.length})
                  </p>
                  {assignedClients.length > 0 ? (
                    <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                      {assignedClients.map((alloc: any) => (
                        <div key={alloc.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/40 bg-card/40 p-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar fallback={alloc.client?.name || '?'} src={alloc.client?.avatarUrl} size="sm" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate">{alloc.client?.name || 'Client'}</p>
                              <p className="text-[11px] text-muted-foreground truncate">
                                {alloc.client?.memberId || alloc.client?.email || ''}
                              </p>
                            </div>
                          </div>
                          {alloc.isCrossGym && (
                            <Badge variant="outline" className="text-[10px] shrink-0">External</Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No active clients assigned.</p>
                  )}
                </div>

                <DialogFooter>
                  <DialogClose>
                    <Button variant="outline" type="button">Close</Button>
                  </DialogClose>
                </DialogFooter>
              </div>
            )
          })()}
        </DialogContent>
      </Dialog>

      {/* Remove Gym Association Confirm Dialog */}
      <ConfirmDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        onConfirm={onDeleteConfirm}
        title={`Remove trainer ${selectedTrainer?.name} from gym?`}
        description="This removes the trainer's association with your gym and deactivates their active client pairings while preserving their global account and historical records."
        isLoading={deleteTrainerMutation.isPending}
      />
    </div>
  )
}
