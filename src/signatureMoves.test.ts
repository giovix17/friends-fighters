import { describe, expect, it } from 'vitest';
import { keepsCurrentPose } from './signatureMoves';

describe('a pose thrown while moving', () => {
  it.each(['punch', 'kick', 'special', 'drill', 'pizza', 'hit'] as const)('keeps the %s drawing while walking, running or standing still', (pose) => {
    for (const next of ['walk', 'run', 'idle'] as const) expect(keepsCurrentPose(pose, next, true, true)).toBe(true);
  });
  it('lets locomotion take over once the drawing has been seen', () => {
    expect(keepsCurrentPose('punch', 'run', false, true)).toBe(false);
  });
  it('never holds back a new blow, a hit, a knockdown or the victory', () => {
    for (const next of ['kick', 'hit', 'knockdown', 'victory'] as const) expect(keepsCurrentPose('punch', next, true, false)).toBe(false);
  });
  it('still lets a move that is drawn running, like the rolling charge, replace a blow', () => {
    expect(keepsCurrentPose('punch', 'run', true, false)).toBe(false);
  });
  it('changes freely between walking and running', () => {
    expect(keepsCurrentPose('walk', 'run', true, true)).toBe(false);
  });
});
