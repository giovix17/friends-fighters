import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createFighter, MAX_HEALTH } from './combat';
import { createFight, idleInput, stepFight, EAT_METER, type Action, type Fight, type FightEvent, type FightInput } from './fight';
import { createBrain, think } from './cpuBrain';
import { getSpriteAssetCandidates, getCharacterPoses, SPRITE_POSES } from './characterLoader';
import { combatSetup, getHeadPath, getPortraitPath, type CharacterId } from './roster';

const setup = (id: CharacterId) => combatSetup(id);
/** What a move of the table really takes off, for this fighter. */
const dealt = (id: CharacterId, base: number) => Math.round(base * combatSetup(id).damage);
const make = (a: CharacterId, b: CharacterId, gap: number) =>
  createFight(createFighter(-gap / 2, 1), createFighter(gap / 2, -1), [setup(a), setup(b)]);
const press = (action: Action): FightInput => ({ ...idleInput(), action });
function run(fight: Fight, seconds: number, a = idleInput(), b = idleInput()): FightEvent[] {
  const events: FightEvent[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    events.push(...stepFight(fight, [a, b], 1 / 60));
    a = { ...a, action: null, jump: false }; b = { ...b, action: null, jump: false };
  }
  return events;
}
/** Scrambled and warmed up: raw small seeds give near zero first draws and favour one seat. */
const seeded = (start: number) => {
  let seed = ((start * 2654435761) % 2147483646) + 1;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 8; i++) next();
  return next;
};

describe('Christian’s assets', () => {
  it('has the nine animations and his two food poses, all on one lossless canvas', () => {
    const poses = getCharacterPoses('christian');
    expect(poses).toEqual([...SPRITE_POSES, 'pizza', 'spaghetti']);
    const sizes = new Set(poses.map((pose) => {
      const data = readFileSync('public' + getSpriteAssetCandidates('christian', pose, 'classico')[0]);
      expect(data.toString('ascii', 12, 16), pose).toBe('VP8L');
      const bits = data.readUInt32LE(21);
      return `${(bits & 0x3fff) + 1}x${((bits >> 14) & 0x3fff) + 1}`;
    }));
    expect([...sizes]).toEqual(['572x305']);
    for (const path of [getPortraitPath('christian'), getHeadPath('christian'), '/assets/sprites/christian/eat-cutin.webp', '/assets/sprites/christian/victory-cutin.webp'])
      expect(existsSync('public' + path), path).toBe(true);
    expect(getCharacterPoses('giovanni')).toEqual(SPRITE_POSES);
  });
});

describe('Pizza Bomb', () => {
  const throwIt = (defence: Partial<FightInput> = {}, gap = 4) => {
    const fight = make('christian', 'giovanni', gap);
    const events = run(fight, 0.42, press('move1'));
    expect(events.map((e) => e.type)).toEqual(['windup', 'shot']);
    expect(fight.sides[1].state.health).toBe(MAX_HEALTH); // nothing lands until the pizza gets there
    return { fight, events: run(fight, 1, idleInput(), { ...idleInput(), ...defence }) };
  };
  it('flies across and hits from far away', () => {
    const { fight, events } = throwIt();
    expect(events).toContainEqual(expect.objectContaining({ type: 'hit', side: 0, kind: 'pizza_bomb', damage: dealt('christian', 16) }));
    expect(fight.shots).toHaveLength(0);
  });
  it('can be blocked', () => expect(throwIt({ guard: true }).events.map((e) => e.type)).toContain('block'));
  it('can be jumped', () => {
    const fight = make('christian', 'giovanni', 4);
    run(fight, 0.42, press('move1'));
    run(fight, 0.1);
    const events = run(fight, 1, idleInput(), { ...idleInput(), jump: true });
    expect(events.some((e) => e.type === 'hit')).toBe(false);
    expect(fight.sides[1].state.health).toBe(MAX_HEALTH);
  });
  it('fades out if nothing is in its way', () => {
    const fight = make('christian', 'giovanni', 10);
    const events = run(fight, 2, press('move1'));
    expect(events).toContainEqual({ type: 'whiff', side: 0, kind: 'pizza_bomb' });
    expect(fight.shots).toHaveLength(0);
  });
});

describe('Spaghetti Frusta, Mangiata and Banquetto Supremo', () => {
  it('whips from further than a kick reaches', () => {
    for (const [action, lands] of [['move2', true], ['kick', false]] as const) {
      const fight = make('christian', 'giovanni', 3.1);
      expect(run(fight, 0.5, press(action)).some((e) => e.type === 'hit'), action).toBe(lands);
    }
  });
  it('eats to charge the meter, unprotected and not too often', () => {
    const fight = make('christian', 'giovanni', 6);
    expect(stepFight(fight, [press('move3'), idleInput()], 1 / 60)).toEqual([{ type: 'eat', side: 0 }]);
    expect(fight.sides[0].meter).toBe(EAT_METER);
    expect(fight.sides[0].state.cooldown).toBeGreaterThan(1);
    expect(run(fight, 2, press('move3')).some((e) => e.type === 'eat')).toBe(false);
  });
  it('spends the whole meter on the banquet', () => {
    const fight = make('christian', 'giovanni', 2);
    fight.sides[0].meter = 100;
    const events = run(fight, 0.6, press('super'));
    expect(events).toContainEqual(expect.objectContaining({ type: 'hit', kind: 'special', damage: dealt('christian', 27) }));
    expect(fight.sides[0].meter).toBeLessThan(100);
  });
});

describe('the CPU as Christian, and balance', () => {
  it('uses all of his moves, and every windup is followed by its effect', () => {
    const used = new Set<string>();
    // Eating is rare by design: a wide enough sample.
    for (let match = 1; match <= 60; match++) {
      const fight = make('christian', 'giovanni', 6);
      const a = createBrain(seeded(match * 11)), b = createBrain(seeded(match * 23));
      while (!fight.over) {
        for (const e of stepFight(fight, [think(a, fight, 0, 'hard', 1 / 60), think(b, fight, 1, 'hard', 1 / 60)], 1 / 60)) {
          if (e.type === 'eat' && e.side === 0) used.add('eat');
          if (e.type === 'windup' && e.side === 0) used.add(e.kind);
        }
      }
    }
    expect([...used].sort()).toEqual(['eat', 'kick', 'pizza_bomb', 'punch', 'spaghetti_whip', 'special']);
  });
  // Win rate over both seats. Albisani beats the whole roster (Giovanni wins about a quarter), so its floor is lower.
  it.each([['giovanni', 0.4, 0.68], ['pasquale', 0.4, 0.68], ['big-antonio', 0.33, 0.62], ['albi-sani', 0.22, 0.6]] as const)('is competitive with %s', (rival, floor, ceiling) => {
    let wins = 0, losses = 0;
    for (let match = 1; match <= 240; match++) {
      const seat = match % 2;
      const ids: [CharacterId, CharacterId] = seat ? ['christian', rival] : [rival, 'christian'];
      const fight = make(ids[0], ids[1], 5);
      const a = createBrain(seeded(match * 101)), b = createBrain(seeded(match * 307));
      while (!fight.over) stepFight(fight, [think(a, fight, 0, 'normal', 1 / 60), think(b, fight, 1, 'normal', 1 / 60)], 1 / 60);
      if (fight.over.winner === (seat ? 0 : 1)) wins++; else if (fight.over.winner !== null) losses++;
    }
    expect(wins / (wins + losses)).toBeGreaterThan(floor);
    expect(wins / (wins + losses)).toBeLessThan(ceiling);
  }, 120_000);
});
