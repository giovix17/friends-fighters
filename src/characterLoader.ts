import * as THREE from 'three';
import type { CharacterId } from './roster';
import { getArtworkFacingMultiplier } from './spriteOrientation';
import { spriteFrame } from './spriteFrame';
import { erasePaintedShadow } from './paintedShadow';
export type { CharacterId } from './roster';
type BasePose = 'idle' | 'walk' | 'run' | 'punch' | 'kick' | 'special' | 'hit' | 'knockdown' | 'victory';
export type SpritePose = BasePose | 'pizza' | 'spaghetti' | 'drill';

export interface LoadedCharacter {
  id: CharacterId;
  root: THREE.Group;
  sprite: THREE.Sprite;
  setPose(pose: SpritePose): void;
  setCostume(name: string): boolean;
  setTint(color: string): void;
  setPivot(height: number): void;
  setPresentation(state: Presentation): void;
  dispose(): void;
}
/** Per-frame look of the sprite: offset and squash, mirroring, tilt around the feet and impact flash. */
export interface Presentation { x: number; y: number; scaleX: number; scaleY: number; mirrored: boolean; rotation: number; flash: number; blocked: boolean; }

/** `node` must be an ancestor of the sprite: a negative parent scale on x mirrors the offset, not the image. */
export function applyPresentation(node: THREE.Object3D, material: THREE.SpriteMaterial, costumeTint: THREE.Color, state: Presentation): void {
  node.position.set(state.x, state.y, 0);
  node.scale.set(state.scaleX, state.scaleY, 1);
  const map = material.map;
  if (map) { map.repeat.x = state.mirrored ? -1 : 1; map.offset.x = state.mirrored ? 1 : 0; }
  material.rotation = state.rotation;
  material.color.copy(costumeTint);
  // A warm pop that keeps the drawing readable (stronger values bleach pale art); a block flashes blue.
  if (state.flash > 0) {
    material.color.r *= 1 + state.flash * (state.blocked ? 0 : 0.7);
    material.color.g *= 1 + state.flash * (state.blocked ? 0.25 : 0.45);
    material.color.b *= 1 + state.flash * (state.blocked ? 0.7 : 0.25);
  }
}

/** Fighters are drawn art: their colours must not go through the scene's filmic tone mapping. */
export const createSpriteMaterial = (map: THREE.Texture): THREE.SpriteMaterial =>
  new THREE.SpriteMaterial({ map, transparent: true, premultipliedAlpha: false, depthWrite: false, alphaTest: 0.04, toneMapped: false });

export const SPRITE_POSES: SpritePose[] = ['idle', 'walk', 'run', 'punch', 'kick', 'special', 'hit', 'knockdown', 'victory'];
// Poses that only some fighters have drawn.
const EXTRA_POSES: Partial<Record<CharacterId, SpritePose[]>> = { christian: ['pizza', 'spaghetti'], enzo: ['drill'] };
export const getCharacterPoses = (id: CharacterId): SpritePose[] => [...SPRITE_POSES, ...(EXTRA_POSES[id] ?? [])];
const COSTUMES: Partial<Record<CharacterId, string[]>> = {
  christian: ['classico'],
  enzo: ['classico'],
  giovanni: ['chef', 'classico', 'casual', 'vacanza'],
  'albi-sani': ['classico'],
  pasquale: ['classico'],
  'big-antonio': ['classico', 'chef', 'vacanza', 'casual']
};

