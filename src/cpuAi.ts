import type { AttackKind, AttackProfile, FighterState } from './combat';

export type CpuDifficulty = 'easy' | 'normal' | 'hard';
export type CpuAction = 'approach' | 'attack' | 'wait';

export interface CpuDecisionInput {
  cpu: FighterState;
  opponent: FighterState;
  attacks: Readonly<Partial<Record<AttackKind, AttackProfile>>>;
  difficulty: CpuDifficulty;
  now: number;
  lastAttackAt: number;
  attackCount: number;
}

export interface CpuDecision {
  action: CpuAction;
  attack: AttackKind | null;
  reactionDelay: number;
  approachSpeed: number;
}

const ATTACK_PRIORITY: readonly AttackKind[] = [
  'belly_burst', 'special', 'campanian_punch', 'grandpa_push',
  'pan_spin', 'forced_impact', 'chef_grab', 'kick', 'punch'
];

const DIFFICULTY = {
  easy: { reactionDelay: 0.42, attackInterval: 1.65, approachSpeed: 0.48 },
  normal: { reactionDelay: 0.27, attackInterval: 1.15, approachSpeed: 0.62 },
  hard: { reactionDelay: 0.14, attackInterval: 0.82, approachSpeed: 0.78 }
} as const;

/** Pure CPU policy: selects only moves present in the selected fighter's combat profile. */
export function chooseCpuAttack(
  distance: number,
  attacks: Readonly<Partial<Record<AttackKind, AttackProfile>>>,
  opponentGuarding = false,
  attackCount = 0
): AttackKind | null {
  if (!Number.isFinite(distance) || distance < 0) return null;
  const available = ATTACK_PRIORITY
    .map((kind, index) => ({ kind, profile: attacks[kind], index }))
    .filter((entry): entry is { kind: AttackKind; profile: AttackProfile; index: number } =>
      Boolean(entry.profile) && distance <= (entry.profile as AttackProfile).range + 0.48
    );
  if (!available.length) return null;

  // Prefer efficient attacks at range; when the opponent guards, favor stronger guard pressure.
  const ranked = available.map((entry) => {
    const profile = entry.profile;
    const efficiency = profile.damage / Math.max(0.12, profile.startup + profile.active + profile.recovery * 0.55);
    const guardPressure = opponentGuarding ? profile.damage * 0.18 : 0;
    return { ...entry, score: efficiency + guardPressure };
  }).sort((a, b) => b.score - a.score || a.index - b.index);

  // Rotate among near-equal choices so the CPU does not repeat one move forever.
  const bestScore = ranked[0].score;
  const nearBest = ranked.filter((entry) => bestScore - entry.score < 2.5);
  return nearBest[attackCount % nearBest.length].kind;
}

/** Returns one deterministic action and timing profile for the current simulation frame. */
export function getCpuDecision(input: CpuDecisionInput): CpuDecision {
  const tuning = DIFFICULTY[input.difficulty];
  const distance = Math.abs(input.opponent.x - input.cpu.x);
  const reactionDelay = tuning.reactionDelay;
  const ready = Number.isFinite(input.now) && Number.isFinite(input.lastAttackAt) &&
    input.now - input.lastAttackAt >= tuning.attackInterval &&
    input.cpu.cooldown <= 0 && input.cpu.stun <= 0;

  if (input.cpu.health <= 0 || input.opponent.health <= 0 || input.cpu.stun > 0) {
    return { action: 'wait', attack: null, reactionDelay, approachSpeed: tuning.approachSpeed };
  }

  const attack = chooseCpuAttack(distance, input.attacks, input.opponent.guarding, input.attackCount);
  if (!ready) return { action: 'wait', attack: null, reactionDelay, approachSpeed: tuning.approachSpeed };
  if (attack) return { action: 'attack', attack, reactionDelay, approachSpeed: tuning.approachSpeed };
  return { action: 'approach', attack: null, reactionDelay, approachSpeed: tuning.approachSpeed };
}
