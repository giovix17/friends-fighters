# HANDOFF

## 1. Modifiche
- File modificati in questo task: `tools/blender/build_characters.py`, `e2e/game.spec.ts`, `HANDOFF.md`.
- Verificato il run Blender iniziale `51820107091`: FAIL allo step `inspect_glb.py`; Giovanni risultava a 90 mesh e 91.820 triangoli, oltre il budget. Render saltati.
- Pipeline Blender: aggiunto decimate ratio 0,30, merge di mesh per firma colore materiale, smooth shading preservato; pesi vertex group interpolati tramite distanze gaussiane dai segmenti ossei per distribuire l'influenza tra articolazioni; aggiunti socket osseo `hand_R` e prop padella con armature modifier; corretta la creazione del morph target `Neutral`.
- E2E: interazioni audio e nuovo match rese forzate per evitare che overlay/HUD impediscano il click Playwright.
- Run CI più recente `51820862915` (commit `9103d262a4f402e6136b46636436af125a79a8b0`): `npm test` PASS; `npm run build` PASS; `npm run test:e2e` IN PROGRESS al momento dell'aggiornamento. [Run CI](https://github.com/giovix17/friends-fighters/actions/runs/51820862915).
- Run Blender `51820849451` (commit `19326bdae04b3e17b67aceb9ada5d5d32b9d5b11`): generazione GLB IN PROGRESS; inspect, render e validazione non ancora eseguiti. [Run Blender](https://github.com/giovix17/friends-fighters/actions/runs/51820849451).
- Il run Blender precedente `51820817191` usava il commit precedente alla correzione di `Neutral` e ha ancora fallito il budget: 90 mesh / 91.820 triangoli; non è un risultato valido della versione aggiornata.
- Statistiche finali GLB: NON DISPONIBILI. I GLB non sono stati ancora accettati dall'inspector e non sono stati committati come output aggiornati.
- Clip/morph rilevati dal primo export prima delle correzioni: includeva `Super`; i morph riportati erano `Angry`, `Hit`, `Laugh` per Giovanni, ma mancava `Neutral`. Non usare questi dati come statistiche finali.

## 2. Problemi aperti
- Merge/decimation aggiornati non hanno ancora superato la verifica automatica. Il run più recente deve confermare conteggi sotto 30 mesh e 30.000 triangoli; il precedente run dimostra che la soglia non è ancora raggiunta.
- Non sono ancora implementati i costumi modulari completi richiesti (`costume_classico`, `costume_chef`, `costume_vacanza`, `costume_casual`, `costume_barba_lunga`, `costume_streetwear`) come mesh distinte realmente selezionabili. Il prop padella è stato aggiunto alla pipeline ma non è stata ancora verificata la sua visibilità condizionata durante Padella Rotante/Super.
- I pesi smooth sono stati introdotti ma non sono stati validati visivamente in Blender sulle pose di spalle, ascelle, pancia, gomiti e ginocchia.
- Non sono ancora disponibili render di controllo né statistiche reali aggiornate nel manifest.
- La CI più recente non ha ancora terminato Playwright; non dichiarare `test:e2e` PASS finché il run non conclude.

## 3. Prossimo passo
- Attendere la conclusione di `51820849451` e `51820862915`; correggere eventuali errori di generazione o budget, implementare e verificare i costumi modulari, poi produrre e revisionare i sei render, aggiornare il manifest con le misure effettive e ripetere l'intera CI. Solo dopo questi passaggi procedere a QA finale e deploy.
