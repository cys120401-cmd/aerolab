import { wing, atLoad, optimum, MAX_ANGLE } from './model.js'
import { fmt, signed, $, icon } from './ui.js'

// Explanations and short counterfactuals use the same current SI inputs as
// the tunnel. A preview never overwrites a learner's settings or scores.
export function insight(topic, r, preset) {
  const race = preset === 'racing'
  const force = race ? 'downforce' : 'lift'
  const sign = race ? -1 : 1
  const peak = optimum(r.ar, r)
  const direction = r.L < 0 ? 'downward' : 'upward'
  const angle = signed(r.deg, r.auto ? 3 : 2) + '°'
  const rise = r.Di > r.D0
  const percent = fmt((100 * r.Di) / r.D, 1)
  if (!r.ok) {
    const capacity = wing(sign * MAX_ANGLE, r.ar, r.v, r.s, r)
    return [
      'Why is the wing out of range?',
      'At ' +
        r.v +
        ' m/s, this wing can produce up to ' +
        fmt(capacity.F) +
        ' N of ' +
        force +
        ' within 8°. Your target requires ' +
        angle +
        '.',
      'More speed increases the available force per degree. A larger area does the same. The required angle is shown even when it exceeds the model limit. The missing forces are deliberately left blank.',
      'Maximum modeled force = q × S × a × 8π/180',
    ]
  }
  if (r.auto && r.F === 0)
    return [
      'Why is the angle zero?',
      'The target is zero. This symmetric section needs no tilt to produce zero lift. Baseline drag remains.',
      'Changing speed now changes only the baseline drag. Both the lift coefficient and its square are zero, so induced drag stays at zero.',
      'D = q × S × Cᴅ₀ ≈ ' + fmt(r.D0) + ' N',
    ]
  if (r.auto && ['v', 'deg', 's', 'rho', 'load', 'F'].includes(topic)) {
    return [
      'How does the wing hold a load?',
      'The wing needs ' +
        angle +
        ' to keep ' +
        force +
        ' at ' +
        fmt(r.F) +
        ' N. A higher speed or larger area lets it carry the same load at a smaller tilt.',
      'At a fixed load, doubling speed makes the available force scale four times larger. The required lift coefficient shrinks to a quarter. Baseline drag rises fourfold and induced drag falls to a quarter. The lowest drag occurs where the two contributions match, if that point is reachable.',
      'Required angle = L / (q × S × a) radians',
    ]
  }
  switch (topic) {
    case 'v':
      return [
        'Why does speed matter so much?',
        'At ' +
          r.v +
          ' m/s, dynamic pressure is ' +
          fmt(r.q) +
          ' Pa. Double the speed at a fixed angle and both forces scale by four. Efficiency stays at ' +
          fmt(r.E) +
          '.',
        'Each cubic metre of moving air carries kinetic energy. Its energy per unit volume is dynamic pressure, q. Both lift and drag multiply this same pressure by the wing area and a coefficient. At fixed angle the coefficients stay constant here, so q cancels in the ratio.',
        'q = ½ × ' + fmt(r.rho, 3) + ' × ' + r.v + '² = ' + fmt(r.q) + ' Pa',
      ]
    case 's':
      return [
        'What does a bigger wing change?',
        'The full area is ' +
          fmt(r.s) +
          ' m². At the same angle and aspect ratio, doubling area doubles both forces and leaves efficiency unchanged.',
        'Area is the wing footprint seen from above, counted once. At constant aspect ratio both the span and chord grow by the square root of the area change. The side view uses a normalized chord. The top view below shows the changing proportions.',
        'q × S = ' + fmt(r.q) + ' Pa × ' + fmt(r.s) + ' m² = ' + fmt(r.scale) + ' N',
      ]
    case 'ar':
      return [
        'Why make a wing longer and narrower?',
        'At aspect ratio ' +
          fmt(r.ar, 1) +
          ', the span is ' +
          fmt(r.b, 3) +
          ' m. A longer span at the same area reduces the induced drag needed to support a given load.',
        'Air moving around the tips changes the direction of flow felt by the wing. Larger aspect ratio reduces this effect. Doubling aspect ratio at equal lift coefficient halves induced drag. At equal angle the lift coefficient also changes, so the comparison is different.',
        'Span = √(AR × S) = √(' + fmt(r.ar, 1) + ' × ' + fmt(r.s) + ') = ' + fmt(r.b, 3) + ' m',
      ]
    case 'rho':
      return [
        'What changes in thinner air?',
        'Each cubic metre contains ' +
          fmt(r.rho, 3) +
          ' kg of air. Lower density gives less dynamic pressure at the same speed, reducing both forces at fixed angle.',
        'Pressure scales directly with density. If the air density falls by 20%, both forces fall by 20% with other inputs unchanged. The model does not calculate temperature, altitude or Reynolds number effects.',
        'q = ½ρV² = ' + fmt(r.q) + ' Pa',
      ]
    case 'e':
      return [
        'What does span efficiency describe?',
        'The assumed efficiency is ' +
          fmt(r.e) +
          '. A higher value reduces the induced drag coefficient at the same lift coefficient.',
        'The spanwise distribution of lift matters. The ideal elliptical reference has e = 1. This approximation uses the same factor for the average induced angle and induced drag. Changing e also changes the finite-wing lift slope.',
        'k = 1 / (π × ' + fmt(r.e) + ' × ' + fmt(r.ar, 1) + ') = ' + fmt(r.k, 5),
      ]
    case 'cd0':
      return [
        'Why is there drag even at zero lift?',
        'The baseline coefficient ' +
          fmt(r.cd0, 5) +
          ' gives ' +
          fmt(r.D0) +
          ' N of drag even with the wing level. It represents friction and shape drag together.',
        'The baseline coefficient is an uncalibrated input. It is constant across these angles, so it multiplies the force scale directly. A surface or shape change on a real wing could also affect lift and separation.',
        'D₀ = ' + fmt(r.scale) + ' × ' + fmt(r.cd0, 5) + ' = ' + fmt(r.D0) + ' N',
      ]
    case 'D':
      return [
        'Where does drag come from?',
        fmt(r.D0) +
          ' N comes from baseline drag. Producing ' +
          force +
          ' adds ' +
          fmt(r.Di) +
          ' N of induced drag, or ' +
          percent +
          '% of the total.',
        'Drag acts downstream, parallel to the incoming air. The flow induced by a finite wing tilts its aerodynamic force downstream. The resulting drag grows with the square of the lift coefficient. Reversing lift leaves that cost unchanged for identical geometry.',
        'D = qS × (Cᴅ₀ + Cʟ² / (π e AR)) = ' + fmt(r.D) + ' N',
      ]
    case 'E':
      return [
        'How much force does each newton of drag buy?',
        'Each 1 N of drag gives ' +
          fmt(r.E) +
          ' N of ' +
          force +
          '. ' +
          (peak.reachable
            ? 'The continuous efficiency peak occurs at ' +
              signed(sign * peak.deg, 3) +
              '° for these coefficients.'
            : 'The theoretical peak lies beyond the 8° model boundary.'),
        'At small angles, baseline drag limits efficiency. As tilt increases, lift grows linearly while induced drag grows quadratically. Efficiency peaks when baseline and induced drag are equal. ' +
          (rise ? 'Induced drag is larger here.' : 'Baseline drag is at least as large here.') +
          ' A decline in efficiency does not indicate stall.',
        'E = ' + fmt(r.F) + ' / ' + fmt(r.D) + ' ≈ ' + fmt(r.E, 4),
      ]
    case 'F':
      return [
        !r.F
          ? 'Why is lift zero?'
          : race
            ? 'Why does the force point down?'
            : 'Why does the force point up?',
        r.F
          ? 'The signed lift is ' +
            signed(r.L) +
            ' N. Its ' +
            direction +
            ' direction comes from the ' +
            (race ? 'negative' : 'positive') +
            ' angle. Drag still points downstream.'
          : 'This symmetric section has zero lift at 0°. Tilting the wing creates a useful force perpendicular to the incoming flow.',
        'Lift is the component of the aerodynamic force perpendicular to the flow. This model reduces the ideal two-dimensional lift slope because air moves around the tips. The average induced angle here is ' +
          signed((r.inducedRad * 180) / Math.PI, 3) +
          '°. The arrow lengths have independent visual scales.',
        'L = q × S × Cʟ ≈ ' + fmt(r.scale) + ' × ' + fmt(r.cl, 5) + ' ≈ ' + signed(r.L) + ' N',
      ]
    default:
      return [
        'How does tilt change ' + force + '?',
        (r.F
          ? 'At ' + angle + ', the wing produces ' + fmt(r.F) + ' N of ' + force + '. '
          : 'The wing is level, so its two sides are symmetric. ') +
          (!r.F
            ? 'Raise or lower the leading edge to see how lift first develops.'
            : Math.abs(r.deg) <= 4
              ? 'Double the tilt to double ' +
                force +
                ' and quadruple induced drag within the model range.'
              : 'Halving the tilt halves ' + force + ' and cuts induced drag to a quarter.'),
        'The angle of attack is measured between the chord and the incoming airflow. The chord connects the rounded leading edge to the sharp trailing edge. ' +
          (race
            ? 'Lowering the leading edge gives negative lift.'
            : 'Raising the leading edge gives positive lift.') +
          ' This model assumes attached flow and a linear lift slope up to 8° in magnitude. It cannot locate stall.',
        'Cʟ = a × α = ' + fmt(r.a, 5) + ' × ' + fmt(r.alpha, 5) + ' ≈ ' + fmt(r.cl, 5),
      ]
  }
}

