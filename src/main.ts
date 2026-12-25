import * as THREE from 'three';
import { loadCharacter, type CharacterId } from './characterLoader';
import { applyAttack, canHit, createComboState, getWhiffRecovery, sanitizeDelta, createFighter, jumpFighter, moveFighter, registerComboInput, resolveFighterOverlap, spendSuperMeter, chargeSuperMeter, tickFighter, type AttackKind, type FighterState } from './combat';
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
const rimLight=new THREE.PointLight(0x397dff,38,22);rimLight.position.set(5,5,-4);scene.add(rimLight);
const warmFill=new THREE.PointLight(0xff6a3d,18,18);warmFill.position.set(-7,3.2,-2.5);scene.add(warmFill);
const coolRim=new THREE.DirectionalLight(0x4c79ff,1.7);coolRim.position.set(7,5,-7);scene.add(coolRim);

const mat = (color: string, roughness = 0.72, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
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

// Procedural tiled backsplash texture.
const tileCanvas=document.createElement('canvas');tileCanvas.width=512;tileCanvas.height=512;const tileContext=tileCanvas.getContext('2d');
if(tileContext){tileContext.fillStyle='#343b47';tileContext.fillRect(0,0,512,512);for(let y=0;y<512;y+=64)for(let x=0;x<512;x+=64){const shade=48+Math.floor(Math.random()*18);tileContext.fillStyle=`rgb(${shade},${shade+5},${shade+12})`;tileContext.fillRect(x+2,y+2,60,60);tileContext.strokeStyle='#171d27';tileContext.lineWidth=3;tileContext.strokeRect(x+1,y+1,62,62);tileContext.strokeStyle='#68717d55';tileContext.lineWidth=1;tileContext.strokeRect(x+5,y+5,54,54);}}
const tileTexture=new THREE.CanvasTexture(tileCanvas);tileTexture.colorSpace=THREE.SRGBColorSpace;tileTexture.wrapS=tileTexture.wrapT=THREE.RepeatWrapping;tileTexture.repeat.set(3,2);box(24,8,0.5,new THREE.MeshStandardMaterial({map:tileTexture,roughness:0.7}),0,4,-7);for(let x=-10;x<=10;x+=2)box(0.035,7.5,0.025,mat('#737b88'),x,4,-6.72);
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
// Cucina attrezzata: mensola, padelle, utensili e fornelli.
box(8.5,0.12,0.32,mat('#747d8a',0.35),1.2,3.35,-6.1);
for(let i=0;i<4;i++){const pan=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.32,0.055,24),mat('#3c4654',0.28,0.75));pan.position.set(-1.6+i*0.85,2.92,-6.12);pan.castShadow=true;scene.add(pan);const handle=new THREE.Mesh(new THREE.BoxGeometry(0.48,0.045,0.07),mat('#aeb6c1',0.3,0.8));handle.position.set(-1.15+i*0.85,2.92,-6.12);scene.add(handle);}
box(5.2,0.16,0.52,mat('#9aa3ae',0.42),-6.5,2.55,-5.95);
for(let i=0;i<3;i++){const burner=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.38,0.08,24),mat('#171b22',0.4,0.5));burner.position.set(-7.9+i*1.35,1.43,-4.6);scene.add(burner);const flame=new THREE.Mesh(new THREE.TorusGeometry(0.2,0.035,6,24),new THREE.MeshBasicMaterial({color:'#ff843c',transparent:true,opacity:0.8}));flame.rotation.x=Math.PI/2;flame.position.set(-7.9+i*1.35,1.49,-4.6);scene.add(flame);}
for(let i=0;i<3;i++){const utensil=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.025,0.75,8),mat('#b8c2ce',0.25,0.8));utensil.position.set(2.2+i*0.24,2.95,-6.08);utensil.rotation.z=(i-1)*0.14;scene.add(utensil);}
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
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const chef = name === 'Giovanni';
  const material = (color: string, roughness = 0.72, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const outfit = material(palette.outfit, 0.82);
  const accent = material(palette.accent, 0.78);
  const skin = material(palette.skin, 0.9);
  const hair = material(palette.hair, 0.95);
  const dark = material('#20232b');
  const trousers = material(chef ? '#20232b' : '#202a3b', 0.9);
  const seam = material(chef ? '#d5d1c8' : '#d4b98c', 0.86);
  const white = material('#f4f1eb');
  const metal = material('#b8c2ce', 0.3, 0.72);
  const glasses = material(chef ? '#17191e' : '#1262bd', 0.28, 0.28);
  const beard = material(chef ? '#30231f' : '#e5e2dc', 0.98);
  const gold = material('#d2a04b', 0.32, 0.65);

  const addMesh = (geometry: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent = body) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const ellipsoid = (mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const mesh = addMesh(new THREE.SphereGeometry(1, 24, 18), mat, x, y, z);
    mesh.scale.set(sx, sy, sz);
    return mesh;
  };

  // Silhouette and proportions follow the approved character sheet:
  // Antonio is broad and heavy; Giovanni is leaner, compact and athletic.
  const torso = addMesh(new THREE.CapsuleGeometry(chef ? 0.39 : 0.49, chef ? 0.7 : 0.62, 8, 18), outfit, 0, 1.48, 0);
  torso.scale.set(chef ? 1 : 1.2, 1, chef ? 0.9 : 1.05);
  if (!chef) {
    ellipsoid(outfit, 0, 1.18, 0.16, 0.57, 0.48, 0.54);
    // Burgundy polo collar and short placket.
    for (const side of [-1, 1]) {
      const collar = addMesh(new THREE.ConeGeometry(0.17, 0.24, 4), outfit, side * 0.13, 1.91, 0.29);
      collar.rotation.x = -0.5;
      collar.rotation.z = side * 0.55;
    }
    addMesh(new THREE.BoxGeometry(0.055, 0.3, 0.025), dark, 0, 1.72, 0.43);
    for (let y = 1.66; y <= 1.82; y += 0.12) ellipsoid(gold, 0.035, y, 0.455, 0.025, 0.025, 0.015);
  } else {
    // White chef jacket with a double-breasted front.
    for (let y = 1.52; y <= 1.82; y += 0.15) {
      ellipsoid(gold, -0.12, y, 0.37, 0.027, 0.027, 0.018);
      ellipsoid(gold, 0.12, y - 0.06, 0.37, 0.027, 0.027, 0.018);
    }
    const collarL = addMesh(new THREE.ConeGeometry(0.18, 0.3, 4), white, -0.16, 1.91, 0.28);
    const collarR = collarL.clone(); collarR.position.x = 0.16; collarR.rotation.z = Math.PI;
    body.add(collarR);
  }

  // Clothing details: crossed apron straps, apron bib, pocket and waist tie.
  if (chef) {
    const bib = addMesh(new THREE.BoxGeometry(0.64, 0.72, 0.09), dark, 0, 1.31, 0.42);
    bib.scale.set(1, 1, 1);
    for (const side of [-1, 1]) {
      const strap = addMesh(new THREE.BoxGeometry(0.075, 0.54, 0.07), dark, side * 0.23, 1.76, 0.34);
      strap.rotation.z = side * -0.12;
    }
    addMesh(new THREE.BoxGeometry(0.28, 0.18, 0.025), material('#343943'), 0, 1.26, 0.48);
    // Crossed utensils emblem.
    const fork = addMesh(new THREE.BoxGeometry(0.035, 0.23, 0.025), metal, -0.055, 1.48, 0.49);
    fork.rotation.z = -0.58;
    const spoon = addMesh(new THREE.BoxGeometry(0.035, 0.23, 0.025), metal, 0.055, 1.48, 0.49);
    spoon.rotation.z = 0.58;
    ellipsoid(metal, 0.105, 1.56, 0.49, 0.055, 0.07, 0.018);
    addMesh(new THREE.BoxGeometry(0.7, 0.075, 0.09), dark, 0, 0.99, 0.04);
  } else {
    // Distinctive tan suspenders with metal clips and a broad belt.
    for (const side of [-1, 1]) {
      const strap = addMesh(new THREE.BoxGeometry(0.105, 0.91, 0.075), material('#b89b69'), side * 0.29, 1.62, 0.43);
      strap.rotation.z = side * -0.14;
      addMesh(new THREE.BoxGeometry(0.14, 0.11, 0.035), metal, side * 0.29, 1.2, 0.49);
    }
    addMesh(new THREE.BoxGeometry(0.11, 0.82, 0.07), material('#b89b69'), 0, 1.65, -0.42);
    addMesh(new THREE.BoxGeometry(1.02, 0.13, 0.64), dark, 0, 0.88, 0.02);
    addMesh(new THREE.BoxGeometry(0.17, 0.15, 0.04), gold, 0, 0.88, 0.36);
  }

  // Tailored garment finish: visible seams, pocket stitching and trouser creases.
  if (chef) {
    for (const side of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.012, 0.48, 0.012), seam, side * 0.29, 1.3, 0.47);
    }
    addMesh(new THREE.BoxGeometry(0.3, 0.018, 0.018), seam, 0, 1.18, 0.49);
    for (const side of [-1, 1]) {
      const trouserSeam = addMesh(new THREE.BoxGeometry(0.018, 0.48, 0.018), material('#343944'), side * 0.21, 0.47, 0.19);
      trouserSeam.rotation.z = side * 0.02;
    }
  } else {
    // Polo placket, hem and stitched trouser pockets.
    addMesh(new THREE.BoxGeometry(0.035, 0.31, 0.018), seam, -0.11, 1.53, 0.47);
    addMesh(new THREE.BoxGeometry(0.74, 0.025, 0.018), seam, 0, 0.99, 0.46);
    for (const side of [-1, 1]) {
      const pocket = addMesh(new THREE.BoxGeometry(0.22, 0.16, 0.025), dark, side * 0.31, 0.76, 0.34);
      pocket.rotation.z = side * -0.12;
    }
  }

  // Head, neck and ears.
  addMesh(new THREE.CylinderGeometry(0.16, 0.18, 0.22, 18), skin, 0, 2.12, 0);
  ellipsoid(skin, 0, 2.49, 0.02, chef ? 0.36 : 0.39, chef ? 0.43 : 0.4, 0.34);
  for (const side of [-1, 1]) {
    ellipsoid(skin, side * 0.36, 2.48, 0.01, 0.075, 0.12, 0.075);
  }

  if (chef) {
    // Close-shaved head, no chef hat: matches the approved portrait.
    // Exposed shaved scalp: no artificial hair cap on Giovanni.
    // Full dark beard wrapping the jaw and chin.
    ellipsoid(beard, 0, 2.27, 0.18, 0.32, 0.25, 0.22);
    ellipsoid(beard, 0, 2.18, 0.17, 0.25, 0.17, 0.2);
    ellipsoid(beard, -0.22, 2.34, 0.12, 0.12, 0.19, 0.15);
    ellipsoid(beard, 0.22, 2.34, 0.12, 0.12, 0.19, 0.15);
  } else {
    // Short white hair around the sides and back, with a receding crown.
    ellipsoid(hair, 0, 2.78, -0.12, 0.35, 0.12, 0.29);
    for (const side of [-1, 1]) ellipsoid(hair, side * 0.31, 2.55, -0.015, 0.11, 0.23, 0.26);
    // Large white beard, moustache and cheek volume.
    ellipsoid(beard, 0, 2.25, 0.17, 0.33, 0.28, 0.23);
    ellipsoid(beard, 0, 2.08, 0.14, 0.25, 0.2, 0.2);
    ellipsoid(beard, -0.23, 2.36, 0.13, 0.13, 0.18, 0.16);
    ellipsoid(beard, 0.23, 2.36, 0.13, 0.13, 0.18, 0.16);
    ellipsoid(beard, -0.09, 2.39, 0.32, 0.13, 0.07, 0.07);
    ellipsoid(beard, 0.09, 2.39, 0.32, 0.13, 0.07, 0.07);
  }

  // Sculpted beard locks give both faces a less toy-like silhouette.
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.075;
    const y = chef ? 2.24 - Math.abs(i - 3) * 0.018 : 2.2 - Math.abs(i - 3) * 0.02;
    const lock = ellipsoid(beard, x, y, chef ? 0.345 : 0.35, 0.045, chef ? 0.13 : 0.15, 0.045);
    lock.rotation.z = (i - 3) * 0.09;
  }
  if (!chef) {
    // Short silver sideburns and crown strands, matching Antonio's white hairline.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const strand = ellipsoid(hair, side * (0.29 + i * 0.018), 2.62 - i * 0.055, -0.005, 0.055, 0.11, 0.12);
        strand.rotation.z = side * 0.22;
      }
    }
  }

  // Nose, eyes and expressive brows.
  ellipsoid(skin, 0, 2.47, 0.34, 0.07, 0.09, 0.085);
  for (const side of [-1, 1]) {
    ellipsoid(dark, side * 0.145, 2.54, 0.315, 0.045, 0.035, 0.025);
    const brow = addMesh(new THREE.BoxGeometry(0.13, 0.035, 0.045), hair, side * 0.145, 2.63, 0.31);
    brow.rotation.z = side * (chef ? -0.12 : 0.18);
  }
  addMesh(new THREE.BoxGeometry(0.13, 0.025, 0.025), dark, 0, 2.34, 0.365);

  // Signature rectangular glasses, built from rims, bridge and temples.
  for (const side of [-1, 1]) {
    addMesh(new THREE.BoxGeometry(0.22, 0.145, 0.045), glasses, side * 0.145, 2.535, 0.36);
    const lens = addMesh(new THREE.BoxGeometry(0.17, 0.105, 0.012), material('#8db6d2', 0.18, 0.08), side * 0.145, 2.535, 0.389);
    (lens.material as THREE.MeshStandardMaterial).transparent = true;
    (lens.material as THREE.MeshStandardMaterial).opacity = 0.22;
    addMesh(new THREE.BoxGeometry(0.07, 0.035, 0.035), glasses, side * 0.145, 2.625, 0.36);
    const temple = addMesh(new THREE.BoxGeometry(0.24, 0.025, 0.035), glasses, side * 0.36, 2.55, 0.12);
    temple.rotation.y = side * -0.18;
  }
  addMesh(new THREE.BoxGeometry(0.08, 0.035, 0.04), glasses, 0, 2.55, 0.37);
  if (chef) {
    // Small silver hoop earrings on both ears.
    for (const side of [-1, 1]) {
      const hoop = addMesh(new THREE.TorusGeometry(0.065, 0.012, 8, 18), metal, side * 0.39, 2.39, 0.04);
      hoop.rotation.y = Math.PI / 2;
    }
  }

  const arms: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const upper = addMesh(new THREE.CapsuleGeometry(chef ? 0.13 : 0.17, 0.48, 6, 14), skin, side * (chef ? 0.55 : 0.68), 1.55, 0.06);
    upper.rotation.z = side * -0.28;
    // Visible short sleeves: white chef-jacket sleeves for Giovanni, burgundy polo sleeves for Antonio.
    const sleeve = addMesh(new THREE.CapsuleGeometry(chef ? 0.145 : 0.19, 0.23, 6, 14), outfit, side * (chef ? 0.52 : 0.64), 1.66, 0.055);
    sleeve.rotation.z = side * -0.28;
    const sleeveEdge = addMesh(new THREE.CylinderGeometry(chef ? 0.145 : 0.19, chef ? 0.145 : 0.19, 0.045, 18), chef ? white : accent, side * (chef ? 0.64 : 0.77), 1.49, 0.08);
    sleeveEdge.rotation.z = Math.PI / 2;
    arms.push(upper);
    const cuff = addMesh(new THREE.CylinderGeometry(chef ? 0.14 : 0.17, chef ? 0.14 : 0.17, 0.12, 16), chef ? white : outfit, side * (chef ? 0.73 : 0.88), 1.31, 0.1);
    cuff.rotation.z = Math.PI / 2;
    const forearm = addMesh(new THREE.CapsuleGeometry(chef ? 0.12 : 0.16, 0.25, 5, 12), skin, side * (chef ? 0.78 : 0.93), 1.2, 0.12);
    forearm.rotation.z = side * -0.12;
    ellipsoid(chef ? skin : skin, side * (chef ? 0.81 : 0.96), 1.08, 0.14, 0.14, 0.13, 0.14);
  }

  // Trousers, cuffs and bright sneakers.
  const legs: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const leg = addMesh(new THREE.CapsuleGeometry(chef ? 0.16 : 0.21, chef ? 0.53 : 0.58, 6, 14), trousers, side * (chef ? 0.21 : 0.27), 0.47, 0);
    legs.push(leg);
    addMesh(new THREE.CylinderGeometry(chef ? 0.16 : 0.21, chef ? 0.16 : 0.21, 0.1, 16), trousers, side * (chef ? 0.21 : 0.27), 0.16, 0);
    const shoe = ellipsoid(white, side * (chef ? 0.21 : 0.27), 0.12, 0.13, chef ? 0.2 : 0.23, 0.12, 0.34);
    shoe.rotation.y = 0;
    addMesh(new THREE.BoxGeometry(chef ? 0.3 : 0.34, 0.025, 0.42), material('#c6c6c4'), side * (chef ? 0.21 : 0.27), 0.045, 0.14);
    for (let lace = 0; lace < 3; lace++) {
      addMesh(new THREE.BoxGeometry(0.12, 0.012, 0.018), metal, side * (chef ? 0.21 : 0.27), 0.19 + lace * 0.025, 0.31 - lace * 0.055);
    }
  }

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(chef ? 0.72 : 0.94, 32),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.26 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);
  scene.add(root);
  return { root, body, arms, legs, name };
}

