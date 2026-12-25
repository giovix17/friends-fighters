# HANDOFF

## 1. Modifiche
- Pipeline Blender `build-characters.yml` run **51822406070 SUCCESS**: generati, ispezionati e committati i due GLB e `manifest.json` su `main`. Commit asset: [30ce195](https://github.com/giovix17/friends-fighters/commit/30ce195f202eb189dc5e8320806df5d80a86d76c).
- Render headless completato con Blender 5.0.1. Artifact `friends-fighters-character-renders` (ID `17863251780`) caricato con **6 PNG**: `giovanni-front.png`, `giovanni-three-quarter.png`, `giovanni-profile.png`, `big-antonio-front.png`, `big-antonio-three-quarter.png`, `big-antonio-profile.png`. [Artifact e run](https://github.com/giovix17/friends-fighters/actions/runs/51822406070).
- `public/assets/giovanni.glb` verificato su `main`: **23 mesh, 23.214 triangoli**, clip `Super`, morph `Smirk`, costumi `barba_lunga`, `casual`, `chef`, `streetwear`.
- `public/assets/big-antonio.glb` verificato su `main`: **24 mesh, 25.020 triangoli**, clip `Super`, morph `Laugh`, costumi `chef`, `classico`, `vacanza`. Entrambi i GLB sono validi glTF 2.0, con skin e otto clip: `Hit`, `Idle`, `Kick`, `Punch`, `Special`, `Super`, `Victory`, `Walk`.
- `manifest.json` su `main` riporta le statistiche misurate, i morph e i costumi dei due modelli.
- CI pre-asset `51822406019` SUCCESS, ma riferita al commit precedente agli asset. Il push automatico del bot non ha attivato la CI successiva; questo aggiornamento di HANDOFF su `main` la attiva sui GLB nuovi. Esito da verificare.
- Vercel ha un progetto Git collegato al repository `giovix17/friends-fighters` (progetto `friends-fighters`, team `giovix`). Il deployment più recente trovato prima del commit asset non include ancora i nuovi GLB; deploy sul commit aggiornato da verificare.

## 2. Problemi aperti
- CI post-asset: attendere e verificare `npm test`, `npm run build` e `npm run test:e2e` sul commit che include i GLB. Verificare dai log warning di budget, fallback `Super -> Special` e costumi mancanti.
- Il workflow Blender ha confermato il budget tecnico (<30 mesh e <30.000 triangoli per personaggio), ma i sei render sono solo viste statiche: vestibilità, clipping, skinning in movimento, qualità delle varianti e visibilità della padella durante tutta la clip richiedono QA nel browser.
- Il workflow CI attuale non carica esplicitamente gli screenshot Playwright come artifact; i tre screenshot `main-menu.png`, `fight-start.png` e `combat-vfx-hud.png` non sono ancora confermati come artifact scaricabili.

## 3. Prossimo passo
- Verificare la CI attivata da questo commit e il deployment Vercel associato a `main`. Se entrambi sono READY/SUCCESS e i log E2E non segnalano regressioni, completare il QA visivo browser sui modelli e sulle animazioni prima di dichiarare il rilascio pronto.
