import { describe, expect, it } from 'vitest';
import { buildPiazzaDelleAncoreStage } from './piazzaDelleAncore';

describe('Piazza delle Ancore backdrop composition', () => {
  it('keeps the illustrated background at a 2:1 aspect ratio behind the horizontal sea and arena floor', () => {
    const stage = buildPiazzaDelleAncoreStage();
    const backdrop = stage.group.getObjectByName('piazza-delle-ancore-illustrated-background') as import('three').Mesh;
    expect(backdrop).toBeDefined();
    const geometry = backdrop.geometry as import('three').PlaneGeometry;
    expect(geometry.parameters.width / geometry.parameters.height).toBe(2);
    expect(backdrop.position.z).toBeLessThan(-10);
    const sea = stage.group.children.find((child) => child instanceof (Object.getPrototypeOf(backdrop).constructor as typeof import('three').Mesh) && child !== backdrop && child.position.z < -8);
    expect(sea).toBeDefined();
    expect(Math.abs(sea!.rotation.x)).toBeCloseTo(Math.PI / 2);
    expect(sea!.position.y).toBeLessThan(0);
    stage.smokeTexture.dispose();
    stage.group.traverse((object) => { if (object instanceof (Object.getPrototypeOf(backdrop).constructor as typeof import('three').Mesh)) { object.geometry.dispose(); const material = object.material as import('three').Material; material.dispose(); } });
  });
});
