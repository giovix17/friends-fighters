import * as THREE from 'three';
import { createGameAudio } from './audio';
import RAPIER from '@dimforge/rapier3d-compat';
import { loadCharacter, type SpritePose } from './characterLoader';
import { getRootFacingScale, isMirrored } from './spriteOrientation';
import { attackWeight, cancelAttack, createMotion, reactHit, startAttack, stepMotion } from './fighterMotion';
import { frameFighters } from './cameraFraming';
import { getFighter, getHeadPath, getPortraitPath, ROSTER, type CharacterId } from './roster';
import { holdsPose, holdsSpecialPose, keepsArtOrientation, usesSpecialPose } from './signatureMoves';
import { STAGES } from './stages';
import { initialUiFlow, transitionUiFlow, type UiFlowState, type UiFlowEvent } from './uiFlow';
import { getStage, type StageId } from './stages';
import { buildPiazzaDelleAncoreStage } from './stages/piazzaDelleAncore';
import { applyScreenDrop, buildPaintedStage, PAINTED_STAGES } from './stages/paintedStage';
import { initialSelection, selectFighter as updateSelection, selectStage as updateStage, type FighterSlot } from './selection';
import { applyAttack, canHit, createComboState, getAttackProfile, getWhiffRecovery, sanitizeDelta, createFighter, jumpFighter, moveFighter, registerComboInput, resolveFighterOverlap, spendSuperMeter, chargeSuperMeter, tickFighter, type AttackKind, type FighterState } from './combat';
import './style.css';
import './ui.css';

// Voice event assets are declared in public/assets/audio/giovanni/manifest.json.
const gameAudio = createGameAudio();
await RAPIER.init();
const physicsWorld = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
physicsWorld.createCollider(RAPIER.ColliderDesc.cuboid(15, 0.1, 11).setTranslation(0, -0.1, 0));
// Fixed ring boundaries: fighters remain inside the 2.5D stage even if combat input spikes.
physicsWorld.createCollider(RAPIER.ColliderDesc.cuboid(0.12, 1.8, 2.5).setTranslation(-5.55, 1.8, 0));
physicsWorld.createCollider(RAPIER.ColliderDesc.cuboid(0.12, 1.8, 2.5).setTranslation(5.55, 1.8, 0));
physicsWorld.createCollider(RAPIER.ColliderDesc.cuboid(5.6, 1.8, 0.12).setTranslation(0, 1.8, -2.35));
physicsWorld.createCollider(RAPIER.ColliderDesc.cuboid(5.6, 1.8, 0.12).setTranslation(0, 1.8, 2.35));

const mount = document.querySelector<HTMLDivElement>('#game-canvas');
if (!mount) throw new Error('Game canvas mount not found');

const scene = new THREE.Scene();
scene.background = new THREE.Color('#171a22');
scene.fog = new THREE.Fog('#171a22', 18, 38);

const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
camera.position.set(0, 4.2, 10.8);
camera.lookAt(0, 1.48, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
mount.appendChild(renderer.domElement);

function buildLaCucinaStage() {
 const group=new THREE.Group();group.name='arena-stage-la-cucina';
group.add(new THREE.HemisphereLight(0xc9d9ff, 0x33251e, 2.1));
const keyLight = new THREE.DirectionalLight(0xffe2bd, 3.2);
keyLight.position.set(-5, 11, 8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
group.add(keyLight);
const rimLight=new THREE.PointLight(0x397dff,38,22);rimLight.position.set(5,5,-4);group.add(rimLight);
const warmFill=new THREE.PointLight(0xff6a3d,18,18);warmFill.position.set(-7,3.2,-2.5);group.add(warmFill);
const smokeCanvas=document.createElement('canvas');smokeCanvas.width=smokeCanvas.height=128;const smokeContext=smokeCanvas.getContext('2d');
if(smokeContext){const gradient=smokeContext.createRadialGradient(64,64,3,64,64,62);gradient.addColorStop(0,'rgba(220,225,232,.28)');gradient.addColorStop(.42,'rgba(170,180,192,.14)');gradient.addColorStop(1,'rgba(130,140,155,0)');smokeContext.fillStyle=gradient;smokeContext.fillRect(0,0,128,128);}
const smokeTexture=new THREE.CanvasTexture(smokeCanvas);smokeTexture.colorSpace=THREE.SRGBColorSpace;
const stoveSmoke:Array<{sprite:THREE.Sprite;originX:number;phase:number}> = [];
for(const [index,x] of [-7.9,-6.55,-5.2].entries()){const material=new THREE.SpriteMaterial({map:smokeTexture,color:'#cbd2dc',transparent:true,opacity:.12,depthWrite:false});const sprite=new THREE.Sprite(material);sprite.position.set(x,1.8,-4.55);sprite.scale.set(.82,1.2,1);group.add(sprite);stoveSmoke.push({sprite,originX:x,phase:index*1.7});}
const coolRim=new THREE.DirectionalLight(0x4c79ff,1.7);coolRim.position.set(7,5,-7);group.add(coolRim);

const mat = (color: string, roughness = 0.72, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), mat('#34343a'));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.04;
floor.receiveShadow = true;
group.add(floor);

function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// Procedural tiled backsplash texture.
const tileCanvas=document.createElement('canvas');tileCanvas.width=512;tileCanvas.height=512;const tileContext=tileCanvas.getContext('2d');
if(tileContext){tileContext.fillStyle='#343b47';tileContext.fillRect(0,0,512,512);for(let y=0;y<512;y+=64)for(let x=0;x<512;x+=64){const shade=48+Math.floor(Math.random()*18);tileContext.fillStyle=`rgb(${shade},${shade+5},${shade+12})`;tileContext.fillRect(x+2,y+2,60,60);tileContext.strokeStyle='#171d27';tileContext.lineWidth=3;tileContext.strokeRect(x+1,y+1,62,62);tileContext.strokeStyle='#68717d55';tileContext.lineWidth=1;tileContext.strokeRect(x+5,y+5,54,54);}}
const tileTexture=new THREE.CanvasTexture(tileCanvas);tileTexture.colorSpace=THREE.SRGBColorSpace;tileTexture.wrapS=tileTexture.wrapT=THREE.RepeatWrapping;tileTexture.repeat.set(3,2);box(24,8,0.5,new THREE.MeshStandardMaterial({map:tileTexture,roughness:0.7}),0,4,-7);for(let x=-10;x<=10;x+=2)box(0.035,7.5,0.025,mat('#737b88'),x,4,-6.72);
const counter = mat('#5c4638', 0.36, 0.16);
box(7.5, 1.25, 1.2, counter, -6.5, 0.62, -4.7);
box(7.5, 0.12, 1.35, mat('#a58a69', 0.22, 0.25), -6.5, 1.3, -4.7);
const hood = mat('#6e7785', 0.35);
box(4.5, 0.7, 1.1, hood, -6.5, 4.5, -5.8);
const neon = new THREE.MeshStandardMaterial({ color: '#ffb84d', emissive: '#b94d0a', emissiveIntensity: 1.8 });
box(4.1, 0.07, 0.08, neon, 0, 6.1, -6.65);
const island = mat('#282e39');
box(3.2, 0.9, 1.1, island, 6.6, 0.45, -4.6);
box(3.3, 0.12, 1.2, mat('#a4a8ad', 0.25, 0.3), 6.6, 0.96, -4.6);
// Cucina attrezzata: mensola, padelle, utensili e fornelli.
box(8.5,0.12,0.32,mat('#747d8a',0.35),1.2,3.35,-6.1);
for(let i=0;i<4;i++){const pan=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.32,0.055,24),mat('#3c4654',0.28,0.75));pan.position.set(-1.6+i*0.85,2.92,-6.12);pan.castShadow=true;group.add(pan);const handle=new THREE.Mesh(new THREE.BoxGeometry(0.48,0.045,0.07),mat('#aeb6c1',0.3,0.8));handle.position.set(-1.15+i*0.85,2.92,-6.12);group.add(handle);}
box(5.2,0.16,0.52,mat('#9aa3ae',0.42),-6.5,2.55,-5.95);
for(let i=0;i<3;i++){const burner=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.38,0.08,24),mat('#171b22',0.4,0.5));burner.position.set(-7.9+i*1.35,1.43,-4.6);group.add(burner);const flame=new THREE.Mesh(new THREE.TorusGeometry(0.2,0.035,6,24),new THREE.MeshBasicMaterial({color:'#ff843c',transparent:true,opacity:0.8}));flame.rotation.x=Math.PI/2;flame.position.set(-7.9+i*1.35,1.49,-4.6);group.add(flame);}
for(let i=0;i<3;i++){const utensil=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.025,0.75,8),mat('#b8c2ce',0.25,0.8));utensil.position.set(2.2+i*0.24,2.95,-6.08);utensil.rotation.z=(i-1)*0.14;group.add(utensil);}
for (let i = 0; i < 3; i++) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 16), mat('#a8afb9', 0.3));
  pot.position.set(5.7 + i * 0.85, 1.27, -4.6);
  pot.castShadow = true;
  group.add(pot);
}
for (let x = -5; x <= 5; x += 5) {
  const spot = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), new THREE.MeshBasicMaterial({ color: '#d58a45', transparent: true, opacity: 0.09 }));
  spot.rotation.x = -Math.PI / 2;
  spot.position.set(x, 0.006, 0);
  group.add(spot);
}

 return {group,stoveSmoke,smokeTexture};
}
type StageRuntime = { group: THREE.Group; stoveSmoke: Array<{sprite: THREE.Sprite; originX: number; phase: number}>; smokeTexture: THREE.Texture; backgroundLoaded?: Promise<boolean>; animate?: (timeSeconds: number) => void; backdrop?: THREE.Texture; frame?: (camera: THREE.PerspectiveCamera, focusX: number) => void; dispose?: () => void; screenDrop?: number };
let stageRuntime: StageRuntime=buildLaCucinaStage();
let stoveSmoke=stageRuntime.stoveSmoke;
scene.add(stageRuntime.group);

