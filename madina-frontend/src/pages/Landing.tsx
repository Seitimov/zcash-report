import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, FileSpreadsheet, KeyRound, Play, Repeat2, ShieldCheck } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useApp } from '../context/AppContext'
import { LanguageButton, Logo } from '../components/Controls'
import { PaymentGraphic } from '../components/PaymentGraphic'
import { Preview } from './Workspace'

import { Header, Links, SessionSwitch } from '../components/SiteHeader'
const ease = [.2, .75, .25, 1] as const

function Reveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const reduced = useReducedMotion()
  return <motion.div initial={reduced ? false : { opacity: .72, y: 15 }} whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '0px 0px -20px' }} transition={{ duration: .48, delay, ease }}>
    {children}
  </motion.div>
}

export function Landing() {
  const { t, language, startDemo, session } = useApp()
  const [confirm, setConfirm] = useState(false)
  function explore() {
    if (session) setConfirm(true)
    else startDemo()
  }
  return <div className={'landing lang-' + language}>
    <Header/>
    <main>
      <section className="hero container-site">
        <div className="intro">
          <div className="eyebrow"><i/>{t('eyebrow')}</div>
          <h1>{(['headline','second'] as const).map((key,i) => <motion.span key={key}
            initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, delay: i*.09, ease }}>
            {t(key)}{i === 1 && <em>.</em>}
          </motion.span>)}</h1>
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5, delay: .14, ease }}>
            <p>{t('description')}</p>
            <div className="actions flex items-center flex-wrap">
              <Link to="/dashboard" className="btn gold-btn">{t('open')}<ArrowRight size={20}/></Link>
              <button className="btn outline-btn" onClick={explore}><Play size={16} fill="currentColor"/>{t('explore')}</button>
            </div>
          </motion.div>
        </div>
        <PaymentGraphic/>
      </section>
      <div id="product" className="container-site"><Preview/></div>
      <section className="container-site steps" id="how">
        <Reveal><h2>{t('how')}</h2></Reveal>
        <div className="step-list">
          {([KeyRound,Repeat2,FileSpreadsheet] as const).map((Icon,i) => <Reveal key={i} delay={i*.08}>
            <article>
              <div className="flex justify-between items-center"><span>0{i+1}</span><Icon size={26}/></div>
              <h3>{t((['step1','step2','step3'] as const)[i])}</h3>
              <p>{t((['step1body','step2body','step3body'] as const)[i])}</p>
            </article>
          </Reveal>)}
        </div>
      </section>
      <section className="security" id="security"><div className="container-site">
        <Reveal><div className="eyebrow"><ShieldCheck size={19}/>{t('security')}</div><h2>{t('privacy')}</h2></Reveal>
        <Reveal><p>{t('explanation')}</p><p>{t('secrets')}</p><p>{t('sensitive')}</p>
          <a className="text-link" href="https://zips.z.cash/protocol/protocol.pdf#page=9" target="_blank" rel="noreferrer">{t('protocol')}<ArrowUpRight size={16}/></a>
        </Reveal>
      </div></section>
    </main>
    <footer className="container-site"><div><Logo/><p>{t('event')}</p></div><Links/><LanguageButton/></footer>
    {confirm && <SessionSwitch close={() => setConfirm(false)} onContinue={() => startDemo()}/>}
  </div>
}

