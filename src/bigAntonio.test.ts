import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getSpriteAssetCandidates, SPRITE_POSES } from './characterLoader';
import { getAttackProfile } from './combat';
import { getFighter, getPortraitPath } from './roster';
import { holdsPose, keepsArtOrientation, usesSpecialPose } from './signatureMoves';

const dir = resolve(process.cwd(), 'public/assets/sprites/big-antonio');
const authored = SPRITE_POSES.filter((pose) => pose !== 'run');

describe('Big Antonio authored sprites', () => {
  it('ships eight lossless WebP poses with alpha on one shared canvas', () => {
    const manifest = JSON.parse(readFileSync(resolve(dir, 'manifest.json'), 'utf8'));
    expect(Object.keys(manifest.poses).sort()).toEqual([...authored].sort());
    for (const pose of authored) {
      const bytes = readFileSync(resolve(dir, `${pose}.webp`));
      expect(bytes.toString('ascii', 12, 16), pose).toBe('VP8L');
      const header = bytes.readUInt32LE(21);
      expect([(header & 0x3fff) + 1, ((header >>> 14) & 0x3fff) + 1], pose).toEqual(manifest.canvas);
      expect((header >>> 28) & 1, pose).toBe(1);
    }
  });

  it('keeps the original vector files as a fallback', () => {
    for (const pose of authored) expect(existsSync(resolve(dir, `${pose}.svg`)), pose).toBe(true);
  });

  it('never mirrors the lettered victory flag', () => {
    expect(keepsArtOrientation('big-antonio', 'victory')).toBe(true);
    expect(keepsArtOrientation('big-antonio', 'idle')).toBe(false);
    expect(keepsArtOrientation('giovanni', 'victory')).toBe(false);
  });

  it('loads the WebP first and walks when asked to run', () => {
    expect(getSpriteAssetCandidates('big-antonio', 'kick', 'classico')[0]).toBe('/assets/sprites/big-antonio/kick.webp');
    expect(getSpriteAssetCandidates('big-antonio', 'run', 'classico')[0]).toBe('/assets/sprites/big-antonio/walk.webp');
    expect(getPortraitPath('big-antonio')).toBe('/assets/sprites/big-antonio/idle.webp');
    expect(getPortraitPath('giovanni')).toBe('/assets/sprites/giovanni/idle-portrait.webp');
  });
});

describe("O' Schiaffo Napoletano", () => {
  it('is Big Antonio\'s super, with the existing timing, reach and damage', () => {
    const antonio = getFighter('big-antonio');
    expect(antonio.superName).toBe('O’ Schiaffo Napoletano');
    expect(antonio.moves).toContain('O’ Schiaffo Napoletano');
    expect(getAttackProfile('special', antonio.attacks)).toEqual({ damage: 29, range: 2.45, height: 1.3, startup: 0.36, active: 0.24, recovery: 1.62, knockback: 4.8 });
  });

  it('shows the slap pose only once the hit resolves', () => {
    expect(usesSpecialPose('special')).toBe(true);
    expect(holdsPose('big-antonio', 'special', 'special')).toBe(true);
    expect(holdsPose('big-antonio', 'special', null)).toBe(false);
    expect(holdsPose('big-antonio', 'punch', 'punch')).toBe(false);
    expect(holdsPose('giovanni', 'special', 'special')).toBe(false);
  });
});
