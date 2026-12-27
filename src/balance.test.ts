import { describe, expect, it } from 'vitest';
import { createFighter, getHealthRatio, MAX_HEALTH } from './combat';
import { createBrain, think } from './cpuBrain';
import { createFight, ROUND_SECONDS, stepFight } from './fight';
import { combatSetup, DAMAGE_SCALE, ROSTER, type CharacterId } from './roster';

const IDS = Object.keys(ROSTER) as CharacterId[];
/** Seeds are scrambled and warmed: raw small seeds favoured whoever sat on the left. */
const rng = (n: number) => {
  let s = ((n * 2654435761) % 2147483646) + 1;
  const next = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 8; i++) next();
  return next;
};
const MATCHES = 60;

/** Every pairing, mirrors included, each half of the matches from each seat. */
function tournament(level: 'normal' | 'hard') {
  const wins = Object.fromEntries(IDS.map((id) => [id, [0, 0]])) as Record<CharacterId, [number, number]>;
  let seconds = 0, rounds = 0, timeouts = 0;
  for (let i = 0; i < IDS.length; i++) for (let j = i; j < IDS.length; j++) for (let n = 1; n <= MATCHES; n++) {
    const seat = n % 2, a = IDS[seat ? i : j], b = IDS[seat ? j : i];
    const fight = createFight(createFighter(-3, 1), createFighter(3, -1), [combatSetup(a), combatSetup(b)]);
    const x = createBrain(rng(n * 101 + i * 7 + j)), y = createBrain(rng(n * 307 + i + j * 11));
    while (!fight.over) stepFight(fight, [think(x, fight, 0, level, 1 / 60), think(y, fight, 1, level, 1 / 60)], 1 / 60);
    seconds += fight.time; rounds++;
    if (fight.over.reason === 'time') timeouts++;
    if (i !== j && fight.over.winner !== null) {
      const [winner, loser] = fight.over.winner === 0 ? [a, b] : [b, a];
      wins[winner][0]++; wins[winner][1]++; wins[loser][1]++;
    }
  }
  return { mean: seconds / rounds, timeouts: timeouts / rounds, rates: Object.fromEntries(IDS.map((id) => [id, wins[id][0] / wins[id][1]])) };
}

describe('round length and damage', () => {
  it('gives every fighter 250 health on a bar that starts full', () => {
    expect(MAX_HEALTH).toBe(250);
    const fight = createFight(createFighter(-3, 1), createFighter(3, -1), [combatSetup('giovanni'), combatSetup('enzo')]);
    for (const side of fight.sides) {
      expect(side.state.health).toBe(250);
      expect(getHealthRatio(side.state)).toBe(1);
    }
    expect(ROUND_SECONDS).toBe(60);
  });
  it('takes a fifth off every blow, then adjusts fighter by fighter', () => {
    expect(DAMAGE_SCALE).toBe(0.8);
    for (const id of IDS) expect(combatSetup(id).damage, id).toBeCloseTo(DAMAGE_SCALE * ROSTER[id].power, 5);
  });
});

describe.each(['normal', 'hard'] as const)('balance over every pairing · %s', (level) => {
  let result: ReturnType<typeof tournament>;
  const played = () => (result ??= tournament(level));
  it('keeps a round between 30 and 40 seconds, rarely running out of time', () => {
    const { mean, timeouts, rates } = played();
    console.log(`${level}: round medio ${mean.toFixed(1)}s, a tempo ${(100 * timeouts).toFixed(1)}%, ` + IDS.map((id) => `${id} ${Math.round(100 * rates[id])}%`).join(' '));
    expect(mean).toBeGreaterThanOrEqual(30);
    expect(mean).toBeLessThanOrEqual(40);
    expect(timeouts).toBeLessThan(0.05);
  }, 600_000);
  it.each(IDS)('keeps %s between 35%% and 65%% of wins', (id) => {
    expect(played().rates[id]).toBeGreaterThanOrEqual(0.35);
    expect(played().rates[id]).toBeLessThanOrEqual(0.65);
  }, 600_000);
});
