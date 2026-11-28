// =========================================================
//  POUSSIÈRE DE LUNE — démarrage et boucle principale
// =========================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { R, TOOLS, BASES, EARTH_DIR, LUNAR_DAY, MISSIONS, FRAGMENTS, CAST, FINAL_PCT, fmt, fmtG } from './config.js';
import * as moon from './moon.js';
import { buildSky, updateSky, sky, sunElevation, sunDirAt } from './sky.js';
import { world, addNode, addTube, spawnRobot, buildFragments, buildParticles, updateWorld, addFootprint, emitDust, greatDist, glowMat } from './world.js';
import { Player, ViewModel } from './player.js';
import { G, newState } from './game.js';
import { buildUI, input, UI, updateHUD, updateCompass, setPrompt, toast, dialog, openNode, setMode, setLabels, fade, pollKeys, closePanel, $ } from './ui.js';
import { initAudio, updateAudio, sfx, setSound, setMusic, playEnding } from './audio.js';

const loadEl = document.getElementById('loading');
const setLoad = async (txt, p) => {
  loadEl.querySelector('.lt').textContent = txt;
  loadEl.querySelector('.lb i').style.width = p + '%';
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
};

let renderer, scene, camera, composer, bloom, player, vm, lamp, reticle, vehFx, clock = 0;
const Q = {};

function pickQuality(pref) {
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  const level = pref && pref !== 'auto' ? pref : mobile ? 'medium' : 'high';
  const presets = {
    high: { seg: 112, shadows: 2048, galaxy: 1024, stars: 6000, rocks: 700, bloom: true, pr: Math.min(devicePixelRatio || 1, 2) },
    medium: { seg: 80, shadows: 1024, galaxy: 1024, stars: 3500, rocks: 380, bloom: true, pr: Math.min(devicePixelRatio || 1, 1.6) },
    low: { seg: 60, shadows: 0, galaxy: 768, stars: 2000, rocks: 180, bloom: false, pr: Math.min(devicePixelRatio || 1, 1.2) }
  };
  return Object.assign(Q, presets[level], { level });
}

function makeEnv() {
  const pm = new THREE.PMREMGenerator(renderer);
  const es = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const col = [];
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10;
    const c = y > 0 ? new THREE.Color(0.1, 0.11, 0.15).lerp(new THREE.Color(0.32, 0.33, 0.38), Math.pow(y, 0.6)) : new THREE.Color(0.1, 0.1, 0.1).lerp(new THREE.Color(0.2, 0.19, 0.18), -y);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  es.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sunB = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 7.5, 7) }));
  sunB.position.set(6, 6, 3); es.add(sunB);
  const env = pm.fromScene(es, 0.04).texture;
  pm.dispose();
  return env;
}

