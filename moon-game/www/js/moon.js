// =========================================================
//  La Lune : relief, poussière (6 cartes), fresque cachée
// =========================================================
import * as THREE from 'three';
import { R, DUST_RES, FACES, BASES, G_PER_UNIT } from './config.js';

export function mulberry(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash3(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let xf = x - xi, yf = y - yi, zf = z - zi;
  xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf); zf = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), xf), l(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), xf), yf),
    l(l(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), xf), l(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), xf), yf), zf);
}
export function fbm(x, y, z, oct) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f, z * f); f *= 2.03; a *= 0.5; }
  return s;
}

// ---------- relief ----------
const _v = new THREE.Vector3();
const craters = [];
const baseDirs = BASES.map(b => new THREE.Vector3(...b.dir));
(function genCraters() {
  const rnd = mulberry(424242);
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  for (let i = 0; i < 190; i++) {
    const d = new THREE.Vector3(gauss(), gauss(), gauss()).normalize();
    const k = rnd();
    const r = k < 0.62 ? 3 + rnd() * 7 : k < 0.92 ? 11 + rnd() * 15 : 30 + rnd() * 34;
    craters.push({ x: d.x, y: d.y, z: d.z, r, depth: r * (0.16 + rnd() * 0.08), rim: r * (0.05 + rnd() * 0.04), cosMax: Math.cos(Math.min(1.4, 1.8 * r / R)) });
  }
})();

export function heightAt(x, y, z) {
  // (x,y,z) direction normalisée
  let h = 0;
  for (let i = 0; i < craters.length; i++) {
    const c = craters[i];
    const dot = x * c.x + y * c.y + z * c.z;
    if (dot < c.cosMax) continue;
    const t = Math.acos(dot > 1 ? 1 : dot) * R / c.r;
    if (t < 1) h += c.depth * (t * t - 1);
    const e = (t - 1) / 0.32;
    h += c.rim * Math.exp(-e * e);
  }
  h += (fbm(x * 4 + 11, y * 4 + 3, z * 4 + 7, 4) - 0.5) * 7;
  h += (vnoise(x * 60, y * 60, z * 60) - 0.5) * 0.5;
  // aplanir autour des bases
  for (let i = 0; i < baseDirs.length; i++) {
    const b = baseDirs[i];
    const dot = x * b.x + y * b.y + z * b.z;
    if (dot < 0.985) continue;
    const dist = Math.acos(dot > 1 ? 1 : dot) * R;
    const f = THREE.MathUtils.smoothstep(dist, 12, 26);
    h *= f;
  }
  return h;
}
export function surfaceRadius(d) { return R + heightAt(d.x, d.y, d.z); }

// ---------- cartes de poussière ----------
export const dust = [];
export const faceSum = new Float64Array(6);
export const faceInit = new Float64Array(6);
export const dirty = [false, false, false, false, false, false];
export const textures = [];
const FN = FACES.map(f => ({ N: new THREE.Vector3(...f.N), U: new THREE.Vector3(...f.U), V: new THREE.Vector3(...f.V) }));
export { FN };

export function faceOf(d) {
  let best = -2, f = 0;
  for (let i = 0; i < 6; i++) { const v = d.dot(FN[i].N); if (v > best) { best = v; f = i; } }
  return f;
}
export function faceUV(d, f) {
  const F = FN[f], dn = d.dot(F.N);
  return [d.dot(F.U) / dn, d.dot(F.V) / dn];
}
export function sampleDust(d) {
  const f = faceOf(d);
  const [a, b] = faceUV(d, f);
  const i = Math.min(DUST_RES - 1, Math.max(0, Math.floor((a + 1) / 2 * DUST_RES)));
  const j = Math.min(DUST_RES - 1, Math.max(0, Math.floor((b + 1) / 2 * DUST_RES)));
  return dust[f][j * DUST_RES + i];
}

