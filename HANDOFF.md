# HANDOFF

## 1. Modifiche
- Pipeline Blender `build-characters.yml` run **51824386716 SUCCESS**: rigenerati e validati i GLB, rendering completato e asset/manifest committati su `main` nel commit `51f82d1418c639e0e5e00c327b7a32938b15f013`. [Run](https://github.com/giovix17/friends-fighters/actions/runs/51824386716) · [Commit](https://github.com/giovix17/friends-fighters/commit/51f82d1418c639e0e5e00c327b7a32938b15f013).
- Artifact Blender `friends-fighters-character-renders` ID `17864100623`: **6 PNG** caricati — Giovanni front/three-quarter/profile e Big Antonio front/three-quarter/profile. [Artifact](https://github.com/giovix17/friends-fighters/actions/runs/51824386716/artifacts/17864100623).
- `public/assets/giovanni.glb` su `main`: **23 mesh, 23.214 triangoli**, animazioni `Hit`, `Idle`, `Kick`, `Punch`, `Special`, `Super`, `Victory`, `Walk`; morph `Neutral`, `Angry`, `Hit`, `Smirk`; costumi `costume_barba_lunga`, `costume_casual`, `costume_chef`, `costume_streetwear`.
- `public/assets/big-antonio.glb` su `main`: **24 mesh, 25.020 triangoli**, stesse otto animazioni; morph `Neutral`, `Angry`, `Hit`, `Laugh`; costumi `costume_chef`, `costume_classico`, `costume_vacanza`.
- `manifest.json` aggiornato con le statistiche misurate. Budget GLB rispettato: entrambi sotto 30 mesh e 30.000 triangoli.
- Corretto il problema rilevato dal nuovo controllo E2E: le risorse mesh dei costumi avevano nomi diversi dai nodi `costume_*`, perciò Three.js non le riconosceva; inoltre il loader contava le primitive Mesh duplicate invece delle risorse GLB. Ora il builder nomina le risorse `costume_*` e il loader conta i nomi mesh univoci.
- Aggiunta al CI la pubblicazione dell'artifact Playwright `friends-fighters-playwright-screenshots` e al test E2E il controllo esplicito di warning budget, fallback `Super -> Special` e costumi/clip mancanti.
- Run CI `51824062737` sul commit pre-correzione ha fallito correttamente il nuovo controllo: ha rilevato 36/35 primitive Mesh, costumi non riconosciuti e warning budget. Questo ha guidato la correzione sopra. [Run](https://github.com/giovix17/friends-fighters/actions/runs/51824062737).
- CI sul commit finale con GLB rigenerati deve essere verificata: questo aggiornamento di HANDOFF su `main` attiva un nuovo run `ci.yml`. La CI precedente `51823785108` era SUCCESS ma non includeva ancora l'asserzione sui warning asset. [CI precedente](https://github.com/giovix17/friends-fighters/actions/runs/51823785108).
- Vercel: progetto `friends-fighters` collegato al repository Git `giovix17/friends-fighters`; deployment sul commit asset `51f82d1` da verificare dopo il push documentale.

## 2. Problemi aperti
- Verificare che la CI attivata da questo commit termini SUCCESS con `npm test`, `npm run build` e `npm run test:e2e`. Il test ora fallisce se compaiono warning di budget, fallback `Super -> Special` o costumi/clip mancanti.
- Verificare l'artifact Playwright con i tre screenshot `main-menu.png`, `fight-start.png` e `combat-vfx-hud.png`.
- QA visiva manuale ancora necessaria nel browser: qualità/vestibilità dei costumi, clipping e skinning durante il movimento, espressioni facciali e visibilità della padella durante tutta la Super. I sei render Blender sono viste statiche e non sostituiscono il controllo in-game.

## 3. Prossimo passo
- Confermare la CI finale e il relativo artifact Playwright, poi verificare che Vercel abbia pubblicato il commit aggiornato in stato READY. Eseguire il QA visivo interattivo sui due personaggi prima del rilascio definitivo.
