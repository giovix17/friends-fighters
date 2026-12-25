import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { applyAttack, canHit, createComboState, createFighter, jumpFighter, moveFighter, registerComboInput, resolveFighterOverlap, tickFighter, type AttackKind, type FighterState } from './combat';
import './style.css';

const mount = document.querySelector<HTMLDivElement>('#game-canvas');
if (!mount) throw new Error('Game canvas mount not found');

const scene = new THREE.Scene();
scene.background = new THREE.Color('#171a22');
scene.fog = new THREE.Fog('#171a22', 18, 38);

const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
camera.position.set(0, 7.2, 17.8);
camera.lookAt(0, 2.1, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
mount.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xc9d9ff, 0x33251e, 2.1));
const keyLight = new THREE.DirectionalLight(0xffe2bd, 3.2);
keyLight.position.set(-5, 11, 8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
scene.add(keyLight);
const rimLight = new THREE.PointLight(0x397dff, 38, 22);
rimLight.position.set(5, 5, -4);
scene.add(rimLight);

const mat = (color: string, roughness = 0.72) => new THREE.MeshStandardMaterial({ color, roughness });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), mat('#34343a'));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.04;
floor.receiveShadow = true;
scene.add(floor);

function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

const wall = mat('#242832');
box(24, 8, 0.5, wall, 0, 4, -7);
const tile = mat('#414754');
for (let x = -10; x <= 10; x += 2) {
  box(0.035, 7.5, 0.025, tile, x, 4, -6.72);
}
const counter = mat('#5c4638');
box(7.5, 1.25, 1.2, counter, -6.5, 0.62, -4.7);
box(7.5, 0.12, 1.35, mat('#a58a69'), -6.5, 1.3, -4.7);
const hood = mat('#6e7785', 0.35);
box(4.5, 0.7, 1.1, hood, -6.5, 4.5, -5.8);
const neon = new THREE.MeshStandardMaterial({ color: '#ffb84d', emissive: '#b94d0a', emissiveIntensity: 1.8 });
box(4.1, 0.07, 0.08, neon, 0, 6.1, -6.65);
const island = mat('#282e39');
box(3.2, 0.9, 1.1, island, 6.6, 0.45, -4.6);
box(3.3, 0.12, 1.2, mat('#a4a8ad'), 6.6, 0.96, -4.6);
for (let i = 0; i < 3; i++) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 16), mat('#a8afb9', 0.3));
  pot.position.set(5.7 + i * 0.85, 1.27, -4.6);
  pot.castShadow = true;
  scene.add(pot);
}
for (let x = -5; x <= 5; x += 5) {
  const spot = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), new THREE.MeshBasicMaterial({ color: '#d58a45', transparent: true, opacity: 0.09 }));
  spot.rotation.x = -Math.PI / 2;
  spot.position.set(x, 0.006, 0);
  scene.add(spot);
}

