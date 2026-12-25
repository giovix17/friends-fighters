import { describe, expect, it } from 'vitest';
import { ATTACKS, applyAttack, canHit, chargeSuperMeter, createComboState, createFighter, jumpFighter, moveFighter, registerComboInput, resolveFighterOverlap, spendSuperMeter, tickFighter } from './combat';

describe('character signature move profiles', () => {
  it('defines distinct chef and Big Antonio attacks with tuned combat properties', () => {
    expect(ATTACKS.chef_grab.damage).toBeGreaterThan(ATTACKS.punch.damage);
    expect(ATTACKS.pan_spin.range).toBeGreaterThan(ATTACKS.chef_grab.range);
    expect(ATTACKS.forced_impact.knockback).toBeGreaterThan(ATTACKS.kick.knockback);
    expect(ATTACKS.belly_burst.damage).toBeGreaterThan(ATTACKS.special.damage);
    expect(ATTACKS.campanian_punch.startup).toBeLessThan(ATTACKS.grandpa_push.startup);
    expect(ATTACKS.grandpa_push.knockback).toBeGreaterThan(ATTACKS.campanian_punch.knockback);
  });

  it('applies signature moves through the same validated hit and damage pipeline', () => {
    const attacker = createFighter(0, 1);
    const defender = createFighter(1, -1);
    expect(applyAttack(attacker, defender, 'chef_grab')).toBe(true);
    expect(defender.health).toBe(83);
    attacker.cooldown = 0;
    defender.invulnerable = 0;
    expect(applyAttack(attacker, defender, 'belly_burst')).toBe(true);
    expect(defender.health).toBe(56);
  });
});

