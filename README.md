# Friends Fighters

A 3D browser fighting game built with TypeScript and Three.js. The first target is a single-player arcade fight against CPU opponents, with a kitchen arena and a roster inspired by friends and family.

## Stack

- Vite + TypeScript
- Three.js for real-time 3D rendering
- Rapier 3D is included as the planned rigid-body physics layer; the current combat slice uses deterministic gameplay hit ranges.
- Vitest for automated combat-rule tests

## Run locally

```bash
npm install
npm run dev
```

## Quality checks

```bash
npm test
npm run build
```

## Current milestone: playable combat foundation

Included:
- 3D rendered kitchen stage with lighting, shadows, camera tracking and environment props.
- Two provisional 3D fighter meshes (not final character assets).
- Keyboard and basic touch movement/attack controls.
- Punch, kick and special attack damage/range/cooldown rules.
- CPU approach and attack behavior.
- Health bars, round timer, win/lose state and restart.
- Unit tests for combat rules.

Not yet included:
- Photogrammetry or sculpted likeness models, final rigging and character animation.
- Authored attack animation sets, hit reactions, particles, audio and cinematic finishers.
- Persistent accounts, cloud database, online multiplayer or progression.
- Browser/device QA results. Run the checks above in a local environment before treating this milestone as release-ready.

## Asset pipeline direction

Character source assets should be authored in Blender and exported as optimized GLB files with consistent scale, armature naming, material slots and animation clips. Keep licensed third-party assets and original character assets clearly separated in the asset manifest.

## Project principles

- No fake completion claims: distinguish working systems, placeholders and unverified work.
- No paid infrastructure without explicit approval.
- Keep gameplay rules independent from rendering so combat can be tested without WebGL.