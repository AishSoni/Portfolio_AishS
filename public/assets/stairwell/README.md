# The Stairwell — browser scene assets

Serve this directory at `/assets/stairwell/`. It is the complete local Blender → GLB handoff, including the sakura, Steppe towers, and original `sky_116` skybox. There is no separate preview package. The editable Blender master is separate; this handoff was not deployed and does not implement portfolio interactions.

| Path | Use |
|---|---|
| `models/courtyard.glb` | Foreground with the active mesh batches, portable materials, packed textures, AO and decal atlas. Preserves independent console keys, screen surfaces, photo surfaces, interaction anchors and text placeholders. |
| `models/backdrop.glb` | Terrain, procedural skyline rings, fields, service road, farm pieces, tethers and airborne meshes. Contains unlit fallback materials for a basic glTF viewer. |
| `models/courtyard-sakura.glb` and `models/steppe-towers.glb` | Sakura tree and Steppe skyline ring. Add as siblings of the foreground and backdrop roots without re-centering. |
| `camera/rail.csv` + `camera/rail.json` | 1,193 pose samples along the camera path, lens and clipping values, and named stop poses. Positions are already in Y-up glTF/Three.js world coordinates; quaternions are `xyzw`. Don’t convert them a second time. |
| `camera/bindings.json` | Stable IDs to exact source glTF node names. Three.js may sanitize object names; use `GLTFLoader.parser.associations` and `parser.json.nodes` for exact names, or index the `runtime_id` extras. `TEXT__` empty nodes carry role, fallback and bounds in extras. |
| `environment/` | Procedural and Steppe skyline masks, original sky panorama and cubemap faces, palette/opacity/ordering metadata, sunset lighting and the airborne fleet transform track. The latter is parent-local in glTF coordinates. |
| `textures/kiosk/` | Color and solarpunk portrait inputs used by the existing kiosk effect. |
| `licenses/` | Credits and notices. |
| `manifest.json` | Paths, byte counts and SHA-256 hashes. |

## Runtime notes

- Follow [the browser camera spec](../../../specs/01-base.md#2-rail-and-scroll): path progress is normalized distance (`route_u`). The export's timing fields are Blender metadata. Use each named stop's designated sample for its exact framing, including when several samples share a path position.

- Use `GLTFLoader` without a compression decoder. Standard Three.js materials pick up `occlusionTexture` automatically. The three baked AO atlases are embedded, losslessly reduced to the red channel sampled by glTF, and use UV channels 0, 1 or 2 as recorded per primitive. For the custom cel shader, sample `aoMap` at its specified channel and attenuate **ambient fill only**. The existing cel fixture does not yet use the baked AO.
- Render the distant landscape separately from the foreground cel edge detector. Use `environment/backdrop.json` to reconstruct dynamic skyline coloring and haze; its GLB fallback is not an Eevee compositor match. For blended skyline layers, disable depth writes and render farthest to nearest. The portfolio runtime supplies the in-world screen UI for the kiosk, project monitors and archive timeline, as well as images for the photo wall. Blank bindings are intentional. In-site overlays, navigation and full-screen views are independent of these scene surfaces. See [UI terminology](../../../design.md#71-overall-approach).
- The smoke-tinted visor uses a real `BLEND` material. Render it in a forward transparency pass for the final cel pipeline, or use the existing private fixture’s cutout approximation for a smoke test. This package does not change the visor into a cutout.
- For `sky_116`, use either `environment/sky-116-equirect.png` or the six faces listed in `environment/lighting.json` in Three.js `CubeTextureLoader` order (`px`, `nx`, `py`, `ny`, `pz`, `nz`). Load the sakura and Steppe GLBs once, in the same world space as the base scene.

## License notes

The included ivy adaptations retain CC BY 4.0 attribution. Phosphor is MIT; Guidance is CC BY 4.0. Preserve those notices and source links.
