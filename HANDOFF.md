# HANDOFF

## 1. Modifiche
- Blender `build-characters.yml` run **51824386716 SUCCESS**: GLB rigenerati, validati, committati su `main` (commit `51f82d1418c639e0e5e00c327b7a32938b15f013`). Sei render PNG caricati nell'artifact [friends-fighters-character-renders](https://github.com/giovix17/friends-fighters/actions/runs/51824386716/artifacts/17864100623).
- Giovanni: **23 mesh / 23.214 triangoli**; costumi `barba_lunga`, `casual`, `chef`, `streetwear`; morph `Neutral`, `Angry`, `Hit`, `Smirk`.
- Big Antonio: **24 mesh / 25.020 triangoli**; costumi `chef`, `classico`, `vacanza`; morph `Neutral`, `Angry`, `Hit`, `Laugh`. Entrambi includono `Super` e le otto clip previste. `manifest.json` aggiornato.
- Corretto il caricamento modulare: il loader riconosce i nodi costume anche quando sono Group glTF e usa il numero di risorse mesh GLB per il budget; i nomi delle mesh costumi sono allineati alle chiavi `costume_*`.
- CI finale `51825048182` **SUCCESS** sul codice corretto: `npm test` (56 test), build e `npm run test:e2e` (2 test) PASS. I controlli E2E non hanno rilevato warning di budget, fallback `Super -> Special` o costumi/clip mancanti. [CI](https://github.com/giovix17/friends-fighters/actions/runs/51825048182).
- Artifact Playwright con i tre screenshot `main-menu.png`, `fight-start.png`, `combat-vfx-hud.png`: [download](https://github.com/giovix17/friends-fighters/actions/runs/51825048182/artifacts/17863452243).
- La CI precedente `51824801142` aveva evidenziato il problema di riconoscimento nodi e conteggio mesh; corretto e verificato dal run finale.
- Vercel è collegato al repository, ma la creazione del deploy sul commit finale è stata rifiutata con **402 `api-deployments-free-per-day`** (limite giornaliero superato, retry dopo 24 ore). Ultimo deployment READY verificato, ma non aggiornato al commit finale: [friends-fighters-1w68aagai-giovix.vercel.app](https://friends-fighters-1w68aagai-giovix.vercel.app), commit `ec0a729`.

## 2. Problemi aperti
- Deploy Vercel del commit finale non pubblicato per il limite API giornaliero; riprovare dopo 24 ore o dalla CLI Vercel autenticata.
- QA visiva manuale in browser ancora necessaria: vestibilità/clipping dei costumi, deformazioni durante le animazioni, espressioni facciali e padella durante tutta la Super. I render Blender sono statici.

## 3. Prossimo passo
- Dopo il ripristino della quota Vercel, pubblicare il commit `42e66f8` e verificare lo stato READY; completare quindi il controllo visivo interattivo dei due personaggi.
