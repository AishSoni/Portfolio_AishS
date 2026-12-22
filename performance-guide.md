# Performance Guide

Implementation notes for coding agents. Use the [Performance SLO](performance-slo.md) for targets and measurement.

## Lazy loading — planned

- **Opening:** Load the four installed GLBs, the environment, and the active baked-lighting batch. Clear the in-site loader only once the entry view and journey controls are ready. For the kiosk, also require both portraits and the full swipe effect.
- **Portfolio:** After reveal, start the remaining required main-route work in dependency order, independent of camera movement. Keep successful work available for backtracking. Hold inside ready scenery if necessary. Keep all four GLBs intact.
- **Gallery:** The portfolio loads only the door and its interaction. Do not prefetch the gallery on approach; its separate route loads its own assets after the visitor enters, behind the in-site art-logo loader.
- **Verify:** Cold-load on both SLO tiers, swipe immediately, then scroll at the fastest allowed pace. Check time to usable hero and watch for pop-in, hitches, or a second loader. Run Chrome Fast 4G separately as a stress test.

When reviewing a cold load, it can be useful to note when the existing portfolio links become usable. Treat this as an observation rather than a target.

## World effects — implemented

- `scene/world-fx.ts` owns one shared uniform set for time, wind, sun projection, screen frame, pointer and the scene FX settings. `prepareSurface` shares it across live and baked foreground materials. Screen spill, dapple, foliage tips and sway add shader work only — no extra materials, lights or draws.
- `scene/kiosk-glass.ts` and `scene/air-petals.ts` add one world draw each. Both are scene-root additions, outside the kiosk raycast roots, so the glass does not block screen input.
- Moving world effects use the FX clock. With reduced motion the clock freezes and a settled frame can skip idle redraws; without it, world FX keep animating, so the runtime redraws even when the rail and kiosk are still.
- Tune the cost per device under `attributes` in [the graphics presets](config/graphics-preset.json). Setting `screenSpill`, `dappleStrength`, `windStrength`, `glassStrength`, `glassHighlight`, `scanlineIntensity` or `petalAmount` to zero removes that effect's visual contribution without code changes. The dev dashboard's **World effects** panel writes the same fields.
