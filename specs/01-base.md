# Spec 01 — Base

Build the browser baseline for the Courtyard: load every main-world model up front, move a camera along the exported rail with capped scroll input, and expose dev-only controls and metrics for comparing desktop and mobile. This is the baseline that Spec 02 will change to staged loading.

## 1. Architecture and scene

Use one Next.js App Router app at the repo root. The `/` server entry chooses between the published-content response and the Courtyard client. The client shell coordinates loading status and the React Three Fiber canvas. The canvas uses Three.js with WebGL. `/gallery` will be a separate route in the same app, with its own runtime.

| Owner | Responsibility |
| --- | --- |
| **Scene loader** | Load the main-world assets, rail data, and environment; report readiness or failure to the client shell. Spec 02 changes when assets load without moving camera or renderer logic into the loader. |
| **Rail controller** | Convert input or explicit seek commands into camera poses and section changes. This is the only code that writes the camera pose. The dashboard and benchmark send commands through it. |
| **Render pipeline** | Own the frame scheduler, FPS cap, DPR, and render passes. On each render tick, give the rail controller elapsed time to update the camera, then draw with that camera. The benchmark observes this same loop; it does not start a second renderer. |
| **Shared state** | Use Zustand for cross-component state such as readiness and the current section. Keep per-frame poses, scroll input, animation clocks, and frame samples in their owning runtime code. |
| **Dev tools** | Read renderer metrics and issue camera or setting commands. Keep the dashboard, benchmark, shortcuts, and profiling packages behind the dev flag; the public runtime must not depend on them. |

### File structure

```text
src/
  app/
    layout.tsx
    page.tsx                        # /: server-side response selection
  server/
    request-audience.ts             # User-Agent classification
    published-content.ts            # published content source; Spec 03 connects MDX
    PublishedContent.tsx            # server-rendered content for non-human requests
  features/
    courtyard/
      CourtyardClient.tsx           # client shell and readiness coordination
      CourtyardCanvas.tsx           # canvas and runtime integration
      BaseLoadingStatus.tsx         # temporary status UI
      courtyard-store.ts           # shared application state
      render-presets.ts             # Desktop and Mobile constants
      scene/                        # model/environment loading and scene bindings
      rail/                         # rail parsing, sampling, and camera controller
      rendering/
        frame-loop.ts               # scheduling and FPS cap
        pipeline.ts                 # render path selection and pass order
        passes/                     # individual render and post-processing steps
        shaders/                    # TypeScript material definitions and uniform bindings
        glsl/                       # vertex/fragment source and shared GLSL snippets
        webgl/                      # GPU resources, capabilities, and low-level queries
      dev/
        PerformanceDashboard.tsx   # settings and live readouts
        BenchmarkResults.tsx       # benchmark summary and graph
        benchmark.ts               # replay sequence and interval capture
        frame-metrics.ts           # pure frame-interval summaries
        shortcuts.ts               # dev keyboard commands
public/assets/stairwell/            # existing bundle; serve in place
tests/unit/                         # small TypeScript tests of pure logic
```

Keep the route entry thin. Scene, rail, and rendering modules must not import dashboard UI. Keep each distinct UI in its own `.tsx` file; add the individual section UIs, standalone loaders, and gallery when their specs reach implementation.

### Rendering boundaries

- **`glsl/`** holds shader source in standalone files such as `cel-composite.frag.glsl`. Keep GLSL out of TSX and out of long TypeScript strings where possible. Treat these files as source inputs to the app build.
- **`shaders/`** pairs the GLSL stages with their material and uniform definitions. It supplies the shaders that passes use; it does not decide when a pass runs.
- **`passes/`** owns each render step's inputs, outputs, and draw calls. The pipeline selects and orders those steps.
- **`webgl/`** handles allocation, resizing, and disposal of GPU resources such as render targets and depth textures, plus capability and timing queries where needed. Use the existing canvas renderer and context; do not create a separate context for effects or profiling.

### Scene loading

