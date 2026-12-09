# Performance Check 2 — Detail Pass geometry and batching scout

**Recommendation:** Batch Section 04 by prop and material first. Next batch passive kiosk and booth hardware. Reduce geometry separately: replace the root-court shrubs’ dense inner volume with a lower-density version and simplify the workshop’s repeated tool details. Do not optimize the sakura first.

This is a read-only audit of `Courtyard v04 • Detail Pass` in `C:\Blender\PortfolioSolarPunk.blend`, SHA-256 `af6db6845f568057b7742eb9be84fe1e0c493f1c1bbe1ebc84fe5a7888dbc580`. No changes to the master or existing proxy inputs, and no public asset upload.

## Current budget

| Scope | Geometry objects / mesh nodes | Vertices | Faces | Triangles | Used slots / primitives |
|---|---:|---:|---:|---:|---:|
| Evaluated Blender, renderable on `ViewLayer` | 788 | 87,275 | 62,753 | 103,184 | 1,020 |
| Private GLB, with website-replaced preview graphics omitted | 769 | 177,940 | — | 102,106 | 1,001 |

The Blender scene graph has 1,400 objects; 536 geometric objects are hidden/excluded and 76 objects are cameras, lights or empties. The probe omitted 19 preview meshes from the 788 renderable objects. The GLB vertex count sums `POSITION` accessor counts per primitive; material, normal and UV splits make it different from the Blender vertex count. It is not a count of unique positions or actual vertex shader invocations. The geometry-only private GLB was 9.44 MB (decimal), with 41 embedded images; it is not the production export. The approved-ivy predecessor was measured at 69,585 triangles. The Detail Pass carries 33,599 more; the current root-court shrubs alone contribute 13,238 triangles versus 4,363 for the whole imported sakura.

## Draw calls: batch by object family and material

Chrome/Three.js r187, actual `WebGLRenderer.info` on the imported private GLB. The sweep covers 309 camera poses per aspect, including between stops, with no shadows, cel pass or in-site UI. The report uses Blender frame numbers to identify the sampled poses. Portrait uses the same camera poses and vertical FOV as desktop, not a final responsive camera. These are submissions, not visible triangle counts, frame times or phone FPS.

| Geometry-only browser probe | Desktop peak draws | Portrait peak draws |
|---|---:|---:|
| Unbatched | 760 (f1169) | 550 (f1157) |
| Section 04 only, local subassemblies | 591 (f1173) | 335 (f1157) |
| Local batches, all tested bays | **503 (f1173)** | **295 (f1157)** |

At Selected Work (f436), the local test went from **337 → 122** draws on desktop, with the same 24,127 submitted triangles. Portrait went **155 → 83** draws but **12,051 → 15,319** submitted triangles: larger batch bounds bring previously culled pieces into the frustum. At the worst sampled transition the local merge adds 7,098 submitted triangles on desktop and 5,376 in portrait, even though it changes no mesh topology. Pooling all matching studio materials across the whole bay instead of the tested props increases those worst costs to 13,200 and 9,354 triangles. It is not a good default.

The tested local variant replaces 386 source primitives with 61 single-material batches; this yields **1,001 → 676** active mesh primitives. If baked as one node per batch without retaining original mesh nodes, **769 → 465** mesh-bearing export nodes are projected (365 originals fully replaced; one multi-material node partially replaced). Those are export-derivative targets, not a request to collapse the editable Blender scene.

| Order | Assembly candidates | Replaced source primitives → batches |
|---|---|---:|
| 1 | Section 04: console chassis, static CRT trim and keyboard grouped separately; headphones, glasses/visor and mug separately; Monitor A and B with their own arms/mounts; desk | **257 → 42** |
| 2 | Kiosk: passive fasteners, vent/grille inserts, heat-sink and trim; no display or control merges | **55 → 4** |
| 3 | Contact: felt slats, floor planks and vent slits, each in its own group | **39 → 3** |
| 4 | Workshop bench-top parts with shared materials (not the whole bay or radial anchor) | 23 → 10 |
| 5 | Polaroid frames and tape; leave all eight UV surfaces independent | 12 → 2 |

The batch experiment concatenated compatible indexed geometry, preserving transforms, normals, UVs and real glTF materials. A same-material join can reduce many draws; a Blender join that retains separate material groups can reduce nodes without reducing draws. The local batch rendered at most one pixel with a change greater than 8/255 per channel at each of the 25 checked poses per aspect. This does not verify interactive state or picking. Keep the kiosk UV and controls, both project monitor UVs, the three selector keys and state indicators, the projector emitter and anchor, the timeline and dossiers, the photo UVs, the gallery portal and booth anchors, and the turbine rotor separate. Do not batch alpha layers with opaque objects or merge across floors. Repeated tiny static objects are good batch candidates; prefer `InstancedMesh` only where they truly share geometry/material and keeping individual transforms is useful. The headphones alone have 21 identical grille dots.

