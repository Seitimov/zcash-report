import type { Language, Period, Transaction, Totals } from '../types'
import { locales, shift } from './dates'

export function units(value: number, scale: number) {
  const integer = Math.round(value * scale)
  if (!Number.isSafeInteger(integer) || integer / scale !== value) throw new Error('Invalid precision')
  return integer
}
export const zats = (value: number) => units(value, 100_000_000)
export const tiyn = (value: number) => units(value, 100)

export function summarize(rows: Transaction[]): Totals {
  let received = 0
  let converted = 0
  let missing = 0
  for (const row of rows) {
    received += zats(row.amount_zec)
    if (row.amount_kzt == null || row.rate_kzt == null) missing++
    else converted += tiyn(row.amount_kzt)
  }
  if (!Number.isSafeInteger(received) || !Number.isSafeInteger(converted)) throw new Error('Total out of range')
  return {
    count: rows.length, zec: received / 100_000_000, missing,
    kzt: missing ? null : converted / 100,
  }
}
export function dailyRevenue(rows: Transaction[], period: Period) {
  const groups = new Map<string, Transaction[]>()
  for (const row of rows) {
    const group = groups.get(row.date) ?? []
    group.push(row)
    groups.set(row.date, group)
  }
  const points = []
  for (let date = period.start; date <= period.end; date = shift(date, 1)) {
    points.push({ date, kzt: summarize(groups.get(date) ?? []).kzt })
  }
  return points
}
export function formatNumber(value: number | null, language: Language, kind: 'zec' | 'kzt' | 'rate' | 'count' = 'kzt') {
  if (value == null) return '—'
  return new Intl.NumberFormat(language === 'kk' ? 'ru-KZ' : locales[language], {
    minimumFractionDigits: kind === 'zec' ? 2 : 0,
    maximumFractionDigits: kind === 'zec' || kind === 'rate' ? 8 : 2,
  }).format(value)
}
