# Friends Fighters

Picchiaduro 2.5D con sprite HD, personaggi ispirati ad amici veri e arene basate su luoghi reali. Giocabile nel browser, desktop e touch.

**Gioca online:** https://friends-fighters.giovanniaccetta1271.workers.dev

## Cosa c'è

- **6 combattenti selezionabili:** Giovanni, Big Antonio, Albisani, Pasquale, Christian ed Enzo, ognuno con mosse, super e taunt propri.
- **4 arene:** La Cucina, Piazza delle Ancore, DOP e Prenditempo.
- **Modalità:** contro la CPU (facile, normale, difficile), torneo contro tre rivali, 2 giocatori sulla stessa tastiera.
- **Combattimento:** migliore dei tre round, salute 250, round di circa 35 secondi, pugno, calcio, 3 mosse speciali, barra super, guardia con guard-break, contrattacco, combo, salto e buffer degli input.
- **Interfaccia:** selezione personaggio e arena, menu pausa, schermata finale con rivincita, controlli touch con pulsanti grandi e testi leggibili su telefono.

Le regole di combattimento vivono in `src/fight.ts` e `src/combat.ts`, senza DOM né Three.js: giocatore e CPU usano le stesse regole, e la CPU (`src/cpuBrain.ts`) produce input come un giocatore. La portata di ogni colpo è tarata sulle pose reali degli sprite, così ciò che tocca a schermo colpisce.

## Stack

- TypeScript, Vite, Three.js per la scena 2.5D con sprite HD.
- Vitest per i test unitari, Playwright per gli e2e.
- Pubblicazione su Cloudflare Workers: ogni merge su `main` va in produzione automaticamente (Cloudflare Workers Builds).
- Express e PostgreSQL sono presenti nel repo ma l'API non è usata dal gioco.

Nessun motore fisico: Rapier è stato rimosso perché nessuno ne leggeva il risultato.

## Avvio in locale

```bash
npm install
npm run dev
```

## Controlli

| Azione | Tasti |
|---|---|
| Movimento / salto | A-D / W |
| Guardia | S / Shift |
| Pugno / calcio / super | J / K / L |
| Pausa / audio | P / M |
| Nuovo round | R |

Su telefono si gioca con i controlli touch a schermo.

## Qualità

```bash
npm test           # test unitari (Vitest)
npm run build      # controllo tipi + build Vite
npm run test:e2e   # test end-to-end (Playwright, richiede la build)
```

GitHub Actions esegue test unitari, controllo tipi, build e Playwright su ogni pull request verso `main`. Il bilanciamento è misurato con simulazioni CPU contro CPU da entrambi i lati.

## Stato

Il gioco è giocabile dall'inizio al KO ed è in produzione. La roadmap dell'audit di qualità (griglia arene su telefono, pose, profondità, normalizzazione sprite, sincronizzazione impatto, portata per posa, bilanciamento, menu pausa, ombre, controlli touch) è completata e in produzione.

In lavorazione o rimandati: nuovi disegni per Pasquale, Christian ed Enzo nello stile degli altri tre, asset mancanti (alcune pose di corsa e KO), audio di combattimento, multiplayer online.

Documentazione di progetto in italiano: `HANDOFF.md` per lo stato corrente, `docs/audit-qualita.md` per l'audit, `docs/dev-workflow.md` per il flusso di lavoro.
