import { crc32 } from 'node:zlib'
import { zlibSync } from 'fflate'

// Draw the matching quote/selection strokes at subpixel resolution. The PNG
// encoder needs only a non-interlaced RGBA scanline and three standard chunks.
function sample(x, y) {
  const dx = Math.max(0, Math.abs(x - 18) - 7)
  const dy = Math.max(0, Math.abs(y - 18) - 7)
  if (dx * dx + dy * dy > 121) return null
  const u = x + (y - 17) * 0.16
  const inner =
    y >= 9.25 && ((u >= 9 && u < 15 && y < 35.5 - u) || (u >= 18 && u < 27 && y < 45.5 - u))
  return inner ? [211, 248, 139] : [30, 34, 30]
}
function uint32(n) {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(n)
  return b
}
function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name), data])
  return Buffer.concat([uint32(data.length), body, uint32(crc32(body))])
}
export function iconPng(size) {
  // The 128 px Web Store icon has a 96 px square mark and a clear border.
  const inset = size === 128 ? 16 : 0
  const span = size - 2 * inset
  const width = size * 4 + 1,
    bytes = Buffer.alloc(width * size),
    samples = 8
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0
      for (let v = 0; v < samples; v++)
        for (let u = 0; u < samples; u++) {
          const rgb = sample(
            (36 * (x - inset + (u + 0.5) / samples)) / span,
            (36 * (y - inset + (v + 0.5) / samples)) / span,
          )
          if (rgb) {
            r += rgb[0]
            g += rgb[1]
            b += rgb[2]
            a++
          }
        }
      if (a)
        bytes.set(
          [r / a, g / a, b / a, Math.round((255 * a) / (samples * samples))],
          y * width + 1 + x * 4,
        )
    }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([uint32(size), uint32(size), Buffer.from([8, 6, 0, 0, 0])])),
    chunk('IDAT', zlibSync(bytes, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
