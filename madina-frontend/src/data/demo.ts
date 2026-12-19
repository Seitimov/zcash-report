import type { Payment, Session } from '../types'
import { shift, today } from '../utils/dates'
import { zats } from '../utils/finance'

// Stable fictional receipts, relative to the presentation date in Kazakhstan.
const samples: [number, number, string, number][] = [
  [0, 0.5, 'Order #015', 108000],
  [0, 0.7, 'Order #016', 108000],
  [1, 1.25, 'Studio Alatau', 107460],
  [3, 0.85, 'Order #018', 106800],
  [4, 0.2, 'Order #019', 106250],
  [6, 1.6, 'Qala Design', 105340],
  [7, 0.35, 'Order #019', 105600],
  [9, 0.8, 'Order #020 / #021', 103740],
  [11, 0.32, 'Order #014', 102800],
  [12, 1.1, 'Saryarka Studio', 103600],
  [14, 0.45, 'Order #013', 104120],
  [15, 0.75, 'Order #012', 105800],
  [18, 0.6, 'Order #011', 103900],
  [20, 1.45, 'Order #010', 102600],
  [21, 0.4, 'Order #009', 102300],
  [24, 0.65, 'Order #008', 101480],
  [26, 1.15, 'Order #007', 100980],
  [29, 0.25, 'Order #006', 101200],
]

export function demoPayments(anchor = today()): Payment[] {
  return samples.map(([daysAgo, amount_zec, memo, rate_kzt], index) => ({
    id: 'demo-' + index,
    date: shift(anchor, -daysAgo),
    amount_zec, memo, rate_kzt,
    amount_kzt: Math.round(zats(amount_zec) * rate_kzt / 1_000_000) / 100,
  }))
}
export function demoSession(): Session {
  return { mode: 'demo', payments: demoPayments() }
}
