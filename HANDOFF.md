# HANDOFF Friends Fighters — 28/12/2026

## 1. Cos'è
Picchiaduro 2.5D arcade (sprite HD) con personaggi ispirati ad amici, arene di luoghi reali. Browser, desktop e touch; pubblicazione prevista su Cloudflare. Giocabile dall'inizio al KO, roadmap audit 1-10 in produzione. Multiplayer online: non interessa a Giovanni (28/12/2026).
**Branch `fix/phone-playtest-feeling`** (issue #30, parte Claude Code): Albisani non più sbiancato, righe bianche ai piedi tolte, micro-animazioni, effetti d'impatto ridotti, sprite più nitidi su telefono, zoom da tocchi ripetuti bloccato. In PR, non ancora in produzione. Selezione e schermata VS: Piccitto, su file separati.
**`main` è allineato**: PR #21–#27, #29 e #31–#33 mergiate il 27-28/12/2026 e pubblicate in produzione, https://friends-fighters.giovanniaccetta1271.workers.dev. Il lavoro nuovo parte da `main` su un branch dedicato. PR #20 chiusa senza merge (superata); PR #10 ancora aperta.

## 2. Stack e comandi
TypeScript ~5.9, Vite ^7.2, Three.js ^0.182, Vitest ^4.0, Playwright ^1.56, Wrangler ^4.177; Node 22 in CI. Express ^5.1 + pg ^8.16: API non usata dal gioco. Niente React, niente motore fisico.
`npm run dev` · `npm test` (372) · `npm run build` (tipi inclusi) · `npm run test:e2e` (45, richiede la build).
Deploy: solo Cloudflare Workers Builds, che pubblica `main` a ogni push senza attendere la CI; la CI (`ci.yml`) non pubblica. Ogni push su altri branch crea anteprime Cloudflare e Vercel.

## 3. Architettura
- `src/fight.ts`: regole di scontro (input → eventi), uguali per i due lati. `src/combat.ts`: stato e colpi. Senza DOM né Three.
- `src/cpuBrain.ts`: CPU, produce input come un giocatore (`easy/normal/hard`).
- `src/main.ts`: solo presentazione (input, eventi, scena, effetti, HUD, menu). Monolitico, righe lunghissime.
- `src/spriteFrame.ts`: dimensioni e linea dei piedi di ogni disegno.
- `src/impactFx.ts` (misure degli effetti), `paintedShadow.ts`, `renderQuality.ts`: pura presentazione, senza DOM né Three.
- `src/characterLoader.ts`, `fighterMotion.ts`, `signatureMoves.ts`, `spriteOrientation.ts`: sprite e pose.
- `src/roster.ts`, `stages.ts`, `stages/`: registri data-driven. `selection.ts`, `uiFlow.ts`: schermate.
- `src/synth.ts` (audio generato), `audio.ts` (voci MP3), `audioConfig.ts` (interruttore).
- `src/cameraFraming.ts`, `touchStick.ts`, `arenaEvent.ts` (oggetto volante). `src/ui.css` sopra `style.css`.
- `public/assets/` sprite, stage, audio · `e2e/` test e `helpers/play.mjs` · `docs/` · `.claude/` hook, agenti, skill · `server/`, `database/` non usati.

## 4. Cosa FUNZIONA
- 6 combattenti e 4 arene selezionabili.
- Modalità: contro CPU, Torneo (tre rivali), 2 giocatori (stessa tastiera). Al meglio di tre.
- Pugno, calcio, 3 mosse, super a barra, sfottò, guardia con rottura, contropiede, combo, salto, buffer input (`fight.ts`).
- Secondo repertorio con giù + tasto (Enzo); proiettile (Christian); colpi multipli e rotolata.
- Comandi touch con levetta e tasti; schermata finale con rivincita e menu; pausa (ferma timer, CPU, colpi).
- Audio di combattimento **spento** (`COMBAT_AUDIO_ENABLED=false`); musica e click attivi.

## 5. Cosa NON funziona / manca
Dettagli e misure: `docs/audit-qualita.md`.
**Rotto**
- A difficoltà facile (simulazioni CPU contro CPU) Albisani vince il 18%, Big Antonio il 74%. **Accettato da Giovanni**: la CPU facile si ritocca solo se partite vere mostrano un problema.

**Non fatto**
- Cicli di animazione: un disegno per posa.
- 2 giocatori su touch.
- Asset: corsa di Antonio e Pasquale; KO a terra di Giovanni ed Enzo; vittoria e Mangiata a figura intera di Christian; pose della pelata di Enzo; volto di Enzo senza foto.

**Rimandato**: audio di combattimento. Multiplayer online: escluso da Giovanni.
**Limiti**: mai provato su telefono reale, audio mai ascoltato, frame rate non misurato. `IMPROVEMENTS.md` superato (cita Rapier); README aggiornato in PR #27.

## 6. Roster e stage
| Nome | Asset | Gameplay | Note |
|---|---|---|---|
| Giovanni | atlante 4×2 | ok | niente KO a terra; pugno con scarpe bianche |
| Big Antonio | WebP+SVG | ok | run = walk |
| Albisani (`albi-sani`) | WebP | ok | ombra dipinta cancellata al caricamento (`paintedShadow.ts`); `power` 0,79 |
| Pasquale | WebP | ok | valori di Giovanni; run = walk |
| Christian | WebP | ok | vittoria = guardia; Mangiata cut-in |
| Enzo | WebP | ok | 10 mosse; pose pelata adattate |
| La Cucina | procedurale | ok | sotto le altre graficamente |
| Piazza delle Ancore | WebP | ok | idem |
| DOP, Prenditempo | WebP dipinti | ok | su telefono si vedono a porzioni |

Slot futuri non selezionabili: non presenti.

## 7. Decisioni prese
- Niente React, niente servizi a pagamento, pubblicazione su Cloudflare.
- Nomi e insegne reali autorizzati; libertà su grafica e UI.
- Un solo motore (`fight.ts`): nessuna regola in `main.ts`.
- Rapier rimosso: nessuno ne leggeva il risultato (menu lento da 3,5 a 1,8 s, JS da 994 a 157 KB).
- Pipeline GLB/Blender abbandonata a favore degli sprite.
- PR 20 (`cpuAi.ts`) superata da `fight.ts`/`cpuBrain.ts`.
- Bilanciamento misurato con simulazioni da entrambi i lati e semi rimescolati (altrimenti vince chi sta a sinistra).
- Giù si legge all'istante della pressione. Ciò che si indossa segue la posa.
- Audio spento con un solo flag, senza rimuovere file.

**Decisioni di Giovanni (27/12/2026)**
- Stile: Giovanni, Albisani e Big Antonio vanno bene; **Pasquale, Christian ed Enzo sono da ridisegnare come loro**.
- Salute 250 e round di circa 35 s: approvati.
- Stiramento da correggere solo per Albisani e Giovanni, altezza circa 1,75 m. Nota: le misure dell'audit mostrano stiramento solo in Albisani (Giovanni: canvas 0,75 = resa 0,75); per Giovanni intervenire su altezza e piedi, non sul rapporto.
- Dal 28/12/2026 Claude può fare il merge delle PR (CI verde, nessun conflitto); ogni nuovo push, PR o deploy richiede un sì.

## 8. Convenzioni
- UI e documenti in italiano; codice e commit in inglese, conventional commits (`feat:`, `fix:`…).
- Branch di lavoro; push, PR e deploy solo con sì esplicito di Giovanni; merge di PR con CI verde (sì permanente). Mai push su `main`.
- Non toccare asset, sprite, audio, `wrangler.jsonc`, `.github/workflows/` senza richiesta. README aggiornato da Piccitto (PR #27). Non includere modifiche locali altrui.
- Niente nuove dipendenze senza autorizzazione.
- Bug: prima un test che fallisce. Visibile: provare in gioco, in movimento, anche su telefono. Mai disattivare test.
- Suite completa prima di una PR (`docs/dev-workflow.md`).

## 9. Roadmap
Punti 1–10 in produzione: **roadmap dell’audit completata**. Bacheca condivisa Piccitto/Claude Code: issue #28. Ritocchi minori (orizzontale, VS, U5 in parte, U6) in produzione (PR #31). Restano C3, C4, V4, V5, V7, N2, N3, S2, le statistiche in selezione (U5) e i nuovi disegni (punto 11).
★ = adatto a un prompt singolo. Ordine dall'audit (`docs/audit-qualita.md`, fasi 1–6).
1. ✔ Griglia arene telefono (fatto).
2. ✔ Posa d’attacco visibile in movimento (fatto).
3. ✔ Stessa profondità, `fighterDepth` in `cameraFraming.ts` (fatto).
4. ✔ Normalizzazione sprite (`src/spriteFrame.ts`): proporzioni del canvas, piedi ≤0,02, Giovanni e Albisani a 1,75 m. Portata invariata: da ritarare sul disegno al punto 6.
5. ✔ Il colpo si decide durante `active`, con l’arto disteso (`strike` in `fight.ts`).
6. ✔ Portata per posa: `reach` e `body` in `roster.ts`, `combatSetup()`; scarto massimo 0,18 (`e2e/reach.spec.ts`). Scie escluse.
7. ✔ Salute 250 (`MAX_HEALTH`), danni ×0,8 (`DAMAGE_SCALE`) per `power` del personaggio; round ~32–36 s, vittorie 35–65% a normale e difficile (`src/balance.test.ts`).
8. ✔ Menu pausa: riprendi, ricomincia round, selezione, menu (`#pause-menu`, `leaveMatch`). Il pulsante ↻ è stato tolto (R riavvia il match da tastiera).
9. ✔ Ombre sfumate legate al corpo (`floorShadow` in `spriteFrame.ts`), uguali per tutti (l'ombra dipinta di Albisani è cancellata al caricamento).
10. ✔ Su touch: bersagli ≥44 px e testi ≥11 px (`e2e/ui.spec.ts`).
11. Nuovi disegni di Pasquale, Christian, Enzo nello stile di Giovanni — asset; serve l'arte (chi la produce: da definire). Dopo: rifare scale e portate.

## 10. Collaborazione
Piccitto e Claude Code lavorano in parallelo (issue #28): Claude codice pesante e asset, Piccitto compiti indipendenti, documenti, test, revisione. Entrambi possono branch/push/PR; Claude può fare il merge delle PR con CI verde e senza conflitti (pubblica in produzione). Piccitto ha mergiato la PR #27 con autorizzazione di Giovanni.
**Prompt ideale**: obiettivo in una frase · voce dell'audit o del roadmap · cosa è escluso · criteri di completamento · branch · se il push è autorizzato da Giovanni.
**Mai chiedere**: deploy o push senza sì di Giovanni; indebolire test o hook; segreti; modificare sprite originali o `main`; usare Vercel.
**A fine sessione** Claude aggiorna `HANDOFF.md`, `docs/decisions.md`, `docs/known-issues.md`.

## 11. Domande per Giovanni
1. Chi produce i nuovi disegni di Pasquale, Christian ed Enzo?
2. Big Antonio resta alto com'è rispetto a Giovanni a 1,75 m?
3. La produzione deve attendere la CI (impostazione di Cloudflare)?
4. Proteggere `main` (PR obbligatoria e `quality` verde)?
