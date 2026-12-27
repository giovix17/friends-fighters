import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getSpriteAssetCandidates, SPRITE_POSES, type CharacterId } from './characterLoader';
import { getArtworkFacingMultiplier, getRootFacingScale, getCharacterFacingScale } from './spriteOrientation';

describe('2.5D fighter sprite pipeline', () => {
  it('defines the complete arcade pose set for both fighters', () => {
    expect(SPRITE_POSES).toEqual(['idle', 'walk', 'run', 'punch', 'kick', 'special', 'hit', 'knockdown', 'victory']);
  });

  it.each(['giovanni', 'big-antonio'] as CharacterId[])('%s resolves costume-specific and shared sprite textures', (id) => {
    const all = getSpriteAssetCandidates(id, 'special', id === 'giovanni' ? 'chef' : 'classico');
    // Big Antonio has authored WebP art, tried before the vector fallbacks.
    if (id === 'big-antonio') expect(all[0]).toBe('/assets/sprites/big-antonio/special.webp');
    const paths = id === 'big-antonio' ? all.slice(1) : all;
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
      expect(manifest.poses[pose]).toMatchObject({ file: `${pose}.webp`, width: 512, height: 512, alpha: true });
      // VP8L alpha_is_used is bit 28 of the 32-bit lossless image header.
      expect(bytes.subarray(12, 16).toString()).toBe('VP8L');
      expect((bytes.readUInt32LE(21) >>> 28) & 1, `${pose}.webp must encode an alpha channel`).toBe(1);
    }
  });

  it('provides nine pose texture candidates for every fighter', () => {
    for (const id of ['giovanni', 'big-antonio', 'albi-sani'] as CharacterId[]) {
      for (const pose of SPRITE_POSES) expect(getSpriteAssetCandidates(id, pose, 'classico').length).toBeGreaterThanOrEqual(4);
    }
  });
});


describe('Piazza delle Ancore stage artwork', () => {
  it('loads the real WebP into the in-game backdrop and retains a procedural fallback', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/stages/piazzaDelleAncore.ts'), 'utf8');
    expect(source).toContain("/assets/stages/piazza-delle-ancore/piazza-delle-ancore-bg.webp");
    expect(source).toContain('const image=new Image()');
    expect(source).toContain('image.src=backgroundPath');
    expect(source).toContain('image.onload=()=>');
    expect(source).toContain('image.onerror=()=>');
    expect(source).toContain('backdropMaterial.map=texture');
    expect(source).toContain('resolve(true)');
    expect(source).toContain('resolve(false)');
    expect(source).toContain("backdrop.position.set(0,4.5,-17)");
    expect(source).toContain("new THREE.PlaneGeometry(76,38)");
    expect(source).toContain("photoModeHide.forEach((object)=>{object.visible=false;})");
    expect(source).toContain("sea.visible=false; shoreline.visible=true;");
    expect(source).toContain("piazza-animated-shoreline");
    expect(source).toContain("shoreline.position.y=.018+Math.sin(t*1.8)*.008");
  });
});

describe('fighter sprite orientation', () => {
  it('decodes Albi-Sani WebP pixels with a single vertical flip and keeps sprite height positive', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/characterLoader.ts'), 'utf8');
    expect(source).toContain('texture.flipY = false');
    expect(source).toContain('texture.wrapT = THREE.RepeatWrapping');
    expect(source).toContain('texture.repeat.y = -1');
    expect(source).toContain('texture.offset.y = 1');
    expect(source).not.toContain("imageOrientation: id === 'albi-sani' ? 'flipY' : 'none'");
    expect(source).toContain('sprite.scale.set(frame.width * mirror, frame.height, 1)');
    expect(source).toContain('const mirror = getArtworkFacingMultiplier(id)');
    expect(source).not.toContain('sprite.scale.y = -');
  });

  it('counter-flips Albi-Sani artwork while preserving the shared root-facing convention', () => {
    expect(getArtworkFacingMultiplier('albi-sani')).toBe(-1);
    expect(getArtworkFacingMultiplier('giovanni')).toBe(1);
    expect(getArtworkFacingMultiplier('big-antonio')).toBe(1);
    expect(getRootFacingScale(1)).toBe(1);
    expect(getRootFacingScale(-1)).toBe(-1);
    for (const id of ['giovanni', 'big-antonio', 'albi-sani'] as CharacterId[]) {
      expect(getCharacterFacingScale(id, 1)).toBe(1);
      expect(getCharacterFacingScale(id, -1)).toBe(-1);
    }
  });
});
