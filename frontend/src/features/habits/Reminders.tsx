import { Bell } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useHabits, type Summary } from './model'

export default function Reminders() {
  const { data } = useHabits<Summary>('/summary')
  const location = useLocation()
  if (!data?.due.length || location.pathname === '/habits') return null
  return <Link to="/habits" className="flex items-center gap-3 mb-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
    <Bell size={18} /><span className="break-all">Habit reminder · {data.due[0]}
    {data.due.length > 1 && ' and ' + (data.due.length - 1) + ' more'}</span>
    <span className="ml-auto font-semibold">Review</span>
  </Link>
}
