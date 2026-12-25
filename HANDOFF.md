# HANDOFF

## 1. Modifiche
- File modificati: `tools/blender/build_characters.py`, `src/main.ts`, `HANDOFF.md`.
- `build_characters.py`: corretto il crash Blender dovuto a riferimenti RNA a oggetti eliminati dal Join; decimazione portata a ratio 0,22; firma di merge estesa a colore, roughness e metallic; rimossa la sovrascrittura dei pesi smooth con un peso rigido per vertice.
- `src/main.ts`: padella di Giovanni nascosta al caricamento e mostrata durante `Special`/`Super`; corretta la priorità per evitare che le richieste Idle per-frame la nascondano mentre l'attacco è ancora in esecuzione.
- Run Blender precedente `51820849451`: **FAIL**. La generazione si interrompeva con `ReferenceError: StructRNA of type Object has been removed` alla riga 412; il vecchio GLB mostrava 90 mesh / 91.820 triangoli e nessun render. [Run](https://github.com/giovix17/friends-fighters/actions/runs/51820849451).
- CI precedente `51820862915`: **SUCCESS** — `npm test` PASS, `npm run build` PASS, `npm run test:e2e` PASS. [Run](https://github.com/giovix17/friends-fighters/actions/runs/51820862915).
- Nuovo workflow Blender `51821377920` sul commit `d2867ee85378c12cdfed97e4c0cfbebb52863dd9`: **IN PROGRESS** al momento dell'aggiornamento; generazione GLB in corso, inspect/render/manifest non ancora eseguiti. [Run](https://github.com/giovix17/friends-fighters/actions/runs/51821377920).
- CI sul commit `d2867ee85378c12cdfed97e4c0cfbebb52863dd9` (`51821377751`): **IN PROGRESS**. CI dopo il fix di visibilità padella (`51821394693`, commit `cd628eb3237dc237aac7d725e39138393e8ebd9d`): **IN PROGRESS**. CI per l'ultimo fix di persistenza padella (`51821457666`, commit `05037ba23b5dc9501083712499e3b1c9cffd25c5`): **IN PROGRESS**.
- Statistiche GLB finali: **NON DISPONIBILI**. Nessun nuovo export è stato ancora validato e il manifest resta quello legacy.
- Morph target attesi nel generatore: Giovanni `Neutral`, `Angry`, `Hit`, `Smirk`; Big Antonio `Neutral`, `Angry`, `Hit`, `Laugh`. Non ancora verificati nell'export GLB.
- Costumi modulari: **NON IMPLEMENTATI** come mesh distinte `costume_*`; il loader li supporta ma i GLB attuali non li espongono. Nessun render PNG di controllo nuovo disponibile.

## 2. Problemi aperti
- Il nuovo run Blender deve ancora dimostrare che il fix RNA consenta l'export e che entrambi i GLB rispettino <30 mesh e <30.000 triangoli.
- Restano da implementare i costumi modulari reali richiesti: Big Antonio `costume_classico`, `costume_chef`, `costume_vacanza`; Giovanni `costume_chef`, `costume_casual`, `costume_barba_lunga`, `costume_streetwear`. Non dichiarare la selezione costumi funzionante finché i nodi non esistono nei GLB e non sono testati.
- La visibilità padella è stata aggiornata nel codice, ma non ancora validata in browser con i GLB rigenerati; verificare anche la sua permanenza durante tutta la clip.
- Da completare inspect morph/clip, render dei sei PNG, verifica visuale di skinning e outfit, aggiornamento statistiche reali di `manifest.json`, e CI completa sui commit finali.
- Non è autorizzato/necessario alcun deploy in questo sprint.

## 3. Prossimo passo
- Attendere `51821377920` e i run CI `51821377751`, `51821394693`, `51821457666`; correggere gli eventuali errori Blender/inspector, implementare i sette costumi come mesh modulari reali, quindi rigenerare, ispezionare, renderizzare, aggiornare il manifest e ripetere la CI. Chiudere solo dopo statistiche GLB e render verificati.
