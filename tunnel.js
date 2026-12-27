import { flowPaths, traceFlow, highlight } from './flow.js'
import { $, fmt, signed } from './ui.js'

// Screen y is down, so positive incidence is clockwise. The drawing uses a
// normalized chord. These decorative curves have no local flow interpretation.
const cyan = '#47edff'
const amber = '#ff9b4b'
const ink = '#0d1a24'
const TAU = 2 * Math.PI

function line(ctx, x0, y0, x1, y1, stroke, width = 1) {
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.lineWidth = width
  ctx.strokeStyle = stroke
  ctx.stroke()
}
function arrow(ctx, x, y, angle, length, color, width = 2.6, size = 13) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  line(ctx, 0, 0, length - size * 0.6, 0, color, width)
  ctx.beginPath()
  ctx.moveTo(length, 0)
  ctx.lineTo(length - size, -size * 0.43)
  ctx.lineTo(length - size * 0.82, 0)
  ctx.lineTo(length - size, size * 0.43)
  ctx.fillStyle = color
  ctx.fill()
  ctx.restore()
}

function grid(ctx, w, h, step) {
  const cx = Math.round(w / 2) + 0.5
  const cy = Math.round(h / 2) + 0.5
  for (let i = -Math.ceil(Math.max(w, h) / step); i <= Math.max(w, h) / step; i++) {
    const x = cx + i * step,
      y = cy + i * step
    const color = i % 4 ? '#8dbbd00c' : '#8dbbd01c'
    line(ctx, x, 0, x, h, color)
    line(ctx, 0, y, w, y, color)
    if (i % 4 === 0)
      for (let j = -5; j <= 5; j++) {
        const yc = cy + j * step * 4
        line(ctx, x - 3, yc, x + 3, yc, '#bad5e33b')
        line(ctx, x, yc - 3, x, yc + 3, '#bad5e33b')
      }
  }
}

// Closed symmetric thickness profile. Only the silhouette is used here.
function foil(ctx, { x, y, chord, angle }) {
  ctx.save()
  ctx.translate(x + chord * 0.32, y)
  ctx.rotate(angle)
  ctx.translate(-chord * 0.32, 0)
  const profile = new Path2D()
  for (const side of [-1, 1]) {
    for (let j = 0; j <= 180; j++) {
      const u = (1 + side * Math.cos((j * Math.PI) / 180)) / 2
      const thickness =
        0.7 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u ** 2 + 0.2843 * u ** 3 - 0.1036 * u ** 4)
      profile.lineTo(u * chord, side * chord * thickness)
    }
  }
  profile.closePath()
  const metal = ctx.createLinearGradient(0, -0.07 * chord, 0, 0.07 * chord)
  for (const [p, color] of [
    [0, '#ffffff'],
    [0.15, '#ebf1f4'],
    [0.43, '#cbd5dd'],
    [0.7, '#acbac4'],
    [0.91, '#80909c'],
    [1, '#d6e2ea'],
  ])
    metal.addColorStop(p, color)
  ctx.shadowColor = '#030913b0'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 6
  ctx.fillStyle = metal
  ctx.fill(profile)
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = '#fafdff'
  ctx.lineWidth = 1.6
  ctx.stroke(profile)
  ctx.clip(profile)
  const sheen = ctx.createLinearGradient(0, 0, chord, 0)
  sheen.addColorStop(0, '#ffffff80')
  sheen.addColorStop(0.15, '#ffffff04')
  sheen.addColorStop(1, '#ffffff75')
  ctx.fillStyle = sheen
  ctx.fill(profile)
  ctx.strokeStyle = '#546c83a6'
  ctx.lineWidth = 0.9
  ctx.translate(3, 0)
  ctx.scale(0.975, 0.88)
  ctx.stroke(profile)
  ctx.restore()
}

