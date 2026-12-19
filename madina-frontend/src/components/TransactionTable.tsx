import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight, Copy, Search } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { formatDate } from '../utils/dates'
import { formatNumber } from '../utils/finance'
import type { Language, Payment, Transaction } from '../types'
import { Dialog } from './Controls'

const columns: (keyof Transaction)[] = ['date','memo','amount_zec','rate_kzt','amount_kzt']
const size = 8

function display(payment: Payment, column: keyof Transaction, language: Language) {
  if (column === 'date') return formatDate(payment.date, language)
  if (column === 'memo') return payment.memo || '—'
  return formatNumber(payment[column], language, column === 'amount_zec' ? 'zec' : column === 'rate_kzt' ? 'rate' : 'kzt')
}

function Details({ payment, close }: { payment: Payment; close: () => void }) {
  const { t, language } = useApp()
  const [feedback, setFeedback] = useState<'copied' | 'copyError' | null>(null)
  const values = columns.map(col => [t(col), display(payment,col,language)])
  async function copy() {
    try {
      await navigator.clipboard.writeText(values.map(([name,value]) => name + ' — ' + value).join('\n'))
      setFeedback('copied')
    } catch { setFeedback('copyError') }
  }
  return <Dialog title={t('detail')} onClose={close} side>
    <dl className="details">{values.map(([name,value]) => <div key={name}><dt>{name}</dt><dd className="mono">{value}</dd></div>)}</dl>
    {(payment.rate_kzt == null || payment.amount_kzt == null) && <p className="note">{t('missing')}</p>}
    <button onClick={copy} className="btn ink-btn w-full mt-6">{feedback === 'copied'
      ? <><Check size={17}/>{t('copied')}</> : <><Copy size={17}/>{t('copy')}</>}</button>
    {feedback === 'copyError' && <p role="alert" className="error">{t(feedback)}</p>}
  </Dialog>
}

interface TableProps {
  payments: Payment[]
  interactive?: boolean
}

export function TransactionTable({ payments, interactive = false }: TableProps) {
  const { t, language } = useApp()
  const [selected, select] = useState<Payment>()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [key, setKey] = useState<keyof Transaction>('date')
  const [asc, setAsc] = useState(false)
  const results = useMemo(() => {
    if (!interactive) return payments
    const search = query.trim().toLocaleLowerCase(language)
    return payments.filter(row => row.memo.toLocaleLowerCase(language).includes(search)).sort((a,b) => {
      const left = a[key], right = b[key]
      if (left == null || right == null) return Number(left == null) - Number(right == null)
      const value = typeof left === 'number' && typeof right === 'number'
        ? left - right : String(left).localeCompare(String(right), language, { numeric: true })
      return asc ? value : -value
    })
  }, [asc, interactive, key, language, payments, query])
  const rows = interactive ? results.slice(page*size,page*size + size) : results

  function sort(field: keyof Transaction) {
    setAsc(field === key ? !asc : true)
    setKey(field)
    setPage(0)
  }
  const Direction = asc ? ArrowUp : ArrowDown
  return <>
    {interactive && <div className="table-tools">
      <label className="search"><Search size={17}/><input type="search" aria-label={t('search')} placeholder={t('search')}
        value={query} onChange={e => { setQuery(e.target.value); setPage(0) }}/></label>
      <div className="mobile-sort">
        <select aria-label={t('sort')} value={key} onChange={e => sort(e.target.value as keyof Transaction)}>
          {columns.map(col => <option key={col} value={col}>{t(col)}</option>)}
        </select>
        <button className="icon-btn" aria-label={t('direction')} onClick={() => sort(key)}><Direction size={16}/></button>
      </div>
    </div>}
    {rows.length ? <table className="payments">
      <thead><tr>{columns.map(col => <th key={col} aria-sort={interactive && key === col ? (asc ? 'ascending' : 'descending') : undefined}>
        {interactive ? <button onClick={() => sort(col)}>{t(col)}{key === col ? <Direction size={13}/> : <ArrowUpDown size={12}/>}</button> : t(col)}
      </th>)}</tr></thead>
      <tbody>{rows.map((payment,i) => <tr key={payment.id} onClick={() => select(payment)} style={{ animationDelay: Math.min(i,6)*22 + 'ms' }}>
        {columns.map(col => <td key={col} className={col + (['memo','date'].includes(col) ? '' : ' mono')} data-label={t(col)}>
          {col === 'memo' ? <button aria-label={t('detail') + ' · ' + (payment.memo || formatDate(payment.date,language))}
            onClick={e => { e.stopPropagation(); select(payment) }}>{payment.memo || '—'}</button> : display(payment,col,language)}
        </td>)}
      </tr>)}</tbody>
    </table> : <p className="empty">{t(payments.length ? 'noResults' : 'empty')}</p>}
    {interactive && results.length > size && <div className="pagination">
      <span className="mono">{page*size+1}–{page*size+rows.length} / {results.length}</span>
      <button className="icon-btn" aria-label={t('previous')} disabled={page === 0} onClick={() => setPage(page-1)}><ChevronLeft size={17}/></button>
      <button className="icon-btn" aria-label={t('next')} disabled={(page+1)*size >= results.length} onClick={() => setPage(page+1)}><ChevronRight size={17}/></button>
    </div>}
    {selected && <Details payment={selected} close={() => select(undefined)}/>}
  </>
}