function palette(id: CharacterId, costume: string) {
  if (id === 'albi-sani') return { shirt: '#eef7fb', trim: '#8de8f2', pants: '#263c58', skin: '#f0d7c8', beard: '#d9f4f7' };
  if (id === 'giovanni') {
    if (costume === 'casual') return { shirt: '#293d61', trim: '#d8b77c', pants: '#202a3b', skin: '#d6a17d', beard: '#30231f' };
    if (costume === 'vacanza') return { shirt: '#e5b64f', trim: '#fff0c8', pants: '#3c6b70', skin: '#d6a17d', beard: '#30231f' };
    return { shirt: '#f0eee8', trim: '#b8c2ce', pants: '#20232b', skin: '#d6a17d', beard: '#30231f' };
  }
  if (costume === 'chef') return { shirt: '#eeeae1', trim: '#d0a04b', pants: '#292b32', skin: '#d6a17d', beard: '#e5e2dc' };
  if (costume === 'vacanza') return { shirt: '#e0b84d', trim: '#fff0c8', pants: '#355e75', skin: '#d6a17d', beard: '#e5e2dc' };
  if (costume === 'casual') return { shirt: '#4a5e77', trim: '#c4a46d', pants: '#343943', skin: '#d6a17d', beard: '#e5e2dc' };
  return { shirt: '#792d3b', trim: '#b89b69', pants: '#202a3b', skin: '#d6a17d', beard: '#e5e2dc' };
}

