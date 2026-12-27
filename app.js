import { ROUNDS, coaching, benchmark } from './rounds.js'
import { insight, explain } from './lessons.js'
import { wing, atLoad, STANDARD, optimum } from './model.js'
import { defaults, PRESETS, ranges, CHALLENGES, evaluate, isBetter } from './studies.js'
import { $, $$, fmt, signed, icon, names } from './ui.js'
import { createTunnel, bindHandle } from './tunnel.js'
import { initExperiment } from './experiment.js'

$$('[data-i]').forEach((node) => (node.outerHTML = icon(node.dataset.i)))
const tunnel = createTunnel($('#tunnel'))
const fields = {
  deg: ['Angle of attack', 'α', '°', 2],
  v: ['Airspeed', 'V', 'm/s', 0],
  s: ['Wing area', 'S', 'm²', 2],
  ar: ['Aspect ratio', 'AR', '', 1],
  rho: ['Air density', 'ρ', 'kg/m³', 3],
  e: ['Span efficiency', 'e', '', 2],
  cd0: ['Baseline drag', 'C<sub>D0</sub>', '', 3],
}
const lab = { preset: 'aircraft', values: defaults('aircraft'), pin: null, hold: false, target: 5000 }
let topic = 'deg'
let liveResult
let mode = 'tunnel'
let active = 0,
  round = 0
let challengeValues = defaults('aircraft')
let attempt
const records = ROUNDS.map((group) => group.map(() => ({ passes: 0, best: null })))
const inChallenge = () => mode === 'challenges'
const current = () => ROUNDS[active][round]
const preset = () => (inChallenge() ? current().preset : lab.preset)
const values = () => (inChallenge() ? challengeValues : lab.values)

function wingPicker(element, selected, select, locked = false) {
  element.innerHTML = Object.entries(PRESETS)
    .map(
      ([key, item]) =>
        `<button data-preset="${key}" aria-pressed="${key === selected}" ${locked ? 'disabled' : ''}>
      ${icon(key === 'aircraft' ? 'aircraft' : 'car')}${item.name}</button>`,
    )
    .join('')
  for (const button of element.children) button.onclick = () => select(button.dataset.preset)
}

