import { useQuery } from '@tanstack/react-query'
import { api } from '../../services/api'
import { useUser } from '../../app/providers/AuthProvider'

export type Kind = 'INCOME' | 'EXPENSE' | 'TRANSFER'
type Revision = { id: string; version: number }
export type Account = Revision & {
  name: string; kind: 'BANK' | 'CASH'; openingBalance: string; balance: string; reserved: string; available: string; currency: string
}
export type Category = Revision & { name: string; kind: Exclude<Kind, 'TRANSFER'>; archived: boolean }
export type Entry = Revision & {
  kind: Kind; amount: string; note: string; postedOn: string; currency: string
  accountId: string; accountName: string; categoryId: string | null; categoryName: string | null
  destinationId: string | null; destinationName: string | null
}
export type Page = { items: Entry[]; total: number; totalPages: number; page: number; size: number }
export type Summary = {
  income: string; expenses: string; netCashFlow: string; currency: string; entries: number
  savingsRate: string | null; categories: { kind: Kind; name: string; amount: string }[]
}
export type Criteria = {
  from: string; to: string; search: string; kind: string; categoryId: string; accountId: string; sort: string
}
export const types = { INCOME: 'Income', EXPENSE: 'Expense', TRANSFER: 'Transfer' }
export function localDate(timezone: string) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: timezone, dateStyle: 'short' }).format(new Date())
}
export function range(month: string) {
  const [year, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate()
  return { from: month + '-01', to: month + '-' + last }
}
export function filters(month: string): Criteria {
  return { ...range(month), search: '', kind: '', categoryId: '', accountId: '', sort: 'NEWEST' }
}
export function money(amount: string, currency: string) {
  // Format the integer and cents separately to preserve all 19 decimal digits.
  const [whole, fraction = ''] = amount.replace('-', '').split('.')
  const formatter = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US',
    { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return (amount.startsWith('-') ? '−' : '') + formatter.formatToParts(BigInt(whole))
    .map(part => part.type === 'fraction' ? fraction.padEnd(2, '0') : part.value).join('')
}
export function paramsOf(criteria: Criteria) {
  return Object.fromEntries(Object.entries(criteria).filter(([, value]) => value !== ''))
}
export function useLedger<T>(path: string, params: Record<string, string | number> = {}, enabled = true) {
  const user = useUser()!
  return useQuery({
    queryKey: ['ledger', user.id, path, params],
    queryFn: async ({ signal }) => (await api.get<T>(path, { params, signal })).data,
    enabled, retry: false,
  })
}
export async function download(criteria: Criteria) {
  const response = await api.get<Blob>('/transactions/export', {
    params: paramsOf(criteria), responseType: 'blob', timeout: 60000,
  })
  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = 'transactions-' + (criteria.from || 'start') + '-' + (criteria.to || 'latest') + '.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}

