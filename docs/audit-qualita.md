# Audit di qualità — dicembre 2026

Base: `d6f906f` + audio spento. Browser: Chromium headless, desktop 1280×800, telefono emulato 390×750 e 844×390.
Legenda: **V** verificato (misura, codice o schermata) · **I** ipotesi. Gravità: C critica, A alta, M media, B bassa.

Aggiornamento: **V2, N1 e U1 corretti** (fase 1), **V1 e V3 corretti** (normalizzazione), **C1 e C2 corretti**, **B1 e B2 corretti** a normale e difficile, **U2, U3, U4 e V6 corretti**. Roadmap 1–10 completata. Ritocchi successivi: **U6 corretto**, U5 in parte (opzioni ripiegate, GIOCA per primo). Restano C3, C4, V4, V5, V7, N2, N3, S2 e le statistiche in selezione (i valori `stats` del roster non rispecchiano il bilanciamento attuale); le voci sotto descrivono lo stato misurato al momento dell’audit.

## Perché non sembra ancora un picchiaduro arcade
1. Il colpo disegnato e il colpo calcolato non coincidono (C1, C2).
2. I round durano 10 secondi (B1).
3. Due stili grafici, un personaggio schiacciato, due linee di terra (V1–V4).
4. Una sola immagine per posa; attaccando in movimento non si vede nemmeno quella (N1, N2).

## Problemi
Formato: causa · prova · soluzione · rischio · priorità (P1 = prima).

### Grafica
| ID | G | Chi / file | Causa · prova | Soluzione | Rischio | P |
|---|---|---|---|---|---|---|
| V1 | A | Albisani · `characterLoader.ts` `widthRatio` | **V** canvas 512×512 disegnato con rapporto 0,78: schiacciato del 22% in larghezza | Larghezza dal rapporto del canvas, via le costanti | Cambia la sua sagoma: ritarare la portata | P1 |
| V2 | A | tutti · `main.ts` (ciclo frame, `depth` 0.45/-0.15) | **V** CPU 0,6 unità più lontana: circa 5% più piccola e piedi circa 19 px più in alto a 1280×800; la logica ignora la profondità | Stessa z per entrambi, solo `renderOrder` per chi sta davanti | Basso | P1 |
| V3 | M | Giovanni, Albisani | **V** piedi sollevati: Giovanni +0,10, Albisani +0,15…0,18, Albisani a terra +0,98 unità (gli altri ≤0,02) | `footY` e ancoraggio per posa in un manifest, senza toccare i file | Basso | P1 |
| V4 | A | roster | **V** due stili: a occhio (±10%) Giovanni e Albisani circa 5–5,5 teste, Antonio e Pasquale circa 4, Christian ed Enzo circa 3; contorni sottili contro spessi | Serve nuova arte; il codice non lo risolve | Alto costo | decisione |
| V5 | M | Christian | **V** altezza 2,70 in guardia, 2,09 Mangiata/pizza/spaghetti, 1,76 colpito | Scala per posa dalla dimensione della testa | Medio | P2 |
| V6 | M | ombre · `createFighterVisual`, ciclo frame | **V** disco piatto a bordo netto, opacità 0,34; raggio deciso dallo **slot** (0,72 giocatore, 0,94 CPU), non dal corpo; non segue i KO sdraiati; Albisani ha anche un'ombra dipinta | Texture radiale sfumata, raggio per personaggio e posa | Basso | P2 |
| V7 | B | tutti | **V** sprite non illuminati (`SpriteMaterial`): la luce dell'arena non li tocca. **I** tinta per arena migliorerebbe l'integrazione | Tinta leggera per stage | Basso | P3 |

