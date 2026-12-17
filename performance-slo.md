# The Courtyard — Performance SLO

These are soft production objectives. Benchmark results are comparison baselines; there is no hard launch gate or production percentile requirement.

## Reference tiers

| Tier | Test conditions | Cold load to first usable hero | Motion |
|---|---|---|---|
| Desktop | Aish's PC on fast internet | 8–10 s aim; 15 s soft upper tolerance | 60 fps aim |
| Mobile | Nothing Phone (1) on the unthrottled home network (~80–100 Mbps) | 20 s soft target | 60 fps aim |

Faster startup is welcome on both tiers.

Chrome Fast 4G (8.1 Mbps down, 1.35 Mbps up, 165 ms latency) is a separate stress test. Record its results separately from the mobile SLO.

## Startup readiness

Measure from cold navigation with the browser cache disabled. The timer ends when the in-site initials loader has cleared, the kiosk and the natural portrait on its in-world screen are visible and readable, and the visitor can begin moving along the route. At that point, the **full kiosk swipe effect must work on the first gesture**, including both the iridescent wake and the alternate-portrait mosaic. Both portraits and the effect must be ready before the hero is revealed; the first swipe must not wait for them to load.

Measure the production build on both reference tiers. Record the request waterfall and transfer sizes alongside the time to first usable hero. Record full main-journey load separately; the gallery route is outside that measurement.

## Motion and diagnostic guardrails

- Measure the real scroll journey, including transitions, and use the actual portrait framing and effects on mobile. Record average FPS, p95 and p99 browser frame intervals, intervals over 50 ms, peak draw calls, and the stops or positions along the path where spikes occur. At 60 Hz, aim for p95 near 16.7 ms and rare intervals over 50 ms. Browser frame intervals do not measure GPU execution time.
- Use fewer than 200 desktop and 150 portrait draw calls per rendered frame as soft diagnostic goals. Report geometry-only draws for comparison with the existing sweeps and total draws across active passes for the real site.

## Performance checks

1. [Pre-ivy geometry baseline](profiling/performance-check-1.md)
2. [Detail Pass geometry and batching scout](profiling/performance-check-2.md)
3. [Phone and full-effects benchmark](profiling/performance-check-3.md)
