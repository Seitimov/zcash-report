import type { Assignments, Order, Payment, Status } from '../types'
import { zats } from './finance'

export interface Match {
  order?: Order
  payments: Payment[]
  received: number
  status: Status
}
export function reconcile(orders: Order[], payments: Payment[], manual: Assignments = {}): Match[] {
  const groups = new Map(orders.map(order => [order.number, [] as Payment[]]))
  const unmatched: Match[] = []
  for (const payment of payments) {
    const memo = payment.memo.trim()
    // Only an unambiguous, complete order reference qualifies for automatic matching.
    const reference = /^(?:(?:order|заказ|тапсырыс)\s*[#№]?\s*|[#№]\s*)(\d+)$/iu.exec(memo)
    const id = manual[payment.id] ?? reference?.[1].padStart(3, '0')
    const group = id && groups.get(id)
    if (group) group.push(payment)
    else unmatched.push({ payments: [payment], received: payment.amount_zec, status: 'unmatched' })
  }
  const matches = orders.map((order): Match => {
    const items = groups.get(order.number)!
    const total = items.reduce((sum, payment) => sum + zats(payment.amount_zec), 0)
    const expected = zats(order.expected)
    return {
      order, payments: items, received: total / 100_000_000,
      status: total === 0 ? 'unpaid' : total < expected ? 'partial' : total === expected ? 'paid' : 'overpaid',
    }
  })
  return matches.concat(unmatched)
}
