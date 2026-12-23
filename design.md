# Portfolio — Design Document

**Status:** Art direction established; environment modelled and exported; runtime implementation pending  
**Document scope:** Experience design, environment, rendering, typography, iconography, UI/UX, motion, colour, lighting, audio and technical constraints  
**Working concept:** A journey through a working conservatory

---

## 1. Project vision

Create a personal portfolio that is experienced as a journey through a designed, inhabited-feeling 3D environment rather than as a conventional sequence of web sections. The visitor ascends a broad ribbon stair around a central sakura in a working conservatory courtyard, encountering scenes, physical interfaces and personal moments that introduce the portfolio owner, their work, experiences, interests and ambitions.

The experience should communicate both technical ability and personal character. Engineering, design and creative work are presented through a cohesive environment rather than through a collection of unrelated visual effects. The portfolio should feel deliberate, expressive and memorable without sacrificing the usefulness of a conventional portfolio for recruiters or other visitors looking for specific information.

The world is the medium for discovery and atmosphere. Dedicated flat pages provide the space for detailed reading and layered graphic compositions. Visitors can move between these two modes and return to the same point in their journey.

### 1.1 Emotional objectives

- Warm, wholesome, optimistic and inviting.
- Cinematic and visually distinctive without becoming sombre or oppressive.
- Personal without relying on extensive self-description.
- Technologically sophisticated without looking like a generic futuristic dashboard or a dystopian game interface.
- Visually complex through composition, lighting, silhouettes and environmental detail rather than expensive photorealism.

### 1.2 Design principles

