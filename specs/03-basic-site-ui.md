# Spec 03 — Basic Site UI

Build the shared in-site UI for the portfolio: both loading screens, the navbar, the résumé printer panel, and reusable interfaces for section interactions. Implement route entry and Back behavior and set up Velite and MDX for editable text. Start from [Base](01-base.md) and [Lazy Loading](02-lazy-loading.md); use [design.md](../design.md) for the visual language. The section specs supply their own content, scene interactions, and transition treatments.

## 1. UI boundaries

Follow the [design terminology](../design.md#71-overall-approach). **In-site UI** is presented as part of the website: overlays, controls, panels, or full-screen views. **In-world screen UI** is presented on a physical display in the 3D scene. A scene object can open an in-site dialogue; the puck's projected menu is an in-world interface without a screen.

Use the [in-site UI palette](../design.md#46-ui-palettes) for both loader surfaces, the résumé panel controls, and the cursor over device glass. Use the in-world UI palette for graphics rendered on a screen or projection and for interaction highlights drawn on the scene. The 3D résumé printer is a physical prop; its materials, indicator light, printed sheet and fallback silhouette stay outside both UI palettes.

Use the Base client shell to coordinate visibility and input. Put **each section's in-site UI in its own `.tsx` file** as that section is implemented. Give each distinct shared in-site UI its own `.tsx` file as well, with both the portfolio and gallery loaders as their own components. The page and client shell assemble these components; they do not contain their markup. Keep display composition, raycasting, and physical control animation outside the in-site components. If a transition connects the two interfaces, the section spec names the source and destination and defines when input passes between them.

```text
content/                             # editable copy and write-ups in MDX
velite.config.ts
public/loaders/
  artistozero.mp4                    # gallery loader motion logo
  artistozero.webp                   # gallery loader logo still
src/
  server/
    published-content.ts             # published Velite content
    PublishedContent.tsx             # markup for the crawler and AI-agent HTML response
  features/portfolio/
    PortfolioClient.tsx              # existing route coordinator
    portfolio-store.ts               # shared in-site UI and journey state
    navigation/
      section-entry.ts               # section hash to stop mapping
      journey-history.ts             # same-URL views, Back, and return handling
    ui/
      LoadingScreenHost.tsx          # connects loaders to app readiness
      PortfolioLoader.tsx            # initials loader component and controller
      portfolio-loader.css           # initials loader styling
      GalleryLoader.tsx              # art-account logo loader component and controller
      gallery-loader.css             # art-account logo loader styling
      StartupFailure.tsx            # portfolio failsafe outside the canvas
      Navbar.tsx
      SiteMenu.tsx                  # shared centered and right-side modal menus
      ConfirmationDialog.tsx
      ResumePanel.tsx
      ResumePrinter.tsx
      FullScreenView.tsx
      Dialogue.tsx
      WorldCursor.tsx                # shared in-site cursor and in-world selection feedback
    sections/                        # individual in-site section UI files, added in order
```

Keep URL and history state in the navigation layer. Use the existing Zustand store for cross-component state such as readiness, current section, active view, return snapshot, résumé panel state, and pending confirmation. Transient camera, pointer, and animation data stay with their runtime owners. The rail controller still owns all camera changes; UI issues commands rather than writing camera poses.

## 2. Routes, section entry, and Back

There are two visitor routes: `/` and `/gallery`. Use `#section` hashes on `/` for published section stops. Individual write-ups and other full-screen content have no visitor route or hash of their own. Keep the browser-side hash mapping in one place and map to stable stop IDs. The test-only closing view must never be an entry target.

- **Plain `/`:** Start at the kiosk.
- **Open or reload a valid section hash:** Ask the load coordinator for that stop, then reveal its ready view directly at the designated pose. Do not restore an open full-screen view on reload. An absent or unrecognized hash uses the normal kiosk entry.
- **Scroll travel:** Keep the URL aligned with settled section changes without adding a Back step at each stop. Opening and closing a full-screen view must leave its originating hash unchanged.
- **Open a full-screen in-site view on `/`:** Record the origin section, exact rail pose, and relevant selection. The normal view consumes one same-URL history step. Browser Back closes it and restores its origin without an exit prompt. If the view has a close action, use the same return path so the next Back does not close an already closed view.
- **A Life Beyond photos are the exception:** The first Browser Back leaves the photo view and its scroll position unchanged. The second exits to the originating 3D stop, with no exit prompt. Provide the history mechanism here; Spec 09 connects it to the photo view and owns its scroll entry and exit. That view has no on-screen close action.
- **Browser Back elsewhere on `/`:** Ask for confirmation before exit unless `NEXT_PUBLIC_PORTFOLIO_DEV=1`. Cancel keeps the current section, camera pose, and selection. Keep this guard separate from the same-document steps used to close views. Use browser confirmation for document exit where available; browsers control whether the prompt appears and what it says. Do not rely on canceling an already completed history traversal or guarantee a custom prompt for a browser-controlled exit.
- **Browser Back from `/gallery`:** Return to plain `/` at the hero kiosk by default, not to the crossroads. Spec 10 wires the route handoff so a browser-restored portfolio session does not override that return destination. Do not create or prefetch the gallery experience here.

**Browser history compatibility:** [Chromium can skip entries on browser Back](https://chromium.googlesource.com/chromium/src/+/HEAD/docs/history_manipulation_intervention.md) when a document adds history steps without qualifying user activation. Do not assume wheel or touch scrolling alone grants activation. Test both Back steps using the browser button or system gesture after scroll-only entry, including after an earlier Back/Forward traversal. If Chromium skips either photo step, the Spec 09 integration fails acceptance; passing with programmatic `history.back()` does not count.

### Full-screen view handoff

`FullScreenView.tsx` provides the shared in-site layer and focus handling. When a section's transition finishes and the flat view takes over from an in-world screen or another scene surface, suspend portfolio rendering and stop camera input. Keep the return snapshot and the required scene resources. On exit, restore the origin and selection, resume rendering, and reveal the world when the restored view is ready. Restore focus to the opening control where applicable. Section specs own how the camera and transition look; the shared shell owns input, render suspension, and return.

## 3. Loading screens

Implement **two independent loading screens**. Both loaders are self-contained React components: the portfolio loader (`PortfolioLoader.tsx` with `portfolio-loader.css`) and the gallery loader (`GalleryLoader.tsx` with `gallery-loader.css`). Each owns its markup, styling, and animation. The host only connects progress, readiness, and completion to the app. These are not additional portfolio routes. The host must not contribute its own Browser Back steps.

| Screen | What it presents | When it clears |
| --- | --- | --- |
| `PortfolioLoader.tsx` | Enlarged centered initials that fill as the opening becomes ready, then zoom into the portfolio. Hide the navbar while the loader is visible. | On normal `/` entry, run the exit after the opening scene, camera controls, and full first-gesture kiosk swipe are ready. For a direct section hash, wait for that stop's ready view and reveal it without an ascent. |
| `GalleryLoader.tsx` | The separate art-account logo animation. Use the art-account logo reference for its own treatment. | The gallery host clears it when its destination is ready. Prepare the component now; mount it only on explicit gallery entry once that route is wired. Never load it or its media from the main journey. |

Use the [load coordinator's readiness](02-lazy-loading.md#1-loading-and-readiness) rather than a timer to decide when to reveal. Animate progress toward work the coordinator has reported; completion of the animation alone cannot release the loader. Use the same loader for ordinary entry and benchmark capture. If required gallery startup work fails, keep its destination covered and offer Retry when that route is wired.

On `/`, show `StartupFailure.tsx` if WebGL cannot initialize, a required entry asset fails to load or prepare, or [WebGL context recovery](01-base.md#webgl-context-loss) fails. Show a brief HTML message with **Retry**, a direct **Résumé PDF** link to the same document used by the printer, and an **Email** link. Render it outside the canvas so the actions work without WebGL. Retry the same destination without changing the URL or adding a history step. Do not use this failsafe for normal loading, a travel hold, or a later scenery group failure. It is part of `/` and contains no alternate portfolio content.

Emit the loader-cleared signal after the exit transition is actually out of view. Spec 04 provides the full-swipe readiness signal; until then the temporary kiosk can be used to test the loader, but its startup does not count as **first usable hero**. Enable the reserved dev `Q` shortcut to test the main loader without adding a public route or contaminating an active benchmark. Keep Base's dev flag behavior.

## 4. Navbar and confirmation

Keep the navbar understated, with bold text. Place **`As`** in the top left, **Contact** and **Résumé** in the top right, and the subtle section counter in the bottom left. Use `in-site.text-inverse` for the `As` mark, button labels, counter, and focus rings. The `As` home link preserves the current hash and leaves the view in place when already on `/`. Keep its off-white fill at 80% opacity at rest. On hover, bring it to full opacity and reveal its glowing underline.

| Main-journey state | Contact and Résumé |
| --- | --- |
| Selected Work, More of My Work, Contact | 100% opacity |
| Other active stops, including kiosk, Experience, and crossroads | 40% opacity |
| Loading and the separate gallery experience | Hidden |

Each button individually goes to 100% on hover or keyboard focus. On hover, roll its letters upward in staggered order, even at stops where it is already fully opaque. On hover, a thin, softly glowing underline in `in-site.nav-glow` grows from left to right beneath the text of the `As` mark and both buttons, matching the duration and smooth ease-in-out motion of the letter rollover. When the pointer leaves, it retracts from right to left until it disappears. Keep the labels and underlines static when reduced motion is requested. Use the shared mechanical glove over the mark and both buttons on hover-capable pointers, with the lit variant on press and a native pointer fallback. Keep the rest of the navbar quiet. When a full-screen view owns input, the world and its navbar must not receive it.

**Contact** opens the shared confirmation dialogue. While it is open, hold the current pose through the rail controller and do not queue new travel input. Cancel leaves camera, section, and selection unchanged. Confirm issues a single request for the Contact bypass; Spec 10 implements continuous travel along the remaining rail at its distinct speed, without activating intermediate stops or showing the crossroads choice. Spec 03 provides the UI and command boundary. Do not substitute a jump to Contact before the bypass exists.

`ConfirmationDialog.tsx` owns the explicit Confirm and Cancel actions. It is distinct from `Dialogue.tsx`, which displays copy for object interactions.

### Shared in-site menus

Reuse `SiteMenu.tsx` for centered menus such as Contact and right-side menus such as Résumé. It owns modal focus and dismissal, and blurs and dims the full viewport behind the menu while keeping the menu itself sharp. The three menu color roles come from the in-site palette:

| Role | Default | Use |
| --- | --- | --- |
| Primary | `in-site.text-inverse` (off-white) | Menu surface |
| Secondary | `in-site.text-strong` (black) | Text, action labels and icons; also the source for backdrop dimming |
| Accent | Blend `in-site.text-strong` and `in-site.surface-highlight` (dark grey) | Thin visible border around the menu and its outlined controls, and keyboard focus outlines |

Keep secondary actions unboxed. Text actions reuse the navbar's staggered letter rollover on hover, including links; reduced motion keeps the labels still. Contact outlines **Confirm** and leaves **Cancel** unboxed.

## 5. Résumé panel and printer

Open an in-site panel that slides in from the **right**, **25% of the viewport width on desktop** and **the full viewport on mobile**. The 3D printer lives inside that panel. On mobile use the ordinary one-Back full-screen behavior. A desktop side panel is not a full-screen history step. Restore focus to Résumé when the panel closes.

Use the shared in-site menu appearance and backdrop. Give the circular Close control and **View PDF** the accent border, and leave **Download PDF** unboxed. Both PDF actions use the shared text rollover. The printer's physical materials are independent of the menu colors.

1. Show a 3D printer prop as the actionable object. Opening the panel does not print.
2. On activation, visibly feed paper out of the printer over approximately 3–4 seconds. A second activation during the animation must not start another print.
3. Once the print finishes, show separate **View** and **Download** actions for the résumé. If View opens another full-screen view on `/`, it uses the normal one-Back return to the panel.

**Asset needed:** the final printer model. If it has not been supplied, use a cuboid stand-in with an explicit paper exit point so the paper animation and controls can be kept when the model is swapped. Keep the real model as an outstanding asset, and use the actual résumé document for View and Download once supplied. This interaction does not depend on audio.

## 6. Object dialogue and cursors

- **`Dialogue.tsx`:** Reusable display-only text in the in-site UI for object interactions, sourced from Velite/MDX. It is not a confirmation, reading page, or navigation control. Do not add buttons or links unless the relevant section spec explicitly calls for them. Each section owns the object mapping, placement, and dismissal behavior. Showing display-only dialogue does not add a history step.

### Custom cursor

Use `experiments/solarpunk-cursor-demo-final.html` as the visual and interaction reference for the optional custom cursor in `WorldCursor.tsx`. Trial its solarpunk set over the portfolio: a fern for ordinary movement, a mechanical hand over actionable targets, and a lit accent on press. Trial the monochrome pixel arrow and hand over interactive device displays. The prototype's mode switch is for comparison only. Both variants are in-site pointer feedback; hovering over the kiosk glass can change the cursor's look without drawing a second pointer into the in-world screen UI.

- Use the study's CSS cursor images as the starting point. Align the hotspot with the fern tip, arrow tip, or index finger, and keep it stable between hover and press. Keep native fallbacks for ordinary movement and actionable targets, and leave text selection and other native editing cursors intact.
- Every actionable in-world target still gets a dedicated selection-hover cursor, even if the optional custom cursor for ordinary movement is dropped. Read the interaction system's current target rather than maintaining a separate hit map. Reset hover and press feedback on pointer exit or cancellation, or when the section or input owner changes.
- Apply the custom cursor only to hover-capable pointer input. Touch interactions and keyboard focus must work independently of it.

## 7. Velite and MDX

Set up a minimal validated content collection for editable text and one for write-ups. Use stable IDs to look up section copy, labels, dialogue, prompts, captions, and previews. Use MDX bodies for long-form content and structured fields where the same short text is needed in in-world screen UI and in-site UI. Add content fixtures as needed to prove the setup; section specs supply real copy. Do not treat fallback copy from scene bindings as the published content source.

- Make the Velite output available during development and before the app build consumes it. Keep drafts out of both the visitor experience and the published response.
- Keep the full content collection server-side. Pass the client UI only the text and view content it needs. Request the selected published write-up from the app server by its stable ID when opened; leave full write-up bodies out of the portfolio startup. Use a shared MDX component mapping for supported editorial elements.
- Connect Base's raw HTML response at `/` for recognized crawlers and AI agents to **all available published MDX**, including complete write-ups. Preserve the script-free response and its separation from the visitor experience. The exact HTML format will be defined separately.
- Keep photos and videos in Sanity per [Spec 02](02-lazy-loading.md#2-sanity-media-setup). MDX can reference media and contain its editable captions. Keep presentation separate from content: Fraunces for expressive and editorial headings, Atkinson Hyperlegible for in-world screen text and numerals throughout, and Plus Jakarta Sans for in-site UI and editorial body copy where applicable.

## 8. Verify before completing Spec 03

1. Open `/` and a valid section hash cold. Verify readiness drives each entrance, hash entry starts directly at its stop, and refresh does not reopen full-screen content. Check that the main route never requests the gallery loader or its logo media. Test the gallery loader component independently before its route is connected.
2. Use a test view to exercise one-Back close, the two-Back photo mode, restoration of pose and selection, and suspension of the render loop while a flat view is active. Verify the hash does not change and no exit prompt appears when closing a view. Check the exit confirmation and cancellation in supported browsers with the dev flag off, and verify that the prompt is skipped with it on. Recheck the gallery return with Spec 10.
3. Verify navbar contents and stop opacities during forward and reverse travel, and hover/focus behavior even at full opacity. Check that the `As` link preserves the current hash and view. Check both menus share the three color roles, full-viewport backdrop blur, outlined primary actions and rollover behavior. Check Contact cancel leaves the journey untouched and Confirm emits only one request.
4. Verify the printer sequence, View and Download, and the desktop/mobile panel widths. Check mobile Back returns to the originating view. Verify the selection cursor clears when an overlay or panel takes input and display-only dialogues add no actions or history steps.
5. Edit a content fixture and verify the intended UI reads the change. Check that opening a write-up loads only its published body and that no body ships with the initial portfolio. Verify that recognized crawler and AI-agent requests to `/` receive all published write-ups as raw HTML, with no drafts, scripts, or 3D startup. With dev mode off, confirm `Q` is inactive.
6. Open `/` with WebGL unavailable and confirm the failsafe appears and both links work. Then fail a required startup asset on a direct section entry, restore it, and check that Retry opens the requested stop without changing the history. Confirm the failsafe stays hidden during a successful load.
7. Check cursor hotspot alignment and hover/press feedback over scenery, actionable objects, and interactive glass. Verify the pointer stays visible if an image fails to load, text remains selectable with the native text cursor, and disabling the optional set leaves in-world selection feedback intact. Check touch and keyboard interactions independently.
