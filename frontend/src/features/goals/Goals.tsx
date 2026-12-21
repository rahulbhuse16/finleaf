import { useState } from 'react'
import { Archive, CalendarDays, CheckCircle2, History, Pencil, PiggyBank, Plus, Target, Wallet } from 'lucide-react'
import { useUser } from '../../app/providers/AuthProvider'
import { money, useLedger, type Account } from '../transactions/ledger'
import { message } from '../../services/api'
import GoalDialog from './GoalDialog'
import { formatDate, sumMoney, type Goal, type Mode } from './model'
import './goals.css'

type Panel = { mode: Mode; goal?: Goal }
const tabs = { CURRENT: 'Current', COMPLETED: 'Reached', ARCHIVED: 'Archived' }

function GoalCard({ goal, open }: { goal: Goal; open: (mode: Mode) => void }) {
  const archived = goal.status === 'ARCHIVED'
  const done = goal.status === 'COMPLETED'
  const cash = (value: string) => money(value, goal.currency)
  return <article className="goal-card">
    <div className="goal-head">
      <span className={'goal-state ' + (goal.overdue ? 'late' : goal.status)}>
        {archived ? 'Archived' : done ? 'Reached' : goal.overdue ? 'Overdue' : 'In progress'}
      </span>
      <div className="flex">
        <button className="goal-icon" aria-label={'History for ' + goal.name} title="Contribution history" onClick={() => open('history')}><History size={18}/></button>
        {!archived && <>
          <button className="goal-icon" aria-label={'Edit ' + goal.name} title="Edit goal" onClick={() => open('edit')}><Pencil size={16}/></button>
          <button className="goal-icon" aria-label={'Archive ' + goal.name} title="Archive goal" onClick={() => open('archive')}><Archive size={17}/></button>
        </>}
      </div>
    </div>
    <h3>{goal.name}</h3>
    <p className="goal-date"><CalendarDays size={15}/>Target · {formatDate(goal.targetDate)}</p>
    <div className="goal-amount"><span><strong>{cash(goal.saved)}</strong> of {cash(goal.targetAmount)}</span>
      <b>{goal.percent}%</b></div>
    <progress max="100" value={Number(goal.percent)} aria-label={goal.name + ' progress'}/>
    {archived ? <p>Funds released. Progress shown at archive.</p> :
      done ? <p className="goal-text">Target reached. Your funds are still reserved.</p> :
      <div className="goal-plan">
        <div>Remaining<strong>{cash(goal.remaining)}</strong></div>
        <div>{goal.overdue ? 'Deadline passed' : 'Needed per month'}
          <strong>{goal.monthlyRequired == null ? 'Review target date' : cash(goal.monthlyRequired)}</strong></div>
      </div>}
    <div className="goal-actions">
      {archived ? <button className="goal-outline" onClick={() => open('history')}>View history</button> :
      <>
        {goal.funding.length > 0 && <button className="goal-outline" onClick={() => open('withdraw')}>Withdraw</button>}
        <button className="primary" onClick={() => open('contribute')}><Plus size={16}/>Contribute</button>
      </>}
    </div>
  </article>
}

export default function Goals() {
  const user = useUser()!
  const goals = useLedger<Goal[]>('/goals')
  const accounts = useLedger<Account[]>('/accounts')
  const [panel, open] = useState<Panel>()
  const [tab, setTab] = useState<keyof typeof tabs>('CURRENT')
  const all = goals.data ?? []
  const groups = {
    CURRENT: all.filter(g => g.status !== 'ARCHIVED'),
    COMPLETED: all.filter(g => g.status === 'COMPLETED'),
    ARCHIVED: all.filter(g => g.status === 'ARCHIVED'),
  }
  const selected = groups[tab]
  const data = accounts.data ?? []
  const error = goals.error || accounts.error
  if (error) return <div className="tile" role="alert">{message(error)}
    <button className="goal-text ml-4" onClick={() => { void goals.refetch(); void accounts.refetch() }}>Retry</button>
  </div>
  if (!goals.data || !accounts.data) return <p role="status">Loading savings goals…</p>
  return <div className="goals">
    <div className="goal-head">
      <div><h2>Goal overview</h2><p>Set money aside from your existing accounts.</p></div>
      <button className="primary" onClick={() => open({ mode:'create' })}><Plus size={17}/>New goal</button>
    </div>
    <section className="goal-summary">
      <div><span><PiggyBank size={18}/>Reserved for goals</span><strong>{sumMoney(data.map(a => a.reserved), user.currency)}</strong></div>
      <div><span><Wallet size={18}/>Available to allocate</span><strong>{sumMoney(data.map(a => a.available),user.currency)}</strong></div>
      <div><span><CheckCircle2 size={18}/>Goals reached</span><strong>{groups.COMPLETED.length} of {groups.CURRENT.length}</strong></div>
    </section>
    <div className="goal-tabs">
      {(Object.keys(tabs) as (keyof typeof tabs)[]).map(key =>
        <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{tabs[key]} <span>{groups[key].length}</span></button>)}
    </div>
    {selected.length === 0 ? <section className="tile goal-empty">
      <Target size={36}/>
      <h3>{tab === 'CURRENT' ? 'What are you saving for?' : tab === 'ARCHIVED' ? 'No archived goals' : 'No targets reached yet'}</h3>
      <p>{tab === 'CURRENT' ? 'Choose a target and date to see how much to save each month.' :
        tab === 'ARCHIVED' ? 'Your archived goals and their contribution history will appear here.' :
        'Goals appear here when your contributions reach the target.'}</p>
    </section> : <div className="goal-grid">
      {selected.map(goal => <GoalCard key={goal.id} goal={goal} open={mode => open({ mode,goal })}/>)}
    </div>}
    {panel && <GoalDialog {...panel} accounts={data} close={() => open(undefined)} />}
  </div>
}