async function boot() {
  const saved = await G.loadGame();
  const s = saved.state;
  G.state = s;
  pickQuality(s.settings.quality);
  await setLoad('Allumage du moteur 3D…', 5);
  const canvas = document.getElementById('c');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.level !== 'low', powerPreference: 'high-performance' });
  renderer.setPixelRatio(Q.pr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = Q.shadows > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  G.scene = scene;
  camera = new THREE.PerspectiveCamera(s.settings.fov, innerWidth / innerHeight, 0.25, 30000);
  scene.add(camera);
  const env = makeEnv();
  scene.environment = env;

  await setLoad('Allumage des étoiles et de la Voie lactée…', 15);
  buildSky(scene, Q);
  await setLoad('Dépôt de la poussière lunaire…', 40);
  const fresh = moon.initDust(saved.faces);
  moon.setInitSums(fresh ? null : s.initSums);
  moon.makeTextures();
  await setLoad('Sculpture des cratères…', 55);
  const moonGroup = moon.buildMoon(scene, Q.seg);
  moonGroup.children.forEach(m => { m.material.envMapIntensity = 0.35; });
  moon.buildRocks(scene, Q.rocks);
  await setLoad('Construction des bases…', 75);
  BASES.forEach(b => addNode({ id: b.id, type: 'base', dir: b.dir }, scene));
  s.nodes.filter(n => n.type === 'silo').forEach(n => addNode(n, scene));
  s.tubes.forEach(([a, b]) => addTube(a, b, scene));
  s.robots.forEach(r => spawnRobot(r, scene));
  buildFragments(scene, s.fragments);
  buildParticles(scene);
  G.computeNetwork();

  // réticule de nettoyage
  reticle = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
  reticle.renderOrder = 3;
  scene.add(reticle);
  // brosse rotative visible devant les véhicules
  vehFx = new THREE.Group();
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1, 16, 1), new THREE.MeshStandardMaterial({ color: 0xffc94a, roughness: 0.9 }));
  const rollerPivot = new THREE.Group(); rollerPivot.rotation.z = Math.PI / 2; rollerPivot.add(roller); vehFx.add(rollerPivot);
  const plasmaDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9f8bff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  vehFx.add(plasmaDisc);
  vehFx.userData = { roller, plasmaDisc };
  vehFx.visible = false; scene.add(vehFx);
  // lampe frontale
  lamp = new THREE.SpotLight(0xfff2dc, 0, 38, 0.62, 0.75, 1.4);
  lamp.position.set(0, -0.1, 0);
  camera.add(lamp); camera.add(lamp.target); lamp.target.position.set(0, -0.3, -3);

  await setLoad('Enfilage de la combinaison…', 90);
  player = new Player(camera);
  if (s.player && s.player.pos) {
    const p = new THREE.Vector3(...s.player.pos);
    player.spawn(p.normalize(), new THREE.Vector3(...s.player.fwd));
  } else spawnNear('alpha', 17);
  vm = new ViewModel(env);
  vm.setTool(G.tool());

  if (fresh) {
    // le jeu commence au petit matin à la Base Alpha
    const A = new THREE.Vector3(...BASES[0].dir);
    let best = 0;
    for (let t = 0; t < LUNAR_DAY; t += 4) {
      const e = Math.asin(A.dot(sunDirAt(t))), e2 = Math.asin(A.dot(sunDirAt(t + 4)));
      if (e < 0.42 && e2 >= 0.42 && e2 > e) { best = t; break; }
    }
    s.lunarTime = best;
  }

  // post-traitement
  if (Q.bloom) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.55, 0.5, 0.82);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  buildUI();
  wireGameEvents();
  setSound(s.settings.sound); setMusic(s.settings.music);
  input.hop = s.settings.hop;
  if (s.ended) moon.moonUniforms.uAwaken.value = 4;
  addEventListener('resize', onResize);
  onResize();
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  addEventListener('pagehide', () => save());

  await setLoad('Alunissage…', 100);
  loadEl.classList.add('done');
  setTimeout(() => loadEl.remove(), 1200);
  if (!fresh) toast('Bon retour sur la Lune ! 🌕', 'good');
  G.progress = moon.progress();
  requestAnimationFrame(frame);
}

function onResize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  vm.camera.aspect = camera.aspect; vm.camera.updateProjectionMatrix();
  if (composer) { composer.setSize(innerWidth, innerHeight); bloom.resolution.set(innerWidth / 2, innerHeight / 2); }
}
function save() { if (player) G.saveGame(player); }
UI.save = save;

function spawnNear(nodeId, dist) {
  const n = world.nodes[nodeId];
  const d = n.dir.clone();
  const t1 = new THREE.Vector3().crossVectors(d, new THREE.Vector3(...EARTH_DIR)).normalize();
  if (t1.lengthSq() < 0.1) t1.set(0, 1, 0);
  const p = d.clone().addScaledVector(t1, dist / R).normalize();
  const fwd = d.clone().sub(p).normalize();
  player.spawn(p, fwd);
  player.pitch = -0.12;
}

