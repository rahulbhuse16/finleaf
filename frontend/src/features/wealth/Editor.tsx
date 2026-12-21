import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useUser } from '../../app/providers/AuthProvider'
import { api, message } from '../../services/api'
import { money, useLedger } from '../transactions/ledger'
import { assets, liabilities, type Panel } from './model'

const schema=z.object({
  name:z.string().trim().min(1,'Enter a name.').max(100),
  category:z.string().min(1,'Choose a category.'),
  amount:z.string().trim().regex(/^\d{1,17}(\.\d{1,2})?$/,'Enter a nonnegative amount with up to two decimal places.'),
})
export default function Editor({panel,close}:{panel:Panel;close:(saved?:boolean)=>void}) {
  const {item,book,action}=panel
  const user=useUser()!
  const dialog=useRef<HTMLDialogElement>(null)
  const client=useQueryClient()
  const asset=book==='assets'
  const title=action==='History' || action==='Update value' ? action+' · '+item!.name : action+(asset?' asset':' liability')
  const path='/'+book+(item?'/'+item.id:'')
  const history=useLedger<{amount:string;recordedAt:string}[]>(path+'/valuations',{},action==='History')
  const {register,handleSubmit,formState:{errors}}=useForm({resolver:zodResolver(schema),
    defaultValues:{name:item?.name??'',category:item?.category??'',amount:action==='Update value'?'':item?.amount??''}})
  const refresh=()=>client.invalidateQueries({queryKey:['ledger',user.id]})
  const save=useMutation({
    mutationFn:async (data:z.infer<typeof schema>|undefined)=>{
      const version=item?.version
      if(action==='Archive') return api.delete(path,{params:{version}})
      if(action==='Update value') return api.post(path+'/valuations',{amount:data!.amount,version})
      return item?api.patch(path,{...data,version}):api.post(path,data)
    },
    onSuccess:async()=>{await refresh();close(true);toast.success('Wealth updated')},
    onError:()=>{void refresh()},
  })
  useEffect(()=>{const node=dialog.current!;node.showModal();return ()=>node.close()},[])
  return <dialog ref={dialog} className="goal-dialog" aria-labelledby="wealth-title"
    onCancel={e=>{e.preventDefault();if(!save.isPending)close()}}>
    <div className="goal-head"><h2 id="wealth-title">{title}</h2>
      <button className="goal-icon" aria-label="Close" disabled={save.isPending} onClick={()=>close()}><X size={20}/></button></div>
    {save.error && <p className="invalid mb-4" role="alert">{message(save.error)}</p>}
    {action==='History'?<>{history.isLoading?'Loading history…':history.error?message(history.error):
      history.data?.map((v,i)=><div className="w-row" key={i}>
        <span>{new Date(v.recordedAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'medium',timeZone:user.timezone})}</span>
        <strong>{money(v.amount,user.currency)}</strong></div>)}</>:action==='Archive'?<>
      <p>Remove {item!.name} from current totals permanently? Earlier snapshots and value history will remain available.</p>
      <div className="flex gap-5 justify-end mt-5"><button onClick={()=>close()} disabled={save.isPending}>Cancel</button>
        <button className="primary" disabled={save.isPending} onClick={()=>save.mutate(undefined)}>Archive</button></div></>:
      <form className="fields" onSubmit={handleSubmit(data=>save.mutate(data))}>
        {action==='Update value'?<p>Current value · {money(item!.amount,user.currency)}</p>:<>
          {asset && <p>Bank and cash balances are included automatically. Only enter holdings outside those balances.</p>}
          <label>Name<input {...register('name')} maxLength={100}/><span className="invalid">{errors.name?.message}</span></label>
          <label>Category<select {...register('category')}><option value="">Choose a category</option>
            {Object.entries(asset?assets:liabilities).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
            <span className="invalid">{errors.category?.message}</span></label></>}
        <label>{asset?'Current value':'Outstanding balance'} ({user.currency})
          <input inputMode="decimal" placeholder="0.00" {...register('amount')}/><span className="invalid">{errors.amount?.message}</span></label>
        <button className="primary" disabled={save.isPending}>{save.isPending?'Saving…':action==='Add'?title:'Save changes'}</button>
      </form>}
  </dialog>
}

