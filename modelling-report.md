# The Stairwell — Modelling Report

**Status (25 Dec 2026):** The [browser asset bundle](public/assets/stairwell/README.md) includes the scene polish and a lighting refresh from saved Blender revision `34b96a123577`. The camera rail, runtime bindings, renderer and asset URLs are unchanged. The canonical Blender file and the previous project backup were not modified. Phone (1) performance and exact Blender-to-web cel palette parity remain open. Nothing was deployed.

| Item | Source of truth |
|---|---|
| Editable Blender master | `C:\Blender\PortfolioSolarPunk.blend` |
| Official scene and export source | `Main` (formerly `Courtyard v04 • Detail Pass`) |
| Walkthrough camera | `Walkthrough / distance-paced camera.001` is the   source. The official scene renders through `Backdrop / Walkthrough camera · long range`; all 1,193 transforms and focal lengths match the   source. |
| Creative brief | [Design document](design.md) · [Journey](journey.md) |
| Geometry evidence | [Installed pass 2 sweep](profiling/courtyard-optimization-pass2-browser.csv) · [Strategy comparisons](profiling/courtyard-optimization-pass2-strategies.csv) · [Batch membership](profiling/courtyard-optimization-pass2-batch-groups.csv). Previous: [pass 1](profiling/courtyard-optimization-pass1-browser.csv) · [Detail Pass scout](profiling/performance-check-2.md) · [pre-ivy stops](profiling/courtyard-geometry-budget.csv) · [pre-ivy objects](profiling/courtyard-object-budget.csv) · [measurement notes](profiling/performance-check-1.md) · [approved-ivy proxy A/B](profiling/courtyard-approved-ivy-browser.csv). |
| Browser asset handoff | [Bundle README](public/assets/stairwell/README.md) · [Manifest](public/assets/stairwell/manifest.json) · [Runtime bindings](public/assets/stairwell/camera/bindings.json) · [Lightmap index](public/assets/stairwell/lighting/lightmaps.json) |
| Camera implementation data | [Browser-ready Y-up rail](public/assets/stairwell/camera/rail.csv) · [Stops, lens and clipping metadata](public/assets/stairwell/camera/rail.json) · [Historical Blender-space benchmark reference](profiling/courtyard-camera-path-approved-ivy.csv) |

## 1. Environment and modelling decisions

The setting is a working conservatory built around a central sakura and an ascending ribbon stair. The structure gives the route its shape: concrete spans, piers, terraces, and openings frame the tree and separate the activity bays. The original spiral-stair brief resolves here as broad, curved flights and landings rather than a tight stair core. The changing view across the central void is part of the journey, not just the route between stops.

The three strands of the art direction have distinct jobs. **Eco-brutalism** defines the massing, circulation, and daylight. **Overgrowth** softens the structure and gives the courtyard its dominant silhouette. **Solarpunk** shows up in how the place is used: planting beds, runoff and cistern details, practical lighting, tools, furniture, and objects left behind by occupants. Detail is concentrated at work surfaces and rest areas; primary structure stays comparatively simple so the route and light remain legible. The hero terminal is the most detailed individual prop. Other assets were tuned for their distance from the walkthrough camera rather than given equal mesh density.

The official scene uses Eevee. `ViewLayer` contains one render-enabled Sun and 15 area lights disabled for render; these are **not** a runtime lighting specification. The target is warm, stylised daylight and distinct pools of practical light. The Blender cel compositor is a look reference, not part of the glTF; the [Sunroom study](experiments/cel_shading/README.md) remains a separate WebGL reference tested on its own map, not a portfolio port.

### Installed solarpunk backdrop

- `Backdrop • Solarpunk city` holds the packed procedural skyline at 1.0 / 1.6 / 2.5 / 4.0 km, rolling fields and service road, orchard and solar rows, five tethered wind units and the two enlarged airships. It shares `ViewLayer` with the courtyard. Its materials write the `Backdrop no ink` Shader AOV, which masks the backdrop out of the edge detector and leaves its Eevee beauty colors intact. The live camera compositor can now use the same layer as F12. The courtyard-only GLB preparation script excludes the landscape collection in its temporary session.
- The working scene has a separate 4.55 km render camera and sunset key. The packed `sky_116`, courtyard geometry, UVs, material assignments and camera animation were checked against the pre-update master. All eight desktop review frames and four portrait frames were rendered in Eevee. The browser handoff preserves the current skyline and skybox rather than replacing them.
- `Backdrop • 04 Steppe towers` is a separate collection within the same view layer. It adds four palette-mapped high-rise cutouts from `FLUX3_Klein_360_Steppe_2x_00001_.png` on a fixed 1.06 km ring just behind the outskirts. The packed mask keeps the building interiors opaque and feathers their edges and roots; the material writes the same no-ink AOV. The source sky and meadow are not used. The installed bundle carries the Steppe ring as `models/steppe-towers.glb`, with its separate mask and runtime settings; see §5 for provenance.
- `Main` opens in `ViewLayer` with Viewport Compositor set to Camera. The former position/aim guides are no longer scene objects; the keyed rail camera is unchanged. The old backdrop, fog, daylight rig, and removed source collections are recoverable from the pre-cleanup ZIP. The live camera preview was verified at f1, f97 and f1080, and the single-layer F12 renders were checked at all eight backdrop review frames.

