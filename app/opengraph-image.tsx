import { OG_SIZE, renderOgImage } from '@/lib/og'

export const alt = 'POS demo on Basekick: ring up anything, take a simulated payment, print the receipt.'
export const size = OG_SIZE
export const contentType = 'image/png'

export default function OpengraphImage() {
  return renderOgImage()
}
