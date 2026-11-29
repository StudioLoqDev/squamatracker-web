// =========================================================
//  Blocky — la mascotte 3D de BudgetBlocks (Three.js)
//  Chaque partie est un nœud nommé : facile à animer dans Blender, C4D, Spline…
// =========================================================
import * as THREE from './vendor/three-r160/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/three-r160/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/three-r160/RoomEnvironment.js';

export const PALETTE = {
  violet: '#7d5cff', violetDark: '#6646ee', lilac: '#a98cff', ink: '#211654', blush: '#ff7fae',
  green: '#1fd26e', yellow: '#ffc21c', pink: '#ff6fa6', blue: '#45aaff', mint: '#2fe0b8', gold: '#f6c445'
};

const phys = (color, o) => new THREE.MeshPhysicalMaterial(Object.assign({
  color: new THREE.Color(color), roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.22,
  envMapIntensity: 0.42
}, o || {}));

function named(obj, name) { obj.name = name; return obj; }
function mesh(geo, mat, name, shadow = true) { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = shadow; m.receiveShadow = shadow; return m; }

// ---------- la mascotte ----------
export function createBlocky() {
  const root = named(new THREE.Group(), 'Blocky');
  const rig = named(new THREE.Group(), 'Rig');          // pour les sauts / l'écrasement
  root.add(rig);
  const bodyMat = phys(PALETTE.violet, { sheen: 0.35, sheenColor: new THREE.Color('#c9b5ff'), sheenRoughness: 0.5 });
  const limbMat = phys(PALETTE.violetDark, { clearcoat: 0.3 });
  const inkMat = new THREE.MeshStandardMaterial({ color: PALETTE.ink, roughness: 0.22, metalness: 0, envMapIntensity: 1 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const blushMat = new THREE.MeshStandardMaterial({ color: PALETTE.blush, roughness: 0.7, transparent: true, opacity: 0.85 });
  const tongueMat = new THREE.MeshStandardMaterial({ color: '#ff6f91', roughness: 0.5 });
  bodyMat.name = 'Violet'; limbMat.name = 'VioletFonce'; inkMat.name = 'Encre'; whiteMat.name = 'Reflet'; blushMat.name = 'Joues'; tongueMat.name = 'Langue';

  // corps
  const body = mesh(new RoundedBoxGeometry(1, 1, 1, 7, 0.25), bodyMat, 'Corps');
  rig.add(body);
  // visage
  const face = named(new THREE.Group(), 'Visage');
  face.position.z = 0.5;
  rig.add(face);
  const eyes = {}, happy = {}, shine = {};
  for (const [side, x] of [['Gauche', -0.19], ['Droit', 0.19]]) {
    const pivot = named(new THREE.Group(), 'Oeil' + side);
    pivot.position.set(x, 0.1, 0);
    const e = mesh(new THREE.SphereGeometry(0.085, 32, 20), inkMat, 'Pupille' + side, false);
    e.scale.set(0.8, 1.15, 0.42);
    pivot.add(e);
    const s1 = mesh(new THREE.SphereGeometry(0.024, 12, 8), whiteMat, 'Reflet' + side, false); s1.position.set(-0.022, 0.042, 0.036);
    const s2 = mesh(new THREE.SphereGeometry(0.012, 10, 6), whiteMat, 'Reflet2' + side, false); s2.position.set(0.02, -0.03, 0.035);
    pivot.add(s1, s2);
    face.add(pivot);
    eyes[side] = pivot; shine[side] = [s1, s2];
    const h = mesh(new THREE.TorusGeometry(0.068, 0.022, 12, 28, Math.PI), inkMat, 'OeilHeureux' + side, false);
    h.position.set(x, 0.07, 0.01);
    h.visible = false;
    face.add(h);
    happy[side] = h;
  }
  const smile = mesh(new THREE.TorusGeometry(0.11, 0.026, 12, 32, Math.PI), inkMat, 'Sourire', false);
  smile.rotation.z = Math.PI; smile.position.set(0, -0.08, 0.01);
  face.add(smile);
  const open = named(new THREE.Group(), 'BoucheOuverte');
  const mouthGeo = new THREE.CircleGeometry(0.13, 40, Math.PI, Math.PI);
  const mouth = mesh(mouthGeo, inkMat, 'Bouche', false); mouth.scale.set(1, 1.05, 1);
  const tongue = mesh(new THREE.CircleGeometry(0.065, 24, Math.PI, Math.PI), tongueMat, 'Langue', false); tongue.position.set(0, -0.06, 0.002); tongue.scale.set(1.1, 0.7, 1);
  open.add(mouth, tongue);
  open.position.set(0, -0.06, 0.006);
  open.visible = false;
  face.add(open);
  const ooo = mesh(new THREE.SphereGeometry(0.06, 24, 16), inkMat, 'BoucheO', false);
  ooo.scale.set(0.9, 1.15, 0.35); ooo.position.set(0, -0.12, 0); ooo.visible = false;
  face.add(ooo);
  for (const [side, x] of [['Gauche', -0.3], ['Droite', 0.3]]) {
    const c = mesh(new THREE.SphereGeometry(0.065, 20, 12), blushMat, 'Joue' + side, false);
    c.scale.set(1.25, 0.75, 0.3); c.position.set(x, -0.04, -0.03);
    face.add(c);
  }
  // bras (pivot à l'épaule)
  const arms = {};
  for (const [side, x, s] of [['Gauche', -0.5, -1], ['Droit', 0.5, 1]]) {
    const pivot = named(new THREE.Group(), 'Bras' + side);
    pivot.position.set(x, -0.04, 0.04);
    const a = mesh(new THREE.CapsuleGeometry(0.072, 0.2, 8, 16), limbMat, 'AvantBras' + side);
    a.position.y = -0.17;
    const hand = mesh(new THREE.SphereGeometry(0.1, 24, 16), bodyMat, 'Main' + side);
    hand.position.y = -0.33;
    pivot.add(a, hand);
    pivot.userData.side = s;
    rig.add(pivot);
    arms[side] = pivot;
  }
  // jambes
  const legs = {};
  for (const [side, x] of [['Gauche', -0.22], ['Droite', 0.22]]) {
    const pivot = named(new THREE.Group(), 'Jambe' + side);
    pivot.position.set(x, -0.48, 0);
    const l = mesh(new THREE.CapsuleGeometry(0.07, 0.06, 6, 12), limbMat, 'Mollet' + side); l.position.y = -0.07;
    const f = mesh(new THREE.SphereGeometry(0.1, 20, 14), limbMat, 'Pied' + side); f.scale.set(1, 0.6, 1.35); f.position.set(0, -0.16, 0.03);
    pivot.add(l, f);
    rig.add(pivot);
    legs[side] = pivot;
  }
  rig.position.y = 0.72; // les pieds touchent y = 0

  const P = { root, rig, body, face, eyes, happy, shine, smile, open, ooo, arms, legs };
  const st = { pose: 'neutre', look: new THREE.Vector2(), lookNow: new THREE.Vector2(), blinkT: 2, blink: 0, jumpT: -1, wave: 0, override: null };

  const POSES = {
    neutre: { armL: -0.35, armR: 0.35, eyes: 'open', mouth: 'smile' },
    salut: { armL: -0.35, armR: 2.5, eyes: 'open', mouth: 'smile', wave: true },
    content: { armL: -0.9, armR: 0.9, eyes: 'happy', mouth: 'open' },
    clin: { armL: -0.35, armR: 0.5, eyes: 'wink', mouth: 'smile', tilt: -0.12 },
    surpris: { armL: -1.25, armR: 1.25, eyes: 'big', mouth: 'o' },
    celebre: { armL: -2.6, armR: 2.6, eyes: 'happy', mouth: 'open', bounce: true },
    montre: { armL: -0.35, armR: 1.72, armRZ: -0.35, eyes: 'side', mouth: 'smile', tilt: -0.06 }
  };
  function applyFace(p) {
    const e = p.eyes;
    eyes.Gauche.visible = e !== 'happy'; eyes.Droit.visible = e !== 'happy' && e !== 'wink';
    happy.Gauche.visible = e === 'happy'; happy.Droit.visible = e === 'happy' || e === 'wink';
    const big = e === 'big' ? 1.25 : 1;
    eyes.Gauche.scale.setScalar(big); eyes.Droit.scale.setScalar(big);
    smile.visible = p.mouth === 'smile';
    open.visible = p.mouth === 'open';
    ooo.visible = p.mouth === 'o';
  }
  function setPose(name) {
    if (!POSES[name]) name = 'neutre';
    st.pose = name;
    applyFace(POSES[name]);
  }
  setPose('neutre');

  // t : secondes ; dt : delta ; motion : false = pose figée (rendus fixes)
  function update(t, dt, motion = true) {
    const p = POSES[st.pose];
    // regard
    st.lookNow.lerp(st.look, Math.min(1, dt * 4));
    root.rotation.y = st.lookNow.x * 0.45;
    rig.rotation.x = -st.lookNow.y * 0.18;
    rig.rotation.z = (p.tilt || 0) + (motion ? Math.sin(t * 1.3) * 0.025 : 0);
    const look = new THREE.Vector2(st.lookNow.x * 0.03 + (p.eyes === 'side' ? 0.035 : 0), st.lookNow.y * 0.025 + (p.eyes === 'up' ? 0.03 : 0));
    for (const k of ['Gauche', 'Droit']) { eyes[k].position.x = (k === 'Gauche' ? -0.19 : 0.19) + look.x; eyes[k].position.y = 0.1 + look.y; }
    // respiration (écrasement / étirement)
    const breath = motion ? Math.sin(t * 2.2) * 0.022 : 0;
    let jumpY = 0, squash = breath;
    if (st.jumpT >= 0) {
      st.jumpT += dt;
      const T = 0.75, k = st.jumpT / T;
      if (k < 0.12) squash = -0.12 * Math.sin(k / 0.12 * Math.PI);
      else if (k < 1) { const u = (k - 0.12) / 0.88; jumpY = Math.sin(u * Math.PI) * 0.75; squash = 0.08 * Math.sin(u * Math.PI); }
      else if (k < 1.2) squash = -0.1 * Math.sin((k - 1) / 0.2 * Math.PI);
      else { st.jumpT = -1; if (st.override) { setPose(st.override); st.override = null; } }
    } else if (p.bounce && motion) { jumpY = Math.abs(Math.sin(t * 4)) * 0.18; }
    rig.position.y = 0.72 + jumpY;
    body.scale.set(1 - squash * 0.6, 1 + squash, 1 - squash * 0.6);
    face.position.y = squash * 0.4;
    // bras
    const wave = p.wave && motion ? Math.sin(t * 9) * 0.32 : 0;
    arms.Gauche.rotation.z = THREE.MathUtils.lerp(arms.Gauche.rotation.z, p.armL + (motion ? Math.sin(t * 2.2 + 1) * 0.05 : 0), Math.min(1, dt * 10 || 1));
    arms.Droit.rotation.z = THREE.MathUtils.lerp(arms.Droit.rotation.z, p.armR + wave, Math.min(1, dt * 10 || 1));
    arms.Droit.rotation.x = THREE.MathUtils.lerp(arms.Droit.rotation.x, p.armRZ ? -p.armRZ : 0, Math.min(1, dt * 10 || 1));
    // clignement
    if (motion) {
      st.blinkT -= dt;
      if (st.blinkT <= 0) { st.blink = 0.14; st.blinkT = 2.5 + Math.random() * 3.5; }
      if (st.blink > 0) st.blink -= dt;
    }
    const b = st.blink > 0 ? 0.12 : 1;
    const big = p.eyes === 'big' ? 1.25 : 1;
    eyes.Gauche.scale.set(big, big * b, big); eyes.Droit.scale.set(big, big * b, big);
  }
  return {
    root, parts: P, setPose, update, state: st,
    jump(pose) { if (st.jumpT < 0) { st.jumpT = 0; if (pose) { st.override = st.pose; setPose(pose); } } }
  };
}

// ---------- textures ----------
function euroTexture(color, bg, rot, mirror) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 256, 256); }
  if (mirror) { g.translate(256, 0); g.scale(-1, 1); }
  g.fillStyle = color; g.font = '800 190px "Baloo 2", "Nunito", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('€', 128, 140);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rot) { t.center.set(0.5, 0.5); t.rotation = rot; }
  return t;
}

