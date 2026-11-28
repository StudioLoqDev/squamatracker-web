// =========================================================
//  Monde : bases, silos, tubes, robots, fragments, effets
// =========================================================
import * as THREE from 'three';
import { R, BASES, FRAGMENTS, ROBOTS, GRAVITY } from './config.js';
import { heightAt, brush, sampleDust, dirtiestAround, unitsToGrams, faceOf, mulberry } from './moon.js';
import { sky } from './sky.js';

export const world = { nodes: {}, tubes: [], robots: [], fragments: [], panels: [], blinkers: [], beacons: [] };
const UP = new THREE.Vector3(0, 1, 0);
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion();

// ---------- matériaux ----------
const M = {
  white: new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.55, metalness: 0.1 }),
  grey: new THREE.MeshStandardMaterial({ color: 0x8d949c, roughness: 0.6, metalness: 0.5 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.5, metalness: 0.6 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd9a63a, roughness: 0.32, metalness: 1 }),
  panel: new THREE.MeshStandardMaterial({ color: 0x1a2c5a, roughness: 0.25, metalness: 0.7, emissive: 0x0a1430, emissiveIntensity: 0.6, side: THREE.DoubleSide }),
  orange: new THREE.MeshStandardMaterial({ color: 0xff8a2a, roughness: 0.5, metalness: 0.2 }),
  red: new THREE.MeshStandardMaterial({ color: 0xd63a3a, roughness: 0.5, metalness: 0.2 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, depthWrite: false }),
  stone: new THREE.MeshStandardMaterial({ color: 0x1b1a24, roughness: 0.25, metalness: 0.3 })
};
const glowMats = {};
export function glowMat(color, intensity) {
  const key = color + '_' + (intensity || 3);
  if (!glowMats[key]) glowMats[key] = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(color), emissiveIntensity: intensity || 3, roughness: 1 });
  return glowMats[key];
}

export function placeOnSurface(obj, dir, off, yaw) {
  const h = heightAt(dir.x, dir.y, dir.z);
  obj.position.copy(dir).multiplyScalar(R + h + (off || 0));
  obj.quaternion.setFromUnitVectors(UP, dir);
  if (yaw) obj.quaternion.multiply(tmpQ.setFromAxisAngle(UP, yaw));
}
function mesh(geo, mat, x, y, z, parent, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x || 0, y || 0, z || 0);
  m.castShadow = shadow; m.receiveShadow = shadow;
  if (parent) parent.add(m);
  return m;
}

