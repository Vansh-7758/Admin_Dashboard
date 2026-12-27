'use client'

import { useEffect, useState } from 'react'
import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes'
import { ThemeTip, type ThemeTipTheme } from '@/components/motionbits/theme-tip'

function ThemeTipBridge({ children }: { children: React.ReactNode }) {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const activeTheme: ThemeTipTheme =
    mounted && resolvedTheme === 'light' ? 'light' : 'dark'

  const handleThemeChange = (next: ThemeTipTheme) => {
    // Flip html.dark synchronously inside startViewTransition's flushSync callback
    // so the browser captures the true incoming theme snapshot.
    const root = document.documentElement
    root.classList.toggle('dark', next === 'dark')
    root.classList.toggle('light', next === 'light')
    root.style.colorScheme = next
    setTheme(next)
  }

  return (
    <ThemeTip
      theme={activeTheme}
      defaultTheme="dark"
      transition="document"
      viewport
      onThemeChange={handleThemeChange}
      className="min-h-screen"
    >
      {children}
    </ThemeTip>
  )
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      <ThemeTipBridge>{children}</ThemeTipBridge>
    </NextThemesProvider>
  )
}
