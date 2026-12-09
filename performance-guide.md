# Performance Guide

Implementation notes for coding agents. Use the [Performance SLO](performance-slo.md) for targets and measurement.

## Lazy loading — planned

- **Opening:** Load the kiosk, its surroundings, and enough scenery to start toward Philosophy. Clear the in-site loader only once journey controls are ready and the in-world kiosk screen has both portraits and the full swipe effect.
- **Courtyard:** Prefetch scenery and content for the next reachable stretch of the camera path based on distance and direction of travel. Keep loaded scenery available for backtracking. Compare the intact `courtyard.glb` with one coarse split (opening and shared scenery, then later detail) before splitting further.
- **Gallery:** The courtyard loads only the door and its interaction. Do not prefetch the gallery on approach; its separate route loads its own assets after the visitor enters, behind the in-site art-logo loader.
- **Verify:** Cold-load on both SLO tiers, swipe immediately, then scroll at the fastest allowed pace. Check time to usable hero and watch for pop-in, hitches, or a second loader.

When reviewing a cold load, it can be useful to note when the existing portfolio links become usable. Treat this as an observation rather than a target.
