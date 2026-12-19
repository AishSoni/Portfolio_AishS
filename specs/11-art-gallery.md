# Spec 11 — Art Gallery

**Status: outline only. Expand and review this spec with Aish before implementing the exhibition.**

The Art Gallery is a required part of the portfolio: an immersive exhibition of Aish's artwork at `/gallery`, separate from the main 3D portfolio route. The entrance and route handoff are covered in Spec 10; most exhibition decisions and work are deferred until this spec is expanded. See [design.md §9.8](../design.md#98-art-gallery).

## 1. Agreed boundaries

- [Spec 10](10-contact-and-crossroads.md#5-gallery-route-handoff-and-back) owns the crossroads choice, door approach, and covered handoff to `/gallery`. The main portfolio route loads only its side of the entrance. Do not prefetch the gallery route, loader, or media from `/`.
- On entry, show the `GalleryLoader.tsx` art-account logo loader from [Spec 03](03-basic-site-ui.md#3-standalone-loading-screens). It is **in-site UI**. Keep the exhibition covered until its opening view is ready; define what readiness means when the gallery is designed. Keep the portfolio navbar hidden on `/gallery`.
- Use the [UI palettes](../design.md#46-ui-palettes) for the matching interface layer. The loader surface uses `in-site.overlay-cover`; the art-account logo and exhibited artwork retain their own colours.
- Browser Back after entering from the portfolio returns to plain `/` at the hero kiosk. The gallery does not add a synthetic history entry on direct visits.
- Use [Sanity for published photos and videos](02-lazy-loading.md#2-sanity-media-setup) and the shared Velite/MDX content source for editable text. Keep gallery requests out of main-journey loading and its benchmark. The gallery's own asset groups and loading order are still open.
- Enable the reserved dev shortcut `8` only when the gallery experience is available.

## 2. Decide before implementation

Define the artwork selection and sequence, exhibition space, visitor movement and artwork interactions, and desktop and portrait behavior. Then specify the runtime and assets, what must load before the first view, and how to verify the opening and return. The Render Room experiment is a reference; adopting its scene or controls requires a separate decision.