const player = createFighter(-3, 1);
const cpu = createFighter(3, -1);
const playerVisual = createFighterVisual('Giovanni', { outfit: '#f0eee8', accent: '#24262d', skin: '#d6a17d', hair: '#30231f' });
const cpuVisual = createFighterVisual('Big Antonio', { outfit: '#792d3b', accent: '#b89b69', skin: '#d6a17d', hair: '#dedbd3' });
playerVisual.root.position.x = player.x;
cpuVisual.root.position.x = cpu.x;
cpuVisual.root.scale.setScalar(1);

const characterMixers: THREE.AnimationMixer[] = [];
const loadedCharacters: Array<{ source: THREE.Group; model: THREE.Group; mixer: THREE.AnimationMixer; actions: Map<string, THREE.AnimationAction>; currentClip: string; setCostume(name: string): boolean }> = [];
function playCharacterAnimation(name: 'giovanni' | 'big-antonio', clip: string) {
  const entry = loadedCharacters.find((item) => item.source === (name === 'giovanni' ? playerVisual.root : cpuVisual.root));
  if (!entry) return;
  const requestedClip = clip === 'Special' || clip === 'Super' ? (entry.actions.has('Super') ? 'Super' : 'Special') : clip;
  if ((requestedClip === 'Idle' || requestedClip === 'Walk') && entry.currentClip !== 'Idle' && entry.currentClip !== 'Walk' && entry.actions.get(entry.currentClip)?.isRunning()) return;
  // Apply prop visibility only after the active-attack guard, so per-frame Idle requests
  // cannot hide the pan while Special/Super is still playing.
  if (name === 'giovanni') {
    const showPan = requestedClip === 'Special' || requestedClip === 'Super';
    entry.model.traverse((object) => {
      if (object.name === 'Ragù pan bowl' || object.name === 'Ragù pan handle') object.visible = showPan;
    });
  }
  if (entry.currentClip === requestedClip) return;
  const next = entry.actions.get(requestedClip);
  if (!next) { console.warn(`[Friends Fighters] Animazione "${requestedClip}" non disponibile per ${name}`); return; }
  entry.currentClip = requestedClip;
  for (const action of entry.actions.values()) if (action !== next && action.isRunning()) action.fadeOut(0.08);
  next.reset().fadeIn(0.08).play();
  if ((clip === 'Special' || clip === 'Super') && !entry.actions.has('Super') && requestedClip === 'Special') { next.timeScale=1.28; console.info(`[Friends Fighters] ${name}: clip Super assente; fallback su Special (speed ×1,28) e VFX potenziati. Rigenerare il GLB con Super dedicata.`); } else next.timeScale=1;
  next.setLoop(requestedClip === 'Idle' || requestedClip === 'Walk' ? THREE.LoopRepeat : THREE.LoopOnce, requestedClip === 'Idle' || requestedClip === 'Walk' ? Infinity : 1);
  if (requestedClip !== 'Idle' && requestedClip !== 'Walk') next.clampWhenFinished = true;
}
const assetStatus = document.querySelector<HTMLElement>('#asset-status');
const assetLoadResults: Partial<Record<CharacterId, { ok: boolean; message: string }>> = {};
function setAssetStatus(message: string, failed = false) {
  if (assetStatus) { assetStatus.textContent = message; assetStatus.classList.toggle('error', failed); assetStatus.classList.toggle('ok', !failed); }
}
function refreshAssetStatus() {
  const entries = Object.entries(assetLoadResults);
  const failures = entries.filter(([, result]) => result && !result.ok);
  const successes = entries.filter(([, result]) => result?.ok);
  if (failures.length) setAssetStatus(`ERRORE CARICAMENTO GLB: ${failures.map(([id, result]) => `${id} · ${result?.message}`).join(' | ')}`, true);
  else if (successes.length === 2) setAssetStatus('Asset GLB: OK · 2/2');
  else setAssetStatus(`Caricamento asset GLB… ${successes.length}/2`);
}
async function loadFinalCharacter(id: CharacterId, placeholder: THREE.Group): Promise<void> {
  placeholder.visible = false;
  try {
    const asset = await loadCharacter(id);
    const modelRoot = asset.root;
    if (id === 'giovanni') modelRoot.traverse((object) => {
      if (object.name === 'Ragù pan bowl' || object.name === 'Ragù pan handle') object.visible = false;
    });
    modelRoot.position.copy(placeholder.position);
    modelRoot.rotation.copy(placeholder.rotation);
    modelRoot.scale.set(1, 1, 1);
    scene.add(modelRoot);
    const mixer = asset.mixer;
    const actions = asset.actions;
    loadedCharacters.push({ source: placeholder, model: modelRoot, mixer, actions, currentClip: 'Idle', setCostume: asset.setCostume });
    asset.setCostume(id === 'giovanni' ? 'chef' : 'classico');
    characterMixers.push(mixer);
    const idle = actions.get('Idle');
    if (idle) idle.play();
    assetLoadResults[id] = { ok: true, message: '' };
    refreshAssetStatus();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`[Friends Fighters] ERRORE CARICAMENTO GLB ${id}:`, error);
    assetLoadResults[id] = { ok: false, message: reason };
    refreshAssetStatus();
  }
}
setAssetStatus('Caricamento asset GLB…');
void Promise.all([
  loadFinalCharacter('giovanni', playerVisual.root),
  loadFinalCharacter('big-antonio', cpuVisual.root)
]).then(refreshAssetStatus);
 
