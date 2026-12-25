# HANDOFF — Friends Fighters · Sprint 1

## Stato di partenza
La migrazione 2.5D HD basata su Three.js Sprite e texture sprite è già presente in `main` (commit base `b554d8c`). Questo branch parte da quello stato; la vecchia pipeline GLB/Blender non è più la pipeline runtime attiva.

## Sprint 1
- Registri TypeScript data-driven per roster e stage, con slot futuri non selezionabili.
- Selezione Player/CPU con dati roster e aggiornamento dei nomi HUD.
- Loader sprite con tipo CharacterId condiviso e feedback esplicito quando un costume usa solo tint.
- Arena La Cucina selezionabile e label HUD sincronizzata.
- Test Vitest e Playwright per registri e selezione.

## Asset e limiti
- Giovanni: atlas WebP HD e SVG di fallback.
- Big Antonio: SVG disponibili.
- Albi-Sani e Piazza delle Ancore: slot predisposti, non disponibili e senza asset.
- I costumi non hanno tutti texture dedicate: il loader segnala l'uso del tint.
- Hit detection resta nella logica combat; Rapier gestisce world e collider cinematici, non hitbox frame-accurate.
- Multiplayer online e deployment pubblico non sono implementati.

## Verifiche
Eseguire `npm test`, `npm run build` e `npm run test:e2e`; verificare la run Actions associata al commit del branch.
