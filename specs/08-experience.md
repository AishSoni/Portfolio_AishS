# Spec 08 — Experience: A Story in the Making

Tell the story of Aish's work at **Plum** and **RE Sustainability**. In the 3D archive, the timeline screen and two physical dossiers lead into one full-screen Experience timeline in the **in-site UI**. The surrounding props offer shorter, display-only dialogues. Follow [design.md §9.6](../design.md#96-experience--a-story-in-the-making).

Use the [in-world UI palette](../design.md#46-ui-palettes) for the archive display. Use the in-site palette for the full-screen timeline, write-ups, and prop dialogues. Printed markings on the dossier objects are scene artwork.

## 1. Stop and archive bindings

Resolve `06 Experience` from the [camera path export](../public/assets/stairwell/camera/rail.json) through the stable stop ID from [Base](01-base.md#2-rail-and-scroll). Enable the station on normal arrival from either direction, direct section entry, and dev shortcut `4`. Keep normal capped scroll available until a surface handoff takes over. The Contact bypass passes the scenery without activating the archive or its dialogues.

| Source | Scene binding | Entry into the full-screen timeline |
| --- | --- | --- |
| Timeline display | `06_TIMELINE_SCREEN_UV` | Open the timeline overview |
| Plum file | `06_DOSSIER_01 — PLUM.001` | Open the timeline at the Plum dossier |
| RE Sustainability file | `06_DOSSIER_02 — RE SUSTAINABILITY.001` | Open the timeline at the RE Sustainability dossier |

Use the [binding map](../public/assets/stairwell/camera/bindings.json) and installed GLB. Bind the timeline's planar UV0 surface for the **in-world screen UI**; its standby image and `TEXT__06_TIMELINE_CONTENT` are placement references. Show a compact preview of the two roles from the same editable content used by the flat timeline. Use each dossier's visible children as one target, keeping the folders separate from the cabinet and neighbouring props. Resolve both dossiers to stable content IDs; their export suffixes and printed catalogue numbers do not determine chronology. Render the company name as **Plum** on the dossier, the screen, and in the in-site UI. Keep the exported node name verbatim for lookup.

## 2. Props — in-site UI

- **Rubber duck:** Activating it opens a short MDX dialogue about rubber-duck debugging. Give the physical duck a brief animation on activation using its separate `rubber-duck-prop` node, `P2 / 099 / 06 Detail / Rubber duck and plum.001 - Animatable`. Check the exported pivot and local axis before moving it. The exact gesture and copy remain open.
- **Plum fruit:** Activating it opens short MDX copy about **Plum the company**. Bind `P2 / 099 / 06 Detail / Rubber duck and plum.008` separately from the duck. The fruit opens a dialogue, not the Plum dossier or the timeline.
- **Other archive props:** Use the cabinet access cards or pinned notes as candidates for additional short dialogues. Map selected objects to separate content IDs. If a prop shares a render mesh, fit a small scene-space hit target and respect foreground occlusion rather than making the whole batch clickable.

Render these in `ExperienceSection.tsx` using the shared [display-only `Dialogue.tsx`](03-basic-site-ui.md#6-object-dialogue-and-cursors). Pressing the same prop or clicking outside dismisses its dialogue; activating another prop replaces it. Activating the screen or a dossier clears the dialogue and still opens the timeline. Clear dialogue and local prop feedback on departure. These interactions do not add a history step or lock the camera. Use shared in-world picking and the selection cursor, with touch and keyboard activation.

## 3. Full-screen timeline and write-ups — in-site UI

Build one chronological timeline with two substantive MDX dossier write-ups. The screen enters at the overview; a physical dossier enters at its corresponding role. Let the visitor read or switch roles within that same full-screen view without adding history steps. Use structured Velite fields for the role, company, dates, and short preview; use the MDX body for the narrative about responsibilities, work, and contributions. The two views of the timeline share the same published role data and order. Aish supplies the actual roles, dates, and copy.

Use Fraunces for expressive headings, Plus Jakarta Sans for editorial body text, and Atkinson Hyperlegible for dates and other numerals. Keep the reading layout steady; the timeline itself should communicate progression. Trial [rebus typography](../design.md#54-rebus-typography) in **both** dossier write-ups, following [the Selected Work trial](06-selected-work.md#4-project-pages-and-surface-handoff). Try small inline images or symbols in headings or short passages, compare with plain text, and keep only the examples that read well in portrait and retain their meaning for screen readers.

## 4. Surface handoff and return

1. **Capture the origin.** Record the stop, exact camera pose, opening target, and role selection. For a dossier entry, request only that role's published body from the app server. The screen can open the overview from its summary data; request the selected body when a role is opened. Keep the current view usable on failure and offer a retry. Ignore late results for a closed view or superseded selection.
2. **Start from the object used.** For screen entry, make a short approach through the existing camera controller and let the timeline display give way to the overview. Bring the display's CRT character into that handoff. For dossier entry, establish the chosen physical file as the source and carry its paper/retro-print character into the corresponding dossier opening. Do not reroute a file entry through the monitor. Use the [surface transition and filter guidance](../design.md#84-surface-transitions) for both. Exact file movement and framing remain open.
3. **Hand off once.** During the approach and handoff, hold normal travel input and discard queued scroll. Reduced motion skips the camera sweep while keeping the surface handoff. As the full-screen in-site view takes input, fade the surface treatment out of the readable page and suspend portfolio rendering through [the shared full-screen shell](03-basic-site-ui.md#full-screen-view-handoff). Use one same-URL history step for either entry, with no separate dossier or timeline route.
4. **Return to the archive.** One Browser Back from the overview or either dossier restores the exact originating pose and world selection without an exit prompt, even after switching roles. Resume the scene before revealing it and restore focus to the screen or file that opened the view where applicable. An in-page return action uses the same path. The section hash stays unchanged, and refreshing it opens the 3D archive only.

## 5. Loading and file boundaries

Prepare the visible archive scenery, screen preview, role summaries, prop copy, and bindings with the Experience group under [Spec 02](02-lazy-loading.md#1-loading-and-readiness). Keep dossier bodies and detail-only media out of portfolio startup. Use the [shared Velite/MDX setup](03-basic-site-ui.md#7-velite-and-mdx) for copy and write-ups, and Sanity for any photos or videos supplied for them.

```text
src/features/portfolio/
  sections/ExperienceSection.tsx           # in-site prop dialogue
  sections/experience/
    ExperienceTimelineView.tsx             # full-screen in-site timeline in FullScreenView
    ExperienceDossier.tsx                  # shared editorial layout for both MDX dossiers
    archive-targets.ts                     # screen, files, dialogue targets and duck response
    timeline-display.ts                    # in-world screen UI composition
    experience-handoff.ts                  # source-specific entry via shared camera and view controls
content/                                   # role summaries, dossier write-ups, archive dialogue
```

Reuse the shared renderer, history, and load coordinator. Share the active view and return snapshot where needed; keep prop animation and per-frame surface data with their runtime owners.

## 6. Verify before completing Spec 08

1. Reach the archive from both scroll directions, a direct hash, and dev `4`. Check that the display opens the overview, each file enters at its own role, and the fruit and duck show their own dialogues without opening the timeline. Check the duck moves independently of the fruit and that clicking near a batched prop does not select its neighbour.
2. Check that each handoff starts from the correct object and resolves to legible flat content on desktop and portrait. Exercise slow and failed dossier requests, repeat activation, rapid role switching, and leaving during a request. An outdated result must never replace the current role or open a closed view.
3. Switch roles and then use the browser Back button once. Verify the exact pose, opening target, and world selection are restored, with no exit prompt or hash change. Verify the world suspends while reading, refresh opens only the archive, and reduced motion affects the camera sweep without dropping the surface handoff. Once Spec 10 lands, verify the bypass does not activate the archive.
4. Compare the two rebus trials with plain text. Check portrait wrapping, reading order, and whether inline symbols still make sense when read aloud.

**Open design decisions:** final role content, other dialogue props and their copy, the duck's gesture, the two surface compositions, and which rebus examples to keep.
