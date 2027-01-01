'use client'

import type { LandingPlanDTO, LandingStatsDTO } from '@/lib/landing-data'
import { useThemeTip } from '@/components/motionbits/theme-tip'
import { AtmosphereCanvas } from './atmosphere-canvas'
import { CinematicNav } from './cinematic-nav'
import { CinematicHero } from './cinematic-hero'
import { EcosystemSection } from './ecosystem-section'
import { ExperiencesSection } from './experiences-section'
import { IntelligenceShowcase } from './intelligence-showcase'
import { PlatformExperience } from './platform-experience'
import { PricingAndCta } from './pricing-and-cta'

interface CinematicLandingShellProps {
  plans: LandingPlanDTO[]
  stats?: LandingStatsDTO
}

export function CinematicLandingShell({ plans, stats }: CinematicLandingShellProps) {
  const { theme } = useThemeTip()

  return (
    <div
      data-vy-theme={theme}
      className="vy-cinematic-root relative min-h-screen"
    >
      <AtmosphereCanvas theme={theme} />
      <CinematicNav theme={theme} />
      <main className="relative z-10">
        <CinematicHero stats={stats} />
        <EcosystemSection />
        <ExperiencesSection />
        <IntelligenceShowcase />
        <PlatformExperience />
        <PricingAndCta plans={plans} />
      </main>
    </div>
  )
}
