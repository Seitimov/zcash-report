import type { Payment, Period, Report } from '../types'
import { isDate } from '../utils/dates'
import { summarize, tiyn, zats } from '../utils/finance'

const settings = import.meta.env ?? {}
const base = settings.VITE_API_BASE_URL as string | undefined

function endpoint(path?: string) {
  if (!base || !path) return null
  try {
    const root = new URL(base.endsWith('/') ? base : base + '/')
    const url = new URL(path, root)
    const local = settings.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (url.origin !== root.origin || url.username || url.password || url.search || url.hash) return null
    if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return null
    return url
  } catch {
    return null
  }
}

const transactions = endpoint(settings.VITE_TRANSACTIONS_PATH)
const excel = endpoint(settings.VITE_REPORT_PATH)

// Contract agreed with the FastAPI server (server.py in the repository root):
//   VITE_TRANSACTIONS_PATH=report     POST {viewing_key, start, end} -> {payments: [...], totals: {...}}
//   VITE_REPORT_PATH=export.xlsx      POST {start, end, payments: [{date, amount_zec, memo}]} -> XLSX
// The Excel request never repeats the viewing key: the server recalculates rates and KZT from the rows.
export interface BackendAdapters {
  importRequest?: (viewingKey: string, period: Period) => BodyInit
  extractRows?: (response: unknown) => unknown[]
  reportRequest?: (report: Report) => BodyInit
}

const json = (value: unknown) => new Blob([JSON.stringify(value)], { type: 'application/json' })

export const adapters: BackendAdapters = {
  importRequest: (viewingKey, period) =>
    json({ viewing_key: viewingKey, start: period.start, end: period.end }),
  extractRows: response => {
    const rows = response && typeof response === 'object' ? (response as { payments?: unknown }).payments : null
    if (!Array.isArray(rows)) throw new Error('Invalid response')
    return rows
  },
  reportRequest: report => json({
    start: report.period.start,
    end: report.period.end,
    payments: report.payments.map(({ date, amount_zec, memo }) => ({ date, amount_zec, memo })),
  }),
}
export const canExport = Boolean(excel && adapters.reportRequest)
export const apiOrigin = transactions?.origin
export const canConnect = Boolean(transactions && adapters.importRequest && adapters.extractRows)

async function request(url: URL, body: BodyInit, signal: AbortSignal) {
  const response = await fetch(url, {
    method: 'POST', body, signal, redirect: 'error', credentials: 'omit',
    cache: 'no-store', referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw new Error('Request failed')
  return response
}

export function parsePayments(rows: unknown[], period: Period): Payment[] {
  const payments = rows.map((row, index) => {
    if (!row || typeof row !== 'object') throw new Error('Invalid row')
    const { date, amount_zec, memo, rate_kzt, amount_kzt } = row as Record<string, unknown>
    if (!isDate(date) || date < period.start || date > period.end ||
        typeof amount_zec !== 'number' || zats(amount_zec) <= 0 || typeof memo !== 'string' ||
        (rate_kzt != null && (typeof rate_kzt !== 'number' || !Number.isFinite(rate_kzt) || rate_kzt <= 0)) ||
        (amount_kzt != null && (typeof amount_kzt !== 'number' || tiyn(amount_kzt) < 0))) {
      throw new Error('Invalid transaction')
    }
    return {
      id: 'row-' + index, date, amount_zec, memo, rate_kzt: rate_kzt ?? null,
      amount_kzt: rate_kzt == null ? null : amount_kzt ?? null,
    }
  })
  summarize(payments)
  return payments.sort((a, b) => b.date.localeCompare(a.date))
}

export async function importPayments(key: string, period: Period, signal: AbortSignal) {
  if (!transactions || !adapters.importRequest || !adapters.extractRows) throw new Error('Not configured')
  const response = await request(transactions, adapters.importRequest(key, period), signal)
  return parsePayments(adapters.extractRows(await response.json()), period)
}

export async function fetchWorkbook(report: Report, signal: AbortSignal) {
  if (!excel || !adapters.reportRequest) throw new Error('Not configured')
  const response = await request(excel, adapters.reportRequest(report), signal)
  if (!response.headers.get('Content-Type')?.startsWith('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')) {
    throw new Error('Invalid document type')
  }
  return response.blob()
}
