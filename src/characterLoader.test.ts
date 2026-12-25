import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
      expect(getSpriteAssetCandidates('albi-sani', pose, 'classico')[0]).toBe(`/assets/sprites/albi-sani/${pose}.webp`);
    }
  });

  it('ships all nine valid-size Albi-Sani WebP assets and a matching manifest', () => {
    const root = resolve(process.cwd(), 'public/assets/sprites/albi-sani');
    const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.json'), 'utf8')) as { poses: Record<string, { file: string; width: number; height: number }> };
    for (const pose of SPRITE_POSES) {
      const file = resolve(root, `${pose}.webp`);
      expect(existsSync(file), `missing ${pose}.webp`).toBe(true);
      const bytes = readFileSync(file);
      expect(bytes.subarray(0, 4).toString()).toBe('RIFF');
      expect(bytes.subarray(8, 12).toString()).toBe('WEBP');
      expect(manifest.poses[pose]).toMatchObject({ file: `${pose}.webp`, width: 512, height: 512 });
    }
  });

  it('provides nine pose texture candidates for every fighter', () => {
    for (const id of ['giovanni', 'big-antonio', 'albi-sani'] as CharacterId[]) {
      for (const pose of SPRITE_POSES) expect(getSpriteAssetCandidates(id, pose, 'classico').length).toBeGreaterThanOrEqual(4);
    }
  });
});
