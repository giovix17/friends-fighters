import { describe, expect, it } from 'vitest';
import { createFighter, MAX_HEALTH } from './combat';
import { BUFFER_SECONDS, createFight, idleInput, stepFight, type Action, type Fight, type FightEvent, type FightInput } from './fight';
import { createBrain, think } from './cpuBrain';
import { ROSTER, type CharacterId } from './roster';

const setup = (id: CharacterId) => ({ attacks: ROSTER[id].attacks, signature: ROSTER[id].signature });
const make = (a: CharacterId = 'giovanni', b: CharacterId = 'big-antonio', gap = 1.4) =>
  createFight(createFighter(-gap / 2, 1), createFighter(gap / 2, -1), [setup(a), setup(b)]);
const press = (action: Action): FightInput => ({ ...idleInput(), action });
const guard = (): FightInput => ({ ...idleInput(), guard: true });
function run(fight: Fight, seconds: number, a = idleInput(), b = idleInput()): FightEvent[] {
  const events: FightEvent[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    events.push(...stepFight(fight, [a, b], 1 / 60));
    a = { ...a, action: null }; b = { ...b, action: null };
  }
  return events;
}

describe('fight simulation', () => {
  it('winds up, then hits, for either side', () => {
    for (const side of [0, 1] as const) {
      const fight = make();
      const inputs: [FightInput, FightInput] = [idleInput(), idleInput()];
      inputs[side] = press('punch');
      expect(stepFight(fight, inputs, 1 / 60).map((e) => e.type)).toEqual(['windup']);
      expect(run(fight, 0.3).map((e) => e.type)).toContain('hit');
      expect(fight.sides[side ? 0 : 1].state.health).toBeLessThan(MAX_HEALTH);
      expect(fight.sides[side].meter).toBeGreaterThan(0);
    }
  });
  it('remembers a press made while recovering', () => {
    const fight = make();
    run(fight, 0.12, press('punch'));
    fight.sides[0].state.cooldown = BUFFER_SECONDS / 2;
    const events = run(fight, 0.3, press('kick'));
    expect(events.some((e) => e.type === 'windup' && e.kind === 'kick')).toBe(true);
  });
  it('runs each fighter’s own signature moves', () => {
    const fight = make('giovanni', 'big-antonio');
    const events = stepFight(fight, [press('move1'), press('move1')], 1 / 60);
    expect(events).toContainEqual({ type: 'windup', side: 0, kind: 'chef_grab' });
    expect(events).toContainEqual({ type: 'windup', side: 1, kind: 'belly_burst' });
  });
  it('rewards hitting someone who is winding up', () => {
    const fight = make();
    stepFight(fight, [idleInput(), press('move3')], 1 / 60);
    const hit = run(fight, 0.2, press('punch')).find((e) => e.type === 'hit');
    expect(hit).toMatchObject({ counter: true, side: 0 });
    expect(fight.sides[1].pending).toBeNull();
  });
  it('gives simultaneous blows to each side in turn, without a counter bonus', () => {
    const fight = make('giovanni', 'pasquale');
    const winners = [0, 1].map(() => {
      fight.sides.forEach((s) => { s.state.cooldown = 0; s.state.stun = 0; s.state.invulnerable = 0; s.state.knockback = 0; });
      fight.sides[0].state.x = -0.7; fight.sides[1].state.x = 0.7;
      const hit = run(fight, 0.3, press('punch'), press('punch')).find((e) => e.type === 'hit');
      expect(hit).toMatchObject({ counter: false });
      return (hit as { side: number }).side;
    });
    expect(winners).toEqual([0, 1]);
  });
  it('breaks a guard that runs out of meter', () => {
    const fight = make('giovanni', 'big-antonio');
    fight.sides[1].state.guardMeter = 10;
    const events = run(fight, 0.4, press('kick'), guard());
    expect(events.map((e) => e.type)).toEqual(expect.arrayContaining(['block', 'guardBreak']));
    expect(fight.sides[1].state.stun).toBeGreaterThan(0.5);
  });
  it('spends the meter on a super and gives it back if interrupted', () => {
    const fight = make('pasquale', 'giovanni');
    expect(stepFight(fight, [press('super'), idleInput()], 1 / 60)).toEqual([{ type: 'noMeter', side: 0 }]);
    fight.sides[0].meter = 100;
    stepFight(fight, [press('super'), press('punch')], 1 / 60);
    expect(fight.sides[0].meter).toBe(0);
    run(fight, 0.1);
    expect(fight.sides[0].meter).toBe(100);
  });
  it('charges a taunt into the meter, once in a while', () => {
    const fight = make('giovanni', 'big-antonio', 6);
    run(fight, 1.5, press('taunt'));
    run(fight, 0.1, press('taunt'));
    expect(fight.sides[0].meter).toBe(14);
  });
  it('ends by knockout or on time', () => {
    const fight = make();
    fight.sides[1].state.health = 1;
    expect(run(fight, 0.3, press('punch')).at(-1)).toEqual({ type: 'over', winner: 0, reason: 'ko' });
    const timed = createFight(createFighter(-3, 1), createFighter(3, -1), [setup('giovanni'), setup('pasquale')], 0.1);
    expect(run(timed, 0.2).at(-1)).toEqual({ type: 'over', winner: null, reason: 'time' });
  });
});

