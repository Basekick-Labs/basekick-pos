import type { Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { money } from '@/lib/money'
import { salesOverview } from '@/lib/pos'

export const metadata: Metadata = { title: 'Sales' }

const when = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
})

export default async function SalesPage() {
  await connection()
  const { today, top, recent } = await salesOverview()
  const stats = [
    { label: 'Sales today', value: String(today.count) },
    { label: 'Revenue today', value: money(today.totalCents) },
    { label: 'Average ticket', value: money(today.averageCents) },
  ]
  return (
    <div className="relative">
      <div aria-hidden="true" className="dot-field pointer-events-none absolute inset-x-0 top-0 h-72" />
      <div className="relative mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1 className="mb-1 text-2xl font-semibold tracking-[-0.03em] text-ink">Sales</h1>
        <p className="mb-6 text-sm text-muted">Today means since 00:00 UTC.</p>

        <div className="grid gap-3 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label} className="card px-5 py-4">
              <p className="text-xs uppercase tracking-[0.08em] text-muted">{s.label}</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums tracking-[-0.02em] text-ink">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
          <section aria-labelledby="recent" className="card overflow-hidden">
            <h2 id="recent" className="border-b border-line bg-tint/50 px-5 py-3 font-semibold text-ink">
              Recent sales
            </h2>
            {recent.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">
                No sales yet. <Link href="/" className="text-accent">Ring one up</Link>.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {recent.map((s) => (
                  <li key={s.id}>
                    <Link href={`/sales/${s.id}`} className="flex items-center gap-4 px-5 py-3 transition-colors hover:bg-tint/60">
                      <span className="w-14 font-mono text-xs text-muted">#{s.id}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-ink">{s.firstItems || '—'}</span>
                        <span className="block font-mono text-xs text-muted">
                          {when.format(new Date(s.createdAt))} UTC · {s.itemCount} item{s.itemCount === 1 ? '' : 's'} · {s.method}
                        </span>
                      </span>
                      <span className="font-mono text-sm tabular-nums text-ink">{money(s.totalCents)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="top" className="card self-start overflow-hidden">
            <h2 id="top" className="border-b border-line bg-tint/50 px-5 py-3 font-semibold text-ink">
              Top items today
            </h2>
            {top.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted">Nothing sold today yet.</p>
            ) : (
              <ol className="divide-y divide-line">
                {top.map((t) => (
                  <li key={t.name} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <span className="min-w-0 truncate text-ink">{t.name}</span>
                    <span className="shrink-0 font-mono text-xs text-muted">
                      {t.qty} · {money(t.cents)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
