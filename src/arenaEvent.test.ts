import { describe, expect, it } from 'vitest';
import { createFighter, MAX_HEALTH } from './combat';
import { createHazard, stepHazard, HAZARD_DAMAGE, type HazardEvent } from './arenaEvent';

function fly(prepare: (a: ReturnType<typeof createFighter>, b: ReturnType<typeof createFighter>) => void) {
  const hazard = createHazard(() => 0);
  const a = createFighter(-2, 1), b = createFighter(2, -1);
  prepare(a, b);
  const events: HazardEvent[] = [];
  for (let i = 0; i < 1200; i++) events.push(...stepHazard(hazard, [a, b], 1 / 60));
  return { a, b, events };
}

describe('arena hazard', () => {
  it('warns first, then hits whoever stands in the way', () => {
    const { a, events } = fly(() => {});
    expect(events.slice(0, 2).map((e) => e.type)).toEqual(['warn', 'launch']);
    expect(a.health).toBe(MAX_HEALTH - HAZARD_DAMAGE);
  });
  it('can be jumped or blocked, and never knocks out', () => {
    const { a, b } = fly((x, y) => { x.z = 1; y.guarding = true; });
    expect([a.health, b.health]).toEqual([MAX_HEALTH, MAX_HEALTH]);
    expect(fly((x) => { x.health = 2; }).a.health).toBe(1);
  });
});
