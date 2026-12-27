import { $, $$, fmt, signed } from './ui.js'
import { STANDARD } from './model.js'
import { PRESETS, grid, ranges, runSweep, compareWings, toCSV } from './studies.js'
import { createPlot, sampleLine } from './chart.js'

const axisNames = {
  E: 'Efficiency (|L| / D)',
  F: 'Useful force (N)',
  D: 'Total drag (N)',
  D0: 'Baseline drag (N)',
  Di: 'Induced drag (N)',
}
function inputSummary(run, group) {
  const r = group.flat ? group.rows.find((row) => row.ok) : group.best
  if (!r) return '<p>No feasible samples</p>'
  const where =
    run.sweep === 'speed'
      ? fmt(r.v, 0) + ' m/s'
      : run.sweep === 'area'
        ? fmt(r.s) + ' m²'
        : signed(r.deg, 2) + '°'
  const sign = run.preset === 'aircraft' ? 1 : -1
  return `<div class="peak-value">${fmt(r.E, 4)} ${group.flat ? '' : `<small>at ${where}</small>`}</div>
    ${group.flat ? `<p>Same efficiency throughout</p><p>First sample at ${where}</p>` : ''}
    <p>Useful force ${fmt(r.F)} N · Drag ${fmt(r.D)} N</p>
    ${group.endpoint ? '<p>Range-limited peak</p>' : ''}
    ${group.peak ? `<p>Continuous α★ ${signed(sign * group.peak.deg, 3)}° · E<sub>max</sub> ${fmt(group.peak.E, 4)}${group.peak.reachable ? '' : ' · Outside model range'}</p>` : ''}`
}

function renderTable(run) {
  const headings = [
    'Series',
    run.axis + ' (' + run.symbol + ')',
    'Status',
    'α (°)',
    'AR',
    'V (m/s)',
    'S (m²)',
    'b (m)',
    'q (Pa)',
    'C<sub>L</sub>',
    'C<sub>Di</sub>',
    'C<sub>D</sub>',
    'L (N)',
    'F (N)',
    'D₀ (N)',
    'Dᵢ (N)',
    'D (N)',
    'E',
  ]
  $('#data').innerHTML =
    '<thead><tr>' +
    headings.map((h) => '<th scope="col">' + h + '</th>').join('') +
    '</tr></thead><tbody>' +
    run.series
      .map((g) =>
        g.rows
          .map((r) => {
            const values = [
              fmt(r.x, run.sweep === 'speed' ? 0 : 2),
              r.ok ? 'Valid' : 'Outside model range',
              signed(r.deg, 3),
              fmt(r.ar, 1),
              fmt(r.v, 0),
              fmt(r.s),
              fmt(r.b, 3),
              fmt(r.q),
              fmt(r.cl, 5),
              fmt(r.cdi, 5),
              fmt(r.cd, 5),
              fmt(r.L),
              fmt(r.F),
              fmt(r.D0),
              fmt(r.Di),
              fmt(r.D),
              fmt(r.E, 4),
            ]
            return (
              `<tr ${r.ok ? '' : 'class="outside"'}><th scope="row">${run.sweep === 'compare' ? g.id : g.label}</th>` +
              values.map((value) => '<td>' + value + '</td>').join('') +
              '</tr>'
            )
          })
          .join(''),
      )
      .join('') +
    '</tbody>'
  $('.scroll-table').scrollTo(0, 0)
}

