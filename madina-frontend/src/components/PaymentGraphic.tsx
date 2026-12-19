import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Pause, Play } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { formatNumber } from '../utils/finance'

const slab = 'M-183 -9 L-16 -93 Q0 -101 16 -93 L183 -9 Q201 0 183 9 L16 93 Q0 101 -16 93 L-183 9 Q-201 0 -183 -9Z'
const edge = 'M-192 0 Q-192 5 -183 9 L-16 93 Q0 101 16 93 L183 9 Q192 5 192 0 V17 Q192 22 183 26 L16 110 Q0 118 -16 110 L-183 26 Q-192 22 -192 17Z'

function Materials() {
  return <defs>
    <pattern id="dots" width="15" height="15" patternUnits="userSpaceOnUse">
      <circle r="1" cx="5" cy="5" fill="currentColor" opacity=".24"/>
    </pattern>
    <radialGradient id="fade"><stop offset=".45" stopColor="white"/><stop offset="1" stopColor="white" stopOpacity="0"/></radialGradient>
    <mask id="field"><ellipse cx="328" cy="275" rx="349" ry="315" fill="url(#fade)"/></mask>
    <filter id="shadow" x="-80%" y="-150%" width="260%" height="400%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation="13"/></filter>
    <linearGradient id="paper" x2=".74" y2="1"><stop stopColor="#e3e1d9"/><stop offset=".48" stopColor="#fcfbf6"/><stop offset="1" stopColor="white"/></linearGradient>
    <linearGradient id="paperEdge">
      <stop stopColor="#bbb9b0"/><stop offset=".04" stopColor="#e9e8df"/><stop offset=".47" stopColor="#ecebe4"/>
      <stop offset=".5" stopColor="#dad8ce"/><stop offset=".54" stopColor="#c2c1b9"/><stop offset=".97" stopColor="#d5d3cb"/><stop offset="1" stopColor="#bcbab1"/>
    </linearGradient>
    <linearGradient id="graphite" x1=".06" y1=".13" x2=".8" y2="1">
      <stop stopColor="#565852"/><stop offset=".36" stopColor="#343732"/><stop offset=".76" stopColor="#232622"/><stop offset="1" stopColor="#3d403b"/>
    </linearGradient>
    <linearGradient id="graphiteEdge">
      <stop stopColor="#171914"/><stop offset=".03" stopColor="#31332e"/><stop offset=".46" stopColor="#252723"/>
      <stop offset=".5" stopColor="#444640"/><stop offset=".54" stopColor="#131512"/><stop offset="1" stopColor="#1e201b"/>
    </linearGradient>
    <linearGradient id="coinSide">
      <stop stopColor="#895414"/><stop offset=".09" stopColor="#cb8a1b"/><stop offset=".23" stopColor="#ffdd76"/>
      <stop offset=".4" stopColor="#e5a629"/><stop offset=".63" stopColor="#b87412"/>
      <stop offset=".83" stopColor="#ffd36a"/><stop offset="1" stopColor="#a6670c"/>
    </linearGradient>
    <linearGradient id="bullion" x1="0" y1=".35" x2="1" y2=".65">
      <stop stopColor="#efaf28"/><stop offset=".33" stopColor="#ffdf79"/><stop offset=".65" stopColor="#f6c343"/><stop offset="1" stopColor="#e2a227"/>
    </linearGradient>
    <linearGradient id="rim" x2=".46" y2="1">
      <stop stopColor="#fff1b2"/><stop offset=".46" stopColor="#e8a52a"/><stop offset=".7" stopColor="#fff0a4"/><stop offset="1" stopColor="#ffcf5c"/>
    </linearGradient>
    <path id="zcashMark" d="M-12 -61H12V-46H47V-27L-12 25H47V46H12V61H-12V46H-47V27L12 -25H-47V-46H-12Z"/>
  </defs>
}

