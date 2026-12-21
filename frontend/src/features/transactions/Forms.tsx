import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Pencil, Trash2 } from 'lucide-react'
import { api, message } from '../../services/api'
import { useUser } from '../../app/providers/AuthProvider'
import { types, money, type Account, type Entry, type Category } from './ledger'
import Dialog from './Dialog'

type Props = { accounts: Account[]; categories: Category[]; close: () => void }
const decimal = z.string().trim().regex(/^\d{1,17}(\.\d{1,2})?$/, 'Enter up to 17 digits and two decimal places.')
const name = z.string().trim().min(1, 'Enter a name.').max(60)
const accountSchema = z.object({ name, kind: z.enum(['BANK','CASH']), openingBalance: decimal })
const entrySchema = z.object({
  kind: z.enum(['INCOME','EXPENSE','TRANSFER']),
  amount: decimal.refine(s => /[1-9]/.test(s), 'Enter an amount above zero.'),
  accountId: z.string().min(1, 'Select an account.'), categoryId: z.string(), destinationId: z.string(),
  postedOn: z.iso.date('Choose a valid date.'), note: z.string().trim().max(240),
}).superRefine((e, ctx) => {
  if (e.kind === 'TRANSFER') {
    if (!e.destinationId || e.destinationId === e.accountId)
      ctx.addIssue({ code: 'custom', path: ['destinationId'], message: 'Choose a different destination.' })
  } else if (!e.categoryId) ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'Choose a category.' })
})

function useSave(close: () => void) {
  const client = useQueryClient()
  const person = useUser()!
  return useMutation({
    mutationFn: (task: () => Promise<unknown>) => task(),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['ledger', person.id] })
      await client.invalidateQueries({ queryKey: ['habits', person.id] })
      toast.success('Changes saved')
      close()
    },
    onError: (e) => {
      if (!document.querySelector("dialog[open]")) toast.error(message(e))
      void client.invalidateQueries({ queryKey: ['ledger', person.id] })
    },
  })
}
function Actions({ pending, close, title }: { pending: boolean; close: () => void; title: string }) {
  return <div className="flex justify-end gap-3 items-center">
    <button type="button" className="quiet" disabled={pending} onClick={close}>Cancel</button>
    <button className="primary" disabled={pending}>{pending ? 'Saving…' : title}</button>
  </div>
}

export function AccountDialog({ item, close }: { item?: Account; close: () => void }) {
  const person = useUser()!
  const save = useSave(close)
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof accountSchema>>({
    resolver: zodResolver(accountSchema),
    defaultValues: item ?? { name: '', kind: 'BANK', openingBalance: '0' },
  })
  return <Dialog title={item ? 'Edit account' : 'Add account'} close={save.isPending ? () => {} : close} error={save.error}>
    <form className="fields" onSubmit={handleSubmit(values => save.mutate(() => item
      ? api.patch('/accounts/' + item.id, { ...values, version: item.version })
      : api.post('/accounts', values)))}>
      <label>Account name<input {...register('name')} maxLength={60} placeholder="e.g. Salary account" />
        <span className="invalid">{errors.name?.message}</span></label>
      <label>Account type<select {...register('kind')}><option value="BANK">Bank savings</option>
        <option value="CASH">Cash</option></select></label>
      <label>Opening balance ({person.currency})<input inputMode="decimal" {...register('openingBalance')} />
        <span className="invalid">{errors.openingBalance?.message}</span></label>
      <p>Use the balance before the first entry. {item ? 'Changes affect every past closing balance.' :
        'Creating an account locks your profile currency to ' + person.currency + '.'}</p>
      <Actions pending={save.isPending} close={close} title={item ? 'Save account' : 'Add account'} />
    </form>
  </Dialog>
}

