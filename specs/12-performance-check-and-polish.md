# Spec 12 — Performance Check & Polish

Check the integrated portfolio against Specs 01–11 and measure the finished Courtyard against the [Performance SLO](../performance-slo.md). Fix reproducible defects, tune measured bottlenecks, and report what remains. The SLO targets are soft objectives. A missed objective calls for evidence and a follow-up, not an automatic release failure.

## 1. Measure the visitor build

Test the production build on both SLO reference tiers using the shipped presets, staged loading, and normal effects. Start with the dev flag off and no session overrides. Record the revision, device, browser, viewport, effective FoV and DPR, drawing-buffer size, refresh rate, and network/cache conditions. Use the physical Nothing Phone (1) for mobile results; keep emulation results separate.

| Check | Capture |
| --- | --- |
| **Cold startup** | Disable the browser cache and use the SLO network conditions. Start on plain `/` and measure from navigation until the initials transition clears and the kiosk, natural portrait, and travel controls are usable. Swipe immediately: both portrait effects must respond on the first gesture without another fetch or setup wait. Save the request waterfall and transfer sizes. |
| **Full main-journey load** | Follow the same documented itinerary at a repeatable pace within the normal scroll caps on both tiers. Record when all declared main-journey groups are ready and where travel held for scenery. Keep this measure separate from first usable hero, direct section entry, and optional detail loads. Exclude `/gallery`. |
| **Motion** | Use real input along the route, including ordinary scroll, section transitions, and both approaches to Contact. Capture average rendered FPS, p95/p99 frame intervals, intervals over 50 ms, and the stops or path positions where spikes occur. Measure a warm, ready run for pacing and report staged-loading hitches separately. Exclude hidden-tab intervals and deliberate suspension in full-screen views from pacing statistics; measure the return handoff separately so it cannot hide a hitch. |

Use the browser's network and performance captures for the public-view checks. In a separate dev-enabled run of the same revision with matching presets, use the [render benchmark and counters](01-base.md#4-performance-dashboard) and the [load benchmark and JSON export](02-lazy-loading.md#4-dev-loading-controls-and-dashboard) to isolate costs. Report geometry-only draws and total draws across active passes separately. Label unavailable measurements as unavailable, and keep diagnostic overrides, render-only results, and fixture results separate from the visitor runs. The [earlier performance checks](../performance-slo.md#performance-checks) are reference evidence, not final site measurements.

## 2. Walk the implementation specs

Use the verification sections of Specs 01–11 as the checklist. Record each contract as verified, a reproducible issue, or pending with a reason. Run this sweep in desktop and portrait, with the input and browser controls the interaction actually uses.

- **Base, loading, and shared UI (01–03):** Check scroll caps, pull-ins and reversals; direct section entry and failed-load recovery; the correct public or crawler response; loader readiness, shared UI, and the résumé panel. Check the visitor build for debug controls, shortcuts, or tooling requests. Verify hidden-tab and context-loss recovery without a camera jump or stale input.
- **Kiosk through Experience (04–08):** Check the first swipe, mobile text handoff and lock, Philosophy arrival, both project selections and write-ups, the projected menu, and both Experience dossiers. Check in-world screen UI readability and alignment separately from in-site UI layout. Verify that flat views suspend Courtyard rendering and that one real Browser Back restores the right pose and selection.
- **A Life Beyond (09):** Exercise both scroll directions and the eye wipe. Verify the two-step photo Back contract with real browser controls after scroll-only entry. Check reduced motion on the camera movement and photo flash without disabling the other effects.
- **Contact and Crossroads (10):** Check the stop at the crossroads, both choices, and the continuous confirmed Contact bypass without intermediate UI or effects. Verify cancel, return via upward scroll, and the footer at the booth. Confirm there are no gallery requests before committed entry.
- **Art Gallery (11):** Verify the separate loader, opening and return once the exhibition spec is expanded and implemented. Until then, record exhibition checks as pending and report only the handoff behavior that can actually be tested. Do not count the scaffold as a completed gallery or add those measurements to the Courtyard SLO.

Inspect the known east-branch/lookout deck overlap from the actual visitor path on both tiers. If visible, capture its location and framing for a separate fix.

## 3. Polish and report

Reproduce a problem before changing code. For startup, use the waterfall and readiness marks to distinguish transfer, preparation, and time spent in the loader. For motion, use the rail location and existing render controls to isolate the cost of scene draws, render resolution, and individual passes. Change one variable at a time, repeat under matching conditions, and compare the resulting image and interaction as well as the numbers. Browser frame intervals are not GPU pass timings.

Prefer browser-side fixes that keep the intended experience: remove duplicate work, prepare assets before they are needed, stop inactive effects, or tune the existing presets where the comparison supports it. Revisit baked sun shadows only if measured lighting cost warrants it. If an improvement would visibly change a signature effect, framing, or interaction, show the trade-off to Aish before adopting it. Do not weaken kiosk readiness, put the gallery on the main-route critical path, or alter Back behavior to improve a metric.

Record the finished-site comparison in `profiling/performance-check-4.md` with links to the run evidence. Include the two-tier SLO comparison, the spec verification results, and before/after evidence for changes kept. List open functional defects separately from soft performance gaps; for each, give the affected tier or browser, how to reproduce it, and what remains. Put repeatable, stack-specific optimization findings in the [agent performance guide](../performance-guide.md), keeping objective values in the SLO. Hand the report and unresolved items to Spec 13 for the final test and deployment sweep.
