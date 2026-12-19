import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Dialog, LanguageButton, Logo, ThemeButton } from './Controls'

const navigation = ['product','how','security'] as const

export function Links({ close }: { close?: () => void }) {
  const { t } = useApp()
  return <nav>{navigation.map(key => <a key={key} onClick={close} href={'#' + key}>{t(key)}</a>)}</nav>
}

export function Header({ simple = false }: { simple?: boolean }) {
  const [menu, setMenu] = useState(false)
  const { t } = useApp()
  return <header className="site-header" onKeyDown={e => { if (e.key === 'Escape') setMenu(false) }}>
    <div className="container-site">
      <Logo/>
      {!simple && <Links/>}
      <div className="nav-tools">
        <LanguageButton/><span className="divider"/><ThemeButton/>
        {!simple && <>
          <Link to="/dashboard" className="btn ink-btn">{t('open')}<ArrowUpRight size={17}/></Link>
          <button className="menu-toggle icon-btn" aria-expanded={menu} aria-label={t('menu')} onClick={() => setMenu(!menu)}>
            {menu ? <X/> : <Menu/>}
          </button>
        </>}
      </div>
    </div>
    {menu && <div className="mobile-links">
      <Links close={() => setMenu(false)}/><Link className="btn ink-btn" to="/dashboard">{t('open')}<ArrowUpRight size={18}/></Link>
    </div>}
  </header>
}

export function SessionSwitch({ close, onContinue }: { close: () => void; onContinue: () => void }) {
  const { t } = useApp()
  return <Dialog title={t('clearSession') + '?'} onClose={close}>
    <p className="muted mb-6">{t('memory')}</p>
    <div className="flex gap-3 flex-wrap">
      <button className="btn outline-btn" onClick={close}>{t('cancel')}</button>
      <button className="btn gold-btn" onClick={onContinue}>{t('explore')}</button>
    </div>
  </Dialog>
}