- Load all four models in the [scene manifest](../public/assets/stairwell/manifest.json): `courtyard.glb`, `courtyard-sakura.glb`, `backdrop.glb`, and `steppe-towers.glb`. Load the camera data and environment inputs needed to render them, using one sky representation. Use the installed assets in their shared world coordinates without recentering individual models.
- In Base, request every required scene asset at startup regardless of the first stop. Enable travel once the scene, rail, and initial rendered view are ready. A failed load must leave readiness false and report the error. Base may use a simple loading status; the two standalone HTML loading screens come in Spec 03.
- Preserve the IDs in [the binding map](../public/assets/stairwell/camera/bindings.json) for later interactions. Use the kiosk's standby display for Base; the portraits and full swipe are part of the later hero readiness contract in the [SLO](../performance-slo.md).
- Load the physical gallery portal with the Courtyard. Do not load or prefetch `/gallery` or any of its interior assets from `/`. There is no alternate 2D portfolio for human visitors.

### Non-human requests

Classify requests on the server using the `User-Agent` header. For recognized crawlers and other non-human clients, serve **all available published MDX content** as readable HTML in the response to `/`, including complete write-ups. The response must work without client JavaScript and must not start the canvas or request 3D assets. Unrecognized or absent user agents receive the normal 3D route. Ensure caching cannot serve one response variant to the other audience.

Base owns the request classification and content response. Spec 03 supplies the Velite/MDX content source; connect it when available so newly published MDX appears automatically. This does not add a public route or a 2D fallback for visitors.

## 2. Rail and scroll

Use [rail.csv](../public/assets/stairwell/camera/rail.csv) and [rail.json](../public/assets/stairwell/camera/rail.json) as the source for poses, lens, clipping planes, and stops. The export is already Y-up, with `x, y, z, w` quaternion order. Interpolate position, orientation, and lens between samples. Use frame or time to identify exact poses and distinguish stationary holds; `route_u` is distance progress and cannot distinguish poses with the same position.

- Start plain `/` at the kiosk. Move forward or backward along the rail in response to wheel, trackpad, or touch scroll input. Near a section stop, pull in to its framing without requiring a fresh gesture at every stop.
- Apply the same maximum travel speed to normal scroll in either direction, including pull-in. Apply the cap to camera motion over elapsed time, not to individual input events. Large or repeated inputs must not bypass the cap or leave an unbounded queue that keeps moving the camera after input stops. Reversing scroll must reverse the intended travel.
- Stop downward scroll at the crossroads. Contact approach and the gallery branch will be added in Spec 10. For Base, reach the Contact pose with the dev shortcut or scrubber. Keep the separate closing view available only in the dev scrubber; it has no public entry or shortcut.
- Under reduced motion, step between stop poses without sweeping the rail. This setting applies to camera movement here; Spec 09 owns the separate flash behavior. Do not use it to disable other scene or UI effects.
- The dev scrubber and stop shortcuts are diagnostic seeks. They may jump directly to a pose and must clear pending scroll motion before handing control back.

### Dev shortcuts

| Key | Destination | Rail frame |
| --- | --- | ---: |
| `0` | Kiosk | 20 |
| `1` | Philosophy | 97 |
| `2` | Selected Work | 436 |
| `3` | More of My Work | 523 |
| `4` | Experience — A Story in the Making | 648 |
| `5` | A Life Beyond | 887 |
| `6` | Crossroads | 960 |
| `7` | Contact — booth in view | 1105 |
| `8` | Art Gallery | Separate route; reserve until the gallery is available |
| `Q` | Test the main loading screen | Reserve until the loader is available |

Do not act on these keys while focus is in an editable field or dashboard input. `8` and `Q` must not send users to a missing route or stand-in experience.

## 3. Renderer and settings

