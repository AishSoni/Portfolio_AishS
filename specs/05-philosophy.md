# Spec 05 — Philosophy

At the first stop beyond the kiosk, frame the central sakura as pink, softly glowing leaves fall from its canopy. A personal statement enters from the sides in the **in-site UI** over the live portfolio. Follow the composition and typography in [design.md §9.3](../design.md#93-philosophy).

Give the statement its colours from the [in-site UI palette](../design.md#46-ui-palettes). The leaves and their glow are part of the scene.

## 1. Stop and journey behavior

- Use the designated pose for `03 Philosophy` from [the camera path export](../public/assets/stairwell/camera/rail.json). Resolve it through the stable stop ID from [Base](01-base.md#2-rail-and-scroll).
- Play the reveal during normal travel from the approach to the Philosophy stop through the first-floor landing. The first statement is fully readable at the sakura stop, including on direct section entry and dev shortcut `1`. Rail position determines every entrance, hold, and exit. Scrolling back retraces the same frames, including when re-entering the passage from either end. Clear the reveal outside the passage.
- Ease into two additional reading poses at the stair turn (18.4%) and before the top step (29.6%) when input ends within a narrow range. Fresh input interrupts the pull-in immediately in either direction; continuous scroll can pass through. These poses are local to normal scroll and do not add section IDs, history steps, or reduced-motion jumps.
- The statement is an overlay, not a stop the visitor must dismiss. Let capped scroll continue in either direction while it animates or is held on screen. Do not add a separate scroll lock, history step, or camera controller. Keep the shared navbar behavior.
- The developer Philosophy preset can lower the scroll speed cap from the sakura stop through the first-floor landing in both directions. The shared cap applies outside this stretch. The setting does not move the phrase positions or change reduced-motion stop jumps.
- The Contact shortcut may pass through the same scenery without playing the Philosophy reveal or starting its leaf effect. Spec 10 owns the shortcut; this section listens for normal section activation rather than reacting to the camera passing through its position.

## 2. Cinematic statement — in-site UI

- Use editable [Velite/MDX content](03-basic-site-ui.md#7-velite-and-mdx) for Aish's statement on work ethic, philosophy, and ambitions. The scene binding `TEXT__03_PHILOSOPHY_002` is a composition reference, not the published copy. Keep the statement as readable page text in `PhilosophySection.tsx`; it does not appear on an in-world screen.
- Show one headline and paragraph pair at a time. At the sakura and landing, frame the headline high on the left and the paragraph lower on the right. Reverse the sides at the stair turn. Use light italic Fraunces for the headline and smaller, more readable paragraph type. Keep the headline and paragraph framing and contrast independently tunable.
- Bring in each headline word by word with overlapping sweeps from soft focus to sharp type. Bring in the paragraph as a single block in the second half of the entrance. Both blocks are still and readable at the reading poses and move fully outside the viewport on exit while keeping their opacity.
- Keep reading order consistent with the MDX. Reflow the text for portrait so the settled statement fits without clipping, does not cover the whole tree, and leaves the navbar usable. Apply the focus treatment to the text.

## 3. Falling sakura leaves — 3D world

- Use the canopy in the installed [`courtyard-sakura.glb`](../public/assets/stairwell/models/courtyard-sakura.glb) as the emission reference. Spawn small pink leaves throughout the canopy volume so they visibly originate at the tree. Let them fall and drift through the space with a soft, hazy glow. They are world geometry, not in-site decoration or in-world screen UI; nearby architecture must be able to occlude them.
- Reuse a bounded batch of leaves and advance it on the existing [frame loop](01-base.md#frame-loop) with elapsed time. Use the existing bloom pass for additional glow when enabled; the leaves must still read when it is off or the simple render path is active. Do not add a renderer, frame loop, or performance dashboard control for the effect.
- Emit at the settled sakura stop; stop emitting on departure and let any remaining leaves fade and recycle. Clear them on a diagnostic seek away or a Contact bypass. Follow the existing hidden-tab, world suspension, and context recovery rules so a pause cannot produce a burst of accumulated leaves. With reduced motion, show the first headline and paragraph still at the stop and keep the leaves active.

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

1. Arrive by forward scroll, reverse scroll, direct section entry, and dev key `1`. Check the headline sweeps, the paragraph beat, and the fully readable reading poses at different scroll speeds. Interrupt each pull-in and reverse the reveal, including when re-entering the passage from either end. Text should retrace the same frames, with no movement while the camera is still or lingering text after leaving.
2. Check desktop and Nothing Phone (1) portrait framing. Read the full statement, see leaves fall from the actual canopy and pass behind foreground geometry, and use the navbar during the reveal. Verify the leaves still read with bloom off and on the simple render path.
3. Leave Philosophy, use the dev path slider to jump away during the reveal, and pause and restore the tab. Verify leaf work settles when inactive and there is no backlog on return. Check reduced motion skips the camera sweep without dropping the text or leaves. When Spec 10 lands, verify the Contact bypass does not activate either layer.

**Tuning:** headline and paragraph placement, entry and exit distance, and leaf density, size and glow.
