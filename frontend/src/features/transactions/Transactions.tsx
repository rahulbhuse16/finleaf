import { useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Download, FileText, Landmark, Pencil, Plus, Search, SlidersHorizontal, Tags, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { useUser } from '../../app/providers/AuthProvider'
import { message } from '../../services/api'
import { filters, useLedger, money, paramsOf, download, localDate, types, range,
  type Entry, type Account, type Category, type Page, type Summary, type Criteria } from './ledger'
import { AccountDialog, EntryDialog, DeleteDialog, Categories } from './Forms'
import { Activity, Metrics } from './Activity'
import Dialog from './Dialog'
import './ledger.css'

type Modal = { type: 'account'; item?: Account } | { type: 'entry'; item?: Entry } |
  { type: 'categories' | 'report' } | { type: 'remove'; item: Entry }

export default function Transactions() {
  const person = useUser()!
  const today = localDate(person.timezone)
  const month = today.slice(0,7)
  const requested = new URLSearchParams(useLocation().search).get('month') ?? ''
  const [criteria, set] = useState(() => filters(/^\d{4}-(0[1-9]|1[0-2])$/.test(requested) && requested <= month ? requested : month))
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [expanded, toggle] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [modal, open] = useState<Modal>()
  const close = () => open(undefined)
  const change = (patch: Partial<Criteria>) => { set(old => ({ ...old, ...patch })); setPage(0) }
  useEffect(() => {
    const id = setTimeout(() => { set(old => ({ ...old, search: search.trim() })); setPage(0) }, 300)
    return () => clearTimeout(id)
  }, [search])
  const params = paramsOf(criteria)
  const invalid = !!(criteria.to && criteria.from && criteria.to < criteria.from)
  const accounts = useLedger<Account[]>('/accounts')
  const categories = useLedger<Category[]>('/categories')
  const summary = useLedger<Summary>('/transactions/summary', params, !invalid)
  const list = useLedger<Page>('/transactions', { ...params, page, size: 10 }, !invalid)
  const entries = list.data
  useEffect(() => {
    if (entries && page > 0 && page >= entries.totalPages) setPage(Math.max(0,entries.totalPages - 1))
  }, [entries,page])
  const monthKey = criteria.from.slice(0,7)
  const fullMonth = monthKey && criteria.from === monthKey + '-01' && criteria.to === range(monthKey).to
  const active = accounts.data ?? []
  const groups = categories.data ?? []
  const failure = accounts.error || categories.error || summary.error || list.error
  const reset = () => { setSearch(''); change(filters(month)); toggle(false) }
  const exportCsv = async () => {
    setExporting(true)
    try { await download(criteria) } catch (e) { toast.error(message(e)) }
    finally { setExporting(false) }
  }
  return <div className="ledger-page">
    <div className="toolbar">
      <input aria-label="Reporting month" type="month" max={month} value={fullMonth ? monthKey : ''}
        onChange={e => change(e.target.value ? range(e.target.value) : { from: '', to: '' })} />
      <button className="quiet" disabled={!summary.data} onClick={() => open({ type: 'report' })}>
        <FileText size={16}/>Report</button>
      <button className="quiet" onClick={() => open({ type: 'categories' })}><Tags size={16}/>Categories</button>
      <button className="primary" disabled={!accounts.data || !categories.data} onClick={() =>
        open(active.length ? { type: 'entry' } : { type: 'account' })}><Plus size={18}/>
        {active.length ? 'Add transaction' : 'Add account'}</button>
    </div>
    {failure && <div role="alert" className="invalid">{message(failure)} <button onClick={() => location.reload()}>Retry</button></div>}
    {invalid && <p role="alert" className="invalid">Choose an end date on or after the start date.</p>}
    {summary.data && <Metrics summary={summary.data} />}
    {accounts.data && !active.length ? <section className="tile blank">
      <Landmark size={30} /><h2>Start with a bank or cash account</h2>
      <p>Enter your opening balance in {person.currency}. You can then record income, expenses and transfers.</p>
    </section> : <section className="balances">
      <div className="flex items-center justify-between mb-3"><h2>Current balances</h2>
        <button onClick={() => open({ type:'account' })}><Plus size={16} />Add account</button></div>
      <div className="account-strip">{active.map(account => {
        const Icon = account.kind === 'BANK' ? Landmark : Wallet
        return <button key={account.id} className="balance" title="Edit account"
          onClick={() => open({ type:'account',item: account })}><Icon size={19} />
          <div><span>{account.name}</span><strong>{money(account.balance,account.currency)}</strong>
            {/[1-9]/.test(account.reserved) && <small>{money(account.available,account.currency)} available</small>}</div>
          <Pencil size={14} className="ml-auto" /></button>
      })}</div>
    </section>}
    <section className="activity">
      <div className="activity-top">
        <h2>Activity</h2>
        <button className="quiet" disabled={exporting || !entries?.total} onClick={exportCsv}>
          <Download size={16} />{exporting ? 'Preparing…' : 'Export CSV'}</button>
      </div>
      <div className="controls">
        <div className="search"><Search size={17} /><input aria-label="Search transactions" type="search"
          maxLength={120} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search transactions" /></div>
        <select aria-label="Transaction type" value={criteria.kind}
          onChange={e => change({ kind: e.target.value, categoryId: '' })}>
          <option value="">All types</option>{Object.entries(types).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select aria-label="Sort transactions" value={criteria.sort} onChange={e => change({ sort: e.target.value })}>
          <option value="NEWEST">Newest first</option><option value="OLDEST">Oldest first</option>
          <option value="HIGHEST">Highest amount</option><option value="LOWEST">Lowest amount</option>
        </select>
        <button className="quiet" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
          <SlidersHorizontal size={16} />Filters{criteria.categoryId || criteria.accountId || !fullMonth ? ' •' : ''}</button>
      </div>
      {expanded && <div className="controls advanced">
        <label>From<input type="date" value={criteria.from} onChange={e => change({ from:e.target.value })} /></label>
        <label>To<input type="date" value={criteria.to} onChange={e => change({ to:e.target.value })} /></label>
        <label>Account<select value={criteria.accountId} onChange={e => change({ accountId:e.target.value })}>
          <option value="">All accounts</option>{active.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>Category<select value={criteria.categoryId} disabled={criteria.kind === 'TRANSFER'}
          onChange={e => change({ categoryId:e.target.value })}>
          <option value="">All categories</option>
          {groups.filter(c => !criteria.kind || c.kind === criteria.kind).map(c =>
            <option key={c.id} value={c.id}>{c.name}{c.archived ? ' (archived)' : ''}</option>)}</select></label>
        <button className="quiet" onClick={reset}>Reset</button>
      </div>}
      {list.isLoading && <div className="skeleton" role="status">Loading transactions…</div>}
      {entries && (entries.items.length ? <Activity data={entries} changePage={setPage}
        edit={item => open({ type:'entry',item })} remove={item => open({ type:'remove',item })}/> :
        <div className="blank"><h3>No matching transactions</h3>
          <p>{active.length ? 'Add an entry or change the date range and filters.' : 'Your entries will appear here.'}</p>
          {active.length > 0 && <button className="quiet mt-4" onClick={reset}>Reset filters</button>}</div>)}
    </section>
    {modal?.type === 'account' && <AccountDialog item={modal.item} close={close}/>}
    {modal?.type === 'entry' && <EntryDialog accounts={active} categories={groups} today={today} close={close}
      initialDate={criteria.to && criteria.to < today ? criteria.to : today} item={modal.item}/>}
    {modal?.type === 'remove' && <DeleteDialog item={modal.item} close={close}/>}
    {modal?.type === 'categories' && <Categories categories={groups} close={close}/>}
    {modal?.type === 'report' && summary.data && <Dialog title={fullMonth ? 'Monthly report' : 'Activity report'} close={close}>
      <p>{criteria.from || 'Start'} – {criteria.to || 'Latest'} · {summary.data.entries} matching {summary.data.entries === 1 ? 'entry' : 'entries'}</p>
      <Metrics summary={summary.data} />
      <h3>Category breakdown</h3>
      {summary.data.categories.map(group => <div key={group.kind + group.name} className="category-row">
        <span className="mr-auto break-all">{group.name}</span><strong className={group.kind === 'INCOME' ? 'in' : 'out'}>
          {group.kind === 'INCOME' ? '+' : '−'}{money(group.amount,summary.data!.currency)}</strong></div>)}
      <p className="mt-4">Transfers are excluded from cash flow. Savings rate requires income.</p>
      <button className="quiet mt-4" disabled={!entries?.total || exporting} onClick={exportCsv}><Download size={16} />Export entries</button>
    </Dialog>}
  </div>
}



