import { useEffect, useId, useMemo, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { AreaChart, Area, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, Info } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { dailyRevenue, formatNumber } from '../utils/finance'
import { formatDate, locales } from '../utils/dates'
import type { Report, Totals } from '../types'
import { TransactionTable } from './TransactionTable'

function Counter({ value, kind }: { value: number | null; kind: 'kzt' | 'zec' | 'count' }) {
  const { language } = useApp()
  const reduced = useReducedMotion()
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    if (value == null || reduced) return
    const controls = animate(0, value, {
      duration: .42, ease: 'easeOut',
      onUpdate: v => setDisplay(kind === 'count' ? Math.round(v) : Number.isInteger(value) ? Math.round(v) : Math.round(v * 100) / 100),
      onComplete: () => setDisplay(value),
    })
    return () => controls.stop()
  }, [value, kind, reduced])
  const exact = formatNumber(value, language, kind)
  return <>
    <span className="counter" aria-hidden="true">{reduced || value === null ? exact : formatNumber(display, language, kind)}</span>
    <span className="counter-exact">{exact}</span>
  </>
}

export function Summary({ totals }: { totals: Totals }) {
  const { t } = useApp()
  return <>
    <div className="summary">
      {(['kzt','zec','count'] as const).map((key,i) => <div key={key}>
        <span>{t((['income','zec','incoming'] as const)[i])}</span>
        <strong className="mono"><Counter value={totals[key]} kind={key}/>{i < 2 && <small>{i === 0 ? '₸' : 'ZEC'}</small>}</strong>
      </div>)}
    </div>
    {totals.missing > 0 && <p className="note"><Info size={17}/>{t('missing')}</p>}
  </>
}

function Revenue({ report }: { report: Report }) {
  const { t, language } = useApp()
  const { payments, period } = report
  const points = useMemo(() => dailyRevenue(payments, period), [payments, period])
  const gradient = useId()
  const reduced = useReducedMotion()
  const compact = new Intl.NumberFormat(locales[language], { notation: 'compact', maximumFractionDigits: 1 })
  return <section className="panel chart">
    <h2>{t('revenue')} <span>· KZT</span></h2>
    <div className="plot">
      {!payments.length || report.totals.missing === payments.length
        ? <div className="empty">{t(payments.length ? 'missing' : 'empty')}</div>
        : <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
          <AreaChart data={points} margin={{top:10,right:35,bottom:0,left:0}}>
            <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#e9b949" stopOpacity={.34}/>
              <stop offset="98%" stopColor="#e9b949" stopOpacity={.015}/>
            </linearGradient></defs>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4"/>
            <XAxis tick={{ fill: 'var(--muted)' }} dataKey="date" tickFormatter={date => formatDate(date, language, false)}
              tickMargin={10} axisLine={false} tickLine={false} minTickGap={24}/>
            <YAxis tick={{ fill: 'var(--muted)' }} width={64} tickFormatter={v => language === 'kk' && v >= 1000 ? formatNumber(v/1000, language) + ' мың' : compact.format(v)} tickLine={false} axisLine={false} tickMargin={8}/>
            <Tooltip cursor={{ stroke: 'var(--hint)', strokeDasharray: '3 4' }} filterNull={false}
              content={({ active, label, payload }) => active && label && payload?.length ? <div className="chart-tip">
                {formatDate(String(label),language)}
                <strong className="mono">{formatNumber(payload[0].value as number | null,language)} ₸</strong>
              </div> : null}/>
            <Area dataKey="kzt" type="monotone" name={t('income')} stroke="#d9a12a" strokeWidth={2.4}
              fill={`url(#${gradient})`} dot={points.length < 8 || report.totals.missing > 0 ? {r:3} : false}
              isAnimationActive={!reduced} animationDuration={650} animationEasing="ease-out"/>
          </AreaChart>
        </ResponsiveContainer>}
    </div>
  </section>
}

export function Overview({ report, all }: { report: Report; all: () => void }) {
  const { t, language } = useApp()
  const rates = Array.from(new Map(report.payments.map(row => [row.date + '/' + row.rate_kzt, row])).values())
  return <>
    <Summary totals={report.totals}/>
    <div className="graphs">
      <Revenue report={report}/>
      <section className="panel rates"><h2>{t('rates')}</h2>
        <div className="rate-top"><span>{t('date')}</span><span>ZEC/KZT</span></div>
        {rates.slice(0,5).map(row => <div key={row.id} className="rate-row">
          <span>{formatDate(row.date,language,false)}</span>
          <strong className="mono">{formatNumber(row.rate_kzt,language,'rate')}</strong>
        </div>)}
        {!rates.length && <p className="empty">{t('empty')}</p>}
      </section>
    </div>
    <section className="panel">
      <div className="table-header">
        <h2>{t('recent')}</h2>
        <button className="text-link" onClick={all}>{t('all')}<ArrowRight size={15}/></button>
      </div>
      <TransactionTable payments={report.payments.slice(0,5)}/>
    </section>
  </>
}
