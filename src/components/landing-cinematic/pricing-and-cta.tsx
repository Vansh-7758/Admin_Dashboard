'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Award, Check, Lock, Mail, MapPin, Phone, Shield } from 'lucide-react'
import type { LandingPlanDTO } from '@/lib/landing-data'

interface PricingAndCtaProps {
  plans: LandingPlanDTO[]
}

export function PricingAndCta({ plans }: PricingAndCtaProps) {
  const [annual, setAnnual] = useState(true)

  return (
    <>
      {/* === PRICING === */}
      <section id="pricing" className="relative py-24 md:py-32 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <span className="vy-eyebrow">Membership Plans</span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl leading-[1.06] uppercase">
              The Right Intelligence For Your Gym.
            </h2>
            <p className="text-sm sm:text-base md:text-lg" style={{ color: 'var(--muted)' }}>
              Choose a solution that fits your gym&apos;s operational needs and growth ambitions.
            </p>

            {/* Billing Interval Switcher */}
            <div className="pt-5 flex items-center justify-center gap-3">
              <span
                onClick={() => setAnnual(false)}
                className="text-sm font-semibold cursor-pointer"
                style={{ color: !annual ? 'var(--text)' : 'var(--muted)' }}
              >
                Monthly
              </span>
              <button
                type="button"
                aria-label="Toggle billing cycle"
                onClick={() => setAnnual((prev) => !prev)}
                className="relative inline-flex h-7 w-14 rounded-full border p-0.5 cursor-pointer"
                style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
              >
                <span
                  className="inline-block h-5 w-5 rounded-full transition-transform duration-200"
                  style={{
                    background: 'var(--accent)',
                    transform: annual ? 'translateX(28px)' : 'translateX(0px)',
                  }}
                />
              </button>
              <span
                onClick={() => setAnnual(true)}
                className="text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5"
                style={{ color: annual ? 'var(--text)' : 'var(--muted)' }}
              >
                Annual
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                  style={{
                    background: 'var(--accent-soft-bg)',
                    borderColor: 'var(--accent-border)',
                    color: 'var(--accent)',
                  }}
                >
                  Save 20%
                </span>
              </span>
            </div>
          </div>

          <div className="mt-14 grid grid-cols-1 lg:grid-cols-3 gap-7 items-stretch">
            {plans.map((plan) => {
              const price = annual ? plan.annualPrice : plan.monthlyPrice
              const annualTotal = plan.annualPrice * 12
              const savings = (plan.monthlyPrice - plan.annualPrice) * 12
              return (
                <div
                  key={plan.id}
                  className={`relative vy-eco-card p-8 flex flex-col justify-between ${
                    plan.popular ? 'vy-eco-card-highlight' : ''
                  }`}
                >
                  {plan.popular && (
                    <div
                      className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-[0.16em] flex items-center gap-1.5 whitespace-nowrap shadow-lg"
                      style={{ background: 'var(--accent-bright)', color: '#111113' }}
                    >
                      <Award className="h-3 w-3" /> Recommended
                    </div>
                  )}

                  <div className="space-y-6">
                    <div>
                      <h3 className="text-2xl uppercase">{plan.name}</h3>
                      <p className="text-xs mt-2 leading-relaxed" style={{ color: 'var(--muted)' }}>
                        {plan.tagline}
                      </p>
                    </div>

                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="vy-display text-4xl sm:text-5xl">
                          ₹{price.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                          / month
                        </span>
                      </div>
                      <p
                        className="text-[11px] mt-1.5 font-medium"
                        style={{ color: annual ? 'var(--accent)' : 'var(--muted)' }}
                      >
                        {annual
                          ? `₹${annualTotal.toLocaleString('en-IN')} billed annually${savings > 0 ? ` (save ₹${savings.toLocaleString('en-IN')}/yr)` : ''}`
                          : 'Billed every 30 days · Configurable in portal'}
                      </p>
                    </div>

                    <ul
                      className="space-y-3 pt-4 border-t text-sm"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      {plan.features.map((feat) => (
                        <li
                          key={feat}
                          className="flex items-start gap-2.5 font-medium"
                          style={{ color: 'var(--text-body)' }}
                        >
                          <Check className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={`/onboarding?plan=${encodeURIComponent(plan.code)}&billing=${annual ? 'ANNUAL' : 'MONTHLY'}`}
                    className={`mt-8 w-full ${plan.popular ? 'vy-btn-primary' : 'vy-btn-secondary'}`}
                  >
                    Choose {plan.name} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* === FINAL CINEMATIC CTA === */}
      <section
        className="relative py-28 md:py-36 px-4 sm:px-6 lg:px-8 overflow-hidden border-t"
        style={{ borderColor: 'var(--border)' }}
      >
        {/* Abstract glowing circular ecosystem backdrop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
        >
          <div className="relative w-[min(92vw,760px)] aspect-square opacity-50">
            <div
              className="absolute inset-0 rounded-full border vy-orbit-slow"
              style={{ borderColor: 'var(--accent-border)' }}
            />
            <div
              className="absolute inset-[14%] rounded-full border border-dashed vy-orbit-reverse"
              style={{ borderColor: 'var(--accent-border)' }}
            />
            <div
              className="absolute inset-[30%] rounded-full border"
              style={{ borderColor: 'var(--border)' }}
            />
            <div
              className="absolute inset-[34%] rounded-full blur-3xl"
              style={{ background: 'radial-gradient(circle, rgba(233,242,56,0.22), transparent 70%)' }}
            />
          </div>
        </div>

        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-7">
          <span className="vy-eyebrow">Connected Ecosystem</span>
          <h2 className="text-3xl sm:text-5xl md:text-6xl leading-[1.03] uppercase">
            Your Gym. Your People.{' '}
            <span style={{ color: 'var(--accent)' }}>One Intelligent Future.</span>
          </h2>
          <p className="text-base sm:text-lg max-w-2xl mx-auto" style={{ color: 'var(--muted)' }}>
            Bring your gym operations, trainers and members together with VyayamAI.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
            <Link href="/onboarding" className="vy-btn-primary w-full sm:w-auto">
              GET STARTED WITH VYAYAMAI <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#ecosystem" className="vy-btn-secondary w-full sm:w-auto">
              EXPLORE FEATURES
            </a>
          </div>
        </div>
      </section>

      {/* === FOOTER & CONTACT === */}
      <footer
        id="contact"
        className="relative z-10 border-t px-4 sm:px-6 lg:px-8 py-14"
        style={{ borderColor: 'var(--border)', background: 'var(--footer-bg)' }}
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div
                className="h-9 w-9 rounded-xl overflow-hidden border bg-[#141419]"
                style={{ borderColor: 'var(--accent-border)' }}
              >
                <img
                  src="/assets/vyayam-ai-logo.png"
                  alt="VyayamAI"
                  className="h-full w-full object-cover"
                />
              </div>
              <span className="vy-brand text-xl">
                VYAYAM <span style={{ color: 'var(--accent)' }}>AI</span>
              </span>
            </Link>
            <p className="text-sm max-w-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              The intelligent fitness ecosystem connecting gym owners, trainers, members, biometric telemetry, and nutrition tracking.
            </p>
            <div className="flex items-center gap-5 text-xs" style={{ color: 'var(--muted)' }}>
              <span className="inline-flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} /> Multi-Tenant Isolated
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} /> Encrypted Auth
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <p
              className="text-xs font-bold uppercase tracking-[0.18em]"
              style={{ color: 'var(--text-strong)' }}
            >
              Portals &amp; Access
            </p>
            <ul className="space-y-2 text-sm" style={{ color: 'var(--muted)' }}>
              <li>
                <Link href="/dashboard" className="hover:opacity-75 transition-opacity">
                  Gym Owner Login
                </Link>
              </li>
              <li>
                <Link href="/onboarding" className="hover:opacity-75 transition-opacity">
                  Register Gym Account
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <p
              className="text-xs font-bold uppercase tracking-[0.18em]"
              style={{ color: 'var(--text-strong)' }}
            >
              Connect
            </p>
            <ul className="space-y-2 text-sm" style={{ color: 'var(--muted)' }}>
              <li className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                <a href="mailto:support@vyayamai.logicpoint.in" className="hover:opacity-75 transition-opacity">
                  support@vyayamai.logicpoint.in
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                <a href="tel:+919876543210" className="hover:opacity-75 transition-opacity">
                  +91 98765 43210
                </a>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                <span>Pune, Maharashtra, India</span>
              </li>
            </ul>
          </div>
        </div>

        <div
          className="max-w-7xl mx-auto mt-10 pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
          style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          <p>© {new Date().getFullYear()} VyayamAI. All rights reserved.</p>
          <p>Powered By <strong style={{ color: 'var(--accent)' }}>Vyayam AI</strong></p>
        </div>
      </footer>
    </>
  )
}
