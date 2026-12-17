'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/', label: 'Register' },
  { href: '/products', label: 'Products' },
  { href: '/sales', label: 'Sales' },
]

export function Nav() {
  const path = usePathname()
  return (
    <nav aria-label="Main">
      <ul className="flex items-center gap-1">
        {LINKS.map((l) => {
          const active = l.href === '/' ? path === '/' : path.startsWith(l.href)
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? 'page' : undefined}
                className={`rounded-full px-3 py-1.5 text-sm transition-colors duration-200 ${
                  active ? 'bg-ink text-white' : 'text-body hover:bg-tint hover:text-ink'
                }`}
              >
                {l.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
