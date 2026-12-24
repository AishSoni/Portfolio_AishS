# Spec 03 — Basic Site UI

Build the shared in-site UI for the portfolio: both loading screens, the navbar, the résumé printer panel, and reusable interfaces for section interactions. Implement route entry and Back behavior and set up Velite and MDX for editable text. Start from [Base](01-base.md) and [Lazy Loading](02-lazy-loading.md); use [design.md](../design.md) for the visual language. The section specs supply their own content, scene interactions, and transition treatments.

## 1. UI boundaries

Follow the [design terminology](../design.md#71-overall-approach). **In-site UI** is presented as part of the website: overlays, controls, panels, or full-screen views. **In-world screen UI** is presented on a physical display in the 3D scene. A scene object can open an in-site dialogue; the puck's projected menu is an in-world interface without a screen.

Use the [in-site UI palette](../design.md#46-ui-palettes) for both loader surfaces, the résumé panel controls, and the cursor over device glass. Use the in-world UI palette for graphics rendered on a screen or projection and for interaction highlights drawn on the scene. The 3D résumé printer is a physical prop; its materials, indicator light, printed sheet and fallback silhouette stay outside both UI palettes.

Use the [Atomic Space Age design direction](../design.md#77-atomic-space-age-in-site-ui) for focused in-site menus. The Contact confirmation and Résumé sidebar are the reference implementations.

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
      LoadingScreenHost.tsx          # connects loaders to app readiness and the navbar mark target
      PortfolioLoader.tsx            # ribbon monogram loader component and controller
      portfolio-loader.css           # charcoal stage, ribbon shades, and monogram layers
      portfolio-ribbons.ts           # pure ribbon geometry, wave schedule, and closing retraction
      PortfolioMark.tsx              # shared As glyph for the loader and navbar
      portfolio-mark.css             # shared As glyph typography
      GalleryLoader.tsx              # art-account logo loader component and controller
      gallery-loader.css             # art-account logo loader styling
      StartupFailure.tsx            # portfolio failsafe outside the canvas
      Navbar.tsx
      SiteMenu.tsx                  # shared centered and right-side modal menus
      MenuStar.tsx                  # decorative eight-ray starburst
      RolloverLabel.tsx              # shared hover label treatment
      portfolio-ui.css               # shared leaf, banner and slanted action styles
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
- **Browser Back elsewhere on `/`:** Ask for confirmation before exit unless developer mode is enabled (see [Performance dashboard](01-base.md#4-performance-dashboard)). Cancel keeps the current section, camera pose, and selection. Keep this guard separate from the same-document steps used to close views. Use browser confirmation for document exit where available; browsers control whether the prompt appears and what it says. Do not rely on canceling an already completed history traversal or guarantee a custom prompt for a browser-controlled exit.
- **Browser Back from `/gallery`:** Return to plain `/` at the hero kiosk by default, not to the crossroads. Spec 10 wires the route handoff so a browser-restored portfolio session does not override that return destination. Do not create or prefetch the gallery experience here.

**Browser history compatibility:** [Chromium can skip entries on browser Back](https://chromium.googlesource.com/chromium/src/+/HEAD/docs/history_manipulation_intervention.md) when a document adds history steps without qualifying user activation. Do not assume wheel or touch scrolling alone grants activation. Test both Back steps using the browser button or system gesture after scroll-only entry, including after an earlier Back/Forward traversal. If Chromium skips either photo step, the Spec 09 integration fails acceptance; passing with programmatic `history.back()` does not count.

### Full-screen view handoff

`FullScreenView.tsx` provides the shared in-site layer and focus handling. When a section's transition finishes and the flat view takes over from an in-world screen or another scene surface, suspend portfolio rendering and stop camera input. Keep the return snapshot and the required scene resources. On exit, restore the origin and selection, resume rendering, and reveal the world when the restored view is ready. Restore focus to the opening control where applicable. Section specs own how the camera and transition look; the shared shell owns input, render suspension, and return.

## 3. Loading screens

Implement **two independent loading screens**. Both loaders are self-contained React components: the portfolio loader (`PortfolioLoader.tsx` with `portfolio-loader.css` and `portfolio-ribbons.ts`) and the gallery loader (`GalleryLoader.tsx` with `gallery-loader.css`). Each owns its markup, styling, and animation. The host only connects readiness and completion, plus the real navbar mark target for the portfolio loader's handoff. These are not additional portfolio routes. The host must not contribute its own Browser Back steps.

| Screen | What it presents | When it clears |
| --- | --- | --- |
| `PortfolioLoader.tsx` | A flat charcoal stage with a centered white `As` monogram and seven ribbon bands running behind it. Readiness starts the closing ribbons and the `As` hands off into the real top-left navbar as the stage fades to the scene. No spinner, percentage, or progress fill. | On normal `/` entry, after the opening scene, camera controls, and full first-gesture kiosk swipe are ready, finish the closing ribbons, solo hold, and `As` handoff. A direct section hash skips ribbons and runs a shortened handoff once that stop is ready. |
| `GalleryLoader.tsx` | The separate art-account logo animation. Use the art-account logo reference for its own treatment. | The gallery host clears it when its destination is ready. Prepare the component now; mount it only on explicit gallery entry once that route is wired. Never load it or its media from the main journey. |

**Portfolio loader sequence**

1. **Charcoal stage and monogram.** Use `in-site.surface-inverse` for the flat stage. Center the white `in-site.surface-highlight` `As` in Fraunces with the same glyph typography as the navbar, provided by `PortfolioMark.tsx`. A duplicate glyph in the stage colour with a `-webkit-text-stroke` keyline sits behind the white face so the monogram stays crisp where ribbons pass behind it. The monogram fades and lifts in; it never fills and has no progress indicator.
2. **Ribbon field.** Draw seven equal-width flat bands on a transparent Canvas 2D layer behind the monogram and its keyline. Derive all seven ribbon shades in `portfolio-loader.css` from existing in-site tokens. Keep clean charcoal gaps at 72% of a band's width, with no gradients, shadows, blur or rounded caps on the ribbons. Above the monogram's lower shoulder the bands run as gathered parallel stems; below it they bend outward into a fan. The fan spans 60% of the viewport width in landscape and 82% in portrait, and the portrait stem bundle uses a wider spread so it still reads behind the `As`.
3. **Waves and relay.** Bands launch on staggered offsets with the centre leading and outer bands starting about 0.2 seconds later; inner bands also travel faster. Each wave stays attached to the bottom edge until its head leaves the top, then its tail detaches. The next wave enters from the bottom before the previous wave's tails disappear. Use smooth easing with no bounce or overshoot, and keep every segment in a band ordered so a newer wave never touches or overtakes an older one.
4. **Closing retraction.** Readiness blocks new looping waves and starts one fresh closing wave per band. Outer bands clear first and the centre stub lingers longest before slipping out; the final exit is bounded and continuous, with no flash or fade. Keep all geometry, scheduling and closing maths in `portfolio-ribbons.ts` with unit coverage for layout, centre-led entry, relay ordering, continuity, clearance order and completion time.
5. **Solo hold and As handoff.** After the last ribbon clears, hold only the `As` on charcoal for a short beat. Mount the real navbar beneath the loader as an inert, visually hidden measurement target. Measure the actual navbar glyph with `PortfolioMark`, then animate the loader `As` and keyline stack into that exact rectangle with a translate-and-scale handoff. Dissolve the charcoal keyline early, let the glyph adopt `in-site.text-inverse` at 80% opacity as it lands, and fade the charcoal backdrop to the already-rendered scene during the move. On landing, unmount the loader and activate the real navbar; the mark is already in place.
6. **Entry modes.** Normal entries always run the ribbon sequence, even when assets are already ready, using a minimum ribbon lead before the closing waves. Direct section hashes skip ribbons and run the shortened handoff. Under `prefers-reduced-motion`, skip ribbon waves and monogram travel and finish with a brief fade.

Use the [load coordinator's readiness](02-lazy-loading.md#1-loading-and-readiness) rather than a timer to decide when to reveal. Readiness triggers the closing waves; the ribbon loop itself never implies that assets are ready, and finishing an animation alone cannot release the loader. Use the same loader for ordinary entry and benchmark capture. If required gallery startup work fails, keep its destination covered and offer Retry when that route is wired.

On `/`, show `StartupFailure.tsx` if WebGL cannot initialize, a required entry asset fails to load or prepare, or [WebGL context recovery](01-base.md#webgl-context-loss) fails. Show a brief HTML message with **Retry**, a direct **Résumé PDF** link to the same document used by the printer, and an **Email** link. Render it outside the canvas so the actions work without WebGL. Retry the same destination without changing the URL or adding a history step. Do not use this failsafe for normal loading, a travel hold, or a later scenery group failure. It is part of `/` and contains no alternate portfolio content.

Emit the loader-cleared signal only after the closing ribbons, solo hold, `As` handoff and backdrop fade finish and the loader has unmounted, leaving the real navbar mark active in place. Spec 04 provides the full-swipe readiness signal; until then the temporary kiosk can be used to test the loader, but its startup does not count as **first usable hero**. Enable the reserved dev `Q` shortcut to replay the full normal loader sequence without adding a public route or contaminating an active benchmark. Keep Base's dev flag behavior.

## 4. Navbar and confirmation

Keep the navbar understated, with bold text. Place **`As`** in the top left, **Contact** and **Résumé** in the top right, and the subtle section counter in the bottom left. Use `in-site.text-inverse` for the `As` mark, button labels, counter, and focus rings. The `As` home link preserves the current hash and leaves the view in place when already on `/`. Keep its off-white fill at 80% opacity at rest. On hover, bring it to full opacity and reveal its glowing underline.

The navbar `As` and the loader `As` use the same `PortfolioMark.tsx` glyph typography. Once the portfolio is ready, mount the real navbar beneath the loader as an inert, hidden layout target so the loader can measure the actual mark and land on it exactly. When the loader unmounts, the mark takes over in place with no shift; the Contact and Résumé actions and the section counter fade in, and the navbar becomes interactive. Under reduced motion, reveal those controls without a fade.

| Main-journey state | Contact and Résumé |
| --- | --- |
| Selected Work, More of My Work, Contact | 100% opacity |
| Other active stops, including kiosk, Experience, and crossroads | 40% opacity |
| Loading and the separate gallery experience | Hidden |

Each button individually goes to 100% on hover or keyboard focus. On hover, roll its letters upward in staggered order, even at stops where it is already fully opaque. On hover, a thin, softly glowing underline in `in-site.nav-glow` grows from left to right beneath the text of the `As` mark and both buttons, matching the duration and smooth ease-in-out motion of the letter rollover. When the pointer leaves, it retracts from right to left until it disappears. Keep the labels and underlines static when reduced motion is requested. Use the shared mechanical glove over the mark and both buttons on hover-capable pointers, with the lit variant on press and a native pointer fallback. Keep the rest of the navbar quiet. When a full-screen view owns input, the world and its navbar must not receive it.

**Contact** opens the shared confirmation dialogue. While it is open, hold the current pose through the rail controller and do not queue new travel input. Cancel leaves camera, section, and selection unchanged. Confirm issues a single request for the Contact bypass; Spec 10 implements continuous travel along the remaining rail at its distinct speed, without activating intermediate stops or showing the crossroads choice. Spec 03 provides the UI and command boundary. Do not substitute a jump to Contact before the bypass exists.

`ConfirmationDialog.tsx` shows **Let's Talk** as the heading on the left of the amber banner, with the starburst on the right. The cream body contains the prompt and paired actions: mint **Go Back** on the left with a back arrow and gold **Contact Now** on the right with a forward arrow. **Go Back** receives initial focus; Escape follows the same cancel behavior. Keep the visible heading and prompt associated with the dialog's accessible name and description. Use `Dialogue.tsx` separately for display-only object copy.

### Shared in-site menus

Reuse `SiteMenu.tsx` for centered menus such as Contact and right-side menus such as Résumé. It provides modal focus and Escape handling. Menu styles blur and dim the full viewport behind the menu while keeping the menu itself sharp. Build the shared Atomic Space Age appearance with these pieces:

| Shared piece | Where it lives | Use |
| --- | --- | --- |
| Leaf surface and banner | `portfolio-menu-leaf` and `portfolio-menu-banner` in `portfolio-ui.css` | Cream surface, dark text, amber banner and the in-site focus colour. The centered dialog and sidebar set their own radii to fit their placement. |
| Starburst | `MenuStar.tsx` | Decorative eight-ray mark, sized to the banner. Hide it from assistive technology. |
| Paired actions | `portfolio-slanted-actions` and `portfolio-menu-action` in `portfolio-ui.css` | Two filled actions with lightly rounded upright outer edges and sharp diagonal inner edges. `data-emphasis="primary"` selects gold; the other action uses mint. Shape follows position, so either side can be primary. |
| Rollover labels | `RolloverLabel.tsx` | Reuse the navbar's staggered letter rollover on hover for buttons and links. Keep visible labels still under reduced motion and give each control a stable accessible name. |

Keep keyboard focus visible on both fills and any icon-only controls. Use the shared styles from each menu rather than redrawing the star or action shapes locally.

## 5. Résumé panel and printer

Open an in-site panel that slides in from the **right**, **25% of the viewport width on desktop** with a small top and bottom inset, and **the full viewport on mobile**. On mobile use the ordinary one-Back full-screen behavior. A desktop side panel is not a full-screen history step. Restore focus to Résumé when the panel closes.

Place the starburst at the left of the amber leaf header and an outlined **×** at the right. The close control has asymmetric corners, receives initial focus, and is named **Close résumé**. Place the printer across the amber area below those controls, above the cream preview. Separate the footer from the preview with a fine divider. Keep the printer's physical materials independent of the menu colours.

1. Show the 3D printer as the actionable object and invite the visitor to activate it in the footer. Opening the panel does not print.
2. On activation, show **Printing** in the footer and feed out the paper over about 3.6 seconds. A second activation must not restart the animation. With reduced motion, reveal the finished state without the feed animation.
3. Once printing finishes, settle the first-page preview at a slight clockwise angle below the printer. Show **Here you go!** above gold **View PDF** on the left and mint **Download PDF** on the right, with distinct view and download icons. Stack the actions if the panel is too narrow to keep the labels readable.
4. Both the preview sheet and **View PDF** open the PDF viewer. Closing the viewer returns to the panel. **Download PDF** downloads the same document.

**Asset needed:** the final printer model. Keep the stand-in's explicit paper exit point so the animation and controls can be retained when it is replaced. The preview and PDF actions use the published résumé document. This interaction does not depend on audio.

## 6. Object dialogue and cursors

- **`Dialogue.tsx`:** Reusable display-only text in the in-site UI for object interactions, sourced from Velite/MDX. It is not a confirmation, reading page, or navigation control. Do not add buttons or links unless the relevant section spec explicitly calls for them. Each section owns the object mapping, placement, and dismissal behavior. Showing display-only dialogue does not add a history step.

### Custom cursor

Use `experiments/solarpunk-cursor-demo-final.html` as the visual and interaction reference for the optional custom cursor in `WorldCursor.tsx`. Trial its solarpunk set over the portfolio: a fern for ordinary movement, a mechanical hand over actionable targets, and a lit accent on press. Trial the monochrome pixel arrow and hand over interactive device displays. The prototype's mode switch is for comparison only. Both variants are in-site pointer feedback; hovering over the kiosk glass can change the cursor's look without drawing a second pointer into the in-world screen UI.

- Use the study's CSS cursor images as the starting point. Align the hotspot with the fern tip, arrow tip, or index finger, and keep it stable between hover and press. Keep native fallbacks for ordinary movement and actionable targets, and leave text selection and other native editing cursors intact.
- Every actionable in-world target still gets a dedicated selection-hover cursor, even if the optional custom cursor for ordinary movement is dropped. Read the interaction system's current target rather than maintaining a separate hit map. Reset hover and press feedback on pointer exit or cancellation, or when the section or input owner changes.
- Apply the custom cursor only to hover-capable pointer input. Touch interactions and keyboard focus must work independently of it.
- Keep the fern over the Contact confirmation and résumé printer menus and their backdrops. Use the glove over enabled buttons and links, with its lit variant on press. Keep the native text cursor over selectable menu copy.
- Pair the mechanical glove's press state with a subtle cartoon click burst only over actionable in-world objects. On a primary press, spawn a fresh burst at the pointer coordinates. Use 7–8 separate straight strokes, each built from two overlapping round-capped SVG lines: a 1.6px white core over a 4px black outline (1.2px of outline on each side), using the in-site outline and highlight tokens. Randomize stroke length (8–22px), initial distance from the pointer (6–13px), outward travel (9–18px), angular spacing, and duration (240–340ms). Keep the ring uneven rather than radially symmetrical. Animate a rapid initial extension, then a short outward drift and quick fade-out. Do not add curves, glow, shadows, a central flash, extra particles, or elastic overshoot. Keep the temporary full-viewport SVG overlay from intercepting pointer events, and remove it once the final stroke animation ends. Skip the burst for touch, non-hover input, reduced motion, and whenever the glove is not the active cursor.

## 7. Velite and MDX

Set up a minimal validated content collection for editable text and one for write-ups. Use stable IDs to look up section copy, labels, dialogue, prompts, captions, and previews. Use MDX bodies for long-form content and structured fields where the same short text is needed in in-world screen UI and in-site UI. Add content fixtures as needed to prove the setup; section specs supply real copy. Do not treat fallback copy from scene bindings as the published content source.

- Make the Velite output available during development and before the app build consumes it. Keep drafts out of both the visitor experience and the published response.
- Keep the full content collection server-side. Pass the client UI only the text and view content it needs. Request the selected published write-up from the app server by its stable ID when opened; leave full write-up bodies out of the portfolio startup. Use a shared MDX component mapping for supported editorial elements.
- Connect Base's raw HTML response at `/` for recognized crawlers and AI agents to **all available published MDX**, including complete write-ups. Preserve the script-free response and its separation from the visitor experience. The exact HTML format will be defined separately.
- Keep photos and videos in Sanity per [Spec 02](02-lazy-loading.md#2-sanity-media-setup). MDX can reference media and contain its editable captions. Keep presentation separate from content: Fraunces for expressive and editorial headings, Atkinson Hyperlegible for in-world screen text and numerals throughout, and Plus Jakarta Sans for in-site UI and editorial body copy where applicable.

## 8. Verify before completing Spec 03

1. Open `/` and a valid section hash cold. Verify readiness drives each entrance, hash entry starts directly at its stop, and refresh does not reopen full-screen content. On plain `/`, check that the charcoal stage, centred `As`, seven-ribbon staggered waves and closing retraction run in that order, including on a warm cached load; the `As` and its keyline must stay legible over every ribbon. Confirm the ribbons relay without touching or overtaking an older wave, the outer bands clear before the centre stub, and readiness never shows a fill or percentage. After the solo hold, verify the `As` lands exactly on the real navbar mark with no jump or flicker as the stage fades to the scene and the other navbar controls fade in. Replay the full sequence with the dev `Q` shortcut, check a direct hash skips ribbons, and check reduced motion skips ribbon waves and monogram travel. Check that the main route never requests the gallery loader or its logo media. Test the gallery loader component independently before its route is connected.
2. Use a test view to exercise one-Back close, the two-Back photo mode, restoration of pose and selection, and suspension of the render loop while a flat view is active. Verify the hash does not change and no exit prompt appears when closing a view. Check the exit confirmation and cancellation in supported browsers with the dev flag off, and verify that the prompt is skipped with it on. Recheck the gallery return with Spec 10.
3. Verify navbar contents and stop opacities during forward and reverse travel, and hover/focus behavior even at full opacity. Check that the `As` link preserves the current hash and view. Check that both menus share the leaf styling, starburst, full-viewport backdrop blur, gold/mint fills and diagonal action edges. Verify that rollover labels stay still under reduced motion. Verify **Let's Talk** sits in the amber banner, **Go Back** leaves the journey untouched, and **Contact Now** emits only one request.
4. Verify the printer sequence and reduced-motion finish, the angled preview, and both PDF actions. Check the desktop inset and mobile full-screen layout, with no clipped labels at narrow widths. Verify the PDF viewer returns to the panel and mobile Back closes the panel and restores focus to Résumé. Verify the selection cursor clears when an overlay or panel takes input and display-only dialogues add no actions or history steps.
5. Edit a content fixture and verify the intended UI reads the change. Check that opening a write-up loads only its published body and that no body ships with the initial portfolio. Verify that recognized crawler and AI-agent requests to `/` receive all published write-ups as raw HTML, with no drafts, scripts, or 3D startup. With dev mode off, confirm `Q` is inactive.
6. Open `/` with WebGL unavailable and confirm the failsafe appears and both links work. Then fail a required startup asset on a direct section entry, restore it, and check that Retry opens the requested stop without changing the history. Confirm the failsafe stays hidden during a successful load.
7. Check cursor hotspot alignment and hover/press feedback over scenery, actionable objects, and interactive glass. Confirm the glove click burst appears only on in-world glove presses, uses 7–8 straight white-cored, black-outlined strokes, varies each press, never blocks pointer input, and removes its SVG after the animation. Verify that navbar presses retain the lit glove without the burst, the pointer stays visible if an image fails to load, text remains selectable with the native text cursor, and disabling the optional set leaves in-world selection feedback intact. Check touch and keyboard interactions independently.
