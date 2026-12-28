import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyPresentation, type Presentation } from './characterLoader';

const state: Presentation = { x: 0.4, y: 0.2, scaleX: 1.1, scaleY: 0.9, mirrored: true, rotation: 0.1, flash: 0, blocked: false };

function fighter() {
  const slot = new THREE.Group();
  const node = new THREE.Group();
  const texture = new THREE.Texture();
  texture.repeat.y = -1; texture.offset.y = 1; // Albi-Sani's vertical UV fix
  const material = new THREE.SpriteMaterial({ map: texture });
  const sprite = new THREE.Sprite(material);
  slot.add(node); node.add(sprite);
  return { slot, node, sprite, material, texture };
}

describe('sprite presentation', () => {
  it('moves and squashes the sprite itself, mirroring the offset with the facing', () => {
    const { slot, node, sprite, material } = fighter();
    slot.scale.x = -1;
    applyPresentation(node, material, new THREE.Color('#ffffff'), state);
    slot.updateMatrixWorld(true);
    const position = sprite.getWorldPosition(new THREE.Vector3());
    expect(position.x).toBeCloseTo(-0.4);
    expect(position.y).toBeCloseTo(0.2);
    expect(new THREE.Vector3().setFromMatrixColumn(sprite.matrixWorld, 1).length()).toBeCloseTo(0.9);
    expect(material.rotation).toBeCloseTo(0.1);
  });

  it('mirrors the texture horizontally without touching its vertical fix', () => {
    const { node, material, texture } = fighter();
    applyPresentation(node, material, new THREE.Color('#ffffff'), state);
    expect([texture.repeat.x, texture.offset.x, texture.repeat.y, texture.offset.y]).toEqual([-1, 1, -1, 1]);
    applyPresentation(node, material, new THREE.Color('#ffffff'), { ...state, mirrored: false });
    expect([texture.repeat.x, texture.offset.x]).toEqual([1, 0]);
  });

  it('flashes without washing the drawing out, even on pale art', () => {
    const { node, material } = fighter();
    for (const blocked of [false, true]) {
      applyPresentation(node, material, new THREE.Color('#ffffff'), { ...state, flash: 1, blocked });
      for (const channel of [material.color.r, material.color.g, material.color.b]) expect(channel).toBeLessThanOrEqual(1.8);
    }
  });

  it('flashes over the costume tint and restores it afterwards', () => {
    const { node, material } = fighter();
    const tint = new THREE.Color('#d5e0ff');
    applyPresentation(node, material, tint, { ...state, flash: 1 });
    expect(material.color.r).toBeGreaterThan(1);
    applyPresentation(node, material, tint, state);
    expect(material.color.equals(tint)).toBe(true);
  });
});
