'use client'

import { BTN_GHOST } from './ui'

export function PrintButton() {
  return (
    <button type="button" className={BTN_GHOST} onClick={() => window.print()}>
      Print
    </button>
  )
}
