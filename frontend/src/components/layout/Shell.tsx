import { useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { CalendarDays, LayoutGrid, Menu, PanelLeft, RefreshCw, X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { sections } from '../../app/router/sections'
import { checkHealth } from '../../services/api'

import Reminders from '../../features/habits/Reminders'
import Inbox from '../../features/notifications/Inbox'
import UserMenu from './UserMenu'
import { useUser } from '../../app/providers/AuthProvider'

const links = [{ title: 'Overview', path: '/dashboard', icon: LayoutGrid }, ...sections]

function Navigation({ close }: { close?: () => void }) {
  const person = useUser()!
  return <>
    <div className="brand flex items-center gap-3"><img src="/leaf.svg" width="36" alt="" />
      <span>Finleaf</span>
      {close && <button className="ml-auto" onClick={close} aria-label="Close navigation"><X /></button>}
    </div>
    <nav aria-label="Primary">
      {links.filter(link => link.path !== '/admin' || person.role === 'ADMIN').map(({ path, title, icon: Icon }) =>
        <NavLink key={path} to={path} title={title} aria-label={title} onClick={close}>
          <Icon size={20} /><span>{title}</span>
        </NavLink>)}
    </nav>
    <div className="version">Finleaf · v0.8</div>
  </>
}

function Connection() {
  const health = useQuery({ queryKey: ['health'], queryFn: checkHealth, refetchInterval: 60000 })
  return <button className="health" onClick={() => void health.refetch()} disabled={health.isFetching}
    title="Refresh API connection" aria-live="polite">
    <i className={health.isSuccess ? 'online' : ''} />
    {health.isFetching ? 'Checking API' : health.isSuccess ? 'API connected' : 'API unavailable'}
    {health.isError && <RefreshCw size={14} />}
  </button>
}

export default function Shell() {
  const person = useUser()!
  const [compact, setCompact] = useState(false)
  const drawer = useRef<HTMLDialogElement>(null)
  const location = useLocation()
  const title = links.find(link => link.path === location.pathname)?.title
  return <div className={compact ? 'shell compact' : 'shell'}>
    <aside><Navigation /></aside>
    <dialog aria-label="Navigation" ref={drawer}>
      <Navigation close={() => drawer.current?.close()} />
    </dialog>
    <div className="min-w-0">
      <header className="flex items-center gap-4">
        <button aria-label="Open navigation" className="lg:hidden" onClick={() => drawer.current?.showModal()}><Menu /></button>
        <button aria-label="Toggle sidebar" aria-expanded={!compact} className="hidden lg:block"
          onClick={() => setCompact(!compact)}><PanelLeft size={20} /></button>
        <h1>{title}</h1>
        <div className="ml-auto hidden sm:flex items-center gap-2 text-sm">
          <CalendarDays size={16} />{new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: person.timezone }).format(new Date())}
        </div>
        <Connection />
        <Inbox /><UserMenu />
      </header>
      <main key={location.pathname}>{location.pathname!=='/dashboard'&&<Reminders />}<Outlet /></main>
    </div>
  </div>
}








