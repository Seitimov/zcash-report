import { test } from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync, strFromU8 } from 'fflate'
import { demoPayments } from '../src/data/demo'
import { orders } from '../src/data/orders'
import { filterPeriod, isDate, presetPeriod, shift } from '../src/utils/dates'
import { dailyRevenue, summarize, tiyn, zats } from '../src/utils/finance'
import { reconcile } from '../src/utils/reconcile'
import { demoWorkbook } from '../src/services/workbook'
import { parsePayments } from '../src/services/api'
import { messages } from '../src/locales/messages'

const date = '2026-12-19'
const period = presetPeriod('month',date)
const payments = demoPayments(date)
const sample = payments[0]

test('inclusive reporting periods cross months, years and leap days', () => {
  assert.equal(presetPeriod('week','2027-01-03').start,'2026-12-28')
  assert.equal(presetPeriod('current',date).start,'2026-12-01')
  assert.equal(shift('2024-03-01',-1),'2024-02-29')
  assert.ok(!isDate('2026-02-29'))
  assert.equal(filterPeriod(payments,period).length,18)
  assert.equal(filterPeriod(payments,presetPeriod('week',date)).length,6)
  assert.deepEqual(summarize(filterPeriod(payments,presetPeriod('today',date))),
    { kzt:129600, zec:1.2, count:2, missing:0 })
  assert.equal(filterPeriod(payments,{ preset:'custom',start:'2026-12-02',end:'2026-12-02' }).length,0)
})

test('fixed-point totals and all daily buckets agree with the source rows', () => {
  const totals = summarize(payments)
  assert.deepEqual(totals,{ zec:13.37,kzt:1396930,count:18,missing:0 })
  for (const p of payments) assert.equal(tiyn(p.amount_kzt!),Math.round(p.rate_kzt! * p.amount_zec * 100))
  const days = dailyRevenue(payments,period)
  assert.equal(days.length,30)
  assert.equal(days.at(-1)?.kzt,129600)
  assert.equal(days.reduce((sum,day) => sum+day.kzt!,0),totals.kzt)
  assert.equal(zats(.00000001),1)
  assert.throws(() => zats(.000000001))
  assert.throws(() => tiyn(.123))
  assert.deepEqual(summarize([]),{ kzt:0, zec:0, count:0, missing:0 })
})

test('a missing rate creates a gap, never a fictitious conversion', () => {
  const rows = parsePayments([{ ...sample, rate_kzt:undefined }, payments[2]],period)
  assert.equal(rows[0].amount_kzt,null)
  assert.equal(summarize(rows).kzt,null)
  assert.equal(summarize(rows).zec,1.75)
  assert.equal(dailyRevenue(rows,period).at(-1)?.kzt,null)
  assert.equal(dailyRevenue(rows,period).at(-2)?.kzt,134325)
  assert.throws(() => parsePayments([{ ...sample, date:'2026-11-31' }],period))
  assert.throws(() => parsePayments([{ ...sample, amount_zec:-1 }],period))
  assert.throws(() => parsePayments([{ ...sample, rate_kzt:0 }],period))
  assert.throws(() => parsePayments([{ ...sample, amount_kzt:'54000' }],period))
})

test('memo reconciliation accounts for split payments, exact matches and overpayments', () => {
  const matches = reconcile(orders,payments)
  assert.deepEqual(matches.slice(0,5).map(m => m.status),['paid','partial','unpaid','overpaid','paid'])
  assert.equal(matches[4].received,.55)
  assert.equal(matches[4].payments.length,2)
  assert.equal(matches.filter(m => m.status === 'unmatched').length,4)
  assert.equal(reconcile(orders,[{...sample, memo:'Заказ 15'}])[0].status,'paid')
})

test('manual review is explicit and cannot count the same receipt twice', () => {
  const ambiguous = payments[7]
  for (const memo of ['', '015', 'Order #015 and #011', 'Order #1234']) {
    assert.equal(reconcile(orders,[{...sample,memo}]).at(-1)?.status,'unmatched')
  }
  const reviewed = reconcile(orders,payments,{ [ambiguous.id]:'020' })
  assert.equal(reviewed.find(m => m.order?.number === '020')?.status,'paid')
  assert.equal(reviewed.flatMap(m => m.payments).length,18)
  assert.equal(reconcile(orders,[sample],{ [sample.id]:'' })[0].status,'unpaid')
})

test('XLSX packages numeric totals and untrusted memos as inert strings',async () => {
  const rows = ['=1+1', '+SUM(A1)', '-3', '@name', '\t=2', '<f>1</f> & "txt"'].map(memo => ({...sample,memo}))
  const blob = demoWorkbook({ period, payments:rows, totals:summarize(rows), language:'en' },key => messages[key][0])
  const parts = unzipSync(new Uint8Array(await blob.arrayBuffer()))
  const sheet = strFromU8(parts['xl/worksheets/sheet1.xml'])
  assert.ok(parts['xl/workbook.xml'])
  assert.ok(!sheet.includes('<f>'))
  assert.match(sheet,/inlineStr.*=1\+1/)
  assert.ok(sheet.includes('&lt;f&gt;1&lt;/f&gt; &amp;'))
  assert.ok(sheet.includes('<v>324000</v>'))
})
