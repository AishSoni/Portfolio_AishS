# Portfolio — Design Document

**Status:** Art direction established; environment modelled and exported; runtime implementation pending  
**Document scope:** Experience design, environment, rendering, typography, iconography, UI/UX, motion, colour, lighting, audio and technical constraints  
**Working concept:** The Courtyard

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

- **Rich environment, quiet interface.** The scenery is a major part of the experience; the interface must leave it room to breathe.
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
- Atmospheric depth, fog, volumetric rays, bloom and other enhancements are conditional on performance and visual benefit.
- The environment should already be visually convincing without optional post-processing effects.

A stationary or otherwise spatially consistent sun is a sensible starting point. Variations between scenes can be created through architecture, exposure, composition and material placement rather than requiring a time-of-day simulation.

The exported scene carries baked ambient occlusion, which the cel shader should use to attenuate ambient light only, alongside a dominant directional sun. Cel-shading colour ramps and selective dynamic shadows remain implementation options, not mandatory technical decisions.

### 4.3 Emissive and interactive colours

In-world emissive objects, icons and interaction highlights should generally use cool hues complementary to the golden-hour oranges and yellows. This is essential to avoid bathing the entire viewport in warmth.

| Potential emissive role | Exploratory hue |
|---|---|
| Primary technology and interaction | Cyan / turquoise — `#75D5D8` |
| Secondary interaction | Ice blue — `#98C9F4` |
| Occasional expressive accent | Soft periwinkle — `#B9B0E9` |
| Ecological or system indicator | Cool mint — `#A2DCC1` |

Emissives should remain localized and controlled. They can identify interactable objects, displays or machinery without becoming a dominant source of environmental light. These specific hue assignments remain provisional.

### 4.4 Flat editorial and layered pages

Flat pages should use restrained, pastel versions of the environmental palette. This maintains a visual relationship with the 3D world while giving text-heavy compositions more breathing room.

| Environmental family | Flat-page interpretation |
|---|---|
| Sandstone and concrete | Cream and pale beige |
| Terracotta | Muted peach and dusty rose |
| Olive and vegetation | Pale sage |
| Golden highlights | Soft wheat and pastel yellow |
| Cool technology | Muted cyan and blue |
| Cool shadows | Pale slate and lavender-grey |

Example starting colours include `#F8F3E9`, `#F1E6D6`, `#D9B7A5`, `#BCC8AE`, `#BED7DA` and `#C7CADC`. Body copy and controls must maintain adequate contrast; pastel colour treatment applies primarily to surfaces and supporting graphics.

### 4.5 Special colour progression: A Life Beyond Academics

This section is the deliberate exception to the otherwise warm editorial palette.

As the visitor progresses horizontally through the photography section, the surrounding design gradually moves from warm editorial tones to cooler, more neutral tones before returning to the 3D world.

- Entry: warm, sun-kissed and softly nostalgic.
- Midpoint: restrained, increasingly neutral tones.
- Exit: cooler, quieter and more neutral colours.
- Return: re-entry into the warm golden-hour environment.

The progression should be tied to horizontal scroll position and should work in reverse when scrolling backwards. Apply the change primarily to backgrounds, graphic accents and supporting typography. Preserve the natural colour of photographs unless a separate photographic treatment is deliberately chosen.

Illustrative progression: `#E7C7A2` → `#E9D8BE` → `#DADDD0` → `#CCD6D9` → `#BEC8D3`.

---

## 5. Typography

Three font families are selected, each with a distinct purpose. The existing custom nameplate and initials remain personal branding assets rather than additional general-purpose typefaces.

| Typeface | Primary role |
|---|---|
| Fraunces | Headings, personality, personal statements and expressive typography. |
| Plus Jakarta Sans | Actual website UI, editorial body text and functional communication. |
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

Atkinson Hyperlegible is selected for its legibility and distinctive numerals. Light-to-medium weights should dominate in-world UI. Atkinson Hyperlegible Next is the recommended variant for access to a broader weight range, if needed.

**Numerical typography throughout the portfolio should use Atkinson**, particularly dates, years, counters, coordinates, floor numbers, progress indicators and other standalone numerical elements. This establishes a recurring visual motif across different presentation styles.

| Role | Starting weight |
|---|---|
| In-world screen copy | 300–400 |
| Labels and signage | 400–500 |
| Numerical displays | 300–500 |