/** A deterministic high-resolution fallback keeps the game playable while optional PNG art is being added. */
function createFallbackTexture(id: CharacterId, pose: SpritePose, costume: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D non disponibile per lo sprite fallback');
  const p = palette(id, costume);
  const heavy = id === 'big-antonio';
  const albino = id === 'albi-sani';
  const actionLean = ['punch', 'kick', 'special'].includes(pose) ? (pose === 'kick' ? -0.12 : 0.1) : pose === 'hit' ? -0.13 : 0;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(256, 710);
  ctx.scale(1, pose === 'knockdown' ? 0.58 : 1);
  ctx.rotate(actionLean);
  const width = heavy ? 174 : albino ? 126 : 132;
  const torsoTop = heavy ? -500 : -486;
  const torsoBottom = -208;

  // Shoes and legs.
  ctx.fillStyle = '#171a22';
  ctx.beginPath(); ctx.ellipse(-48, -22, 57, 22, -0.08, 0, Math.PI * 2); ctx.ellipse(52, -22, 57, 22, 0.08, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.pants;
  ctx.beginPath(); ctx.moveTo(-width * 0.52, torsoBottom); ctx.lineTo(-8, torsoBottom); ctx.lineTo(-22, -40); ctx.lineTo(-92, -40); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(8, torsoBottom); ctx.lineTo(width * 0.52, torsoBottom); ctx.lineTo(92, -40); ctx.lineTo(22, -40); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff22'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-45, -260); ctx.lineTo(-55, -75); ctx.moveTo(45, -260); ctx.lineTo(55, -75); ctx.stroke();

  // Arms are posed as a silhouette; action-specific extensions create readable anticipation.
  ctx.lineCap = 'round';
  ctx.strokeStyle = p.skin; ctx.lineWidth = heavy ? 48 : 38;
  ctx.beginPath();
  const armReach = pose === 'punch' || pose === 'special' ? 180 : 90;
  ctx.moveTo(-width * 0.43, -455); ctx.lineTo(-width * 0.72, -340); ctx.lineTo(-armReach, -320);
  ctx.moveTo(width * 0.43, -455); ctx.lineTo(width * 0.72, -340); ctx.lineTo(pose === 'kick' ? 145 : armReach * 0.55, -315);
  ctx.stroke();

  // Jacket / polo, with controlled highlights and seams.
  const gradient = ctx.createLinearGradient(-width, torsoTop, width, torsoBottom);
  gradient.addColorStop(0, p.trim); gradient.addColorStop(0.18, p.shirt); gradient.addColorStop(1, p.shirt);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(-width * 0.56, torsoTop + 40);
  ctx.quadraticCurveTo(-width * 0.68, torsoTop + 12, -width * 0.72, torsoTop + 95);
  ctx.lineTo(-width * 0.62, torsoBottom + 18);
  ctx.quadraticCurveTo(0, torsoBottom + 45, width * 0.62, torsoBottom + 18);
  ctx.lineTo(width * 0.72, torsoTop + 95);
  ctx.quadraticCurveTo(width * 0.68, torsoTop + 12, width * 0.56, torsoTop + 40);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-width * 0.45, torsoTop + 80); ctx.lineTo(-width * 0.35, torsoBottom); ctx.moveTo(width * 0.45, torsoTop + 80); ctx.lineTo(width * 0.35, torsoBottom); ctx.stroke();
  if (id === 'giovanni') {
    ctx.fillStyle = '#252932'; ctx.fillRect(-width * 0.45, -390, width * 0.9, 155);
    ctx.strokeStyle = '#c4ced8'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-35, -480); ctx.lineTo(-8, -390); ctx.moveTo(35, -480); ctx.lineTo(8, -390); ctx.stroke();
  } else {
    ctx.strokeStyle = p.trim; ctx.lineWidth = 18; ctx.beginPath(); ctx.moveTo(-width * 0.38, -490); ctx.lineTo(-width * 0.23, -220); ctx.moveTo(width * 0.38, -490); ctx.lineTo(width * 0.23, -220); ctx.stroke();
    ctx.fillStyle = '#20232b'; ctx.fillRect(-width * 0.58, -232, width * 1.16, 22);
  }

  // Head, hairline, beard and signature glasses.
  ctx.fillStyle = p.skin; ctx.beginPath(); ctx.ellipse(0, -565, heavy ? 83 : 75, 96, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.beard; ctx.beginPath(); ctx.moveTo(-72, -565); ctx.quadraticCurveTo(-90, -480, 0, -470); ctx.quadraticCurveTo(90, -480, 72, -565); ctx.quadraticCurveTo(42, -520, 0, -530); ctx.quadraticCurveTo(-42, -520, -72, -565); ctx.fill();
  if (albino) { ctx.fillStyle = '#f6ffff'; ctx.beginPath(); ctx.arc(-28,-572,7,0,Math.PI*2); ctx.arc(28,-572,7,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#79dce8'; ctx.lineWidth=7; ctx.beginPath(); ctx.moveTo(-64,-646); ctx.quadraticCurveTo(0,-704,64,-646); ctx.stroke(); }
  if (heavy) { ctx.fillStyle = '#dedbd3'; ctx.beginPath(); ctx.ellipse(0, -645, 78, 28, 0, Math.PI, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#1b2028'; ctx.lineWidth = 12; ctx.strokeRect(-58, -590, 48, 34); ctx.strokeRect(10, -590, 48, 34);
  ctx.beginPath(); ctx.moveTo(-10, -574); ctx.lineTo(10, -574); ctx.stroke();
  ctx.fillStyle = '#211c1a'; ctx.beginPath(); ctx.ellipse(0, -535, 17, 7, 0, 0, Math.PI * 2); ctx.fill();

  if (pose === 'run') { ctx.strokeStyle=p.skin; ctx.lineWidth=heavy?48:38; ctx.beginPath(); ctx.moveTo(-width*.43,-455); ctx.lineTo(-width*.92,-370); ctx.moveTo(width*.43,-455); ctx.lineTo(width*.85,-520); ctx.stroke(); ctx.fillStyle=p.pants; ctx.beginPath(); ctx.moveTo(-8,-208); ctx.lineTo(72,-208); ctx.lineTo(148,-68); ctx.lineTo(78,-42); ctx.closePath(); ctx.fill(); }
  if (pose === 'victory') { ctx.strokeStyle = p.skin; ctx.lineWidth = 35; ctx.beginPath(); ctx.moveTo(-width * 0.5, -455); ctx.lineTo(-145, -620); ctx.stroke(); }
  if (pose === 'special' && id === 'giovanni') {
    ctx.save(); ctx.translate(150, -360); ctx.rotate(-0.65); ctx.fillStyle = '#b8c2ce'; ctx.fillRect(-65, -12, 130, 24); ctx.fillStyle = '#d1d8e0'; ctx.beginPath(); ctx.ellipse(-15, 0, 57, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  if (pose === 'knockdown') { ctx.fillStyle = '#ffbf55'; ctx.font = 'bold 42px sans-serif'; ctx.fillText('✦', 120, -500); }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function getSpriteAssetCandidates(id: CharacterId, pose: SpritePose, costume: string): string[] {
  return [
    ...(id === 'albi-sani' ? [`/assets/sprites/albi-sani/${pose}.webp`] : []),
    // The reference sheet has no run pose: the authored walk stands in for it.
    ...(id === 'big-antonio' || id === 'pasquale' ? [`/assets/sprites/${id}/${pose === 'run' ? 'walk' : pose}.webp`] : []),
    ...(id === 'christian' || id === 'enzo' ? [`/assets/sprites/${id}/${pose}.webp`] : []),
    `/assets/sprites/${id}/${costume}/${pose}.svg`,
    `/assets/sprites/${id}/${costume}/${pose}.png`,
    `/assets/sprites/${id}/${pose}.svg`,
    `/assets/sprites/${id}/${pose}.png`
  ];
}

/** Which atlas cell shows each pose. There is no lying-down drawing: the knockout tips over the hit cell. */
export const GIOVANNI_ATLAS_INDEX: Record<BasePose, number> = {
  idle: 0, walk: 3, run: 3, punch: 2, kick: 5, special: 4, hit: 7, knockdown: 7, victory: 1
};
let giovanniAtlasPromise: Promise<ImageBitmap | null> | null = null;

async function loadGiovanniAtlas(): Promise<ImageBitmap | null> {
  if (!giovanniAtlasPromise) {
    giovanniAtlasPromise = (async () => {
      try {
        const response = await fetch('/assets/sprites/giovanni/atlas.webp');
        if (!response.ok || !response.headers.get('content-type')?.includes('image/')) return null;
        return await createImageBitmap(await response.blob());
      } catch { return null; }
    })();
  }
  return giovanniAtlasPromise;
}

async function withoutPaintedShadow(bitmap: ImageBitmap, band: number): Promise<ImageBitmap> {
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return bitmap;
  context.drawImage(bitmap, 0, 0);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  erasePaintedShadow(image.data, image.width, image.height, band);
  bitmap.close();
  return createImageBitmap(image, { premultiplyAlpha: 'none' });
}

async function loadPoseTexture(id: CharacterId, pose: SpritePose, costume: string): Promise<THREE.Texture> {
  if (id === 'giovanni') {
    const atlasBitmap = await loadGiovanniAtlas();
    if (atlasBitmap) {
      const index = GIOVANNI_ATLAS_INDEX[pose as BasePose];
      const cellWidth = atlasBitmap.width / 4;
      const cellHeight = atlasBitmap.height / 2;
      const canvas = document.createElement('canvas');
      canvas.width = cellWidth;
      canvas.height = cellHeight;
      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(atlasBitmap, (index % 4) * cellWidth, Math.floor(index / 4) * cellHeight, cellWidth, cellHeight, 0, 0, cellWidth, cellHeight);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.magFilter = THREE.LinearFilter;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.generateMipmaps = true;
        return texture;
      }
    }
  }
  for (const path of getSpriteAssetCandidates(id, pose, costume)) {
    try {
      // Fetch first: missing optional art must not emit browser console errors in CI or production.
      const response = await fetch(path);
      if (!response.ok || !response.headers.get('content-type')?.includes('image/')) continue;
      let bitmap = await createImageBitmap(await response.blob(), { premultiplyAlpha: 'none' });
      // Lying down his painted shadow runs diagonally, so the strip to clean is taller.
      if (id === 'albi-sani') bitmap = await withoutPaintedShadow(bitmap, pose === 'knockdown' ? 48 : 32);
      const texture = new THREE.Texture(bitmap);
      // Flip in the UV matrix, not in createImageBitmap: browser ImageBitmap orientation options
      // vary across engines, while a negative repeat is deterministic in WebGL for ImageBitmap sources.
      texture.flipY = false;
      // ImageBitmap WebP rows arrive top-down; SVG and PNG keep their original handling.
      if (path.endsWith('.webp')) {
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.y = -1;
        texture.offset.y = 1;
      }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.premultiplyAlpha = false;
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      texture.needsUpdate = true;
      return texture;
    } catch { /* use the deterministic canvas fallback below */ }
  }
  if (id === 'albi-sani') throw new Error(`Asset sprite Albisani mancante o non valido: ${getSpriteAssetCandidates(id, pose, costume)[0]}`);
  return createFallbackTexture(id, pose, costume);
}

export async function loadCharacter(id: CharacterId): Promise<LoadedCharacter> {
  const defaultCostume = id === 'giovanni' ? 'chef' : 'classico';
  let costume = defaultCostume;
  const textures = new Map<SpritePose, THREE.Texture>();
  await Promise.all(getCharacterPoses(id).map(async (pose) => textures.set(pose, await loadPoseTexture(id, pose, costume))));
  const root = new THREE.Group();
  root.name = `sprite_fighter_${id}`;
  const material = createSpriteMaterial(textures.get('idle')!);
  const sprite = new THREE.Sprite(material);
  sprite.name = `hd_sprite_${id}`;
  sprite.center.set(0.5, 0);
  // Albi-Sani's authored WebP artwork faces the opposite local direction to the procedural fighters.
  // Counter-flip the artwork locally; the parent root still follows the shared combat facing value.
  const mirror = getArtworkFacingMultiplier(id);
  let currentPose: SpritePose = 'idle';
  let pivot: number | null = null;
  /** Size and anchor follow the drawing on screen: its own proportions, its own feet. */
  const place = () => {
    const image = textures.get(currentPose)!.image as { width: number; height: number };
    const frame = spriteFrame(id, currentPose, image.width / image.height);
    sprite.scale.set(frame.width * mirror, frame.height, 1);
    sprite.center.y = pivot ?? frame.foot;
    sprite.position.y = pivot === null ? 0 : (pivot - frame.foot) * frame.height;
  };
  place();
  root.add(sprite);
  const costumeTint = new THREE.Color('#ffffff');

  return {
    id, root, sprite,
    setPose(pose) {
      if (!textures.has(pose) || currentPose === pose) return;
      currentPose = pose;
      material.map = textures.get(pose)!;
      material.needsUpdate = true;
      place();
    },
    setCostume(name) {
      const normalized = name.trim().toLowerCase();
      if (!COSTUMES[id]?.includes(normalized)) return false;
      costume = normalized;
      // Preserve custom PNG art when available; the material tint differentiates selectable fallback costumes.
      const tint = normalized === 'vacanza' ? '#fff0c8' : normalized === 'casual' ? '#d5e0ff' : '#ffffff';
      costumeTint.set(tint);
      material.color.copy(costumeTint);
      if (normalized !== 'chef' && normalized !== 'classico') console.info(`[Friends Fighters] Costume ${id}/${normalized}: tint applicato, texture dedicata non disponibile.`);
      return true;
    },
    // Rolling turns the drawing around its middle instead of its feet.
    setPivot(height) { pivot = height || null; place(); },
    setTint(color) { costumeTint.set(color); material.color.copy(costumeTint); },
    setPresentation(state) { applyPresentation(root, material, costumeTint, state); },
    dispose() {
      for (const texture of textures.values()) texture.dispose();
      if (id === 'giovanni' && giovanniAtlasPromise) {
        const pending = giovanniAtlasPromise;
        giovanniAtlasPromise = null;
        void pending.then(bitmap => bitmap?.close());
      }
      material.dispose();
    }
  };
}
