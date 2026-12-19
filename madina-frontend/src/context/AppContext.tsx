import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { demoSession } from '../data/demo'
import { messages, type Message, type Translate } from '../locales/messages'
import type { Assignments, Language, Period, Session, Theme } from '../types'
import { presetPeriod } from '../utils/dates'

interface AppState {
  language: Language
  setLanguage: (language: Language) => void
  theme: Theme
  toggleTheme: () => void
  t: Translate
  session: Session | null
  period: Period
  setPeriod: (period: Period) => void
  assignments: Assignments
  setAssignments: (value: Assignments) => void
  startDemo: (path?: string, range?: Period) => void
  finishImport: (session: Session, range: Period) => void
  clear: () => void
  notify: (key: Message) => void
}

const Context = createContext<AppState | null>(null)

export function useApp() {
  const context = useContext(Context)
  if (!context) throw new Error('Missing app provider')
  return context
}

function preference(name: string) {
  try { return localStorage.getItem('zledger-' + name) } catch { return null }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const [language, setLanguage] = useState<Language>(() => {
    const saved = preference('language')
    return saved === 'ru' || saved === 'kk' ? saved : 'en'
  })
  const [theme, setTheme] = useState<Theme>(() => preference('theme') === 'dark' ? 'dark' : 'light')
  const [session, setSession] = useState<Session | null>(null)
  const [assignments, setAssignments] = useState<Assignments>({})
  const [period, setPeriod] = useState(() => presetPeriod('month'))
  const [notice, setNotice] = useState<{ key: Message } | null>(null)
  const notify = (key: Message) => setNotice({ key })
  const t: Translate = key => messages[key][{ en: 0, ru: 1, kk: 2 }[language]]

  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dataset.theme = theme
    document.title = 'ZLedger KZ — ' + t('tagline')
    try {
      localStorage.setItem('zledger-theme', theme)
      localStorage.setItem('zledger-language', language)
    } catch { /* Preferences still work when browser storage is disabled. */ }
  }, [theme, language])

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(null), 3200)
    return () => clearTimeout(timeout)
  }, [notice])

  function switchSession(next: Session | null, range = presetPeriod('month')) {
    setAssignments({})
    setSession(next)
    setPeriod(range)
    setNotice(null)
  }

  function startDemo(path = '/dashboard', range?: Period) {
    switchSession(demoSession(), range)
    if (session?.mode === 'demo') notify('resetDone')
    navigate(path)
  }

  function finishImport(next: Session, range: Period) {
    switchSession(next, range)
    notify('success')
    navigate('/dashboard', { replace: true })
  }

  function clear() {
    switchSession(null)
    notify('cleared')
    navigate('/dashboard', { replace: true })
  }

  return <Context.Provider value={{
    language, setLanguage, theme, toggleTheme: () => setTheme(theme === 'light' ? 'dark' : 'light'),
    t, session, period, setPeriod, assignments, setAssignments, startDemo, finishImport, clear, notify,
  }}>
    <MotionConfig reducedMotion="user">{children}</MotionConfig>
    <div role="status" className={notice ? 'toast' : 'sr-only'}>{notice && t(notice.key)}</div>
  </Context.Provider>
}
