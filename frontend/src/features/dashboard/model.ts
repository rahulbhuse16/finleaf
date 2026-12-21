import { useQuery } from '@tanstack/react-query'
import { useUser } from '../../app/providers/AuthProvider'
import { api } from '../../services/api'
import type { Entry } from '../transactions/ledger'

export type Flow = {month:string;income:string;expenses:string;savings:string;savingsRate:string|null}
export type Spending = {name:string;amount:string;percent:string}
export type Summary = {
  currency:string; today:string; selected:Flow; cashFlow:Flow[]; spending:Spending[]; recent:Entry[]
  balances:{availableCash:string; reserved:string; investments:string; netWorth:string}
  wealthChange:string|null; activeHabits:number; completedHabits:number; activeGoals:number
  habits:{id:string; name:string; frequency:'DAILY'|'WEEKLY'|'MONTHLY'; completed:boolean; due:boolean; streak:number}[]
  calendar:{date:string; completed:number; eligible:number}[]
  goals:{id:string; name:string; saved:string; targetAmount:string; percent:string; targetDate:string; overdue:boolean}[]
  insights:{topic:'transactions'|'goals'|'habits'|'wealth'; text:string}[]
}

export function useDashboard(month:string) {
  const person=useUser()!
  const path='/dashboard/summary'
  return useQuery({
    queryKey:['ledger',person.id,path,month,person.timezone,person.monthlyTarget],
    queryFn:async({signal})=>(await api.get<Summary>(path,{signal,params:{month:month||undefined}})).data,
    refetchInterval:60000,retry:1,
  })
}

export function displayMonth(month:string,short=false){
  return new Date(month+'-01T00:00:00Z').toLocaleDateString('en-IN',{
    month:short?'short':'long',year:short?undefined:'numeric',timeZone:'UTC',
  })
}
