---
name: combat
description: Analizza o modifica combattimento, CPU AI, collisioni, combo, guardia, super, tempi degli attacchi e bilanciamento.
argument-hint: "<problema o modifica>"
---

Compito: `$ARGUMENTS`

**Dove** (apri solo ciò che serve)
- `src/fight.ts`: `stepFight`, `perform`, `resolve`; memoria dei tasti, contropiede, guardia rotta, sfottò.
- `src/combat.ts`: stato, `applyAttack`, `tickFighter`, collisione, combo, super.
- `src/cpuBrain.ts`: decisioni e `CPU_TUNING` per difficoltà. `src/roster.ts`: profili e `signature` di ogni personaggio.
- `src/main.ts`: `handle` e `landed` traducono gli eventi in pose, suoni ed effetti.

**Fatti non ovvi**
- Collisione = distanza, facing e altezza; non ci sono hitbox e Rapier non partecipa.
- Tempi in secondi. `getAttackPhase` non è usato dal game loop.
- La CPU e il giocatore passano dalle stesse regole: non creare eccezioni per un lato in `main.ts`.

**Procedura**
1. Riproduci o descrivi il comportamento attuale con un file:riga.
2. Ogni regola nuova o cambiata ha un test in `fight.test.ts` o `combat.test.ts`, scritto prima e visto fallire.
3. Bilanciamento solo se richiesto: tabella prima/dopo. Controllalo con le partite simulate CPU contro CPU dei test.
4. `npx vitest run src/fight.test.ts src/combat.test.ts src/roster.test.ts` e `npx tsc --noEmit`.
