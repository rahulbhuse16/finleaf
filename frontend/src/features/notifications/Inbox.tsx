import { useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useUser } from '../../app/providers/AuthProvider'
import { api, message } from '../../services/api'
import { type Page, Pager, ReadError, useRead } from './shared'

type Notice={id:string;kind:string;title:string;message:string;createdAt:string;readAt:string|null}
export default function Inbox(){
  const user=useUser()!
  const client=useQueryClient()
  const [open,setOpen]=useState(false)
  const [page,set]=useState(0)
  const box=useRef<HTMLDivElement>(null)
  const count=useRead<{count:number}>('/notifications/unread-count',{},true,30000)
  const list=useRead<Page<Notice>>('/notifications',{page},open,30000)
  const read=useMutation({
    mutationFn:(id:string)=>api.patch(id?'/notifications/'+id+'/read':'/notifications/read-all'),
    onSuccess:()=>Promise.all(['/notifications','/notifications/unread-count'].map(path=>
      client.invalidateQueries({queryKey:['community',user.id,path]}))),
  })
  const unread=count.data?.count??0
  useEffect(()=>{
    const outside=(e:PointerEvent)=>{if(!box.current?.contains(e.target as Node))setOpen(false)}
    document.addEventListener('pointerdown',outside)
    return ()=>document.removeEventListener('pointerdown',outside)
  },[])
  function close(){setOpen(false);box.current?.querySelector('button')?.focus()}
  return <div ref={box} className="cm-bell" onKeyDown={e=>{if(e.key==='Escape')close()}}
    onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
    <button aria-expanded={open} aria-label={'Notifications, '+unread+' unread'} onClick={()=>{set(0);setOpen(!open)}}>
      <Bell size={20}/>{unread>0&&<b>{unread>99?'99+':unread}</b>}</button>
    {open&&<section className="cm-inbox" aria-label="Notifications">
      <div className="cm-line"><h2>Notifications</h2><button onClick={close} aria-label="Close notifications"><X size={18}/></button></div>
      <div className="cm-line"><Link to="/settings" onClick={close}>Preferences</Link>
        <button className="cm-link flex gap-1 items-center" disabled={!unread||read.isPending} onClick={()=>read.mutate('')}>
          <CheckCheck size={15}/>Mark all as read</button></div>
      {read.error&&<p role="alert">{message(read.error)}</p>}
      {list.error?<ReadError error={list.error} retry={list.refetch}/>:!list.data?<p>Loading…</p>:<>
        {!list.data.total&&<p className="py-5">No notifications yet.</p>}
        {list.data.items.map(n=><article className={'cm-notice '+(n.readAt?'':'fresh')} key={n.id}>
          <strong>{n.title}</strong><p>{n.message}</p>
          <div className="cm-line"><small>{new Date(n.createdAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:user.timezone})}</small>
            {!n.readAt&&<button className="cm-link" disabled={read.isPending} onClick={()=>read.mutate(n.id)}>Mark as read</button>}</div>
        </article>)}
        <Pager data={list.data} set={set}/>
      </>}
    </section>}
  </div>
}
