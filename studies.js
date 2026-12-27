import { wing, atLoad, optimum, MODEL, STANDARD, MAX_ANGLE } from './model.js'

export const PRESETS = {
  aircraft: { name: 'Aircraft', deg: 4, ar: 8, v: 40, s: 12, target: 5000, ars: [4, 8, 12] },
  racing: { name: 'Racing wing', deg: -6, ar: 5, v: 60, s: 0.5, target: -400, ars: [4, 5, 6] },
}
export function defaults(preset) {
  const { deg, ar, v, s } = PRESETS[preset]
  return { deg, ar, v, s, ...STANDARD }
}
export function ranges(preset) {
  const race = preset === 'racing'
  return {
    deg: race ? [-MAX_ANGLE, 0, 0.25] : [0, MAX_ANGLE, 0.25],
    v: [20, 80, 1],
    s: race ? [0.3, 0.8, 0.05] : [6, 20, 0.5],
    ar: [4, race ? 6 : 12, 0.5],
    rho: [0.5, 1.5, 0.005],
    e: [0.5, 1, 0.01],
    cd0: [0.005, 0.04, 0.001],
  }
}
export function grid([min, max, step]) {
  return Array.from(
    { length: Math.round((max - min) / step) + 1 },
    (_, i) => Number((min + i * step).toFixed(6)) || 0,
  )
}

export const CHALLENGES = [
  {
    name: 'Carry the load',
    preset: 'aircraft',
    controls: ['v'],
    target: 5000,
    goal: 'Minimize drag while carrying 5,000 N. The angle adjusts automatically.',
    hint: 'Look for a speed where baseline and induced drag are nearly equal.',
    limits: [['D', '≤', 245]],
    score: 'D',
  },
  {
    name: 'Fit the hangar',
    preset: 'aircraft',
    controls: ['deg', 'ar'],
    goal: 'Minimize drag while meeting the lift requirement and fitting a 10 m hangar.',
    hint: 'Use b²/S to find the largest aspect ratio that fits. Try the smallest angle that carries the load.',
    limits: [
      ['L', '≥', 5500],
      ['D', '≤', 290],
      ['b', '≤', 10],
    ],
    score: 'D',
  },
  {
    name: 'Racing wing',
    preset: 'racing',
    controls: ['deg', 'ar', 's'],
    goal: 'Maximize downforce within the drag budget and a 1.60 m span.',
    hint: 'A smaller area can leave room for a higher aspect ratio under the span limit.',
    limits: [
      ['F', '≥', 500],
      ['D', '≤', 34],
      ['b', '≤', 1.6],
    ],
    score: 'F',
  },
]

export function evaluate(challenge, inputs) {
  const design = defaults(challenge.preset)
  const bounds = ranges(challenge.preset)
  for (const id of challenge.controls) {
    const value = inputs[id]
    if (!grid(bounds[id]).includes(value)) throw new RangeError('Choose a legal slider setting')
    design[id] = value
  }
  const { deg, ar, v, s } = design
  const result = challenge.target ? atLoad(challenge.target, ar, v, s) : wing(deg, ar, v, s)
  const limits = challenge.target ? [['deg', '≤', MAX_ANGLE], ...challenge.limits] : challenge.limits
  const checks = limits.map(([id, op, limit]) => {
    const value = result[id]
    const pass = value !== undefined && (op === '≤' ? value <= limit : value >= limit)
    return { id, op, limit, value, pass }
  })
  const passed = result.ok && checks.every((check) => check.pass)
  return { result, checks, passed, score: passed ? result[challenge.score] : null }
}

export function isBetter(challenge, score, previous) {
  return (
    score !== null &&
    (previous == null || (challenge.score === 'D' ? score < previous : score > previous))
  )
}