const keys = new Set<string>();
const impactEffects: Array<{ mesh: THREE.Mesh; life: number }> = [];
const signatureEffects: Array<{ group: THREE.Group; life: number; duration: number; kind: 'chef' | 'belly' | 'pan' | 'impact' }> = [];
let audioContext: AudioContext | null = null;

function playImpact(kind: AttackKind) {
  if (muted) return;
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

function spawnImpact(x:number,y:number,z:number,kind:AttackKind){const colors:Record<AttackKind,string>={punch:'#ffd17a',kick:'#9edcff',special:'#ff612f',chef_grab:'#fff0c2',pan_spin:'#c7e7ff',forced_impact:'#ff4b32',belly_burst:'#ff8b38',campanian_punch:'#ff5a2e',grandpa_push:'#ffd17a'};const heavy=['special','belly_burst','forced_impact','pan_spin','campanian_punch'].includes(kind);const material=new THREE.MeshBasicMaterial({color:colors[kind],transparent:true,opacity:0.94,depthWrite:false});const mesh=new THREE.Mesh(new THREE.TorusGeometry(heavy?0.66:0.34,kind==='campanian_punch'||kind==='forced_impact'?0.07:0.035,8,32),material);mesh.position.set(x,y,z);mesh.rotation.y=Math.PI/2;scene.add(mesh);impactEffects.push({mesh,life:heavy?0.52:0.25});if(kind==='pan_spin')spawnSignatureEffect(x,z,'pan');}
function spawnSignatureEffect(x:number,z:number,kind:'chef'|'belly'|'pan'|'impact'){const group=new THREE.Group();group.position.set(x,kind==='belly'?0.12:0.95,z);
if(kind==='chef'){const steel=new THREE.MeshStandardMaterial({color:'#c4ced8',metalness:0.9,roughness:0.18,emissive:'#8b260c',emissiveIntensity:0.9});const pan=new THREE.Mesh(new THREE.CylinderGeometry(0.52,0.58,0.1,32),steel);pan.castShadow=true;group.add(pan);const handle=new THREE.Mesh(new THREE.BoxGeometry(0.78,0.075,0.12),steel);handle.position.set(0.62,0,0);group.add(handle);const sauce=new THREE.Mesh(new THREE.TorusGeometry(0.38,0.075,8,28),new THREE.MeshBasicMaterial({color:'#ff5a20',transparent:true,opacity:0.98}));sauce.position.y=0.12;group.add(sauce);for(let i=0;i<18;i++){const spark=new THREE.Mesh(new THREE.SphereGeometry(0.045+(i%3)*0.018,8,8),new THREE.MeshBasicMaterial({color:i%2?'#ffd36a':'#ff5529'}));const a=i/18*Math.PI*2;spark.position.set(Math.cos(a)*(0.55+(i%3)*0.12),0.15+(i%4)*0.12,Math.sin(a)*(0.55+(i%3)*0.12));group.add(spark);}for(let i=0;i<5;i++){const flame=new THREE.Mesh(new THREE.ConeGeometry(0.12+(i%2)*0.03,0.55+(i%2)*0.22,8),new THREE.MeshBasicMaterial({color:i%2?'#ff542b':'#ffb13f',transparent:true,opacity:0.88}));const a=i/5*Math.PI*2;flame.position.set(Math.cos(a)*0.48,0.5,Math.sin(a)*0.48);group.add(flame);}}
else if(kind==='pan'){const steel=new THREE.MeshStandardMaterial({color:'#cbd5df',metalness:0.92,roughness:0.16,emissive:'#28506c',emissiveIntensity:0.6});const disc=new THREE.Mesh(new THREE.TorusGeometry(0.48,0.075,10,36),steel);disc.rotation.x=Math.PI/2;group.add(disc);const handle=new THREE.Mesh(new THREE.BoxGeometry(0.8,0.065,0.09),steel);handle.position.x=0.68;group.add(handle);for(let i=0;i<3;i++){const trail=new THREE.Mesh(new THREE.TorusGeometry(0.72+i*0.16,0.018,6,36),new THREE.MeshBasicMaterial({color:'#a8ddff',transparent:true,opacity:0.72-i*0.16}));trail.rotation.set(0.35,i*0.35,0.15);group.add(trail);}}
else if(kind==='impact'){for(let i=0;i<16;i++){const spark=new THREE.Mesh(new THREE.SphereGeometry(0.045+(i%3)*0.018,8,8),new THREE.MeshBasicMaterial({color:i%2?'#ff4a26':'#ffbf55'}));const a=i/16*Math.PI*2;spark.position.set(Math.cos(a)*0.55,Math.sin(a)*0.55,0);group.add(spark);}}
else{for(let i=0;i<4;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(0.42+i*0.18,0.045,8,40),new THREE.MeshBasicMaterial({color:i%2?'#ffd17a':'#ff713f',transparent:true,opacity:0.9-i*0.14}));ring.rotation.x=Math.PI/2;ring.position.y=0.02+i*0.015;group.add(ring);}const core=new THREE.Mesh(new THREE.SphereGeometry(0.38,20,16),new THREE.MeshBasicMaterial({color:'#ff9b50',transparent:true,opacity:0.4}));core.scale.set(1.35,0.8,0.55);group.add(core);const flash=new THREE.Mesh(new THREE.CircleGeometry(1.3,32),new THREE.MeshBasicMaterial({color:'#fff0b0',transparent:true,opacity:0.32,side:THREE.DoubleSide}));flash.rotation.x=-Math.PI/2;flash.position.y=-0.04;group.add(flash);for(let i=0;i<22;i++){const ember=new THREE.Mesh(new THREE.SphereGeometry(0.035+(i%3)*0.015,6,6),new THREE.MeshBasicMaterial({color:i%2?'#ff532c':'#ffc15c'}));const a=i*2.399;const r=0.35+(i%5)*0.13;ember.position.set(Math.cos(a)*r,0.18+(i%4)*0.12,Math.sin(a)*r);group.add(ember);}}
scene.add(group);const duration=kind==='chef'||kind==='belly'?1.05:0.52;signatureEffects.push({group,life:duration,duration,kind});}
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
const superFill = document.querySelector<HTMLDivElement>('#player-super')!;
const superText = document.querySelector<HTMLElement>('#player-super-text')!;
const comboStatus = document.querySelector<HTMLDivElement>('#combo-status')!;
const roundNumberLabel = document.querySelector<HTMLElement>('#round-number')!;
const scoreLine = document.querySelector<HTMLElement>('#score-line')!;
const difficultyButton = document.querySelector<HTMLButtonElement>('#difficulty')!;

