import { lazy, Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'

import { AuthProvider, Protected } from './app/providers/AuthProvider'
import Home from './features/home/Home'
import Shell from './components/layout/Shell'

const Admin = lazy(() => import('./features/admin/Admin'))


const Overview = lazy(() => import('./features/dashboard/Overview'))
const AuthPage = lazy(() => import('./features/auth/AuthPage'))
const Wealth = lazy(() => import('./features/wealth/Wealth'))
const Goals = lazy(() => import('./features/goals/Goals'))
const Habits = lazy(() => import('./features/habits/Habits'))
const Transactions = lazy(() => import('./features/transactions/Transactions'))
const Settings = lazy(() => import('./features/profile/Settings'))
const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: 1 } } })

export default function App() {
  return <QueryClientProvider client={client}>
    <BrowserRouter>

        <Suspense fallback={<p role="status" className="p-10">Loading…</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route element={<AuthProvider><Outlet /></AuthProvider>}>
              <Route path="/login" element={<AuthPage key="login" />} />
              <Route path="/register" element={<AuthPage key="register" create />} />
              <Route element={<Protected />}>
                <Route element={<Shell />}>
                  <Route path="/dashboard" element={<Overview />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/transactions" element={<Transactions />} />
                  <Route path="/habits" element={<Habits />} />
                  <Route path="/goals" element={<Goals />} />
                  <Route path="/wealth" element={<Wealth />} />
                  <Route element={<Protected admin />}>
                    <Route path="/admin" element={<Admin />} />
                  </Route>
                </Route>
              </Route>
              <Route path="*" element={<Navigate replace to="/dashboard" />} />
            </Route>
          </Routes>
        </Suspense>

    </BrowserRouter>
    <Toaster />
  </QueryClientProvider>
}
