// Geometric illustration ONLY. These curves and tracers describe no local
// velocities, pressures or wake solution. The wing model supplies the sign.
const clamp = (x) => Math.max(0, Math.min(1, x))
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))

// Build a smooth ribbon around the section using Bezier control points in
// chord units. Keep a gently deflected exit for nonzero incidence.
function ribbon({ w, x, y, chord, angle }, side, d) {
  const path = new Path2D()
  const distance = d / chord
  const spread = 1 - Math.exp(-distance * 4.2)
  const offsetY = side * d
  const tilt = Math.sin(angle)
  const X = (u) => x + chord * u
  const Y = (u, bulge) => y + offsetY + chord * (1 - spread) * (u * tilt + side * bulge)
  const base = y + offsetY
  path.moveTo(-50, base)
  path.lineTo(X(-0.38 - spread * 0.25), base)
  path.bezierCurveTo(
    X(-0.105 - spread * 0.26),
    base,
    X(-0.057 - spread * 0.156),
    Y(-0.335, 0.002),
    X(-0.005 - spread * 0.115),
    Y(-0.31, 0.036),
  )
  path.bezierCurveTo(
    X(0.047 - spread * 0.074),
    Y(-0.285, 0.07),
    X(0.14 - spread * 0.067),
    Y(-0.19, 0.087),
    X(0.295),
    Y(-0.025, 0.087),
  )
  path.bezierCurveTo(
    X(0.56 + spread * 0.115),
    Y(0.257, 0.087),
    X(0.84),
    Y(0.55, 0.018),
    X(1.024),
    Y(0.71, 0.008),
  )
  path.bezierCurveTo(X(1.208), Y(0.87, -0.002), X(1.55), Y(0.93, 0.001), X(2), Y(0.93, 0.001))
  path.lineTo(Math.max(w + 50, X(2)), Y(0.93, 0.001))
  return path
}

// Fixed phases avoid flicker when adjusting the input parameters.
function sequence(i) {
  const n = Math.sin(i * 114.395 + 9.1) * 7295.152
  return n - Math.floor(n)
}

export function flowPaths(ctx, dims, style, density) {
  const { h, w, chord } = dims
  const groups = []
  const spacing = Math.max(5.5, Math.min(12, h / 56)) / density
  const count = Math.ceil((h * 0.54) / spacing)
  // The palette is purely decorative. Luminance fades near the HUD edges.
  const tint = ctx.createLinearGradient(0, 0, w, 0)
  for (const [stop, color] of [
    [0, '#3187d2'],
    [0.15, '#3bcafd'],
    [0.4, '#66f6ff'],
    [0.72, '#32ccea'],
    [1, '#4289e8'],
  ])
    tint.addColorStop(stop, color)
  ctx.save()
  ctx.strokeStyle = tint
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const key = i + (side + 1) * 97
      const d = (i + 0.52 + 0.14 * sequence(key)) * spacing
      const power = (1 - smooth((d / h - 0.18) / 0.32)) * (0.42 + 0.58 * Math.exp(-d / (chord * 0.19)))
      if (power < 0.028) continue
      const path = ribbon(dims, side, d)
      const major = i % 4 === 1
      if (style !== 'particles') {
        ctx.globalAlpha = power * (major ? 0.72 : 0.24 + sequence(key + 65) * 0.2)
        ctx.lineWidth = major ? 1.2 : 0.8
        ctx.stroke(path)
      }
      // Individual, irregularly spaced heads with tapered luminous tails.
      const period = 92 + sequence(key + 157) * 157
      groups.push({
        path,
        offsetY: side * d,
        period,
        offset: sequence(key + 83) * period,
        gain: power * (0.62 + sequence(key + 146) * 0.5),
        length: style === 'particles' ? 2.6 : 13 + sequence(key + 267) * 35,
        style,
      })
    }
  }
  ctx.restore()
  return groups
}

export function traceFlow(ctx, groups, phase) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.globalCompositeOperation = 'lighter'
  for (const { path, period, offset, gain, length, style } of groups) {
    const pos = phase + offset
    const particle = style === 'particles'
    if (style === 'lines') {
      ctx.lineDashOffset = -pos % period
      ctx.setLineDash([18, period - 18])
      ctx.lineWidth = 1.1
      ctx.strokeStyle = '#73d6ff'
      ctx.globalAlpha = gain * 0.5
      ctx.stroke(path)
      continue
    }
    for (const [portion, width, alpha, color] of [
      [1, particle ? 6 : 3, 0.1, '#009cff'],
      [1, particle ? 3 : 1.5, 0.25, '#118ad9'],
      [0.58, particle ? 2.5 : 1.2, 0.58, '#05acdf'],
      [0.16, particle ? 2 : 1.45, 0.8, '#7aeaff'],
    ]) {
      const len = length * portion
      ctx.lineDashOffset = -(pos - len) % period
      ctx.setLineDash([len, period - len])
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.globalAlpha = alpha * gain
      ctx.stroke(path)
    }
  }
  ctx.restore()
}

// Highlight one of the existing paths. The inlet marker is a selector,
// not a probe for pressure or velocity. Only visual emphasis changes.
export function highlight(ctx, selection, phase) {
  ctx.save()
  ctx.strokeStyle = '#83ffbd'
  ctx.shadowColor = '#32ffb8'
  ctx.shadowBlur = 10
  ctx.lineWidth = 2.5
  ctx.stroke(selection.path)
  ctx.shadowBlur = 0
  ctx.lineCap = 'round'
  ctx.setLineDash([3, 103])
  ctx.lineDashOffset = -phase
  ctx.lineWidth = 4.5
  ctx.strokeStyle = '#f1fff3'
  ctx.stroke(selection.path)
  ctx.restore()
}