interface FighterVisual {
  root: THREE.Group;
  body: THREE.Group;
  arms: THREE.Group[];
  legs: THREE.Group[];
  shadow: THREE.Mesh;
  name: string;
}
function createFighterVisual(name: string, _palette: { outfit: string; accent: string; skin: string; hair: string }): FighterVisual {
  const root = new THREE.Group();
  root.name = `fighter_anchor_${name.toLowerCase().replaceAll(' ', '-')}`;
  const body = new THREE.Group();
  root.add(body);
  // Sprite animation is texture-driven; empty pivots preserve the combat animation hooks.
  const arms = [new THREE.Group(), new THREE.Group()];
  const legs = [new THREE.Group(), new THREE.Group()];
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(name === 'Giovanni' ? 0.72 : 0.94, 40),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.018, 0);
  scene.add(shadow);
  scene.add(root);
  return { root, body, arms, legs, shadow, name };
}
const player = createFighter(-3, 1);
const cpu = createFighter(3, -1);
const playerPhysicsBody = physicsWorld.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(player.x, 1.45, 0.45));
const cpuPhysicsBody = physicsWorld.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(cpu.x, 1.45, -0.15));
const playerPhysicsCollider = physicsWorld.createCollider(RAPIER.ColliderDesc.cuboid(0.38, 1.4, 0.3).setFriction(0), playerPhysicsBody);
const cpuPhysicsCollider = physicsWorld.createCollider(RAPIER.ColliderDesc.cuboid(0.48, 1.4, 0.34).setFriction(0), cpuPhysicsBody);
const playerVisual = createFighterVisual('Giovanni', { outfit: '#f0eee8', accent: '#24262d', skin: '#d6a17d', hair: '#30231f' });
const cpuVisual = createFighterVisual('Big Antonio', { outfit: '#792d3b', accent: '#b89b69', skin: '#d6a17d', hair: '#dedbd3' });
playerVisual.root.position.x = player.x;
cpuVisual.root.position.x = cpu.x;
cpuVisual.root.scale.setScalar(1);

// Presentation only: reads combat state and never writes it.
const presented = [player, cpu].map((fighter) => ({ fighter, motion: createMotion(), health: fighter.health, pending: null as AttackKind | null }));
function presentFighters(delta: number) {
  presented.forEach((side, index) => {
    const isPlayer = index === 0;
    const { fighter } = side;
    const other = isPlayer ? cpu : player;
    const id = isPlayer ? selection.player : selection.cpu;
    const visual = isPlayer ? playerVisual : cpuVisual;
    const pending = isPlayer ? playerPendingAttack : cpuPendingAttack;
    if (pending && pending !== side.pending) {
      const profile = getAttackProfile(pending, getFighter(id).attacks);
      // The remaining windup keeps the lunge in step with the moment the hit resolves.
      const startup = Math.max(0.01, isPlayer ? playerWindup : cpuWindup);
      startAttack(side.motion, { startup, active: profile.active, recovery: profile.recovery }, attackWeight(profile.damage), delta);
    } else if (!pending && side.pending) {
      cancelAttack(side.motion, delta);
      // The held special pose appears now that the blow is thrown, hit or miss.
      if (side.motion.attack && !ended && holdsSpecialPose(id) && usesSpecialPose(side.pending)) playCharacterAnimation(id, 'Special');
    }
    side.pending = pending;
    if (fighter.health < side.health) reactHit(side.motion, attackWeight(side.health - fighter.health), fighter.guarding);
    side.health = fighter.health;
    const pose = stepMotion(side.motion, delta, {
      speed: ended ? 0 : isPlayer ? playerVelocity : cpuVelocity,
      airborne: !fighter.grounded && !ended,
      guarding: fighter.guarding && !ended,
      defeated: fighter.health <= 0,
      victorious: ended && fighter.health > other.health
    });
    visual.shadow.position.x = fighter.x + pose.x * fighter.facing;
    // A mirror match shares one sprite: only the slot that currently holds it may pose it.
    const asset = characterAssets.get(id);
    if (asset?.root.parent === visual.root) asset.setPresentation({ ...pose, mirrored: isMirrored(fighter.facing) && !keepsArtOrientation(id, loadedCharacters.find((entry) => entry.source === visual.root)?.currentPose), rotation: -pose.lean * fighter.facing });
  });
}

type SpriteFighterEntry = {
  source: THREE.Group;
  model: THREE.Group;
  setCostume(name: string): boolean;
  setPose(pose: SpritePose): void;
  currentPose: SpritePose;
  lockUntil: number;
};
const loadedCharacters: SpriteFighterEntry[] = [];
const characterAssets = new Map<CharacterId, Awaited<ReturnType<typeof loadCharacter>>>();
let selection = { ...initialSelection };
let selectionBusy = false;
let fightActive = false;
let playerVelocity = 0;
let cpuVelocity = 0;
let stageGroup: THREE.Group | null = stageRuntime.group;
function playCharacterAnimation(name: CharacterId, clip: string) {
  const source = name === selection.player ? playerVisual.root : cpuVisual.root;
  const entry = loadedCharacters.find((item) => item.source === source);
  if (!entry) return;
  const pose: SpritePose =
    clip === 'Run' ? 'run' :
    clip === 'Walk' ? 'walk' :
    clip === 'Punch' ? 'punch' :
    clip === 'Kick' ? 'kick' :
    clip === 'Special' || clip === 'Super' ? 'special' :
    clip === 'Hit' ? 'hit' :
    clip === 'Knockdown' ? 'knockdown' :
    clip === 'Victory' ? 'victory' : 'idle';
  if ((pose === 'idle' || pose === 'walk') && !['idle', 'walk'].includes(entry.currentPose) && elapsed < entry.lockUntil) return;
  if (entry.currentPose === pose) return;
  if (holdsPose(name, pose, source === playerVisual.root ? playerPendingAttack : cpuPendingAttack)) return;
  entry.currentPose = pose;
  entry.lockUntil = elapsed + (pose === 'special' ? 0.82 : pose === 'knockdown' || pose === 'victory' ? 99 : pose === 'hit' ? 0.34 : pose === 'punch' || pose === 'kick' ? 0.46 : 0);
  entry.setPose(pose);
}
const assetStatus = document.querySelector<HTMLElement>('#asset-status');
const assetLoadResults: Partial<Record<CharacterId, { ok: boolean; message: string }>> = {};
function setAssetStatus(message: string, failed = false) {
  if (assetStatus) {
    assetStatus.textContent = message;
    assetStatus.classList.toggle('error', failed);
    assetStatus.classList.toggle('ok', !failed);
  }
}
function refreshAssetStatus() {
  const entries = Object.entries(assetLoadResults);
  const failures = entries.filter(([, result]) => result && !result.ok);
  const successes = entries.filter(([, result]) => result?.ok);
  if (failures.length) setAssetStatus(`ERRORE SPRITE: ${failures.map(([id, result]) => `${id} · ${result?.message}`).join(' | ')}`, true);
  else if (successes.length === 2) setAssetStatus('HD SPRITE: OK · 2/2');
  else setAssetStatus(`Caricamento HD Sprite… ${successes.length}/2`);
}
setAssetStatus('Caricamento HD Sprite…');

const keys = new Set<string>();
const impactEffects: Array<{ mesh: THREE.Mesh; life: number }> = [];
const smearEffects: Array<{ sprite: THREE.Sprite; life: number; duration: number; direction: number }> = [];
const impactFlashCanvas = document.createElement('canvas');
impactFlashCanvas.width = impactFlashCanvas.height = 128;
const impactFlashContext = impactFlashCanvas.getContext('2d');
if (impactFlashContext) {
  const gradient = impactFlashContext.createRadialGradient(64, 64, 2, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.22, 'rgba(255,245,210,.95)');
  gradient.addColorStop(0.58, 'rgba(255,180,90,.5)');
  gradient.addColorStop(1, 'rgba(255,120,40,0)');
  impactFlashContext.fillStyle = gradient;
  impactFlashContext.fillRect(0, 0, 128, 128);
  impactFlashContext.fillStyle = 'rgba(255,255,255,.9)';
  for (let i = 0; i < 12; i++) {
    impactFlashContext.save(); impactFlashContext.translate(64, 64); impactFlashContext.rotate(i * Math.PI / 6);
    impactFlashContext.fillRect(-2, -60, 4, 28); impactFlashContext.restore();
  }
}
const impactFlashTexture = new THREE.CanvasTexture(impactFlashCanvas);
impactFlashTexture.colorSpace = THREE.SRGBColorSpace;
const signatureEffects: Array<{ group: THREE.Group; life: number; duration: number; kind: 'chef' | 'belly' | 'pan' | 'impact' | 'ice' | 'slap' }> = [];
let audioContext: AudioContext | null = null;

function playImpact(kind: AttackKind, fighterId: CharacterId = selection.player) {
  if (muted) return;
  gameAudio.play('hit', fighterId);
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state === 'suspended') void audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    const isHeavy = ['special', 'belly_burst', 'forced_impact', 'pan_spin'].includes(kind);
    const base = isHeavy ? 95 : ['kick', 'grandpa_push'].includes(kind) ? 145 : 210;
    oscillator.type = isHeavy ? 'sawtooth' : 'triangle';
    oscillator.frequency.setValueAtTime(base, now);
    oscillator.frequency.exponentialRampToValueAtTime(42, now + 0.13);
    gain.gain.setValueAtTime(isHeavy ? 0.2 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.34 : 0.18));
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.36);
  } catch {
    // Audio is an enhancement; combat must remain playable if browser audio is unavailable.
  }
}