function Coin() {
  return <g transform="translate(330 104)">
    <path d="M-106 0V20a106 60 0 0 0 212 0V0Z" fill="url(#coinSide)" stroke="#ae7019" strokeWidth="1.2"/>
    {Array.from({length: 77}, (_, i) => {
      const a = (i + 1) * Math.PI / 78
      const x = Math.cos(a) * 105.7
      const y = Math.sin(a) * 60
      return <path key={i} d={`M${x} ${y}v18.5`} stroke="#74410b" strokeWidth="1.1" opacity={Math.sin(a) * .56}/>
    })}
    <ellipse rx="106" ry="60" fill="url(#rim)" stroke="#c58816" strokeWidth="1.1"/>
    <ellipse rx="102" ry="57" fill="url(#bullion)" stroke="#ffea9d" strokeWidth="1.7"/>
    <ellipse rx="93" ry="51" fill="none" stroke="#a96c15" opacity=".65" strokeWidth="1.8"/>
    <ellipse rx="90" ry="49" fill="url(#bullion)" stroke="#ffeaa0" strokeWidth="1.8"/>
    <g transform="scale(1 .59) rotate(-13) scale(1.07)">
      <use href="#zcashMark" y="4" fill="#ffe59a"/>
      <use href="#zcashMark" y="-2" fill="#a47221"/>
      <use href="#zcashMark" fill="#20221d"/>
    </g>
  </g>
}

function Ledger() {
  return <g transform="translate(330 388)">
    <path d={slab} transform="translate(0 37)" fill="#484433" opacity=".23" filter="url(#shadow)"/>
    {[14, 0].map(y => <g key={y} transform={`translate(0 ${y})`}>
      <path d={edge} fill="url(#paperEdge)" stroke="#a9a89e" strokeWidth=".8"/>
      <path d={slab} fill="url(#paper)" stroke="#cbc9bd"/>
      <path d={slab} transform="scale(.992)" fill="none" stroke="white" strokeWidth="1.5"/>
    </g>)}
    <g transform="matrix(.94 .47 -.94 .47 0 0)" strokeLinecap="round">
      <path d="M-74 1H-23 M-74 15H-13 M-74 29H-26 M-74 43H-16 M-74 57H-36" stroke="#d3d2ca" strokeWidth="5"/>
      <path d="M-74 -17H-33" stroke="#4b4e47" strokeWidth="9"/>
      <g className="report-bars">
        {[25, 46, 37, 64, 84].map((height,i) => <rect key={height} x={i*16} y={58-height} width="10" height={height} rx="2" fill={i === 4 ? '#e9b949' : '#363932'}/>)}
      </g>
      <path d="M-74 74H74" stroke="#d2d1c9" strokeWidth="2"/>
    </g>
    <path d={slab} transform="translate(0 -81) scale(.9 .86)" fill="#363428" opacity=".23" filter="url(#shadow)"/>
  </g>
}

function Viewer() {
  return <g transform="translate(330 254)">
    <path d={edge} fill="url(#graphiteEdge)" stroke="#141612"/>
    <path d={slab} fill="url(#graphite)" stroke="#191a16" strokeWidth="1.4"/>
    <path d={slab} transform="scale(.994 .98)" fill="none" stroke="#85877f" strokeWidth="1"/>
    <path d={slab} transform="scale(.89)" fill="none" stroke="#8c8c7c" strokeWidth=".8" strokeDasharray="4 5"/>
    <ellipse cy="-23" rx="102" ry="44" fill="#060601" filter="url(#shadow)" opacity=".46"/>
    <ellipse rx="75" ry="38" stroke="#8e8059" fill="none" strokeWidth="1.1"/>
    <ellipse rx="67" ry="34" stroke="#d6bb78" fill="none" opacity=".35"/>
    <g transform="scale(1 .68) rotate(-31)" className="read-key" fill="none" stroke="#f7ce6a" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="-22" r="18"/><path d="M-4 0H44V12 M29 1V10"/>
    </g>
    <path d="M-174 6l148 74 M26 80l148-74" stroke="#e5c167" opacity=".4"/>
    {[0,1,2].map(i => <circle key={i} cx={98+i*9} cy={57-i*4.5} r="2" fill="#edc665"/>)}
  </g>
}

