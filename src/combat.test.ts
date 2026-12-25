import { describe, expect, it } from 'vitest';
import { applyAttack, canHit, createFighter, jumpFighter, moveFighter, tickFighter } from './combat';

describe('combat rules', () => {
  it('creates fighters with full health and opposing positions', () => {
    expect(createFighter(-3, 1)).toMatchObject({ health: 100, x: -3, facing: 1, grounded: true });
  });
  it('only hits within range and while facing the opponent', () => {
    const a = createFighter(0, 1);
    const b = createFighter(1, -1);
    expect(canHit(a, b, 'punch')).toBe(true);
    b.x = 3;
    expect(canHit(a, b, 'punch')).toBe(false);
    b.x = 1;
    a.facing = -1;
    expect(canHit(a, b, 'punch')).toBe(false);
  });
  it('applies damage and enforces attack cooldown', () => {
    const a = createFighter(0, 1);
    const b = createFighter(1, -1);
    expect(applyAttack(a, b, 'kick')).toBe(true);
    expect(b.health).toBe(87);
    expect(applyAttack(a, b, 'punch')).toBe(false);
  });
  it('never allows health to drop below zero', () => {
    const a = createFighter(0, 1);
    const b = createFighter(1, -1);
    for (let i = 0; i < 5; i++) { a.cooldown = 0; applyAttack(a, b, 'special'); }
    expect(b.health).toBe(0);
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