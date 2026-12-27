import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { frameFighters } from './cameraFraming';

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