function announce(title: string, subtitle: string, duration = 1.2) {
  const titleNode = message.querySelector('span');
  const subtitleNode = message.querySelector('small');
  if (titleNode) titleNode.textContent = title;
  if (subtitleNode) subtitleNode.textContent = subtitle;
  message.classList.add('visible');
  messageUntil = elapsed + duration;
}
announce('FIGHT', 'Preparati allo scontro', 2.2);

const previousHealth:Record<string,number>={};
function updateHealth(id:string,textId:string,fighter:FighterState){const bar=document.querySelector<HTMLDivElement>(id)!;const trail=document.querySelector<HTMLDivElement>(id==='#player-health'?'#player-health-trail':'#cpu-health-trail');const previous=previousHealth[id]??fighter.health;if(trail&&fighter.health<previous){trail.style.transition='none';trail.style.width=`${previous}%`;requestAnimationFrame(()=>{if(trail){trail.style.transition='';trail.style.width=`${fighter.health}%`;}});}else if(trail)trail.style.width=`${fighter.health}%`;previousHealth[id]=fighter.health;bar.style.width=`${fighter.health}%`;
  document.querySelector<HTMLElement>(textId)!.textContent = `${fighter.health} / 100`;
  bar.classList.toggle('critical', fighter.health <= 30);
}
function attack(kind: AttackKind) {
  if (ended || paused) return;
  if (kind === 'special' || kind === 'belly_burst') {
    const remaining = spendSuperMeter(playerSuperMeter);
    if (remaining === null) { announce('SUPER NON CARICA', 'Colpisci con pugni e calci per riempire la barra', 0.8); return; }
    playerSuperMeter = remaining;
  }
  const multiplier = canHit(player, cpu, kind) ? registerComboInput(combo, kind, elapsed) : 1;
  if (applyAttack(player, cpu, kind, multiplier)) {
    playerSuperMeter = chargeSuperMeter(playerSuperMeter, kind);
    comboStatus.textContent = multiplier > 1.2 ? 'COMBO SPECIALE ×1.5' : multiplier > 1 ? `COMBO ×${multiplier.toFixed(2)}` : '';
    comboStatusUntil = elapsed + 1.25;
    const heavyHit=['special','belly_burst','forced_impact','pan_spin','campanian_punch'].includes(kind);cameraShake=heavyHit?0.38:['kick','grandpa_push'].includes(kind)?0.22:0.12;if(heavyHit)hitstopRemaining=Math.max(hitstopRemaining,kind==='special'||kind==='belly_burst'?0.068:0.052);if(kind==='special')cameraZoom=3.5;
    playCharacterAnimation('giovanni', ['special', 'pan_spin', 'forced_impact'].includes(kind) ? 'Special' : ['kick', 'grandpa_push'].includes(kind) ? 'Kick' : 'Punch');
    playerVisual.arms[1].rotation.x = ['special', 'belly_burst', 'forced_impact', 'pan_spin'].includes(kind) ? -1.05 : ['kick', 'grandpa_push'].includes(kind) ? -0.65 : -0.85;
    playerVisual.arms[0].rotation.x = 0.18;
    const moveNames: Record<AttackKind, string> = { punch: 'PUGNO!', kick: 'CALCIO!', special: 'SUPER CHEF!', chef_grab: 'PRESA DELLO CHEF!', pan_spin: 'PADELLA ROTANTE!', forced_impact: 'IMPATTAMENTO FORZATO!', belly_burst: 'PANCIA D’URTO!', campanian_punch: 'PUGNO CAMPANO!', grandpa_push: 'SPINTA DEL NONNO!' };
    announce(moveNames[kind], 'Attacco a segno', 0.65);
    cpuVisual.body.rotation.z = -0.22 * player.facing;
    playerVisual.body.rotation.z = ['kick', 'grandpa_push'].includes(kind) ? -0.42 * player.facing : ['special', 'belly_burst', 'forced_impact', 'pan_spin'].includes(kind) ? -0.3 * player.facing : -0.18 * player.facing;
    playImpact(kind);
    spawnImpact((player.x + cpu.x) / 2, 1.45 + (player.z + cpu.z) / 2, 0.3, kind);
    if(kind==='special')spawnSignatureEffect(player.x+player.facing*1.15,0.3,'chef');if(kind==='pan_spin')spawnSignatureEffect(player.x+player.facing*1.15,0.3,'pan');if(kind==='forced_impact'||kind==='campanian_punch')spawnSignatureEffect(player.x+player.facing*1.15,0.3,'impact');if(kind==='chef_grab')spawnImpact((player.x+cpu.x)/2,1.35,0.25,'chef_grab');
  } else if (player.cooldown <= 0) {
    announce('A VUOTO!', 'Avvicinati per colpire', 0.45);
    player.cooldown = getWhiffRecovery(kind);
  }
}
function resetRound() {
  Object.assign(player, createFighter(-3, 1));
  Object.assign(cpu, createFighter(3, -1));
  remaining = 60; elapsed = 0; ended = false; paused = false; matchFinished = false; lastCpuAttack = 0; cpuAttackCount = 0; cpuWindup = 0; cpuPendingAttack = null; cameraShake = 0; keys.clear(); Object.assign(combo, createComboState());
  playerSuperMeter = 0;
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
  guardFill.style.width = `${player.guardMeter}%`;
  guardText.textContent = `DIFESA ${Math.round(player.guardMeter)}%`;
  guardFill.classList.toggle('critical', player.guardMeter < 25);
  superFill.style.width = `${playerSuperMeter}%`;
  superFill.classList.toggle('ready', playerSuperMeter >= 100);
  superText.textContent = playerSuperMeter >= 100 ? 'SUPER READY · PREMI L' : `SUPER ${Math.round(playerSuperMeter)}% · PUGNO +22 · CALCIO +34`;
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
  soundButton.textContent = muted ? '×' : '♫';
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
const mainMenu=document.querySelector<HTMLElement>('#main-menu')!;const rosterPanel=document.querySelector<HTMLElement>('#roster-panel')!;const controlsPanel=document.querySelector<HTMLElement>('#controls-panel')!;
const rosterName=document.querySelector<HTMLElement>('#roster-name')!;const rosterDescription=document.querySelector<HTMLElement>('#roster-description')!;const rosterQuote=document.querySelector<HTMLElement>('#roster-quote')!;const rosterMoves=document.querySelector<HTMLElement>('#roster-moves')!;const costumeSelect=document.querySelector<HTMLSelectElement>('#costume-select')!;const costumeStatus=document.querySelector<HTMLElement>('#costume-status')!;let selectedFighter:CharacterId='giovanni';
const fighterInfo:Record<CharacterId,{name:string;description:string;quote:string;moves:string}>={giovanni:{name:'GIOVANNI · IL CUOCO',description:'1,72 m · Agile e atletico · Ju-Jitsu, prese e combo ravvicinate',quote:'«Fidati, so quello che faccio!»',moves:'Presa dello Chef · Padella Rotante · Impattamento Forzato<br/>Super: Ragù Esplosivo'},'big-antonio':{name:'BIG ANTONIO · IL MATTATORE',description:'1,80 m · Corporatura robusta · Pancia e Pugni, potenza e controllo dello spazio',quote:'«E mo\' te sistemo io...»',moves:'Pancia d\'Urto · Pugno Campano · Spinta del Nonno<br/>Super: Pancia Devastante'}};
function chooseFighter(id:CharacterId){selectedFighter=id;const info=fighterInfo[id];rosterName.textContent=info.name;rosterDescription.textContent=info.description;rosterQuote.textContent=info.quote;rosterMoves.innerHTML=info.moves;document.querySelectorAll<HTMLButtonElement>('[data-fighter]').forEach((button)=>button.classList.toggle('selected',button.dataset.fighter===id));const defaultCostume=id==='giovanni'?'chef':'classico';costumeSelect.value=defaultCostume;const selected=loadedCharacters.find((entry)=>entry.source===(id==='giovanni'?playerVisual.root:cpuVisual.root));const ok=selected?.setCostume(defaultCostume)??false;costumeStatus.textContent=ok?'Costume '+defaultCostume+' applicato.':'Caricamento delle varianti GLB…';}
document.querySelectorAll<HTMLButtonElement>('[data-fighter]').forEach((button)=>button.addEventListener('click',()=>chooseFighter(button.dataset.fighter as CharacterId)));
document.querySelector<HTMLButtonElement>('#open-roster')!.addEventListener('click',()=>{rosterPanel.hidden=false;controlsPanel.hidden=true;});document.querySelector<HTMLButtonElement>('#open-controls')!.addEventListener('click',()=>{controlsPanel.hidden=false;rosterPanel.hidden=true;});
document.querySelector<HTMLButtonElement>('#roster-back')!.addEventListener('click',()=>{rosterPanel.hidden=true;});document.querySelector<HTMLButtonElement>('#controls-back')!.addEventListener('click',()=>{controlsPanel.hidden=true;});
document.querySelector<HTMLButtonElement>('#menu-difficulty')!.addEventListener('click',(event)=>{const next=cpuDifficulty==='easy'?'normal':cpuDifficulty==='normal'?'hard':'easy';setDifficulty(next);(event.currentTarget as HTMLButtonElement).textContent=next==='easy'?'FACILE':next==='hard'?'DIFFICILE':'NORMALE';});
costumeSelect.addEventListener('change',()=>{const selected=loadedCharacters.find((entry)=>entry.source===(selectedFighter==='giovanni'?playerVisual.root:cpuVisual.root));const ok=selected?.setCostume(costumeSelect.value)??false;costumeStatus.textContent=ok?'Costume '+costumeSelect.value+' applicato.':'Variante non presente: richiede un nuovo GLB con mesh costume_'+costumeSelect.value+'.';});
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
  if (key === 's' || key === 'shift') player.guarding = true;
  if (key === 'j') attack('punch');
  if (key === 'k') attack('kick');
  if (key === 'l') attack('special');
  if (key === 'u') attack('chef_grab');
  if (key === 'i') attack('pan_spin');
  if (key === 'o') attack('forced_impact');
  if (key === 'w' || key === 'arrowup') jumpFighter(player);
  if (key === 'r') { if (ended) nextRound(); else resetMatch(); }
  if (key === 'p' || key === 'escape') togglePause();
  if (key === 'm') toggleSound();
  if (key === '1') setDifficulty('easy');
  if (key === '2') setDifficulty('normal');
  if (key === '3') setDifficulty('hard');
});
window.addEventListener('keyup', (event) => { keys.delete(event.key.toLowerCase()); if (event.key.toLowerCase() === 's' || event.key === 'Shift') player.guarding = false; });
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((button) => {
  const key = button.dataset.key!;
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (key === 'j') attack('punch');
    else if (key === 'k') attack('kick');
    else if (key === 'l') attack('special');
    else if (key === 'u') attack('chef_grab');
    else if (key === 'i') attack('pan_spin');
    else if (key === 'o') attack('forced_impact');
    else if (key === 'w') jumpFighter(player);
    else if (key === 's') player.guarding = true;
    else keys.add(key);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => { keys.delete(key); if (key === 's') player.guarding = false; });
});

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now() / 1000;
  const frameDelta=sanitizeDelta(now-lastFrameTime,0.04);lastFrameTime=now;hitstopRemaining=Math.max(0,hitstopRemaining-frameDelta);const delta=hitstopRemaining>0?0:frameDelta;
  if (!paused) elapsed += delta;
  for (const mixer of characterMixers) if (!paused) mixer.update(delta);
  for (const character of loadedCharacters) {
    character.model.position.copy(character.source.position);
    character.model.rotation.copy(character.source.rotation);
    character.model.scale.set(1, 1, 1);
  }
  if (!ended && !paused) {
    remaining = Math.max(0, remaining - delta);
    player.guarding = (keys.has('s') || keys.has('shift')) && player.guardMeter > 0;
    moveFighter(player, (keys.has('a') || keys.has('arrowleft') ? -1 : 0) + (keys.has('d') || keys.has('arrowright') ? 1 : 0), delta * (player.guarding ? 0.35 : 1));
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
          playCharacterAnimation('big-antonio', cpuMove === 'belly_burst' ? 'Special' : cpuMove === 'grandpa_push' ? 'Kick' : 'Punch');
          cpuPendingAttack = null;
          lastCpuAttack = elapsed;
          cpuAttackCount++;
          const cpuHit = applyAttack(cpu, player, cpuMove, cpuDifficulty === 'easy' ? 0.78 : cpuDifficulty === 'hard' ? 1.12 : 1);
          if (cpuHit) {
            playCharacterAnimation('giovanni', 'Hit');
            playerVisual.body.rotation.z = 0.2 * cpu.facing;
            playerVisual.arms[0].rotation.x=-0.45;cameraShake=cpuMove==='belly_burst'?0.42:cpuMove==='campanian_punch'?0.27:0.2;if(['belly_burst','campanian_punch'].includes(cpuMove))hitstopRemaining=Math.max(hitstopRemaining,cpuMove==='belly_burst'?0.068:0.052);if(cpuMove==='belly_burst')cameraZoom=2.8;
            playImpact(cpuMove); spawnImpact((player.x + cpu.x) / 2, 1.4 + (player.z + cpu.z) / 2, 0.25, cpuMove);
            if (cpuMove === 'belly_burst') spawnSignatureEffect(cpu.x + cpu.facing * 1.1, -0.15, 'belly');
          } else {
            // A whiff still has recovery, so jumping away cannot bait an endless attack loop.
            cpu.cooldown = getWhiffRecovery(cpuMove);
          }
        }
      } else if (elapsed - lastCpuAttack > (cpuDifficulty === 'easy' ? 1.65 : cpuDifficulty === 'hard' ? 0.82 : 1.15) && cpu.cooldown <= 0) {
        cpu.facing = player.x > cpu.x ? 1 : -1;
        cpuPendingAttack = cpuAttackCount % 5 === 4 ? 'belly_burst' : cpuAttackCount % 3 === 0 ? 'campanian_punch' : 'grandpa_push';
        cpuWindup = cpuPendingAttack === 'belly_burst' ? 0.48 : 0.28;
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
    playCharacterAnimation('giovanni', keys.has('a') || keys.has('d') || keys.has('arrowleft') || keys.has('arrowright') ? 'Walk' : 'Idle');
    playCharacterAnimation('big-antonio', distance > 1.6 ? 'Walk' : 'Idle');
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
  for (let i = signatureEffects.length - 1; i >= 0; i--) {
    if (paused) break;
    const effect = signatureEffects[i];
    effect.life -= delta;
    const progress = 1 - Math.max(0, effect.life) / effect.duration;
    const pulse=effect.kind==='chef'?1+progress*1.25:effect.kind==='belly'?0.75+progress*2.1:0.8+progress*1.9;
    effect.group.scale.setScalar(pulse);
    effect.group.rotation.y+=delta*(effect.kind==='chef'||effect.kind==='pan'?17:2.2);
    effect.group.position.y=(effect.kind==='belly'?0.12:0.85)+Math.sin(progress*Math.PI)*(effect.kind==='belly'?0.1:0.42);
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
  timer.textContent = String(Math.ceil(remaining)).padStart(2, '0');
  updateHealth('#player-health', '#player-health-text', player);
  updateHealth('#cpu-health', '#cpu-health-text', cpu);
  guardFill.style.width = `${player.guardMeter}%`;
  guardText.textContent = `DIFESA ${Math.round(player.guardMeter)}%`;
  guardFill.classList.toggle('critical', player.guardMeter < 25);
  superFill.style.width = `${playerSuperMeter}%`;
  superFill.classList.toggle('ready', playerSuperMeter >= 100);
  superText.textContent = playerSuperMeter >= 100 ? 'SUPER READY · PREMI L' : `SUPER ${Math.round(playerSuperMeter)}% · PUGNO +22 · CALCIO +34`;
  superText.classList.toggle('ready', playerSuperMeter >= 100);
  const targetX = (player.x + cpu.x) / 2;
  cameraShake = Math.max(0, cameraShake - delta * 1.8);
  camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX * 0.18, 2.2, delta) + Math.sin(elapsed * 83) * cameraShake;
  camera.position.y = 7.2 + Math.cos(elapsed * 71) * cameraShake * 0.32;
  cameraZoom=THREE.MathUtils.damp(cameraZoom,0,4.5,frameDelta);camera.fov=THREE.MathUtils.damp(camera.fov,36-cameraZoom,5,frameDelta);camera.updateProjectionMatrix();camera.lookAt(targetX*0.12,1.85,0);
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
window.addEventListener('beforeunload', () => { resizeObserver.disconnect(); renderer.dispose(); for (const effect of impactEffects) { effect.mesh.geometry.dispose(); (effect.mesh.material as THREE.Material).dispose(); } for (const effect of signatureEffects) effect.group.traverse((object) => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose()); else object.material.dispose(); } }); });
resize();
animate();