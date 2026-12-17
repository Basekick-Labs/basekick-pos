import 'server-only'
import { db, tx } from './db'

export const MAX_PRODUCTS = 200
export const MAX_SALES_PER_DAY = 5000
export const MAX_LINES = 50
export const MAX_QTY = 99
export const MAX_PRICE = 1_000_000 // $10,000.00
export const MAX_TENDER = 10_000_000 // $100,000.00

export class PosError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export type Product = { id: number; name: string; priceCents: number; stock: number | null }

export type SaleLine = { name: string; unitCents: number; qty: number; lineCents: number; productId: number | null }

export type Sale = {
  id: number
  createdAt: string
  totalCents: number
  itemCount: number
  method: 'cash' | 'card'
  tenderedCents: number | null
  changeCents: number | null
  lines: SaleLine[]
}

export type SaleSummary = Omit<Sale, 'lines'> & { firstItems: string }

// ---------- validation ----------

export function cleanName(v: unknown): string {
  if (typeof v !== 'string') throw new PosError(400, 'A name is required.')
  // Collapse whitespace and drop control characters.
  const s = v.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim()
  if (s.length < 1 || s.length > 60) throw new PosError(400, 'Names are 1 to 60 characters.')
  return s
}

export function cleanCents(v: unknown, max = MAX_PRICE): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > max)
    throw new PosError(400, `Prices are between $0.01 and $${(max / 100).toLocaleString('en-US')}.`)
  return v
}

function cleanStock(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 100_000)
    throw new PosError(400, 'Stock is a whole number from 0 to 100,000, or empty for untracked.')
  return v
}

function cleanId(v: unknown): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 1) throw new PosError(400, 'Unknown product.')
  return v
}

// ---------- products ----------

export async function listProducts(): Promise<Product[]> {
  const { rows } = await (await db()).query<{ id: string; name: string; price_cents: number; stock: number | null }>(
    'SELECT id, name, price_cents, stock FROM products WHERE active ORDER BY name',
  )
  return rows.map((r) => ({ id: Number(r.id), name: r.name, priceCents: r.price_cents, stock: r.stock }))
}

export async function createProduct(body: Record<string, unknown>): Promise<Product> {
  const name = cleanName(body.name)
  const price = cleanCents(body.priceCents)
  const stock = cleanStock(body.stock)
  return tx(async (c) => {
    // Serialize creates so the cap holds under concurrency.
    await c.query('LOCK TABLE products IN SHARE ROW EXCLUSIVE MODE')
    const { rows: n } = await c.query<{ n: string }>('SELECT count(*) AS n FROM products WHERE active')
    if (Number(n[0].n) >= MAX_PRODUCTS) throw new PosError(429, `The demo holds at most ${MAX_PRODUCTS} products.`)
    const { rows } = await c.query<{ id: string }>(
      'INSERT INTO products (name, price_cents, stock) VALUES ($1, $2, $3) RETURNING id',
      [name, price, stock],
    )
    return { id: Number(rows[0].id), name, priceCents: price, stock }
  })
}

export async function updateProduct(id: number, body: Record<string, unknown>): Promise<Product> {
  const name = cleanName(body.name)
  const price = cleanCents(body.priceCents)
  const stock = cleanStock(body.stock)
  const { rowCount } = await (await db()).query(
    'UPDATE products SET name = $2, price_cents = $3, stock = $4 WHERE id = $1 AND active',
    [id, name, price, stock],
  )
  if (!rowCount) throw new PosError(404, 'That product is gone.')
  return { id, name, priceCents: price, stock }
}

export async function deleteProduct(id: number) {
  // Soft delete: past receipts keep their lines.
  const { rowCount } = await (await db()).query('UPDATE products SET active = false WHERE id = $1 AND active', [id])
  if (!rowCount) throw new PosError(404, 'That product is gone.')
}

// ---------- checkout ----------

type CartLine = { productId?: unknown; name?: unknown; priceCents?: unknown; qty?: unknown }

