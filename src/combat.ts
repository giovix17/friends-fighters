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
}

export const createFighter = (x: number, facing: 1 | -1): FighterState => ({
  health: 100, x, z: 0, facing, cooldown: 0, stun: 0, jumpVelocity: 0, grounded: true
});

export const ATTACKS: Record<AttackKind, { damage: number; range: number; cooldown: number }> = {
  punch: { damage: 8, range: 1.65, cooldown: 0.34 },
  kick: { damage: 13, range: 2.05, cooldown: 0.62 },
  special: { damage: 25, range: 2.8, cooldown: 3.2 }
};

export function canHit(attacker: FighterState, defender: FighterState, kind: AttackKind): boolean {
  const attack = ATTACKS[kind];
  return attacker.cooldown <= 0 &&
    Math.abs(attacker.x - defender.x) <= attack.range &&
    attacker.facing === (defender.x >= attacker.x ? 1 : -1) &&
    defender.health > 0;
}

export function applyAttack(attacker: FighterState, defender: FighterState, kind: AttackKind): boolean {
  if (!canHit(attacker, defender, kind)) return false;
  const attack = ATTACKS[kind];
  defender.health = Math.max(0, defender.health - attack.damage);
  defender.stun = kind === 'special' ? 0.7 : 0.22;
  attacker.cooldown = attack.cooldown;
  return true;
}

export function tickFighter(fighter: FighterState, delta: number): void {
  fighter.cooldown = Math.max(0, fighter.cooldown - delta);
  fighter.stun = Math.max(0, fighter.stun - delta);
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