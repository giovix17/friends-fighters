import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { getStage, STAGES } from '../stages';
import { applyScreenDrop, buildPaintedStage, fitBackdrop, PAINTED_STAGES, type BackdropFit } from './paintedStage';

/** Position on the painting (from left and top, 0-1) seen at a screen point. */
const seen = (fit: BackdropFit, x: number, yFromTop: number) => ({ x: x * fit.repeatX + fit.offsetX, y: 1 - ((1 - yFromTop) * fit.repeatY + fit.offsetY) });
const base = { imageAspect: 2.1, feet: 0.7, ground: 0.7, pan: 0 };

describe('painted backdrop framing', () => {
  it('keeps the pavement row under the feet on any screen', () => {
    for (const screenAspect of [0.55, 0.75, 1, 1.75, 2.4]) {
      for (const feet of [0.6, 0.7, 0.8]) {
        expect(seen(fitBackdrop({ ...base, screenAspect, feet }), 0.5, feet).y, `${screenAspect} ${feet}`).toBeCloseTo(0.7);
      }
    }
  });

  it('covers the whole screen on any display, even while panning', () => {
    for (const screenAspect of [0.55, 0.75, 1, 1.4, 1.75, 2.4]) {
      for (const pan of [-1, 0, 1]) {
        const fit = fitBackdrop({ ...base, screenAspect, pan });
        for (const [x, y] of [[0, 0], [1, 1]]) {
          const point = seen(fit, x, y);
          expect(point.x).toBeGreaterThanOrEqual(-1e-9);
          expect(point.x).toBeLessThanOrEqual(1 + 1e-9);
          expect(point.y).toBeGreaterThanOrEqual(-1e-9);
          expect(point.y).toBeLessThanOrEqual(1 + 1e-9);
        }
      }
    }
  });

  it('pans across the painting with the fight, reaching both edges', () => {
    expect(seen(fitBackdrop({ ...base, screenAspect: 0.75, pan: -1 }), 0, 0.5).x).toBeCloseTo(0);
    expect(seen(fitBackdrop({ ...base, screenAspect: 0.75, pan: 1 }), 1, 0.5).x).toBeCloseTo(1);
    expect(seen(fitBackdrop({ ...base, screenAspect: 0.75 }), 0.5, 0.5).x).toBeCloseTo(0.5);
  });

  it('stays finite with invalid input', () => {
    expect(Object.values(fitBackdrop({ ...base, screenAspect: 0, feet: Number.NaN, pan: Number.NaN })).every(Number.isFinite)).toBe(true);
  });
});

describe('DOP and Prenditempo arenas', () => {
  it.each(['dop', 'prenditempo'] as const)('%s is selectable, with a preview that is the arena itself', (id) => {
    const stage = getStage(id);
    expect(stage.available).toBe(true);
    expect(stage.preview).toBe(PAINTED_STAGES[id].image);
    expect(existsSync(resolve(process.cwd(), `public${stage.preview}`))).toBe(true);
  });

  it.each(['dop', 'prenditempo'] as const)('%s declares the real proportions of its painting', (id) => {
    const bytes = readFileSync(resolve(process.cwd(), `public${PAINTED_STAGES[id].image}`));
    expect(bytes.toString('ascii', 12, 16)).toBe('VP8 ');
    const width = bytes.readUInt16LE(26) & 0x3fff;
    const height = bytes.readUInt16LE(28) & 0x3fff;
    expect(PAINTED_STAGES[id].aspect).toBeCloseTo(width / height, 3);
  });

  it('gives every stage a unique id, a name and a preview', () => {
    for (const [key, stage] of Object.entries(STAGES)) {
      expect(stage.id).toBe(key);
      expect(stage.name && stage.subtitle && stage.preview).toBeTruthy();
    }
  });

  it('lowers the shot without stretching it, and can undo it', () => {
    const camera = new PerspectiveCamera(36, 1.75, 0.1, 100);
    camera.position.set(0, 4.2, 10.8);
    camera.lookAt(0, 1.48, 0);
    camera.updateMatrixWorld();
    const before = new Vector3(2, 0, 0.2).project(camera);
    applyScreenDrop(camera, 0.14);
    const after = new Vector3(2, 0, 0.2).project(camera);
    expect(camera.aspect).toBe(1.75);
    expect(after.x).toBeCloseTo(before.x);
    expect(before.y - after.y).toBeCloseTo(0.28); // 14% of the screen, in clip units
    applyScreenDrop(camera, undefined);
    expect(new Vector3(2, 0, 0.2).project(camera).y).toBeCloseTo(before.y);
  });

  it('builds, animates, frames and disposes without a DOM', async () => {
    const stage = buildPaintedStage(PAINTED_STAGES.dop);
    expect(stage.group.name).toBe('arena-stage-dop');
    expect(await stage.backgroundLoaded).toBe(false);
    const camera = new PerspectiveCamera(36, 1.75, 0.1, 100);
    camera.position.set(0, 4.2, 10.8);
    camera.lookAt(0, 1.48, 0);
    applyScreenDrop(camera, stage.screenDrop);
    stage.animate(2);
    stage.frame(camera, 0);
    expect(stage.backdrop.repeat.y).toBeGreaterThan(0.8);
    expect(stage.backdrop.repeat.y).toBeLessThanOrEqual(1);
    stage.dispose();
  });
});