function parameter(key) {
  const [title, symbol, unit] = fields[key]
  const [min, max, step] = ranges(preset())[key]
  const auto = key === 'deg' && (inChallenge() ? Boolean(current().target) : lab.hold)
  const locked = auto || (inChallenge() && !current().controls.includes(key))
  const attrs = `min="${min}" max="${max}" step="${step}" ${locked ? 'disabled' : ''}`
  const aria = title + (unit ? ' in ' + unit : '')
  const digits = ['rho', 'cd0'].includes(key)
    ? 3
    : key === 'e' || (key === 's' && preset() === 'racing')
      ? 2
      : 0
  const nudge = (delta) =>
    locked
      ? ''
      : `<button class="nudge" data-delta="${delta}" aria-label="${delta < 0 ? 'Decrease' : 'Increase'} ${title.toLowerCase()}">${icon(delta < 0 ? 'minus' : 'plus')}</button>`
  return `<div class="parameter ${locked ? 'is-locked' : ''}" data-field="${key}">
    <div class="param-head">
      <label for="slider-${key}">${title} <span>${symbol}</span></label>
      ${locked ? (auto ? '<span class="auto">Auto</span>' : icon('lock')) : ''}
      ${key === 'v' && !inChallenge() ? '<button id="double" title="Double the airspeed">' + icon('double') + 'Double speed</button>' : ''}
      <div class="stepper">${nudge(-1)}<div class="value">
        ${auto ? '<output id="auto-angle"></output>' : `<input id="number-${key}" aria-label="${aria}" type="number" inputmode="decimal" ${attrs}>`}
        <span>${unit}</span>
      </div>${nudge(1)}</div>
    </div>
    <input type="range" id="slider-${key}" aria-label="${aria}" ${attrs}>
    <div class="bounds"><span>${fmt(min, digits)}${key === 'deg' ? '°' : ''}</span><span>${fmt(max, digits)}${key === 'deg' ? '°' : ''}</span></div>
  </div>`
}
function buildControls() {
  $('#load-mode').hidden = inChallenge()
  $('#hold').checked = lab.hold
  $('#hold-title').textContent = lab.preset === 'racing' ? 'Hold downforce' : 'Hold lift'
  $('#load-field').hidden = !lab.hold
  $('#manual-note').hidden = lab.hold
  $('#target').value = lab.target
  wingPicker($('#wing-picker'), preset(), resetWing, inChallenge())
  $('#parameters').innerHTML = ['deg', 'v', 's', 'ar'].map(parameter).join('')
  $('#advanced').hidden = inChallenge()
  $('#locked').hidden = !inChallenge()
  $('#assumptions').innerHTML = inChallenge() ? '' : ['rho', 'e', 'cd0'].map(parameter).join('')
  $$('.parameter').forEach((group) => {
    const key = group.dataset.field
    const range = group.querySelector('[type=range]')
    const number = group.querySelector('[type=number]')
    group.querySelectorAll('.nudge').forEach(
      (button) =>
        (button.onclick = () => {
          if (button.dataset.delta === '1') range.stepUp()
          else range.stepDown()
          change(key, range.valueAsNumber)
        }),
    )
    if (range.disabled) return
    range.oninput = () => change(key, range.valueAsNumber)
    number.onchange = () => {
      // Native sliders bound and quantize manual entries to the same legal grid.
      if (Number.isFinite(number.valueAsNumber)) range.value = number.value
      change(key, range.valueAsNumber)
    }
    number.onkeydown = (e) => {
      if (e.key === 'Enter') number.blur()
      if (e.key === 'Escape') {
        number.value = values()[key]
        number.blur()
      }
    }
  })
  if ($('#double')) $('#double').onclick = () => change('v', lab.values.v * 2)
  $('#pin').hidden = inChallenge()
  render()
}
function change(key, value) {
  topic = key
  values()[key] = value
  const coachingOpen = inChallenge() && !$('#debrief').hidden
  if (coachingOpen) {
    $('#debrief').style.minHeight = $('#debrief').offsetHeight + 'px'
    $('#feedback').textContent = 'Design changed. Check again to score.'
  }
  render()
  if (coachingOpen) $('#debrief').textContent = coaching(current(), attempt)
}
function resetWing(key) {
  lab.preset = key
  lab.values = defaults(key)
  lab.pin = null
  topic = 'deg'
  lab.hold = false
  lab.target = Math.abs(PRESETS[key].target)
  buildControls()
}
function syncControls(r) {
  $$('.parameter').forEach((group) => {
    const key = group.dataset.field
    const range = group.querySelector('[type=range]')
    const number = group.querySelector('[type=number]')
    const n = r[key]
    const auto = !number
    if (auto) {
      $('#auto-angle').textContent = signed(n, 3)
      group.classList.toggle('invalid', !r.ok)
      range.step = 'any'
      range.style.visibility = r.ok ? 'visible' : 'hidden'
      group.querySelector('.bounds').style.visibility = range.style.visibility
    } else number.value = n.toFixed(fields[key][3])
    if (!auto || r.ok) range.value = n
    range.style.setProperty('--fill', (100 * (n - range.min)) / (range.max - range.min) + '%')
  })
  for (const [el, key] of [
    [$('#wing-handle'), 'deg'],
    [$('#wind-handle'), 'v'],
  ]) {
    const input = $('#slider-' + key)
    el.disabled = input.disabled
    el.setAttribute('aria-valuenow', input.value)
    el.setAttribute('aria-valuetext', input.value + (key === 'v' ? ' metres per second' : ' degrees'))
    el.setAttribute('aria-valuemin', input.min)
    el.setAttribute('aria-valuemax', input.max)
    el.title = input.disabled
      ? 'Fixed by this challenge'
      : key === 'deg'
        ? 'Drag up to raise the leading edge, or use arrow keys'
        : 'Drag right to increase speed, or use arrow keys'
  }
  if ($('#double')) $('#double').disabled = r.v * 2 > 80
  $('.custom-tag').hidden = Object.keys(STANDARD).every((key) => r[key] === STANDARD[key])
}
function metrics(r) {
  const racing = preset() === 'racing'
  const pin = inChallenge() ? null : lab.pin
  $('#pin').innerHTML = pin ? icon('close') + 'Clear comparison' : icon('pin') + 'Pin comparison'
  $('.metrics').innerHTML = [
    [
      'F',
      racing ? 'Downforce' : 'Lift force',
      racing ? 'down' : 'up',
      racing ? 'L = ' + signed(r.L) + ' N' : 'C<sub>L</sub> = ' + fmt(r.cl, 5),
    ],
    ['D', 'Drag force', 'right', 'C<sub>D</sub> = ' + fmt(r.cd, 5)],
    ['E', 'Efficiency', 'gauge', '|L| / D'],
  ]
    .map(
      ([key, title, mark, detail]) => `<div class="metric ${key}">
    <h3><button data-learn="${key}" aria-label="Explain ${title.toLowerCase()}">${icon(mark)}${title}${icon('info')}</button></h3>
    <div class="reading">${fmt(r[key])} <small>${key === 'E' ? ': 1' : 'N'}</small></div>
    <div class="metric-detail">${
      !r.ok
        ? 'Outside range'
        : pin
          ? `<span class="delta">Δ ${signed(r[key] - pin[key])}${key === 'E' ? '' : ' N'}</span> vs pin`
          : detail
    }</div>
  </div>`,
    )
    .join('')
}
function support(r) {
  $('#drag-total').textContent = r.ok ? fmt(r.D) + ' N total' : 'Outside model range'
  const fraction = r.ok ? r.D0 / r.D : 0
  $('#drag-bar').classList.toggle('empty', !r.ok)
  $('#drag-bar span').style.width = fraction * 100 + '%'
  $('#drag-legend').innerHTML = [
    ['Baseline', 'D₀', r.D0, fraction],
    ['Induced', 'Dᵢ', r.Di, 1 - fraction],
  ]
    .map(
      ([
        name,
        symbol,
        val,
        share,
      ]) => `<div><span class="swatch"></span>${name} <span class="symbol">${symbol}</span>
     <strong>${fmt(val)} N</strong><span class="share">${r.ok ? fmt(share * 100, 1) + '%' : '—'}</span></div>`,
    )
    .join('')
  // One scale for both planform dimensions. The drawing fits AR = 4…12.
  const width = 246,
    height = width / r.ar,
    top = 47 - height / 2
  $('#plan').innerHTML = `
    <defs><pattern id="plan-grid" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 12V0H12" fill="none" stroke="#d7e3e8" stroke-width="1"/></pattern></defs>
    <rect width="320" height="88" fill="url(#plan-grid)"/>
    <g fill="none" stroke="#587281" stroke-width="1">
      <path d="M27 ${top - 5}V4m246 0V${top - 5}M27 8h246m15 ${top - 8}h-10m10 ${height}h-10m6 0v${-height}"/>
      <path d="M31 6l-4 2 4 2m238-4 4 2-4 2m13 ${top + 4 - 10} 2-4 2 4m-4 ${height - 8} 2 4 2-4"/>
      <rect x="27" y="${top}" width="${width}" height="${height}" fill="#97dfe652" stroke="#0a899a" stroke-width="1.5"/>
      <path d="M150 15v70" stroke-dasharray="4 3"/>
    </g>
    <rect x="141" width="18" height="15" fill="#f7fafb"/>
    <g fill="#334f60" text-anchor="middle" font-family="Plex,monospace" font-size="13"><text x="150" y="12">b</text><text x="296" y="51">c</text></g>`
  $('#dimensions').innerHTML = `<div>Span <em>b</em><strong>${fmt(r.b, 3)} m</strong></div>
    <div>Chord <em>c</em><strong>${fmt(r.c, 3)} m</strong></div>`
}
function math(r) {
  const peak = optimum(r.ar, r)
  const common = [
    ['Dynamic pressure q', fmt(r.q) + ' Pa'],
    ['Span b', fmt(r.b, 3) + ' m'],
    ['Lift slope a', fmt(r.a, 5) + ' rad⁻¹'],
    ['Drag factor k', fmt(r.k, 5)],
  ]
  const derived = [
    ['Lift coefficient C<sub>L</sub>', fmt(r.cl, 5)],
    ['Induced C<sub>Di</sub>', fmt(r.cdi, 5)],
    ['Total C<sub>D</sub>', fmt(r.cd, 5)],
    ['Signed lift L', signed(r.L) + ' N'],
  ]
  const explanation =
    Math.abs(r.Di - r.D0) < 1e-9
      ? 'Equal baseline and induced drag give peak efficiency.'
      : r.Di > r.D0
        ? 'Induced drag dominates because the lift coefficient is above the balance point in magnitude.'
        : 'Baseline drag dominates because the lift coefficient is below the balance point in magnitude.'
  $('#equations').innerHTML = `<div class="quantities">${[...common, ...(r.ok ? derived : [])]
    .map(([k, v]) => `<div>${k}<strong>${v}</strong></div>`)
    .join('')}</div>
    <div class="formulas">
    <p>q = ½ × ${fmt(r.rho, 3)} × ${r.v}² = ${fmt(r.q)} Pa</p>
    <p>k = 1 / (π × ${fmt(r.e)} × ${fmt(r.ar, 1)})</p>
    <p>a = 2π / (1 + 2πk)</p>
    ${
      r.ok
        ? `<p>C<sub>L</sub> = a × (${signed(r.deg, 3)} × π / 180)</p>
    <p>L ≈ ${fmt(r.q)} × ${fmt(r.s)} × ${fmt(r.cl, 5)} ≈ ${signed(r.L)} N</p>
    <p>D ≈ ${fmt(r.q)} × ${fmt(r.s)} × (${fmt(r.cd0, 5)} + ${fmt(r.cdi, 5)}) ≈ ${fmt(r.D)} N</p>
    <p>E = |L| / D ≈ ${fmt(r.E, 4)}</p>`
        : `<p>Required α = ${signed(r.deg, 3)}° · Outside model range</p>`
    }
    </div>
    ${r.ok ? `<p class="interpretation">${explanation} Continuous peak efficiency is ${fmt(peak.E, 4)} at ${signed(peak.deg * (preset() === 'racing' ? -1 : 1), 3)}°${peak.reachable ? '' : ' (outside model range)'}. Calculations use unrounded inputs.</p>` : ''}`
}
function render() {
  let r
  if (inChallenge()) {
    attempt = evaluate(current(), challengeValues)
    r = { ...attempt.result, auto: Boolean(current().target) }
    renderChecks()
  } else {
    const { deg, ar, v, s } = lab.values
    const load = lab.preset === 'aircraft' ? lab.target : -lab.target
    r = lab.hold
      ? { ...atLoad(load, ar, v, s, lab.values), auto: true }
      : wing(deg, ar, v, s, lab.values)
  }
  liveResult = r
  const [heading, summary] = insight(topic, r, preset())
  $('#insight-title').textContent = heading
  $('#insight-body').textContent = summary
  syncControls(r)
  tunnel.update(r)
  metrics(r)
  support(r)
  math(r)
  $('#pause').disabled = !r.ok || !$('[data-layer=flow]').checked
  $('#tunnel').setAttribute(
    'aria-label',
    r.ok
      ? `Schematic left-to-right airflow at ${r.v} m/s. Signed angle ${signed(r.deg, 3)} degrees. Lift ${signed(r.L)} N, drag ${fmt(r.D)} N. Separate arrow scales. No CFD.`
      : `Outside model range. Required angle ${signed(r.deg, 3)} degrees.`,
  )
  $('#pin').disabled = !r.ok && !lab.pin
  $('#pin').onclick = () => {
    lab.pin = lab.pin ? null : r
    render()
  }
}