### Combattimento
| ID | G | File | Causa · prova | Soluzione | Rischio | P |
|---|---|---|---|---|---|---|
| C1 | C | `combat.ts` `getAttackCollision`, `roster.ts` | **V** portata = `range+0.48`, indipendente dal disegno: 144 combinazioni su 204 mostrano contatto oltre la portata (>0,25), 24 colpiscono senza contatto. Scie comprese nel disegno | Tabella per posa: portata dell'arto (scie escluse) e larghezza del corpo del difensore | Cambia il bilanciamento: rifare le simulazioni | P1 |
| C2 | A | `fight.ts` `resolve`, `fighterMotion.ts` | **V** il colpo si decide in un solo istante (fine startup), `active` non è usato; in quell'istante lo sprite è arretrato di 0,18×peso e raggiunge il picco circa 70 ms dopo | Finestra attiva con un solo colpo; picco dello slancio all'impatto | Medio, coperto da test | P1 |
| C3 | M | `combat.ts` | **V** dopo un colpo 0,28 s di invulnerabilità; un attacco in quel momento conta come mancato e paga il recupero. **I** si percepisce come "non colpisce" | Scintilla/suono diverso, o niente penalità | Basso | P2 |
| C4 | B | `ATTACKS.kick.height` | **V** (codice) il calcio non prende chi è a più di 0,52 (0,72 Albisani) da terra, anche se il disegno arriva alla testa | Rivedere insieme a C1 | Basso | P3 |

