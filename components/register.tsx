'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { money, parseMoney } from '@/lib/money'
import { BTN_GHOST, BTN_PRIMARY, INPUT, LABEL } from './ui'

type Product = { id: number; name: string; priceCents: number; stock: number | null }
type Line = { key: string; productId: number | null; name: string; priceCents: number; qty: number }
type Sale = {
  id: number
  createdAt: string
  totalCents: number
  itemCount: number
  method: 'cash' | 'card'
  tenderedCents: number | null
  changeCents: number | null
  lines: { name: string; unitCents: number; qty: number; lineCents: number }[]
}

let seq = 0

export function Register({ products }: { products: Product[] }) {
  const router = useRouter()
  const [lines, setLines] = useState<Line[]>([])
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [quickError, setQuickError] = useState<string | null>(null)
  const [paying, setPaying] = useState(false)
  const [sale, setSale] = useState<Sale | null>(null)

  const total = useMemo(() => lines.reduce((n, l) => n + l.priceCents * l.qty, 0), [lines])
  const count = useMemo(() => lines.reduce((n, l) => n + l.qty, 0), [lines])

  function inCart(id: number) {
    return lines.filter((l) => l.productId === id).reduce((n, l) => n + l.qty, 0)
  }

  function addProduct(p: Product) {
    if (p.stock !== null && inCart(p.id) >= p.stock) return
    setLines((ls) => {
      const i = ls.findIndex((l) => l.productId === p.id)
      if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, qty: Math.min(99, l.qty + 1) } : l))
      return [...ls, { key: `p${p.id}`, productId: p.id, name: p.name, priceCents: p.priceCents, qty: 1 }]
    })
  }

  function addQuick(e: React.FormEvent) {
    e.preventDefault()
    const n = name.trim()
    const cents = parseMoney(price)
    if (!n) return setQuickError('Give the item a name.')
    if (n.length > 60) return setQuickError('Names are up to 60 characters.')
    if (cents === null || cents < 1 || cents > 1_000_000) return setQuickError('Enter a price from $0.01 to $10,000.')
    setLines((ls) => [...ls, { key: `q${++seq}`, productId: null, name: n, priceCents: cents, qty: 1 }])
    setName('')
    setPrice('')
    setQuickError(null)
  }

  function setQty(key: string, qty: number) {
    setLines((ls) =>
      ls.flatMap((l) => {
        if (l.key !== key) return [l]
        if (qty < 1) return []
        const p = l.productId === null ? null : products.find((x) => x.id === l.productId)
        const max = Math.min(99, p?.stock ?? 99)
        return [{ ...l, qty: Math.min(qty, max) }]
      }),
    )
  }

  function done(s: Sale) {
    setSale(s)
    setPaying(false)
    setLines([])
    router.refresh() // stock changed
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      {/* Products and quick sale */}
      <div className="space-y-6">
        <form onSubmit={addQuick} className="card p-5" aria-labelledby="quick">
          <h2 id="quick" className="mb-3 font-semibold tracking-[-0.01em] text-ink">
            Quick sale
          </h2>
          <div className="grid gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
            <div>
              <label htmlFor="q-name" className={LABEL}>
                Item
              </label>
              <input
                id="q-name"
                className={INPUT}
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                placeholder="Anything: a haircut, a bike repair…"
                autoComplete="off"
              />
            </div>
            <div>
              <label htmlFor="q-price" className={LABEL}>
                Price
              </label>
              <input
                id="q-price"
                className={INPUT}
                value={price}
                inputMode="decimal"
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00"
                autoComplete="off"
              />
            </div>
            <button type="submit" className={BTN_PRIMARY}>
              Add
            </button>
          </div>
          {quickError && (
            <p role="alert" className="mt-2 text-sm text-down">
              {quickError}
            </p>
          )}
        </form>

        <section aria-labelledby="catalog">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="catalog" className="font-semibold tracking-[-0.01em] text-ink">
              Products
            </h2>
            <Link href="/products" className="text-sm text-accent hover:text-accent-strong">
              Manage
            </Link>
          </div>
          {products.length === 0 ? (
            <p className="card p-5 text-sm text-body">
              No products yet. <Link href="/products" className="text-accent">Add one</Link>, or use a quick sale.
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {products.map((p) => {
                const left = p.stock === null ? null : p.stock - inCart(p.id)
                const out = left !== null && left <= 0
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => addProduct(p)}
                      disabled={out}
                      className="card flex h-full w-full flex-col items-start gap-2 p-4 text-left transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[var(--shadow-card-hover)] active:translate-y-0 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="line-clamp-2 font-medium leading-snug text-ink">{p.name}</span>
                      <span className="mt-auto flex w-full items-center justify-between gap-2">
                        <span className="font-mono text-sm text-accent-strong">{money(p.priceCents)}</span>
                        {left !== null && (
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                              out ? 'bg-down-soft text-down' : left <= 3 ? 'bg-warn-soft text-warn' : 'bg-tint text-muted'
                            }`}
                          >
                            {out ? 'Out' : `${left} left`}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Cart */}
      <aside aria-labelledby="cart" className="lg:sticky lg:top-28 lg:self-start">
        <div className="card flex flex-col">
          <div className="flex items-baseline justify-between border-b border-line px-5 py-4">
            <h2 id="cart" className="font-semibold tracking-[-0.01em] text-ink">
              Current sale
            </h2>
            <span className="font-mono text-xs text-muted">
              {count} item{count === 1 ? '' : 's'}
            </span>
          </div>
          {lines.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">Tap a product or add a quick item.</p>
          ) : (
            <ul className="max-h-[46vh] divide-y divide-line overflow-y-auto">
              {lines.map((l) => (
                <li key={l.key} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{l.name}</p>
                    <p className="font-mono text-xs text-muted">{money(l.priceCents)} each</p>
                  </div>
                  <div className="flex items-center gap-1" role="group" aria-label={`Quantity of ${l.name}`}>
                    <button
                      type="button"
                      onClick={() => setQty(l.key, l.qty - 1)}
                      className="h-7 w-7 rounded-full border border-line-strong text-ink hover:bg-tint"
                      aria-label="One less"
                    >
                      −
                    </button>
                    <span className="w-7 text-center font-mono text-sm tabular-nums">{l.qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty(l.key, l.qty + 1)}
                      className="h-7 w-7 rounded-full border border-line-strong text-ink hover:bg-tint"
                      aria-label="One more"
                    >
                      +
                    </button>
                  </div>
                  <span className="w-20 text-right font-mono text-sm tabular-nums text-ink">
                    {money(l.priceCents * l.qty)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-line px-5 py-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-muted">Total</span>
              <span className="font-mono text-3xl font-semibold tabular-nums tracking-[-0.02em] text-ink">
                {money(total)}
              </span>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className={`${BTN_GHOST} flex-1`}
                onClick={() => setLines([])}
                disabled={lines.length === 0}
              >
                Clear
              </button>
              <button
                type="button"
                className={`${BTN_PRIMARY} flex-[2]`}
                onClick={() => setPaying(true)}
                disabled={lines.length === 0}
              >
                Charge {lines.length > 0 && money(total)}
              </button>
            </div>
          </div>
        </div>
      </aside>

      {paying && <Payment lines={lines} total={total} onClose={() => setPaying(false)} onDone={done} />}
      {sale && <Receipt sale={sale} onClose={() => setSale(null)} />}
    </div>
  )
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-night/50 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div className="card w-full max-w-md overflow-hidden">{children}</div>
    </div>
  )
}

function Payment({
  lines,
  total,
  onClose,
  onDone,
}: {
  lines: Line[]
  total: number
  onClose: () => void
  onDone: (s: Sale) => void
}) {
  const [method, setMethod] = useState<'cash' | 'card'>('cash')
  const [tendered, setTendered] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cents = parseMoney(tendered)
  const change = cents !== null ? cents - total : null
  const quick = Array.from(new Set([total, ...[500, 1000, 2000, 5000, 10000].map((s) => Math.ceil(total / s) * s)])).slice(0, 5)
  const ready = method === 'card' || (cents !== null && cents >= total)

  async function pay() {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method,
          tenderedCents: method === 'cash' ? cents : undefined,
          lines: lines.map((l) =>
            l.productId !== null
              ? { productId: l.productId, qty: l.qty }
              : { name: l.name, priceCents: l.priceCents, qty: l.qty },
          ),
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error ?? 'The sale didn’t go through. Try again.')
      onDone(body as Sale)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <Modal title="Payment" onClose={onClose}>
      <div className="border-b border-line px-6 py-5">
        <p className="text-sm text-muted">Amount due</p>
        <p className="font-mono text-4xl font-semibold tabular-nums tracking-[-0.02em] text-ink">{money(total)}</p>
      </div>
      <div className="space-y-5 px-6 py-5">
        <div className="grid grid-cols-2 gap-2 rounded-full border border-line bg-tint/70 p-1" role="radiogroup" aria-label="Payment method">
          {(['cash', 'card'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={method === m}
              onClick={() => setMethod(m)}
              className={`rounded-full py-2 text-sm font-medium capitalize transition-colors ${
                method === m ? 'bg-white text-ink shadow-[0_1px_2px_rgb(15_39_26/0.08)]' : 'text-muted hover:text-ink'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {method === 'cash' ? (
          <div>
            <label htmlFor="tendered" className={LABEL}>
              Cash received
            </label>
            <input
              id="tendered"
              className={INPUT}
              value={tendered}
              inputMode="decimal"
              autoFocus
              onChange={(e) => setTendered(e.target.value)}
              placeholder={(total / 100).toFixed(2)}
              autoComplete="off"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {quick.map((q) => (
                <button key={q} type="button" className={BTN_GHOST} onClick={() => setTendered((q / 100).toFixed(2))}>
                  {q === total ? 'Exact' : money(q)}
                </button>
              ))}
            </div>
            <p className="mt-4 flex items-baseline justify-between text-sm">
              <span className="text-muted">Change</span>
              <span className={`font-mono text-xl tabular-nums ${change !== null && change < 0 ? 'text-down' : 'text-ink'}`}>
                {change === null ? '—' : change < 0 ? `${money(-change)} short` : money(change)}
              </span>
            </p>
          </div>
        ) : (
          <p className="rounded-xl border border-line bg-tint/60 px-4 py-3 text-sm text-body">
            Card payments are simulated: nothing is charged and no card details are asked for.
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-down">
            {error}
          </p>
        )}

        <div className="flex gap-2">
          <button type="button" className={`${BTN_GHOST} flex-1`} onClick={onClose} disabled={busy}>
            Back
          </button>
          <button type="button" className={`${BTN_PRIMARY} flex-[2]`} onClick={pay} disabled={!ready || busy}>
            {busy ? 'Processing…' : method === 'card' ? 'Approve card' : 'Complete sale'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function Receipt({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  return (
    <Modal title="Sale complete" onClose={onClose}>
      <div className="flex items-center gap-3 border-b border-line bg-accent-soft/60 px-6 py-4">
        <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white">
          ✓
        </span>
        <div>
          <p className="font-semibold text-ink">Sale #{sale.id} complete</p>
          <p className="text-sm text-body">
            {sale.method === 'cash' ? `Change due: ${money(sale.changeCents ?? 0)}` : 'Card approved (simulated)'}
          </p>
        </div>
      </div>
      <div className="receipt max-h-[40vh] space-y-1 overflow-y-auto px-6 py-4 text-sm">
        {sale.lines.map((l, i) => (
          <p key={i} className="flex justify-between gap-4">
            <span className="truncate">
              {l.qty} × {l.name}
            </span>
            <span className="tabular-nums">{money(l.lineCents)}</span>
          </p>
        ))}
        <hr className="my-2" />
        <p className="flex justify-between font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{money(sale.totalCents)}</span>
        </p>
      </div>
      <div className="flex gap-2 border-t border-line px-6 py-4">
        <Link href={`/sales/${sale.id}`} className={`${BTN_GHOST} flex-1`}>
          Receipt
        </Link>
        <button type="button" className={`${BTN_PRIMARY} flex-[2]`} onClick={onClose} autoFocus>
          New sale
        </button>
      </div>
    </Modal>
  )
}
