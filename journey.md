Portfolio Journey:

See [UI terminology](design.md#71-overall-approach) for where the different interfaces appear.

Scroll moves the visitor along the portfolio path. Each stop has its own framing, and visitors move between stops at their own pace within the scroll speed cap.

1. Loading screen: The in-site loader opens on a flat charcoal stage with my enlarged white `As` centered in Fraunces. Seven retro ribbons rise behind it in staggered centre-led waves, gathered above the monogram and flaring outward below. Once the scene is ready, a closing wave pulls the ribbons upward and out, leaving the `As` alone for a beat. The `As` then moves into the top-left navbar position while the charcoal fades to the 3D scene and the rest of the interface fades in.

2. Hero Section: A physical 3D kiosk holds my portrait on its in-world screen UI. Moving across the glass leaves an iridescent sheen around the portrait and a fading mosaic reveal of a solarpunk version of me. On desktop the screen can also carry my introduction. On mobile the introduction starts in the in-site UI above and below the kiosk, then moves onto the in-world screen UI when the visitor taps the glass and moves closer.

3. Philosophy: Cinematic text in the in-site UI expresses my work ethic, philosophy and ambitions over the 3D scenery.

4. Selected Work: Two star projects (currently Sabha AI & Fabriik) appear on wall-arm monitors above a scenic workbench. A physical console selects the corresponding monitor's in-world screen UI. Confirm transitions from that monitor to a detailed write-up in the full-screen in-site UI. Each project also has a live link.

5. More of my work: The puck projects a rotating circular word menu into the scene. The projected menu offers GitHub links and short project descriptions. Objects around it can open in-site dialogue.

6. Experience, A Story in the Making: The archive timeline's in-world screen UI and physical dossiers lead to a full-screen timeline in the in-site UI, with detailed write-ups on Plum and RE Sustainability.

7. A Life Beyond Academics: The 3D stop has a wall of eight photographs. A separate horizontally scrollable view in the in-site UI shows my photos, location tags and a short phrase for each glimpse of life beyond academics.

8. Art Gallery: The in-site UI at the crossroads lets visitors enter the gallery or continue to Contact. The recessed door leads to a separate route with an in-site loader that showcases my art-account logo animation. The gallery pays tribute to my artwork.

9. Contact Section: An in-world call booth sets the scene at the journey's end. The in-site UI provides ways to contact me, including booking a 15-minute call on my Google Calendar.

9b. The Contact in-site UI also contains the footer and the stylized line “My contributions, to a better future…”

Notes:

1. The persistent résumé button opens an [Atomic Space Age sidebar](specs/03-basic-site-ui.md#5-résumé-panel-and-printer) with an amber header, a cream preview and slanted PDF actions. Activate the 3D printer to feed out the résumé in about 3–4 seconds, then select **View PDF** or **Download PDF**. See [Navbar and confirmation](specs/03-basic-site-ui.md#4-navbar-and-confirmation) for when the button appears and at what opacity.

Tech Stack: Next.js (app router), React Three Fiber, Three.js, WebGL, Zustand, Velite + MDX, Zustand, Sanity CMS, r3f-perf, Spector.js
