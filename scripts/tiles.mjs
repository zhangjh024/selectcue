// Text-free promotional artwork. The selection handles and two cut strokes
// match the extension mark at both tile sizes.
export async function promo(browser, dir) {
  for (const [width, height, name] of [
    [440, 280, 'small'],
    [1400, 560, 'marquee'],
  ]) {
    const p = await browser.newPage()
    await p.setViewport({ width, height, deviceScaleFactor: 1 })
    await p.setContent(
      '<style>*{margin:0}body{overflow:hidden}</style><canvas width="' +
        width +
        '" height="' +
        height +
        '"></canvas>',
    )
    await p.evaluate(
      ({ width: w, height: h }) => {
        const c = document.querySelector('canvas').getContext('2d')
        const grad = c.createLinearGradient(0, h, w, 0)
        grad.addColorStop(0, '#122e29')
        grad.addColorStop(1, '#315846')
        c.fillStyle = grad
        c.fillRect(0, 0, w, h)
        c.translate(w / 2, h / 2)
        c.scale(h / 280, h / 280)
        for (let i = 0; i < 66; i++) {
          c.lineWidth = 0.7
          c.strokeStyle = 'rgba(208,246,164,' + (0.09 + i * 0.002) + ')'
          c.beginPath()
          c.moveTo(-380, -204 + i * 5)
          c.bezierCurveTo(-50, -198 + i * 4, -140, 165 + i * 1.8, 398, -231 + i * 6)
          c.stroke()
        }
        function circle(x, y, r, color) {
          c.fillStyle = color
          c.beginPath()
          c.arc(x, y, r, 0, Math.PI * 2)
          c.fill()
        }
        const lime = '#d5f78c',
          paper = '#fcfdee'
        c.save()
        c.rotate(-0.095)
        c.fillStyle = '#d3f6a222'
        c.fillRect(-91, -58, 182, 116)
        c.lineWidth = 3
        c.strokeStyle = lime
        c.beginPath()
        c.moveTo(-91, -62)
        c.lineTo(-91, 58)
        c.moveTo(91, -58)
        c.lineTo(91, 62)
        c.stroke()
        circle(-91, -65, 7, lime)
        circle(91, 65, 7, lime)
        c.shadowOffsetY = 8
        c.shadowBlur = 22
        c.shadowColor = '#09161255'
        c.fillStyle = '#1e221e'
        c.beginPath()
        c.roundRect(-62, -62, 124, 124, 34)
        c.fill()
        c.shadowColor = 'transparent'
        c.save()
        c.transform(1, 0, -0.16, 1, 0, 0)
        c.fillStyle = lime
        c.fill(new Path2D('M-32 -31H-11V6L-32 30ZM0 -31H32V2L0 34Z'))
        c.restore()
        c.restore()
        c.save()
        c.translate(34, 26)
        c.rotate(-0.125)
        c.fillStyle = paper
        c.strokeStyle = '#1e221e'
        c.lineWidth = 3
        c.lineJoin = 'round'
        const pointer = new Path2D('M0 0L10 52L21 39L32 60L42 55L31 34L50 32Z')
        c.fill(pointer)
        c.stroke(pointer)
        c.restore()
      },
      { width, height },
    )
    await p.screenshot({ path: dir + '/' + name + '.png' })
    await p.close()
  }
}
