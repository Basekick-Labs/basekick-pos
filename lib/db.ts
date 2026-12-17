import 'server-only'
import { Pool, type PoolClient } from 'pg'

/**
 * Postgres: products, sales and their lines. Money is integer cents (USD).
 * The tables are made on first use, and the sample catalog loaded when the
 * products table is empty.
 */

let pool: Pool | null = null
let ready: Promise<void> | null = null

const SCHEMA = `
CREATE TABLE IF NOT EXISTS products (
  id          bigserial   PRIMARY KEY,
  name        text        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  price_cents integer     NOT NULL CHECK (price_cents BETWEEN 1 AND 1000000),
  stock       integer     CHECK (stock >= 0),
  active      boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sales (
  id             bigserial   PRIMARY KEY,
  created_at     timestamptz NOT NULL DEFAULT now(),
  total_cents    integer     NOT NULL CHECK (total_cents >= 0),
  item_count     integer     NOT NULL,
  method         text        NOT NULL CHECK (method IN ('cash', 'card')),
  tendered_cents integer,
  change_cents   integer
);
CREATE INDEX IF NOT EXISTS sales_created_at ON sales (created_at DESC);
CREATE TABLE IF NOT EXISTS sale_items (
  sale_id     bigint  NOT NULL REFERENCES sales (id) ON DELETE CASCADE,
  line        integer NOT NULL,
  product_id  bigint  REFERENCES products (id) ON DELETE SET NULL,
  name        text    NOT NULL,
  unit_cents  integer NOT NULL,
  qty         integer NOT NULL,
  line_cents  integer NOT NULL,
  PRIMARY KEY (sale_id, line)
);
`

/** The sample catalog: a small café, as the nightly reset leaves it. */
export const SAMPLE: { name: string; price: number; stock: number | null }[] = [
  { name: 'Espresso', price: 300, stock: null },
  { name: 'Cappuccino', price: 450, stock: null },
  { name: 'Latte', price: 475, stock: null },
  { name: 'Cold brew', price: 500, stock: null },
  { name: 'Matcha latte', price: 525, stock: null },
  { name: 'Croissant', price: 375, stock: 24 },
  { name: 'Blueberry muffin', price: 350, stock: 18 },
  { name: 'Avocado toast', price: 950, stock: 12 },
  { name: 'Bagel & cream cheese', price: 425, stock: 20 },
  { name: 'Sparkling water', price: 250, stock: 40 },
  { name: 'Coffee beans 250g', price: 1600, stock: 10 },
  { name: 'Basekick mug', price: 1800, stock: 6 },
]

export async function seed(c: PoolClient | Pool) {
  const names = SAMPLE.map((p) => p.name)
  const prices = SAMPLE.map((p) => p.price)
  const stocks = SAMPLE.map((p) => p.stock)
  await c.query(
    `INSERT INTO products (name, price_cents, stock)
     SELECT * FROM unnest($1::text[], $2::int[], $3::int[])`,
    [names, prices, stocks],
  )
}

export async function db(): Promise<Pool> {
  if (!pool) {
    // The attached URL carries sslmode and the CA (db attach).
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 6, idleTimeoutMillis: 30_000 })
    pool.on('error', (err) => console.error('pg pool:', err.message))
  }
  if (!ready) {
    const p = pool
    ready = (async () => {
      await p.query(SCHEMA)
      const { rows } = await p.query<{ n: string }>('SELECT count(*) AS n FROM products')
      if (rows[0].n === '0') await seed(p)
    })().catch((err) => {
      ready = null
      throw err
    })
  }
  await ready
  return pool
}

/** Runs fn in one transaction. */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await (await db()).connect()
  try {
    await c.query('BEGIN')
    const out = await fn(c)
    await c.query('COMMIT')
    return out
  } catch (err) {
    await c.query('ROLLBACK').catch(() => undefined)
    throw err
  } finally {
    c.release()
  }
}

/** Empties every table and loads the sample catalog again. */
export async function reset() {
  await tx(async (c) => {
    await c.query('TRUNCATE sale_items, sales, products RESTART IDENTITY')
    await seed(c)
  })
}