export function initDust(saved) {
  const res = DUST_RES;
  for (let f = 0; f < 6; f++) {
    let arr;
    if (saved && saved[f] && saved[f].length === res * res) arr = saved[f];
    else {
      arr = new Uint8Array(res * res);
      const F = FN[f];
      for (let j = 0; j < res; j++) {
        const b = (j + 0.5) / res * 2 - 1;
        for (let i = 0; i < res; i++) {
          const a = (i + 0.5) / res * 2 - 1;
          const x = F.N.x + a * F.U.x + b * F.V.x, y = F.N.y + a * F.U.y + b * F.V.y, z = F.N.z + a * F.U.z + b * F.V.z;
          const l = Math.sqrt(x * x + y * y + z * z);
          const nz = vnoise(x / l * 9 + 5, y / l * 9, z / l * 9) * 0.65 + vnoise(x / l * 40, y / l * 40, z / l * 40) * 0.35;
          arr[j * res + i] = 168 + Math.floor(nz * 87);
        }
      }
    }
    dust[f] = arr;
  }
  const fresh = !saved;
  // surfaces propres sous les bases
  if (fresh) BASES.forEach(b => brush(_v.set(...b.dir), b.sanctuary ? 16 : 9, 255, 1e12, null, true));
  for (let f = 0; f < 6; f++) {
    let s = 0; const a = dust[f];
    for (let k = 0; k < a.length; k++) s += a[k];
    faceSum[f] = s;
  }
  return fresh;
}
export function setInitSums(init) {
  for (let f = 0; f < 6; f++) faceInit[f] = init ? init[f] : faceSum[f];
}
export function makeTextures() {
  for (let f = 0; f < 6; f++) {
    const t = new THREE.DataTexture(dust[f], DUST_RES, DUST_RES, THREE.RedFormat, THREE.UnsignedByteType);
    t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    textures[f] = t;
  }
}
export function flushTextures() {
  for (let f = 0; f < 6; f++) if (dirty[f]) { textures[f].needsUpdate = true; dirty[f] = false; }
}
export function progress() {
  let s = 0, i = 0;
  for (let f = 0; f < 6; f++) { s += faceSum[f]; i += faceInit[f]; }
  return i > 0 ? Math.max(0, 1 - s / i) : 0;
}
export function faceProgress(f) { return faceInit[f] > 0 ? Math.max(0, 1 - faceSum[f] / faceInit[f]) : 0; }

// Brosse : retire la poussière autour de la direction c (normalisée)
// allowed(face) -> bool ; renvoie les unités retirées
export function brush(c, radiusM, depth, budget, allowed, silent) {
  const res = DUST_RES;
  let theta = radiusM / R;
  let total = 0;
  for (let f = 0; f < 6; f++) {
    const F = FN[f];
    const cN = c.dot(F.N);
    if (cN < 0.25) continue;
    if (allowed && !allowed(f)) continue;
    const cU = c.dot(F.U), cV = c.dot(F.V);
    const a = cU / cN, b = cV / cN;
    const texAng = (2 / res) / (1 + Math.max(a * a, b * b));
    const th = Math.max(theta, texAng * 0.75);
    const cosT = Math.cos(th);
    const th2 = th * th;
    const w = th * (1 + Math.max(a * a, b * b)) * 1.2 + 2 / res;
    const i0 = Math.max(0, Math.floor((a - w + 1) / 2 * res)), i1 = Math.min(res - 1, Math.ceil((a + w + 1) / 2 * res));
    const j0 = Math.max(0, Math.floor((b - w + 1) / 2 * res)), j1 = Math.min(res - 1, Math.ceil((b + w + 1) / 2 * res));
    if (i0 > i1 || j0 > j1) continue;
    const arr = dust[f];
    let removedF = 0;
    for (let j = j0; j <= j1 && budget > 0; j++) {
      const bb = (j + 0.5) / res * 2 - 1;
      const row = j * res;
      for (let i = i0; i <= i1; i++) {
        const v = arr[row + i];
        if (!v) continue;
        const aa = (i + 0.5) / res * 2 - 1;
        const dot = (cN + aa * cU + bb * cV) / Math.sqrt(1 + aa * aa + bb * bb);
        if (dot < cosT) continue;
        const wgt = 1 - 2 * (1 - dot) / th2;
        let rem = Math.max(1, Math.ceil(depth * (wgt < 0.15 ? 0.15 : wgt)));
        if (rem > v) rem = v;
        if (rem > budget) rem = Math.floor(budget);
        if (rem <= 0) { budget = 0; break; }
        arr[row + i] = v - rem;
        removedF += rem; budget -= rem;
      }
    }
    if (removedF) { total += removedF; if (!silent) faceSum[f] -= removedF; dirty[f] = true; }
  }
  return total;
}
export const unitsToGrams = u => u * G_PER_UNIT;

