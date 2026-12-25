# Friends Fighters

Friends Fighters is a browser-based 3D fighting game project built with TypeScript and Three.js. The first target is a single-player arcade fight against CPU opponents in a kitchen arena.

## Stack

- Vite + TypeScript
- Three.js real-time 3D rendering
- Rapier 3D dependency reserved for the next rigid-body integration pass; current combat hit checks are deterministic gameplay-space hit volumes, not a fully simulated physics system.
- Vitest unit tests and Playwright Chromium smoke tests
- Local PostgreSQL 17 through Docker Compose, with a small Express API

## Run the game

```bash
npm install
npm run dev
```

Open the Vite URL printed in the terminal.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | A / D or ← / → | ◀ / ▶ |
| Jump | W or ↑ | SALTO |
| Defense / guard | Hold S or Shift | DIFESA (hold) |
| Punch | J | PUGNO |
| Kick | K | CALCIO |
| Special | L | SUPER |
| Pause / resume | P or Esc | Pause button |
| Audio mute | M | Sound button |
| CPU difficulty | 1 / 2 / 3 | Difficulty button |
| Next round / new match | R | New Match button |

Signature chain: **Punch → Kick → Special** within the combo window.

## Local PostgreSQL and API

This setup is local and free; it does not create a hosted database or incur a cloud subscription.

```bash
cp .env.example .env
# Change POSTGRES_PASSWORD and DATABASE_URL in .env to the same strong local password.
npm run db:up
npm run db:setup
npm run dev:server
```

The Vite dev server proxies /api to the local API at 127.0.0.1:3001.

- GET /api/health checks the database connection.
- GET /api/fighters reads the roster from PostgreSQL.

## Quality checks

```bash
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

GitHub Actions runs unit tests, TypeScript checks, a production build and Chromium browser smoke tests on pushes and pull requests to main.

## Current implementation status

Implemented in source:
- 3D kitchen scene with lights, shadows, props and camera tracking.
- Character-specific procedural fighter models, HUD, health bars, timer, pause, sound toggle, CPU difficulty and best-of-three match flow.
- Keyboard and touch movement/attacks/jump, telegraphed CPU attacks, three difficulty levels and impact feedback.
- Punch, kick and special profiles, range/facing/vertical hit checks, hit stun, invulnerability window, knockback, body separation and a signature combo chain.
- Directional guard with a regenerating guard meter, reduced frontal damage, guard break and slower movement while defending.
- Procedural impact sound effects and hit-ring visual effects.
- PostgreSQL schema, local Docker Compose database and read-only roster/health API.
- Unit and browser test suites.

Not yet release-ready:
- The fighters are placeholder meshes, not faithful likeness models of Giovanni and Big Antonio. No final sculpt, facial likeness, production rig or authored animation set has been delivered.
- Rapier is a declared dependency but is not yet driving the live fighter bodies or collision resolution. Current combat hit checks are game-logic hit volumes.
- No final animation blending, cinematic supers, authored sound design, production particle effects, character select, save-game flow, authentication, public hosted database, online play or production deployment.
- GitHub Actions has completed a successful unit-test, TypeScript build and Chromium browser-test run for an earlier playable revision. Subsequent gameplay changes are being re-verified; check the latest run before treating the current head as release-verified.

## Character asset pipeline

The runtime now attempts to load public/assets/giovanni.glb and public/assets/big-antonio.glb automatically, retaining the provisional meshes when those files are absent. Final models must be authored and reviewed in Blender, rigged, and exported as optimized GLB files with consistent scale, material slots and named animation clips. Any loaded GLB uses its first idle-like animation clip until the animation controller is expanded. See public/assets/README.md and public/assets/manifest.json. Do not replace placeholder geometry until each GLB has been loaded and visually checked in the game scene.

## Security

The API currently binds to localhost and is intended for local development. Do not expose it publicly without authentication, authorization, rate limiting, production secrets management and backups.

## Project principles

- Distinguish implemented features, placeholders and unverified work.
- No paid infrastructure without explicit approval.
- Keep combat rules testable independently of rendering.

See [IMPROVEMENTS.md](./IMPROVEMENTS.md) for the detailed implementation register and remaining release gaps.