// ---------- événements du jeu ----------
const nagT = {};
function nag(key, text, cls, every) {
  const now = performance.now();
  if (nagT[key] && now - nagT[key] < (every || 4000)) return;
  nagT[key] = now; toast(text, cls);
}
function wireGameEvents() {
  G.on((type, d) => {
    switch (type) {
      case 'toast': toast(d.text, d.cls); break;
      case 'sfx': sfx(d); break;
      case 'tool': vm.setTool(d); break;
      case 'sold': sfx('sell'); toast('🪙 +' + fmt(d.earned) + ' cr (' + fmtG(d.grams) + ' vendus)', 'gold'); break;
      case 'stored': toast('📦 ' + fmtG(d.grams) + ' stockés ici. Reliez cette base au marché par un tube pour vendre.', ''); sfx('click'); break;
      case 'discover':
        sfx('discover');
        toast('📍 Découverte : ' + d.name, 'gold');
        if (d.sanctuary) dialog('voice', 'Tu es venu. Le Cœur attend que la pierre soit presque nue.');
        else dialog(d.id === 'beta' ? 'robot' : d.id === 'delta' ? 'lumen' : 'celeste', d.name + ' découverte ! ' + d.desc);
        break;
      case 'fragment':
        sfx('fragment');
        toast('💠 ' + d.def.title + ' (+5 % sur le prix de vente)', 'gold');
        dialog('voice', d.def.text);
        break;
      case 'mission-start': if (G.state.mission > 0 || G.state.stats.collected === 0) dialog(d.who, d.say); break;
      case 'mission-done': sfx('mission'); toast('🎯 Mission accomplie : ' + d.text + (d.reward ? ' · +' + fmt(d.reward) + ' cr' : ''), 'gold'); break;
      case 'permit': break;
    }
  });
  UI.deploy = (type, nodeId) => {
    const n = world.nodes[nodeId];
    const d = n.dir.clone();
    const off = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
    off.addScaledVector(d, -off.dot(d)).normalize();
    d.addScaledVector(off, 11 / R).normalize();
    G.deployRobot(type, nodeId, d);
  };
  UI.placeSilo = () => {
    const d = player.pos.clone().addScaledVector(player.fwd, 5).normalize();
    G.placeSilo(d);
  };
  UI.travel = id => {
    fade(true, 0.5);
    setTimeout(() => { spawnNear(id, 15); fade(false, 0.8); toast('🚇 Arrivée : ' + (world.nodes[id].def ? world.nodes[id].def.name : 'Silo'), 'good'); }, 600);
  };
  UI.toggleMap = on => {
    const want = on === undefined ? UI.mode !== 'map' : on;
    if (want) {
      const d = player.pos.clone().normalize();
      UI.mapRot.yaw = Math.atan2(d.x, d.z); UI.mapRot.pitch = Math.asin(d.y); UI.mapDist = 640;
      setMode('map'); closePanel();
    } else { setMode('walk'); setLabels([]); }
    camera.fov = G.state.settings.fov; camera.far = 30000; camera.updateProjectionMatrix();
    sfx('click');
  };
  UI.toggleScope = on => {
    const want = on === undefined ? UI.mode !== 'scope' : on;
    setMode(want ? 'scope' : 'walk');
    camera.fov = want ? 6 : G.state.settings.fov; camera.updateProjectionMatrix();
    if (!want) setLabels([]);
    if (want) toast('🔭 Télescope : regardez les planètes et la Terre', '');
  };
  UI.onFov = () => { if (UI.mode === 'walk') { camera.fov = G.state.settings.fov; camera.updateProjectionMatrix(); } };
  UI.onMapTap = (x, y) => fireCannon(x, y);
  UI.onActivateHeart = () => runEnding(false);
  UI.onPreviewEnding = () => runEnding(true);
  UI.newGame = async () => { await G.wipe(); location.reload(); };
}

// ---------- canon orbital ----------
let cannonCD = 0, satT = 0;
const beams = [];
function beamAt(dir, r) {
  const len = 900;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.6, len, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const base = dir.clone().multiplyScalar(R + moon.heightAt(dir.x, dir.y, dir.z));
  m.position.copy(base).addScaledVector(dir, len / 2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  scene.add(m);
  beams.push({ m, t: 0 });
  for (let i = 0; i < 4; i++) emitDust(base, dir, 25, 'plasma');
}
function orbitalShot(dir, mk2) {
  const r = mk2 ? 32 : 20;
  const removed = moon.brush(dir, r, 255, 1e12, G.canCleanFace);
  if (removed) { const g = moon.unitsToGrams(removed); G.state.stats.robotGrams += g; G.sell(g); }
  beamAt(dir, r);
  return removed;
}
const ray = new THREE.Raycaster();
function fireCannon(x, y) {
  const s = G.state;
  if (!s.specials.cannon) return;
  if (cannonCD > 0) { toast('🛰️ Canon en recharge…', ''); return; }
  ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1), camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  const b = o.dot(d), c = o.dot(o) - R * R, disc = b * b - c;
  if (disc < 0) return;
  const t = -b - Math.sqrt(disc);
  const hit = o.clone().addScaledVector(d, t).normalize();
  if (!G.canCleanFace(moon.faceOf(hit))) { toast('🧑‍💼 Secteur non autorisé pour le tir orbital', 'bad'); sfx('error'); return; }
  const removed = orbitalShot(hit, s.specials.cannon2);
  cannonCD = s.specials.cannon2 ? 1.2 : 2.5;
  sfx('laser');
  if (removed) toast('🛰️ +' + fmtG(moon.unitsToGrams(removed)) + ' vaporisés et vendus', 'gold');
}

