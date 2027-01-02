# Decisioni e lezioni

Memoria del progetto: si legge quando serve capire un perché, non a ogni sessione. Una riga per voce, la più recente in alto. Se il codice dice altro, fa fede il codice: correggi o togli la riga.

## Decisioni del proprietario
- 27/12/2026: PR #21 mergiata in `main` e pubblicata. Il merge lo esegue il proprietario (un hook lo impedisce a Claude).
- 27/12/2026: stile di Giovanni, Albisani e Big Antonio confermato; Pasquale, Christian ed Enzo da ridisegnare come loro. Salute 250 e round ~35 s approvati. Stiramento da correggere per Albisani e Giovanni (~1,75 m). PR #21 verso `main` aperta; merge e deploy non autorizzati.
- Autorizzati nomi e insegne reali nelle arene; libertà su grafica e interfaccia.
- Push, PR e deploy: un sì esplicito, ogni volta. Merge delle PR: sì permanente dal 28/12/2026 (hook aggiornato; CI verde e nessun conflitto). Commit locali ammessi sul branch di lavoro.
- Niente React, niente servizi a pagamento. Pubblicazione prevista: Cloudflare. Vercel è ancora collegato al repository e crea anteprime a ogni push.
- `README.md` ha modifiche non committate da lasciare fuori dai commit.

## Decisioni tecniche
- Telefono in orizzontale: i quattro tasti mossa stanno in una striscia sotto l’arena; levetta e attacchi restano sovrapposti agli angoli.
- La selezione non mostra le `stats` del roster finché non derivano dai valori veri (`power`, `reach`).
- Uscita e riavvio passano da `resetRound` + `clearEffects`: un effetto nuovo va aggiunto lì.
- Misure minime touch (44 px, 11 px) imposte da `e2e/ui.spec.ts`; un controllo o un testo nuovo deve rispettarle.
- Bilanciamento: si agisce su `power` in `roster.ts`, non sui danni della tabella mosse (cambierebbe il peso dello slancio e la portata). `src/balance.test.ts` impone fascia 35–65% e round 30–40 s a normale e difficile; facile è fuori e richiede di toccare la CPU: decide Giovanni. Timer 60 s: nessun round simulato ci arriva.
- Un colpo vale per tutta la sua durata `active`, una volta sola.
- Portata = `reach` di chi colpisce (punta dell’arto, slancio compreso, scie escluse) + `body` di chi riceve. Un disegno o uno slancio nuovo richiede di rimisurare: `e2e/reach.spec.ts` lo controlla (punte in `e2e/limbTips.ts`). Lanci, area e cariche tengono `range`.
- Le simulazioni usano `combatSetup()`, le stesse regole del gioco.
- Scala e piedi degli sprite stanno in `src/spriteFrame.ts` (2,7 unità = 1,70 m). La larghezza viene dal rapporto del canvas. Un disegno nuovo richiede i suoi pixel vuoti sotto i piedi: `e2e/sprites.spec.ts` li controlla sulle immagini vere.
- Il workflow GitHub di deploy è stato rimosso: pubblica solo Cloudflare Workers Builds.
- I due combattenti stanno alla stessa profondità (`fighterDepth`); non usare `renderOrder` sul gruppo, che scavalcherebbe gli effetti.
- Il loop di movimento non cancella una posa di colpo ancora bloccata (`keepsCurrentPose`).
- Audio di combattimento spento con `src/audioConfig.ts`, in attesa di decisione: restano musica e click dei menu.
- Secondo repertorio con **giù + tasto** (`down` nel roster): oggi solo Enzo. Giù si legge all’istante della pressione. Sequenze (`SEQUENCES`) e cariche (`DASHES`) sono nel motore.
- Ciò che un personaggio indossa (casco, occhiali) segue lo spostamento della posa, non la posizione logica.
- Christian: unico con un proiettile (`PROJECTILE_SPEED`) e con la Mangiata, che ricarica solo la barra super (il gioco non ha cure né potenziamenti). Tarato a metà classifica; nome della super scritto come sulla tavola, «Banquetto».
- Il bilanciamento si misura con partite simulate da **entrambi i lati** e semi rimescolati: con semi grezzi vinceva chi stava a sinistra.
- Rapier rimosso: riceveva le posizioni ma nessuno leggeva il risultato. Menu su telefono lento simulato da 3,5 a 1,8 s, JavaScript scaricato da 994 a 157 KB. Per una fisica vera (oggetti, ragdoll) si reintroduce caricandolo con `import()`.
- `.claude/settings.json` spegne per questo progetto i plugin e i connettori estranei (restano attivi sull’account). Un plugin sincronizzato in futuro parte acceso: aggiungilo all’elenco. Per riaccenderne uno, togli la sua riga.
- Un solo motore di scontro (`fight.ts`) per CPU, tastiera e touch: ogni regola nuova va lì, non in `main.ts`. La PR 20 (`cpuAi.ts`) è superata.
- Pasquale ha i valori di Giovanni: un volto nuovo, non un bilanciamento nuovo.
- Comandi touch: blocco `.touch-pad` separato dal vecchio CSS; compare con `pointer: coarse` o sotto i 720px.
- Anteprima Cloudflare: `wrangler preview` richiede `"previews": {}` in `wrangler.jsonc`. Indirizzo stabile per branch: `<branch-con-trattini>-friends-fighters.<account>.workers.dev`.

- 28/12/2026 (feedback telefono, issue #30): gli sprite restano fuori dal tone mapping della scena (`toneMapped: false`), così mostrano i colori del disegno; il lampo del colpo è limitato a ×1,7. Effetti d'impatto: un lampo e poche scie, massimo 0,3 s; le mosse firma durano al più 0,45 s. Risoluzione: fino a 2 pixel per pixel CSS anche su telefono (prima 1,35).

- 02/01/2027: su telefono la pagina non si zooma (`touch-action: pan-x pan-y` sulla pagina, `gesturestart` annullato per Safari): due pollici sui comandi venivano letti come pizzico. Lo zoom per ingrandire i testi si perde, accettato per un gioco.

## Lezioni (errori già pagati)
- Chi pubblica si verifica dai controlli del commit, non dai file del repository: `main` lo pubblica Cloudflare Workers Builds, non il workflow.
- Ciò che copre il combattimento va fuori dall’arena, non spostato con le coordinate: la fine round sta nella `.dock` sotto. L’ombra di un elemento posizionato si disegna sopra chi lo segue.
- Una posa va guardata **in movimento**: Giovanni correva con il disegno segnaposto e nessuna schermata da fermo lo mostrava.
- L'atlante di Giovanni non è in ordine di lettura: vedi `GIOVANNI_ATLAS_INDEX`.
- Un caricamento asincrono non deve toccare lo stato dell'interfaccia (la scelta finiva sulla CPU): provare anche subito dopo l'apertura, con rete lenta.
- Un 404 in console può nascondere un ripiego silenzioso: con `vite preview` un file mancante risponde 200 `text/html`, controlla il `content-type`.
- Sprite Three.js: la scala negativa non specchia; si specchia con le UV.
- Un moltiplicatore di colore alto (×3) sbianca i disegni chiari: pelle, capelli e scarpe di Albisani diventavano bianchi, i jeans celesti.
- Una «riga bianca ai piedi» aveva due cause: la linea `piazza-animated-shoreline` disegnata alla profondità dei combattenti e l'ombra dipinta di Albisani. Guardare ogni arena prima di fermarsi alla prima causa.
- Il pizzico sintetico di Chromium headless non zooma: un test sullo zoom deve inviare due tocchi veri (`Input.dispatchTouchEvent`), altrimenti passa sempre.
