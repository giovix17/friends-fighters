export type AttackKind = 'punch' | 'kick' | 'special' | 'chef_grab' | 'pan_spin' | 'forced_impact' | 'belly_burst' | 'campanian_punch' | 'grandpa_push' | 'pizza_bomb' | 'spaghetti_whip' | 'drill_jab' | 'drill_bore' | 'jackhammer' | 'bald_ray' | 'headbutt' | 'bowling' | 'polish';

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
  /** How far in front of the centre this fighter's drawing can be touched. */
  body?: number;
}

export interface AttackProfile {
  damage: number;
  range: number;
  height: number;
  startup: number;
  active: number;
  recovery: number;
  knockback: number;
  /** `range` is how far the limb reaches: the target's own body is added to it. */
  contact?: boolean;
}
/** Room a target takes when nothing better is known. */
export const DEFAULT_BODY = 0.48;

export const ATTACKS: Record<AttackKind, AttackProfile> = {
  punch: { damage: 8, range: 1.55, height: 0.78, startup: 0.08, active: 0.12, recovery: 0.22, knockback: 1.1 },
  kick: { damage: 13, range: 1.95, height: 0.52, startup: 0.14, active: 0.15, recovery: 0.38, knockback: 2.0 },
  special: { damage: 25, range: 2.65, height: 1.15, startup: 0.24, active: 0.2, recovery: 1.8, knockback: 4.2 },
  chef_grab: { damage: 17, range: 1.35, height: 1.0, startup: 0.22, active: 0.18, recovery: 0.72, knockback: 1.7 },
  pan_spin: { damage: 20, range: 2.15, height: 1.25, startup: 0.30, active: 0.24, recovery: 0.92, knockback: 2.8 },
  forced_impact: { damage: 23, range: 1.7, height: 1.0, startup: 0.42, active: 0.16, recovery: 1.12, knockback: 3.8 },
  belly_burst: { damage: 27, range: 2.35, height: 1.3, startup: 0.38, active: 0.22, recovery: 1.45, knockback: 4.6 },
  campanian_punch: { damage: 15, range: 1.75, height: 0.85, startup: 0.12, active: 0.14, recovery: 0.48, knockback: 1.8 },
  grandpa_push: { damage: 18, range: 1.55, height: 1.2, startup: 0.28, active: 0.2, recovery: 0.78, knockback: 3.1 },
  // Ranged moves hit softer than the chef ones: they are safer to throw. The pizza flies low enough to be jumped.
  pizza_bomb: { damage: 16, range: 6, height: 0.55, startup: 0.3, active: 0.2, recovery: 0.6, knockback: 2.2 },
  spaghetti_whip: { damage: 17, range: 2.7, height: 0.9, startup: 0.2, active: 0.16, recovery: 0.55, knockback: 1.6 },
  // Enzo: the drill, then the bald head. The hammer lands three times; the ray opens a guard of time, not of blindness.
  drill_jab: { damage: 12, range: 1.65, height: 0.85, startup: 0.09, active: 0.1, recovery: 0.34, knockback: 0.9 },
  drill_bore: { damage: 21, range: 1.8, height: 1.0, startup: 0.42, active: 0.16, recovery: 0.95, knockback: 3.8 },
  jackhammer: { damage: 7, range: 1.7, height: 0.9, startup: 0.3, active: 0.1, recovery: 0.8, knockback: 0.5 },
  bald_ray: { damage: 4, range: 3.4, height: 1.1, startup: 0.34, active: 0.12, recovery: 0.9, knockback: 0.6 },
  headbutt: { damage: 16, range: 1.4, height: 0.9, startup: 0.15, active: 0.12, recovery: 0.5, knockback: 2.9 },
  bowling: { damage: 15, range: 0.9, height: 0.55, startup: 0.24, active: 0.45, recovery: 0.6, knockback: 3.0 },
  polish: { damage: 22, range: 4.2, height: 4, startup: 0.75, active: 0.2, recovery: 1.6, knockback: 3.5 }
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

/** A full health bar. Long enough for a round of about 35 seconds. */
export const MAX_HEALTH = 250;

export const createFighter = (x: number, facing: 1 | -1): FighterState => ({
  health: MAX_HEALTH, x, z: 0, facing, cooldown: 0, stun: 0,
  jumpVelocity: 0, grounded: true, knockback: 0, invulnerable: 0, guarding: false, guardMeter: 100
});

export function getAttackProfile(kind: AttackKind, overrides?: Partial<Record<AttackKind, AttackProfile>>): AttackProfile { return overrides?.[kind] ?? ATTACKS[kind]; }

export function canHit(attacker: FighterState, defender: FighterState, kind: AttackKind, overrides?: Partial<Record<AttackKind, AttackProfile>>): boolean {
  const collision = getAttackCollision(attacker, defender, kind, overrides);
  return !isFighterDefeated(attacker) && attacker.cooldown <= 0 && attacker.stun <= 0 &&
    collision.inFront && collision.withinRange && collision.verticalOverlap &&
    defender.health > 0 && defender.invulnerable <= 0;
}

export function applyAttack(attacker: FighterState, defender: FighterState, kind: AttackKind, multiplier = 1, overrides?: Partial<Record<AttackKind, AttackProfile>>): boolean {
  // Invalid attack states are not attempted moves and must not incur a whiff penalty.
  if (isFighterDefeated(attacker) || attacker.cooldown > 0 || attacker.stun > 0 ||
      isFighterDefeated(defender) || defender.invulnerable > 0) return false;

  // A valid attempt that misses geometry incurs the deterministic whiff recovery.
  if (!canHit(attacker, defender, kind, overrides)) {
    attacker.cooldown = getWhiffRecovery(kind, overrides);
    return false;
  }
  const profile = getAttackProfile(kind, overrides);
  const safeMultiplier = Number.isFinite(multiplier) ? Math.max(0, Math.min(2, multiplier)) : 1;
  const guarded = getDefenseOutcome(attacker, defender) === 'block';
  const damageScale = guarded ? 0.22 : 1;
  const rawDamage = Math.round(profile.damage * safeMultiplier * damageScale);
  const appliedDamage = guarded ? Math.max(1, rawDamage) : rawDamage;
  defender.health = Math.max(0, Math.min(MAX_HEALTH, defender.health - appliedDamage));
  defender.stun = guarded ? 0.06 : ['special', 'belly_burst', 'forced_impact', 'polish', 'bald_ray'].includes(kind) ? 0.7 : ['kick', 'pan_spin', 'grandpa_push', 'pizza_bomb', 'spaghetti_whip', 'drill_bore', 'jackhammer', 'headbutt', 'bowling'].includes(kind) ? 0.32 : 0.2;
  defender.knockback = profile.knockback * attacker.facing * (guarded ? 0.16 : 1);
  if (guarded) defender.guardMeter = Math.max(0, defender.guardMeter - (['special', 'belly_burst', 'polish'].includes(kind) ? 42 : ['kick', 'pan_spin', 'forced_impact', 'pizza_bomb', 'spaghetti_whip', 'drill_bore', 'headbutt', 'bowling'].includes(kind) ? 24 : 14));
  defender.invulnerable = 0.28;
  attacker.cooldown = profile.startup + profile.active + profile.recovery;
  return true;
}

export function tickFighter(fighter: FighterState, delta: number): void {
  sanitizeFighterState(fighter);
  delta = sanitizeDelta(delta, 1);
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
  sanitizeFighterState(fighter);
  direction = Number.isFinite(direction) ? Math.max(-1, Math.min(1, direction)) : 0;
  delta = Number.isFinite(delta) ? Math.max(0, delta) : 0;
  if (fighter.stun > 0 || isFighterDefeated(fighter)) return;
  fighter.x = Math.max(-5.4, Math.min(5.4, fighter.x + direction * 4.2 * delta));
  if (direction !== 0) fighter.facing = direction > 0 ? 1 : -1;
}

export function jumpFighter(fighter: FighterState): void {
  if (fighter.grounded && !isFighterDefeated(fighter) && fighter.stun <= 0) {
    fighter.grounded = false;
    fighter.jumpVelocity = 7.2;
  }
}

export function resolveFighterOverlap(a: FighterState, b: FighterState, minimumDistance = 0.92): void {
  sanitizeFighterState(a); sanitizeFighterState(b);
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

/** Super meter gain: standard punch +22, standard kick +34. */
export const SUPER_METER_GAIN = { punch: 22, kick: 34 } as const;

export function chargeSuperMeter(current: number, kind: AttackKind): number {
  const safe = Number.isFinite(current) ? Math.max(0, Math.min(100, current)) : 0;
  const gain = ['punch', 'campanian_punch'].includes(kind) ? SUPER_METER_GAIN.punch : ['kick', 'pan_spin'].includes(kind) ? SUPER_METER_GAIN.kick : 0;
  return Math.min(100, safe + gain);
}

export function spendSuperMeter(current: number): number | null {
  const safe = Number.isFinite(current) ? Math.max(0, Math.min(100, current)) : 0;
  return safe >= 100 ? safe - 100 : null;
}


/** Safe normalized health value for HUDs and match rules. */
export function getHealthRatio(fighter: FighterState): number {
  return Number.isFinite(fighter.health) ? Math.max(0, Math.min(1, fighter.health / MAX_HEALTH)) : 0;
}

/** A fighter at zero health cannot move, jump, guard or attack. */
export function isFighterDefeated(fighter: FighterState): boolean {
  return !Number.isFinite(fighter.health) || fighter.health <= 0;
}

/** Guarding only works when the defender is facing the attacker. */
export function canGuardAgainst(attacker: FighterState, defender: FighterState): boolean {
  if (!defender.guarding || defender.guardMeter <= 0 || isFighterDefeated(defender)) return false;
  const directionToAttacker = attacker.x > defender.x ? 1 : attacker.x < defender.x ? -1 : defender.facing;
  return defender.facing === directionToAttacker;
}

/** Recovery applied to a missed move; a whiff must still have a real cost. */
export function getWhiffRecovery(kind: AttackKind, overrides?: Partial<Record<AttackKind, AttackProfile>>): number {
  const profile = getAttackProfile(kind, overrides);
  return Math.max(0.12, profile.startup + profile.active + profile.recovery * 0.72);
}

/** Clamp arbitrary frame deltas before they enter simulation math. */
export function sanitizeDelta(delta: number, maximum = 0.05): number {
  return Number.isFinite(delta) ? Math.max(0, Math.min(maximum, delta)) : 0;
}


/** Repairs impossible numeric states before they can poison the simulation. */
export function sanitizeFighterState(fighter: FighterState): FighterState {
  fighter.health = Number.isFinite(fighter.health) ? Math.max(0, Math.min(MAX_HEALTH, fighter.health)) : 0;
  fighter.x = Number.isFinite(fighter.x) ? Math.max(-5.4, Math.min(5.4, fighter.x)) : 0;
  fighter.z = Number.isFinite(fighter.z) ? Math.max(0, Math.min(4, fighter.z)) : 0;
  fighter.facing = fighter.facing === -1 ? -1 : 1;
  fighter.cooldown = Number.isFinite(fighter.cooldown) ? Math.max(0, Math.min(10, fighter.cooldown)) : 0;
  fighter.stun = Number.isFinite(fighter.stun) ? Math.max(0, Math.min(5, fighter.stun)) : 0;
  fighter.jumpVelocity = Number.isFinite(fighter.jumpVelocity) ? Math.max(-30, Math.min(30, fighter.jumpVelocity)) : 0;
  fighter.knockback = Number.isFinite(fighter.knockback) ? Math.max(-20, Math.min(20, fighter.knockback)) : 0;
  fighter.invulnerable = Number.isFinite(fighter.invulnerable) ? Math.max(0, Math.min(5, fighter.invulnerable)) : 0;
  fighter.guardMeter = Number.isFinite(fighter.guardMeter) ? Math.max(0, Math.min(100, fighter.guardMeter)) : 0;
  fighter.grounded = Boolean(fighter.grounded);
  fighter.guarding = Boolean(fighter.guarding) && fighter.guardMeter > 0;
  if (fighter.z === 0 && fighter.jumpVelocity < 0) fighter.jumpVelocity = 0;
  return fighter;
}


/**
 * Deterministic phase of an attack, measured from the instant its input is accepted.
 * The renderer may animate these phases, but phase decisions belong to the combat rules.
 */
export type AttackPhase = 'startup' | 'active' | 'recovery' | 'complete';

export function getAttackPhase(profile: AttackProfile, elapsed: number): AttackPhase {
  // Quantize to nanosecond precision so decimal frame boundaries (e.g. 0.1 + 0.2)
  // do not drift into the adjacent phase because of IEEE-754 addition.
  const time = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  const phaseTime = Math.round(time * 1e9) / 1e9;
  const startupEnd = Math.round(profile.startup * 1e9) / 1e9;
  const activeEnd = Math.round((profile.startup + profile.active) * 1e9) / 1e9;
  const recoveryEnd = Math.round((profile.startup + profile.active + profile.recovery) * 1e9) / 1e9;
  if (phaseTime < startupEnd) return 'startup';
  if (phaseTime < activeEnd) return 'active';
  if (phaseTime < recoveryEnd) return 'recovery';
  return 'complete';
}

/** Geometric facts used by hit detection; independent from Three.js visuals. */
export interface AttackCollision {
  signedDistance: number;
  horizontalDistance: number;
  verticalDistance: number;
  inFront: boolean;
  withinRange: boolean;
  verticalOverlap: boolean;
}

export function getAttackCollision(
  attacker: FighterState,
  defender: FighterState,
  kind: AttackKind,
  overrides?: Partial<Record<AttackKind, AttackProfile>>
): AttackCollision {
  const profile = getAttackProfile(kind, overrides);
  const signedDistance = (defender.x - attacker.x) * attacker.facing;
  const horizontalDistance = Math.abs(defender.x - attacker.x);
  const verticalDistance = Math.abs(attacker.z - defender.z);
  return {
    signedDistance,
    horizontalDistance,
    verticalDistance,
    inFront: signedDistance >= 0.12,
    withinRange: signedDistance <= profile.range + (profile.contact ? defender.body ?? DEFAULT_BODY : DEFAULT_BODY),
    verticalOverlap: verticalDistance <= profile.height
  };
}

/** A guard only blocks when the defender faces the incoming attacker and has meter. */
export function getDefenseOutcome(attacker: FighterState, defender: FighterState): 'block' | 'hit' {
  return canGuardAgainst(attacker, defender) ? 'block' : 'hit';
}
