import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Globe2, Moon, Sun, X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import type { Language } from '../types'

export function Logo({ compact = false }: { compact?: boolean }) {
  const { t } = useApp()
  return <Link className="logo" to="/" aria-label={'ZLedger KZ · ' + t('back')}>
    <svg width="34" height="34" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">
      <path d="M6 3h33l-7 8H0zM29 13 17 27H6l12-14zM8 29h32l-6 8H1z"/>
      <path d="M30 13h9l-7 8h-9z" fill="var(--gold)"/>
    </svg>
    {!compact && <span>ZLedger <b>KZ</b></span>}
  </Link>
}

export function LanguageButton({ full = false }: { full?: boolean }) {
  const { t, language, setLanguage } = useApp()
  return <label className="language">
    <Globe2 size={17}/>{full && <span>{t('language')}</span>}
    <strong>{language === 'kk' ? 'KZ' : language.toUpperCase()}</strong><ChevronDown size={14}/>
    <select aria-label={t('language')} value={language} onChange={e => setLanguage(e.target.value as Language)}>
      <option value="en">EN · English</option><option value="ru">RU · Русский</option><option value="kk">KZ · Қазақша</option>
    </select>
  </label>
}

export function ThemeButton({ full = false }: { full?: boolean }) {
  const { theme, toggleTheme, t } = useApp()
  const label = t(theme === 'light' ? 'dark' : 'light')
  return <button type="button" className={full ? 'theme-full' : 'icon-btn'} aria-label={label} title={label} onClick={toggleTheme}>
    {theme === 'light' ? <Moon size={19}/> : <Sun size={19}/>}{full && label}
  </button>
}

export function DemoLabel() {
  const { t } = useApp()
  return <span className="demo-label" title={t('demoText')}><i/>{t('demo')}</span>
}

export function Dialog({ title, onClose, children, side = false }: {
  title: string; onClose: () => void; children: ReactNode; side?: boolean
}) {
  const { t } = useApp()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-label={title} className={side ? 'side-dialog' : ''}
    onCancel={onClose} onClick={e => { if (e.target === ref.current) onClose() }}>
    <div className="dialog-body">
      <div className="flex items-center justify-between gap-4 mb-6">
        <h2>{title}</h2>
        <button type="button" className="icon-btn" aria-label={t('close')} onClick={onClose}><X size={19}/></button>
      </div>
      {children}
    </div>
  </dialog>
}
