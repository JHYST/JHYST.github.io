// A two-colour halftone with a third ink for light along the leaf edges.
// The virtual forest stays at the same scale when the column changes width.
(() => {
  const canvas = document.querySelector('.landscape canvas')
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const height = 86, pad = 8
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
  let width, buffer, sky, shade, glint, foliage, branches, timer, visible = false
  let elapsed = 0

  function palette() {
    const css = getComputedStyle(canvas)
    const rgb = name => {
      const n = parseInt(css.getPropertyValue(name).trim().slice(1), 16)
      return [n >> 16, n >> 8 & 255, n & 255]
    }
    sky = rgb('--sky')
    shade = rgb('--shade')
    glint = rgb('--glint')
  }

  function grow() {
    let seed = 1307
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    const w = width + pad * 2, h = height + pad * 2
    const surface = document.createElement('canvas')
    surface.width = w
    surface.height = h
    const pen = surface.getContext('2d', { willReadFrequently: true })
    pen.translate(pad, pad)
    pen.lineCap = 'round'

    // Several depths of defocused foliage, with a clearing in the upper right.
    foliage = new Float32Array(w * h)
    for (const [scale, strength] of [[30, .65], [14, .75], [7, .93], [3.6, .56], [1.6, .35]]) {
      const stride = Math.ceil(Math.max(440, w) / scale) + 1
      const noise = Float32Array.from({ length: stride * (Math.ceil(h / scale) + 1) }, () => random() - .5)
      for (let y = 0; y < h; y++) {
        const v = y / scale % 1
        for (let x = 0; x < w; x++) {
          const u = x / scale % 1
          const i = Math.floor(y / scale) * stride + Math.floor(x / scale)
          const top = noise[i] * (1 - u) + noise[i + 1] * u
          const bottom = noise[i + stride] * (1 - u) + noise[i + stride + 1] * u
          foliage[y * w + x] += (top * (1 - v) + bottom * v) * strength
        }
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = (x - pad) / width, v = (y - pad) / height
        const light = .77 * Math.exp(-((u - .76) ** 2 * 23 + (v - .18) ** 2 * 2.9))
        const depth = .65 + .2 * Math.cos(4.8 * u - 2.4)
        const opening = .37 * Math.exp(-((u - .47) ** 2 * 35 + v ** 2 * 4.5))
        const i = y * w + x
        foliage[i] = depth * Math.max(-.12, Math.min(1, .58 + .35 * v - light - opening + 1.38 * foliage[i]))
      }
    }

    // Tapered paths for the near tree and the branches behind it.
    function limb(points, radius, opacity) {
      pen.globalAlpha = opacity
      for (let i = 1; i < points.length; i++) {
        pen.lineWidth = radius * (1 - (i - 1) / (points.length - 1))
        pen.beginPath()
        pen.moveTo(...points[i - 1])
        pen.lineTo(...points[i])
        pen.stroke()
      }
    }
    const trunk = width * .73
    const scale = Math.min(1, width / 340)
    pen.save()
    pen.translate(trunk, 0)
    pen.scale(.4 + scale * .6, 1)
    pen.translate(-trunk, 0)
    pen.fill(new Path2D('M' + (trunk - 13) + ' 92l3 -28 -1 -22 3 -16 3 -10 2 -24h19l-3 21 -3 9 -2 29 1 23 2 18Z'))
    limb([[trunk, 74], [trunk-15, 54], [trunk-17, 48], [trunk-26, 34], [trunk-31, 12], [trunk-47,-5]], 6, 1)
    limb([[trunk-25, 36], [trunk-19, 18], [trunk-20, 14], [trunk-18, -4]], 3, 1)
    limb([[trunk+2, 60], [trunk+15, 42], [trunk+23, 28], [trunk+49, 12], [trunk+68,-5]], 5, 1)
    limb([[trunk+18, 39], [trunk+41, 33], [trunk+58, 35], [trunk+96, 31]], 2, .95)
    pen.restore()
    limb([[width*.32, 95], [width*.37, 64], [width*.39, 48], [width*.42, 25], [width*.43,-9]], 11, .58)
    limb([[width*.4, 40], [width*.36, 29], [width*.32, 17], [width*.29, -4]], 4, .55)
    branches = pen.getImageData(0, 0, w, h).data
    pen.clearRect(-pad, -pad, w, h)

    function sprig(x, y, angle, length, depth) {
      const endX = x + Math.cos(angle) * length
      const endY = y + Math.sin(angle) * length
      limb([[x, y], [endX, endY]], depth * .48 + .42, .94)
      if (depth > 0) {
        for (const sign of [-1, 1]) {
          sprig(endX, endY, angle + sign * (.16 + .72 * random()), length * (.59 + .22 * random()), depth - 1)
        }
        return
      }
      for (let j = 0; j < 8; j++) {
        pen.globalAlpha = .55 + .45 * random()
        pen.beginPath()
        pen.ellipse(endX + 13 * (random() - .5), endY + 11 * (random() - .5),
          2.6 + 2.8 * random(), 1 + 1.2 * random(), angle + random() * 2 - 1, 0, 2 * Math.PI)
        pen.fill()
      }
    }
    sprig(trunk-20*scale, 42, -2.75, 22*scale, 3)
    sprig(trunk+15, 42, -1.12, 18, 3)
    sprig(width+3, 4, 2.92, 20, 3)
    sprig(width*.63, 93, -1.9, 16, width < 270 ? 3 : 4)
    sprig(width*.4, -3, 2.05, 12, 3)
    sprig(0, 4, .65, 18, 3)
    sprig(width * .94, 92, -1.78, 17, 3)
    if (width > 260) sprig(width * .32, 95, -2.12, 23, 3)
    const near = pen.getImageData(0, 0, w, h).data
    for (let i = 0; i < foliage.length; i++) {
      const opacity = near[i * 4 + 3] / 255 * (.7 + scale * .3)
      foliage[i] += (.84 - foliage[i]) * opacity
    }
  }

  function draw() {
    const t = elapsed / 1000
    const stride = width + 2 * pad
    const data = buffer.data
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        // Slightly different sway across the canopy. The print grid stays still.
        const a = x + pad + 1.8 * Math.sin(.044 * x + t * .86 + y * .053) + .6 * Math.sin(t * 1.73 - y * .12)
        const b = y + pad + 1.1 * Math.cos(.066 * x + t * 1.18 - y * .036)
        const i = Math.floor(b) * stride + Math.floor(a)
        const u = a % 1, v = b % 1
        const top = foliage[i] * (1 - u) + foliage[i + 1] * u
        const bottom = foliage[i + stride] * (1 - u) + foliage[i + stride + 1] * u
        const wood = branches[((y + pad) * stride + x + pad) * 4 + 3] / 255
        const density = wood + (1 - wood) * (top * (1 - v) + bottom * v)
        const screen = (bayer[(y & 3) * 4 + (x & 3)] + .5) / 16
        const ink = density < screen ? sky : density < .31 ? glint : shade
        const offset = (y * width + x) * 4
        data[offset] = ink[0]
        data[offset + 1] = ink[1]
        data[offset + 2] = ink[2]
        data[offset + 3] = 255
      }
    }
    ctx.putImageData(buffer, 0, 0)
  }

  function resize() {
    const cols = Math.max(1, Math.round(canvas.clientWidth / 2))
    if (width === cols) return
    canvas.width = width = cols
    canvas.height = height
    buffer = ctx.createImageData(width, height)
    grow()
    draw()
  }
  function play() {
    clearInterval(timer)
    if (!visible || document.hidden || reduced.matches) return
    timer = setInterval(() => { elapsed += 100; draw() }, 100)
  }
  palette()
  resize()
  new ResizeObserver(resize).observe(canvas)
  new MutationObserver(() => { palette(); draw() }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; play() }).observe(canvas)
  reduced.addEventListener('change', play)
  document.addEventListener('visibilitychange', play)
})()