function annotation(ctx, text, x, y, color, font, align = 'left') {
  ctx.save()
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.font = font
  ctx.lineJoin = 'round'
  ctx.lineWidth = 4
  ctx.strokeStyle = ink
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}
function place(el, x, y) {
  el.style.left = x + 'px'
  el.style.top = y + 'px'
}
function foreground(ctx, dims, r, layers) {
  const { x, y, w, h, chord, angle } = dims
  const ox = x + chord * 0.32
  const narrow = w < 610
  const sy = r.L < 0 ? -1 : 1
  const endX = ox + chord * 0.68 * Math.cos(angle)
  const endY = y + chord * 0.68 * Math.sin(angle)
  const handle = $('#wing-handle')
  const wind = $('#wind-handle')
  const lift = $('#lift-tag'),
    drag = $('#drag-tag'),
    alpha = $('#angle-tag')
  lift.hidden = !layers.vectors || !r.L
  drag.hidden = !layers.vectors
  alpha.hidden = !layers.angle
  wind.hidden = !layers.flow
  handle.hidden = handle.disabled
  if (layers.angle) {
    ctx.setLineDash([6, 6])
    line(ctx, 0, y, w, y, '#e5f5fa80', 1.2)
    ctx.setLineDash([])
  }
  place(wind, x * 0.46, y)
  wind.querySelector('.tag-value').textContent = r.v + ' m/s'
  foil(ctx, dims)
  // A grabbable patch in the section has the same range as the sidebar.
  place(handle, ox - 0.24 * chord * Math.cos(angle), y - 0.24 * chord * Math.sin(angle))
  handle.style.setProperty('--hit', chord * 0.44 + 'px')
  handle.style.setProperty('--thickness', Math.max(chord * 0.125, 40) + 'px')
  handle.style.setProperty('--rotation', r.deg + 'deg')
  handle.style.setProperty('--offset', Math.round(chord * 0.085 + 22) + 'px')
  if (layers.angle) {
    const edge = chord * 0.68
    ctx.save()
    ctx.translate(ox, y)
    ctx.rotate(angle)
    ctx.setLineDash([6, 4])
    line(ctx, -chord * 0.32, 0, edge, 0, '#455868c9', 1.2)
    line(ctx, edge, 0, edge + Math.max(22, chord * 0.12), 0, '#f0f6ffcd', 1.2)
    ctx.restore()
    ctx.beginPath()
    ctx.arc(ox, y, edge * 0.91, 0, angle, angle < 0)
    ctx.strokeStyle = '#effaff'
    ctx.lineWidth = 1.5
    ctx.stroke()
    const dy = sy * (narrow ? 28 : 32)
    const ax = Math.min(w - 50, endX + (narrow ? 0 : 21))
    line(ctx, endX, endY, ax, endY + dy, '#c5d4e4bb')
    place(alpha, ax, endY + dy)
    alpha.textContent = 'α ' + signed(r.deg, r.auto ? 3 : 2) + '°'
  }
  if (!layers.vectors) return
  const liftLength = Math.min(h * 0.5 - 62, h * (0.178 + (0.23 * r.F) / (r.F + 1600)))
  const dragLength = Math.min(w - ox - 15, chord * (0.48 + (0.49 * r.D) / (r.D + 185)))
  const dx = ox + dragLength
  ctx.save()
  ctx.shadowBlur = 7
  if (r.L) {
    const top = y - sy * liftLength
    ctx.shadowColor = '#37eaf879'
    arrow(ctx, ox, y, (-sy * Math.PI) / 2, liftLength, cyan, narrow ? 2.4 : 3, narrow ? 12 : 16)
    place(lift, ox + (narrow ? 9 : 14), top + sy * 12)
    lift.querySelector('.tag-title').textContent = r.L > 0 ? 'Lift' : 'Downforce'
    lift.querySelector('.tag-value').textContent = fmt(r.F) + ' N'
  }
  ctx.shadowColor = '#f489274a'
  arrow(ctx, ox, y, 0, dragLength, amber, narrow ? 2.4 : 3, narrow ? 12 : 16)
  ctx.restore()
  place(
    drag,
    Math.min(w - (narrow ? 48 : 68), Math.max(ox + chord * 0.65, dx)),
    y - sy * (narrow ? 36 : 44),
  )
  drag.querySelector('.tag-value').textContent = fmt(r.D) + ' N'
  ctx.beginPath()
  ctx.arc(ox, y, narrow ? 5 : 6, 0, TAU)
  ctx.fillStyle = ink
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1.8
  ctx.stroke()
}

// Convert mouse, pen, touch and keyboard input into the same discrete ticks
// as the native range. The origin of each gesture stays fixed as the foil moves.
export function bindHandle(el, key, change) {
  const vertical = key === 'deg'
  const slider = () => $('#slider-' + key)
  el.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal')
  let drag
  function apply(value) {
    const input = slider()
    if (input.disabled) return
    const prior = input.valueAsNumber
    input.value = value
    if (prior !== input.valueAsNumber) change(key, input.valueAsNumber)
  }
  el.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0 || el.disabled) return
    el.setPointerCapture(event.pointerId)
    drag = { x: event.clientX, y: event.clientY, n: slider().valueAsNumber, id: event.pointerId }
    el.classList.add('dragging')
  }
  el.onpointermove = (event) => {
    if (!drag || drag.id !== event.pointerId) return
    const delta = vertical ? (drag.y - event.clientY) / 16 : (event.clientX - drag.x) / 3
    apply(drag.n + delta)
  }
  el.onlostpointercapture = () => {
    drag = null
    el.classList.remove('dragging')
  }
  el.onkeydown = (event) => {
    const input = slider()
    const step = Number(input.step)
    const n = input.valueAsNumber
    const keys = {
      Home: input.min,
      End: input.max,
      ArrowRight: n + step,
      ArrowUp: n + step,
      ArrowDown: n - step,
      ArrowLeft: n - step,
      PageUp: n + step * 4,
      PageDown: n - step * 4,
    }
    if (Object.hasOwn(keys, event.key)) {
      event.preventDefault()
      apply(keys[event.key])
    }
  }
}

