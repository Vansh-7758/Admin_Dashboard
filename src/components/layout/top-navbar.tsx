'use client'

import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { useTheme } from 'next-themes'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { useSession, useLogout } from '@/hooks/use-auth'
import {
  Bell,
  Search,
  Moon,
  Sun,
  Dumbbell,
  LogOut,
  LayoutDashboard,
  Users,
  CreditCard,
  Banknote,
  GitBranch,
  ChevronDown,
  HeartPulse,
  Apple,
  Settings,
  BarChart3,
  Menu,
  X,
} from 'lucide-react'

export function TopNavbar() {
  const pathname = usePathname()
  const { theme, setTheme } = useTheme()
  const { data: user } = useSession()
  const logoutMutation = useLogout()
  const [mounted, setMounted] = useState(false)

  const displayName = user?.name?.trim() || 'Admin'
  const firstLetter = displayName.charAt(0).toUpperCase()

  useEffect(() => {
    setMounted(true)
  }, [])
  
  // Dropdown states
  const [profileOpen, setProfileOpen] = useState(false)
  const [trackingOpen, setTrackingOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  
  const profileRef = useRef<HTMLDivElement>(null)
  const trackingRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLDivElement>(null)

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false)
      }
      if (trackingRef.current && !trackingRef.current.contains(event.target as Node)) {
        setTrackingOpen(false)
      }
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Close all dropdowns when route/pathname changes
  useEffect(() => {
    setProfileOpen(false)
    setTrackingOpen(false)
    setSearchOpen(false)
    setMobileMenuOpen(false)
  }, [pathname])

  // Lock body scroll & handle Escape key while mobile menu drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false)
    }
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', handleEscape)
    }
  }, [mobileMenuOpen])

  const handleLogout = () => {
    setProfileOpen(false)
    setMobileMenuOpen(false)
    logoutMutation.mutate()
  }

  // Navigation Items
  const navItems = [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { label: 'Members', href: '/members', icon: Users },
    { label: 'Memberships', href: '/memberships', icon: CreditCard },
    { label: 'Payments', href: '/payment-requests', icon: Banknote },
    { label: 'Trainers', href: '/trainers', icon: Dumbbell },
    { label: 'Allocations', href: '/allocations', icon: GitBranch },
  ]

  const trackingItems = [
    { label: 'Health Metrics', href: '/health-metrics', icon: HeartPulse },
    { label: 'Nutrition', href: '/nutrition', icon: Apple },
  ]

  // All navigation items for the mobile hamburger menu drawer
  const mobileAllLinks = [
    ...navItems,
    ...trackingItems,
    { label: 'Notifications', href: '/notifications', icon: Bell },
    { label: 'Reports', href: '/reports', icon: BarChart3 },
    { label: 'Settings', href: '/settings', icon: Settings },
  ]

  const isTrackingActive = pathname === '/health-metrics' || pathname === '/nutrition'

  return (
    <>
    <div className="sticky top-2 md:top-4 z-40 w-[calc(100%-1rem)] md:w-[calc(100%-2rem)] max-w-7xl mx-auto rounded-2xl border border-border/45 bg-card/45 backdrop-blur-xl shadow-xl shadow-black/20 transition-all duration-300">
      {/* Upper Header Row */}
      <header className="flex h-14 md:h-16 items-center justify-between px-2.5 sm:px-3 md:px-8 border-b border-border/40 gap-1.5 sm:gap-2">
        {/* Left: Brand/Logo */}
        <Link href="/dashboard" className="flex items-center gap-2 md:gap-3 transform hover:scale-[1.02] transition-all min-w-0 shrink">
          <div className="flex h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 items-center justify-center rounded-xl overflow-hidden shadow-lg shadow-primary/10 border border-primary/20 shrink-0">
            <img src="/vyayam-logo.jpg" alt="Vyayam AI Logo" className="h-full w-full object-cover" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm sm:text-base md:text-lg font-extrabold tracking-tight text-primary leading-none truncate">Vyayam AI</span>
            <span className="hidden sm:block text-[9px] md:text-[10px] font-semibold text-muted-foreground tracking-wider uppercase mt-0.5 truncate">Executive Portal</span>
          </div>
        </Link>

        {/* Right Actions */}
        <div className="flex items-center gap-0.5 sm:gap-2 md:gap-3 shrink-0">
          {/* Search Trigger */}
          <div ref={searchRef} className="relative">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-full"
              onClick={() => setSearchOpen(!searchOpen)}
              aria-label="Search"
            >
              <Search className="h-[17px] w-[17px] md:h-[18px] md:w-[18px]" />
            </Button>
            {searchOpen && (
              <div className="fixed left-4 right-4 top-[4.5rem] md:absolute md:left-auto md:right-0 md:top-auto md:mt-2 md:w-72 rounded-xl border border-border bg-card p-2 shadow-xl animate-slide-down z-50">
                <input
                  type="text"
                  placeholder="Quick search..."
                  className="w-full rounded-lg bg-background border border-border px-3 py-2 md:py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  autoFocus
                />
              </div>
            )}
          </div>

          {/* Theme Toggle */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-full"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle theme"
          >
            {!mounted ? (
              <div className="h-[17px] w-[17px] md:h-[18px] md:w-[18px]" />
            ) : theme === 'dark' ? (
              <Sun className="h-[17px] w-[17px] md:h-[18px] md:w-[18px]" />
            ) : (
              <Moon className="h-[17px] w-[17px] md:h-[18px] md:w-[18px]" />
            )}
          </Button>

          {/* Notifications */}
          <Link href="/notifications">
            <Button
              variant="ghost"
              size="icon"
              className="relative h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-full"
              aria-label="Notifications"
            >
              <Bell className="h-[17px] w-[17px] md:h-[18px] md:w-[18px]" />
              <span className="absolute top-1.5 right-1.5 md:top-2 md:right-2 h-2 w-2 rounded-full bg-primary animate-pulse-glow" />
            </Button>
          </Link>

          {/* User Profile Dropdown */}
          <div ref={profileRef} className="relative md:ml-1">
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              className="flex items-center gap-1.5 focus:outline-none cursor-pointer group p-0.5 md:p-0"
              aria-label="User profile menu"
            >
              <Avatar
                src={user?.avatarUrl}
                alt={displayName}
                fallback={firstLetter}
                size="sm"
                className="ring-2 ring-primary/20 group-hover:ring-primary/45 transition-all"
              />
              <ChevronDown className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors hidden sm:block" />
            </button>
            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card p-1.5 shadow-xl animate-slide-down z-50">
                <div className="px-3 py-2 border-b border-border/40 mb-1">
                  <p className="text-sm font-semibold text-foreground truncate">{displayName}</p>
                  <p className="text-xs text-muted-foreground truncate">{user?.email || ''}</p>
                </div>
                <Link href="/settings" onClick={() => setProfileOpen(false)}>
                  <div className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted/50 cursor-pointer">
                    <Settings className="h-4 w-4" />
                    <span>Settings</span>
                  </div>
                </Link>
                <div
                  onClick={handleLogout}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-destructive hover:bg-destructive/10 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Hamburger Menu Button (hidden on tablet/desktop) */}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden h-9 w-9 text-foreground hover:bg-muted/50 rounded-lg ml-0.5"
            onClick={() => {
              setProfileOpen(false)
              setSearchOpen(false)
              setMobileMenuOpen((prev) => !prev)
            }}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>
        </div>
      </header>

      {/* Lower Navigation Tabs Row */}
      <nav className="hidden md:flex items-center px-4 md:px-8 overflow-x-auto md:overflow-visible scrollbar-none h-12">
        <div className="flex items-center gap-1 md:gap-2 h-full">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-2 px-3 h-full text-sm font-medium border-b-2 transition-all relative whitespace-nowrap',
                  isActive
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            )
          })}

          {/* Tracking Dropdown */}
          <div ref={trackingRef} className="h-full relative flex items-center">
            <button
              onClick={() => setTrackingOpen(!trackingOpen)}
              className={cn(
                'flex items-center gap-1.5 px-3 h-full text-sm font-medium border-b-2 transition-all cursor-pointer whitespace-nowrap',
                isTrackingActive
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <HeartPulse className="h-4 w-4" />
              <span>Tracking</span>
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", trackingOpen && "rotate-180")} />
            </button>
            {trackingOpen && (
              <div className="absolute left-0 top-full mt-1 w-48 rounded-xl border border-border bg-card p-1 shadow-xl animate-slide-down z-50 hidden md:block">
                {trackingItems.map((sub) => {
                  const SubIcon = sub.icon
                  const isSubActive = pathname === sub.href
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      onClick={() => setTrackingOpen(false)}
                    >
                      <div
                        className={cn(
                          'flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer',
                          isSubActive
                            ? 'bg-primary/10 text-primary font-medium'
                            : 'text-foreground hover:bg-muted/50'
                        )}
                      >
                        <SubIcon className="h-4 w-4" />
                        <span>{sub.label}</span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>

          {/* Inline sub-items on mobile/tablet */}
          {trackingOpen && (
            <div className="flex items-center gap-1.5 md:hidden border-l border-border/40 pl-2 ml-1 animate-fade-in">
              {trackingItems.map((sub) => {
                const SubIcon = sub.icon
                const isSubActive = pathname === sub.href
                return (
                  <Link
                    key={sub.href}
                    href={sub.href}
                    onClick={() => setTrackingOpen(false)}
                    className={cn(
                      'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all border border-border/30 bg-muted/30',
                      isSubActive
                        ? 'border-primary/50 bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                    )}
                  >
                    <SubIcon className="h-3.5 w-3.5" />
                    <span>{sub.label}</span>
                  </Link>
                )
              })}
            </div>
          )}

          {/* Reports tab */}
          <Link
            href="/reports"
            className={cn(
              'flex items-center gap-2 px-3 h-full text-sm font-medium border-b-2 transition-all whitespace-nowrap',
              pathname === '/reports'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            <BarChart3 className="h-4 w-4" />
            <span>Reports</span>
          </Link>

          {/* Settings tab */}
          <Link
            href="/settings"
            className={cn(
              'flex items-center gap-2 px-3 h-full text-sm font-medium border-b-2 transition-all whitespace-nowrap',
              pathname === '/settings'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            <Settings className="h-4 w-4" />
            <span>Settings</span>
          </Link>
        </div>
      </nav>

      {/* Mobile Navigation Slide-Out Drawer (only rendered below md breakpoint) */}
    </div>
    {mounted && mobileMenuOpen && createPortal(
      <div className="fixed inset-0 z-[100] md:hidden" id="mobile-nav-drawer" role="dialog" aria-modal="true" aria-label="Mobile navigation">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
          onClick={() => setMobileMenuOpen(false)}
        />

        {/* Slide-out Panel */}
        <aside className="fixed top-0 right-0 bottom-0 w-[min(18.5rem,85vw)] bg-card border-l border-border shadow-2xl flex flex-col animate-slide-in-right">
          {/* Drawer Header */}
          <div className="flex items-center justify-between px-4 h-16 border-b border-border/50 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg overflow-hidden border border-primary/20 shrink-0">
                <img src="/vyayam-logo.jpg" alt="Vyayam AI Logo" className="h-full w-full object-cover" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-primary leading-none truncate">Vyayam AI</p>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mt-0.5 truncate">Navigation</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10 rounded-lg text-muted-foreground hover:text-foreground"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Nav Links */}
          <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
            {mobileAllLinks.map((item) => {
              const Icon = item.icon
              const isActive =
                pathname === item.href ||
                (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'))
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3.5 min-h-[44px] rounded-xl text-sm font-medium transition-all active:scale-[0.99]',
                    isActive
                      ? 'bg-primary/15 text-primary border border-primary/25 font-semibold'
                      : 'text-foreground/85 hover:bg-muted/60 hover:text-foreground border border-transparent'
                  )}
                >
                  <Icon className={cn('h-[18px] w-[18px] shrink-0', isActive ? 'text-primary' : 'text-muted-foreground')} />
                  <span className="truncate">{item.label}</span>
                </Link>
              )
            })}
          </nav>

          {/* Drawer Footer: User + Logout */}
          <div className="p-3 border-t border-border/50 space-y-2 shrink-0 bg-card/80">
            <div className="flex items-center gap-3 px-2 py-1.5">
              <Avatar src={user?.avatarUrl} alt={displayName} fallback={firstLetter} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground truncate">{displayName}</p>
                <p className="text-xs text-muted-foreground truncate">{user?.email || ''}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-sm font-semibold hover:bg-destructive/15 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        </aside>
      </div>,
      document.body
    )}
    </>
  )
}
