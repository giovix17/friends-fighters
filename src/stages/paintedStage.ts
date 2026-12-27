import * as THREE from 'three';

/**
 * Arenas built on a painted backdrop. The painting is drawn as the screen background and placed
 * every frame so that its pavement stays under the fighters' feet on any screen shape, and it
 * pans with the fight. Stage limits stay those of the combat rules.
 */
/** Screen height (from the top) of the fighters' feet with the unshifted camera. */
const CLASSIC_FEET = 0.7;

export interface PaintedStageConfig {
  id: string;
  image: string;
  /** Width over height of the painting. */
  aspect: number;
  /** Row of the painting, from the top (0-1), where fighters stand. */
  ground: number;
  /** Drifting motes in front of the painting, for depth. */
  motes: string;
}

export interface BackdropFit { repeatX: number; repeatY: number; offsetX: number; offsetY: number; }

/**
 * Texture transform for a full-screen background. `feet` is where the fighters stand on screen
 * (0 top, 1 bottom) and `pan` (-1..1) follows the fight across the painting.
 */
export function fitBackdrop({ screenAspect, imageAspect, feet, ground, pan }: { screenAspect: number; imageAspect: number; feet: number; ground: number; pan: number }): BackdropFit {
  const aspect = Number.isFinite(screenAspect) && screenAspect > 0.2 ? screenAspect : 0.2;
  const foot = Number.isFinite(feet) ? Math.max(0.3, Math.min(0.95, feet)) : 0.7;
  // Height and width of the painting as fractions of the screen.
  const height = aspect < 1
    // Phones: keep a readable slice of the square instead of blowing the painting up to full height.
    ? (aspect * 2) / imageAspect
    : Math.max(foot / ground, (1 - foot) / (1 - ground), aspect / imageAspect);
  const width = (height * imageAspect) / aspect;
  const slack = Math.max(0, width - 1);
  const left = -(slack / 2) * (1 + Math.max(-1, Math.min(1, Number.isFinite(pan) ? pan : 0)));
  const top = foot - ground * height;
  return { repeatX: 1 / width, offsetX: -left / width, repeatY: 1 / height, offsetY: -(1 - top - height) / height };
}

/**
 * Moves the shot down by a fraction of the screen without changing its perspective.
 * THREE's setViewOffset overwrites the camera aspect with its first two arguments, so they
 * must carry the current aspect or the scene gets stretched.
 */
export function applyScreenDrop(camera: THREE.PerspectiveCamera, drop: number | undefined): void {
  if (drop) camera.setViewOffset(camera.aspect, 1, 0, -drop, camera.aspect, 1);
  else if (camera.view?.enabled) camera.clearViewOffset();
}

export function buildPaintedStage({ id, image, aspect, ground, motes }: PaintedStageConfig) {
  const group = new THREE.Group();
  group.name = `arena-stage-${id}`;
  // Sprites are unlit; these light the metal and sparks of the special effects.
  group.add(new THREE.HemisphereLight(0xeaf4ff, 0x8a7466, 2.2));
  const sun = new THREE.DirectionalLight(0xffedd0, 2.4);
  sun.position.set(-5, 10, 7);
  group.add(sun);

  const count = 26;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) positions.set([((i * 7.31) % 14) - 7, (i * 1.93) % 5, -3 + ((i * 2.17) % 4)], i * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: motes, size: 0.055, transparent: true, opacity: 0.55, depthWrite: false });
  const points = new THREE.Points(geometry, material);
  points.name = `${id}-motes`;
  group.add(points);

  const backdrop = new THREE.Texture();
  backdrop.colorSpace = THREE.SRGBColorSpace;
  backdrop.minFilter = THREE.LinearMipmapLinearFilter;
  const backgroundLoaded = new Promise<boolean>((resolve) => {
    if (typeof Image === 'undefined') { resolve(false); return; } // no DOM in unit tests
    const element = new Image();
    element.decoding = 'async';
    element.onload = () => { backdrop.image = element; backdrop.needsUpdate = true; resolve(true); };
    element.onerror = () => resolve(false);
    element.src = image;
  });

  const feetPoint = new THREE.Vector3();
  return {
    /** How far the fighters are moved down the screen, so they stand on open pavement. */
    screenDrop: ground - CLASSIC_FEET,
    group,
    backdrop,
    backgroundLoaded,
    stoveSmoke: [],
    smokeTexture: new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1),
    animate(time: number) {
      points.position.x = Math.sin(time * 0.17) * 0.6;
      points.position.y = Math.sin(time * 0.31) * 0.25;
    },
    /** Called after the camera has moved. */
    frame(camera: THREE.PerspectiveCamera, focusX: number) {
      camera.updateMatrixWorld();
      feetPoint.set(focusX, 0, 0.2).project(camera);
      const fit = fitBackdrop({ screenAspect: camera.aspect, imageAspect: aspect, feet: (1 - feetPoint.y) / 2, ground, pan: focusX / 3.5 });
      backdrop.repeat.set(fit.repeatX, fit.repeatY);
      backdrop.offset.set(fit.offsetX, fit.offsetY);
    },
    dispose() {
      backdrop.dispose();
      geometry.dispose();
      material.dispose();
    }
  };
}

export const PAINTED_STAGES: Record<'dop' | 'prenditempo', PaintedStageConfig> = {
  dop: { id: 'dop', image: '/assets/stages/dop/dop-bg.webp', aspect: 1992 / 948, ground: 0.84, motes: '#ffe3b0' },
  prenditempo: { id: 'prenditempo', image: '/assets/stages/prenditempo/prenditempo-bg.webp', aspect: 1992 / 1018, ground: 0.88, motes: '#fff4d6' }
};