interface FighterVisual {
  root: THREE.Group;
  body: THREE.Group;
  arms: THREE.Mesh[];
  legs: THREE.Mesh[];
  name: string;
}
function createFighterVisual(name: string, palette: { outfit: string; accent: string; skin: string; hair: string }): FighterVisual {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const outfit = mat(palette.outfit), accent = mat(palette.accent), skin = mat(palette.skin), hair = mat(palette.hair);
  const dark = mat('#24232a'), gold = mat('#d5a34d', 0.38), white = mat('#f3f0e9');
  const chef = name === 'Giovanni';
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(chef ? 0.43 : 0.53, chef ? 0.72 : 0.68, 6, 14), outfit);
  torso.position.y = 1.48; torso.castShadow = true; body.add(torso);
  if (!chef) {
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.52, 24, 18), skin);
    belly.scale.set(1.05, 0.82, 0.88); belly.position.set(0, 1.22, 0.12); belly.castShadow = true; body.add(belly);
  } else {
    for (const side of [-1, 1]) {
      const collar = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.34, 4), white);
      collar.position.set(side * 0.2, 1.92, 0.32); collar.rotation.z = side * 0.5; collar.rotation.x = -0.2; body.add(collar);
    }
  }
  const apron = new THREE.Mesh(new THREE.BoxGeometry(chef ? 0.66 : 0.72, 0.76, 0.13), accent);
  apron.position.set(0, 1.25, 0.43); apron.castShadow = true; body.add(apron);
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.035), mat(chef ? '#76262b' : '#80612f'));
  pocket.position.set(0, 1.28, 0.51); body.add(pocket);
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.08), accent);
    strap.position.set(side * 0.28, 1.72, 0.42); strap.rotation.z = side * -0.2; body.add(strap);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(chef ? 0.37 : 0.42, 28, 20), skin);
  head.position.y = 2.48; head.castShadow = true; body.add(head);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(chef ? 0.39 : 0.43, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.48), hair);
  hairCap.position.y = 2.59; body.add(hairCap);
  if (chef) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.13, 24), white);
    band.position.y = 2.82; body.add(band);
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 14), white);
    hat.scale.set(1, 0.72, 0.92); hat.position.y = 3.02; body.add(hat);
  } else {
    const sideHair = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), hair);
    sideHair.scale.set(0.8, 1.3, 0.7); sideHair.position.set(-0.32, 2.48, 0.02); body.add(sideHair);
    const sideHairR = sideHair.clone(); sideHairR.position.x = 0.32; body.add(sideHairR);
  }
  const eyeGeo = new THREE.SphereGeometry(0.045, 12, 10), browGeo = new THREE.BoxGeometry(0.13, 0.035, 0.05);
  for (const x of [-0.14, 0.14]) {
    const eye = new THREE.Mesh(eyeGeo, dark); eye.position.set(x, 2.49, 0.345); body.add(eye);
    const brow = new THREE.Mesh(browGeo, hair); brow.position.set(x, 2.59, 0.34); brow.rotation.z = x * (chef ? -0.45 : 0.35); body.add(brow);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), skin);
  nose.scale.set(0.8, 0.75, 0.8); nose.position.set(0, 2.4, 0.38); body.add(nose);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.025), dark);
  mouth.position.set(0, 2.31, 0.36); body.add(mouth);
  if (!chef) {
    const moustache = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), hair);
    moustache.scale.set(1.8, 0.48, 0.45); moustache.position.set(0, 2.34, 0.39); body.add(moustache);
  }
  const arms: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(chef ? 0.13 : 0.17, 0.52, 5, 12), skin);
    arm.position.set(side * (chef ? 0.58 : 0.68), 1.56, 0.1); arm.rotation.z = side * -0.34;
    arm.castShadow = true; body.add(arm); arms.push(arm);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.14, 0.12, 12), chef ? white : outfit);
    cuff.rotation.z = Math.PI / 2; cuff.position.set(side * (chef ? 0.78 : 0.88), 1.32, 0.12); body.add(cuff);
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), chef ? white : skin);
    fist.position.set(side * (chef ? 0.82 : 0.92), 1.25, 0.15); fist.castShadow = true; body.add(fist);
  }
  if (chef) {
    for (let y = 1.55; y <= 1.78; y += 0.2) {
      const button = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), gold);
      button.position.set(0.12, y, 0.43); body.add(button);
    }
  } else {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.13, 0.62), dark);
    belt.position.set(0, 0.92, 0.05); body.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.04), gold);
    buckle.position.set(0, 0.92, 0.38); body.add(buckle);
  }
  const legs: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(chef ? 0.17 : 0.21, 0.55, 5, 12), dark);
    leg.position.set(side * 0.23, 0.48, 0); leg.castShadow = true; body.add(leg); legs.push(leg);
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), dark);
    shoe.scale.set(1.2, 0.55, 1.5); shoe.position.set(side * 0.23, 0.12, 0.12); body.add(shoe);
  }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(chef ? 0.72 : 0.86, 28), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.24 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.015; root.add(shadow);
  scene.add(root);
  return { root, body, arms, legs, name };
}

const player = createFighter(-3, 1);
const cpu = createFighter(3, -1);
const playerVisual = createFighterVisual('Giovanni', { outfit: '#e8e8ed', accent: '#a52e32', skin: '#d6a17d', hair: '#30231f' });
const cpuVisual = createFighterVisual('Big Antonio', { outfit: '#263c50', accent: '#b18a43', skin: '#bd896c', hair: '#51443b' });
playerVisual.root.position.x = player.x;
cpuVisual.root.position.x = cpu.x;
cpuVisual.root.scale.setScalar(1.12);