export function EntryDialog({ item, today, accounts, categories, close, initialDate }:
    Props & { item?: Entry; today: string; initialDate: string }) {
  const [key] = useState(() => crypto.randomUUID())
  const save = useSave(close)
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(entrySchema),
    defaultValues: { kind: item?.kind ?? 'EXPENSE', accountId: item?.accountId ?? accounts[0]?.id,
      categoryId: item?.categoryId ?? '', destinationId: item?.destinationId ?? '', postedOn: item?.postedOn ?? initialDate,
      amount: item?.amount ?? '', note: item?.note ?? '' },
  })
  const kind = watch('kind')
  const account = watch('accountId')
  const transfer = kind === 'TRANSFER'
  return <Dialog title={item ? 'Edit transaction' : 'Add transaction'} close={save.isPending ? () => {} : close} error={save.error}>
    <form className="fields" onSubmit={handleSubmit(values => {
      const body = { ...values, categoryId: transfer ? null : values.categoryId,
        destinationId: transfer ? values.destinationId : null }
      save.mutate(() => item ? api.patch('/transactions/' + item.id, { ...body, version: item.version }) :
        api.post('/transactions', body, { headers: { 'Idempotency-Key': key } }))
    })}>
      <div className="switches">
        {(['EXPENSE','INCOME','TRANSFER'] as const).map(type =>
          <button key={type} type="button" aria-pressed={type === kind} onClick={() => {
            if (kind !== type) { setValue('kind', type); setValue('categoryId', ''); setValue('destinationId', '') }
          }}>{types[type]}</button>)}
      </div>
      <div className="pair">
        <label>Amount ({accounts[0]?.currency})<input {...register('amount')} inputMode="decimal" placeholder="0.00" />
          <span className="invalid">{errors.amount?.message}</span></label>
        <label>Date<input {...register('postedOn')} type="date" max={today} />
          <span className="invalid">{errors.postedOn?.message}</span></label>
      </div>
      <label>{transfer ? 'From account' : 'Account'}<select {...register('accountId')}>
        {accounts.map(a => <option key={a.id} value={a.id}>{a.name} · {money(a.available,a.currency)} available</option>)}
      </select><span className="invalid">{errors.accountId?.message}</span></label>
      {transfer ? <label>To account<select {...register('destinationId')}>
        <option value="">Select destination</option>
        {accounts.filter(a => a.id !== account).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select><span className="invalid">{accounts.length < 2 ? 'Add another account before transferring.' : errors.destinationId?.message}</span></label> :
      <label>Category<select {...register('categoryId')}>
        <option value="">Select category</option>
        {categories.filter(c => c.kind === kind && (!c.archived || c.id === item?.categoryId)).map(c =>
          <option key={c.id} value={c.id}>{c.name}{c.archived ? ' (archived)' : ''}</option>)}
      </select><span className="invalid">{errors.categoryId?.message}</span></label>}
      <label>Note (optional)<input {...register('note')} maxLength={240} placeholder="Add a short description" /></label>
      <Actions pending={save.isPending} close={close} title={item ? 'Save changes' : 'Add transaction'} />
    </form>
  </Dialog>
}

export function DeleteDialog({ item, close }: { item: Entry; close: () => void }) {
  const save = useSave(close)
  return <Dialog title="Delete transaction?" close={close} error={save.error}>
    <p className="mb-6">Remove the {money(item.amount,item.currency)} {types[item.kind].toLowerCase()} on {item.postedOn}?
      This changes account balances and reports. You can’t undo it here.</p>
    <div className="flex gap-3 justify-end">
      <button className="quiet" onClick={close}>Cancel</button>
      <button className="danger" disabled={save.isPending} onClick={() =>
        save.mutate(() => api.delete('/transactions/' + item.id, { params: { version: item.version } }))}>Delete</button>
    </div>
  </Dialog>
}

export function Categories({ categories, close }: Pick<Props,'categories'|'close'>) {
  const [kind, setKind] = useState<Category['kind']>('EXPENSE')
  const [editing, edit] = useState<Category>()
  const [removing, remove] = useState<Category>()
  const [value, setValue] = useState('')
  const save = useSave(() => { setValue(''); edit(undefined); remove(undefined) })
  return <Dialog title="Manage categories" close={close} error={save.error}>
    <div className="switches mb-5">
      {(['EXPENSE','INCOME'] as const).map(k => <button key={k} aria-pressed={k === kind}
        onClick={() => { setKind(k); edit(undefined); remove(undefined); setValue('') }}>{types[k]}</button>)}
    </div>
    {removing ? <div>
      <p>Archive “{removing.name}”? Existing transactions keep this category.</p>
      <div className="flex gap-3 mt-4 justify-end">
        <button className="quiet" onClick={() => remove(undefined)}>Cancel</button>
        <button className="danger" disabled={save.isPending} onClick={() => save.mutate(() =>
          api.delete('/categories/' + removing.id, { params: { version: removing.version } }))}>Archive</button>
      </div>
    </div> : <>
      <form className="fields" onSubmit={event => {
        event.preventDefault()
        const body = { name: value.trim(), kind }
        save.mutate(() => editing ? api.patch('/categories/' + editing.id, { ...body, version: editing.version }) :
          api.post('/categories', body))
      }}>
        <label>{editing ? 'Rename category' : 'New category'}
          <input value={value} onChange={e => setValue(e.target.value)} maxLength={60} placeholder="Category name" required /></label>
        <div className="flex justify-end gap-3">
          {editing && <button type="button" onClick={() => { edit(undefined); setValue('') }}>Cancel</button>}
          <button className="primary" disabled={!value.trim() || save.isPending}>{editing ? 'Rename' : 'Add category'}</button>
        </div>
      </form>
      <div className="mt-4">{categories.filter(c => c.kind === kind && !c.archived).map(c =>
        <div key={c.id} className="category-row">
          <span className="mr-auto break-all">{c.name}</span>
          <button aria-label={'Rename ' + c.name} onClick={() => { edit(c); setValue(c.name) }}><Pencil size={16} /></button>
          <button aria-label={'Archive ' + c.name} onClick={() => remove(c)}><Trash2 size={16} /></button>
        </div>)}</div>
    </>}
  </Dialog>
}


