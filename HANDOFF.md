# HANDOFF

## 1. Modifiche
- File modificati: `src/characterLoader.ts` (nuovo), `src/main.ts`, `index.html`, `src/style.css`, `HANDOFF.md`.
- Loader GLB rigoroso: errori propagati e mostrati in console/badge; normalizzazione all'altezza target e piedi a y=0; ombre; conteggio mesh/triangoli; registrazione clip; API `setCostume(name)` e `setExpression(name, weight)`.
- `npm test`: PASS — 56/56 test.
- `npm run build`: PASS — TypeScript e Vite completati. Avviso non bloccante: bundle JS 634.02 kB, sopra soglia 500 kB.
- `npm run test:e2e` (Playwright): PASS — 2/2 test.
- Statistiche GLB attuali (letti i file binari presenti su `main`):
  - Giovanni: 1.72 m target (altezza sorgente misurata dal loader a runtime); 90 mesh, 91.820 triangoli; clip presenti: `Hit`, `Idle`, `Kick`, `Punch`, `Special`, `Victory`, `Walk`; clip obbligatorie mancanti: `Super`.
  - Big Antonio: 1.80 m target (altezza sorgente misurata dal loader a runtime); 94 mesh, 100.488 triangoli; clip presenti: `Hit`, `Idle`, `Kick`, `Punch`, `Special`, `Victory`, `Walk`; clip obbligatorie mancanti: `Super`.
- Nota conteggio: triangoli sommati dagli accessor indice delle primitive GLB; mesh = numero di oggetti mesh glTF.

## 2. Problemi aperti
- Entrambi i GLB non hanno la clip `Super`; il gioco usa `Special` come fallback per la super/attacco speciale e il loader avvisa in console.
- Il supporto costume richiede mesh modulari nominate `costume_<nome>`; i GLB attuali non sono stati modificati in questo task e non è stata verificata la presenza di varianti compatibili. Le espressioni richiedono morph targets nominati.
- La normalizzazione e il riallineamento sono implementati; la scala effettiva e l'allineamento visivo vanno verificati in browser.
- Warning build: bundle principale oltre 500 kB.

## 3. Prossimo passo
- Verificare visivamente in browser i due asset normalizzati e poi aggiornare Blender/GLB per aggiungere clip `Super`, mesh modulari `costume_<nome>` e morph targets; in seguito affrontare la qualità organica dei modelli.