function spawnSmear(visual: FighterVisual, direction: number) {
  visual.root.updateMatrixWorld(true);
  const source = visual.body.children.find((child): child is THREE.Sprite => child instanceof THREE.Sprite);
  if (!source) return;
  const material = (source.material as THREE.SpriteMaterial).clone();
  material.color.set('#d8efff');
  material.opacity = 0.28;
  material.transparent = true;
  material.depthWrite = false;
  material.blending = THREE.AdditiveBlending;
  const ghost = new THREE.Sprite(material);
  ghost.center.copy(source.center);
  ghost.position.copy(source.getWorldPosition(new THREE.Vector3()));
  ghost.position.x -= direction * 0.22;
  ghost.position.z += 0.025;
  ghost.scale.copy(source.scale);
  ghost.renderOrder = 8;
  scene.add(ghost);
  smearEffects.push({ sprite: ghost, life: 0.14, duration: 0.14, direction });
}
function spawnImpact(x:number,y:number,z:number,kind:AttackKind){const colors:Record<AttackKind,string>={punch:'#ffd17a',kick:'#9edcff',special:'#ff612f',chef_grab:'#fff0c2',pan_spin:'#c7e7ff',forced_impact:'#ff4b32',belly_burst:'#ff8b38',campanian_punch:'#ff5a2e',grandpa_push:'#ffd17a'};const heavy=['special','belly_burst','forced_impact','pan_spin','campanian_punch'].includes(kind);const material=new THREE.MeshBasicMaterial({color:colors[kind],transparent:true,opacity:0.94,depthWrite:false});const mesh=new THREE.Mesh(new THREE.TorusGeometry(heavy?0.66:0.34,kind==='campanian_punch'||kind==='forced_impact'?0.07:0.035,8,32),material);mesh.position.set(x,y,z);mesh.rotation.y=Math.PI/2;scene.add(mesh);impactEffects.push({mesh,life:heavy?0.52:0.25});const flashMaterial=new THREE.MeshBasicMaterial({map:impactFlashTexture,color:colors[kind],transparent:true,opacity:0.92,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});const flash=new THREE.Mesh(new THREE.PlaneGeometry(heavy?1.9:1.2,heavy?1.9:1.2),flashMaterial);flash.position.set(x,y,z+0.035);flash.renderOrder=9;scene.add(flash);impactEffects.push({mesh:flash,life:heavy?0.28:0.17});if(kind==='pan_spin')spawnSignatureEffect(x,z,'pan');}
function spawnSignatureEffect(x:number,z:number,kind:'chef'|'belly'|'pan'|'impact'|'ice'|'slap'){const group=new THREE.Group();group.position.set(x,kind==='belly'?0.12:0.95,z);
if(kind==='slap'){for(let i=0;i<2;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(0.34+i*0.2,0.035,8,36),new THREE.MeshBasicMaterial({color:i?'#4fb4ff':'#ffffff',transparent:true,opacity:0.9,depthWrite:false}));group.add(ring);}for(let i=0;i<10;i++){const a=i/10*Math.PI*2;const ray=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.045,0.02),new THREE.MeshBasicMaterial({color:i%2?'#ffd36a':'#9fdcff',transparent:true,opacity:0.95,depthWrite:false}));ray.position.set(Math.cos(a)*0.78,Math.sin(a)*0.78,0);ray.rotation.z=a;group.add(ray);}}
else if(kind==='chef'){const steel=new THREE.MeshStandardMaterial({color:'#c4ced8',metalness:0.9,roughness:0.18,emissive:'#8b260c',emissiveIntensity:0.9});const pan=new THREE.Mesh(new THREE.CylinderGeometry(0.52,0.58,0.1,32),steel);pan.castShadow=true;group.add(pan);const handle=new THREE.Mesh(new THREE.BoxGeometry(0.78,0.075,0.12),steel);handle.position.set(0.62,0,0);group.add(handle);const sauce=new THREE.Mesh(new THREE.TorusGeometry(0.38,0.075,8,28),new THREE.MeshBasicMaterial({color:'#ff5a20',transparent:true,opacity:0.98}));sauce.position.y=0.12;group.add(sauce);for(let i=0;i<18;i++){const spark=new THREE.Mesh(new THREE.SphereGeometry(0.045+(i%3)*0.018,8,8),new THREE.MeshBasicMaterial({color:i%2?'#ffd36a':'#ff5529'}));const a=i/18*Math.PI*2;spark.position.set(Math.cos(a)*(0.55+(i%3)*0.12),0.15+(i%4)*0.12,Math.sin(a)*(0.55+(i%3)*0.12));group.add(spark);}for(let i=0;i<5;i++){const flame=new THREE.Mesh(new THREE.ConeGeometry(0.12+(i%2)*0.03,0.55+(i%2)*0.22,8),new THREE.MeshBasicMaterial({color:i%2?'#ff542b':'#ffb13f',transparent:true,opacity:0.88}));const a=i/5*Math.PI*2;flame.position.set(Math.cos(a)*0.48,0.5,Math.sin(a)*0.48);group.add(flame);}}
else if(kind==='pan'){const steel=new THREE.MeshStandardMaterial({color:'#cbd5df',metalness:0.92,roughness:0.16,emissive:'#28506c',emissiveIntensity:0.6});const disc=new THREE.Mesh(new THREE.TorusGeometry(0.48,0.075,10,36),steel);disc.rotation.x=Math.PI/2;group.add(disc);const handle=new THREE.Mesh(new THREE.BoxGeometry(0.8,0.065,0.09),steel);handle.position.x=0.68;group.add(handle);for(let i=0;i<3;i++){const trail=new THREE.Mesh(new THREE.TorusGeometry(0.72+i*0.16,0.018,6,36),new THREE.MeshBasicMaterial({color:'#a8ddff',transparent:true,opacity:0.72-i*0.16}));trail.rotation.set(0.35,i*0.35,0.15);group.add(trail);}}
else if(kind==='ice'){const iceMat=new THREE.MeshBasicMaterial({color:'#9feaff',transparent:true,opacity:0.92,blending:THREE.AdditiveBlending});for(let i=0;i<5;i++){const shard=new THREE.Mesh(new THREE.ConeGeometry(0.13+(i%2)*0.07,0.72+(i%3)*0.18,5),iceMat);const angle=(i/5)*Math.PI*2;shard.position.set(Math.cos(angle)*0.72,0.18+(i%2)*0.22,Math.sin(angle)*0.32);shard.rotation.z=angle-0.7;group.add(shard);}for(let i=0;i<3;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(0.58+i*0.22,0.025,6,36),new THREE.MeshBasicMaterial({color:'#d8f8ff',transparent:true,opacity:0.75-i*0.16,blending:THREE.AdditiveBlending}));ring.rotation.y=Math.PI/2;ring.rotation.z=i*0.38;group.add(ring);}}
else if(kind==='impact'){for(let i=0;i<16;i++){const spark=new THREE.Mesh(new THREE.SphereGeometry(0.045+(i%3)*0.018,8,8),new THREE.MeshBasicMaterial({color:i%2?'#ff4a26':'#ffbf55'}));const a=i/16*Math.PI*2;spark.position.set(Math.cos(a)*0.55,Math.sin(a)*0.55,0);group.add(spark);}}
else{for(let i=0;i<4;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(0.42+i*0.18,0.045,8,40),new THREE.MeshBasicMaterial({color:i%2?'#ffd17a':'#ff713f',transparent:true,opacity:0.9-i*0.14}));ring.rotation.x=Math.PI/2;ring.position.y=0.02+i*0.015;group.add(ring);}const core=new THREE.Mesh(new THREE.SphereGeometry(0.38,20,16),new THREE.MeshBasicMaterial({color:'#ff9b50',transparent:true,opacity:0.4}));core.scale.set(1.35,0.8,0.55);group.add(core);const flash=new THREE.Mesh(new THREE.CircleGeometry(1.3,32),new THREE.MeshBasicMaterial({color:'#fff0b0',transparent:true,opacity:0.32,side:THREE.DoubleSide}));flash.rotation.x=-Math.PI/2;flash.position.y=-0.04;group.add(flash);for(let i=0;i<22;i++){const ember=new THREE.Mesh(new THREE.SphereGeometry(0.035+(i%3)*0.015,6,6),new THREE.MeshBasicMaterial({color:i%2?'#ff532c':'#ffc15c'}));const a=i*2.399;const r=0.35+(i%5)*0.13;ember.position.set(Math.cos(a)*r,0.18+(i%4)*0.12,Math.sin(a)*r);group.add(ember);}}
scene.add(group);const duration=kind==='chef'||kind==='belly'?1.05:0.52;signatureEffects.push({group,life:duration,duration,kind});}
let elapsed = 0;
let cameraDistance = 10.8, cameraX = 0, cameraLookX = 0;
let animationFrameId = 0;
let cleanupStarted = false;
let remaining = 60;
let ended = false;
let paused = false;
let muted = gameAudio.isMuted();
let matchFinished = false;
let roundNumber = 1;
let playerRounds = 0;
let cpuRounds = 0;
let lastMatchOutcome: { winner: 'player' | 'cpu' | 'draw'; playerName: string; cpuName: string; playerRounds: number; cpuRounds: number } | null = null;
let messageUntil = 2.2;
let lastFrameTime = performance.now() / 1000;
let lastCpuAttack = 0;
let cpuAttackCount = 0;
let cpuWindup = 0;
let cpuPendingAttack: AttackKind | null = null;
let playerWindup = 0;
let playerPendingAttack: AttackKind | null = null;
let playerPendingSuper = false;
let resolvingPlayerAttack = false;
let cameraShake=0;let hitstopRemaining=0;let cameraZoom=0;
let cpuDifficulty: 'easy' | 'normal' | 'hard' = 'normal';
let playerSuperMeter = 0;
let comboStatusUntil = 0;
const combo = createComboState();
const message = document.querySelector<HTMLDivElement>('#round-message')!;
const timer = document.querySelector<HTMLSpanElement>('#round-timer')!;
const restart = document.querySelector<HTMLButtonElement>('#restart')!;
const pauseButton = document.querySelector<HTMLButtonElement>('#pause')!;
const soundButton = document.querySelector<HTMLButtonElement>('#sound')!;

const guardFill = document.querySelector<HTMLDivElement>('#player-guard')!;
const guardText = document.querySelector<HTMLElement>('#player-guard-text')!;
const cpuGuardFill = document.querySelector<HTMLDivElement>('#cpu-guard')!;
const cpuGuardText = document.querySelector<HTMLElement>('#cpu-guard-text')!;
const superFill = document.querySelector<HTMLDivElement>('#player-super')!;
const superText = document.querySelector<HTMLElement>('#player-super-text')!;
const comboStatus = document.querySelector<HTMLDivElement>('#combo-status')!;
const roundNumberLabel = document.querySelector<HTMLElement>('#round-number')!;
const scoreLine = document.querySelector<HTMLElement>('#score-line')!;
const difficultyButton = document.querySelector<HTMLButtonElement>('#difficulty')!;
const nextRoundButton = document.querySelector<HTMLButtonElement>('#next-round')!;
function updatePips() {
  for (const [id, won] of [['#player-pips', playerRounds], ['#cpu-pips', cpuRounds]] as const)
    document.querySelectorAll(`${id} i`).forEach((pip, index) => pip.classList.toggle('won', index < won));
}

