import axios from 'axios'
import { api } from '../../services/api'

export type Profile = {
  id: string
  name: string
  email: string
  role: 'USER' | 'ADMIN'
  timezone: string
  currency: string
  currencyLocked: boolean
  monthlyTarget: string
  spendingLimit: string
  reminders: boolean
  notifications: boolean
}
type Session = { user: Profile; accessToken: string; expiresIn: number }
type Credentials = { name?: string; email: string; password: string }

let current: Session | null = null
let renewal: Promise<void> | undefined
let timer: number
const changes = new EventTarget()
const tabs = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('finleaf-session') : null

function commit(session: Session | null) {
  current = session
  window.clearTimeout(timer)
  if (session) timer = window.setTimeout(() => void restore().catch(() => commit(null)), session.expiresIn * 800)
  changes.dispatchEvent(new Event('change'))
}
export function subscribe(fn: () => void) {
  changes.addEventListener('change', fn)
  return () => changes.removeEventListener('change', fn)
}
export function user() { return current?.user ?? null }
export function update(profile: Profile) {
  if (current?.user.id === profile.id) commit({ ...current, user: profile })
}
async function serialize(task: () => Promise<void>): Promise<void> {
  if (navigator.locks) await navigator.locks.request('finleaf-auth', task)
  else await task()
}
export function restore() {
  if (!renewal) renewal = serialize(async () => {
    try {
      const { data } = await api.post<Session>('/auth/refresh', undefined, { timeout: 240000 })
      if (!data?.user?.id || !data.accessToken) throw new Error('Invalid session response')
      if (current && current.user.id !== data.user.id) {
        commit(null)
        throw Error('Account changed')
      }
      commit(data)
    } catch (error) {
      commit(null)
      if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error
    }
  }).finally(() => { renewal = undefined })
  return renewal
}
export function signIn(mode: 'login' | 'register', body: Credentials) {
  return serialize(async () => {
    const { data } = await api.post<Session>('/auth/' + mode, body)
    commit(data)
    tabs?.postMessage('changed')
  })
}
export function signOut() {
  return serialize(async () => {
    await api.post('/auth/logout')
    forget()
  })
}
export function forget() {
  commit(null)
  tabs?.postMessage('changed')
}
if (tabs) tabs.onmessage = () => commit(null)

api.interceptors.request.use(config => {
  if (current && (!config.url?.startsWith('/auth/') || config.url === '/auth/me')) config.headers.Authorization = 'Bearer ' + current.accessToken
  return config
})
api.interceptors.response.use(undefined, async error => {
  if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error
  const config = error.config
  if (!config || !current || !config.headers.Authorization || 'retried' in config) throw error
  const owner = current.user.id
  await restore()
  if (current?.user.id !== owner) throw error
  return api.request(Object.assign(config, { retried: true }))
})
