import { describe, expect, it } from 'vitest';
import { getCharacterFacingScale, isMirrored } from './spriteOrientation';

describe('character facing', () => {
  it('faces the opponent after P1 and CPU swap horizontal sides', () => {
    const p1X = -2;
    const cpuX = 2;
    const p1Facing = cpuX >= p1X ? 1 : -1;
    const cpuFacing = p1X >= cpuX ? 1 : -1;
    expect(p1Facing).toBe(1);
    expect(cpuFacing).toBe(-1);
    expect(getCharacterFacingScale('giovanni', p1Facing)).toBe(1);
    // Albi-Sani is on the right and must visibly face left toward Giovanni.
    expect(getCharacterFacingScale('albi-sani', cpuFacing)).toBe(-1);
  });
  it('reverses sprite scale when relative positions swap', () => {
    expect(getCharacterFacingScale('albi-sani', 1)).toBe(1);
    expect(getCharacterFacingScale('albi-sani', -1)).toBe(-1);
    expect(getCharacterFacingScale('giovanni', 1)).toBe(1);
    expect(getCharacterFacingScale('giovanni', -1)).toBe(-1);
  });
});

describe('sprite mirroring', () => {
  it('mirrors the right-facing artwork only when looking left', () => {
    expect([isMirrored(1), isMirrored(-1)]).toEqual([false, true]);
  });
});