function announce(title: string, subtitle: string, duration = 1.2) {
  // Round and result banners are large; in-fight calls stay small and out of the way.
  message.classList.toggle('major', duration >= 1.2);
  const titleNode = message.querySelector('span');
  const subtitleNode = message.querySelector('small');
  if (titleNode) titleNode.textContent = title;
  if (subtitleNode) subtitleNode.textContent = subtitle;
  message.classList.add('visible');
  messageUntil = elapsed + duration;
}
announce('FIGHT!', 'Preparati allo scontro', 2.2);

const previousHealth:Record<string,number>={};
function updateHealth(id:string,textId:string,fighter:FighterState){const bar=document.querySelector<HTMLDivElement>(id)!;const trail=document.querySelector<HTMLDivElement>(id==='#player-health'?'#player-health-trail':'#cpu-health-trail');const previous=previousHealth[id]??fighter.health;if(trail&&fighter.health<previous){trail.style.transition='none';trail.style.width=`${previous}%`;requestAnimationFrame(()=>{if(trail){trail.style.transition='';trail.style.width=`${fighter.health}%`;}});}else if(trail)trail.style.width=`${fighter.health}%`;previousHealth[id]=fighter.health;bar.style.width=`${fighter.health}%`;
  document.querySelector<HTMLElement>(textId)!.textContent = `${fighter.health} / 100`;
  bar.classList.toggle('critical', fighter.health <= 30);
}
function attack(kind: AttackKind) {
  if (!fightActive || ended || paused) return;
  if (ended || paused) return;
  if (!resolvingPlayerAttack) {
    if (playerPendingAttack || player.cooldown > 0 || player.stun > 0) return;
    if (!fightActive || ended || paused) return;
  if (kind === 'special' || kind === 'belly_burst') {
    const remaining = spendSuperMeter(playerSuperMeter);
    if (remaining === null) { announce('SUPER NON CARICA', 'Colpisci con pugni e calci per riempire la barra', 0.8); return; }
    playerSuperMeter = remaining;
    }
    playerPendingSuper = kind === 'special' || kind === 'belly_burst';
    playerPendingAttack = kind;
    playerWindup = getAttackProfile(kind,getFighter(selection.player).attacks).startup;
    playCharacterAnimation(selection.player, ['special', 'pan_spin', 'forced_impact'].includes(kind) ? 'Special' : ['kick', 'grandpa_push'].includes(kind) ? 'Kick' : 'Punch');
    return;
  }
  const multiplier = canHit(player, cpu, kind, getFighter(selection.player).attacks) ? registerComboInput(combo, kind, elapsed) : 1;
  if (applyAttack(player, cpu, kind, multiplier, getFighter(selection.player).attacks)) {
    player.cooldown = Math.max(0, player.cooldown - getAttackProfile(kind,getFighter(selection.player).attacks).startup);
    playerSuperMeter = chargeSuperMeter(playerSuperMeter, kind);
    comboStatus.textContent = multiplier > 1.2 ? 'COMBO SPECIALE ×1.5' : multiplier > 1 ? `COMBO ×${multiplier.toFixed(2)}` : '';
    comboStatusUntil = elapsed + 1.25;
    const heavyHit=['special','belly_burst','forced_impact','pan_spin','campanian_punch'].includes(kind);cameraShake=heavyHit?0.38:['kick','grandpa_push'].includes(kind)?0.22:0.12;if(heavyHit)hitstopRemaining=Math.max(hitstopRemaining,kind==='special'||kind==='belly_burst'?0.068:0.052);if(kind==='special')cameraZoom=3.5;
    playCharacterAnimation(selection.player, ['special', 'pan_spin', 'forced_impact'].includes(kind) ? 'Special' : ['kick', 'grandpa_push'].includes(kind) ? 'Kick' : 'Punch');
    spawnSmear(playerVisual, player.facing);
    playerVisual.arms[1].rotation.x = ['special', 'belly_burst', 'forced_impact', 'pan_spin'].includes(kind) ? -1.05 : ['kick', 'grandpa_push'].includes(kind) ? -0.65 : -0.85;
    playerVisual.arms[0].rotation.x = 0.18;
    const moveNames: Record<AttackKind, string> = { punch: 'PUGNO!', kick: 'CALCIO!', special: 'SUPER CHEF!', chef_grab: 'PRESA DELLO CHEF!', pan_spin: 'PADELLA ROTANTE!', forced_impact: 'IMPATTAMENTO FORZATO!', belly_burst: 'PANCIA D’URTO!', campanian_punch: 'PUGNO CAMPANO!', grandpa_push: 'SPINTA DEL NONNO!' };
    const shared = ['chef_grab', 'pan_spin', 'forced_impact'].indexOf(kind);
    const superName = kind === 'special' ? getFighter(selection.player).superName : getFighter(selection.player).moves[shared];
    announce(superName ? superName.toUpperCase() + '!' : moveNames[kind], 'Attacco a segno', 0.65);
    cpuVisual.body.rotation.z = -0.22 * player.facing;
    playerVisual.body.rotation.z = ['kick', 'grandpa_push'].includes(kind) ? -0.42 * player.facing : ['special', 'belly_burst', 'forced_impact', 'pan_spin'].includes(kind) ? -0.3 * player.facing : -0.18 * player.facing;
    playImpact(kind);
    if (['special', 'belly_burst', 'forced_impact', 'pan_spin'].includes(kind)) gameAudio.play('super', selection.player);
    spawnImpact((player.x + cpu.x) / 2, 1.45 + (player.z + cpu.z) / 2, 0.3, kind);
    if(kind==='special' && selection.player==='albi-sani')spawnSignatureEffect(player.x+player.facing*1.15,0.3,'ice');else if(kind==='special'&&selection.player!=='pasquale')spawnSignatureEffect(player.x+player.facing*(selection.player==='big-antonio'?1.5:1.15),0.3,selection.player==='big-antonio'?'slap':'chef');if(kind==='pan_spin')spawnSignatureEffect(player.x+player.facing*1.15,0.3,'pan');if(kind==='forced_impact'||kind==='campanian_punch')spawnSignatureEffect(player.x+player.facing*1.15,0.3,'impact');if(kind==='chef_grab')spawnImpact((player.x+cpu.x)/2,1.35,0.25,'chef_grab');
  } else if (player.cooldown <= 0) {
    announce('A VUOTO!', 'Avvicinati per colpire', 0.45);
    player.cooldown = Math.max(0, getWhiffRecovery(kind,getFighter(selection.player).attacks) - getAttackProfile(kind,getFighter(selection.player).attacks).startup);
  }
}
function resetRound() {
  Object.assign(player, createFighter(-3, 1));
  Object.assign(cpu, createFighter(3, -1));
  delete previousHealth['#player-health'];
  delete previousHealth['#cpu-health'];
  for (const side of presented) { side.motion = createMotion(); side.health = side.fighter.health; side.pending = null; }
  remaining = 60; elapsed = 0; ended = false; paused = false; matchFinished = false; lastCpuAttack = 0; cpuAttackCount = 0; cpuWindup = 0; cpuPendingAttack = null; playerWindup = 0; playerPendingAttack = null; playerPendingSuper = false; resolvingPlayerAttack = false; cameraShake = 0; keys.clear(); Object.assign(combo, createComboState());
  playerSuperMeter = 0;
  for (const entry of loadedCharacters) { entry.currentPose = 'idle'; entry.lockUntil = 0; entry.setPose('idle'); }
  roundNumberLabel.textContent = String(roundNumber).padStart(2, '0');
  scoreLine.textContent = `${playerRounds} — ${cpuRounds}`;
  updatePips();
  nextRoundButton.hidden = true;
  comboStatus.textContent = '';
  pauseButton.textContent = 'Ⅱ';
  pauseButton.setAttribute('aria-label', 'Metti in pausa');
  playerVisual.root.position.set(player.x, 0, 0.45);
  cpuVisual.root.position.set(cpu.x, 0, -0.15);
  announce('FIGHT', `ROUND ${roundNumber} · AL MEGLIO DI TRE`, 2);
  updateHealth('#player-health', '#player-health-text', player);
  updateHealth('#cpu-health', '#cpu-health-text', cpu);
  guardFill.style.width = `${player.guardMeter}%`;
  guardText.textContent = `DIFESA ${Math.round(player.guardMeter)}%`;
  guardFill.classList.toggle('critical', player.guardMeter < 30);
  cpuGuardFill.style.width = `${cpu.guardMeter}%`;
  cpuGuardText.textContent = `DIFESA ${Math.round(cpu.guardMeter)}%`;
  cpuGuardFill.classList.toggle('critical', cpu.guardMeter < 30);
  superFill.style.width = `${playerSuperMeter}%`;
  superFill.classList.toggle('ready', playerSuperMeter >= 100);
  superText.textContent = playerSuperMeter >= 100 ? 'SUPER READY · L' : `SUPER ${Math.round(playerSuperMeter)}%`;
  document.querySelector('.move-super')?.classList.toggle('ready', playerSuperMeter >= 100);
  superText.classList.toggle('ready', playerSuperMeter >= 100);
}
function resetMatch() {
  roundNumber = 1; playerRounds = 0; cpuRounds = 0;
  resetRound();
}
function nextRound() {
  if (matchFinished) { resetMatch(); return; }
  roundNumber = Math.min(3, roundNumber + 1);
  resetRound();
}
function togglePause() {
  if (ended) return;
  paused = !paused;
  keys.clear();
  pauseButton.textContent = paused ? '▶' : 'Ⅱ';
  pauseButton.setAttribute('aria-label', paused ? 'Riprendi partita' : 'Metti in pausa');
  if (paused) announce('PAUSA', 'Premi P o ▶ per riprendere', 999);
  else announce('FIGHT', 'La partita continua', 0.8);
}
function toggleSound() {
  muted = !muted;
  gameAudio.setMuted(muted);
  soundButton.textContent = muted ? '×' : '♫';
  soundButton.setAttribute('aria-label', muted ? 'Attiva audio' : 'Disattiva audio');
}
restart.addEventListener('click', resetMatch);
nextRoundButton.addEventListener('click', () => { if (ended) nextRound(); });
pauseButton.addEventListener('click', togglePause);
soundButton.addEventListener('click', toggleSound);
function setDifficulty(level: 'easy' | 'normal' | 'hard') {
  cpuDifficulty = level;
  difficultyButton.textContent = level === 'easy' ? 'CPU · FACILE' : level === 'hard' ? 'CPU · DIFFICILE' : 'CPU · NORMALE';
  difficultyButton.setAttribute('aria-label', `Difficoltà CPU: ${level}`);
  announce('DIFFICOLTÀ', level === 'easy' ? 'Allenamento rilassato' : level === 'hard' ? 'La CPU non farà sconti' : 'Sfida equilibrata', 1);
}
difficultyButton.addEventListener('click', () => setDifficulty(cpuDifficulty === 'easy' ? 'normal' : cpuDifficulty === 'normal' ? 'hard' : 'easy'));
const mainMenu=document.querySelector<HTMLElement>('#main-menu')!;const rosterPanel=document.querySelector<HTMLElement>('#roster-panel')!;const controlsPanel=document.querySelector<HTMLElement>('#controls-panel')!;
const rosterName=document.querySelector<HTMLElement>('#roster-name')!;const rosterDescription=document.querySelector<HTMLElement>('#roster-description')!;const rosterQuote=document.querySelector<HTMLElement>('#roster-quote')!;const rosterMoves=document.querySelector<HTMLElement>('#roster-moves')!;const costumeSelect=document.querySelector<HTMLSelectElement>('#costume-select')!;const costumeStatus=document.querySelector<HTMLElement>('#costume-status')!;let selectedSlot:FighterSlot='player';
const playerHudName=document.querySelector<HTMLElement>('.player-status .fighter-name')!;const cpuHudName=document.querySelector<HTMLElement>('.cpu-status .fighter-name')!;
function syncFighterHud(){const p=getFighter(selection.player),c=getFighter(selection.cpu);
  document.querySelector<HTMLImageElement>('#player-portrait')!.src=getHeadPath(p.id);document.querySelector<HTMLImageElement>('#cpu-portrait')!.src=getHeadPath(c.id);
  p.moves.slice(0,3).forEach((name,index)=>{document.querySelector<HTMLElement>('#move-'+'uio'[index])!.textContent=name;});
  document.querySelector<HTMLElement>('#move-l')!.textContent=p.superName??p.moves[3]??'Super';
  playerHudName.innerHTML=p.name.toUpperCase()+' <small>'+p.subtitle.toUpperCase()+'</small>';cpuHudName.innerHTML=c.name.toUpperCase()+' <small>'+c.subtitle.toUpperCase()+'</small>';}
