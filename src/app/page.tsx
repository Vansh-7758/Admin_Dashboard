import type { Metadata } from 'next'
import { Montserrat, Outfit } from 'next/font/google'
import { getLandingPageData } from '@/lib/landing-data'
import { CinematicLandingShell } from '@/components/landing-cinematic/cinematic-landing-shell'
import '@/components/landing-cinematic/cinematic.css'

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['600', '700', '800', '900'],
  variable: '--font-montserrat',
  display: 'swap',
})

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-outfit',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'VyayamAI — The Intelligent Fitness Ecosystem',
  description:
    'The all-in-one AI-powered gym management and fitness intelligence platform connecting gym owners, trainers, and members.',
}

export const dynamic = 'force-dynamic'

export default async function LandingPage() {
  const { plans, stats } = await getLandingPageData()

  return (
    <div className={`${montserrat.variable} ${outfit.variable} vy-cinematic-root`}>
      <CinematicLandingShell plans={plans} stats={stats} />
    </div>
  )
}
