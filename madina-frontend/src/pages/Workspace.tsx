import { useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight, FileText, LayoutDashboard, ListChecks, LogOut, Menu, PanelLeftClose,
  PanelLeftOpen, Printer, RotateCcw, Settings2,
} from 'lucide-react'
import { Connect } from './Connect'
import { Reconciliation } from './Reconciliation'
import { Overview, Summary } from '../components/Overview'
import { TransactionTable } from '../components/TransactionTable'
import { PeriodPicker } from '../components/PeriodPicker'
import { DemoLabel, Dialog, LanguageButton, Logo, ThemeButton } from '../components/Controls'
import { SessionSwitch } from '../components/SiteHeader'
import { Export } from '../components/Export'
import { useApp } from '../context/AppContext'
import { demoSession } from '../data/demo'
import { canExport } from '../services/api'
import { filterPeriod, formatPeriod, presetPeriod } from '../utils/dates'
import { summarize } from '../utils/finance'
import type { Period, Session } from '../types'

const pages = {
  overview: LayoutDashboard,
  transactions: ArrowLeftRight,
  reconciliation: ListChecks,
  reports: FileText,
  settings: Settings2,
}
type Page = keyof typeof pages
const pathFor = (page: Page) => '/dashboard' + (page === 'overview' ? '' : '/' + page)

function Preferences() {
  const { t, clear, startDemo, session, language } = useApp()
  return <div className="preferences panel">
    <div><h2>{t('language')}</h2><LanguageButton/></div>
    <div><h2>{t('theme')}</h2><ThemeButton full/></div>
    <div><h2>{t('session')}</h2><div className="flex gap-3 flex-wrap">
      {session?.mode === 'demo' && <button className="btn outline-btn" onClick={() => startDemo()}><RotateCcw size={16}/>{t('reset')}</button>}
      <button className="btn ink-btn" onClick={clear}><LogOut size={16}/>{t('clearSession')}</button>
    </div></div>
    {session?.coverage && <p>{t('coverage')} · {formatPeriod(session.coverage,language)}</p>}
    <p>{t('memory')}</p>
    <p>{t('explanation')} {t('sensitive')}</p>
  </div>
}

interface FrameProps {
  session: Session
  page: Page
  period: Period
  change: (range: Period) => void
  go: (next: Page) => void
  preview?: boolean
}

function Frame({ session, page, period, change, go, preview }: FrameProps) {
  const { t, language, clear } = useApp()
  const [collapsed, setCollapsed] = useState(false)
  const [menu, setMenu] = useState(false)
  const demo = session.mode === 'demo'
  const report = useMemo(() => {
    const payments = filterPeriod(session.payments,period)
    return { payments, period, language, totals: summarize(payments) }
  }, [period, language, session])
  const periodKey = period.start + period.end
  const navigation = <>
    <nav>
      {(Object.keys(pages) as Page[]).map(key => {
        const Icon = pages[key]
        return <button key={key} title={t(key)} aria-label={t(key)}
          aria-current={key === page ? 'page' : undefined} onClick={() => { setMenu(false); go(key) }}>
          <Icon size={18}/><span>{t(key)}</span>
        </button>
      })}
    </nav>
    {!preview && <div className="side-tools">
      <ThemeButton full={!collapsed || menu}/>
      <LanguageButton full={!collapsed || menu}/>
      <button className="clear-session" aria-label={t('clearSession')} title={t('clearSession')} onClick={clear}>
        <LogOut size={17}/><span>{t('clearSession')}</span>
      </button>
    </div>}
  </>

  return <div className={'workspace' + (preview ? ' preview' : '') + (collapsed ? ' collapsed' : '')}>
    <aside>
      <div className="side-logo"><Logo compact={collapsed}/>{!preview && <button className="icon-btn"
        aria-label={t(collapsed ? 'expand' : 'collapse')} onClick={() => setCollapsed(!collapsed)}>
        {collapsed ? <PanelLeftOpen size={17}/> : <PanelLeftClose size={17}/>}
      </button>}</div>
      {navigation}
    </aside>
    {!preview && <div className="mobile-bar">
      <Logo/><button className="icon-btn" onClick={() => setMenu(true)} aria-label={t('menu')}><Menu size={22}/></button>
    </div>}
    {menu && <Dialog title={t('menu')} onClose={() => setMenu(false)}><div className="mobile-nav">{navigation}</div></Dialog>}
    <div className="work-body">
      <div className="work-heading">
        <div className="title-group">
          {preview ? <h2>{t(page)}</h2> : <h1>{t(page)}</h1>}
          {demo && <DemoLabel/>}
        </div>
        {page !== 'settings' && <div className="toolbar">
          <PeriodPicker period={period} change={change} coverage={session.coverage}/>
          {page === 'reports' && <button className="btn outline-btn" onClick={() => window.print()}><Printer size={16}/>{t('print')}</button>}
          {(page === 'overview' || page === 'reports') && <Export key={periodKey} report={report} demo={demo}/>}
        </div>}
      </div>
      <div className="work-content" key={page + periodKey}>
        {page === 'overview' && <Overview report={report} all={() => go('transactions')}/>}
        {page === 'transactions' && <section className="panel"><TransactionTable payments={report.payments} interactive/></section>}
        {page === 'reports' && <>
          <p className="muted text-sm">ZLedger KZ · {t('period')} · {formatPeriod(period,language)}</p>
          <Summary totals={report.totals}/>
          {!demo && !canExport && <p className="note">{t('noExport')}</p>}
          <section className="panel">
            <div className="table-header"><h2>{t('breakdown')}</h2></div>
            <TransactionTable payments={report.payments}/>
          </section>
        </>}
        {page === 'reconciliation' && <Reconciliation payments={report.payments}/>}
        {page === 'settings' && <Preferences/>}
        {demo && <p className="disclaimer">{t('demoText')}</p>}
      </div>
    </div>
  </div>
}

export function Preview() {
  const { session, startDemo, setPeriod, language, t } = useApp()
  const navigate = useNavigate()
  const [sample] = useState(demoSession)
  const [range, setRange] = useState(() => presetPeriod('month'))
  const [pending, setPending] = useState<Page>()
  function launch(next: Page) {
    if (session?.mode === 'demo') {
      setPeriod(range)
      navigate(pathFor(next))
    } else startDemo(pathFor(next), range)
  }
  return <section aria-label={t('product') + ' · ' + t('demo')} lang={language}>
    <Frame page="overview" session={sample} period={range} change={setRange} preview
      go={page => session?.mode === 'live' ? setPending(page) : launch(page)}/>
    {pending && <SessionSwitch close={() => setPending(undefined)} onContinue={() => launch(pending)}/>}
  </section>
}

export function Workspace() {
  const { session, period, setPeriod } = useApp()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const page = pathname.replace(/^\/dashboard\/?/, '') || 'overview'
  if (!Object.hasOwn(pages,page)) return <Navigate to="/dashboard" replace/>
  if (!session) return <Connect/>
  return <main><Frame session={session} page={page as Page} period={period} change={setPeriod}
    go={next => navigate(pathFor(next))}/></main>
}