describe('cpu', () => {
  const seeded = (seed = 1) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  it('uses many different moves and guards', () => {
    const used = new Set<string>();
    let guarded = false;
    for (let match = 1; match <= 6; match++) {
      const fight = make('big-antonio', 'giovanni', 5);
      const a = createBrain(seeded(match * 7)), b = createBrain(seeded(match * 13));
      while (!fight.over) {
        const inputs: [FightInput, FightInput] = [think(a, fight, 0, 'hard', 1 / 60), think(b, fight, 1, 'hard', 1 / 60)];
        for (const e of stepFight(fight, inputs, 1 / 60)) {
          if (e.type === 'windup') used.add(`${e.side}:${e.kind}`);
          if (e.type === 'guardUp') guarded = true;
        }
      }
    }
    expect(used.size).toBeGreaterThanOrEqual(8);
    expect(guarded).toBe(true);
  });
  it('hard beats easy more often than not', () => {
    let hard = 0, easy = 0;
    for (let match = 1; match <= 20; match++) {
      const fight = make('giovanni', 'pasquale', 5);
      const a = createBrain(seeded(match * 31)), b = createBrain(seeded(match * 57));
      fight.sides[0].setup = { ...fight.sides[0].setup, damage: 1.1, walk: 0.85 };
      fight.sides[1].setup = { ...fight.sides[1].setup, damage: 0.75, walk: 0.55 };
      while (!fight.over) stepFight(fight, [think(a, fight, 0, 'hard', 1 / 60), think(b, fight, 1, 'easy', 1 / 60)], 1 / 60);
      if (fight.over.winner === 0) hard++; else if (fight.over.winner === 1) easy++;
    }
    expect(hard).toBeGreaterThan(easy * 2);
  });
});

describe('arena bounds without a physics engine', () => {
  it('keeps both fighters inside the ring and apart, whatever the knockback', () => {
    const fight = createFight(createFighter(-5.4, 1), createFighter(-5.2, -1), [setup('giovanni'), setup('big-antonio')]);
    fight.sides[0].state.knockback = -20;
    fight.sides[1].state.knockback = 20;
    for (let i = 0; i < 180; i++) {
      stepFight(fight, [{ ...idleInput(), move: -1 }, { ...idleInput(), move: 1 }], 1 / 60);
      const [a, b] = fight.sides.map((side) => side.state);
      expect(Math.max(Math.abs(a.x), Math.abs(b.x))).toBeLessThanOrEqual(5.4);
      expect(a.z).toBeGreaterThanOrEqual(0);
    }
    fight.sides[0].state.x = fight.sides[1].state.x = 5.4;
    stepFight(fight, [idleInput(), idleInput()], 1 / 60);
    expect(Math.abs(fight.sides[0].state.x - fight.sides[1].state.x)).toBeGreaterThanOrEqual(0.9);
  });
});
