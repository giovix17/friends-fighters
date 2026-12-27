---
name: sprites
description: Analizza sprite, atlas, texture, orientamento, animazioni, caricamento e resa visiva. Non modifica le immagini.
argument-hint: "<personaggio o problema visivo>"
---

Compito: `$ARGUMENTS`

**Immagini**: i WebP e gli altri file in `public/assets/` e `assets-source/` sono originali. Mai ricomprimere, ritagliare, rinominare o rigenerare; un difetto nell'immagine si segnala.

**Dove**
- `src/characterLoader.ts`: `getSpriteAssetCandidates` (ordine dei percorsi), atlas 4×2 di Giovanni, fallback su canvas, `dispose`.
- `src/spriteOrientation.ts`: facing; Albi-Sani ha contro-flip e UV invertite.
- `src/main.ts`: `playCharacterAnimation`, `chooseFighter`, `loadStage` (un'istanza di asset per personaggio).

**Verifica**
1. `npx vitest run src/characterLoader.test.ts src/spriteOrientation.test.ts`; `npm run build`.
2. Per effetti visibili: `npm run test:e2e` e screenshot prima/dopo su `npm run preview`, anche a 390px. Script e immagini in `test-results/`; guardali con Read.
3. Browser Playwright mancante: `executablePath` verso un Chromium già presente. Senza screenshot, scrivi che la resa non è verificata.
4. Performance solo con misure (`renderer.info`, dimensione bundle).
5. `git status --porcelain -- public/assets assets-source` deve restare vuoto.
