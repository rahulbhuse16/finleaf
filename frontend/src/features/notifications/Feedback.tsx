import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useUser } from '../../app/providers/AuthProvider'
import { api, message } from '../../services/api'
import { type Page, type Ticket, Pager, TicketRow, ReadError, useRead } from './shared'

const schema=z.object({
  kind:z.enum(['FEEDBACK','COMPLAINT']),
  subject:z.string().trim().min(1,'Enter a subject.').max(120),
  message:z.string().trim().min(1,'Describe your request.').max(2000),
})
export default function Feedback(){
  const user=useUser()!
  const client=useQueryClient()
  const [page,set]=useState(0)
  const [key,renew]=useState(()=>crypto.randomUUID())
  const list=useRead<Page<Ticket>>('/feedback/me',{page},true,60000)
  const {register,handleSubmit,reset,formState:{errors,isSubmitting}}=useForm({resolver:zodResolver(schema)})
  return <section className="tile cm-feedback xl:col-span-2">
    <form className="fields" onSubmit={handleSubmit(async values=>{
      try{
        await api.post('/feedback',values,{headers:{'Idempotency-Key':key}})
        renew(crypto.randomUUID());reset();set(0)
        void client.invalidateQueries({queryKey:['community',user.id,'/feedback/me']})
        toast.success('Request submitted')
      }catch(error){toast.error(message(error))}
    })}>
      <div><h2>Feedback and complaints</h2><p>Admins can read your message. Leave out passwords and private financial details.</p></div>
      <label>Request type<select {...register('kind')}><option value="FEEDBACK">Feedback</option><option value="COMPLAINT">Complaint</option></select></label>
      <label>Subject<input maxLength={120} {...register('subject')}/><span className="invalid">{errors.subject?.message}</span></label>
      <label>Message<textarea rows={4} maxLength={2000} {...register('message')}/><span className="invalid">{errors.message?.message}</span></label>
      <button className="primary" disabled={isSubmitting}>{isSubmitting?'Sending…':'Submit request'}</button>
    </form>
    <div><h2 className="text-xl">My requests</h2>
      {list.error?<ReadError error={list.error} retry={list.refetch}/>:!list.data?<p>Loading…</p>:<>
        {!list.data.total&&<p className="mt-3">Submitted requests and their status will appear here.</p>}
        {list.data.items.map(item=><TicketRow key={item.id} item={item}/>)}
        <Pager data={list.data} set={set}/>
      </>}
    </div>
  </section>
}