// ---------- boucle ----------
let last = performance.now(), hudT = 0, slowT = 0, saveT = 0, texT = 0, cleanT = 0, collecting = false, ending = null;
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  clock += dt;
  const s = G.state;
  s.lunarTime += dt;
  s.stats.playTime += dt;
  pollKeys();
  const tool = G.tool();
  let cleaning = false;
  collecting = false;
  if (ending) updateEnding(dt);
  else if (UI.mode === 'map') updateMap(dt);
  else {
    const scope = UI.mode === 'scope';
    const frozen = !!UI.open;
    player.update(dt, input, { speed: G.walkSpeed() * (tool.speed || 1) * (scope ? 0.25 : 1), jumpV: G.jumpV(), jetMax: G.jetMax(), vehicle: !!tool.vehicle, hover: !!tool.hover, sens: s.settings.sens * (scope ? 0.08 : 1), frozen });
    s.stats.distance += player.walked;
    if (player.footstep) { player.footstep = false; addFootprint(scene, tmp.copy(player.pos).normalize(), player.fwd, player.footSide); }
    if (player.landed) { player.landed = false; sfx('land'); emitDust(player.pos, player.up, 10); }
    // nettoyage
    player.computeTarget(tool, G.radiusMul());
    cleaning = input.clean && !frozen && !scope;
    const allowed = player.hasTarget && G.canCleanFace(moon.faceOf(player.targetDir));
    const cap = G.bagCap();
    const full = !s.specials.teleport && s.bagLoad >= cap - 0.01;
    cleanT -= dt;
    if (cleaning && player.hasTarget && cleanT <= 0) {
      cleanT = 1 / tool.rate;
      if (!allowed) { nag('perm', '🧑‍💼 Zone non autorisée : il vous faut le permis de ce secteur (Bureau des Autorisations)', 'bad', 5000); sfx('error'); }
      else if (full) { nag('full', '🧺 Sac plein ! Videz-le dans la trémie d\'une base ou d\'un silo.', 'bad', 4000); }
      else {
        const budget = s.specials.teleport ? 1e12 : (cap - s.bagLoad) / 0.2;
        const removed = moon.brush(player.targetDir, tool.r * G.radiusMul(), tool.depth, budget, G.canCleanFace);
        if (removed) {
          const g = moon.unitsToGrams(removed);
          s.stats.collected += g;
          if (s.specials.teleport) G.sell(g); else s.bagLoad = Math.min(cap, s.bagLoad + g);
          collecting = true;
          const vac = tool.id.includes('vac') || tool.vehicle;
          emitDust(player.target, tmp.copy(player.targetDir), Math.min(14, 2 + Math.floor(removed / 40)), tool.id === 'plasma' ? 'plasma' : 'dust', vac ? tmp2.copy(camera.position).addScaledVector(player.up, -0.6) : null);
        }
      }
    }
    // réticule
    reticle.visible = player.hasTarget && !scope;
    if (reticle.visible) {
      const r = tool.r * G.radiusMul();
      reticle.position.copy(player.target).addScaledVector(player.targetDir, 0.06);
      reticle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), player.targetDir);
      reticle.scale.setScalar(Math.max(r, 0.25));
      reticle.material.color.set(!allowed ? 0xff5050 : full ? 0xffb020 : 0xffffff);
      reticle.material.opacity = cleaning ? 0.9 : 0.45;
    }
    // brosse avant du véhicule
    vehFx.visible = !!tool.vehicle && player.hasTarget && !scope;
    if (vehFx.visible) {
      const r = tool.r * G.radiusMul();
      const right = tmp2.crossVectors(player.fwd, player.targetDir).normalize();
      const m4 = new THREE.Matrix4().makeBasis(right, player.targetDir, tmp.crossVectors(right, player.targetDir));
      vehFx.quaternion.setFromRotationMatrix(m4);
      vehFx.position.copy(player.target).addScaledVector(player.targetDir, tool.hover ? 0.05 : 0.4);
      const ud = vehFx.userData;
      ud.roller.visible = !tool.hover; ud.plasmaDisc.visible = !!tool.hover;
      ud.roller.scale.set(1, r * 2, 1);
      ud.roller.rotation.y += dt * (cleaning ? 14 : 2);
      ud.plasmaDisc.scale.setScalar(r);
      ud.plasmaDisc.material.opacity = cleaning ? 0.45 + Math.sin(clock * 20) * 0.1 : 0.15;
    }
    updateProximity(dt);
  }
  // ciel et monde
  updateSky(s.lunarTime, player.pos, clock);
  G.playerPos = player.pos;
  updateWorld(dt, clock, G);
  moon.moonUniforms.uTime.value = clock;
  moon.moonUniforms.uDustMapView.value = UI.mode === 'map' && s.specials.dustmap ? 1 : 0;
  texT += dt;
  if (texT > (Q.level === 'high' ? 0.05 : 0.09)) { texT = 0; moon.flushTextures(); }
  // satellites automatiques
  if (s.specials.autosat) {
    satT -= dt;
    if (satT <= 0) {
      satT = 1.4;
      let best = null, bv = 30;
      for (let k = 0; k < 40; k++) {
        const d = tmp.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
        if (!G.canCleanFace(moon.faceOf(d))) continue;
        const v = moon.sampleDust(d); if (v > bv) { bv = v; best = d.clone(); }
      }
      if (best) orbitalShot(best, s.specials.cannon2);
    }
  }
  cannonCD = Math.max(0, cannonCD - dt);
  for (let i = beams.length - 1; i >= 0; i--) { const b = beams[i]; b.t += dt; b.m.material.opacity = Math.max(0, 0.9 - b.t * 1.5); if (b.t > 0.7) { scene.remove(b.m); b.m.geometry.dispose(); beams.splice(i, 1); } }

  // lampe frontale & obscurité
  const elev = sunElevation(player.up);
  const dark = THREE.MathUtils.clamp((0.12 - elev) / 0.2, 0, 1);
  lamp.intensity = UI.mode === 'walk' || UI.mode === 'scope' ? dark * 9 * G.lampMul() : 0;
  if (dark > 0.6 && UI.mode === 'walk' && !ending) s.stats.nightTime += dt;

  // lent : progression, missions, découvertes
  slowT += dt;
  if (slowT > 0.4) {
    slowT = 0;
    G.progress = moon.progress();
    if (!ending) G.checkMissions();
  }
  hudT += dt;
  if (hudT > 0.12 && !ending) { hudT = 0; refreshHUD(elev); }
  // viewmodel + audio
  const camQ = camera.quaternion.clone().invert();
  vm.update(dt, { moving: player.walked > 0.01 && player.grounded, cleaning, collecting, rate: tool.rate, sunCam: tmp.copy(sky.sunDir).applyQuaternion(camQ), dark, lampOn: dark > 0.3, steer: input.mx, bob: player.bob });
  updateAudio(dt, { cleaning, collecting, toolKind: tool.vehicle ? 'veh' : tool.id.includes('vac') ? 'vac' : tool.id.includes('brush') || tool.id === 'broom' ? 'brush' : 'spoon', breathRate: oxygenRatio() < 0.25 ? 2 : 4.2, night: dark > 0.5, vehicle: !!tool.vehicle && player.walked > 0.01, speed: player.walked / Math.max(dt, 0.001) });
  // rendu
  if (composer) composer.render(); else renderer.render(scene, camera);
  if (UI.mode === 'walk' && !ending) {
    renderer.autoClear = false; renderer.clearDepth();
    renderer.render(vm.scene, vm.camera);
    renderer.autoClear = true;
  }
  saveT += dt;
  if (saveT > 25 && !ending) { saveT = 0; save(); }
  requestAnimationFrame(frame);
}
const oxygenRatio = () => G.o2Max() > 1e8 ? 1 : G.state.oxygen / G.o2Max();

