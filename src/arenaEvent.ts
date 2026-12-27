/**
 * A comic hazard that crosses the arena now and then. It is announced first, and it can be jumped
 * or blocked. Pure state: the renderer draws whatever is in `flying`.
 */
import type { FighterState } from './combat';

export const HAZARD_DAMAGE = 7;
export const HAZARD_SPEED = 5.2;
export const HAZARD_WARNING = 1.3;
/** Jumping above this height clears it. */
export const HAZARD_HEIGHT = 0.7;

export interface Hazard {
  wait: number;
  warning: number;
  pendingDir?: 1 | -1;
  flying: { x: number; dir: 1 | -1; hit: [boolean, boolean] } | null;
  rng: () => number;
}

export type HazardEvent =
  | { type: 'warn'; dir: 1 | -1 }
  | { type: 'launch' }
  | { type: 'hit' | 'block' | 'dodge'; side: 0 | 1 };

export const createHazard = (rng: () => number = Math.random): Hazard =>
  ({ wait: 11 + rng() * 8, warning: 0, flying: null, rng });

export function stepHazard(hazard: Hazard, fighters: readonly [FighterState, FighterState], delta: number): HazardEvent[] {
  const events: HazardEvent[] = [];
  if (hazard.flying) {
    const h = hazard.flying;
    const before = h.x;
    h.x += h.dir * HAZARD_SPEED * delta;
    fighters.forEach((fighter, i) => {
      const side = i as 0 | 1;
      const crossed = (fighter.x - before) * h.dir >= 0 && (h.x - fighter.x) * h.dir >= 0;
      if (h.hit[side] || !crossed || fighter.health <= 0) return;
      h.hit[side] = true;
      if (fighter.z >= HAZARD_HEIGHT) events.push({ type: 'dodge', side });
      else if (fighter.guarding) events.push({ type: 'block', side });
      else {
        fighter.health = Math.max(1, fighter.health - HAZARD_DAMAGE); // it never knocks out
        fighter.stun = Math.max(fighter.stun, 0.35);
        fighter.knockback = h.dir * 1.6;
        events.push({ type: 'hit', side });
      }
    });
    if (Math.abs(h.x) > 8) hazard.flying = null;
    return events;
  }
  if (hazard.warning > 0) {
    hazard.warning -= delta;
    if (hazard.warning <= 0) {
      const dir = hazard.pendingDir ?? 1;
      hazard.flying = { x: -7 * dir, dir, hit: [false, false] };
      events.push({ type: 'launch' });
    }
    return events;
  }
  hazard.wait -= delta;
  if (hazard.wait <= 0) {
    hazard.pendingDir = hazard.rng() < 0.5 ? 1 : -1;
    hazard.warning = HAZARD_WARNING;
    hazard.wait = 15 + hazard.rng() * 10;
    events.push({ type: 'warn', dir: hazard.pendingDir });
  }
  return events;
}