const characterMixers: THREE.AnimationMixer[] = [];
const loadedCharacters: Array<{ source: THREE.Group; model: THREE.Group }> = [];
const gltfLoader = new GLTFLoader();

async function loadFinalCharacter(url: string, placeholder: THREE.Group): Promise<void> {
  try {
    const gltf = await gltfLoader.loadAsync(url);
    gltf.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    gltf.scene.position.copy(placeholder.position);
    gltf.scene.rotation.copy(placeholder.rotation);
    gltf.scene.scale.copy(placeholder.scale);
    scene.add(gltf.scene);
    loadedCharacters.push({ source: placeholder, model: gltf.scene });
    placeholder.visible = false;
    if (gltf.animations.length > 0) {
      const mixer = new THREE.AnimationMixer(gltf.scene);
      const idle = gltf.animations.find((clip) => /idle|stand/i.test(clip.name)) ?? gltf.animations[0];
      mixer.clipAction(idle).play();
      characterMixers.push(mixer);
    }
  } catch {
    // Missing GLB is expected until the final authored character asset is added.
  }
}

void loadFinalCharacter('/assets/giovanni.glb', playerVisual.root);
void loadFinalCharacter('/assets/big-antonio.glb', cpuVisual.root);

const keys = new Set<string>();
const impactEffects: Array<{ mesh: THREE.Mesh; life: number }> = [];
let audioContext: AudioContext | null = null;

function playImpact(kind: AttackKind) {
  if (muted) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state === 'suspended') void audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    const base = kind === 'special' ? 95 : kind === 'kick' ? 145 : 210;
    oscillator.type = kind === 'special' ? 'sawtooth' : 'triangle';
    oscillator.frequency.setValueAtTime(base, now);
    oscillator.frequency.exponentialRampToValueAtTime(42, now + 0.13);
    gain.gain.setValueAtTime(kind === 'special' ? 0.2 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'special' ? 0.34 : 0.18));
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.36);
  } catch {
    // Audio is an enhancement; combat must remain playable if browser audio is unavailable.
  }
}

