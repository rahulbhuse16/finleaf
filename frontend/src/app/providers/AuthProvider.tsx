import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, Outlet } from 'react-router-dom'
import { restore, subscribe, user, type Profile } from '../../features/auth/session'
import { message } from '../../services/api'
import { ArrowRight } from 'lucide-react'

const Auth = createContext<Profile | null>(null)
export const useUser = () => useContext(Auth)

export function AuthProvider({ children }: { children: ReactNode }) {
  const profile = useSyncExternalStore(subscribe, user)
  const cache = useQueryClient()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => { cache.clear() }, [profile?.id, cache])
  useEffect(() => {
    restore().catch(e => setError(message(e))).finally(() => setLoading(false))
  }, [])
  if (loading || error) return <div className="auth">
    <section className="intro">
      <div className="flex items-center gap-3"><img width="40" src="/leaf.svg" alt="" />Finleaf</div>
      <h2>Small habits.<br/>Lasting growth.</h2>
      <p>One place for your everyday finances and long-term plans.</p>
    </section>
    <div className="auth-body px-6"><div className="fields max-w-sm" role={loading?'status':'alert'}>
      <h1>{loading?'Opening Finleaf…':'Sign-in is unavailable'}</h1>
      <p>{loading?'Connecting to your workspace. After inactivity, the service can take a few minutes to wake up.':
        'We could not reach the financial service. If it is waking up, wait a minute and try again.'}</p>
      {error&&<button className="primary" onClick={()=>location.reload()}>Try again <ArrowRight size={18}/></button>}
    </div></div>
  </div>
  return <Auth.Provider value={profile}>{children}</Auth.Provider>
}

export function Protected({ admin = false }: { admin?: boolean }) {
  const profile = useUser()
  if (!profile) return <Navigate replace to="/login" />
  if (admin && profile.role !== 'ADMIN') return <Navigate replace to="/dashboard" />
  return <Outlet />
}
