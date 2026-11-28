// =========================================================
//  Ciel : Voie lactée, étoiles, Soleil, Terre, planètes, lumières
// =========================================================
import * as THREE from 'three';
import { EARTH_DIR, LUNAR_DAY } from './config.js';
import { fbm, vnoise, mulberry } from './moon.js';

export const sky = {};
const SUN_LOCAL = new THREE.Vector3(1, 0.14, 0.05).normalize();

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// Texture équirectangulaire de la Voie lactée
function galaxyTexture(W, H) {
  const c = canvas(W, H), g = c.getContext('2d');
  const img = g.createImageData(W, H), d = img.data;
  const gp = new THREE.Vector3(0.25, 0.9, -0.35).normalize(); // pôle galactique
  const gc = new THREE.Vector3(-0.6, 0.2, 0.75).normalize();  // centre galactique
  const v = new THREE.Vector3();
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI;
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * Math.PI * 2;
      v.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
      const b = v.dot(gp);
      const core = Math.max(0, v.dot(gc));
      const band = Math.exp(-b * b / 0.018) * (0.55 + 0.45 * core * core);
      const n1 = fbm(v.x * 5 + 2, v.y * 5, v.z * 5, 5);
      const n2 = fbm(v.x * 12, v.y * 12 + 5, v.z * 12, 3);
      const lane = Math.max(0, n2 - 0.52) * 3.2 * Math.exp(-b * b / 0.004);
      let I = band * (0.35 + n1 * 1.1) - lane * band;
      I = Math.max(0, I);
      const glow = Math.exp(-b * b / 0.12) * 0.06;
      // couleurs : bleu-violet sur les bords, crème au cœur
      const r = I * (90 + 140 * core) + glow * 60 + n1 * 6;
      const gg = I * (80 + 110 * core) + glow * 50 + n1 * 5;
      const bl = I * (150 + 60 * core) + glow * 110 + n1 * 12;
      // nébuleuses
      const neb = Math.max(0, fbm(v.x * 2.2 + 9, v.y * 2.2, v.z * 2.2 + 4, 4) - 0.58) * 2.2;
      const k = (y * W + x) * 4;
      d[k] = Math.min(255, r + neb * 120); d[k + 1] = Math.min(255, gg + neb * 30); d[k + 2] = Math.min(255, bl + neb * 140); d[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function earthTextures() {
  const W = 1024, H = 512;
  const day = canvas(W, H), night = canvas(W, H), cloud = canvas(W, H);
  const dg = day.getContext('2d'), ng = night.getContext('2d'), cg = cloud.getContext('2d');
  const di = dg.createImageData(W, H), ni = ng.createImageData(W, H), ci = cg.createImageData(W, H);
  const v = new THREE.Vector3();
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI;
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * Math.PI * 2;
      v.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
      const e = fbm(v.x * 1.8 + 10, v.y * 1.8, v.z * 1.8 + 3, 6);
      const land = e > 0.53;
      const k = (y * W + x) * 4;
      const alat = Math.abs(lat);
      let r, g, b;
      if (alat > 1.25 + (e - 0.5) * 0.4) { r = 235; g = 240; b = 248; }
      else if (land) {
        const dry = fbm(v.x * 4, v.y * 4 + 7, v.z * 4, 3) + (alat < 0.5 && alat > 0.25 ? 0.25 : 0);
        const hgt = (e - 0.53) * 6;
        if (dry > 0.62) { r = 196; g = 166; b = 112; } else { r = 58 + dry * 50; g = 112 + dry * 30; b = 52; }
        r += hgt * 40; g += hgt * 30; b += hgt * 25;
        // villes
        const city = vnoise(v.x * 90, v.y * 90, v.z * 90) * vnoise(v.x * 14 + 3, v.y * 14, v.z * 14);
        const lights = city > 0.36 && alat < 1.1 ? (city - 0.36) * 5 : 0;
        ni.data[k] = Math.min(255, lights * 255); ni.data[k + 1] = Math.min(255, lights * 190); ni.data[k + 2] = Math.min(255, lights * 90); ni.data[k + 3] = 255;
      } else {
        const depth = Math.max(0, 0.53 - e) * 4;
        r = 18 - depth * 8; g = 64 - depth * 20; b = 132 - depth * 30;
        if (e > 0.5) { r += 20; g += 50; b += 40; }
      }
      if (!land || alat > 1.25) { ni.data[k] = 0; ni.data[k + 1] = 0; ni.data[k + 2] = 0; ni.data[k + 3] = 255; }
      di.data[k] = r; di.data[k + 1] = g; di.data[k + 2] = b; di.data[k + 3] = 255;
      const cl = fbm(v.x * 3 + 40, v.y * 6, v.z * 3, 5);
      const ca = Math.max(0, Math.min(1, (cl - 0.47) * 3.2));
      ci.data[k] = 255; ci.data[k + 1] = 255; ci.data[k + 2] = 255; ci.data[k + 3] = ca * 235;
    }
  }
  dg.putImageData(di, 0, 0); ng.putImageData(ni, 0, 0); cg.putImageData(ci, 0, 0);
  const mk = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  return { day: mk(day, true), night: mk(night, true), cloud: mk(cloud, false) };
}

