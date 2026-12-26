import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('arcade presentation assets and framing', () => {
  it('ships both stage preview paths referenced by the stage selector', () => {
    expect(existsSync(resolve(process.cwd(), 'public/assets/stages/la-cucina/preview.svg'))).toBe(true);
    expect(existsSync(resolve(process.cwd(), 'public/assets/stages/piazza-delle-ancore/piazza-delle-ancore-bg.webp'))).toBe(true);
  });

  it('keeps 16:9 stage previews and 3:4 fighter cards', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/style.css'), 'utf8');
    expect(css).toContain('.stage-grid .arcade-choice{aspect-ratio:16/9');
    expect(css).toContain('.arcade-choice{aspect-ratio:3/4');
  });

  it('widens Piazza framing without moving the fixed backdrop', () => {
    const main = readFileSync(resolve(process.cwd(), 'src/main.ts'), 'utf8');
    const stage = readFileSync(resolve(process.cwd(), 'src/stages/piazzaDelleAncore.ts'), 'utf8');
    expect(main).toContain("selection.stage==='piazza-delle-ancore'?43:36");
    expect(stage).toContain('backdrop.position.set(0,4.5,-17)');
  });

  it('synchronizes both rendered fighters with their combat facing', () => {
    const main = readFileSync(resolve(process.cwd(), 'src/main.ts'), 'utf8');
    expect(main).toContain('player.facing = cpu.x >= player.x ? 1 : -1');
    expect(main).toContain('cpu.facing = player.x >= cpu.x ? 1 : -1');
    expect(main).toContain('playerVisual.root.scale.x = getRootFacingScale(player.facing)');
    expect(main).toContain('cpuVisual.root.scale.x = getRootFacingScale(cpu.facing)');
  });
});
