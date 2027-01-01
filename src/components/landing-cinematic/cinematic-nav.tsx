'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Menu, Moon, Sun, X } from 'lucide-react'

interface CinematicNavProps {
  theme: 'dark' | 'light'
  onToggleTheme: () => void
}

const NAV_LINKS = [
  { label: 'Features', href: '#ecosystem' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'About', href: '#showcase' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'Contact', href: '#contact' },
]

export function CinematicNav({ theme, onToggleTheme }: CinematicNavProps) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
      style={{
        background: scrolled
          ? theme === 'dark'
            ? 'rgba(9, 9, 13, 0.84)'
            : 'rgba(244, 244, 241, 0.88)'
          : 'rgba(9, 9, 13, 0.18)',
        backdropFilter: scrolled ? 'blur(18px)' : 'blur(8px)',
        WebkitBackdropFilter: scrolled ? 'blur(18px)' : 'blur(8px)',
        borderBottom: scrolled ? '1px solid var(--border)' : '1px solid rgba(255,255,255,0.04)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 md:h-20 flex items-center justify-between gap-4">
        {/* Left: Brand Logo */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
          <div className="h-9 w-9 md:h-10 md:w-10 rounded-xl overflow-hidden border border-[var(--border-accent)] bg-[#141419] shadow-lg transition-transform duration-300 group-hover:scale-105">
            <img
              src="/assets/vyayam-ai-logo.png"
              alt="VyayamAI Logo"
              className="h-full w-full object-cover"
            />
          </div>
          <span className="vy-brand text-lg md:text-xl tracking-tight leading-none">
            <span style={{ color: scrolled ? 'var(--text)' : '#F5F5F5' }}>VYAYAM</span>{' '}
            <span style={{ color: 'var(--accent)' }}>AI</span>
          </span>
        </Link>

        {/* Center: Navigation Links */}
        <nav className="hidden md:flex items-center gap-7 lg:gap-9" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="vy-nav-link"
              style={!scrolled && theme === 'light' ? { color: 'rgba(245,245,245,0.82)' } : undefined}
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right: Theme Toggle & Login */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="h-9 w-9 md:h-10 md:w-10 rounded-xl flex items-center justify-center border transition-colors cursor-pointer"
            style={{
              borderColor: 'var(--border)',
              background: 'rgba(255,255,255,0.05)',
              color: scrolled ? 'var(--text)' : '#F5F5F5',
            }}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            href="/dashboard"
            className="px-4 md:px-5 py-2 md:py-2.5 rounded-[12px] text-xs md:text-sm font-bold tracking-tight transition-transform duration-200 hover:-translate-y-0.5"
            style={{
              background: 'var(--accent)',
              color: '#111113',
              boxShadow: '0 8px 24px -10px rgba(233, 242, 56, 0.5)',
            }}
          >
            Login
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden h-9 w-9 rounded-xl flex items-center justify-center border cursor-pointer"
            style={{
              borderColor: 'var(--border)',
              background: 'rgba(255,255,255,0.05)',
              color: scrolled ? 'var(--text)' : '#F5F5F5',
            }}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {menuOpen && (
        <div
          className="md:hidden mx-4 mb-4 p-4 rounded-2xl vy-glass space-y-2 shadow-2xl"
          style={{ borderColor: 'var(--border)' }}
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              onClick={() => setMenuOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm font-medium transition-colors hover:bg-white/5"
              style={{ color: 'var(--text)' }}
            >
              {link.label}
            </a>
          ))}
        </div>
      )}
    </header>
  )
}