async function chooseFighter(id:CharacterId,slot:FighterSlot=selectedSlot){if(selectionBusy)return;const definition=getFighter(id);if(!definition.available)return;selectionBusy=true;try{const next=updateSelection(selection,slot,id);let asset=characterAssets.get(id);if(!asset){asset=await loadCharacter(id);characterAssets.set(id,asset);}const target=slot==='player'?playerVisual.root:cpuVisual.root;for(let index=loadedCharacters.length-1;index>=0;index--){const entry=loadedCharacters[index];if(entry.source===target||entry.model===asset.root){entry.source.remove(entry.model);loadedCharacters.splice(index,1);}}if(asset.root.parent)asset.root.parent.remove(asset.root);target.add(asset.root);const costume=definition.costumes[0]??'classico';asset.setCostume(costume);asset.setPose('idle');const albiAsset=characterAssets.get('albi-sani');const albiIsActive=!!albiAsset&&(albiAsset.root.parent===playerVisual.root||albiAsset.root.parent===cpuVisual.root);if(albiIsActive&&albiAsset){const activeMaterial=albiAsset.sprite.material as THREE.SpriteMaterial;const activeTexture=activeMaterial.map;const validUv=!!activeTexture&&activeTexture.flipY===false&&activeTexture.wrapT===THREE.RepeatWrapping&&activeTexture.repeat.y===-1&&activeTexture.offset.y===1;if(validUv){mount!.dataset.albiSpriteOrientation='uv-repeat-y-negative';mount!.dataset.albiSpriteScaleY=String(albiAsset.sprite.scale.y);}else{mount!.dataset.albiSpriteOrientation='invalid';delete mount!.dataset.albiSpriteScaleY;}}else{delete mount!.dataset.albiSpriteOrientation;delete mount!.dataset.albiSpriteScaleY;}loadedCharacters.push({source:target,model:asset.root,setCostume:asset.setCostume,setPose:asset.setPose,currentPose:'idle',lockUntil:0});selection=next;mount!.dataset.playerFighter=selection.player;mount!.dataset.cpuFighter=selection.cpu;selectedSlot=slot;rosterName.textContent=(definition.name+' · '+definition.subtitle).toUpperCase();rosterDescription.textContent=definition.bio;rosterQuote.textContent=definition.quote;rosterMoves.textContent=definition.moves.join(' · ');costumeSelect.innerHTML=definition.costumes.map(value=>'<option value="'+value+'">'+value.toUpperCase()+'</option>').join('');costumeSelect.value=costume;costumeStatus.textContent='Costume '+costume+' applicato.';document.querySelectorAll<HTMLButtonElement>('[data-fighter]').forEach(button=>button.classList.toggle('selected',button.dataset.fighter===id));syncFighterHud();}catch(error){console.error('[Friends Fighters] Cambio personaggio non riuscito:',error);costumeStatus.textContent='Caricamento non riuscito.';}finally{selectionBusy=false;}}
void (async()=>{await chooseFighter(selection.player,'player');await chooseFighter(selection.cpu,'cpu');refreshAssetStatus();})();
document.querySelectorAll<HTMLButtonElement>('[data-fighter]').forEach(button=>button.addEventListener('click',()=>void chooseFighter(button.dataset.fighter as CharacterId)));
document.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(button=>button.addEventListener('click',()=>{selectedSlot=button.dataset.slot as FighterSlot;document.querySelectorAll('[data-slot]').forEach(item=>item.classList.toggle('selected',item===button));}));
async function loadStage(stageId:StageId){
 const definition=getStage(stageId);if(!definition.available)return;
 const nextStage: StageRuntime=stageId==='la-cucina'?buildLaCucinaStage():stageId==='piazza-delle-ancore'?buildPiazzaDelleAncoreStage():buildPaintedStage(PAINTED_STAGES[stageId]);
 if(stageGroup){scene.remove(stageGroup);stageGroup.traverse(object=>{
  if(object instanceof THREE.Mesh){object.geometry.dispose();const materials=Array.isArray(object.material)?object.material:[object.material];materials.forEach(material=>{const mapped=material as THREE.Material & {map?:THREE.Texture|null};mapped.map?.dispose();material.dispose();});}
  else if(object instanceof THREE.Sprite)object.material.dispose();
 });}
 stageRuntime.smokeTexture.dispose();stageRuntime.dispose?.();stageRuntime=nextStage;stoveSmoke=nextStage.stoveSmoke;
 stageGroup=nextStage.group;scene.add(stageGroup);
 scene.background=new THREE.Color(definition.background);scene.fog=new THREE.Fog(definition.fog,18,38);
 const backgroundLoaded=nextStage.backgroundLoaded?await nextStage.backgroundLoaded:false;
 if(backgroundLoaded&&nextStage.backdrop&&stageRuntime===nextStage){scene.background=nextStage.backdrop;mount!.dataset.activeStageBackdrop=definition.preview;}else delete mount!.dataset.activeStageBackdrop;
 if(stageId==='piazza-delle-ancore'&&backgroundLoaded){mount!.dataset.activeStageBackground='/assets/stages/piazza-delle-ancore/piazza-delle-ancore-bg.webp';mount!.dataset.activeStageTextureApplied='true';}
 else{delete mount!.dataset.activeStageBackground;delete mount!.dataset.activeStageTextureApplied;}
 mount!.dataset.activeStage=stageId;
 const label=document.querySelector<HTMLElement>('.arena-label');
 if(label)label.innerHTML='STAGE 01 <b>'+definition.name.toUpperCase()+'</b>';
 selection=updateStage(selection,stageId);
}
void loadStage('la-cucina');
document.querySelector<HTMLSelectElement>('#stage-select')?.addEventListener('change',event=>void loadStage((event.currentTarget as HTMLSelectElement).value as StageId));

