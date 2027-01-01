'use client'

import Link from 'next/link'
import {
  Activity,
  Apple,
  ArrowUpRight,
  Dumbbell,
  LayoutDashboard,
  Users,
} from 'lucide-react'

const MODULES = [
  {
    category: 'Operations Command',
    title: 'Gym Dashboard',
    description:
      'Live membership counts, revenue velocity, upcoming renewals, and recent gym audit activity—scoped strictly per gym account.',
    icon: LayoutDashboard,
    href: '/dashboard',
    metrics: [
      { k: 'Members', v: 'Live DB' },
      { k: 'Revenue', v: '30d Trend' },
      { k: 'Renewals', v: 'Alerts' },
    ],
  },
  {
    category: 'Roster & CRM',
    title: 'Member Management',
    description:
      'Recruit clients by permanent Member ID, sync editable mobile profiles, base64 avatars, biometrics, goals, and dietary preferences.',
    icon: Users,
    href: '/members',
    metrics: [
      { k: 'Avatars', v: 'Synced' },
      { k: 'Goals', v: 'Tracked' },
      { k: 'Plans', v: 'Verified' },
    ],
  },
  {
    category: 'Coaching Ops',
    title: 'Trainer Management',
    description:
      'Manage coaching bios, specializations, experience years, workload distribution, and interactive trainer–client pairing graphs.',
    icon: Dumbbell,
    href: '/trainers',
    metrics: [
      { k: 'Profiles', v: 'Live' },
      { k: 'Allocations', v: 'History' },
      { k: 'Network', v: 'Interactive' },
    ],
  },
  {
    category: 'Telemetry',
    title: 'AI Health Analytics',
    description:
      'Record and visualise weight, BMI progression, body composition markers, and longitudinal client health timelines.',
    icon: Activity,
    href: '/health-metrics',
    metrics: [
      { k: 'BMI', v: 'Trends' },
      { k: 'Weight', v: 'Charts' },
      { k: 'Reports', v: 'Timeline' },
    ],
  },
  {
    category: 'Dietary Tracking',
    title: 'Nutrition Management',
    description:
      'Monitor logged meals alongside calories, protein, carbs, and fats across breakfast, lunch, dinner, and snacks.',
    icon: Apple,
    href: '/nutrition',
    metrics: [
      { k: 'Calories', v: 'Daily' },
      { k: 'Macros', v: 'P / C / F' },
      { k: 'Logs', v: 'Per Client' },
    ],
  },
]

export function PlatformExperience() {
  return (
    <section
      className="relative py-24 md:py-32 px-4 sm:px-6 lg:px-8 border-y"
      style={{ borderColor: 'var(--border)', background: 'var(--surface-band)' }}
    >
      <div className="max-w-7xl mx-auto space-y-16">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <span className="vy-eyebrow">Platform Experience</span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl leading-[1.06] uppercase">
            Everything Your Gym Needs. One Intelligent Platform.
          </h2>
          <p className="text-sm sm:text-base" style={{ color: 'var(--muted)' }}>
            Connected workflows built directly into the VyayamAI Admin Dashboard.
          </p>
        </div>

        <div className="space-y-10">
          {MODULES.map((mod, idx) => {
            const Icon = mod.icon
            const reverse = idx % 2 === 1
            return (
              <div
                key={mod.title}
                className="vy-eco-card p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center"
              >
                {/* Text */}
                <div className={`space-y-4 ${reverse ? 'lg:order-2' : ''}`}>
                  <span
                    className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] uppercase"
                    style={{ color: 'var(--accent)' }}
                  >
                    <Icon className="h-4 w-4" /> {mod.category}
                  </span>
                  <h3 className="text-2xl sm:text-3xl uppercase">{mod.title}</h3>
                  <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {mod.description}
                  </p>
                  <Link
                    href={mod.href}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline pt-1"
                    style={{ color: 'var(--accent)' }}
                  >
                    Explore feature <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>

                {/* Illustrative UI Preview */}
                <div className={`${reverse ? 'lg:order-1' : ''}`}>
                  <div
                    className="rounded-2xl border p-5 sm:p-6 space-y-4 shadow-inner"
                    style={{ borderColor: 'var(--border)', background: 'var(--media-well)' }}
                  >
                    <div
                      className="flex items-center justify-between border-b pb-3"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: 'var(--accent)' }}
                        />
                        <span className="text-xs font-semibold" style={{ color: 'var(--text-strong)' }}>
                          {mod.title}
                        </span>
                      </div>
                      <span
                        className="text-[10px] tracking-[0.15em] uppercase"
                        style={{ color: 'var(--muted)' }}
                      >
                        Illustration
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      {mod.metrics.map((metric) => (
                        <div
                          key={metric.k}
                          className="rounded-xl border p-3.5"
                          style={{
                            borderColor: 'var(--border)',
                            background: 'var(--surface)',
                          }}
                        >
                          <p
                            className="text-[10px] uppercase tracking-wider"
                            style={{ color: 'var(--muted)' }}
                          >
                            {metric.k}
                          </p>
                          <p
                            className="vy-display text-sm sm:text-base mt-1"
                            style={{ color: 'var(--accent)' }}
                          >
                            {metric.v}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Abstract bar chart preview */}
                    <div className="flex items-end gap-2 h-16 pt-2">
                      {[35, 58, 44, 72, 60, 88, 76, 94].map((h, i) => (
                        <div
                          key={i}
                          className="flex-1 rounded-t-md"
                          style={{
                            height: `${h}%`,
                            background:
                              i >= 6
                                ? 'var(--accent)'
                                : 'var(--ring-track)',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
