import prisma from '@/lib/prisma'

export interface LandingPlanDTO {
  id: string
  code: string
  name: string
  tagline: string
  monthlyPrice: number
  annualPrice: number
  popular: boolean
  features: string[]
  sortOrder: number
  isActive: boolean
}

export interface LandingTestimonialDTO {
  id: string
  quote: string
  author: string
  title: string
  gym: string
  rating: number
  isFeatured: boolean
  sortOrder: number
}

export interface LandingStatsDTO {
  totalGyms: number
  totalMembers: number
  totalTrainers: number
}

export interface LandingContactInfoDTO {
  email: string
  phone: string
  location: string
  hours: string
}

export interface LandingPageData {
  plans: LandingPlanDTO[]
  testimonials: LandingTestimonialDTO[]
  stats: LandingStatsDTO
  contactInfo: LandingContactInfoDTO
}

export const DEFAULT_SUBSCRIPTION_PLANS: LandingPlanDTO[] = [
  {
    id: 'plan-starter',
    code: 'STARTER',
    name: 'Basic',
    tagline: 'Ideal for independent boutique gyms and fitness studios.',
    monthlyPrice: 3999,
    annualPrice: 3199,
    popular: false,
    sortOrder: 1,
    isActive: true,
    features: [
      'Up to 250 Active Members',
      'Up to 5 Trainer Accounts',
      'Basic Health & BMI Tracking',
      'Membership Expiry Notifications',
      'Daily Revenue & Attendance Log',
      'Standard Email & In-App Support',
    ],
  },
  {
    id: 'plan-pro',
    code: 'PRO',
    name: 'Pro',
    tagline: 'The ultimate power suite for growing commercial gyms.',
    monthlyPrice: 7999,
    annualPrice: 6399,
    popular: true,
    sortOrder: 2,
    isActive: true,
    features: [
      'Up to 1,500 Active Members',
      'Unlimited Trainer Accounts',
      'Smart Algorithmic Trainer Allocation Engine',
      'AI Food Vision & Macro Nutrient Logging',
      'Comprehensive Biometric Analytics & Reports',
      'Revenue Forecasting & Retention Alerts',
      'Automated WhatsApp & Push Broadcasts',
      'Priority 24/7 Support with 1-Hour SLA',
    ],
  },
  {
    id: 'plan-enterprise',
    code: 'ENTERPRISE',
    name: 'Enterprise',
    tagline: 'Engineered for gym chains and enterprise fitness brands.',
    monthlyPrice: 15999,
    annualPrice: 12799,
    popular: false,
    sortOrder: 3,
    isActive: true,
    features: [
      'Unlimited Members & Unlimited Branches',
      'Centralized Multi-Location Master Dashboard',
      'Tenant-Level Strict Data Isolation',
      'Custom Gym Logo & Theme Customization',
      'Direct API Access & Hardware Integration',
      'Dedicated Account Manager & Training Team',
      'Enterprise Uptime SLA',
    ],
  },
]

export const DEFAULT_TESTIMONIALS: LandingTestimonialDTO[] = [
  {
    id: 'testimonial-1',
    quote:
      'VYAYAM AI revolutionized how we manage our personal trainers and gym members. The smart allocation engine eliminated manual scheduling friction and keeps our entire team aligned.',
    author: 'Vikramaditya Rathore',
    title: 'Founder & Head Coach',
    gym: 'Apex Strength & Conditioning, Mumbai',
    rating: 5,
    isFeatured: true,
    sortOrder: 1,
  },
  {
    id: 'testimonial-2',
    quote:
      'The member health telemetry and automated food vision give us a huge competitive edge. Our members love seeing their biometrics improve, and our coaches deliver far more personalized guidance.',
    author: 'Sunaina Mehta',
    title: 'Operations Director',
    gym: 'Pulse Elite Fitness, Bengaluru',
    rating: 5,
    isFeatured: true,
    sortOrder: 2,
  },
  {
    id: 'testimonial-3',
    quote:
      'Managing multiple gym branches has never been smoother. Having isolated branch databases with an executive overview under one master VYAYAM AI login made scaling straightforward.',
    author: 'Kabeer Deshmukh',
    title: 'Managing Partner',
    gym: 'Ironclad Fitness Group, Pune',
    rating: 5,
    isFeatured: true,
    sortOrder: 3,
  },
]

/**
 * Loads landing page data using the existing Supabase schema for live platform counts
 * and built-in defaults for plans, testimonials, and contact details (no extra tables required).
 */
export async function getLandingPageData(): Promise<LandingPageData> {
  let totalGyms = 0
  let totalMembers = 0
  let totalTrainers = 0

  try {
    ;[totalGyms, totalMembers, totalTrainers] = await Promise.all([
      prisma.gym.count({ where: { isActive: true } }),
      prisma.user.count({ where: { role: 'CLIENT', isDeleted: false } }),
      prisma.user.count({ where: { role: 'TRAINER', isDeleted: false } }),
    ])
  } catch (err) {
    console.error('Landing stats query fallback:', err)
  }

  return {
    plans: DEFAULT_SUBSCRIPTION_PLANS,
    testimonials: DEFAULT_TESTIMONIALS,
    stats: {
      totalGyms,
      totalMembers,
      totalTrainers,
    },
    contactInfo: {
      email: 'support@vyayamai.logicpoint.in',
      phone: '+91 98765 43210',
      location: 'Pune, Maharashtra, India',
      hours: 'Mon–Fri: 9:00 AM – 5:00 PM',
    },
  }
}
