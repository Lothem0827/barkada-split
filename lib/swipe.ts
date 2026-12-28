/** Pure gesture helpers for the quick-actions card carousel. */

export type SwipeDecisionInput = {
  /** Horizontal travel in pixels; negative = finger moved left. */
  dx: number
  /** Vertical travel in pixels. */
  dy: number
  /** Viewport width in pixels (used for the distance threshold). */
  width: number
  /** Time between pointerdown and pointerup in milliseconds. */
  elapsedMs: number
}

/**
 * Decide which way a horizontal swipe goes:
 * `1` = next card (swipe left), `-1` = previous card (swipe right), `0` = snap back.
 */
export function swipeDirection({ dx, dy, width, elapsedMs }: SwipeDecisionInput): -1 | 0 | 1 {
  const absX = Math.abs(dx)
  const absY = Math.abs(dy)
  if (absX < 8 || absX <= absY * 1.2) return 0
  const elapsed = Math.max(1, elapsedMs)
  const velocity = absX / elapsed
  const distanceThreshold = Math.max(48, width * 0.18)
  const flick = velocity >= 0.5 && absX >= 24
  if (absX < distanceThreshold && !flick) return 0
  return dx < 0 ? 1 : -1
}

/** Move an index by `delta`, clamped to the list unless `wrap` is set. */
export function stepIndex(index: number, delta: number, count: number, wrap = false) {
  if (count <= 1) return 0
  const next = index + delta
  if (wrap) return ((next % count) + count) % count
  return Math.max(0, Math.min(count - 1, next))
}

/**
 * Keep the carousel on the same card when the list changes, falling back to
 * the nearest index when the card is gone.
 */
export function activeIndexFor(keys: string[], activeKey: string | null, fallback: number) {
  if (!keys.length) return 0
  if (activeKey) {
    const found = keys.indexOf(activeKey)
    if (found >= 0) return found
  }
  return Math.max(0, Math.min(keys.length - 1, fallback))
}
