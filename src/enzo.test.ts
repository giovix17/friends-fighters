import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createFighter, MAX_HEALTH } from './combat';
import { createFight, idleInput, stepFight, RAY_WAIT, type Action, type Fight, type FightEvent, type FightInput } from './fight';
import { createBrain, think } from './cpuBrain';
import { getCharacterPoses, getSpriteAssetCandidates, SPRITE_POSES } from './characterLoader';
import { combatSetup, getHeadPath, type CharacterId } from './roster';

const setup = (id: CharacterId) => combatSetup(id);
/** What a move of the table really takes off, for this fighter. */
const dealt = (id: CharacterId, base: number) => Math.round(base * combatSetup(id).damage);
const make = (a: CharacterId, b: CharacterId, gap: number) =>
  createFight(createFighter(-gap / 2, 1), createFighter(gap / 2, -1), [setup(a), setup(b)]);
const press = (action: Action, down = false): FightInput => ({ ...idleInput(), action, guard: down });
function run(fight: Fight, seconds: number, a = idleInput(), b = idleInput()): FightEvent[] {
  const events: FightEvent[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    events.push(...stepFight(fight, [a, b], 1 / 60));
    a = { ...a, action: null, jump: false, guard: false }; b = { ...b, action: null, jump: false };
  }
  return events;
}
const hits = (events: FightEvent[]) => events.filter((e) => e.type === 'hit') as Extract<FightEvent, { type: 'hit' }>[];
const seeded = (start: number) => {
  let seed = ((start * 2654435761) % 2147483646) + 1;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 8; i++) next();
  return next;
};

describe('Enzo’s assets', () => {
  it('has every pose plus the drill aim, on one transparent canvas', () => {
    expect(getCharacterPoses('enzo')).toEqual([...SPRITE_POSES, 'drill']);
    const sizes = new Set(getCharacterPoses('enzo').map((pose) => {
      const data = readFileSync('public' + getSpriteAssetCandidates('enzo', pose, 'classico')[0]);
      const bits = data.readUInt32LE(21);
      return `${data.toString('ascii', 12, 16)} ${(bits & 0x3fff) + 1}x${((bits >> 14) & 0x3fff) + 1} ${(bits >> 28) & 1}`;
    }));
    expect([...sizes]).toEqual(['VP8L 538x352 1']);
    expect(existsSync('public' + getHeadPath('enzo'))).toBe(true);
  });
});