export function PaymentGraphic() {
  const { t, language } = useApp()
  const reduced = useReducedMotion()
  const [paused, setPaused] = useState(false)
  return <motion.figure initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .6 }}
    className={'graphic' + (paused ? ' paused' : '')}>
    <svg viewBox="0 0 660 555" role="img" aria-label={t('visual')}>
      <Materials/>
      <g mask="url(#field)">
        <rect width="660" height="555" fill="url(#dots)"/>
        <g fill="none" stroke="currentColor" strokeWidth=".8" opacity=".23">
          <path d="M-70 150L650 510 M0 30L660 360 M45 0L660 307.5 M5 500L685 160 M0 355L680 15 M0 300L600 0"/>
          <path d="M138 130V408 M522 130V408 M330 0V555" strokeDasharray="4 6"/>
        </g>
      </g>
      <g stroke="currentColor" opacity=".56" strokeWidth="1.2">
        {[[138,99],[522,99],[69,275],[590,275],[138,475],[522,475]].map(([x,y]) =>
          <path key={x+'-'+y} d={`M${x-5} ${y}h10m-5 -5v10`}/>)}
      </g>
      <Ledger/>
      <g fill="none" stroke="#a98632" strokeDasharray="4 5" opacity=".8">
        <path d="M191 262V363 Q191 376 203 382L260 411 M468 264V361 Q468 376 457 382L421 400"/>
        <path d="M252 122V246 M408 122V246"/>
      </g>
      <Viewer/>
      <g fill="none" stroke="#c59c43" strokeDasharray="4 5">
        <path d="M252 120V237 M408 120V237"/>
        <path d="M330 104 C224 136 188 152 188 203 Q188 224 206 233L244 252"/>
      </g>
      <path className="transit" d="M330 104 C224 136 188 152 188 203 Q188 224 206 233L244 252" pathLength="100" fill="none" stroke="#e7b033" strokeWidth="4" strokeLinecap="round"/>
      <path className="transit relay" d="M468 313V361 Q468 376 457 382L421 400" pathLength="100" fill="none" stroke="#e7b033" strokeWidth="4" strokeLinecap="round"/>
      <g className="coin"><Coin/></g>
      <g stroke="currentColor" strokeWidth="1" fill="none" opacity=".65">
        <path d="M25 170H135L211 132"/><path d="M448 225L504 197H635"/><path d="M25 402H128L180 376"/>
      </g>
      {[[211,132],[448,225],[180,376]].map(([x,y]) => <g key={x}>
        <circle cx={x} cy={y} r="6" fill="var(--page)" stroke="#ae8a38"/>
        <circle cx={x} cy={y} r="3" fill="#da9d24"/>
      </g>)}
      <g className="callout">
        <text x="25" y="132">{t('payment')}</text><text x="25" y="157" className="amount">+{formatNumber(.5,language,'zec')} ZEC</text>
        <text textAnchor="end" x="635" y="161">{t('viewingKey')}</text><text textAnchor="end" x="635" y="185" className="amount key-label">{t('read')}</text>
        <text x="25" y="427">{t('entry')}</text>
        <text x="25" y="454" className="amount converted">{formatNumber(54000,language)} ₸</text>
        <text x="25" y="454" className="amount converting">{formatNumber(.5,language,'zec')} ZEC</text>
      </g>
    </svg>
    <figcaption>{!reduced && <button type="button" onClick={() => setPaused(!paused)} aria-label={t(paused ? 'play' : 'pause')}>
      {paused ? <Play size={11} fill="currentColor"/> : <Pause size={11} fill="currentColor"/>}
    </button>}{t('figure')}</figcaption>
  </motion.figure>
}
