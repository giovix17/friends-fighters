export type AttackKind = 'punch' | 'kick' | 'special';

export interface FighterState {
  health: number;
  x: number;
  z: number;
  facing: 1 | -1;
  cooldown: number;
  stun: number;
  jumpVelocity: number;
  grounded: boolean;
  knockback: number;
  invulnerable: number;
  guarding: boolean;
  guardMeter: number;
}

export interface AttackProfile {
  damage: number;
  range: number;
  height: number;
  startup: number;
  active: number;
  recovery: number;
  knockback: number;
}

export const ATTACKS: Record<AttackKind, AttackProfile> = {
  punch: { damage: 8, range: 1.55, height: 0.78, startup: 0.08, active: 0.12, recovery: 0.22, knockback: 1.1 },
  kick: { damage: 13, range: 1.95, height: 0.52, startup: 0.14, active: 0.15, recovery: 0.38, knockback: 2.0 },
  special: { damage: 25, range: 2.65, height: 1.15, startup: 0.24, active: 0.2, recovery: 1.8, knockback: 4.2 }
};

export interface ComboState {
  lastInput: AttackKind | null;
  sequence: AttackKind[];
  lastInputAt: number;
  chain: number;
}

export const createComboState = (): ComboState => ({
  lastInput: null, sequence: [], lastInputAt: -Infinity, chain: 0
});

export function registerComboInput(state: ComboState, kind: AttackKind, now: number): number {
  if (now - state.lastInputAt > 1.15) {
    state.sequence = [];
    state.chain = 0;
  }
  state.sequence.push(kind);
  state.sequence = state.sequence.slice(-3);
  state.lastInput = kind;
  state.lastInputAt = now;
  const signature = state.sequence.join(',');
  if (signature === 'punch,kick,special') {
    state.chain = 3;
    state.sequence = [];
    return 1.5;
  }
  state.chain = Math.min(3, state.chain + 1);
  return state.chain > 1 ? 1 + (state.chain - 1) * 0.08 : 1;
}

export const createFighter = (x: number, facing: 1 | -1): FighterState => ({
  health: 100, x, z: 0, facing, cooldown: 0, stun: 0,
  jumpVelocity: 0, grounded: true, knockback: 0, invulnerable: 0, guarding: false, guardMeter: 100
});

export function canHit(attacker: FighterState, defender: FighterState, kind: AttackKind): boolean {
  const profile = ATTACKS[kind];
  const signedDistance = (defender.x - attacker.x) * attacker.facing;
  const verticalDistance = Math.abs(attacker.z - defender.z);
  const targetInFront = signedDistance >= 0.12 && signedDistance <= profile.range + 0.48;
  const verticalOverlap = verticalDistance <= profile.height;
  return attacker.health > 0 && attacker.cooldown <= 0 && attacker.stun <= 0 &&
    targetInFront && verticalOverlap && defender.health > 0 &&
    defender.invulnerable <= 0;
}

export function applyAttack(attacker: FighterState, defender: FighterState, kind: AttackKind, multiplier = 1): boolean {
  if (!canHit(attacker, defender, kind)) return false;
  const profile = ATTACKS[kind];
  const safeMultiplier = Number.isFinite(multiplier) ? Math.max(0, Math.min(2, multiplier)) : 1;
  const facingAttacker = defender.facing === (attacker.x > defender.x ? 1 : -1);
  const guarded = defender.guarding && defender.guardMeter > 0 && facingAttacker;
  const damageScale = guarded ? 0.22 : 1;
  const rawDamage = Math.round(profile.damage * safeMultiplier * damageScale);
  const appliedDamage = guarded ? Math.max(1, rawDamage) : rawDamage;
  defender.health = Math.max(0, Math.min(100, defender.health - appliedDamage));
  defender.stun = guarded ? 0.06 : kind === 'special' ? 0.7 : kind === 'kick' ? 0.32 : 0.2;
  defender.knockback = profile.knockback * attacker.facing * (guarded ? 0.16 : 1);
  if (guarded) defender.guardMeter = Math.max(0, defender.guardMeter - (kind === 'special' ? 42 : kind === 'kick' ? 24 : 14));
  defender.invulnerable = 0.28;
  attacker.cooldown = profile.startup + profile.active + profile.recovery;
  return true;
}

