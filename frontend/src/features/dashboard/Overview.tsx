import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../../services/api'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, ChartNoAxesCombined, CheckCircle2, Circle,
  CircleDollarSign, Landmark, Lightbulb, PiggyBank, Wallet, Percent, ChevronRight, ChevronLeft } from 'lucide-react'
import { useUser } from '../../app/providers/AuthProvider'
import { message } from '../../services/api'
import { money, localDate } from '../transactions/ledger'
import { Trend } from '../wealth/Charts'
import { frequency, label } from '../habits/model'
import { CashFlow, SpendingChart } from './MonthlyCharts'
import { type Summary, displayMonth, useDashboard } from './model'
import '../wealth/wealth.css'
import './dashboard.css'

const routes={transactions:'Transactions',habits:'Habits',goals:'Goals',wealth:'Wealth'}

function MonthPicker({month,latest,set}:{month:string;latest:string;set:(value:string)=>void}){
  function move(by:number){
    const d=new Date(month+'-01T00:00:00Z')
    d.setUTCMonth(d.getUTCMonth()+by)
    set(d.toISOString().slice(0,7))
  }
  return <div className="db-picker">
    <button aria-label="Previous month" disabled={month==='0001-01'} onClick={()=>move(-1)}><ChevronLeft size={16}/></button>
    <input type="month" aria-label="Reporting month" min="0001-01" max={latest} value={month}
      onChange={e=>{if(e.target.value&&e.target.validity.valid)set(e.target.value)}}/>
    <button aria-label="Next month" disabled={month>=latest} onClick={()=>move(1)}><ChevronRight size={16}/></button>
  </div>
}

function Activity({data}:{data:Summary}){
  const cash=(v:string)=>money(v,data.currency)
  const path='/transactions?month='+data.selected.month
  return <article className="db-card">
    <div className="db-heading"><h3>Recent transactions</h3><Link to={path}>View all ↗</Link></div>
    {data.recent.length?<table className="db-activity"><thead><tr><th>Transaction</th><th>Date</th><th>Amount</th></tr></thead>
      <tbody>{data.recent.map(t=>{
        const Icon=t.kind==='TRANSFER'?ArrowLeftRight:t.kind==='INCOME'?ArrowDownLeft:ArrowUpRight
        return <tr key={t.id}><td><div className="db-entry"><i className={'db-'+t.kind}><Icon size={16}/></i>
          <span>{t.note||t.categoryName||'Transfer'}<small>{t.accountName}{t.destinationName?' → '+t.destinationName:''}</small></span></div></td>
          <td>{label(t.postedOn)}</td><td className={'db-'+t.kind}>{t.kind==='INCOME'?'+':t.kind==='EXPENSE'?'−':''}{cash(t.amount)}</td></tr>
      })}</tbody></table>:<p className="db-empty">No entries for {displayMonth(data.selected.month)}. <Link to={path}>Open Transactions</Link></p>}
  </article>
}