// Cherche la direction la plus sale parmi quelques candidats (IA des robots)
export function dirtiestAround(d, distM, n) {
  let best = -1, bestDir = null;
  const t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  t1.set(0, 1, 0); if (Math.abs(d.y) > 0.9) t1.set(1, 0, 0);
  t1.cross(d).normalize(); t2.crossVectors(d, t1);
  for (let k = 0; k < n; k++) {
    const ang = (k / n) * Math.PI * 2;
    const p = new THREE.Vector3().copy(d).addScaledVector(t1, Math.cos(ang) * distM / R).addScaledVector(t2, Math.sin(ang) * distM / R).normalize();
    const v = sampleDust(p);
    if (v > best) { best = v; bestDir = p; }
  }
  return { dir: bestDir, value: best };
}

// ---------- maillage de la Lune ----------
export const moonUniforms = { uTime: { value: 0 }, uGlow: { value: 1 }, uAwaken: { value: -1 }, uHeart: { value: new THREE.Vector3(...BASES.find(b => b.sanctuary).dir) }, uDustMapView: { value: 0 } };

const GLSL_COMMON = /* glsl */`
varying vec3 vObjPos;
varying vec2 vDustUv;
uniform sampler2D uDust;
uniform float uTime;
uniform float uGlow;
uniform float uAwaken;
uniform vec3 uHeart;
uniform float uDustMapView;
float gCover; float gLines; vec3 gLineCol; float gAwake;
float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
void computeSurface(){
  vec3 n = normalize(vObjPos);
  // centres de la fresque : 6 axes + 8 coins
  vec3 C[14];
  C[0]=vec3(1,0,0);C[1]=vec3(-1,0,0);C[2]=vec3(0,1,0);C[3]=vec3(0,-1,0);C[4]=vec3(0,0,1);C[5]=vec3(0,0,-1);
  float k = 0.57735;
  C[6]=vec3(k,k,k);C[7]=vec3(-k,k,k);C[8]=vec3(k,-k,k);C[9]=vec3(k,k,-k);C[10]=vec3(-k,-k,k);C[11]=vec3(-k,k,-k);C[12]=vec3(k,-k,-k);C[13]=vec3(-k,-k,-k);
  float best = -2.0, second = -2.0; int id = 0;
  for (int i = 0; i < 14; i++) { float d = dot(n, C[i]); if (d > best) { second = best; best = d; id = i; } else if (d > second) { second = d; } }
  vec3 c = C[0];
  for (int i = 0; i < 14; i++) if (i == id) c = C[i];
  float ang = acos(clamp(best, -1.0, 1.0)) * ${R.toFixed(1)};
  float S = 7.0;
  float m = mod(ang, S);
  float dRing = min(m, S - m);
  float ringIdx = floor(ang / S + 0.5);
  float ringW = mod(ringIdx, 3.0) == 0.0 ? 0.42 : 0.2;
  vec3 t1 = normalize(cross(c, abs(c.y) < 0.9 ? vec3(0,1,0) : vec3(1,0,0)));
  vec3 t2 = cross(c, t1);
  float th = atan(dot(n, t2), dot(n, t1));
  float stp = 6.2831853 / 24.0;
  float sp = th - floor(th / stp + 0.5) * stp;
  float dSpoke = abs(sin(sp)) * ang;
  float spokeMask = step(10.0, ang) * step(mod(ringIdx, 2.0), 0.5);
  float dBorder = (best - second) * ${(R * 1.6).toFixed(1)};
  // méridiens du Cœur : toutes les lignes convergent vers le Sanctuaire
  float hd = dot(n, normalize(uHeart));
  float hAng = acos(clamp(hd, -1.0, 1.0));
  vec3 h1 = normalize(cross(uHeart, vec3(0,1,0)));
  vec3 h2 = cross(normalize(uHeart), h1);
  float hth = atan(dot(n, h2), dot(n, h1));
  float hstp = 6.2831853 / 16.0;
  float hsp = hth - floor(hth / hstp + 0.5) * hstp;
  float dMer = abs(sin(hsp)) * sin(hAng) * ${R.toFixed(1)};
  float lr = smoothstep(ringW, 0.0, dRing);
  float ls = smoothstep(0.16, 0.0, dSpoke) * spokeMask;
  float lb = smoothstep(0.5, 0.0, dBorder);
  float lm = smoothstep(0.3, 0.0, dMer);
  // petits glyphes circulaires et filigrane fin entre les grands anneaux
  vec3 gc = floor(vObjPos * 0.9);
  float gd = length(fract(vObjPos * 0.9) - 0.5);
  float glyph = step(0.88, h31(gc)) * (smoothstep(0.2, 0.16, gd) - smoothstep(0.12, 0.08, gd)) * step(dRing, 2.6);
  float S4 = S / 4.0; float m4 = mod(ang, S4); float dFine = min(m4, S4 - m4);
  float fine = smoothstep(0.05, 0.0, dFine) * 0.4;
  float stp2 = 6.2831853 / 96.0; float sp2 = th - floor(th / stp2 + 0.5) * stp2;
  fine = max(fine, smoothstep(0.04, 0.0, abs(sin(sp2)) * ang) * 0.3 * step(3.0, ang));
  gLines = max(max(lr, ls), max(lb, lm));
  gLines = max(gLines, max(glyph, fine));
  gLines += exp(-dRing * 1.6) * 0.12 + exp(-dMer * 1.2) * 0.1;
  vec3 gold = vec3(1.0, 0.72, 0.28), cyan = vec3(0.35, 0.85, 1.0), rose = vec3(1.0, 0.45, 0.75);
  float sel = mod(ringIdx + float(id), 3.0);
  gLineCol = sel < 1.0 ? gold : sel < 2.0 ? cyan : mix(gold, rose, 0.6);
  if (lm > lr && lm > lb) gLineCol = vec3(1.0, 0.85, 0.5);
  // éveil (fin du jeu)
  gAwake = uAwaken < 0.0 ? 0.0 : smoothstep(uAwaken, uAwaken - 0.35, hAng);
  float dv = texture2D(uDust, vDustUv).r;
  gCover = smoothstep(0.012, 0.3, dv) * (1.0 - gAwake);
}
`;

