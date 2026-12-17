'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { money, parseMoney } from '@/lib/money'
import { BTN_GHOST, BTN_PRIMARY, INPUT, LABEL } from './ui'

type Product = { id: number; name: string; priceCents: number; stock: number | null }
type Draft = { name: string; price: string; stock: string }

const empty: Draft = { name: '', price: '', stock: '' }

function toBody(d: Draft): { body?: object; error?: string } {
  const name = d.name.trim()
  if (!name) return { error: 'Give the product a name.' }
  const price = parseMoney(d.price)
  if (price === null || price < 1 || price > 1_000_000) return { error: 'Enter a price from $0.01 to $10,000.' }
  let stock: number | null = null
  if (d.stock.trim() !== '') {
    stock = Number(d.stock)
    if (!Number.isInteger(stock) || stock < 0 || stock > 100_000) return { error: 'Stock is a whole number, or empty.' }
  }
  return { body: { name, priceCents: price, stock } }
}

async function send(url: string, method: string, body?: object) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const out = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(out.error ?? 'That didn’t work. Try again.')
  return out
}

export function ProductsManager({ products }: { products: Product[] }) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft>(empty)
  const [editing, setEditing] = useState<number | null>(null)
  const [edit, setEdit] = useState<Draft>(empty)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      router.refresh()
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault()
    const { body, error } = toBody(draft)
    if (error) return setError(error)
    if (await run(() => send('/api/products', 'POST', body))) setDraft(empty)
  }

  async function save(id: number) {
    const { body, error } = toBody(edit)
    if (error) return setError(error)
    if (await run(() => send(`/api/products/${id}`, 'PUT', body))) setEditing(null)
  }

  return (
    <div className="space-y-6">
      <form onSubmit={add} className="card p-5" aria-labelledby="add">
        <h2 id="add" className="mb-3 font-semibold tracking-[-0.01em] text-ink">
          Add a product
        </h2>
        <div className="grid gap-3 sm:grid-cols-[1fr_130px_130px_auto] sm:items-end">
          <Field id="n" label="Name">
            <input id="n" className={INPUT} maxLength={60} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Flat white" autoComplete="off" />
          </Field>
          <Field id="p" label="Price">
            <input id="p" className={INPUT} inputMode="decimal" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} placeholder="0.00" autoComplete="off" />
          </Field>
          <Field id="s" label="Stock">
            <input id="s" className={INPUT} inputMode="numeric" value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} placeholder="Untracked" autoComplete="off" />
          </Field>
          <button type="submit" className={BTN_PRIMARY} disabled={busy}>
            Add
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-down">
            {error}
          </p>
        )}
      </form>

      <div className="card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-tint/50 text-xs uppercase tracking-[0.08em] text-muted">
            <tr>
              <th className="px-5 py-3 font-medium">Product</th>
              <th className="px-3 py-3 text-right font-medium">Price</th>
              <th className="px-3 py-3 text-right font-medium">Stock</th>
              <th className="px-5 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {products.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-muted">
                  No products yet.
                </td>
              </tr>
            )}
            {products.map((p) =>
              editing === p.id ? (
                <tr key={p.id} className="bg-accent-soft/30">
                  <td className="px-5 py-2">
                    <input aria-label="Name" className={INPUT} maxLength={60} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                  </td>
                  <td className="px-3 py-2">
                    <input aria-label="Price" className={`${INPUT} text-right`} inputMode="decimal" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} />
                  </td>
                  <td className="px-3 py-2">
                    <input aria-label="Stock" className={`${INPUT} text-right`} inputMode="numeric" value={edit.stock} onChange={(e) => setEdit({ ...edit, stock: e.target.value })} placeholder="Untracked" />
                  </td>
                  <td className="whitespace-nowrap px-5 py-2 text-right">
                    <button type="button" className={`${BTN_GHOST} mr-2`} onClick={() => setEditing(null)} disabled={busy}>
                      Cancel
                    </button>
                    <button type="button" className={BTN_PRIMARY} onClick={() => save(p.id)} disabled={busy}>
                      Save
                    </button>
                  </td>
                </tr>
              ) : (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-medium text-ink">{p.name}</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">{money(p.priceCents)}</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-muted">{p.stock ?? '—'}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    <button
                      type="button"
                      className="mr-3 text-sm text-accent hover:text-accent-strong"
                      onClick={() => {
                        setEditing(p.id)
                        setError(null)
                        setEdit({ name: p.name, price: (p.priceCents / 100).toFixed(2), stock: p.stock === null ? '' : String(p.stock) })
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="text-sm text-down hover:underline"
                      disabled={busy}
                      onClick={() => run(() => send(`/api/products/${p.id}`, 'DELETE'))}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      {children}
    </div>
  )
}
