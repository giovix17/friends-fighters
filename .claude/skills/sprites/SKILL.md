---
name: sprites
description: Analizza sprite, atlas, texture, orientamento, animazioni, caricamento e resa visiva. Non modifica le immagini.
argument-hint: "<personaggio o problema visivo>"
---

Compito: `$ARGUMENTS`

**Immagini**: i WebP e gli altri file in `public/assets/` e `assets-source/` sono originali. Mai ricomprimere, ritagliare, rinominare o rigenerare; un difetto nell'immagine si segnala.

**Dove**
- `src/characterLoader.ts`: `getSpriteAssetCandidates` (ordine dei percorsi), atlante 4×2 di Giovanni (`GIOVANNI_ATLAS_INDEX`, non in ordine di lettura), ripiego disegnato su canvas, `dispose`.
- `src/spriteOrientation.ts`: facing e specchiatura via UV; Albisani (id `albi-sani`) ha le UV verticali invertite.
- `src/main.ts`: `playCharacterAnimation`, `chooseFighter` (coda di caricamento, un'istanza di asset per lato), `loadStage`.

**Verifica**
1. `npx vitest run src/characterLoader.test.ts src/spriteOrientation.test.ts`; `npm run build`.
2. Per effetti visibili: `npm run test:e2e` e screenshot prima/dopo con `e2e/helpers/play.mjs`, anche con `phone: true`. Script e immagini in `test-results/`; guardali con Read.
3. Guarda ogni posa **mentre succede** (cammina, corri, colpisci, KO): da fermo un ripiego sbagliato non si vede. Senza screenshot, scrivi che la resa non è verificata.
4. Performance solo con misure (`renderer.info`, dimensione bundle).
5. `git status --porcelain -- public/assets assets-source` deve restare vuoto.