function progress() {
  const cleared = records.flat().filter((r) => r.best !== null).length
  const total = records.flat().length
  $('#solved').textContent = cleared + ' / ' + total + ' solved'
  $$('.challenge-list button').forEach((el, i) => {
    el.setAttribute('aria-pressed', i === active)
    el.classList.toggle(
      'done',
      records[i].every((r) => r.best !== null),
    )
  })
  $$('#rounds button').forEach((b, i) => {
    b.setAttribute('aria-pressed', i === round)
    const passed = records[active][i].best !== null
    b.innerHTML = passed ? icon('check') : i + 1
    b.setAttribute('aria-label', 'Round ' + (i + 1) + (passed ? ', solved' : ''))
    b.title = ROUNDS[active][i].label || 'Reference design'
  })
}
function selectChallenge(index, stage = 0) {
  active = index
  round = stage
  const ch = current()
  challengeValues = defaults(ch.preset)
  topic = ch.controls[0]
  progress()
  $('#challenge-name').textContent = ch.label || ch.name
  $('#goal').textContent = ch.goal
  $('.objective details').open = false
  $('#feedback').textContent = ''
  $('#debrief').hidden = true
  buildControls()
}
function renderChecks() {
  const { checks } = attempt
  $('#limits').innerHTML = checks
    .map(({ id, op, limit, value, pass }) => {
      const digits = ['deg', 'b'].includes(id) ? 3 : 2
      const unit = id === 'deg' ? '°' : id === 'b' ? ' m' : ' N'
      const delta = value - limit
      const margin = !Number.isFinite(delta)
        ? 'Outside range'
        : delta === 0
          ? 'At limit'
          : fmt(Math.abs(delta), digits) + unit + (delta < 0 ? ' below' : ' above')
      return `<div class="limit ${pass ? 'met' : ''}">
      <span>${icon(pass ? 'check' : 'info')}${names[id]} ${op} ${fmt(limit, Number.isInteger(limit) ? 0 : 2)}${unit}</span>
      <strong>${fmt(value, digits)}${value === undefined ? '' : unit}</strong>
      <small>${margin}</small>
      </div>`
    })
    .join('')
  const { passes, best, design } = records[active][round]
  $('#record').innerHTML =
    `Best ${names[current().score].toLowerCase()} <strong>${best === null ? '—' : fmt(best) + ' N'}</strong>
    <span>${passes} passed</span>`
  $('#hint').textContent = coaching(current(), attempt)
  $('#check').classList.toggle('ready', attempt.passed)
  $('#restore').hidden = !design || current().controls.every((k) => design[k] === challengeValues[k])
  $('#next-round').hidden = best === null
  $('#next-round').innerHTML = (round === 2 ? 'Next challenge' : 'Next round') + icon('right')
  $('#round-actions').hidden = best === null
}
$('.challenge-list').innerHTML = CHALLENGES.map(
  (c, i) => `<button><span>0${i + 1}</span>${c.name}</button>`,
).join('')
$$('.challenge-list button').forEach((b, i) => (b.onclick = () => selectChallenge(i)))
$$('#rounds button').forEach((b, i) => (b.onclick = () => selectChallenge(active, i)))
$('#next-round').onclick = () =>
  round === 2 ? selectChallenge((active + 1) % ROUNDS.length) : selectChallenge(active, round + 1)
