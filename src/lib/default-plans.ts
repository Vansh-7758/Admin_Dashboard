import prisma from '@/lib/prisma'

export interface DefaultPlanTemplate {
  name: string
  tier: string
  durationMonths: number
  price: number
  includesTrainer: boolean
  benefits: string[]
}

export const DEFAULT_MEMBERSHIP_PLANS: DefaultPlanTemplate[] = [
  {
    name: 'Basic Monthly',
    tier: 'Basic',
    durationMonths: 1,
    price: 1499,
    includesTrainer: false,
    benefits: ['Full gym floor access', 'Locker room access', 'AI meal log tracking'],
  },
  {
    name: 'Standard Quarterly',
    tier: 'Standard',
    durationMonths: 3,
    price: 3999,
    includesTrainer: false,
    benefits: ['Full gym floor access', 'Group fitness classes', 'Health metrics dashboard'],
  },
  {
    name: 'Premium Semi-Annual',
    tier: 'Premium',
    durationMonths: 6,
    price: 6999,
    includesTrainer: false,
    benefits: ['Full gym floor access', 'All group classes', 'Priority support', 'Body composition checks'],
  },
  {
    name: 'Pro Coaching Monthly',
    tier: 'Premium',
    durationMonths: 1,
    price: 3499,
    includesTrainer: true,
    benefits: ['Dedicated personal trainer', 'Custom workout plan', 'Personalized diet plan'],
  },
  {
    name: 'Diamond VIP Coaching Plan',
    tier: 'Diamond',
    durationMonths: 6,
    price: 8999,
    includesTrainer: true,
    benefits: ['Dedicated senior trainer', 'Custom workout & diet plans', 'Weekly progress reviews', 'Priority appointment booking'],
  },
  {
    name: 'Annual Unlimited',
    tier: 'Annual',
    durationMonths: 12,
    price: 11999,
    includesTrainer: false,
    benefits: ['365-day gym floor access', 'All group classes', '2 guest passes per month'],
  },
]

/**
 * Idempotently seed default membership plans for a gym if it currently has zero plans.
 * Never overwrites or duplicates existing plans.
 */
export async function seedDefaultPlansForGym(gymId: string): Promise<number> {
  const existingCount = await prisma.membershipPlan.count({
    where: { gymId },
  })
  if (existingCount > 0) return 0

  let created = 0
  for (const plan of DEFAULT_MEMBERSHIP_PLANS) {
    await prisma.membershipPlan.upsert({
      where: {
        gymId_name_durationMonths_includesTrainer: {
          gymId,
          name: plan.name,
          durationMonths: plan.durationMonths,
          includesTrainer: plan.includesTrainer,
        },
      },
      update: {},
      create: {
        gymId,
        name: plan.name,
        tier: plan.tier,
        durationMonths: plan.durationMonths,
        price: plan.price,
        includesTrainer: plan.includesTrainer,
        benefits: plan.benefits,
        isActive: true,
      },
    })
    created++
  }
  return created
}
