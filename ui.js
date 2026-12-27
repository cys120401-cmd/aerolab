// A small shared set of stroked icons. Text labels live on the parent controls.
const icons = {
  trace: 'M2 7C9 7 9 3 14 3S20 6 22 6M2 12C9 12 9 8 14 8S20 11 22 11M2 17C9 17 9 21 14 21S20 18 22 18',
  tilt: 'M12 3v18m-6-12 6-6 6 6m-12 6 6 6 6-6',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  wind: 'M2 8h11a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h10a3 3 0 1 1-3 3',
  trophy:
    'M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v2a5 5 0 0 0 4.3 5M17 5h4v2a5 5 0 0 1-4.3 5M12 15v4m-4 2h8m-6 0 2-2 2 2',
  lab: 'M9 3h6m-5 0v7L3.5 19a1.5 1.5 0 0 0 1.3 2h14.4a1.5 1.5 0 0 0 1.3-2L14 10V3M7 14h10',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  reset: 'M3 10a9 9 0 1 1 1.5 7M3 4v6h6',
  layers: 'm12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  sliders:
    'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  aircraft: 'M3 14V12l7-5V4c0-1.5 1-3 2-3s2 1.5 2 3v3l7 5v2l-7-2v6l2.5 2v2L12 21l-4.5 1v-2l2.5-2v-6z',
  car: 'm3 12 2-5q.5-1 2-1h10q1.5 0 2 1l2 5m-18 0h18l1 2v4H2v-4zM4 18v2h3v-2m10 0v2h3v-2M5 15h2m10 0h2M2 10h2m16 0h2',
  pause: 'M8 5v14M16 5v14',
  play: 'm6 4 14 8-14 8Z',
  expand: 'M9 4H4v5m11-5h5v5m0 6v5h-5m-6 0H4v-5',
  shrink: 'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
  pin: 'm14 3 7 7m-2-2-6 6v4L6 11h4l6-6M9.5 14.5 3 21',
  check: 'm4 12 5 5L20 6',
  close: 'M6 6l12 12M18 6 6 18',
  up: 'M12 21V3m-7 7 7-7 7 7',
  right: 'M3 12h18m-7-7 7 7-7 7',
  down: 'M12 3v18m-7-7 7 7 7-7',
  gauge: 'M4 19a10 10 0 1 1 16 0ZM12 14l5-6M6 13h1m0-5 1 1m4-4v1m5 7h1',
  chevron: 'm6 9 6 6 6-6',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.25',
  bars: 'M3 4v16h18M7 15h12m-12-4h7M7 7h10',
  plan: 'M3 8h18v8H3zM3 3v2m0-1h18m0-1v2M12 6v12',
  math: 'M18 6V4H5l8 8-8 8h13v-2',
  lock: 'M6 10h12v11H6zM8 10V7a4 4 0 1 1 8 0v3',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  chart: 'M3 4v16h18M6 15l5-6 4 3 6-7',
  bulb: 'M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8zM10 21h4',
  table: 'M3 4h18v16H3zM3 10h18M3 15h18M10 10v10',
  double: 'm5 6 6 6-6 6m8-12 6 6-6 6',
  compare: 'M3 6h17l-4-4m5 16H4l4 4',
  target: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1',
}

export const icon = (id) =>
  `<svg class="icon i-${id}" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[id]}"/></svg>`
export const $ = (selector) => document.querySelector(selector)
export const $$ = (selector) => [...document.querySelectorAll(selector)]
const formatters = new Map()
export function fmt(n, digits = 2, signed = false) {
  if (!Number.isFinite(n)) return '—'
  if (!formatters.has(digits))
    formatters.set(
      digits,
      new Intl.NumberFormat('en-US', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }),
    )
  const value = Number(n.toFixed(digits)) === 0 ? 0 : n
  const sign = value < 0 ? '−' : signed && value > 0 ? '+' : ''
  return sign + formatters.get(digits).format(Math.abs(value))
}
export const signed = (n, digits = 2) => fmt(n, digits, true)
export const names = {
  F: 'Downforce',
  L: 'Lift',
  D: 'Drag',
  b: 'Span',
  E: 'Efficiency',
  deg: 'Required angle',
  D0: 'Baseline drag',
  Di: 'Induced drag',
}
