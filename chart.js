import { fmt } from './ui.js'

const traces = [
  { color: '#007f96', dash: '' },
  { color: '#d5691e', dash: '9 5' },
  { color: '#6357ac', dash: '2 5' },
]
export function sampleLine(index) {
  const { color, dash } = traces[index]
  return `<svg aria-hidden="true" width="28" height="8"><path d="M1 4H27" stroke="${color}" stroke-dasharray="${dash}" stroke-linecap="round" stroke-width="2.5"/></svg>`
}
function niceStep(span, count) {
  const raw = span / count
  const base = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 2.5, 5, 10].find((i) => base * i >= raw) * base
}
function label(n) {
  return fmt(n, Number.isInteger(n) ? 0 : Number.isInteger(n * 10) ? 1 : 2)
}

// Piecewise-linear SVG plot with independent subpaths at infeasible samples.
// All series share an ordered sampling grid. Tooltips snap to actual rows.
export function createPlot(container) {
  let run, metric, yLabel
  function draw() {
    const width = container.clientWidth
    if (!run || !width) return
    const { series, axis, symbol } = run
    const values = series.flatMap((g) => g.rows.filter((r) => r.ok).map((r) => r[metric]))
    if (!values.length) {
      container.textContent = 'No samples inside the model range.'
      return
    }
    const rows = series[0].rows
    const narrow = width < 520
    const height = narrow ? 290 : 336
    const left = Math.max(...values) > 999 ? 64 : 46
    const right = width - 19,
      bottom = height - 49,
      top = 30
    const start = rows[0].x,
      end = rows.at(-1).x
    const step = niceStep(Math.max(1, ...values), 5)
    const max = step * Math.ceil((Math.max(1, ...values) * 1.025) / step)
    const x = (val) => left + ((right - left) * (val - start)) / (end - start)
    const y = (val) => bottom - (val / max) * (bottom - top)
    const coords = (row) => x(row.x) + ',' + y(row[metric])
    const parts = [
      `<text class="axis" x="0" y="13">${yLabel}</text>`,
      `<text class="axis" text-anchor="middle" x="${(left + right) / 2}" y="${height - 6}">${axis} (${symbol})</text>`,
    ]
    for (let tick = 0; tick <= max + step / 2; tick += step) {
      parts.push(`<path d="M${left} ${y(tick)}H${right}" stroke="#dbe4ea"/>
        <text x="${left - 10}" y="${y(tick) + 4}" text-anchor="end">${label(tick)}</text>`)
    }
    const divisions = { speed: 6, area: run.preset === 'racing' ? 5 : 7, angle: 8, compare: 8 }[
      run.sweep
    ]
    for (let i = 0; i <= divisions; i++) {
      if (narrow && i % 2 && i !== divisions) continue
      if (narrow && i === divisions - 1 && divisions % 2) continue
      const value = Number((start + ((end - start) * i) / divisions).toFixed(5))
      parts.push(`<path d="M${x(value)} ${top}V${bottom}" stroke="#ecf0f3"/>
        <text x="${x(value)}" y="${bottom + 20}" text-anchor="middle">${label(value)}</text>`)
    }
    parts.push(`<path d="M${left} ${top}V${bottom}H${right}" fill="none" stroke="#94a6b4"/>`)
    series.forEach((g, i) => {
      const style = traces[i]
      let path = '',
        command = 'M'
      for (const row of g.rows) {
        if (!row.ok) {
          command = 'M'
          continue
        }
        path += command + coords(row)
        command = 'L'
      }
      parts.push(
        `<path d="${path}" stroke="${style.color}" stroke-dasharray="${style.dash}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" fill="none"/>`,
      )
      if (g.best && !g.flat)
        parts.push(
          `<circle cx="${x(g.best.x)}" cy="${y(g.best[metric])}" r="5.2" fill="${style.color}" stroke="white" stroke-width="2"/>`,
        )
    })
    container.innerHTML = `<svg role="img" aria-label="${yLabel} versus ${axis}. Use left and right arrows to inspect samples or read the results table." tabindex="0" viewBox="0 0 ${width} ${height}">
      ${parts.join('')}<g class="cursor"></g></svg><div class="tooltip" role="status" hidden></div>`
    const svg = container.querySelector('svg')
    const cursor = container.querySelector('.cursor')
    const tooltip = container.querySelector('.tooltip')
    let index = Math.floor(rows.length / 2)
    function inspect(i) {
      index = Math.max(0, Math.min(i, rows.length - 1))
      const px = x(rows[index].x)
      cursor.innerHTML =
        `<path d="M${px} ${top}V${bottom}" stroke="#728692" stroke-dasharray="3 4"/>` +
        series
          .map((g, j) =>
            g.rows[index].ok
              ? `<circle cx="${px}" cy="${y(g.rows[index][metric])}" r="4.5" fill="${traces[j].color}" stroke="white" stroke-width="2"/>`
              : '',
          )
          .join('')
      tooltip.innerHTML =
        `<b>${axis} · ${label(rows[index].x)} ${symbol}</b>` +
        series
          .map((g, j) => {
            const row = g.rows[index]
            const value = !row.ok
              ? 'Outside range'
              : metric === 'E'
                ? fmt(row.E, 4)
                : fmt(row[metric]) + ' N'
            return `<div>${sampleLine(j)}${run.sweep === 'compare' ? g.id : g.label} <strong>${value}</strong></div>`
          })
          .join('')
      tooltip.hidden = false
      tooltip.style.left =
        Math.max(
          0,
          Math.min(
            width - tooltip.offsetWidth,
            px > width / 2 ? px - tooltip.offsetWidth - 13 : px + 13,
          ),
        ) + 'px'
    }
    function clear() {
      cursor.innerHTML = ''
      tooltip.hidden = true
    }
    svg.onpointermove = svg.onpointerdown = (event) => {
      const offset = event.clientX - svg.getBoundingClientRect().left
      inspect(Math.round(((offset - left) / (right - left)) * (rows.length - 1)))
    }
    svg.onmouseleave = svg.onblur = clear
    svg.onfocus = () => inspect(index)
    svg.onkeydown = (event) => {
      if (event.key === 'Escape') clear()
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        event.preventDefault()
        inspect(
          { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: rows.length - 1 }[event.key],
        )
      }
    }
  }
  new ResizeObserver(draw).observe(container)
  return (data, key, title) => {
    run = data
    metric = key
    yLabel = title
    draw()
  }
}
