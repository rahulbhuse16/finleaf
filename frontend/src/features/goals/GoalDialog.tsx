import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'
import { useUser } from '../../app/providers/AuthProvider'
import { message } from '../../services/api'
import { money, useLedger, type Account } from '../transactions/ledger'
import { formatDate, useGoalSave, type HistoryPage, type Goal, type Mode } from './model'

const positive = z.string().trim().regex(/^\d{1,17}(\.\d{1,2})?$/, 'Use up to 17 digits and two decimal places.')
  .refine(s => /[1-9]/.test(s), 'Enter an amount above zero.')
const details = z.object({
  name: z.string().trim().min(1,'Enter a goal name.').max(100),
  targetAmount: positive,
  targetDate: z.iso.date('Choose a target date.'),
})
const movement = z.object({ accountId: z.string().min(1,'Choose an account.'), amount: positive })
type Save = ReturnType<typeof useGoalSave>

function GoalForm({ goal, save }: { goal?: Goal; save: Save }) {
  const user = useUser()!
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(details),
    defaultValues: { name: goal?.name ?? '', targetAmount: goal?.targetAmount ?? '', targetDate: goal?.targetDate ?? '' },
  })
  return <form className="fields" onSubmit={handleSubmit(values => save.mutate(goal
    ? { method:'PATCH', path:'/' + goal.id, body: { ...values, version: goal.version } }
    : { method:'POST', path:'', body: values }))}>
    <label>Goal name<input {...register('name')} maxLength={100} placeholder="Emergency fund" />
      <span className="invalid">{errors.name?.message}</span></label>
    <label>Target amount ({user.currency})<input inputMode="decimal" {...register('targetAmount')} placeholder="0.00" />
      <span className="invalid">{errors.targetAmount?.message}</span></label>
    <label>Target date<input type="date" {...register('targetDate')} />
      <span className="invalid">{errors.targetDate?.message}</span></label>
    <p>{goal ? 'Changing the target keeps all previous contributions and updates your progress.' :
      'Your goal uses ' + user.currency + '. Creating it fixes your profile currency. You can set money aside later.'}</p>
    <button className="primary" disabled={save.isPending}>{goal ? 'Save changes' : 'Create goal'}</button>
  </form>
}

function MovementForm({ goal, accounts, withdraw, save }: {
  goal: Goal; accounts: Account[]; withdraw: boolean; save: Save
}) {
  const options = withdraw ? goal.funding.map(f => ({ id:f.accountId, name:f.accountName, value:f.allocated })) :
    accounts.map(a => ({ id:a.id, name:a.name, value:a.available }))
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(movement), defaultValues: { accountId:options[0]?.id ?? '', amount:'' },
  })
  const selected = options.find(item => item.id === watch('accountId'))
  if (!options.length) return <div><p>{withdraw ? 'This goal has no funds to release.' :
    'Add a bank or cash account before setting money aside.'}</p>
    {!withdraw && <Link className="primary mt-4" to="/transactions">Go to transactions</Link>}</div>
  return <form className="fields" onSubmit={handleSubmit(body => save.mutate({
    method:'POST', path:'/' + goal.id + (withdraw ? '/withdrawals' : '/contributions'), body,
  }))}>
    <div><strong>{goal.name}</strong><p>{money(goal.saved,goal.currency)} saved of {money(goal.targetAmount,goal.currency)}</p></div>
    <label>Account<select {...register('accountId')}>
      {options.map(o => <option value={o.id} key={o.id}>{o.name} · {money(o.value,goal.currency)}</option>)}
    </select><span className="invalid">{errors.accountId?.message}</span></label>
    <div>
      <label>Amount ({goal.currency})<input inputMode="decimal" placeholder="0.00" {...register('amount')} />
        <span className="invalid">{errors.amount?.message}</span></label>
      {selected && <button type="button" className="goal-text mt-2" onClick={() => setValue('amount',selected.value,{ shouldValidate:true })}>
        {withdraw ? 'Reserved here' : 'Available here'} · {money(selected.value,goal.currency)}</button>}
    </div>
    <p>{withdraw ? 'This releases money for spending in the same account. It does not create income.' :
      'This reserves money already in your account. Your account balance stays the same.'}</p>
    <button className="primary" disabled={save.isPending}>{withdraw ? 'Withdraw' : 'Add contribution'}</button>
  </form>
}

