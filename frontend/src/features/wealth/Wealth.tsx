import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Archive, History, Pencil, Plus, TrendingUp, Landmark, CreditCard, Wallet } from 'lucide-react'
import { money, useLedger } from '../transactions/ledger'
import { message } from '../../services/api'
import { labels, type Book, type Item, type Summary, type Panel } from './model'
import { Allocation, Trend } from './Charts'
import Editor from './Editor'
import '../goals/goals.css'
import './wealth.css'

export default function Wealth(){
  const [book,setBook]=useState<Book>('assets')
  const [archived,setArchived]=useState(false)
  const [panel,open]=useState<Panel>()
  const summary=useLedger<Summary>('/wealth/summary')
  const list=useLedger<Item[]>('/'+book,{archived:String(archived)})
  const data=summary.data
  if(summary.error)return <p role="alert">{message(summary.error)} <button onClick={()=>summary.refetch()}>Retry</button></p>
  if(!data)return <p role="status">Loading wealth…</p>
  const cash=(s:string)=>money(s,data.currency)
  const asset=book==='assets'
  const accounts=asset&&!archived?data.accounts:[]
  const actions=(item:Item,action:Panel['action'])=>()=>open({book,item,action})
  return <div className="wealth">
    <div className="w-head"><div><h2>Wealth overview</h2><p>Balances as of {data.current.day}</p></div>
      <div className="flex gap-2 flex-wrap">
        <button className="w-secondary" onClick={()=>open({book:'liabilities',action:'Add'})}><Plus size={16}/> Add liability</button>
        <button className="primary flex items-center gap-1" onClick={()=>open({book:'assets',action:'Add'})}><Plus size={16}/> Add asset</button>
      </div></div>
    <section className="w-kpis">
      <article><span><Wallet size={18}/> Net worth</span><strong>{cash(data.current.netWorth)}</strong>
        <small>{data.growth===null?'Monthly change available next month':
          cash(data.growth)+(data.growthPercent===null?'':' ('+data.growthPercent+'%)')+' since '+data.previous?.day}</small></article>
      <article><span><Landmark size={18}/> Total assets</span><strong>{cash(data.current.totalAssets)}</strong><small>Includes bank and cash accounts</small></article>
      <article><span><CreditCard size={18}/> Total liabilities</span><strong>{cash(data.current.totalLiabilities)}</strong><small>Outstanding balances</small></article>
    </section>
    <section className="w-charts"><Trend currency={data.currency}/><Allocation data={data}/></section>
    <section className="w-box">
      <div className="w-head"><div className="flex gap-4">{(['assets','liabilities'] as const).map(k=>
        <button key={k} className="w-tab" aria-pressed={book===k} onClick={()=>setBook(k)}>{k==='assets'?'Assets':'Liabilities'}</button>)}</div>
        <label><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)}/> Archived only</label></div>
      {accounts.map(a=><div className="w-row" key={a.id}><span>{a.name}<small>{labels[a.category]}</small></span>
        <b>{cash(a.amount)}</b><Link to="/transactions">Transactions ↗</Link></div>)}
      {list.error?<p role="alert">{message(list.error)} <button onClick={()=>list.refetch()}>Retry</button></p>:list.isLoading?<p>Loading…</p>:
        !list.data?.length&&!accounts.length?<p className="py-6">No {archived?'archived ':''}{book} yet.</p>:
        list.data?.map(item=><div className="w-row" key={item.id}>
          <span>{item.name}<small>{labels[item.category]}</small></span><b>{cash(item.amount)}</b>
          <div className="flex flex-wrap items-center">
            {asset&&!archived&&<button onClick={actions(item,'Update value')} className="w-update"><TrendingUp size={15}/> Update value</button>}
            <button className="goal-icon" title="History" aria-label={'History for '+item.name} onClick={actions(item,'History')}><History size={17}/></button>
            {!archived&&<>
              <button className="goal-icon" title="Edit" aria-label={'Edit '+item.name} onClick={actions(item,'Edit')}><Pencil size={16}/></button>
              <button className="goal-icon" title="Archive" aria-label={'Archive '+item.name} onClick={actions(item,'Archive')}><Archive size={16}/></button>
            </>}
          </div>
        </div>)}
      {asset&&!archived&&<Link className="inline-block mt-4" to="/transactions">Manage bank and cash accounts ↗</Link>}
    </section>
    {panel&&<Editor panel={panel} close={saved=>{if(saved){setBook(panel.book);setArchived(false)}open(undefined)}}/>}
  </div>
}

