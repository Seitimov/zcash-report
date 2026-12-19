export type Language = 'en' | 'ru' | 'kk'
export type Theme = 'light' | 'dark'
export type Preset = 'today' | 'week' | 'month' | 'current' | 'custom'
export interface Period {
  start: string
  end: string
  preset: Preset
}

export interface Transaction {
  date: string
  amount_zec: number
  memo: string
  rate_kzt: number | null
  amount_kzt: number | null
}

// Row identity is local to one import and never implies a blockchain txid.
export interface Payment extends Transaction { id: string }
export interface Totals { zec: number; kzt: number | null; count: number; missing: number }
export interface Report {
  period: Period
  payments: Payment[]
  totals: Totals
  language: Language
}
export interface Order { number: string; expected: number }
export type Status = 'paid' | 'partial' | 'unpaid' | 'overpaid' | 'unmatched'
export type Assignments = Record<string, string | undefined>
export interface Session {
  mode: 'demo' | 'live'
  payments: Payment[]
  coverage?: Period
}