### Installed baked courtyard ambient occlusion

- Cycles (OptiX) baked 281 static courtyard meshes together, using a 0.85 m radius and three packed 1024×1024 linear AO atlases. `Courtyard AO UV` is separate from the original UVs. Transparent cutouts, display surfaces, and the distant backdrop were excluded.
- In Eevee, `Courtyard baked occlusion` carries the baked value to the existing compositor. `Courtyard AO strength` defaults to 0.27 and only affects the fill in the shadow band. Set it to 0 to restore the pre-bake look. The current GLBs carry AO as standard `occlusionTexture` on UV channels 0, 1 or 2. The portfolio's `prepareForeground` hooks it into indirect diffuse only; the new lightmaps are separate direct-light inputs.
- Reopened the saved master, checked geometry, existing UVs, packed images, camera and sky, and rendered six before/after frames. At f97, setting AO to 0 reproduced the pre-bake render to within a one-level change in a single channel of one pixel. The one pre-AO recovery ZIP is `PortfolioSolarPunk before AO 66b75ddf4bf4.zip` in the Stairwell Backdrop Review recovery folder.
- **Rebake after scene edits:** Refreshed all three packed atlases and the 281 AO UVs from the edited master. The existing AO compositor, material bindings, and   UVs were preserved. With AO off, all six before/after control frames matched pixel-for-pixel. Recovery: `PortfolioSolarPunk before AO rebake 227304804666.zip`.

### Approved ivy and hanging planter — 1 December 2026

- **Kiosk:** `02 / Suspended rectangular ivy planter` is a long terracotta trough secured to the entry canopy by two metal hangers. Its child, `IVY / 02 • Kiosk housing colony • from trough`, grows from nine soil starts and drapes over both sides of the casing. The screen, button and badge sightlines were checked with 17,137 rays across the sampled opening and exit poses in desktop and portrait, with no blockages from the new meshes. Neither mesh intersects the 38 tested walking surfaces.
- **Elsewhere:** Five local ivy batches are rooted at the root court bed/curb, the planted ledge at Pier 04, two workshop pots in one batch, the archive pot, and the lookout pot. Detached canopy, gallery-jamb, and bridge growth was dropped during the trial. The previous floor-rooted kiosk colony and entry seam are only in the pre-cleanup recovery archive.
- **Ivy promotion (historical):** The approved `PortfolioSolarPunk.IvyTrial.blend` became the master on 1 December. The preceding master is backed up as `C:\Blender\PortfolioSolarPunk.BeforeApprovedIvy.blend`; the trial file was kept.

### Modelling and look-development progress — 2 December 2026

- **Look and materials:** Eevee cel previews established the lighting bands, selective depth/normal ink and restrained glow. The material pass added pale oak decking, honey-fir roofs, painted mineral plaster and stylised foliage. The kiosk keeps its off-white enamel bezel with subtle edge and fastener wear, plus the independent display UV surface. Most of the facility is weathered; Section 04 and the contact booth retain their original finishes. The stair guards are opaque after the glazing trial was reverted; the warm yellow edge strips remain emissive.
- **Detail Pass:** Rerouted the right kiosk vine outside the lower bezel, separated the Section 05 bench and cabinet, reseated the pots and replaced the blocky sakura-bed understory. The workshop gained a soldering station, oscilloscope, detailed hand tools, a multimeter and labeled tins. The archive gained a slim timeline screen, pinned notes, stationery shelf, larger plants, a rubber duck and plum, and two tabletop IDs with fabric lanyards. A single task lamp clears the archive sign and noticeboard. Life Beyond gained pinned ticket stubs, a camera on the seat and string lights on wall hooks independent of the sconces.
- **Camera-visible utilities:** The rain-station solar panel is clear at frame `205`; the east Oculus microturbine is clear at `1080`. The former turbine above Sections 07–08 was replaced by a roof-mounted solar panel aimed at the upper-stair camera, not the current sun. Its full face was checked at `766`, `790` and `799`. No off-camera arrays were added. The remaining rotor has a hub pivot but no   spin animation.
- **Asset and sightline checks:** Verified the archive timeline's 15 sightline samples and the new rooftop panel's facing and roof clearance. Initial detail props were rendered in a private Three.js slice. Follow-up GLB slices verified ivy colors, badge UVs and lanyard materials, bulb emission, and the current six-mesh renewable collection. These checks do not establish full-scene export, browser parity or mobile performance.
- **Approval and cleanup:** Promoted Detail Pass, removed the retired `Courtyard v04 • Field Terminal` scene and purged orphaned local data. The physical Field Terminal kiosk, editable sources, ivy archive, and provenance notes were retained. Reopened the saved master in Blender: only Detail Pass remains, all 1,400 scene objects are intact, and the checked geometry, UVs, material bindings, compositor and camera matched the pre-cleanup copy.

## 2. Journey and camera

