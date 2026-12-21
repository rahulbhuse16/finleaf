import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { money } from '../transactions/ledger'
import { displayMonth, type Flow, type Spending } from './model'

const colors=['#00846b','#698de2','#e6a74c','#9572cc','#e07d70','#48adb0','#607d55','#345d83']
const compact=Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1})

export function CashFlow({rows,currency}:{rows:Flow[];currency:string}){
  const chart=rows.map(row=>({...row,inflow:Number(row.income),outflow:Number(row.expenses)}))
  return <article className="db-card">
    <div className="db-heading"><h3>Cash flow</h3><span>6 months · {currency}</span></div>
    <div className="db-legend"><i/>Income<i/>Expenses</div>
    {chart.some(row=>row.inflow||row.outflow)?<>
      <ResponsiveContainer width="100%" height={202}>
        <BarChart data={chart} barGap={3} margin={{top:12,right:0,bottom:0,left:0}}>
          <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#dfe8e5"/>
          <XAxis dataKey="month" tickFormatter={m=>displayMonth(m,true)} axisLine={false} tickLine={false} fontSize={11} interval={0}/>
          <YAxis width={43} tickFormatter={n=>compact.format(n)} axisLine={false} tickLine={false} fontSize={11}/>
          <Tooltip cursor={{fill:'#f0f7f5'}} content={({payload})=>{
            const p=payload?.[0]?.payload as Flow|undefined
            return p?<div className="db-tip"><b>{displayMonth(p.month)}</b><br/>Income · {money(p.income,currency)}
              <br/>Expenses · {money(p.expenses,currency)}</div>:null
          }}/>
          <Bar dataKey="inflow" name="Income" fill={colors[0]} maxBarSize={22} radius={[4,4,0,0]} isAnimationActive={false}/>
          <Bar dataKey="outflow" name="Expenses" fill={colors[2]} maxBarSize={22} radius={[4,4,0,0]} isAnimationActive={false}/>
        </BarChart>
      </ResponsiveContainer>
      <details><summary>Monthly amounts</summary><table><thead><tr><th>Month</th><th>Income</th><th>Expenses</th></tr></thead>
        <tbody>{rows.map(r=><tr key={r.month}><td>{r.month}</td><td>{money(r.income,currency)}</td>
          <td>{money(r.expenses,currency)}</td></tr>)}</tbody></table></details>
    </>:<p className="db-empty">Income and expenses will appear here once you record them.</p>}
  </article>
}

export function SpendingChart({rows,currency}:{rows:Spending[];currency:string}){
  const [expanded,toggle]=useState(false)
  const chart=rows.map(r=>({...r,value:Number(r.amount)}))
  return <article className="db-card">
    <div className="db-heading"><h3>Spending by category</h3></div>
    {!rows.length?<p className="db-empty">No expenses recorded for this month.</p>:<>
      <div className="db-ring">
        <PieChart width={144} height={144}>
          <Pie data={chart} innerRadius={48} outerRadius={68} paddingAngle={rows.length<20?1:0}
            dataKey="value" nameKey="name" isAnimationActive={false}>
            {rows.map((r,i)=><Cell key={r.name} fill={colors[i%colors.length]}/>)}
          </Pie>
          <Tooltip content={({payload})=>{
            const r=payload?.[0]?.payload
            return r?<div className="db-tip">{r.name}<br/>{money(r.amount,currency)}</div>:null
          }}/>
        </PieChart>
        <div className="db-slices">{(expanded?rows:rows.slice(0,4)).map((r,i)=>
          <div key={r.name}><i style={{background:colors[i%colors.length]}}/><span>{r.name}<small>{money(r.amount,currency)}</small></span>
            <b>{r.percent}%</b></div>)}</div>
      </div>
      {rows.length>4&&<button className="db-more" aria-expanded={expanded} onClick={()=>toggle(!expanded)}>
        {expanded?'Show less':'All '+rows.length+' categories'}</button>}
    </>}
  </article>
}
