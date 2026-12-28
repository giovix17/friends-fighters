/**
 * Albi-Sani's drawings stand on a painted grey strip that reads as a thin white line on the dark
 * floors. It is erased from the loaded pixels, so the artwork on disk stays untouched. No DOM, no Three.js.
 */
export function erasePaintedShadow(data: Uint8ClampedArray, width: number, height: number, band: number): void {
  const alpha = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : data[(y * width + x) * 4 + 3]);
  let bottom = height - 1;
  const emptyRow = (y: number) => { for (let x = 0; x < width; x++) if (alpha(x, y) > 40) return false; return true; };
  while (bottom > 0 && emptyRow(bottom)) bottom--;
  const top = Math.max(0, bottom - band + 1);
  /** Neutral mid grey, or the faint fringe around it. The black outline and the white shoes are neither. */
  const shadow = (x: number, y: number) => {
    const o = (y * width + x) * 4;
    const [r, g, b, a] = [data[o], data[o + 1], data[o + 2], data[o + 3]];
    if (a <= 40) return a > 0;
    const low = Math.min(r, g, b), high = Math.max(r, g, b);
    return high - low <= 28 && low >= 45 && high <= 215;
  };
  const queue: number[] = [];
  const seen = new Uint8Array(width * height);
  const visit = (x: number, y: number) => {
    if (x < 0 || x >= width || y < top || y >= height || seen[y * width + x] || !shadow(x, y)) return;
    seen[y * width + x] = 1;
    queue.push(x, y);
  };
  // Start where the grey touches empty space and spread inwards: whatever the outline encloses stays.
  for (let y = top; y < height; y++) for (let x = 0; x < width; x++) {
    if (!alpha(x - 1, y) || !alpha(x + 1, y) || !alpha(x, y - 1) || !alpha(x, y + 1)) visit(x, y);
  }
  while (queue.length) {
    const y = queue.pop()!, x = queue.pop()!;
    visit(x - 1, y); visit(x + 1, y); visit(x, y - 1); visit(x, y + 1);
  }
  for (let i = 0; i < seen.length; i++) if (seen[i]) data[i * 4 + 3] = 0;
}
