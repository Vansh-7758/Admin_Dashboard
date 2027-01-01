'use client'

import { useRef } from 'react'
import { Activity, Apple, GitBranch, Zap } from 'lucide-react'
import { easeOut, lerp, range, useReducedMotion, useSectionProgress } from './scroll-math'

export function EcosystemSection() {
  const ref = useRef<HTMLElement>(null)
  const p = useSectionProgress(ref)
  const reduced = useReducedMotion()

  const card1 = reduced ? 1 : easeOut(range(p, 0.1, 0.4))
  const card2 = reduced ? 1 : easeOut(range(p, 0.18, 0.48))
  const card3 = reduced ? 1 : easeOut(range(p, 0.26, 0.56))

  return (
    <section
      ref={ref}
      id="ecosystem"
      className="relative py-24 md:py-32 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto space-y-5">
          <span className="vy-eyebrow">
            <Zap className="h-3.5 w-3.5" /> Cutting-Edge Capabilities
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-[3.4rem] leading-[1.06] uppercase">
            Built For High-Growth Fitness Franchises &amp; Modern Gyms
          </h2>
          <p className="text-sm sm:text-base md:text-lg leading-relaxed" style={{ color: 'var(--muted)' }}>
            Everything you need to eliminate operational bottlenecks, empower your trainers and give your gym members an unmatched experience.
          </p>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7 items-stretch">
          {/* Card 1 — AI Biometric & Health Analytics */}
          <article
            className="vy-eco-card p-7 sm:p-8 flex flex-col justify-between space-y-6 will-change-transform"
            style={{
              opacity: card1,
              transform: `translate3d(0, ${lerp(36, 0, card1)}px, 0)`,
            }}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div
                  className="h-12 w-12 rounded-2xl flex items-center justify-center border"
                  style={{
                    borderColor: 'var(--accent-border)',
                    background: 'var(--accent-soft-bg)',
                    color: 'var(--accent)',
                  }}
                >
                  <Activity className="h-6 w-6" />
                </div>
                <span
                  className="text-[10px] font-bold tracking-[0.16em] uppercase px-2.5 py-1 rounded-full border"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-body)' }}
                >
                  Real-Time AI
                </span>
              </div>

              {/* Subtle heartbeat visual */}
              <div
                className="rounded-2xl border p-4 overflow-hidden"
                style={{ borderColor: 'var(--border)', background: 'var(--media-well)' }}
              >
                <svg className="w-full h-16" viewBox="0 0 280 64" fill="none">
                  <path
                    d="M0 36 H55 L72 18 L92 52 L112 10 L132 48 L150 32 H200 L216 24 L232 40 L248 32 H280"
                    stroke="var(--accent)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="vy-dash-flow"
                  />
                  <circle cx="112" cy="10" r="3.5" fill="var(--accent)" />
                  <circle cx="150" cy="32" r="3.5" fill="var(--accent)" />
                </svg>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xl sm:text-2xl leading-tight">
                  AI Biometric &amp; Health Analytics
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                  Monitor member fitness indicators, analyse health information and provide data-driven wellness insights through an intelligent health analytics system.
                </p>
              </div>
            </div>
          </article>

          {/* Card 2 — Smart Trainer Allocation Engine (Highlighted center card) */}
          <article
            className="vy-eco-card vy-eco-card-highlight p-7 sm:p-8 flex flex-col justify-between space-y-6 will-change-transform lg:-translate-y-3"
            style={{
              opacity: card2,
              transform: `translate3d(0, ${lerp(44, 0, card2)}px, 0)`,
            }}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="h-12 w-12 rounded-2xl flex items-center justify-center bg-[#E9F238] text-[#111113] shadow-[0_10px_28px_-10px_rgba(233,242,56,0.7)]">
                  <GitBranch className="h-6 w-6" />
                </div>
                <span
                  className="text-[10px] font-bold tracking-[0.16em] uppercase px-2.5 py-1 rounded-full border"
                  style={{
                    background: 'var(--accent-soft-bg)',
                    borderColor: 'var(--accent-border)',
                    color: 'var(--accent)',
                  }}
                >
                  Load Balanced
                </span>
              </div>

              {/* Animated node connections */}
              <div
                className="rounded-2xl border p-4"
                style={{ borderColor: 'var(--accent-border)', background: 'var(--media-well)' }}
              >
                <svg className="w-full h-16" viewBox="0 0 280 64" fill="none">
                  {[
                    [44, 16, 140, 32],
                    [44, 48, 140, 32],
                    [140, 32, 236, 12],
                    [140, 32, 236, 32],
                    [140, 32, 236, 52],
                  ].map(([x1, y1, x2, y2], idx) => (
                    <line
                      key={idx}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="var(--accent)"
                      strokeOpacity="0.7"
                      strokeWidth="1.6"
                      className="vy-dash-flow"
                    />
                  ))}
                  <circle cx="44" cy="16" r="6" fill="var(--accent)" />
                  <circle cx="44" cy="48" r="6" fill="var(--accent)" />
                  <circle cx="140" cy="32" r="10" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2.5" />
                  <circle cx="236" cy="12" r="5" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2" />
                  <circle cx="236" cy="32" r="5" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2" />
                  <circle cx="236" cy="52" r="5" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2" />
                </svg>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xl sm:text-2xl leading-tight">
                  Smart Trainer Allocation Engine
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                  Intelligently match members with suitable trainers based on fitness goals, trainer specializations and availability.
                </p>
              </div>
            </div>
          </article>

          {/* Card 3 — Autonomous Nutrition & Food Vision */}
          <article
            className="vy-eco-card p-7 sm:p-8 flex flex-col justify-between space-y-6 will-change-transform md:col-span-2 lg:col-span-1"
            style={{
              opacity: card3,
              transform: `translate3d(0, ${lerp(36, 0, card3)}px, 0)`,
            }}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div
                  className="h-12 w-12 rounded-2xl flex items-center justify-center border"
                  style={{
                    borderColor: 'var(--accent-border)',
                    background: 'var(--accent-soft-bg)',
                    color: 'var(--accent)',
                  }}
                >
                  <Apple className="h-6 w-6" />
                </div>
                <span
                  className="text-[10px] font-bold tracking-[0.16em] uppercase px-2.5 py-1 rounded-full border"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-body)' }}
                >
                  Computer Vision
                </span>
              </div>

              {/* Mini meal scan preview */}
              <div
                className="relative rounded-2xl border overflow-hidden h-24 bg-[#141419]"
                style={{ borderColor: 'var(--border)' }}
              >
                <img
                  src="/preview-landing/meal-scan.jpg"
                  alt="Meal scanning illustration"
                  className="h-full w-full object-cover opacity-80"
                  loading="lazy"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 h-[2px] bg-[#E9F238] shadow-[0_0_16px_2px_rgba(233,242,56,0.75)] vy-scan-line"
                />
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xl sm:text-2xl leading-tight">
                  Autonomous Nutrition &amp; Food Vision
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                  AI-powered meal recognition, automatic macronutrient analysis and nutrition tracking to support informed member nutrition decisions.
                </p>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