$('#restore').onclick = () => {
  challengeValues = { ...records[active][round].design }
  $('#feedback').textContent = 'Best design restored.'
  $('#debrief').hidden = true
  render()
}
$('#check').onclick = () => {
  const ch = current()
  const record = records[active][round]
  $('#debrief').style.minHeight = ''
  $('#debrief').hidden = false
  if (!attempt.passed) {
    $('#feedback').textContent = attempt.result.ok
      ? 'Some limits still need work.'
      : 'Outside model range. Increase airspeed.'
    const first = attempt.checks.find((check) => !check.pass)
    const excess = first.op === '≤'
    const unit = first.id === 'b' ? ' m' : first.id === 'deg' ? '°' : ' N'
    const gap = fmt(Math.abs(first.value - first.limit), unit === ' N' ? 2 : 3)
    const review =
      names[first.id] + ' is ' + gap + unit + (excess ? ' above the limit. ' : ' below the target. ')
    $('#debrief').textContent =
      review +
      ($('.objective details').open
        ? 'Try the adjustment in the hint, then check your design again.'
        : coaching(ch, attempt))
    return
  }
  const best = isBetter(ch, attempt.score, record.best)
  if (best) {
    record.best = attempt.score
    record.design = { ...challengeValues }
  }
  record.passes++
  record.grid ??= benchmark(ch)
  const gap = Math.abs(attempt.score - record.grid.best.score)
  const ranking =
    gap === 0
      ? 'Best result on this grid.'
      : fmt(gap, 3) +
        ' N ' +
        (ch.score === 'D' ? 'above the lowest drag.' : 'below the highest downforce.')
  const r = attempt.result
  const explanation = ch.target
    ? 'With the load fixed, baseline drag increases with speed squared while induced drag decreases. Here they are ' +
      fmt(r.D0) +
      ' N and ' +
      fmt(r.Di) +
      ' N.'
    : active === 1
      ? 'This wing clears the span limit by ' +
        fmt(ch.limits[2][2] - r.b, 3) +
        ' m. A higher aspect ratio would reduce induced drag for the same lift, but it would also make the wing longer.'
      : 'Your wing produces ' +
        fmt(r.E) +
        ' N of downforce for every newton of drag. More tilt increases drag quadratically through the induced term.'
  $('#debrief').textContent = ranking + ' ' + explanation
  progress()
  renderChecks()
  $('#feedback').textContent =
    'Passed · ' +
    fmt(attempt.score) +
    ' N ' +
    names[ch.score].toLowerCase() +
    (best ? ' · New best' : '')
}
$('#reset').onclick = () => (inChallenge() ? selectChallenge(active, round) : resetWing(lab.preset))