// ---------- éléments de construction ----------
function pad(g, r) {
  mesh(new THREE.CylinderGeometry(r, r + 0.3, 0.25, 40), M.grey, 0, 0.1, 0, g);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    const l = mesh(new THREE.SphereGeometry(0.12, 8, 6), glowMat('#ffd28a', 4), Math.cos(a) * (r - 0.3), 0.28, Math.sin(a) * (r - 0.3), g, false);
    world.blinkers.push({ m: l, ph: i * 0.4, base: 4 });
  }
}
function dome(g, r, x, z, mat) {
  const d = mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat || M.white, x, 0.2, z, g);
  mesh(new THREE.TorusGeometry(r, 0.12, 8, 40), M.gold, x, 0.25, z, g).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const w = mesh(new THREE.BoxGeometry(0.5, 0.35, 0.05), glowMat('#ffe7a6', 2.2), x + Math.cos(a) * r * 0.86, r * 0.42, z + Math.sin(a) * r * 0.86, g, false);
    w.lookAt(new THREE.Vector3(x + Math.cos(a) * r * 2, r * 0.42, z + Math.sin(a) * r * 2));
  }
  return d;
}
function module(g, len, x, z, rotY, color) {
  const grp = new THREE.Group(); grp.position.set(x, 1.4, z); grp.rotation.y = rotY || 0; g.add(grp);
  mesh(new THREE.CapsuleGeometry(1.2, len, 8, 16), color ? new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.15 }) : M.white, 0, 0, 0, grp).rotation.z = Math.PI / 2;
  mesh(new THREE.BoxGeometry(len * 0.8, 0.25, 0.05), glowMat('#bfe7ff', 2.5), 0, 0.25, 1.18, grp, false);
  mesh(new THREE.BoxGeometry(len * 0.8, 0.25, 0.05), glowMat('#bfe7ff', 2.5), 0, 0.25, -1.18, grp, false);
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.4, 8), M.grey, s * len * 0.35, -0.9, 0, grp);
  return grp;
}
function solarArray(g, x, z, n) {
  for (let i = 0; i < n; i++) {
    const pole = mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 8), M.grey, x + i * 2.6, 1.1, z, g);
    const pivot = new THREE.Group(); pivot.position.set(x + i * 2.6, 2.3, z); g.add(pivot);
    const p = mesh(new THREE.BoxGeometry(2.2, 1.3, 0.05), M.panel, 0, 0, 0, pivot);
    // quadrillage des cellules
    const lines = mesh(new THREE.BoxGeometry(2.22, 0.03, 0.06), M.grey, 0, 0, 0, pivot, false);
    world.panels.push({ pivot, parent: g });
    void pole; void p; void lines;
  }
}
function antenna(g, x, z, h) {
  mesh(new THREE.CylinderGeometry(0.07, 0.1, h, 8), M.grey, x, h / 2, z, g);
  const dish = mesh(new THREE.SphereGeometry(1.1, 24, 8, 0, Math.PI * 2, 0, 0.9), M.white, x, h, z, g);
  dish.rotation.x = -2.2;
  const l = mesh(new THREE.SphereGeometry(0.12, 8, 6), glowMat('#ff3b3b', 6), x, h + 0.5, z, g, false);
  world.blinkers.push({ m: l, ph: Math.random() * 6, base: 6, blink: true });
}
function hopper(g, color) {
  const h = new THREE.Group(); g.add(h);
  mesh(new THREE.CylinderGeometry(1.5, 0.45, 1.6, 24, 1, true), M.grey, 0, 2.2, 0, h).material.side = THREE.DoubleSide;
  mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.4, 12), M.dark, 0, 0.7, 0, h);
  const ring = mesh(new THREE.TorusGeometry(1.5, 0.09, 8, 48), glowMat(color, 5), 0, 3.0, 0, h, false);
  ring.rotation.x = Math.PI / 2;
  world.blinkers.push({ m: ring, ph: 0, base: 5, pulse: true });
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 6), M.grey, Math.cos(a) * 1.2, 1.2, Math.sin(a) * 1.2, h); }
  return h;
}
function beacon(g, color, height) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 128;
  const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.92, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), alphaMap: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0.55 });
  const b = mesh(new THREE.CylinderGeometry(0.35, 0.9, height, 16, 1, true), mat, 0, height / 2 + 6, 0, g, false);
  world.beacons.push({ m: b, mat, g });
  return b;
}

