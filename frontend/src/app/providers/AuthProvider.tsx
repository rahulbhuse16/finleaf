import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, Outlet } from 'react-router-dom'
import { restore, subscribe, user, type Profile } from '../../features/auth/session'
import { message } from '../../services/api'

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
  if (loading) return <p role="status" className="p-10 text-center">Opening Finleaf…</p>
  if (error) return <div role="alert" className="tile m-10 text-center">
    <p>{error}</p><button className="primary mt-4" onClick={() => location.reload()}>Retry</button>
  </div>
  return <Auth.Provider value={profile}>{children}</Auth.Provider>
}

export function Protected({ admin = false }: { admin?: boolean }) {
  const profile = useUser()
  if (!profile) return <Navigate replace to="/login" />
  if (admin && profile.role !== 'ADMIN') return <Navigate replace to="/dashboard" />
  return <Outlet />
}
