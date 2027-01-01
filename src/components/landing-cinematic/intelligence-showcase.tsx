'use client'

import { useRef } from 'react'
import { Activity, GitBranch, Utensils } from 'lucide-react'
import { easeOut, lerp, range, useReducedMotion, useSectionProgress } from './scroll-math'

export function IntelligenceShowcase() {
  const ref = useRef<HTMLElement>(null)
  const p = useSectionProgress(ref)
  const reduced = useReducedMotion()

  const ringProgress = reduced ? 0.84 : easeOut(range(p, 0.08, 0.48)) * 0.84
  const block1 = reduced ? 1 : easeOut(range(p, 0.06, 0.34))
  const block2 = reduced ? 1 : easeOut(range(p, 0.2, 0.5))
  const block3 = reduced ? 1 : easeOut(range(p, 0.34, 0.64))

  return (
    <section
      ref={ref}
      id="showcase"
      className="relative py-24 md:py-32 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-7xl mx-auto space-y-20">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <span className="vy-eyebrow">AI Intelligence Showcase</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl leading-[1.06] uppercase">
            Intelligence That Powers Every Rep.
          </h2>
          <p className="text-sm sm:text-base" style={{ color: 'var(--muted)' }}>
            Representative visualisations demonstrating how VyayamAI translates fitness activity into actionable clarity.
          </p>
        </div>

        {/* A. Biometric Intelligence */}
        <div
          className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center will-change-transform"
          style={{ opacity: block1, transform: `translate3d(0, ${lerp(28, 0, block1)}px, 0)` }}
        >
          <div className="space-y-5">
            <span
              className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.18em] uppercase"
              style={{ color: 'var(--accent)' }}
            >
              <Activity className="h-4 w-4" /> A · Biometric Intelligence
            </span>
            <h3 className="text-2xl sm:text-3xl md:text-4xl uppercase leading-tight">
              Clear Body &amp; Progress Telemetry
            </h3>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
              Aggregate BMI analysis, body composition shifts, health report context and longitudinal progress trends inside one visual profile for coaches and members.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              {['BMI Analysis', 'Body Composition', 'Health Report Insights', 'Progress Trends'].map(
                (label) => (
                  <div
                    key={label}
                    className="rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium"
                    style={{
                      borderColor: 'var(--border)',
                      background: 'var(--surface-subtle)',
                      color: 'var(--text-body)',
                    }}
                  >
                    {label}
                  </div>
                )
              )}
            </div>
          </div>

          <div className="vy-eco-card p-8 sm:p-10 flex flex-col items-center justify-center relative">
            <div className="relative h-56 w-56 sm:h-64 sm:w-64 flex items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 220 220">
                <circle cx="110" cy="110" r="92" fill="none" stroke="var(--ring-track)" strokeWidth="14" />
                <circle
                  cx="110"
                  cy="110"
                  r="92"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 92}
                  strokeDashoffset={2 * Math.PI * 92 * (1 - ringProgress)}
                />
                <circle cx="110" cy="110" r="68" fill="none" stroke="var(--ring-track)" strokeWidth="8" />
                <circle
                  cx="110"
                  cy="110"
                  r="68"
                  fill="none"
                  stroke="var(--accent-soft)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 68}
                  strokeDashoffset={2 * Math.PI * 68 * (1 - ringProgress * 0.82)}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="vy-display text-4xl sm:text-5xl" style={{ color: 'var(--text-strong)' }}>
                  {Math.round(ringProgress * 100)}%
                </span>
                <span
                  className="text-[10px] font-semibold tracking-[0.2em] uppercase mt-1"
                  style={{ color: 'var(--accent)' }}
                >
                  Demo Readiness
                </span>
              </div>
            </div>
            <p className="text-[11px] mt-5" style={{ color: 'var(--muted)' }}>
              Illustrative demo values — live accounts display real member metrics.
            </p>
          </div>
        </div>

        {/* B. Smart Allocation Network */}
        <div
          className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center will-change-transform"
          style={{ opacity: block2, transform: `translate3d(0, ${lerp(28, 0, block2)}px, 0)` }}
        >
          <div className="vy-eco-card p-6 sm:p-8 order-2 lg:order-1">
            <svg className="w-full h-64 sm:h-72" viewBox="0 0 460 260" fill="none">
              {[
                ['M 85 52 C 180 52, 270 42, 375 42'],
                ['M 85 52 C 180 52, 270 100, 375 100'],
                ['M 85 130 C 180 130, 270 100, 375 100'],
                ['M 85 130 C 180 130, 270 158, 375 158'],
                ['M 85 208 C 180 208, 270 158, 375 158'],
                ['M 85 208 C 180 208, 270 216, 375 216'],
              ].map(([d], idx) => (
                <path
                  key={idx}
                  d={d}
                  stroke="var(--accent)"
                  strokeOpacity="0.7"
                  strokeWidth="2"
                  className="vy-dash-flow"
                />
              ))}

              {/* Trainer Nodes */}
              {[
                { y: 52, label: 'Strength Coach' },
                { y: 130, label: 'Hypertrophy Lead' },
                { y: 208, label: 'Mobility Spec.' },
              ].map((node) => (
                <g key={node.label}>
                  <circle cx="85" cy={node.y} r="14" fill="var(--accent)" />
                  <circle cx="85" cy={node.y} r="22" stroke="var(--accent)" strokeOpacity="0.28" strokeWidth="1.5" />
                  <text x="85" y={node.y + 38} textAnchor="middle" fill="var(--text-strong)" fontSize="11" fontWeight="600">
                    {node.label}
                  </text>
                </g>
              ))}

              {/* Member Nodes */}
              {[
                { y: 42, label: 'Goal: Strength' },
                { y: 100, label: 'Goal: Muscle' },
                { y: 158, label: 'Goal: Fat Loss' },
                { y: 216, label: 'Goal: Recovery' },
              ].map((node) => (
                <g key={node.label}>
                  <circle cx="375" cy={node.y} r="11" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2.5" />
                  <text x="375" y={node.y + 28} textAnchor="middle" fill="var(--text-body)" fontSize="10" fontWeight="500">
                    {node.label}
                  </text>
                </g>
              ))}
            </svg>
            <p className="text-[11px] text-center mt-2" style={{ color: 'var(--muted)' }}>
              Illustrative pairing graph — actual assignments respect gym capacity &amp; memberships.
            </p>
          </div>

          <div className="space-y-5 order-1 lg:order-2">
            <span
              className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.18em] uppercase"
              style={{ color: 'var(--accent)' }}
            >
              <GitBranch className="h-4 w-4" /> B · Smart Allocation
            </span>
            <h3 className="text-2xl sm:text-3xl md:text-4xl uppercase leading-tight">
              Balanced Coaching Networks
            </h3>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
              Connect trainers to the right members based on specialisation, goals and live workload — avoiding burnout and giving athletes focused accountability.
            </p>
          </div>
        </div>

        {/* C. Nutrition Vision */}
        <div
          className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center will-change-transform"
          style={{ opacity: block3, transform: `translate3d(0, ${lerp(28, 0, block3)}px, 0)` }}
        >
          <div className="space-y-5">
            <span
              className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.18em] uppercase"
              style={{ color: 'var(--accent)' }}
            >
              <Utensils className="h-4 w-4" /> C · Nutrition Vision
            </span>
            <h3 className="text-2xl sm:text-3xl md:text-4xl uppercase leading-tight">
              Scan Meals. Understand Macros.
            </h3>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
              Computer vision scans meal photos to surface structured macro breakdowns—supporting consistent nutrition conversations between trainers and members.
            </p>
            <div className="grid grid-cols-3 gap-3 pt-2">
              {[
                { label: 'Protein', value: '42 g', pct: '82%' },
                { label: 'Carbs', value: '48 g', pct: '64%' },
                { label: 'Fats', value: '18 g', pct: '45%' },
              ].map((m) => (
                <div key={m.label} className="vy-eco-card p-4 space-y-2 text-center">
                  <p className="text-xl sm:text-2xl vy-display" style={{ color: 'var(--accent)' }}>
                    {m.value}
                  </p>
                  <p className="text-xs font-medium" style={{ color: 'var(--text-body)' }}>
                    {m.label}
                  </p>
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{ background: 'var(--ring-track)' }}
                  >
                    <div
                      className="h-full"
                      style={{ width: m.pct, background: 'var(--accent)' }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Illustrative demo macro breakdown — not medical or clinical advice.
            </p>
          </div>

          <div className="relative rounded-3xl overflow-hidden border border-[#E9F238]/30 bg-[#141419] shadow-2xl aspect-[4/3]">
            <img
              src="/preview-landing/meal-scan.jpg"
              alt="Balanced high-protein meal bowl being scanned"
              className="h-full w-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
            {/* Scanning Beam */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 h-[2px] bg-[#E9F238] shadow-[0_0_24px_4px_rgba(233,242,56,0.85)] vy-scan-line"
            />
            {/* Corner reticles */}
            <div className="absolute top-4 left-4 h-7 w-7 border-t-2 border-l-2 border-[#E9F238] rounded-tl-lg" />
            <div className="absolute top-4 right-4 h-7 w-7 border-t-2 border-r-2 border-[#E9F238] rounded-tr-lg" />
            <div className="absolute bottom-4 left-4 h-7 w-7 border-b-2 border-l-2 border-[#E9F238] rounded-bl-lg" />
            <div className="absolute bottom-4 right-4 h-7 w-7 border-b-2 border-r-2 border-[#E9F238] rounded-br-lg" />
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-black/75 border border-[#E9F238]/40 text-[10px] font-bold tracking-[0.18em] text-[#E9F238] uppercase backdrop-blur-md whitespace-nowrap">
              Scanning · Demo Illustration
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