Non riprodotto: problemi di facing (la logica riorienta verso l'avversario a ogni frame).

### Bilanciamento
| ID | G | Causa · prova | Proposta | P |
|---|---|---|---|---|
| B1 | C | **V** round mediano 10,1 s (CPU normale), 11 colpi a segno; il super toglie un quarto di barra | vedi sotto | P1 |
| B2 | A | **V** Albisani vince il 73% (normale) e 76% (difficile): startup e portata migliori (`roster.ts`) | startup +0,04 s, portata −0,15, danno −8% | P1 |

### Animazioni e game feel
| ID | G | File | Causa · prova | Soluzione | P |
|---|---|---|---|---|---|
| N1 | A | `main.ts` `playCharacterAnimation` | **V** camminare (4,2) supera la soglia corsa (3,2) e `run` scavalca il blocco: attaccando in movimento il pugno non si vede | Non sostituire una posa d'attacco con walk/run/idle finché è bloccata | P1 |
| N2 | A | sprite | **V** un disegno per posa: camminata e corsa non hanno ciclo; anticipo e recupero sono solo spostamento e scala | 2–4 fotogrammi per walk e attacchi (nuova arte) | P3 |
| N3 | M | sprite | **V** mancano: corsa di Antonio e Pasquale (usa walk); corsa/camminata di Giovanni identiche; KO di Giovanni ed Enzo = colpito ruotato; vittoria di Christian = guardia; special di Albisani = corsa con scie; pose per testata, raggio, lucidatura di Enzo | Nuovi disegni | P3 |
| N4 | M | `fighterMotion.ts`, `main.ts` | **V** esistono già anticipo, follow-through, rinculo, flash, hit stop, scossa, particelle. **I** sono deboli perché il disegno non cambia e l'impatto non coincide (C2) | Rivalutare dopo C2/N1 | P2 |

### Menu, HUD, pausa
| ID | G | Causa · prova | Soluzione | P |
|---|---|---|---|---|
| U1 | C | **V** telefono: schede arena sovrapposte e fuori pannello. `style.css:397-399` fissa l'altezza con `aspect-ratio:16/9`: larghezza 253 px in colonne da circa 170 | Togliere l'altezza fissa sulla griglia arene | P1 |
| U2 | A | **V** durante il match nessun comando porta a selezione o menu; Esc/Ⅱ mostrano solo la scritta | Menu pausa (sotto) | P1 |
| U3 | M | **V** `↻` ricomincia l'intero match, senza conferma | Spostarlo nel menu pausa | P2 |
| U4 | A | **V** telefono: pausa/audio/riavvio 34×34, mosse alte 30 px; fino a 14 testi sotto 11 px, minimo 7–8 px | Bersagli ≥44 px, testo ≥11 px | P2 |
| U5 | M | **V** menu: tre caselle di opzioni sopra GIOCA (una per audio NSFW ora inutile); selezione senza statistiche, benché il roster le abbia | Opzioni in un pannello; scheda con 3 barre | P3 |
| U6 | B | **V** fumetti sopra la scritta PAUSA; sul VS telefono l'etichetta arena tocca FIGHT | Nascondere i fumetti in pausa; impilare | P3 |

**Pausa oggi (V):** timer, vita, CPU, colpi ed effetti fermi; i tasti premuti si ignorano; la musica continua; il canvas cambia ancora (**I** fondale/camera). I `setTimeout` dei fumetti continuano (codice).
**Menu pausa proposto:** Riprendi · Ricomincia round (oggi esiste solo il riavvio match) · Selezione combattenti · Menu principale. All'uscita: `fightActive=false`, azzerare `resultDelay/finale`, fumetti, colpi, effetti, `clearInput()`, cambiare musica. Rischio: medio (stato sparso in `main.ts`).

### Prestazioni e stabilità
| ID | G | Misura (**V**) | Nota |
|---|---|---|---|
| S1 | B | al menu 23 file, 1,42 MB; a match avviato 2,77 MB. JS 102 KB + three 507 KB (gzip 37+128), CSS 74 KB | accettabile |
| S2 | M | texture vive 19 → 74 → 84 dopo 8 cambi: gli sprite restano in cache (`characterAssets`, per slot e personaggio), limite circa 120; heap 5,3 → 6,9 MB; listener stabili 136→138 | liberare i non scelti |
| S3 | B | 23 draw call per frame; nessun errore di pagina | |

Non misurati: frame rate (rendering software), memoria GPU in byte, telefono reale. Avvisi `ReadPixels` solo su desktop headless (**I** artefatto della cattura).

## A. Confronto visivo (posa di guardia)
| | canvas | disegno px | rapporto canvas | altezza quadro | altezza apparente | larghezza | stacco piedi | px/unità |
|---|---|---|---|---|---|---|---|---|
| Giovanni | 384×512 | 303×453 | 0,75 | 3,05 | 2,70 | 1,80 | +0,10 | 168 |
| Big Antonio | 546×397 | 257×353 | 1,38 | 3,18 | 2,82 | 2,06 | +0,02 | 125 |
| Albisani | 512×512 | 299×458 | 1,00 (reso 0,78) | 3,15 | 2,82 | 1,43 | +0,15 | 163 |
| Pasquale | 514×374 | 239×365 | 1,37 | 3,12 | 3,04 (cappello) | 1,99 | +0,02 | 120 |
| Christian | 572×305 | 236×300 | 1,88 | 2,75 | 2,70 | 2,12 | +0,01 | 111 |
| Enzo | 538×352 | 236×343 | 1,53 | 2,78 | 2,71 | 1,86 | 0,00 | 127 |

**Standard proposto:** manifest per personaggio `{canvas, pxPerUnit, footY, anchorX, altezza}`; quadro = canvas/pxPerUnit (rapporto sempre preservato); `footY` sulla linea di terra; altezze decise dall'altezza reale (note: Enzo 1,70, Christian 1,70, Pasquale 1,68); stessa z; ombra da larghezza del corpo. Le pose a terra hanno un proprio `footY`.

## B. Hit detection: casi
- Pasquale pugno su Christian a 2,6: disegni sovrapposti, logica 1,90 → manca.
- Calcio di Albisani su Giovanni a 2,7: nessun contatto, logica 2,78 → colpisce.
- Scarto medio peggiore: Pasquale presa +1,39, Antonio spinta +1,28, Enzo perforazione +1,21; al contrario super di Albisani −1,01.

### Dopo i punti 5 e 6
Misura: contatto tra i pixel all’istante dell’impatto, arti e attrezzi senza scie, 204 combinazioni.
| | prima | dopo |
|---|---|---|
| fuori soglia (>0,25) | 174 (peggiore 1,74) | 0 (peggiore 0,18) |
| tocca ma manca | 173 | 0 |
| colpisce senza toccare | 6 | 0 |
| tocca ma manca, contando le scie | 184 | 79 |

Simulazioni (100 partite per coppia, CPU normale): round mediano 10,1 → 9,9 s; attacchi a segno 94 → 98%; Albisani 74 → 75%, Big Antonio 57 → 54%.

### Dopo il punto 7
100 partite per coppia, dai due lati. Salute 100 → 250, danni ×0,8 × `power`, timer 60 s.
| | facile | normale | difficile |
|---|---|---|---|
| round medio | 11,0 → 34,1 s | 9,9 → 32,2 s | 10,6 → 35,8 s |
| attacchi a segno o parati | 100 → 100% | 98 → 98% | 97 → 97% |
| Giovanni | 47 → 63 | 42 → 55 | 44 → 49 |
| Big Antonio | 62 → 74 | 54 → 60 | 41 → 37 |
| Albisani | 67 → 18 | 75 → 44 | 76 → 56 |
| Pasquale | 46 → 58 | 38 → 48 | 43 → 51 |
| Christian | 44 → 52 | 46 → 46 | 48 → 56 |
| Enzo | 34 → 35 | 45 → 47 | 48 → 52 |

## C. Bilanciamento
Attuale (vita 100, timer 60): pugno 7–11, calcio 11–16, super 23–29, mosse 7–27; KO con 7–10 calci. Guardia: 22% del danno.

Simulazioni CPU contro CPU, tutte le coppie nei due lati:
| Variante | durata mediana normale / difficile | Albisani | note |
|---|---|---|---|
| attuale | 10 / 11 s | 73% | |
| vita 150 | 15 / 17 s | 77% | |
| vita 200 | 20 / 23 s | 75% | |
| danni −40%, super −20% | 16 / 18 s | 82% | |
| **G: vita 250, danni −20%, super −10%, correzione Albisani** | **33 / 38 s** | **42 / 46%** | proposta |

Con G a difficoltà normale Antonio sale al 73% e Christian scende al 39%: serve un secondo giro di taratura. Timer 99 s. La salute oggi è bloccata a 100 (`sanitizeFighterState`, `applyAttack`, `getHealthRatio`, testo HUD): va resa una costante. Le persone attaccano meno della CPU: i round reali saranno probabilmente più lunghi (**I**).

## E. Priorità animazioni
1. N1 (posa visibile). 2. C2 (impatto sincronizzato). 3. N4 (rinforzare flash, scintille, hit stop). 4. Fotogrammi nuovi per camminata e attacchi.

## F. Piano
| Fase | Voci | Dipende da | Indipendente |
|---|---|---|---|
| 1 Correttezza | U1, N1, V2 | — | sì, tre patch separate |
| 2 Normalizzazione | V1, V3, V5, V6 | V2 | — |
| 3 Combat | C1, C2, C3, B1, B2 | fase 2 (la portata si misura sugli sprite normalizzati) | B1 può precedere, poi si ritara |
| 4 Animazioni | N4, N2, N3 | C2; nuova arte | N4 sì |
| 5 UI/UX | U2, U3, U4, U5 | — | sì |
| 6 Rifinitura | V7, U6, S2 | — | sì |

## G. Stato
- Audio di combattimento **spento**: `src/audioConfig.ts` (`COMBAT_AUDIO_ENABLED=false`). Restano musica e click dei menu. Verificato in tre match: 0 suoni con musica spenta, 0 MP3.
- File: `src/audioConfig.ts`, `src/audio.ts`, `src/synth.ts`, `src/combatAudio.test.ts`, `e2e/game.spec.ts` (voce attesa solo a interruttore acceso).
- Test: tipi e build ok, 294 unit, 15 e2e. Sprite e asset invariati.
- Schermate e script: `test-results/audit/` (locali, non in git).
