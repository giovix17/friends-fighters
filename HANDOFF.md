# HANDOFF — Friends Fighters 2.5D HD-Sprite

## Stato
Migrazione implementata su `feature/2.5d-hd-sprite-engine`. La PR resta draft e non è stata unita a `main`: prima del merge resta opportuna una revisione visiva degli sprite e dell'inquadratura.

## Modifiche implementate
- Sostituito il loader GLB con `Three.Sprite` + `SpriteMaterial`, texture trasparenti e orientamento billboard verso la camera.
- Aggiunti 8 stati per personaggio: `idle`, `walk`, `punch`, `kick`, `special`, `hit`, `knockdown`, `victory`.
- Big Antonio continua a usare gli 8 SVG esistenti. Giovanni ora supporta un atlas WebP trasparente 4 × 2 (`public/assets/sprites/giovanni/atlas.webp`) con mapping dedicato delle otto pose; in assenza dell'atlas usa gli SVG esistenti e il fallback Canvas deterministico.
- Ricevute sette illustrazioni originali di Giovanni; preparato un atlas WebP HD con alpha a 1536 × 1024 (celle 384 × 512), con idle, walk, punch, kick, special, hit, knockdown e victory. Hit/knockdown condividono provvisoriamente la posa di reazione, perché non è presente una posa di caduta dedicata. Pacchetto pronto da copiare nel repository: `public/assets/sprites/giovanni/atlas.webp`.
- Conservata l'arena cucina 3D, con luci esistenti, fumo animato sopra i fornelli e materiali del bancone resi più riflettenti.
- Camera prospettica FOV 36–40°, inquadratura iniziale calibrata per occupazione verticale dei lottatori vicina al 45%, tracking orizzontale, zoom adattivo alla distanza e limiti laterali.
- Aggiunte ombre ellittiche dinamiche ancorate al pavimento, flipping orizzontale, flash d'impatto 2D, smear-frame sprite, hitstop e VFX 3D esistenti.
- Integrato Rapier 3D: world, pavimento, limiti fissi del ring e collider cuboid cinematici per i due combattenti, sincronizzati con lo stato di combattimento.
- Player e CPU rispettano il tempo di startup definito in `ATTACKS`; il controllo di portata/danno avviene all'inizio della finestra attiva e gli attacchi interrotti durante lo startup vengono annullati.
- Spostato DEBUG ASSET in basso a destra, liberando BIG ANTONIO; aggiunta animazione arcade pop e scritte FIGHT!/K.O. oltre agli indicatori combo/super già presenti.
- Rimossi i due GLB, il manifest GLB, gli script Blender di build/ispezione/render e il workflow `.github/workflows/build-characters.yml`.

## Verifiche
- GitHub Actions **PASS** sul commit `91b5218c74b66c7d12918f9a51b2014a9a5fbb19`, run [51845745400](https://github.com/giovix17/friends-fighters/actions/runs/51845745400).
- `npm test`: **60/60 PASS** (56 test combat + 4 test sprite).
- `npm run build`: **PASS**.
- `npm run test:e2e`: **2/2 PASS**; il test principale verifica anche il caricamento HTTP effettivo di tutti i 16 SVG.
- Screenshot Playwright: [artifact friends-fighters-playwright-screenshots](https://github.com/giovix17/friends-fighters/actions/runs/51845745400/artifacts/17871258041).

## Limiti e prossimi passi
1. Gli SVG sono una prima passata vettoriale originale, non ancora l'illustrazione HD finale con rifinitura pittorica, espressioni più ricche e frame intermedi.
2. Le hitbox vengono risolte all'inizio della finestra attiva usando i profili di combattimento 2D; resta da modellare una finestra attiva multi-frame e associare hurtbox/hitbox volumetriche ai frame specifici delle pose e ai contatti Rapier.
3. Le varianti costume sono predisposte nel loader; gli override grafici dedicati possono essere aggiunti in `sprites/{fighter}/{costume}/{pose}.png`.
4. Copiare l'atlas fornito in `public/assets/sprites/giovanni/atlas.webp` sul branch per attivare le illustrazioni originali di Giovanni nella build remota; il loader e i test sono già predisposti. Il pacchetto allegato contiene il file nella cartella corretta.
5. Serve QA visiva manuale desktop/mobile su proporzioni, leggibilità delle pose, clipping, profondità e ombre prima del merge in `main`.
