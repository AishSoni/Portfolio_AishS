# Spec 09 — A Life Beyond

At the Life Beyond stop, visitors see eight personal photographs in the 3D alcove and can interact with its travel tickets, camera, and string lights. Scrolling past the stop's travel lock reveals a separate horizontal photo essay in the **full-screen in-site UI** through an eye-shaped black wipe. Follow [design.md §9.7](../design.md#97-a-life-beyond-academics).

## 1. Stop, photo wall, and props

Resolve `07 Life Beyond` from the [camera path export](../public/assets/stairwell/camera/rail.json) using the stable stop ID from [Base](01-base.md#2-rail-and-scroll). Normal travel settles at the stop, while a direct section hash or dev shortcut `5` opens the 3D alcove directly. The Contact bypass passes through the scenery without activating the props or photo essay.

- **Photo wall:** Bind `07_PHOTO_01_UV` through `07_PHOTO_08_UV` to their corresponding `.001` mesh names in the [binding map](../public/assets/stairwell/camera/bindings.json). Replace each placeholder image independently. Preserve the white frames, offsets, and rotations. These are photographs on scene surfaces, separate from the scrollable essay; activating a photograph does not open it.
- **Travel tickets:** Bind `07 Detail / Pinned ticket stubs` to editable travel-ticket copy in the shared [display-only `Dialogue.tsx`](03-basic-site-ui.md#6-object-dialogue-and-cursors). If multiple tickets get separate copy, fit distinct hit targets to their visible positions rather than assigning a single hit to the entire batch.
- **Camera:** Bind `07 Detail / Rangefinder camera on seat - Animatable` as the physical prop. On activation, give a brief, single flash using `in-site.surface-highlight` in the **in-site UI**. Use a non-flashing state under reduced motion and avoid stacking flashes if the camera is activated repeatedly. The prop does not take a photo, change the rail camera, or enter the essay.
- **String lights:** Bind `07 Detail / Polaroid string lights` as one toggle, initially **on**. Change the bulbs' glow independently of the wall sconces and other scene lighting. Keep the string and fixtures visible when off. Preserve the chosen state when returning from the photo essay.

Render display-only prop copy through `LifeBeyondSection.tsx`; additional dialogue props can use the same pattern. Press the same prop or click outside to dismiss. Switching to another dialogue replaces the current one; clicking the camera or lights still runs that prop's action. Reuse shared picking and the selection cursor with touch and keyboard activation. Prop interactions create no history steps or scroll lock. Clear any open dialogue and flash when leaving the stop or entering the essay.

## 2. Scroll entry and eye-shaped wipe

Use the rail controller to hold the camera in the Life Beyond framing at the scroll boundary. Continued scroll past the boundary starts the handoff; arrival alone, a direct hash, and the dev shortcut do not. The lock is part of scroll navigation, not an extra button. Normal rail movement still respects the shared speed cap.

1. Capture the exact 3D origin pose and relevant state, including the light setting. Wait for the essay's opening content to be ready while the visitor is still at the stop. Do not replay buffered travel to force entry after a load delay.
2. Use an **eye-shaped drape** in the in-site UI with `in-site.overlay-cover`: close it over the 3D view, swap surfaces while covered, then open it onto the horizontal photographs. Clear consumed rail input so the entry gesture cannot skip the opening composition. The wipe still plays under reduced motion; that preference changes only rail camera movement and the separate camera-prop flash.
3. Once the photo view takes over, suspend portfolio rendering and rail input using [the shared full-screen shell](03-basic-site-ui.md#full-screen-view-handoff). Keep the return snapshot and scene resources. On exit, use the wipe to cover the handoff back to a ready 3D view before returning input to normal travel.

**Scroll flow to review:** Treat the essay as a reversible stretch between the Life Beyond stop and the crossroads. Forward scroll enters at the first photograph and, after the far edge, returns to 3D for the remaining rail toward the crossroads. In reverse, enter at the far end and leave at the first photograph to continue back from the Life Beyond stop. Keep both handoffs tied to the Life Beyond framing so Browser Back can always restore the 3D origin. Do not let a single oversize gesture enter and then immediately exit, or let the exit trigger an immediate re-entry. The exact lock and edge thresholds are open for tuning.

## 3. Horizontal photo essay — in-site UI

Lando Norris’ website is the inspiration for presenting significant moments as a horizontal sequence of photographs.

Use Aish's photographs from Sanity. Give each essay entry a stable ID, media reference, editable location tag, and a one-phrase caption in Velite/MDX. Include meaningful image descriptions where needed. The wall's eight slots and the essay's order are separate mappings; they can reference the same photographs.

- Keep the images dominant. Use Fraunces for expressive text, Plus Jakarta Sans for supporting information, and Atkinson Hyperlegible for numerals. Keep the reading order stable and make each photo, location, and caption readable in portrait.
- Map normal forward/back scroll to horizontal progress. Support wheel, trackpad, touch, and keyboard scrolling. Scroll and Browser Back are the only ways out; do not add a close button. Do not send the same scroll input to both the essay and the rail.
- Tie the [in-site palette progression](../design.md#45-special-colour-progression-a-life-beyond-academics) to photo position: `in-site.photo-entry` through `in-site.photo-exit`, reversed when scrolling back. Change backgrounds, supporting graphics, and type while keeping the photographs' natural colour and the text legible. Returning to 3D restores the golden-hour environment.

## 4. Browser Back — two steps

Use [Spec 03's photo history mode](03-basic-site-ui.md#2-routes-section-entry-and-back). Keep the Life Beyond section hash unchanged while the essay is open; do not add a route for it or a history step per photo.

| Action while the photo essay is open | Required result |
| --- | --- |
| First Browser Back | Stay in the essay at the exact same horizontal position, with no wipe or exit prompt. |
| Second Browser Back | Return to the originating 3D pose with the light state intact. Resume normal scroll without an exit prompt or automatic re-entry. |
| Scroll out at an edge | Close through the scroll handoff and retire that opening's history steps so the next Back does not close an already closed essay. This also applies if one Back step was already used. |
| Refresh at the section hash | Show the 3D stop only. |

Verify this with the browser Back button or system gesture after **scroll-only entry**, including after a prior Back/Forward traversal. Chromium can skip same-document entries created without qualifying user activation. Programmatic `history.back()` is not proof of this behavior. If the browser skips either step, treat the two-step contract as unresolved for that browser and report it. Do not add a required click to enter or silently substitute one Back.

## 5. Loading and file boundaries

Use [Spec 02](02-lazy-loading.md#1-loading-and-readiness) to prepare the photo wall, prop bindings and copy with the Life Beyond stop. Prioritize the essay's entry layout and opening photos as the visitor approaches the boundary, from either direction; load later essay images as needed and keep their layout stable while they arrive. Reuse loaded images where the variants match. Do not hold up the kiosk for this group or add a second full-screen loader at the boundary. If the opening is not ready, let the visitor stay at the alcove or reverse through ready scenery.

```text
src/features/portfolio/
  sections/LifeBeyondSection.tsx             # in-site prop dialogue and camera flash
  sections/life-beyond/
    LifeBeyondPhotoView.tsx                  # horizontal in-site photo essay in FullScreenView
    EyeDrape.tsx                             # in-site wipe between the two views
    life-beyond-props.ts                     # wall slots, prop hit targets, and light toggle
    life-beyond-handoff.ts                   # scroll boundary and shared history coordination
content/                                     # wall references, photo captions and prop copy
```

The rail controller owns 3D movement. The essay owns its horizontal position. Use the shared load coordinator and history handling for the handoff; keep flash and wipe state local to their views.

## 6. Verify before completing Spec 09

1. Enter by normal travel, direct hash, and dev `5`. Check all eight print mappings, ticket text, and the light toggle without changing the sconces. Trigger the camera repeatedly and verify a single flash per accepted activation, no flash under reduced motion, and no change in rail pose.
2. Use wheel, trackpad, keyboard scroll, and touch in both directions. Check boundary behavior, a slow opening load, the eye-shaped wipe, portrait readability, palette reversal, and portfolio render suspension. Check that oversized input neither skips photographs on entry nor reopens the view on exit.
3. With no click or tap before entry, use the real browser Back control twice. Verify the first press preserves the photo position and the second restores the exact 3D pose and lights without a prompt. Repeat after prior Back/Forward traversal and after scroll exit with one Back already used. Refresh the section hash and verify the essay stays closed.
4. Once Spec 10 lands, verify the Contact bypass does not trigger the lock, flash, or eye wipe, and check that forward scroll from the essay stops at the crossroads under the ordinary journey rules.

**Open design decisions:** final photos, locations and captions, which other props get dialogue, the wipe's shape and pacing, and final scroll-boundary tuning.
