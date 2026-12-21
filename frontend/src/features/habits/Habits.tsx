import { lazy, Suspense, useState } from 'react'
import { Archive as Box, Bell, CalendarDays, Check, Flame, History, Pause, Pencil, Play, Plus, Trophy } from 'lucide-react'
import { api, message } from '../../services/api'
import { useUser } from '../../app/providers/AuthProvider'
import { money } from '../transactions/ledger'
import { frequency, units, statuses, rules, useHabits, useHabitAction, checkIn, editFields, period,
  type Status, type Habit, type Summary } from './model'
import { Editor, Archive } from './Editor'
import './habits.css'

const HabitHistory = lazy(() => import('./History'))
type Panel = { type: 'new' } | { type: 'history' | 'edit' | 'archive'; id: string }

function HabitCard({ habit: h, open, switchTab }: {
  habit: Habit; open: (p: Panel) => void; switchTab: (s: Status) => void
}) {
  const user = useUser()!
  const action = useHabitAction()
  const active = h.status === 'ACTIVE'
  const archived = h.status === 'ARCHIVED'
  const current = h.current
  const linked = !!current?.event && current.event.source !== 'MANUAL'
  const { current: run, longest, completed, eligible, percent, achieved } = h.stats
  const rule = h.rule === 'TRANSFER' ? 'Transfer at least ' + money(h.minimum!,user.currency) + ' to ' + h.destination :
    h.rule === 'GOAL' ? 'Contribute at least ' + money(h.minimum!,user.currency) + ' to a goal' : rules[h.rule]
  function toggle() {
    const status = active ? 'PAUSED' : 'ACTIVE'
    action.mutate(() => api.patch('/habits/' + h.id, { ...editFields(h), status }), {
      onSuccess: () => switchTab(status),
    })
  }
  return <article className="habit-card">
    <div className="h-heading">
      <span className={'cadence ' + h.frequency}>{frequency[h.frequency]}</span>
      {h.reminder && <span className={'h-time' + (h.due ? ' due' : '')}><Bell size={14} />{h.reminder.slice(0,5)}{h.due ? ' · Due' : ''}</span>}
      <div className="ml-auto flex">
        {!archived && <>
          <button className="h-icon" title="Edit habit" aria-label={'Edit ' + h.name} onClick={() => open({ type:'edit', id:h.id })}><Pencil size={16}/></button>
          <button className="h-icon" disabled={action.isPending} title={active ? 'Pause' : 'Resume'}
            aria-label={(active ? 'Pause ' : 'Resume ') + h.name} onClick={toggle}>{active ? <Pause size={16}/> : <Play size={16}/>}</button>
          <button className="h-icon" title="Archive" aria-label={'Archive ' + h.name} onClick={() => open({ type:'archive', id:h.id })}><Box size={16}/></button>
        </>}
      </div>
    </div>
    <h3>{h.name}</h3>
    <p>{rule}</p>
    <div className="habit-stats">
      <div><strong><Flame size={17} color="#c45a21"/>{run}</strong>Current streak</div>
      <div><strong>{longest}</strong>Longest streak</div>
      <div><strong>{eligible ? percent + '%' : '—'}</strong>{completed} of {eligible} done</div>
    </div>
    <div className="recent">
      {[...h.recent].reverse().map(s => <span key={s.start} title={period(s) + ' · ' + s.state} className={'period ' + s.state}/>)}
    </div>
    <small>Last {h.recent.length} {units[h.frequency]}{h.recent.length === 1 ? '' : 's'} · oldest first</small>
    {h.challenge && <div className="h-challenge">
      <Trophy size={17}/><span>{h.challenge}-{units[h.frequency]} streak</span>
      <strong>{achieved ? 'Achieved' : run + ' / ' + h.challenge}</strong>
      <progress aria-label="Challenge progress" value={achieved ? h.challenge : run} max={h.challenge}/>
    </div>}
    {action.error && <p role="alert" className="invalid">{message(action.error)}</p>}
    <div className="h-actions">
      <button className="h-line" onClick={() => open({ type:'history',id:h.id })}><History size={16}/>History</button>
      {active && current && current.state !== 'SKIPPED' &&
        <button className={current.event ? 'h-line checked' : 'primary'} disabled={action.isPending || linked}
          onClick={() => action.mutate(() => checkIn(h,current))}><Check size={17}/>
          {linked ? 'Linked' : current.event ? 'Done · Undo' : 'Check in'}</button>}
      {h.status === 'PAUSED' && <button className="primary" disabled={action.isPending} onClick={toggle}>Resume</button>}
    </div>
  </article>
}

export default function Habits() {
  const { data, error, isLoading, refetch } = useHabits<Habit[]>()
  const summary = useHabits<Summary>('/summary')
  const [tab, switchTab] = useState<Status>('ACTIVE')
  const [panel, open] = useState<Panel>()
  const selected = panel && panel.type !== 'new' ? data?.find(h => h.id === panel.id) : undefined
  const visible = data?.filter(h => h.status === tab)
  const close = () => open(undefined)
  const s = summary.data
  return <div className="habits">
    <div className="h-heading">
      <div><h2>Your routines</h2><p>{s?.timezone} · Weeks start on Monday</p></div>
      <button className="primary" onClick={() => open({ type:'new' })}><Plus size={18}/>New habit</button>
    </div>
    {s && s.active > 0 && <section className="h-progress">
      <div><CalendarDays size={21}/><strong>{s.done} of {s.active} checked in</strong><span>Current periods</span></div>
      <progress aria-label="Current periods completed" value={s.done} max={s.active}/>
      <p>{s.achieved} {s.achieved === 1 ? 'challenge' : 'challenges'} achieved · {s.due.length} reminders due</p>
    </section>}
    <div className="habit-tabs">
      {(Object.keys(statuses) as Status[]).map(k =>
        <button key={k} aria-pressed={tab === k} onClick={() => switchTab(k)}>{statuses[k]}
          <span>{data?.filter(h => h.status === k).length ?? '–'}</span></button>)}
    </div>
    {(error || summary.error) && <p role="alert">{message(error || summary.error)}
      <button className="h-line" onClick={() => { void refetch(); void summary.refetch() }}>Retry</button></p>}
    {isLoading && <p role="status">Loading habits…</p>}
    {visible?.length === 0 && <div className="tile h-empty">
      <CalendarDays size={34}/>
      <h3>{tab === 'ACTIVE' ? 'What would you like to do consistently?' : 'No ' + statuses[tab].toLowerCase() + ' habits'}</h3>
      <p>{tab === 'ACTIVE' ? 'Start with a daily expense log or a weekly spending review.' :
        tab === 'PAUSED' ? 'Paused periods won’t break a streak.' : 'Archived habits keep their history here.'}</p>
    </div>}
    <div className="habit-grid">{visible?.map(h => <HabitCard key={h.id} habit={h} open={open} switchTab={switchTab}/>)}</div>
    {panel?.type === 'new' && <Editor close={() => { close(); switchTab('ACTIVE') }}/>}
    {selected && panel?.type === 'edit' && <Editor habit={selected} close={close}/>}
    {selected && panel?.type === 'archive' && <Archive habit={selected} close={close}/>}
    {selected && panel?.type === 'history' && <Suspense fallback={<p role="status">Opening history…</p>}>
      <HabitHistory habit={selected} close={close}/>
    </Suspense>}
  </div>
}

