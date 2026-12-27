import { expect, test } from '@playwright/test';
import { getCharacterPoses, getSpriteAssetCandidates, GIOVANNI_ATLAS_INDEX } from '../src/characterLoader';
import { ROSTER, type CharacterId } from '../src/roster';
import { spriteFrame } from '../src/spriteFrame';

// The floor line is checked against the real pixels: only a browser can decode them here.
for (const id of Object.keys(ROSTER) as CharacterId[]) {
  test(`feet of ${id} touch the floor in every pose`, async ({ page }) => {
    await page.goto('/');
    const drawings = getCharacterPoses(id).map((pose) => id === 'giovanni'
      ? { pose, url: '/assets/sprites/giovanni/atlas.webp', cell: GIOVANNI_ATLAS_INDEX[pose as keyof typeof GIOVANNI_ATLAS_INDEX] }
      : { pose, url: getSpriteAssetCandidates(id, pose, 'classico')[0], cell: null });
    const measured = await page.evaluate(async (list) => Promise.all(list.map(async ({ pose, url, cell }) => {
      const bitmap = await createImageBitmap(await (await fetch(url)).blob());
      const width = cell === null ? bitmap.width : bitmap.width / 4;
      const height = cell === null ? bitmap.height : bitmap.height / 2;
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d')!;
      context.drawImage(bitmap, cell === null ? 0 : (cell % 4) * width, cell === null ? 0 : Math.floor(cell / 4) * height, width, height, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      let lowest = 0;
      for (let y = height - 1; y >= 0 && !lowest; y--) for (let x = 0; x < width; x++) if (pixels[(y * width + x) * 4 + 3] > 96) { lowest = y; break; }
      return { pose, width, height, gap: height - 1 - lowest };
    })), drawings);
    const off = measured.map(({ pose, width, height, gap }) => {
      const frame = spriteFrame(id, pose, width / height);
      return { pose, offset: +((gap / height - frame.foot) * frame.height).toFixed(3) };
    }).filter(({ offset }) => Math.abs(offset) > 0.02);
    expect(off).toEqual([]);
  });
}
