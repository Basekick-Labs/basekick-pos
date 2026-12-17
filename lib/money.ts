const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

/** Cents as dollars: 1250 → "$12.50". */
export function money(cents: number): string {
  return usd.format(cents / 100)
}

/** "12.5", "$12.50", "12" → cents; null when it isn't an amount. */
export function parseMoney(s: string): number | null {
  const t = s.replace(/[$,\s]/g, '')
  if (!/^\d{1,7}(\.\d{0,2})?$/.test(t)) return null
  const [d, f = ''] = t.split('.')
  return Number(d) * 100 + Number((f + '00').slice(0, 2))
}
