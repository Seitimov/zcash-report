import type { Language, Period, Preset } from '../types'

export const locales = { en: 'en-US', ru: 'ru-KZ', kk: 'kk-KZ' }
export function today() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Almaty', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date())
}
export function shift(date: string, days: number) {
  const value = new Date(date + 'T00:00:00Z')
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}
export function isDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && shift(value, 0) === value
}
export function presetPeriod(preset: Exclude<Preset, 'custom'>, end = today()): Period {
  const start = preset === 'current' ? end.slice(0, 8) + '01'
    : shift(end, preset === 'week' ? -6 : preset === 'month' ? -29 : 0)
  return { start, end, preset }
}
export function filterPeriod<T extends {date: string}>(items: T[], {start, end}: Period) {
  return items.filter(item => item.date >= start && item.date <= end)
}
export function formatDate(date: string, language: Language, year = true) {
  // Some Chromium builds lack Kazakh month names and return "M12".
  if (language === 'kk') {
    const months = ['қаң.', 'ақп.', 'нау.', 'сәу.', 'мам.', 'мау.', 'шіл.', 'там.', 'қыр.', 'қаз.', 'қар.', 'жел.']
    const [yyyy, mm, dd] = date.split('-')
    return Number(dd) + ' ' + months[Number(mm) - 1] + (year ? ' ' + yyyy + ' ж.' : '')
  }
  return new Intl.DateTimeFormat(locales[language], {
    month: 'short', day: 'numeric', year: year ? 'numeric' : undefined, timeZone: 'UTC',
  }).format(new Date(date + 'T00:00:00Z'))
}
export function formatPeriod({ start, end }: Period, language: Language) {
  if (start === end) return formatDate(end, language)
  return formatDate(start, language, start.slice(0,4) !== end.slice(0,4)) + ' – ' + formatDate(end, language)
}