// ---------- la scène complète (pile de blocs + pièces + Blocky) ----------
export function createScene(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opts.capture, powerPreference: 'high-performance' });
  renderer.setPixelRatio(opts.pixelRatio || Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  pm.dispose();
  const camera = new THREE.PerspectiveCamera(opts.fov || 26, 1, 0.1, 100);
  // lumières
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb7a6ff, 0.55));
  const key = new THREE.DirectionalLight(0xfff3e6, 2.3);
  key.position.set(4, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -2, near: 1, far: 30 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 6;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xb9a5ff, 1.3); rim.position.set(-6, 4, -5); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe0f0, 0.5); fill.position.set(-4, 2, 6); scene.add(fill);
  // sol qui ne montre que les ombres
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: opts.shadowOpacity || 0.13, color: new THREE.Color(opts.shadowColor || '#4b2fd0') }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const world = new THREE.Group(); scene.add(world);
  const blocky = createBlocky();
  const coins = [], sparks = [];
  let focus = new THREE.Vector3(0, 0.75, 0), dist = 6;

  if (opts.mode === 'logo') {
    // le logo : trois blocs empilés, même matière que Blocky
    const geo = new RoundedBoxGeometry(1, 1, 1, 7, 0.22);
    for (const [c, p] of [[PALETTE.violet, [-0.56, 0.5, 0.28]], [PALETTE.yellow, [0.56, 0.5, 0.28]], [PALETTE.blue, [0, 1.5, -0.12]]]) {
      const m = mesh(geo, phys(c, { roughness: 0.36 }), 'BlocLogo');
      m.position.set(...p); world.add(m);
    }
    focus.set(0, 1.0, 0); dist = 7.4;
    ground.visible = false;
  } else if (opts.mode === 'solo') {
    world.add(blocky.root);
    focus.set(0, 0.62, 0); dist = 5.2;
  } else {
    const S = 0.9, geo = new RoundedBoxGeometry(S, S, S, 6, 0.15);
    const blocks = [
      { c: PALETTE.green, p: [-0.95, 0.45, 0.25], r: 0.06, euro: true },
      { c: PALETTE.pink, p: [0.02, 0.45, 0.02], r: -0.04 },
      { c: PALETTE.blue, p: [0.98, 0.45, -0.22], r: 0.09 },
      { c: PALETTE.yellow, p: [-0.46, 1.35, 0.1], r: -0.07 },
      { c: PALETTE.lilac, p: [0.5, 1.35, -0.1], r: 0.05 }
    ];
    for (const b of blocks) {
      const m = mesh(geo, phys(b.c, { roughness: 0.38 }), 'Bloc');
      m.position.set(...b.p); m.rotation.y = b.r;
      world.add(m);
      if (b.euro) {
        const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshStandardMaterial({ map: euroTexture('#ffffff'), transparent: true, roughness: 0.3, depthWrite: false }));
        decal.position.set(0, 0, S / 2 + 0.003); m.add(decal);
      }
    }
    blocky.root.position.set(0.02, 1.8, 0.02);
    world.add(blocky.root);
    // pièces d'or
    const coinGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.07, 48);
    const gold = new THREE.MeshStandardMaterial({ color: PALETTE.gold, metalness: 1, roughness: 0.28, envMapIntensity: 1.3 });
    const faceMat = (rot, mirror) => new THREE.MeshStandardMaterial({ map: euroTexture('#a8741a', '#f6c445', rot, mirror), metalness: 0.9, roughness: 0.32, envMapIntensity: 1.3 });
    const faceTop = faceMat(-Math.PI / 2, true), faceBottom = faceMat(-Math.PI / 2, true);
    for (const [x, y, z, s] of [[1.75, 2.15, 0.6, 1], [-1.85, 2.5, -0.1, 0.85], [1.25, 3.25, -0.6, 0.7]]) {
      const c = new THREE.Mesh(coinGeo, [gold, faceTop, faceBottom]); c.castShadow = false; c.name = 'Piece';
      c.rotation.x = Math.PI / 2; c.scale.setScalar(s);
      const holder = new THREE.Group(); holder.position.set(x, y, z); holder.add(c); world.add(holder);
      coins.push({ holder, c, y, ph: x * 2 });
    }
    // étincelles
    const sparkMat = new THREE.MeshStandardMaterial({ color: PALETTE.yellow, emissive: new THREE.Color(PALETTE.yellow), emissiveIntensity: 0.4, roughness: 0.4 });
    for (const [x, y, z, rz] of [[-0.78, 3.15, 0.3, 0.5], [-0.98, 2.75, 0.3, 1.1], [0.82, 3.3, 0.3, -0.5], [1.02, 2.92, 0.3, -1.1]]) {
      const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.14, 4, 8), sparkMat);
      s.position.set(x, y, z); s.rotation.z = rz; world.add(s); sparks.push(s);
    }
    focus.set(0.05 - (opts.shiftX || 0), 1.65, 0); dist = 9.2;
  }

  const camDir = new THREE.Vector3(0.36, 0.34, 1).normalize();
  if (opts.camDir) camDir.set(...opts.camDir).normalize();
  function resize(w, h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // recule si le cadre est étroit
    const fit = camera.aspect < 0.85 ? 0.85 / camera.aspect : 1;
    camera.position.copy(focus).addScaledVector(camDir, dist * (opts.zoom || 1) * fit);
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
  }
  const ray = new THREE.Raycaster();
  function hitMascot(nx, ny) { ray.setFromCamera(new THREE.Vector2(nx, ny), camera); return ray.intersectObject(blocky.root, true).length > 0; }

  function frame(t, dt, motion = true) {
    blocky.update(t, dt, motion);
    for (const c of coins) {
      c.holder.position.y = c.y + (motion ? Math.sin(t * 1.4 + c.ph) * 0.12 : 0);
      c.holder.rotation.y = motion ? t * 0.9 + c.ph : c.ph;
    }
    sparks.forEach((s, i) => { const k = motion ? 0.85 + Math.sin(t * 3 + i) * 0.18 : 1; s.scale.set(k, k, k); });
    renderer.render(scene, camera);
  }
  return { renderer, scene, camera, blocky, resize, frame, hitMascot, world };
}
