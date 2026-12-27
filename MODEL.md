# AEROLAB v1 · Analytical model

The output is a deterministic calculation for one rigid, straight, untwisted wing with a thin symmetric section in steady, uniform, attached, incompressible flow. No experimental dataset or CFD solution is used. The numerical reference is the supplied AEROLAB Model v1 specification, sections 1–8. The physical assumptions and calculations are implemented in [model.js](../src/model.js).

## Axes, units and inputs

The wing is stationary and the air moves right (+x). Positive signed lift L acts upward (+y). Drag D is a positive magnitude pointing downstream. In Canvas coordinates y increases down the screen. Rotating by positive α therefore raises the **left** leading edge. The vertical force has screen direction −sign(L). Racing incidence enters the model once as a negative angle. There is no second sign flip in the force calculation.

| Quantity | Aircraft range and default | Racing range and default | Step |
| --- | --- | --- | --- |
| Signed incidence α | 0 to +8°, start +4° | −8 to 0°, start −6° | 0.25° |
| Aspect ratio AR | 4–12, start 8 | 4–6, start 5 | 0.5 |
| Airspeed V | 20–80 m/s, start 40 | 20–80 m/s, start 60 | 1 m/s |
| Area S | 6–20 m², start 12 | 0.30–0.80 m², start 0.50 | 0.50 or 0.05 m² |

The ranges include both ends. The angular cutoff defines the teaching model's domain. It does not identify an actual stall angle.

The standard density ρ is 1.225 kg/m³ [6]. The zero-lift angle is 0 rad and the section slope a₀ is 2π per radian [5]. The assumed span efficiency e = 0.80 and zero-lift coefficient C_D0 = 0.012 are **uncalibrated**. Using the same e in the lift slope and induced drag is a simplification. Wind Tunnel permits sensitivity studies over ρ = 0.5–1.5 kg/m³, e = 0.50–1 and C_D0 = 0.005–0.040. These extra bounds are interface choices. The model does not infer atmospheric conditions or a particular wing from them. Standard challenges and experiments always use the reference values.

## Geometry and forces

Use the entire planform area S once for both forces. It stays constant as the wing tilts. A rectangular planform gives span b and chord c in metres. The coefficient and force equations follow the conventions in [1–5].

```text
b = √(AR S)                 c = S / b
q = ½ ρ V²                  q in Pa, q S in N
α = α_deg π / 180           α in radians
k = 1 / (π e AR)
αᵢ = k C_L                  average induced angle in radians
C_L = a₀ (α − αᵢ)
a = a₀ / (1 + a₀ k)         finite-wing slope per radian
C_L = a α                   C_Di = k C_L²
C_D = C_D0 + C_Di
L = q S C_L                 F = |L|
D₀ = q S C_D0               Dᵢ = q S C_Di
D = D₀ + Dᵢ                 E = F / D = |C_L| / C_D
```

Solving the section equation for C_L gives the reduced finite-wing slope. The signed average induced angle changes sign with lift. Its product with C_L gives a nonnegative induced drag coefficient. At zero incidence, baseline drag remains, and lift, induced drag and efficiency are zero. E is dimensionless and denotes newtons of useful force per newton of drag. F is upward lift in the aircraft range and downforce in the racing range.

At fixed α, e, C_D0 and AR, both forces scale with ρ V² S. Thus doubling V quadruples both forces without changing E. Changing AR affects both k and the lift slope. **At equal C_L**, doubling AR halves C_Di. The equal-angle comparison is a different experiment.

## Efficiency and fixed loads

For x = |C_L| > 0, the reciprocal efficiency is C_D0/x + kx. Its minimum occurs when the two terms are equal. The continuous optimum balances D₀ and Dᵢ.

```text
x★ = √(C_D0 / k)            E_max = 1 / (2 √(k C_D0))
|α★| = x★ / a               radians
C_L,req = L_t / (q S)       α_req = C_L,req / a
D = q S C_D0 + k L_t² / (q S)
(q S)★ = |L_t| / x★         for a nonzero fixed load
V★ = √(2 |L_t| / (ρ S x★))
S★ = |L_t| / (q x★)
```

The fixed-load optimum requires an admissible angle and a speed or area within the selected bounds. At zero target the wing operates at zero angle with baseline drag only. The positive-load optimum formula gives no attainable zero-drag setting in the operating range. A sampled peak can differ from a continuous optimum. The sweep ranking uses raw floating-point values, with a spread of at most 10⁻⁹ treated as flat.

### Numerical behavior

