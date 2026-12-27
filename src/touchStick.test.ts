import { describe, expect, it } from 'vitest';
import { stickKeys } from './touchStick';

describe('touch stick', () => {
  it('rests in a dead zone', () => expect(stickKeys(10, -20, 60)).toEqual([]));
  it('walks, jumps and guards, diagonals included', () => {
    expect(stickKeys(-60, 0, 60)).toEqual(['KeyA']);
    expect(stickKeys(45, -45, 60)).toEqual(['KeyD', 'KeyW']);
    expect(stickKeys(0, 60, 60)).toEqual(['KeyS']);
  });
});