In-world typography must be tested at its projected screen size and camera viewing distance. If a light weight becomes illegible, visibility takes priority over the initial weight suggestion.

### 5.4 Rebus typography

Rebus typography—embedding small images or symbols within text—is an optional expressive technique. It may be suitable for personal or text-heavy compositions, but it is not a core requirement.

The decision is deferred until geometry, vegetation and lighting reveal how much visual space remains. If a scene or flat composition is already dense, rebus should not add unnecessary clutter.

---

## 6. Iconography

Use two established icon families rather than undertaking bespoke icon production. The project is already substantial, and custom icon design would add an unnecessary production burden.

| Icon family | Role |
|---|---|
| [Phosphor Icons](https://phosphoricons.com/) | Functional website controls, links, buttons, panels and in-world digital screen controls. |
| [Streamline Wayfinding](https://site.streamlinehq.com/set/guidance) | Architectural signage, directional guidance, environmental pictograms and suitable machinery markings. |

Phosphor Light is a useful starting point for understated website UI, with Regular for small controls that require greater visibility. Fill or Duotone may be used selectively for state or emphasis; these variant choices are provisional.

Streamline Wayfinding provides the stronger pictogram language suited to environmental signage. Otl Aicher remains a reference for **placement, scale, geometric signage composition and colour coding**, rather than a mandate to create a custom icon system.

Official brand marks may be used where recognition matters. Verify the applicable icon licensing and attribution requirements before deployment.

---

## 7. UI and UX system

### 7.1 Overall approach

Spatial UI is the primary paradigm for the 3D experience. Information should be composed with the environment, attached to relevant objects where useful or positioned within intentional negative space. Standard spatial UI practices suffice for ordinary interactions; not every control requires a bespoke visual treatment.

The visual system contains the following distinct presentation modes:

| Mode | Context | Purpose |
|---|---|---|
| Cinematic typography | Over the 3D scenery | Thoughts, quotations, philosophy and personal statements. |
| Editorial and layered typography | Dedicated flat pages | Write-ups, project details, experience narratives and richer graphic compositions. |
| In-world screen UI | Physical screens and devices | Native fictional interfaces and portals into flat content. |
| Architectural annotations | Contextual 3D guidance | Brief object labels, wayfinding and interaction guidance. |
| General spatial UI | Screen-space or world-aligned controls | Functional navigation and ordinary contextual interaction. |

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

Interactable objects should use the cel-shaded rendering setup to provide clear animated border or contour highlights on hover and equivalent focus or touch interactions. A brief, popping outline that settles into a stable highlight is a suitable starting point. Cool complementary colours should provide separation from the warm environment.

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

The exact global navigation design and mobile layout behavior remain to be prototyped.

---

## 8. Motion and animation

### 8.1 Core interpolation

Cubic interpolation with easing at both ends is a particularly important part of the motion identity. Large movements should have controlled departure, acceleration and deceleration rather than abruptly starting or stopping.

Cubic ease-in-out is the default for camera approaches, surface transitions and displaced text movement. Exact curves and durations can be tuned against scene composition. Mechanical sequences can use more precise or stepped motion where appropriate, without introducing unnecessary bounce or elastic overshoot.

### 8.2 On-rails scroll movement

The main environment is traversed through  , on-rails, scroll-based camera motion. The visitor controls progression along the journey, not an unrestricted free camera.

Scroll input must be speed-locked or bounded so that aggressive wheel or trackpad input cannot break the experience, skip through transitions uncontrollably or create an unmanageable backlog of camera movement.

The motion system should account for:

- Maximum camera movement speed and controlled acceleration/deceleration.
- Bounded accumulation of input rather than an unlimited queued scroll distance.
- Stable framing and predictable behavior at significant compositions.
- Reversible journey progression where appropriate.
- Clear handling of transitions between scroll travel, object interaction and flat content.

The camera rail is authored as a keyed path with baked station holds at each stage; scroll maps to progression along it while orientation and focal length interpolate between keys. Input handling and speed limits remain to be tuned against the authored rail.

### 8.3 Text motion

Two primary cinematic text treatments are selected:

- **Rack focus:** text gradually moves into or out of clarity, suitable for introspective and personal moments.
- **Off-screen to on-screen movement:** typography enters or leaves the viewport through controlled displacement, coordinated with the camera and scene composition.

Environmental rack focus may also be used to redirect attention between objects or depths in the scene. Actual depth-of-field techniques are subject to performance testing.

Avoid applying elaborate character-by-character animation to every statement. The meaning and composition of the text should remain more important than its entrance effect.

### 8.4 Surface transitions

Surface transitions are the primary mechanism for moving from 3D scenes into dedicated editorial and layered pages. The transition should establish the visual hierarchy of the destination composition, eliminating the need for a second sequence of entrance animations once the flat page is visible.

A representative flow is:

1. The visitor discovers and selects a physical object, display or content surface.
2. The camera approaches the relevant surface with controlled cubic easing.
3. Perspective and framing progressively align with the destination page.
4. The surface expands or fills the viewport while its display treatment diminishes.
5. The composition becomes a clean, interactive DOM-rendered flat page.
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

For screens that transition into flat content, retro-ism must not become so heavy that the transformation into contemporary editorial UI appears absurd. The display filter should carry much of the stylistic distinction.

The following motion treatments are associated with specific planned interactions:

| Interaction | Motion |
|---|---|
| Loading identity | Progressive fill and zoom into the hero. |
| Hero portrait | Velocity-driven optical field: thin-film iridescence on the screen periphery and a time-decaying mosaic portrait reveal over the portrait, on scanline CRT-LCD glass. |
| Rotating word menu | Continuous rotation, hover alignment, selection emphasis and animated central planetary glow if retained from the experiment. |
| Interactable objects | Popping animated cel-shaded outlines or borders. |
| Résumé printer | Satisfying physical paper-printing sequence lasting approximately 3–4 seconds. |
| Gallery entrance | Physical door interaction and transition into the separate gallery route. |
| Gallery loading | Animation of the separate art-account logo. |

Ambient environmental motion, such as foliage swaying or water movement, is a potential enhancement. It should remain subtle, asynchronous and economical rather than adding constant visual noise.

### 8.8 Motion references

- [Codrops creative experiments](https://tympanus.net/codrops/): typography, camera and transition techniques.
- [GSAP Showcase](https://gsap.com/showcase/): motion-led web experiences.
- [Landing Love](https://www.landing.love/): complete animated website compositions.
- [Interface In Game](https://interfaceingame.com/): contextual, physical and spatial interface motion.
- *Control*, *Sable*, *Journey* and *The Outer Worlds*: cinematic typography, environmental framing, illustrated motion and retro screen references.

These are reference sources rather than implementation dependencies.

---

## 9. Portfolio journey

The main journey follows nine stages. Flat reading sections are integrated into the sequence through surface transitions and return the visitor to the corresponding location in the world. The art gallery is an optional separate route rather than a mandatory continuation.

### 9.1 Loading screen

**Purpose:** Establish personal branding and prepare the visitor for the 3D experience.

- Enlarged initials are centered on the screen and introduce the owner's identity/name.
- The body of the initial shapes fills progressively as loading proceeds.
- The progress presentation should reflect actual loading readiness rather than imply that the required assets have loaded when they have not.
- A zoom-in transition carries the visitor into the main page and hero scene.
- No persistent résumé button is displayed here.

### 9.2 Hero section

**Purpose:** Introduce the owner through a physical interaction within the environment.

The visitor encounters a 3D, in-world digital kiosk. Framing should create the sensation of standing in the environment and looking at the actual device rather than viewing a conventional hero card over a background.

- The kiosk screen introduces the owner.
- A portrait occupies the central visual position.
- Screen styling follows the brutalist, subtly Western mythical, Atkinson-led in-world design language.
- Keep the composition focused on the introduction and portrait rather than introducing unnecessary interface elements.
- Résumé control target opacity: 40%, subject to the timing clarification in Section 10.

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

**Character to preserve.** The speed-to-reach response and the slow, lingering dissipation are the qualities that make the effect feel physical; exact intensity, scale and timing are deferred to prototyping against the real kiosk framing and target devices.

### 9.3 Philosophy

**Purpose:** Express work ethic, personal philosophy and ambitions concisely.

- Use cinematic typography over carefully framed 3D scenery.
- Personal statements use enlarged, lightest-weight italic Fraunces.
- HUD-like or spatial elements may support composition, but architectural annotations remain secondary and strictly useful.
- Rack focus and off-screen-to-on-screen motion are the principal text treatments.
- Preserve enough stillness and negative space for the statement to be appreciated.
- Résumé control target opacity: 40%.

The final copy is to be   separately; no placeholder statement in the design discussion is treated as final portfolio copy.

### 9.4 Selected Work

**Purpose:** Present two flagship projects with both immediate visual appeal and substantive explanations.

Current selected projects:

- **Sabha AI**
- **Fabriik**

Each project is introduced through a scenic workbench composition: wall-arm monitors above a standing desk, driven by a physical key console. Selecting a project key brings its main page to the corresponding display; a confirm key opens the write-up. These scenes integrate with the broader environment and make the work feel discovered within the world.

Each project also provides:

- A direct live link.
- A dedicated project write-up that discusses the work in detail.
- A surface transition into the flat editorial presentation, using the appropriate display treatment.
- A clear return path to the original scene and journey position.

The direct link and editorial entry are distinct actions; visitors should be able to choose between exploring the live project and reading about it.

Résumé control target opacity: 100%, upper-right corner.

### 9.5 More of my work

**Purpose:** Present a broader set of projects without giving every project the same treatment as the two flagship projects.

Use the rotating circular word menu explored in the experimental prototype, presented as a runtime-projected radial interface emitted from a puck at the scene's menu anchor. Project names form radial options extending outward from the centre.

- The menu rotates while idle.
- Hovering over an option interrupts ordinary rotation and aligns the selected word to a normal reading orientation.
- The selected option is highlighted and its short description appears to the right.
- Each project provides access to its GitHub repository.
- The later experiment introduced a central planet graphic with selection-dependent animated colour glow; its final inclusion and styling remain to be confirmed against this scene.
- Adapt selection behavior for touch and keyboard input rather than depending exclusively on hover.

The menu is itself the main visual interaction. Supporting UI should remain minimal.

Résumé control target opacity: 100%, upper-right corner.

### 9.6 Experience — A story in the making

**Purpose:** Present the owner's two professional work experiences as a narrative rather than an abbreviated list of résumé bullets.

- Use an in-world archive timeline screen and per-role dossiers as the entry point, opening into a timeline-like presentation.
- Provide detailed write-ups for both work experiences (PLUM and RE Sustainability), presented as dossiers.
- Use flat editorial/layered compositions for substantial reading.
- Fraunces handles the expressive headings; Plus Jakarta Sans handles editorial text; Atkinson handles dates and numerical typography.
- Allow the composition and timeline to communicate progression without requiring autonomous entrance animations on every content block.
- Preserve return access to the corresponding point in the 3D environment.

Résumé control target opacity: 100%, upper-right corner.

### 9.7 A Life Beyond Academics

**Purpose:** Communicate personality, interests and extracurricular experiences beyond academic and professional work.

- Present a horizontally scrollable photographic section built from eight replaceable in-world photo planes.
- Use the owner's own photographs.
- Include location tags and a concise phrase capturing the relevant extracurricular activity or glimpse.
- Prioritize the photographs rather than surrounding them with excessive labels and decorative elements.
- Use Fraunces for personal or expressive typography, Jakarta for supporting information, and Atkinson for numerical elements.
- Transition the surrounding palette from warm editorial tones to colder, more neutral tones as the section progresses.
- Tie movement and palette changes to scroll position, with reversible behavior.
- Return the visitor to the golden-hour 3D environment after the flat section.

Résumé control target opacity: 40%.

### 9.8 Art Gallery

**Purpose:** Pay tribute to and showcase the owner's extensive artwork through a dedicated exhibition experience.

The gallery is accessed through an optional recessed portal and door at the journey's crossroads. The visitor may choose to enter or continue along the portfolio journey.

- The art gallery is presented on a separate route.
- Entering the gallery triggers a distinct transition/loading screen featuring the logo animation of the owner's separate art account.
- The gallery presents curated artwork in an immersive setting.
- Returning from the gallery should restore the visitor to the entrance or corresponding point in the main journey.
- The gallery should not be required for access to the contact section.
- The résumé control is hidden for this stage, with exact entrance/route behavior to be clarified.

Gallery layout, asset selection, mobile treatment and performance optimization may be refined separately. The gallery has an independent artistic purpose while remaining connected to the portfolio through its entrance and return experience.

### 9.9 Contact section

**Purpose:** Provide clear, practical ways for visitors to get in touch.

- Present the owner's chosen contact avenues from an in-world call booth at the journey's end.
- Provide an option to schedule a 15-minute call using Google Calendar.
- Use straightforward controls and recognizable icons.
- Retain the overall spatial design language while prioritizing usability.
- The section should remain accessible to visitors who bypass the optional gallery.

Résumé control target opacity: 40%.

The exact contact channels, scheduling setup and visual composition are implementation details still to be finalized.

---

## 10. Persistent résumé interaction

The résumé is accessible through a persistent button during the appropriate portions of the main journey. This is both a practical portfolio feature and a signature physical interaction.

### 10.1 Interaction flow

1. The visitor opens the résumé side panel.
2. A résumé printing machine is presented.
3. The visitor clicks or activates the machine.
4. The machine prints the résumé through a satisfying animation lasting approximately 3–4 seconds.
5. On completion, the visitor can view and/or download the résumé.

The visual design and animation should communicate physical mechanics, without relying on sound. The precise machine styling and side-panel composition are to be prototyped.

A direct or skippable path to the actual document is recommended for recruiters, repeat visitors and reduced-motion users; this is a usability proposal, not a change to the approved default printing interaction.

### 10.2 Visibility rules

| Stage | Visibility / opacity |
|---|---|
| 1. Loading | Hidden |
| 2. Hero | 40% |
| 3. Philosophy | 40% |
| 4. Selected Work | 100%, upper-right |
| 5. More of my work | 100%, upper-right |
| 6. Experience | 100%, upper-right |
| 7. A Life Beyond Academics | 40% |
| 8. Art Gallery | Hidden |
| 9. Contact | 40% |

Low-opacity controls must still be discoverable against the scene. A full-opacity hover/focus state is recommended, subject to contrast and accessibility testing.

Two details require clarification during implementation: the journey notes say the persistent control begins after the hero while also specifying 40% opacity for the hero itself; and the gallery rule does not distinguish the entrance scene from the separate gallery route. The table preserves the explicitly listed stage-by-stage opacity values without resolving those ambiguities by assumption.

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
| Surface transition | Maintain spatial continuity while handing off to the flat page. |
| Flat content | Suspend the WebGL render loop; allow normal DOM content and scroll-linked effects. |
| Returning to the world | Restore state and render readiness before revealing the scene. |
| Art gallery | Manage its rendering lifecycle separately from the main world. |

A static texture or captured preview of a destination composition may be sufficient for content portal screens. Live render textures should only be used where required. A reusable display shader or equivalent filter system can apply CRT and retro-print treatments without creating separate, incompatible content layouts.

Pausing rendering does not necessarily release GPU memory. The choice between retaining, suspending, unloading and reloading scene resources must be made through profiling and should preserve a responsive return transition.

### 12.3 State and navigation continuity

Preserve the information required to restore the visitor's place in the journey:

- Current stage and camera-rail progress.
- Relevant object or content selection.
- Return location from editorial pages and the gallery.
- Applicable persistent control visibility.
- Any reduced-motion or optional audio preference.

A route/hash and session-state approach is a possible implementation, but the exact persistence strategy is not locked. Browser back navigation and direct content access should behave predictably.

### 12.4 Performance priorities

- Prototype the actual cel shader, golden-hour lighting, foliage and representative architectural geometry together.
- Measure performance with the supplied profiling and debugging tools rather than relying on asset size alone.
- Share materials and reusable meshes, and consider instancing for repeated foliage and infrastructure.
- Keep shader and texture complexity appropriate to projected screen size and asset importance.
- Avoid relying on expensive atmospheric effects for the core visual identity.
- Make surface transitions work without continuously rendering the 3D world underneath flat pages.
- Ensure loading progress reflects the assets needed for the initial experience; avoid making optional gallery assets a prerequisite for entering the main portfolio.
- Test mouse, trackpad, touch and keyboard input, including aggressive scrolling and interrupted transitions.

Earlier portfolio planning established a preference for an initial load around 8–10 seconds, with 15–20 seconds as an upper tolerance rather than a desirable target. Treat these as provisional experience goals until tested on representative devices and network conditions, not as measured results.

The [performance SLO notes](profiling/performance-slo.md) record the Nothing Phone (1) baseline, Fast 4G profile, and per-frame draw-call guardrails. For the production portfolio, measure **time to first usable hero** separately from full-load time. Lazy-load optional assets in the production build; keep the full-load benchmark as the comparison baseline.

---

## 13. Production approach

The art direction is sufficiently established to proceed with prototypes. Further styling decisions should be made against actual geometry rather than extending the abstract design phase indefinitely.

A proposed production order is:

1. Load the exported courtyard scene and establish the intended golden-hour lighting, cel shader, foliage and one interactable object over it.
2. Evaluate colour, shadow contrast, geometry budgets, texture simplicity and browser performance together.
3. Bind the authored camera rail and its baked station holds to bounded scroll motion.
4. Prototype the loading-to-hero transition and the physical kiosk.
5. Validate one complete surface transition into an editorial page and back, including CRT treatment and render suspension; separately test retro print for layered pages.
6. Establish the remaining scene compositions, typography placements and flat-page layouts using the locked design language.
7. Integrate the radial menu, résumé printer, photography section and contact experience.
8. Integrate the optional gallery and its return flow.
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
| Website UI typography | Plus Jakarta Sans. |
| In-world and numerical typography | Atkinson Hyperlegible, predominantly light-to-medium weights. |
| Iconography | Phosphor and Streamline Wayfinding; no custom icon production. |
| General UI | Spatial and understated. |
| Personal statements | Cinematic typography. |
| Write-ups | Flat editorial and layered compositions. |
| In-world screen design | Brutalism with subtle Western mythical influences. |
| Architectural annotations | Small, contextual guidance role only. |
| Interactable highlighting | Animated cel-shaded contours or borders. |
| Hero portrait | Dual-zone velocity optical system: thin-film iridescence plus time-decaying mosaic portrait reveal on scanline CRT-LCD glass. |
| Motion interpolation | Cubic interpolation with easing at both ends. |
| Camera | Authored keyed rail with baked station holds; on-rails scroll with speed locking. |
| Text motion | Rack focus and off-screen-to-on-screen movement. |
| Flat-page transitions | Surface transitions that establish the destination hierarchy. |
| Editorial portal treatment | CRT. |
| Layered portal treatment | Retro print. |
| LCD styling | Excluded from surface-transition treatments. |
| Flat-page animation | Minimal or absent beyond scroll-linked effects. |
| Emissive colours | Cool complementary hues. |
| Editorial and layered palette | Restrained pastel versions of the environmental palette. |
| Life Beyond Academics palette | Scroll-driven progression from warm to cool/neutral. |
| Gallery | Optional separate route with art-logo loading transition. |
| Résumé | Persistent contextual control and 3–4-second printer interaction. |
| Audio | No sound design; optional soothing background music experiment only. |

### 14.2 Deferred to prototyping or implementation

| Open item | Reason |
|---|---|
| Exact colour tokens and shading ramps | Must be evaluated under the actual cel shader and lighting. |
| Precise font sizes, spacing and non-statement weights | Depend on camera framing, negative space and responsive layouts. |
| Rebus typography | Depends on how much visual space remains after geometry. |
| Runtime cel look over the exported scene | Backdrop ink masking, ambient-only AO and the forward transparency pass remain to be implemented. |
| Asset and scene-level rendering budgets | Require representative performance measurement. |
| Atmospheric effects and depth-of-field implementation | Conditional on visual impact and cost. |
| Scroll-speed limits and input tuning against the authored rail | Require motion and input testing. |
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
- The scroll-controlled camera remains predictable, including under rapid or repeated input.
- Visitors can enter flat pages through coherent surface transitions and return to their original spatial location.
- Detailed work and experience content remain readable without a live 3D rendering cost.
- The CRT and retro-print treatments feel native to the world but disappear naturally into clean flat content.
- The personal sections communicate character and warmth while the work and contact sections remain practically useful.
- The résumé and optional gallery interactions are discoverable and satisfying without requiring audio.
- Performance and usability are validated against real prototypes rather than assumed from visual simplicity alone.

The governing design statement is:

**An optimistic, sun-kissed future built around a personal journey — monumental architecture, abundant nature, tangible technology, delicate typography and carefully controlled cinematic movement.**
