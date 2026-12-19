# Spec 10 — Contact & Crossroads

Downward scroll ends at the crossroads. The visitor chooses **Art Gallery** or **Contact** in the **in-site UI**, and the camera handles the rest of the approach. The navbar's confirmed Contact shortcut is the only in-journey bypass. See [the gallery and Contact design](../design.md#98-art-gallery) and [the journey](../journey.md).

Use the [in-site UI palette](../design.md#46-ui-palettes) for the choices, Contact links, footer, and any website-side handoff cover.

## 1. Stops and scene bindings

Resolve both stops through the [Base rail controller](01-base.md#2-rail-and-scroll) using their stable IDs and designated poses from the [camera path export](../public/assets/stairwell/camera/rail.json). Any extra approach poses or branch paths are defined in the browser against the installed scene. Keep the main path spatial and leave the Blender export unchanged.

| Stop | Scene references in the [binding map](../public/assets/stairwell/camera/bindings.json) | In-site UI |
| --- | --- | --- |
| `08 Gallery / crossroads` (dev `6`) | `08 / Recessed gallery portal.001` sets the threshold; animate the separate `08 / Door insert.002` for gallery entry. | Two choices: enter the Art Gallery or continue to Contact. |
| `09 Contact` (dev `7`) | `09 / CONTACT • Call booth.001` and `Contact / booth approach anchor.001` set the approach and booth framing. | Contact controls and footer, with the booth still in view. |

The door and booth are scene objects. Neither presents an **in-world screen UI**. Use editable Velite/MDX for the choice labels and supporting copy. Direct section hashes open the matching ready stop without travelling there or starting a branch. The separate closing view remains accessible only through the dev path slider; it is not a footer destination or public section.

## 2. Choosing a branch

- **At the crossroads:** Settle into the designated pose and show both choices. Downward wheel, trackpad, or touch scroll cannot push past it or pick a branch. Upward scroll can still take the visitor back through the preceding sections. Show the same choices when returning from Contact.
- **Art Gallery:** On explicit selection, make the automatic camera approach and animate the door insert against the installed portal. Use a minimal dark or black **in-site transition** at the threshold and hand off to `/gallery` while covered. The door does not link straight to the destination without the approach. Spec 10 builds the entrance and route scaffold; Spec 11 defines what is beyond the transition.
- **Contact:** On selection, use a separate automatic approach toward the booth with a coordinated scene-object animation. Settle at the designated Contact pose and activate its in-site UI on arrival. This choice does not open the navbar confirmation or navigate to another route. Stop further downward travel here. An upward scroll starts the return toward the crossroads within the normal scroll speed cap. Once the crossroads framing is restored, unlock backward travel through the preceding sections. Clear input carried by the return so it cannot overshoot the crossroads.

Use the existing camera controller for each movement. Accept one branch choice per departure, clear any queued normal travel, and don't let a lingering gesture or a second activation start another approach. Reduced motion uses the destination framing without the camera sweep; it does not turn off the door motion or the in-site transition. Exact curves, object motion, and transition timing are open for tuning.

## 3. Navbar Contact bypass

Use [Spec 03's confirmation](03-basic-site-ui.md#4-navbar-and-confirmation). While it is open, hold the current pose and discard new travel input. Cancel preserves the camera pose, active section and selection. Confirm issues one command from the point where travel was held.

1. Give the rail controller exclusive ownership of travel. Clear queued scroll and pending pull-ins. If the camera was moving or offset from the path for a local view such as the kiosk close-up, hand it back to the remaining path without a visible jump.
2. Traverse the rest of the main path to Contact **continuously**, using a separate bypass speed constant from the normal scroll cap. Do not teleport, stop at intermediate sections, or require another gesture. Use the shared reduced-motion camera rule as the exception to the sweep.
3. Keep the scenery visible but suppress intermediate section activation, pull-ins, effects, screen interactions, dialogues, and full-screen handoffs. Passing Life Beyond must not trigger the photo essay; passing the crossroads must not show the choices or move the gallery door. Do not update the hash for stops the visitor never enters.
4. Settle at the Contact booth, activate Contact once, and update the settled section and hash through the shared navigation layer. Return ownership to normal input so a fresh upward scroll can go back to the crossroads. Repeated confirms during the bypass must not restart it. If already settled at Contact, do not run another pass.

Use [Spec 02 readiness](02-lazy-loading.md#1-loading-and-readiness) for both approaches and the bypass. Prioritize visible scenery along the selected path and prepare the Contact controls before arrival. Passing through a station does not make its optional content a travel dependency. If required scenery is late, hold inside the last ready stretch and resume the same command when it is ready; this is a loading hold, not a section stop. Reuse the existing retry behavior for a failed group. Do not add a second full-screen loader on `/`.

## 4. Contact and footer — in-site UI

Keep the booth in view behind the Contact controls. Give the visitor clear, conventional actions for the published contact channels, including a link to book a **15-minute Google Calendar call**. Use the same published email address as the startup failsafe if email is shown. The links belong to the in-site UI rather than clickable equipment in the booth.

Place the footer in the same in-site UI, including **“My contributions, to a better future…”**. Make the controls and footer readable and reachable in desktop and portrait layouts without sending the camera beyond the booth. Store editable copy and link destinations with the other published content. Final channels, booking URL, and visual layout remain open.

## 5. Gallery route handoff and Back

- From `/`, load only the installed entrance and the main-route assets for its interaction. Do not prefetch `/gallery`, its loader, or its media on approach, at the crossroads, or on the Contact bypass. Enter `/gallery` only once the selected door approach has handed off. Mount [the art-logo loader](03-basic-site-ui.md#3-standalone-loading-screens) (`GalleryLoader.tsx`) on the destination route; keep the gallery covered until it reports readiness. Spec 11 defines gallery readiness and supplies the interior. The scaffold must not report a ready exhibition or load the Render Room experiment as a stand-in.
- For entry from the portfolio, make the previous history entry plain `/` before navigating to `/gallery`. Update the existing entry, without adding another home step, only once the door handoff commits. Treat this deliberate internal handoff separately from the browser exit confirmation in [Spec 03](03-basic-site-ui.md#2-routes-section-entry-and-back).
- On real Browser Back from that gallery visit, return to the **hero kiosk**, not the crossroads. Apply the normal kiosk readiness contract on return, even if the browser restores a cached portfolio document. Reset the branch, transient input, and any frozen transition before showing the kiosk; reuse ready assets where possible. Do not apply this reset to ordinary section hashes or full-screen view returns. A direct `/gallery` visit with no preceding portfolio entry does not create synthetic Back history.

## 6. File boundaries

```text
src/
  app/gallery/page.tsx                         # separate route scaffold for Spec 11
  features/portfolio/
    sections/CrossroadsSection.tsx             # in-site branch choices
    sections/ContactSection.tsx                # in-site contact actions
    sections/contact/ContactFooter.tsx         # footer within the Contact view
    sections/contact/GalleryDoorTransition.tsx # dark in-site handoff
    sections/contact/gallery-door.ts            # portal binding and scene motion
    rail/crossroads-travel.ts                   # branch paths and travel commands
    navigation/journey-history.ts              # extend existing history handling
content/                                       # published choices, Contact copy, and links
```

The rail controller remains the sole camera writer. Share only the travel mode, active stop, and branch state needed by the shell and UI. Keep per-frame motion in its runtime modules and route history in the shared navigation layer.

## 7. Verify before completing Spec 10

1. Reach the crossroads by normal scroll, direct hash, and dev `6`. Try repeated downward inputs: the camera stays at the choice point and neither branch runs. Choose Contact once, verify that arrival shows the booth, controls, and footer, then scroll up and verify the crossroads choices and backward travel are restored. Check direct Contact entry and dev `7`; neither goes to the closing view.
2. Test the navbar shortcut from the kiosk and a later stop, including during pull-in. Cancel without changing pose or selection. Confirm and verify a single remaining-path traversal at the bypass speed, with no intermediate activation, hash changes, photo wipe, or crossroads UI. Check that repeated input cannot interrupt or restart the move and that upward scroll from Contact works as usual.
3. Delay a required scenery group and check that travel holds within ready scenery, then resumes without triggering an intermediate section. Check both branches and the bypass under reduced motion, and verify the Contact controls and footer in portrait.
4. Choose Gallery and verify the door, covered handoff, and separate loader. Confirm in the network panel that nothing for `/gallery` was requested before entry. Use real Browser Back, including when the browser restores the portfolio document, and verify plain `/` opens at a ready kiosk without a stale choice, transition, or exit prompt.
