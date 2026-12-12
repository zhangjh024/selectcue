export interface Bounds {
  left: number
  right: number
  top: number
  bottom: number
}
export function position(
  anchor: Bounds,
  viewport: Bounds,
  width: number,
  height: number,
  bar: number,
) {
  const gap = 9,
    edge = 8
  const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max))
  const above = anchor.top - viewport.top - gap - edge
  const below = viewport.bottom - anchor.bottom - gap - edge
  const flip = below < height && above > below
  const available = flip ? above : below
  const total = viewport.bottom - viewport.top - 2 * edge
  // On very large selections prefer a readable panel over a one-line viewport.
  const maxHeight = clamp(available, Math.min(total, bar + 145), total)
  const visibleHeight = Math.min(height, maxHeight)
  const top = flip ? anchor.top - gap - visibleHeight : anchor.bottom + gap
  return {
    left: clamp(
      (anchor.left + anchor.right - width) / 2,
      viewport.left + edge,
      viewport.right - width - edge,
    ),
    top: clamp(top, viewport.top + edge, viewport.bottom - visibleHeight - edge),
    flip,
    maxHeight,
  }
}
