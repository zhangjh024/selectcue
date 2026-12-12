// Reproducible, hand-composed cover illustrations. No network assets.
export function landscape(canvas, n) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true }),
    w = canvas.width,
    h = canvas.height
  let seed = 14136 + n * 10287
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const colors = [
    [
      '#a2c6cf',
      '#f7ebc9',
      '#ff632e',
      '#bcc4b6',
      '#91aeac',
      '#649292',
      '#326c75',
      '#154457',
      '#0e2c37',
      '#f2d29d',
    ],
    [
      '#edc995',
      '#ffe6ba',
      '#fb652a',
      '#e8b588',
      '#d19877',
      '#ae7866',
      '#89525c',
      '#513a4f',
      '#282842',
      '#f7d199',
    ],
    [
      '#9bb3be',
      '#f3d8ba',
      '#fffae2',
      '#a1ada3',
      '#859787',
      '#658579',
      '#345f58',
      '#264c45',
      '#102d2d',
      '#fce3aa',
    ],
  ][n]
  ctx.setTransform(w / 360, 0, 0, h / 625, 0, 0)
  function grad(a, b, y, z) {
    let g = ctx.createLinearGradient(0, y, 0, z)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    return g
  }
  function disc(x, y, r, c) {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  function paint(d, c) {
    ctx.fillStyle = c
    ctx.fill(new Path2D(d))
  }
  ctx.fillStyle = grad(colors[0], colors[1], 0, 300)
  ctx.fillRect(0, 0, 360, 625)
  const sunX = [225, 133, 184][n],
    sunY = [190, 163, 211][n]
  disc(sunX, sunY, [55, 67, 77][n], colors[2])
  ctx.save()
  ctx.globalAlpha = 0.42
  ctx.strokeStyle = '#fff9e9'
  ctx.lineWidth = 0.75
  ctx.beginPath()
  ctx.arc(sunX, sunY, 72 + n * 10, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  for (let i = 0; i < 105; i++) {
    let x = rand() * 470 - 130,
      y = rand() * 159 + 120
    ctx.fillStyle = 'rgba(255,251,226,' + rand() ** 3 * 0.33 + ')'
    ctx.fillRect(x, y, rand() * 100, 0.2 + rand() * 1.2)
  }
  function ridge(points, color, rough = 1, base = 440) {
    ctx.beginPath()
    ctx.moveTo(-2, base)
    let jag = 0
    for (let k = 1; k < points.length; k++) {
      let [ax, ay] = points[k - 1],
        [bx, by] = points[k]
      for (let x = ax; x < bx; x += 0.6) {
        jag = 0.81 * jag + (rand() - 0.5) * rough
        ctx.lineTo(
          x,
          ay +
            ((by - ay) * (x - ax)) / (bx - ax) +
            jag +
            Math.sin(x * 0.17) * rough * 0.44 +
            Math.cos(x * 0.05) * rough,
        )
      }
    }
    ctx.lineTo(364, base)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }
  if (n === 1) {
    ctx.translate(360, 0)
    ctx.scale(-1, 1)
  }
  ridge(
    [
      [-2, 222],
      [28, 231],
      [70, 224],
      [116, 264],
      [135, 256],
      [181, 279],
      [228, 270],
      [278, 237],
      [289, 241],
      [330, 214],
      [363, 202],
    ],
    colors[3],
    1.4,
  )
  ridge(
    [
      [-2, 205],
      [48, 231],
      [67, 251],
      [110, 270],
      [195, 297],
      [242, 283],
      [284, 263],
      [303, 264],
      [363, 239],
    ],
    colors[4],
    1.1,
  )
  ridge(
    [
      [-2, 247],
      [53, 273],
      [119, 293],
      [175, 329],
      [246, 311],
      [300, 291],
      [365, 275],
    ],
    colors[5],
    0.8,
  )
  ridge(
    [
      [-2, 312],
      [68, 320],
      [159, 347],
      [266, 315],
      [291, 310],
      [345, 283],
      [363, 284],
    ],
    colors[6],
    1.5,
  )
  ctx.fillStyle = grad(colors[1], colors[5], 350, 526)
  ctx.fillRect(-2, 350, 365, 280)
  for (let i = 0; i < 3800; i++) {
    const y = rand() ** 1.5 * 195 + 350,
      x = rand() * 370 - 8
    ctx.save()
    ctx.globalAlpha = rand() * 0.55
    ctx.fillStyle =
      Math.abs(x - sunX + rand() * 37 - 13) < 8 + rand() * (y - 350) * 0.22
        ? colors[1]
        : rand() > 0.52
          ? colors[4]
          : colors[9]
    ctx.fillRect(x, y, rand() * (y - 345) * 0.15 + 1, 0.3 + rand() * 0.74)
    ctx.restore()
  }
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, 181, 374)
  ctx.clip()
  ridge(
    [
      [-2, 265],
      [41, 286],
      [87, 331],
      [127, 349],
      [148, 359],
      [174, 373],
      [365, 395],
    ],
    colors[7],
    1.4,
    374,
  )
  ctx.restore()
  paint('M0 356L117 356L187 374L0 374Z', colors[7])
  // A tiny sail on the lake
  let a = 229
  ctx.save()
  ctx.translate(a, 417)
  paint('M0 0L-19 0L0 -39Z M3 -27L4 0L13 0Z', '#fff7da')
  paint('M-22 2H15L10 6H-16Z', colors[8])
  ctx.restore()
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = 'rgba(255,250,228,.44)'
    ctx.fillRect(a + rand() * 13 - 12, 424 + rand() * 14, rand() * 9, 0.75)
  }
  ridge(
    [
      [-2, 359],
      [55, 392],
      [92, 405],
      [118, 424],
      [182, 438],
      [210, 454],
      [292, 489],
      [366, 503],
    ],
    colors[7],
    2,
    635,
  )
  ridge(
    [
      [-2, 511],
      [49, 508],
      [92, 494],
      [144, 510],
      [183, 497],
      [213, 474],
      [267, 470],
      [316, 430],
      [365, 415],
    ],
    grad(colors[7], colors[8], 422, 549),
    2.7,
    635,
  )
  ridge(
    [
      [-2, 450],
      [39, 476],
      [85, 482],
      [136, 511],
      [167, 535],
      [196, 543],
      [259, 566],
      [313, 551],
      [363, 531],
    ],
    colors[8],
    2.5,
    632,
  )
  for (let [x, y, r] of [
    [79, 166, 0.9],
    [105, 147, 0.6],
    [123, 153, 0.44],
    [62, 155, 0.48],
  ]) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(r, r)
    ctx.rotate(-0.2)
    paint('M-12 -4Q-6 -5 0 0Q5 -4 12 -3Q4 -2 0 2Q-4 -2 -12 -4', colors[8])
    ctx.restore()
  }
  ctx.resetTransform()
  let px = ctx.getImageData(0, 0, w, h),
    d = px.data
  for (let j = 0; j < d.length; j += 4) {
    let light = (rand() + rand() - 1) * 22
    d[j] += light
    d[j + 1] += light
    d[j + 2] += light
  }
  ctx.putImageData(px, 0, 0)
}
