import { useSyncExternalStore } from 'react'
import {
  PLATE_COMPACT,
  PLATE_WIDE,
} from '@/components/cover/scan-plate-layout.ts'
import type { PlateLayout } from '@/components/cover/scan-plate-layout.ts'

/**
 * Windows in which the cover draws its plate small: a phone held upright,
 * where the plate is as wide as the page, and a phone on its side, where
 * the plate shares the page with the text. `squat` in index.css names those
 * second windows, and a test keeps the two in step.
 */
export const SMALL_PLATE =
  '(width < 40rem), (width < 64rem) and (height <= 35rem)'

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(SMALL_PLATE)
  query.addEventListener('change', onChange)
  return () => {
    query.removeEventListener('change', onChange)
  }
}

/** The layout of the plate for the window it is drawn in. */
export function usePlateLayout(): PlateLayout {
  const small = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(SMALL_PLATE).matches,
    () => false,
  )
  return small ? PLATE_COMPACT : PLATE_WIDE
}
