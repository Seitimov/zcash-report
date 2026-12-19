import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { Dialog } from '../components/Controls'
import { orders } from '../data/orders'
import { reconcile, type Match } from '../utils/reconcile'
import { formatNumber } from '../utils/finance'
import { formatDate } from '../utils/dates'
import type { Payment } from '../types'

function Review({ match, close }: { match: Match; close: () => void }) {
  const { t, language, assignments, setAssignments, notify } = useApp()
  const [draft, setDraft] = useState(assignments)
  return <Dialog title={t('manual')} onClose={close}>
    {match.payments.map(payment => <label key={payment.id} className="review-line">
      <strong>{payment.memo || '—'}</strong>
      <span>{formatDate(payment.date,language)} · {formatNumber(payment.amount_zec,language,'zec')} ZEC</span>
      <select value={draft[payment.id] ?? 'auto'} onChange={e => {
        setDraft({ ...draft, [payment.id]: e.target.value === 'auto' ? undefined : e.target.value })
      }}>
        <option value="auto">{t('auto')}</option><option value="">{t('unmatched')}</option>
        {orders.map(order => <option key={order.number} value={order.number}>
          {t('order')} #{order.number} · {formatNumber(order.expected,language,'zec')} ZEC
        </option>)}
      </select>
    </label>)}
    <button className="btn gold-btn w-full" onClick={() => { setAssignments(draft); notify('saved'); close() }}>{t('save')}</button>
  </Dialog>
}

export function Reconciliation({ payments }: { payments: Payment[] }) {
  const { t, language, session, assignments } = useApp()
  const [active, setActive] = useState<Match>()
  if (session?.mode !== 'demo') return <p className="panel empty">{t('demoOnly')}</p>
  const matches = reconcile(orders, payments, assignments)
  const labels = [t('order'), t('expected') + ' · ZEC', t('received') + ' · ZEC', t('memo'), t('status'), '']
  return <>
    <p className="muted text-sm">{t('matching')}</p>
    <section className="panel">
      <table className="matches">
        <thead><tr>{labels.map(label => <th key={label}>{label}</th>)}</tr></thead>
        <tbody>{matches.map(match => <tr key={match.order?.number ?? match.payments[0].id}>
          <td data-label={labels[0]}>{match.order ? '#' + match.order.number : '—'}</td>
          <td data-label={labels[1]} className="mono">{formatNumber(match.order?.expected ?? null,language,'zec')}</td>
          <td data-label={labels[2]} className="mono">{formatNumber(match.received,language,'zec')}</td>
          <td data-label={labels[3]}>{match.payments.map(p => p.memo || '—').join(', ') || '—'}</td>
          <td data-label={labels[4]}><span className={'status ' + match.status}>{t(match.status)}</span></td>
          <td>{!!match.payments.length && <button className="text-link" onClick={() => setActive(match)}>{t('review')}</button>}</td>
        </tr>)}</tbody>
      </table>
    </section>
    {active && <Review match={active} close={() => setActive(undefined)}/>}
  </>
}
