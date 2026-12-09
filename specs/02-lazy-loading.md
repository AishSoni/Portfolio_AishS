# Spec 02 — Lazy Loading

Change the [Base](01-base.md) from loading the entire Courtyard up front to loading what visitors need next. Keep the eager mode for comparison, add loading controls to the existing performance dashboard, and give load times their own dev dashboard. Set up Sanity as the source of photos and videos.

The [Performance SLO](../performance-slo.md) owns the soft targets and test conditions. The [performance guide](../performance-guide.md) records the planned loading approach. The browser benchmark results in [Performance Check 3](../profiling/performance-check-3.md) are reference data, not measurements of the finished site.

## 1. Loading and readiness

Maintain a list of the asset groups needed at entry and along the rail. Track transfer, decode or parse, renderer preparation, and readiness separately. Share in-flight fetch and decode or parse work across consumers, and keep successful loads available for the rest of the Courtyard visit so reversing direction does not refetch scenery.

The load coordinator schedules work; the renderer prepares the required textures and shaders for the active passes and reports when they are usable. A group is ready when its required scenery can be drawn and its required controls and interactions can be used without waiting for more loading or setup. Prepare later groups in bounded batches so prefetch does not cause a large upload or shader setup hitch during travel.

| When | What to load |
| --- | --- |
| **Plain `/`** | The kiosk and its surroundings, enough shared scenery to begin moving toward Philosophy, the rail and journey controls, and both kiosk portraits. Start the next reachable group early enough for travel at the normal scroll cap. |
| **Direct section hash** | The target pose and everything required to render and use that stop, including the scenery visible around it. Wait for the destination's first rendered view and required controls, without gating on unrelated kiosk assets. Enter directly at the stop without travelling there from the kiosk or opening a write-up. Spec 03 owns URL and history behavior. |
| **Travel** | Prioritize the next reachable stretch in the direction of travel. Use coverage along the camera path, including the stretches between stops, to decide which assets must be visible. A change of direction reuses completed and in-flight work. |
| **Contact** | Load Contact assets before the Contact approach. The later navbar bypass still traverses the remaining rail; it needs scenery for the stretches it passes through without activating intermediate interactions or revealing their in-site UI. Spec 10 owns that travel behavior. |
| **Gallery** | `/` loads the physical door and assets for its main-route interaction only. No `/gallery` asset requests, media queries, or route prefetch on approach or at the crossroads. Start gallery loading only after explicit entry, on `/gallery`, behind its own loader. |

### Resolve the entry before loading

The server does not receive `#section`. Before scheduling staged startup, the browser uses Spec 03's shared hash mapping to resolve the stable stop ID and passes that destination to the load coordinator. An absent or unknown hash selects the kiosk. The coordinator selects its entry group, starts its scene requests, and requests any required published media references for that group from the app server in parallel. A direct entry that does not need the kiosk must not query or fetch its portraits or initialize the swipe.

Retry keeps the selected entry and URL. Start a fresh attempt for failed work and reuse successful loads and matching work already in flight.

### First usable hero

The start of the journey needs three signals: the opening scene has rendered, camera controls are ready, and the kiosk can run the **full swipe on the first gesture**. The last signal requires both portraits to be decoded and available to the renderer, with the effect initialized before reveal. Do not defer the alternate portrait or initialize the effect on the first swipe.

Base provides the temporary loading status. Spec 03 supplies the initials loader and its completion signal; Spec 04 supplies real kiosk effect readiness. Wire these separately from asset download progress. Until those specs land, report the available setup milestones but leave **first usable hero** unreported rather than substituting the Base startup time. In production, the timer ends only after the initials transition clears and the hero meets the SLO readiness definition.

