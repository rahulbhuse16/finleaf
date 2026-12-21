import { useState } from 'react'
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from 'recharts'
import { money, useLedger } from '../transactions/ledger'
import { message } from '../../services/api'
import { labels, type Point, type Summary } from './model'

const palette=['#008268','#6595df','#efab49','#9976cc','#dc7068','#4ebaba','#81996b','#486483']
const periods={DAILY:'30 days',MONTHLY:'12 months',YEARLY:'10 years'}
const groups={assets:'Assets',investments:'Investments',liabilities:'Liabilities'}
export function Trend({currency}:{currency:string}){
  const [period,setPeriod]=useState<keyof typeof periods>('MONTHLY')
  const query=useLedger<Point[]>('/wealth/history',{period})
  const points=(query.data??[]).map(p=>({...p,value:Number(p.netWorth)}))
  const label=(day:string)=>new Date(day).toLocaleDateString('en-IN',{timeZone:'UTC',...(
    period==='DAILY'?{month:'short',day:'numeric'}:period==='MONTHLY'?{month:'short',year:'numeric'}:{year:'numeric'})})
  return <article className="w-box">
    <div className="w-head"><h2>Net worth trend</h2><select aria-label="Trend period" value={period}
      onChange={e=>setPeriod(e.target.value as keyof typeof periods)}>
      {Object.entries(periods).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
    {query.error?<p role="alert">{message(query.error)}</p>:points.length===0?
      <p className="w-empty">{query.isLoading?'Loading…':'Add an account, asset or liability to start tracking.'}</p>:
      <><ResponsiveContainer width="100%" height={210}>
        <AreaChart data={points} margin={{top:20,right:20,left:0,bottom:0}}>
          <defs><linearGradient id="worthFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#00a780" stopOpacity={0.28}/><stop offset="100%" stopColor="#00a780" stopOpacity={0.02}/>
          </linearGradient></defs>
          <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#dfe9e6"/>
          <XAxis dataKey="day" tickFormatter={label} tickLine={false} axisLine={false} minTickGap={20} fontSize={11}/>
          <YAxis width={61} tickLine={false} axisLine={false} fontSize={11} domain={([min,max]:readonly number[])=>{const pad=Math.max(0.02,Math.abs(max)*0.1);return min===max?[min-pad,max+pad]:[min,max]}}
            ticks={points.length && points.every(p=>p.value===points[0].value)?[points[0].value]:undefined}
            tickFormatter={n=>Intl.NumberFormat('en',{notation:'compact',maximumSignificantDigits:5}).format(n)}/>
          <Tooltip content={({active,payload})=>{
            const p=payload?.[0]?.payload as Point|undefined
            return active&&p?<div className="w-tip">{p.day}<br/><b>{money(p.netWorth,currency)}</b></div>:null
          }}/>
          <Area dataKey="value" stroke="#00775d" strokeWidth={2.5} fill="url(#worthFill)" dot={{r:4,fill:'#00775d'}} isAnimationActive={false}/>
        </AreaChart></ResponsiveContainer>
        <p>{points.length===1?'One recorded period so far. More points appear as time passes.':'Last recorded value in each period. Missing periods have no snapshot.'}</p>
        <details><summary>View snapshot values</summary>{points.map(p=><div key={p.day} className="w-row">
          <span>{p.day}</span><b>{money(p.netWorth,currency)}</b></div>)}</details></>}
  </article>
}

export function Allocation({data}:{data:Summary}){
  const [group,setGroup]=useState<keyof typeof groups>('assets')
  const rows=data.allocation[group].map(s=>({...s,name:labels[s.category],value:Number(s.amount)}))
  return <article className="w-box">
    <div className="w-head"><h2>Allocation</h2><select aria-label="Allocation type" value={group}
      onChange={e=>setGroup(e.target.value as keyof typeof groups)}>
      {Object.entries(groups).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></div>
    {!rows.length?<p className="w-empty">No positive balances in this group yet.</p>:
      <div className="w-pie"><PieChart width={144} height={144}>
        <Pie data={rows} dataKey="value" innerRadius={46} outerRadius={68} paddingAngle={2} isAnimationActive={false}>
          {rows.map((s,i)=><Cell key={s.category} fill={palette[i]}/>)}</Pie>
        <Tooltip content={({payload})=>{
          const row=payload?.[0]?.payload
          return row?<div className="w-tip">{row.name} · {row.percent}%</div>:null
        }}/>
      </PieChart><div>{rows.map((s,i)=><div className="w-key" key={s.category}>
        <i style={{background:palette[i]}}/><span>{s.name}<small>{money(s.amount,data.currency)}</small></span>
        <b>{s.percent}%</b></div>)}</div></div>}
  </article>
}


