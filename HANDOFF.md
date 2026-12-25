# HANDOFF

## 1. Modifiche
- File modificati: `src/characterLoader.ts` (nuovo), `src/main.ts`, `index.html`, `src/style.css`, `HANDOFF.md`.
- Loader GLB rigoroso: errori propagati e mostrati in console/badge; normalizzazione ad altezza target (1,72 m Giovanni; 1,80 m Big Antonio) e piedi riallineati a y=0; ombre; conteggio mesh/triangoli; registrazione clip; API `setCostume(name)` e `setExpression(name, weight)`. Scala dei modelli caricati mantenuta a 1 durante il sync con i fighter.
- `npm test`: PASS — 56/56 test.
- `npm run build`: PASS — TypeScript e Vite completati. Warning non bloccante: bundle JS 634,02 kB, sopra soglia 500 kB.
- `npm run test:e2e` (Playwright): PASS — 2/2 test.
- Statistiche dei GLB presenti su `main` (lette direttamente dai file binari):
  - Giovanni: 90 mesh, 91.820 triangoli; clip presenti: `Hit`, `Idle`, `Kick`, `Punch`, `Special`, `Victory`, `Walk`; clip obbligatoria mancante: `Super`.
  - Big Antonio: 94 mesh, 100.488 triangoli; clip presenti: `Hit`, `Idle`, `Kick`, `Punch`, `Special`, `Victory`, `Walk`; clip obbligatoria mancante: `Super`.
- Conteggio triangoli basato sugli accessor indice delle primitive glTF; mesh = numero di oggetti mesh glTF.

## 2. Problemi aperti
- Entrambi i GLB non hanno la clip `Super`; attualmente la richiesta `Special` usa la clip `Special` disponibile, mentre il loader segnala la mancanza di `Super`.
- `setCostume` richiede mesh modulari nominate `costume_<nome>`; non è stata verificata la presenza di varianti compatibili nei GLB attuali. `setExpression` richiede morph targets nominati.
- La normalizzazione è implementata ma non è stata ancora eseguita una verifica visiva in browser su altezza e contatto dei piedi.
- Warning build non bloccante: bundle JS oltre 500 kB.

## 3. Prossimo passo
- Verificare visivamente i due asset normalizzati nel browser; nel task successivo aggiornare Blender/GLB per aggiungere clip `Super`, mesh modulari `costume_<nome>` e morph targets, quindi affrontare la modellazione organica.