export async function checkout(body: Record<string, unknown>): Promise<Sale> {
  const raw = body.lines
  if (!Array.isArray(raw) || raw.length === 0) throw new PosError(400, 'The cart is empty.')
  if (raw.length > MAX_LINES) throw new PosError(400, `A sale has at most ${MAX_LINES} lines.`)
  const method = body.method
  if (method !== 'cash' && method !== 'card') throw new PosError(400, 'Pay by cash or card.')

  const parsed = (raw as CartLine[]).map((l) => {
    const qty = l?.qty
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY)
      throw new PosError(400, `Quantities are 1 to ${MAX_QTY}.`)
    if (l.productId !== undefined && l.productId !== null) return { productId: cleanId(l.productId), qty }
    return { productId: null, name: cleanName(l.name), priceCents: cleanCents(l.priceCents), qty }
  })

  return tx(async (c) => {
    const { rows: today } = await c.query<{ n: string }>(
      "SELECT count(*) AS n FROM sales WHERE created_at >= date_trunc('day', now())",
    )
    if (Number(today[0].n) >= MAX_SALES_PER_DAY)
      throw new PosError(429, 'The demo reached its sales for today. It resets at 04:00 UTC.')

    const lines: SaleLine[] = []
    for (const l of parsed) {
      if (l.productId === null) {
        lines.push({ productId: null, name: l.name!, unitCents: l.priceCents!, qty: l.qty, lineCents: l.priceCents! * l.qty })
        continue
      }
      // Priced from the database; stock taken only if there's enough.
      const { rows } = await c.query<{ name: string; price_cents: number; stock: number | null }>(
        `UPDATE products SET stock = CASE WHEN stock IS NULL THEN NULL ELSE stock - $2 END
          WHERE id = $1 AND active AND (stock IS NULL OR stock >= $2)
          RETURNING name, price_cents, stock`,
        [l.productId, l.qty],
      )
      if (rows.length === 0) {
        const { rows: p } = await c.query<{ name: string; stock: number | null }>(
          'SELECT name, stock FROM products WHERE id = $1 AND active',
          [l.productId],
        )
        if (p.length === 0) throw new PosError(409, 'A product in the cart was removed. Take it out and try again.')
        throw new PosError(409, `Only ${p[0].stock} ${p[0].name} left in stock.`)
      }
      const r = rows[0]
      lines.push({ productId: l.productId, name: r.name, unitCents: r.price_cents, qty: l.qty, lineCents: r.price_cents * l.qty })
    }

    const total = lines.reduce((n, l) => n + l.lineCents, 0)
    const items = lines.reduce((n, l) => n + l.qty, 0)
    let tendered: number | null = null
    let change: number | null = null
    if (method === 'cash') {
      tendered = cleanCents(body.tenderedCents, MAX_TENDER)
      if (tendered < total) throw new PosError(400, 'The cash given is less than the total.')
      change = tendered - total
    }

    const { rows: s } = await c.query<{ id: string; created_at: Date }>(
      `INSERT INTO sales (total_cents, item_count, method, tendered_cents, change_cents)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, created_at`,
      [total, items, method, tendered, change],
    )
    const saleId = Number(s[0].id)
    await c.query(
      `INSERT INTO sale_items (sale_id, line, product_id, name, unit_cents, qty, line_cents)
       SELECT $1, * FROM unnest($2::int[], $3::bigint[], $4::text[], $5::int[], $6::int[], $7::int[])`,
      [
        saleId,
        lines.map((_, i) => i + 1),
        lines.map((l) => l.productId),
        lines.map((l) => l.name),
        lines.map((l) => l.unitCents),
        lines.map((l) => l.qty),
        lines.map((l) => l.lineCents),
      ],
    )
    return {
      id: saleId,
      createdAt: s[0].created_at.toISOString(),
      totalCents: total,
      itemCount: items,
      method,
      tenderedCents: tendered,
      changeCents: change,
      lines,
    }
  })
}

// ---------- sales ----------

export async function getSale(id: number): Promise<Sale | null> {
  const pool = await db()
  const { rows } = await pool.query<{
    id: string
    created_at: Date
    total_cents: number
    item_count: number
    method: 'cash' | 'card'
    tendered_cents: number | null
    change_cents: number | null
  }>('SELECT * FROM sales WHERE id = $1', [id])
  if (rows.length === 0) return null
  const r = rows[0]
  const { rows: li } = await pool.query<{
    product_id: string | null
    name: string
    unit_cents: number
    qty: number
    line_cents: number
  }>('SELECT product_id, name, unit_cents, qty, line_cents FROM sale_items WHERE sale_id = $1 ORDER BY line', [id])
  return {
    id: Number(r.id),
    createdAt: r.created_at.toISOString(),
    totalCents: r.total_cents,
    itemCount: r.item_count,
    method: r.method,
    tenderedCents: r.tendered_cents,
    changeCents: r.change_cents,
    lines: li.map((l) => ({
      productId: l.product_id === null ? null : Number(l.product_id),
      name: l.name,
      unitCents: l.unit_cents,
      qty: l.qty,
      lineCents: l.line_cents,
    })),
  }
}

export async function salesOverview(limit = 50) {
  const pool = await db()
  const [stats, recent, top] = await Promise.all([
    pool.query<{ n: string; total: string | null }>(
      "SELECT count(*) AS n, sum(total_cents) AS total FROM sales WHERE created_at >= date_trunc('day', now())",
    ),
    pool.query<{
      id: string
      created_at: Date
      total_cents: number
      item_count: number
      method: 'cash' | 'card'
      tendered_cents: number | null
      change_cents: number | null
      first_items: string | null
    }>(
      `SELECT s.*, (SELECT string_agg(i.name, ', ' ORDER BY i.line) FROM sale_items i WHERE i.sale_id = s.id AND i.line <= 3) AS first_items
         FROM sales s ORDER BY s.created_at DESC LIMIT $1`,
      [limit],
    ),
    pool.query<{ name: string; qty: string; cents: string }>(
      `SELECT i.name, sum(i.qty) AS qty, sum(i.line_cents) AS cents
         FROM sale_items i JOIN sales s ON s.id = i.sale_id
        WHERE s.created_at >= date_trunc('day', now())
        GROUP BY i.name ORDER BY sum(i.line_cents) DESC LIMIT 5`,
    ),
  ])
  const count = Number(stats.rows[0].n)
  const total = Number(stats.rows[0].total ?? 0)
  return {
    today: { count, totalCents: total, averageCents: count ? Math.round(total / count) : 0 },
    top: top.rows.map((t) => ({ name: t.name, qty: Number(t.qty), cents: Number(t.cents) })),
    recent: recent.rows.map(
      (r): SaleSummary => ({
        id: Number(r.id),
        createdAt: r.created_at.toISOString(),
        totalCents: r.total_cents,
        itemCount: r.item_count,
        method: r.method,
        tenderedCents: r.tendered_cents,
        changeCents: r.change_cents,
        firstItems: r.first_items ?? '',
      }),
    ),
  }
}