const arcadeRoot=document.querySelector<HTMLElement>('#arcade-flow')!;
let flow:UiFlowState=initialUiFlow;let chosenPlayer:CharacterId='giovanni',chosenCpu:CharacterId='big-antonio';let chosenStage:StageId='la-cucina';let vsTimer:number|undefined;let vsDeadline=0;
function sendFlow(event:UiFlowEvent){flow=transitionUiFlow(flow,event);renderFlow();}
function card(id:string,name:string,sub:string,disabled:boolean,selected:boolean,img?:string){
 const isPlayer=chosenPlayer===id,isCpu=chosenCpu===id;
 const roles=(isPlayer&&isCpu?'<span class="role-badge dual"><i>P1</i><i>CPU</i></span>':isPlayer?'<span class="role-badge p1">P1</span>':isCpu?'<span class="role-badge cpu">CPU</span>':'');
 const portrait=img?'<img src="'+img+'" alt="" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="portrait-placeholder" hidden>'+name.slice(0,2).toUpperCase()+'</span>':'<span class="portrait-placeholder">'+name.slice(0,2).toUpperCase()+'</span>';
 return '<button class="arcade-choice'+(selected?' selected':'')+(disabled?' locked':'')+'" data-choice="'+id+'" '+(disabled?'disabled':'')+'>'+roles+portrait+'<span class="choice-caption"><b>'+name+'</b><small>'+(disabled?'PRESTO':sub)+'</small></span></button>';
}
function renderFlow(){
 arcadeRoot.innerHTML='';arcadeRoot.hidden=flow.screen==='fight';if(flow.screen==='fight'){fightActive=true;return;}fightActive=false;keys.clear();
 const p=document.createElement('div');p.className='arcade-panel';
 const back='<button class="arcade-back" data-action="back">← INDIETRO</button>';
 if(flow.screen==='menu')p.innerHTML='<div class="arcade-logo"><span>FF</span><div><small>THE FRIENDS ARENA</small><h1>FRIENDS<br>FIGHTERS</h1></div></div><div class="arcade-actions"><label class="nsfw-audio-control"><input id="nsfw-audio" type="checkbox" '+(gameAudio.isNsfwAllowed()?'checked':'')+'> Consenti audio contrassegnato NSFW</label><button class="arcade-primary" data-action="play">GIOCA ▶</button><button class="arcade-secondary" disabled>MULTIPLAYER <small>IN ARRIVO</small></button><button class="arcade-secondary" data-action="controls">COMANDI</button></div><p class="arcade-kicker">1 PLAYER · VS CPU · BEST OF THREE</p>';
 else if(flow.screen==='mode')p.innerHTML=back+'<p class="arcade-eyebrow">SCEGLI MODALITÀ</p><h2>COME VUOI GIOCARE?</h2><button class="arcade-primary wide" data-action="mode">ARCADE <small>PLAYER VS CPU</small></button><p class="arcade-note">Difficoltà CPU: <button data-action="difficulty">FACILE / NORMALE / DIFFICILE</button></p>';
 else if(flow.screen==='fighter-select')p.innerHTML=back+'<p class="arcade-eyebrow">SELEZIONE COMBATTENTI</p><h2>SCEGLI IL TUO FIGHTER</h2><div class="arcade-slot-tabs"><button data-slot="player" class="'+(selectedSlot==='player'?'selected':'')+'">PLAYER</button><button data-slot="cpu" class="'+(selectedSlot==='cpu'?'selected':'')+'">CPU</button></div><p class="arcade-note">Seleziona lo slot e il combattente.</p><div class="arcade-grid">'+Object.values(ROSTER).map(f=>card(f.id,f.name,f.subtitle,!f.available,(selectedSlot==='player'?chosenPlayer:chosenCpu)===f.id,f.available?getPortraitPath(f.id):undefined)).join('')+'</div><button class="arcade-primary wide" data-action="fighters-next">CONFERMA COMBATTENTI →</button>';
 else if(flow.screen==='stage-select')p.innerHTML=back+'<p class="arcade-eyebrow">ULTIMA SCELTA</p><h2>SELEZIONA L’ARENA</h2><div class="arcade-grid stage-grid">'+Object.values(STAGES).map(s=>card(s.id,s.name,s.subtitle,!s.available,chosenStage===s.id,s.preview)).join('')+'</div>';
 else if(flow.screen==='vs-screen'){const a=getFighter(flow.player),b=getFighter(flow.cpu),st=STAGES[flow.stage];p.className='arcade-panel vs-panel';p.innerHTML='<p class="arcade-eyebrow">NEXT MATCH</p><div class="vs-duel"><div class="vs-fighter">'+'<img src="'+getPortraitPath(a.id)+'" alt="'+a.name+'">'+'<b>'+a.name.toUpperCase()+'</b><small>PLAYER</small></div><strong class="vs-stamp">VS</strong><div class="vs-fighter">'+'<img src="'+getPortraitPath(b.id)+'" alt="'+b.name+'">'+'<b>'+b.name.toUpperCase()+'</b><small>CPU</small></div></div><div class="vs-stage">STAGE · '+st.name.toUpperCase()+'</div><button class="arcade-skip" data-action="skip">FIGHT! <small>SKIP · <span id="vs-count">2.0</span>s</small></button>';}
 else if(flow.screen==='result'){const outcome=lastMatchOutcome;const title=outcome?.winner==='player'?'VITTORIA!':outcome?.winner==='cpu'?'SCONFITTA':outcome?'PAREGGIO':'MATCH TERMINATO';const subtitle=outcome?(outcome.winner==='draw'?`${outcome.playerName} ${outcome.playerRounds} — ${outcome.cpuRounds} ${outcome.cpuName}`:`${outcome.winner==='player'?outcome.playerName:outcome.cpuName} VINCE (${outcome.playerRounds} — ${outcome.cpuRounds})`):'RIVINCITA?';p.innerHTML=`<p class="arcade-eyebrow">${title}</p><h2>${subtitle}</h2><button class="arcade-primary wide" data-action="rematch">REMATCH</button><button class="arcade-secondary wide" data-action="menu">MENU PRINCIPALE</button>`;}
 else p.innerHTML=back+'<h2>COMANDI</h2><p class="arcade-note">Movimento A/D · Salto W · Guardia S<br>Pugno J · Calcio K · Super L<br>Mosse U / I / O · Pausa P</p><button class="arcade-primary wide" data-action="menu">TORNA AL MENU</button>';
 arcadeRoot.appendChild(p);
 p.querySelector<HTMLInputElement>('#nsfw-audio')?.addEventListener('change',event=>gameAudio.setNsfwAllowed((event.currentTarget as HTMLInputElement).checked));
 p.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(b=>b.addEventListener('click',()=>void action(b.dataset.action!)));
 p.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach(b=>b.addEventListener('click',()=>{const v=b.dataset.choice!;if(flow.screen==='fighter-select'){if(selectedSlot==='player')chosenPlayer=v as CharacterId;else chosenCpu=v as CharacterId;renderFlow();}else if(flow.screen==='stage-select'&&STAGES[v as StageId].available){chosenStage=v as StageId;sendFlow({type:'SELECT_STAGE',stage:chosenStage});}}));
 p.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(b=>b.addEventListener('click',()=>{selectedSlot=b.dataset.slot as FighterSlot;renderFlow();}));
 if(flow.screen==='vs-screen'){p.addEventListener('click',(event)=>{if((event.target as HTMLElement).closest('button'))return;void beginFight();});countVs();}
}
async function action(a:string){
 if(a==='play')sendFlow({type:'PLAY'});else if(a==='mode'){selectedSlot='player';sendFlow({type:'SELECT_MODE',mode:'cpu'});}else if(a==='back')sendFlow({type:'BACK'});
 else if(a==='controls')sendFlow({type:'CONTROLS'});else if(a==='fighters-next')sendFlow({type:'SELECT_FIGHTERS',player:chosenPlayer,cpu:chosenCpu});
 else if(a==='skip')await beginFight();else if(a==='menu'){clearTimeout(vsTimer);fightActive=false;flow=initialUiFlow;renderFlow();}
 else if(a==='rematch')sendFlow({type:'REMATCH'});else if(a==='difficulty'){setDifficulty(cpuDifficulty==='easy'?'normal':cpuDifficulty==='normal'?'hard':'easy');renderFlow();}
}
function countVs(){clearTimeout(vsTimer);vsDeadline=performance.now()+2000;const tick=()=>{const left=Math.max(0,(vsDeadline-performance.now())/1000);const n=document.querySelector<HTMLElement>('#vs-count');if(n)n.textContent=left.toFixed(1);if(left<=0)void beginFight();else vsTimer=window.setTimeout(tick,50);};tick();}
async function beginFight(){if(flow.screen!=='vs-screen')return;clearTimeout(vsTimer);fightActive=false;await gameAudio.unlock();gameAudio.play('intro', flow.player);await loadStage(flow.stage);await chooseFighter(flow.player,'player');await chooseFighter(flow.cpu,'cpu');selection=updateStage(updateSelection(updateSelection(selection,'player',flow.player),'cpu',flow.cpu),flow.stage);resetMatch();sendFlow({type:'SKIP_VS'});}
window.addEventListener('keydown',e=>{if(flow.screen==='vs-screen'&&(e.key===' '||e.key==='Enter'||e.key==='Escape')){e.preventDefault();void beginFight();}});
renderFlow();

document.querySelector<HTMLButtonElement>('#open-roster')!.addEventListener('click',()=>{rosterPanel.hidden=false;controlsPanel.hidden=true;});document.querySelector<HTMLButtonElement>('#open-controls')!.addEventListener('click',()=>{controlsPanel.hidden=false;rosterPanel.hidden=true;});
document.querySelector<HTMLButtonElement>('#roster-back')!.addEventListener('click',()=>{rosterPanel.hidden=true;});document.querySelector<HTMLButtonElement>('#controls-back')!.addEventListener('click',()=>{controlsPanel.hidden=true;});
document.querySelector<HTMLButtonElement>('#menu-difficulty')!.addEventListener('click',(event)=>{const next=cpuDifficulty==='easy'?'normal':cpuDifficulty==='normal'?'hard':'easy';setDifficulty(next);(event.currentTarget as HTMLButtonElement).textContent=next==='easy'?'FACILE':next==='hard'?'DIFFICILE':'NORMALE';});
costumeSelect.addEventListener('change',()=>{const selected=loadedCharacters.find((entry)=>entry.source===(selectedSlot==='player'?playerVisual.root:cpuVisual.root));const ok=selected?.setCostume(costumeSelect.value)??false;costumeStatus.textContent=ok?'Costume '+costumeSelect.value+' applicato.':'Variante non presente: richiede una texture sprite dedicata per costume_'+costumeSelect.value+'.';});
document.querySelector<HTMLButtonElement>('#start-game')!.addEventListener('click',()=>{mainMenu.hidden=true;resetMatch();});
window.addEventListener('blur', () => { keys.clear(); player.guarding = false; });
window.addEventListener('pagehide', () => { keys.clear(); player.guarding = false; });
renderer.domElement.addEventListener('webglcontextlost', (event) => { event.preventDefault(); keys.clear(); if (!paused && !ended) togglePause(); announce('GRAFICA IN PAUSA', 'Ripristino del contesto 3D in corso', 999); });
renderer.domElement.addEventListener('webglcontextrestored', () => { lastFrameTime = performance.now() / 1000; announce('GRAFICA RIPRISTINATA', 'Puoi riprendere il combattimento', 1.4); });
document.addEventListener('visibilitychange', () => {
  keys.clear();
  if (document.hidden && !paused && !ended) togglePause();
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', ' '].includes(key)) event.preventDefault();
  keys.add(key);
  if (event.repeat) return;
  if (key === 'm') { toggleSound(); return; }
  if (!fightActive) return;
  if (key === 'p' || key === 'escape') { togglePause(); return; }
  if (key === 'r') { if (ended) nextRound(); else resetMatch(); return; }
  if (key === '1') { setDifficulty('easy'); return; }
  if (key === '2') { setDifficulty('normal'); return; }
  if (key === '3') { setDifficulty('hard'); return; }
  if (ended || paused || player.health <= 0) return;
  if (key === 's' || key === 'shift') { if (!player.guarding && player.guardMeter > 0) gameAudio.play('guard', selection.player); player.guarding = player.guardMeter > 0; }
  if (key === 'j') attack('punch');
  if (key === 'k') attack('kick');
  if (key === 'l') attack('special');
  if (key === 'u') attack('chef_grab');
  if (key === 'i') attack('pan_spin');
  if (key === 'o') attack('forced_impact');
  if (key === 'w' || key === 'arrowup') jumpFighter(player);
});
window.addEventListener('keyup', (event) => { keys.delete(event.key.toLowerCase()); if (event.key.toLowerCase() === 's' || event.key === 'Shift') player.guarding = false; });
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((button) => {
  const key = button.dataset.key!;
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (!fightActive || ended || paused || player.health <= 0) return;
    if (key === 'j') attack('punch');
    else if (key === 'k') attack('kick');
    else if (key === 'l') attack('special');
    else if (key === 'u') attack('chef_grab');
    else if (key === 'i') attack('pan_spin');
    else if (key === 'o') attack('forced_impact');
    else if (key === 'w') jumpFighter(player);
    else if (key === 's') { if (!player.guarding && player.guardMeter > 0) gameAudio.play('guard', selection.player); keys.add(key); player.guarding = player.guardMeter > 0; }
    else keys.add(key);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => { keys.delete(key); if (key === 's') player.guarding = false; });
});

