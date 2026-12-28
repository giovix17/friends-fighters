import * as THREE from 'three';
import { createGameAudio } from './audio';
import { loadCharacter, type SpritePose } from './characterLoader';
import { getRootFacingScale, isMirrored } from './spriteOrientation';
import { attackWeight, cancelAttack, createMotion, reactHit, startAttack, stepMotion } from './fighterMotion';
import { floorShadow } from './spriteFrame';
import { fighterDepth, frameFighters, lyingMargin } from './cameraFraming';
import { combatSetup, getFighter, getHeadPath, getPortraitPath, ROSTER, type CharacterId } from './roster';
import { holdsPose, keepsCurrentPose, holdsSpecialPose, keepsArtOrientation, usesSpecialPose } from './signatureMoves';
import { STAGES } from './stages';
import { initialUiFlow, transitionUiFlow, type UiFlowState, type UiFlowEvent } from './uiFlow';
import { getStage, type StageId } from './stages';
import { buildPiazzaDelleAncoreStage } from './stages/piazzaDelleAncore';
import { applyScreenDrop, buildPaintedStage, PAINTED_STAGES } from './stages/paintedStage';
import { initialSelection, selectFighter as updateSelection, selectStage as updateStage, type FighterSlot } from './selection';
import { getAttackProfile, sanitizeDelta, createFighter, getHealthRatio, MAX_HEALTH, tickFighter, type AttackKind, type FighterState } from './combat';
import './style.css';
import './ui.css';
import { createFight, stepFight, type Action, type Fight, type FightEvent, type FightInput } from './fight';
import { CPU_TUNING, createBrain, think } from './cpuBrain';
import { createHazard, stepHazard, HAZARD_HEIGHT, type HazardEvent } from './arenaEvent';
import { createSynth } from './synth';
import { stickKeys } from './touchStick';
import { roundHint, superReady, pauseHint } from './deviceText';

// Voice event assets are declared in public/assets/audio/giovanni/manifest.json.
const gameAudio = createGameAudio();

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
  // A soft blob: dense under the feet, fading out to nothing.
  const blob = document.createElement('canvas');
  blob.width = blob.height = 128;
  const brush = blob.getContext('2d')!;
  const fade = brush.createRadialGradient(64, 64, 8, 64, 64, 64);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.68, 'rgba(0,0,0,.82)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  brush.fillStyle = fade; brush.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blob), transparent: true, opacity: 0.55, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.018, 0);
  scene.add(shadow);
  scene.add(root);
  return { root, body, arms, legs, shadow, name };
}
const player = createFighter(-3, 1);
const cpu = createFighter(3, -1);
const playerVisual = createFighterVisual('Giovanni', { outfit: '#f0eee8', accent: '#24262d', skin: '#d6a17d', hair: '#30231f' });
const cpuVisual = createFighterVisual('Big Antonio', { outfit: '#792d3b', accent: '#b89b69', skin: '#d6a17d', hair: '#dedbd3' });
playerVisual.root.position.x = player.x;
cpuVisual.root.position.x = cpu.x;
cpuVisual.root.scale.setScalar(1);

// Presentation only: reads combat state and never writes it.
const presented = [player, cpu].map((fighter) => ({ fighter, motion: createMotion(), health: fighter.health, pending: null as AttackKind | null, down: 0, spin: 0, lunge: 0, roll: 0, offset: { x: 0, y: 0 } }));
function presentFighters(delta: number) {
  presented.forEach((side, index) => {
    const isPlayer = index === 0;
    const { fighter } = side;
    const other = isPlayer ? cpu : player;
    const id = isPlayer ? selection.player : selection.cpu;
    const visual = isPlayer ? playerVisual : cpuVisual;
    const pending = fight.sides[index].pending;
    if (pending && pending !== side.pending) {
      const profile = getAttackProfile(pending, getFighter(id).attacks);
      // The remaining windup keeps the lunge in step with the moment the hit resolves.
      const startup = Math.max(0.01, fight.sides[index].windup);
      startAttack(side.motion, { startup, active: profile.active, recovery: profile.recovery }, attackWeight(profile.damage), delta);
    } else if (!pending && side.pending) {
      cancelAttack(side.motion, delta);
      // The held special pose appears now that the blow is thrown, hit or miss.
      if (side.motion.attack && !ended && holdsSpecialPose(id) && usesSpecialPose(side.pending)) playCharacterAnimation(index as 0 | 1, 'Special');
    }
    side.pending = pending;
    if (fighter.health < side.health) reactHit(side.motion, attackWeight(side.health - fighter.health), fighter.guarding);
    side.health = fighter.health;
    const pose = stepMotion(side.motion, delta, {
      speed: ended ? 0 : isPlayer ? playerVelocity : cpuVelocity,
      airborne: !fighter.grounded && !ended,
      guarding: fighter.guarding && !ended,
      defeated: fighter.health <= 0,
      victorious: ended && !finale && fighter.health > other.health
    });
    visual.shadow.position.x = fighter.x + pose.x * fighter.facing;
    side.offset = { x: pose.x, y: pose.y }; // anything worn has to move with the drawing
    // Giovanni has no lying-down art, so his knockout falls backwards from the feet.
    side.down = fighter.health <= 0 && (id === 'giovanni' || id === 'enzo') ? Math.min(1, side.down + delta * 6) : 0;
    const fall = side.down * side.down;
    // A mirror match shares one sprite: only the slot that currently holds it may pose it.
    const asset = characterAssets.get(`${index}:${id}`);
    side.roll = Math.max(0, side.roll - delta);
    const rolling = fight.sides[index].dash !== null || side.roll > 0;
    side.spin = rolling ? side.spin + delta * 17 : 0;
    // The head moves nod towards the opponent: the drawing tips, nothing is redrawn.
    const nod = pending === 'headbutt' || side.lunge > 0 ? 0.34 : pending === 'bald_ray' ? 0.24 : 0;
    side.lunge = Math.max(0, side.lunge - delta);
    if (rolling) playCharacterAnimation(index as 0 | 1, 'Run');
    if (asset?.root.parent === visual.root) asset.setPivot(rolling ? 0.4 : 0);
    if (asset?.root.parent === visual.root) asset.setPresentation({ ...pose, mirrored: isMirrored(fighter.facing) && !keepsArtOrientation(id, loadedCharacters.find((entry) => entry.source === visual.root)?.currentPose), rotation: -pose.lean * fighter.facing + fighter.facing * fall * 1.42 - fighter.facing * (nod + side.spin), x: pose.x + (side.lunge > 0 ? 0.3 : 0), y: pose.y + fall * 0.5, scaleY: pose.scaleY * (rolling ? 0.82 : 1) });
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
const characterAssets = new Map<string, Awaited<ReturnType<typeof loadCharacter>>>();
let selection = { ...initialSelection };
let chooseQueue: Promise<void> = Promise.resolve();
let fightActive = false;
let playerVelocity = 0;
let cpuVelocity = 0;
let stageGroup: THREE.Group | null = stageRuntime.group;
function playCharacterAnimation(slot: 0 | 1, clip: string, fromLocomotion = false) {
  if ((fight.sides[slot].dash || presented[slot].roll > 0) && clip !== 'Run' && clip !== 'Hit' && clip !== 'Knockdown') return; // still rolling
  const name = slot ? selection.cpu : selection.player;
  const source = slot ? cpuVisual.root : playerVisual.root;
  const entry = loadedCharacters.find((item) => item.source === source);
  if (!entry) return;
  const pose: SpritePose =
    clip === 'Run' ? 'run' :
    clip === 'Walk' ? 'walk' :
    clip === 'Punch' ? 'punch' :
    clip === 'Kick' ? 'kick' :
    clip === 'Special' || clip === 'Super' ? 'special' :
    clip === 'Pizza' ? 'pizza' :
    clip === 'Spaghetti' ? 'spaghetti' :
    clip === 'Drill' ? 'drill' :
    clip === 'Hit' ? 'hit' :
    clip === 'Knockdown' ? 'knockdown' :
    clip === 'Victory' ? 'victory' : 'idle';
  if (keepsCurrentPose(entry.currentPose, pose, elapsed < entry.lockUntil || fight.sides[slot].pending !== null || fight.sides[slot].active !== null, fromLocomotion)) return;
  if (entry.currentPose === pose) return;
  if (holdsPose(name, pose, fight.sides[slot].pending)) return;
  entry.currentPose = pose;
  entry.lockUntil = elapsed + (pose === 'special' ? 0.82 : pose === 'knockdown' || pose === 'victory' ? 99 : pose === 'hit' ? 0.34 : pose === 'punch' || pose === 'kick' ? 0.46 : pose === 'pizza' || pose === 'spaghetti' || pose === 'drill' ? 0.6 : 0);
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
function spawnImpact(x:number,y:number,z:number,kind:AttackKind){const colors:Record<AttackKind,string>={punch:'#ffd17a',kick:'#9edcff',special:'#ff612f',chef_grab:'#fff0c2',pan_spin:'#c7e7ff',forced_impact:'#ff4b32',belly_burst:'#ff8b38',campanian_punch:'#ff5a2e',grandpa_push:'#ffd17a',pizza_bomb:'#ff8b38',spaghetti_whip:'#ffd36a',drill_jab:'#ffd36a',drill_bore:'#ff8b38',jackhammer:'#d9c7a3',bald_ray:'#fff6b0',headbutt:'#ffd9a0',bowling:'#c7e7ff',polish:'#fff6b0'};const heavy=['special','belly_burst','forced_impact','pan_spin','campanian_punch'].includes(kind);const material=new THREE.MeshBasicMaterial({color:colors[kind],transparent:true,opacity:0.94,depthWrite:false});const mesh=new THREE.Mesh(new THREE.TorusGeometry(heavy?0.66:0.34,kind==='campanian_punch'||kind==='forced_impact'?0.07:0.035,8,32),material);mesh.position.set(x,y,z);mesh.rotation.y=Math.PI/2;scene.add(mesh);impactEffects.push({mesh,life:heavy?0.52:0.25});const flashMaterial=new THREE.MeshBasicMaterial({map:impactFlashTexture,color:colors[kind],transparent:true,opacity:0.92,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});const flash=new THREE.Mesh(new THREE.PlaneGeometry(heavy?1.9:1.2,heavy?1.9:1.2),flashMaterial);flash.position.set(x,y,z+0.035);flash.renderOrder=9;scene.add(flash);impactEffects.push({mesh:flash,life:heavy?0.28:0.17});if(kind==='pan_spin')spawnSignatureEffect(x,z,'pan');}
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
let cameraShake=0;let hitstopRemaining=0;let cameraZoom=0;
let cpuDifficulty: 'easy' | 'normal' | 'hard' = 'normal';
let comboStatusUntil = 0;
const message = document.querySelector<HTMLDivElement>('#round-message')!;
const timer = document.querySelector<HTMLSpanElement>('#round-timer')!;
const pauseMenu = document.querySelector<HTMLDivElement>('#pause-menu')!;
const pauseButton = document.querySelector<HTMLButtonElement>('#pause')!;
const soundButton = document.querySelector<HTMLButtonElement>('#sound')!;

const guardFill = document.querySelector<HTMLDivElement>('#player-guard')!;
const guardText = document.querySelector<HTMLElement>('#player-guard-text')!;
const cpuGuardFill = document.querySelector<HTMLDivElement>('#cpu-guard')!;
const cpuGuardText = document.querySelector<HTMLElement>('#cpu-guard-text')!;
const superFill = document.querySelector<HTMLDivElement>('#player-super')!;
const superText = document.querySelector<HTMLElement>('#player-super-text')!;
const comboStatus = document.querySelector<HTMLDivElement>('#combo-status')!;
const cpuSuperFill = document.querySelector<HTMLDivElement>('#cpu-super')!;
const cpuSuperText = document.querySelector<HTMLElement>('#cpu-super-text')!;
const fxLayer = document.querySelector<HTMLDivElement>('#fx-layer')!;
const roundNumberLabel = document.querySelector<HTMLElement>('#round-number')!;
const scoreLine = document.querySelector<HTMLElement>('#score-line')!;
const difficultyButton = document.querySelector<HTMLButtonElement>('#difficulty')!;
const nextRoundButton = document.querySelector<HTMLButtonElement>('#next-round')!;
const touchDevice = () => window.matchMedia('(pointer: coarse)').matches;
const gameShell = document.querySelector<HTMLElement>('.game-shell')!;
const roundBar = document.querySelector<HTMLElement>('#round-bar')!;
/** The end of a round is told below the arena, so the winner stays in view; null puts the controls back. */
function showRoundBar(summary: { result: string; quote: string; hint: string; next: boolean; art?: string } | null) {
  roundBar.hidden = summary === null;
  gameShell.dataset.round = summary ? 'over' : 'live';
  if (!summary) return;
  for (const [id, text] of [['#round-result', summary.result], ['#round-quote', summary.quote], ['#round-hint', summary.hint]] as const)
    roundBar.querySelector<HTMLElement>(id)!.textContent = text;
  nextRoundButton.hidden = !summary.next;
  const art = roundBar.querySelector<HTMLImageElement>('#round-art')!;
  art.hidden = !summary.art;
  if (summary.art) art.src = summary.art;
}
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
  document.querySelector<HTMLElement>(textId)!.textContent = `${fighter.health} / ${MAX_HEALTH}`;
  bar.classList.toggle('critical', getHealthRatio(fighter) <= 0.3);
}

type GameMode = 'cpu' | 'versus' | 'ladder';
let gameMode: GameMode = 'cpu';
const synth = createSynth(() => muted);
let brain = createBrain();
let hazard = createHazard();
const stored = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const store = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* storage may be disabled */ } };
let hazardsOn = stored('friends-fighters:hazards') !== 'off';
let finale: { left: number; winner: 0 | 1 | null } | null = null;
let resultDelay = 0;
const held = new Set<string>();
const queued: Array<{ action: Action | null; jump: boolean; down: boolean }> = [{ action: null, jump: false, down: false }, { action: null, jump: false, down: false }];

function newFight(): Fight {
  const sides = [selection.player, selection.cpu].map((id, i) => {
    const tune = i === 1 && gameMode !== 'versus' ? CPU_TUNING[cpuDifficulty] : null;
    const setup = combatSetup(id);
    return { ...setup, walk: tune?.walk ?? 1, damage: setup.damage * (tune?.damage ?? 1) };
  });
  return createFight(player, cpu, [sides[0], sides[1]]);
}
let fight: Fight = newFight();

const KEYS = {
  solo: [{ left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], jump: ['KeyW', 'ArrowUp'], guard: ['KeyS', 'ArrowDown', 'ShiftLeft', 'ShiftRight'],
    actions: { KeyJ: 'punch', KeyK: 'kick', KeyL: 'super', KeyU: 'move1', KeyI: 'move2', KeyO: 'move3', KeyT: 'taunt' } as Record<string, Action> }],
  versus: [
    { left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], guard: ['KeyS', 'ShiftLeft'],
      actions: { KeyF: 'punch', KeyG: 'kick', KeyH: 'super', KeyR: 'move1', KeyT: 'move2', KeyY: 'move3', KeyV: 'taunt' } as Record<string, Action> },
    { left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], guard: ['ArrowDown', 'ShiftRight'],
      actions: { KeyK: 'punch', KeyL: 'kick', Semicolon: 'super', KeyI: 'move1', KeyO: 'move2', KeyP: 'move3', Period: 'taunt',
        Numpad1: 'punch', Numpad2: 'kick', Numpad3: 'super', Numpad4: 'move1', Numpad5: 'move2', Numpad6: 'move3', Numpad0: 'taunt' } as Record<string, Action> },
  ],
};
const keyMaps = () => (gameMode === 'versus' ? KEYS.versus : KEYS.solo);

