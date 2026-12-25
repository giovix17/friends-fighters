# Friends Fighters — registro migliorie

Questo registro distingue ciò che è già presente nel codice da ciò che richiede ancora asset o lavoro ulteriore. Le voci sotto descrivono comportamenti e dettagli verificabili nell'implementazione, non promesse.

## Arena e resa 3D
1. Rendering Three.js con canvas dedicato.
2. Camera prospettica con inquadratura di combattimento.
3. Camera che segue il punto medio tra i fighter.
4. Aggiornamento fluido della camera con damping.
5. Nebbia di scena per profondità.
6. Illuminazione ambientale emisferica.
7. Luce direzionale principale.
8. Ombre dinamiche con shadow map.
9. Luce di contorno colorata.
10. Tone mapping ACES e spazio colore sRGB.
11. Pavimento con ombre ricevute.
12. Parete di fondo e fughe decorative.
13. Banco cucina e piano superiore.
14. Cappa e isola centrale.
15. Pentole e dettagli ambientali.
16. Accenti luminosi al neon.
17. Luci decorative sul pavimento.
18. ResizeObserver per adattare il renderer al contenitore.
19. Pixel ratio limitato per contenere il costo GPU.
20. Gestione delle dimensioni della camera al resize.

## Personaggi
21. Silhouette distinta per Giovanni e Big Antonio.
22. Corporatura più asciutta per Giovanni.
23. Corporatura più larga e pancia prominente per Big Antonio.
24. Testa e capelli separati.
25. Cappello da chef per Giovanni.
26. Giacca da chef e colletto.
27. Grembiule con tasca e bretelle.
28. Bottoni e dettagli metallici.
29. Cintura e fibbia per Big Antonio.
30. Volto con occhi, sopracciglia, naso e bocca.
31. Baffi distintivi per Big Antonio.
32. Polsini, mani e scarpe modellati.
33. Materiali e palette separati per i due personaggi.
34. Ombra circolare sotto ciascun personaggio.
35. Loader GLTF per modelli sostitutivi finali.
36. Supporto AnimationMixer per clip idle dei GLB.
37. Sincronizzazione di posizione, rotazione e scala dei GLB con il fighter.

## Combattimento e bilanciamento
38. Movimento laterale con limiti dell'arena.
39. Salto con gravità e atterraggio.
40. Orientamento automatico verso la direzione di movimento.
41. Pugno con profilo dedicato.
42. Calcio con profilo dedicato.
43. Mossa speciale con danno e recupero maggiori.
44. Verifica della distanza e della direzione prima del colpo.
45. Verifica della separazione verticale tra i fighter.
46. Finestre di recupero per gli attacchi.
47. Stordimento dopo un colpo subito.
48. Invulnerabilità temporanea dopo un impatto.
49. Knockback con decadimento progressivo.
50. Separazione dei corpi per evitare sovrapposizioni.
51. Blocco degli attacchi da parte dei fighter sconfitti.
52. Combo Pugno → Calcio → Speciale.
53. Moltiplicatore della combo e relativo feedback HUD.
54. Limite ai moltiplicatori di danno.
55. Protezione da delta temporali non validi.
56. Salto reso utile per evitare gli attacchi bassi.
57. CPU che insegue il giocatore.
58. CPU con attacchi annunciati prima dell'esecuzione.
59. Tre livelli di difficoltà CPU.
60. Animazione di reazione e posa degli arti durante gli impatti.
61. Micro-scossa della camera proporzionata all'impatto.

## Match, comandi e accessibilità
62. HUD con barre vita e valori numerici.
63. Indicatore di round e timer.
64. Match al meglio di tre round.
65. Punteggio aggiornato tra i round.
66. Distinzione tra vittoria del round e vittoria del match.
67. Pausa e ripresa da pulsante o tastiera.
68. Pausa automatica quando la pagina passa in background.
69. Toggle audio indipendente.
70. Effetti audio procedurali con Web Audio.
71. Effetti visivi ad anello sugli impatti.
72. Controlli da tastiera.
73. Controlli touch con movimento, salto e attacchi.
74. Pulizia dei tasti premuti quando la finestra perde il focus.
75. Feedback di stato accessibile tramite aria-live.
76. Etichette accessibili per i controlli principali.
77. Layout responsive desktop/mobile.
78. Stati focus visibili per la navigazione da tastiera.
79. Rispetto della preferenza reduced-motion per le transizioni CSS.
80. Pulsante per iniziare un nuovo match.

## Verifiche automatiche
81. Test unitari delle regole di combattimento con Vitest.
82. Test per range, facing e distanza verticale.
83. Test per danno, stordimento, knockback e recupero.
84. Test per invulnerabilità e salute minima.
85. Test per combo e salto.
86. Test per fighter sconfitti e input non validi.
87. Test Playwright per avvio dell'arena e canvas.
88. Test browser per HUD, pausa, audio, difficoltà e nuovo match.
89. TypeScript strict durante la build.
90. Pipeline GitHub Actions per test, build e browser test.

## Limiti ancora aperti
- I personaggi sono modelli procedurali provvisori: non sono ancora likeness 3D fedeli alle fotografie.
- I file GLB finali riggati e animati non sono presenti.
- Rapier è installato ma non guida ancora la fisica del combattimento.
- Non è ancora stato eseguito un ciclo completo di playtest umano su più dispositivi.
- Il database resta opzionale e locale; non è stato creato alcun servizio cloud a pagamento.

## Backlog Sprint 4 — Albi-Sani e supporto posa run

- [ ] Estendere il tipo `SpritePose` in `src/characterLoader.ts` includendo `run`.
- [ ] Aggiungere `run` a `SPRITE_POSES` e al caricamento delle texture.
- [ ] Definire la transizione locomotion: usare `run` quando la velocità supera la soglia concordata, mantenendo `walk` per il movimento lento.
- [ ] Aggiornare `setPose`, mapping delle animazioni e test del loader per verificare la nuova posa e il fallback.
- [ ] Aggiornare il contratto atlas (se adottato) con indice e layout espliciti per la nona posa; non assumere che l'attuale griglia 4×2 sia sufficiente.
- [ ] Consegnare gli asset reali di Albi-Sani: `idle`, `walk`, `run`, `punch`, `kick`, `special`, `hit`, `knockdown`, `victory`.
- [ ] Allineare `src/roster.ts` e `CharacterId`/configurazione roster: mantenere Albi-Sani non selezionabile finché asset, pose e test non sono verificati; quindi abilitarlo.
- [ ] Aggiungere test Vitest per la presenza e la risoluzione della posa `run`, e test browser per la transizione walk/run.
- [ ] Verificare che il personaggio mantenga dimensioni, pivot, trasparenza e leggibilità coerenti con Giovanni e Big Antonio.

**Nota:** la nona posa del pacchetto Albi-Sani è `run`. Questa voce di backlog aggiorna il requisito precedente che lasciava la nona posa da nominare.