describe('combat rules', () => {
  it('charges super meter on clean basic attacks and caps it at 100', () => {
    expect(chargeSuperMeter(0, 'punch')).toBe(22);
    expect(chargeSuperMeter(80, 'kick')).toBe(100);
    expect(chargeSuperMeter(95, 'punch')).toBe(100);
    expect(chargeSuperMeter(20, 'special')).toBe(20);
  });

  it('only spends a fully charged super meter', () => {
    expect(spendSuperMeter(99)).toBeNull();
    expect(spendSuperMeter(100)).toBe(0);
    expect(spendSuperMeter(140)).toBe(0);
  });

  it('creates fighters with a full defensive meter', () => {
    expect(createFighter(0, 1)).toMatchObject({ guarding: false, guardMeter: 100 });
  });

  it('reduces incoming damage when guarding toward the attacker', () => {
    const attacker = createFighter(1, -1);
    const defender = createFighter(0, 1);
    defender.guarding = true;
    expect(applyAttack(attacker, defender, 'punch')).toBe(true);
    expect(defender.health).toBe(98);
    expect(defender.stun).toBeLessThan(0.1);
    expect(defender.guardMeter).toBeLessThan(100);
  });

  it('does not guard attacks from behind', () => {
    const attacker = createFighter(-1, 1);
    const defender = createFighter(0, 1);
    defender.guarding = true;
    expect(applyAttack(attacker, defender, 'punch')).toBe(true);
    expect(defender.health).toBe(92);
  });

  it('regenerates guard meter after releasing defense', () => {
    const fighter = createFighter(0, 1);
    fighter.guardMeter = 50;
    tickFighter(fighter, 1);
    expect(fighter.guardMeter).toBe(72);
  });

  it('creates fighters with full health and opposing positions', () => {
    expect(createFighter(-3, 1)).toMatchObject({ health: 100, x: -3, facing: 1, grounded: true });
  });

  it('uses facing, horizontal range and vertical separation for hit checks', () => {
    const a = createFighter(0, 1);
    const b = createFighter(1, -1);
    expect(canHit(a, b, 'punch')).toBe(true);
    b.x = 3;
    expect(canHit(a, b, 'punch')).toBe(false);
    b.x = 1;
    a.facing = -1;
    expect(canHit(a, b, 'punch')).toBe(false);
    a.facing = 1;
    b.z = 2.2;
    expect(canHit(a, b, 'punch')).toBe(false);
  });


  it('allows a well-timed jump to evade grounded attacks', () => {
    const attacker = createFighter(0, 1);
    const defender = createFighter(1, -1);
    defender.z = 1.3;
    expect(canHit(attacker, defender, 'punch')).toBe(false);
    expect(canHit(attacker, defender, 'kick')).toBe(false);
    expect(canHit(attacker, defender, 'special')).toBe(false);
    defender.z = 0.9;
    expect(canHit(attacker, defender, 'special')).toBe(true);
  });

  it('does not allow a defeated fighter to attack', () => {
    const a = createFighter(0, 1);
    const b = createFighter(1, -1);
    a.health = 0;
    expect(canHit(a, b, 'punch')).toBe(false);
    expect(applyAttack(a, b, 'punch')).toBe(false);
    expect(b.health).toBe(100);
  });

  it('applies damage, knockback, hit stun and recovery', () => {
    const a = createFighter(0, 1);
    const b = createFighter(1, -1);
    expect(applyAttack(a, b, 'kick')).toBe(true);
    expect(b.health).toBe(87);
    expect(b.stun).toBeGreaterThan(0);
    expect(b.knockback).toBeGreaterThan(0);
    expect(applyAttack(a, b, 'punch')).toBe(false);
  });

  it('prevents repeated hits during the defender hit-protection window', () => {
    const a = createFighter(0, 1);
    const b = createFighter(1, -1);
    expect(applyAttack(a, b, 'special')).toBe(true);
    a.cooldown = 0;
    expect(applyAttack(a, b, 'special')).toBe(false);
  });

  it('never allows health to drop below zero', () => {
    const a = createFighter(0, 1);
    const b = createFighter(1, -1);
    for (let i = 0; i < 8; i++) {
      a.cooldown = 0;
      b.invulnerable = 0;
      applyAttack(a, b, 'special');
    }
    expect(b.health).toBe(0);
  });

  it('clamps damage multipliers and never lets health exceed its maximum', () => {
    const a = createFighter(0, 1);
    const b = createFighter(1, -1);
    b.health = 95;
    expect(applyAttack(a, b, 'punch', -10)).toBe(true);
    expect(b.health).toBe(95);
    a.cooldown = 0;
    b.invulnerable = 0;
    expect(applyAttack(a, b, 'punch', Number.POSITIVE_INFINITY)).toBe(true);
    expect(b.health).toBe(87);
  });

  it('ignores invalid and negative time deltas without corrupting fighter state', () => {
    const fighter = createFighter(0, 1);
    fighter.cooldown = 0.5;
    moveFighter(fighter, Number.NaN, 1);
    tickFighter(fighter, Number.NaN);
    tickFighter(fighter, -1);
    expect(fighter.x).toBe(0);
    expect(fighter.cooldown).toBe(0.5);
  });

  it('keeps fighters from occupying the same horizontal space', () => {
    const a = createFighter(0, 1);
    const b = createFighter(0.2, -1);
    resolveFighterOverlap(a, b);
    expect(Math.abs(b.x - a.x)).toBeCloseTo(0.92);
    expect(a.facing).toBe(1);
    expect(b.facing).toBe(-1);
  });

  it('resolves fighter overlap without trapping both fighters at an arena edge', () => {
    const a = createFighter(-5.4, 1);
    const b = createFighter(-5.3, -1);
    resolveFighterOverlap(a, b);
    expect(Math.abs(b.x - a.x)).toBeCloseTo(0.92);
    expect(a.x).toBeGreaterThanOrEqual(-5.4);
    expect(b.x).toBeLessThanOrEqual(5.4);
  });

  it('recognizes the signature punch-kick-special combo', () => {
    const combo = createComboState();
    expect(registerComboInput(combo, 'punch', 0)).toBe(1);
    expect(registerComboInput(combo, 'kick', 0.35)).toBeGreaterThan(1);
    expect(registerComboInput(combo, 'special', 0.7)).toBe(1.5);
    expect(combo.sequence).toHaveLength(0);
  });

  it('clamps movement and supports jump landing', () => {
    const a = createFighter(5.3, 1);
    moveFighter(a, 1, 1);
    expect(a.x).toBe(5.4);
    jumpFighter(a);
    expect(a.grounded).toBe(false);
    for (let i = 0; i < 100; i++) tickFighter(a, 0.02);
    expect(a.grounded).toBe(true);
    expect(a.z).toBe(0);
  });
});