bindHandle($('#wing-handle'), 'deg', change)
bindHandle($('#wind-handle'), 'v', change)
$('#flow-style').onchange = (event) => tunnel.layer('style', event.target.value)
$('#flow-density').onchange = (event) => tunnel.layer('density', Number(event.target.value))
$('#hold').onchange = (event) => {
  lab.hold = event.target.checked
  topic = lab.hold ? 'load' : 'deg'
  buildControls()
}
$('#target').onchange = (event) => {
  const field = event.target
  if (Number.isSafeInteger(Math.round(field.valueAsNumber)))
    lab.target = Math.max(0, Math.round(field.valueAsNumber))
  field.value = lab.target
  topic = 'load'
  render()
}
$('#target').onkeydown = (event) => {
  if (event.key === 'Escape') event.target.value = lab.target
  if (event.key === 'Enter' || event.key === 'Escape') event.target.blur()
}
$('#explain').onclick = () => explain(topic, liveResult, preset())
$('.instrument').addEventListener('click', (event) => {
  const tag = event.target.closest('[data-learn]')
  if (tag) explain(tag.dataset.learn, liveResult, preset())
})
$('#lesson-dismiss').onclick = () => $('#lesson').close()
$('#lesson').onclick = (event) => {
  if (event.target === $('#lesson')) $('#lesson').close()
}