function press(code: string) {
  if (held.has(code)) return;
  held.add(code);
  keyMaps().forEach((map, i) => {
    if (map.actions[code]) { queued[i].action = map.actions[code]; queued[i].down = map.guard.some((key) => held.has(key)); }
    if (map.jump.includes(code)) queued[i].jump = true;
  });
}
function clearInput() { held.clear(); for (const q of queued) { q.action = null; q.jump = false; q.down = false; } }
function humanInput(i: number): FightInput {
  const map = keyMaps()[i];
  const down = (codes: string[]) => codes.some((code) => held.has(code));
  return { move: (down(map.right) ? 1 : 0) - (down(map.left) ? 1 : 0), guard: down(map.guard) || (queued[i].action !== null && queued[i].down), jump: queued[i].jump, action: queued[i].action };
}

// ---- floating text over the fighters
function screenPoint(x: number, y: number) {
  const point = new THREE.Vector3(x, y, 0.3).project(camera);
  return { left: `${((point.x + 1) / 2) * 100}%`, top: `${((1 - point.y) / 2) * 100}%` };
}
function floatText(x: number, y: number, text: string, kind: string, life = 900) {
  const node = document.createElement('span');
  node.className = `fx ${kind}`;
  node.textContent = text;
  Object.assign(node.style, screenPoint(x, y));
  fxLayer.appendChild(node);
  window.setTimeout(() => node.remove(), life);
}
const TAUNTS: Record<CharacterId, string[]> = {
  giovanni: ['Fidati, so quello che faccio!', 'Ti cucino a fuoco lento!', 'Manca il sale!'],
  'big-antonio': ['E mo’ te sistemo io…', 'Guagliò, ma che staje facenno?', 'Alla mia età ti stendo ancora!'],
  'albi-sani': ['Non mi hai nemmeno visto.', 'Troppo lento, fra.', 'Gelo.'],
  pasquale: ['Un taglio netto.', 'Questo piatto è servito!', 'Si vede che non sai affettare.'],
  christian: ['È ora di mangiare!', 'Una pizza e ti distruggo!', 'Ho fame, e non solo di vittoria!', 'Kaioken… di calorie!'],
  enzo: ['Un buco e sei fuori!', 'Si lavora!', 'Testa lucida, colpo sicuro!', 'Non ho perso i capelli, li ho sacrificati per la potenza!'],
};
let tauntTurn = 0;
function say(slot: 0 | 1, life = 1600, line?: string) {
  const lines = TAUNTS[slot ? selection.cpu : selection.player];
  const fighter = slot ? cpu : player;
  fxLayer.querySelector(`.bubble.side-${slot}`)?.remove();
  floatText(Math.max(-4.2, Math.min(4.2, fighter.x)), 3.35 + fighter.z, line ?? lines[tauntTurn++ % lines.length], `bubble side-${slot}`, life);
}

const HEAVY: AttackKind[] = ['special', 'belly_burst', 'forced_impact', 'pan_spin'];
const BALD_POSES: AttackKind[] = ['bald_ray', 'headbutt', 'polish'];
const clipFor = (kind: AttackKind) => (kind === 'drill_jab' || kind === 'drill_bore' ? 'Drill' : kind === 'jackhammer' ? 'Special' : kind === 'bowling' ? 'Run' : BALD_POSES.includes(kind) ? 'Idle' : kind === 'pizza_bomb' ? 'Pizza' : kind === 'spaghetti_whip' ? 'Spaghetti' : usesSpecialPose(kind) ? 'Special' : ['kick', 'grandpa_push'].includes(kind) ? 'Kick' : 'Punch');
const MOVE_NAMES: Record<AttackKind, string> = { punch: 'PUGNO', kick: 'CALCIO', special: 'SUPER', chef_grab: 'PRESA DELLO CHEF', pan_spin: 'PADELLA ROTANTE', forced_impact: 'IMPATTAMENTO FORZATO', belly_burst: 'PANCIA D’URTO', campanian_punch: 'PUGNO CAMPANO', grandpa_push: 'SPINTA DEL NONNO', pizza_bomb: 'PIZZA BOMB', spaghetti_whip: 'SPAGHETTI FRUSTA', drill_jab: 'TRAPANO A MANO', drill_bore: 'PERFORAZIONE', jackhammer: 'MARTELLO PNEUMATICO', bald_ray: 'RAGGIO DELLA PELATA', headbutt: 'TESTATA A LUCIDO', bowling: 'PALLA DA BOWLING', polish: 'LUCIDATURA INDUSTRIALE' };
function moveName(slot: 0 | 1, kind: AttackKind): string {
  const fighter = getFighter(slot ? selection.cpu : selection.player);
  if (kind === 'special') return (fighter.superName ?? MOVE_NAMES.special).toUpperCase();
  if (fighter.down?.super === kind) return fighter.down.superName.toUpperCase();
  const low = fighter.down?.signature.indexOf(kind) ?? -1;
  if (low >= 0) return fighter.down!.moves[low].toUpperCase();
  const index = fighter.signature.indexOf(kind);
  return (index >= 0 ? fighter.moves[index] : MOVE_NAMES[kind]).toUpperCase();
}
const isChef = (id: CharacterId) => id === 'giovanni' || id === 'pasquale';