// ---------- bases ----------
function buildBase(def) {
  const g = new THREE.Group();
  const col = def.color;
  if (def.sanctuary) {
    // structure ancienne : anneau d'obélisques autour d'un cristal flottant
    mesh(new THREE.CylinderGeometry(10, 11, 0.6, 64), M.stone, 0, 0.1, 0, g);
    const ring = mesh(new THREE.TorusGeometry(8.5, 0.18, 8, 96), glowMat('#ffd98a', 3), 0, 0.45, 0, g, false); ring.rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const ob = mesh(new THREE.CylinderGeometry(0.25, 0.7, 7 + (i % 3) * 2, 4), M.stone, Math.cos(a) * 8.5, 3.6 + (i % 3), Math.sin(a) * 8.5, g);
      ob.rotation.y = a;
      mesh(new THREE.BoxGeometry(0.08, 4, 0.9), glowMat(i % 2 ? '#7fe8ff' : '#ffd98a', 2), Math.cos(a) * 8.1, 3.4, Math.sin(a) * 8.1, g, false).rotation.y = -a;
    }
    const heart = mesh(new THREE.OctahedronGeometry(1.6, 0), glowMat('#ffe9b0', 6), 0, 5, 0, g, false);
    world.heart = heart;
    const altar = mesh(new THREE.CylinderGeometry(1.2, 1.8, 1.6, 6), M.stone, 0, 0.8, 0, g);
    void altar;
    beacon(g, col, 220);
    return g;
  }
  pad(g, 9);
  hopper(g, col);
  beacon(g, col, 170);
  antenna(g, -6, -5, 6);
  switch (def.id) {
    case 'alpha':
      dome(g, 4.2, 5.5, -3, M.white);
      module(g, 5, -5.5, 3.5, 0.4);
      module(g, 4, 2, 6.5, 1.3, 0xf3e5c8);
      solarArray(g, -6, -9.5, 4);
      mesh(new THREE.BoxGeometry(1.6, 2.4, 1.6), M.gold, 6.5, 1.3, 4.5, g);
      // drapeau
      mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 6), M.grey, 3.5, 1.6, -7.5, g);
      mesh(new THREE.BoxGeometry(1.4, 0.9, 0.02), new THREE.MeshStandardMaterial({ color: 0x3a7bd5, roughness: 0.8 }), 4.2, 2.8, -7.5, g);
      break;
    case 'beta':
      dome(g, 3.6, 5, 2, M.white);
      mesh(new THREE.BoxGeometry(6, 3.4, 4), new THREE.MeshStandardMaterial({ color: 0x5fd39a, roughness: 0.5, metalness: 0.3 }), -4.5, 1.8, 3, g);
      mesh(new THREE.BoxGeometry(3.6, 2.6, 0.1), M.dark, -4.5, 1.4, 5.05, g);
      solarArray(g, 2, -8, 3);
      break;
    case 'gamma':
      mesh(new THREE.BoxGeometry(8, 4, 6), new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.5, metalness: 0.3 }), -3, 2, 3, g);
      mesh(new THREE.BoxGeometry(5, 3, 0.1), M.dark, -3, 1.6, 6.05, g);
      module(g, 4, 5, -3, 0.2);
      solarArray(g, 1, -8.5, 2);
      break;
    case 'delta': {
      mesh(new THREE.CylinderGeometry(3.2, 3.4, 3.2, 32), M.white, 4.5, 1.6, 0, g);
      const dd = mesh(new THREE.SphereGeometry(3.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.white, 4.5, 3.2, 0, g);
      void dd;
      const tube = mesh(new THREE.CylinderGeometry(0.6, 0.8, 5, 16), M.dark, 4.5, 5.5, 0, g); tube.rotation.z = 0.7;
      module(g, 4, -4, 4, 0.9);
      solarArray(g, -5, -9, 3);
      break;
    }
    case 'epsilon':
      dome(g, 3.8, 4.5, 3, M.white);
      for (let i = 0; i < 3; i++) mesh(new THREE.CylinderGeometry(0.7, 0.7, 3, 16), glowMat(['#ff6fb5', '#8a7bff', '#5ff0ff'][i], 1.6), -6 + i * 1.8, 1.6, -3, g);
      module(g, 5, -3, 5, 0.1, 0xf6d6e6);
      solarArray(g, 1, -9, 3);
      break;
    case 'zeta': {
      mesh(new THREE.BoxGeometry(1.2, 18, 1.2), M.grey, -4, 9, -2, g);
      const rocket = new THREE.Group(); rocket.position.set(-1.8, 0, -2); g.add(rocket);
      mesh(new THREE.CylinderGeometry(0.9, 1.0, 11, 24), M.white, 0, 6, 0, rocket);
      mesh(new THREE.ConeGeometry(0.9, 3, 24), M.red, 0, 13, 0, rocket);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; mesh(new THREE.BoxGeometry(0.1, 2.4, 1.4), M.red, Math.cos(a) * 1.1, 1.4, Math.sin(a) * 1.1, rocket).rotation.y = -a; }
      dome(g, 3.2, 5, 4, M.white);
      solarArray(g, 2, -8.5, 3);
      break;
    }
  }
  return g;
}

export function addNode(nd, scene) {
  // nd : { id, type: 'base'|'silo', dir }
  const dir = new THREE.Vector3(...nd.dir).normalize();
  let g;
  const def = nd.type === 'base' ? BASES.find(b => b.id === nd.id) : null;
  if (def) g = buildBase(def);
  else {
    g = new THREE.Group();
    mesh(new THREE.CylinderGeometry(1.3, 1.5, 4.2, 24), M.white, 0, 2.1, 0, g);
    mesh(new THREE.ConeGeometry(1.3, 1.2, 24), M.grey, 0, 4.8, 0, g);
    const ring = mesh(new THREE.TorusGeometry(1.55, 0.08, 8, 32), glowMat('#7fd8ff', 4), 0, 0.6, 0, g, false); ring.rotation.x = Math.PI / 2;
    mesh(new THREE.SphereGeometry(0.6, 16, 12), M.gold, 2, 0.6, 0, g);
    world.blinkers.push({ m: ring, ph: 0, base: 4, pulse: true });
    beacon(g, '#7fd8ff', 40);
  }
  placeOnSurface(g, dir, 0, nd.yaw || 0);
  scene.add(g);
  const node = { id: nd.id, type: nd.type, def, dir, group: g, pos: g.position.clone() };
  world.nodes[nd.id] = node;
  return node;
}

