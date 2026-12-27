import test from 'node:test'
import assert from 'node:assert/strict'
import { ROUNDS, benchmark, coaching } from '../src/rounds.js'
import { wing, atLoad } from '../src/model.js'
import { evaluate } from '../src/studies.js'
import { insight, prediction } from '../src/lessons.js'

const expected = [
  [61, 3, { v: 37 }],
  [61, 6, { v: 33 }],
  [61, 6, { v: 44 }],
  [561, 3, { deg: 5.75, ar: 8 }],
  [561, 7, { deg: 6.5, ar: 11 }],
  [561, 1, { deg: 5, ar: 6.5 }],
  [1815, 13, { deg: -8, ar: 6, s: 0.4 }],
  [1815, 17, { deg: -7.75, ar: 5, s: 0.55 }],
  [1815, 21, { deg: -7, ar: 5, s: 0.4 }],
]
for (const [i, ch] of ROUNDS.flat().entries()) {
  test('feasibility and best legal design • ' + (ch.label ?? ch.name), () => {
    const { total, count, best } = benchmark(ch)
    assert.deepEqual([total, count, best.design], expected[i])
    const attempt = evaluate(ch, best.design)
    assert.equal(attempt.passed, true)
    assert.equal(attempt.score, best.score)
    assert.ok(coaching(ch, attempt).length > 20)
  })
}

test('hints adapt to the drag balance, span limit and invalid load', () => {
  const ch = ROUNDS[0][0]
  const advice = (v) => coaching(ch, evaluate(ch, { v }))
  assert.match(advice(30), /more than 8°/)
  assert.match(advice(36), /Induced drag/)
  assert.match(advice(40), /Baseline drag/)
  const race = ROUNDS[2][2]
  assert.match(coaching(race, evaluate(race, { ar: 6, s: 0.8, deg: -8 })), /Reduce wing area/)
})
test('prediction answers respect the sign and fixed angle versus fixed load', () => {
  const r = wing(4, 8, 40, 12)
  assert.equal(prediction('deg', r, 'aircraft').answer, 2)
  assert.equal(prediction('deg', wing(-8, 5, 60, 0.5), 'racing').answer, 0)
  assert.equal(prediction('v', r, 'aircraft').answer, 1)
  const fixedLoad = { ...atLoad(5000, 8, 40, 12), auto: true }
  assert.equal(prediction('v', fixedLoad, 'aircraft').answer, 0)
  assert.equal(prediction('v', { ...atLoad(-400, 5, 80, 0.5), auto: true }, 'racing').answer, 2)
})
test('all lesson topics produce finite comparisons at boundaries and impossible loads', () => {
  for (const preset of ['aircraft', 'racing']) {
    const race = preset === 'racing'
    const sign = race ? -1 : 1
    const ar = race ? 6 : 12,
      area = race ? 0.3 : 6
    const cases = [
      wing(0, ar, 20, area),
      wing(8 * sign, ar, 80, area, { cd0: 0.04 }),
      { ...atLoad(sign * 50000, ar, 20, area), auto: true },
      { ...atLoad(sign * 5, ar, 80, area), auto: true },
    ]
    for (const r of cases)
      for (const topic of ['F', 'D', 'E', 'deg', 'v', 's', 'ar', 'cd0', 'e', 'rho', 'load']) {
        const lesson = insight(topic, r, preset)
        const q = prediction(topic, r, preset)
        assert.doesNotMatch(lesson.join(' ') + JSON.stringify(q), /NaN|undefined|Infinity|—/)
        assert.ok([0, 1, 2].includes(q.answer))
      }
  }
})