export const SWEEPS = {
  angle: { name: 'Angle by AR', axis: 'Angle magnitude', unit: 'deg', symbol: '°' },
  speed: { name: 'Airspeed', axis: 'Airspeed', unit: 'm/s', symbol: 'm/s' },
  area: { name: 'Wing area', axis: 'Wing area', unit: 'm^2', symbol: 'm²' },
}
export function summarize(rows) {
  const valid = rows.filter((r) => r.ok)
  const best = valid.reduce((top, r) => (!top || r.E > top.E ? r : top), null)
  const flat = !!best && valid.every((r) => best.E - r.E <= 1e-9)
  const endpoint = !!best && !flat && (valid[0] === best || valid.at(-1) === best)
  return { best, flat, endpoint, invalid: rows.length - valid.length }
}

export function runSweep(preset, sweep) {
  if (!Object.hasOwn(SWEEPS, sweep)) throw new RangeError('Unknown sweep')
  const { deg, ar, s, v, target, ars } = PRESETS[preset]
  const bounds = ranges(preset)
  const series = []
  function add(id, label, rows, peak) {
    series.push({ id, label, rows, peak, ...summarize(rows) })
  }
  if (sweep === 'angle') {
    const angles = grid(ranges('aircraft').deg)
    for (const ratio of ars) {
      add(
        'AR_' + ratio,
        'AR ' + ratio,
        angles.map((x) => ({
          x,
          ...wing(Math.sign(deg) * x, ratio, v, s),
        })),
        optimum(ratio),
      )
    }
  } else {
    const speeds = sweep === 'speed'
    const values = grid(speeds ? bounds.v : bounds.s)
    for (const fixedLoad of [false, true]) {
      const rows = values.map((x) => {
        const args = [ar, speeds ? x : v, speeds ? s : x]
        const result = fixedLoad ? atLoad(target, ...args) : wing(deg, ...args)
        return { x, target: fixedLoad ? target : null, ...result }
      })
      add(fixedLoad ? 'fixed_load' : 'fixed_angle', fixedLoad ? 'Fixed load' : 'Fixed angle', rows)
    }
  }
  return { preset, sweep, ...SWEEPS[sweep], series }
}

export const CSV_HEADER =
  'model,preset,sweep,series,x,unit,status,rho_kg_m3,e,CD0,alpha_deg,AR,V_m_s,S_m2,target_L_N,b_m,q_Pa,CL,CDi,CD,L_N,F_N,D0_N,Di_N,D_N,E'
export function toCSV(run) {
  const lines = [CSV_HEADER]
  for (const group of run.series) {
    for (const r of group.rows) {
      lines.push(
        [
          MODEL,
          run.preset,
          run.sweep,
          group.id,
          r.x,
          run.unit,
          r.ok ? 'ok' : 'outside_range',
          r.rho,
          r.e,
          r.cd0,
          r.deg,
          r.ar,
          r.v,
          r.s,
          r.target,
          r.b,
          r.q,
          r.cl,
          r.cdi,
          r.cd,
          r.L,
          r.F,
          r.D0,
          r.Di,
          r.D,
          r.E,
        ].join(','),
      )
    }
  }
  return lines.join('\r\n') + '\r\n'
}

// Additional angle sweep. Stay within one preset and use the same speed.
export function compareWings(preset, configurations) {
  if (configurations.length !== 2) throw new RangeError('Choose two wings')
  const { v, deg } = PRESETS[preset]
  const bounds = ranges(preset)
  const series = configurations.map(({ ar, s }, index) => {
    if (!grid(bounds.ar).includes(ar) || !grid(bounds.s).includes(s))
      throw new RangeError('Wing outside preset bounds')
    const id = 'Wing ' + (index === 0 ? 'A' : 'B')
    const rows = grid(ranges('aircraft').deg).map((x) => ({ x, ...wing(Math.sign(deg) * x, ar, v, s) }))
    return {
      id,
      label: id + ' · AR ' + ar + ' · ' + s.toFixed(2) + ' m²',
      rows,
      peak: optimum(ar),
      ...summarize(rows),
    }
  })
  return { preset, sweep: 'compare', ...SWEEPS.angle, series }
}
