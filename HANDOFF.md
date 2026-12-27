# HANDOFF Friends Fighters — 27/12/2026

## 1. Cos'è
Picchiaduro 2.5D arcade (sprite HD) con personaggi ispirati ad amici, arene di luoghi reali. Browser, desktop e touch; pubblicazione prevista su Cloudflare. Giocabile dall'inizio al KO, non ancora "da arcade": **circa 65% (stima)**.
**`main` è allineato** (`845c857`): PR #21 e PR #22 (fase 1 dell’audit) mergiate da Giovanni il 27/12/2026 e pubblicate in produzione, https://friends-fighters.giovanniaccetta1271.workers.dev. Il lavoro nuovo parte da `main` su un branch dedicato. PR #20 chiusa senza merge (superata); PR #10 ancora aperta.

## 2. Stack e comandi
TypeScript ~5.9, Vite ^7.2, Three.js ^0.182, Vitest ^4.0, Playwright ^1.56, Wrangler ^4.177; Node 22 in CI. Express ^5.1 + pg ^8.16: API non usata dal gioco. Niente React, niente motore fisico.
`npm run dev` · `npm test` (294) · `npm run build` (tipi inclusi) · `npm run test:e2e` (15, richiede la build).
Deploy: solo Cloudflare Workers Builds, che pubblica `main` a ogni push senza attendere la CI; la CI (`ci.yml`) non pubblica. Ogni push su altri branch crea anteprime Cloudflare e Vercel.

## 3. Architettura
- `src/fight.ts`: regole di scontro (input → eventi), uguali per i due lati. `src/combat.ts`: stato e colpi. Senza DOM né Three.
- `src/cpuBrain.ts`: CPU, produce input come un giocatore (`easy/normal/hard`).
- `src/main.ts`: solo presentazione (input, eventi, scena, effetti, HUD, menu). Monolitico, righe lunghissime.
- `src/spriteFrame.ts`: dimensioni e linea dei piedi di ogni disegno.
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
- Contatto a schermo ≠ colpo: portata `range+0.48` slegata dal disegno (144/204 combinazioni "tocca ma manca"); impatto deciso a fine startup con sprite arretrato; `active` inutilizzato.
- Round da 10 s; Albisani vince circa 73%.

**Non fatto**
- Menu pausa / uscita dal match (`↻` riavvia il match).
- Cicli di animazione: un disegno per posa.
- 2 giocatori su touch.
- Asset: corsa di Antonio e Pasquale; KO a terra di Giovanni ed Enzo; vittoria e Mangiata a figura intera di Christian; pose della pelata di Enzo; volto di Enzo senza foto.

**Rimandato**: audio di combattimento; redesign, hitbox e bilanciamento (in attesa di decisioni sull'audit); multiplayer online.
**Limiti**: mai provato su telefono reale, audio mai ascoltato, frame rate non misurato. `README.md`, `IMPROVEMENTS.md` superati (citano Rapier).

## 6. Roster e stage
| Nome | Asset | Gameplay | Note |
|---|---|---|---|
| Giovanni | atlante 4×2 | ok | niente KO a terra; pugno con scarpe bianche |
| Big Antonio | WebP+SVG | ok | run = walk |
| Albisani (`albi-sani`) | WebP | troppo forte | ombra dipinta |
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
- Merge della PR #21 autorizzato ed eseguito da Giovanni. Ogni nuovo push, PR, merge o deploy richiede un nuovo sì.

## 8. Convenzioni
- UI e documenti in italiano; codice e commit in inglese, conventional commits (`feat:`, `fix:`…).
- Branch di lavoro; push, PR, merge, deploy solo con sì esplicito di Giovanni. Mai `main`.
- Non toccare asset, sprite, audio, `wrangler.jsonc`, `.github/workflows/`, `README.md` senza richiesta. Non includere modifiche locali altrui.
- Niente nuove dipendenze senza autorizzazione.
- Bug: prima un test che fallisce. Visibile: provare in gioco, in movimento, anche su telefono. Mai disattivare test.
- Suite completa prima di una PR (`docs/dev-workflow.md`).

## 9. Roadmap
Fase 1 in produzione (PR #22). Punto 4 nel branch `fix/sprite-normalization`, in attesa di revisione e merge. Prossimo: punto 5.
★ = adatto a un prompt singolo. Ordine dall'audit (`docs/audit-qualita.md`, fasi 1–6).
1. ✔ Griglia arene telefono (fatto).
2. ✔ Posa d’attacco visibile in movimento (fatto).
3. ✔ Stessa profondità, `fighterDepth` in `cameraFraming.ts` (fatto).
4. ✔ Normalizzazione sprite (`src/spriteFrame.ts`): proporzioni del canvas, piedi ≤0,02, Giovanni e Albisani a 1,75 m. Portata invariata: da ritarare sul disegno al punto 6.
5. Impatto sincronizzato e finestra attiva — `fight.ts`, `fighterMotion.ts`; fatto: test sui frame attivi.
6. Portata per posa — `combat.ts`, `roster.ts`; fatto: scarto visivo ≤0,25.
7. Salute 250, danni −20%, Albisani ritoccato (approvato) — `combat.ts`, `roster.ts`, HUD; fatto: round ~35 s, vittorie simulate 35–65%.
8. Menu pausa (riprendi, round, selezione, menu) — `main.ts`, `uiFlow.ts`; fatto: nessun timer o effetto residuo.
9. ★ Ombre sfumate per corporatura — `main.ts`.
10. ★ Bersagli ≥44 px e testi ≥11 px — `ui.css`.
11. Nuovi disegni di Pasquale, Christian, Enzo nello stile di Giovanni — asset; serve l'arte (chi la produce: da definire). Dopo: rifare scale e portate.

## 10. Collaborazione
Piccitto legge commit e file, prepara specifiche, rivede dopo il push, aggiorna la dashboard. Claude implementa (sessione cloud, non sul PC di Giovanni).
**Prompt ideale**: obiettivo in una frase · voce dell'audit o del roadmap · cosa è escluso · criteri di completamento · branch · se il push è autorizzato da Giovanni.
**Mai chiedere**: merge/deploy/push senza sì di Giovanni; indebolire test o hook; segreti; modificare sprite originali o `main`; usare Vercel.
**A fine sessione** Claude aggiorna `HANDOFF.md`, `docs/decisions.md`, `docs/known-issues.md`.

## 11. Domande per Giovanni
1. Chi produce i nuovi disegni di Pasquale, Christian ed Enzo?
2. Big Antonio resta alto com'è rispetto a Giovanni a 1,75 m?
3. La produzione deve attendere la CI (impostazione di Cloudflare)?
4. Proteggere `main` (PR obbligatoria e `quality` verde)?