describe('Enzo at work', () => {
  it('uses the drill set normally and the bald set while holding down', () => {
    for (const [action, down, kind] of [['move1', false, 'drill_jab'], ['move2', false, 'drill_bore'], ['move3', false, 'jackhammer'],
      ['move1', true, 'bald_ray'], ['move2', true, 'headbutt'], ['move3', true, 'bowling']] as const) {
      const fight = make('enzo', 'giovanni', 1.4);
      expect(stepFight(fight, [press(action, down), idleInput()], 1 / 60)).toContainEqual({ type: 'windup', side: 0, kind });
      expect(hits(run(fight, 1.6))[0], kind).toMatchObject({ kind });
    }
  });
  it('leaves the other fighters as they were', () => {
    const fight = make('giovanni', 'enzo', 1.4);
    expect(stepFight(fight, [press('move1', true), idleInput()], 1 / 60)).toContainEqual({ type: 'windup', side: 0, kind: 'chef_grab' });
  });
  it('hammers three times, and recoils from the big drill', () => {
    const hammer = make('enzo', 'giovanni', 1.4);
    expect(hits(run(hammer, 1.5, press('move3')))).toHaveLength(3);
    expect(hammer.sides[1].state.health).toBeLessThanOrEqual(MAX_HEALTH - 3 * dealt('enzo', 7)); // three strikes, plus the combo bonus
    const bore = make('enzo', 'giovanni', 1.4);
    run(bore, 0.45, press('move2'));
    expect(bore.sides[0].state.knockback).toBeLessThan(0);
  });
  it('dazzles from a distance, briefly, and not again straight away', () => {
    const fight = make('enzo', 'giovanni', 3);
    expect(hits(run(fight, 0.45, press('move1', true)))[0]).toMatchObject({ kind: 'bald_ray', damage: dealt('enzo', 4) });
    expect(fight.sides[1].state.stun).toBeGreaterThan(0.4);
    expect(fight.sides[1].state.stun).toBeLessThan(0.8);
    run(fight, 1.6);
    expect(run(fight, 0.2, press('move1', true)).some((e) => e.type === 'windup')).toBe(false);
    run(fight, RAY_WAIT);
    expect(run(fight, 0.2, press('move1', true)).some((e) => e.type === 'windup')).toBe(true);
  });
  it('rolls forward like a bowling ball, and can be jumped', () => {
    const fight = make('enzo', 'giovanni', 3.2);
    const events = run(fight, 0.9, press('move3', true));
    expect(events.map((e) => e.type)).toContain('roll');
    expect(hits(events)[0]).toMatchObject({ kind: 'bowling' });
    expect(fight.sides[0].state.x).toBeGreaterThan(-1.6); // it covered ground
    const dodged = make('enzo', 'giovanni', 3.2);
    run(dodged, 0.26, press('move3', true));
    expect(hits(run(dodged, 0.6, idleInput(), press('punch') && { ...idleInput(), jump: true }))).toHaveLength(0);
  });
  it('has two supers: the building site, and the polish that lights up a wider area', () => {
    for (const [down, kind, gap, damage] of [[false, 'special', 2.3, 27], [true, 'polish', 4, 22]] as const) {
      const fight = make('enzo', 'giovanni', gap);
      fight.sides[0].meter = 100;
      expect(hits(run(fight, 1.1, press('super', down)))[0]).toMatchObject({ kind, damage: dealt('enzo', damage) });
    }
  });
});

describe('the CPU as Enzo, and balance', () => {
  it('uses both sets and lands what it starts', () => {
    const used = new Set<string>();
    const landed = new Set<string>();
    for (let match = 1; match <= 30; match++) {
      const fight = make('enzo', 'giovanni', 5);
      const a = createBrain(seeded(match * 11)), b = createBrain(seeded(match * 23));
      while (!fight.over) {
        for (const e of stepFight(fight, [think(a, fight, 0, 'hard', 1 / 60), think(b, fight, 1, 'normal', 1 / 60)], 1 / 60)) {
          if (e.type === 'windup' && e.side === 0) used.add(e.kind);
          if (e.type === 'hit' && e.side === 0) landed.add(e.kind);
        }
      }
    }
    const all = ['bald_ray', 'bowling', 'drill_bore', 'drill_jab', 'headbutt', 'jackhammer', 'kick', 'polish', 'punch', 'special'];
    expect([...used].sort()).toEqual(all);
    expect([...landed].sort()).toEqual(all);
  });
  it.each([['giovanni', 0.38, 0.68], ['pasquale', 0.38, 0.68], ['christian', 0.38, 0.68], ['big-antonio', 0.3, 0.65], ['albi-sani', 0.2, 0.62]] as const)(
    'is competitive with %s', (rival, floor, ceiling) => {
      let wins = 0, losses = 0;
      for (let match = 1; match <= 200; match++) {
        const seat = match % 2;
        const fight = make(seat ? 'enzo' : rival, seat ? rival : 'enzo', 5);
        const a = createBrain(seeded(match * 101)), b = createBrain(seeded(match * 307));
        while (!fight.over) stepFight(fight, [think(a, fight, 0, 'normal', 1 / 60), think(b, fight, 1, 'normal', 1 / 60)], 1 / 60);
        if (fight.over.winner === (seat ? 0 : 1)) wins++; else if (fight.over.winner !== null) losses++;
      }
      console.log(`enzo vs ${rival}: ${Math.round((100 * wins) / (wins + losses))}%`);
      expect(wins / (wins + losses)).toBeGreaterThan(floor);
      expect(wins / (wins + losses)).toBeLessThan(ceiling);
    }, 180_000);
});
