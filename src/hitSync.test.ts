import { describe, expect, it } from 'vitest';
import { createFighter } from './combat';
import { createFight, idleInput, stepFight, type Fight, type FightEvent, type FightInput } from './fight';
import { createMotion, startAttack, stepMotion } from './fighterMotion';
import { combatSetup, type CharacterId } from './roster';

const make = (a: CharacterId, b: CharacterId, gap: number) =>
  createFight(createFighter(-gap / 2, 1), createFighter(gap / 2, -1), [combatSetup(a), combatSetup(b)]);
const press = (action: FightInput['action']): FightInput => ({ ...idleInput(), action });
const STEP = 1 / 120;
/** Runs `seconds`, letting the test move the defender to a distance at each instant. */
function run(fight: Fight, seconds: number, gapAt: (time: number) => number): { time: number; event: FightEvent }[] {
  const seen: { time: number; event: FightEvent }[] = [];
  let input = press('punch');
  for (let time = 0; time < seconds; time += STEP) {
    fight.sides[1].state.x = fight.sides[0].state.x + gapAt(time);
    for (const event of stepFight(fight, [input, idleInput()], STEP)) seen.push({ time, event });
    input = idleInput();
  }
  return seen;
}
const punch = () => ({ ...combatSetup('giovanni').attacks.punch!, edge: combatSetup('giovanni').attacks.punch!.range + combatSetup('giovanni').body });
const of = (seen: ReturnType<typeof run>, type: FightEvent['type']) => seen.filter((s) => s.event.type === type);

describe('a blow can land only while it is active', () => {
  it('lands on someone who steps into range inside the window', () => {
    const { startup, active, edge } = punch();
    const seen = run(make('giovanni', 'giovanni', 4.5), 1, (t) => (t < startup + active / 2 ? 4.5 : edge - 0.2));
    expect(of(seen, 'hit')).toHaveLength(1);
    expect(of(seen, 'hit')[0].time).toBeGreaterThanOrEqual(startup + active / 2 - STEP);
  });
  it('ignores someone in range only before the window opens', () => {
    const { startup, edge } = punch();
    const seen = run(make('giovanni', 'giovanni', edge - 0.2), 1, (t) => (t < startup - 2 * STEP ? edge - 0.2 : 4.5));
    expect(of(seen, 'hit')).toHaveLength(0);
    expect(of(seen, 'whiff')).toHaveLength(1);
  });
  it('ignores someone who arrives after the window has closed', () => {
    const { startup, active, edge } = punch();
    const seen = run(make('giovanni', 'giovanni', 4.5), 1, (t) => (t < startup + active + 3 * STEP ? 4.5 : edge - 0.2));
    expect(of(seen, 'hit')).toHaveLength(0);
  });
  it('strikes once, however long the target stays in the way', () => {
    const { edge } = punch();
    expect(of(run(make('giovanni', 'giovanni', edge - 0.3), 1, () => edge - 0.3), 'hit')).toHaveLength(1);
  });
});

describe('reach is measured to the drawing of whoever is hit', () => {
  it.each(['giovanni', 'big-antonio', 'christian'] as const)('reaches %s just inside the edge and not just outside', (defender) => {
    const edge = combatSetup('giovanni').attacks.punch!.range + combatSetup(defender).body;
    for (const [gap, hits] of [[edge - 0.05, 1], [edge + 0.05, 0]] as const) {
      expect(of(run(make('giovanni', defender, gap), 0.6, () => gap), 'hit'), `${defender} ${gap}`).toHaveLength(hits);
    }
  });
});

describe('the drawing arrives with the blow', () => {
  it.each(['light', 'medium', 'heavy'] as const)('%s attacks are fully out when the window opens and stay out through it', (weight) => {
    const timing = { startup: 0.3, active: 0.12, recovery: 0.4 };
    const motion = createMotion();
    startAttack(motion, timing, weight);
    const context = { speed: 0, airborne: false, guarding: false, defeated: false, victorious: false };
    const xs: { t: number; x: number }[] = [];
    for (let i = 1; i <= 50; i++) xs.push({ t: i / 100, x: stepMotion(motion, 0.01, context).x });
    const peak = Math.max(...xs.map((s) => s.x));
    for (const s of xs.filter((s) => s.t >= timing.startup - 0.001 && s.t < timing.startup + timing.active - 0.001)) expect(s.x, `t=${s.t}`).toBeGreaterThan(peak * 0.95);
    expect(xs.find((s) => s.t >= 0.1)!.x).toBeLessThan(0); // still winding back early on
  });
});
