import { useState } from 'react'
import { CalendarDays, Check, ChevronDown } from 'lucide-react'
import { Dialog } from './Controls'
import { useApp } from '../context/AppContext'
import type { Period } from '../types'
import { formatPeriod, isDate, presetPeriod, today } from '../utils/dates'

interface Props {
  period: Period
  change: (value: Period) => void
  coverage?: Period
  disabled?: boolean
}

export function PeriodPicker({ period, change, coverage, disabled }: Props) {
  const { t, language } = useApp()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(period)
  const min = coverage?.start ?? '1900-01-01'
  const max = coverage?.end ?? today()
  const valid = (p: Period) => isDate(p.start) && isDate(p.end) && p.start >= min && p.start <= p.end && p.end <= max

  function apply(next: Period) {
    if (valid(next)) {
      change(next)
      setOpen(false)
    }
  }

  return <>
    <button type="button" className="btn period-btn outline-btn" disabled={disabled}
      title={formatPeriod(period, language)} aria-haspopup="dialog"
      onClick={() => { setDraft(period); setOpen(true) }}>
      <CalendarDays size={16}/>
      {period.preset === 'custom' ? formatPeriod(period, language) : t(period.preset)}
      <ChevronDown size={16}/>
    </button>
    {open && <Dialog title={t('period')} onClose={() => setOpen(false)}>
      <div className="grid gap-1 mb-5">
        {(['today','week','month','current','custom'] as const).map(preset => {
          const next: Period = preset === 'custom' ? { ...draft, preset } : presetPeriod(preset)
          return <button key={preset} type="button" disabled={preset !== 'custom' && !valid(next)}
            className="preset" aria-pressed={draft.preset === preset}
            onClick={() => preset === 'custom' ? setDraft(next) : apply(next)}>
            {t(preset)}{draft.preset === preset && <Check size={17}/>}
          </button>
        })}
      </div>
      {coverage && <p className="muted text-sm mb-3">{t('coverage')} · {formatPeriod(coverage,language)}</p>}
      <div className="range-fields">
        {(['start','end'] as const).map(field => <label key={field}>
          {t(field === 'start' ? 'from' : 'to')}
          <input type="date" min={min} max={max} value={draft[field]}
            onChange={e => setDraft({ ...draft, [field]: e.target.value, preset: 'custom' })}/>
        </label>)}
      </div>
      {!valid(draft) && <p className="error" role="alert">{t('rangeError')}</p>}
      <button type="button" className="btn ink-btn w-full mt-5" disabled={!valid(draft)} onClick={() => apply(draft)}>{t('apply')}</button>
    </Dialog>}
  </>
}