Blender uses frames **1–1193 at 30 fps** to review the path and its camera positions, rotations and lenses. `Commons / Position rail.001` and `Commons / Aim rail.001` are non-rendering review curves. The website takes the spatial path and stop poses from the export; Blender's frame labels serve as source references for exact samples. The render framing is **1280 × 768 (5:3)**, so portrait needs its own framing pass.

| Stop | Blender reference frame | Path progress `u` | What is modelled | What the website owns |
|---|---:|---:|---|---|
| 01 Loading | 1 | — | Blender reference at the start of the path, not a separate website stop. | In-site initials loader, progress and entry transition |
| 02 Hero kiosk | 20 | `0.000000` | Weathered terminal, canopy-suspended planter, and cascading ivy clear of the lower-right bezel; controls, signage and planar UV display retained | In-world screen UI with portrait, scanlines and swipe effect; mobile in-site introduction, text handoff and scroll lock |
| 03 Philosophy | 97 | `0.049822` | Wide reveal of the sakura, layered understory, ribbon stair and concrete structure; solar instrumentation at the rain station on the later approach to the lower stairs (`205`) | Cinematic statement in the in-site UI |
| 04 Selected Work | 436 | `0.415349` | Two thin wall-arm-mounted monitors, standing desk, physical selection console, mug, glasses, and headphones | In-world screen UI on the monitors; console behavior, live links, full-screen in-site write-ups and return to the stop |
| 05 More Work | 523 | `0.438078` | Workbench, wall tools and electronics, concentric puck projector, emitter, and non-rendering menu anchor | In-world radial projection with project descriptions and links; in-site dialogue for props |
| 06 Experience | 648 | `0.580534` | Slim timeline display, cabinet with two dossiers and lanyard badges, and dressed noticeboard and shelf | In-world screen UI on the timeline display; full-screen in-site timeline and write-ups |
| 07 Life Beyond | 887 | `0.824386` | Photo wall with eight replaceable photo planes, independently mounted string lights, ticket stubs, camera and seat; roof solar panel reads earlier on the upper-stair approach (`766`–`799` sampled) | Photo wall imagery and a separate horizontally scrollable in-site view with photos, captions and locations |
| 08 Gallery crossroads | 960 | `0.866145` | Recessed portal and threshold off the main route; visitor can continue toward Contact | In-site crossroads choices and gallery loader. The gallery interior is not in the master. |
| 09 Contact | 1105 | `0.963469` | Open-front call booth with lining, furnishings, signage and practical lights; east Oculus turbine visible on approach (`1080`) | Contact links and scheduling in the in-site UI. The booth sets the scene. |
| 09 Closing view | 1184 | `1.000000` | Final view back across the courtyard | Dev-only camera reference |
| 09b Footer | — | — | Not modelled | Footer in the Contact in-site UI. The in-site résumé panel and its printer also sit outside this master scene's geometry scope. |

**Path progress `u`** is the accumulated distance from the start divided by the total path length, approximately **61.686 Blender units**. The table shows the installed export's stop positions, rounded. Multiple samples can have the same `u` with different orientations or focal lengths. Use the designated stop pose to select the intended framing at that position.

For implementation, use [the installed rail CSV](public/assets/stairwell/camera/rail.csv) and [its metadata](public/assets/stairwell/camera/rail.json). The **1,193 pose samples** include `route_u`, position, quaternion, vertical FOV and focal length. The CSV is already in glTF/Three.js Y-up world space with `qx, qy, qz, qw` quaternions; do not convert it again. The kiosk view was widened from **28 mm to 22 mm** and aimed **4.5° higher** to show the trough. The portrait crop still clips the sides of the trough and display, so this is not final responsive framing.