// oxygène, dépôts, découvertes, fragments, interaction
let faintT = 0;
function updateProximity(dt) {
  const s = G.state;
  const pDir = tmp.copy(player.pos).normalize();
  // nœud le plus proche
  let near = null, nd = 1e9;
  for (const id in world.nodes) {
    const n = world.nodes[id];
    const d = greatDist(pDir, n.dir);
    if (d < nd) { nd = d; near = n; }
    // découverte
    if (n.type === 'base' && !s.discovered[id] && d < 36) G.discover(id);
  }
  const usable = near && (near.type === 'silo' || s.discovered[near.id]);
  // oxygène
  const o2m = G.o2Max();
  if (usable && nd < 14) s.oxygen = Math.min(o2m, s.oxygen + dt * 60);
  else if (o2m < 1e8) s.oxygen -= dt;
  if (o2m < 1e8) {
    const r = s.oxygen / o2m;
    if (r < 0.25 && r > 0.1) nag('o2', '🫧 Oxygène faible ! Retournez à une base ou un silo.', 'bad', 9000);
    if (r <= 0.1 && r > 0) { nag('o2b', '🚨 OXYGÈNE CRITIQUE', 'bad', 4000); if (Math.random() < dt * 2) sfx('warn'); }
    if (s.oxygen <= 0 && !faintT) {
      faintT = 1; fade(true, 1.2);
      setTimeout(() => {
        const lost = s.bagLoad; s.bagLoad = 0; s.oxygen = o2m;
        spawnNear('alpha', 17); fade(false, 1.5); faintT = 0;
        dialog('celeste', 'Tu t\'es évanoui·e faute d\'oxygène ! Les secours t\'ont ramené·e à la Base Alpha. ' + (lost > 0 ? 'Ton sac (' + fmtG(lost) + ') est resté sur place.' : '') + ' Surveille la jauge 🫧 et améliore ton réservoir.');
      }, 1300);
    }
  }
  // dépôt automatique dans la trémie
  if (usable && nd < 5.5 && s.bagLoad > 0.5 && !s.specials.teleport) {
    const g = s.bagLoad; s.bagLoad = 0;
    G.depositAt(near.id, g, false);
    emitDust(near.pos.clone().addScaledVector(near.dir, 3), near.dir, 20);
  }
  // fragments
  for (const f of world.fragments) {
    if (f.found || !f.revealed) continue;
    if (greatDist(pDir, f.dir) < 2.6) { f.found = true; G.fragmentFound(f.i); }
  }
  // invite d'interaction
  if (usable && nd < 12) {
    const name = near.def ? near.def.name : 'Silo collecteur';
    setPrompt((near.def && near.def.sanctuary ? '✨ ' : near.type === 'silo' ? '🛢️ ' : '🏪 ') + name + ' — ouvrir', () => openNode(near.id));
  } else setPrompt(null);
}

