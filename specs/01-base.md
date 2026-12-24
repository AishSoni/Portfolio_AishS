# Spec 01 — Base

Build the browser baseline for the portfolio: load every main-world model up front, move a camera along the exported rail with capped scroll input, and expose dev-only controls and metrics for comparing desktop and mobile. This is the baseline that Spec 02 will change to staged loading.

## 1. Architecture and scene

Use one Next.js App Router app at the repo root. The `/` server entry chooses between the published-content response and the portfolio client. The client shell coordinates loading status and the React Three Fiber canvas. The canvas uses Three.js with WebGL. `/gallery` will be a separate route in the same app, with its own runtime.

| Owner | Responsibility |
| --- | --- |
| **Scene loader** | Load the main-world assets, rail data, and environment; report readiness or failure to the client shell. Spec 02 changes when assets load without moving camera or renderer logic into the loader. |
| **Rail controller** | Convert input or explicit seek commands into camera poses and section changes. This is the only code that writes the camera pose. The dashboard and benchmark send commands through it. |
| **Render pipeline** | Own the frame scheduler, FPS cap, DPR, and render passes. The benchmark observes this same loop. |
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
    PublishedContent.tsx            # content markup for the raw HTML response
  features/
    portfolio/
      PortfolioClient.tsx           # client shell and readiness coordination
      PortfolioCanvas.tsx           # canvas and runtime integration
      BaseLoadingStatus.tsx         # temporary in-site status
      portfolio-store.ts           # shared application state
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
        benchmark.ts               # benchmark traversal and interval capture
        frame-metrics.ts           # pure frame-interval summaries
        shortcuts.ts               # dev keyboard commands