// Each question specifies exactly what stays fixed. A single independent
// variable is changed, and the answer is evaluated before any rounding.
export function prediction(topic, r, preset) {
  const race = preset === 'racing'
  const sign = race ? -1 : 1
  const force = race ? 'downforce' : 'lift'
  const { v, s, ar, deg } = r
  const fixed = (inputs = {}) =>
    wing(inputs.deg ?? deg, inputs.ar ?? ar, inputs.v ?? v, inputs.s ?? s, { ...r, ...inputs })
  let after, key, test, why
  if (!r.ok) {
    key = 'F'
    // Use endpoints inside the preset even if the learner is at minimum speed.
    const low = wing(sign * 8, ar, 40, s, r)
    const high = wing(sign * 8, ar, 80, s, r)
    return question(
      low,
      high,
      key,
      'At 8° of tilt, what happens to ' + force + ' when speed rises from 40 to 80 m/s?',
      'Doubling speed quadruples dynamic pressure and the force available at the 8° boundary.',
    )
  }
  if (r.auto && r.F === 0) {
    const next = v < 80 ? v + 1 : v - 1
    return question(
      r,
      atLoad(0, ar, next, s, r),
      'D',
      'With a zero lift target, what happens to drag when speed changes to ' + next + ' m/s?',
      'Only baseline drag remains. It varies with speed squared.',
    )
  }
  if (r.auto && !['ar', 'e', 'cd0'].includes(topic)) {
    const speed = v <= 70 ? v + 10 : v < 80 ? 80 : 70
    after = atLoad(r.L, ar, speed, s, r)
    if (!after.ok) {
      const next = sign * r.F * 0.8
      after = atLoad(next, ar, v, s, r)
      return question(
        r,
        after,
        'Di',
        'At this speed, what happens to induced drag if the required load falls by 20%?',
        'The required lift coefficient falls to 80%. Its square, and therefore induced drag, falls to 64%.',
      )
    }
    if (after.ok) {
      key = 'Di'
      test =
        'Keeping the load fixed, what happens to induced drag if speed changes from ' +
        v +
        ' to ' +
        speed +
        ' m/s?'
      why =
        'At fixed lift, induced drag varies inversely with speed squared. Baseline drag changes in the opposite direction.'
    }
  }
  if (!after?.ok) {
    if (topic === 'ar' || topic === 'e') {
      const next = ar === (race ? 6 : 12) ? ar - 1 : ar + 0.5
      after = fixed({ ar: next })
      key = 'b'
      test = 'At the same area, what happens to span when aspect ratio changes to ' + fmt(next, 1) + '?'
      why =
        'Span equals the square root of area times aspect ratio. Check how the rectangular top view changes.'
    } else if (topic === 'cd0') {
      const next = r.cd0 < 0.035 ? r.cd0 + 0.005 : r.cd0 - 0.005
      after = fixed({ cd0: next })
      key = 'D'
      test =
        'If the baseline drag coefficient changes to ' +
        fmt(next, 5) +
        ' with everything else fixed, what happens to total drag?'
      why = 'Only the baseline part changes. Induced drag still depends on the same lift coefficient.'
    } else if (['v', 'rho', 's', 'E'].includes(topic)) {
      const next = v <= 40 ? v * 2 : Math.round(v / 2)
      after = fixed({ v: next })
      key = 'E'
      test = 'At the same angle, what happens to efficiency when speed changes to ' + next + ' m/s?'
      why = 'The same speed-squared factor multiplies both forces. It cancels in the ratio.'
    } else {
      const angle = sign * (Math.abs(deg) <= 6 ? Math.abs(deg) + 2 : Math.abs(deg) - 2)
      after = fixed({ deg: angle })
      key = topic === 'F' ? 'F' : 'Di'
      test =
        'At the same speed, what happens to ' +
        (key === 'F' ? force : 'induced drag') +
        ' when the angle changes to ' +
        signed(angle, 2) +
        '°?'
      why =
        key === 'F'
          ? 'With these coefficients the useful force scales with the magnitude of the angle.'
          : 'Induced drag scales with the square of the tilt. The baseline component stays constant.'
    }
  }
  return question(r, after, key, test, why)
}
function question(before, after, key, test, why) {
  const answer = Math.abs(after[key] - before[key]) < 1e-9 ? 1 : after[key] > before[key] ? 2 : 0
  const unit = key === 'E' ? '' : key === 'b' ? ' m' : ' N'
  const display = (r) => fmt(r[key], key === 'E' ? 4 : key === 'b' ? 3 : 2) + unit
  const max = Math.max(before[key], after[key], Number.EPSILON)
  return {
    test,
    why,
    answer,
    before: display(before),
    after: display(after),
    fractions: [before[key] / max, after[key] / max],
  }
}

