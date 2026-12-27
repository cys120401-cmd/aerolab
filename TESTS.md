# AEROLAB verification report

The implementation was checked against the supplied Model v1 equations and numerical tables. These checks verify the code and reproduce predictions. They provide no independent experimental validation.

## Test environment and result

| Check | Environment | Observed result |
| --- | --- | --- |
| `npm test` | Node.js 24.22.3, native test runner | 37 passed, 0 failed, 0 skipped |
| `npm run offline` | Node.js 24.22.3 | Single HTML distribution generated |
| `python3 tests/browser.py` | Python 3.12, Playwright 1.62.0, headless Chromium 156.0.8078.79 on Linux | Passed, no uncaught page errors |

The first 13 numerical tests were run before implementing the interface. The full suite adds exhaustive challenge enumeration, sweep and export checks, flat and endpoint cases, and a custom wing comparison. Reproduction steps are in the [README](../README.md#tests). See [model tests](../tests/model.test.js), [study tests](../tests/studies.test.js), [education tests](../tests/education.test.js) and [browser tests](../tests/browser.py).

Rounded reference tolerances are ±0.01 N for forces, ±0.001 for E and angles in degrees, and ±0.000001 for coefficients. Exact identities use a relative tolerance of 10⁻⁹ with an absolute floor of 10⁻⁹. Challenge limits and best scores use the full model values.

## Selected numerical predictions

| Case | Signed lift (N) | Drag (N) | Efficiency |
| --- | ---: | ---: | ---: |
| Aircraft, +4°, AR 8, 40 m/s, 12 m² | 3,930.30 | 206.45 | 19.0375 |
| Racing, −6°, AR 5, 60 m/s, 0.50 m² | −483.61 | 30.11 | 16.0608 |
| Aircraft with 0° incidence | 0.00 | 141.12 | 0.0000 |
| Aircraft with 80 m/s | 15,721.18 | 825.80 | 19.0375 |
| Aircraft with 6 m² | 1,965.15 | 103.23 | 19.0375 |

- Aircraft at 40 m/s gives 980 Pa, span 9.798 m and a force scale of 11,760 N. Raising the angle to 8° doubles lift and quadruples induced drag while baseline drag stays at 141.12 N. Total drag reaches 402.44 N.
- At 4°, efficiency rises from 14.0241 at AR 4 to 22.1765 at AR 12. For equal lift of 4,000 N at 40 m/s with 12 m², AR 4 and 8 require 5.040° and 4.071°. Induced drag halves from 135.34 N to 67.67 N at equal lift coefficient.
- Holding 5,000 N at 30 m/s requires 9.047°. The sample is outside the modeled range. There is no score, clipped angle or force output. At 37 m/s the required angle is 5.947° and drag is 244.318 N.
- At fixed lift of 5,000 N, changing speed from 40 to 80 m/s changes the required angle from 5.089° to 1.272°. Efficiency falls from 20.2551 to 8.4615. At fixed angle both forces instead scale by four and efficiency is constant.
- Tests also cover mirrored signs on identical geometry, both angle limits, continuous equal-drag optima, non-finite values, invalid geometry and speed, and custom coefficients.

## Challenge feasibility

The three original grids were enumerated in [studies.test.js](../tests/studies.test.js). Each row below is a passing setting and the best result on its tested grid. The same designs were entered and scored in Chromium.

| Objective | Passing / tested | Inputs | Predicted result |
| --- | ---: | --- | --- |
| Carry the load, minimize drag | 3 / 61 | 37 m/s, α automatically +5.947°, AR 8, 12 m² | Lift 5,000 N, drag 244.32 N |
| Fit the hangar, minimize drag | 3 / 561 | +5.75°, AR 8, 40 m/s, 12 m² | Span 9.798 m, lift 5,649.80 N, drag 276.12 N |
| Racing wing, maximize downforce | 13 / 1,815 | −8°, AR 6, 60 m/s, 0.40 m² | Span 1.549 m, downforce 546.20 N, drag 33.01 N |

The racing result lies on the angular boundary. No conclusion follows about higher incidence or performance on a real vehicle.

### Extension rounds

[Education tests](../tests/education.test.js) enumerate all nine rounds. There are 7,311 evaluated combinations across the nine separate briefs, including repeated input settings under different constraints. Each added round retains its original wing preset and control locks. Chromium also completed each round using the best setting shown.

| Extension | Passing / tested | Best setting | Useful force | Drag |
| --- | ---: | --- | ---: | ---: |
| Light cargo | 6 / 61 | 33 m/s, computed +5.981° | 4,000.00 N | 195.47 N |
| Heavy cargo | 6 / 61 | 44 m/s, computed +5.888° | 7,000.00 N | 342.02 N |
| Heavy lifter | 7 / 561 | +6.50°, AR 11 | 6,830.25 N | 284.61 N |
| Narrow hangar | 1 / 561 | +5.00°, AR 6.5 | 4,656.99 N | 254.01 N |
| High downforce | 17 / 1,815 | −7.75°, AR 5, 0.55 m² | 687.13 N | 45.53 N |
| Compact wing | 21 / 1,815 | −7.00°, AR 5, 0.40 m² | 451.37 N | 28.97 N |

The tests also check hint selection as the drag balance or binding constraint changes, prediction answers for signed angles and fixed loads, and finite output in lesson comparisons at the boundaries and for infeasible targets.

## Experiment results

| Preset and sweep | Total CSV rows | Outside range | First feasible fixed-load input | Best fixed-load input | Drag there |
| --- | ---: | ---: | --- | --- | ---: |
| Aircraft angle by AR | 99 | 0 | — | — | — |
| Aircraft speed | 122 | 12 | 32 m/s | 37 m/s | 244.318 N |
| Aircraft area | 58 | 4 | 8.00 m² | 10.50 m² | 244.316 N |
| Racing angle by AR | 99 | 0 | — | — | — |
| Racing speed | 122 | 28 | 48 m/s | 58 m/s | 24.722 N |
| Racing area | 22 | 1 | 0.35 m² | 0.45 m² | 24.739 N |

For aircraft angle sweeps, sampled efficiency peaks were 14.4692 at 5.25° for AR 4, 20.4623 at 6.00° for AR 8 and 25.0622 at 6.75° for AR 12. The corresponding continuous optima were 14.4720 at 5.147°, 20.4665 at 5.879° and 25.0663 at 6.629°. The AR 8 continuous optimum gives D₀ = Dᵢ = 141.12 N at the default speed and area.

## Browser coverage and limits

- Wind Tunnel checks exercised live and paused Canvas frames, layer toggles, expanded view, pin deltas, speed doubling, keyboard changes, reset, presets, numeric bounds, math, custom air and guide access.
- Browser checks exercised vertical wing dragging, horizontal speed dragging, stepper buttons, adjustments in expanded view, force explanations, prediction feedback and both signed fixed-load presets. The tracer was moved using a pointer and keyboard. All three flow styles and a change in graphical density left the force readouts unchanged.
- All nine rounds were scored in sequence. The test verified the solved count, best-design restoration and the performance gap at the optimum.
- Challenge checks covered locking, hints, failed and successful designs, invalid angles, reset, retention of the better score and switching challenges.
- All six sweeps were displayed against all five vertical quantities. Tests inspected the chart from the keyboard, counted table rows and gaps, downloaded CSVs twice per standard run and compared bytes, checked invalid fields, and verified export after editing a two-wing comparison.
- Page width checks covered 320, 375, 390, 600, 720, 768, 911, 1024, 1280 and 1440 CSS pixels in all modes. The table intentionally scrolls inside its own region.
- A 390 × 844 touch-enabled viewport with reduced motion and networking disabled exercised the self-contained document, keyboard edits, a passing challenge and CSV download. The managed Chromium policy blocked direct `file://` navigation. Playwright loaded the generated HTML into a blank document instead. Direct file opening, other browser engines and physical devices remain unverified.
