import type { Metadata } from 'next'
import { connection } from 'next/server'
import { ProductsManager } from '@/components/products-manager'
import { listProducts } from '@/lib/pos'

export const metadata: Metadata = { title: 'Products' }

export default async function ProductsPage() {
  await connection()
  const products = await listProducts()
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="mb-1 text-2xl font-semibold tracking-[-0.03em] text-ink">Products</h1>
      <p className="mb-6 text-sm text-muted">
        Leave stock empty to sell without tracking it. Removing a product keeps it on past receipts.
      </p>
      <ProductsManager products={products} />
    </div>
  )
}
