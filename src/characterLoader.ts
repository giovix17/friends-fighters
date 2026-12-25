import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type CharacterId = 'big-antonio' | 'giovanni';
export interface CharacterAssetStats {
  id: CharacterId; targetHeight: number; sourceHeight: number; meshCount: number;
  triangles: number; clips: string[]; missingClips: string[];
}
export interface LoadedCharacter {
  id: CharacterId; root: THREE.Group; mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>; stats: CharacterAssetStats;
  setCostume(name: string): boolean; setExpression(name: string, weight: number): void;
}
const DEFINITIONS: Record<CharacterId, { url: string; targetHeight: number }> = {
  'big-antonio': { url: '/assets/big-antonio.glb', targetHeight: 1.8 },
  giovanni: { url: '/assets/giovanni.glb', targetHeight: 1.72 }
};
const REQUIRED_CLIPS = ['Idle', 'Walk', 'Punch', 'Kick', 'Hit', 'Super'];
const loader = new GLTFLoader();

export async function loadCharacter(id: CharacterId): Promise<LoadedCharacter> {
  const definition = DEFINITIONS[id];
  let gltf;
  try {
    gltf = await loader.loadAsync(definition.url);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Impossibile caricare ${id} (${definition.url}): ${reason}`, { cause: error });
  }
  const root = new THREE.Group();
  root.name = `asset_${id}`;
  root.add(gltf.scene);
  root.updateMatrixWorld(true);
  const initialBounds = new THREE.Box3().setFromObject(gltf.scene);
  const sourceHeight = initialBounds.getSize(new THREE.Vector3()).y;
  if (!Number.isFinite(sourceHeight) || sourceHeight <= 0) {
    throw new Error(`Asset ${id}: bounding box non valido (altezza ${sourceHeight})`);
  }
  gltf.scene.scale.multiplyScalar(definition.targetHeight / sourceHeight);
  root.updateMatrixWorld(true);
  const normalizedBounds = new THREE.Box3().setFromObject(gltf.scene);
  gltf.scene.position.y -= normalizedBounds.min.y;
  root.updateMatrixWorld(true);

  const meshNames = new Set<string>();
  let triangles = 0;
  const costumeMeshes = new Map<string, THREE.Object3D[]>();
  gltf.scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      meshNames.add(object.name || object.geometry.name || object.uuid);
      object.castShadow = true;
      object.receiveShadow = true;
      const geometry = object.geometry;
      for (const group of geometry.groups.length ? geometry.groups : [{ start: 0, count: geometry.index?.count ?? geometry.getAttribute('position')?.count ?? 0, materialIndex: 0 }]) {
        const count = group.count;
        triangles += Math.floor(count / 3);
      }
      if (object.name.startsWith('costume_')) {
        const key = object.name.slice('costume_'.length);
        object.visible = false;
        costumeMeshes.set(key, [...(costumeMeshes.get(key) ?? []), object]);
      }
    }
  });
  const meshCount = meshNames.size;
  if (triangles > 30_000 || meshCount > 30) console.warn(`[Friends Fighters] BUDGET POLIGONALE SUPERATO · ${id}: ${meshCount} mesh / ${triangles.toLocaleString('it-IT')} triangoli (budget: 30 mesh / 30.000 triangoli). Ottimizzare le mesh e unire le parti statiche.`);
  const clips = gltf.animations.map((clip) => clip.name);
  const missingClips = REQUIRED_CLIPS.filter((name) => !clips.includes(name));
  if (missingClips.length) console.warn(`[Friends Fighters] ${id}: clip obbligatorie mancanti: ${missingClips.join(', ')}. Clip presenti: ${clips.join(', ') || 'nessuna'}`);
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const actions = new Map(gltf.animations.map((clip) => [clip.name, mixer.clipAction(clip)]));
  const stats: CharacterAssetStats = { id, targetHeight: definition.targetHeight, sourceHeight, meshCount, triangles, clips, missingClips };
  console.info('[Friends Fighters] Asset caricato', stats);
  return {
    id, root, mixer, actions, stats,
    setCostume(name: string) {
      const normalizedName = name.trim().toLowerCase();
      if (!costumeMeshes.has(normalizedName)) { console.warn(`[Friends Fighters] ${id}: costume "${name}" non disponibile; il GLB deve contenere mesh con prefisso costume_${normalizedName}.`); return false; }
      for (const [costume, objects] of costumeMeshes) for (const object of objects) object.visible = costume === normalizedName;
      return true;
    },
    setExpression(name: string, weight: number) {
      const value = THREE.MathUtils.clamp(weight, 0, 1);
      gltf.scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || !object.morphTargetDictionary || !object.morphTargetInfluences) return;
        const index = object.morphTargetDictionary[name];
        if (index !== undefined) object.morphTargetInfluences[index] = value;
      });
    }
  };
}
