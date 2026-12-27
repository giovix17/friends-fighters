import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { fighterDepth, frameFighters, lyingMargin } from './cameraFraming';

/** Projects both fighters' outer edges with a real camera, as the game positions it. */
function edges(playerX: number, cpuX: number, aspect: number) {
  const frame = frameFighters({ playerX, cpuX, aspect, baseFov: 36 });
  const camera = new PerspectiveCamera(frame.fov, aspect, 0.1, 100);
  camera.position.set(frame.x, frame.y, frame.distance);
  camera.lookAt(frame.lookX, 1.48, 0);
  camera.updateMatrixWorld();
  return [Math.min(playerX, cpuX) - 0.8, Math.max(playerX, cpuX) + 0.8].map((x) => new Vector3(x, 1.5, 0).project(camera).x);
}

describe('camera framing', () => {
  it('keeps the classic shot on a wide screen at normal range', () => {
    const frame = frameFighters({ playerX: -3, cpuX: 3, aspect: 1.75, baseFov: 36 });
    expect(frame.distance).toBeCloseTo(10.8);
    expect(frame.fov).toBe(36);
    expect(frame.y).toBeCloseTo(4.2);
  });

  it('keeps both fighters on screen on phones and desktops, at any distance', () => {
    for (const aspect of [0.55, 0.75, 1, 1.75, 2.4]) {
      for (const [a, b] of [[-3, 3], [-5.4, 5.4], [3.4, 5.4], [-5.4, -4.4]]) {
        const [left, right] = edges(a, b, aspect);
        expect(left, `${aspect} ${a} ${b}`).toBeGreaterThanOrEqual(-1);
        expect(right, `${aspect} ${a} ${b}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('survives a zero or invalid aspect', () => {
    expect(Number.isFinite(frameFighters({ playerX: -3, cpuX: 3, aspect: 0, baseFov: 36 }).distance)).toBe(true);
  });
});

describe('a knocked out fighter against the wall', () => {
  /** Screen x of both ends of the lying drawing, the player standing at its depth of 0.45. */
  function lyingEdges(x: number, other: number, aspect: number, half: number, margin: number | undefined) {
    const frame = frameFighters({ playerX: x, cpuX: other, aspect, baseFov: 36, playerMargin: margin });
    const camera = new PerspectiveCamera(frame.fov, aspect, 0.1, 100);
    camera.position.set(frame.x, frame.y, frame.distance);
    camera.lookAt(frame.lookX, 1.48, 0);
    camera.updateMatrixWorld();
    return [x - half, x + half].map((edge) => new Vector3(edge, 0.3, 0.45).project(camera).x);
  }

  // Half widths measured on the knockdown drawings at the size the game draws them.
  it.each([['big-antonio', 1.6], ['pasquale', 1.6], ['albi-sani', 1.4]] as const)('keeps %s whole on every screen', (id, half) => {
    for (const aspect of [0.55, 0.75, 1, 1.4, 1.75, 2.4]) {
      for (const [x, other] of [[-5.4, -4.4], [-5.4, 2], [5.4, 4.4], [5.4, -2]]) {
        for (const edge of lyingEdges(x, other, aspect, half, lyingMargin(id))) {
          expect(Math.abs(edge), `${aspect} ${x} ${other}`).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('does not change the shot for standing fighters or slimmer knockdowns', () => {
    const plain = frameFighters({ playerX: -5.4, cpuX: 1, aspect: 0.6, baseFov: 36 });
    expect(frameFighters({ playerX: -5.4, cpuX: 1, aspect: 0.6, baseFov: 36, playerMargin: lyingMargin('enzo') })).toEqual(plain);
  });
});

describe('cinematic zoom', () => {
  it('never crops a fighter: it only uses the room that is left', () => {
    for (const aspect of [0.75, 1.4, 1.75, 2.4]) {
      for (const [a, b] of [[-5.4, 3], [-5.4, 5.4], [-1, 1]]) {
        const frame = frameFighters({ playerX: a, cpuX: b, aspect, baseFov: 36, zoom: 4 });
        const camera = new PerspectiveCamera(frame.fov, aspect, 0.1, 100);
        camera.position.set(frame.x, frame.y, frame.distance);
        camera.lookAt(frame.lookX, 1.48, 0);
        camera.updateMatrixWorld();
        for (const x of [a - 0.8, b + 0.8]) expect(Math.abs(new Vector3(x, 1.5, 0).project(camera).x), `${aspect} ${a} ${b}`).toBeLessThanOrEqual(1);
      }
    }
  });
  it('still zooms in when the fighters are close', () => {
    expect(frameFighters({ playerX: -1, cpuX: 1, aspect: 1.75, baseFov: 36, zoom: 4 }).fov).toBe(32);
    expect(frameFighters({ playerX: -1, cpuX: 1, aspect: 0.55, baseFov: 36, zoom: 4 }).fov).toBe(48);
  });
});

describe('both fighters stand on the same line', () => {
  it('sits them at one depth, player just in front so the drawing order is stable', () => {
    expect(Math.abs(fighterDepth(0) - fighterDepth(1))).toBeLessThan(0.005);
    expect(fighterDepth(0)).toBeGreaterThan(fighterDepth(1));
  });
});
