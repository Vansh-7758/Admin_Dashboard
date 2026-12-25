'use client'

import { useState } from 'react'
import { PageHeader } from '@/components/layout/page-header'
import { EmptyState } from '@/components/shared/empty-state'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/toast'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  usePendingPayments,
  useConfirmCashPayment,
  useRejectCashPayment,
} from '@/hooks/use-payments'
import type { CashPaymentRequest, PaymentRequestStatus } from '@/services/payments.service'
import { ApiClientError } from '@/services/api-client'
import { formatCurrency, formatDateTime } from '@/lib/utils'
import {
  Banknote,
  RefreshCw,
  Eye,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from 'lucide-react'

function paymentStatusBadge(status: PaymentRequestStatus) {
  switch (status) {
    case 'PENDING_ADMIN_CONFIRMATION':
      return <Badge variant="warning">Pending Confirmation</Badge>
    case 'CONFIRMED':
      return <Badge variant="success">Confirmed</Badge>
    case 'REJECTED':
      return <Badge variant="destructive">Rejected</Badge>
    default:
      return <Badge variant="outline">{status}</Badge>
  }
}

export default function PaymentRequestsPage() {
  const { toast } = useToast()
  const {
    data: requests = [],
    isLoading,
    isFetching,
    error,
    refetch,
  } = usePendingPayments()

  const confirmMutation = useConfirmCashPayment()
  const rejectMutation = useRejectCashPayment()

  const [selectedRequest, setSelectedRequest] = useState<CashPaymentRequest | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isRejectReasonOpen, setIsRejectReasonOpen] = useState(false)
  const [isRejectConfirmOpen, setIsRejectConfirmOpen] = useState(false)
  const [rejectionReason, setRejectionReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)

  const isActionBusy = confirmMutation.isPending || rejectMutation.isPending

  const openDetails = (req: CashPaymentRequest) => {
    setSelectedRequest(req)
    setIsDetailOpen(true)
  }

  const handleConfirmSubmit = () => {
    if (!selectedRequest || isActionBusy) return

    confirmMutation.mutate(
      {
        paymentRequestId: selectedRequest.id,
        clientMemberId: selectedRequest.clientMemberId,
        planName: selectedRequest.planName,
        amount: selectedRequest.amount,
        duration: selectedRequest.duration,
      },
      {
      onSuccess: () => {
        toast({
          title: 'Payment Confirmed',
          description: `Cash payment for ${selectedRequest.clientName} confirmed and membership activated.`,
          variant: 'success',
        })
        setIsConfirmOpen(false)
        setIsDetailOpen(false)
        setSelectedRequest(null)
        refetch()
      },
      onError: (err) => {
        const apiErr = err instanceof ApiClientError ? err : null
        const status = apiErr?.status
        const message = err instanceof Error ? err.message : 'Failed to confirm cash payment'

        if (status === 409 || status === 504) {
          refetch()
        }

        toast({
          title: status === 504 ? 'Verification Timed Out' : 'Confirmation Failed',
          description:
            status === 504
              ? 'Request timed out. Status has been refreshed—please verify before retrying.'
              : message,
          variant: 'error',
        })
        setIsConfirmOpen(false)
      },
    })
  }

  const handleRejectReasonContinue = () => {
    const trimmed = rejectionReason.trim()
    if (trimmed.length < 3) {
      setReasonError('Please enter a rejection reason (at least 3 characters).')
      return
    }
    setReasonError(null)
    setIsRejectReasonOpen(false)
    setIsRejectConfirmOpen(true)
  }

  const handleRejectSubmit = () => {
    if (!selectedRequest || isActionBusy) return

    rejectMutation.mutate(
      {
        paymentRequestId: selectedRequest.id,
        rejectionReason: rejectionReason.trim(),
      },
      {
        onSuccess: () => {
          toast({
            title: 'Payment Rejected',
            description: `Cash payment request for ${selectedRequest.clientName} has been rejected.`,
            variant: 'success',
          })
          setIsRejectConfirmOpen(false)
          setIsDetailOpen(false)
          setSelectedRequest(null)
          setRejectionReason('')
          refetch()
        },
        onError: (err) => {
          const apiErr = err instanceof ApiClientError ? err : null
          const status = apiErr?.status
          const message = err instanceof Error ? err.message : 'Failed to reject cash payment'

          if (status === 409 || status === 504) {
            refetch()
          }

          toast({
            title: status === 504 ? 'Rejection Timed Out' : 'Rejection Failed',
            description:
              status === 504
                ? 'Request timed out. Status has been refreshed—please verify before retrying.'
                : message,
            variant: 'error',
          })
          setIsRejectConfirmOpen(false)
        },
      }
    )
  }

  const errorMessage =
    error instanceof Error ? error.message : null

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Payment Requests"
        description="Review, confirm, or reject pending cash membership payment requests"
      >
        <Button
          variant="outline"
          onClick={() => refetch()}
          disabled={isFetching || isActionBusy}
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </PageHeader>

      {errorMessage && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-destructive/40 bg-destructive/10 text-sm text-destructive">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to load pending payment requests</p>
            <p className="text-xs mt-0.5 opacity-90">{errorMessage}</p>
          </div>
        </div>
      )}

      <Card className="glass-card">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
              ))}
            </div>
          ) : requests.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client</TableHead>
                    <TableHead>Plan & Duration</TableHead>
                    <TableHead>Trainer</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Requested At</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((req) => (
                    <TableRow key={req.id}>
                      <TableCell>
                        <div>
                          <p className="text-sm font-medium text-foreground">{req.clientName}</p>
                          <p className="text-xs font-mono text-muted-foreground">{req.clientMemberId}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm font-semibold text-foreground">{req.planName}</p>
                          <p className="text-xs text-muted-foreground">{req.duration}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">{req.trainerOption}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-semibold">{formatCurrency(req.amount)}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-muted-foreground">{formatDateTime(req.createdAt)}</span>
                      </TableCell>
                      <TableCell>{paymentStatusBadge(req.status)}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openDetails(req)}
                        >
                          <Eye className="mr-1.5 h-3.5 w-3.5" /> Review
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <EmptyState
              icon={Banknote}
              title="No pending cash payment requests"
              description="New cash membership checkout requests from clients will appear here for verification."
            />
          )}
        </CardContent>
      </Card>

      {/* Payment Request Details Dialog */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Cash Payment Request Details</DialogTitle>
            <DialogDescription>
              Verify physical cash receipt before confirming membership activation.
            </DialogDescription>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border bg-card/40 p-4 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Client Name</p>
                  <p className="font-medium text-foreground">{selectedRequest.clientName}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Client Member ID</p>
                  <p className="font-mono text-xs text-foreground mt-0.5">{selectedRequest.clientMemberId}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Membership Plan</p>
                  <p className="font-semibold text-foreground">
                    {selectedRequest.planName}
                    {selectedRequest.planTier ? ` (${selectedRequest.planTier})` : ''}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Duration</p>
                  <p className="text-foreground">{selectedRequest.duration}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Trainer Option</p>
                  <p className="text-foreground">{selectedRequest.trainerOption}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Amount Payable</p>
                  <p className="font-bold text-primary">{formatCurrency(selectedRequest.amount)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Payment Method</p>
                  <p className="text-foreground">{selectedRequest.paymentMethod}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <div className="mt-0.5">{paymentStatusBadge(selectedRequest.status)}</div>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground">Requested At</p>
                  <p className="text-xs text-foreground">{formatDateTime(selectedRequest.createdAt)}</p>
                </div>
                {selectedRequest.notes && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-muted-foreground">Notes</p>
                    <p className="text-xs text-foreground mt-0.5">{selectedRequest.notes}</p>
                  </div>
                )}
              </div>

              {selectedRequest.status === 'PENDING_ADMIN_CONFIRMATION' && (
                <DialogFooter className="gap-2 sm:gap-2">
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={isActionBusy}
                    onClick={() => {
                      setRejectionReason('')
                      setReasonError(null)
                      setIsRejectReasonOpen(true)
                    }}
                  >
                    <XCircle className="mr-1.5 h-4 w-4" /> Reject
                  </Button>
                  <Button
                    type="button"
                    disabled={isActionBusy}
                    onClick={() => setIsConfirmOpen(true)}
                  >
                    <CheckCircle2 className="mr-1.5 h-4 w-4" /> Confirm Cash Received
                  </Button>
                </DialogFooter>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirm Cash Payment Dialog */}
      <ConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        onConfirm={handleConfirmSubmit}
        title="Confirm Cash Payment Received?"
        description={
          selectedRequest
            ? `Confirm that you have physically received ${formatCurrency(selectedRequest.amount)} in cash from ${selectedRequest.clientName} (${selectedRequest.clientMemberId}). This will activate their ${selectedRequest.planName} membership.`
            : ''
        }
        confirmText="Confirm Payment"
        isLoading={confirmMutation.isPending}
      />

      {/* Reject Reason Dialog */}
      <Dialog open={isRejectReasonOpen} onOpenChange={setIsRejectReasonOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Cash Payment Request</DialogTitle>
            <DialogDescription>
              Provide a reason for rejecting this payment request. The membership will remain inactive.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="rejection-reason">Rejection Reason *</Label>
            <Textarea
              id="rejection-reason"
              placeholder="e.g. Cash not received at front desk"
              value={rejectionReason}
              onChange={(e) => {
                setRejectionReason(e.target.value)
                if (reasonError) setReasonError(null)
              }}
              error={reasonError || undefined}
              className="h-24"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsRejectReasonOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleRejectReasonContinue}
            >
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Final Confirmation Dialog */}
      <ConfirmDialog
        open={isRejectConfirmOpen}
        onOpenChange={setIsRejectConfirmOpen}
        onConfirm={handleRejectSubmit}
        title="Reject Payment Request?"
        description={
          selectedRequest
            ? `Reject ${selectedRequest.clientName}'s cash payment request for ${selectedRequest.planName} with reason: "${rejectionReason.trim()}"?`
            : ''
        }
        confirmText="Reject Payment"
        isLoading={rejectMutation.isPending}
      />
    </div>
  )
}
