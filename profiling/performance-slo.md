# The Stairwell — Performance SLO notes

**Status:** Provisional production objectives and a pre-production baseline. The private Courtyard benchmark is useful for comparison; it is not a launch acceptance test. No production user percentile or hard launch gate is established here.

## Objectives and measurement

| Area | Objective or guardrail | How to measure |
|---|---|---|
| Initial experience | Aim for **8–10 seconds** to a usable opening; **15–20 seconds** is the earlier upper tolerance, not a target or a hard gate. | On a cold navigation, measure from navigation start until the opening hero is visible, the first supported input responds, and the user can begin the journey. Also record full-load time separately. Use the documented Fast 4G profile for repeatable comparison. |
| Mobile motion | Aim for **60 fps** on the reference 60 Hz phone during the real scroll journey, with p95 frame interval near **16.7 ms** and rare **>50 ms** intervals. No hard miss-rate threshold has been set. | Record average FPS, p95/p99 browser `requestAnimationFrame` interval, count of intervals over 50 ms, peak draws, and the scene/frame where spikes occur. Include transitions and use the real mobile camera and effects. These intervals are not GPU timer results. |
| Draw calls | Keep **<200 desktop** and **<150 portrait** as **soft per-rendered-frame goals**, not GLB primitive limits or launch blockers. | Report geometry-only draws for comparison with the existing sweep and total submissions across active render passes for the real site. Check the opening and closing transitions; a whole-route total is not a frame budget. |

## Physical phone results — user reported

**Device:** Nothing Phone (1), Chrome, native DPR. Geometry-only results were reported for **both Pass 1 and Pass 2**. Full effects uses the Courtyard benchmark's Sunroom cel composite, cached   sun shadows, ink and haze, emissive bloom, CRT treatment, and the kiosk portrait/swipe effect. It does not include the final portfolio UI, all site interactions, or final portrait reframing.

| Test | Reported result | Interpretation |
|---|---|---|
| Geometry only, Pass 1 and Pass 2, native DPR | **60 fps**, p95 **16.8 ms** | Held the 60 Hz baseline on this device; 16.8 ms was attributed to vsync jitter. |
| Full effects, native DPR | **54 fps average**, p95 **33.3 ms**, **2 frames over 50 ms** out of **~1,200**, peak **353 draws** | Slower frames missed a refresh interval; long hitches were rare in the reported run. Does not meet the 60 fps pacing objective at native DPR. The full-effects result is still suitable as a reference, not a reason to remove effects before profiling. |
| Entire benchmark, Chrome DevTools Fast 4G | **~15 s** at **8.1 Mbps down**, **1.35 Mbps up**, **165 ms latency** | Recorded as an acceptable full-benchmark reference by the user. This is not a measured time to first usable hero or a Slow 4G result. |

The raw phone JSON and Network waterfall were not supplied. The Full effects pass number, exact viewport, duration/sample count, and peak camera frame cannot be independently confirmed. Keep the approximate sample count as reported; do not infer run duration or attribute the 353-draw peak to a particular export. No Slow 4G, physical **Cel + sun** isolation run, or capped-DPR comparison has been reported.

## Verified tooling and asset baseline

- Official source: `Main` in `C:\Blender\PortfolioSolarPunk.blend`. [Modelling report](../modelling-report.md) · [Mobile benchmark and controls](../experiments/mobile-bench/README.md).
- Current-master backdrop A/B (desktop Chrome / Radeon integrated, two timed runs per viewport): at 1280×768 DPR 1, **343 → 344** full-effects peak draws, **113,053 → 113,181** triangles, **7.0 → 7.0 ms p95**. At 390×844 DPR 2.34 desktop emulation, **211 → 212** draws, **87,197 → 87,325** triangles, **7.0 → 7.0–7.1 ms p95**. Both arms ran near 144 FPS with zero intervals over 50 ms. The Steppe ring adds **2.00 MiB** estimated backdrop allocations. See the [current A/B fixture](../experiments/mobile-bench/BACKDROP-REVIEW.md#current-master-ab-steppe-towers); no physical Phone (1) result yet.
- [Pass 2 geometry-only sweep](courtyard-optimization-pass2-browser.csv): Chrome/Three.js r187, **309   samples per aspect**. Pass 2 peaked at **307 desktop** (1280×768, f1169) and **190 portrait** (390×844, f1157), versus **591 / 335** for Pass 1. Pass 2 was under the soft targets on **249/309 desktop** and **292/309 portrait** samples. These were desktop-browser results, not phone FPS.
- The Full effects pipeline was exercised in desktop Chrome emulation at native DPR. At the fixed Pass 2 portrait hotspot f1157, it submitted **194 draws vs. 190 geometry-only**. The separate, one-time static shadow build is not part of steady-state frames. This fixed-frame result is not a ceiling for the physical phone.
- Verified private Pass 2 GLB: **9,700,780 bytes** (SHA-256 `54f6f17da7ea6bb121b2f37bff723142fe869b884caa1071cf46d5597d9f1044`), including **5,974,544 bytes** of uncompressed geometry and **3,353,801 bytes** of embedded PNGs. Full effects requests **2,823,754 bytes** for the two portraits. That is **12,524,534 bytes (~12.5 MB)** for the model and portraits alone, equivalent to **~12.4 seconds** of ideal transfer at the stated 8.1 Mbps before other requests, latency, decode and shader setup.

## Production follow-up

- **Add lazy loading in the real portfolio**, not to the reference benchmark. Load the opening UI and the assets needed for the first usable hero first. Defer the alternate portrait and nonessential effects, then prefetch later stops before the visitor reaches them. Keep the optional gallery off the entry critical path. Benchmark compression only if the measured startup experience still misses the design goal; compression is not a current blocker.
- On the Nothing Phone (1), compare the same **Pass 2** route in **Full effects at native DPR**, **Cel + sun at native DPR**, and **Full effects at a 1.5 DPR cap** if pacing needs work. Run one warm-up and two measured 40-second sweeps at matched orientation and refresh settings. Capture JSON. Keep network throttling off for rendering tests.
- On the implemented site, measure cold-start **time to first usable hero** and **full-load time** independently under the same Fast 4G preset. Keep cache off for the cold comparison, record transfer sizes and the Network waterfall, and retest with optional assets deferred. Capture Slow 4G separately if the production audience or observed results justify it.
