// AEROLAB v1. SI units, signed lift positive up. Angles enter in degrees.
export const MODEL = 'aerolab-v1'
export const STANDARD = Object.freeze({ rho: 1.225, e: 0.8, cd0: 0.012 })
export const MAX_ANGLE = 8
const A0 = 2 * Math.PI // rad⁻¹ for the symmetric section
const RAD = Math.PI / 180

function finite(...numbers) {
  if (!numbers.every(Number.isFinite)) throw new RangeError('Expected finite inputs and results')
}

function slope(ar, e, cd0) {
  finite(ar, e, cd0)
  if (ar < 4 || ar > 12 || e <= 0 || e > 1 || cd0 <= 0)
    throw new RangeError('Check aspect ratio, span efficiency and baseline drag coefficient')
  const k = 1 / (Math.PI * e * ar)
  const a = A0 / (1 + A0 * k)
  finite(k, a)
  if (!a) throw new RangeError('Unrepresentable lift slope')
  return { k, a }
}

export function setup(ar, v, s, options = STANDARD) {
  const { rho, e, cd0 } = { ...STANDARD, ...options }
  const { k, a } = slope(ar, e, cd0)
  finite(v, s, rho)
  if (v < 20 || v > 80 || s <= 0 || rho <= 0)
    throw new RangeError('Check speed, planform area and density')
  const q = 0.5 * rho * v * v
  const b = Math.sqrt(ar * s)
  const c = s / b
  const scale = q * s
  finite(q, b, c, scale, scale * cd0)
  if (!(scale * cd0 > 0)) throw new RangeError('Unrepresentable baseline drag')
  return { ar, v, s, rho, e, cd0, q, scale, b, c, a, k }
}

function forces(deg, geometry) {
  const { a, k, scale, cd0 } = geometry
  const alpha = deg * RAD
  const cl = a * alpha
  const inducedRad = k * cl
  const cdi = inducedRad * cl
  const cd = cd0 + cdi
  const L = scale * cl
  const F = Math.abs(L)
  const D0 = scale * cd0
  const Di = scale * cdi
  const D = D0 + Di
  const E = F / D
  finite(cd, L, D, E)
  return { ...geometry, ok: true, deg, alpha, inducedRad, cl, cdi, cd, L, F, D0, Di, D, E }
}

export function wing(deg, ar, v, s, options) {
  finite(deg)
  if (Math.abs(deg) > MAX_ANGLE) throw new RangeError('Angle outside the model')
  return forces(deg || 0, setup(ar, v, s, options))
}

export function atLoad(targetN, ar, v, s, options) {
  finite(targetN)
  const geometry = setup(ar, v, s, options)
  // Compare to the forward model at its boundary. This avoids rejecting
  // exactly attainable loads due to rounding in the inverse calculation.
  const limit = geometry.scale * (geometry.a * (MAX_ANGLE * RAD))
  const deg = targetN / geometry.scale / geometry.a / RAD || 0
  finite(limit, deg)
  if (Math.abs(targetN) > limit) return { ...geometry, ok: false, deg }
  const angle = Math.abs(deg) > MAX_ANGLE ? Math.sign(deg) * MAX_ANGLE : deg
  return forces(angle, geometry)
}

// Continuous polar optimum, which may lie outside the allowed angle interval.
export function optimum(ar, options = STANDARD) {
  const { e, cd0 } = { ...STANDARD, ...options }
  const { k, a } = slope(ar, e, cd0)
  const cl = Math.sqrt(cd0 / k)
  const deg = cl / a / RAD
  const E = 1 / (2 * Math.sqrt(k * cd0))
  finite(cl, deg, E)
  return { cl, deg, E, reachable: deg <= MAX_ANGLE }
}

export function loadOptimum(targetN, ar, v, s, options) {
  finite(targetN)
  const { q, rho } = setup(ar, v, s, options)
  const peak = optimum(ar, options)
  const scale = Math.abs(targetN) / peak.cl
  const speed = Math.sqrt((2 * scale) / (rho * s))
  const area = scale / q
  finite(speed, area)
  return { ...peak, speed, area, speedReachable: peak.reachable && speed >= 20 && speed <= 80 }
}