function landed(event: Extract<FightEvent, { type: 'hit' | 'block' }>) {
  const { side, kind } = event;
  const victim = side ? 0 : 1;
  const attacker = side ? cpu : player;
  const defender = side ? player : cpu;
  const id = side ? selection.cpu : selection.player;
  const heavy = HEAVY.includes(kind) || kind === 'campanian_punch';
  const x = (attacker.x + defender.x) / 2;
  spawnSmear(side ? cpuVisual : playerVisual, attacker.facing);
  if (event.type === 'block') {
    synth.sfx('block');
    floatText(defender.x, 2.5 + defender.z, `PARATA ${event.damage}`, 'blocked');
    cameraShake = Math.max(cameraShake, 0.06);
    return;
  }
  playCharacterAnimation(victim, 'Hit');
  synth.sfx(heavy ? 'heavy' : 'punch');
  if (heavy) gameAudio.play('hit', id);
  if (HEAVY.includes(kind)) gameAudio.play('super', id);
  cameraShake = heavy ? 0.38 : ['kick', 'grandpa_push'].includes(kind) ? 0.22 : 0.12;
  hitstopRemaining = Math.max(hitstopRemaining, kind === 'special' || kind === 'belly_burst' ? 0.14 : heavy ? 0.09 : event.counter ? 0.08 : 0.045);
  if (kind === 'special') cameraZoom = 3.5;
  spawnImpact(x, 1.45 + (attacker.z + defender.z) / 2, 0.3, kind);
  const reach = attacker.x + attacker.facing * 1.15;
  if (kind === 'special') {
    if (id === 'albi-sani') spawnSignatureEffect(reach, 0.3, 'ice');
    else if (id === 'big-antonio') spawnSignatureEffect(attacker.x + attacker.facing * 1.5, 0.3, 'slap');
    else if (id === 'christian') spawnBanquet(defender.x, defender.z);
    else if (id !== 'pasquale' && id !== 'enzo') spawnSignatureEffect(reach, 0.3, 'chef');
  }
  if (kind === 'belly_burst') spawnSignatureEffect(reach, -0.15, 'belly');
  if (kind === 'pan_spin' && isChef(id)) spawnSignatureEffect(reach, 0.3, 'pan');
  if (kind === 'forced_impact' || kind === 'campanian_punch') spawnSignatureEffect(reach, 0.3, 'impact');
  floatText(defender.x, 2.5 + defender.z, String(event.damage), heavy || event.counter ? 'damage big' : 'damage');
  if (event.counter) floatText(x, 3 + defender.z, 'CONTROPIEDE!', 'callout');
  if (event.combo > 1) {
    comboStatus.textContent = event.combo > 1.2 ? 'COMBO SPECIALE ×1.5' : `COMBO ×${event.combo.toFixed(2)}`;
    comboStatusUntil = elapsed + 1.25;
  }
  if (!['punch', 'kick'].includes(kind)) announce(moveName(side, kind) + '!', 'Attacco a segno', 0.65);
}

/** A small drawing on a canvas, shared by every sprite that shows it. */
function drawn(draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  if (context) draw(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const disc = (c: CanvasRenderingContext2D, color: string, x: number, y: number, r: number) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const pizzaTexture = drawn((c) => {
  disc(c, '#c96a14', 64, 64, 60); disc(c, '#ffc53a', 64, 64, 48);
  for (const [x, y] of [[44, 46], [80, 40], [62, 70], [88, 76], [40, 84]]) disc(c, '#d8321f', x, y, 11);
});
const foodTextures = [
  drawn((c) => { disc(c, '#d98b2b', 64, 52, 46); c.fillStyle = '#4f9b3a'; c.fillRect(16, 60, 96, 12); c.fillStyle = '#7a3415'; c.fillRect(18, 72, 92, 18); c.fillStyle = '#d98b2b'; c.fillRect(20, 90, 88, 20); }), // burger
  drawn((c) => { disc(c, '#b96a1e', 50, 50, 38); c.fillStyle = '#f4e6cc'; c.fillRect(72, 68, 40, 14); disc(c, '#f4e6cc', 112, 68, 10); disc(c, '#f4e6cc', 104, 90, 10); }), // drumstick
  pizzaTexture,
];
const shotSprites: THREE.Sprite[] = [0, 1].map(() => {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: pizzaTexture, transparent: true, depthWrite: false }));
  sprite.scale.set(0.8, 0.8, 1); sprite.visible = false; sprite.renderOrder = 9; scene.add(sprite);
  return sprite;
});
function drawShots(delta: number) {
  shotSprites.forEach((sprite, i) => {
    const shot = ended ? undefined : fight.shots[i];
    sprite.visible = shot !== undefined;
    if (!shot) return;
    sprite.position.set(shot.x, 0.85, 0.6);
    sprite.material.rotation -= delta * 14 * shot.dir;
  });
}
const food: Array<{ sprite: THREE.Sprite; vx: number; vy: number; life: number }> = [];
function spawnBanquet(x: number, z: number, textures = foodTextures, height = 1.3) {
  for (let i = 0; i < 14; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures[i % textures.length], transparent: true, depthWrite: false }));
    sprite.scale.set(0.5, 0.5, 1); sprite.position.set(x, height + z, 0.7); sprite.renderOrder = 10; scene.add(sprite);
    const angle = (i / 14) * Math.PI * 2;
    food.push({ sprite, vx: Math.cos(angle) * (2.4 + (i % 3)), vy: Math.sin(angle) * 2.6 + 3, life: 0.9 });
  }
}
function moveFood(delta: number) {
  for (let i = food.length - 1; i >= 0; i--) {
    const piece = food[i];
    piece.life -= delta; piece.vy -= 11 * delta;
    piece.sprite.position.x += piece.vx * delta; piece.sprite.position.y += piece.vy * delta;
    piece.sprite.material.rotation += delta * 6; piece.sprite.material.opacity = Math.min(1, piece.life * 2.5);
    if (piece.life > 0) continue;
    scene.remove(piece.sprite); piece.sprite.material.dispose(); food.splice(i, 1);
  }
}
/** A quick portrait that slides in from the fighter's side of the screen. */
function cutIn(slot: 0 | 1, image: string) {
  const node = document.createElement('img');
  node.src = image; node.alt = ''; node.className = `cutin side-${slot}`;
  fxLayer.querySelector(`.cutin.side-${slot}`)?.remove();
  fxLayer.appendChild(node);
  window.setTimeout(() => node.remove(), 1200);
}

const quipAt = [-99, -99];
/** A contextual line, at most one every few seconds for each side. */
function quip(slot: 0 | 1, line: string) {
  if ((slot ? selection.cpu : selection.player) !== 'enzo' || elapsed - quipAt[slot] < 5) return;
  quipAt[slot] = elapsed;
  say(slot, 1300, line);
}
const helmetTexture = drawn((c) => {
  c.fillStyle = '#10131a'; c.beginPath(); c.arc(64, 80, 50, Math.PI, 0); c.fill(); c.fillRect(6, 74, 116, 22);
  c.fillStyle = '#ffc81e'; c.beginPath(); c.arc(64, 80, 44, Math.PI, 0); c.fill(); c.fillRect(12, 79, 104, 12); c.fillRect(56, 34, 16, 46);
});
const gogglesTexture = drawn((c) => {
  c.lineWidth = 9; c.strokeStyle = '#10131a'; c.fillStyle = '#7fd8ff';
  for (const x of [38, 90]) { c.beginPath(); c.ellipse(x, 64, 24, 17, 0, 0, 7); c.fill(); c.stroke(); }
  c.beginPath(); c.moveTo(60, 62); c.lineTo(68, 62); c.stroke();
});
const polisherTexture = drawn((c) => {
  disc(c, '#10131a', 64, 82, 44); disc(c, '#e9eef5', 64, 82, 36); disc(c, '#ff8b1e', 64, 66, 26); c.fillStyle = '#2b2f38'; c.fillRect(54, 10, 20, 56);
});
const glintTexture = drawn((c) => {
  c.fillStyle = '#fffbe0'; c.beginPath();
  for (let i = 0; i < 16; i++) { const r = i % 2 ? 12 : i % 4 ? 36 : 62; const a = (i / 16) * Math.PI * 2; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
  c.fill();
});
const beamTexture = drawn((c) => {
  const fade = c.createLinearGradient(0, 0, 128, 0); fade.addColorStop(0, 'rgba(255,250,210,.95)'); fade.addColorStop(1, 'rgba(255,240,150,0)');
  c.fillStyle = fade; c.beginPath(); c.moveTo(0, 56); c.lineTo(128, 8); c.lineTo(128, 120); c.lineTo(0, 72); c.fill();
});
const rubbleTextures = [
  drawn((c) => { c.fillStyle = '#8a6b4a'; c.beginPath(); c.moveTo(20, 90); c.lineTo(40, 30); c.lineTo(96, 42); c.lineTo(108, 92); c.lineTo(62, 108); c.fill(); }),
  drawn((c) => { c.fillStyle = '#b5523a'; c.fillRect(20, 40, 88, 48); c.fillStyle = '#7d3425'; c.fillRect(20, 62, 88, 6); }),
  drawn((c) => { c.fillStyle = 'rgba(214,196,160,.85)'; for (const [x, y, r] of [[48, 70, 30], [78, 62, 34], [96, 82, 22]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }),
];
const gear = [0, 1].map(() => Object.fromEntries((['helmet', 'goggles', 'polisher', 'glint'] as const).map((name) => {
  const map = { helmet: helmetTexture, goggles: gogglesTexture, polisher: polisherTexture, glint: glintTexture }[name];
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }));
  sprite.visible = false; sprite.renderOrder = 11; scene.add(sprite);
  return [name, sprite];
})) as Record<'helmet' | 'goggles' | 'polisher' | 'glint', THREE.Sprite>);
/** Height of the top of Enzo's head on the standing drawing. */
const HEAD_TOP = 2.7;
function dressUp() {
  gear.forEach((set, i) => {
    const fighter = i ? cpu : player;
    const side = fight.sides[i];
    const enzo = (i ? selection.cpu : selection.player) === 'enzo' && !ended && fighter.health > 0;
    const place = (sprite: THREE.Sprite, show: boolean, x: number, y: number, size: number) => {
      sprite.visible = show;
      if (!show) return;
      sprite.position.set(fighter.x + fighter.facing * (x + presented[i].offset.x), fighter.z + y + presented[i].offset.y, fighterDepth(i as 0 | 1) + 0.05);
      sprite.scale.set(size, size, 1);
    };
    const guarding = enzo && fighter.guarding && side.pending === null && fighter.cooldown <= 0 && !side.dash;
    place(set.helmet, guarding, 0.02, HEAD_TOP - 0.08, 0.66);
    place(set.goggles, enzo && (side.pending === 'polish' || side.pending === 'special'), 0.08, HEAD_TOP - 0.56, 0.46);
    place(set.polisher, enzo && side.pending === 'polish', Math.cos(elapsed * 22) * 0.2, HEAD_TOP + 0.12 + Math.sin(elapsed * 22) * 0.06, 0.62);
    place(set.glint, enzo && (side.pending === 'bald_ray' || (side.pending === 'polish' && side.windup < 0.45)), 0.16, HEAD_TOP - 0.1, 0.5 + Math.abs(Math.sin(elapsed * 18)) * 0.45);
  });
}
const beams: Array<{ sprite: THREE.Sprite; life: number }> = [];
function spawnBeam(x: number, y: number, facing: 1 | -1) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: beamTexture, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  // Sprites cannot be mirrored by scale: anchor at the head and flip the picture instead.
  sprite.center.set(facing > 0 ? 0 : 1, 0.5);
  if (facing < 0) { const flipped = beamTexture.clone(); flipped.repeat.x = -1; flipped.offset.x = 1; flipped.needsUpdate = true; sprite.material.map = flipped; }
  sprite.scale.set(3.4, 1.5, 1); sprite.position.set(x, y, 0.8); sprite.renderOrder = 12; scene.add(sprite);
  beams.push({ sprite, life: 0.28 });
}
function fadeBeams(delta: number) {
  for (let i = beams.length - 1; i >= 0; i--) {
    const beam = beams[i];
    beam.life -= delta;
    beam.sprite.material.opacity = Math.max(0, beam.life / 0.28);
    if (beam.life > 0) continue;
    if (beam.sprite.material.map !== beamTexture) beam.sprite.material.map?.dispose();
    scene.remove(beam.sprite); beam.sprite.material.dispose(); beams.splice(i, 1);
  }
}
/** The whole screen catches the light off the polished head. */
function flash() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const node = document.createElement('div');
  node.className = 'flash';
  fxLayer.appendChild(node);
  window.setTimeout(() => node.remove(), 500);
}