function History({ goal }: { goal: Goal }) {
  const [page,setPage] = useState(0)
  const { data, error, isLoading } = useLedger<HistoryPage>('/goals/' + goal.id + '/contributions',{ page, size:8 })
  return <>
    <h3>{goal.name}</h3>
    {goal.funding.length > 0 && <section className="funding">
      <p>{goal.status === 'ARCHIVED' ? 'Released at archive' : 'Reserved by account'}</p>
      {goal.funding.map(item => <div key={item.accountId}>
        <span>{item.accountName}</span><strong>{money(item.allocated,goal.currency)}</strong>
      </div>)}
    </section>}
    {isLoading && <p role="status">Loading history…</p>}
    {error && <p className="invalid" role="alert">{message(error)}</p>}
    {data?.total === 0 && <p className="mt-4">No contributions yet.</p>}
    {data?.items.map(item => <div key={item.id} className="goal-row">
      <div><strong>{item.kind === 'CONTRIBUTION' ? 'Contribution' : 'Withdrawal'}</strong>
        <p>{formatDate(item.postedOn)} · {item.accountName}</p></div>
      <strong className={item.kind === 'CONTRIBUTION' ? 'goal-text' : ''}>
        {item.kind === 'CONTRIBUTION' ? '+' : '−'}{money(item.amount,goal.currency)}</strong>
    </div>)}
    {data && data.totalPages > 1 && <div className="goal-row">
      <button disabled={page === 0} aria-label="Newer entries" onClick={() => setPage(page-1)}><ChevronLeft /></button>
      {page + 1} of {data.totalPages}
      <button disabled={page+1 === data.totalPages} aria-label="Older entries" onClick={() => setPage(page+1)}><ChevronRight /></button>
    </div>}
  </>
}

const titles = { create:'New savings goal', edit:'Edit goal', contribute:'Add contribution', withdraw:'Withdraw funds',
  history:'Contribution history', archive:'Archive goal?' }
export default function GoalDialog({ goal, mode, accounts, close }: {
  goal?: Goal; mode: Mode; accounts: Account[]; close: () => void
}) {
  const save = useGoalSave(close)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  return <dialog ref={ref} className="goal-dialog" aria-labelledby="goal-title"
    onCancel={event => { event.preventDefault(); if (!save.isPending) close() }}>
    <div className="goal-head"><h2 id="goal-title">{titles[mode]}</h2>
      <button className="goal-icon" aria-label="Close" onClick={close} disabled={save.isPending}><X size={20}/></button>
    </div>
    {save.error && <p role="alert" className="invalid mb-4">{message(save.error)}</p>}
    {(mode === 'create' || mode === 'edit') && <GoalForm goal={goal} save={save}/>}
    {goal && (mode === 'contribute' || mode === 'withdraw') &&
      <MovementForm goal={goal} accounts={accounts} withdraw={mode === 'withdraw'} save={save}/>}
    {goal && mode === 'history' && <History goal={goal}/>}
    {goal && mode === 'archive' && <>
      <p>Archiving “{goal.name}” releases {money(goal.saved,goal.currency)} for use in the original accounts.
        Its progress and history will remain visible. This cannot be undone.</p>
      <div className="flex gap-5 mt-5 justify-end"><button onClick={close} disabled={save.isPending}>Cancel</button>
        <button className="primary" disabled={save.isPending} onClick={() => save.mutate({
          method:'DELETE', path:'/' + goal.id + '?version=' + goal.version,
        })}>Archive goal</button></div>
    </>}
  </dialog>
}
