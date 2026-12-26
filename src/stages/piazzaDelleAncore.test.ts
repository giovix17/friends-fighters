import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildPiazzaDelleAncoreStage } from './piazzaDelleAncore';

describe('Piazza delle Ancore backdrop composition', () => {
  it('keeps the illustrated background at a 2:1 aspect ratio behind the horizontal sea and arena floor', () => {
    const stage = buildPiazzaDelleAncoreStage();
    const backdrop = stage.group.getObjectByName('piazza-delle-ancore-illustrated-background') as THREE.Mesh;
    const sea = stage.group.getObjectByName('piazza-sea-plane') as THREE.Mesh;
    expect(backdrop).toBeDefined();
    expect(sea).toBeDefined();
    const geometry = backdrop.geometry as THREE.PlaneGeometry;
    expect(geometry.parameters.width / geometry.parameters.height).toBe(2);
    expect(backdrop.position.z).toBeLessThan(-10);
    expect(sea.rotation.x).toBeCloseTo(-Math.PI / 2);
    expect(sea.position.y).toBeLessThan(0);
    stage.smokeTexture.dispose();
    stage.group.traverse((object) => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose()); else object.material.dispose(); } });
  });
});
