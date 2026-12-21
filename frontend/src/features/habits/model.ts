import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useUser } from '../../app/providers/AuthProvider'
import { api } from '../../services/api'
import { toast } from 'sonner'

export const frequency = { DAILY: 'Daily', WEEKLY: 'Weekly', MONTHLY: 'Monthly' }
export const units = { DAILY: 'day', WEEKLY: 'week', MONTHLY: 'month' }
export const rules = { MANUAL: 'Manual check-in', EXPENSE: 'Log an expense', INCOME: 'Record income', TRANSFER: 'Transfer to an account', GOAL: 'Contribute to a savings goal' }
export const statuses = { ACTIVE: 'Active', PAUSED: 'Paused', ARCHIVED: 'Archived' }
export type Status = keyof typeof statuses
export type Slot = {
  start: string; end: string; state: 'DONE' | 'OPEN' | 'SKIPPED' | 'MISSED'
  checkInDate: string | null
  event: { id: string; completedOn: string; source: 'MANUAL' | 'TRANSACTION' | 'GOAL' } | null
}
export type Habit = {
  id: string; name: string; status: Status; frequency: keyof typeof frequency; rule: keyof typeof rules
  destination: string | null; destinationId: string | null; minimum: string | null
  startedOn: string; archivedOn: string | null; reminder: string | null; due: boolean
  challenge: number | null; version: number
  stats: { current: number; longest: number; eligible: number; completed: number; percent: string; achieved: boolean }
  current: Slot | null; recent: Slot[]
}
export type Summary = {
  active: number; paused: number; archived: number; done: number; achieved: number
  today: string; timezone: string; due: string[]; remindersEnabled: boolean
}
export type History = { items: Slot[]; total: number; totalPages: number; page: number }

export function useHabits<T>(path = '', page?: number) {
  const person = useUser()!
  return useQuery({
    queryKey: ['habits', person.id, path, page],
    queryFn: async ({ signal }) => (await api.get<T>('/habits' + path, {
      signal, params: page == null ? undefined : { page, size: 35 },
    })).data,
    refetchInterval: 60000,
    retry: false,
  })
}
export function useHabitAction(after?: () => void) {
  const cache = useQueryClient()
  const person = useUser()!
  return useMutation({
    mutationFn: (task: () => Promise<unknown>) => task(),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['habits', person.id] })
      void cache.invalidateQueries({ queryKey: ['ledger', person.id, '/users/me'] })
      void cache.invalidateQueries({ queryKey: ['ledger', person.id, '/dashboard/summary'] })
      after?.()
      toast.success('Habit updated')
    },
    onError: () => { void cache.invalidateQueries({ queryKey: ['habits', person.id] }) },
  })
}

export function editFields(h: Habit) {
  return { name: h.name, reminder: h.reminder, challenge: h.challenge, status: h.status, version: h.version }
}
export function checkIn(h: Habit, slot: Slot) {
  const path = '/habits/' + h.id
  return slot.event ? api.delete(path + '/completions/' + slot.event.id)
    : api.post(path + '/complete', { date: slot.checkInDate })
}
export function label(date: string, year = false) {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: year ? 'numeric' : undefined,
    timeZone: 'UTC' }).format(new Date(date))
}
export function period(slot: Slot) {
  return slot.start === slot.end ? label(slot.start, true) : label(slot.start) + ' – ' + label(slot.end, true)
}