**Next culling test:** At desktop f97 and f1169, the console and accessories alone submit **165 draws / 13,484 triangles** in both shots. Temporarily hiding the Section 04 close-up package (console/accessories plus mug) changed 2 pixels at desktop f97 and 0 at f1169 in the reduced-resolution check, but changed 148 at desktop f1140 and 127 at portrait f205. Retain the screens and bay silhouette; test a far version of the close-up props and validate the transitions in both aspects before introducing any visibility gates. Do not blindly hide all of Section 04 when the visitor leaves it.

## Geometry: cut topology, not just nodes

Five scratch trials used angle-limited dissolve or decimation. Each changed asset was also exported to a private GLB slice and compared against the same browser scene. The reductions below are measured, not approval of the appearance.

| Priority | Target | Blender verts | Faces | Triangles | Approach |
|---|---|---:|---:|---:|---|
| 1 | `03 Detail / Root court broadleaf bushes` | 22,167 → 18,042 | 11,320 → 7,290 | **13,238 → 7,942** | Use this as a budget probe. Rebuild with fewer inner leaves and lower-sided hidden cores/stems, preserving the crown, outer leaves and light/dark fold. The generator adds each two-tone leaf’s vertex positions twice; 5,500 vertices in this mesh are unused by faces and do not buy any runtime triangle saving. |
| 2 | `05 Detail / Service rail tools and labeled tins` | 2,801 → 1,796 | 1,974 → 1,386 | **5,022 → 2,900** | Start with the knurl bands and repeated tin-lid ribs (1,924 triangles use the knurl material). Replace micro relief with a reusable surface treatment and keep labels, outlines and near-facing detail. |
| 2 | `05 Detail / Screwdrivers and solder reels` | 1,182 → 739 | 969 → 745 | **2,184 → 1,310** | Simplify hidden circular caps and step/ring counts; protect handle and spool silhouettes. |
| 3 | `07 Detail / Polaroid string lights` | 1,142 → 996 | 1,107 → 946 | **2,124 → 1,832** | The 1° dissolve trial retained four material groups, including bulbs. Review thin cables and the emissive silhouette at the photo wall. |
| Later | `06 Detail / Larger plants beside archive cabinet` | 2,298 → 1,894 | 1,184 → 815 | **1,524 → 914** | Defer this automatic cut: the combined trial had its strongest desktop pixel differences at the archive hold. Reduce internal foliage separately rather than decimating the pots and rim. |

Together the five trials removed **9,194 triangles** and **17,665 glTF `POSITION` entries** without cutting draw groups (9.0% and 9.9% of the private baseline, respectively). The combined screen was not identical: at the archive hold f648, 598 of 96,000 desktop sample pixels changed by more than 8/255; at portrait f70, 745 of 124,800 changed. A larger resolution, close crops, and the intended cel pass are needed before accepting simplifications. Limited dissolve at 1° did not save *any* triangles on the root-court foliage or workshop meshes. Leave the sakura as-is until alpha-card overdraw actually shows up as a bottleneck.

## Evidence and rerun

- [Per-object Blender and GLB budget](courtyard-detail-pass-object-budget.csv)
- [Browser sweeps and separate pixel checks](courtyard-detail-pass-browser.csv) — blank cells indicate a variant was not captured at that frame; draw peaks use the 309 common sweep frames per aspect. Pixel checks use 400×240 or 240×520 targets.
- [Exact batch membership](courtyard-detail-pass-batch-groups.csv) — for a multi-material source, the row names the contributing material, not necessarily the whole node.
- [Topology trials](courtyard-detail-pass-topology.csv) — geometric deviation is a nearest-surface sample at vertices, in Blender units, not a silhouette/render error.

The earlier tools were recovered from Hermes scratch: `courtyard_geometry_budget_profile.py` and its original snapshot (culling fixtures and legacy counts reproduced), `courtyard-ivy-bench/probe.html` / `hanging-browser.mjs` (local Chrome/Three harness reused for the current GLB and camera CSV), and `stairwell-cel-preview/detail_geometry.py` / `detail_dressing.py` / `markup_revision.py` (connected-component inspection and source topology). The old peak counts are historical inputs, not Detail Pass measurements. First implementation test: build the Section 04 batches in a separate derivative, validate the picking contract, then rerun the same camera sweep with the actual loader and measure frame time on a physical phone in portrait.