function Current({data}:{data:Summary}){
  const cash=(v:string)=>money(v,data.currency)
  const b=data.balances
  return <>
    <div className="db-heading"><h2>Current balances</h2><Link to="/wealth">Wealth Analytics ↗</Link></div>
    <div className="db-now">
      <div><span><Landmark size={17}/>Net worth</span><strong>{cash(b.netWorth)}</strong>
        <small>{data.wealthChange===null?'Assets less liabilities':cash(data.wealthChange)+' change since last month'}</small></div>
      <div><span><Wallet size={17}/>Available cash</span><strong>{cash(b.availableCash)}</strong>
        <small>{cash(b.reserved)} set aside for goals</small></div>
      <div><span><ChartNoAxesCombined size={17}/>Total investments</span><strong>{cash(b.investments)}</strong>
        <small>Included in assets</small></div>
    </div>
    <section className="db-grid">
      <Trend currency={data.currency}/>
      <article className="db-card"><div className="db-heading"><h3>Financial insights</h3><Lightbulb size={19}/></div>
        {data.insights.length?data.insights.map((n,i)=>
          <Link className="db-note" key={i} to={'/'+n.topic+(n.topic==='transactions'?'?month='+data.selected.month:'')}>
            <small>{n.topic==='transactions'?displayMonth(data.selected.month):routes[n.topic]}</small>{n.text}</Link>):
          <p className="db-empty">Record spending, build a streak or contribute to a goal to see insights.</p>}
      </article>
    </section>
    <section className="db-grid">
      <article className="db-card">
        <div className="db-heading"><h3>Today’s habits</h3><Link to="/habits">Review ↗</Link></div>
        {data.activeHabits?<>
          <p>{data.completedHabits} of {data.activeHabits} complete for their current period</p>
          {data.habits.map(h=><Link className="db-task" key={h.id} to="/habits">
            {h.completed?<CheckCircle2 size={18}/>:<Circle size={18} color="#98aaa6"/>}
            <span>{h.name}</span><small>{h.due?'Due now':frequency[h.frequency]}</small>
          </Link>)}
          {data.calendar.some(d=>d.eligible>0)&&<>
            <div className="db-heading mt-4"><b>Daily habits · 14 days</b><span>{label(data.calendar[0].date)} – today</span></div>
            <div className="db-heat">{data.calendar.map(d=>{
              const info=label(d.date)+ ' · '+(d.eligible?d.completed+' of '+d.eligible+' complete':'No habits scheduled')
              return <span key={d.date} title={info} aria-label={info} role="img" className={!d.eligible?'off':!d.completed?'none':d.completed===d.eligible?'all':'some'}>{d.date.slice(-2)}</span>
            })}</div><small>Dark green · all complete &nbsp; Mint · partial &nbsp; Gray · none &nbsp; Outline · unscheduled</small>
          </>}
        </>:<p className="db-empty"><Link to="/habits">Create a habit</Link> to start tracking your progress.</p>}
      </article>
      <article className="db-card">
        <div className="db-heading"><h3>Active goals · {data.activeGoals}</h3><Link to="/goals">View all ↗</Link></div>
        {data.goals.length?data.goals.map(g=><div key={g.id} className="db-goal">
          <div className="db-heading"><b>{g.name}</b><b>{g.percent}%</b></div>
          <progress aria-label={g.name} value={Number(g.percent)} max={100}/>
          <small>{cash(g.saved)} of {cash(g.targetAmount)} · {g.overdue?'Overdue':'Due'} {label(g.targetDate,true)}</small>
        </div>):<p className="db-empty">No goals in progress. <Link to="/goals">Manage savings goals</Link></p>}
      </article>
    </section>
  </>
}

export default function Overview(){
  const person=useUser()!
  const [search,setSearch]=useSearchParams()
  const requested=search.get('month')??''
  const choice=/^\d{4}-(0[1-9]|1[0-2])$/.test(requested)&&requested>='0001-01'&&requested<=localDate(person.timezone).slice(0,7)?requested:''
  const client=useQueryClient()
  useEffect(()=>{
    const params={period:'MONTHLY'}
    void client.prefetchQuery({
      queryKey:['ledger',person.id,'/wealth/history',params],
      queryFn:async({signal})=>(await api.get('/wealth/history',{params,signal})).data,
    })
  },[client,person.id])
  const query=useDashboard(choice)
  const data=query.data
  const latest=(data?.today??localDate(person.timezone)).slice(0,7)
  const month=choice||latest
  const flow=data?.selected
  return <div className="db">
    <div className="db-heading"><div><h2>Welcome, {person.name.split(' ')[0]}</h2>
      <p>Monthly overview · {displayMonth(month)}</p></div>
      <MonthPicker month={month} latest={latest} set={v=>setSearch(v===latest?{}:{month:v},{replace:true})}/></div>
    {query.error&&<div role="alert" className="db-card">{message(query.error)} <button className="db-more" onClick={()=>query.refetch()}>Retry</button></div>}
    {!data||!flow?query.isLoading&&<div role="status" aria-label="Loading overview" className="db-skeleton"><i/><i/><i/></div>:<>
      {data.habits[0]?.due&&<Link className="db-start" to="/habits">Habit due · {data.habits[0].name} ↗</Link>}
      <section className="db-metrics">
        {[
          {name:'Income',icon:ArrowDownLeft,value:flow.income},
          {name:'Expenses',icon:ArrowUpRight,value:flow.expenses},
          {name:'Total savings',icon:PiggyBank,value:flow.savings},
          {name:'Savings rate',icon:Percent,value:flow.savingsRate},
        ].map(({name,icon:Icon,value},i)=><div key={name}>
          <span><i><Icon size={16}/></i>{name}</span>
          <strong>{i===3?value===null?'—':value+'%':money(value!,data.currency)}</strong>
          {i===3&&value===null&&<small>Requires income</small>}
        </div>)}
      </section>
      {!data.recent.length&&!data.activeHabits&&!data.activeGoals&&month===latest&&
        <Link className="db-start" to="/transactions"><CircleDollarSign size={19}/>Record this month’s income and expenses in Transactions ↗</Link>}
      <section className="db-grid">
        <CashFlow rows={data.cashFlow} currency={data.currency}/>
        <SpendingChart key={month} rows={data.spending} currency={data.currency}/>
      </section>
      <Activity data={data}/>
      <Current data={data}/>
    </>}
  </div>
}

