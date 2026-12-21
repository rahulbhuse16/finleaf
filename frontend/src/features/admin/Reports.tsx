import { Download, Users, Activity, UserPlus, MessageSquare } from 'lucide-react'
import { BarChart, ResponsiveContainer, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { ReadError, useRead } from '../notifications/shared'

type Metrics={registered:number;active:number;suspended:number;activeHabits:number;habitRate:string|null
  completedGoals:number;goals:number;goalRate:string|null;pendingFeedback:number;dailyActive:number}
type Usage={month:string;registrations:number;monthlyActive:number;transactions:number;registered:number;engagement:string|null}
const percent=(value:string|null)=>value===null?'—':value+'%'
function download(rows:Usage[]){
  const csv=['Month,Registered members,New registrations,Active members,Engagement percent,Ledger submissions',
    ...rows.map(r=>[r.month,r.registered,r.registrations,r.monthlyActive,r.engagement,r.transactions].join(','))].join('\r\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
  a.download='finleaf-usage-'+rows[rows.length-1].month+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export default function Reports(){
  const metrics=useRead<Metrics>('/admin/dashboard',{},true,60000)
  const series=useRead<Usage[]>('/admin/analytics',{},true,60000)
  if(metrics.error)return <ReadError error={metrics.error} retry={metrics.refetch}/>
  if(series.error)return <ReadError error={series.error} retry={series.refetch}/>
  if(!metrics.data||!series.data)return <p role="status">Loading platform activity…</p>
  const d=metrics.data,rows=series.data,current=rows[rows.length-1]
  return <>
    <div className="cm-kpis">{[
      {icon:Users,title:'Registered members',value:d.registered,note:d.active+' active accounts · '+d.suspended+' suspended'},
      {icon:Activity,title:'Monthly active',value:current.monthlyActive,note:d.dailyActive+' active today'},
      {icon:UserPlus,title:'New this month',value:current.registrations,note:percent(current.engagement)+' engagement'},
      {icon:MessageSquare,title:'Open requests',value:d.pendingFeedback,note:'Pending or in progress'},
    ].map(({icon:Icon,title,value,note})=><article key={title}><span className="flex items-center gap-2"><Icon size={17}/>{title}</span>
      <strong>{value}</strong><small>{note}</small></article>)}</div>
    <div className="cm-split"><article className="tile">
      <h3>Member activity</h3><p>Distinct members recording actions each month · UTC</p>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={rows} margin={{top:18,right:0,left:0,bottom:0}}>
          <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#e1e9e6"/>
          <XAxis dataKey="month" tickFormatter={v=>new Date(v+'-01T00:00:00Z').toLocaleString('en',{month:'short',timeZone:'UTC'})}
            axisLine={false} tickLine={false} fontSize={12}/>
          <YAxis width={36} allowDecimals={false} fontSize={12} axisLine={false} tickLine={false}/>
          <Tooltip cursor={{fill:'#f3f9f5'}}/><Bar dataKey="monthlyActive" name="Active members" fill="#00775d" maxBarSize={38}
            radius={[5,5,0,0]} isAnimationActive={false}/>
        </BarChart>
      </ResponsiveContainer>
    </article><article className="tile cm-rates"><h3>Habit and goal progress</h3>
      <div><div className="cm-line"><b>Habit completion</b><b>{percent(d.habitRate)}</b></div>
        <progress aria-label="Habit completion" max={100} value={Number(d.habitRate)}/><p>{d.activeHabits} active habits</p></div>
      <div><div className="cm-line"><b>Average goal funding</b><b>{percent(d.goalRate)}</b></div>
        <progress aria-label="Average funding" max={100} value={Number(d.goalRate)}/><p>{d.completedGoals} of {d.goals} goals reached</p></div>
      <p>Each habit and goal counts equally. Archived records are excluded.</p>
    </article></div>
    <article className="tile"><div className="cm-line"><h3>Usage report</h3>
      <button className="cm-button" onClick={()=>download(rows)}><Download size={16}/>Export CSV</button></div>
      <div className="cm-scroll"><table><thead><tr><th>Month</th><th>Registered</th><th>New</th><th>Active</th><th>Engagement</th><th>Transactions</th></tr></thead>
        <tbody>{[...rows].reverse().map(r=><tr key={r.month}><td>{r.month}</td><td>{r.registered}</td><td>{r.registrations}</td>
          <td>{r.monthlyActive}</td><td>{percent(r.engagement)}</td><td>{r.transactions}</td></tr>)}</tbody></table></div>
      <p>UTC calendar periods. Activity excludes registration, sign-in and automated requests. Transactions count submissions, including later deletions.</p>
    </article>
  </>
}
