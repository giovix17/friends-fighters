import * as THREE from 'three';
export interface PiazzaStageRuntime { group: THREE.Group; stoveSmoke: []; smokeTexture: THREE.Texture; bounds: Readonly<{minX:number;maxX:number;minZ:number;maxZ:number}>; backgroundLoaded: Promise<boolean>; animate(timeSeconds:number):void; }
export function buildPiazzaDelleAncoreStage(): PiazzaStageRuntime {
 const group=new THREE.Group();group.name='arena-stage-piazza-delle-ancore';
 const mat=(color:string,roughness=.82,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const box=(w:number,h:number,d:number,color:string,x:number,y:number,z:number)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color));mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;};
 group.add(new THREE.HemisphereLight(0xd8f2ff,0x74604b,2.25));
 const sun=new THREE.DirectionalLight(0xffedcf,3.1);sun.position.set(-5,10,7);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);group.add(sun);
 const seaGlow=new THREE.PointLight(0x76c9ed,22,28);seaGlow.position.set(0,5,-8);group.add(seaGlow);
 const backgroundTexture=new THREE.Texture();
 backgroundTexture.colorSpace=THREE.SRGBColorSpace;
 backgroundTexture.minFilter=THREE.LinearMipmapLinearFilter;
 backgroundTexture.magFilter=THREE.LinearFilter;
 const backgroundPath='/assets/stages/piazza-delle-ancore/piazza-delle-ancore-bg.webp';
 const backdropMaterial=new THREE.MeshBasicMaterial({map:backgroundTexture,toneMapped:false,depthWrite:false});
 const backdrop=new THREE.Mesh(new THREE.PlaneGeometry(76,38),backdropMaterial);
 backdrop.name='piazza-delle-ancore-illustrated-background';
 // Lower the photo backdrop so its lower edge clears the camera's downward-tilted frustum.
 backdrop.position.set(0,4.5,-17);backdrop.renderOrder=-2;group.add(backdrop);
 const fallbackBuildings:THREE.Object3D[]=[];
 const photoModeHide:THREE.Object3D[]=[];
 const backgroundLoaded=new Promise<boolean>((resolve)=>{
  // Use the browser's native image decoder directly; TextureLoader requires document and
  // would throw in the Node/Vitest environment before its error callback can run.
  if (typeof Image === 'undefined') { resolve(false); return; }
  const image=new Image();
  image.decoding='async';
  image.onload=()=>{
   const texture=new THREE.Texture(image);
   texture.colorSpace=THREE.SRGBColorSpace;
   texture.minFilter=THREE.LinearMipmapLinearFilter;
   texture.magFilter=THREE.LinearFilter;
   texture.generateMipmaps=true;
   texture.needsUpdate=true;
   backdropMaterial.map=texture;
   backdropMaterial.color.set('#ffffff');
   backdropMaterial.needsUpdate=true;
   backgroundTexture.dispose();
   fallbackBuildings.forEach((object)=>object.visible=false);
   photoModeHide.forEach((object)=>{object.visible=false;});
   sea.visible=false; shoreline.visible=true;
   resolve(true);
  };
  image.onerror=()=>{
   // Keep the procedural blockout buildings visible if the optional photo is unavailable.
   backdropMaterial.map=null;
   backdropMaterial.color.set('#87b7ce');
   backdropMaterial.needsUpdate=true;
   backgroundTexture.dispose();
   resolve(false);
  };
  image.src=backgroundPath;
 });
 // The WebP is 1774×887 (2:1); the 38×19 backdrop preserves that ratio without stretching.
 // Keep the sea horizontal and behind the playable floor instead of layering a second vertical card over the artwork.
 const sea=new THREE.Mesh(new THREE.PlaneGeometry(58,4),new THREE.MeshBasicMaterial({color:'#3e9fc2',transparent:true,opacity:.18,depthWrite:false}));sea.name='piazza-sea-plane';sea.rotation.x=-Math.PI/2;sea.position.set(0,-.018,-11);group.add(sea);
 const shorelineGeometry=new THREE.BufferGeometry();const shorelinePoints:THREE.Vector3[]=[];for(let i=0;i<=64;i++){const x=-8+i*.25;shorelinePoints.push(new THREE.Vector3(x,.025,Math.sin(i*.42)*.045));}shorelineGeometry.setFromPoints(shorelinePoints);const shorelineMaterial=new THREE.LineBasicMaterial({color:'#b8efff',transparent:true,opacity:.48});const shoreline=new THREE.Line(shorelineGeometry,shorelineMaterial);shoreline.name='piazza-animated-shoreline';group.add(shoreline);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(30,18),mat('#e7d8b8'));floor.name='piazza-procedural-floor';floor.rotation.x=-Math.PI/2;floor.position.y=-.045;floor.receiveShadow=true;group.add(floor);photoModeHide.push(floor);
 for(let x=-13;x<=13;x+=2){const seam=new THREE.Mesh(new THREE.BoxGeometry(.025,.012,17),mat('#c6b99f'));seam.position.set(x,.012,0);group.add(seam);photoModeHide.push(seam);}
 const colors=['#e9d2b0','#f0dfc7','#d6c6b0','#f2e7d6'];
 for(let i=0;i<13;i++){const w=1.15+(i%3)*.32,h=2.7+(i%4)*.62,x=-12+i*2;const building=box(w,h,.72,colors[i%4],x,2.9+h/2,-8.6);fallbackBuildings.push(building);photoModeHide.push(building);for(let y=0;y<2;y++)for(let wx=-1;wx<=1;wx++){const win=new THREE.Mesh(new THREE.PlaneGeometry(.18,.28),new THREE.MeshBasicMaterial({color:'#6c9eb2'}));win.position.set(x+wx*.28,3.4+y*.72,-8.19);group.add(win);fallbackBuildings.push(win);photoModeHide.push(win);}}
 const anchorBase=box(3.2,.42,1.7,'#c2b49a',0,.22,-4.2);photoModeHide.push(anchorBase);
 const anchor=mat('#3e4a51',.32,.72);
 const shank=new THREE.Mesh(new THREE.CylinderGeometry(.13,.17,2.5,16),anchor);shank.position.set(0,1.75,-4.2);group.add(shank);photoModeHide.push(shank);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.46,.12,12,32),anchor);ring.position.set(0,3.02,-4.2);group.add(ring);photoModeHide.push(ring);
 const cross=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,2.2,12),anchor);cross.rotation.z=Math.PI/2;cross.position.set(0,.82,-4.2);group.add(cross);photoModeHide.push(cross);
 for(const side of [-1,1]){const fluke=new THREE.Mesh(new THREE.ConeGeometry(.32,1.35,4),anchor);fluke.rotation.z=side*-.72;fluke.position.set(side*.86,.48,-4.2);group.add(fluke);photoModeHide.push(fluke);}
 const palms:THREE.Group[]=[];
 for(const x of [-10.8,-7.8,7.8,10.8]){const palm=new THREE.Group();palm.position.set(x,0,-3.2);group.add(palm);photoModeHide.push(palm);const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.2,3.8,9),mat('#9b7653'));trunk.position.y=1.9;trunk.rotation.z=x<0?-.08:.08;palm.add(trunk);for(let i=0;i<7;i++){const leaf=new THREE.Mesh(new THREE.ConeGeometry(.2,2.1,5),mat('#39865d'));const a=i/7*Math.PI*2;leaf.position.set(Math.cos(a)*.75,3.75+Math.sin(a)*.3,Math.sin(a)*.55);leaf.rotation.z=-Math.cos(a)*.9;leaf.rotation.x=Math.sin(a)*.7;palm.add(leaf);}palms.push(palm);}
 for(const x of [-5.8,5.8]){const benchTop=box(2.1,.12,.55,'#8a6041',x,.72,-2.2);const benchBack=box(2.1,.72,.12,'#a47650',x,1.08,-2.46);photoModeHide.push(benchTop,benchBack);for(const dx of [-.82,.82])photoModeHide.push(box(.1,.7,.1,'#4b4d4a',x+dx,.35,-2.2));}
 for(const x of [-13,-4.2,4.2,13]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.07,3.2,8),mat('#343d42',.35,.6));pole.position.set(x,1.6,-1.5);group.add(pole);const lamp=new THREE.Mesh(new THREE.SphereGeometry(.19,12,8),new THREE.MeshBasicMaterial({color:'#ffe6a5'}));lamp.position.set(x,3.25,-1.5);group.add(lamp);const glow=new THREE.PointLight(0xffdfa0,1.1,5);glow.position.copy(lamp.position);group.add(glow);photoModeHide.push(pole,lamp,glow);}
 const clouds:THREE.Mesh[]=[];for(let i=0;i<4;i++){const cloud=new THREE.Mesh(new THREE.SphereGeometry(.55,12,8),new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.72}));cloud.scale.set(2.1,.42,.3);cloud.position.set(-10+i*6.5,8.3+(i%2)*1.1,-11.8);group.add(cloud);clouds.push(cloud);photoModeHide.push(cloud);}
 const smokeTexture=new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1);smokeTexture.needsUpdate=true;
 return {group,stoveSmoke:[],smokeTexture,backgroundLoaded,bounds:{minX:-5.4,maxX:5.4,minZ:-2.2,maxZ:2.2},animate(t){palms.forEach((p,i)=>p.rotation.z=Math.sin(t*.48+i)*.035);clouds.forEach((cloud,i)=>cloud.position.x=-10+((t*(.12+i*.025)+i*6.5)%26));shoreline.position.y=.018+Math.sin(t*1.8)*.008;shoreline.scale.y=1+Math.sin(t*1.3)*.08;}};
}