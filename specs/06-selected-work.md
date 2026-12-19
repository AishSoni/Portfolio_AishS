# Spec 06 — Selected Work

Present **Sabha AI** and **Fabriik** at the portfolio workbench. Visitors select a project with the physical console, see the selection on its monitor, and confirm to open a full-screen write-up. Each project also has a separate direct live link. Follow [design.md §9.4](../design.md#94-selected-work) for the composition.

Use the [in-world UI palette](../design.md#46-ui-palettes) for monitor graphics and the in-site palette for the live links, dialogues, and full-screen write-ups. The handoff can retain the preview hierarchy without carrying the monitor's colours into the final view.

## 1. Stop and scene bindings

Use the designated pose for `04 Selected Work` from the [camera path export](../public/assets/stairwell/camera/rail.json), resolved through the stable stop ID from [Base](01-base.md#2-rail-and-scroll). Enable the station on normal arrival from either direction, direct section entry, and dev shortcut `2`. Use the shared camera controller and navbar. Passing through on the Contact bypass leaves the workbench visible without activating its interactions or in-site UI.

| Physical control | Action | In-world screen UI |
| --- | --- | --- |
| `04_PROJECT_1_KEY` | Select slot **B** | **Left** monitor, `04_DISPLAY_B_UV` → `04_DISPLAY_B_UV.001` |
| `04_PROJECT_2_KEY` | Select slot **A** | **Right** monitor, `04_DISPLAY_A_UV` → `04_DISPLAY_A_UV.001` |
| `04_PROJECT_CONFIRM_SELECT` | Open the selected project's write-up | Use the selected monitor as the transition source |

Resolve controls from the [binding map](../public/assets/stairwell/camera/bindings.json) and the installed GLB. Keep the two 16:9 display surfaces independent. The slot-to-project assignment belongs in the section content; changing it must leave the physical key-to-monitor mapping intact. Do not use the scene's placeholder text to decide the mapping.

## 2. Console and project monitors

- Project keys change the selection only. Show a clear selected state and an editable **confirm-to-enter prompt** in the selected monitor's in-world screen UI. Switching keys moves that state and prompt to the other monitor. Confirm without a selection does not open a view.
- Animate all 16 console keys and the separate `04_CONSOLE_FUNCTION_KEY`. The 13 non-selector keyboard keys and the auxiliary function key provide press motion and brief visual feedback only. They do not change selection, open content, or move the camera. Drive the press from the bound transform and visible cap, checking the local press axis and travel against the exported model.
- Use the shared in-world hit testing and [selection cursor](03-basic-site-ui.md#6-object-dialogue-and-cursors). Support click, tap, and keyboard activation through the same select and confirm actions. The numbers printed on the console are physical controls; leave the Base dev shortcuts intact. Treat the monitors as display surfaces rather than duplicate console controls.
- Give both monitors a dedicated retro treatment. Use restrained CRT scanlines for the editorial previews and keep retro-print treatment available for a layered composition, following [design.md §8.5](../design.md#85-screen-and-surface-filters). Keep the selected state and prompt legible. Apply the treatment to the displays and their matching transition preview, not to the whole portfolio or the final reading view. Keep it separate from the kiosk portrait effect.

## 3. Workbench props — in-site UI

Clicking the headphones, AR glasses, or coffee mug opens that object's editable **display-only** MDX copy in `Dialogue.tsx` through `SelectedWorkSection.tsx`. Clicking the same prop or anywhere outside the dialogue dismisses it. Selecting a different prop replaces the open dialogue; clicking a console key dismisses it and still activates the key. Clear the dialogue when leaving the stop or handing off to a project view. Dialogue adds no actions, history step, or scroll lock.

Bind each prop as one target across its visible pieces. The installed model includes the `04 Desk / yellow industrial squircle headphones.001`, `04 Desk / squared wraparound visor glasses.001`, and `04 Desk / ceramic coffee mug.001` groups as well as separate `04 Headphones`, `04 Visor`, and `04 Mug` render batches. Check those pieces when setting up picking so a batched shell or the tinted visor activates the same dialogue as the rest of the prop. Nearby scenery must still occlude targets.

## 4. Project pages and surface handoff

Create two published editorial MDX write-ups: one for **Sabha AI** and one for **Fabriik**. Each has its own opening composition, substantive project explanation, and direct live link. Share a `ProjectWriteUp.tsx` layout where appropriate. Keep the live link a separate action from Read/Confirm and make it available from `SelectedWorkSection.tsx` for the selected project without opening its write-up. Use stable project IDs to connect previews, prompts, links, and write-ups. Source editable text from [Velite/MDX](03-basic-site-ui.md#7-velite-and-mdx) and any photos or videos from [Sanity](02-lazy-loading.md#2-sanity-media-setup). Final copy, URLs, and creative come from Aish.

Trial [rebus typography](../design.md#54-rebus-typography) in both full-screen in-site write-ups. Try small inline images or symbols in a heading or short passage where they add meaning or personality. Keep the phrase understandable in plain text and to a screen reader, and check how it wraps on portrait screens. Keep the treatment only where it helps the composition. Carry this trial forward to the Experience write-ups in Spec 08.

1. **Confirm.** Capture the current stop, exact camera pose, selected project and source monitor. Request only that project's published body through the app server. While waiting, keep the source in view and prevent duplicate opens. If the request fails, keep the origin and selection and allow Confirm to retry. Discard a late result if the visitor has left or changed selection.
2. **Approach.** Once the opening content is ready, ask the rail controller for a short local push toward the selected monitor. Suspend normal camera input during the handoff and clear pending scroll. Move only far enough to establish the monitor as the source; do not fly through the screen. With reduced motion, skip the camera sweep and keep the surface handoff.
3. **Hand off.** Carry the preview's opening hierarchy into the full-screen in-site view. Let that layer take over while the display treatment fades, leaving clean editorial content. Once the view owns input, suspend portfolio rendering through [the shared full-screen shell](03-basic-site-ui.md#full-screen-view-handoff). Use one same-URL history step, with no project route or hash. Keep the page steady while reading.
4. **Return.** Browser Back closes the write-up in one step, with no exit confirmation. Any in-page return control uses the same close path. Restore the exact originating pose and selected project, prepare and reveal the resumed portfolio, and restore focus to Confirm where applicable. The section hash stays unchanged. Refresh at that hash opens the station only.

## 5. Loading and file boundaries

The Selected Work group prepares visible scenery, the console and prop bindings, monitor previews, and short station copy before making the stop interactive. It does not gate an unrelated kiosk entry. Keep full write-up bodies and detail-only media out of that group: request them when opening a project and use [Spec 02's readiness rules](02-lazy-loading.md#1-loading-and-readiness) for direct section entry and travel.

```text
src/features/portfolio/
  sections/SelectedWorkSection.tsx          # station in-site UI, dialogue and live link
  sections/selected-work/
    ProjectWriteUp.tsx                      # editorial in-site content in FullScreenView
    project-console.ts                      # scene bindings and physical key feedback
    project-displays.ts                     # in-world previews and selected-state presentation
    project-handoff.ts                      # opening and return via shared camera and view controls
  rendering/shaders/                        # display material bindings as needed
  rendering/glsl/                           # display treatment source as needed
content/                                    # two project write-ups and editable station copy
```

Use shared state for project selection and the full-screen return snapshot. Keep pointer, key motion, and display effect values with their local runtime owners. Reuse the existing renderer, frame loop, load coordinator, and history handling.

## 6. Verify before completing Spec 06

1. Enter by forward and reverse scroll, direct hash, and dev `2`. Check **1 → left B** and **2 → right A** on desktop and portrait. Switch both ways and verify the selected prompt follows. Check Confirm with no selection, and press the visual-only keys to verify they do not change the station's state.
2. Click or tap each prop across its visible parts. Check same-prop dismissal, outside dismissal, switching props, and console activation with dialogue open. Verify no history entry is added and keyboard interaction does not depend on cursor hover.
3. Open each write-up and verify the matching monitor supplies the approach and visual handoff. Check a slow or failed body request, repeat Confirm, or leave while the request is pending. Only the current selection may open, and the direct live link must remain independent. Check both monitors for legibility and the finished pages for clean, readable content without the display filter.
4. While reading, verify portfolio rendering is suspended. Use the browser Back button to restore the exact pose and selection without an exit prompt or hash change. Refresh and verify only the station opens. Check the reduced-motion approach and, once Spec 10 lands, that the Contact bypass leaves the station inactive.
5. Compare each rebus trial with its plain-text version. Check portrait wrapping and screen-reader reading order before deciding which examples to keep.

**Open design decisions:** which project occupies each slot, final copy and live URLs, project imagery and opening compositions, and the exact monitor treatment and approach framing.