First get the entire scene and rail working on a simple render path. Then integrate the Courtyard cel pipeline using the [mobile benchmark](../experiments/mobile-bench/README.md) as a rendering reference and the [bundle notes](../public/assets/stairwell/README.md#runtime-notes) as the export contract. Runtime code must not depend on the ignored experiments directory or private benchmark files.

In the cel path, keep the distant backdrop out of the ink pass, use the baked AO on ambient fill only with the recorded UV channel, and render the smoke-tinted visor with its transparency. For separable post passes included in Base, allow independent bypass (for example, emissive bloom). Leave the kiosk and individual section displays to their own specs.

Keep the named **Desktop** and **Mobile** presets and their setting defaults in a separate constants file. Both the public renderer and the dev dashboard read from that file. Dashboard edits are session overrides; they do not rewrite the presets. The controls below are exhaustive for Base.

| Control | Behavior |
| --- | --- |
| **FoV** | Use the exported vertical FoV track by default for the initial comparison. A dev override sets vertical FoV in degrees without changing the camera path; clearing it restores the active preset's lens behavior. Update projection on FoV or viewport changes. |
| **Camera speed cap** | Set the maximum travel speed in scene meters per second for normal scroll and pull-in. Choose the preset values during Base testing. |
| **Path slider** | Scrub the full exported track by time or frame, including stationary holds and the test-only closing shot. The live slider position is transient, not a saved preset value. |
| **Shader checkbox** | On uses the Courtyard cel renderer; off bypasses it and uses the simple render path on the same scene, camera, and DPR for comparison. This is the world shader toggle, not a kiosk effect toggle. |
| **Post-effect checkboxes** | One checkbox per independently bypassable post effect actually implemented in Base. Turning a pass off skips its work; it does not merely hide its output. No separate tuning controls. |
| **FPS lock** | Offer only **24, 30, 60, 72, 90, 120, 144**. Cap rendered cadence, not rail speed or animation time. A display or device that runs slower may render fewer frames; show the actual cadence alongside the selected cap. |
| **DPR** | Set the render pixel ratio through the active preset or a dev override. Show the effective DPR and drawing-buffer dimensions so comparisons can be reproduced. |

Start the FPS cap at the SLO's 60 fps aim for both presets. Advance the render loop from a single scheduler; a cap change must not add a second loop or alter the camera speed cap. Leave the production DPR, camera speed, and any mobile FoV override to the Base comparison rather than assigning untested values here.

## 4. Performance dashboard

Gate the dashboard, shortcuts, `r3f-perf`, and Spector.js integration behind an explicit dev-mode environment flag. When the flag is off or unset, show the public view even locally: no dashboard, shortcut handlers, debug instrumentation, or requests for debug tooling. The production presets still apply.

| Readout | What to report |
| --- | --- |
| **Frame pacing** | Current and average rendered FPS; p50, p95, and p99 frame intervals in ms; sample count and count over 50 ms. Associate spikes with the current stop or rail frame. Do not count hidden-tab gaps. |
| **Render cost** | CPU frame work and GPU pass timing where supported. Label unavailable GPU timing as unavailable; do not infer it from browser frame intervals. Show the active render path and post passes. |
| **Scene counters** | Draw calls and triangles for world geometry and for the entire frame separately, plus peak draws and their rail location. Aggregate all active render passes for the total. Report geometry and texture counts as resource counts, not GPU memory bytes. |
| **Comparison context** | Active preset, selected FPS cap, viewport and buffer sizes, effective DPR and vertical FoV, rail frame/time, distance progress, and current stop. |

Use `r3f-perf` for live inspection and Spector.js for individual frame captures. Keep any dashboard summaries consistent with the frame interval and draw definitions in the [SLO](../performance-slo.md); its targets are soft. The separate load-time dashboard and lazy-loading controls belong to Spec 02.

### Repeatable render benchmark

Add a **Run benchmark** action to the dev dashboard. Once the scene is ready, replay the same timed rail segment from the kiosk to the Contact booth without manual input or section interactions. Use the active render settings and record them alongside the results. The action adds no configurable settings.

Measure intervals between rendered frames, excluding loading and warm-up. Invalidate a run if the tab is hidden or the settings change during capture. Report **average rendered FPS**, **p50 and p95 frame intervals in milliseconds**, and a **frame-time graph** with elapsed time on the horizontal axis and each measured interval on the vertical axis. Calculate average FPS from the number of measured intervals divided by their total duration in seconds. These are rendered-frame intervals, not GPU execution timings.

## 5. Lightweight unit tests

Add a root `test` script that runs `vitest run`. Keep these tests in Node. They exercise a few stable contracts with inline fixtures, without mounting the app, opening a browser, loading the real scene, or mocking WebGL.

In `tests/unit/rail.test.ts`, use this four-pose fixture. Position is shown on one axis; use zero for the other axes and identity rotation. The first two samples share a position but have different lenses.

| Frame | Seconds | Distance progress | X (m) | Vertical FoV |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 0 | 0 | 0 | 50° |
| 2 | 0.033333333 | 0 | 0 | 45° |
| 3 | 0.066666667 | 0.5 | 0.25 | 45° |
| 4 | 0.1 | 1 | 0.5 | 45° |

- **Rail:** Seeking to frame 2 returns its lens despite sharing distance progress with frame 1. A large scroll request stays within the distance allowed by the speed cap for the supplied elapsed time. Do not assert the exact easing curve.
- **Request audience:** In `tests/unit/request-audience.test.ts`, use one supported crawler string, one ordinary browser string, and an absent header to exercise the two response classifications. Check HTTP response content and cache separation in the browser checks below.
- **Frame metrics:** In `tests/unit/frame-metrics.test.ts`, pass `[10, 20, 30]` ms and check for 50 average FPS. Check that p50 and p95 are ordered and within the sample range; do not lock in an interpolation formula.

Skip snapshots, exact shader output, device timings, and exhaustive case matrices. Verify actual rendering, inputs, and performance in the browser rather than encoding device behavior in unit tests.

## 6. Verify before completing Base

Run `npm test` for the unit checks above, then verify the following in the browser:

1. Start `/` cold. Confirm that all four main-world models and the selected environment load before travel is enabled, no gallery assets are requested, and the camera opens at frame 20.
2. Verify the stops and both directions of travel with slow input, a large input burst, and a quick reversal. Confirm pull-in stays within the speed cap at different FPS locks, and downward scroll ends at the crossroads. Scrub the opening and closing holds and check that distinct poses sharing the same `route_u` remain reachable in dev.
3. With dev mode enabled, check `0`–`7`, the reserved keys, and the exact set of controls. Toggle the shader and each separable pass and confirm the rendering work and counters change accordingly. Change the FPS cap and DPR and verify the readouts reflect what was actually rendered. With dev mode off, verify the debug code and shortcuts are inactive.
4. Near the end of Base, compare vertical FoVs on the Nothing Phone (1) in portrait with the same rail, DPR, and effects. Check the kiosk and its controls, the two Selected Work monitors and console, the crossroads, and the booth, including the approaches. Choose a framing that keeps those subjects usable without losing the sense of the space. Use the same rail for desktop and mobile unless Aish decides the FoV tests show that a separate mobile rail is necessary.
5. Verify that reduced motion avoids sweeping camera travel and does not disable other rendering effects. Record Base results separately from the existing [benchmark evidence](../profiling/performance-check-3.md) and from the final production SLO check in Spec 12.
6. Request `/` with a known crawler user agent and with an ordinary browser user agent. Verify that the crawler receives all available published MDX, including full write-ups once Spec 03 supplies them, without 3D startup. Check that the normal browser still receives the 3D route when requesting the same URL after the crawler, and vice versa.
7. Run the benchmark twice with the same settings. Verify that both runs cover the same segment and that average FPS, p50, p95, and the graph are derived from the captured intervals. Confirm the benchmark is unavailable with dev mode off.

**Later scene check:** Revisit the [reported east-branch/lookout deck overlap](../modelling-report.md#4-geometry-budget-and-visibility) if it shows up in the browser. Leave the geometry as-is for Base.