public/assets/stairwell/            # existing bundle; serve in place
tests/unit/                         # small TypeScript tests of pure logic
```

Keep the route entry thin. Scene, rail, and rendering modules must not import the in-site dashboard components. Keep each distinct shared in-site UI and each section's in-site UI in its own `.tsx` file. In-world screen UI belongs to the scene display it appears on. Add the section interfaces, loading screens, and gallery when their specs reach implementation. See [Spec 03's UI boundaries](03-basic-site-ui.md#1-ui-boundaries).

### Rendering boundaries

- **`glsl/`** holds shader source in standalone files such as `cel-composite.frag.glsl`. Keep GLSL out of TSX and out of long TypeScript strings where possible. Treat these files as source inputs to the app build.
- **`shaders/`** pairs the GLSL stages with their material and uniform definitions. It supplies the shaders that passes use; it does not decide when a pass runs.
- **`passes/`** owns each render step's inputs, outputs, and draw calls. The pipeline selects and orders those steps.
- **`webgl/`** handles allocation, resizing, and disposal of GPU resources such as render targets and depth textures, plus capability and timing queries where needed. Use the existing canvas renderer and context; do not create a separate context for effects or profiling.

### Scene loading

- Load all four models in the [scene manifest](../public/assets/stairwell/manifest.json): `courtyard.glb`, `courtyard-sakura.glb`, `backdrop.glb`, and `steppe-towers.glb`. Load the camera data and environment inputs needed to render them, using one sky representation. Use the installed assets in their shared world coordinates without recentering individual models.
- In Base, request every required scene asset at startup regardless of the first stop. Enable travel once the scene, rail, and initial rendered view are ready. If WebGL cannot initialize or a required load fails, leave readiness false and report the startup failure to the client shell. Base may show a simple in-site status; [Spec 03](03-basic-site-ui.md#3-standalone-loading-screens) supplies the loaders and the visitor-facing failsafe.
- Preserve the IDs in [the binding map](../public/assets/stairwell/camera/bindings.json) for later interactions. Use the kiosk's standby display for Base; the portraits and full swipe are part of the later hero readiness contract in the [SLO](../performance-slo.md).
- Load the physical gallery portal with the main portfolio. Do not load or prefetch `/gallery` or any of its interior assets from `/`. There is no alternate 2D portfolio for human visitors.

### Crawler and AI-agent requests

Classify requests on the server using the `User-Agent` header. For recognized crawlers and AI agents, return a **raw HTML document** at `/` with all available published MDX content, including complete write-ups. Send no scripts, framework bootstrap payload, or 3D asset references. Unrecognized or absent user agents receive the normal 3D route. Bypass shared caching for the audience-dependent `/` responses so neither variant can be served to the other audience. This does not prevent caching content data or scene assets separately.

Base owns request classification and the raw response. Spec 03 supplies the Velite/MDX source; connect it when available so newly published MDX appears automatically. The exact HTML format will be defined separately. Keep this response separate from the failsafe shown to visitors on `/`.

## 2. Rail and scroll

Treat the camera rail as a **spatial path with named stops**. Path progress is distance travelled from the start as a fraction of the full path, using `route_u` from [rail.csv](../public/assets/stairwell/camera/rail.csv) and `routeU` for stops in [rail.json](../public/assets/stairwell/camera/rail.json). Use the export for positions, orientations, lens, clipping planes, and stop poses. It is already Y-up, with `x, y, z, w` quaternion order.

- Interpolate the camera pose by distance along the path. Several export samples can share a distance but use different framing. At a named stop, use its designated pose as the interpolation endpoint from either direction and settle into that framing through the rail controller as needed. Do not step through the other samples at that position or use them to prescribe a wait.
- Use Blender frame numbers only to look up the designated export samples. Give browser stops stable IDs independent of those numbers and dev keys so loading and URL entry can share them. Browser travel responds to input and navigation commands; it does not advance on the Blender timeline.

- Start plain `/` at the kiosk. Move forward or backward along the rail in response to wheel, trackpad, or touch scroll input. Near a section stop, pull in to its framing without requiring a fresh gesture at every stop.
- Apply the same maximum travel speed to normal scroll in either direction, including pull-in. Apply the cap to camera motion over elapsed time, not to individual input events. Large or repeated inputs must not bypass the cap or leave an unbounded queue that keeps moving the camera after input stops. Reversing scroll must reverse the intended travel.
- Stop downward scroll at the crossroads. Contact approach and the gallery branch will be added in Spec 10. For Base, reach the Contact pose with the dev shortcut or path slider. Keep the separate closing view available only at the end of the dev path slider; it has no public entry or shortcut.
- Under reduced motion, step between stop poses without sweeping the rail. This setting applies to camera movement here; Spec 09 owns the separate flash behavior. Do not use it to disable other scene or UI effects.
- The dev path slider and stop shortcuts may jump directly to a position or stop pose. Clear pending scroll motion before handing control back.

### Dev shortcuts

| Key | Destination |
| --- | --- |
| `0` | Kiosk |
| `1` | Philosophy |
| `2` | Selected Work |
| `3` | More of My Work |
| `4` | Experience — A Story in the Making |
| `5` | A Life Beyond |
| `6` | Crossroads |
| `7` | Contact — booth in view |
| `8` | Art Gallery — reserve until the separate route is available |
| `Q` | Test the main loading screen — reserve until the loader is available |
| `M` | Hide or show the dev menus |

Do not act on these keys while focus is in an editable field or dashboard input. `8` and `Q` must not send users to a missing route or stand-in experience.

## 3. Renderer and settings

First get the entire scene and rail working on a simple render path. Then integrate the portfolio cel pipeline using the [mobile benchmark](../experiments/mobile-bench/README.md) as a rendering reference and the [bundle notes](../public/assets/stairwell/README.md#runtime-notes) as the export contract. Runtime code must not depend on the ignored experiments directory or private benchmark files.

In the cel path, keep the distant backdrop out of the ink pass, use the baked AO on ambient fill only with the recorded UV channel, and render the smoke-tinted visor with its transparency. For separable post passes included in Base, allow independent bypass (for example, emissive bloom). Leave the kiosk and individual section displays to their own specs.

Use the cel effect as a screen-space pass over rendered scene data. Baked sun shadows are not required for Base; revisit them only if performance measurements show a need. The bundle's baked AO is a separate input.

The cel post-processing pipeline includes optional Bloom, the Orton Effect and **Vignette** passes. Vignette runs last, after the cel composite and the Orton Effect. It uses one fullscreen texture sample to darken the outer frame, configured by **strength**, **clear radius** and **edge softness**. The dev dashboard exposes its enable toggle and tuning sliders; when disabled, or when a preview mode other than the final view is active, its pass and render target are skipped. Vignette settings and enabled state save and load with the other effects under `effects.vignette` in the graphics presets.

Keep **Desktop** and **Mobile** settings in separate [graphics](../config/graphics-preset.json) and [camera](../config/camera-preset.json) preset files. Both the public renderer and the dev dashboard read these files. The dashboard can preview the two presets independently; only the explicit dev save actions write the files.

The graphics preset also holds scene-specific world-effect tuning under a top-level `attributes` object, beside `rendering` and `effects`. The keys are `screenSpill`, `screenSpillRadius`, `dappleStrength`, `dappleScale`, `dappleRadius`, `foliageTip`, `windStrength`, `glassStrength`, `glassHighlight`, `glassEdge`, `scanlineIntensity`, `scanlineDensity` and `petalAmount`. `loadRenderSettings` merges them over `worldFxDefaults`, the dev save route validates the same ranges as `worldFxRanges`, and older presets without `attributes` fall back to the defaults. The dev dashboard's **World effects** panel previews them live, supports per-row and full reset to the saved values, and saves through the graphics preset action.

The renderer applies screen spill, dapple, foliage tips and sway by patching the existing foreground materials (both live and baked variants) with one shared uniform set. The glass sheen and instanced petals are two additional world draws. World FX time advances only while motion is not reduced, so the world redraws continuously while they animate; with reduced motion the FX clock freezes. See [Spec 04](04-kiosk.md#implemented-display-and-scene-effects).

| Control | Behavior |
| --- | --- |
| **FoV** | Use the exported vertical FoV track when there are no custom keys. Author vertical FoV keys in degrees at normalized path distances and ease between them by distance. Exported keys (`fov: null`) blend to or from the exported track; the route ends are exported by default unless keyed. Update projection on FoV or viewport changes. |
| **Camera speed cap** | Set the maximum travel speed in scene meters per second for normal scroll and pull-in. Choose the preset values during Base testing. |
| **Path slider** | Place the camera by distance along the full path. Show progress as 0–100%, with the kiosk pose at the start and the test-only closing view at the end. The live slider position is transient, not a saved preset value. |
| **Soft-snap bounds** | Set the distances before and after each named stop where the camera can pull in. Save the windows with the camera preset. |
| **Shader checkbox** | On uses the portfolio cel renderer; off bypasses it and uses the simple render path on the same scene, camera, and DPR for comparison. This is the world shader toggle, not a kiosk effect toggle. |
| **Post-effect checkboxes** | One checkbox per independently bypassable post effect actually implemented in Base. Turning a pass off skips its work; it does not merely hide its output. No separate tuning controls. |
| **FPS lock** | Offer **24, 30, 60, 72, 90, 120, 144** and **Auto**. Cap rendered cadence without changing camera travel speed or effect timing. A display or device that runs slower may render fewer frames; show the actual cadence alongside the selected cap. |
| **DPR** | Set the render pixel ratio through the active preset or a dev override. Show the effective DPR and drawing-buffer dimensions so comparisons can be reproduced. |

Start the FPS cap at the SLO's 60 fps aim for both presets. Leave the production DPR, camera speed, and any mobile FoV override to the Base comparison rather than assigning untested values here.

Auto is saveable per preset. Using the observed browser animation cadence, it chooses the fastest even interval in the Desktop 45–72 FPS or Mobile 30–60 FPS range. If no even interval fits, Auto uses the range ceiling as an average cap. Sustained misses can lower Auto's target to another even interval in range; recovery waits for sustained headroom. Auto always uses the configured DPR. These ranges govern Auto's targets, not the machine's delivered FPS. Show the effective target, browser cadence, DPR, and raw frame times in the dashboard.

### Frame loop

- Use one scheduler for the portfolio. Wire the canvas so the pipeline's render replaces the default scene draw. Individual passes, effects, and the benchmark use the existing loop; they do not schedule their own frames.
- On each tick that passes the FPS cap, give the rail controller the elapsed time since the previous rendered tick, then draw the active passes with the resulting camera pose. Include time from ticks skipped by the cap so changing the cap changes draw cadence without changing rail speed.
- While the document is hidden, skip frame updates and draws. On return, reset the frame clock and discard pending scroll input from before or during the hidden period so the rail stays at its last pose until new input.

### WebGL context loss

When the canvas loses its context, stop draws and rail input, discard pending scroll, and mark GPU readiness false. Keep the current destination, pose and selection, and retain loaded assets. On restoration, rebuild renderer-owned resources from the retained assets and run a valid frame at the preserved pose before revealing the world or enabling input. If a flat view is active, keep it in control and complete the render handoff before returning to the world.

If restoration does not arrive within a bounded wait or rebuilding fails, report the failure to the client shell. Retry recreates the canvas and resumes the same destination without changing the URL or history. Base may use its simple status; Spec 03 supplies the visitor-facing failsafe.

## 4. Performance dashboard

Set `DEV_MODE=1` (or `true`) in `.env` to enable the dashboards, profiling, shortcuts, and preset tuning. Spector.js loads only when a developer requests a frame capture. Set `DEV_MODE=0` for the public view, including when running locally: no dashboards, shortcut handlers, debug instrumentation, or requests for dev tooling. Saved graphics, camera, and kiosk presets still apply. Preset writes still require the local development server.

Deploy production with `DEV_MODE=0` and `TEST_MODE=0`. `TEST_MODE` is reserved for explicit test-only exceptions: if a test needs a developer utility with `DEV_MODE` off, gate only that utility behind `TEST_MODE`. It must never enable the full developer UI or change behavior when `DEV_MODE` is on. There are no test-only exceptions currently. With both flags off, no developer utilities load.

Restart the dev server or rebuild after changing `DEV_MODE`; it is fixed at build time. For existing local setups, `NEXT_PUBLIC_PORTFOLIO_DEV=1` is still honored by `next dev` if `DEV_MODE` is unset. Production builds do not use that fallback.

| Readout | What to report |
| --- | --- |
| **Frame pacing** | Current and average rendered FPS; p50, p95, and p99 frame intervals in ms; sample count and count over 50 ms. Associate spikes with the current stop or a position along the path. Do not count hidden-tab gaps. |
| **Render cost** | CPU frame work and GPU pass timing where supported. Label unavailable GPU timing as unavailable; do not infer it from browser frame intervals. Show the active render path and post passes. |
| **Scene counters** | Draw calls and triangles for world geometry and for the entire frame separately, plus peak draws and their rail location. Aggregate all active render passes for the total. Report geometry and texture counts as resource counts, not GPU memory bytes. |
| **Comparison context** | Active preset, selected FPS cap, viewport and buffer sizes, effective DPR and vertical FoV, path progress, and current stop. |

Use the dashboard's bounded frame samples for live inspection and Spector.js for individual frame captures. Keep any dashboard summaries consistent with the frame interval and draw definitions in the [SLO](../performance-slo.md); its targets are soft. The separate load-time dashboard and lazy-loading controls belong to Spec 02.

### Repeatable render benchmark

Add a **Run benchmark** action to the dev dashboard. Once the scene is ready, command the rail controller to traverse the same stretch from the kiosk to the Contact booth at a repeatable pace within the selected speed cap, without manual input or section interactions. Use the active render settings and record them alongside the results. The action adds no configurable settings.

Measure intervals between rendered frames, excluding loading and warm-up. Invalidate a run if the tab is hidden or the settings change during capture. Report **average rendered FPS**, **p50 and p95 frame intervals in milliseconds**, and a **frame-time graph** with elapsed time on the horizontal axis and each measured interval on the vertical axis. Calculate average FPS from the number of measured intervals divided by their total duration in seconds. These are rendered-frame intervals, not GPU execution timings.

## 5. Lightweight unit tests

Add a root `test` script that runs `vitest run`. Keep these tests in Node. They exercise a few stable contracts with inline fixtures, without mounting the app, opening a browser, loading the real scene, or mocking WebGL.

In `tests/unit/rail.test.ts`, use this four-pose fixture. Position is shown on one axis; use zero for the other axes and identity rotation. The first two samples share a position but have different lenses. The `kiosk` stop points to sample B.

| Sample | Path progress | X (m) | Vertical FoV |
| --- | ---: | ---: | ---: |
| A | 0 | 0 | 50° |
| B | 0 | 0 | 45° |
| C | 0.5 | 0.25 | 45° |
| D | 1 | 0.5 | 45° |

- **Rail:** Resolving `kiosk` returns sample B's lens even though sample A is at the same position. At `0.75` path progress, the camera is at `x = 0.375 m`. A large scroll request stays within the distance allowed by the speed cap for the supplied elapsed time. Do not assert the exact easing curve.
- **Request audience:** In `tests/unit/request-audience.test.ts`, use one supported crawler string, one ordinary browser string, and an absent header to exercise the two response classifications. Check HTTP response content and cache separation in the browser checks below.
- **Frame metrics:** In `tests/unit/frame-metrics.test.ts`, pass `[10, 20, 30]` ms and check for 50 average FPS. Check that p50 and p95 are ordered and within the sample range; do not lock in an interpolation formula.

Skip snapshots, exact shader output, device timings, and exhaustive case matrices. Verify actual rendering, inputs, and performance in the browser rather than encoding device behavior in unit tests.

## 6. Verify before completing Base

Run `npm test` for the unit checks above, then verify the following in the browser:

1. Start `/` cold. Confirm that all four main-world models and the selected environment load before travel is enabled, no gallery assets are requested, and the camera opens at the kiosk's designated pose.
2. Verify the stops and both directions of travel with slow input, a large input burst, and a quick reversal. Confirm pull-in stays within the speed cap at different FPS locks, and downward scroll ends at the crossroads. Verify the dev slider follows path distance and reaches the kiosk and closing framings at its endpoints. Confirm a stop jump uses its designated framing even if several export samples share that location.
3. With dev mode enabled, check `0`–`7`, the reserved keys, and the exact set of controls. Toggle the shader and each separable pass and confirm the rendering work and counters change accordingly. Change the FPS cap and DPR and verify the readouts reflect what was actually rendered. With dev mode off, verify the debug code and shortcuts are inactive.
4. Near the end of Base, compare vertical FoVs on the Nothing Phone (1) in portrait with the same rail, DPR, and effects. Check the kiosk and its controls, the two Selected Work monitors and console, the crossroads, and the booth, including the approaches. Choose a framing that keeps those subjects usable without losing the sense of the space. Use the same rail for desktop and mobile unless Aish decides the FoV tests show that a separate mobile rail is necessary.
5. Verify that reduced motion avoids sweeping camera travel and does not disable other rendering effects. Record Base results separately from the existing [benchmark evidence](../profiling/performance-check-3.md) and from the final production SLO check in Spec 12.
6. Request `/` with known crawler and AI-agent user agents and with an ordinary browser user agent. Inspect the raw HTML for complete published write-ups once Spec 03 supplies them, and for the absence of scripts, framework bootstrap payloads, and 3D asset references. Check that visiting the same URL in either order serves the correct variant. Repeat the isolation check against the deployed URL in Spec 13.
7. Run the benchmark twice with the same settings. Verify that both runs cover the same segment and that average FPS, p50, p95, and the graph are derived from the captured intervals. Confirm the benchmark is unavailable with dev mode off.
8. Check that each scheduled frame runs the pipeline once with no extra default draw. Switch tabs mid-scroll and return: there should be no frame updates while hidden, no camera jump or queued travel on return, and no hidden-tab interval in the metrics.
9. Check actual drawing-buffer dimensions at representative viewport sizes. Note whether a pixel-count cap would be useful alongside the DPR presets.
10. Simulate WebGL context loss at a non-opening stop. Verify that drawing and rail input stop, the pose is preserved, and restoration draws a valid frame before the world is revealed without refetching retained assets. Exercise failed recovery and confirm Retry keeps the destination.

**Later scene check:** Revisit the [reported east-branch/lookout deck overlap](../modelling-report.md#4-geometry-budget-and-visibility) if it shows up in the browser. Leave the geometry as-is for Base.
