# HANDOFF

## 1. Modifiche
- File modificati: `tools/blender/build_characters.py`, `tools/blender/inspect_glb.py` (nuovo), `tools/blender/render_character_views.py` (nuovo), `.github/workflows/build-characters.yml`, `public/assets/manifest.json`, `e2e/game.spec.ts`, `README.md`, `HANDOFF.md`.
- Blender: aggiunti morph target facciali `Neutral`, `Angry`, `Hit` e `Laugh` (Antonio) / `Smirk` (Giovanni); aggiunta clip dedicata `Super` con caricamento, rilascio e recupero; export morph abilitato.
- Pipeline: workflow aggiornata per installare Blender, rigenerare i GLB, misurare mesh/triangoli/clip/morph, bloccare il superamento del budget 30 mesh / 30.000 triangoli, aggiornare il manifest, produrre 6 render (frontale, 3/4, profilo) e caricarli come artifact per 14 giorni.
- Manifest: marcati i GLB committati come legacy/in attesa di rigenerazione; nessuna statistica non misurata è stata inventata.
- E2E: aggiunta verifica del cambio opzione costume e intercettazione degli errori critici WebGL/GLTF in console.
- README: documentati script, workflow, controlli e stato effettivo delle funzionalità asset.
- Workflow Blender GitHub Actions: avviata, run `51820107091`, attualmente IN PROGRESS durante l'installazione di Blender. Nessuna statistica GLB o render nuovo è ancora disponibile.
- `npm test`: run CI attivata, esito non ancora disponibile.
- `npm run build`: run CI attivata, esito non ancora disponibile.
- `npm run test:e2e`: run CI attivata, esito non ancora disponibile.

## 2. Problemi aperti
- Non è stato possibile rigenerare o ispezionare localmente i GLB in questa sessione. Le statistiche reali e i render dipendono dal completamento della workflow.
- La pipeline Blender non implementa ancora i costumi modulari richiesti (mesh `costume_<nome>` con tutte le varianti), il prop padella agganciato alla mano destra, né lo skinning progressivo con pesi smooth; non sono quindi funzionalità consegnate.
- Non è stata ancora eseguita una fusione/decimazione verificata delle mesh sorgenti. Il nuovo inspector interrompe la generazione se i GLB eccedono il budget, ma il rispetto dei limiti non è ancora dimostrato.
- I render di controllo non sono ancora stati prodotti né revisionati visivamente.
- Gli esiti dei tre controlli npm sono in attesa dei run CI correnti; non vanno considerati PASS finché GitHub Actions non li conclude.

## 3. Prossimo passo
- Attendere i run CI e `build-characters.yml`; correggere eventuali errori Blender o superamenti budget, completare costumi modulari, padella e skinning smooth, poi verificare manifest, sei render e test verdi prima di considerare concluso lo sprint asset.