export function makeMoonMaterial(face) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.0 });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uDust = { value: textures[face] };
    Object.assign(shader.uniforms, moonUniforms);
    shader.vertexShader = 'varying vec3 vObjPos;\nvarying vec2 vDustUv;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vObjPos = position; vDustUv = uv;');
    shader.fragmentShader = GLSL_COMMON + shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        computeSurface();
        vec3 P = vObjPos;
        float nz = vn(P * 1.6) * 0.5 + vn(P * 5.5) * 0.3 + vn(P * 0.3) * 0.2;
        vec3 dustCol = vec3(0.56, 0.55, 0.53) * (0.74 + nz * 0.46);
        dustCol *= 0.95 + 0.1 * (h31(floor(P * 26.0)) - 0.5);
        float marble = vn(P * 0.55) * 0.6 + vn(P * 2.3) * 0.4;
        vec3 stone = mix(vec3(0.035, 0.04, 0.07), vec3(0.09, 0.08, 0.14), marble);
        stone = mix(stone, vec3(0.42, 0.4, 0.5), gAwake * 0.6);
        stone += gLineCol * gLines * 0.5;
        float edge = gCover * (1.0 - gCover) * 4.0;
        diffuseColor.rgb = mix(stone, dustCol, gCover) * (1.0 - edge * 0.22);
        if (uDustMapView > 0.5) diffuseColor.rgb = mix(vec3(0.1, 0.9, 0.4), vec3(1.0, 0.25, 0.15), gCover);
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.22, 0.97, gCover);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float pulse = 0.7 + 0.3 * sin(uTime * 1.3 - length(vObjPos - normalize(vObjPos) * ${R.toFixed(1)}) * 0.0 - gLines * 2.0);
        float wave = 0.75 + 0.25 * sin(uTime * 0.9 - acos(clamp(dot(normalize(vObjPos), normalize(uHeart)), -1.0, 1.0)) * 40.0);
        totalEmissiveRadiance += gLineCol * gLines * (1.0 - gCover) * uGlow * pulse * wave * (1.0 + gAwake * 2.2);
        totalEmissiveRadiance += vec3(0.5, 0.45, 0.7) * gAwake * 0.04;
        if (uDustMapView > 0.5) totalEmissiveRadiance += mix(vec3(0.0, 0.25, 0.1), vec3(0.35, 0.05, 0.0), gCover);
      `);
  };
  return mat;
}

export function buildMoon(scene, seg) {
  const group = new THREE.Group();
  const tmp = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
  const eps = 0.7 / R;
  const pt = (out, d) => { const h = heightAt(d.x, d.y, d.z); return out.copy(d).multiplyScalar(R + h); };
  for (let f = 0; f < 6; f++) {
    const F = FN[f];
    const nv = (seg + 1) * (seg + 1);
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    let k = 0;
    for (let j = 0; j <= seg; j++) {
      const b = j / seg * 2 - 1;
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * 2 - 1;
        tmp.copy(F.N).addScaledVector(F.U, a).addScaledVector(F.V, b).normalize();
        pt(p0, tmp);
        t1.set(0, 1, 0); if (Math.abs(tmp.y) > 0.9) t1.set(1, 0, 0);
        t1.cross(tmp).normalize(); t2.crossVectors(tmp, t1);
        const d1 = _v.copy(tmp).addScaledVector(t1, eps).normalize(); pt(p1, d1);
        const d2 = _v.copy(tmp).addScaledVector(t2, eps).normalize(); pt(p2, d2);
        p1.sub(p0); p2.sub(p0);
        const nn = p1.cross(p2).normalize();
        if (nn.dot(tmp) < 0) nn.negate();
        pos[k * 3] = p0.x; pos[k * 3 + 1] = p0.y; pos[k * 3 + 2] = p0.z;
        nor[k * 3] = nn.x; nor[k * 3 + 1] = nn.y; nor[k * 3 + 2] = nn.z;
        uv[k * 2] = i / seg; uv[k * 2 + 1] = j / seg;
        k++;
      }
    }
    const idx = new Uint32Array(seg * seg * 6);
    let q = 0;
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b2 = a + 1, c = a + seg + 1, d = c + 1;
      idx[q++] = a; idx[q++] = b2; idx[q++] = d;
      idx[q++] = a; idx[q++] = d; idx[q++] = c;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, makeMoonMaterial(f));
    mesh.receiveShadow = true; mesh.castShadow = true;
    group.add(mesh);
  }
  scene.add(group);
  return group;
}

// rochers
export function buildRocks(scene, count) {
  const rnd = mulberry(99);
  const geo = new THREE.DodecahedronGeometry(1, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const s = 0.75 + vnoise(x * 2.1 + 3, y * 2.1, z * 2.1) * 0.5;
    p.setXYZ(i, x * s * 1.1, y * s * 0.7, z * s);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 1, metalness: 0, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), s = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  for (let i = 0; n < count && i < count * 4; i++) {
    d.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
    if (baseDirs.some(b => b.dot(d) > Math.cos(22 / R))) continue;
    const k = rnd();
    const sc = k < 0.85 ? 0.12 + rnd() * 0.45 : k < 0.98 ? 0.6 + rnd() * 0.8 : 1.6 + rnd() * 1.6;
    q.setFromUnitVectors(up, d); q2.setFromAxisAngle(up, rnd() * 6.28); q.multiply(q2);
    s.set(sc, sc * (0.6 + rnd() * 0.6), sc);
    const h = heightAt(d.x, d.y, d.z);
    m.compose(d.clone().multiplyScalar(R + h + sc * 0.15), q, s);
    mesh.setMatrixAt(n++, m);
  }
  mesh.count = n;
  mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
