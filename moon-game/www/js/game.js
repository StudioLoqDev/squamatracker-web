// =========================================================
//  État du jeu, économie, réseau, missions, sauvegarde
// =========================================================
import * as THREE from 'three';
import { TOOLS, BAGS, PERMITS, BASES, GEAR, REFINE, ROBOTS, ROBOT_UPGRADES, SPECIALS, SECTORS, SECTOR_OF_FACE, MISSIONS, FRAGMENTS, R, FINAL_PCT, fmt } from './config.js';
import * as moon from './moon.js';
import { world, addNode, addTube, spawnRobot, greatDist } from './world.js';
import { sunElevation } from './sky.js';

export const G = { state: null, scene: null, connected: {}, listeners: [], progress: 0 };
const emit = (type, data) => G.listeners.forEach(f => f(type, data));
G.on = f => G.listeners.push(f);
G.emit = emit;

export function newState() {
  return {
    v: 1, money: 0, toolMax: 0, tool: 0, bag: 0, refine: 0,
    gear: { o2: 0, speed: 0, jump: 0, jet: 0, lamp: 0 },
    permits: {}, specials: {}, discovered: { alpha: true },
    nodes: [{ id: 'alpha', type: 'base', dir: BASES[0].dir, stored: 0 }],
    tubes: [], robots: [], robotStock: { robot: 0, drone: 0 }, robotBought: { robot: 0, drone: 0 },
    siloStock: 0, siloCount: 0, fragments: FRAGMENTS.map(() => false),
    mission: 0, missionShown: -1, lunarTime: 0, player: null,
    bagLoad: 0, oxygen: 180, ended: false, initSums: null,
    stats: { collected: 0, sold: 0, robotGrams: 0, distance: 0, nightTime: 0, playTime: 0, earned: 0 },
    settings: { sound: true, music: true, sens: 1, invert: false, quality: 'auto', hop: true, fov: 72 }
  };
}

// ---------- caractéristiques ----------
G.tool = () => TOOLS[G.state.tool];
G.radiusMul = () => (G.state.specials.magnet ? 1.25 : 1);
G.bagCap = () => BAGS[G.state.bag].cap;
G.price = () => {
  const s = G.state;
  return REFINE.base * Math.pow(REFINE.mult, s.refine) * (1 + 0.05 * G.fragCount()) * (s.specials.price_boost ? 1.5 : 1);
};
G.fragCount = () => G.state.fragments.filter(Boolean).length;
const trackVal = (track, def) => { const lv = G.state.gear[track]; if (!lv) return def; return GEAR.filter(g => g.track === track)[lv - 1].value; };
G.o2Max = () => trackVal('o2', 180);
G.walkSpeed = () => trackVal('speed', 3);
G.jumpV = () => trackVal('jump', 2.6);
G.jetMax = () => trackVal('jet', 0);
G.lampMul = () => (G.state.gear.lamp ? 2 : 1);
G.canCleanFace = f => { const sec = SECTORS[SECTOR_OF_FACE[f]]; return !sec.permit || !!G.state.permits[sec.permit]; };
G.sectorAt = dir => SECTORS[SECTOR_OF_FACE[moon.faceOf(dir)]];
G.isNight = up => sunElevation(up) < -0.03;
G.radarFrag = () => !!G.state.specials.radar_frag;
G.nodeRec = id => G.state.nodes.find(n => n.id === id);

// ---------- réseau de tubes ----------
G.computeNetwork = function () {
  const s = G.state, adj = {};
  s.tubes.forEach(([a, b]) => { (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); });
  const seen = { alpha: true }, q = ['alpha'], parent = {};
  while (q.length) { const c = q.shift(); (adj[c] || []).forEach(n => { if (!seen[n]) { seen[n] = true; parent[n] = c; q.push(n); } }); }
  G.connected = seen;
  // sens d'écoulement des capsules : vers Alpha
  world.tubes.forEach(t => { t.dirSign = parent[t.a] === t.b ? 1 : parent[t.b] === t.a ? -1 : 1; });
  // vendre ce qui était stocké dans les bases nouvellement reliées
  let flushed = 0;
  s.nodes.forEach(n => { if (seen[n.id] && n.stored > 0) { flushed += n.stored; n.stored = 0; } });
  if (flushed > 0) { const e = G.sell(flushed); emit('toast', { text: '🧪 Réseau relié : ' + fmt(e) + ' cr de poussière stockée vendue !', cls: 'gold' }); }
};
G.sell = function (grams) {
  const e = grams * G.price();
  G.state.money += e; G.state.stats.sold += grams; G.state.stats.earned += e;
  return e;
};
G.depositAt = function (id, grams, byRobot) {
  if (grams <= 0) return 0;
  if (byRobot) G.state.stats.robotGrams += grams;
  if (G.connected[id]) { const e = G.sell(grams); if (!byRobot) emit('sold', { grams, earned: e, id }); else G.robotIncome = (G.robotIncome || 0) + e; return e; }
  const n = G.nodeRec(id); if (n) n.stored += grams;
  if (!byRobot) emit('stored', { grams, id });
  return 0;
};
G.onRobotClean = () => {};

