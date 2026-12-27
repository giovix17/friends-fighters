---
name: combat
description: Analizza o modifica combattimento, CPU AI, collisioni, combo, guardia, super, tempi degli attacchi e bilanciamento.
argument-hint: "<problema o modifica>"
---

Compito: `$ARGUMENTS`

**Dove** (apri solo ciò che serve)
- `src/combat.ts`: stato, `applyAttack`, `tickFighter`, `getAttackCollision`, combo, super.
- `src/roster.ts`: profili d'attacco per personaggio, che sovrascrivono `ATTACKS`.
- CPU: `src/cpuAi.ts` se esiste (PR 20), altrimenti `cpuPendingAttack` in `src/main.ts`.
- `src/main.ts`: `function attack`, attesa dello startup, ordine del frame (guardia → `moveFighter` → `tickFighter` → `resolveFighterOverlap` → attacchi).

**Fatti non ovvi**
- Collisione = distanza, facing e altezza; non ci sono hitbox e Rapier non partecipa.
- Tempi in secondi. `getAttackPhase` non è usato dal game loop.

**Procedura**
1. Riproduci o descrivi il comportamento attuale con un file:riga.
2. Ogni regola nuova o cambiata ha un test unitario, scritto prima e visto fallire.
3. La regola va in un modulo puro (`combat.ts`, `cpuAi.ts`); `main.ts` la chiama soltanto, senza far entrare DOM o Three.js nella logica.
4. Bilanciamento solo se richiesto: tabella prima/dopo dei valori.
5. `npx vitest run src/combat.test.ts src/roster.test.ts` (più il test nuovo) e `npx tsc --noEmit`.
