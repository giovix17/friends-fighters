# Friends Fighters
Friends Fighters è un picchiaduro 2.5D giocabile nel browser, realizzato con TypeScript, Three.js e Rapier. La migrazione grafica HD basata su sprite è già integrata in `main`; il branch `feature/roster-stage-selection` aggiunge la selezione data-driven di personaggi e arena.

## Stack
- Vite + TypeScript, Three.js e sprite HD 2.5D.
- Rapier 3D per world, pavimento, limiti dell'arena e corpi cinematici.
- Vitest e Playwright Chromium.
- PostgreSQL locale opzionale tramite Docker Compose ed Express API.

## Avvio
```bash
npm install
npm run dev
```

## Controlli
| Azione | Tasti |
|---|---|
| Movimento / salto | A-D / W |
| Guardia | S / Shift |
| Pugno / calcio / super | J / K / L |
| Pausa / audio | P / M |
| Nuovo round | R |

## Selezione
`src/roster.ts` definisce Giovanni e Big Antonio come disponibili e Albi-Sani come slot non ancora disponibile. `src/stages.ts` definisce La Cucina e Piazza delle Ancore (non ancora disponibile). La selezione distingue gli slot Player e CPU; i personaggi non disponibili non vengono caricati.

I costumi usano le texture sprite disponibili e, dove manca una texture dedicata, un tint materiale esplicitamente segnalato. Non sono presenti asset inventati per personaggi o stage futuri.

## Qualità
```bash
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```
GitHub Actions esegue test unitari, TypeScript, build Vite e Playwright su main e sul branch di lavoro roster/stage.

## Stato reale
- Migrazione 2.5D HD sprite già presente su `main`; non è più attivo un workflow GLB/Blender.
- Arena La Cucina procedurale, HUD, combattimento, controlli tastiera/touch e test automatizzati.
- Nessun multiplayer online o deployment di produzione; nessun asset per Albi-Sani o Piazza delle Ancore.
- Rapier mantiene volumi cinematici e limiti del ring; la risoluzione dei colpi resta gestita dalla logica di combattimento.
