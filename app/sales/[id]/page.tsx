import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { PrintButton } from '@/components/print-button'
import { money } from '@/lib/money'
import { getSale } from '@/lib/pos'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  return { title: `Receipt #${id}`, robots: { index: false } }
}

const when = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })

export default async function ReceiptPage({ params }: Props) {
  await connection()
  const { id } = await params
  if (!/^[0-9]{1,15}$/.test(id)) notFound()
  const sale = await getSale(Number(id))
  if (!sale) notFound()
  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:px-6">
      <div className="no-print mb-4 flex items-center justify-between">
        <Link href="/sales" className="text-sm text-accent hover:text-accent-strong">
          ← Sales
        </Link>
        <PrintButton />
      </div>
      <article className="receipt card px-7 py-8 text-sm text-ink">
        <header className="text-center">
          <p className="font-wordmark text-lg font-bold">basekick café</p>
          <p className="text-xs text-muted">POS demo · simulated payment</p>
        </header>
        <hr className="my-4" />
        <p className="flex justify-between text-xs text-muted">
          <span>Receipt #{sale.id}</span>
          <span>{when.format(new Date(sale.createdAt))} UTC</span>
        </p>
        <hr className="my-4" />
        <ul className="space-y-2">
          {sale.lines.map((l, i) => (
            <li key={i}>
              <p className="flex justify-between gap-4">
                <span className="min-w-0 break-words">{l.name}</span>
                <span className="tabular-nums">{money(l.lineCents)}</span>
              </p>
              {l.qty > 1 && (
                <p className="text-xs text-muted">
                  {l.qty} × {money(l.unitCents)}
                </p>
              )}
            </li>
          ))}
        </ul>
        <hr className="my-4" />
        <p className="flex justify-between text-base font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{money(sale.totalCents)}</span>
        </p>
        <p className="mt-2 flex justify-between text-muted">
          <span>{sale.method === 'cash' ? 'Cash' : 'Card (simulated)'}</span>
          <span className="tabular-nums">{money(sale.tenderedCents ?? sale.totalCents)}</span>
        </p>
        {sale.method === 'cash' && (
          <p className="flex justify-between text-muted">
            <span>Change</span>
            <span className="tabular-nums">{money(sale.changeCents ?? 0)}</span>
          </p>
        )}
        <hr className="my-4" />
        <p className="text-center text-xs text-muted">
          {sale.itemCount} item{sale.itemCount === 1 ? '' : 's'} · thank you!
          <br />
          Served by an app on Basekick
        </p>
      </article>
    </div>
  )
}