export function initExperiment(picker) {
  const plot = createPlot($('#graph'))
  let preset = 'aircraft'
  let run
  const sweep = () => $('#sweep').value
  function refreshPlot() {
    const metric = $('#metric').value
    $('#plot-title').textContent = axisNames[metric].split(' (')[0] + ' vs ' + run.axis.toLowerCase()
    const sharedBaseline =
      metric === 'D0' &&
      run.series.every((g) => g.rows.every((row, i) => !row.ok || row.D0 === run.series[0].rows[i].D0))
    $('.plot-notes span:last-child').textContent = sharedBaseline
      ? 'Baseline drag is identical wherever the series overlap.'
      : 'Markers show peak sampled efficiency.'
    plot(run, metric, axisNames[metric])
  }
  function generate() {
    run =
      sweep() === 'compare'
        ? compareWings(
            preset,
            $$('#compare-inputs fieldset').map((group) => ({
              ar: Number(group.querySelector('.compare-ar').value),
              s: Number(group.querySelector('.compare-s').value),
            })),
          )
        : runSweep(preset, sweep())
    $('#results').hidden = false
    $('#ready').hidden = true
    $('#export').disabled = false
    const { series } = run
    $('#legend').innerHTML = series.map((g, i) => `<span>${sampleLine(i)}${g.label}</span>`).join('')
    $('#peak-list').innerHTML = series
      .map((g, i) => `<section><h3>${sampleLine(i)}${g.label}</h3>${inputSummary(run, g)}</section>`)
      .join('')
    const total = series.reduce((n, g) => n + g.rows.length, 0)
    const gaps = series.reduce((n, g) => n + g.invalid, 0)
    $('#gaps').textContent =
      gaps + ' of ' + total + ' samples outside model range' + (gaps ? ' · omitted from plot' : '')
    $('#count').textContent = total + ' rows'
    refreshPlot()
    renderTable(run)
  }
  function comparison() {
    const bounds = ranges(preset)
    const def = PRESETS[preset]
    const choices = (key, selected) =>
      grid(bounds[key])
        .map(
          (n) =>
            `<option value="${n}" ${n === selected ? 'selected' : ''}>${fmt(n, key === 'ar' ? 1 : 2)}</option>`,
        )
        .join('')
    $('#compare-inputs').innerHTML = [def.ar, def.ars[2]]
      .map(
        (ar, i) => `
      <fieldset><legend>Wing ${i ? 'B' : 'A'}</legend>
        <label class="select-field">AR<select class="compare-ar">${choices('ar', ar)}</select></label>
        <label class="select-field">Area (m²)<select class="compare-s">${choices('s', def.s)}</select></label>
      </fieldset>`,
      )
      .join('')
    $('#compare-inputs').onchange = () => {
      if (run) generate()
    }
  }
  function configure(key = preset) {
    preset = key
    run = null
    picker($('#study-picker'), preset, configure)
    $('#results').hidden = true
    $('#export').disabled = true
    $('#ready').hidden = false
    $('#metric').value = 'E'
    $('#compare-inputs').hidden = sweep() !== 'compare'
    const { v, s, deg, ar, ars, target } = PRESETS[preset]
    if (sweep() === 'compare') comparison()
    const fixed =
      sweep() === 'angle'
        ? [v + ' m/s', fmt(s) + ' m²', 'AR ' + ars.join(', ')]
        : sweep() === 'compare'
          ? [v + ' m/s', 'Angle magnitude 0–8°', 'Live updates after first run']
          : [
              'AR ' + ar,
              sweep() === 'speed' ? fmt(s) + ' m²' : v + ' m/s',
              signed(deg, 2) + '° vs ' + signed(target, 0) + ' N load',
            ]
    $('#fixed').innerHTML =
      '<b>Fixed inputs</b>' +
      [
        ...fixed,
        'ρ ' + fmt(STANDARD.rho, 3) + ' kg/m³',
        'e ' + fmt(STANDARD.e),
        'C<sub>D0</sub> ' + fmt(STANDARD.cd0, 3),
      ]
        .map((t) => '<span>' + t + '</span>')
        .join('')
  }
  $('#metric').onchange = refreshPlot
  $('#sweep').onchange = () => configure()
  $('#run').onclick = generate
  $('#export').onclick = () => {
    if (!run) return
    const url = URL.createObjectURL(new Blob([toCSV(run)], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `aerolab-${preset}-${run.sweep}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }
  configure()
  generate()
}