// ---------- HUD ----------
const PHASES = ['Nouvelle Terre', 'Croissant de Terre', 'Premier quartier de Terre', 'Terre gibbeuse', 'Pleine Terre'];
function refreshHUD(elev) {
  const s = G.state;
  const up = player.up;
  // heure solaire locale
  const lonP = Math.atan2(up.z, up.x), lonS = Math.atan2(sky.sunDir.z, sky.sunDir.x);
  let hr = (12 + (lonP - lonS) / (Math.PI * 2) * 24) % 24; if (hr < 0) hr += 24;
  const day = Math.floor(s.lunarTime / LUNAR_DAY) + 1;
  const deg = Math.round(elev * 180 / Math.PI);
  const label = elev > 0.6 ? 'Plein jour' : elev > 0.05 ? (hr < 12 ? 'Matin' : 'Après-midi') : elev > -0.05 ? (hr < 12 ? 'Aube' : 'Crépuscule') : 'Nuit lunaire';
  const ep = sky.earthPhase || 0;
  const earthUp = up.dot(sky.earthDir) > 0;
  const clockHtml = `${elev > -0.05 ? '☀️' : '🌙'} <b>${String(Math.floor(hr)).padStart(2, '0')}:${String(Math.floor(hr % 1 * 60)).padStart(2, '0')}</b> ${label} · Jour lunaire ${day}${earthUp ? ` · 🌍 ${PHASES[Math.min(4, Math.floor(ep * 5))]}` : ' · 🌍 invisible (face cachée)'}<small>Soleil ${deg}° · 1 jour lunaire = 29,5 jours terrestres (accéléré)</small>`;
  const sec = G.sectorAt(up);
  const ok = !sec.permit || s.permits[sec.permit];
  const secHtml = `<span style="color:${sec.color}">◆</span> ${sec.name} ${ok ? '' : '· <b class="neg">🔒 permis requis</b>'}${player.alt > 3 ? ` · altitude ${Math.round(player.alt)} m` : ''}`;
  const m = MISSIONS[s.mission];
  let mp = 0;
  if (m) {
    const id = m.id;
    if (id.startsWith('m_pct') || id === 'm_glow' || id === 'm_pct98') { const target = { m_glow: 0.00005, m_pct1: 0.005, m_pct5: 0.03, m_pct25: 0.25, m_pct60: 0.6, m_pct98: FINAL_PCT }[id]; if (target) mp = Math.min(1, G.progress / target); }
    else if (id === 'm_first') mp = Math.min(1, s.stats.collected / 30);
    else if (id.startsWith('m_frag')) mp = G.fragCount() / (parseInt(id.slice(6), 10) || 1);
    else if (id.startsWith('m_robots')) mp = s.robots.length / (parseInt(id.slice(8), 10) || 1);
    else if (id === 'm_night') mp = Math.min(1, s.stats.nightTime / 60);
  }
  updateHUD({ clock: clockHtml, sector: secHtml, fuel: player.fuel, missionPct: mp, crossBad: player.hasTarget && !G.canCleanFace(moon.faceOf(player.targetDir)) });
  // boussole
  const north = tmp.set(0, 1, 0).addScaledVector(up, -up.y);
  if (north.lengthSq() < 1e-4) north.set(1, 0, 0).addScaledVector(up, -up.x);
  north.normalize();
  const bearingOf = v => { const t = tmp2.copy(v).addScaledVector(up, -v.dot(up)); return Math.atan2(t.clone().cross(north).dot(up), t.dot(north)); };
  const heading = bearingOf(player.fwd);
  const marks = [];
  for (const id in world.nodes) {
    const n = world.nodes[id];
    const disc = n.type === 'silo' || s.discovered[id];
    const dist = greatDist(up, n.dir);
    if (!disc && !s.specials.radar_base && dist > 160) continue;
    if (dist < 6) continue;
    const icon = n.type === 'silo' ? '🛢️' : !disc ? '❓' : n.def.sanctuary ? '✨' : '🏠';
    marks.push({ bearing: bearingOf(n.dir), icon, color: n.def ? n.def.color : '#7fd8ff', dist: dist > 999 ? (dist / 1000).toFixed(1) + 'km' : Math.round(dist) + 'm' });
  }
  if (s.specials.radar_frag) world.fragments.forEach(f => { if (!f.found) { const d = greatDist(up, f.dir); marks.push({ bearing: bearingOf(f.dir), icon: '💠', color: '#7fe8ff', dist: Math.round(d) + 'm' }); } });
  if (up.dot(sky.earthDir) > 0) marks.push({ bearing: bearingOf(sky.earthDir), icon: '🌍', color: '#8fc8ff', dist: '' });
  updateCompass(heading, marks);
  // étiquettes du télescope
  if (UI.mode === 'scope') {
    const list = [];
    const proj = (obj, name) => { obj.getWorldPosition(tmp); tmp.project(camera); if (tmp.z < 1 && Math.abs(tmp.x) < 1 && Math.abs(tmp.y) < 1) list.push({ x: (tmp.x + 1) / 2 * innerWidth, y: (1 - tmp.y) / 2 * innerHeight - 30, html: name }); };
    sky.planets.forEach(p => proj(p.mesh, p.name));
    proj(sky.earth, 'Terre');
    setLabels(list);
  }
}