function animate() {
  animationFrameId = requestAnimationFrame(animate);
  const now = performance.now() / 1000;
  const frameDelta=sanitizeDelta(now-lastFrameTime,0.04);lastFrameTime=now;hitstopRemaining=Math.max(0,hitstopRemaining-frameDelta);const delta=hitstopRemaining>0?0:frameDelta;
  if (fightActive && !paused) elapsed += delta;
  if (fightActive && !ended && !paused) {
    playerVelocity = 0; cpuVelocity = 0;
    remaining = Math.max(0, remaining - delta);
    player.guarding = (keys.has('s') || keys.has('shift')) && player.guardMeter > 0;
    const playerXBefore = player.x;
    moveFighter(player, (keys.has('a') || keys.has('arrowleft') ? -1 : 0) + (keys.has('d') || keys.has('arrowright') ? 1 : 0), delta * (player.guarding ? 0.35 : 1));
    playerVelocity = delta > 0 ? Math.abs(player.x - playerXBefore) / delta : 0;
    tickFighter(player, delta); tickFighter(cpu, delta);
    resolveFighterOverlap(player, cpu);
    const distance = Math.abs(cpu.x - player.x);
    if (playerPendingAttack) {
      if (player.health <= 0 || cpu.health <= 0 || player.stun > 0) {
        if (playerPendingSuper) playerSuperMeter = 100;
        playerPendingSuper = false;
        playerPendingAttack = null;
        playerWindup = 0;
      } else {
        playerWindup -= delta;
        if (playerWindup <= 0) {
          const playerMove = playerPendingAttack;
          playerPendingSuper = false;
          playerPendingAttack = null;
          playerWindup = 0;
          resolvingPlayerAttack = true;
          attack(playerMove);
          resolvingPlayerAttack = false;
        }
      }
    }
    if (cpu.health > 0 && player.health > 0) {
      if (cpu.stun > 0) {
        cpuPendingAttack = null;
        cpuWindup = 0;
      } else if (distance > 1.55) {
        const cpuXBefore = cpu.x;
        moveFighter(cpu, player.x > cpu.x ? 1 : -1, delta * (cpuDifficulty === 'easy' ? 0.48 : cpuDifficulty === 'hard' ? 0.78 : 0.62));
        cpuVelocity = delta > 0 ? Math.abs(cpu.x - cpuXBefore) / delta : 0;
        cpuPendingAttack = null;
        cpuWindup = 0;
      } else if (cpuPendingAttack) {
        cpuWindup -= delta;
        if (cpuWindup <= 0) {
          const cpuMove = cpuPendingAttack;
          playCharacterAnimation(selection.cpu, cpuMove === 'belly_burst' ? 'Special' : cpuMove === 'grandpa_push' ? 'Kick' : 'Punch');
          spawnSmear(cpuVisual, cpu.facing);
          cpuPendingAttack = null;
          lastCpuAttack = elapsed;
          cpuAttackCount++;
          const cpuHit = applyAttack(cpu, player, cpuMove, cpuDifficulty === 'easy' ? 0.78 : cpuDifficulty === 'hard' ? 1.12 : 1, getFighter(selection.cpu).attacks);
          if (cpuHit) {
            cpu.cooldown = Math.max(0, cpu.cooldown - getAttackProfile(cpuMove,getFighter(selection.cpu).attacks).startup);
            playCharacterAnimation(selection.player, 'Hit');
            playerVisual.body.rotation.z = 0.2 * cpu.facing;
            playerVisual.arms[0].rotation.x=-0.45;cameraShake=cpuMove==='belly_burst'?0.42:cpuMove==='campanian_punch'?0.27:0.2;if(['belly_burst','campanian_punch'].includes(cpuMove))hitstopRemaining=Math.max(hitstopRemaining,cpuMove==='belly_burst'?0.068:0.052);if(cpuMove==='belly_burst')cameraZoom=2.8;
            playImpact(cpuMove, selection.cpu); spawnImpact((player.x + cpu.x) / 2, 1.4 + (player.z + cpu.z) / 2, 0.25, cpuMove);
            if (cpuMove === 'belly_burst') spawnSignatureEffect(cpu.x + cpu.facing * 1.1, -0.15, 'belly');
          } else {
            // A whiff still has recovery, so jumping away cannot bait an endless attack loop.
            cpu.cooldown = Math.max(0, getWhiffRecovery(cpuMove,getFighter(selection.cpu).attacks) - getAttackProfile(cpuMove,getFighter(selection.cpu).attacks).startup);
          }
        }
      } else if (elapsed - lastCpuAttack > (cpuDifficulty === 'easy' ? 1.65 : cpuDifficulty === 'hard' ? 0.82 : 1.15) && cpu.cooldown <= 0) {
        cpu.facing = player.x > cpu.x ? 1 : -1;
        cpuPendingAttack = cpuAttackCount % 5 === 4 ? 'belly_burst' : cpuAttackCount % 3 === 0 ? 'campanian_punch' : 'grandpa_push';
        cpuWindup = getAttackProfile(cpuPendingAttack,getFighter(selection.cpu).attacks).startup;
        playCharacterAnimation(selection.cpu, cpuPendingAttack === 'belly_burst' ? 'Special' : cpuPendingAttack === 'grandpa_push' ? 'Kick' : 'Punch');
        cpuVisual.arms[0].rotation.x = -0.55;
        announce('ATTENZIONE!', getFighter(selection.cpu).name+' prepara un attacco', 0.55);
      }
    }
    playerVisual.root.position.set(player.x, player.z, 0.45);
    cpuVisual.root.position.set(cpu.x, cpu.z, -0.15);
    playerVisual.shadow.position.set(player.x, 0.018, 0.45);
    cpuVisual.shadow.position.set(cpu.x, 0.018, -0.15);
    playerVisual.shadow.scale.setScalar(1 - Math.min(player.z * 0.08, 0.42));
    cpuVisual.shadow.scale.setScalar(1 - Math.min(cpu.z * 0.08, 0.42));
    (playerVisual.shadow.material as THREE.MeshBasicMaterial).opacity = 0.34 - Math.min(player.z * 0.06, 0.2);
    (cpuVisual.shadow.material as THREE.MeshBasicMaterial).opacity = 0.34 - Math.min(cpu.z * 0.06, 0.2);
    // Keep combat direction and rendered sprite direction synchronized for both slots.
    player.facing = cpu.x >= player.x ? 1 : -1;
    cpu.facing = player.x >= cpu.x ? 1 : -1;
    playerVisual.root.scale.x = getRootFacingScale(player.facing);
    cpuVisual.root.scale.x = getRootFacingScale(cpu.facing);
    playerVisual.body.rotation.z = THREE.MathUtils.damp(playerVisual.body.rotation.z, 0, 10, delta);
    cpuVisual.body.rotation.z = THREE.MathUtils.damp(cpuVisual.body.rotation.z, 0, 10, delta);
    for (const arm of playerVisual.arms) arm.rotation.x = THREE.MathUtils.damp(arm.rotation.x, 0, 9, delta);
    if (cpuPendingAttack) cpuVisual.arms[0].rotation.x = -0.62;
    else for (const arm of cpuVisual.arms) arm.rotation.x = THREE.MathUtils.damp(arm.rotation.x, 0, 9, delta);
    const walk = Math.sin(elapsed * 10) * 0.08;
    playCharacterAnimation(selection.player, playerVelocity > 3.2 ? 'Run' : playerVelocity > 0.12 ? 'Walk' : 'Idle');
    playCharacterAnimation(selection.cpu, cpuVelocity > 3.2 ? 'Run' : cpuVelocity > 0.12 ? 'Walk' : 'Idle');
    playerVisual.legs[0].rotation.x = keys.size ? walk : 0;
    playerVisual.legs[1].rotation.x = keys.size ? -walk : 0;
    cpuVisual.legs[0].rotation.x = distance > 1.6 ? walk * 0.7 : 0;
    cpuVisual.legs[1].rotation.x = distance > 1.6 ? -walk * 0.7 : 0;
    if (remaining <= 0 || player.health <= 0 || cpu.health <= 0) {
      if (player.health <= 0) {
        gameAudio.play('ko', selection.player);
        playCharacterAnimation(selection.player, 'Knockdown');
      } else if (cpu.health <= 0) {
        gameAudio.play('ko', selection.cpu);
        playCharacterAnimation(selection.cpu, 'Knockdown');
      }
      if (player.health > cpu.health) playCharacterAnimation(selection.player, 'Victory');
      else if (cpu.health > player.health) playCharacterAnimation(selection.cpu, 'Victory');
      ended = true;
      const playerName = getFighter(selection.player).name.toUpperCase();
      const cpuName = getFighter(selection.cpu).name.toUpperCase();
      const winner = player.health === cpu.health ? 'PAREGGIO' : player.health > cpu.health ? `${playerName} VINCE!` : `${cpuName} VINCE!`;
      if (player.health > cpu.health) playerRounds++;
      else if (cpu.health > player.health) cpuRounds++;
      scoreLine.textContent = `${playerRounds} — ${cpuRounds}`;
      updatePips();
      matchFinished = playerRounds === 2 || cpuRounds === 2 || roundNumber >= 3;
      announce(matchFinished ? (playerRounds > cpuRounds ? 'MATCH VINTO!' : cpuRounds > playerRounds ? `${cpuName} VINCE IL MATCH!` : 'MATCH IN PARITÀ') : winner, matchFinished ? 'Premi R per ricominciare' : 'Premi R o il pulsante per continuare', 999);
      nextRoundButton.hidden = matchFinished;
      if (matchFinished) {
        lastMatchOutcome = {
          winner: playerRounds > cpuRounds ? 'player' : cpuRounds > playerRounds ? 'cpu' : 'draw',
          playerName,
          cpuName,
          playerRounds,
          cpuRounds
        };
        fightActive = false;
        flow = { screen: 'result', player: selection.player, cpu: selection.cpu, stage: selection.stage };
        renderFlow();
      }
    }
    if (elapsed > messageUntil && !ended && !paused) message.classList.remove('visible');
  }
  if (!paused && comboStatus.textContent && elapsed > comboStatusUntil) comboStatus.textContent = '';
  for (let i = signatureEffects.length - 1; i >= 0; i--) {
    if (paused) break;
    const effect = signatureEffects[i];
    effect.life -= delta;
    const progress = 1 - Math.max(0, effect.life) / effect.duration;
    const pulse=effect.kind==='chef'?1+progress*1.25:effect.kind==='belly'?0.75+progress*2.1:0.8+progress*1.9;
    effect.group.scale.setScalar(pulse);
    effect.group.rotation.y+=delta*(effect.kind==='chef'||effect.kind==='pan'?17:2.2);
    effect.group.position.y=(effect.kind==='belly'?0.12:effect.kind==='slap'?1.6:0.85)+Math.sin(progress*Math.PI)*(effect.kind==='belly'?0.1:0.42);
    effect.group.traverse((object) => {
      if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshBasicMaterial) {
        object.material.opacity = Math.max(0, 0.9 * (1 - progress));
      }
    });
    if (effect.life <= 0) {
      scene.remove(effect.group);
      effect.group.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
          else object.material.dispose();
        }
      });
      signatureEffects.splice(i, 1);
    }
  }
  for (let i = impactEffects.length - 1; i >= 0; i--) {
    if (paused) break;
    const effect = impactEffects[i];
    effect.life -= delta;
    const material = effect.mesh.material as THREE.MeshBasicMaterial;
    material.opacity=Math.max(0,effect.life/0.52);
    effect.mesh.scale.multiplyScalar(1 + delta * 3.2);
    if (effect.life <= 0) {
      scene.remove(effect.mesh);
      effect.mesh.geometry.dispose();
      material.dispose();
      impactEffects.splice(i, 1);
    }
  }
  for (let i = smearEffects.length - 1; i >= 0; i--) {
    const effect = smearEffects[i];
    effect.life -= delta;
    const progress = Math.max(0, effect.life / effect.duration);
    const material = effect.sprite.material as THREE.SpriteMaterial;
    material.opacity = 0.28 * progress;
    effect.sprite.position.x -= effect.direction * delta * 1.5;
    effect.sprite.scale.multiplyScalar(1 + delta * 1.1);
    if (effect.life <= 0) {
      scene.remove(effect.sprite);
      material.dispose();
      smearEffects.splice(i, 1);
    }
  }
  for (const puff of stoveSmoke) {
    const phase = elapsed * 0.72 + puff.phase;
    puff.sprite.position.y = 1.72 + ((elapsed * 0.24 + puff.phase) % 1.1);
    puff.sprite.position.x = puff.originX + Math.sin(phase) * 0.11;
    (puff.sprite.material as THREE.SpriteMaterial).opacity = 0.075 + (Math.sin(phase * 1.3) + 1) * 0.035;
  }
  timer.textContent = String(Math.ceil(remaining)).padStart(2, '0');
  updateHealth('#player-health', '#player-health-text', player);
  updateHealth('#cpu-health', '#cpu-health-text', cpu);
  guardFill.style.width = `${player.guardMeter}%`;
  guardText.textContent = `DIFESA ${Math.round(player.guardMeter)}%`;
  guardFill.classList.toggle('critical', player.guardMeter < 25);
  cpuGuardFill.style.width = `${cpu.guardMeter}%`;
  cpuGuardText.textContent = `DIFESA ${Math.round(cpu.guardMeter)}%`;
  cpuGuardFill.classList.toggle('critical', cpu.guardMeter < 25);
  superFill.style.width = `${playerSuperMeter}%`;
  superFill.classList.toggle('ready', playerSuperMeter >= 100);
  superText.textContent = playerSuperMeter >= 100 ? 'SUPER READY · L' : `SUPER ${Math.round(playerSuperMeter)}%`;
  document.querySelector('.move-super')?.classList.toggle('ready', playerSuperMeter >= 100);
  superText.classList.toggle('ready', playerSuperMeter >= 100);
  if (!paused) presentFighters(delta);
  cameraShake = Math.max(0, cameraShake - delta * 1.8);
  cameraZoom = THREE.MathUtils.damp(cameraZoom, 0, 4.5, frameDelta);
  const distanceFov = THREE.MathUtils.clamp((Math.abs(cpu.x - player.x) - 3.2) * 1.4, 0, 4);
  const stageFov = selection.stage==='piazza-delle-ancore'?43:36;
  const framing = frameFighters({ playerX: player.x, cpuX: cpu.x, aspect: camera.aspect, baseFov: stageFov });
  cameraDistance = THREE.MathUtils.damp(cameraDistance, framing.distance, 4, frameDelta);
  cameraX = THREE.MathUtils.damp(cameraX, framing.x, 3, frameDelta);
  cameraLookX = THREE.MathUtils.damp(cameraLookX, framing.lookX, 3, frameDelta);
  camera.fov = THREE.MathUtils.damp(camera.fov, framing.fov + distanceFov - cameraZoom, 5, frameDelta);
  camera.updateProjectionMatrix();
  camera.position.set(cameraX + Math.sin(elapsed * 83) * cameraShake, 1.48 + 2.72 * (cameraDistance / 10.8) + Math.cos(elapsed * 71) * cameraShake * 0.32, cameraDistance);
  camera.lookAt(cameraLookX, 1.48, 0);
  // Painted arenas lower the whole shot without changing its perspective.
  applyScreenDrop(camera, stageRuntime.screenDrop);
  // Fog follows the camera so a pulled-back phone shot does not wash out the arena.
  if (scene.fog instanceof THREE.Fog) { scene.fog.near = 18 + cameraDistance - 10.8; scene.fog.far = 38 + cameraDistance - 10.8; }
  if (!paused) {
    playerPhysicsBody.setNextKinematicTranslation({ x: player.x, y: 1.45 + player.z, z: 0.45 });
    cpuPhysicsBody.setNextKinematicTranslation({ x: cpu.x, y: 1.45 + cpu.z, z: -0.15 });
    physicsWorld.timestep = Math.max(1 / 120, Math.min(frameDelta, 1 / 30));
    physicsWorld.step();
    // Rapier keeps 3D fighter volumes and ring bounds in sync with the authoritative combat state.
    physicsWorld.contactPair(playerPhysicsCollider, cpuPhysicsCollider, () => { /* reserved for frame-synchronized hit/hurtbox diagnostics */ });
  }
  stageRuntime.animate?.(now);
  stageRuntime.frame?.(camera, cameraLookX);
  renderer.render(scene, camera);
}