For a later group that falls behind, keep the camera within ready scenery rather than revealing missing geometry or starting a second full-screen loader. Allow backward travel through loaded scenery, and release the forward hold when the required assets are ready. Report required load failures and keep failed groups unready and retryable. On `/`, send entry group failures to the [startup failsafe](03-basic-site-ui.md#3-standalone-loading-screens). Optional media does not block group readiness.

### Scene packaging

Start with the installed [Courtyard bundle](../public/assets/stairwell/README.md). Treat the existing model files as the actual units of transfer: do not report a partly visible `courtyard.glb` as a partly downloaded asset.

Keep the intact foreground as the default starting point. If it prevents meaningful startup savings, compare it with **one coarse split**: opening plus shared scenery, then later detail. Check visibility throughout each affected segment on desktop and portrait before accepting a split. Preserve scene coordinates, bindings, and baked material data. This spec does not require new Blender work, fine-grained splitting, or a compression migration.

## 2. Sanity media setup

- Set up a Sanity project and dataset, a Studio configuration, and a minimal media schema in a separate `studio/` folder. Do not add a Studio route to the portfolio. Hosting and deployment are covered in Spec 13.
- Use Sanity for all photos and videos, including both kiosk portraits. Model an explicit natural/solarpunk portrait pair so a missing asset can be detected before startup. Preserve the alignment and transparency both images need for the same silhouette. Other media can use stable references; their placement and editorial text remain in the applicable section spec or Velite/MDX.
- Serve published media references from the app server by a validated asset-group ID. For kiosk entry, return both portrait URLs together. Read published documents only and keep any credentials server-side. The browser requests references from the app, not from the CMS; the renderer receives usable asset references and has no dependency on the CMS client.
- Fetch later images and videos only when their group needs them. Fetch neither gallery media references nor gallery files from `/`. Scene geometry, baked textures, and environment data continue to come from the shipped bundle. The bundled kiosk images can serve as reference fixtures for development; published kiosk media comes from Sanity.

## 3. File structure

Extend the Base layout without coupling loading to the rail controller or render passes.

```text
src/
  server/
    sanity/                        # client configuration and published media queries
  features/
    courtyard/
      scene/                       # existing model and environment loaders
      loading/
        asset-groups.ts             # required groups and their rail coverage
        loading-presets.ts          # default strategy and prefetch setting
        load-coordinator.ts         # prioritization, shared requests, and readiness
      dev/
        PerformanceDashboard.tsx   # existing panel; add loading settings
        LoadTimeDashboard.tsx      # separate load-time panel
        benchmark.ts               # existing runner; add a Load benchmark mode
        load-benchmark.ts          # fresh-navigation setup and load run completion
        load-metrics.ts            # browser timing, readiness marks, and run reports
studio/                            # Sanity Studio and media schemas
```

The load coordinator decides what to fetch and exposes readiness. The rail controller consumes readiness and remains the only code that moves the camera. The in-site loader consumes readiness and progress; the dev dashboards observe the same events. Keep detailed measurements and controls behind the Base dev flag. Production still uses the same readiness rules.

## 4. Dev loading controls and dashboard

In the **performance dashboard**, add:

- **Loading strategy:** `Staged` (the intended production mode) or `Eager main world` (the Base comparison, still excluding the gallery).
- **Next-stretch prefetch:** on/off in staged mode. Off waits until the next group is needed; it does not disable readiness checks.

Apply dev settings before the startup requests for a fresh navigation so an eager/staged comparison can start cold. Keep overrides local to the dev session.

### Load benchmark

Extend Base's **Run benchmark** action with a **Load** mode alongside the existing render-only mode. Arm the next navigation with the selected loading strategy and prefetch setting, then load a fresh document at `/` or the section hash under test. Changing only the fragment within the current document is not a startup run. Carry the run ID and settings across that navigation so capture includes startup. Keep the normal loader, renderer, and readiness rules in effect.

- **Entry run:** Measure from navigation start to the first usable hero or the requested section's ready view. Before Specs 03 and 04 supply their signals, report only completed milestones and flag first usable hero as unavailable.
- **Full main-journey run:** Capture the same startup milestones, then follow a repeatable itinerary through the declared main-journey groups at a fixed scroll pace within the normal cap. Use normal loading priorities and readiness holds. No eager warm-up for staged runs, no gallery entry, and no opening optional detail views. If required groups or the Contact path are not implemented yet, report which portions ran and leave full main-journey load pending. The result includes the itinerary and any time spent waiting for scenery; it is comparable only across matching itineraries.
- **Comparison:** For a cold SLO run, disable the browser cache before navigation and use the device and network conditions defined in the SLO. The benchmark does not claim a reload is cold or apply a throttle itself. Record cache and network conditions with the result; label unverified conditions as such. Keep warm runs separate. Allow eager/staged and prefetch on/off comparisons without changing the render preset or itinerary.

### Load instrumentation

Use one navigation-relative clock for browser events. Collect browser Navigation Timing and buffered Resource Timing entries so requests that start before the client shell mounts appear in the report. Add explicit User Timing marks or equivalent timestamped events at the points that own the work.

| Capture point | Events and measurements |
| --- | --- |
| **Navigation and shell** | Navigation start, document first byte and response end, and client runtime start. Record Sanity lookup duration separately from browser requests when the lookup runs on the server. |
| **Requests** | For each available request, record its group, start, first byte, end, and transfer and payload sizes. Include the document, scripts, fonts, model and environment files, and Sanity media. Keep shared requests as one waterfall entry even if multiple groups use them. For cross-origin resources with hidden timing or size fields, report those fields as unavailable; zero bytes alone does not establish a cache hit. |
| **Asset preparation** | Time model parsing and image decode separately from transfer where observable. Mark renderer preparation and first rendered use separately from decode; use the renderer's real readiness signals for texture and shader setup. Label unobservable work as unavailable and do not present CPU-side preparation time as GPU execution time. |
| **Entry readiness** | Mark opening scene ready, first rendered opening view, each portrait ready, full swipe ready, journey controls enabled, and in-site loader cleared. Emit first usable hero only when those conditions are met and the visitor can see the readable kiosk and natural portrait on its in-world display. Emit a separate ready-view mark for a direct section entry. |
| **Travel and completion** | Record group requested/ready/failed, retries, and the start and end of any readiness hold with its position along the path. Emit full main-journey load only when all declared groups are ready. Flag a hidden tab or a settings change during capture as an interruption; distinguish interrupted and failed runs from completed ones. |

Keep capture independent of dashboard mounts. Record timestamps where each milestone is owned: the renderer for the in-world kiosk display, the journey controls for input readiness, and the in-site loader for its exit. Do not add blocking GPU waits or extra fetches. Use elapsed wall time between milestone marks; overlapping request and preparation durations are diagnostic and must not be summed as total load time.

### Load-time dashboard

In the **separate load-time dashboard**, show:

| Readout | Definition |
| --- | --- |
| **Entry timeline** | Time from navigation start to opening assets ready, first rendered opening view, kiosk effects and controls ready, loader cleared, and first usable hero. For a direct section entry, report time to that stop's ready view separately. |
| **Group timing** | Record when a group is requested, download/decode and renderer preparation milestones where observable, and when it becomes usable. Include failures, retries, and holds for missing assets. |
| **Requests and transfer** | Resource waterfall and transfer sizes for the opening and subsequent groups, including Sanity requests. Distinguish cached responses from unavailable timing or byte data rather than treating missing data as zero. |
| **Full main-journey load** | Time from navigation start until all declared main-journey groups are ready. If some groups have not been requested, show the measure as pending and list what remains. Report assets fetched only when a visitor opens a detail view separately. Exclude `/gallery`. |
| **Comparison context** | Loading strategy, prefetch setting, entry destination, and whether the run is cold or warm. Record the device and network conditions alongside the result when comparing against the SLO. |

Provide a downloadable JSON report with the run conditions, milestone times, waterfall, group holds, and completion status. Keep it local to the dev session; omit credentials and sensitive URL parameters. Keep render-only results distinct from load results. Do not treat the first frame, a progress bar reaching 100%, or the duration of an eager fixture as first usable hero.

## 5. Verification

- **Unit:** Use three tiny fake groups for opening, next stretch, and gallery. Verify that competing requests for the next stretch share one load, and that none of the main-route entry or prefetch paths schedule the gallery group. With synthetic timestamps, check that a missing readiness signal leaves the associated result pending and overlapping work is not double-counted. Use no real network or clock timing assertions.
- **Browser:** Run cold eager and staged benchmarks with matching conditions. Check that the settings survive startup, the early document and asset requests appear in the exported waterfall, and `/gallery` stays out of it even at the crossroads. Compare the waterfall with the browser's network panel. In staged mode, open a direct section hash that does not need the kiosk and verify that the stop renders and its controls work without querying or fetching the portraits or starting the swipe effect. Report only that stop's entry time, without an ascent or a hero result.
- **Travel:** Move forward at the normal cap and reverse mid-segment in desktop and portrait. Check for missing visible scenery, avoidable holds, repeat requests, and hitches. Load a later scenery group after the opening has rendered; verify that its geometry appears on the first frame where it is needed, through the screen-space cel effect with baked AO intact. Exercise a delayed and a failed required group to verify that waiting and retry behave as specified without a second full-screen loader.
- **Readiness:** Once Specs 03 and 04 land, confirm the first swipe works immediately after the initials transition on both SLO tiers. Check both portrait inputs come from published Sanity media and the load dashboard reports first usable hero independently of full main-journey load. Carry the final production comparison to Spec 12.
