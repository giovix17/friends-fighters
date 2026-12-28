# Difetti noti

| # | Problema | Dove |
|---|---|---|
| 1 | L'arte originale di Giovanni non ha una posa a terra: il KO ruota quella del colpito | `sprites/giovanni/atlas.webp` |
| 2 | Nello stesso atlante il pugno ha scarpe bianche invece degli scarponi | `sprites/giovanni/atlas.webp` |
| 3 | La Cucina e Piazza delle Ancore sono graficamente sotto DOP e Prenditempo | `src/stages/` |
| 4 | Sul telefono si gioca in uno solo: i 2 giocatori richiedono la tastiera | `main.ts` |
| 5 | Sul telefono le arene dipinte si vedono a porzioni, che scorrono con lo scontro | `paintedStage.ts` |
| 6 | Christian: la tavola disegna Mangiata e Vittoria senza gambe (sono cut-in); in arena la vittoria usa la guardia. Servono due disegni a figura intera | `sprites/christian/` |
| 7 | Christian: figura di 300 px contro i circa 350 degli altri, un po' meno nitida da vicino | `sprites/christian/` |
| 8 | ~~Albisani batte tutto il roster~~ Risolto dal bilanciamento (punto 7): 44% normale, 56% difficile; facile fuori fascia accettata da Giovanni | `roster.ts` |
| 9 | Enzo: la tavola non ha la posa a terra (il KO ruota quella del colpito), né disegni per testata, rotolata, raggio e lucidatura: usano pose esistenti inclinate o ruotate ed effetti | `sprites/enzo/` |
| 10 | Enzo: nessuna fotografia ricevuta, il volto viene dalla tavola | `sprites/enzo/` |
| 11 | «Albisani sbiadito» è stato riprodotto forzando il lampo del colpo in Chromium; su iPhone vero non è verificato. Il frame rate con la nuova risoluzione non è misurato su telefono | `characterLoader.ts`, `renderQuality.ts` |
| 12 | Telefono in verticale, Piazza delle Ancore: sotto lo sfondo resta una fascia grigia nella parte bassa dell'arena | `piazzaDelleAncore.ts` |

Audit completo con misure e priorità: `docs/audit-qualita.md`.