- The pure engine accepts either angle sign to enable symmetry tests. Non-finite inputs, |α| > 8°, AR outside 4–12, V outside 20–80 m/s, nonpositive density or area, e outside (0, 1] and nonpositive C_D0 are rejected. Additional preset limits and steps are enforced separately.
- For a fixed target, feasibility is tested against the forward model at 8°. The inverse angle is continuous. A last-bit discrepancy at an attainable boundary is resolved against that forward limit. An infeasible target returns its required angle and geometry with `ok: false`. It cannot earn a score or generate force and efficiency values.
- Display values are rounded and negative zero is normalized. No display rounding or benchmark tolerance enters challenge comparisons. The plots leave gaps for infeasible points.
- The section view uses a normalized symmetric thickness outline. Canvas travel speed and line placement are illustrative. Arrow lengths use separate monotonic visual scales. The arrows give directions, and the numeric labels give magnitudes. Only the top view preserves the span-to-chord ratio.

## Interactive interpretation

The tunnel can hold a nonnegative force magnitude selected by the learner. Aircraft targets become positive signed lift. Racing targets become negative signed lift. The same inverse function used in fixed-load experiments computes the continuous angle and tests feasibility. When that test fails, a separate forward evaluation at the signed 8° boundary supplies **capacity** for the explanation. This is never substituted into the blank readouts or used to score a failed design.

The visual renderer draws a family of cubic Bézier curves around the normalized outline. Spacing, brightness and tracer motion are illustrative. A selected path is highlighted according to its inlet position. There is no transport calculation or inference of local speed, pressure, streamline density, residence time or turbulence. Traces, particles, path selection and animation pause have no effect on the force calculation. The rendered trajectory is unsuitable for quantitative flow analysis.

Prediction activities evaluate two states with the same analytical model. They change only the named independent input. A fixed-load question may also change the solved angle. The answer uses the computed change, with differences below 10⁻⁹ treated as equal. The comparison bars share a zero baseline. These activities do not alter the learner’s design. Extended challenges preserve the original parameter locks and sampling intervals. The challenge benchmark enumerates the legal settings using the same full-precision constraints applied to the learner.

## Experiments and CSV

Angle sweeps use 33 equally spaced magnitudes per curve, with the sign applied from the preset. The aspect ratios are 4, 8, 12 for aircraft and 4, 5, 6 for racing. Speed and area sweeps contrast a fixed starting angle with automatic adjustment to +5,000 N or −400 N. The optional two-wing comparison uses the same 33 angles per wing and the common preset speed. Changes in area alone can leave the efficiency curves coincident.

The UTF-8 CSV contains one row per steady calculation in legend order, then increasing x. The model ID is `aerolab-v1`. Numbers use JavaScript's round-trippable decimal representation. The horizontal units are `deg`, `m/s` or `m^2`. The angle column is always signed, even when x is a magnitude. Target lift is empty except on fixed-load rows. A row marked `outside_range` retains the required angle, inputs, b and q. The fields from CL through E are empty. Repeating a run reproduces the same predictions and supplies no independent measurements.

## Scientific limits

The linear lift approximation cannot detect stall, separation, or changes in the viscous boundary layer [7]. There is no field solution for local velocities, pressures, trailing vortices or turbulent wakes. There is no road boundary, ride height or ground effect [8]. The equations omit changes in Reynolds number, compressibility, flexibility, camber, twist, multiple elements and interactions with bodywork, wheels and other components. They cannot establish trim, stability, safety, racing grip, lap time or a real vehicle setup. Physical validation would require matched geometry and conditions, independent force measurements, and quantified uncertainty.

## Sources

1. NASA Glenn, [Lift Equation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/lift-equation/). Dynamic pressure, lift coefficient and area.
2. NASA Glenn, [Drag Equation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-equation/). Drag and reference area.
3. NASA Glenn, [Drag Coefficient](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-coefficient/). Induced drag, aspect ratio, span efficiency and flow similarity.
4. NASA Glenn, [Lift to Drag Ratio](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/lift-to-drag-ratio/). Interpretation of aerodynamic efficiency.
5. Cornell University, [Aerodynamic Background, chapter 2](https://courses.cit.cornell.edu/mae5070/AeroBackground.pdf), §§2.3–2.4, equations 2.14–2.19. Section slope, induced angle and finite-wing correction. See also [MIT Unified Engineering, lift slope reduction](https://web.mit.edu/16.unified/www/SPRING/fluids/Spring2005/Spring2005%20Lecture%20Notes/f09.pdf#page=4).
6. L. L. Simpson and D. G. Simpson, [Estimating Atmospheric Mass Using Air Density](https://ntrs.nasa.gov/api/citations/20180006898/downloads/20180006898.pdf#page=5), NASA Technical Reports Server. Standard sea-level air density.
7. NASA Glenn, [Inclination Effects on Drag](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/inclination-effects-on-drag/). Separation and limitations of stall prediction.
8. X. Zhang and J. Zerihan, [Aerodynamics of a Double-Element Wing in Ground Effect](https://eprints.soton.ac.uk/22605/1/AIAA-2057-653.pdf), *AIAA Journal* 41(6), 2003. Importance of ground proximity and flap settings. No experimental measurements from this paper enter the model.
