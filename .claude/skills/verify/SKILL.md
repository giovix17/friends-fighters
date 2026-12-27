---
name: verify
description: Controlli di qualità sulle modifiche correnti (tipi, test mirati, build, Playwright), rapidi o completi, con esito onesto.
argument-hint: "[quick|full] [percorso]"
---

Argomento: `$ARGUMENTS` (vuoto = `quick`).

**quick**: solo ciò che i file cambiati (`git status --short`) richiedono.

| Cambiato | Controlli |
|---|---|
| solo documentazione | nessuno: esito `NON ESEGUITO` |
| logica in `src/*.ts` | `npx tsc --noEmit`, `npx vitest run <test del modulo>` |
| `main.ts`, `index.html`, `*.css` | `npm run build`, `npm run test:e2e` |
| loader, stage, asset, `server/` | `npm run build`, `npm test` |

**full** (prima di una PR): `npm test`, `npm run build`, `npm run test:e2e`. La build controlla già i tipi di client e server.

Riporta una riga per controllo: `PASS`, `FAIL` (primo errore, file:riga) o `NON ESEGUITO` (motivo).

- Esito complessivo `PASS` solo se ogni controllo richiesto è stato eseguito ora ed è passato; altrimenti `FAIL` o `INCOMPLETO`.
- Se cambiano gli hook in `.claude/`: `npx vitest run src/claudeHooks.test.ts`.
- Un browser mancante è `NON ESEGUITO`, non `PASS` né difetto del codice. Non installare nulla.
- Se `test:e2e` richiede la build e la build fallisce, è `NON ESEGUITO`.
- Non correggere codice, test o snapshot.
