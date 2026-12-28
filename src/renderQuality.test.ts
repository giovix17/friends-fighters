import { describe, expect, it } from 'vitest';
import { renderPixelRatio } from './renderQuality';
import { createSpriteMaterial } from './characterLoader';
import * as THREE from 'three';

describe('sprite sharpness and colour', () => {
  it('renders phones at twice their CSS size, never above what the screen has', () => {
    expect(renderPixelRatio(3)).toBe(2);
    expect(renderPixelRatio(3)).toBe(2);
    expect(renderPixelRatio(1)).toBe(1);
    expect(renderPixelRatio(2.625)).toBe(2);
    expect(renderPixelRatio(0)).toBe(1);
  });
  it('shows the drawings in their own colours, outside the scene tone mapping', () => {
    expect(createSpriteMaterial(new THREE.Texture()).toneMapped).toBe(false);
  });
});
