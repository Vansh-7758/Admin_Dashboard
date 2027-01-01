'use client'

import { useRef } from 'react'
import { Building2, CheckCircle2, Dumbbell, User } from 'lucide-react'
import { easeOut, lerp, range, useReducedMotion, useSectionProgress } from './scroll-math'

const EXPERIENCES = [
  {
    number: '01',
    role: 'Gym Owner',
    label: 'Complete Control',
    icon: Building2,
    description:
      'Run daily operations, isolated branch databases, memberships, cash approvals and business analytics from one command workspace.',
    features: [
      'Gym operations overview',
      'Member management',
      'Trainer management',
      'Business analytics',
      'Revenue insights',
      'Multi-gym data isolation',
    ],
  },
  {
    number: '02',
    role: 'Trainer',
    label: 'Smarter Training',
    icon: Dumbbell,
    description:
      'Focus on coaching while allocations, schedules, client goals and workout progress remain organised automatically.',
    features: [
      'Assigned members',
      'Training schedules',
      'Client progress',
      'Workout management',
      'Trainer availability',
    ],
  },
  {
    number: '03',
    role: 'Member',
    label: 'Personal Fitness Journey',
    icon: User,
    description:
      'Give every athlete clarity into their memberships, assigned coach, biometric trends, nutrition logs and daily workouts.',
    features: [
      'Fitness progress',
      'Workout information',
      'Health insights',
      'Nutrition information',
      'Membership details',
    ],
  },
]

export function ExperiencesSection() {
  const ref = useRef<HTMLElement>(null)
  const p = useSectionProgress(ref)
  const reduced = useReducedMotion()

  const lineFill = reduced ? 1 : easeOut(range(p, 0.14, 0.62))

  return (
    <section
      ref={ref}
      id="how-it-works"
      className="relative py-24 md:py-32 px-4 sm:px-6 lg:px-8 border-y"
      style={{ borderColor: 'var(--border)', background: 'var(--surface-band)' }}
    >
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <span className="vy-eyebrow">Connected Roles</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl leading-[1.06] uppercase">
            One Platform. Three Powerful Experiences.
          </h2>
          <p className="text-sm sm:text-base md:text-lg" style={{ color: 'var(--muted)' }}>
            Every owner, trainer and member operates in sync inside one intelligent ecosystem.
          </p>
        </div>

        {/* Scroll-illuminated horizontal connector line (desktop) */}
        <div className="hidden lg:block relative max-w-5xl mx-auto mt-14 mb-6">
          <div
            className="h-[2px] w-full rounded-full overflow-hidden"
            style={{ background: 'var(--border)' }}
          >
            <div
              className="h-full"
              style={{
                width: `${lineFill * 100}%`,
                background: 'var(--accent)',
                boxShadow: '0 0 14px var(--accent-border)',
              }}
            />
          </div>
          <div className="absolute -top-1.5 inset-x-0 flex justify-between px-12">
            {[0, 0.45, 0.85].map((threshold, idx) => (
              <span
                key={idx}
                className="h-3.5 w-3.5 rounded-full border-2 transition-colors duration-300"
                style={{
                  borderColor: lineFill >= threshold ? 'var(--accent)' : 'var(--border)',
                  background: lineFill >= threshold ? 'var(--accent)' : 'var(--bg)',
                  boxShadow: lineFill >= threshold ? '0 0 12px var(--accent-border)' : 'none',
                }}
              />
            ))}
          </div>
        </div>

        <div className="mt-10 lg:mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-7">
          {EXPERIENCES.map((exp, idx) => {
            const Icon = exp.icon
            const start = 0.14 + idx * 0.1
            const alpha = reduced ? 1 : easeOut(range(p, start, start + 0.28))
            return (
              <article
                key={exp.number}
                className="vy-eco-card p-7 sm:p-8 flex flex-col justify-between space-y-6 will-change-transform"
                style={{
                  opacity: alpha,
                  transform: `translate3d(0, ${lerp(32, 0, alpha)}px, 0)`,
                }}
              >
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="vy-display text-3xl" style={{ color: 'var(--text-faint)' }}>
                      {exp.number}
                    </span>
                    <span
                      className="text-[10px] font-bold tracking-[0.16em] uppercase px-2.5 py-1 rounded-full border"
                      style={{
                        background: 'var(--accent-soft-bg)',
                        borderColor: 'var(--accent-border)',
                        color: 'var(--accent)',
                      }}
                    >
                      {exp.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <div
                      className="h-11 w-11 rounded-xl flex items-center justify-center border"
                      style={{
                        background: 'var(--accent-soft-bg)',
                        borderColor: 'var(--accent-border)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-2xl uppercase" style={{ color: 'var(--text-strong)' }}>
                      {exp.role}
                    </h3>
                  </div>

                  <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {exp.description}
                  </p>

                  <ul
                    className="space-y-2.5 pt-4 border-t"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {exp.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-center gap-2.5 text-sm font-medium"
                        style={{ color: 'var(--text-body)' }}
                      >
                        <CheckCircle2
                          className="h-4 w-4 shrink-0"
                          style={{ color: 'var(--accent)' }}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