function handle(event: FightEvent) {
  if (event.type === 'windup') {
    playCharacterAnimation(event.side, clipFor(event.kind));
    const boss = event.side ? cpu : player;
    if (event.kind === 'drill_bore') { quip(event.side, 'TIIIIIRAPANO!'); synth.sfx('drill'); }
    if (event.kind === 'drill_jab' || event.kind === 'jackhammer') synth.sfx('drill');
    if (event.kind === 'bald_ray') quip(event.side, 'Attento agli abbagli!');
    if (event.kind === 'headbutt') quip(event.side, 'Testa lucida, colpo sicuro!');
    if (event.kind === 'special') quip(event.side, 'Si lavora!');
    if (event.kind === 'polish') { cameraZoom = 2.6; synth.sfx('drill'); quip(event.side, 'Non ti serve il sole quando ci sono io!'); announce(moveName(event.side, event.kind) + '!', 'Copriti gli occhi', 0.7); }
    if (event.kind === 'bowling') boss.knockback = 0;
    if (event.kind === 'special' || event.kind === 'belly_burst') {
      cameraZoom = Math.max(cameraZoom, 2.2);
      announce(moveName(event.side, event.kind) + '!', event.side && gameMode !== 'versus' ? 'Para o salta!' : 'Colpo grosso in arrivo', 0.7);
    }
  } else if (event.type === 'hit' || event.type === 'block') {
    const boss = event.side ? cpu : player;
    const victim = event.side ? player : cpu;
    if (event.kind === 'bald_ray' || event.kind === 'polish') spawnBeam(boss.x + boss.facing * 0.2, HEAD_TOP - 0.25 + boss.z, boss.facing);
    if (event.kind === 'headbutt') presented[event.side].lunge = 0.18;
    if (event.kind === 'polish') { flash(); if (event.type === 'hit') say(event.side ? 0 : 1, 1100, 'I miei occhi!'); }
    if (event.kind === 'drill_bore' || event.kind === 'jackhammer') spawnBanquet(victim.x, 0, rubbleTextures, 0.35);
    if (event.kind === 'special' && (event.side ? selection.cpu : selection.player) === 'enzo') { spawnBanquet(victim.x, 0, rubbleTextures, 0.5); spawnBanquet(victim.x, 0, rubbleTextures, 1.4); }
    landed(event);
    if (event.type === 'block') quip(event.side ? 0 : 1, 'La mia testa è a norma di sicurezza!');
    if (event.kind === 'jackhammer') cameraShake = 0.34;
  }
  else if (event.type === 'roll') { synth.sfx('whiff'); presented[event.side].roll = 0.4; playCharacterAnimation(event.side, 'Run'); }
  else if (event.type === 'whiff') synth.sfx('whiff');
  else if (event.type === 'shot') { synth.sfx('whiff'); playCharacterAnimation(event.side, 'Pizza'); say(event.side, 900, 'Una pizza e ti distruggo!'); }
  else if (event.type === 'eat') {
    synth.sfx('taunt'); cutIn(event.side, '/assets/sprites/christian/eat-cutin.webp'); say(event.side, 1400, 'È ora di mangiare!');
    floatText((event.side ? cpu : player).x, 2.4, 'GNAM!', 'callout');
  }
  else if (event.type === 'jump') synth.sfx('jump');
  else if (event.type === 'guardUp') gameAudio.play('guard', event.side ? selection.cpu : selection.player);
  else if (event.type === 'noMeter') {
    if (!event.side || gameMode === 'versus') announce('SUPER NON CARICA', 'Colpisci con pugni e calci per riempire la barra', 0.8);
  } else if (event.type === 'guardBreak') {
    synth.sfx('break');
    cameraShake = 0.3;
    playCharacterAnimation(event.side, 'Hit');
    announce('GUARDIA ROTTA!', 'Colpisci adesso', 1);
  } else if (event.type === 'taunt') { synth.sfx('taunt'); say(event.side); }
  else if (event.type === 'over') startFinale(event.winner, event.reason);
}

function startFinale(winner: 0 | 1 | null, reason: 'ko' | 'time') {
  ended = true;
  finale = { left: reason === 'ko' ? 1.4 : 0.8, winner };
  gameShell.dataset.round = 'ko'; // nothing left to press: floating controls get out of the picture
  comboStatus.textContent = '';
  fxLayer.replaceChildren();
  hazardSprite.visible = false;
  synth.sfx(reason === 'ko' ? 'ko' : 'bell');
  if (reason === 'ko') {
    cameraShake = 0.5;
    for (const [slot, fighter] of [[0, player], [1, cpu]] as const) if (fighter.health <= 0) {
      gameAudio.play('ko', slot ? selection.cpu : selection.player);
      playCharacterAnimation(slot, 'Knockdown');
    }
  }
  announce(reason === 'ko' ? 'K.O.!' : 'TEMPO!', reason === 'ko' ? 'Che botta' : 'Contano i punti vita', 999);
}

function finishRound(winner: 0 | 1 | null) {
  if (winner !== null) playCharacterAnimation(winner, 'Victory');
  const playerName = getFighter(selection.player).name.toUpperCase();
  const cpuName = getFighter(selection.cpu).name.toUpperCase();
  const banner = winner === null ? 'PAREGGIO' : winner === 0 ? `${playerName} VINCE!` : `${cpuName} VINCE!`;
  if (winner === 0) playerRounds++;
  else if (winner === 1) cpuRounds++;
  scoreLine.textContent = `${playerRounds} — ${cpuRounds}`;
  updatePips();
  matchFinished = playerRounds === 2 || cpuRounds === 2 || roundNumber >= 3;
  const perfect = winner !== null && (winner ? cpu : player).health === MAX_HEALTH;
  const lines = winner === null ? [] : TAUNTS[winner ? selection.cpu : selection.player];
  message.classList.remove('visible');
  fxLayer.replaceChildren();
  showRoundBar({
    result: matchFinished ? (playerRounds > cpuRounds ? (gameMode === 'versus' ? `${playerName} VINCE IL MATCH!` : 'MATCH VINTO!') : cpuRounds > playerRounds ? `${cpuName} VINCE IL MATCH!` : 'MATCH IN PARITÀ') : perfect ? 'PERFETTO!' : banner,
    quote: lines.length ? `«${lines[tauntTurn++ % lines.length]}»` : '',
    hint: roundHint(touchDevice(), matchFinished),
    next: !matchFinished,
    art: winner !== null && (winner ? selection.cpu : selection.player) === 'christian' ? '/assets/sprites/christian/victory-cutin.webp' : undefined,
  });
  if (matchFinished) {
    lastMatchOutcome = { winner: playerRounds > cpuRounds ? 'player' : cpuRounds > playerRounds ? 'cpu' : 'draw', playerName, cpuName, playerRounds, cpuRounds };
    resultDelay = 2.6;
  }
}

function showResult() {
  showRoundBar(null);
  fightActive = false;
  fxLayer.replaceChildren();
  flow = { screen: 'result', player: selection.player, cpu: selection.cpu, stage: selection.stage };
  renderFlow();
}

