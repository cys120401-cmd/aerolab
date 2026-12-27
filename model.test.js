import test from 'node:test'
import assert from 'node:assert/strict'
import { wing, atLoad, optimum, loadOptimum } from '../src/model.js'

function near(actual, expected, tolerance = 1e-9 * Math.max(1, Math.abs(expected))) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected} ± ${tolerance}`)
}
function reference(result, values) {
  for (const [key, expected] of Object.entries(values)) {
    near(
      result[key],
      expected,
      ['cl', 'cd', 'cdi', 'a', 'k', 'alpha'].includes(key)
        ? 1e-6
        : ['deg', 'E', 'b', 'speed'].includes(key)
          ? 0.001
          : 0.01,
    )
  }
}
const start = wing(4, 8, 40, 12)

test('worked aircraft case, §7', () => {
  reference(start, {
    b: 9.798,
    q: 980,
    scale: 11760,
    alpha: 0.0698132,
    k: 0.04973592,
    a: 4.787189,
    cl: 0.33420883,
    cdi: 0.00555528,
    cd: 0.01755528,
    L: 3930.3,
    D0: 141.12,
    Di: 65.33,
    D: 206.45,
    E: 19.0375,
  })
})
test('worked inverted racing case, §7', () => {
  reference(wing(-6, 5, 60, 0.5), {
    q: 2205,
    scale: 1102.5,
    a: 4.18879,
    cl: -0.43864908,
    cdi: 0.01531174,
    cd: 0.02731174,
    L: -483.61,
    F: 483.61,
    D0: 13.23,
    Di: 16.88,
    D: 30.11,
    E: 16.0608,
  })
})
test('zero incidence retains baseline drag, with no negative zero', () => {
  const zero = wing(-0, 8, 40, 12)
  for (const key of ['deg', 'cl', 'L', 'Di', 'E']) assert.equal(zero[key], 0)
  near(zero.D, 141.12)
})
test('doubling angle doubles lift and quadruples induced drag only', () => {
  const end = wing(8, 8, 40, 12)
  reference(end, { L: 7860.59, D: 402.44 })
  near(end.L, start.L * 2)
  near(end.Di, start.Di * 4)
  near(end.D0, start.D0)
})
test('doubling velocity quadruples all forces at fixed angle', () => {
  const fast = wing(4, 8, 80, 12)
  reference(fast, { L: 15721.18, D: 825.8, E: 19.0375 })
  for (const key of ['q', 'L', 'D', 'D0', 'Di']) near(fast[key], 4 * start[key])
  near(fast.E, start.E)
})
test('area scaling and rectangular geometry', () => {
  const half = wing(4, 8, 40, 6)
  reference(half, { L: 1965.15, D: 103.23 })
  near(half.L * 2, start.L)
  near(half.D * 2, start.D)
  near(half.E, start.E)
  near(half.b * Math.SQRT2, start.b)
  near(half.c * Math.SQRT2, start.c)
})
test('aspect ratio and efficiency', () => {
  for (const [ar, E] of [
    [4, 14.0241],
    [12, 22.1765],
  ]) {
    const r = wing(4, ar, 40, 12)
    reference(r, { E })
    near(r.b ** 2 / r.s, ar)
    near(r.b * r.c, r.s)
  }
})
test('doubling AR at equal CL halves induced drag', () => {
  const low = atLoad(4000, 4, 40, 12)
  const high = atLoad(4000, 8, 40, 12)
  reference(low, { deg: 5.04, Di: 135.34 })
  reference(high, { deg: 4.071, Di: 67.67 })
  near(low.cl, high.cl)
  near(low.Di, 2 * high.Di)
  near(high.L, 4000)
})
test('mirroring changes only signed quantities, including both limits', () => {
  for (const angle of [4, 8]) {
    const plus = wing(angle, 8, 40, 12)
    const minus = wing(-angle, 8, 40, 12)
    for (const key of ['L', 'cl', 'inducedRad']) near(minus[key], -plus[key])
    for (const key of ['D', 'E', 'F']) near(minus[key], plus[key])
    near(atLoad(minus.L, 8, 40, 12).L, minus.L)
  }
})
test('continuous peak and fixed-load minimum', () => {
  const peak = optimum(8)
  reference(peak, { cl: 0.49119682, E: 20.4665, deg: 5.879 })
  const r = wing(peak.deg, 8, 40, 12)
  near(r.Di, r.D0)
  near(r.Di, 141.12)
  near(r.E, peak.E)
  const opt = loadOptimum(5000, 8, 40, 12)
  reference(opt, { speed: 37.215 })
  near(atLoad(5000, 8, opt.speed, 12).E, peak.E)
  near(atLoad(5000, 8, 40, opt.area).E, peak.E)
  assert.equal(optimum(12, { cd0: 0.04 }).reachable, false)
})
test('fixed loads use continuous signed angles and leave infeasible results empty', () => {
  const outside = atLoad(5000, 8, 30, 12)
  reference(outside, { deg: 9.047 })
  assert.equal(outside.ok, false)
  for (const key of ['L', 'F', 'cl', 'D', 'Di', 'D0', 'E']) assert.ok(!(key in outside))
  reference(atLoad(5000, 8, 37, 12), { deg: 5.947, D0: 120.75, Di: 123.57 })
  reference(atLoad(5000, 8, 40, 12), { deg: 5.089, E: 20.2551 })
  reference(atLoad(5000, 8, 80, 12), { deg: 1.272, E: 8.4615 })
  near(atLoad(-400, 5, 60, 0.5).L, -400)
  assert.equal(atLoad(0, 8, 40, 12).E, 0)
})
test('invalid inputs never generate results', () => {
  for (const args of [
    [9, 8, 40, 12],
    [-8.01, 8, 40, 12],
    [NaN, 8, 40, 12],
    [0, 0, 40, 12],
    [0, 13, 40, 12],
    [0, 8, 0, 12],
    [0, 8, 81, 12],
    [0, 8, 40, 0],
    [0, 8, 40, Infinity],
    [0, 8, 40, Number.MAX_VALUE],
    [0, 8, 40, 12, { rho: 0 }],
    [0, 8, 40, 12, { e: 1.01 }],
    [0, 8, 40, 12, { e: NaN }],
    [0, 8, 40, 12, { cd0: 0 }],
  ])
    assert.throws(() => wing(...args), RangeError)
  assert.throws(() => atLoad(Infinity, 8, 40, 12), RangeError)
})
test('custom conditions apply locally and preserve polar identities', () => {
  const custom = wing(4, 8, 40, 12, { rho: 1, e: 0.9, cd0: 0.02 })
  near(custom.q, 800)
  near(custom.D0, 192)
  near(custom.cdi, custom.cl ** 2 / (Math.PI * 0.9 * 8))
  near(wing(4, 8, 40, 12).D, start.D)
})
