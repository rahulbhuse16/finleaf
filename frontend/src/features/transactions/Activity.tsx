import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Pencil, Trash2, ChevronLeft, ChevronRight } from 'lucide-react'
import { types, money, type Entry, type Page, type Summary } from './ledger'

export function Metrics({ summary }: { summary: Summary }) {
  const values = [
    ['Income', money(summary.income,summary.currency), 'in'],
    ['Expenses', money(summary.expenses,summary.currency), 'out'],
    ['Net cash flow', money(summary.netCashFlow,summary.currency), ''],
    ['Savings rate', summary.savingsRate == null ? '—' : summary.savingsRate + '%', ''],
  ]
  return <div className="metrics">{values.map(([label,value,color]) =>
    <div key={label}><span>{label}</span><strong className={color}>{value}</strong></div>)}</div>
}

export function Activity({ data, changePage, edit, remove }: {
  data: Page; changePage: (page: number) => void; edit: (item: Entry) => void; remove: (item: Entry) => void
}) {
  return <>
    <table className="entries">
      <thead><tr><th>Transaction</th><th>Account</th><th>Date</th><th>Amount</th><th aria-label="Actions" /></tr></thead>
      <tbody>{data.items.map(item => {
        const Icon = { INCOME: ArrowDownLeft, EXPENSE: ArrowUpRight, TRANSFER: ArrowLeftRight }[item.kind]
        const title = item.categoryName ?? 'Transfer'
        const sign = item.kind === 'INCOME' ? '+' : item.kind === 'EXPENSE' ? '−' : ''
        return <tr key={item.id}>
          <td><div className="flex items-center gap-3">
            <span className={'badge-icon ' + item.kind}><Icon size={18} /></span>
            <div className="min-w-0"><strong>{title}</strong>
              <small>{item.note || types[item.kind]}</small></div>
          </div></td>
          <td>{item.accountName}{item.destinationName && ' → ' + item.destinationName}</td>
          <td>{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(item.postedOn))}</td>
          <td className={item.kind === 'INCOME' ? 'in' : ''}>{sign}{money(item.amount,item.currency)}</td>
          <td><div className="flex justify-end">
            <button aria-label={'Edit ' + title} title="Edit transaction" onClick={() => edit(item)}><Pencil size={16} /></button>
            <button aria-label={'Delete ' + title} title="Delete transaction" onClick={() => remove(item)}><Trash2 size={16} /></button>
          </div></td>
        </tr>
      })}</tbody>
    </table>
    <div className="pagination flex items-center justify-between">
      <span>{data.total} {data.total === 1 ? 'entry' : 'entries'}</span>
      <div className="flex gap-3 items-center">
        <button aria-label="Previous page" disabled={!data.page} onClick={() => changePage(data.page - 1)}><ChevronLeft size={17}/></button>
        Page {data.page + 1} of {data.totalPages}
        <button aria-label="Next page" disabled={data.page + 1 >= data.totalPages} onClick={() => changePage(data.page + 1)}><ChevronRight size={17}/></button>
      </div>
    </div>
  </>
}
