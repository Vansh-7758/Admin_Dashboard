'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ArrowRight, Zap, CreditCard, Award } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { LandingPlanDTO } from '@/lib/landing-data'

interface PricingSectionProps {
  plans: LandingPlanDTO[]
}

export function PricingSection({ plans }: PricingSectionProps) {
  const router = useRouter()
  const [annual, setAnnual] = useState(true)

  const handleSubscribe = (plan: LandingPlanDTO) => {
    const billingCycle = annual ? 'ANNUAL' : 'MONTHLY'
    router.push(`/onboarding?plan=${encodeURIComponent(plan.code)}&billing=${billingCycle}`)
  }

  return (
    <section id="pricing" className="py-24 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-card/60 text-xs font-bold text-primary uppercase tracking-widest">
            <Zap className="h-3.5 w-3.5" />
            Transparent Investment
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-foreground font-display">
            Simple, Scalable Pricing for Gyms of Any Size
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground">
            Select the tier that best matches your facility&apos;s athlete capacity. Secure checkout powered by Razorpay.
          </p>

          {/* Billing Interval Switcher */}
          <div className="pt-6 flex items-center justify-center gap-3">
            <span
              className={`text-sm font-semibold cursor-pointer ${
                !annual ? 'text-foreground' : 'text-muted-foreground'
              }`}
              onClick={() => setAnnual(false)}
            >
              Monthly Billing
            </span>

            <button
              type="button"
              onClick={() => setAnnual(!annual)}
              aria-label="Toggle billing interval"
              className="relative inline-flex h-7 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent bg-muted p-0.5 transition-colors duration-200 ease-in-out focus:outline-none"
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-primary shadow ring-0 transition duration-200 ease-in-out ${
                  annual ? 'translate-x-7' : 'translate-x-0'
                }`}
              />
            </button>

            <span
              className={`text-sm font-semibold cursor-pointer flex items-center gap-1.5 ${
                annual ? 'text-foreground' : 'text-muted-foreground'
              }`}
              onClick={() => setAnnual(true)}
            >
              Annual Billing
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30">
                Save 20%
              </span>
            </span>
          </div>
        </div>

        {/* Pricing Cards Grid */}
        <div className="mt-16 grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
          {plans.map((plan) => {
            const price = annual ? plan.annualPrice : plan.monthlyPrice
            const annualTotal = plan.annualPrice * 12
            const annualSavings = (plan.monthlyPrice - plan.annualPrice) * 12

            return (
              <div
                key={plan.id}
                className={`relative rounded-2xl p-8 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 ${
                  plan.popular
                    ? 'border-2 border-primary bg-card shadow-xl'
                    : 'border border-border bg-card/85 hover:border-primary/40 shadow-sm'
                }`}
              >
                {/* Recommended Badge */}
                {plan.popular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider shadow flex items-center gap-1.5 whitespace-nowrap">
                    <Award className="h-3 w-3" />
                    Recommended
                  </div>
                )}

                <div className="space-y-6">
                  <div>
                    <h3 className="text-2xl font-black text-foreground">{plan.name}</h3>
                    <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                      {plan.tagline}
                    </p>
                  </div>

                  {/* Price & Billing Duration */}
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-4xl sm:text-5xl font-black text-foreground">
                        ₹{price.toLocaleString()}
                      </span>
                      <span className="text-xs text-muted-foreground font-semibold">
                        / month
                      </span>
                    </div>

                    {annual ? (
                      <p className="mt-1.5 text-[11px] text-primary font-medium">
                        ₹{annualTotal.toLocaleString()} billed annually
                        {annualSavings > 0 ? ` (save ₹${annualSavings.toLocaleString()}/yr)` : ''}
                      </p>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-muted-foreground">
                        Billed every 30 days · Cancel anytime
                      </p>
                    )}
                  </div>

                  {/* Feature Checklist */}
                  <ul className="space-y-3 pt-4 border-t border-border/60 text-xs">
                    {plan.features.map((feature, fIdx) => (
                      <li key={fIdx} className="flex items-start gap-2.5 text-foreground">
                        <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Plan Action CTA */}
                <div className="pt-8 space-y-2">
                  <Button
                    type="button"
                    onClick={() => handleSubscribe(plan)}
                    className={`w-full py-6 font-bold text-sm justify-center ${
                      plan.popular
                        ? 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-md shadow-primary/15'
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border'
                    }`}
                  >
                    <CreditCard className="h-4 w-4 mr-2" />
                    Subscribe to {plan.name}
                    <ArrowRight className="h-4 w-4 ml-1.5" />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
