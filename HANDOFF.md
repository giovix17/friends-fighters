# HANDOFF

## 1. Modifiche
- Creato `HANDOFF.md` nella root del repository.
- File toccati: `HANDOFF.md`.
- `npm test`: non eseguito in questo task.
- `npm run build`: non eseguito in questo task.
- `npm run test:e2e` (Playwright): non eseguito in questo task.

## 2. Problemi aperti
- I modelli 3D attuali non raggiungono la qualità organica richiesta dalla model sheet; la pipeline Blender usa ancora parti geometriche assemblate e skinning semplificato.
- Il loader GLB in `src/main.ts` nasconde gli errori di caricamento e mantiene il fallback procedurale senza avvisare.
- La qualità visiva effettiva dei modelli generati deve essere verificata con render, non dedotta dal successo della pipeline.

## 3. Prossimo passo
- Rifare i modelli di Giovanni e Big Antonio con geometrie organiche, rigging e animazioni adeguati; correggere il loader per rendere espliciti errori e asset effettivamente caricati. Eseguire test, build e Playwright prima di pubblicare.
