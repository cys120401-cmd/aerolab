import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CHALLENGES,
  evaluate,
  isBetter,
  grid,
  ranges,
  defaults,
  runSweep,
  toCSV,
  summarize,
  compareWings,
} from '../src/studies.js'

function enumerate(challenge) {
  const bounds = ranges(challenge.preset)
  const designs = challenge.controls.reduce(
    (all, key) => all.flatMap((inputs) => grid(bounds[key]).map((n) => ({ ...inputs, [key]: n }))),
    [{}],
  )
  const passing = designs.map((d) => evaluate(challenge, d)).filter((attempt) => attempt.passed)
  const best = passing.reduce((a, b) => (isBetter(challenge, b.score, a.score) ? b : a))
  return [designs.length, passing.length, best.result]
}
for (const [i, challenge] of CHALLENGES.entries()) {
  test(challenge.name + ' • exhaustive grid', () => {
    const [total, passes, r] = enumerate(challenge)
    assert.deepEqual(
      [total, passes],
      [
        [61, 3],
        [561, 3],
        [1815, 13],
      ][i],
    )
    assert.deepEqual(
      [r.v, r.ar, r.s, +r.deg.toFixed(5)],
      [
        [37, 8, 12, 5.94732],
        [40, 8, 12, 5.75],
        [60, 6, 0.4, -8],
      ][i],
    )
    assert.deepEqual(
      [+r.F.toFixed(2), +r.D.toFixed(2)],
      [
        [5000, 244.32],
        [5649.8, 276.12],
        [546.2, 33.01],
      ][i],
    )
    assert.equal(evaluate(challenge, defaults(challenge.preset)).score, null)
  })
}
test('locks, invalid load, grid and inclusive constraint', () => {
  assert.equal(evaluate(CHALLENGES[0], { v: 30 }).score, null)
  assert.equal(evaluate(CHALLENGES[0], { v: 37, s: 20, ar: 12 }).result.s, 12)
  assert.throws(() => evaluate(CHALLENGES[0], { v: 37.5 }), RangeError)
  const exact = evaluate(CHALLENGES[1], { deg: 5.75, ar: 8 })
  assert.equal(
    evaluate({ ...CHALLENGES[1], limits: [['D', '≤', exact.score]] }, { deg: 5.75, ar: 8 }).passed,
    true,
  )
})
for (const preset of ['aircraft', 'racing']) {
  for (const sweep of ['angle', 'speed', 'area']) {
    test(preset + ' ' + sweep + ' • sample count, optimum, CSV ordering and reproducibility', () => {
      const run = runSweep(preset, sweep)
      const csv = toCSV(run)
      assert.equal(toCSV(runSweep(preset, sweep)), csv)
      const lines = csv.trimEnd().split('\r\n').slice(1)
      assert.equal(
        lines.length,
        sweep === 'angle' ? 99 : sweep === 'speed' ? 122 : preset === 'aircraft' ? 58 : 22,
      )
      for (const g of run.series) {
        let last = -1
        for (const row of g.rows) {
          const cells = lines.shift().split(',')
          assert.equal(cells.length, 26)
          assert.equal(cells[3], g.id)
          assert.ok(row.x > last)
          last = row.x
          assert.equal(cells[10], String(row.deg))
          assert.equal(cells[14], String(row.target ?? ''))
          assert.equal(cells[6], row.ok ? 'ok' : 'outside_range')
          if (!row.ok) {
            assert.ok(Math.abs(row.deg) > 8)
            assert.ok(cells.slice(17).every((cell) => cell === ''))
          } else assert.equal(Number(cells[25]), row.E)
        }
      }
      if (sweep === 'angle') {
        const peaks = run.series.map((g) => [
          g.best.x,
          +g.best.E.toFixed(4),
          +g.peak.deg.toFixed(3),
          +g.peak.E.toFixed(4),
        ])
        if (preset === 'aircraft')
          assert.deepEqual(peaks, [
            [5.25, 14.4692, 5.147, 14.472],
            [6, 20.4623, 5.879, 20.4665],
            [6.75, 25.0622, 6.629, 25.0663],
          ])
        for (const g of run.series) {
          assert.ok(Math.abs(g.peak.deg - g.best.x) <= 0.13)
          assert.ok(g.best.E <= g.peak.E)
        }
      } else {
        const [angle, load] = run.series
        assert.ok(angle.flat)
        assert.deepEqual(
          [load.rows.find((r) => r.ok).x, load.best.x, +load.best.D.toFixed(3), load.invalid],
          {
            aircraft: { speed: [32, 37, 244.318, 12], area: [8, 10.5, 244.316, 4] },
            racing: { speed: [48, 58, 24.722, 28], area: [0.35, 0.45, 24.739, 1] },
          }[preset][sweep],
        )
      }
    })
  }
}
test('flat, missing, and endpoint-only cases', () => {
  assert.equal(
    summarize([
      { ok: true, E: 1 },
      { ok: true, E: 1 + 1e-10 },
    ]).flat,
    true,
  )
  assert.equal(
    summarize([
      { ok: true, E: 1 },
      { ok: true, E: 1.1 },
    ]).endpoint,
    true,
  )
  assert.equal(summarize([{ ok: false }]).best, null)
})

test('two custom wings share one signed angle grid and preset speed', () => {
  const wings = [
    { ar: 5, s: 0.35 },
    { ar: 5, s: 0.7 },
  ]
  const run = compareWings('racing', wings)
  const [a, b] = run.series
  assert.equal(toCSV(run).trim().split('\n').length, 67)
  for (const [i, r] of a.rows.entries()) {
    assert.equal(r.v, 60)
    assert.equal(r.deg, -i * 0.25 || 0)
    assert.equal(r.L * 2, b.rows[i].L)
    assert.equal(r.D * 2, b.rows[i].D)
    assert.equal(r.E, b.rows[i].E)
  }
  assert.throws(() => compareWings('aircraft', wings), RangeError)
  assert.throws(() => compareWings('racing', wings.slice(1)), RangeError)
  assert.throws(() => runSweep('racing', 'unknown'), RangeError)
})