// ---------- tubes à tapis roulant ----------
const tubeMat = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false, emissive: 0x0b2a3a, emissiveIntensity: 0.6 });
const beltMat = new THREE.MeshStandardMaterial({ color: 0x30363f, roughness: 0.6, metalness: 0.4 });
const capMat = glowMat('#ffd27a', 4);
export function slerpDir(a, b, t, out) {
  const dot = Math.min(1, Math.max(-1, a.dot(b)));
  const om = Math.acos(dot);
  if (om < 1e-5) return out.copy(a);
  const s = Math.sin(om);
  return out.copy(a).multiplyScalar(Math.sin((1 - t) * om) / s).addScaledVector(b, Math.sin(t * om) / s).normalize();
}
export function greatDist(a, b) { return Math.acos(Math.min(1, Math.max(-1, a.dot(b)))) * R; }

export function addTube(aId, bId, scene) {
  const A = world.nodes[aId], B = world.nodes[bId];
  if (!A || !B) return null;
  // on démarre / finit légèrement à côté du centre des bases
  const len = greatDist(A.dir, B.dir);
  const n = Math.max(8, Math.ceil(len / 3));
  const pts = [];
  const d = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    slerpDir(A.dir, B.dir, t, d);
    const h = heightAt(d.x, d.y, d.z);
    const lift = 2.6 + Math.sin(t * Math.PI) * 0.6;
    pts.push(d.clone().multiplyScalar(R + h + lift));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const seg = Math.max(16, Math.floor(len / 1.5));
  const g = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, 0.42, 10, false), tubeMat);
  const belt = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, 0.12, 6, false), beltMat);
  belt.castShadow = true;
  g.add(outer, belt);
  // pylônes
  const pyl = Math.floor(len / 10);
  for (let i = 1; i < pyl; i++) {
    const t = i / pyl;
    slerpDir(A.dir, B.dir, t, d);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 2.8, 6), M.grey);
    placeOnSurface(p, d, 1.4);
    p.castShadow = true;
    g.add(p);
  }
  // capsules de poussière
  const count = Math.max(3, Math.floor(len / 5));
  const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), capMat, count);
  caps.frustumCulled = false;
  g.add(caps);
  scene.add(g);
  const samples = curve.getSpacedPoints(200);
  const tube = { a: aId, b: bId, group: g, len, caps, count, samples, dirSign: 1 };
  world.tubes.push(tube);
  return tube;
}
const _m4 = new THREE.Matrix4(), _s1 = new THREE.Vector3(1, 1, 1), _q0 = new THREE.Quaternion();
function updateTubes(t, active) {
  for (const tb of world.tubes) {
    const N = tb.samples.length - 1;
    for (let i = 0; i < tb.count; i++) {
      let u = (i / tb.count + (active ? t * 3 / tb.len : 0)) % 1;
      if (tb.dirSign < 0) u = 1 - u;
      const f = u * N, k = Math.floor(f), r = f - k;
      const p = tmpV.copy(tb.samples[k]).lerp(tb.samples[Math.min(N, k + 1)], r);
      _m4.compose(p, _q0, _s1);
      tb.caps.setMatrixAt(i, _m4);
    }
    tb.caps.instanceMatrix.needsUpdate = true;
  }
}

// ---------- fragments ----------
export function buildFragments(scene, foundList) {
  FRAGMENTS.forEach((f, i) => {
    const g = new THREE.Group();
    const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glowMat(i % 2 ? '#7fe8ff' : '#ffd98a', 5));
    cry.scale.set(0.7, 1.4, 0.7);
    g.add(cry);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.03, 6, 32), glowMat('#ffffff', 3)); halo.rotation.x = Math.PI / 2;
    g.add(halo);
    const dir = new THREE.Vector3(...f.dir).normalize();
    placeOnSurface(g, dir, 0.9);
    g.visible = false;
    scene.add(g);
    world.fragments.push({ i, dir, group: g, cry, halo, found: !!foundList[i], revealed: false });
    if (foundList[i]) g.visible = false;
  });
}

