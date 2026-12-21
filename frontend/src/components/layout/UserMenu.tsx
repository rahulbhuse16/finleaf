import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LogOut, Settings } from 'lucide-react'
import { toast } from 'sonner'
import { useUser } from '../../app/providers/AuthProvider'
import { signOut } from '../../features/auth/session'
import { message } from '../../services/api'

export default function UserMenu() {
  const person = useUser()!
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const close = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])
  return <div ref={menu} className="relative" onKeyDown={event => {
    if (event.key === 'Escape') { setOpen(false); menu.current?.querySelector('button')?.focus() }
  }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
    <button className="avatar" aria-label="Account menu" aria-expanded={open} onClick={() => setOpen(!open)}>
      {person.name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase()}
    </button>
    {open && <div className="account-pop">
      <strong className="block truncate">{person.name}</strong><p className="truncate">{person.email}</p>
      <Link to="/settings" onClick={() => setOpen(false)}><Settings size={16}/>Settings</Link>
      <button onClick={async () => {
        try { await signOut(); toast.success('Signed out') }
        catch (error) { toast.error('Sign out failed. ' + message(error)) }
      }}><LogOut size={16}/>Sign out</button>
    </div>}
  </div>
}
