// Time per order, measured only with this plugin's own clock: from `start` to the
// delivery draft. It reads no chat logs and no other files.
// Orders tracked before 0.9.25 may still hold token and cost figures from the
// older version; those stay in the totals of those orders.

// One work session between two times, in minutes.
export function measure({from, to}) {
  return {minutes: Math.round((to - from) / 6000) / 10}
}

const median = (xs) => {
  const v = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b)
  if (!v.length) return null
  const m = v.length >> 1
  return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) * 50) / 100
}

// Add up every work session of one order.
export function orderTotals(order) {
  const s = order.sessions || []
  const add = (f) => Math.round(s.reduce((n, x) => n + (f(x) || 0), 0) * 100) / 100
  return {
    minutes: add((x) => x.minutes),
    active_minutes: s.some((x) => x.active_minutes != null) ? add((x) => x.active_minutes) : null,
    tokens: s.some((x) => x.tokens) ? add((x) => x.tokens?.total) : null, est_cost_usd: s.some((x) => x.est_cost_usd != null) ? add((x) => x.est_cost_usd) : null,
    rounds: s.length,
  }
}

// Reference figures for quoting, per service, from orders already delivered.
// rate: the creator's own target per hour of their time, in the order currency.
export function quoteStats(ledger, {service, rate} = {}) {
  const orders = Object.entries(ledger.orders || {})
    .filter(([, o]) => o.sessions?.length && (!service || (o.service || '').toLowerCase() === service.toLowerCase()))
  const groups = new Map()
  for (const [id, o] of orders) {
    const key = o.service || '(no service name)'
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push({id, ...o, totals: orderTotals(o)})
  }
  return [...groups].map(([name, list]) => {
    const t = list.map((o) => o.totals)
    const row = {
      service: name, orders: list.length,
      median_minutes: median(t.map((x) => x.minutes)),
      median_active_minutes: median(t.map((x) => x.active_minutes)),
      median_tokens: median(t.map((x) => x.tokens)),
      median_cost_usd: median(t.map((x) => x.est_cost_usd)),
      median_rounds: median(t.map((x) => x.rounds)),
      prices_charged: [...new Set(list.map((o) => o.price && `${o.price} ${o.currency || ''}`.trim()).filter(Boolean))],
      enough_data: list.length >= 3,
    }
    if (rate > 0 && row.median_minutes != null) {
      const raw = (row.median_minutes / 60) * rate + (row.median_cost_usd || 0)
      row.reference_price = Math.max(5, Math.ceil(raw / 5) * 5)
    }
    return row
  })
}
