# HANDOFF — Friends Fighters 2.5D HD-Sprite

## Stato
Migrazione implementata su `feature/2.5d-hd-sprite-engine`. Non è ancora stata unita a `main`; la PR resta draft per consentire QA e rifinitura prima del merge.

## Modifiche implementate
- Sostituito il loader GLB con `Three.Sprite` + `SpriteMaterial` e texture trasparenti.
- Aggiunti 8 stati per personaggio: `idle`, `walk`, `punch`, `kick`, `special`, `hit`, `knockdown`, `victory`.
- Aggiunti 16 asset SVG vettoriali 512 × 768 in `public/assets/sprites/{giovanni,big-antonio}/`. Il loader supporta anche override PNG specifici per costume e un fallback Canvas deterministico.
- Conservata l'arena cucina 3D, la camera prospettica a FOV stretto, l'HUD, il sistema di combattimento e gli effetti hitstop/VFX esistenti.
- Aggiunte ombre ellittiche sul pavimento, flipping orizzontale degli sprite, inquadratura più ravvicinata e limiti laterali della camera.
- Integrato Rapier 3D: world, pavimento, limiti fissi del ring e collider cuboid cinematici per i due combattenti, sincronizzati con lo stato di combattimento.
- Spostato DEBUG ASSET in basso a destra, lontano dal nome BIG ANTONIO; aggiunta animazione arcade pop alle scritte centrali.
- Aggiunti test Vitest per il contratto di caricamento sprite e aggiornato il test Playwright per attendere lo stato HD SPRITE.
- Rimossi i due GLB, il manifest GLB, gli script Blender di build/ispezione/render e il workflow `.github/workflows/build-characters.yml`.

## Verifiche e limiti noti
- CI GitHub Actions **PASS** sul commit `d5b93de915de1e827a3dd71ddbae625439359231`, run [51845019906](https://github.com/giovix17/friends-fighters/actions/runs/51845019906): `npm test` **60/60** (56 combat + 4 sprite), `npm run build` **PASS**, `npm run test:e2e` **2/2 PASS**.
- Screenshot Playwright: [artifact friends-fighters-playwright-screenshots](https://github.com/giovix17/friends-fighters/actions/runs/51845019906/artifacts/17870164993).
- Gli sprite SVG sono una prima passata vettoriale originale, non ancora l'illustrazione HD finale con rifinitura pittorica e frame intermedi.
- I collider Rapier sono cinematici e mantengono un volume 3D e i confini dell'arena; le regole di danno/hitbox restano nel modulo `combat.ts`. Il collegamento puntuale delle hitbox ai frame attivi delle animazioni è un passaggio successivo.
- Le varianti costume sono supportate dal loader; gli override grafici dedicati per ogni costume possono essere aggiunti in `sprites/{fighter}/{costume}/{pose}.png`.
- Serve QA visiva in browser su desktop/mobile: dimensione sprite (target ~45% altezza viewport), leggibilità delle pose, clipping, profondità e ombre.

## Prossimi passi
1. Attendere e correggere eventuali errori della CI della PR.
2. Rifinire gli sprite finali e aggiungere frame intermedi per walk/punch/kick/special.
3. Collegare hitbox e hurtbox ai frame attivi delle animazioni e verificare i contatti Rapier.
4. Eseguire QA visiva e solo dopo integrare la branch in `main`.