Follow [Spec 01](specs/01-base.md#2-rail-and-scroll) for browser movement: use `route_u` for path position and a named stop's source frame only to locate its exact pose. The export's timing fields belong to Blender review. The old [benchmark CSV](profiling/courtyard-camera-path-approved-ivy.csv) remains a Blender Z-up reference with `qw, qx, qy, qz` columns. Do not mix its coordinate conventions with the installed rail.

## 3. Export bindings to preserve

Use the installed [binding map](public/assets/stairwell/camera/bindings.json) for exact glTF nodes. The inherited `.001` suffixes remain on some nodes; do not strip them indiscriminately. Three.js may sanitize object names, so use `runtime_id` extras where defined or look up the original glTF name through `GLTFLoader.parser.associations`. The 33 non-rendering `TEXT__` anchors retain fallback copy and bounds in extras; production text belongs to the website.

| Function | Blender objects / anchors | Export note |
|---|---|---|
| Hero display | `KIOSK_SCREEN_UV.001` | Bind as `KIOSK_SCREEN_UV`. Keep the planar 0–1 UV surface and export-tested standby glass; replace or blend the material with the website-owned portrait/glass shader. Exclude the temporary `Preview /` graphics. |
| Stair guards | Opaque ribbon bodies and `Stair rail / … yellow edge` | Export the opaque weathered bodies and emissive strips from `ViewLayer`. The glazing trial was reverted. Selective Fog Glow is preview-only; add equivalent bloom in the web post-process if wanted. |
| Kiosk planter and ivy | `02 / Suspended rectangular ivy planter.001`, `IVY / 02 • Kiosk housing colony • from trough.001` | Preserve their parent–child relationship. Both are passive dressing, not kiosk hit targets. |
| Project display panels | `04_DISPLAY_A_UV.001`, `04_DISPLAY_B_UV.001` | Bind as `04_DISPLAY_A_UV` and `04_DISPLAY_B_UV`. Keep independent swappable UV surfaces. The laptop belongs to each scenic photograph, not the room geometry. |
| Project selection and keyboard | `04_PROJECT_1_KEY`, `04_PROJECT_2_KEY`, `04_PROJECT_CONFIRM_SELECT`, and 13 `04_KEY_R##_C##` nodes; separate `04_CONSOLE_FUNCTION_KEY` binding | All 16 keyboard keys have independent transform nodes. Key 1 selects slot `B`, key 2 selects slot `A`, and confirm opens the selected write-up. The function button is additional. Neither monitors nor personal props are console controls. |
| Projector | `05_RADIAL_MENU_ANCHOR.001`, `05 Puck / opal concentric emitter stack.001` | Bind the empty as `05_RADIAL_MENU_ANCHOR` and preserve its relation to the emitter. The facing is tagged as Blender world `-Y`; verify after axis conversion. Render the in-world radial projection at the anchor. |
| Experience | `06_TIMELINE_SCREEN_UV`; `06_DOSSIER_01 — PLUM.001`, `06_DOSSIER_02 — RE SUSTAINABILITY.001` | Export the planar timeline UV surface, not the hidden `06 / Timeline placeholder.001`. The standby graphic is not runtime timeline content. Preserve both dossier hierarchies and use **Plum** in display copy. |
| Personal wall | `07_PHOTO_01_UV.001` through `07_PHOTO_08_UV.001` | Map these eight surfaces to `07_PHOTO_01_UV` through `07_PHOTO_08_UV`. Retain independent UVs and the   offsets and rotations. |
| Gallery entry | `08 / Recessed gallery portal.001`, `08 / Door insert.002` | Bind the separate gallery route at the portal. Keep the main-route continuation available. |
| Contact | `09 / CONTACT • Call booth.001`, `Contact / booth approach anchor.001` | Use the booth and approach transforms as spatial references. Define the in-site Contact controls in the website. |
| Renewables | `Courtyard • Visible renewable utilities`; `Oculus east / Wind rotor` | Passive dressing. Keep the rotor separate at its hub pivot if adding runtime motion; verify the shaft axis after glTF conversion. Solar panels and mounts are static. |

## 4. Geometry budget and visibility

### Installed optimization pass 2

The master now includes `Courtyard • Pass 2 render batches`. The 113 new meshes (92 merged batches, 21 residual meshes) replace 362 active source objects. Edit originals in `Courtyard • Pass 2 editable sources (excluded)` and rebuild affected batches after revisions. The archive is excluded from `ViewLayer` and render. Each new object records its source objects and materials. Use the working view layer, UVs, normals, and vertex colors for export: 26 batches carry exact opaque base colors in `BatchAlbedo` / glTF `COLOR_0`; other shader inputs match, and textured fixtures retain their original UVs/materials. Do not enable the archives or omit vertex colors on export. Screen UVs, project keys, state cues, photo cards, dossier bindings, gallery bindings, booth anchor, and rotor stay independent.

| Metric | Before optimization | Pass 1 | Pass 2 |
|---|---:|---:|---:|
| Renderable Blender geometry objects | 788 | 573 | 324 |
| Evaluated Blender vertices | 87,275 | 81,247 | 81,497 |
| Evaluated Blender faces / triangles | 62,753 / 103,184 | 62,753 / 103,184 | 62,753 / 103,184 |
| Private GLB mesh nodes / primitives | 769 / 1,001 | 554 / 786 | 305 / 399 |
| Private GLB `POSITION` entries | 177,940 | 178,384 | 178,547 |
| Peak Three.js desktop draws | 760 | 591 | **307** |
| Peak Three.js portrait draws | 550 | 335 | **190** |

On the saved GLB, the soft targets were met on **249/309 desktop** samples (<200) and **292/309 portrait** samples (<150). Mean draws were **112.3 desktop / 63.7 portrait**. Remaining peaks are in the closing return (desktop f1169 and portrait f1157), with a secondary cluster during the opening approach. At f436, draws are **98 desktop / 78 portrait**. The route-aware batches preserve more frustum culling than wider merges: the wider alternatives came closer to the peak target, but added roughly 11,200–12,900 mean triangle submissions per sample versus roughly 3,500–3,600 in the installed pass. The GLB carries the same triangles, a few more vertex entries, and a slightly larger payload than pass 1. These are geometry-only Chrome/Three.js r187 results, not FPS, production lighting, or tuned mobile framing.

The camera matched all 1,193 CSV rows after reopening the save. At 33 checked poses per aspect, the largest differences were 39 pixels desktop (640×384) and 97 pixels portrait (390×844) with more than 8/255 channel change; no material, silhouette or topology simplification was installed. The pre-existing east-branch deck overlap was held to the same render order for both pixel-comparison arms, not edited in Blender. For a later pass, audit visibility/occlusion on the opening and closing clusters before another broad merge: at the desktop peak, the unbatched/protected/special-material category submitted 96 draws, the studio 46, and residual material parts 41. At the portrait peak, studio alone submitted 47 draws. Keep an ungated fallback for untested camera motions or projections.

### Installed optimization pass 1

Section 04 now renders 42 one-material batches in `04 Studio • Material batches` in place of 257 passive meshes and text objects. The editable sources, their modifiers and parenting remain in `04 Studio • Editable batch sources (excluded)`; each batch records its source names and original collections. Keep the archive excluded for export. The two monitor UV surfaces, three selector keys and console state cues remain separate. Removed 5,500 isolated vertices from the root-court bushes and 528 from the archive plants without changing their faces, normals, material assignments or triangles. The file opens at Selected Work, frame `436`, on the unchanged camera route.

| Metric | Before pass 1 | After pass 1 |
|---|---:|---:|
| Renderable Blender geometry objects | 788 | 573 |
| Evaluated Blender vertices | 87,275 | 81,247 |
| Evaluated Blender faces / triangles | 62,753 / 103,184 | 62,753 / 103,184 |
| Private geometry-only GLB mesh nodes / primitives | 769 / 1,001 | 554 / 786 |
| Private GLB `POSITION` entries | 177,940 | 178,384 |
| Three.js peak desktop draws | 760 | 591 |
| Three.js peak portrait draws | 550 | 335 |

The draw counts come from Chrome/Three.js r187 over 309   frames per aspect, with no real-time shadows, cel pass, or in-site UI. At frame 436, desktop submissions went from **337 to 122 draws** at the same **24,127 triangles**; portrait went from **155 to 85 draws** with more submitted triangles from the looser batch bounds. The slight rise in exported vertices is distinct from the Blender loose-point cleanup. The comparison exposed overlapping east-branch/lookout decking: opposite render order reproduced the visible pixel differences and matching order eliminated them at the affected shots. Both deck meshes are unchanged and need a separate overlap fix. No visible topology reduction was installed in this pass; shrub and workshop simplification remain separate work.

Before the ivy pass, geometry optimisation reduced **98,844 → 62,314 evaluated triangles (37%)**. Most of the reduction came from lowering bevel segments on secondary details, with smaller savings from curve and text tessellation. Selected accessories use unapplied Decimate modifiers. Seven circular projector components were rebuilt at **24 or 36 sides instead of 72**, keeping their ring profiles and bounds. A few coarse architectural edges gained a restrained single-segment bevel. The optimisation pass did not merge objects; the earlier zone batches for some dressing and fixtures are separate from that pass and retain editable sources in an excluded collection.

### Pre-ivy Blender baseline

The table below is the original Blender snapshot, retained for comparison. It does not include the approved ivy, planter, or kiosk reframing.

| Camera stop | Frame | Objects | Vertices | Faces | Triangles | Est. primitives |
|---|---:|---:|---:|---:|---:|---:|
| **Full Courtyard** | — | **759** | **40,167** | **36,255** | **62,314** | **852** |
| Hero kiosk | 20 | 231 | 18,836 | 15,848 | 25,030 | 285 |
| Philosophy | 97 | 459 | 27,030 | 24,480 | 42,568 | 509 |
| Selected Work | 436 | 317 | 13,064 | 12,638 | 23,122 | 333 |
| More Work | 523 | 42 | 5,192 | 3,863 | 8,171 | 80 |
| Experience | 648 | 48 | 3,333 | 3,244 | 4,859 | 66 |
| Life Beyond | 887 | 39 | 1,290 | 1,497 | 2,147 | 44 |
| Gallery crossroads | 960 | 29 | 4,586 | 4,710 | 6,172 | 38 |
| Contact | 1105 | 148 | 5,950 | 5,427 | 10,343 | 172 |
| Courtyard closing view | 1184 | 308 | 21,238 | 18,331 | 29,794 | 380 |

**How to read this table.** The full scene row counts render-enabled geometry after Blender modifiers, including evaluated text and curves. Faces are Blender polygons before triangulation; vertex counts are before glTF splits. Camera rows count the whole mesh when its bounding sphere intersects the frustum. Meshes hidden behind walls can still count. Estimated primitives are used material slots per object, not measured draw calls. These figures do not cover transitions between stops, portrait framing, shadows, or transparent-pixel overdraw.

**The original visibility check flagged Philosophy.** The sakura contributes **4,363 triangles and 2 estimated primitives** at frame 97. The Section 04 studio contributes **20,801 triangles and 288 estimated primitives**, but only **212 of 34,560 sampled camera rays (0.61%)** hit it first, mostly at the screens. The console and accessories accounted for **13,484 triangles and 165 estimated primitives** but just **6 first hits**. This is a sampled visibility check, not proof that these props are invisible throughout the route.

### Historical comparison: approved ivy revision vs. pre-ivy baseline

| Metric | Pre-ivy master | Approved master | Change |
|---|---:|---:|---:|
| Full-scene evaluated geometry objects | 759 | 766 | +7 |
| Full-scene evaluated triangles | 62,314 | 69,585 | +7,271 (+11.7%) |
| Full-scene estimated mesh primitives | 852 | 861 | +9 |
| Peak desktop proxy draw calls | 637 | 645 | +8 (+1.3%) |
| Peak portrait proxy draw calls | 478 | 480 | +2 (+0.4%) |

The ivy-and-planter validation GLB contains **7,271 triangles, 9 glTF primitives, and one 512 × 512 cutout atlas** in **1.03 MB**. Relative to the immediately preceding rooted trial, the trough revision removed **376 triangles** without adding a texture. The approved master is still **29.6% below** the pre-optimisation model's triangle count.

The [Three.js A/B counts](profiling/courtyard-approved-ivy-browser.csv) cover **310 sampled camera frames** for each of four variants at desktop 1280 × 768 DPR 1 and portrait 390 × 844 DPR 1/2. `original` is pre-ivy geometry with the pre-ivy camera; `approved` combines the approved meshes and camera. `rooted_before_trough` and `approved_original_camera` isolate the planter change from the reframing: at frame 20 the mesh change adds **2 draws** in each aspect; the wider and higher shot exposes **35 more on desktop** and **7 in portrait**. The approved desktop peak is at frame **1169**, and the portrait draw-call peak is at **1157**. The project console and accessories alone account for **165 draws** at both peaks, making them a better first optimisation target than the foliage.

These are renderer counts from a desktop Chrome/Three.js proxy with simplified base materials and no real-time shadows, not a production browser scene or a phone FPS result. The validation GLB is the ivy and planter only, not the portfolio's download size. This table predates the materials and Detail Pass work; remeasure the official scene after assembling the first full export.

## 5. Asset provenance and distribution scope

The hero kiosk is original geometry; the Blender handoff note records its preview graphics and review cameras separately. The central sakura is an imported GLB, split into `Sakura GLB / Bark` and `Sakura GLB / Blossom cards`.

**Bundle scope:** At the project owner's direction, the original sakura, Steppe cutouts, and `sky_116` are included under `public/assets/stairwell/` with the rest of the scene. There is no separate private supplement. Inclusion in the local public folder is not independent verification of redistribution rights or a deployment.

**Ivy credits:** Andre Lages (`@lages.miguel`), *Pergola Ivy Arch low poly*, supplied the leaves reused as opaque geometry with new stems, colours and placement.[3] LOLIPOP (`@lolipop_1707`), *Ivy pack (12 variations, lowpoly, LODs)*, supplied the cutout foliage and 512 px atlas adapted for the root bed.[4] Both are credited as **CC BY 4.0** in Blender text `IVY TRIAL - Sources and review`; carry the attribution, links, licence and changes into the published site.[5] The trough itself is original geometry.

## 6. Installed browser export and remaining integration

### 25 Dec 2026 — final decal, signage and workshop pass

| Area | Installed change |
|---|---|
| **Kiosk selector** | Fitted the `Knobs_01_C.png` PG-RX41 art to a fixed faceplate and a separate dial print. The print is a child of `Kiosk / selector witness mark.001 - Animatable` and follows its existing pivot; the faceplate stays fixed. |
| **Kiosk bezel and buttons** | Reworked the right-oriented `sci-fi-decal-v3-clean-4k-08.png` composition for the lower-left bezel without mirroring the text. It reads as one flat, nearly full-width COMMS ARRAY A-1 sticker, not a contour warp. Removed the trial Caution button decal. Put Signal (`signal.png`) left, Restricted (`warning.png`) centre, and Gate 1-A (`1a.png`) right, with Gate's deliberate orientation intact. Printed each icon into its fitted keycap face, preserving press travel and pivots. |
| **Philosophy sign** | Replaced `P2 / 005 / Field Terminal • Journey stops (02 installed).001` with a 528-triangle, vertex-coloured board: seven timber slats, diagonal faceted ivy and a split-level sill. Kept the sign name and runtime text anchors distinct from the Experience sign. Gave the new board its own embedded AO chart and space in an existing direct-light atlas. |
| **Selected Work** | Left-aligned the WWG-214XF label on `04 / SELECTED WORK backing.001`, leaving the remaining panel for text. Restored `Instructions_02.png` after the `Instructions_02_C.png` trial. Fitted the RX-75G art (`Model_01_B.png`) to `Console ref / bright green CRT header.001`. Moved the trace recess, frame, triangle, pips and two channel labels down the screen to clear it. The chevrons on `04_PROJECT_CONFIRM_SELECT.001 - Animatable` use a transparent background and follow the spacebar; the press binding is unchanged. |
| **More Work** | Placed the Unit X9 label (`sci-fi-decal-v3-clean-4k-02.png`) at the left of `05 / MORE WORK backing.001`, `Caution1.png` on the bench case `P2 / 104 / Dressing batch / 05.001`, and `Caution_02.png` in the lower-right of the workshop panel clear of the tool rail. Enlarged the `Instructions_03_B.png` Zone A sticker to wrap the visible front sidewall of `05 Puck / stacked dark machined housing.001`; moved the conflicting control strip and controls aside while retaining the vents and radial-menu anchor. |
| **Workshop clipping** | Repositioned and flattened the cloth onto the bench. Seated the four pots on the cabinet, aligned the soil and ivy roots, and tucked nearby trailing leaves to eliminate the overlaps flagged in review. |

**Rebake and export.** Cycles OptiX, frame 1: 128 samples for direct light on **333 primitives across 244 receiver nodes**; 40 samples for AO, with three shared 1024 px atlases and a dedicated 256 px Philosophy chart. Baked all six direct zones at 512×512 in the exported UVs, including the existing reverse stair and rotor charts. The baked light disables world/GI/emissive contribution and keeps the authored Sun settings in the source untouched. The courtyard GLB has 423 primitives. The sakura's geometry, UVs and transforms are unchanged; only its embedded AO was refreshed. The backdrop, Steppe, camera rail and binding manifest are byte-identical. The two repositioned CRT label anchors keep their original IDs; their offsets are intentional.

**Rollback and source.** The previous project backup remains at `E:/Projects/Portfolio_AishS-backups/stairwell-before-20261225-163757`, with its source snapshot at `E:/Projects/Portfolio_AishS-backups/stairwell-source-20261225-163757.blend`. The latest rebake used a separate copy of the current saved Blender revision (`34b96a123577`). Comparing exports from the two source revisions showed no geometry or UV layout change beyond floating-point rounding, so the installed meshes and the higher-density stair strip were retained. Only the lighting and embedded AO were refreshed. The local portfolio was reviewed at the kiosk, Philosophy (desktop and portrait), Selected Work, More Work, and Contact; sampled open stair and blade faces still receive sun, and blocked stair samples remain in shade. See [asset notices](public/assets/stairwell/LICENSES.md) for decal provenance before publishing.

The [asset bundle](public/assets/stairwell/README.md) is exported from `Main` → `ViewLayer` in the Blender master. Use the [manifest](public/assets/stairwell/manifest.json) as the starting point; runtime URLs are under `/assets/stairwell/`.

| Asset | Runtime use |
|---|---|
| `models/courtyard.glb` + `models/courtyard-sakura.glb` | Foreground and sakura, as siblings in the same world space. The models carry packed textures and AO; the foreground model also holds the decal atlas and interaction bindings. |
| `models/backdrop.glb` + `models/steppe-towers.glb` | Landscape, procedural skyline and separate Steppe ring. The GLBs have unlit fallback materials. Use `environment/backdrop.json` for masks, palettes and layer settings; disable depth writes for blended rings and render them farthest to nearest. |
| `environment/lighting.json` + `environment/fleet-motion.json` | Original sky panorama or six cubemap faces, sunset light metadata, and the sampled fleet motion. Load one sky representation, not both. |
| [`lighting/lightmaps.json`](public/assets/stairwell/lighting/lightmaps.json) + `lighting/*.exr` | Direct sun with shadows, separate sun visibility, and direct illumination from all 15 non-Sun lights. Six UV zones, including the stair and wind rotor reverse faces; one 512×512 map per zone and pass. |
| `camera/rail.csv`, `camera/rail.json`, `camera/bindings.json` | Sampled Y-up poses and FOV, stop metadata, and exact mesh, control and text IDs. |
| `textures/kiosk/`, [`LICENSES.md`](public/assets/stairwell/LICENSES.md) | Two kiosk portrait inputs and asset source/attribution notices. |

**Verified:** The four GLBs passed Khronos validation with zero errors or warnings and loaded in Chrome with Three.js r187. The loader resolved all 70 IDs and decoded all 18 EXRs; the Spacebar and selector artwork followed their animatable parents. The rail retains all 1,193 samples. The 12 sun/lamps files total 6.41 MiB; all 18 files total 7.18 MiB. The running portfolio’s Cel renderer also rendered Kiosk, Selected Work and More Work on desktop and Philosophy with a 412 × 820 touch viewport, serving the final staged assets. This smoke test used the existing local portrait fixtures; the external portrait CDN returned CORS errors from localhost without them. It is not a physical phone test. The asset tests are independent of unrelated palette and kiosk-preset checks.

| Remaining work | Acceptance check |
|---|---|
| **Match the Blender cel palette** | The web surface renderer already replaces matching live direct-diffuse lighting on bound receivers. The cel composite still bands the finished lit image rather than choosing cool shade and warm sun from the sun/shadow signal. Any parity pass should preserve ambient AO, backdrop haze and ink exclusion, emissive materials (including the intentionally magenta rail), and live lighting on unbound surfaces. |
| **Wire website interactions and content** | Use the bindings for kiosk portrait effects, project displays and confirmation, projector menu, timeline, photo wall, gallery entry and Contact. Supply the final graphics and text from the website rather than baking them into Blender. The [Render Room experiment](experiments/scene/README.md) remains separate. |
| **Verify the complete route and device budget** | Check approach, holds and exits on desktop and portrait, through final framing, accessibility/touch targets and real Phone (1) profiling. Preserve the bundled asset credits. |

### Direct light bake: coverage and Three.js integration

Cycles isolated the frame-1 Sun and the 15 non-Sun lights against neutral albedo. The non-Sun lights were enabled for their own bake, not re-enabled in the Eevee Beauty render. The baked `sun` RGB includes cast shadows; `sunVisibility.r` is a separate visibility mask (0 blocked, 1 clear on surfaces facing the sun); `lamps` RGB includes the non-Sun lights and their shadows. These passes exclude world lighting, indirect bounce and mesh emission. There are **244 receiver nodes / 333 material primitives** in `courtyard.glb` and `courtyard-sakura.glb`. Unbound materials and moving props retain dynamic lighting. AO remains its own map and affects ambient fill, not the baked direct terms.

**Previous 1K rebake (historical):** Cycles OptiX, 128 samples. Separate atlas space for the Selected Work wall/worktop and Contact landing preserves sharper shadow detail with smaller maps. Only the temporary bake Sun used a 0.10° angle to approximate the harder Eevee shadow; the live Sun's settings were not changed. That pass installed the UVs and maps for Blender review.

**Previous portfolio export (historical):** The original five 512 px zones use a linear 2×2 downsample of the 1K Cycles bake. They preserve the UV layout, receiver coverage, linear HDR range, and renderer settings. The 1K sources are not served with the portfolio.

**Stair and wind rotor reverse faces:** At Philosophy (f97), the visible reverse sides of `P2 / 024 / Commons` and the airfoil and tip surfaces of `Oculus east / Wind rotor` were sampling a bake for the opposite normals. The export keeps the front-face bake and adds three reverse-wound, one-sided primitives on the same two nodes. Their `stair-rotor-reverse` UV zone was baked at 512 px in Cycles OptiX (128 samples) with the scene's static casters. The albedo and AO UVs, front-face lightmaps, and rotor pivot are unchanged. Four exposed samples regained direct sunlight; two stair samples with verified occluders still received under 5% of the unobstructed sun. No shader change or Blender master save was needed. The rotor bake applies to the exported static pose, not a future spinning animation.

**Stair shadow detail (historical measurement, chart retained):** Repacked the visible curved panel as one continuous **492 × 77 texel** strip in the same 512 px atlas, using an arc-length unwrap. Other stair charts were packed at 90% of their old linear scale. Only the stair receiver was rebaked; the rotor UVs and its protected texels stayed unchanged. At the same Philosophy pose and viewport, the median sampled sun-to-shadow transition across eight vertical transects narrowed from **10.4 to 3.0 screen pixels**. This refinement adds no maps or draw calls; the existing sun and lamp EXRs together grew by **100,249 bytes**.

1. Use `GLTFLoader` for the four GLBs. Read `environment/lighting.json` → `bakedLighting` to locate `lighting/lightmaps.json`. Resolve texture paths beneath `/assets/stairwell/`.
2. For each bound mesh, use `gltf.parser.associations` to get the original mesh/primitive indices. Read `primitive.extras.stairwellLightmap` for `{ zone, texCoord }`. In Three.js r187 those three channels are `uv1`, `uv2`, and `uv3`; don't assume the AO, albedo, or lightmap UVs are interchangeable. Use `EXRLoader`, leave the loaded texture's `flipY` false, and sample at `vec2(u, 1.0 - v)`. The EXRs are linear half-float, so don't apply an sRGB decode or clamp the HDR values before shading.
3. In the foreground surface shader, start with `albedo * (sunRGB * sunGain + lampsRGB * lampGain)` replacing the corresponding live direct-diffuse terms **only on bound primitives**. Keep ambient fill and its AO, emission, and independently tuned specular separate. If using a live sun instead, apply `sunVisibility.r` to that sun only and omit baked sun RGB. Multiplying baked sun RGB by visibility again double-applies the shadow. No extra full-screen pass is needed.
4. Use the single **512×512** set on all devices. The 18 EXRs total **7.18 MiB** on disk, including **6.41 MiB** for the 12 loaded sun and lamp maps. Only load the separate visibility maps for code that uses them. See the [Three.js loader example and shader notes](public/assets/stairwell/README.md#using-the-baked-lights-in-threejs).

## 7. Three.js test priorities

1. **Establish a simple baseline.** Start with minimal runtime lighting and no real-time shadows; measure before adding the cel pass or kiosk effects.
2. **Measure through the journey.** Capture frame times and actual draw calls through the approach to Philosophy, the Section 04 stop, and the closing view. Test a physical phone in portrait at DPR 1 first and compare with a higher pixel ratio.
3. **Optimise the measured bottleneck.** If submission cost dominates, test camera-segment detail visibility. If the pixel-ratio test changes frame time substantially, investigate transparency, shadows, and post-processing first.

The verified pre-optimisation backup is `C:\Blender\PortfolioSolarPunk.Backup.20261201-144140-255812.blend`. The proxy does not verify a production GLB, production frame time, or mobile FPS.

## Sources
[3] https://sketchfab.com/3d-models/pergola-ivy-arch-low-poly-ab557f112e804c129e5a631761b6394e — *Pergola Ivy Arch low poly* — Andre Lages
[4] https://sketchfab.com/3d-models/ivy-pack-12-variations-lowpoly-lods-0c80d67aa8fb4688bd1187518e4cc686 — *Ivy pack (12 variations, lowpoly, LODs)* — LOLIPOP
[5] https://creativecommons.org/licenses/by/4.0/ — Creative Commons Attribution 4.0 International
