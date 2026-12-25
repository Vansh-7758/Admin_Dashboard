'use client'

import { PageHeader } from '@/components/layout/page-header'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useRouter } from 'next/navigation'
import {
  Users,
  CreditCard,
  Dumbbell,
  IndianRupee,
  TrendingUp,
  Activity,
  Sparkles,
  Zap,
  Calendar,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Plus,
} from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  useDashboardStats,
  useRevenueTrend,
  useDashboardActivity,
} from '@/hooks/use-dashboard'
import { useAllocations } from '@/hooks/use-allocations'
import { formatCurrency, formatDate, formatDateTime } from '@/lib/utils'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import { AllocationNetwork } from '@/components/shared/allocation-network'
import { SmartAssignmentPanel } from '@/components/shared/smart-assignment-panel'

export default function DashboardPage() {
  const router = useRouter()
  const { data: stats, isLoading: statsLoading } = useDashboardStats()
  const { data: revenue = [], isLoading: revenueLoading } = useRevenueTrend()
  const { data: activityData, isLoading: activityLoading } = useDashboardActivity()
  const { data: allocations = [] } = useAllocations()

  const recentActivities = activityData?.activities || []
  const upcomingRenewals = activityData?.upcomingRenewals || []
  const hasRevenueData = revenue.some((point) => point.value > 0)

  return (
    <div className="space-y-8 animate-fade-in relative pb-10">
      
      {/* Immersive Welcome Header */}
      <div className="relative rounded-2xl overflow-hidden p-4 sm:p-6 md:p-8 bg-gradient-to-r from-primary/10 via-accent/5 to-transparent border border-border/30 backdrop-blur-sm shadow-xl">
        <div className="inline-flex md:absolute md:top-3 md:right-3 mb-2 md:mb-0 items-center gap-1.5 px-2.5 py-1 bg-primary/10 border border-primary/20 rounded-full text-[10px] font-bold tracking-wider text-primary uppercase animate-pulse">
          <Zap className="h-3 w-3" />
          <span>Active Command Mode</span>
        </div>
        <div className="max-w-xl space-y-2">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-2 flex-wrap">
            <span>Vyayam AI Operations Center</span>
            <Sparkles className="h-5 w-5 text-amber-400 animate-spin shrink-0" style={{ animationDuration: '4s' }} />
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Coaching allocations, membership contracts, system analytics, and AI recommendations synchronizing live.
          </p>
        </div>
      </div>

      {/* Stats Bento Section (Matching Screenshot exact numbers) */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2 xl:grid-cols-4 stagger-children">
        {/* Card 1: Total Members */}
        <div className="glass-card rounded-xl p-4 sm:p-6 flex flex-col justify-between border-border/40 bg-card/45 backdrop-blur-md relative overflow-hidden group hover:scale-[1.01] transition-all">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Total Members</span>
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary border border-primary/20">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 sm:mt-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight font-mono">
              {statsLoading ? '...' : (stats?.totalMembers ?? 0)}
            </h3>
            <p className="text-xs text-emerald-500 font-semibold mt-1 flex items-center gap-1">
              <TrendingUp className="h-3 w-3" />
              <span>{stats?.newMembersThisMonth ?? 0} new this month</span>
            </p>
          </div>
        </div>

        {/* Card 2: Active Memberships */}
        <div className="glass-card rounded-xl p-4 sm:p-6 flex flex-col justify-between border-border/40 bg-card/45 backdrop-blur-md relative overflow-hidden group hover:scale-[1.01] transition-all">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Active Memberships</span>
            <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center text-accent border border-accent/20">
              <CreditCard className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 sm:mt-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight font-mono">
              {statsLoading ? '...' : (stats?.activeMemberships ?? 0)}
            </h3>
            <p className="text-xs text-primary font-semibold mt-1 flex items-center gap-1">
              <Activity className="h-3 w-3" />
              <span>{stats?.upcomingRenewals ?? 0} upcoming renewals</span>
            </p>
          </div>
        </div>

        {/* Card 3: Revenue */}
        <div className="glass-card rounded-xl p-4 sm:p-6 flex flex-col justify-between border-border/40 bg-card/45 backdrop-blur-md relative overflow-hidden group hover:scale-[1.01] transition-all">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Revenue</span>
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary border border-primary/20">
              <IndianRupee className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 sm:mt-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight font-mono">
              {statsLoading ? '...' : formatCurrency(stats?.monthlyRevenue ?? 0)}
            </h3>
            <p className="text-xs text-emerald-500 font-semibold mt-1 flex items-center gap-1">
              <TrendingUp className="h-3 w-3" />
              <span>Last 30 days</span>
            </p>
          </div>
        </div>

        {/* Card 4: Total Trainers */}
        <div className="glass-card rounded-xl p-4 sm:p-6 flex flex-col justify-between border-border/40 bg-card/45 backdrop-blur-md relative overflow-hidden group hover:scale-[1.01] transition-all">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Total Trainers</span>
            <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center text-accent border border-accent/20">
              <Dumbbell className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 sm:mt-4">
            <h3 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight font-mono">
              {statsLoading ? '...' : (stats?.totalTrainers ?? 0)}
            </h3>
            <p className="text-xs text-primary font-semibold mt-1 flex items-center gap-1">
              <Plus className="h-3 w-3" />
              <span>+{stats?.newMembersThisMonth ?? 0} new signups</span>
            </p>
          </div>
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className="flex flex-wrap gap-3 md:gap-4 items-center">
        <Button onClick={() => router.push('/members')} className="w-full sm:w-auto bg-primary hover:bg-primary/95 text-primary-foreground shadow-md shadow-primary/10 rounded-xl px-5 h-11 border-none cursor-pointer">
          <UserPlus className="h-4 w-4 mr-2" /> Add Member
        </Button>
        <Button onClick={() => router.push('/allocations')} variant="outline" className="w-full sm:w-auto border-border/45 bg-card/40 hover:bg-muted/50 rounded-xl px-5 h-11 text-foreground cursor-pointer">
          <Calendar className="h-4 w-4 mr-2" /> Schedule Trainer
        </Button>
      </div>

      {/* Main Charts & Activity Bento Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Revenue Trend Chart */}
        <Card className="glass-card border-border/40 lg:col-span-2 p-4 sm:p-6 flex flex-col justify-between min-h-[300px] md:min-h-[360px]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-4 mb-4">
            <div>
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-foreground">Revenue Trend</CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">Actual monthly membership revenue for your gym</CardDescription>
            </div>
            <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px]">Live Data</Badge>
          </div>
          <div className="h-64 w-full">
            {revenueLoading ? (
              <Skeleton className="h-full w-full rounded-xl" />
            ) : hasRevenueData ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenue} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="#888888" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#888888" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(val) => `₹${val/1000}k`} />
                  <Tooltip
                    contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: '12px', fontSize: '11px' }}
                    labelStyle={{ fontWeight: 'bold' }}
                    formatter={(value: any) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Revenue']}
                  />
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" opacity={0.2} />
                  <Bar dataKey="value" fill="var(--color-primary)" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center border border-dashed border-border/40 rounded-xl text-center px-4">
                <IndianRupee className="h-7 w-7 text-muted-foreground/40 mb-2" />
                <p className="text-sm font-medium text-foreground">No revenue recorded yet</p>
                <p className="text-xs text-muted-foreground mt-1">Revenue will appear here once memberships are activated in your gym.</p>
              </div>
            )}
          </div>
        </Card>

        {/* Recent Activity Timeline */}
        <Card className="glass-card border-border/40 p-4 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-border/40 pb-4 mb-4">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-foreground">Recent Activity</CardTitle>
          </div>

          {activityLoading ? (
            <div className="space-y-3 flex-grow">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : recentActivities.length > 0 ? (
            <div className="space-y-4 flex-grow mt-2">
              {recentActivities.map((act) => (
                <div key={act.id} className="flex gap-3 items-start">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0 border border-primary/20">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <h4 className="text-xs font-bold text-foreground truncate">{act.action.replaceAll('_', ' ')}</h4>
                    <p className="text-[10px] text-muted-foreground truncate">
                      {act.admin?.name || 'Admin'} • {formatDateTime(act.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-grow flex flex-col items-center justify-center text-center py-8 border border-dashed border-border/40 rounded-xl px-4">
              <Activity className="h-6 w-6 text-muted-foreground/40 mb-2" />
              <p className="text-xs font-medium text-foreground">No recent activity</p>
              <p className="text-[11px] text-muted-foreground mt-1">Actions performed in your gym will show up here.</p>
            </div>
          )}
        </Card>
      </div>

      {/* Trainer Allocation Canvas Section */}
      <div className="space-y-4 pt-4 border-t border-border/40">
        <div className="flex flex-col space-y-1">
          <h3 className="text-sm font-bold text-foreground tracking-tight flex items-center gap-2">
            <span>Coaching Allocation Canvas</span>
            <Badge variant="outline" className="border-primary/20 text-primary text-[10px] py-0.5">Neural Network Graph</Badge>
          </h3>
          <p className="text-xs text-muted-foreground">
            Drag nodes to map relationships. Click links to delete allocations.
          </p>
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <div className="xl:col-span-2">
            <AllocationNetwork allocations={allocations} />
          </div>
          <div>
            <SmartAssignmentPanel />
          </div>
        </div>
      </div>

      {/* Upcoming Renewals Table */}
      <Card className="glass-card border-border/40 p-0 overflow-hidden">
        <div className="p-4 sm:p-6 flex justify-between items-center gap-2 border-b border-border/40">
          <CardTitle className="text-sm font-bold uppercase tracking-wider text-foreground">Upcoming Renewals</CardTitle>
          <span onClick={() => router.push('/memberships')} className="text-xs text-primary font-semibold hover:underline cursor-pointer">View All</span>
        </div>
        <CardContent className="p-0">
          {activityLoading ? (
            <div className="p-6 space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : upcomingRenewals.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow className="border-b border-border/40 hover:bg-transparent">
                  <TableHead className="font-semibold text-muted-foreground">Member</TableHead>
                  <TableHead className="font-semibold text-muted-foreground">Plan Type</TableHead>
                  <TableHead className="font-semibold text-muted-foreground text-right">Due Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {upcomingRenewals.map((m) => (
                  <TableRow key={m.id} className="border-b border-border/40">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar fallback={m.client?.name || '?'} size="sm" src={m.client?.avatarUrl} />
                        <div>
                          <p className="text-xs font-bold text-foreground">{m.client?.name}</p>
                          <p className="text-[10px] text-muted-foreground">{m.client?.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs font-semibold text-foreground">{m.planName}</TableCell>
                    <TableCell className="text-xs font-bold font-mono text-primary text-right">{formatDate(m.endDate)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-foreground">No upcoming renewals</p>
              <p className="text-xs text-muted-foreground mt-1">Active memberships expiring within 30 days will appear here.</p>
            </div>
          )}
        </CardContent>
      </Card>

    </div>
  )
}
