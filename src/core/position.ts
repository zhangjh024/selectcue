export interface Bounds {
  left: number
  right: number
  top: number
  bottom: number
}

/** A range's client rect includes text clipped by a scroll container. */
export function intersect(anchor: Bounds, clip: Bounds, x = true, y = true): Bounds | null {
  const left = x ? Math.max(anchor.left, clip.left) : anchor.left
  const right = x ? Math.min(anchor.right, clip.right) : anchor.right
  const top = y ? Math.max(anchor.top, clip.top) : anchor.top
  const bottom = y ? Math.min(anchor.bottom, clip.bottom) : anchor.bottom
  return left < right && top < bottom ? { left, right, top, bottom } : null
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
  const leftRoom = anchor.left - viewport.left - edge - gap
  const rightRoom = viewport.right - anchor.right - edge - gap
  const column =
    anchor.bottom - anchor.top > Math.max(total * 0.42, 1.75 * (anchor.right - anchor.left))
  // A vertical passage can occupy the entire viewport height while leaving
  // plenty of space at its sides. Keep the action bar near the visible text.
  if (
    Math.max(leftRoom, rightRoom) >= width &&
    (column || available < Math.min(height, bar + 145))
  ) {
    const center =
      (Math.max(anchor.top, viewport.top) + Math.min(anchor.bottom, viewport.bottom)) / 2
    return {
      left: rightRoom >= leftRoom ? anchor.right + gap : anchor.left - gap - width,
      top: clamp(
        center - bar / 2,
        viewport.top + edge,
        viewport.bottom - edge - Math.min(total, height),
      ),
      flip: false,
      maxHeight: total,
    }
  }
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