function toggleMotion(paused) {
  tunnel.pause(paused)
  const text = paused ? 'Resume airflow' : 'Pause airflow'
  $('#pause').innerHTML = icon(paused ? 'play' : 'pause')
  $('#pause').setAttribute('aria-label', text)
  $('#pause').title = text
  $('#live').textContent = paused ? 'Paused' : 'Live'
  $('#live').classList.toggle('paused', paused)
}
tunnel.motion.onchange = (event) => toggleMotion(event.matches)
$('#pause').onclick = () => toggleMotion(!tunnel.paused)
toggleMotion(tunnel.paused)
function toggleLayers(open) {
  $('#layers').setAttribute('aria-expanded', open)
  $('#layer-menu').hidden = !open
}
$('#layers').setAttribute('aria-label', 'Display layers')
$('#layers').onclick = () => toggleLayers($('#layer-menu').hidden)
document.addEventListener('click', (event) => {
  if (!event.target.closest('.layer-wrap')) toggleLayers(false)
})
$$('[data-layer]').forEach(
  (el) =>
    (el.onchange = () => {
      tunnel.layer(el.dataset.layer, el.checked)
      if (el.dataset.layer === 'flow') {
        $('#pause').disabled = !el.checked || !liveResult.ok
        $('#flow-style').disabled = $('#flow-density').disabled = !el.checked
      }
    }),
)
function expand(on) {
  document.body.classList.toggle('expanded', on)
  $('#expand').innerHTML = icon(on ? 'shrink' : 'expand')
  $('#expand').title = on ? 'Exit expanded view' : 'Expand tunnel'
  $('#expand').setAttribute('aria-label', $('#expand').title)
  $$('.sitebar,#challenges,.support,.math,footer').forEach((el) => (el.inert = on))
}
$('#expand').onclick = () => expand(!document.body.classList.contains('expanded'))
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || $('#guide').open || $('#lesson').open) return
  if (!$('#layer-menu').hidden) {
    toggleLayers(false)
    $('#layers').focus()
  } else if (document.body.classList.contains('expanded')) {
    expand(false)
    $('#expand').focus()
  }
})
$$('[data-guide]').forEach((btn) => (btn.onclick = () => $('#guide').showModal()))
$('#dismiss').onclick = () => $('#guide').close()
$('#guide').onclick = (event) => {
  if (event.target === $('#guide')) $('#guide').close()
}

let experimentsStarted = false
$$('[data-mode]').forEach(
  (button) =>
    (button.onclick = () => {
      if (mode === button.dataset.mode) return
      mode = button.dataset.mode
      $$('[data-mode]').forEach((b) => b.removeAttribute('aria-current'))
      button.setAttribute('aria-current', 'page')
      document.title = 'AEROLAB · ' + button.textContent
      $('#bench').hidden = mode === 'experiment'
      $('#experiment').hidden = mode !== 'experiment'
      $('#challenges').hidden = !inChallenge()
      if (mode === 'experiment') {
        if (!experimentsStarted) initExperiment(wingPicker)
        experimentsStarted = true
      } else if (inChallenge()) selectChallenge(active, round)
      else {
        topic = lab.hold ? 'load' : 'deg'
        buildControls()
      }
    }),
)
buildControls()
