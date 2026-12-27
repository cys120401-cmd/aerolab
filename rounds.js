import { CHALLENGES, evaluate, ranges, grid, isBetter } from './studies.js'
import { fmt } from './ui.js'

// Round one keeps the published benchmark cases. Extension rounds change
// the brief, never the model, allowed controls or reference conditions.
function transport(label, target, drag) {
  return {
    ...CHALLENGES[0],
    label,
    target,
    limits: [['D', '≤', drag]],
    goal:
      'Carry ' +
      fmt(target, 0) +
      ' N with as little drag as possible. Change airspeed and watch the angle adjust.',
  }
}

function constrained(index, label, load, drag, span) {
  const base = CHALLENGES[index]
  return {
    ...base,
    label,
    limits: [
      [index === 1 ? 'L' : 'F', '≥', load],
      ['D', '≤', drag],
      ['b', '≤', span],
    ],
    goal:
      index === 1
        ? 'Minimize drag while lifting at least ' +
          fmt(load, 0) +
          ' N. Your wing must fit a ' +
          fmt(span, 1) +
          ' m hangar.'
        : 'Maximize downforce while keeping drag within ' +
          drag +
          ' N and span within ' +
          fmt(span) +
          ' m.',
  }
}

export const ROUNDS = [
  [CHALLENGES[0], transport('Light cargo', 4000, 198), transport('Heavy cargo', 7000, 345)],
  [
    CHALLENGES[1],
    constrained(1, 'Heavy lifter', 6700, 310, 11.5),
    constrained(1, 'Narrow hangar', 4600, 260, 9),
  ],
  [
    CHALLENGES[2],
    constrained(2, 'High downforce', 620, 46, 1.7),
    constrained(2, 'Compact wing', 400, 29, 1.43),
  ],
]

// Evaluate the same design grid a learner can use. Display the performance
// gap only after a pass. Never use rounded scores to select a better design.
export function benchmark(challenge) {
  const bounds = ranges(challenge.preset)
  const designs = challenge.controls.reduce(
    (list, key) =>
      list.flatMap((design) => grid(bounds[key]).map((value) => ({ ...design, [key]: value }))),
    [{}],
  )
  let count = 0,
    best = null
  for (const design of designs) {
    const { passed, score } = evaluate(challenge, design)
    if (!passed) continue
    count++
    if (isBetter(challenge, score, best?.score)) best = { design, score }
  }
  return { total: designs.length, count, best }
}

export function coaching(challenge, attempt) {
  const r = attempt.result
  const failed = (key) => attempt.checks.some((item) => item.id === key && !item.pass)
  if (challenge.target) {
    if (!r.ok)
      return 'At this speed the wing would need more than 8° of tilt. Raise airspeed to make the load possible.'
    const dominant = r.D0 > r.Di
    const cause = dominant
      ? 'Baseline drag is larger. Slowing down reduces it'
      : 'Induced drag is larger. More speed lets the wing tilt less'
    return (
      cause +
      '. Look for a balance between ' +
      fmt(r.D0) +
      ' N of baseline drag and ' +
      fmt(r.Di) +
      ' N of induced drag.'
    )
  }
  const race = challenge.preset === 'racing'
  const span = challenge.limits.find((l) => l[0] === 'b')[2]
  if (failed('b')) {
    if (race && span ** 2 / r.s < 4)
      return 'Even the shortest allowed aspect ratio is too wide at this area. Reduce wing area first.'
    return (
      'At this area, the span limit allows an aspect ratio up to ' +
      fmt(span ** 2 / r.s, 3) +
      '. Reduce aspect ratio' +
      (race ? ' or wing area' : '') +
      ' to make the wing fit.'
    )
  }
  if (failed('D')) {
    if (failed('L') || failed('F'))
      return 'Both force and drag miss the targets. Raising the aspect ratio reduces the induced drag needed for a given load. Check your span as you adjust it.'
    return (
      'Drag is too high. Reduce the magnitude of the angle by one step and watch induced drag fall. Check that enough ' +
      (race ? 'downforce' : 'lift') +
      ' remains.'
    )
  }
  if (failed('F') || failed('L')) {
    if (race && r.deg === -8)
      return (
        'You are at the tilt limit. Try trading aspect ratio for area while keeping span within ' +
        fmt(span) +
        ' m.'
      )
    return race
      ? 'Make the angle more negative to add downforce. If drag grows too quickly, try more area or a different aspect ratio.'
      : 'Raise the leading edge to increase lift. A longer span can reduce the drag needed for that lift, but the hangar sets a limit.'
  }
  return race
    ? 'All limits hold. Can you get more downforce by trading angle for area?'
    : 'All limits hold. Try reducing the angle one step to save drag while keeping enough lift.'
}
