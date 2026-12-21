import { ArrowLeftRight, CalendarCheck, ChartNoAxesCombined, Settings, Shield, Target } from 'lucide-react'

export const sections = [
  { path: '/transactions', title: 'Transactions', icon: ArrowLeftRight, color: 'mint',
    description: 'Review income, expenses and transfers across accounts.', phase: 3 },
  { path: '/habits', title: 'Financial Habits', icon: CalendarCheck, color: 'violet',
    description: 'Build routines and follow your daily, weekly and monthly streaks.', phase: 4 },
  { path: '/goals', title: 'Savings Goals', icon: Target, color: 'amber',
    description: 'Set savings targets and track contributions along the way.', phase: 5 },
  { path: '/wealth', title: 'Wealth Analytics', icon: ChartNoAxesCombined, color: 'blue',
    description: 'See how assets and debts shape your net worth over time.', phase: 6 },
  { path: '/settings', title: 'Settings', icon: Settings, color: 'mint',
    description: 'Manage your profile, currency and time zone.', phase: 2 },
  { path: '/admin', title: 'Admin Panel', icon: Shield, color: 'blue',
    description: 'Manage platform access and review aggregate usage.', phase: 8 },
]
export type Section = typeof sections[number]
