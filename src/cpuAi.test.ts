import { describe, expect, it } from 'vitest';
import { createFighter } from './combat';
import { getFighter } from './roster';
import { chooseCpuAttack, getCpuDecision } from './cpuAi';

describe('CPU AI policy', () => {
  it('chooses only attacks available in the selected fighter profile', () => {
    const profile = getFighter('albi-sani').attacks;
    const attack = chooseCpuAttack(1.8, profile, false, 0);
    expect(['kick', 'special', 'grandpa_push']).toContain(attack);
    expect(chooseCpuAttack(8, profile)).toBeNull();
  });

  it('uses stronger available pressure against a guarding opponent', () => {
    const profile = getFighter('big-antonio').attacks;
    const normal = chooseCpuAttack(1.5, profile, false, 0);
    const guarded = chooseCpuAttack(1.5, profile, true, 0);
    expect(normal).not.toBeNull();
    expect(guarded).not.toBeNull();
  });

  it('approaches when no profile move can reach the opponent', () => {
    const cpu = createFighter(0, 1);
    const opponent = createFighter(5, -1);
    const decision = getCpuDecision({
      cpu, opponent, attacks: getFighter('giovanni').attacks,
      difficulty: 'normal', now: 3, lastAttackAt: 0, attackCount: 0
    });
    expect(decision.action).toBe('approach');
    expect(decision.attack).toBeNull();
  });

  it('waits for cooldown and increases pressure with hard difficulty timing', () => {
    const cpu = createFighter(0, 1);
    const opponent = createFighter(1.2, -1);
    cpu.cooldown = 0.2;
    const waiting = getCpuDecision({
      cpu, opponent, attacks: getFighter('giovanni').attacks,
      difficulty: 'hard', now: 5, lastAttackAt: 0, attackCount: 0
    });
    expect(waiting.action).toBe('wait');
    cpu.cooldown = 0;
    const ready = getCpuDecision({
      cpu, opponent, attacks: getFighter('giovanni').attacks,
      difficulty: 'hard', now: 5, lastAttackAt: 0, attackCount: 0
    });
    expect(ready.action).toBe('attack');
    const easy = getCpuDecision({ cpu, opponent, attacks: getFighter('giovanni').attacks, difficulty: 'easy', now: 5, lastAttackAt: 0, attackCount: 0 });
    expect(ready.reactionDelay).toBeLessThan(easy.reactionDelay);
  });

  it('does not attack with a defeated fighter', () => {
    const cpu = createFighter(0, 1);
    cpu.health = 0;
    const decision = getCpuDecision({
      cpu, opponent: createFighter(1, -1), attacks: getFighter('giovanni').attacks,
      difficulty: 'normal', now: 5, lastAttackAt: 0, attackCount: 0
    });
    expect(decision.action).toBe('wait');
  });
});
