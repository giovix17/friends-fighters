# Friends Fighters

Picchiaduro 2.5D (sprite HD) nel browser. Vite, TypeScript, Three.js; deploy statico su Cloudflare. Niente motore fisico: regole e collisioni stanno in `combat.ts`.
**Niente React**: HUD e menu sono DOM puro. Non aggiungerlo senza richiesta.

## Architettura
- `src/fight.ts`: **le regole di scontro**, uguali per i due lati (input → eventi). `src/combat.ts`: stato e colpi. Entrambi senza DOM né Three.js (mantienili così).
- `src/cpuBrain.ts` (la CPU produce input come un giocatore), `src/arenaEvent.ts` (oggetto volante), `src/touchStick.ts`, `src/synth.ts` (audio generato).
- `src/main.ts`: presenta e basta (input, reazione agli eventi, scena, effetti, HUD/menu). Monolitico, con righe di migliaia di caratteri: `grep -n … | cut -c1-200`.
- Sprite e pose: `characterLoader.ts`, `fighterMotion.ts`, `signatureMoves.ts`, `spriteOrientation.ts`.
- `roster.ts`, `stages.ts`, `stages/`: personaggi e arene. `uiFlow.ts`, `selection.ts`: schermate.
- `index.html`, `src/ui.css` (tema attuale), `src/style.css` (base). `server/`, `database/`: API non usata dal gioco.

## Comandi
`npm test` · `npm run build` (controlla anche i tipi) · `npm run test:e2e` (richiede la build). Prove visive: `e2e/helpers/play.mjs`.

## Metodo
- Prima di una scelta importante: beneficio, rischio, alternativa più semplice. Se la strada esistente è peggiore, dillo.
- Una modifica visibile si prova in gioco, **in movimento** e anche su telefono; un bug si riproduce con un test prima di correggerlo.
- Procedi da solo su ciò che è reversibile e nel perimetro; chiedi per ciò che esce dal container o non si recupera.
- A fine lavoro aggiorna `docs/decisions.md` (decisioni, lezioni) e `docs/known-issues.md`. Leggili quando serve un perché.

## Vincoli permanenti
- Non toccare asset, sprite, audio, `wrangler.jsonc` o `.github/workflows/` senza richiesta esplicita; per la CI serve anche una motivazione scritta.
- Modifiche locali non tue (es. di Antigravity): non sovrascriverle, annullarle o includerle in un commit.
- Niente nuove dipendenze o servizi a pagamento senza autorizzazione.
- Claude può fare il merge delle PR (sì permanente del proprietario, 28/12/2026) solo con CI verde e senza conflitti, e lo riferisce: il merge su `main` pubblica in produzione. Niente push su `main`, niente comandi di deploy. Un push crea anteprime (Cloudflare, Vercel): dillo quando lo chiedi.
- Riporta solo risultati di comandi eseguiti davvero.

## Git e test
- Prima di modificare: `git status --short` e `git diff --stat`.
- Lavora su un branch; commit locali ammessi sul branch di lavoro, push e PR solo su richiesta.
- Durante lo sviluppo test mirati; suite completa solo prima di una PR (`/verify full`).
- Dettagli: `docs/dev-workflow.md`. Difetti noti: `docs/known-issues.md`.

## Token
- `grep` mirato e letture a intervalli; non rileggere file già analizzati. Uno script di prova si salva e si riusa, non si riscrive.
- Non leggere `node_modules`, `dist` o sorgenti grezzi di sprite/audio salvo stretta necessità.
- Riporta errori e riepiloghi, non output integrali.
- Subagent solo per lavoro davvero parallelo o revisione indipendente, mai per compiti banali.
- `HANDOFF.md` riassume lo stato per i collaboratori: aggiornalo a fine sessione. `IMPROVEMENTS.md` è una nota storica. Fa fede il codice.
- Risposte concise: causa, file modificati, esito dei controlli.
