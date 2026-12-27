import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getCharacterPoses, getSpriteAssetCandidates } from './characterLoader';
import { ROSTER, type CharacterId } from './roster';
import { METRE, spriteFrame } from './spriteFrame';

const IDS = Object.keys(ROSTER) as CharacterId[];
/** Canvas size from the WebP header (lossless, extended or lossy). */
function size(path: string): [number, number] {
  const d = readFileSync('public' + path);
  const type = d.toString('ascii', 12, 16);
  if (type === 'VP8L') { const b = d.readUInt32LE(21); return [(b & 0x3fff) + 1, ((b >>> 14) & 0x3fff) + 1]; }
  if (type === 'VP8X') return [(d.readUIntLE(24, 3)) + 1, d.readUIntLE(27, 3) + 1];
  return [d.readUInt16LE(26) & 0x3fff, d.readUInt16LE(28) & 0x3fff];
}
const canvas = (id: CharacterId, pose: Parameters<typeof spriteFrame>[1]): [number, number] => {
  if (id === 'giovanni') { const [w, h] = size('/assets/sprites/giovanni/atlas.webp'); return [w / 4, h / 2]; }
  return size(getSpriteAssetCandidates(id, pose, 'classico')[0]);
};

describe('sprite proportions', () => {
  it.each(IDS)('draws every %s pose with the proportions of its own canvas', (id) => {
    for (const pose of getCharacterPoses(id)) {
      const [w, h] = canvas(id, pose);
      const frame = spriteFrame(id, pose, w / h);
      expect(frame.width / frame.height, `${id} ${pose}`).toBeCloseTo(w / h, 3);
    }
  });
});

describe('reference heights', () => {
  // Height in pixels of the standing drawing, shoes to top of the head.
  it.each([['giovanni', 452], ['albi-sani', 458]] as const)('stands %s at 1.75 m', (id, figure) => {
    const [w, h] = canvas(id, 'idle');
    expect(spriteFrame(id, 'idle', w / h).height * figure / h).toBeCloseTo(1.75 * METRE, 2);
  });
  it('leaves the other fighters as tall as before', () => {
    for (const [id, height] of [['enzo', 2.7 * 352 / 342], ['christian', 2.7 * 305 / 300], ['big-antonio', 2.8 * 397 / 350], ['pasquale', 3.12]] as const) {
      const [w, h] = canvas(id, 'idle');
      expect(spriteFrame(id, 'idle', w / h).height).toBeCloseTo(height, 3);
    }
  });
});
