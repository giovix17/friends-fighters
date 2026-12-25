# Asset readiness — Sprint 3

This document is the acceptance checklist for the two currently locked content items. No character art, stage textures, or environment layers are fabricated in this branch.

## Albi-Sani — fighter asset package

**Runtime contract currently implemented:** `src/characterLoader.ts` defines eight `SpritePose` values: `idle`, `walk`, `punch`, `kick`, `special`, `hit`, `knockdown`, and `victory`. The current loader supports the ninth `run` pose. Albi-Sani is playable using the explicitly procedural Canvas fallback; this is a temporary runtime fallback, not final character artwork.

**Required delivery (nine poses):** provide nine transparent, consistently framed pose images for Albi-Sani at the same canvas dimensions and visual scale as the existing fighter sprites (the existing asset guide specifies 512 × 768):
- [ ] `public/assets/sprites/albi-sani/idle.svg`
- [ ] `public/assets/sprites/albi-sani/walk.svg`
- [ ] `public/assets/sprites/albi-sani/punch.svg`
- [ ] `public/assets/sprites/albi-sani/kick.svg`
- [ ] `public/assets/sprites/albi-sani/special.svg`
- [ ] `public/assets/sprites/albi-sani/hit.svg`
- [ ] `public/assets/sprites/albi-sani/knockdown.svg`
- [ ] `public/assets/sprites/albi-sani/victory.svg`
- [ ] Ninth pose: **to be agreed and named before delivery**. It is intentionally not guessed here. Once named, add it to `SpritePose`, `SPRITE_POSES`, atlas indexing (if used), animation transitions, and tests before considering the nine-pose package integrated.

**Optional atlas:** `public/assets/sprites/albi-sani/atlas.webp`. If supplied for all nine poses, use a documented 3 columns × 3 rows grid with one unused cell (or another explicitly agreed layout), and update the loader's index mapping and tests. The current loader only understands Giovanni's 4 × 2 atlas; do not assume Albi-Sani atlas support before implementation.

**Current status:** no authored Albi-Sani pose files are present. Missing files: `idle.svg`, `walk.svg`, `run.svg`, `punch.svg`, `kick.svg`, `special.svg`, `hit.svg`, `knockdown.svg`, `victory.svg` under `public/assets/sprites/albi-sani/`. The procedural fallback keeps the build and gameplay available but must not be presented as final art.

**Integration gate**
- [x] Implement the ninth `run` pose in code and tests (Sprint 4).
- [ ] Validate transparent backgrounds, consistent framing, readable silhouette, and pose naming.
- [ ] Add all nine files; no placeholder or generated substitute is accepted as final art.
- [ ] Add optional atlas only if it matches the documented grid and pose order.
- [ ] Enable `albi-sani` in `src/roster.ts` only after assets and runtime support are verified.
- [ ] Verify asset loading and fallback behavior with Vitest and Playwright.

## Piazza delle Ancore — stage package

The stage is now registered as available and built procedurally in `src/stages/piazzaDelleAncore.ts`; no external stage textures are required for the current stylized runtime implementation. There is no `public/assets/stages` directory. Authored high-resolution environment layers remain optional future art replacements.

**Environment layers / textures**
- [ ] `public/assets/stages/piazza-delle-ancore/background.webp` — distant skyline / sea backdrop.
- [ ] `public/assets/stages/piazza-delle-ancore/midground.webp` — buildings, quay and fixed architectural elements.
- [ ] `public/assets/stages/piazza-delle-ancore/foreground.webp` — foreground framing elements, with transparency where needed.
- [ ] `public/assets/stages/piazza-delle-ancore/ground.webp` — walkable floor / quay texture.
- [ ] `public/assets/stages/piazza-delle-ancore/lighting` references or authored texture maps, if required by the final material design.
- [ ] Confirm dimensions, color space, alpha handling, tiling, texture licensing/provenance, and target file sizes.

**Three.js builder / runtime**
- [ ] Add a dedicated stage builder module (suggested: `src/stages/piazzaDelleAncore.ts`) that loads the supplied textures and builds the scene layers.
- [ ] Define world scale, playable bounds, floor/collision geometry, camera framing, lighting, fog and spawn positions.
- [ ] Ensure the stage builder disposes geometries, materials and textures correctly.
- [ ] Integrate the builder through the stage selection/loading path; preserve the existing `la-cucina` fallback.
- [ ] Add tests for stage registration, asset paths, loader failures and collision bounds.
- [ ] Enable `piazza-delle-ancore` only after the actual assets and builder pass visual and gameplay checks.

## Cloudflare static deployment base

`wrangler.jsonc` points Cloudflare Workers Static Assets at the Vite output directory `./dist`. Build locally/CI with `npm run build` before deployment. No paid service, database, Durable Object, or external binding is introduced by this configuration.

Deployment command (after Cloudflare authentication and project-name review): `npx wrangler deploy`.

The application currently contains a server package and database scripts; this configuration only prepares the static Vite client output. It does not migrate or deploy the Express/database backend.
