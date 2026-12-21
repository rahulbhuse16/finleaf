import { useQuery } from '@tanstack/react-query'
import { useUser } from '../../app/providers/AuthProvider'
import { api, message } from '../../services/api'
import './community.css'

export type Page<T>={items:T[];total:number;page:number;totalPages:number}
export type Ticket={id:string;kind:string;subject:string;message:string;status:string;createdAt:string;updatedAt:string;version:number}
export const statuses=['PENDING','IN_PROGRESS','RESOLVED']
export const human=(s:string)=>s.charAt(0)+s.slice(1).toLowerCase().replaceAll('_',' ')
export function useRead<T>(path:string,params:Record<string,string|number>={},enabled=true,interval=0){
  const user=useUser()!
  return useQuery({
    queryKey:['community',user.id,path,params],
    queryFn:async({signal})=>(await api.get<T>(path,{params,signal})).data,
    enabled,refetchInterval:interval||false,staleTime:10000,retry:false,
  })
}
export function Pager({data,set}:{data:Page<unknown>;set:(p:number)=>void}){
  if(data.totalPages<2&&!data.page)return null
  return <div className="cm-pager"><button disabled={data.page===0} onClick={()=>set(data.page-1)}>Previous</button>
    <span>{data.page+1} / {Math.max(1,data.totalPages)}</span>
    <button disabled={data.page+1>=data.totalPages} onClick={()=>set(data.page+1)}>Next</button></div>
}
export function ReadError({error,retry}:{error:unknown;retry:()=>void}){
  return <p role="alert">{message(error)} <button className="cm-link" onClick={retry}>Retry</button></p>
}
export function TicketRow({item,children}:{item:Ticket;children?:React.ReactNode}){
  const user=useUser()!
  return <article className="cm-ticket">
    <div className="cm-line"><small>{human(item.kind)} · {new Date(item.createdAt).toLocaleDateString('en-IN',{dateStyle:'medium',timeZone:user.timezone})}</small>
      <span className={'cm-state '+item.status}>{human(item.status)}</span></div>
    <h3>{item.subject}</h3><p>{item.message}</p>{children}
  </article>
}