// ---------- carte orbitale ----------
function updateMap(dt) {
  const r = UI.mapRot;
  camera.position.set(Math.cos(r.pitch) * Math.sin(r.yaw), Math.sin(r.pitch), Math.cos(r.pitch) * Math.cos(r.yaw)).multiplyScalar(UI.mapDist);
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  reticle.visible = false;
  const s = G.state;
  const list = [];
  const camDir = tmp2.copy(camera.position).normalize();
  const add = (dir, html, cls, lift) => {
    if (dir.dot(camDir) < 0.15) return;
    tmp.copy(dir).multiplyScalar(R + (lift || 6)).project(camera);
    list.push({ x: (tmp.x + 1) / 2 * innerWidth, y: (1 - tmp.y) / 2 * innerHeight, html, cls });
  };
  add(player.pos.clone().normalize(), '🧑‍🚀 Vous', 'me', 4);
  for (const id in world.nodes) {
    const n = world.nodes[id];
    const disc = n.type === 'silo' || s.discovered[id];
    if (!disc && !s.specials.radar_base) continue;
    add(n.dir, disc ? (n.def ? (n.def.sanctuary ? '✨ ' : '🏠 ') + n.def.name.split(' — ')[0] : '🛢️ Silo') + (G.connected[id] ? '' : ' ⚠️') : '❓ Base inconnue', disc ? '' : 'unk');
  }
  world.fragments.forEach(f => { if (!f.found && (f.revealed || s.specials.radar_frag)) add(f.dir, '💠', 'frag'); });
  setLabels(list);
  const robotsOn = s.robots.length;
  $('mapInfo').innerHTML = ` · ${(G.progress * 100).toFixed(3).replace('.', ',')} % nettoyé · ${robotsOn} robot(s)${s.specials.cannon ? ` · 🛰️ ${cannonCD > 0 ? 'recharge…' : 'Touchez la Lune pour tirer'}` : ''}`;
}

