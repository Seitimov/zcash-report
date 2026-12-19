import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, LoaderCircle, Play, ShieldCheck } from 'lucide-react'
import { Header } from '../components/SiteHeader'
import { useApp } from '../context/AppContext'
import { apiOrigin, canConnect, importPayments } from '../services/api'
import { PeriodPicker } from '../components/PeriodPicker'
import type { Message } from '../locales/messages'
import { formatPeriod } from '../utils/dates'

export function Connect() {
  const { t, language, period, setPeriod, startDemo, finishImport } = useApp()
  const [key, setKey] = useState('')
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Message | null>(null)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  function reset() {
    request.current?.abort()
    setKey('')
    setVisible(false)
    setError(null)
    setLoading(false)
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!canConnect) { setError('unavailable'); return }
    const input = key.trim()
    if (!input || /\s|^secret|^zxsk/i.test(input)) { setError('invalid'); return }
    const controller = new AbortController()
    request.current = controller
    setError(null)
    setLoading(true)
    setVisible(false)
    setKey('')
    try {
      const payments = await importPayments(input, period, controller.signal)
      if (!controller.signal.aborted) finishImport({ mode: 'live', payments, coverage: period }, period)
    } catch {
      if (!controller.signal.aborted) setError('failed')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  return <>
    <Header simple/>
    <main className="connect">
      <Link className="text-link muted" to="/"><ArrowLeft size={16}/>{t('back')}</Link>
      <div className="panel connect-card">
        <div className="flex items-center gap-3 mb-3"><KeyRound size={27}/><h1>{t('connectTitle')}</h1></div>
        <p className="muted">{t('explanation')}</p>
        <form onSubmit={submit} autoComplete="off">
          <div className="flex justify-between items-center">
            <label htmlFor="view-key">{t('viewingKey')}</label>
            <button className="text-link" type="button" onClick={reset} disabled={!key && !error && !loading}>{loading ? t('cancel') : t('clearKey')}</button>
          </div>
          <div className="key-input">
            <input id="view-key" type={visible ? 'text' : 'password'} value={key} disabled={loading}
              onChange={e => { setKey(e.target.value); setError(null) }}
              placeholder={t('paste')} spellCheck={false} autoCapitalize="none" autoComplete="off" aria-describedby="key-hint"/>
            <button type="button" className="icon-btn" onClick={() => setVisible(!visible)} aria-label={t(visible ? 'hide' : 'show')}>
              {visible ? <EyeOff size={18}/> : <Eye size={18}/>}
            </button>
          </div>
          <p id="key-hint" className="muted text-sm">{t('secrets')}</p>
          <div className="flex items-center justify-between flex-wrap gap-3 mt-5">
            <span className="font-bold">{t('period')}</span>
            <PeriodPicker period={period} change={setPeriod} disabled={loading}/>
          </div>
          <p className="muted text-sm mt-2">{formatPeriod(period,language)}</p>
          <div className="note"><ShieldCheck size={18}/><span>{canConnect ? t('sendKey') + ' ' + apiOrigin : t('unavailable')}</span></div>
          {error && <p role="alert" className="error">{t(error)}</p>}
          <button className="btn ink-btn w-full" disabled={loading || !canConnect || !key.trim()}>
            {loading ? <><LoaderCircle className="spin" size={17}/>{t('loading')}</> : <>{t('connect')}<ArrowRight size={17}/></>}
          </button>
          {loading && <div role="status" className="skeleton"><i/><i/><i/></div>}
        </form>
        <div className="or">{t('or')}</div>
        <button type="button" className="btn gold-btn w-full" onClick={() => { reset(); startDemo('/dashboard', period) }}>
          <Play size={15} fill="currentColor"/>{t('explore')}
        </button>
        <p className="text-sm muted text-center mt-3">{t('demoText')}</p>
      </div>
    </main>
  </>
}