// ---------- achats ----------
function pay(price) {
  if (G.state.money < price) { emit('toast', { text: '💸 Pas assez de crédits', cls: 'bad' }); emit('sfx', 'error'); return false; }
  G.state.money -= price; emit('sfx', 'buy'); return true;
}
function needPermit(p) {
  if (p && !G.state.permits[p]) { emit('toast', { text: '🧑‍💼 Il vous faut : ' + PERMITS[p].name, cls: 'bad' }); emit('sfx', 'error'); return false; }
  return true;
}
G.buyTool = function (i) {
  const t = TOOLS[i], s = G.state;
  if (i !== s.toolMax + 1) return;
  if (!needPermit(t.permit) || !pay(t.price)) return;
  s.toolMax = i; s.tool = i;
  emit('tool', t); emit('toast', { text: t.icon + ' ' + t.name + ' acquis(e) !', cls: 'gold' });
};
G.equipTool = function (i) { if (i <= G.state.toolMax) { G.state.tool = i; emit('tool', TOOLS[i]); } };
G.buyBag = function (i) {
  const s = G.state; if (i !== s.bag + 1) return;
  if (!pay(BAGS[i].price)) return;
  s.bag = i; emit('toast', { text: BAGS[i].icon + ' ' + BAGS[i].name + ' : ' + (BAGS[i].cap >= 1000 ? BAGS[i].cap / 1000 + ' kg' : BAGS[i].cap + ' g'), cls: 'gold' });
};
G.buyGear = function (item) {
  const s = G.state;
  if (item.track === 'item') { if (!pay(item.price)) return; s.siloStock++; emit('toast', { text: '🛢️ Silo ajouté à votre inventaire. Posez-le depuis le menu 🎒.', cls: 'gold' }); return; }
  const list = GEAR.filter(g => g.track === item.track);
  if (list.indexOf(item) !== s.gear[item.track]) return;
  if (!needPermit(item.permit) || !pay(item.price)) return;
  s.gear[item.track]++;
  if (item.track === 'o2') s.oxygen = G.o2Max();
  emit('toast', { text: item.icon + ' ' + item.name + ' équipé(e) !', cls: 'gold' });
};
G.refinePrice = () => REFINE.prices[G.state.refine];
G.buyRefine = function () {
  const p = G.refinePrice(); if (p == null) return;
  if (!pay(p)) return; G.state.refine++;
  emit('toast', { text: '⚗️ Raffinage niveau ' + G.state.refine + ' : ' + G.price().toFixed(2).replace('.', ',') + ' cr/g', cls: 'gold' });
};
G.buyPermit = function (id) {
  if (G.state.permits[id]) return;
  if (!pay(PERMITS[id].price)) return;
  G.state.permits[id] = true;
  emit('toast', { text: '📝 Formulaire ' + PERMITS[id].form + ' tamponné : ' + PERMITS[id].name, cls: 'gold' });
  emit('permit', id);
};
G.robotPrice = type => Math.round(ROBOTS[type].price * Math.pow(ROBOTS[type].growth, G.state.robotBought[type]));
G.buyRobot = function (type) {
  const spec = ROBOTS[type];
  if (!needPermit(spec.permit)) return;
  const p = G.robotPrice(type);
  if (!pay(p)) return;
  G.state.robotBought[type]++; G.state.robotStock[type]++;
  emit('toast', { text: spec.icon + ' ' + spec.name + ' en stock. Déployez-le près d\'une base ou d\'un silo.', cls: 'gold' });
};
G.buyUpgrade = function (u) {
  if (G.state.specials[u.id]) return;
  if (!needPermit(u.permit) || !pay(u.price)) return;
  G.state.specials[u.id] = true;
  emit('toast', { text: u.icon + ' ' + u.name + ' !', cls: 'gold' });
};

