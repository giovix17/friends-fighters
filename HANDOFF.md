# HANDOFF

## 1. Modifiche
- File modificati nello sprint: `tools/blender/build_characters.py`, `tools/blender/inspect_glb.py`, `tools/blender/render_character_views.py`, `.github/workflows/build-characters.yml`, `src/characterLoader.ts`, `src/main.ts`, `public/assets/manifest.json` (generato dal workflow ma non ancora pubblicato su `main`), `HANDOFF.md`.
- Implementate mesh modulari multi-materiale, una mesh per variante e legate allo stesso rig: Giovanni `costume_chef`, `costume_casual`, `costume_barba_lunga`, `costume_streetwear`; Big Antonio `costume_classico`, `costume_chef`, `costume_vacanza`. Le mesh vengono preservate come nodi GLB indipendenti; l'inspector legge anche i nomi con underscore.
- Loader: le varianti partono nascoste, `setCostume` attiva quella scelta e il gioco imposta chef per Giovanni/classico per Big Antonio dopo il caricamento.
- Morph target corretti e controllati dall'inspector: Giovanni `Neutral`, `Angry`, `Hit`, `Smirk`; Big Antonio `Neutral`, `Angry`, `Hit`, `Laugh`.
- Inspector: verifica budget, clip `Super`, morph specifici e set di costumi obbligatori. Run Blender `51822175753` ha superato la generazione e l'inspector: Giovanni **23 mesh / 23.214 triangoli**, Big Antonio **24 mesh / 25.020 triangoli**; entrambi hanno clip `Hit`, `Idle`, `Kick`, `Punch`, `Special`, `Super`, `Victory`, `Walk` e i morph/costumi sopra indicati. Il run è poi fallito durante il render per assenza di `libEGL.so.1`; nessun PNG è stato prodotto. [Run](https://github.com/giovix17/friends-fighters/actions/runs/51822175753).
- Workflow aggiornato per installare librerie EGL/OpenGL mancanti per il rendering headless. Run Blender `51822406070`: **IN PROGRESS** al momento dell'aggiornamento; generazione e inspector PASS, render ancora IN PROGRESS, validazione finale/commit asset non ancora eseguiti. [Run](https://github.com/giovix17/friends-fighters/actions/runs/51822406070).
- CI sul commit `19e784be63d62f7e38e30ba489c4ea81c8d0b53f`, run `51822406019`: **SUCCESS** — `npm test` PASS, `npm run build` PASS, `npm run test:e2e` PASS. [CI](https://github.com/giovix17/friends-fighters/actions/runs/51822406019).
- Run Blender precedenti: `51821377920` FAIL per enum EEVEE non disponibile e push non-fast-forward; `51821737910` FAIL per assenza di EGL e costumi allora non ancora implementati. [51821377920](https://github.com/giovix17/friends-fighters/actions/runs/51821377920) · [51821737910](https://github.com/giovix17/friends-fighters/actions/runs/51821737910).
- CI storiche: `51821377751`, `51821394693`, `51821457666`, `51822175747`, `51822254682`, `51822260011`, `51822278869` concluse SUCCESS; la CI finale sul commit del workflow EGL è `51822406019` SUCCESS.
- I numeri GLB sono misure reali del run che ha superato l'inspector, ma i file GLB e il manifest aggiornato non sono ancora confermati committati su `main`: il commit è uno step successivo al rendering. Nessun artifact PNG è ancora disponibile.

## 2. Problemi aperti
- Il run Blender finale `51822406070` deve terminare render, diagnostica, commit GLB/manifest e upload artifact; finché non è SUCCESS non dichiarare completata la pipeline asset.
- QA visiva: i nuovi outfit modulari sono geometrie low-poly a blocchi per rispettare il budget; serve controllo visivo di vestibilità, clipping con corpo/base outfit e deformazioni durante le animazioni. La barba lunga è rappresentata dalla variante outfit/accessorio, non da una seconda testa scolpita indipendente.
- I GLB generati e misurati rispettano il budget (<30 mesh e <30.000 triangoli), ma non è ancora verificato il comportamento estetico di tutte le varianti in browser né la visibilità padella durante l'intera clip.
- CI verde e build Vite completata: nessun errore bloccante noto per una build web/Vercel. Non è stato eseguito alcun deploy Vercel in questo sprint.

## 3. Prossimo passo
- Attendere la conclusione di `51822406070`; se render/diagnostica passano, verificare l'artifact con i sei PNG, il commit automatico di GLB e manifest e la pulizia del branch. Se il render fallisce, correggere la dipendenza headless e rilanciare; poi fare QA visiva in browser su costumi, skinning, attacchi e padella prima del deploy.