export function tickFighter(fighter: FighterState, delta: number): void {
  delta = Number.isFinite(delta) ? Math.max(0, delta) : 0;
  fighter.cooldown = Math.max(0, fighter.cooldown - delta);
  fighter.stun = Math.max(0, fighter.stun - delta);
  fighter.invulnerable = Math.max(0, fighter.invulnerable - delta);
  if (fighter.guarding && fighter.guardMeter > 0) fighter.guardMeter = Math.max(0, fighter.guardMeter - 17 * delta);
  else fighter.guardMeter = Math.min(100, fighter.guardMeter + 22 * delta);
  if (fighter.guardMeter <= 0) fighter.guarding = false;
  if (Math.abs(fighter.knockback) > 0.02) {
    fighter.x = Math.max(-5.4, Math.min(5.4, fighter.x + fighter.knockback * delta));
    fighter.knockback *= Math.exp(-8 * delta);
  } else fighter.knockback = 0;
  if (!fighter.grounded) {
    fighter.z += fighter.jumpVelocity * delta;
    fighter.jumpVelocity -= 19 * delta;
    if (fighter.z <= 0) {
      fighter.z = 0;
      fighter.jumpVelocity = 0;
      fighter.grounded = true;
    }
  }
}

export function moveFighter(fighter: FighterState, direction: number, delta: number): void {
  direction = Number.isFinite(direction) ? Math.max(-1, Math.min(1, direction)) : 0;
  delta = Number.isFinite(delta) ? Math.max(0, delta) : 0;
  if (fighter.stun > 0 || fighter.health <= 0) return;
  fighter.x = Math.max(-5.4, Math.min(5.4, fighter.x + direction * 4.2 * delta));
  if (direction !== 0) fighter.facing = direction > 0 ? 1 : -1;
}

export function jumpFighter(fighter: FighterState): void {
  if (fighter.grounded && fighter.health > 0 && fighter.stun <= 0) {
    fighter.grounded = false;
    fighter.jumpVelocity = 7.2;
  }
}

export function resolveFighterOverlap(a: FighterState, b: FighterState, minimumDistance = 0.92): void {
  minimumDistance = Number.isFinite(minimumDistance) ? Math.max(0, Math.min(10.8, minimumDistance)) : 0.92;
  const delta = b.x - a.x;
  const distance = Math.abs(delta);
  if (distance >= minimumDistance) return;
  const direction = delta === 0 ? 1 : Math.sign(delta);
  const lowIsA = a.x <= b.x;
  let low = Math.min(a.x, b.x);
  let high = Math.max(a.x, b.x);
  const gap = minimumDistance - distance;
  const leftRoom = low + 5.4;
  const rightRoom = 5.4 - high;
  let leftShift = Math.min(gap / 2, leftRoom);
  let rightShift = Math.min(gap - leftShift, rightRoom);
  let remainder = gap - leftShift - rightShift;
  if (remainder > 0) {
    const extraLeft = Math.min(remainder, leftRoom - leftShift);
    leftShift += extraLeft;
    remainder -= extraLeft;
    rightShift += Math.min(remainder, rightRoom - rightShift);
  }
  low -= leftShift;
  high += rightShift;
  if (lowIsA) { a.x = low; b.x = high; }
  else { b.x = low; a.x = high; }
  a.facing = direction as 1 | -1;
  b.facing = (-direction) as 1 | -1;
}

export function chargeSuperMeter(current: number, kind: AttackKind): number {
  const safe = Number.isFinite(current) ? Math.max(0, Math.min(100, current)) : 0;
  const gain = kind === 'punch' ? 22 : kind === 'kick' ? 34 : 0;
  return Math.min(100, safe + gain);
}

export function spendSuperMeter(current: number): number | null {
  const safe = Number.isFinite(current) ? Math.max(0, Math.min(100, current)) : 0;
  return safe >= 100 ? safe - 100 : null;
}
