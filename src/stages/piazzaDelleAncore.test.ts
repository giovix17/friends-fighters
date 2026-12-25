import { describe, expect, it } from 'vitest';
import { buildPiazzaDelleAncoreStage } from './piazzaDelleAncore';

describe('Piazza delle Ancore stage builder', () => {
  it('builds a named scene with playable bounds and animated environment', () => {
    const stage = buildPiazzaDelleAncoreStage();
    expect(stage.group.name).toBe('arena-stage-piazza-delle-ancore');
    expect(stage.bounds).toEqual({ minX: -5.4, maxX: 5.4, minZ: -2.2, maxZ: 2.2 });
    expect(stage.group.children.length).toBeGreaterThan(35);
    expect(() => stage.animate(1.25)).not.toThrow();
    stage.smokeTexture.dispose();
    stage.group.traverse((object) => {
      if (object instanceof Object && 'geometry' in object && object.geometry instanceof Object && 'dispose' in object.geometry) object.geometry.dispose();
      if (object instanceof Object && 'material' in object) {
        const value = object.material;
        if (Array.isArray(value)) value.forEach((material) => material.dispose());
        else if (value && 'dispose' in value) value.dispose();
      }
    });
  });
});
