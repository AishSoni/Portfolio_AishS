# Spec 07 — More of My Work

Show a wider selection of projects at the reclamation workshop. A physical puck projects a rotating circular word menu. Visitors can preview a project and follow its GitHub link. Workshop tools open short, display-only dialogues in the **in-site UI**. Follow [design.md §9.5](../design.md#95-more-of-my-work).

## 1. Stop and projector

- Resolve `05 More Work` from the [camera path export](../public/assets/stairwell/camera/rail.json) through the stable stop ID from [Base](01-base.md#2-rail-and-scroll). Activate the station on normal arrival from either direction, direct section entry, or dev shortcut `3`. The Contact bypass passes through the scenery without opening the projection or activating tool dialogues.
- Place the menu at `05_RADIAL_MENU_ANCHOR` → `05_RADIAL_MENU_ANCHOR.001` from the [binding map](../public/assets/stairwell/camera/bindings.json). It is a transform under `05 / Reclamation workshop • projector puck.001`, not renderable hardware. Keep the anchor tied to that puck and use `05 Puck / opal concentric emitter stack.001` as the visual source. The facing tag records Blender world `-Y`; verify the corresponding facing in the exported scene at the stop. The projection should read as coming from the puck and stay attached as the camera moves.
- The projection is **in-world UI** with no physical screen. Keep the word wheel, project description, and GitHub action together in that projection. Use the shared in-site UI for the navbar, selection cursor, and tool dialogues. Do not introduce a full-screen view or a new route.
- Use the [in-world UI palette](../design.md#46-ui-palettes) for the projection, including any selection-dependent UI glow. Use the in-site palette for the navbar, cursor, and dialogues.
- The menu opens by default on each arrival. Activating the puck toggles it closed or open with a brief projection animation. Use one toggle state for the emitter, projection visibility, and interaction; rapid toggles should settle at the latest choice. Keep the puck reachable while the menu is open. Disable menu hits when closing, clear the project preview, and reopen to the idle wheel. Toggling does not create a history step, lock scroll, or move the camera.

## 2. Project wheel and GitHub links

Use `experiments/radial-menu-planet.html` as a reference for rotation, right-side detail, focus, and the way the wheel settles. Its navigation labels, colours, and number of entries are demo data. Use the curated projects from Velite/MDX.

- **Idle:** Arrange project names as radial labels and rotate the wheel slowly. Do not require a visitor to track a moving label after pointing at it.
- **Preview:** Hover, keyboard focus, or a tap selects a project for preview. Stop idle rotation and ease the selected label by the shortest arc to a normal reading orientation. Highlight it and show its short description and GitHub link. Place the detail on the right at the standard framing; adjust the composition for portrait if necessary so the wheel, detail, and puck remain readable and reachable.
- **Link:** Open the repository only on explicit activation of the selected project's GitHub link. Keep the current preview stable while the pointer moves from the wheel to its detail and while keyboard focus moves between them. When the pointer and focus leave the menu, clear the hover/focus preview and resume idle rotation. A tapped preview stays available until another project is selected, the visitor taps outside, or the menu closes. Escape clears the preview without following a link.
- Use the same projected positions for the labels and their hit areas. A label moving to its reading position must not immediately lose selection or accidentally activate its new neighbour. Provide keyboard-accessible project controls and a named link in a stable reading order, using the same state as the visual menu. If closing the menu removes a focused control, return focus to the puck. Keep hidden menu items out of input and focus.
- The study's central planet and selection-dependent glow can be trialled against the workshop. The menu must work without them, and neither may obscure a label or carry the selected state by colour alone.

## 3. Workshop tools — in-site UI

Use the shared [display-only `Dialogue.tsx`](03-basic-site-ui.md#6-object-dialogue-and-cursors) in `MoreWorkSection.tsx` for the interactive tools. Each opens its own short Velite/MDX copy. Reuse the [Selected Work dismissal behavior](06-selected-work.md#3-workbench-props--in-site-ui): activating the same tool or clicking outside dismisses it, while selecting another tool replaces it. Dialogue does not add actions, history, or camera locks. Use the dedicated in-world selection cursor and provide touch and keyboard activation.

Use the installed workshop geometry for picking. The oscilloscope has a named mesh (`05 Detail / Oscilloscope with scope trace and probes`); the screwdrivers and solder reels and the service-rail tools and tins are exported in batches. Where a selected tool shares a draw mesh with other props, use a small scene-space hit target fitted to the visible tool and respect foreground occlusion. Do not make an entire batch clickable for one dialogue or require a model re-export. The final list of dialogue props and their copy remain open.

## 4. Content, loading, and file boundaries

Give each published project a stable ID, radial label, short description, and direct GitHub repository URL. Keep the order editable and omit drafts. Validate the repository link with the entry so a published project does not show a broken action. No long write-up or GitHub API request is required for the menu. Resolve the list and tool copy through the shared [Velite/MDX setup](03-basic-site-ui.md#7-velite-and-mdx).

Prepare the anchor, projection and input targets, project summaries, and tool dialogue with the More Work group under [Spec 02](02-lazy-loading.md#1-loading-and-readiness). Direct entry waits for the usable station; the kiosk does not. Reuse the shared frame loop for projection animation. When the menu is closed or the stop is inactive, stop idle rotation and picking; on departure clear previews, dialogue, and pending input. Follow Base's hidden-tab and context recovery rules so there is no catch-up jump. Reduced motion affects camera travel only in this section.

```text
src/features/portfolio/
  sections/MoreWorkSection.tsx            # in-site tool dialogue
  sections/more-work/
    projector.ts                         # scene binding, toggle and emitter response
    radial-menu.ts                       # world-anchored composition and wheel motion
    RadialMenuControls.tsx               # semantic controls for the same projection
    workshop-targets.ts                  # tool hit targets and dialogue IDs
content/                                 # project list and workshop dialogue
```

Keep the menu state local to this section unless another part of the site needs it. Share the current target with the existing cursor and route keyboard, pointer, and touch interactions through the same project and projector actions.

## 5. Verify before completing Spec 07

1. Arrive by forward and reverse scroll, direct hash, and dev `3`. Check the menu starts open and stays attached to the puck. Toggle it repeatedly on desktop and portrait; closed labels must not take focus or intercept input, and the puck must remain usable.
2. Preview several projects by mouse, touch, and keyboard. Check that each label settles upright, the detail matches, and moving to the link does not clear the preview. Check that hover, focus, and tap-preview never open a link; explicit activation opens the matching repository. Verify portrait text and targets fit alongside the workshop and navbar.
3. Open, switch, and dismiss dialogues on the chosen tools. Check that a neighbouring part of a merged mesh does not trigger the wrong dialogue and that foreground geometry still blocks picking. Keep the dialogue in the in-site UI and the project detail in the projection.
4. Leave mid-animation and revisit. Check ordinary scroll stays capped and reversible, the hash gains no menu-specific history step, and closed or inactive menus stop their animation work. Hide and restore the tab and check that input and motion resume cleanly. Once Spec 10 lands, verify bypass travel does not activate the stop.

**Open design decisions:** final project list and order, workshop dialogue props and copy, exact projection layout and animation, and whether the planet and its glow suit the workshop.
