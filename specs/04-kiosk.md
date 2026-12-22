# Spec 04 — Section 1: Kiosk

Replace Base's standby display with the kiosk's interactive in-world screen UI. Wire the portrait effect into the existing renderer, connect the physical buttons, knob, and indicator lights, and make the full swipe available before the in-site monogram loader clears. On mobile, open with the introduction in the in-site UI around the kiosk, then hand the copy off to the in-world screen UI on tap. Use [the hero design](../design.md#92-hero-section) for visual direction and [the Performance SLO](../performance-slo.md#startup-readiness) for first usable hero.

## 1. Display and scene bindings

- Use the kiosk stop and existing camera rail from [Spec 01](01-base.md#2-rail-and-scroll). Bind the screen through [`KIOSK_SCREEN_UV`](../public/assets/stairwell/camera/bindings.json) to `KIOSK_SCREEN_UV.001`. Keep the 0–1 display UVs and physical housing; replace the standby graphics with the in-world screen UI. The planter, ivy, bezel, and other dressing are not hit targets.
- Follow the [UI palettes](../design.md#46-ui-palettes): the greeting around the kiosk uses in-site tokens; the same copy on the glass uses in-world tokens. Apply the in-world palette to display graphics and UI effects. The portraits and physical lens materials retain their own colours.
- The dual-zone portrait effect is the working interaction. The in-world screen UI remains open to redesign, including layout, portrait placement, typography, and copy. Keep the natural portrait readable and pass its bounds into the effect so the display can be redesigned without rewriting the wake or mosaic. Take approved editable copy from Velite/MDX per [Spec 03](03-basic-site-ui.md#7-velite-and-mdx). Both aligned, transparent portrait inputs come from the same published Sanity pair per [Spec 02](02-lazy-loading.md#2-sanity-media-setup). Preserve the portrait aspect ratio and use its subject alpha for the effect boundary.
- Use `experiments/kiosk/lib/screen-shader.ts` and `trail-fbo.ts` as effect references and `experiments/mobile-bench/kiosk.mjs` as a reference for binding the effect to the shipped screen. Production owns its own implementation. The experiment's copy, layout, housing, telemetry, settings, and scripted swipe controls are demo-only.

### Mobile framing and text handoff

Use **9:16 as the single mobile composition reference**, starting from the Blender portrait shot. Render into the actual browser viewport. Keep the kiosk glass landscape and use the same journey rail as desktop. Do not force a 9:16 canvas or add phone-specific crops. At the opening pose, keep the glass and physical controls clear; cropping the outer housing is acceptable.

| View | Composition and interaction |
| --- | --- |
| **Desktop** | The in-world screen UI can hold the introduction and portrait together. Its final layout is open. |
| **Mobile opening** | Show the in-site greeting above the terminal and a short introduction below the control strip in `KioskSection.tsx`. Keep both clear of the glass and controls. The portrait and full swipe are already active on the glass. The visitor can read the intro and continue along the rail without tapping. |
| **Mobile close-up** | A tap on the glass directly starts the camera push-in. Do not add a “Look closer” cue or separate entry button. As the camera moves, clear the in-site introduction and bring the copy into the in-world screen UI, composed for the landscape glass. Keep the portrait effect live on that same display. |

Keep the close-up within the kiosk stop. The rail controller owns the push-in and return; `KioskSection.tsx` follows the transition state and does not write the camera pose. Do not change the route, hash, or browser history. Unlocked journey scroll can leave the close-up: return to the kiosk's rail pose and continue with normal capped travel, without a second tap. With reduced motion, switch framing without the camera sweep and keep the text handoff and swipe effect.

## 2. Swipe and screen rendering

1. **Sample the real display.** Raycast against the visible screen using the active camera, respect nearer scene hits, and convert hits to the display texture's UV convention. Mouse movement across the glass drives the effect without a click. On mobile, distinguish the tap from the drag: a tap that starts and ends on the glass in the opening view starts the close-up; a drag starting on the glass drives the wake and must never trigger the zoom on release. Give the gesture one owner until it ends or is canceled. A drag starting off the glass and controls belongs to rail input when unlocked; it cannot become a portrait swipe halfway through.
2. **Build one wake.** Deposit between consecutive valid UV samples, using elapsed time and distance in screen space to estimate speed. Slow movement leaves a tight wake; faster swipes reach farther. Reset the sample pair on entry, exit, or cancellation so a new stroke cannot connect across unrelated positions. Use a small ping-pong render target storing intensity, local velocity, and age. Advect, diffuse, and decay the wake with elapsed time so its lifetime does not depend on the FPS cap. Start with the study's trail settings and tune against the installed screen.
3. **Split by silhouette.** Outside the subject, use the wake to drive thin-film iridescence and the coloured scanline lift. Inside the subject, use the same wake to reveal the alternate portrait as a mosaic: fresh impact, directional cell drift, then staggered shrinking and evaporation back to the selected portrait. The natural portrait is selected initially. Keep the face readable at impact and keep the sheen off the figure. Preserve the fine scanlines, subtle glass reflection, corner falloff, and monochrome scanline lift on the subject. This is the kiosk's own display treatment, separate from any flat-page transition filter.
4. **Render through Base.** Update the trail and display through the existing frame scheduler before the world samples the screen texture. The benchmark's offscreen display pass is the starting pattern for both the simple and cel paths. Keep the display readable in both and avoid applying its treatment twice. Use the same renderer and context, restore render state after offscreen passes, and verify the chosen trail target format works on both SLO tiers rather than relying on WebGL initialization alone.

Leave the idle display drawn and skip the trail pass once the wake has cleared. Refresh the display only when an effect, setting, or displayed content needs it. Stop kiosk-only work when its display or controls are no longer in use, and reset stale input when another input owner takes over, the document is hidden, or GPU resources are rebuilt. Retain ready assets for backtracking; reinitialize cleared GPU state through [Base's context recovery](01-base.md#webgl-context-loss). Reduced motion still applies to the camera as defined in Base; it does not turn off the kiosk effect.

### Implemented display and scene effects

The current build adds a procedural scene layer around the kiosk. It is runtime code only: the shipped GLBs, bindings, and manifest are unchanged.

- **Shared world effects.** `scene/world-fx.ts` owns one uniform set for time, wind, sun projection, screen frame, pointer and tuning. `prepareSurface` shares that set across live and baked foreground materials. Screen spill, dapple, foliage tips and sway cost shader math only, with no extra materials, lights or draws.
- **Boot sequence.** `rendering/kiosk-boot.ts` is one deterministic timeline. On the first arrival at the kiosk it drives line expansion, flash, phosphor decay, static resolving into the portrait, the three lens glows, the copy wipe and the screen spill power. The lenses hand back to their idle sequence when it completes. Normal motion completes in 2.44 s; reduced motion skips flash and static and completes in 0.80 s. The timeline starts after `warm()` has drawn the initial natural portrait and is not part of kiosk readiness. Later visits and context recovery skip straight to the lit state.
- **Screen spill.** Lit colour receives a smooth, front-facing falloff from the measured screen rectangle (`measureScreenFrame`). Colour follows the in-world interaction primary token and the current display glow; it is added as emission so it is not cel-banded.
- **Glass sheen.** `scene/kiosk-glass.ts` adds one transparent quad sharing the screen geometry and UVs, offset along the screen normal and excluded from kiosk raycasts. It supplies the diagonal highlight band, dark edge, faint sky gradient and a view/pointer offset. The display shader keeps only its lighter scanline reflection.
- **Scanline tuning.** `scanlineIntensity` scales the display's scanline shading, wake lift and glow (0 removes them; 1 is the neutral look) and `scanlineDensity` scales the vertical line count (1 is the neutral 54-line raster). Both live under World effects, read from the display pass without rebuilding its materials, and redraw the idle display when changed.
- **Dappled light.** Two scrolling noise layers projected along the sun direction form `fxDappleMask`. It fades with distance from the kiosk and deepens indirect fill while adding a small warm tint on the shadow side of foreground surfaces.
- **Foliage.** Pergola ivy and lollipop leaves, kiosk flank ivy, and sakura blossom cards are tagged by material name. Per-vertex `aFxSway` weights are derived at load from height and spread (upward-growing vines and blossoms, hanging pergola colonies). The vertex shader sways them with the shared wind; the fragment shader darkens bases and warms tips. Vertex colours and the GLBs are unchanged; bark and stems do not sway.
- **Petals.** One instanced draw of 44 procedural petals drifts around the kiosk using deterministic seeds and vertex-shader motion from the shared FX clock.
- **Not in the current display shader.** Portrait grading, halo, breathing and screen-fill overlays are not implemented. The original dual-zone wake, mosaic, scanline and presentation remain.

All tuning lives under the graphics preset's top-level `attributes`; see [Spec 01](01-base.md#3-renderer-and-settings) and the dev dashboard's World effects panel.

## 3. Physical controls and in-site UI

Bind the controls below to independent nodes in `courtyard.glb`. Use the export's animation roles, exact names, and child hierarchies; check the exported pivots and local axes before applying motion. Store rest transforms once and apply offsets from those transforms so repeated presses or turns do not accumulate drift.

| Target | Exported nodes | Behavior |
| --- | --- | --- |
| **Push buttons** | `Kiosk / rubberised key top.003 - Animatable` through `.005 - Animatable` | Animate each key along its press axis and return it to rest. The left key swaps the displayed and hover-revealed portraits with the existing mosaic tiles, keeping the selection until the next swap or page reload. The centre key disrupts the CRT scanlines and makes the three indicator lenses blink irregularly for about 2.5 seconds. The scanlines return to the dial's current setting and the lenses resume their idle sequence. The text and portrait stay in place. The right key sends one expanding circular wave of the hover effect from the bottom-left corner across the whole display. Repressing left reverses the swap; repressing centre or right restarts its effect. The buttons do not navigate. |
| **Selector knob** | `Kiosk / selector witness mark.001 - Animatable`, with its knob face and rim children | Turn about the existing pivot and map the bounded rotation to CRT vertical hold. The scanlines lag behind and settle toward the dial's setting. Clamp input, visible rotation, and the parameter together at both ends. The default and limits are open for tuning. |
| **Indicator lights** | `Kiosk / indicator lens.003`, `.004`, `.005` | Animate a randomized sequence of local glows on the existing lenses. Scope emissive changes to those lenses so shared materials do not animate other parts of the portfolio. Drive the sequence from the existing frame clock without spawning scene lights or a second loop. During the first-arrival boot the boot timeline owns the lens powers; the idle sequence takes over once it settles. |

Use the shared selection-hover cursor from [Spec 03](03-basic-site-ui.md#6-object-dialogue-and-cursors) for the active in-world targets, including its press burst wherever the glove cursor is active. The push buttons are activated only by clicking or tapping the physical controls in the scene; they have no keyboard equivalents. The knob supports mouse and touch adjustment and has a named keyboard-operable equivalent in the in-site section UI. A knob drag cannot stamp a wake or scroll the rail. Clear held or hovered targets and cancel transient button effects when leaving the kiosk or handing input to the loader, navbar, or an overlay. Each lens blinks on its own random timing during the centre-button disturbance. With reduced motion, keep the portrait swap, use stationary screen effects for the disruption and sweep, use slower, softer blinks on all three lenses, and apply the dial's setting immediately.

`KioskSection.tsx` owns the kiosk's in-site UI: the greeting, intro, mobile scroll lock, and keyboard access to the dial. Keep in-world screen composition, scene binding, pointer sampling, control animation, and the optical effect outside the component. Reuse the shared navbar.

### Mobile scroll lock

Show a small **lock icon in the lower-right corner** in both mobile views. Start unlocked. Give it a comfortable tap area and clearly distinguish the locked and unlocked states, including an accessible label. Tapping the icon toggles rail scroll only; it does not zoom, disable the glass or physical controls, or add a history step. Zoom does not toggle the lock.

While locked, discard rail scroll input and cancel any pending scroll motion. Unlocking restores normal scrolling from the next gesture. The lock is local to the kiosk stop: clear it if explicit navigation leaves the kiosk, and start unlocked on the next visit. Keep the shared Contact shortcut and other site controls available.

## 4. Readiness and file boundaries

Report **full kiosk swipe ready** to Spec 02 after both portraits have been decoded and prepared for rendering, the wake targets and display shader have been exercised, and the real screen and input handlers are bound. Draw the initial natural portrait before reporting the display ready. Keep this signal separate from opening-scene readiness, route controls, and loader completion; [Spec 03](03-basic-site-ui.md#3-standalone-loading-screens) clears the loader after the required signals. No portrait fetch, first-use shader setup, or target allocation should be deferred to the first swipe. The first-arrival boot is presentation after readiness: it starts after `warm()` has drawn the initial natural portrait and does not delay the swipe-ready signal.

An entry that does not need the kiosk does not wait for its readiness or initialize the effect during startup. Prepare it when the load coordinator schedules the relevant stretch. Keep failure and Retry in the existing load coordinator and startup failsafe; a failed or missing portrait must not count as ready. Report the real milestones to Spec 02's load dashboard rather than adding another dashboard.

```text
src/features/portfolio/
  sections/KioskSection.tsx            # intro, text handoff, scroll lock, and keyboard access
  scene/kiosk-bindings.ts               # screen, buttons, knob, and lenses
  scene/world-fx.ts                     # shared world FX uniforms, screen frame, foliage weights
  scene/kiosk-glass.ts                  # glass sheen overlay sharing the screen mesh
  scene/air-petals.ts                   # instanced drifting petals
  sections/kiosk/kiosk-interaction.ts   # hit routing, gestures, and control animation
  rendering/kiosk-boot.ts               # deterministic first-arrival power-up timeline
  rendering/passes/kiosk-display.ts     # trail and display updates in the frame pipeline
  rendering/shaders/kiosk-display.ts    # display and trail material bindings
  rendering/glsl/                       # kiosk display, trail, glass, petal, and world FX shader sources
  rendering/webgl/kiosk-targets.ts      # target creation, reset, and disposal
```

Keep pointer history, glow timing, and GPU resources with their runtime owners. Share readiness and any site-visible response through existing app boundaries; do not put per-frame inputs or uniforms into the shared store.

## 5. Verify before completing Spec 04

1. Cold-load `/` on desktop and the Nothing Phone (1). Swipe immediately after the monogram handoff clears the loader. Verify the natural portrait is readable, the full two-zone effect responds on the first mouse or touch gesture, and no first-swipe fetch or GPU setup appears. Check both published portraits and the real readiness milestones in Spec 02's load dashboard. Open a staged direct entry that does not need the kiosk and verify the effect and its inputs do not initialize at startup.
2. Compare slow and fast passes across the silhouette. Check wake reach, clean separation between zones, readable mosaic impact, drift and evaporation, and scanlines at the desktop and portrait viewing angles. Move or resize the portrait in a test layout and verify both effect zones follow its silhouette. Repeat at different FPS caps to check the wake lifetime. Confirm there is no trail pass once settled and the screen remains visible in both render paths.
3. Click and tap each physical button and verify independent press and return animations. Swap through the mosaic in both directions and check that hover reveals the other portrait in both states. Verify the scanline disruption and independent random blinking on all three indicators run together for about 2.5 seconds, then check that the scanlines settle back to the dial setting and the lenses return to idle. Check that the circular wave reaches all four corners once in both render paths. With reduced motion, verify the screen effects stay stationary and all three indicators still blink. Confirm there are no keyboard equivalents for the buttons, and turn the knob both ways with pointer and keyboard input to verify its bounds and scanline response. Check that only the intended lenses glow, the selection cursor follows the real target, a glove click burst appears only on glove-target presses, and the controls do not trigger rail travel. Swipe outside the display to verify normal rail scroll still works.
4. Leave the stop and return, hand input to an overlay mid-gesture, and exercise context restoration at the kiosk. Verify there is no stale stroke, stuck control, or duplicate animation, and that the restored screen and swipe are usable when world input resumes.
5. At the 9:16 reference, read the mobile in-site greeting and intro without touching the glass. Verify the text leaves the control strip clear. Tap the glass and check that the camera moves in and the copy hands off to the in-world screen UI with no extra cue or history step. Swipe instead and confirm it does not zoom. Confirm reduced motion skips the sweep without skipping the handoff.
6. Toggle the lock in both mobile views. Check that swipes and physical controls still work while locked, rail input is discarded, and a new unlocked scroll leaves the close-up and resumes the normal journey. Check that revisiting the kiosk starts unlocked.
7. Cold-load to the kiosk and check that the boot plays once on first arrival and settles into the natural portrait and copy, with the lenses handing over to their idle sequence. Revisit the stop and restore the context to confirm it skips straight to the lit state. With reduced motion, confirm no flash or static flicker and the shortened transition. In dev mode, verify each World effects slider changes the scene live, reset works, and Save writes the values under the active graphics preset's `attributes` while leaving the other preset unchanged.

**Open design decisions:** the final in-world screen UI and introduction, the close-up framing and timing of the text handoff, the knob's default and limits, and visual tuning on the real display. Keep the full production performance comparison in Spec 12.