function bandTexture(colors, seed, turb) {
  const c = canvas(256, 128), g = c.getContext('2d');
  const img = g.createImageData(256, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) {
    const t = y / 128 + (vnoise(x * 0.05 + seed, y * 0.08, seed) - 0.5) * turb;
    const idx = Math.abs(Math.floor(t * colors.length * 3)) % colors.length;
    const col = colors[idx];
    const k = (y * 256 + x) * 4;
    const sh = 0.85 + vnoise(x * 0.1, y * 0.3, seed + 4) * 0.3;
    img.data[k] = col[0] * sh; img.data[k + 1] = col[1] * sh; img.data[k + 2] = col[2] * sh; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function glowSprite(color, size, inner) {
  const c = canvas(256, 256), g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(inner || 0.08, color);
  gr.addColorStop(0.35, color.replace(/[\d.]+\)$/, '0.25)'));
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  s.scale.set(size, size, 1);
  return s;
}

export function buildSky(scene, quality) {
  const skyGroup = new THREE.Group();
  scene.add(skyGroup);
  sky.group = skyGroup;

  // Voie lactée
  const gal = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24),
    new THREE.MeshBasicMaterial({ map: galaxyTexture(quality.galaxy, quality.galaxy / 2), side: THREE.BackSide, depthWrite: false, fog: false }));
  gal.material.color.setScalar(1.25);
  gal.renderOrder = -10;
  skyGroup.add(gal);
  sky.galaxy = gal;

  // étoiles nettes (elles ne scintillent pas : pas d'atmosphère !)
  const rnd = mulberry(31);
  const N = quality.stars, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize().multiplyScalar(8500);
    pos.set([v.x, v.y, v.z], i * 3);
    const t = rnd();
    const c = t < 0.15 ? [1, 0.75, 0.55] : t < 0.35 ? [0.7, 0.82, 1] : [1, 1, 1];
    const b = 0.55 + rnd() * 0.9;
    col.set([c[0] * b, c[1] * b, c[2] * b], i * 3);
    size[i] = rnd() < 0.03 ? 2.4 + rnd() * 1.4 : 0.9 + rnd() * 1.1;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  sg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uPix: { value: Math.min(2, devicePixelRatio || 1) } },
    vertexShader: 'attribute float size; varying vec3 vC; uniform float uPix; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = size * uPix; }',
    fragmentShader: 'varying vec3 vC; void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vC * a * 1.6, a); }',
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const stars = new THREE.Points(sg, starMat);
  stars.renderOrder = -9;
  skyGroup.add(stars);

  // Soleil
  const sun = new THREE.Group();
  const core = glowSprite('rgba(255,244,214,1)', 900, 0.12);
  const halo = glowSprite('rgba(255,200,140,0.5)', 3200, 0.02);
  sun.add(halo, core);
  sun.position.copy(SUN_LOCAL).multiplyScalar(8000);
  skyGroup.add(sun);
  sky.sun = sun;

  // planètes (dans le groupe du ciel : elles tournent avec les étoiles)
  const planets = [];
  const addPlanet = (name, dir, r, tex, ringTex) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0 }));
    m.position.copy(new THREE.Vector3(...dir).normalize().multiplyScalar(7600));
    m.rotation.z = 0.3;
    if (ringTex) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 1.35, r * 2.3, 64), new THREE.MeshBasicMaterial({ map: ringTex, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
      const uv = ring.geometry.attributes.uv, p = ring.geometry.attributes.position;
      for (let i = 0; i < uv.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i)); uv.setXY(i, (l - r * 1.35) / (r * 0.95), 0.5); }
      ring.rotation.x = -1.2;
      m.add(ring);
    }
    const lab = glowSprite('rgba(255,250,230,0.6)', r * 9, 0.05);
    m.add(lab);
    skyGroup.add(m);
    planets.push({ name, mesh: m });
  };
  addPlanet('Mars', [0.4, 0.25, -1], 28, bandTexture([[190, 90, 50], [170, 75, 40], [205, 110, 70], [150, 70, 45]], 3, 0.9));
  addPlanet('Jupiter', [-0.7, 0.35, -0.8], 70, bandTexture([[220, 200, 170], [190, 140, 100], [235, 220, 200], [170, 120, 90], [210, 170, 130]], 7, 0.15));
  const ringC = canvas(256, 4), rg = ringC.getContext('2d');
  for (let x = 0; x < 256; x++) { const a = (0.35 + 0.5 * vnoise(x * 0.15, 1, 1)) * (x > 150 && x < 165 ? 0.1 : 1); rg.fillStyle = `rgba(225,205,165,${a})`; rg.fillRect(x, 0, 1, 4); }
  const ringT = new THREE.CanvasTexture(ringC); ringT.colorSpace = THREE.SRGBColorSpace;
  addPlanet('Saturne', [-1, -0.15, 0.4], 55, bandTexture([[225, 205, 160], [205, 180, 130], [235, 220, 185]], 11, 0.1), ringT);
  addPlanet('Vénus', [0.95, 0.3, 0.35], 32, bandTexture([[245, 235, 205], [235, 220, 190]], 5, 0.3));
  sky.planets = planets;

  // Terre (fixe dans le ciel lunaire : rotation synchrone)
  const et = earthTextures();
  const earthDir = new THREE.Vector3(...EARTH_DIR);
  const earthMat = new THREE.ShaderMaterial({
    uniforms: { uDay: { value: et.day }, uNight: { value: et.night }, uCloud: { value: et.cloud }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uTime: { value: 0 }, uCity: { value: 1 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D uDay, uNight, uCloud; uniform vec3 uSun; uniform float uTime; uniform float uCity;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 n = normalize(vN); float ndl = dot(n, normalize(uSun));
        float day = smoothstep(-0.12, 0.25, ndl);
        vec3 col = texture2D(uDay, vUv).rgb;
        vec2 cuv = vUv + vec2(uTime * 0.004, 0.0);
        float cl = texture2D(uCloud, cuv).a;
        vec3 lit = mix(col, vec3(1.0), cl * 0.9) * max(ndl, 0.0) * 1.5;
        vec3 V = normalize(cameraPosition - vW);
        vec3 H = normalize(normalize(uSun) + V);
        float isOcean = step(col.b, col.r * 0.6 + 0.5) < 0.5 ? 1.0 : 0.0;
        float spec = pow(max(dot(n, H), 0.0), 60.0) * (1.0 - cl) * 0.8 * step(col.r + col.g, col.b * 1.4);
        vec3 cities = texture2D(uNight, vUv).rgb * (1.0 - cl * 0.7) * (1.0 - day) * 2.2 * uCity;
        float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
        vec3 atm = vec3(0.35, 0.6, 1.0) * fres * smoothstep(-0.3, 0.4, ndl) * 1.4;
        gl_FragColor = vec4(lit + spec + cities + atm, 1.0);
      }`
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(420, 64, 32), earthMat);
  earth.position.copy(earthDir).multiplyScalar(5200);
  earth.rotation.z = 0.41;
  scene.add(earth);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(445, 48, 24), new THREE.ShaderMaterial({
    uniforms: { uSun: earthMat.uniforms.uSun },
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform vec3 uSun; varying vec3 vN; varying vec3 vW; void main(){ vec3 V = normalize(cameraPosition - vW); float f = pow(1.0 - abs(dot(normalize(vN), V)), 2.5); float l = smoothstep(-0.4, 0.5, dot(normalize(vN), normalize(uSun))); gl_FragColor = vec4(vec3(0.3,0.55,1.0) * f * l * 1.6, f * l); }',
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  earth.add(atmo);
  sky.earth = earth; sky.earthMat = earthMat; sky.earthDir = earthDir;

  // lumières
  const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.9);
  sunLight.castShadow = quality.shadows > 0;
  if (sunLight.castShadow) {
    sunLight.shadow.mapSize.set(quality.shadows, quality.shadows);
    const cam = sunLight.shadow.camera;
    cam.left = -36; cam.right = 36; cam.top = 36; cam.bottom = -36; cam.near = 1; cam.far = 400;
    sunLight.shadow.bias = -0.0012; sunLight.shadow.normalBias = 0.35;
  }
  scene.add(sunLight, sunLight.target);
  const earthLight = new THREE.DirectionalLight(0x7fa0e0, 0.3);
  earthLight.position.copy(earthDir).multiplyScalar(500);
  scene.add(earthLight);
  const amb = new THREE.AmbientLight(0x20263a, 0.3);
  scene.add(amb);
  sky.sunLight = sunLight; sky.earthLight = earthLight; sky.amb = amb;
  sky.sunDir = new THREE.Vector3();
  return sky;
}

// Met à jour le ciel selon l'heure lunaire et la position du joueur
const _q = new THREE.Vector3();
export function updateSky(lunarTime, focus, t) {
  const a = -(lunarTime / LUNAR_DAY) * Math.PI * 2;
  sky.group.rotation.y = a;
  sky.group.updateMatrixWorld();
  sky.sunDir.copy(SUN_LOCAL).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).normalize();
  const L = sky.sunLight;
  L.target.position.copy(focus);
  L.position.copy(focus).addScaledVector(sky.sunDir, 200);
  L.target.updateMatrixWorld();
  sky.earthMat.uniforms.uSun.value.copy(sky.sunDir);
  sky.earthMat.uniforms.uTime.value = t;
  sky.earth.rotation.y = t * 0.02;
  // clair de Terre : maximal quand la Terre est « pleine » (Soleil derrière la Lune)
  const phase = (1 - sky.sunDir.dot(sky.earthDir)) / 2;
  sky.earthPhase = phase;
  sky.earthLight.intensity = 0.05 + phase * 0.45;
}
// élévation du Soleil vue depuis une direction de la surface
export function sunElevation(up) { return Math.asin(Math.max(-1, Math.min(1, up.dot(sky.sunDir)))); }
export function sunDirAt(lunarTime) {
  const a = -(lunarTime / LUNAR_DAY) * Math.PI * 2;
  return _q.copy(SUN_LOCAL).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).normalize();
}
