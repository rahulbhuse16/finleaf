import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, message } from '../../services/api'
import { useUser } from '../../app/providers/AuthProvider'
import { human, Pager, type Page, ReadError, useRead, TicketRow, type Ticket, statuses } from '../notifications/shared'
import Reports from './Reports'

type Member={id:string;name:string;email:string;status:string;createdAt:string;lastLogin:string|null}
const date=(s:string)=>new Date(s).toLocaleDateString('en-IN',{dateStyle:'medium',timeZone:'UTC'})
function useChange(){
  const user=useUser()!
  const client=useQueryClient()
  return useMutation({
    mutationFn:({url,data}:{url:string;data:object})=>api.patch(url,data),
    onSuccess:()=>toast.success('Status updated'),
    onError:e=>toast.error(message(e)),
    onSettled:()=>client.invalidateQueries({queryKey:['community',user.id]}),
  })
}
function Access({member,close}:{member:Member;close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  const change=useChange()
  const active=member.status==='ACTIVE'
  const action=active?'Suspend':'Activate'
  useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[])
  return <dialog ref={ref} className="cm-dialog" aria-labelledby="access-title" onCancel={e=>{e.preventDefault();if(!change.isPending)close()}}>
    <h2 id="access-title">{action} {member.name}?</h2><p>{member.email}</p>
    <p>{active?'All sessions will end. This member will be unable to sign in until reactivated.':
      'This member will be able to sign in again. Previous sessions will remain closed.'}</p>
    <div className="cm-line"><button className="cm-button" disabled={change.isPending} onClick={close}>Cancel</button>
      <button className={'primary '+(active?'cm-danger':'')} disabled={change.isPending} onClick={()=>change.mutate({
        url:'/admin/users/'+member.id+'/status',data:{status:active?'SUSPENDED':'ACTIVE'},
      },{onSuccess:close})}>{action} account</button></div>
  </dialog>
}
function Members(){
  const [choice,choose]=useState<Member>()
  const [search,edit]=useState('')
  const [term,setTerm]=useState('')
  const [status,filter]=useState('')
  const [page,set]=useState(0)
  useEffect(()=>{const id=setTimeout(()=>{setTerm(search.trim());set(0)},300);return ()=>clearTimeout(id)},[search])
  const list=useRead<Page<Member>>('/admin/users',{page,search:term,...(status?{status}:{})})
  return <section className="tile">
    <div className="cm-line"><h3>Members {list.data&&'· '+list.data.total}</h3>
      <div className="cm-filters"><input aria-label="Search members" placeholder="Search name or email" maxLength={120} value={search} onChange={e=>edit(e.target.value)}/>
        <select aria-label="Account status" value={status} onChange={e=>{filter(e.target.value);set(0)}}>
          <option value="">All accounts</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option>
        </select></div></div>
    {list.error?<ReadError error={list.error} retry={list.refetch}/>:!list.data?<p>Loading members…</p>:<>
      {!list.data.items.length&&<p className="py-6">No matching members.</p>}
      {list.data.items.map(m=><article key={m.id} className="cm-member"><div><b>{m.name}</b><p>{m.email}</p></div>
        <div><small>Joined {date(m.createdAt)}</small><small>{m.lastLogin?'Last login '+date(m.lastLogin):'No later login'}</small></div>
        <span className={'cm-state '+m.status}>{human(m.status)}</span>
        <button className="cm-button" onClick={()=>choose(m)}>{m.status==='ACTIVE'?'Suspend':'Activate'}</button></article>)}
      <Pager data={list.data} set={set}/>
    </>}
    {choice&&<Access member={choice} close={()=>choose(undefined)}/>}
  </section>
}
function Queue(){
  const [kind,select]=useState('')
  const [status,filter]=useState('')
  const [page,set]=useState(0)
  const change=useChange()
  const list=useRead<Page<Ticket>>('/admin/feedback',{page,...(status?{status}:{}),...(kind?{kind}:{})},true,60000)
  return <section className="tile">
    <div className="cm-line"><h3>Requests {list.data&&'· '+list.data.total}</h3>
      <div className="cm-filters"><select aria-label="Request type" value={kind} onChange={e=>{select(e.target.value);set(0)}}>
        <option value="">All types</option><option value="FEEDBACK">Feedback</option><option value="COMPLAINT">Complaints</option></select>
        <select aria-label="Request status" value={status} onChange={e=>{filter(e.target.value);set(0)}}>
          <option value="">All statuses</option>{statuses.map(s=><option key={s} value={s}>{human(s)}</option>)}</select></div></div>
    {list.error?<ReadError error={list.error} retry={list.refetch}/>:!list.data?<p>Loading requests…</p>:<>
      {!list.data.items.length&&<p className="py-6">No matching requests.</p>}
      {list.data.items.map(t=><TicketRow key={t.id} item={t}><div className="cm-filters mt-4">
        {statuses.filter(s=>s!==t.status).map(s=><button key={s} disabled={change.isPending} className="cm-button"
          onClick={()=>change.mutate({url:'/admin/feedback/'+t.id+'/status',data:{version:t.version,status:s}})}>
          {s==='PENDING'?'Return to pending':s==='IN_PROGRESS'?'Start review':'Resolve'}</button>)}</div></TicketRow>)}
      <Pager data={list.data} set={set}/>
    </>}
  </section>
}
export default function Admin(){
  const [tab,set]=useState('Overview')
  return <div className="cm-admin"><div><h2>Platform activity</h2><p>Member usage, account access and support requests</p></div>
    <div className="cm-tabs">{['Overview','Members','Feedback'].map(s=>
      <button key={s} aria-pressed={tab===s} onClick={()=>set(s)}>{s}</button>)}</div>
    {tab==='Overview'?<Reports/>:tab==='Members'?<Members/>:<Queue/>}
  </div>
}
