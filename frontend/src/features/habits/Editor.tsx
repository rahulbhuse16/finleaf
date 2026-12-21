import { useEffect, useRef, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { X } from 'lucide-react'
import { useUser } from '../../app/providers/AuthProvider'
import { api, message } from '../../services/api'
import { useLedger, type Account } from '../transactions/ledger'
import { frequency, rules, useHabitAction, type Habit } from './model'

export function Modal({ title, children, close, busy = false, wide = false }: {
  title: string; children: ReactNode; close: () => void; busy?: boolean; wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  return <dialog ref={ref} className={'habit-modal' + (wide ? ' wide' : '')} aria-labelledby="habit-title"
    onCancel={event => { event.preventDefault(); if (!busy) close() }}>
    <div className="h-heading"><h2 id="habit-title">{title}</h2>
      <button className="h-icon" aria-label="Close" onClick={close} disabled={busy}><X size={20}/></button>
    </div>
    {children}
  </dialog>
}

const schema = z.object({
  name: z.string().trim().min(1, 'Name your habit.').max(100),
  frequency: z.enum(['DAILY','WEEKLY','MONTHLY']),
  rule: z.enum(['MANUAL','EXPENSE','INCOME','TRANSFER','GOAL']),
  minimum: z.string(), destinationId: z.string(), reminder: z.string(),
  challenge: z.string().refine(s => !s || (/^\d+$/.test(s) && Number(s) >= 2 && Number(s) <= 365),
    'Use a whole number from 2 to 365.'),
}).superRefine((v, ctx) => {
  if (v.rule !== 'TRANSFER' && v.rule !== 'GOAL') return
  if (v.rule === 'TRANSFER' && !v.destinationId) ctx.addIssue({ code: 'custom', path: ['destinationId'], message: 'Choose an account.' })
  if (!/^\d{1,17}(\.\d{1,2})?$/.test(v.minimum) || !/[1-9]/.test(v.minimum))
    ctx.addIssue({ code: 'custom', path: ['minimum'], message: 'Enter a positive amount with up to two decimal places.' })
})

export function Editor({ habit, close }: { habit?: Habit; close: () => void }) {
  const user = useUser()!
  const action = useHabitAction(close)
  const { register, watch, handleSubmit, formState: { errors } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: habit?.name ?? '', frequency: habit?.frequency ?? 'DAILY', rule: habit?.rule ?? 'MANUAL',
      reminder: habit?.reminder?.slice(0,5) ?? '', challenge: habit?.challenge?.toString() ?? '',
      minimum: habit?.minimum ?? '', destinationId: habit?.destinationId ?? '' },
  })
  const rule = watch('rule')
  const accounts = useLedger<Account[]>('/accounts', {}, !habit && rule === 'TRANSFER')
  return <Modal title={habit ? 'Edit habit' : 'New habit'} close={close} busy={action.isPending}>
    <form className="fields" onSubmit={handleSubmit(v => {
      const details = { name: v.name, challenge: v.challenge ? Number(v.challenge) : null, reminder: v.reminder || null }
      action.mutate(() => habit ? api.patch('/habits/' + habit.id, { ...details, version: habit.version, status: habit.status }) :
        api.post('/habits', { ...details, frequency: v.frequency, rule: v.rule,
          destinationId: v.rule === 'TRANSFER' ? v.destinationId : null, minimum: v.rule === 'TRANSFER' || v.rule === 'GOAL' ? v.minimum : null }))
    })}>
      <label>Habit name<input {...register('name')} placeholder="Review my spending" maxLength={100} />
        <span className="invalid">{errors.name?.message}</span></label>
      {habit ? <p>{frequency[habit.frequency]} · {rules[habit.rule]}. Frequency and linking stay fixed to preserve your history.</p> :
      <>
        <label>Frequency<select {...register('frequency')}>
          {Object.entries(frequency).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
        </select></label>
        <label>Check-in method<select {...register('rule')}>
          {Object.entries(rules).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
        </select></label>
        {rule === 'TRANSFER' && <>
          <label>Destination account<select {...register('destinationId')}><option value="">Select account</option>
            {accounts.data?.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select><span className="invalid">{errors.destinationId?.message}</span></label>
          {accounts.error && <p role="alert">{message(accounts.error)}</p>}
          {accounts.data && accounts.data.length < 2 && <p>Add two accounts in Transactions to record transfers.</p>}
          <label>Minimum per transfer ({user.currency})<input inputMode="decimal" {...register('minimum')} placeholder="100.00"/>
            <span className="invalid">{errors.minimum?.message}</span></label>
        </>}
        {rule === 'GOAL' && <label>Minimum per contribution ({user.currency})<input inputMode='decimal' {...register('minimum')} placeholder='100.00' />
          <span className='invalid'>{errors.minimum?.message}</span></label>}
        {rule === 'GOAL' && <p>A single qualifying contribution to any savings goal counts. Withdrawals keep the original check-in. This fixes your profile currency.</p>}
        {rule !== 'MANUAL' && rule !== 'GOAL' && <p>New matching transactions automatically complete their posting period. You can also check in manually.</p>}
      </>}
      <div className="h-pair">
        <label>Reminder time<input type="time" {...register('reminder')} /></label>
        <label>Streak challenge<input inputMode="numeric" placeholder="Optional" {...register('challenge')} />
          <span className="invalid">{errors.challenge?.message}</span></label>
      </div>
      <p>Both are optional. Reminders appear in Finleaf in {user.timezone}. A challenge counts consecutive completed periods, including past ones.</p>
      {(!user.reminders || !user.notifications) && <p>Enable reminders and notifications in Settings to receive alerts.</p>}
      {action.error && <p role="alert" className="invalid">{message(action.error)}</p>}
      <button className="primary" disabled={action.isPending}>{habit ? 'Save changes' : 'Create habit'}</button>
    </form>
  </Modal>
}

export function Archive({ habit, close }: { habit: Habit; close: () => void }) {
  const action = useHabitAction(close)
  return <Modal title="Archive habit?" close={close} busy={action.isPending}>
    <p>“{habit.name}” will stop tracking. Its history will stay available under Archived. You can’t resume an archived habit.</p>
    {action.error && <p role="alert" className="invalid">{message(action.error)}</p>}
    <div className="flex justify-end gap-5 mt-5">
      <button onClick={close}>Cancel</button>
      <button className="primary" disabled={action.isPending} onClick={() => action.mutate(() =>
        api.delete('/habits/' + habit.id, { params: { version: habit.version } }))}>Archive habit</button>
    </div>
  </Modal>
}

