# HANDOFF

## 1. Modifiche
- File aggiornati in questo sprint: `tools/blender/build_characters.py`, `tools/blender/inspect_glb.py`, `tools/blender/render_character_views.py`, `.github/workflows/build-characters.yml`, `HANDOFF.md`.
- Corretto il nome del morph facciale extra nel generatore: Giovanni `Smirk`, Big Antonio `Laugh`. L'inspector ora richiede i quattro morph esatti e verifica anche la presenza dei costumi richiesti.
- Corretto il motore di rendering per Blender 5 usando `BLENDER_EEVEE` al posto dell'enum non disponibile `BLENDER_EEVEE_NEXT`.
- Aggiornato il workflow per eseguire `git pull --rebase origin main` prima del push degli asset generati, evitando il rifiuto non-fast-forward.
- Run Blender `51821377920`: **FAIL**. L'inspector aveva verificato i GLB entro budget: Giovanni **19 mesh / 22.938 triangoli**, Big Antonio **21 mesh / 24.840 triangoli**; entrambi contenevano la clip `Super`. Il render si è interrotto perché Blender 5 non riconosceva `BLENDER_EEVEE_NEXT`; inoltre l'upload render non ha trovato PNG. Il commit automatico degli asset è stato rifiutato per push non-fast-forward. [Run](https://github.com/giovix17/friends-fighters/actions/runs/51821377920).
- Morf target rilevati da quel run, prima della correzione: Giovanni `Angry`, `Hit`, `Laugh`, `Neutral`; Big Antonio `Angry`, `Hit`, `Neutral`, `Smirk`. I nomi erano invertiti rispetto ai requisiti; la correzione è nel generatore ma non è ancora stata verificata su un nuovo export.
- Costumi rilevati nei GLB del run: **nessuno**. Le sette mesh modulari richieste non sono state ancora implementate. L'inspector aggiornato ora blocca intenzionalmente la pipeline se mancano.
- CI precedenti: `51821377751`, `51821394693`, `51821457666` tutte **SUCCESS**. [CI 51821377751](https://github.com/giovix17/friends-fighters/actions/runs/51821377751) · [CI 51821394693](https://github.com/giovix17/friends-fighters/actions/runs/51821394693) · [CI 51821457666](https://github.com/giovix17/friends-fighters/actions/runs/51821457666).
- Run di verifica dopo i fix: Blender `51821724748`, `51821729158`, `51821733858`, `51821737910`; CI `51821724727`, `51821729133`, `51821733821`, `51821737836`. Tutti risultavano **IN PROGRESS** al momento di questo aggiornamento; non attribuire loro un esito finale.
- Manifest e GLB nel repository non sono stati aggiornati con statistiche finali verificate; i numeri sopra sono misure del run Blender, non prova di asset pubblicati su `main`.

## 2. Problemi aperti
- Le mesh modulari reali `costume_classico`, `costume_chef`, `costume_vacanza` per Big Antonio e `costume_chef`, `costume_casual`, `costume_barba_lunga`, `costume_streetwear` per Giovanni non esistono ancora. Di conseguenza `setCostume` non può ancora cambiare outfit reali e l'inspector aggiornato non passerà.
- Il render script è stato corretto per Blender 5, ma i sei PNG non sono ancora stati prodotti né caricati come artifact in un run concluso con SUCCESS.
- La correzione dei morph è nel codice ma non ancora confermata da GLB rigenerati. Non esiste un export nuovo committato e verificato.
- I tre run CI precedenti sono verdi, ma i run successivi ai commit più recenti sono ancora in corso; la CI completa sullo stato finale del branch non è certificata.
- I GLB misurati rispettano il budget (<30 mesh e <30.000 triangoli), ma non contengono costumi modulari; resta inoltre QA visiva di skinning, outfit e animazioni.
- Deploy Vercel non eseguito: il repository non è ancora pronto per la chiusura asset richiesta.

## 3. Prossimo passo
- Implementare le sette varianti come mesh modulari distinte sul rig, verificare che il loader le alterni senza lasciare visibile l'outfit sottostante, quindi rilanciare una sola pipeline Blender completa; correggere eventuali errori, produrre i sei render, aggiornare e committare GLB/manifest, attendere CI completa verde e solo allora considerare il branch pronto al deploy.
