import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildPiazzaDelleAncoreStage } from './piazzaDelleAncore';

describe('Piazza delle Ancore stage builder', () => {
  it('builds a named scene with playable bounds and animated environment', () => {
    const stage = buildPiazzaDelleAncoreStage();
    expect(stage.group.name).toBe('arena-stage-piazza-delle-ancore');
    expect(stage.bounds).toEqual({ minX: -5.4, maxX: 5.4, minZ: -2.2, maxZ: 2.2 });
    expect(stage.group.children.length).toBeGreaterThan(35);
    expect(() => stage.animate(1.25)).not.toThrow();
    expect(stage.smokeTexture).toBeDefined();
    stage.smokeTexture.dispose();
  });

  it('keeps the illustrated background at a 2:1 aspect ratio and sea behind the arena floor', () => {
    const stage = buildPiazzaDelleAncoreStage();
    const backdrop = stage.group.getObjectByName('piazza-delle-ancore-illustrated-background') as THREE.Mesh;
    const sea = stage.group.getObjectByName('piazza-sea-plane') as THREE.Mesh;
    expect(backdrop).toBeDefined();
    expect(sea).toBeDefined();
    const geometry = backdrop.geometry as THREE.PlaneGeometry;
    expect(geometry.parameters.width / geometry.parameters.height).toBe(2);
    expect(backdrop.position.z).toBeLessThan(-10);
    expect(backdrop.name).toBe('piazza-delle-ancore-illustrated-background');
    expect(sea.rotation.x).toBeCloseTo(-Math.PI / 2);
    expect(sea.position.y).toBeLessThan(0);
    expect((sea.geometry as THREE.PlaneGeometry).parameters.height).toBe(4);
    expect(sea.position.z).toBeLessThan(-9);
    stage.smokeTexture.dispose();
  });

  it('draws no thin line across the floor where the fighters stand', () => {
    const stage = buildPiazzaDelleAncoreStage();
    const lines: string[] = [];
    stage.group.traverse((object) => { if (object instanceof THREE.Line) lines.push(object.name); });
    expect(lines).toEqual([]);
    stage.smokeTexture.dispose();
  });
});
