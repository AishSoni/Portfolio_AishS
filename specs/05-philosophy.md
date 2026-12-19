# Spec 05 — Philosophy

At the first stop beyond the kiosk, frame the central sakura as pink, softly glowing leaves fall from its canopy. A personal statement enters from the sides in the **in-site UI** over the live portfolio. Follow the composition and typography in [design.md §9.3](../design.md#93-philosophy).

Give the statement its colours from the [in-site UI palette](../design.md#46-ui-palettes). The leaves and their glow are part of the scene.

## 1. Stop and journey behavior

- Use the designated pose for `03 Philosophy` from [the camera path export](../public/assets/stairwell/camera/rail.json). Resolve it through the stable stop ID from [Base](01-base.md#2-rail-and-scroll).
- Play the reveal when normal forward or backward travel settles into Philosophy. A direct section entry or dev shortcut `1` shows the same composition directly at the stop once it is ready. Leaving the stop clears the reveal so a later visit starts cleanly.
- The statement is an overlay, not a stop the visitor must dismiss. Let capped scroll continue in either direction while it animates or is held on screen. Do not add a separate scroll lock, history step, or camera controller. Keep the shared navbar behavior.
- The Contact shortcut may pass through the same scenery without playing the Philosophy reveal or starting its leaf effect. Spec 10 owns the shortcut; this section listens for normal section activation rather than reacting to the camera passing through its position.

## 2. Cinematic statement — in-site UI

- Use editable [Velite/MDX content](03-basic-site-ui.md#7-velite-and-mdx) for Aish's statement on work ethic, philosophy, and ambitions. The scene binding `TEXT__03_PHILOSOPHY_002` is a composition reference, not the published copy. Keep the statement as readable page text in `PhilosophySection.tsx`; it does not appear on an in-world screen.
- Bring the text blocks in from opposite sides of the viewport and resolve them from soft focus to sharp type. Use enlarged, light-weight italic Fraunces for the personal statement. Once the text settles, hold it still and keep the sakura legible behind it.
- Keep reading order consistent with the MDX, regardless of entry side. Reflow the text for portrait so the settled statement fits without clipping, does not cover the whole tree, and leaves the navbar usable. Apply the focus treatment to the text; no new full-screen post effect is needed for the reveal.

## 3. Falling sakura leaves — 3D world

- Use the canopy in the installed [`courtyard-sakura.glb`](../public/assets/stairwell/models/courtyard-sakura.glb) as the emission reference. Spawn small pink leaves throughout the canopy volume so they visibly originate at the tree. Let them fall and drift through the space with a soft, hazy glow. They are world geometry, not in-site decoration or in-world screen UI; nearby architecture must be able to occlude them.
- Reuse a bounded batch of leaves and advance it on the existing [frame loop](01-base.md#frame-loop) with elapsed time. Use the existing bloom pass for additional glow when enabled; the leaves must still read when it is off or the simple render path is active. Do not add a renderer, frame loop, or performance dashboard control for the effect.
- Emit while Philosophy is active; stop emitting on departure and let any remaining leaves fade and recycle. Clear them on a diagnostic seek away or a Contact bypass. Follow the existing hidden-tab, world suspension, and context recovery rules so a pause cannot produce a burst of accumulated leaves. Reduced motion changes the camera arrival only; the text and leaves still play.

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

1. Arrive by forward scroll, reverse scroll, direct section entry, and dev key `1`. Check that the text enters from both sides, comes into focus and holds at the same stop. Scroll away mid-reveal and return; the old text must not linger or leave a scroll lock or history step.
2. Check desktop and Nothing Phone (1) portrait framing. Read the full statement, see leaves fall from the actual canopy and pass behind foreground geometry, and use the navbar during the reveal. Verify the leaves still read with bloom off and on the simple render path.
3. Leave Philosophy, use the dev path slider to jump away during the reveal, and pause and restore the tab. Verify leaf work settles when inactive and there is no backlog on return. Check reduced motion skips the camera sweep without dropping the text or leaves. When Spec 10 lands, verify the Contact bypass does not activate either layer.

**Open design decisions:** final statement, how it is broken into text blocks, exact entrance timing and placement, and leaf density, size and glow.