function resize() {
  const width = mount!.clientWidth || 1;
  const height = mount!.clientHeight || 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 600 ? 1.35 : 1.8));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(mount);
function disposeStageResources() {
  stageRuntime.group.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        const mapped = material as THREE.Material & { map?: THREE.Texture | null };
        mapped.map?.dispose();
        material.dispose();
      });
    } else if (object instanceof THREE.Sprite) {
      object.material.dispose();
    }
  });
  stageRuntime.smokeTexture.dispose();
  stageRuntime.dispose?.();
}
function cleanupGame() {
  if (cleanupStarted) return;
  cleanupStarted = true;
  cancelAnimationFrame(animationFrameId);
  resizeObserver.disconnect();
  gameAudio.dispose();
  if (audioContext && audioContext.state !== 'closed') void audioContext.close();
  for (const asset of characterAssets.values()) {
    asset.root.removeFromParent();
    asset.dispose();
  }
  characterAssets.clear();
  loadedCharacters.length = 0;
  for (const visual of [playerVisual, cpuVisual]) {
    scene.remove(visual.root, visual.shadow);
    visual.shadow.geometry.dispose();
    (visual.shadow.material as THREE.Material).dispose();
  }
  for (const effect of impactEffects) {
    effect.mesh.geometry.dispose();
    (effect.mesh.material as THREE.Material).dispose();
  }
  for (const effect of smearEffects) (effect.sprite.material as THREE.Material).dispose();
  for (const effect of signatureEffects) effect.group.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
      else object.material.dispose();
    }
  });
  impactFlashTexture.dispose();
  disposeStageResources();
  physicsWorld.free();
  renderer.dispose();
}
window.addEventListener('pagehide', cleanupGame, { once: true });
resize();
animate();