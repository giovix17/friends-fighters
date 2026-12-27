import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getSpriteAssetCandidates, SPRITE_POSES } from './characterLoader';
import { ROSTER, getHeadPath, getPortraitPath } from './roster';
import { holdsPose, keepsArtOrientation } from './signatureMoves';
import { getArtworkFacingMultiplier } from './spriteOrientation';

const dir = 'public/assets/sprites/pasquale';
/** Canvas size and alpha flag from a lossless WebP header. */
function header(path: string) {
  const data = readFileSync(path);
  const bits = data.readUInt32LE(21);
  return { type: data.toString('ascii', 12, 16), width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1, alpha: (bits >> 28) & 1 };
}

describe('Pasquale', () => {
  it('has the eight authored poses on one transparent canvas', () => {
    for (const pose of SPRITE_POSES.filter((p) => p !== 'run')) {
      expect(header(`${dir}/${pose}.webp`), pose).toEqual({ type: 'VP8L', width: 514, height: 374, alpha: 1 });
    }
  });
  it('loads its own WebP first and walks when asked to run', () => {
    for (const pose of SPRITE_POSES) {
      const [first] = getSpriteAssetCandidates('pasquale', pose, 'classico');
      expect(existsSync('public' + first), first).toBe(true);
    }
    expect(getSpriteAssetCandidates('pasquale', 'run', 'classico')[0]).toBe('/assets/sprites/pasquale/walk.webp');
  });
  it('has portraits, faces right like the rest and keeps the embroidery readable in victory', () => {
    for (const path of [getPortraitPath('pasquale'), getHeadPath('pasquale')]) expect(existsSync('public' + path), path).toBe(true);
    expect(getArtworkFacingMultiplier('pasquale')).toBe(1);
    expect(keepsArtOrientation('pasquale', 'victory')).toBe(true);
    expect(keepsArtOrientation('pasquale', 'punch')).toBe(false);
  });
  it('shows Taglio d’Autore when it connects, with Giovanni’s frame data', () => {
    expect(ROSTER.pasquale.superName).toBe('Taglio d’Autore');
    expect(holdsPose('pasquale', 'special', 'special')).toBe(true);
    expect(holdsPose('pasquale', 'special', null)).toBe(false);
    for (const kind of ['punch', 'kick', 'special'] as const) expect(ROSTER.pasquale.attacks[kind]).toEqual(ROSTER.giovanni.attacks[kind]);
  });
});

describe('Giovanni’s atlas', () => {
  it('shows a different drawing for each action', async () => {
    const { GIOVANNI_ATLAS_INDEX: cell } = await import('./characterLoader');
    expect([cell.idle, cell.punch, cell.kick, cell.special, cell.hit, cell.victory]).toEqual([0, 2, 5, 4, 7, 1]);
  });
});
