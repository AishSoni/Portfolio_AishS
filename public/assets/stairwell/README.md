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
| [`lighting/lightmaps.json`](lighting/lightmaps.json) + `lighting/*.exr` | Static direct sun (including cast shadows), separate sun visibility, and direct light from all 15 non-Sun light objects. Every exported direct-light map is 512×512. Six UV zones include Selected Work, Contact, and the stair/rotor reverse faces. |
| `textures/kiosk/` | Color and solarpunk portrait inputs used by the existing kiosk effect. |
| [`LICENSES.md`](LICENSES.md) | Credits and notices. |
| `manifest.json` | Paths, byte counts and SHA-256 hashes. |

## December 25, 2026 handoff

The foreground includes the kiosk, sign, console and workbench revisions in the [modelling report](../../../modelling-report.md). The lightmaps were rebaked from saved Blender revision `34b96a123577` against the final exported UVs. All six direct-light zones remain 512×512. The courtyard and sakura share the same refreshed Commons AO atlas; geometry, UV layout, camera rail, bindings, backdrop, Steppe, and existing URLs are unchanged. The stair's high-density UV strip and both sides of the rotor and stair receiving surfaces remain in the export.

## Runtime notes

- Follow [the browser camera spec](../../../specs/01-base.md#2-rail-and-scroll): path progress is normalized distance (`route_u`). The export's timing fields are Blender metadata. Use each named stop's designated sample for its exact framing, including when several samples share a path position.

- Use `GLTFLoader` without a compression decoder. It loads the embedded AO as standard `occlusionTexture` with its own UV channel. The portfolio's `prepareForeground` applies AO to indirect diffuse only; keep this separate from the new direct-light maps.
- Render the distant landscape separately from the foreground cel edge detector. Use `environment/backdrop.json` to reconstruct dynamic skyline coloring and haze; its GLB fallback is not an Eevee compositor match. For blended skyline layers, disable depth writes and render farthest to nearest. The portfolio runtime supplies the in-world screen UI for the kiosk, project monitors and archive timeline, as well as images for the photo wall. Blank bindings are intentional. In-site overlays, navigation and full-screen views are independent of these scene surfaces. See [UI terminology](../../../design.md#71-overall-approach).
- The smoke-tinted visor uses a real `BLEND` material. Render it in a forward transparency pass for the final cel pipeline, or use the existing private fixture’s cutout approximation for a smoke test. This package does not change the visor into a cutout.
- Kiosk-area atmosphere is procedural and lives in the portfolio runtime, not in these GLBs. The glass sheen overlay reuses the `KIOSK_SCREEN_UV.001` geometry and UVs; foliage sway and warm-tip weights are derived from vertex positions at load; drifting petals are instanced quads generated in code. These procedural effects need no separate asset export.
- For `sky_116`, use either `environment/sky-116-equirect.png` or the six faces listed in `environment/lighting.json` in Three.js `CubeTextureLoader` order (`px`, `nx`, `py`, `ny`, `pz`, `nz`). Load the sakura and Steppe GLBs once, in the same world space as the base scene.

## Using the baked lights in Three.js

The EXRs are optional linear HDR data, not glTF `lightMap` or emissive textures. `GLTFLoader` alone does not load them. `environment/lighting.json` points to the index; every path inside that index is relative to `/assets/stairwell/`. The two foreground GLBs together bind **333 primitives on 244 static mesh nodes**. Bind by the primitive, not by name or object-wide material: unbound primitives (including moving controls and the landscape) retain the normal lighting path.

The stair plaster and wind rotor airfoil/tip primitives use separate, one-sided faces for the front and reverse bakes. Keep face culling enabled on those materials so each side uses the correct atlas. The front faces retain their original UVs; the refreshed reverse faces use `stair-rotor-reverse` through the standard binding. The curved stair panel has a continuous 492 × 77 texel strip in that same 512 px atlas; the rotor's atlas footprint is unchanged. If the rotor is animated later, it will need a lighting path appropriate for moving geometry.

```js
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';

const base = '/assets/stairwell/';
const exr = new EXRLoader(); // r187 defaults to half-float, flipY=false
const response = await fetch(base + 'lighting/lightmaps.json');
if (!response.ok) throw new Error(`Lightmap index: ${response.status}`);
const lightmaps = await response.json();
const maps = new Map(); // share textures across materials and both GLBs
function mapsFor(gltf, mesh) {
  const binding = gltf.parser.associations.get(mesh);
  if (binding?.meshes == null || binding.primitives == null) return null;
  const primitive = gltf.parser.json.meshes[binding.meshes].primitives[binding.primitives];
  const bake = primitive.extras?.stairwellLightmap;
  if (!bake) return null;
  const uvAttribute = bake.texCoord === 0 ? 'uv' : `uv${bake.texCoord}`;
  if (!mesh.geometry.getAttribute(uvAttribute)) throw new Error(`Missing ${uvAttribute}`);
  const { sun, lamps } = lightmaps.zones[bake.zone].textures;
  const load = path => {
    if (!maps.has(path)) maps.set(path, exr.loadAsync(base + path));
    return maps.get(path);
  };
  return { uvAttribute, textures: Promise.all([load(sun), load(lamps)]) };
}
```

In the foreground **surface pass**, pass the selected attribute (`uv1`, `uv2`, or `uv3` in this export) from vertex to fragment. Leave the loaded texture's `flipY` at its default (`false`) and sample at `vec2(vLightUV.x, 1.0 - vLightUV.y)`; do not flip again. Sample `sun.rgb` and `lamps.rgb` in linear space before tones or cel bands. For a neutral-diffuse starting point, use `directDiffuse = albedo * (sunRGB * sunGain + lampsRGB * lampGain)` **instead of** the matching live direct-diffuse contributions on bound primitives. Keep ambient fill (and its AO), emission, and any separately tuned specular response independent. If keeping a live sun, use `sunVisibility.r` to gate that sun instead of using the baked sun RGB; the RGB already contains shadows. No GI, sky fill, or emissive-screen spill is baked into these direct passes. The runtime adds its smooth screen spill, local dapple and foliage tip/sway in the foreground surface shader on top of the active lighting path, without changing these maps.

The portfolio's baked-lighting loader uses these bindings and caches textures by URL and material variants by source material, zone, and UV channel. Both device presets use the same 512×512 maps when baked lighting is enabled. The renderer loads the 12 sun/lamps EXRs (6.41 MiB), not the six optional visibility maps (7.18 MiB for all 18 maps). Keep visibility separate from the already-shadowed sun RGB. File sizes are not resident GPU sizes. Future portfolio direct-light exports should provide one 512×512 map per zone and pass, with no additional resolution tiers. The Blender source bakes and embedded glTF AO maps are separate.

## License notes

Preserve the credits and source links in [`LICENSES.md`](LICENSES.md). Local inclusion does not establish third-party redistribution rights.
