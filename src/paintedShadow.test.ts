import { describe, expect, it } from 'vitest';
import { erasePaintedShadow } from './paintedShadow';

/** A tiny drawing: white shoe inside a black outline, standing on a grey painted shadow. */
function drawing() {
  const art = [
    '..####..bbbb',
    '..#WW#..bbbb',
    '..#WW#......',
    'ss####ssssss',
    'ssssssssssss',
  ];
  const colors: Record<string, number[]> = { '.': [0, 0, 0, 0], '#': [8, 8, 8, 255], W: [235, 232, 230, 255], b: [70, 105, 145, 255], s: [125, 124, 122, 200] };
  const data = new Uint8ClampedArray(art.join('').split('').flatMap((c) => colors[c]));
  const alpha = (x: number, y: number) => data[(y * 12 + x) * 4 + 3];
  return { data, alpha };
}

describe('painted shadow removal', () => {
  it('erases the grey strip under the feet and nothing inside the outline', () => {
    const { data, alpha } = drawing();
    erasePaintedShadow(data, 12, 5, 3);
    for (let x = 0; x < 12; x++) expect(alpha(x, 4), `riga sotto, x=${x}`).toBe(0);
    expect(alpha(0, 3)).toBe(0);
    expect(alpha(8, 3)).toBe(0);
    expect([alpha(3, 1), alpha(3, 2), alpha(2, 3), alpha(5, 3)]).toEqual([255, 255, 255, 255]);
    expect(alpha(9, 0)).toBe(255);
  });

  it('leaves alone everything above the band at the bottom of the drawing', () => {
    const { data, alpha } = drawing();
    erasePaintedShadow(data, 12, 5, 1);
    expect(alpha(0, 3)).toBe(200);
    expect(alpha(0, 4)).toBe(0);
  });
});