function spawnImpact(x: number, y: number, z: number, kind: AttackKind) {
  const material = new THREE.MeshBasicMaterial({
    color: kind === 'special' ? '#fff0a8' : '#f5a64a',
    transparent: true,
    opacity: 0.9,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(kind === 'special' ? 0.58 : 0.34, 0.035, 8, 28), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = Math.PI / 2;
  scene.add(mesh);
  impactEffects.push({ mesh, life: kind === 'special' ? 0.42 : 0.25 });
}
let elapsed = 0;
let remaining = 60;
let ended = false;
let paused = false;
let muted = false;
let matchFinished = false;
let roundNumber = 1;
let playerRounds = 0;
let cpuRounds = 0;
let messageUntil = 2.2;
let lastFrameTime = performance.now() / 1000;
let lastCpuAttack = 0;
let cpuAttackCount = 0;
let cpuWindup = 0;
let cpuPendingAttack: AttackKind | null = null;
let cameraShake = 0;
let cpuDifficulty: 'easy' | 'normal' | 'hard' = 'normal';
let comboStatusUntil = 0;
const combo = createComboState();
const message = document.querySelector<HTMLDivElement>('#round-message')!;
const timer = document.querySelector<HTMLSpanElement>('#round-timer')!;
const restart = document.querySelector<HTMLButtonElement>('#restart')!;
const pauseButton = document.querySelector<HTMLButtonElement>('#pause')!;
const soundButton = document.querySelector<HTMLButtonElement>('#sound')!;
const comboStatus = document.querySelector<HTMLDivElement>('#combo-status')!;
const roundNumberLabel = document.querySelector<HTMLElement>('#round-number')!;
const scoreLine = document.querySelector<HTMLElement>('#score-line')!;
const difficultyButton = document.querySelector<HTMLButtonElement>('#difficulty')!;
const databaseStatus = document.querySelector<HTMLDivElement>('#database-status');

async function checkDatabase() {
  if (!databaseStatus) return;
  try {
    const response = await fetch('/api/health', { headers: { Accept: 'application/json' } });
    const result = await response.json() as { status?: string; database?: string };
    const connected = response.ok && result.database === 'connected';
    databaseStatus.classList.toggle('online', connected);
    databaseStatus.classList.toggle('offline', !connected);
    databaseStatus.querySelector('span')!.textContent = connected ? 'DATABASE CONNECTED' : 'DATABASE OFFLINE';
  } catch {
    databaseStatus.classList.remove('online');
    databaseStatus.classList.add('offline');
    databaseStatus.querySelector('span')!.textContent = 'DATABASE OFFLINE';
  }
}
void checkDatabase();

function announce(title: string, subtitle: string, duration = 1.2) {
  message.innerHTML = `<span>${title}</span><small>${subtitle}</small>`;
  message.classList.add('visible');
  messageUntil = elapsed + duration;
}
announce('FIGHT', 'Preparati allo scontro', 2.2);

function updateHealth(id: string, textId: string, fighter: FighterState) {
  const bar = document.querySelector<HTMLDivElement>(id)!;
  bar.style.width = `${fighter.health}%`;
  document.querySelector<HTMLElement>(textId)!.textContent = `${fighter.health} / 100`;
  bar.classList.toggle('critical', fighter.health <= 30);
}
function attack(kind: AttackKind) {
  if (ended || paused) return;
  const multiplier = canHit(player, cpu, kind) ? registerComboInput(combo, kind, elapsed) : 1;
  if (applyAttack(player, cpu, kind, multiplier)) {
    comboStatus.textContent = multiplier > 1.2 ? 'COMBO SPECIALE ×1.5' : multiplier > 1 ? `COMBO ×${multiplier.toFixed(2)}` : '';
    comboStatusUntil = elapsed + 1.25;
    cameraShake = kind === 'special' ? 0.28 : kind === 'kick' ? 0.18 : 0.1;
    playerVisual.arms[1].rotation.x = kind === 'special' ? -1.05 : kind === 'kick' ? -0.65 : -0.85;
    playerVisual.arms[0].rotation.x = 0.18;
    announce(kind === 'special' ? 'CHEF’S KISS!' : kind === 'kick' ? 'CALCIO!' : 'COLPO!', 'Attacco a segno', 0.55);
    cpuVisual.body.rotation.z = -0.22 * player.facing;
    playerVisual.body.rotation.z = kind === 'kick' ? -0.42 * player.facing : kind === 'special' ? -0.3 * player.facing : -0.18 * player.facing;
    playImpact(kind);
    spawnImpact((player.x + cpu.x) / 2, 1.45 + (player.z + cpu.z) / 2, 0.3, kind);
  } else if (player.cooldown <= 0) {
    announce('A VUOTO!', 'Avvicinati per colpire', 0.45);
    player.cooldown = 0.18;
  }
}
function resetRound() {
  Object.assign(player, createFighter(-3, 1));
  Object.assign(cpu, createFighter(3, -1));
  remaining = 60; elapsed = 0; ended = false; paused = false; matchFinished = false; lastCpuAttack = 0; cpuAttackCount = 0; cpuWindup = 0; cpuPendingAttack = null; cameraShake = 0; keys.clear(); Object.assign(combo, createComboState());
  roundNumberLabel.textContent = String(roundNumber).padStart(2, '0');
  scoreLine.textContent = `${playerRounds} — ${cpuRounds}`;
  comboStatus.textContent = '';
  pauseButton.textContent = 'Ⅱ';
  pauseButton.setAttribute('aria-label', 'Metti in pausa');
  playerVisual.root.position.set(player.x, 0, 0.45);
  cpuVisual.root.position.set(cpu.x, 0, -0.15);
  announce('FIGHT', `ROUND ${roundNumber} · AL MEGLIO DI TRE`, 2);
  updateHealth('#player-health', '#player-health-text', player);
  updateHealth('#cpu-health', '#cpu-health-text', cpu);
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
  soundButton.textContent = muted ? '♫̸' : '♫';
  soundButton.setAttribute('aria-label', muted ? 'Attiva audio' : 'Disattiva audio');
}
restart.addEventListener('click', resetMatch);
pauseButton.addEventListener('click', togglePause);
soundButton.addEventListener('click', toggleSound);
function setDifficulty(level: 'easy' | 'normal' | 'hard') {
  cpuDifficulty = level;
  difficultyButton.textContent = level === 'easy' ? 'CPU · FACILE' : level === 'hard' ? 'CPU · DIFFICILE' : 'CPU · NORMALE';
  difficultyButton.setAttribute('aria-label', `Difficoltà CPU: ${level}`);
  announce('DIFFICOLTÀ', level === 'easy' ? 'Allenamento rilassato' : level === 'hard' ? 'La CPU non farà sconti' : 'Sfida equilibrata', 1);
}
difficultyButton.addEventListener('click', () => setDifficulty(cpuDifficulty === 'easy' ? 'normal' : cpuDifficulty === 'normal' ? 'hard' : 'easy'));
window.addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => {
  keys.clear();
  if (document.hidden && !paused && !ended) togglePause();
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', ' '].includes(key)) event.preventDefault();
  keys.add(key);
  if (event.repeat) return;
  if (key === 'j') attack('punch');
  if (key === 'k') attack('kick');
  if (key === 'l') attack('special');
  if (key === 'w' || key === 'arrowup') jumpFighter(player);
  if (key === 'r') { if (ended) nextRound(); else resetMatch(); }
  if (key === 'p' || key === 'escape') togglePause();
  if (key === 'm') toggleSound();
  if (key === '1') setDifficulty('easy');
  if (key === '2') setDifficulty('normal');
  if (key === '3') setDifficulty('hard');
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((button) => {
  const key = button.dataset.key!;
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (key === 'j') attack('punch');
    else if (key === 'k') attack('kick');
    else if (key === 'l') attack('special');
    else if (key === 'w') jumpFighter(player);
    else keys.add(key);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) button.addEventListener(type, () => keys.delete(key));
});

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now() / 1000;
  const delta = Math.min(0.04, Math.max(0, now - lastFrameTime));
  lastFrameTime = now;
  if (!paused) elapsed += delta;
  for (const mixer of characterMixers) if (!paused) mixer.update(delta);
  for (const character of loadedCharacters) {
    character.model.position.copy(character.source.position);
    character.model.rotation.copy(character.source.rotation);
    character.model.scale.copy(character.source.scale);
  }
  if (!ended && !paused) {
    remaining = Math.max(0, remaining - delta);
    moveFighter(player, (keys.has('a') || keys.has('arrowleft') ? -1 : 0) + (keys.has('d') || keys.has('arrowright') ? 1 : 0), delta);
    tickFighter(player, delta); tickFighter(cpu, delta);
    resolveFighterOverlap(player, cpu);
    const distance = Math.abs(cpu.x - player.x);
    if (cpu.health > 0 && player.health > 0) {
      if (distance > 1.55) {
        moveFighter(cpu, player.x > cpu.x ? 1 : -1, delta * (cpuDifficulty === 'easy' ? 0.48 : cpuDifficulty === 'hard' ? 0.78 : 0.62));
        cpuPendingAttack = null;
        cpuWindup = 0;
      } else if (cpuPendingAttack) {
        cpuWindup -= delta;
        if (cpuWindup <= 0) {
          const cpuMove = cpuPendingAttack;
          cpuPendingAttack = null;
          if (applyAttack(cpu, player, cpuMove, cpuDifficulty === 'easy' ? 0.78 : cpuDifficulty === 'hard' ? 1.12 : 1)) {
            lastCpuAttack = elapsed; cpuAttackCount++; playerVisual.body.rotation.z = 0.2 * cpu.facing;
            playerVisual.arms[0].rotation.x = -0.45; cameraShake = cpuMove === 'special' ? 0.3 : 0.14;
            playImpact(cpuMove); spawnImpact((player.x + cpu.x) / 2, 1.4 + (player.z + cpu.z) / 2, 0.25, cpuMove);
          }
        }
      } else if (elapsed - lastCpuAttack > (cpuDifficulty === 'easy' ? 1.65 : cpuDifficulty === 'hard' ? 0.82 : 1.15) && cpu.cooldown <= 0) {
        cpu.facing = player.x > cpu.x ? 1 : -1;
        cpuPendingAttack = cpuAttackCount > 0 && cpuAttackCount % 4 === 3 ? 'special' : cpuAttackCount % 2 === 0 ? 'punch' : 'kick';
        cpuWindup = cpuPendingAttack === 'special' ? 0.48 : 0.28;
        cpuVisual.arms[0].rotation.x = -0.55;
        announce('ATTENZIONE!', 'Big Antonio prepara un attacco', 0.55);
      }
    }
    playerVisual.root.position.set(player.x, player.z, 0.45);
    cpuVisual.root.position.set(cpu.x, cpu.z, -0.15);
    playerVisual.root.rotation.y = player.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
    cpuVisual.root.rotation.y = cpu.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
    playerVisual.body.rotation.z = THREE.MathUtils.damp(playerVisual.body.rotation.z, 0, 10, delta);
    cpuVisual.body.rotation.z = THREE.MathUtils.damp(cpuVisual.body.rotation.z, 0, 10, delta);
    for (const arm of playerVisual.arms) arm.rotation.x = THREE.MathUtils.damp(arm.rotation.x, 0, 9, delta);
    if (cpuPendingAttack) cpuVisual.arms[0].rotation.x = -0.62;
    else for (const arm of cpuVisual.arms) arm.rotation.x = THREE.MathUtils.damp(arm.rotation.x, 0, 9, delta);
    const walk = Math.sin(elapsed * 10) * 0.08;
    playerVisual.legs[0].rotation.x = keys.size ? walk : 0;
    playerVisual.legs[1].rotation.x = keys.size ? -walk : 0;
    cpuVisual.legs[0].rotation.x = distance > 1.6 ? walk * 0.7 : 0;
    cpuVisual.legs[1].rotation.x = distance > 1.6 ? -walk * 0.7 : 0;
    if (remaining <= 0 || player.health <= 0 || cpu.health <= 0) {
      ended = true;
      const winner = player.health === cpu.health ? 'PAREGGIO' : player.health > cpu.health ? 'GIOVANNI VINCE!' : 'BIG ANTONIO VINCE!';
      if (player.health > cpu.health) playerRounds++;
      else if (cpu.health > player.health) cpuRounds++;
      scoreLine.textContent = `${playerRounds} — ${cpuRounds}`;
      matchFinished = playerRounds === 2 || cpuRounds === 2 || roundNumber >= 3;
      announce(matchFinished ? (playerRounds > cpuRounds ? 'MATCH VINTO!' : cpuRounds > playerRounds ? 'BIG ANTONIO VINCE IL MATCH!' : 'MATCH IN PARITÀ') : winner, matchFinished ? 'Premi R o NUOVO MATCH per ricominciare' : 'Premi R per il round successivo', 999);
    }
    if (elapsed > messageUntil && !ended && !paused) message.classList.remove('visible');
  }
  if (!paused && comboStatus.textContent && elapsed > comboStatusUntil) comboStatus.textContent = '';
  for (let i = impactEffects.length - 1; i >= 0; i--) {
    if (paused) break;
    const effect = impactEffects[i];
    effect.life -= delta;
    const material = effect.mesh.material as THREE.MeshBasicMaterial;
    material.opacity = Math.max(0, effect.life / 0.42);
    effect.mesh.scale.multiplyScalar(1 + delta * 3.2);
    if (effect.life <= 0) {
      scene.remove(effect.mesh);
      effect.mesh.geometry.dispose();
      material.dispose();
      impactEffects.splice(i, 1);
    }
  }
  timer.textContent = String(Math.ceil(remaining)).padStart(2, '0');
  updateHealth('#player-health', '#player-health-text', player);
  updateHealth('#cpu-health', '#cpu-health-text', cpu);
  const targetX = (player.x + cpu.x) / 2;
  cameraShake = Math.max(0, cameraShake - delta * 1.8);
  camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX * 0.18, 2.2, delta) + Math.sin(elapsed * 83) * cameraShake;
  camera.position.y = 7.2 + Math.cos(elapsed * 71) * cameraShake * 0.32;
  camera.lookAt(targetX * 0.12, 1.85, 0);
  renderer.render(scene, camera);
}

function resize() {
  const width = mount!.clientWidth || 1;
  const height = mount!.clientHeight || 1;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(mount);
resize();
animate();