# Spec 13 — CI/CD & Deployment

Replace the portfolio currently live from `main` with the version on `new-portfolio-v2`. Keep the existing **Vercel** project and public domain, host the CMS and Studio on **Sanity**, and run the full test suite in **GitHub Actions**. Use the [Performance Check & Polish report](12-performance-check-and-polish.md#3-polish-and-report) to distinguish unresolved functional defects from soft performance gaps before release.

## 1. Deployment layout

| Area | Deployment contract |
| --- | --- |
| **Portfolio** | Deploy the root Next.js app to the existing Vercel project. Serve `/`, `/gallery`, and the server endpoints for published content and media references from that project. Keep the gallery loader media and installed portfolio bundle in `public/` at their existing paths. The new app replaces the old public site in full. |
| **Content and Studio** | Build the published Velite/MDX content with the main portfolio. Deploy `studio/` separately to Sanity hosting. The production app reads published Sanity media from its configured dataset. Studio is an editor surface, not a portfolio route. |
| **Environments** | Keep local, preview, and production configuration explicit. Use published test media in preview, with no production write access. Keep any Sanity read token server-side and scoped to the data the app needs. Document required variables and their scope without committing secret values. Keep the dev flag off or unset on public previews and production. |

The production branch remains `main`. Before cutover, verify that the existing Vercel project's build settings point to the new root app and that production has the correct Sanity project and dataset settings. The build must work from a clean checkout with the committed lockfile and a pinned Node version shared by CI and Vercel. It must not depend on ignored experiments, local Blender files, or private profiling artifacts.

## 2. GitHub Actions and promotion

1. **On pull requests and updates to `main`**, run clean installs, content generation, the app's lint and type checks, `npm test`, and the production build. Run the browser suite against the built app and verify the separate Studio build. Use the repository's scripts and lockfiles; fix failures rather than skipping a suite to get a green build.
2. **Keep PR checks independent of live credentials.** Use versioned published-content and media fixtures for test paths that need CMS data. Review live Sanity integration on a trusted Vercel preview. Give the validation workflow read-only repository access and keep production secrets out of it. Retain failing browser logs and traces without credentials or private URLs.
3. **Use the existing Vercel Git integration as the sole portfolio deployer.** Review `new-portfolio-v2` on a preview while the current portfolio stays live. Require passing CI checks and Aish's release approval before merging the new version into `main`. That merge triggers the production deployment on the existing domain. Verify the merge result builds only the new portfolio and carries no legacy routes or deployment overrides. Deploy Studio changes separately from a reviewed revision. Where the new and live versions share content dependencies, keep those compatible through the cutover.

## 3. Release sweep

Before merging the release candidate into `main`, run the full suite and follow the [integrated verification checklist](12-performance-check-and-polish.md#2-walk-the-implementation-specs) on a Vercel preview. Record the deployment ID and commit of the currently live portfolio as the rollback target for the cutover. Review any unresolved functional issue with Aish. The gallery is part of the finished release: a route scaffold cannot count as a verified exhibition. Report any remaining [SLO](../performance-slo.md) misses separately; they are not CI gates.

After the production deployment, confirm the existing public domain serves the new portfolio, then smoke-test it:

- **Routing and cache separation:** Request the same `/` URL with an ordinary browser user agent, a supported crawler, and a supported AI agent. Test both browser-first and non-human-first sequences without a cache-busting query. Normal visitors must receive the 3D app. Recognized non-human requests must receive the complete published, script-free HTML without 3D asset references. Check response headers and bodies to confirm the audience-dependent response is not shared across requests. Verify that the two visitor routes and section-hash entries behave as specified.
- **Cold opening and media:** Verify the real loader, live published portrait pair, and full kiosk swipe on the first gesture. Confirm the static assets and Sanity lookups resolve under the deployed URLs. Check that no gallery media, loader, or route prefetch occurs on `/`, and that no debug panel, shortcut handlers, or tooling requests appear.
- **Navigation and external actions:** Check the Contact shortcut and booking link, the résumé PDF's View and Download actions, a write-up and its Back return, and gallery entry and Browser Back to the kiosk. Verify that the published site includes the required asset credits.

Record the released commit, deployment URL or ID, production smoke-test results, and any agreed follow-ups. If the cutover breaks startup, routing, or another core flow, restore the recorded live deployment on the existing domain and repeat the smoke check. For later releases, use the previous known-good deployment. A frontend rollback does not undo CMS changes; verify the restored version's live dependencies before closing the incident.
