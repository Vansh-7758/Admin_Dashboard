'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  ArrowDown,
  ArrowRight,
  Building2,
  Dumbbell,
  GitBranch,
  Users,
  Utensils,
} from 'lucide-react'
import type { LandingStatsDTO } from '@/lib/landing-data'
import { clamp, easeInOut, easeOut, lerp, range, useReducedMotion } from './scroll-math'

interface CinematicHeroProps {
  stats?: LandingStatsDTO
}

export function CinematicHero({ stats }: CinematicHeroProps) {
  const trackRef = useRef<HTMLElement>(null)
  const [progress, setProgress] = useState(0)
  const [inView, setInView] = useState(true)
  const reduced = useReducedMotion()

  // Pause animation loop when hero is scrolled out of view
  useEffect(() => {
    const el = trackRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? true),
      { threshold: 0.01 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Single unified normalized scroll progress with smooth lerp (100% reversible)
  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    if (reduced) {
      setProgress(0)
      return
    }

    let current = 0
    let target = 0
    let rafId = 0

    const readTarget = () => {
      const rect = el.getBoundingClientRect()
      const scrollable = Math.max(1, rect.height - window.innerHeight)
      target = clamp(-rect.top / scrollable, 0, 1)
    }

    const tick = () => {
      rafId = 0
      readTarget()
      current = lerp(current, target, 0.1)
      if (Math.abs(current - target) < 0.0008) {
        current = target
      }
      setProgress(current)
      if (inView && Math.abs(current - target) >= 0.0008) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const onScroll = () => {
      readTarget()
      if (!rafId && inView) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    readTarget()
    current = target
    setProgress(current)

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [inView, reduced])

  const p = progress

  // Stage curves (0 -> 1 reversible)
  const entranceZoom = lerp(1.0, 1.38, easeInOut(range(p, 0, 0.36)))
  const doorOpen = easeInOut(range(p, 0.08, 0.32))
  const entranceFade = 1 - easeInOut(range(p, 0.2, 0.38))

  const interiorReveal = easeOut(range(p, 0.12, 0.34))
  const interiorScale = lerp(1.08, 1.24, easeInOut(range(p, 0.2, 0.72)))
  const interiorShiftY = lerp(0, -4.5, easeInOut(range(p, 0.35, 0.85)))
  const interiorShiftX = lerp(0, -1.8, easeInOut(range(p, 0.38, 0.66)))
  const interiorPullback = easeInOut(range(p, 0.76, 1.0))

  // Hero headline stays legible at 0..22%, gently lifts & fades out by 32%
  const headlineFade = 1 - easeInOut(range(p, 0.14, 0.3))
  const headlineY = lerp(0, -48, easeInOut(range(p, 0.12, 0.32)))

  // Floating AI intelligence panels appear 34%..74% and lift away by 88%
  const panelA =
    easeOut(range(p, 0.32, 0.44)) * (1 - easeInOut(range(p, 0.74, 0.88)))
  const panelB =
    easeOut(range(p, 0.4, 0.52)) * (1 - easeInOut(range(p, 0.76, 0.9)))
  const panelC =
    easeOut(range(p, 0.48, 0.6)) * (1 - easeInOut(range(p, 0.78, 0.92)))

  // Abstract overhead ecosystem ring reveal (72%..100%)
  const ecosystemAlpha = easeInOut(range(p, 0.72, 0.94))

  return (
    <section
      ref={trackRef}
      id="hero"
      className={reduced ? 'relative min-h-screen' : 'relative h-[260vh] md:h-[360vh]'}
      style={{ background: '#09090D' }}
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden bg-[#09090D] [perspective:1200px]">
        {/* === LAYER 1: GYM INTERIOR (revealed as glass doors part open) === */}
        <div
          className="absolute inset-0 will-change-transform"
          style={{
            opacity: reduced ? 0.32 : interiorReveal * (1 - interiorPullback * 0.58),
            transform: reduced
              ? 'none'
              : `scale(${interiorScale - interiorPullback * 0.16}) translate3d(${interiorShiftX}%, ${interiorShiftY + interiorPullback * 3}%, 0)`,
          }}
        >
          <img
            src="/preview-landing/gym-interior.jpg"
            alt="Luxury dark modern strength gym interior"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/30 to-[#09090D]/55" />
          {/* Subtle animated floor perspective grid */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[42%] opacity-40 pointer-events-none"
            style={{
              backgroundImage:
                'linear-gradient(rgba(233,242,56,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(233,242,56,0.18) 1px, transparent 1px)',
              backgroundSize: '64px 48px',
              transform: 'perspective(520px) rotateX(68deg)',
              transformOrigin: 'bottom center',
              maskImage: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent)',
              WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent)',
            }}
          />
        </div>

        {/* === LAYER 2: GYM ENTRANCE + SLIDING GLASS DOORS (0%..38%) === */}
        {!reduced && (
          <div
            className="absolute inset-0 will-change-transform pointer-events-none"
            style={{
              opacity: entranceFade,
              transform: `scale(${entranceZoom})`,
            }}
          >
            <img
              src="/preview-landing/gym-entrance.jpg"
              alt="VyayamAI architectural gym entrance"
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/42 to-[#09090D]/68" />

            {/* Neon-yellow vertical flanking light strips */}
            <div
              className="absolute top-[12%] bottom-[8%] left-[12%] md:left-[26%] w-[2px]"
              style={{
                background: 'linear-gradient(to bottom, transparent, #E9F238 22%, #E9F238 78%, transparent)',
                boxShadow: '0 0 28px 3px rgba(233, 242, 56, 0.45)',
              }}
            />
            <div
              className="absolute top-[12%] bottom-[8%] right-[12%] md:right-[26%] w-[2px]"
              style={{
                background: 'linear-gradient(to bottom, transparent, #E9F238 22%, #E9F238 78%, transparent)',
                boxShadow: '0 0 28px 3px rgba(233, 242, 56, 0.45)',
              }}
            />

            {/* Sliding smoked glass double doors */}
            <div className="absolute top-[14%] bottom-0 left-[12%] right-[12%] md:left-[26%] md:right-[26%] overflow-hidden flex">
              <div
                className="w-1/2 h-full border-r border-white/15 bg-black/38 backdrop-blur-[2px] will-change-transform"
                style={{ transform: `translate3d(${-doorOpen * 105}%, 0, 0)` }}
              />
              <div
                className="w-1/2 h-full border-l border-white/15 bg-black/38 backdrop-blur-[2px] will-change-transform"
                style={{ transform: `translate3d(${doorOpen * 105}%, 0, 0)` }}
              />
            </div>

            {/* Subtle architectural glowing mark above doors */}
            <div
              className="hidden sm:flex absolute top-[13.5%] left-1/2 -translate-x-1/2 items-center gap-2.5 px-4 py-1.5 rounded-full border border-[#E9F238]/30 bg-black/55 backdrop-blur-md"
              style={{ opacity: Math.max(0, 1 - doorOpen * 1.4) }}
            >
              <span className="h-2 w-2 rounded-full bg-[#E9F238] shadow-[0_0_12px_#E9F238]" />
              <span className="vy-brand text-[11px] tracking-[0.28em] text-white/90">
                VYAYAM <span className="text-[#E9F238]">AI</span>
              </span>
            </div>
          </div>
        )}

        {/* === LAYER 3: ABSTRACT OVERHEAD ECOSYSTEM (72%..100%) === */}
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center pointer-events-none will-change-transform"
          style={{
            opacity: reduced ? 0 : ecosystemAlpha,
            transform: `scale(${lerp(0.84, 1.05, ecosystemAlpha)})`,
          }}
        >
          <div className="relative w-[min(78vw,680px)] aspect-square flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border border-[#E9F238]/20 vy-orbit-slow" />
            <div className="absolute inset-[13%] rounded-full border border-dashed border-[#E9F238]/28 vy-orbit-reverse" />
            <div className="absolute inset-[28%] rounded-full border border-white/15" />
            <div
              className="h-28 w-28 sm:h-36 sm:w-36 rounded-full flex flex-col items-center justify-center border border-[#E9F238]/55 bg-[#09090D]/80 backdrop-blur-xl"
              style={{ boxShadow: '0 0 80px -10px rgba(233,242,56,0.45)' }}
            >
              <span className="vy-brand text-base sm:text-xl tracking-tight text-white">
                VYAYAM <span className="text-[#E9F238]">AI</span>
              </span>
              <span className="text-[9px] tracking-[0.22em] text-white/60 uppercase mt-1">
                Ecosystem
              </span>
            </div>

            {/* Orbiting nodes */}
            {[
              { label: 'Owners', pos: 'top-2 left-1/2 -translate-x-1/2' },
              { label: 'Trainers', pos: 'bottom-2 left-1/2 -translate-x-1/2' },
              { label: 'Health AI', pos: 'left-0 top-1/2 -translate-y-1/2' },
              { label: 'Nutrition AI', pos: 'right-0 top-1/2 -translate-y-1/2' },
            ].map((node) => (
              <div
                key={node.label}
                className={`absolute ${node.pos} px-3.5 py-1.5 rounded-full border border-[#E9F238]/35 bg-[#141419]/90 text-[11px] font-semibold tracking-wider text-white uppercase backdrop-blur-md`}
              >
                {node.label}
              </div>
            ))}
          </div>
        </div>

        {/* === LAYER 4: HERO HEADLINE & CTAs (Stage 1) === */}
        <div
          className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-4 sm:px-6 pt-16 pb-14 sm:pb-16 will-change-transform"
          style={{
            opacity: reduced ? 1 : headlineFade,
            transform: reduced ? 'none' : `translate3d(0, ${headlineY}px, 0)`,
            pointerEvents: headlineFade > 0.2 ? 'auto' : 'none',
          }}
        >
          <div className="max-w-5xl mx-auto space-y-4 sm:space-y-5">
            <span className="vy-eyebrow">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E9F238]" />
              The Future of Fitness is Intelligent
            </span>

            <h1 className="text-[2rem] sm:text-5xl md:text-6xl lg:text-[4.15rem] leading-[1.03] text-white uppercase drop-shadow-[0_10px_35px_rgba(0,0,0,0.85)]">
              <span className="block">Elevate Your Gym</span>
              <span className="block mt-1">
                Operations With{' '}
                <span style={{ color: '#E9F238' }}>Intelligent</span>
              </span>
              <span className="block mt-1" style={{ color: '#E9F238' }}>
                AI Automation.
              </span>
            </h1>

            <p className="max-w-2xl mx-auto text-sm sm:text-base md:text-[1.05rem] text-[#C7C7CE] leading-relaxed font-normal">
              The all-in-one gym management platform for modern gym owners and fitness franchises.
              Automate trainer allocations, monitor member progress, understand fitness data and simplify gym operations with intelligent automation.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-1">
              <Link href="/onboarding" className="vy-btn-primary w-full sm:w-auto">
                GET STARTED <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#ecosystem" className="vy-btn-secondary w-full sm:w-auto">
                EXPLORE PLATFORM
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2 pt-1 text-[11px] sm:text-xs font-medium tracking-wider text-white/70 uppercase">
              <span className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-[#E9F238]" /> Smart Gym Management
              </span>
              <span className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-[#E9F238]" /> AI-Powered Intelligence
              </span>
              <span className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-[#E9F238]" /> Connected Fitness Ecosystem
              </span>
            </div>

            {/* Live Platform Metrics from Database */}
            {stats && (
              <div className="mt-3 sm:mt-5 grid grid-cols-3 gap-2 sm:gap-4 max-w-2xl w-full mx-auto rounded-2xl border border-white/10 bg-[#141419]/75 backdrop-blur-xl px-2.5 sm:px-5 py-3 sm:py-4 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                <div className="flex flex-col items-center gap-0.5 sm:gap-1 px-1">
                  <div className="flex items-center gap-1 sm:gap-1.5 text-[#E9F238]">
                    <Building2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                    <span className="text-lg sm:text-2xl font-black text-white">
                      {stats.totalGyms}
                    </span>
                  </div>
                  <span className="text-[9.5px] sm:text-[11px] leading-tight font-medium text-[#99999F]">
                    Active Gyms Onboarded
                  </span>
                </div>
                <div className="flex flex-col items-center gap-0.5 sm:gap-1 border-x border-white/10 px-1.5 sm:px-2">
                  <div className="flex items-center gap-1 sm:gap-1.5 text-[#E9F238]">
                    <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                    <span className="text-lg sm:text-2xl font-black text-white">
                      {stats.totalMembers}
                    </span>
                  </div>
                  <span className="text-[9.5px] sm:text-[11px] leading-tight font-medium text-[#99999F]">
                    Athletes Managed
                  </span>
                </div>
                <div className="flex flex-col items-center gap-0.5 sm:gap-1 px-1">
                  <div className="flex items-center gap-1 sm:gap-1.5 text-[#E9F238]">
                    <Dumbbell className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                    <span className="text-lg sm:text-2xl font-black text-white">
                      {stats.totalTrainers}
                    </span>
                  </div>
                  <span className="text-[9.5px] sm:text-[11px] leading-tight font-medium text-[#99999F]">
                    Certified Trainers
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* === LAYER 5: FLOATING AI INTELLIGENCE PANELS (32%..90%) === */}
        {!reduced && (
          <div className="absolute inset-0 z-10 pointer-events-none max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center">
            <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6 items-center mt-10">
              {/* Panel A — Health Intelligence */}
              <div
                className="vy-glass rounded-2xl p-5 sm:p-6 space-y-4 will-change-transform border-[#E9F238]/25 shadow-2xl"
                style={{
                  opacity: panelA,
                  transform: `translate3d(0, ${lerp(42, 0, panelA)}px, 0) rotateY(4deg)`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-[0.18em] text-[#E9F238] uppercase">
                    AI Health Analytics
                  </span>
                  <Activity className="h-4 w-4 text-[#E9F238]" />
                </div>
                <div className="flex items-center gap-4">
                  <svg className="h-16 w-16 shrink-0 -rotate-90" viewBox="0 0 64 64">
                    <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="5" />
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke="#E9F238"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 26}
                      strokeDashoffset={2 * Math.PI * 26 * (1 - 0.78 * panelA)}
                    />
                  </svg>
                  <div>
                    <p className="text-sm font-bold text-white">Member Health Overview</p>
                    <p className="text-[11px] text-white/60 mt-0.5">Representative Demo Data</p>
                  </div>
                </div>
                <ul className="space-y-1.5 text-xs text-white/80 border-t border-white/10 pt-3">
                  <li>• Biometric Monitoring</li>
                  <li>• Progress Tracking</li>
                  <li>• Wellness Insights</li>
                </ul>
              </div>

              {/* Panel B — Trainer Intelligence */}
              <div
                className="hidden md:flex flex-col vy-glass rounded-2xl p-6 space-y-4 will-change-transform border-[#E9F238]/40 shadow-2xl"
                style={{
                  opacity: panelB,
                  transform: `translate3d(0, ${lerp(56, -14, panelB)}px, 0)`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-[0.18em] text-[#E9F238] uppercase">
                    Smart Trainer Allocation
                  </span>
                  <GitBranch className="h-4 w-4 text-[#E9F238]" />
                </div>
                <p className="text-sm font-bold text-white">Intelligent Matching</p>
                <svg className="w-full h-16" viewBox="0 0 240 64" fill="none">
                  {[
                    [30, 14, 210, 14],
                    [30, 32, 210, 14],
                    [30, 32, 210, 32],
                    [30, 50, 210, 50],
                    [30, 14, 210, 32],
                  ].map(([x1, y1, x2, y2], i) => (
                    <path
                      key={i}
                      d={`M ${x1} ${y1} C 120 ${y1}, 120 ${y2}, ${x2} ${y2}`}
                      stroke="#E9F238"
                      strokeOpacity="0.65"
                      strokeWidth="1.5"
                      className="vy-dash-flow"
                    />
                  ))}
                  {[14, 32, 50].map((cy) => (
                    <g key={`t-${cy}`}>
                      <circle cx="30" cy={cy} r="6" fill="#E9F238" />
                      <circle cx="210" cy={cy} r="5" fill="#141419" stroke="#E9F238" strokeWidth="2" />
                    </g>
                  ))}
                </svg>
                <ul className="space-y-1.5 text-xs text-white/80 border-t border-white/10 pt-3">
                  <li>• Trainer Availability</li>
                  <li>• Client Fitness Goals</li>
                  <li>• Specialization Matching</li>
                </ul>
              </div>

              {/* Panel C — Nutrition Intelligence */}
              <div
                className="hidden md:flex flex-col vy-glass rounded-2xl p-6 space-y-4 will-change-transform border-[#E9F238]/25 shadow-2xl"
                style={{
                  opacity: panelC,
                  transform: `translate3d(0, ${lerp(48, 0, panelC)}px, 0) rotateY(-4deg)`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-[0.18em] text-[#E9F238] uppercase">
                    AI Nutrition Vision
                  </span>
                  <Utensils className="h-4 w-4 text-[#E9F238]" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">Smart Food Recognition</p>
                  <p className="text-[11px] text-white/60 mt-0.5">Illustrative Demo Breakdown</p>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { k: 'Protein', v: '42g' },
                    { k: 'Carbs', v: '48g' },
                    { k: 'Fats', v: '18g' },
                  ].map((m) => (
                    <div key={m.k} className="rounded-xl bg-white/5 border border-white/10 py-2">
                      <p className="text-xs font-extrabold text-[#E9F238]">{m.v}</p>
                      <p className="text-[10px] text-white/60">{m.k}</p>
                    </div>
                  ))}
                </div>
                <ul className="space-y-1.5 text-xs text-white/80 border-t border-white/10 pt-3">
                  <li>• Meal Identification</li>
                  <li>• Macronutrient Analysis</li>
                  <li>• Nutrition Insights</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {!reduced && p < 0.08 && (
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-white/55 uppercase vy-scroll-hint pointer-events-none">
            <span>Scroll to Enter</span>
            <ArrowDown className="h-3 w-3 text-[#E9F238]" />
          </div>
        )}
      </div>
    </section>
  )
}
