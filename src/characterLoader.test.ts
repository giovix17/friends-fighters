import { describe, expect, it } from 'vitest';
import { getSpriteAssetCandidates, SPRITE_POSES, type CharacterId } from './characterLoader';

describe('2.5D fighter sprite pipeline', () => {
  it('defines the complete arcade pose set for both fighters', () => {
    expect(SPRITE_POSES).toEqual(['idle', 'walk', 'run', 'punch', 'kick', 'special', 'hit', 'knockdown', 'victory']);
  });

  it.each(['giovanni', 'big-antonio'] as CharacterId[])('%s resolves costume-specific and shared sprite textures', (id) => {
    const paths = getSpriteAssetCandidates(id, 'special', id === 'giovanni' ? 'chef' : 'classico');
    expect(paths[0]).toBe(`/assets/sprites/${id}/${id === 'giovanni' ? 'chef' : 'classico'}/special.svg`);
    expect(paths[1]).toBe(`/assets/sprites/${id}/${id === 'giovanni' ? 'chef' : 'classico'}/special.png`);
    expect(paths[2]).toBe(`/assets/sprites/${id}/special.svg`);
    expect(paths[3]).toBe(`/assets/sprites/${id}/special.png`);
    expect(paths.every((path) => !path.endsWith('.glb'))).toBe(true);
  });

  it('prioritizes the nine authored WebP poses for Albi-Sani', () => {
    for (const pose of SPRITE_POSES) {
      expect(getSpriteAssetCandidates('albi-sani', pose, 'classico')[0])
        .toBe(`/assets/sprites/albi-sani/${pose}.webp`);
    }
  });

  it('provides nine pose textures for every fighter', () => {
    for (const id of ['giovanni', 'big-antonio', 'albi-sani'] as CharacterId[]) {
      for (const pose of SPRITE_POSES) {
        expect(getSpriteAssetCandidates(id, pose, 'classico').length).toBeGreaterThanOrEqual(4);
      }
    }
  });
});
