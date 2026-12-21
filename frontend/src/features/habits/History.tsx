import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { message } from '../../services/api'
import { Modal } from './Editor'
import { useHabits, useHabitAction, checkIn, label, period, type Habit, type History, type Slot } from './model'

const names = { OPEN: 'Open', DONE: 'Completed', MISSED: 'Missed', SKIPPED: 'Excluded' }
const datePart = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'UTC' }).format(new Date(date))

function Performance({ slots, habit }: { slots: Slot[]; habit: Habit }) {
  const width = habit.frequency === 'DAILY' ? 7 : habit.frequency === 'WEEKLY' ? 4 : 3
  const data = []
  for (let end = slots.length; end > 0; end -= width) {
    const group = slots.slice(Math.max(0, end - width), end)
    const eligible = group.filter(s => s.state !== 'SKIPPED')
    if (eligible.length) data.unshift({
      range: label(group[0].start) + ' – ' + label(group[group.length-1].end, true),
      Completed: eligible.filter(s => s.state === 'DONE').length,
      Incomplete: eligible.filter(s => s.state !== 'DONE').length,
    })
  }
  if (!data.length) return null
  return <section className="h-chart">
    <h3>Completion by period</h3>
    <p>Groups of up to {width} periods, oldest first. Green shows completed periods.</p>
    <ResponsiveContainer width="100%" height={148}>
      <BarChart data={data} margin={{ left: -30, right: 10, top: 12 }}>
        <CartesianGrid vertical={false} stroke="#e6eeeb" />
        <XAxis dataKey="range" axisLine={false} tickLine={false} tick={{ fontSize: 11 }}
          tickFormatter={value => value.split(' – ')[0]} minTickGap={16}/>
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
        <Tooltip cursor={{ fill: '#f1f6f4' }} />
        <Bar dataKey="Completed" stackId="periods" fill="#05866a" maxBarSize={44} isAnimationActive={false}/>
        <Bar dataKey="Incomplete" stackId="periods" fill="#cbdad6" maxBarSize={44} isAnimationActive={false}/>
      </BarChart>
    </ResponsiveContainer>
  </section>
}

export default function HabitHistory({ habit, close }: { habit: Habit; close: () => void }) {
  const [page, setPage] = useState(0)
  const [selected, select] = useState('')
  const { data, error, isLoading } = useHabits<History>('/' + habit.id + '/history', page)
  const action = useHabitAction()
  const slots = [...(data?.items ?? [])].reverse()
  const slot = slots.find(s => s.start === selected) ?? slots.at(-1)
  const daily = habit.frequency === 'DAILY'
  const offset = daily && slots.length ? (new Date(slots[0].start).getUTCDay() + 6) % 7 : 0
  const switchPage = (next: number) => { select(''); setPage(next); action.reset() }
  return <Modal title={habit.name} close={close} wide busy={action.isPending}>
    {isLoading && <p role="status">Loading history…</p>}
    {error && <p role="alert">{message(error)}</p>}
    {data && !slot && <p>No periods in this time zone yet.</p>}
    {data && slot && <>
      <div className="h-heading">
        <button className="h-icon" disabled={page + 1 >= data.totalPages} aria-label="Earlier periods" onClick={() => switchPage(page + 1)}><ChevronLeft size={18}/></button>
        <strong>{label(slots[0].start,true)} – {label(slots[slots.length-1].end,true)}</strong>
        <button className="h-icon" disabled={page === 0} aria-label="Later periods" onClick={() => switchPage(page - 1)}><ChevronRight size={18}/></button>
      </div>
      <div className={'period-grid ' + habit.frequency}>
        {daily && ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <span key={d}>{d}</span>)}
        {slots.map((s,i) => <button key={s.start} disabled={action.isPending}
          style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
          aria-label={period(s) + ' · ' + names[s.state]} aria-pressed={slot.start === s.start}
          title={period(s) + ' · ' + names[s.state]} className={'period ' + s.state}
          onClick={() => { select(s.start); action.reset() }}>
          {daily ? Number(s.start.slice(-2)) : habit.frequency === 'MONTHLY'
            ? datePart(s.start,{ month:'short', year:'2-digit' }) : label(s.start)}
        </button>)}
      </div>
      <div className="h-legend">{Object.entries(names).map(([state,name]) =>
        <span key={state}><i className={'period ' + state}/>{name}</span>)}</div>
      <div className="h-detail">
        <div><strong>{period(slot)}</strong>
          <p>{slot.event ? (slot.event.source === 'TRANSACTION' ? 'Linked transaction' : slot.event.source === 'GOAL' ? 'Goal contribution' : 'Manual check-in') +
            ' · ' + label(slot.event.completedOn,true) : names[slot.state]}</p>
        </div>
        {habit.status === 'ACTIVE' && slot.state !== 'SKIPPED' && (!slot.event || slot.event.source === 'MANUAL') &&
          <button className="h-line" disabled={action.isPending} onClick={() => action.mutate(() => checkIn(habit,slot))}>
            {slot.event ? 'Undo check-in' : 'Check in · ' + label(slot.checkInDate!)}</button>}
      </div>
      {action.error && <p role="alert" className="invalid">{message(action.error)}</p>}
      <Performance slots={slots} habit={habit}/>
    </>}
  </Modal>
}