// ---------- fin ----------
const ENDING_TEXT = [
  [2, 'La Lune se souvient.'],
  [9, 'Chaque ligne d\'or s\'allume, de la face cachée jusqu\'à la Terre.'],
  [17, 'Sur Terre, huit milliards de personnes lèvent les yeux.'],
  [25, 'Pour la première fois depuis des millions d\'années, la Lune brille de sa propre lumière.'],
  [33, '« Merci d\'avoir pris soin de moi. »']
];
function runEnding(preview) {
  closePanel();
  if (document.pointerLockElement) document.exitPointerLock();
  setLabels([]);
  setMode('cine');
  document.body.classList.add('cine');
  ending = { t: 0, preview, shown: 0, save: { pos: camera.position.clone(), q: camera.quaternion.clone(), awaken: moon.moonUniforms.uAwaken.value, fov: camera.fov } };
  fade(true, 0.8);
  setTimeout(() => fade(false, 2), 900);
  playEnding();
  initAudio();
}
function updateEnding(dt) {
  const e = ending;
  e.t += dt;
  const t = e.t;
  const heart = new THREE.Vector3(...BASES.find(b => b.sanctuary).dir);
  const U = moon.moonUniforms;
  U.uAwaken.value = Math.max(0, (t - 1.5) * 0.27);
  if (world.heart) world.heart.scale.setScalar(1 + Math.min(3, t * 0.4));
  const earthDir = sky.earthDir;
  let pos, look = new THREE.Vector3(0, 0, 0);
  if (t < 7) {
    const k = THREE.MathUtils.smoothstep(t, 0, 7);
    const side = new THREE.Vector3().crossVectors(heart, new THREE.Vector3(0, 1, 0)).normalize();
    pos = heart.clone().multiplyScalar(R + 8 + k * 260).addScaledVector(side, 20 + k * 120);
    look = heart.clone().multiplyScalar(R * (1 - k));
  } else if (t < 20) {
    const k = THREE.MathUtils.smoothstep(t, 7, 20);
    const a = heart.clone(), b = earthDir.clone();
    const d = new THREE.Vector3();
    const dot = a.dot(b), om = Math.acos(Math.max(-1, Math.min(1, dot)));
    const tilt = new THREE.Vector3(0, 1, 0);
    d.copy(a).multiplyScalar(Math.sin((1 - k) * om)).addScaledVector(b, Math.sin(k * om)).divideScalar(Math.sin(om) || 1);
    d.addScaledVector(tilt, Math.sin(k * Math.PI) * 0.6).normalize();
    pos = d.multiplyScalar(R + 270 + k * 380);
  } else {
    // la Lune éveillée au premier plan, la Terre derrière elle
    const upv = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(earthDir, upv).normalize();
    const k = THREE.MathUtils.smoothstep(t, 20, 44);
    const ang = 0.55 - k * 0.5;
    const back = earthDir.clone().multiplyScalar(-(820 + k * 900)).applyAxisAngle(upv, ang);
    pos = back.addScaledVector(upv, 330 + k * 260).addScaledVector(side, 60);
    look = earthDir.clone().multiplyScalar(1500);
    sky.earthMat.uniforms.uCity.value = 1 + Math.min(1, (t - 20) / 8) * 3;
  }
  camera.position.copy(pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(look);
  if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); }
  if (bloom) bloom.strength = 0.55 + Math.min(1, t / 12) * 0.35;
  sky.galaxy.material.color.setScalar(1.25 + Math.min(1, t / 30) * 1.2);
  // textes
  const el = $('ending');
  while (e.shown < ENDING_TEXT.length && t >= ENDING_TEXT[e.shown][0]) {
    el.classList.remove('hidden');
    el.innerHTML = `<div class="etext">${ENDING_TEXT[e.shown][1]}</div>`;
    e.shown++;
  }
  if (t > 41 && !e.final) {
    e.final = true;
    const s = G.state, st = s.stats;
    el.innerHTML = `<div class="efinal"><div class="etitle">FIN</div><div class="esub">Poussière de Lune</div>
      <div class="estats"><div>⏱️ ${Math.floor(st.playTime / 3600)} h ${String(Math.floor(st.playTime / 60) % 60).padStart(2, '0')}</div><div>🧹 ${fmtG(st.collected + st.robotGrams)} de poussière</div><div>🤖 ${s.robots.length} robots</div><div>👣 ${(st.distance / 1000).toFixed(1).replace('.', ',')} km parcourus</div><div>💠 ${G.fragCount()} / 12 fragments</div></div>
      <div class="ecred">Merci d'avoir joué. Et merci à la cuillère à café, sans qui rien n'aurait commencé.</div>
      <div class="btnrow center"><button class="btn pri" id="eCont">${e.preview ? '↩️ Revenir à ma partie' : '🌕 Continuer à explorer la Lune éveillée'}</button>${e.preview ? '' : '<button class="btn" id="eNew">✨ Nouvelle partie</button>'}</div></div>`;
    $('eCont').onclick = endEnding;
    if ($('eNew')) $('eNew').onclick = () => UI.newGame();
  }
}
function endEnding() {
  const e = ending;
  const s = G.state;
  $('ending').classList.add('hidden');
  document.body.classList.remove('cine');
  if (e.preview) {
    moon.moonUniforms.uAwaken.value = e.save.awaken;
    if (world.heart) world.heart.scale.setScalar(1);
    sky.earthMat.uniforms.uCity.value = 1;
  } else {
    s.ended = true;
    moon.moonUniforms.uAwaken.value = 4;
    G.checkMissions();
    save();
  }
  sky.galaxy.material.color.setScalar(1.25);
  if (bloom) bloom.strength = 0.55;
  camera.fov = s.settings.fov; camera.updateProjectionMatrix();
  ending = null;
  setMode('walk');
  player.updateCamera({ vehicle: !!G.tool().vehicle, hover: !!G.tool().hover });
}

// exposé pour les tests
window.__moon = { G, moon, world, get player() { return player; }, sky, UI, input, runEnding, get camera() { return camera; } };

boot().catch(err => {
  console.error(err);
  loadEl.querySelector('.lt').textContent = 'Erreur de chargement : ' + err.message;
});