// ---- the arena hazard
const HAZARDS: Record<StageId, { name: string; draw(c: CanvasRenderingContext2D): void }> = {
  'la-cucina': { name: 'PADELLA VOLANTE', draw: (c) => { c.fillStyle = '#2b2f38'; c.fillRect(150, 112, 100, 26); c.beginPath(); c.arc(100, 125, 72, 0, 7); c.fill(); c.fillStyle = '#8d97a8'; c.beginPath(); c.arc(100, 125, 52, 0, 7); c.fill(); } },
  'piazza-delle-ancore': { name: 'PESCE VOLANTE', draw: (c) => { c.fillStyle = '#6fc3e8'; c.beginPath(); c.ellipse(112, 128, 92, 48, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(190, 128); c.lineTo(250, 80); c.lineTo(250, 176); c.fill(); c.fillStyle = '#10131a'; c.beginPath(); c.arc(62, 115, 10, 0, 7); c.fill(); } },
  dop: { name: 'ARANCIA VAGANTE', draw: (c) => { c.fillStyle = '#ff8a1e'; c.beginPath(); c.arc(128, 140, 80, 0, 7); c.fill(); c.fillStyle = '#3e9b4f'; c.beginPath(); c.ellipse(160, 56, 40, 18, -0.5, 0, 7); c.fill(); c.fillStyle = '#ffd08a'; c.beginPath(); c.arc(100, 112, 18, 0, 7); c.fill(); } },
  prenditempo: { name: 'LA CIABATTA DELLA NONNA', draw: (c) => { c.fillStyle = '#c2374e'; c.beginPath(); c.ellipse(128, 150, 112, 46, 0, 0, 7); c.fill(); c.fillStyle = '#f1c27d'; c.beginPath(); c.ellipse(132, 138, 92, 26, 0, 0, 7); c.fill(); c.strokeStyle = '#7a1b2c'; c.lineWidth = 26; c.beginPath(); c.arc(92, 140, 46, Math.PI, 0); c.stroke(); } },
};
const hazardSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
hazardSprite.scale.set(0.95, 0.95, 1);
hazardSprite.visible = false;
hazardSprite.renderOrder = 9;
scene.add(hazardSprite);
let hazardStage: StageId | null = null;
function prepareHazard() {
  hazard = createHazard();
  hazardSprite.visible = false;
  if (hazardStage === selection.stage) return;
  hazardStage = selection.stage;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  if (context) { context.lineJoin = 'round'; HAZARDS[hazardStage].draw(context); }
  hazardSprite.material.map?.dispose();
  hazardSprite.material.map = new THREE.CanvasTexture(canvas);
  hazardSprite.material.map.colorSpace = THREE.SRGBColorSpace;
  hazardSprite.material.needsUpdate = true;
}
function runHazard(delta: number) {
  if (!hazardsOn) return;
  for (const event of stepHazard(hazard, [player, cpu], delta) as HazardEvent[]) {
    if (event.type === 'warn') { synth.sfx('warn'); announce(`${HAZARDS[selection.stage].name}!`, event.dir === 1 ? 'Arriva da sinistra · salta o para' : 'Arriva da destra · salta o para', 1.15); }
    else if (event.type === 'launch') synth.sfx('whiff');
    else if (event.type === 'hit') { const f = event.side ? cpu : player; synth.sfx('punch'); playCharacterAnimation(event.side, 'Hit'); cameraShake = 0.25; floatText(f.x, 2.5, 'BONK!', 'callout'); }
    else if (event.type === 'block') synth.sfx('block');
  }
  hazardSprite.visible = hazard.flying !== null;
  if (hazard.flying) {
    hazardSprite.position.set(hazard.flying.x, HAZARD_HEIGHT + 0.35, 0.6);
    hazardSprite.material.rotation -= delta * 9 * hazard.flying.dir;
  }
}

function updateHud() {
  const [a, b] = fight.sides;
  timer.textContent = String(Math.ceil(fight.remaining)).padStart(2, '0');
  updateHealth('#player-health', '#player-health-text', player);
  updateHealth('#cpu-health', '#cpu-health-text', cpu);
  for (const [fill, text, state] of [[guardFill, guardText, player], [cpuGuardFill, cpuGuardText, cpu]] as const) {
    fill.style.width = `${state.guardMeter}%`;
    text.textContent = `DIFESA ${Math.round(state.guardMeter)}%`;
    fill.classList.toggle('critical', state.guardMeter < 25);
  }
  for (const [fill, text, meter, key] of [[superFill, superText, a.meter, gameMode === 'versus' ? 'H' : 'L'], [cpuSuperFill, cpuSuperText, b.meter, gameMode === 'versus' ? 'Ò' : '']] as const) {
    fill.style.width = `${meter}%`;
    fill.classList.toggle('ready', meter >= 100);
    text.classList.toggle('ready', meter >= 100);
    text.textContent = meter >= 100 ? superReady(touchDevice(), key) : `SUPER ${Math.round(meter)}%`;
  }
  const readySupers = document.querySelectorAll('.move-super');
  if (a.meter >= 100 && !readySupers[0]?.classList.contains('ready')) synth.sfx('ready');
  readySupers.forEach((button) => button.classList.toggle('ready', a.meter >= 100));
  synth.setIntense(!ended && Math.min(player.health, cpu.health) <= MAX_HEALTH * 0.3);
}

function resetRound() {
  Object.assign(player, createFighter(-3, 1));
  Object.assign(cpu, createFighter(3, -1));
  delete previousHealth['#player-health'];
  delete previousHealth['#cpu-health'];
  for (const side of presented) { side.motion = createMotion(); side.health = side.fighter.health; side.pending = null; side.down = 0; side.spin = 0; side.lunge = 0; side.roll = 0; }
  fight = newFight(); brain = createBrain(); finale = null; resultDelay = 0; clearInput(); fxLayer.replaceChildren(); prepareHazard(); synth.sfx('bell');
  elapsed = 0; ended = false; matchFinished = false; messageUntil = 0;
  setPaused(false); clearEffects();
  for (const entry of loadedCharacters) { entry.currentPose = 'idle'; entry.lockUntil = 0; entry.setPose('idle'); }
  roundNumberLabel.textContent = String(roundNumber).padStart(2, '0');
  scoreLine.textContent = `${playerRounds} — ${cpuRounds}`;
  updatePips();
  showRoundBar(null);
  comboStatus.textContent = '';
  pauseButton.textContent = 'Ⅱ';
  pauseButton.setAttribute('aria-label', 'Metti in pausa');
  playerVisual.root.position.set(player.x, 0, fighterDepth(0));
  cpuVisual.root.position.set(cpu.x, 0, fighterDepth(1));
  announce('FIGHT', `ROUND ${roundNumber} · AL MEGLIO DI TRE`, 2);
  updateHud();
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
  if (ended || !fightActive) return;
  setPaused(!paused);
  if (!paused) announce('FIGHT', 'La partita continua', 0.8);
}
function setPaused(value: boolean) {
  paused = value;
  clearInput();
  pauseButton.textContent = paused ? '▶' : 'Ⅱ';
  pauseButton.setAttribute('aria-label', paused ? 'Riprendi partita' : 'Metti in pausa');
  pauseMenu.hidden = !paused;
  gameShell.classList.toggle('paused', paused);
  document.querySelector<HTMLElement>('#pause-hint')!.textContent = pauseHint(touchDevice());
  message.classList.remove('visible');
  if (paused) pauseMenu.querySelector<HTMLButtonElement>('[data-pause="resume"]')!.focus();
}
function toggleSound() {
  muted = !muted;
  gameAudio.setMuted(muted);
  soundButton.textContent = muted ? '×' : '♫';
  soundButton.setAttribute('aria-label', muted ? 'Attiva audio' : 'Disattiva audio');
}
/** Short-lived things on the arena floor and in the air: none may survive a restart or an exit. */
function clearEffects() {
  for (const effect of signatureEffects.splice(0)) {
    scene.remove(effect.group);
    effect.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      for (const material of [object.material].flat()) material.dispose();
    });
  }
  for (const effect of impactEffects.splice(0)) { scene.remove(effect.mesh); effect.mesh.geometry.dispose(); (effect.mesh.material as THREE.Material).dispose(); }
  for (const effect of smearEffects.splice(0)) { scene.remove(effect.sprite); (effect.sprite.material as THREE.Material).dispose(); }
  for (const piece of food.splice(0)) { scene.remove(piece.sprite); piece.sprite.material.dispose(); }
  for (const beam of beams.splice(0)) {
    if (beam.sprite.material.map !== beamTexture) beam.sprite.material.map?.dispose();
    scene.remove(beam.sprite); beam.sprite.material.dispose();
  }
  cameraShake = 0; cameraZoom = 0; hitstopRemaining = 0; comboStatusUntil = 0;
}
/** Stops the match for good and goes back to the menus. */
function leaveMatch(event: 'CHARACTERS' | 'MENU') {
  ladder = null;
  resetMatch();
  message.classList.remove('visible');
  fightActive = false;
  sendFlow({ type: event });
}
pauseMenu.querySelectorAll<HTMLButtonElement>('[data-pause]').forEach((button) => button.addEventListener('click', () => {
  synth.sfx('select');
  const choice = button.dataset.pause;
  if (choice === 'resume') togglePause();
  else if (choice === 'round') resetRound();
  else leaveMatch(choice === 'menu' ? 'MENU' : 'CHARACTERS');
}));
nextRoundButton.addEventListener('click', () => { if (ended) nextRound(); });
pauseButton.addEventListener('click', togglePause);
soundButton.addEventListener('click', toggleSound);
let preferredDifficulty: 'easy' | 'normal' | 'hard' = 'normal';
function setDifficulty(level: 'easy' | 'normal' | 'hard', remember = true) {
  if (remember) preferredDifficulty = level;
  cpuDifficulty = level;
  difficultyButton.textContent = level === 'easy' ? 'CPU · FACILE' : level === 'hard' ? 'CPU · DIFFICILE' : 'CPU · NORMALE';
  difficultyButton.setAttribute('aria-label', `Difficoltà CPU: ${level}`);
  if (gameMode !== 'versus') fight.sides[1].setup = { ...fight.sides[1].setup, walk: CPU_TUNING[level].walk, damage: CPU_TUNING[level].damage };
  announce('DIFFICOLTÀ', level === 'easy' ? 'Allenamento rilassato' : level === 'hard' ? 'La CPU non farà sconti' : 'Sfida equilibrata', 1);
}
difficultyButton.addEventListener('click', () => setDifficulty(cpuDifficulty === 'easy' ? 'normal' : cpuDifficulty === 'normal' ? 'hard' : 'easy'));
const mainMenu=document.querySelector<HTMLElement>('#main-menu')!;const rosterPanel=document.querySelector<HTMLElement>('#roster-panel')!;const controlsPanel=document.querySelector<HTMLElement>('#controls-panel')!;
const rosterName=document.querySelector<HTMLElement>('#roster-name')!;const rosterDescription=document.querySelector<HTMLElement>('#roster-description')!;const rosterQuote=document.querySelector<HTMLElement>('#roster-quote')!;const rosterMoves=document.querySelector<HTMLElement>('#roster-moves')!;const costumeSelect=document.querySelector<HTMLSelectElement>('#costume-select')!;const costumeStatus=document.querySelector<HTMLElement>('#costume-status')!;let selectedSlot:FighterSlot='player';
const playerHudName=document.querySelector<HTMLElement>('.player-status .fighter-name')!;const cpuHudName=document.querySelector<HTMLElement>('.cpu-status .fighter-name')!;
let shownDown: boolean | null = null;
/** The move buttons name what they will do: the second set while down is held. */
function showMoveSet(force = false) {
  const fighter = getFighter(selection.player);
  const down = fighter.down !== undefined && humanInput(0).guard;
  if (!force && down === shownDown) return;
  shownDown = down;
  const names = down ? fighter.down!.moves : fighter.moves.slice(0, 3);
  names.forEach((name, index) => {
    document.querySelector<HTMLElement>('#move-' + 'uio'[index])!.textContent = name;
    document.querySelector<HTMLElement>(`[data-move="${index}"]`)!.textContent = name;
  });
  document.querySelector<HTMLElement>('#move-l')!.textContent = down ? fighter.down!.superName : fighter.superName ?? fighter.moves[3] ?? 'Super';
  const hint = document.querySelector<HTMLElement>('.move-hint')!;
  hint.dataset.combo = fighter.down ? (down ? 'PELATA ATTIVA' : 'S + mossa: PELATA') : '';
}
function syncFighterHud(){const p=getFighter(selection.player),c=getFighter(selection.cpu);
  document.querySelector<HTMLElement>('.game-shell')!.dataset.mode=gameMode;difficultyButton.hidden=gameMode!=='cpu';
  document.querySelector<HTMLImageElement>('#player-portrait')!.src=getHeadPath(p.id);document.querySelector<HTMLImageElement>('#cpu-portrait')!.src=getHeadPath(c.id);
  showMoveSet(true);
  playerHudName.innerHTML=p.name.toUpperCase()+' <small>'+p.subtitle.toUpperCase()+'</small>';cpuHudName.innerHTML=c.name.toUpperCase()+' <small>'+c.subtitle.toUpperCase()+'</small>';}
