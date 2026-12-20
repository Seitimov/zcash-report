import { test } from 'node:test'
import assert from 'node:assert/strict'
import { adapters, parsePayments } from '../src/services/api'
import type { Period, Report } from '../src/types'

const period: Period = { preset: 'custom', start: '2026-12-01', end: '2026-12-31' }

// Shape of a real POST /report response from server.py (testnet payment, 2026-12-20).
const serverResponse = {
  payments: [{
    date: '2026-12-20', timestamp_utc: '2026-12-20T08:02:40Z', amount_zec: 0.125, memo: '',
    zec_usd: 679.9, usd_kzt: 463.02, rate_kzt: 314808.81, amount_kzt: 39351.1,
  }],
  totals: { count: 1, total_zec: 0.125, total_kzt: 39351.1, date_from: '2026-12-20', date_to: '2026-12-20' },
}

async function body(value: BodyInit) {
  assert.ok(value instanceof Blob)
  assert.equal(value.type, 'application/json')
  return JSON.parse(await value.text())
}

test('import request sends the key and period as JSON to POST /report', async () => {
  assert.deepEqual(await body(adapters.importRequest!('uviewtest1example', period)),
    { viewing_key: 'uviewtest1example', start: '2026-12-01', end: '2026-12-31' })
})

test('server rows are extracted and validated', () => {
  const rows = adapters.extractRows!(serverResponse)
  const payments = parsePayments(rows, period)
  assert.equal(payments.length, 1)
  assert.deepEqual({ ...payments[0], id: undefined }, {
    id: undefined, date: '2026-12-20', amount_zec: 0.125, memo: '', rate_kzt: 314808.81, amount_kzt: 39351.1,
  })
  assert.throws(() => adapters.extractRows!({ detail: 'error' }))
  assert.throws(() => adapters.extractRows!(null))
})

test('Excel request repeats only the rows, never the viewing key', async () => {
  const report: Report = {
    period, language: 'ru',
    payments: parsePayments(adapters.extractRows!(serverResponse), period),
    totals: { zec: 0.125, kzt: 39351.1, count: 1, missing: 0 },
  }
  const sent = await body(adapters.reportRequest!(report))
  assert.deepEqual(sent, {
    start: '2026-12-01', end: '2026-12-31',
    payments: [{ date: '2026-12-20', amount_zec: 0.125, memo: '' }],
  })
  assert.ok(!JSON.stringify(sent).includes('uview'))
})
