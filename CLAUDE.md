# Friends Fighters

Picchiaduro 2.5D (sprite HD) nel browser. Vite, TypeScript, Three.js, Rapier; deploy statico su Cloudflare.
**Niente React**: HUD e menu sono DOM puro. Non aggiungerlo senza richiesta.

## Architettura
- `src/main.ts`: game loop, input, CPU, round, scena Three.js, effetti, Rapier, HUD/menu. Monolitico: cerca il simbolo, non leggerlo tutto.
- `index.html`, `src/ui.css` (tema attuale), `src/style.css` (base): markup e stile di HUD/menu.
- `src/combat.ts`: regole e stato dei combattenti, senza DOM né Three.js (mantienilo così).
- `src/fight.ts`: simulazione unica per i due lati (input → eventi). `main.ts` reagisce soltanto agli eventi.
- `src/cpuBrain.ts`: la CPU produce gli stessi input di un giocatore. `src/arenaEvent.ts`: oggetto volante.
- `src/synth.ts`: musica ed effetti generati con WebAudio.
- `src/characterLoader.ts`, `src/spriteOrientation.ts`: sprite e pose.
- `src/roster.ts`, `src/stages.ts`, `src/stages/`: personaggi e arene.
- `src/uiFlow.ts`, `src/selection.ts`: schermate e selezione. `src/audio.ts`: voci.
- `server/`, `database/`: API opzionale, non usata dal gioco.

Rapier oggi non influisce sul combattimento: i colpi si risolvono in `combat.ts`.

## Comandi
`npm run dev` · `npx tsc --noEmit` · `npm test` · `npm run build` · `npm run test:e2e` (richiede la build)

## Vincoli permanenti
- Non toccare asset, sprite, audio, `wrangler.jsonc` o `.github/workflows/` senza richiesta esplicita; per la CI serve anche una motivazione scritta.
- Modifiche locali non tue (es. di Antigravity): non sovrascriverle, annullarle o includerle in un commit.
- Niente nuove dipendenze o servizi a pagamento senza autorizzazione.
- Niente merge su `main` né deploy.
- Riporta solo risultati di comandi eseguiti davvero.

## Git e test
- Prima di modificare: `git status --short` e `git diff --stat`.
- Lavora su un branch; commit, push e PR solo su richiesta.
- Durante lo sviluppo test mirati; suite completa solo prima di una PR (`/verify full`).
- Dettagli: `docs/dev-workflow.md`. Difetti noti: `docs/known-issues.md`.

## Token
- `grep` mirato e letture a intervalli; non rileggere file già analizzati.
- Non leggere `node_modules`, `dist` o sorgenti grezzi di sprite/audio salvo stretta necessità.
- Riporta errori e riepiloghi, non output integrali.
- Subagent solo per lavoro davvero parallelo o revisione indipendente, mai per compiti banali.
- `HANDOFF.md` e `IMPROVEMENTS.md` sono note storiche: fa fede il codice.
- Risposte concise: causa, file modificati, esito dei controlli.
