'use client'

import { useEffect, useRef } from 'react'
import { useReducedMotion } from './scroll-math'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  alpha: number
  isAccent: boolean
}

interface Streak {
  x: number
  y: number
  len: number
  speed: number
  alpha: number
}

export function AtmosphereCanvas({ theme }: { theme: 'dark' | 'light' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 0
    let height = 0
    let rafId = 0
    let particles: Particle[] = []
    let streaks: Streak[] = []

    const init = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const isMobile = width < 768
      const count = isMobile ? 22 : 48
      particles = Array.from({ length: count }, (_, idx) => {
        const isAccent = idx % 3 === 0
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.16,
          vy: -0.06 - Math.random() * 0.18,
          r: isAccent ? 1.2 + Math.random() * 1.4 : 0.7 + Math.random() * 1.1,
          alpha: isAccent ? 0.22 + Math.random() * 0.35 : 0.09 + Math.random() * 0.16,
          isAccent,
        }
      })

      streaks = isMobile
        ? []
        : Array.from({ length: 2 }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            len: 90 + Math.random() * 120,
            speed: 0.45 + Math.random() * 0.35,
            alpha: 0.05 + Math.random() * 0.05,
          }))
    }

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height)

      // Soft ambient corner gradients
      const accentRgb = theme === 'dark' ? '233, 242, 56' : '144, 152, 0'
      const neutralRgb = theme === 'dark' ? '245, 245, 245' : '20, 20, 24'

      const topGlow = ctx.createRadialGradient(width * 0.5, -height * 0.12, 0, width * 0.5, -height * 0.12, width * 0.55)
      topGlow.addColorStop(0, `rgba(${accentRgb}, ${theme === 'dark' ? 0.065 : 0.055})`)
      topGlow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = topGlow
      ctx.fillRect(0, 0, width, height)

      // Floating particles
      for (const p of particles) {
        if (!reduced) {
          p.x += p.vx
          p.y += p.vy
          if (p.y < -10) {
            p.y = height + 10
            p.x = Math.random() * width
          }
          if (p.x < -10) p.x = width + 10
          if (p.x > width + 10) p.x = -10
        }

        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle = p.isAccent
          ? `rgba(${accentRgb}, ${p.alpha})`
          : `rgba(${neutralRgb}, ${p.alpha})`
        ctx.fill()
      }

      // Occasional subtle diagonal light streaks (desktop only)
      if (!reduced) {
        for (const s of streaks) {
          s.x += s.speed
          s.y += s.speed * 0.25
          if (s.x > width + s.len || s.y > height + s.len) {
            s.x = -s.len
            s.y = Math.random() * height * 0.7
          }
          const grad = ctx.createLinearGradient(s.x, s.y, s.x - s.len, s.y - s.len * 0.25)
          grad.addColorStop(0, `rgba(${accentRgb}, ${s.alpha})`)
          grad.addColorStop(1, 'rgba(0,0,0,0)')
          ctx.strokeStyle = grad
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(s.x, s.y)
          ctx.lineTo(s.x - s.len, s.y - s.len * 0.25)
          ctx.stroke()
        }
      }

      if (!reduced) {
        rafId = window.requestAnimationFrame(drawFrame)
      }
    }

    init()
    drawFrame()
    window.addEventListener('resize', init)

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', init)
    }
  }, [reduced, theme])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  )
}
