import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useUser } from '../../app/providers/AuthProvider'
import { money } from '../transactions/ledger'
import { api } from '../../services/api'
import { useState } from 'react'

export type Goal = {
  id: string; name: string; currency: string; targetAmount: string; targetDate: string
  saved: string; remaining: string; monthlyRequired: string | null; percent: string
  status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED'; overdue: boolean; version: number
  funding: { accountId: string; accountName: string; allocated: string }[]
}
export type HistoryPage = {
  page: number; total: number; totalPages: number
  items: { id: string; accountName: string; amount: string; kind: 'CONTRIBUTION' | 'WITHDRAWAL'; postedOn: string }[]
}
export type Mode = 'create' | 'edit' | 'contribute' | 'withdraw' | 'history' | 'archive'
export const formatDate = (day: string) => new Intl.DateTimeFormat('en-IN',
  { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(day))

export function sumMoney(values: string[], currency: string) {
  const sum = values.reduce((total, value) => {
    const [whole, decimal = ''] = value.split('.')
    return total + BigInt(whole) * 100n + BigInt(decimal.padEnd(2, '0'))
  }, 0n)
  return money(String(sum / 100n) + '.' + String(sum % 100n).padStart(2,'0'), currency)
}

export function useGoalSave(close: () => void) {
  const client = useQueryClient()
  const person = useUser()!
  const [key] = useState(() => crypto.randomUUID())
  const refresh = () => Promise.all(['ledger','habits'].map(group =>
    client.invalidateQueries({ queryKey: [group,person.id] })))
  return useMutation({
    mutationFn: async ({ path, body, method }: { path: string; body?: object; method: 'POST' | 'PATCH' | 'DELETE' }) =>
      api.request<Goal>({ url: '/goals' + path, method, data: body,
        headers: method === 'POST' ? { 'Idempotency-Key': key } : {} }),
    onSuccess: async result => {
      await refresh()
      close()
      toast.success(result.data?.status === 'COMPLETED' ? 'Savings goal reached' : 'Goal updated')
    },
    onError: () => { void refresh() },
  })
}
