import { describe, expect, it } from 'vitest';
import { ROSTER } from './roster';
import { ATTACKS, canGuardAgainst, MAX_HEALTH, getAttackCollision, getAttackPhase, getDefenseOutcome, getHealthRatio, getWhiffRecovery, isFighterDefeated, sanitizeDelta, sanitizeFighterState, applyAttack, canHit, chargeSuperMeter, createComboState, createFighter, jumpFighter, moveFighter, registerComboInput, resolveFighterOverlap, spendSuperMeter, tickFighter } from './combat';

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
    expect(defender.health).toBe(MAX_HEALTH - 17);
    attacker.cooldown = 0;
    defender.invulnerable = 0;
    expect(applyAttack(attacker, defender, 'belly_burst')).toBe(true);
    expect(defender.health).toBe(MAX_HEALTH - 17 - 27);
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
    expect(defender.health).toBe(MAX_HEALTH - 2);
    expect(defender.stun).toBeLessThan(0.1);
    expect(defender.guardMeter).toBeLessThan(100);
  });

  it('does not guard attacks from behind', () => {
    const attacker = createFighter(-1, 1);
    const defender = createFighter(0, 1);
    defender.guarding = true;
    expect(applyAttack(attacker, defender, 'punch')).toBe(true);
    expect(defender.health).toBe(MAX_HEALTH - 8);
  });

  it('regenerates guard meter after releasing defense', () => {
    const fighter = createFighter(0, 1);
    fighter.guardMeter = 50;
    tickFighter(fighter, 1);
    expect(fighter.guardMeter).toBe(72);
  });

  it('creates fighters with full health and opposing positions', () => {
    expect(createFighter(-3, 1)).toMatchObject({ health: MAX_HEALTH, x: -3, facing: 1, grounded: true });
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
    expect(b.health).toBe(MAX_HEALTH);
  });

  it('applies damage, knockback, hit stun and recovery', () => {
    const a = createFighter(0, 1);
    const b = createFighter(1, -1);
    expect(applyAttack(a, b, 'kick')).toBe(true);
    expect(b.health).toBe(MAX_HEALTH - 13);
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
    for (let i = 0; i < 20; i++) { // more than enough specials to empty the bar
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
    expect(b.health).toBe(95 - 8); // an invalid multiplier counts as 1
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

describe('defensive and simulation edge cases', () => {
  it('normalizes health to a safe ratio', () => {
    expect(getHealthRatio(createFighter(0, 1))).toBe(1);
    const fighter = createFighter(0, 1); fighter.health = MAX_HEALTH * 0.35;
    expect(getHealthRatio(fighter)).toBeCloseTo(0.35, 10);
    fighter.health = MAX_HEALTH + 50; expect(getHealthRatio(fighter)).toBe(1);
    fighter.health = Number.NaN; expect(getHealthRatio(fighter)).toBe(0);
  });
  it('detects defeated fighters including invalid health state', () => {
    const fighter = createFighter(0, 1);
    expect(isFighterDefeated(fighter)).toBe(false);
    fighter.health = 0; expect(isFighterDefeated(fighter)).toBe(true);
    fighter.health = Number.NaN; expect(isFighterDefeated(fighter)).toBe(true);
  });
  it('requires guard facing and positive guard meter', () => {
    const attacker = createFighter(1, -1), defender = createFighter(0, 1);
    defender.guarding = true;
    expect(canGuardAgainst(attacker, defender)).toBe(true);
    defender.facing = -1; expect(canGuardAgainst(attacker, defender)).toBe(false);
    defender.facing = 1; defender.guardMeter = 0; expect(canGuardAgainst(attacker, defender)).toBe(false);
    defender.guardMeter = 100; defender.health = 0; expect(canGuardAgainst(attacker, defender)).toBe(false);
  });
  it('assigns a meaningful recovery cost to every whiffed move', () => {
    for (const kind of Object.keys(ATTACKS) as Array<keyof typeof ATTACKS>) {
      expect(getWhiffRecovery(kind)).toBeGreaterThanOrEqual(0.12);
      expect(getWhiffRecovery(kind)).toBeCloseTo(ATTACKS[kind].startup + ATTACKS[kind].active + ATTACKS[kind].recovery * 0.72);
    }
  });
  it('sanitizes non-finite, negative and oversized frame deltas', () => {
    expect(sanitizeDelta(Number.NaN)).toBe(0);
    expect(sanitizeDelta(Number.POSITIVE_INFINITY)).toBe(0);
    expect(sanitizeDelta(-1)).toBe(0);
    expect(sanitizeDelta(2)).toBe(0.05);
    expect(sanitizeDelta(0.02)).toBe(0.02);
  });
  it('does not let defeated fighters jump or move', () => {
    const fighter = createFighter(0, 1); fighter.health = 0;
    moveFighter(fighter, 1, 1); jumpFighter(fighter);
    expect(fighter.x).toBe(0); expect(fighter.grounded).toBe(true);
  });
  it('does not allow guarding to persist after guard break', () => {
    const fighter = createFighter(0, 1); fighter.guarding = true; fighter.guardMeter = 1;
    tickFighter(fighter, 0.1);
    expect(fighter.guardMeter).toBe(0); expect(fighter.guarding).toBe(false);
  });
  it('keeps damage finite when multiplier is invalid', () => {
    const a = createFighter(0, 1), b = createFighter(1, -1);
    expect(applyAttack(a, b, 'punch', Number.NaN)).toBe(true);
    expect(b.health).toBe(MAX_HEALTH - 8);
  });
});


describe('combat regression matrix', () => {
  it('rejects attacks during defender invulnerability', () => {
    const a = createFighter(0, 1), b = createFighter(1, -1); b.invulnerable = 0.01;
    expect(applyAttack(a, b, 'punch')).toBe(false); expect(b.health).toBe(MAX_HEALTH);
  });
  it('allows attacks immediately after invulnerability expires', () => {
    const a = createFighter(0, 1), b = createFighter(1, -1); b.invulnerable = 0.01;
    tickFighter(b, 0.02); expect(applyAttack(a, b, 'punch')).toBe(true);
  });
  it('clamps movement at both arena boundaries', () => {
    const a = createFighter(-5.3, -1), b = createFighter(5.3, 1);
    moveFighter(a, -1, 10); moveFighter(b, 1, 10);
    expect(a.x).toBe(-5.4); expect(b.x).toBe(5.4);
  });
  it('does not move a stunned fighter', () => {
    const a = createFighter(0, 1); a.stun = 1; moveFighter(a, 1, 1); expect(a.x).toBe(0);
  });
  it('normalizes zero movement without changing facing', () => {
    const a = createFighter(0, -1); moveFighter(a, 0, 0.5); expect(a.facing).toBe(-1);
  });
  it('prevents a second jump before landing', () => {
    const a = createFighter(0, 1); jumpFighter(a); const velocity = a.jumpVelocity;
    jumpFighter(a); expect(a.jumpVelocity).toBe(velocity);
  });
  it('restores jump availability after landing', () => {
    const a = createFighter(0, 1); jumpFighter(a);
    for (let i = 0; i < 100; i++) tickFighter(a, 0.02);
    expect(a.grounded).toBe(true); jumpFighter(a); expect(a.grounded).toBe(false);
  });
  it('reduces guard meter while guarding and stops at zero', () => {
    const a = createFighter(0, 1); a.guarding = true; a.guardMeter = 1;
    tickFighter(a, 0.1); expect(a.guardMeter).toBe(0); expect(a.guarding).toBe(false);
  });
  it('regenerates guard meter without exceeding its cap', () => {
    const a = createFighter(0, 1); a.guardMeter = 99; tickFighter(a, 1);
    expect(a.guardMeter).toBe(100);
  });
  it('never applies negative guard meter', () => {
    const a = createFighter(0, 1); a.guardMeter = -50; tickFighter(a, 0);
    expect(a.guardMeter).toBe(0);
  });
  it('caps super meter input and sanitizes invalid values', () => {
    expect(chargeSuperMeter(999, 'punch')).toBe(100);
    expect(chargeSuperMeter(-10, 'punch')).toBe(22);
    expect(chargeSuperMeter(Number.NaN, 'kick')).toBe(34);
  });
  it('keeps super meter unchanged for non-charging signature moves', () => {
    expect(chargeSuperMeter(40, 'chef_grab')).toBe(40);
    expect(chargeSuperMeter(40, 'forced_impact')).toBe(40);
    expect(chargeSuperMeter(40, 'belly_burst')).toBe(40);
  });
  it('rejects super spending for invalid and partial meter values', () => {
    expect(spendSuperMeter(Number.NaN)).toBeNull();
    expect(spendSuperMeter(-20)).toBeNull();
    expect(spendSuperMeter(99.99)).toBeNull();
  });
  it('resets combo chain after the input window expires', () => {
    const combo = createComboState();
    registerComboInput(combo, 'punch', 0); registerComboInput(combo, 'kick', 0.2);
    expect(registerComboInput(combo, 'special', 2)).toBe(1);
    expect(combo.chain).toBe(1);
  });
  it('caps combo memory to the latest three inputs', () => {
    const combo = createComboState();
    registerComboInput(combo, 'punch', 0); registerComboInput(combo, 'kick', 0.1);
    registerComboInput(combo, 'punch', 0.2); registerComboInput(combo, 'kick', 0.3);
    expect(combo.sequence).toHaveLength(3);
  });
  it('does not trigger the named combo for a wrong order', () => {
    const combo = createComboState();
    registerComboInput(combo, 'kick', 0); registerComboInput(combo, 'punch', 0.2);
    expect(registerComboInput(combo, 'special', 0.4)).not.toBe(1.5);
  });
  it('resolves overlap symmetrically for reversed fighter ordering', () => {
    const a = createFighter(0.2, 1), b = createFighter(0, -1);
    resolveFighterOverlap(a, b);
    expect(Math.abs(a.x - b.x)).toBeCloseTo(0.92);
  });
  it('does not move fighters when they already have sufficient separation', () => {
    const a = createFighter(-2, 1), b = createFighter(2, -1);
    resolveFighterOverlap(a, b);
    expect(a.x).toBe(-2); expect(b.x).toBe(2);
  });
  it('has a valid positive profile for every attack kind', () => {
    for (const profile of Object.values(ATTACKS)) {
      expect(profile.damage).toBeGreaterThan(0); expect(profile.range).toBeGreaterThan(0);
      expect(profile.startup).toBeGreaterThanOrEqual(0); expect(profile.active).toBeGreaterThan(0);
      expect(profile.recovery).toBeGreaterThan(0); expect(profile.knockback).toBeGreaterThan(0);
    }
  });
  it('does not allow a defeated defender to receive further hits', () => {
    const a = createFighter(0, 1), b = createFighter(1, -1); b.health = 0;
    expect(canHit(a, b, 'punch')).toBe(false); expect(applyAttack(a, b, 'punch')).toBe(false);
  });
  it('allows guard meter to regenerate after guard release', () => {
    const a = createFighter(0, 1); a.guarding = false; a.guardMeter = 40;
    tickFighter(a, 0.5); expect(a.guardMeter).toBeGreaterThan(40);
  });
});


describe('fighter state integrity', () => {
  it('repairs non-finite numeric state before movement', () => {
    const fighter = createFighter(0, 1);
    fighter.x = Number.NaN; fighter.health = Number.POSITIVE_INFINITY;
    fighter.guardMeter = Number.NaN; fighter.knockback = Number.NaN;
    sanitizeFighterState(fighter);
    expect(fighter.x).toBe(0); expect(fighter.health).toBe(0);
    expect(fighter.guardMeter).toBe(0); expect(fighter.knockback).toBe(0);
  });
  it('clamps impossible health, position and guard values', () => {
    const fighter = createFighter(0, 1);
    fighter.health = MAX_HEALTH + 20; fighter.x = 99; fighter.z = -4; fighter.guardMeter = 130;
    sanitizeFighterState(fighter);
    expect(fighter.health).toBe(MAX_HEALTH); expect(fighter.x).toBe(5.4);
    expect(fighter.z).toBe(0); expect(fighter.guardMeter).toBe(100);
  });
  it('repairs invalid facing and negative timers', () => {
    const fighter = createFighter(0, 1);
    fighter.facing = 0 as 1; fighter.cooldown = -2; fighter.stun = Number.NaN;
    sanitizeFighterState(fighter);
    expect(fighter.facing).toBe(1); expect(fighter.cooldown).toBe(0); expect(fighter.stun).toBe(0);
  });
  it('repairs corrupted coordinates before overlap resolution', () => {
    const a = createFighter(0, 1), b = createFighter(0.2, -1);
    a.x = Number.NaN; resolveFighterOverlap(a, b);
    expect(Number.isFinite(a.x)).toBe(true); expect(Number.isFinite(b.x)).toBe(true);
  });
  it('repairs invalid fighter state before ticking', () => {
    const fighter = createFighter(0, 1);
    fighter.guardMeter = Number.NaN; fighter.cooldown = Number.NaN;
    tickFighter(fighter, 0.016);
    expect(Number.isFinite(fighter.guardMeter)).toBe(true);
    expect(Number.isFinite(fighter.cooldown)).toBe(true);
  });
  it('repairs invalid fighter state before movement', () => {
    const fighter = createFighter(0, 1);
    fighter.x = Number.NaN; moveFighter(fighter, 1, 0.1);
    expect(fighter.x).toBeCloseTo(0.42);
  });
});


describe('combat engine phase and collision contracts', () => {
  it('separates startup, active, recovery and completion at exact boundaries', () => {
    const profile = { damage: 10, range: 2, height: 1, startup: 0.1, active: 0.2, recovery: 0.3, knockback: 1 };
    expect(getAttackPhase(profile, 0)).toBe('startup');
    expect(getAttackPhase(profile, 0.099)).toBe('startup');
    expect(getAttackPhase(profile, 0.1)).toBe('active');
    expect(getAttackPhase(profile, 0.299)).toBe('active');
    expect(getAttackPhase(profile, 0.3)).toBe('recovery');
    expect(getAttackPhase(profile, 0.599)).toBe('recovery');
    expect(getAttackPhase(profile, 0.6)).toBe('complete');
    expect(getAttackPhase(profile, Number.NaN)).toBe('startup');
  });

  it('reports horizontal facing, reach and vertical overlap independently', () => {
    const attacker = createFighter(0, 1);
    const defender = createFighter(1.5, -1);
    const collision = getAttackCollision(attacker, defender, 'punch');
    expect(collision).toMatchObject({ inFront: true, withinRange: true, verticalOverlap: true });
    defender.x = -1;
    expect(getAttackCollision(attacker, defender, 'punch').inFront).toBe(false);
    defender.x = 1.5;
    defender.z = 2;
    expect(getAttackCollision(attacker, defender, 'punch').verticalOverlap).toBe(false);
  });

  it('keeps a whiff costly for the full startup plus active and recovery budget', () => {
    const expected = ATTACKS.kick.startup + ATTACKS.kick.active + ATTACKS.kick.recovery * 0.72;
    expect(getWhiffRecovery('kick')).toBeCloseTo(expected);
    const attacker = createFighter(0, 1);
    const defender = createFighter(5, -1);
    expect(applyAttack(attacker, defender, 'kick')).toBe(false);
    expect(attacker.cooldown).toBeCloseTo(getWhiffRecovery('kick'));
  });

  it('blocks only frontal attacks while guard is active and has stamina', () => {
    const attacker = createFighter(1, -1);
    const defender = createFighter(0, 1);
    defender.guarding = true;
    expect(getDefenseOutcome(attacker, defender)).toBe('block');
    expect(getDefenseOutcome(createFighter(-1, 1), defender)).toBe('hit');
    defender.guardMeter = 0;
    expect(getDefenseOutcome(attacker, defender)).toBe('hit');
  });

  it('resets combo state after the allowed input window and preserves the next chain', () => {
    const combo = createComboState();
    expect(registerComboInput(combo, 'punch', 1)).toBe(1);
    expect(registerComboInput(combo, 'kick', 1.5)).toBeGreaterThan(1);
    expect(registerComboInput(combo, 'special', 2.2)).toBe(1.5);
    expect(registerComboInput(combo, 'punch', 3.36)).toBe(1);
    expect(combo.sequence).toEqual(['punch']);
    expect(combo.chain).toBe(1);
  });
});


describe('guard facing edge cases and whiff recovery', () => {
  it('uses defender facing as the deterministic guard direction when fighters share the same x', () => {
    const attacker = createFighter(0, 1);
    const defender = createFighter(0, -1);
    defender.guarding = true;
    expect(canGuardAgainst(attacker, defender)).toBe(true);
    defender.facing = 1;
    expect(canGuardAgainst(attacker, defender)).toBe(true);
  });

  it('applies whiff recovery only to a valid missed attempt, not a successful hit', () => {
    const whiffingAttacker = createFighter(0, 1);
    const distantDefender = createFighter(5, -1);
    expect(applyAttack(whiffingAttacker, distantDefender, 'kick')).toBe(false);
    expect(whiffingAttacker.cooldown).toBeCloseTo(getWhiffRecovery('kick'));
    expect(distantDefender.health).toBe(MAX_HEALTH);

    const hittingAttacker = createFighter(0, 1);
    const nearbyDefender = createFighter(1, -1);
    expect(applyAttack(hittingAttacker, nearbyDefender, 'kick')).toBe(true);
    expect(hittingAttacker.cooldown).toBeCloseTo(
      ATTACKS.kick.startup + ATTACKS.kick.active + ATTACKS.kick.recovery
    );
    expect(nearbyDefender.health).toBeLessThan(MAX_HEALTH);
  });

  it('keeps guarding in the defense-resolution path rather than rejecting a valid hit check', () => {
    const attacker = createFighter(1, -1);
    const defender = createFighter(0, 1);
    defender.guarding = true;
    expect(canHit(attacker, defender, 'punch')).toBe(true);
    expect(applyAttack(attacker, defender, 'punch')).toBe(true);
    expect(defender.health).toBeLessThan(MAX_HEALTH);
    expect(defender.health).toBeGreaterThan(90);
  });
});

describe('character combat profiles — deterministic Step 2 contracts', () => {
  it('gives each fighter an explicitly tuned basic move set', () => {
    const ids = ['giovanni', 'big-antonio', 'albi-sani'] as const;
    for (const id of ids) {
      expect(ROSTER[id].attacks.punch).toBeDefined();
      expect(ROSTER[id].attacks.kick).toBeDefined();
      expect(ROSTER[id].attacks.special).toBeDefined();
    }
    expect(ROSTER.giovanni.attacks.punch!.startup).toBeGreaterThan(ROSTER['albi-sani'].attacks.punch!.startup);
    expect(ROSTER['big-antonio'].attacks.punch!.damage).toBeGreaterThan(ROSTER.giovanni.attacks.punch!.damage);
    expect(ROSTER['big-antonio'].attacks.special!.recovery).toBeGreaterThan(ROSTER['albi-sani'].attacks.special!.recovery);
    expect(ROSTER['albi-sani'].attacks.kick!.range).toBeGreaterThan(ROSTER.giovanni.attacks.kick!.range);
  });

  it('uses the deterministic phase contract with each character profile', () => {
    const giovanni = ROSTER.giovanni.attacks.punch!;
    const antonio = ROSTER['big-antonio'].attacks.punch!;
    const albi = ROSTER['albi-sani'].attacks.punch!;
    expect(getAttackPhase(albi, 0.05)).toBe('active');
    expect(getAttackPhase(giovanni, 0.05)).toBe('startup');
    expect(getAttackPhase(antonio, 0.05)).toBe('startup');
    expect(getAttackPhase(antonio, 0.5)).toBe('recovery');
  });

  it('feeds each character profile into deterministic collision and reach rules', () => {
    const attacker = createFighter(0, 1);
    const defender = createFighter(2.4, -1);
    const giovanni = getAttackCollision(attacker, defender, 'kick', ROSTER.giovanni.attacks);
    const antonio = getAttackCollision(attacker, defender, 'kick', ROSTER['big-antonio'].attacks);
    const albi = getAttackCollision(attacker, defender, 'kick', ROSTER['albi-sani'].attacks);
    expect(giovanni.withinRange).toBe(false);
    expect(antonio.withinRange).toBe(true);
    expect(albi.withinRange).toBe(true);
    expect(giovanni.verticalOverlap).toBe(true);
  });

  it('keeps signature attacks character-specific and valid for phase evaluation', () => {
    expect(ROSTER.giovanni.attacks.chef_grab).toBeDefined();
    expect(ROSTER['big-antonio'].attacks.belly_burst).toBeDefined();
    expect(ROSTER['albi-sani'].attacks.grandpa_push).toBeDefined();
    for (const fighter of Object.values(ROSTER)) {
      for (const profile of Object.values(fighter.attacks)) {
        expect(profile).toBeDefined();
        expect(getAttackPhase(profile!, 0)).toBe('startup');
        expect(profile!.damage).toBeGreaterThan(0);
        expect(profile!.range).toBeGreaterThan(0);
      }
    }
  });
});