export function explain(topic, r, preset) {
  const [title, summary, details, formula] = insight(topic, r, preset)
  const q = prediction(topic, r, preset)
  $('#lesson-title').textContent = title
  $('#lesson-content').innerHTML = `
    <p>${summary}</p><p>${details}</p>
    <div class="lesson-formula">${formula}</div>
    <section class="prediction">
      <h3>${icon('lab')}Make a prediction</h3>
      <p>${q.test}</p>
      <div class="choices">${['Decreases', 'Stays the same', 'Increases'].map((label) => '<button class="secondary">' + label + '</button>').join('')}</div>
      <div id="reveal" role="status"></div>
    </section>`
  const buttons = $('#lesson-content').querySelectorAll('button')
  buttons.forEach(
    (button, i) =>
      (button.onclick = () => {
        buttons.forEach((b, j) => b.classList.toggle('correct', j === q.answer))
        const bars = [q.before, q.after]
          .map(
            (value, index) =>
              `<div class="lesson-bar"><span>${index ? 'After' : 'Before'}</span><div aria-hidden="true"><span style="width:${100 * q.fractions[index]}%"></span></div><strong>${value}</strong></div>`,
          )
          .join('')
        $('#reveal').innerHTML =
          `<h3>${i === q.answer ? 'Correct' : 'Model result'} · ${buttons[q.answer].textContent}</h3>${bars}<p>${q.why}</p>`
        $('#lesson').scrollTop = $('#lesson').scrollHeight
      }),
  )
  $('#lesson').showModal()
  $('#lesson').scrollTop = 0
}