// ---------- robots & drones ----------
function buildRobotMesh(type) {
  const g = new THREE.Group();
  if (type === 'drone') {
    mesh(new THREE.SphereGeometry(0.45, 16, 10), M.white, 0, 0, 0, g);
    mesh(new THREE.TorusGeometry(0.46, 0.06, 6, 24), M.orange, 0, 0, 0, g).rotation.x = Math.PI / 2;
    const rotors = [];
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      mesh(new THREE.BoxGeometry(0.9, 0.06, 0.08), M.dark, Math.cos(a) * 0.45, 0.1, Math.sin(a) * 0.45, g).rotation.y = -a;
      const r = mesh(new THREE.BoxGeometry(0.7, 0.02, 0.08), M.grey, Math.cos(a) * 0.9, 0.18, Math.sin(a) * 0.9, g, false);
      rotors.push(r);
    }
    const eye = mesh(new THREE.SphereGeometry(0.12, 8, 6), glowMat('#5ff0ff', 6), 0, -0.25, 0.32, g, false);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1.8, 4, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = -2.2; g.add(beam);
    g.userData = { rotors, eye, beam };
  } else {
    mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.22, 24), M.white, 0, 0.18, 0, g);
    mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 24), M.orange, 0, 0.3, 0, g);
    mesh(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.glass, 0, 0.32, 0, g);
    const brushM = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0xffcf4a, roughness: 1 }), 0, 0.04, 0.0, g);
    const eye = mesh(new THREE.SphereGeometry(0.06, 8, 6), glowMat('#8affc1', 6), 0, 0.28, 0.42, g, false);
    mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 4), M.grey, 0.2, 0.55, -0.2, g);
    const tip = mesh(new THREE.SphereGeometry(0.05, 6, 4), glowMat('#ff4040', 6), 0.2, 0.82, -0.2, g, false);
    g.userData = { brush: brushM, eye, tip };
  }
  return g;
}
export function spawnRobot(data, scene) {
  const g = buildRobotMesh(data.type);
  scene.add(g);
  const dir = new THREE.Vector3(...data.dir).normalize();
  const heading = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) < 0.9 ? UP : new THREE.Vector3(1, 0, 0)).normalize();
  const r = { data, group: g, dir, heading, load: 0, state: 'clean', bt: Math.random(), think: 0, target: null, phase: Math.random() * 6 };
  world.robots.push(r);
  return r;
}