// ---------- construction ----------
G.addNodeRecord = function (rec) {
  G.state.nodes.push(rec);
  addNode(rec, G.scene);
};
G.discover = function (id) {
  const s = G.state; if (s.discovered[id]) return;
  s.discovered[id] = true;
  const def = BASES.find(b => b.id === id);
  if (!G.nodeRec(id)) G.state.nodes.push({ id, type: 'base', dir: def.dir, stored: 0 });
  emit('discover', def);
};
G.tubeCost = (a, b) => Math.round(greatDist(world.nodes[a].dir, world.nodes[b].dir) * 15);
G.buildTube = function (a, b) {
  const s = G.state;
  if (!needPermit('lic_tube')) return false;
  if (s.tubes.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) return false;
  const len = greatDist(world.nodes[a].dir, world.nodes[b].dir);
  if (len > 520) { emit('toast', { text: 'Trop loin : 520 m maximum par tube', cls: 'bad' }); return false; }
  if (!pay(G.tubeCost(a, b))) return false;
  s.tubes.push([a, b]);
  addTube(a, b, G.scene);
  G.computeNetwork();
  emit('toast', { text: '🧪 Tube construit : ' + Math.round(len) + ' m de tapis roulant', cls: 'gold' });
  return true;
};
G.placeSilo = function (dir) {
  const s = G.state;
  if (s.siloStock <= 0) return false;
  if (Object.values(world.nodes).some(n => greatDist(n.dir, dir) < 14)) { emit('toast', { text: 'Trop près d\'une autre base', cls: 'bad' }); return false; }
  s.siloStock--; s.siloCount++;
  const rec = { id: 'silo' + Date.now().toString(36), type: 'silo', dir: [dir.x, dir.y, dir.z], stored: 0, yaw: Math.random() * 6 };
  G.addNodeRecord(rec);
  G.computeNetwork();
  emit('toast', { text: '🛢️ Silo posé. Reliez-le par un tube pour vendre automatiquement.', cls: 'gold' });
  emit('sfx', 'buy');
  return true;
};
G.deployRobot = function (type, nodeId, dir) {
  const s = G.state;
  if (s.robotStock[type] <= 0) return false;
  s.robotStock[type]--;
  const rec = { type, home: nodeId, dir: [dir.x, dir.y, dir.z] };
  s.robots.push(rec);
  spawnRobot(rec, G.scene);
  emit('toast', { text: ROBOTS[type].icon + ' ' + ROBOTS[type].name + ' au travail !', cls: 'good' });
  emit('sfx', 'buy');
  return true;
};
G.fragmentFound = function (i) {
  const s = G.state; if (s.fragments[i]) return;
  s.fragments[i] = true;
  emit('fragment', { i, def: FRAGMENTS[i] });
};

// ---------- missions ----------
G.missionCtx = function () {
  const s = G.state;
  return { stats: s.stats, tool: s.toolMax, bag: s.bag, refine: s.refine, progress: G.progress, fragCount: G.fragCount(), permits: s.permits, discovered: s.discovered,
    connected: G.connected, robotsDeployed: s.robots.length, siloCount: s.siloCount, gear: s.gear, specials: s.specials, ended: s.ended };
};
G.checkMissions = function () {
  const s = G.state;
  const m = MISSIONS[s.mission];
  if (!m) return;
  if (s.missionShown !== s.mission) { s.missionShown = s.mission; emit('mission-start', m); }
  let ok = false; try { ok = m.check(G.missionCtx()); } catch (e) { ok = false; }
  if (ok) {
    s.mission++;
    if (m.reward) s.money += m.reward;
    emit('mission-done', m);
  }
};
G.canActivateHeart = () => G.progress >= FINAL_PCT && MISSIONS[G.state.mission] && MISSIONS[G.state.mission].id === 'm_heart';

// ---------- sauvegarde (localStorage + IndexedDB pour la poussière) ----------
const KEY = 'poussiere_de_lune_v1';
function idb() {
  return new Promise((res, rej) => {
    try {
      const r = indexedDB.open('poussiere-de-lune', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
}
async function idbGet(k) { const db = await idb(); return new Promise((res) => { const tx = db.transaction('kv', 'readonly'); const q = tx.objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); }
async function idbSet(k, v) { const db = await idb(); return new Promise((res) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(true); tx.onerror = () => res(false); }); }
async function idbDel(k) { try { const db = await idb(); const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(k); } catch (e) { /* */ } }

G.saveGame = async function (player) {
  const s = G.state;
  if (G.wiped) return;
  if (player) s.player = { pos: [player.pos.x, player.pos.y, player.pos.z], fwd: [player.fwd.x, player.fwd.y, player.fwd.z] };
  s.initSums = Array.from(moon.faceInit);
  s.robots.forEach((r, i) => { const w = world.robots[i]; if (w) r.dir = [w.dir.x, w.dir.y, w.dir.z]; });
  const json = JSON.stringify(s);
  // la poussière d'abord : si l'écriture est interrompue, l'état reste cohérent avec l'ancienne carte
  try { await idbSet('dust', moon.dust.map(a => a.slice())); } catch (e) { return; }
  try { localStorage.setItem(KEY, json); } catch (e) { /* */ }
};
G.loadGame = async function () {
  let s = null, faces = null;
  try { const raw = localStorage.getItem(KEY); if (raw) s = JSON.parse(raw); } catch (e) { s = null; }
  if (s && s.v === 1) {
    try { faces = await idbGet('dust'); } catch (e) { faces = null; }
    if (!faces) s = null;
  } else s = null;
  const base = newState();
  if (s) { s = Object.assign(base, s); s.settings = Object.assign(newState().settings, s.settings); s.stats = Object.assign(newState().stats, s.stats); s.gear = Object.assign(newState().gear, s.gear); }
  return { state: s || base, faces: s ? faces : null };
};
G.wipe = async function () { G.wiped = true; try { localStorage.removeItem(KEY); } catch (e) { /* */ } await idbDel('dust'); };

export { R };
