import { layout, type Size, type Template, type Layout } from './layout.ts'
interface Palette {
  background: string
  horizon: string
  ink: string
  sub: string
  accent: string
}
const palettes: Record<Template, Palette> = {
  grove: {
    background: '#142e28',
    horizon: '#254c3f',
    ink: '#f8f7e9',
    sub: '#cddcc9',
    accent: '#d5f78c',
  },
  paper: {
    background: '#fff6e6',
    horizon: '#f7e6ce',
    ink: '#3a2b22',
    sub: '#71513a',
    accent: '#c85228',
  },
  blue: {
    background: '#27365f',
    horizon: '#496899',
    ink: '#fff9ec',
    sub: '#e5e9f9',
    accent: '#ffd597',
  },
  type: {
    background: '#fafaf8',
    horizon: '#fafaf8',
    ink: '#191c17',
    sub: '#484b43',
    accent: '#161912',
  },
}
type Context = CanvasRenderingContext2D
const serif = 'Georgia,"Iowan Old Style","Songti SC","Noto Serif CJK SC","Noto Serif",serif'
const sans =
  '-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif'
export interface Card {
  text: string
  translation: string
  title: string
  site: string
  source: boolean
  size: Size
  theme: Template
}
function face(card: Card, size: number, secondary = false) {
  const classic = card.theme === 'paper' || card.theme === 'grove'
  return (
    (secondary ? '400 ' : card.theme === 'type' ? '680 ' : '500 ') +
    size +
    'px ' +
    (secondary || !classic ? sans : serif)
  )
}
export function prepare(ctx: Context, card: Card) {
  let prev = ''
  return layout(card.text, card.translation, card.size, (s, px, second) => {
    const font = face(card, px, second)
    if (prev !== font) {
      ctx.font = font
      prev = font
    }
    return ctx.measureText(s).width
  })
}
function disc(ctx: Context, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 2 * Math.PI)
  ctx.fill()
}
function ornament(ctx: Context, card: Card, l: Layout, p: Palette) {
  const w = l.width,
    h = l.height
  const gradient = ctx.createLinearGradient(0, 0, w, h)
  gradient.addColorStop(0, p.background)
  gradient.addColorStop(1, p.horizon)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, w, h)
  ctx.save()
  ctx.fillStyle = p.accent
  ctx.strokeStyle = p.accent
  if (card.theme === 'grove') {
    ctx.save()
    ctx.translate(w - 12, h - 18)
    ctx.rotate(-0.57)
    ctx.lineWidth = 1.6
    for (let i = 0; i < 31; i++) {
      ctx.beginPath()
      ctx.globalAlpha = 0.29 - i * 0.008
      ctx.ellipse(0, 0, 175 + 17 * i, 78 + 12 * i, 0, 0, 2 * Math.PI)
      ctx.stroke()
    }
    ctx.restore()
    disc(ctx, w - 161, h - 124, 56)
  } else if (card.theme === 'paper') {
    ctx.lineWidth = 2
    ctx.globalAlpha = 0.45
    ctx.strokeRect(41, 41, w - 82, h - 82)
    ctx.globalAlpha = 1
    for (let n = 0; n < 9; n++) {
      ctx.save()
      ctx.translate(w - 140, h - 132)
      ctx.rotate((n * Math.PI * 2) / 9)
      ctx.fillRect(-3, 14, 6, 39)
      ctx.restore()
    }
  } else if (card.theme === 'blue') {
    disc(ctx, w - 230, h - 132, 49)
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = ['#3e5986', '#34507d', '#253e68', '#192f55'][i]
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let x = 0; x < w + 4; x += 3) {
        const y =
          h -
          (1 - i * 0.23) *
            (35 +
              150 * (x / w) ** 3 +
              12 * Math.sin(x * 0.01 + i) +
              7 * Math.cos(x * 0.03) +
              4 * Math.sin(x * 0.19 + i * 0.67))
        ctx.lineTo(x, y)
      }
      ctx.lineTo(w, h)
      ctx.fill()
    }
  } else {
    ctx.fillRect(100, 136, w - 200, 4)
    ctx.fillRect(100, h - 168, w - 200, 4)
    ctx.save()
    ctx.translate(w - 175, h - 125)
    ctx.rotate(-0.38)
    for (let i = 0; i < 8; i++) ctx.fillRect(i * 10, 0, 3, 48)
    ctx.restore()
  }
  ctx.save()
  ctx.translate(101, card.theme === 'type' ? 65 : 83)
  ctx.transform(1, 0, -0.17, 1, 0, 0)
  ctx.fill(new Path2D('M8 0H25V34L8 52ZM34 0H64V30L34 60Z'))
  ctx.restore()
  ctx.restore()
}
export function paint(canvas: HTMLCanvasElement, card: Card, l: Layout, page: number) {
  const { width: w, height: h } = l
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const p = palettes[card.theme]
  ornament(ctx, card, l, p)
  const part = l.pages[page]
  const hasBoth = !!part.secondary.length && !!part.body.length
  const contentHeight =
    part.body.length * l.line + part.secondary.length * l.subLine + (hasBoth ? 40 : 0)
  let y = l.top + (l.bottom - l.top - contentHeight) / 2
  function block(lines: string[], secondary: boolean) {
    ctx.fillStyle = secondary ? p.sub : p.ink
    const line = secondary ? l.subLine : l.line
    ctx.font = face(card, secondary ? l.subFont : l.font, secondary)
    ctx.textBaseline = 'middle'
    for (const text of lines) {
      const rtl = /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(text)
      ctx.direction = rtl ? 'rtl' : 'ltr'
      ctx.textAlign = rtl ? 'right' : 'left'
      ctx.fillText(text, rtl ? w - l.left : l.left, y + line / 2, w - 2 * l.left)
      y += line
    }
  }
  block(part.body, false)
  if (hasBoth) {
    ctx.fillStyle = p.accent
    ctx.fillRect(l.left, y + 18, 64, 3)
    y += 40
  }
  block(part.secondary, true)
  ctx.direction = 'ltr'
  ctx.textAlign = 'left'
  if (card.source) {
    ctx.font = '530 31px ' + sans
    ctx.fillStyle = p.ink
    const max = w - 475
    let title = card.title
    if (ctx.measureText(title).width > max) {
      const parts = Array.from(title)
      while (parts.length && ctx.measureText(parts.join('') + '…').width > max) parts.pop()
      title = parts.join('') + '…'
    }
    if (title) ctx.fillText(title, 100, h - 119, max)
    ctx.font = '400 24px ' + sans
    ctx.fillStyle = p.sub
    ctx.fillText(card.site, 100, h - 78, max)
  }
  if (l.pages.length > 1) {
    ctx.font = '500 26px ' + sans
    ctx.fillStyle = p.sub
    ctx.textAlign = 'right'
    ctx.fillText(page + 1 + '  /  ' + l.pages.length, w - 102, 96)
  }
}