function chooseFighter(id:CharacterId,slot:FighterSlot=selectedSlot):Promise<void>{chooseQueue=chooseQueue.then(()=>placeFighter(id,slot)).catch(error=>{console.error(error);});return chooseQueue;}
async function placeFighter(id:CharacterId,slot:FighterSlot){const definition=getFighter(id);if(!definition.available)return;try{const next=updateSelection(selection,slot,id);const cacheKey=`${slot==='player'?0:1}:${id}`;let asset=characterAssets.get(cacheKey);if(!asset){asset=await loadCharacter(id);characterAssets.set(cacheKey,asset);}const target=slot==='player'?playerVisual.root:cpuVisual.root;for(let index=loadedCharacters.length-1;index>=0;index--){const entry=loadedCharacters[index];if(entry.source===target||entry.model===asset.root){entry.source.remove(entry.model);loadedCharacters.splice(index,1);}}if(asset.root.parent)asset.root.parent.remove(asset.root);target.add(asset.root);const costume=definition.costumes[0]??'classico';asset.setCostume(costume);(asset.sprite.material as THREE.SpriteMaterial).userData.twin=false;asset.setTint(slot==='cpu'&&selection.player===id?'#a9c6ff':'#ffffff');asset.setPose('idle');const albiAsset=[characterAssets.get('0:albi-sani'),characterAssets.get('1:albi-sani')].find(candidate=>candidate?.root.parent);const albiIsActive=!!albiAsset&&(albiAsset.root.parent===playerVisual.root||albiAsset.root.parent===cpuVisual.root);if(albiIsActive&&albiAsset){const activeMaterial=albiAsset.sprite.material as THREE.SpriteMaterial;const activeTexture=activeMaterial.map;const validUv=!!activeTexture&&activeTexture.flipY===false&&activeTexture.wrapT===THREE.RepeatWrapping&&activeTexture.repeat.y===-1&&activeTexture.offset.y===1;if(validUv){mount!.dataset.albiSpriteOrientation='uv-repeat-y-negative';mount!.dataset.albiSpriteScaleY=String(albiAsset.sprite.scale.y);}else{mount!.dataset.albiSpriteOrientation='invalid';delete mount!.dataset.albiSpriteScaleY;}}else{delete mount!.dataset.albiSpriteOrientation;delete mount!.dataset.albiSpriteScaleY;}loadedCharacters.push({source:target,model:asset.root,setCostume:asset.setCostume,setPose:asset.setPose,currentPose:'idle',lockUntil:0});selection=next;mount!.dataset.playerFighter=selection.player;mount!.dataset.cpuFighter=selection.cpu;rosterName.textContent=(definition.name+' · '+definition.subtitle).toUpperCase();rosterDescription.textContent=definition.bio;rosterQuote.textContent=definition.quote;rosterMoves.textContent=definition.moves.join(' · ');costumeSelect.innerHTML=definition.costumes.map(value=>'<option value="'+value+'">'+value.toUpperCase()+'</option>').join('');costumeSelect.value=costume;costumeStatus.textContent='Costume '+costume+' applicato.';document.querySelectorAll<HTMLButtonElement>('[data-fighter]').forEach(button=>button.classList.toggle('selected',button.dataset.fighter===id));syncFighterHud();}catch(error){console.error('[Friends Fighters] Cambio personaggio non riuscito:',error);costumeStatus.textContent='Caricamento non riuscito.';}}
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
const LADDER_STAGES: StageId[] = ['piazza-delle-ancore', 'prenditempo', 'dop'];
const LADDER_LEVELS = ['easy', 'normal', 'hard'] as const;
let ladder: { rivals: CharacterId[]; index: number; startedAt: number } | null = null;
let shared: { player: CharacterId; cpu: CharacterId; stage: StageId } | null = (() => {
  const query = new URLSearchParams(window.location.search);
  const p = query.get('p') ?? '', c = query.get('c') ?? '', st = query.get('s') ?? '';
  return Object.hasOwn(ROSTER, p) && Object.hasOwn(ROSTER, c) && Object.hasOwn(STAGES, st)
    ? { player: p as CharacterId, cpu: c as CharacterId, stage: st as StageId } : null;
})();
function startLadderStep() {
  chosenCpu = ladder!.rivals[ladder!.index];
  chosenStage = LADDER_STAGES[ladder!.index % LADDER_STAGES.length];
  setDifficulty(LADDER_LEVELS[Math.min(ladder!.index, LADDER_LEVELS.length - 1)], false);
  flow = { screen: 'vs-screen', player: chosenPlayer, cpu: chosenCpu, stage: chosenStage };
  renderFlow();
}
async function shareChallenge(button: HTMLButtonElement) {
  const url = `${window.location.origin}${window.location.pathname}?p=${selection.player}&c=${selection.cpu}&s=${selection.stage}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Friends Fighters', text: 'Ti sfido a Friends Fighters!', url });
    else { await navigator.clipboard.writeText(url); button.textContent = 'LINK COPIATO ✓'; }
  } catch (error) { if ((error as Error).name !== 'AbortError') button.textContent = url; }
}
function ladderSummary(won: boolean): string {
  if (!ladder) return '';
  if (!won) return `<p class="arcade-note">Torneo · incontro ${ladder.index + 1} di ${ladder.rivals.length}</p>`;
  if (ladder.index < ladder.rivals.length - 1) return `<p class="arcade-note">Prossimo avversario: ${getFighter(ladder.rivals[ladder.index + 1]).name}</p>`;
  const seconds = Math.round((performance.now() - ladder.startedAt) / 1000);
  const best = Number(stored('friends-fighters:ladder-best')) || Infinity;
  if (seconds < best) store('friends-fighters:ladder-best', String(seconds));
  return `<p class="arcade-note champion">🏆 CAMPIONE DEL QUARTIERE · ${seconds}s${seconds < best ? ' · NUOVO RECORD' : ` · record ${best}s`}</p>`;
}
function renderFlow(){
 arcadeRoot.innerHTML='';arcadeRoot.hidden=flow.screen==='fight';if(flow.screen==='fight'){fightActive=true;return;}fightActive=false;clearInput();
 if(flow.screen!=='vs-screen')synth.music('menu');
 const p=document.createElement('div');p.className='arcade-panel';
 const back='<button class="arcade-back" data-action="back">← INDIETRO</button>';
 if(flow.screen==='menu')p.innerHTML='<div class="arcade-logo"><span>FF</span><div><small>THE FRIENDS ARENA</small><h1>FRIENDS <br>FIGHTERS</h1></div></div><div class="arcade-actions">'+(shared?'<button class="arcade-primary" data-action="challenge">ACCETTA LA SFIDA · '+ROSTER[shared.player].name.toUpperCase()+' VS '+ROSTER[shared.cpu].name.toUpperCase()+'</button>':'')+'<button class="arcade-primary" data-action="play">GIOCA ▶</button><button class="arcade-secondary" data-action="controls">COMANDI</button><details class="arcade-options"><summary>Opzioni</summary><div>'+'<label class="nsfw-audio-control"><input id="music-toggle" type="checkbox" '+(synth.isMusicOn()?'checked':'')+'> Musica</label><label class="nsfw-audio-control"><input id="hazard-toggle" type="checkbox" '+(hazardsOn?'checked':'')+'> Eventi d’arena (ciabatte volanti e simili)</label><label class="nsfw-audio-control"><input id="nsfw-audio" type="checkbox" '+(gameAudio.isNsfwAllowed()?'checked':'')+'> Consenti audio contrassegnato NSFW</label>'+'</div></details></div><p class="arcade-kicker">1 O 2 GIOCATORI · AL MEGLIO DI TRE</p>';
 else if(flow.screen==='mode')p.innerHTML=back+'<p class="arcade-eyebrow">SCEGLI MODALITÀ</p><h2>COME VUOI GIOCARE?</h2><button class="arcade-primary wide" data-action="mode">ARCADE <small>CONTRO LA CPU</small></button><button class="arcade-secondary wide" data-action="mode-ladder">TORNEO <small>TRE RIVALI DI FILA</small></button><button class="arcade-secondary wide" data-action="mode-versus">2 GIOCATORI <small>STESSA TASTIERA</small></button><p class="arcade-note">Difficoltà CPU: <button data-action="difficulty">'+({easy:'FACILE',normal:'NORMALE',hard:'DIFFICILE'} as const)[preferredDifficulty]+' ⟳</button></p>';
 else if(flow.screen==='fighter-select')p.innerHTML=back+'<p class="arcade-eyebrow">SELEZIONE COMBATTENTI</p><h2>SCEGLI IL TUO FIGHTER</h2><div class="arcade-slot-tabs"'+(gameMode==='ladder'?' hidden':'')+'><button data-slot="player" class="'+(selectedSlot==='player'?'selected':'')+'">'+(gameMode==='versus'?'GIOCATORE 1':'PLAYER')+'</button><button data-slot="cpu" class="'+(selectedSlot==='cpu'?'selected':'')+'">'+(gameMode==='versus'?'GIOCATORE 2':'CPU')+'</button></div><p class="arcade-note">Seleziona lo slot e il combattente.</p><div class="arcade-grid">'+Object.values(ROSTER).map(f=>card(f.id,f.name,f.subtitle,!f.available,(selectedSlot==='player'?chosenPlayer:chosenCpu)===f.id,f.available?getPortraitPath(f.id):undefined)).join('')+'</div><button class="arcade-primary wide" data-action="fighters-next">CONFERMA COMBATTENTI →</button>';
 else if(flow.screen==='stage-select')p.innerHTML=back+'<p class="arcade-eyebrow">ULTIMA SCELTA</p><h2>SELEZIONA L’ARENA</h2><div class="arcade-grid stage-grid">'+Object.values(STAGES).map(s=>card(s.id,s.name,s.subtitle,!s.available,chosenStage===s.id,s.preview)).join('')+'</div>';
 else if(flow.screen==='vs-screen'){const a=getFighter(flow.player),b=getFighter(flow.cpu),st=STAGES[flow.stage];p.className='arcade-panel vs-panel';p.innerHTML='<p class="arcade-eyebrow">NEXT MATCH</p><div class="vs-duel"><div class="vs-fighter">'+'<img src="'+getPortraitPath(a.id)+'" alt="'+a.name+'">'+'<b>'+a.name.toUpperCase()+'</b><small>'+(gameMode==='versus'?'GIOCATORE 1':'PLAYER')+'</small></div><strong class="vs-stamp">VS</strong><div class="vs-fighter">'+'<img src="'+getPortraitPath(b.id)+'" alt="'+b.name+'">'+'<b>'+b.name.toUpperCase()+'</b><small>'+(gameMode==='versus'?'GIOCATORE 2':'CPU')+'</small></div></div><div class="vs-stage">STAGE · '+st.name.toUpperCase()+'</div><button class="arcade-skip" data-action="skip">FIGHT! <small>SKIP · <span id="vs-count">2.0</span>s</small></button>';}
 else if(flow.screen==='result'){const outcome=lastMatchOutcome;const title=gameMode==='versus'&&outcome&&outcome.winner!=='draw'?(outcome.winner==='player'?'VINCE IL GIOCATORE 1!':'VINCE IL GIOCATORE 2!'):outcome?.winner==='player'?'VITTORIA!':outcome?.winner==='cpu'?'SCONFITTA':outcome?'PAREGGIO':'MATCH TERMINATO';const subtitle=outcome?(outcome.winner==='draw'?`${outcome.playerName} ${outcome.playerRounds} — ${outcome.cpuRounds} ${outcome.cpuName}`:`${outcome.winner==='player'?outcome.playerName:outcome.cpuName} VINCE (${outcome.playerRounds} — ${outcome.cpuRounds})`):'RIVINCITA?';p.innerHTML=`<p class="arcade-eyebrow">${title}</p><h2>${subtitle}</h2>${ladderSummary(outcome?.winner==='player')}${ladder&&outcome?.winner==='player'&&ladder.index<ladder.rivals.length-1?'<button class="arcade-primary wide" data-action="ladder-next">PROSSIMO AVVERSARIO →</button>':'<button class="arcade-primary wide" data-action="rematch">REMATCH</button>'}<button class="arcade-secondary wide" data-action="share">SFIDA UN AMICO</button><button class="arcade-secondary wide" data-action="menu">MENU PRINCIPALE</button>`;}
 else p.innerHTML=back+'<h2>COMANDI</h2><p class="arcade-note"><b>1 giocatore</b><br>Movimento A/D · Salto W · Guardia S<br>Pugno J · Calcio K · Super L · Mosse U / I / O · Sfottò T<br>Enzo: tieni S (o la levetta giù) e premi una mossa o la super<br><br><b>2 giocatori</b><br>P1: A/D W S · F G H · mosse R T Y · sfottò V<br>P2: frecce · K L Ò · mosse I O P · sfottò punto (o tastierino)<br><br>Colpisci chi sta caricando per il contropiede. La guardia si può rompere.</p><button class="arcade-primary wide" data-action="menu">TORNA AL MENU</button>';
 arcadeRoot.appendChild(p);
 p.querySelector<HTMLInputElement>('#music-toggle')?.addEventListener('change',event=>synth.setMusicOn((event.currentTarget as HTMLInputElement).checked));
 p.querySelector<HTMLInputElement>('#hazard-toggle')?.addEventListener('change',event=>{hazardsOn=(event.currentTarget as HTMLInputElement).checked;store('friends-fighters:hazards',hazardsOn?'on':'off');});
 p.querySelector<HTMLInputElement>('#nsfw-audio')?.addEventListener('change',event=>gameAudio.setNsfwAllowed((event.currentTarget as HTMLInputElement).checked));
 p.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(b=>b.addEventListener('click',()=>{synth.sfx('select');if(b.dataset.action==='share')void shareChallenge(b);else void action(b.dataset.action!);}));
 p.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach(b=>b.addEventListener('click',()=>{const v=b.dataset.choice!;if(flow.screen==='fighter-select'){if(selectedSlot==='player')chosenPlayer=v as CharacterId;else chosenCpu=v as CharacterId;renderFlow();}else if(flow.screen==='stage-select'&&STAGES[v as StageId].available){chosenStage=v as StageId;sendFlow({type:'SELECT_STAGE',stage:chosenStage});}}));
 p.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(b=>b.addEventListener('click',()=>{selectedSlot=b.dataset.slot as FighterSlot;renderFlow();}));
 if(flow.screen==='vs-screen'){p.addEventListener('click',(event)=>{if((event.target as HTMLElement).closest('button'))return;void beginFight();});countVs();}
}
async function action(a:string){
 if(a==='play')sendFlow({type:'PLAY'});else if(a==='mode'||a==='mode-ladder'||a==='mode-versus'){gameMode=a==='mode-ladder'?'ladder':a==='mode-versus'?'versus':'cpu';ladder=null;setDifficulty(preferredDifficulty,false);selectedSlot='player';sendFlow({type:'SELECT_MODE',mode:gameMode});}
 else if(a==='challenge'&&shared){gameMode='cpu';ladder=null;setDifficulty(preferredDifficulty,false);chosenPlayer=shared.player;chosenCpu=shared.cpu;chosenStage=shared.stage;shared=null;flow={screen:'vs-screen',player:chosenPlayer,cpu:chosenCpu,stage:chosenStage};renderFlow();}
 else if(a==='ladder-next'&&ladder){ladder.index++;startLadderStep();}else if(a==='back')sendFlow({type:'BACK'});
 else if(a==='controls')sendFlow({type:'CONTROLS'});else if(a==='fighters-next'){if(gameMode==='ladder'){ladder={rivals:(Object.keys(ROSTER) as CharacterId[]).filter(id=>id!==chosenPlayer&&ROSTER[id].available),index:0,startedAt:performance.now()};startLadderStep();}else sendFlow({type:'SELECT_FIGHTERS',player:chosenPlayer,cpu:chosenCpu});}
 else if(a==='skip')await beginFight();else if(a==='menu'){clearTimeout(vsTimer);fightActive=false;flow=initialUiFlow;renderFlow();}
 else if(a==='rematch')sendFlow({type:'REMATCH'});else if(a==='difficulty'){setDifficulty(preferredDifficulty==='easy'?'normal':preferredDifficulty==='normal'?'hard':'easy');renderFlow();}
}
function countVs(){clearTimeout(vsTimer);vsDeadline=performance.now()+2000;const tick=()=>{const left=Math.max(0,(vsDeadline-performance.now())/1000);const n=document.querySelector<HTMLElement>('#vs-count');if(n)n.textContent=left.toFixed(1);if(left<=0)void beginFight();else vsTimer=window.setTimeout(tick,50);};tick();}
let starting=false;
async function beginFight(){if(flow.screen!=='vs-screen'||starting)return;starting=true;try{await startMatch();}finally{starting=false;}}
async function startMatch(){if(flow.screen!=='vs-screen')return;clearTimeout(vsTimer);fightActive=false;synth.unlock();await gameAudio.unlock();gameAudio.play('intro', flow.player);await loadStage(flow.stage);synth.music(flow.stage);await chooseFighter(flow.player,'player');await chooseFighter(flow.cpu,'cpu');selection=updateStage(updateSelection(updateSelection(selection,'player',flow.player),'cpu',flow.cpu),flow.stage);syncFighterHud();resetMatch();sendFlow({type:'SKIP_VS'});}
window.addEventListener('keydown',e=>{if(flow.screen==='vs-screen'&&(e.key===' '||e.key==='Enter'||e.key==='Escape')){e.preventDefault();void beginFight();}});
renderFlow();

document.querySelector<HTMLButtonElement>('#open-roster')!.addEventListener('click',()=>{rosterPanel.hidden=false;controlsPanel.hidden=true;});document.querySelector<HTMLButtonElement>('#open-controls')!.addEventListener('click',()=>{controlsPanel.hidden=false;rosterPanel.hidden=true;});
document.querySelector<HTMLButtonElement>('#roster-back')!.addEventListener('click',()=>{rosterPanel.hidden=true;});document.querySelector<HTMLButtonElement>('#controls-back')!.addEventListener('click',()=>{controlsPanel.hidden=true;});
document.querySelector<HTMLButtonElement>('#menu-difficulty')!.addEventListener('click',(event)=>{const next=cpuDifficulty==='easy'?'normal':cpuDifficulty==='normal'?'hard':'easy';setDifficulty(next);(event.currentTarget as HTMLButtonElement).textContent=next==='easy'?'FACILE':next==='hard'?'DIFFICILE':'NORMALE';});
costumeSelect.addEventListener('change',()=>{const selected=loadedCharacters.find((entry)=>entry.source===(selectedSlot==='player'?playerVisual.root:cpuVisual.root));const ok=selected?.setCostume(costumeSelect.value)??false;costumeStatus.textContent=ok?'Costume '+costumeSelect.value+' applicato.':'Variante non presente: richiede una texture sprite dedicata per costume_'+costumeSelect.value+'.';});
document.querySelector<HTMLButtonElement>('#start-game')!.addEventListener('click',()=>{mainMenu.hidden=true;resetMatch();});
window.addEventListener('blur', clearInput);
window.addEventListener('pagehide', clearInput);
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => synth.unlock());
renderer.domElement.addEventListener('webglcontextlost', (event) => { event.preventDefault(); clearInput(); if (!paused && !ended) togglePause(); announce('GRAFICA IN PAUSA', 'Ripristino del contesto 3D in corso', 999); });
renderer.domElement.addEventListener('webglcontextrestored', () => { lastFrameTime = performance.now() / 1000; announce('GRAFICA RIPRISTINATA', 'Puoi riprendere il combattimento', 1.4); });
document.addEventListener('visibilitychange', () => {
  clearInput();
  if (document.hidden) synth.suspend(); else synth.unlock();
  if (document.hidden && !paused && !ended) togglePause();
});

window.addEventListener('keydown', (event) => {
  const { code } = event;
  if (code.startsWith('Arrow') || code === 'Space') event.preventDefault();
  if (event.repeat) return;
  if (code === 'KeyM') { toggleSound(); return; }
  if (!fightActive) return;
  const solo = gameMode !== 'versus';
  if (code === 'Escape' || (solo && code === 'KeyP')) { togglePause(); return; }
  if (ended && (code === 'Enter' || (solo && code === 'KeyR'))) { event.preventDefault(); if (!finale && !matchFinished) nextRound(); return; }
  if (solo && code === 'KeyR') { resetMatch(); return; }
  if (gameMode === 'cpu' && /^Digit[123]$/.test(code)) { setDifficulty((['easy', 'normal', 'hard'] as const)[Number(code.at(-1)) - 1]); return; }
  if (ended || paused) return;
  press(code);
});
window.addEventListener('keyup', (event) => { held.delete(event.code); });
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((button) => {
  const key = button.dataset.key!;
  const code = `Key${key.toUpperCase()}`;
  // On screen buttons always belong to player one.
  const versusCode: Record<string, string> = { j: 'KeyF', k: 'KeyG', l: 'KeyH', u: 'KeyR', i: 'KeyT', o: 'KeyY', t: 'KeyV' };
  const current = () => (gameMode === 'versus' ? versusCode[key] ?? code : code);
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (!fightActive || ended || paused) return;
    if (event.pointerType === 'touch') navigator.vibrate?.(12);
    press(current());
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => { held.delete(current()); });
});

// ---- analogue stick
const stick = document.querySelector<HTMLDivElement>('#stick')!;
const knob = stick.querySelector<HTMLSpanElement>('.knob')!;
let stickPointer: number | null = null;
let stickHeld: string[] = [];
function setStick(codes: string[]) {
  for (const code of stickHeld) if (!codes.includes(code)) held.delete(code);
  for (const code of codes) press(code); // a key already down is not pressed again
  stickHeld = codes;
}
function moveStick(event: PointerEvent) {
  const box = stick.getBoundingClientRect();
  const radius = box.width / 2;
  let dx = event.clientX - box.left - radius, dy = event.clientY - box.top - radius;
  const length = Math.hypot(dx, dy);
  if (length > radius) { dx *= radius / length; dy *= radius / length; }
  knob.style.transform = `translate(${dx * 0.62}px, ${dy * 0.62}px)`;
  setStick(fightActive && !ended && !paused ? stickKeys(dx, dy, radius) : []);
}
function releaseStick(event: PointerEvent) {
  if (event.pointerId !== stickPointer) return;
  stickPointer = null;
  knob.style.transform = '';
  setStick([]);
}
stick.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  stickPointer = event.pointerId;
  try { stick.setPointerCapture(event.pointerId); } catch { /* the pointer may already be gone */ }
  moveStick(event);
});
stick.addEventListener('pointermove', (event) => { if (event.pointerId === stickPointer) moveStick(event); });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) stick.addEventListener(type, releaseStick);
document.querySelector('.touch-pad')!.addEventListener('contextmenu', (event) => event.preventDefault());

function animate() {
  animationFrameId = requestAnimationFrame(animate);
  const now = performance.now() / 1000;
  const frameDelta=sanitizeDelta(now-lastFrameTime,0.04);lastFrameTime=now;hitstopRemaining=Math.max(0,hitstopRemaining-frameDelta);const delta=hitstopRemaining>0?0:frameDelta;
  if (fightActive && !paused) elapsed += delta;
  if (fightActive && !paused) {
    if (!ended && delta > 0) {
      const before = [player.x, cpu.x];
      const inputs: [FightInput, FightInput] = [humanInput(0), gameMode === 'versus' ? humanInput(1) : think(brain, fight, 1, cpuDifficulty, delta)];
      for (const q of queued) { q.action = null; q.jump = false; }
      const events = stepFight(fight, inputs, delta);
      playerVelocity = Math.abs(player.x - before[0]) / delta;
      cpuVelocity = Math.abs(cpu.x - before[1]) / delta;
      for (const event of events) handle(event);
      if (!ended) runHazard(delta);
      // Keep combat direction and rendered sprite direction synchronized for both slots.
      player.facing = cpu.x >= player.x ? 1 : -1;
      cpu.facing = player.x >= cpu.x ? 1 : -1;
      playerVisual.root.scale.x = getRootFacingScale(player.facing);
      cpuVisual.root.scale.x = getRootFacingScale(cpu.facing);
      if (!ended) {
        playCharacterAnimation(0, playerVelocity > 3.2 ? 'Run' : playerVelocity > 0.12 ? 'Walk' : 'Idle', true);
        playCharacterAnimation(1, cpuVelocity > 3.2 ? 'Run' : cpuVelocity > 0.12 ? 'Walk' : 'Idle', true);
      }
    } else if (ended) {
      playerVelocity = 0; cpuVelocity = 0;
      // Bodies keep falling and sliding in slow motion while the knockout plays.
      tickFighter(player, delta * (finale ? 0.3 : 1)); tickFighter(cpu, delta * (finale ? 0.3 : 1));
      if (finale) {
        cameraZoom = Math.max(cameraZoom, 4);
        finale.left -= frameDelta;
        if (finale.left <= 0) { const { winner } = finale; finale = null; finishRound(winner); }
      } else if (resultDelay > 0) {
        resultDelay -= frameDelta;
        if (resultDelay <= 0) showResult();
      }
    }
    for (const [visual, state, depth] of [[playerVisual, player, fighterDepth(0)], [cpuVisual, cpu, fighterDepth(1)]] as const) {
      visual.root.position.set(state.x, state.z, depth);
      visual.shadow.position.set(state.x, 0.018, depth);
      const cast = floorShadow(visual === playerVisual ? selection.player : selection.cpu, { height: state.z, lying: state.health <= 0 });
      visual.shadow.scale.set(cast.radius, cast.radius * 0.62, 1);
      (visual.shadow.material as THREE.MeshBasicMaterial).opacity = cast.opacity;
      visual.shadow.visible = cast.opacity > 0;
    }
    if (elapsed > messageUntil && !ended) message.classList.remove('visible');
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
  updateHud();
  if (!paused) presentFighters(finale ? delta * 0.4 : delta);
  if (!paused) { drawShots(delta); moveFood(delta); fadeBeams(delta); dressUp(); showMoveSet(); }
  cameraShake = Math.max(0, cameraShake - delta * 1.8);
  cameraZoom = THREE.MathUtils.damp(cameraZoom, 0, 4.5, frameDelta);
  const distanceFov = THREE.MathUtils.clamp((Math.abs(cpu.x - player.x) - 3.2) * 1.4, 0, 4);
  const stageFov = selection.stage==='piazza-delle-ancore'?43:36;
  const framing = frameFighters({ playerX: player.x - player.facing * 2.4 * presented[0].down, cpuX: cpu.x - cpu.facing * 2.4 * presented[1].down, playerMargin: player.health <= 0 ? lyingMargin(selection.player) : undefined, cpuMargin: cpu.health <= 0 ? lyingMargin(selection.cpu) : undefined, aspect: camera.aspect, baseFov: stageFov, zoom: cameraZoom });
  cameraDistance = THREE.MathUtils.damp(cameraDistance, framing.distance, 4, frameDelta);
  cameraX = THREE.MathUtils.damp(cameraX, framing.x, 3, frameDelta);
  cameraLookX = THREE.MathUtils.damp(cameraLookX, framing.lookX, 3, frameDelta);
  camera.fov = THREE.MathUtils.damp(camera.fov, framing.fov + distanceFov, 5, frameDelta);
  camera.updateProjectionMatrix();
  camera.position.set(cameraX + Math.sin(elapsed * 83) * cameraShake, 1.48 + 2.72 * (cameraDistance / 10.8) + Math.cos(elapsed * 71) * cameraShake * 0.32, cameraDistance);
  camera.lookAt(cameraLookX, 1.48, 0);
  // Painted arenas lower the whole shot without changing its perspective.
  applyScreenDrop(camera, stageRuntime.screenDrop);
  // Fog follows the camera so a pulled-back phone shot does not wash out the arena.
  if (scene.fog instanceof THREE.Fog) { scene.fog.near = 18 + cameraDistance - 10.8; scene.fog.far = 38 + cameraDistance - 10.8; }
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
  synth.dispose();
  for (const asset of characterAssets.values()) {
    asset.root.removeFromParent();
    asset.dispose();
  }
  characterAssets.clear();
  loadedCharacters.length = 0;
  for (const visual of [playerVisual, cpuVisual]) {
    scene.remove(visual.root, visual.shadow);
    visual.shadow.geometry.dispose();
    (visual.shadow.material as THREE.MeshBasicMaterial).map?.dispose();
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
  renderer.dispose();
}
// A page kept in the back/forward cache must come back alive.
window.addEventListener('pagehide', (event) => { if (!event.persisted) cleanupGame(); });
resize();
animate();