// ---------- traces de pas ----------
const fpTex = (() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,1)';
  g.beginPath(); g.ellipse(32, 40, 22, 34, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(32, 100, 18, 22, 0, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'destination-out';
  for (let y = 10; y < 124; y += 9) { g.fillRect(8, y, 48, 3); }
  return new THREE.CanvasTexture(c);
})();
const fpMat = new THREE.MeshBasicMaterial({ color: 0x24232a, alphaMap: fpTex, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
const fpGeo = new THREE.PlaneGeometry(0.3, 0.55).rotateX(-Math.PI / 2);
export function addFootprint(scene, dir, fwd, side) {
  if (sampleDust(dir) < 70) return;
  if (!world.fp) { world.fp = []; world.fpI = 0; }
  let m;
  if (world.fp.length < 90) { m = new THREE.Mesh(fpGeo, fpMat); m.renderOrder = 2; scene.add(m); world.fp.push(m); }
  else { m = world.fp[world.fpI]; world.fpI = (world.fpI + 1) % world.fp.length; }
  const right = tmpV2.crossVectors(fwd, dir).normalize();
  const d = tmpV.copy(dir).addScaledVector(right, side * 0.16 / R).normalize();
  const h = heightAt(d.x, d.y, d.z);
  m.position.copy(d).multiplyScalar(R + h + 0.03);
  const mat = new THREE.Matrix4().makeBasis(right, d, tmpV2.copy(fwd).negate());
  m.quaternion.setFromRotationMatrix(mat);
}

// ---------- particules de poussière (balistique lunaire) ----------
const PN = 600;
const pPos = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3), pLife = new Float32Array(PN), pCol = new Float32Array(PN * 3);
let pIdx = 0;
export function buildParticles(scene) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g2 = c.getContext('2d'); const gr = g2.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g2.fillStyle = gr; g2.fillRect(0, 0, 32, 32);
  const m = new THREE.PointsMaterial({ size: 0.08, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, alphaMap: new THREE.CanvasTexture(c) });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  scene.add(pts);
  world.particles = pts;
  for (let i = 0; i < PN; i++) pLife[i] = 0;
}
export function emitDust(pos, up, n, kind, toward) {
  for (let k = 0; k < n; k++) {
    const i = pIdx; pIdx = (pIdx + 1) % PN;
    pPos[i * 3] = pos.x + (Math.random() - 0.5) * 0.3; pPos[i * 3 + 1] = pos.y + (Math.random() - 0.5) * 0.3; pPos[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.3;
    let vx = (Math.random() - 0.5) * 1.6, vy = (Math.random() - 0.5) * 1.6, vz = (Math.random() - 0.5) * 1.6;
    const s = 0.8 + Math.random() * 1.6;
    vx += up.x * s; vy += up.y * s; vz += up.z * s;
    if (toward) { vx = (toward.x - pos.x) * 2.5 + vx * 0.2; vy = (toward.y - pos.y) * 2.5 + vy * 0.2; vz = (toward.z - pos.z) * 2.5 + vz * 0.2; }
    pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = vz;
    pLife[i] = toward ? 0.4 : 3;
    const c = kind === 'plasma' ? [0.5, 0.9, 1.4] : [0.62, 0.6, 0.57];
    const b = 0.7 + Math.random() * 0.5;
    pCol[i * 3] = c[0] * b; pCol[i * 3 + 1] = c[1] * b; pCol[i * 3 + 2] = c[2] * b;
  }
}
function updateParticles(dt) {
  for (let i = 0; i < PN; i++) {
    if (pLife[i] <= 0) { pPos[i * 3 + 1] = 1e6; continue; }
    const x = pPos[i * 3], y = pPos[i * 3 + 1], z = pPos[i * 3 + 2];
    const l = Math.sqrt(x * x + y * y + z * z);
    pVel[i * 3] -= x / l * GRAVITY * dt; pVel[i * 3 + 1] -= y / l * GRAVITY * dt; pVel[i * 3 + 2] -= z / l * GRAVITY * dt;
    pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    pLife[i] -= dt;
    if (l < R + heightAt(x / l, y / l, z / l)) pLife[i] = 0;
  }
  world.particles.geometry.attributes.position.needsUpdate = true;
  world.particles.geometry.attributes.color.needsUpdate = true;
}

// ---------- mise à jour du monde ----------
const _dir = new THREE.Vector3(), _loc = new THREE.Vector3(), _inv = new THREE.Quaternion();
export function updateWorld(dt, t, G) {
  // panneaux solaires orientés vers le Soleil
  for (const p of world.panels) {
    _inv.copy(p.parent.quaternion).invert();
    _loc.copy(sky.sunDir).applyQuaternion(_inv);
    if (_loc.y < 0.08) _loc.y = 0.08;
    _loc.normalize();
    p.pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _loc);
  }
  for (const b of world.blinkers) {
    if (b.blink) b.m.material.emissiveIntensity = Math.sin(t * 3 + b.ph) > 0.6 ? b.base : 0.2;
    else if (b.pulse) b.m.material.emissiveIntensity = b.base * (0.6 + 0.4 * Math.sin(t * 2.5));
  }
  for (const b of world.beacons) {
    const d = G.playerPos ? b.g.position.distanceTo(G.playerPos) : 999;
    b.mat.opacity = (0.4 + 0.15 * Math.sin(t * 1.5)) * THREE.MathUtils.smoothstep(d, 15, 60);
  }
  if (world.heart) { world.heart.rotation.y = t * 0.6; world.heart.position.y = 5 + Math.sin(t * 1.2) * 0.4; }
  updateTubes(t, true);

  // fragments
  for (const f of world.fragments) {
    if (f.found) { f.group.visible = false; continue; }
    if (!f.revealed && (sampleDust(f.dir) < 50 || G.radarFrag())) f.revealed = true;
    f.group.visible = f.revealed;
    if (f.revealed) { f.cry.rotation.y = t * 1.5; f.cry.position.y = Math.sin(t * 2 + f.i) * 0.15; f.halo.rotation.z = t; }
  }
  // robots
  for (const r of world.robots) updateRobot(r, dt, t, G);
  updateParticles(dt);
}

