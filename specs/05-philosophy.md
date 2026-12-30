# Spec 05 — Philosophy

At the first stop beyond the kiosk, frame the central sakura as pink, softly glowing leaves fall from its canopy. A personal statement enters from the sides in the **in-site UI** over the live portfolio. Follow the composition and typography in [design.md §9.3](../design.md#93-philosophy).

Give the statement its colours from the [in-site UI palette](../design.md#46-ui-palettes). The leaves and their glow are part of the scene.

## 1. Stop and journey behavior

- Use the designated pose for `03 Philosophy` from [the camera path export](../public/assets/stairwell/camera/rail.json). Resolve it through the stable stop ID from [Base](01-base.md#2-rail-and-scroll).
- Play the reveal during normal travel between the Philosophy stop and the first-floor landing, whether or not the camera settles at the stop. Start the first phrase as scroll carries the camera forward from the stop, including after a direct section entry or dev shortcut `1`. Rail position determines every entrance, hold, and exit. Pausing holds the current frame; scrolling back retraces it, including when re-entering the passage from either end. Clear the reveal outside the passage.
- The statement is an overlay, not a stop the visitor must dismiss. Let capped scroll continue in either direction while it animates or is held on screen. Do not add a separate scroll lock, history step, or camera controller. Keep the shared navbar behavior.
- The developer Philosophy preset can lower the scroll speed cap from the sakura stop through the first-floor landing in both directions. The shared cap applies outside this stretch. The setting does not move the phrase positions or change reduced-motion stop jumps.
- The Contact shortcut may pass through the same scenery without playing the Philosophy reveal or starting its leaf effect. Spec 10 owns the shortcut; this section listens for normal section activation rather than reacting to the camera passing through its position.

## 2. Cinematic statement — in-site UI

- Use editable [Velite/MDX content](03-basic-site-ui.md#7-velite-and-mdx) for Aish's statement on work ethic, philosophy, and ambitions. The scene binding `TEXT__03_PHILOSOPHY_002` is a composition reference, not the published copy. Keep the statement as readable page text in `PhilosophySection.tsx`; it does not appear on an in-world screen.
- Bring in the phrases word by word in reading order, with overlapping sweeps that resolve from soft focus to sharp type. Use opposite entry directions where the framing allows, and enlarged, light-weight italic Fraunces for the statement. Once the text settles, hold it still and keep the sakura legible behind it. Move each phrase fully outside the viewport as a group on exit while keeping it opaque.
- Keep reading order consistent with the MDX, regardless of entry side. Reflow the text for portrait so the settled statement fits without clipping, does not cover the whole tree, and leaves the navbar usable. Apply the focus treatment to the text; no new full-screen post effect is needed for the reveal.

## 3. Falling sakura leaves — 3D world

- Use the canopy in the installed [`courtyard-sakura.glb`](../public/assets/stairwell/models/courtyard-sakura.glb) as the emission reference. Spawn small pink leaves throughout the canopy volume so they visibly originate at the tree. Let them fall and drift through the space with a soft, hazy glow. They are world geometry, not in-site decoration or in-world screen UI; nearby architecture must be able to occlude them.
- Reuse a bounded batch of leaves and advance it on the existing [frame loop](01-base.md#frame-loop) with elapsed time. Use the existing bloom pass for additional glow when enabled; the leaves must still read when it is off or the simple render path is active. Do not add a renderer, frame loop, or performance dashboard control for the effect.
- Emit while Philosophy is active; stop emitting on departure and let any remaining leaves fade and recycle. Clear them on a diagnostic seek away or a Contact bypass. Follow the existing hidden-tab, world suspension, and context recovery rules so a pause cannot produce a burst of accumulated leaves. With reduced motion, show the first phrase still at the stop and keep the leaves active.

## 4. Loading and file boundaries

Schedule the statement and leaf preparation with the Philosophy group in [Spec 02](02-lazy-loading.md#1-loading-and-readiness), and include the sakura wherever it is visible along the rail. On direct entry, prepare the two layers with the destination rather than waiting for a kiosk visit. The effect must not make an unrelated kiosk entry wait or fetch a Sanity photo or video.

```text
src/features/portfolio/
  sections/PhilosophySection.tsx             # cinematic in-site statement
  sections/philosophy/sakura-leaves.ts       # canopy emission and leaf lifecycle
  rendering/shaders/                        # leaf material bindings, if needed
  rendering/glsl/                           # leaf shader source, if needed
content/                                    # published Philosophy statement
```

Use shared stop and readiness state; keep leaf data and animation timing with their local owners.

## 5. Verify before completing Spec 05

1. Arrive by forward scroll, reverse scroll, direct section entry, and dev key `1`. Scroll forward and check that the text enters from both sides, comes into focus and holds at the same rail positions regardless of scroll speed. Pause and reverse mid-reveal, then cross either end of the passage and scroll back in without settling at the stop. Text should retrace the same frames, with no movement while the camera is still or lingering text after leaving.
2. Check desktop and Nothing Phone (1) portrait framing. Read the full statement, see leaves fall from the actual canopy and pass behind foreground geometry, and use the navbar during the reveal. Verify the leaves still read with bloom off and on the simple render path.
3. Leave Philosophy, use the dev path slider to jump away during the reveal, and pause and restore the tab. Verify leaf work settles when inactive and there is no backlog on return. Check reduced motion skips the camera sweep without dropping the text or leaves. When Spec 10 lands, verify the Contact bypass does not activate either layer.

**Open design decisions:** final statement, how it is broken into text blocks, exact entrance timing and placement, and leaf density, size and glow.