- **Rich environment, quiet navigation.** Leave the scenery room to breathe. Bring out the [Atomic Space Age](#77-atomic-space-age-in-site-ui) character in focused in-site interactions such as a confirmation or the résumé panel.
- **The journey is encouraged, not enforced.** Visitors should be able to find important work, experience, résumé and contact information without completing every visual sequence.
- **Performance informs style.** Geometry, shading, lighting and textures should be designed together to achieve visual richness within realistic browser budgets.
- **The world provides discovery; flat pages provide depth.** Long-form content does not need a continuously rendering 3D backdrop.
- **Interaction should feel physical.** Objects, displays and machinery should respond in ways that are consistent with their visual design.
- **The experience works in silence.** Audio is not required to understand or enjoy any section.

---

## 2. World and environmental art direction

### 2.1 Core aesthetic

The environment combines three complementary visual styles:

| Influence | Role in the environment |
|---|---|
| Eco-brutalism | Monumental structure, architectural geometry, concrete surfaces, strong spatial organization and economical modelling. |
| Overgrown aesthetics | Organic silhouettes, visual density, vegetation, hanging plants and environmental detail. |
| Mediterranean solarpunk | Warmth, optimism, sustainable technology, sun-kissed colours and a sense of coexistence between nature and human infrastructure. |

Eco-brutalism on its own risks appearing dry or depressing, particularly under moody cinematic PBR lighting. Overgrowth softens and enriches the structure, while solarpunk determines the emotional character of the world. None of the three should dominate to the point of erasing the others.

The intended result is a piece of optimistic future infrastructure: a designed habitat with practical technology, abundant plant life and recognizable human-scale spaces. It should not resemble an abandoned ruin, a luxury botanical hotel or a generic neon science-fiction environment.

### 2.2 Architectural language

- The ascending ribbon stair — broad curved flights and landings wrapping a central sakura — is the organizing architectural element and the primary route through the experience.
- Use strong structural forms, large planar surfaces, bridges, landings, openings and layered sightlines across the courtyard.
- Introduce softer, more organic contours selectively, particularly where they serve spatial composition or contrast with angular structural forms.
- Use architecture to frame the camera's view, provide negative space for typography and create recognizable pools of sunlight and shadow.
- Concentrate visual detail around important scenes and objects rather than modelling every surface to the same level of complexity.
- Maintain a distinction between monumental structural elements and intimate, human-scale details.
- A distant solarpunk backdrop — skyline rings, fields, orchard and solar rows, wind turbines and airships, with a tower ring on the horizon — situates the courtyard within a living, sustainable region.

### 2.3 Vegetation and environmental detail

Overgrowth should generally read as cultivated abundance rather than neglect. Hanging vines, shrubs, planters and foliage can soften concrete structures, add depth and enrich silhouettes without requiring expensive architectural ornamentation.

Potential environmental details include exposed pipes, irrigation systems, solar equipment, cables, ventilation machinery, functional signage and physical terminals. These are worldbuilding opportunities rather than mandatory assets. They should imply that the environment was designed to support everyday life.

Vegetation is installed as cultivated ivy colonies and trough or hung planters, placed against checked sightlines so foliage softens the structure without blocking key compositions.

### 2.4 Visual references

The discussion established the following references as useful sources of inspiration, not assets to reproduce:

| Reference | Relevant qualities |
|---|---|
| User-provided solarpunk reference | Colourful, tangible infrastructure, practical technology, optimistic environmental storytelling. |
| User-provided organic brutalist reference | Sculptural concrete, organic openings and warm architectural forms. |
| User-provided overgrown architectural reference | Multi-level spatial organization, bridges, staircases, vegetation and convincing structure. |
| *Viewfinder* | Solarpunk and brutalist visual language, colourful plant life against concrete. |
| *RiME* | Stylized architectural lighting, Mediterranean atmosphere and strong compositions. |
| *Sable* | Illustrative shading, coloured shadows and understated interface integration. |
| *The Secret World of Arrietty* | Warmth, foliage, natural light and a sense of abundant life. |
| *The Outer Worlds* | Retro-industrial graphics and Western mythical influences for in-world screen interfaces. |

The reference hierarchy is architectural structure first, organic detail second, and solarpunk mood and technology as the unifying worldbuilding language.

---

## 3. Rendering and visual fidelity

### 3.1 Rendering approach

The portfolio will use stylized cel shading rather than pursuing photorealistic PBR fidelity. The custom WebGL shading language is intended to give the environment an illustrative quality and a recognizable visual identity.

| Rendering dimension | Direction |
|---|---|
| Geometry | Moderately complex, carefully optimized models with deliberate silhouettes. |
| Textures | Simple, restrained textures; avoid unnecessary high-frequency material detail. |
| Shading | Stylized cel shading with strong light and shadow separation. |
| Lighting | Golden-hour directional lighting with defined hard-edged shadows. |
| Vegetation | Stylized and visually abundant; use efficient repetition and instancing where appropriate. |
| Highlights | Animated contours on interactable objects, integrated with the cel-shaded presentation. |
| Atmospherics | Optional; only retain effects that justify their performance cost. |
| Post-processing | Optional bloom, the Orton Effect and a final vignette that frames the image without obscuring the scene; each has its own enable control, dev tuning and saved per-device preset values. |

The goal is to achieve style, complexity and performance together, not to imitate a photorealistic render using insufficient resources.

### 3.2 Geometry and texture budgeting

A per-model size budget will be established during asset prototyping. Download size alone is not a complete measure of rendering cost. The scene-level budget must also account for:

- Visible geometry and triangle count.
- Draw calls and material count.
- Texture resolution and GPU memory.
- Foliage overdraw and transparency.
- Shadow rendering cost.
- Shader complexity and post-processing overhead.
- Asset loading and decoding time.

Spend geometric detail on recognizable silhouettes, sculptural architecture, important interactive props and vegetation that appears close to the camera. Simplify distant, repeated or rarely visible elements.

The   camera route provides an optimization advantage: the range of intended viewpoints is known in advance, so the level of detail and asset visibility can be planned around actual compositions.

Exact asset budgets, shading bands, texture formats and performance thresholds are not yet locked. They should be derived from representative scenes on target devices.

---

## 4. Colour and lighting

### 4.1 Environmental palette

The chosen direction is **Mediterranean solarpunk with golden-hour, sun-kissed lighting**. The environment should feel consistently warm, wholesome and inviting.

The base palette should draw from warm concrete, cream stone, sandstone, terracotta, olive and other natural greens, with complementary cool tones providing visual balance.

The following swatches are exploratory starting points from the design discussion, not final colour tokens:

| Role | Example colours |
|---|---|
| Architecture | `#F1DFC0`, `#DDC39D`, `#C4AC8B` |
| Terracotta and natural accents | `#B17A58`, `#BD7253`, `#D89759` |
| Vegetation | `#354F3B`, `#577444`, `#81984F`, `#A9B968` |
| Sunlight and warm highlights | `#FFE3A6`, `#E7B764`, `#F5E5BC` |
| Cooler environmental shadows | `#424C61`, `#657488`, `#89939C` |

These values should be tested against the actual shader, lighting and tone mapping. The intended visual relationships are more important than the individual hex values.

### 4.2 Lighting direction

Cinematic lighting primarily means strong compositions and clearly defined hard shadow lines. It does not require expensive photorealistic lighting or extensive atmospheric effects.

- Golden-hour sunlight provides the dominant warm light.
- Architectural openings, overhangs and structural elements shape the light into clear, graphic forms.
- Shadows should retain enough colour and readability to avoid oppressive darkness.
- Cool ambient or shadow tones counterbalance the warmth of direct sunlight.
- Atmospheric depth, fog, volumetric rays, bloom, the Orton Effect, vignette and other enhancements are conditional on performance and visual benefit.
- The environment should already be visually convincing without optional post-processing effects.

A stationary or otherwise spatially consistent sun is a sensible starting point. Variations between scenes can be created through architecture, exposure, composition and material placement rather than requiring a time-of-day simulation.

The exported scene carries baked ambient occlusion, which the cel shader should use to attenuate ambient light only, alongside a dominant directional sun. Cel-shading colour ramps and selective dynamic shadows remain implementation options, not mandatory technical decisions.

### 4.3 Emissive and interactive colours

In-world emissive objects, icons and interaction highlights should generally use cool hues complementary to the golden-hour oranges and yellows. This is essential to avoid bathing the entire viewport in warmth.

For scene lighting and physical emissives, tune the colour with the environment and renderer. For interactive graphics on a display or projection, use the [in-world UI palette](#46-ui-palettes).

| In-world UI role | Palette token |
|---|---|
| Primary technology and interaction | `in-world.interaction-primary` |
| Secondary interaction | `in-world.interaction-secondary` |

Emissives should remain localized and controlled. They can identify interactable objects, displays or machinery without becoming a dominant source of environmental light. These specific hue assignments remain provisional.

### 4.4 Flat editorial and layered pages

Flat pages should use restrained, pastel versions of the environmental palette. This maintains a visual relationship with the 3D world while giving text-heavy compositions more breathing room.

| Environmental family | In-site palette treatment |
|---|---|
| Sandstone and concrete | `in-site.surface-default` and `in-site.text-inverse` |
| Terracotta and golden highlights | Tint `in-site.detail-accent` or `in-site.indicator-emphasis` with `in-site.surface-default` |
| Olive and vegetation | `in-site.detail-muted` |
| Cool technology and shadows | Tint `in-site.focus-ring` with `in-site.text-inverse` |

These pastels are for surfaces and supporting graphics. Body copy and controls should use the text and interaction tokens with sufficient contrast against their surface.

### 4.5 Special colour progression: A Life Beyond Academics

This section is the deliberate exception to the otherwise warm editorial palette.

As the visitor progresses horizontally through the photography section, the surrounding design gradually moves from warm editorial tones to cooler, more neutral tones before returning to the 3D world.

- Entry: warm, sun-kissed and softly nostalgic.
- Midpoint: restrained, increasingly neutral tones.
- Exit: cooler, quieter and more neutral colours.
- Return: re-entry into the warm golden-hour environment.

The progression should be tied to horizontal scroll position and should work in reverse when scrolling backwards. Apply the change primarily to backgrounds, graphic accents and supporting typography. Preserve the natural colour of photographs unless a separate photographic treatment is deliberately chosen.

Interpolate from `in-site.photo-entry` to `in-site.photo-exit`. Derive any softer intermediate stops by blending those endpoints with `in-site.surface-default` or `in-site.text-inverse`.

### 4.6 UI palettes

Use two independent sources of truth for UI colours. The [presentation boundary in §7.1](#71-overall-approach) determines which applies, even when the two interfaces share copy or layout.

| Interface | Source | Usage |
|---|---|---|
| In-site UI | [`src/palettes/in-site.json`](src/palettes/in-site.json) | Website controls, text over the scene, loader surfaces, dialogues, résumé panel controls, cursors, full-screen pages and site-side transition effects. Pair `in-site.surface-default` with `in-site.text-primary` and `in-site.surface-inverse` with `in-site.text-inverse`. Use `in-site.focus-ring` for general focus rings. The navbar uses `in-site.text-inverse` for its mark, counter, button labels, and focus rings. Use `in-site.nav-glow` for the navbar's softly glowing hover underlines. |
| In-world UI | [`src/palettes/in-world.json`](src/palettes/in-world.json) | Graphics on device screens and projections, including the radial menu. Start with `in-world.display-surface` and `in-world.display-text`. Blend them for subdued panels or labels, and reuse `in-world.display-surface` for text on light interaction fills. Check contrast through the actual camera, lighting, and display effects. |

CSS uses `var(--in-site-<token>)`. Canvas or 3D code uses the matching palette when it draws UI graphics. Keep in-world UI graphics and display effects in an `in-world-ui/` or display module. Reuse the base colours; derive gradients, tints, opacity and state changes from those colours rather than adding tokens per component or state. In a transition between surfaces, each side can retain the same layout and copy while using its own palette.

Site cursors stay in-site even when hovering on device glass. The [glove cursor's click burst](specs/03-basic-site-ui.md#custom-cursor) plays only when pressing an actionable in-world object with the glove active. In-site controls can show the lit glove on press without a burst. The burst uses `in-site.text-strong` for each stroke's outline and `in-site.surface-highlight` for its white core. A contour rendered on a scene object is a world interaction highlight. Physical objects such as the 3D résumé printer keep their own material, texture and lighting colours, even when displayed inside a site panel. The palettes also exclude environmental materials, physical controls, signage, and the colours inside photographs, video, PDFs, brand artwork and exported standby textures. Native control defaults and system accessibility colours may still come from the browser.

Name tokens for their role so their values can change without renaming them. In design documents and specs, reference tokens as `in-site.<token>` or `in-world.<token>` rather than copying colour values. Edit the palette first, run `npm run palettes:generate` to refresh the checked-in CSS and cursor SVGs, and verify with `npm run palettes:check`. Keep the two palettes independent.

---

## 5. Typography

Three font families are selected, each with a distinct purpose. The existing custom nameplate and initials remain personal branding assets rather than additional general-purpose typefaces.

| Typeface | Primary role |
|---|---|
| Fraunces | Headings, personality, personal statements and expressive typography. |
| Plus Jakarta Sans | In-site UI, editorial body text and functional communication. |
| Atkinson Hyperlegible | In-world screen UI, signage and numerical typography throughout the portfolio. |

### 5.1 Fraunces

Fraunces provides warmth and character against the structured architecture and functional interfaces. It should be used selectively for expressive and personalized moments.

Personal thoughts, quotations and philosophical statements are specifically intended to use **enlarged, lightest-weight italic Fraunces**. These should read as cinematic statements within a composition, not as oversized body paragraphs.

| Role | Starting weight |
|---|---|
| Thoughts, quotations and personal statements | 100 italic |
| Section headings | 400–500 |
| Project titles | 500–600 |
| Rotating word menu | 400–500 |

Fraunces' other variable axes, including optical size and softness, may be refined once actual compositions exist. The sizes and heading weights above are suggestions rather than immutable tokens.

### 5.2 Plus Jakarta Sans

Plus Jakarta Sans maintains the aesthetic without drawing undue attention to itself. It should allow the scene and expressive typography to breathe.

| Role | Starting weight |
|---|---|
| Body copy and write-ups | 400 |
| Website controls and links | 500 |
| Primary actions and editorial subheadings | 600 |
| Secondary information | 300–400, subject to contrast and readability |

Use comfortable line spacing and readable text measures. Avoid unnecessary heavy weights, ornate control labels or excessive typographic hierarchy.

### 5.3 Atkinson Hyperlegible

Atkinson Hyperlegible is selected for its legibility and distinctive numerals. Light-to-medium weights should dominate in-world screen UI. Atkinson Hyperlegible Next is the recommended variant for access to a broader weight range, if needed.

**Numerical typography throughout the portfolio should use Atkinson**, particularly dates, years, counters, coordinates, floor numbers, progress indicators and other standalone numerical elements. This establishes a recurring visual motif across different presentation styles.

| Role | Starting weight |
|---|---|
| In-world screen copy | 300–400 |
| Labels and signage | 400–500 |
| Numerical displays | 300–500 |

In-world typography must be tested at its projected screen size and camera viewing distance. If a light weight becomes illegible, visibility takes priority over the initial weight suggestion.

### 5.4 Rebus typography

Rebus typography embeds small images or symbols within text. Experiment with it in the full-screen in-site write-ups for **Selected Work** and **Experience**.

Keep it where an image or symbol adds meaning or personality without interrupting the sentence. Use plain text where the composition is already dense.

---

## 6. Iconography

Use two established icon families rather than undertaking bespoke icon production. The project is already substantial, and custom icon design would add an unnecessary production burden.

| Icon family | Role |
|---|---|
| [Phosphor Icons](https://phosphoricons.com/) | Functional controls, links, buttons and panels in the in-site UI, and controls on in-world screens. |
| [Streamline Wayfinding](https://site.streamlinehq.com/set/guidance) | Architectural signage, directional guidance, environmental pictograms and suitable machinery markings. |

Phosphor Light is a useful starting point for understated in-site UI, with Regular for small controls that require greater visibility. Fill or Duotone may be used selectively for state or emphasis; these variant choices are provisional.

The shared eight-ray starburst in the [Atomic Space Age menus](#77-atomic-space-age-in-site-ui) is a decorative motif. Keep it separate from functional icons and pair action icons with readable labels.

Streamline Wayfinding provides the stronger pictogram language suited to environmental signage. Otl Aicher remains a reference for **placement, scale, geometric signage composition and colour coding**, rather than a mandate to create a custom icon system.

Official brand marks may be used where recognition matters. Verify the applicable icon licensing and attribution requirements before deployment.

---

## 7. UI and UX system

### 7.1 Overall approach

Compose information with the environment, attached to relevant objects where useful or positioned within intentional negative space. Use these terms to describe where an interface appears:

- **In-world screen UI** is shown on a device's physical display in the 3D scene: the kiosk glass, project monitors or archive timeline screen.
- **In-site UI** is presented by the website itself: loaders, navigation, text over the scene, dialogues, panels and full-screen editorial views. It includes dialogues opened by objects in the world and panels that contain 3D objects, such as the résumé printer.
- Projected interfaces, such as the puck's radial menu, belong to the world without being screen UI. Physical controls and architectural signage are scene elements in their own right.

Use the [separate UI palettes](#46-ui-palettes) for the in-site and in-world presentation modes below.

The visual system contains the following distinct presentation modes:

| Mode | Context | Purpose |
|---|---|---|
| Cinematic typography | In-site UI over the 3D scenery | Thoughts, quotations, philosophy and personal statements. |
| Editorial and layered typography | Full-screen in-site UI | Write-ups, project details, experience narratives and richer graphic compositions. |
| In-world screen UI | Physical screens and devices | Native fictional interfaces and portals into flat content. |
| In-world projected UI | Projected from a scene object | The radial word menu. |
| Architectural annotations | Contextual 3D guidance | Brief object labels, wayfinding and interaction guidance. |
| In-site controls and dialogue | Over the scene or in a panel | Quiet persistent navigation and contextual copy, with [Atomic Space Age](#77-atomic-space-age-in-site-ui) styling for focused menus. |

### 7.2 Cinematic typography

Personal statements should be presented as cinematic typography rather than ordinary text blocks. Use enlarged, lightweight italic Fraunces, generous negative space and carefully composed placement over the 3D scenery.

The environment, camera framing and typography should be considered together. Text should enter and leave a composition without overwhelming the visual scene or covering essential interactable objects.

### 7.3 Flat editorial and layered sections

All layered typography is presented on flat pages. The layering is achieved through typography, photography, graphic composition and CSS, not by continuously rendering text against a live WebGL scene.

This is a deliberate separation for both readability and performance:

- Rich editorial compositions can be designed without the constraints of 3D camera perspective.
- Long-form content remains readable, selectable and accessible.
- WebGL rendering can be suspended while the visitor is reading.
- The visitor can return to the exact point in the 3D journey from which the flat section was opened.

Editorial pages should feel contemporary, restrained and cohesive with the environmental palette. Layering is a compositional technique; it does not require excessive animation, heavy decoration or large amounts of interface chrome.

### 7.4 In-world screen UI

In-world screens have their own graphic identity: **brutalism with a subtle Western mythical influence**, with *The Outer Worlds* as the closest visual analogue.

Use Atkinson Hyperlegible as the principal screen typeface. Strong graphic geometry, clear hierarchy, functional pictograms and restrained retro display effects are appropriate. The Western mythical influence may emerge through symbolic graphics and frontier-era industrial visual language without importing the dystopian, corporate-satirical or heavily distressed character of the reference.

Distinguish between two screen types:

| Screen type | Treatment |
|---|---|
| Native terminals | Interfaces designed for the fictional world; can express the brutalist and Western mythical styling more directly. |
| Content portals | Screens that preview a flat editorial or layered composition; their retro character should principally come from the display treatment rather than an incompatible layout. |

### 7.5 Architectural annotations and interaction highlights

Architectural UI is a **minor guidance layer only**. It should not become the dominant visual language of in-world screen interfaces.

Use short, contextual labels, leader lines, directional indicators or wayfinding pictograms only where they help the visitor understand an object or navigate the scene.

Interactable objects should use the cel-shaded rendering setup to provide clear animated border or contour highlights on hover and equivalent focus or touch interactions. A brief, popping outline that settles into a stable highlight is a suitable starting point. Start with `in-world.interaction-primary` for separation from the warm environment.

Avoid constant pulsing, unnecessary floating HUD elements and excessive annotation density.

### 7.6 Usability principles

The following are design recommendations to retain during implementation:

- Keep persistent controls minimal and contextual controls discoverable.
- Provide a direct route to important portfolio content without requiring the full courtyard ascent.
- Maintain readable content and visible focus states; avoid relying solely on colour or hover for essential information.
- Ensure touch and keyboard users can access interactions that are demonstrated through desktop hover.
- Offer reduced-motion alternatives that preserve content access and navigation.
- Preserve camera position, journey progress and relevant interaction state when returning from flat content or the gallery.
- Keep the 3D environment clear of gratuitous titles, badges, labels and conventional dashboard-style cards.

See [Basic Site UI](specs/03-basic-site-ui.md#4-navbar-and-confirmation) for the shared navbar, menus and responsive panel behavior.

### 7.7 Atomic Space Age in-site UI

The website's interactive overlay style takes its cues from optimistic mid-century Space Age graphics: starbursts, asymmetric curves and sharply cut diagonals. The Contact confirmation and Résumé sidebar establish the pattern. Keep persistent navigation understated, cinematic copy light, and full-screen reading editorial. In-world screens retain their [own visual language](#74-in-world-screen-ui).

- **Shape:** Use a leaf silhouette with two generously rounded opposite corners and much tighter corners on the other diagonal. The centered Contact dialog applies this to the whole card; the Résumé panel expresses it through the amber header against a straight-sided cream body.
- **Colour:** Pair cream surfaces (`in-site.surface-default`) with dark text (`in-site.text-primary`). Use an amber banner and gold primary action derived from `in-site.nav-glow` and `in-site.detail-accent`. Derive the mint secondary action from `in-site.indicator-live` and `in-site.surface-default`. Keep these roles consistent across menus.
- **Motif and type:** Place one decorative eight-ray starburst in the banner, beside the heading or opposite the close control. Keep Plus Jakarta Sans labels plainly readable, with compact directional or functional icons where helpful.
- **Paired actions:** Keep the outside edges upright with lightly rounded corners, and cut the facing edges on parallel diagonals with sharp joins. Gold marks the primary action regardless of its position. Give the pair enough room for full labels and visible keyboard focus; stack it when the panel is too narrow for two columns.
- **Depth and motion:** Dim and blur the scene behind an open menu. Keep the menu surfaces flat and crisp; reserve physical depth for props such as the printer and its paper. Hover rollover and panel motion should preserve legibility and have reduced-motion alternatives.

See [the shared menu spec](specs/03-basic-site-ui.md#shared-in-site-menus) for components, action order and interaction details.

---

## 8. Motion and animation

### 8.1 Core interpolation

Cubic interpolation with easing at both ends is a particularly important part of the motion identity. Large movements should have controlled departure, acceleration and deceleration rather than abruptly starting or stopping.

Cubic ease-in-out is the default for camera approaches, surface transitions and displaced text movement. Exact curves and durations can be tuned against scene composition. Mechanical sequences can use more precise or stepped motion where appropriate, without introducing unnecessary bounce or elastic overshoot.

### 8.2 On-rails scroll movement

The visitor scrolls forward or backward along a fixed camera path through the main environment.

Scroll input must be speed-locked or bounded so that aggressive wheel or trackpad input cannot break the experience, skip through transitions uncontrollably or create an unmanageable backlog of camera movement.

The motion system should account for:

- Maximum camera movement speed and controlled acceleration/deceleration.
- Bounded accumulation of input rather than an unlimited queued scroll distance.
- Stable framing and predictable behavior at significant compositions.
- Reversible journey progression where appropriate.
- Clear handling of transitions between scroll travel, object interaction and flat content.

Each named stop has a chosen view. The camera can settle into that framing as the visitor arrives. Progress is how far the visitor has travelled along the path; there is no fixed schedule for reaching or leaving a stop.

### 8.3 Text motion

Two primary cinematic text treatments are selected:

- **Rack focus:** text gradually moves into or out of clarity, suitable for introspective and personal moments.
- **Off-screen to on-screen movement:** typography enters or leaves the viewport through controlled displacement, coordinated with the camera and scene composition.

Environmental rack focus may also be used to redirect attention between objects or depths in the scene. Actual depth-of-field techniques are subject to performance testing.

Avoid applying elaborate character-by-character animation to every statement. The meaning and composition of the text should remain more important than its entrance effect.

### 8.4 Surface transitions

Surface transitions are the primary mechanism for moving from 3D scenes into full-screen editorial and layered views in the in-site UI. They can start from in-world screen UI or another scene surface. The transition should establish the visual hierarchy of the destination composition, eliminating the need for a second sequence of entrance animations once the flat view is visible.

A representative flow is:

1. The visitor discovers and selects a physical object, display or content surface.
2. The camera approaches the relevant surface with controlled cubic easing.
3. Perspective and framing progressively align with the destination page.
4. The surface expands or fills the viewport while its display treatment diminishes.
5. The full-screen in-site UI takes over as a clean, interactive flat view.
6. WebGL rendering is suspended once the transition is complete.
7. Returning reverses or otherwise restores the spatial relationship, camera position and journey state.

Where practical, the underlying surface preview and flat-page opening composition should share layout and content so that they appear to be the same interface presented through different media.

### 8.5 Screen and surface filters

LCD styling is excluded from the chosen surface-transition aesthetic. The two selected treatments are:

| Destination | In-world filter |
|---|---|
| Editorial sections | CRT styling. |
| Layered sections | Retro-print styling. |

**CRT treatment:** possible effects include subtle scanlines, restrained phosphor bloom, slight curvature or distortion, chromatic separation and brief display refreshes.

**Retro-print treatment:** possible effects include fine halftones, paper grain, subtle ink misregistration, dithering and slight colour bleeding.

These are removable visual filters placed over the underlying editorial or layered composition, not irreversible properties of the destination layout. Their intensity should interpolate down during the transition so the clean flat page emerges naturally.

Avoid heavy distortion, persistent flicker, excessive aging and layout changes that would make the transition feel like a jump between unrelated interfaces.

The hero kiosk's velocity-driven optical field — thin-film iridescence on the screen periphery and a time-decaying mosaic portrait reveal over the portrait (Section 9.2.1) — remains a distinct, planned interaction. Its scanline CRT-LCD treatment belongs to the kiosk as a native physical terminal; removing LCD styling from surface transitions does not remove that planned portrait effect.

### 8.6 Flat-page animation

Editorial and layered sections should have minimal or no autonomous animation. The surface transition has already established their presentation hierarchy.

Additional motion, if used, should be tied to scrolling: horizontal photography movement, layered parallax, progressive masking or colour interpolation where it meaningfully supports a composition. Ordinary paragraphs and controls should remain stable while being read.

### 8.7 In-world display and physical motion

Native in-world screens should use restrained retro display animation, such as brief refreshes, segmented graphics or precise state changes. Physical machinery may use tactile, sequenced mechanical motion.

For in-world screens that transition into flat content, keep the retro treatment light enough to hand off naturally to the contemporary editorial in-site UI. The display filter should carry much of the stylistic distinction.

The following motion treatments are associated with specific planned interactions:

| Interaction | Motion |
|---|---|
| Loading identity | Charcoal monogram stage with staggered ribbon waves that retract upward, then hand the `As` off into the navbar as the stage fades to the hero. |
| Hero portrait | Velocity-driven optical field: thin-film iridescence on the screen periphery and a time-decaying mosaic portrait reveal over the portrait, on scanline CRT-LCD glass. |
| Rotating word menu | Continuous rotation, hover alignment, selection emphasis and animated central planetary glow if retained from the experiment. |
| Interactable objects | Popping animated cel-shaded outlines or borders. |
| Résumé printer | Satisfying physical paper-printing sequence lasting approximately 3–4 seconds. |
| Gallery entrance | Physical door interaction and transition into the separate gallery route. |
| Gallery loading | Animation of the separate art-account logo. |

Ambient environmental motion is part of the kiosk scene: foliage near the kiosk, pergola and sakura sways gently, scrolling dappled light crosses foreground shadow, a few petals drift through the air, and the screen throws a soft spill onto the bezel and nearby leaves. A glass sheen layer adds a diagonal highlight that shifts with view and pointer. These effects use one shared clock and stay subtle rather than adding constant visual noise. Reduced motion freezes that clock while keeping the kiosk's own effect and state changes; see [Spec 04](specs/04-kiosk.md#implemented-display-and-scene-effects).

### 8.8 Motion references

- [Codrops creative experiments](https://tympanus.net/codrops/): typography, camera and transition techniques.
- [GSAP Showcase](https://gsap.com/showcase/): motion-led web experiences.
- [Landing Love](https://www.landing.love/): complete animated website compositions.
- [Interface In Game](https://interfaceingame.com/): contextual, physical and spatial interface motion.
- *Control*, *Sable*, *Journey* and *The Outer Worlds*: cinematic typography, environmental framing, illustrated motion and retro screen references.

These are reference sources rather than implementation dependencies.

---

## 9. Portfolio journey

The main journey follows nine stages. Flat reading sections are integrated into the sequence through surface transitions and return the visitor to the corresponding location in the world. The Art Gallery has a separate route, and visitors can continue to Contact without entering it.

### 9.1 Loading screen

**Purpose:** Establish personal branding, cover scene preparation, and hand the visitor into the 3D experience through an in-site loader.

- A flat `in-site.surface-inverse` charcoal stage carries a centered white Fraunces `As` monogram edged with a charcoal keyline. The fill, percentage and zoom exit are not used.
- Seven flat ribbon bands in shades derived from existing in-site tokens rise behind the monogram in staggered centre-led waves. They stay gathered as parallel stems above the monogram's lower shoulder and bend outward into a fan across the lower foreground. Portrait uses a wider stem bundle so the ribbons still read behind the `As`.
- Waves relay upward: the next wave enters from the bottom before the previous wave's tails leave the top. The ribbons never cover or tint the monogram.
- Readiness never fills the monogram and never shows a progress counter. When the entry is ready, new waves stop and one closing wave per band retracts upward, clearing the outer bands first and letting the centre stub linger last.
- After a short solo hold, the `As` moves and scales into the real top-left navbar position while the charcoal stage fades to the already-rendered scene. The real navbar mark takes over in place, and the remaining navbar controls fade in.
- A direct section hash skips the ribbon loop and uses a shortened handoff. Reduced motion uses a static monogram and a brief fade with no ribbon waves or travel.
- No persistent résumé button is displayed during the loading sequence.

### 9.2 Hero section

**Purpose:** Introduce the owner through a physical interaction within the environment.

The visitor encounters a 3D, in-world digital kiosk. Framing should create the sensation of standing in the environment and looking at the actual device rather than viewing a conventional hero card over a background.

- On desktop, the in-world screen UI can introduce the owner alongside the portrait. The exact composition is open.
- On mobile, the in-site UI first places a greeting above the kiosk and a short introduction below it. Tapping the glass brings the visitor closer and hands the copy off to the in-world screen UI. The portrait and its swipe effect already live on the glass from the opening view.
- In-world screen styling follows the brutalist, subtly Western mythical, Atkinson-led design language.
- Keep the composition focused on the introduction and portrait rather than introducing unnecessary interface elements.

#### 9.2.1 The portrait effect

The hero's signature interaction is a velocity-driven optical field played across the kiosk glass, explored in the kiosk experiment. That experiment is an **effect showcase only**: its profile copy, telemetry panels, readouts and demo controls are scaffolding for demonstrating the effect, not the approved hero layout or copy. The final hero composition and the owner's introduction remain subject to the in-world design language and the owner's own voice.

The effect is organized as two zones separated by the portrait's silhouette, both responding to a single lingering wake left by the cursor as it moves across the glass.

**The wake.** Moving across the display leaves a soft, fluid trail that lingers and slowly settles. Cursor speed governs its reach — a slow pass leaves a tight local wake, a fast swipe opens a wide field — and the trail fades cleanly when the hand stops. This shared wake drives both zones and gives the interaction its physical, after-the-touch character.

| Zone | Region | Effect |
|---|---|---|
| A — Screen periphery | Outside the portrait | Velocity-coupled thin-film iridescence |
| B — Portrait silhouette | Over the portrait | Time-decaying mosaic portrait reveal |

**Zone A — iridescent sheen.** Across the screen periphery, the wake blooms into an oil-slick, soap-film spectral sheen that follows the swipe, shifting colour like light on a thin film. It is kept entirely off the portrait so the figure stays clean.

**Zone B — mosaic portrait reveal.** Over the portrait, the wake breaks the image into individual pixel cells that briefly reveal a second portrait — a solarpunk-stylized version of the owner rendered in the world's own visual language — before returning to the natural colour photograph. The interaction reads as a glimpse of a second self. Each excited cell lives through three beats:

1. **Impact** — a fresh swipe stamps a solid mosaic of the alternate portrait, with the face staying readable at the centre of a fast pass.
2. **Drift** — aging cells loosen, drift along the swipe and scatter.
3. **Evaporation** — cells shrink to sparks and vanish on staggered timings, leaving a faint shadow where each cell sat before the natural portrait returns.

**Display treatment.** The whole screen reads as a physical scanline display behind glass — fine scanlines, a subtle glass reflection and a soft corner falloff. Active scanlines lift with colour in the periphery and stay monochrome over the portrait. This native display character belongs to the kiosk as a physical terminal and is distinct from the surface-transition filters in Section 8.5.

**Power-up and surroundings.** The first arrival at the kiosk in a browser session powers it up once: a line expands and opens, a brief flash decays through phosphor, static resolves into the natural portrait, the three indicator lenses light in sequence and the copy wipes in. Reloads in the same session, later visits and context recovery show the settled display; a new session plays the sequence again. Reduced motion keeps the sequence but removes the flash and static flicker. In the current build the display has no added portrait grading, halo, breathing or screen-fill overlay; the wake, mosaic and scanline treatment above remains. The surrounding scene reacts with smooth screen spill, a glass sheen layer, dappled light, swaying foliage with warm tips, and drifting petals. Tuning for those scene effects is saved per device under `attributes` in [graphics-preset.json](config/graphics-preset.json).

**Character to preserve.** The speed-to-reach response and the slow, lingering dissipation are the qualities that make the effect feel physical; exact intensity, scale and timing are deferred to prototyping against the real kiosk framing and target devices.

### 9.3 Philosophy

**Purpose:** Express work ethic, personal philosophy and ambitions concisely.

- Use cinematic typography in the in-site UI over carefully framed 3D scenery.
- Personal statements use enlarged, lightest-weight italic Fraunces.
- HUD-like or spatial elements may support composition, but architectural annotations remain secondary and strictly useful.
- Rack focus and off-screen-to-on-screen motion are the principal text treatments.
- Preserve enough stillness and negative space for the statement to be appreciated.

The final copy is to be   separately; no placeholder statement in the design discussion is treated as final portfolio copy.

### 9.4 Selected Work

**Purpose:** Present two flagship projects with both immediate visual appeal and substantive explanations.

Current selected projects:

- **Sabha AI**
- **Fabriik**

Each project is introduced through a scenic workbench composition: wall-arm monitors above a standing desk, driven by a physical key console. A project key selects the corresponding monitor's in-world screen UI. The confirm key starts the transition from that monitor to the full-screen project write-up in the in-site UI. These scenes integrate with the broader environment and make the work feel discovered within the world.

Each project also provides:

- A direct live link.
- A dedicated project write-up that discusses the work in detail.
- A surface transition into the flat editorial presentation, using the appropriate display treatment.
- A clear return path to the original scene and journey position.

The direct link and editorial entry are distinct actions; visitors should be able to choose between exploring the live project and reading about it.

### 9.5 More of my work

**Purpose:** Present a broader set of projects without giving every project the same treatment as the two flagship projects.

Use the rotating circular word menu explored in the experimental prototype, presented as an in-world projection from the puck. Project names form radial options extending outward from the centre.

- The menu rotates while idle.
- Hovering over an option interrupts ordinary rotation and aligns the selected word to a normal reading orientation.
- The selected option is highlighted and its short description appears to the right.
- Each project provides access to its GitHub repository.
- The later experiment introduced a central planet graphic with selection-dependent animated colour glow; its final inclusion and styling remain to be confirmed against this scene.
- Adapt selection behavior for touch and keyboard input rather than depending exclusively on hover.

The projected menu is the main visual interaction. Keep supporting in-site dialogue minimal.

### 9.6 Experience — A story in the making

**Purpose:** Present the owner's two professional work experiences as a narrative rather than an abbreviated list of résumé bullets.

- Use the archive timeline's in-world screen UI and physical per-role dossiers as entry points to the full-screen timeline in the in-site UI.
- Provide detailed write-ups for both work experiences (Plum and RE Sustainability), presented as dossiers.
- Use flat editorial/layered compositions for substantial reading.
- Fraunces handles the expressive headings; Plus Jakarta Sans handles editorial text; Atkinson handles dates and numerical typography.
- Allow the composition and timeline to communicate progression without requiring autonomous entrance animations on every content block.
- Preserve return access to the corresponding point in the 3D environment.

### 9.7 A Life Beyond Academics

**Purpose:** Communicate personality, interests and extracurricular experiences beyond academic and professional work.

- Present a photo wall with eight images in the 3D scene, then a separate horizontally scrollable photographic view in the in-site UI.
- Use the owner's own photographs.
- Include location tags and a concise phrase capturing the relevant extracurricular activity or glimpse.
- Prioritize the photographs rather than surrounding them with excessive labels and decorative elements.
- Use Fraunces for personal or expressive typography, Jakarta for supporting information, and Atkinson for numerical elements.
- Transition the surrounding palette from warm editorial tones to colder, more neutral tones as the section progresses.
- Tie movement and palette changes to scroll position, with reversible behavior.
- Return the visitor to the golden-hour 3D environment after the flat section.

### 9.8 Art Gallery

**Purpose:** Pay tribute to and showcase the owner's extensive artwork through a dedicated exhibition experience.

The gallery is accessed through a recessed portal and door at the journey's crossroads. The visitor may choose to enter or continue along the portfolio journey.

- The art gallery is presented on a separate route.
- Entering the gallery triggers a distinct in-site loader featuring the logo animation of the owner's separate art account.
- The gallery presents curated artwork in an immersive setting.
- Returning from the gallery should restore the visitor to the entrance or corresponding point in the main journey.
- The gallery should not be required for access to the contact section.
- The in-site navbar is hidden on the separate gallery route.

Gallery layout, asset selection, mobile treatment and performance optimization may be refined separately. The gallery has an independent artistic purpose while remaining connected to the portfolio through its entrance and return experience.

### 9.9 Contact section

**Purpose:** Provide clear, practical ways for visitors to get in touch.

- Use the in-world call booth as the setting for the in-site Contact controls and footer at the journey's end.
- Provide an option to schedule a 15-minute call using Google Calendar.
- Use straightforward controls and recognizable icons.
- Retain the overall spatial design language while prioritizing usability.
- The section should remain accessible to visitors who continue from the crossroads without entering the gallery.

The exact contact channels, scheduling setup and visual composition are implementation details still to be finalized.

---

## 10. Persistent résumé interaction

The résumé is accessible through a persistent in-site button during the appropriate portions of the main journey. It opens an in-site panel containing a 3D printer for the signature physical interaction.

### 10.1 Interaction flow

1. The visitor opens the résumé side panel.
2. A résumé printing machine is presented.
3. The visitor clicks or activates the machine.
4. The machine prints the résumé through a satisfying animation lasting approximately 3–4 seconds.
5. The printed sheet settles at a slight angle in the cream preview. The **Here you go!** footer reveals **View PDF** and **Download PDF**; the sheet itself also opens the PDF.

The [Atomic Space Age](#77-atomic-space-age-in-site-ui) panel places the printer against an amber leaf header with the starburst on the left and an outlined close control on the right. A fine divider separates the preview from the footer. The printer and sheet communicate physical mechanics through materials and motion, without relying on sound. The final printer model is still an open asset.

Reduced motion skips the feed animation after activation and makes the PDF actions available immediately. A direct path for other visitors remains a usability proposal.

### 10.2 Visibility rules

Keep the in-site résumé control understated but discoverable against the scene. The [navbar spec](specs/03-basic-site-ui.md#4-navbar-and-confirmation) defines where it appears, its opacity and its hover and focus treatment.

---

## 11. Audio direction

Sound design is intentionally excluded from the project scope. Visitors to non-video websites may mute the page or browse in environments where sound is unwelcome, and the portfolio should not depend on an audio production pipeline.

- No designed environmental sound effects.
- No mechanical, printer, button or interface sound effects.
- No audio-dependent feedback or storytelling.
- An optional soothing background track may be explored experimentally.

If music is included, the recommended behavior is to keep playback opt-in or muted by default and provide an unobtrusive audio control. The exact track, licensing and inclusion are not yet decided.

Every interaction should feel complete and satisfying through motion and visual feedback alone.

---

## 12. Technical architecture and performance considerations

### 12.1 Technology stack

The stack specified for the project is:

| Technology | Intended role |
|---|---|
| Next.js (App Router) | Application structure and routing between portfolio experiences. |
| React Three Fiber | React-based scene organization and 3D rendering integration. |
| Three.js | 3D engine underlying the scene, materials, camera and geometry. |
| WebGL | Graphics rendering and custom cel-shading/display shaders. |
| Zustand | Shared journey, interaction and application state. |
| Velite + MDX | Structured text-heavy and editorial content. |
| Sanity CMS | Image-heavy and curated content management. |
| `r3d-perf` | Rendering performance instrumentation, as named in the supplied stack; confirm the intended package name before implementation. |
| Spector.js | Graphics debugging and frame analysis. |

Zustand appeared twice in the original stack notes and is listed once here. The technology roles above describe intended usage; the detailed architecture is not yet finalized.

### 12.2 Rendering lifecycle

The application should distinguish active 3D travel, stationary scene interaction, surface transition, flat reading and the separate gallery route.

| Experience state | Rendering intent |
|---|---|
| Travelling in the world | Render the required scene and camera movement. |
| Stationary in the world | Retain only necessary interaction and environmental motion. |
| Surface transition | Maintain spatial continuity while handing off to the full-screen in-site view. |
| Flat in-site content | Suspend the WebGL render loop while the visitor reads or scrolls. |
| Returning to the world | Restore state and render readiness before revealing the scene. |
| Art gallery | Manage its rendering lifecycle separately from the main world. |

A static texture or captured preview of a destination composition may be sufficient for content portal screens. Live render textures should only be used where required. A reusable display shader or equivalent filter system can apply CRT and retro-print treatments without creating separate, incompatible content layouts.

Pausing rendering does not necessarily release GPU memory. The choice between retaining, suspending, unloading and reloading scene resources must be made through profiling and should preserve a responsive return transition.

### 12.3 State and navigation continuity

Preserve the information required to restore the visitor's place in the journey:

- Current stop, position along the camera path and exact framing.
- Relevant object or content selection.
- Return location from editorial pages and the gallery.
- Applicable persistent control visibility.
- Any reduced-motion or optional audio preference.

A route/hash and session-state approach is a possible implementation, but the exact persistence strategy is not locked. Browser back navigation and direct content access should behave predictably.

### 12.4 Performance priorities

- Prototype the actual cel shader, golden-hour lighting, foliage and representative architectural geometry together.
- Measure performance with the supplied profiling and debugging tools rather than relying on asset size alone.
- Share materials and reusable meshes, and consider instancing for repeated foliage and infrastructure.
- Apply scene-specific world effects through the existing foreground material patch and one shared clock; the per-device tuning lives under `attributes` in the graphics presets so cost can be reduced on mobile.
- Keep shader and texture complexity appropriate to projected screen size and asset importance.
- Avoid relying on expensive atmospheric effects for the core visual identity.
- Make surface transitions work without continuously rendering the 3D world underneath flat pages.
- Ensure the loader covers the assets needed for the initial experience and releases only on readiness; gallery assets are needed only when the visitor enters the gallery.
- Test mouse, trackpad, touch and keyboard input, including aggressive scrolling and interrupted transitions.

The [Performance SLO](performance-slo.md) defines the desktop and mobile performance objectives and what counts as a usable opening.

---

## 13. Production approach

The art direction is sufficiently established to proceed with prototypes. Further styling decisions should be made against actual geometry rather than extending the abstract design phase indefinitely.

A proposed production order is:

1. Load the exported courtyard scene and establish the intended golden-hour lighting, cel shader, foliage and one interactable object over it.
2. Evaluate colour, shadow contrast, geometry budgets, texture simplicity and browser performance together.
3. Connect the existing rail and its stops to bounded scroll motion.
4. Prototype the loading-to-hero transition and the physical kiosk.
5. Validate one complete surface transition into an editorial page and back, including CRT treatment and render suspension; separately test retro print for layered pages.
6. Establish the remaining scene compositions, typography placements and flat-page layouts using the locked design language.
7. Integrate the radial menu, résumé printer, photography section and contact experience.
8. Integrate the gallery and its return flow.
9. Conduct accessibility, cross-device, navigation and performance testing; refine only those visual effects that justify their cost.

This order is a suggested dependency-driven approach, not a fixed schedule or a finalized implementation plan.

---

## 14. Decisions and outstanding items

### 14.1 Established design decisions

| Dimension | Decision |
|---|---|
| Overall concept | Conservatory-courtyard portfolio journey ascended by a ribbon stair. |
| Architecture | Eco-brutalism with cultivated overgrowth. |
| Worldbuilding | Mediterranean solarpunk. |
| Rendering | Stylized cel shading, simple textures, optimized moderately complex geometry. |
| Emotional character | Warm, wholesome, optimistic and sun-kissed. |
| Lighting | Golden hour; strong, hard-edged cinematic shadows. |
| Atmospherics | Conditional on performance. |
| Expressive typography | Fraunces; enlarged lightest-weight italic for personal statements. |
| In-site UI typography | Plus Jakarta Sans. |
| In-world and numerical typography | Atkinson Hyperlegible, predominantly light-to-medium weights. |
| Iconography | Phosphor and Streamline Wayfinding; no custom icon production. |
| In-site UI | Atomic Space Age menus with asymmetric leaf shapes, starbursts and slanted action pairs; quiet persistent navigation and editorial reading views. |
| Personal statements | Cinematic typography. |
| Write-ups | Flat editorial and layered compositions. |
| In-world screen design | Brutalism with subtle Western mythical influences. |
| Architectural annotations | Small, contextual guidance role only. |
| Interactable highlighting | Animated cel-shaded contours or borders. |
| Hero portrait | Dual-zone velocity optical system: thin-film iridescence plus time-decaying mosaic portrait reveal on scanline CRT-LCD glass. |
| Kiosk power-up | One deterministic power-up sequence per browser session: line expansion, flash and phosphor decay, static resolving into the portrait, indicator lenses, then copy. Later visits and reloads in that session show the settled display. |
| World atmosphere | Procedural screen spill, glass sheen, dappled light, foliage sway with warm tips and drifting petals around the kiosk; saved per device under graphics preset `attributes`. |
| Motion interpolation | Cubic interpolation with easing at both ends. |
| Camera | Scroll-driven spatial path with a speed cap and named stops with chosen framing. |
| Text motion | Rack focus and off-screen-to-on-screen movement. |
| Flat-page transitions | Surface transitions that establish the destination hierarchy. |
| Editorial portal treatment | CRT. |
| Layered portal treatment | Retro print. |
| LCD styling | Excluded from surface-transition treatments. |
| Flat-page animation | Minimal or absent beyond scroll-linked effects. |
| Emissive colours | Cool complementary hues for scene lighting; [in-world palette](#46-ui-palettes) for interface graphics and highlights. |
| Editorial and layered palette | Restrained pastel versions of the environmental palette. |
| Life Beyond Academics palette | Scroll-driven progression from warm to cool/neutral. |
| Gallery | Separate route with art-logo loading transition. Visitors enter by choice at the crossroads. |
| Résumé | Persistent contextual control and 3–4-second printer interaction. |
| Audio | No sound design; optional soothing background music experiment only. |

### 14.2 Deferred to prototyping or implementation

| Open item | Reason |
|---|---|
| Exact colour tokens and shading ramps | Must be evaluated under the actual cel shader and lighting. |
| Precise font sizes, spacing and non-statement weights | Depend on camera framing, negative space and responsive layouts. |
| Rebus typography | Final placements in the Selected Work and Experience write-ups depend on the editorial trials. |
| Runtime cel look over the exported scene | Backdrop ink masking, ambient-only AO and the forward transparency pass remain to be implemented. |
| Asset and scene-level rendering budgets | Require representative performance measurement. |
| Atmospheric effects and depth-of-field implementation | Kiosk-area dapple, screen spill, foliage sway and petals are implemented; broader fog, volumetric rays and depth of field remain conditional on visual impact and cost. |
| Scroll-speed limits and input tuning against the camera rail | Require motion and input testing. |
| CRT and retro-print filter intensity | Must preserve readability and surface-transition continuity. |
| Flat-page component styling and editorial layouts | Refine with actual content and scene compositions. |
| Global navigation and mobile-specific interactions | Must preserve usability without cluttering the journey. |
| Radial menu's central planet treatment | Final inclusion and styling depend on the scene. |
| Résumé visibility during hero and gallery entrance | Original notes leave minor timing ambiguities. |
| Exact gallery design and mobile behavior | Separate exhibition prototype and asset considerations. |
| Contact channels and scheduling integration | Require final implementation decisions. |
| Background music | Optional experiment, not a dependency. |
| Icon and music licensing | Verify applicable terms before publishing. |

---

## 15. Completion criteria for the design intent

The portfolio should be considered faithful to its art direction when:

- The environment reads as optimistic Mediterranean solarpunk rather than sombre brutalism or abandoned infrastructure.
- The cel-shaded presentation creates sufficient depth and visual complexity without depending on photorealistic assets.
- Golden-hour sunlight, strong shadows and cool technological highlights coexist without overwhelming the screen with warm colours.
- Typography, iconography and interface placement complement rather than compete with the scenery.
- The Contact confirmation and Résumé sidebar share a recognisable Atomic Space Age visual language and remain readable and operable at narrow widths.
- The scroll-controlled camera remains predictable, including under rapid or repeated input.
- Visitors can enter flat pages through coherent surface transitions and return to their original spatial location.
- Detailed work and experience content remain readable without a live 3D rendering cost.
- The CRT and retro-print treatments feel native to the world but disappear naturally into clean flat content.
- The personal sections communicate character and warmth while the work and contact sections remain practically useful.
- The résumé and gallery interactions are discoverable and satisfying without requiring audio.
- Performance and usability are validated against real prototypes rather than assumed from visual simplicity alone.

The governing design statement is:

**An optimistic, sun-kissed future built around a personal journey — monumental architecture, abundant nature, tangible technology, delicate typography and carefully controlled cinematic movement.**