function updateRobot(r, dt, t, G) {
  const spec = ROBOTS[r.data.type];
  const up = r.dir;
  const st = G.state;
  const mk2 = r.data.type === 'robot' ? !!st.specials.rb_mk2 : !!st.specials.dr_mk2;
  const speed = spec.speed * (st.specials.rb_fast ? 1.6 : 1);
  const radius = spec.r * (mk2 ? (r.data.type === 'robot' ? 1.7 : 1.6) : 1) * (st.specials.magnet ? 1.25 : 1);
  const cap = spec.cap * (mk2 && r.data.type === 'robot' ? 3 : 1);
  const range = spec.range * (mk2 && r.data.type === 'drone' ? 2 : 1);
  const home = world.nodes[r.data.home];
  const night = G.isNight(up) && !st.specials.rb_battery;
  const ud = r.group.userData;
  let moving = false;
  if (!home) return;
  if (night) r.state = 'sleep';
  else if (r.state === 'sleep') r.state = r.load >= cap ? 'return' : 'clean';
  let target = null;
  if (r.state === 'return') target = home.dir;
  else if (r.state === 'clean') {
    r.think -= dt;
    const distHome = greatDist(up, home.dir);
    if (distHome > range) target = home.dir;
    else {
      if (r.think <= 0 || !r.target) {
        r.think = st.specials.rb_ai ? 1.2 : 2.5;
        const look = dirtiestAround(up, r.data.type === 'drone' ? 6 : 2.5, st.specials.rb_ai ? 10 : 6);
        if (look.value > 8 && Math.random() < (st.specials.rb_ai ? 0.95 : 0.7)) r.target = look.dir;
        else { // errance
          const a = (Math.random() - 0.5) * 2.4;
          const nh = r.heading.clone().applyAxisAngle(up, a);
          r.target = up.clone().addScaledVector(nh, 4 / R).normalize();
        }
      }
      target = r.target;
    }
    // nettoyage
    r.bt -= dt;
    if (r.bt <= 0) {
      r.bt = 1 / spec.rate;
      const removed = brush(up, radius, spec.depth, (cap - r.load) / 0.2, f => G.canCleanFace(f));
      if (removed) { r.load += unitsToGrams(removed); G.onRobotClean(removed); }
      if (r.load >= cap) r.state = 'return';
    }
  }
  if (target) {
    // direction tangente vers la cible
    _dir.copy(target).addScaledVector(up, -target.dot(up));
    if (_dir.lengthSq() > 1e-10) {
      _dir.normalize();
      r.heading.lerp(_dir, Math.min(1, dt * 3)).addScaledVector(up, -r.heading.dot(up)).normalize();
    }
    const step = speed * dt / R;
    r.dir.addScaledVector(r.heading, step).normalize();
    r.heading.addScaledVector(r.dir, -r.heading.dot(r.dir)).normalize();
    moving = true;
    if (r.state === 'return' && greatDist(r.dir, home.dir) < 4) {
      G.depositAt(home.id, r.load, true);
      r.load = 0; r.state = 'clean'; r.target = null;
    }
  }
  // placement
  const h = heightAt(r.dir.x, r.dir.y, r.dir.z);
  const lift = r.data.type === 'drone' ? 4 + Math.sin(t * 2 + r.phase) * 0.3 : 0;
  r.group.position.copy(r.dir).multiplyScalar(R + h + lift);
  const right = tmpV2.crossVectors(r.dir, r.heading).normalize();
  _m4.makeBasis(right, r.dir, tmpV.copy(r.heading));
  r.group.quaternion.setFromRotationMatrix(_m4);
  if (r.data.type === 'drone') {
    ud.rotors.forEach((ro, i) => ro.rotation.y = t * 30 + i);
    ud.beam.visible = r.state === 'clean' && !night;
    if (r.state === 'clean' && !night && Math.random() < dt * 8) emitDust(tmpV.copy(r.dir).multiplyScalar(R + h + 0.2), r.dir, 2, 'plasma', r.group.position);
  } else {
    ud.brush.rotation.y = moving && r.state === 'clean' ? t * 18 : 0;
    ud.tip.material = night ? glowMat('#ff4040', 0.5) : glowMat('#ff4040', Math.sin(t * 4 + r.phase) > 0 ? 6 : 0.5);
    if (moving && r.state === 'clean' && Math.random() < dt * 6) emitDust(r.group.position, r.dir, 1);
  }
}

export function removeAllRobots(scene) { world.robots.forEach(r => scene.remove(r.group)); world.robots.length = 0; }
export { mulberry, faceOf };