export function createTunnel(canvas) {
  const ctx = canvas.getContext('2d')
  const back = document.createElement('canvas')
  const front = document.createElement('canvas')
  const layers = { flow: true, vectors: true, angle: true, grid: true, style: 'traces', density: 1 }
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let paused = motion.matches
  const tracer = $('#tracer')
  const toggle = $('#trace')
  const scene = canvas.closest('.scene')
  let level = 32,
    selection = null
  function selectPath() {
    const active = layers.trace && layers.flow && result.ok
    toggle.disabled = !layers.flow || !result.ok
    toggle.setAttribute('aria-pressed', Boolean(active))
    scene.classList.toggle('tracing', Boolean(active))
    $('.view').textContent = active ? 'Schematic · Drag the green marker' : 'Schematic airflow & vectors'
    tracer.hidden = !active
    selection = null
    if (!active || !paths.length) return
    const height = canvas.clientHeight
    const desired = -height * 0.003 * level
    const visiblePaths = paths.filter((p) => Math.abs(p.offsetY) <= 0.3 * height)
    selection = visiblePaths.reduce((a, b) =>
      Math.abs(b.offsetY - desired) < Math.abs(a.offsetY - desired) ? b : a,
    )
    tracer.style.top = height * 0.51 + selection.offsetY + 'px'
    tracer.setAttribute('aria-valuenow', level)
    tracer.setAttribute(
      'aria-valuetext',
      selection.offsetY < 0
        ? 'Above the wing, path ' + Math.abs(level)
        : 'Below the wing, path ' + Math.abs(level),
    )
  }
  function moveTracer(next) {
    level = Math.max(-100, Math.min(100, Math.round(next)))
    selectPath()
    paint()
  }
  toggle.onclick = () => {
    layers.trace = !layers.trace
    selectPath()
    paint()
  }
  let moving = null
  function fromPointer(event) {
    const rect = canvas.getBoundingClientRect()
    moveTracer((0.51 - (event.clientY - rect.top) / rect.height) / 0.003)
  }
  scene.addEventListener('pointerdown', (event) => {
    if (!selection || !event.isPrimary || event.button !== 0) return
    if (!event.target.closest('#tracer') && ![scene, canvas].includes(event.target)) return
    moving = event.pointerId
    tracer.setPointerCapture(moving)
    fromPointer(event)
  })
  tracer.onpointermove = (event) => {
    if (moving === event.pointerId) fromPointer(event)
  }
  tracer.onlostpointercapture = () => {
    moving = null
  }
  tracer.onkeydown = (event) => {
    const shifts = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, Home: -200, End: 200 }
    if (!Object.hasOwn(shifts, event.key)) return
    event.preventDefault()
    moveTracer(level + shifts[event.key])
  }
  let frame,
    phase = 0,
    previous,
    result,
    paths = [],
    visible = true

  function paint(time) {
    cancelAnimationFrame(frame)
    if (!visible || !result || !canvas.width || !canvas.clientWidth) return
    const animate = !paused && result.ok && layers.flow
    if (animate && previous && time) phase += Math.min(time - previous, 60) * result.v * 0.0033
    previous = time
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(back, 0, 0)
    ctx.save()
    ctx.scale(canvas.width / canvas.clientWidth, canvas.height / canvas.clientHeight)
    if (layers.flow && result.ok) traceFlow(ctx, paths, phase)
    if (selection) highlight(ctx, selection, phase)
    ctx.restore()
    ctx.drawImage(front, 0, 0)
    if (animate) frame = requestAnimationFrame(paint)
  }
  function draw() {
    if (!result) return
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    const ratio = Math.min(devicePixelRatio || 1, 2)
    const [, bg, fg] = [canvas, back, front].map((el) => {
      el.width = Math.round(w * ratio)
      el.height = Math.round(h * ratio)
      const c = el.getContext('2d')
      if (el !== canvas) c.scale(el.width / w, el.height / h)
      return c
    })
    const chord = Math.min(w * (w < 610 ? 0.535 : 0.54), h * 1.39)
    const dims = { w, h, x: w * 0.49 - chord / 2, y: h * 0.51, chord, angle: result.alpha }
    if (layers.grid) grid(bg, w, h, w < 520 ? 20 : 24)
    $('#direct').hidden = !result.ok
    if (result.ok) {
      paths = layers.flow ? flowPaths(bg, dims, layers.style, layers.density) : []
      foreground(fg, dims, result, layers)
    } else {
      annotation(fg, 'Outside model range', w / 2, h / 2 - 18, amber, '600 20px Inter', 'center')
      annotation(
        fg,
        'Required α ' + signed(result.deg, 3) + '°',
        w / 2,
        h / 2 + 16,
        '#fff',
        '500 15px Plex',
        'center',
      )
      annotation(
        fg,
        'More speed reduces the required angle.',
        w / 2,
        h / 2 + 48,
        '#cad7e0',
        '13px Inter',
        'center',
      )
    }
    selectPath()
    paint()
  }
  new ResizeObserver(draw).observe(canvas)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    paint()
  }).observe(canvas)
  document.fonts.ready.then(draw)
  return {
    update(r) {
      result = r
      draw()
    },
    layer(key, enabled) {
      layers[key] = enabled
      draw()
    },
    get paused() {
      return paused
    },
    pause(value) {
      paused = value
      paint()
    },
    motion,
  }
}
