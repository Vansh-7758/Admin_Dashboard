'use client'

import React from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  CheckCircle,
  Building2,
  Users,
  Dumbbell,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { LandingStatsDTO } from '@/lib/landing-data'

interface HeroSectionProps {
  stats?: LandingStatsDTO
}

export function HeroSection({ stats }: HeroSectionProps) {
  return (
    <section className="relative pt-36 pb-20 md:pt-44 md:pb-24 overflow-hidden">
      {/* Background Decorative Gradients */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-primary/15 blur-[120px] rounded-full pointer-events-none -z-10" />
      <div className="absolute top-1/3 left-1/4 w-[400px] h-[300px] bg-accent/15 blur-[100px] rounded-full pointer-events-none -z-10" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* High-Impact Main Heading */}
        <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black tracking-tight text-foreground max-w-5xl mx-auto leading-[1.15] font-display">
          Elevate Your Gym Operations with{' '}
          <span className="gradient-text">Intelligent AI Automation</span>
        </h1>

        {/* Subtitle */}
        <p className="mt-6 text-base sm:text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
          The all-in-one gym management platform for modern gym owners and fitness franchises.
          Automate trainer allocations, track member biometric indices, forecast revenue, and retain more athletes with zero friction.
        </p>

        {/* Call to Actions */}
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link href="/dashboard" className="w-full sm:w-auto">
            <Button size="lg" className="w-full sm:w-auto text-base font-bold bg-primary text-primary-foreground shadow-lg shadow-primary/25 hover:shadow-primary/40 px-8 py-6">
              Get Started
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </Link>
        </div>

        {/* Value Assurance Bullet Badges */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <CheckCircle className="h-3.5 w-3.5 text-primary" />
            <span>Fast Setup</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle className="h-3.5 w-3.5 text-primary" />
            <span>Multi-Gym Data Isolation</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle className="h-3.5 w-3.5 text-primary" />
            <span>Dedicated Support</span>
          </div>
        </div>

        {/* Live Platform Metrics from Database */}
        {stats && (
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto rounded-2xl border border-border/60 bg-card/50 backdrop-blur-xl p-5 shadow-lg">
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1.5 text-primary">
                <Building2 className="h-4 w-4" />
                <span className="text-xl sm:text-2xl font-black text-foreground">
                  {stats.totalGyms}
                </span>
              </div>
              <span className="text-[11px] font-medium text-muted-foreground">
                Active Gyms Onboarded
              </span>
            </div>
            <div className="flex flex-col items-center gap-1 border-y sm:border-y-0 sm:border-x border-border/50 py-3 sm:py-0 px-2">
              <div className="flex items-center gap-1.5 text-primary">
                <Users className="h-4 w-4" />
                <span className="text-xl sm:text-2xl font-black text-foreground">
                  {stats.totalMembers}
                </span>
              </div>
              <span className="text-[11px] font-medium text-muted-foreground">
                Athletes Managed
              </span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1.5 text-primary">
                <Dumbbell className="h-4 w-4" />
                <span className="text-xl sm:text-2xl font-black text-foreground">
                  {stats.totalTrainers}
                </span>
              </div>
              <span className="text-[11px] font-medium text-muted-foreground">
                Certified Trainers
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
