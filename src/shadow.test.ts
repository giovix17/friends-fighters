import { describe, expect, it } from 'vitest';
import { ROSTER, type CharacterId } from './roster';
import { floorShadow } from './spriteFrame';

const IDS = Object.keys(ROSTER) as CharacterId[];
const standing = { height: 0, lying: false };

describe('floor shadows', () => {
  it('are as wide as the body that casts them', () => {
    const radius = (id: CharacterId) => floorShadow(id, standing).radius;
    expect(radius('big-antonio')).toBeGreaterThan(radius('enzo'));
    expect(radius('christian')).toBeGreaterThan(radius('giovanni'));
    for (const id of IDS) expect(radius(id), id).toBeCloseTo(ROSTER[id].body * 0.72, 5);
  });
  it('are not doubled under Albi-Sani, whose drawings carry their own, until he leaves the floor', () => {
    expect(floorShadow('albi-sani', standing).opacity).toBe(0);
    expect(floorShadow('albi-sani', { height: 1, lying: false }).opacity).toBeGreaterThan(0);
    for (const id of IDS.filter((i) => i !== 'albi-sani')) expect(floorShadow(id, standing).opacity, id).toBeGreaterThan(0);
  });
  it('shrink and fade in the air, and stretch under a fighter lying down', () => {
    const high = floorShadow('enzo', { height: 1.3, lying: false }), low = floorShadow('enzo', standing);
    expect(high.radius).toBeLessThan(low.radius);
    expect(high.opacity).toBeLessThan(low.opacity);
    expect(floorShadow('enzo', { height: 0, lying: true }).radius).toBeGreaterThan(low.radius);
  });
});
