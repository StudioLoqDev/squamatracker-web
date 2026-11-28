'use strict';
/* =========================================================
   CITÉ VIVANTE — Moteur de simulation
   ========================================================= */
(function () {
  const N = CV.N;
  const T_GRASS = 0, T_WATER = 1, T_SAND = 2, T_FOREST = 3;
  CV.T = { GRASS: T_GRASS, WATER: T_WATER, SAND: T_SAND, FOREST: T_FOREST };

  // ---------- utilitaires ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  CV.rng = mulberry32;
  CV.hash = function (x, y, s) {
    let h = (x * 374761393 + y * 668265263 + (s || 0) * 982451653) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  CV.clamp = clamp;
  const idx = (x, y) => y * N + x;
  CV.idx = idx;
  const inMap = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  CV.inMap = inMap;

  function valueNoise(seed) {
    return function (x, y) {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const s = t => t * t * (3 - 2 * t);
      const a = CV.hash(xi, yi, seed), b = CV.hash(xi + 1, yi, seed);
      const c = CV.hash(xi, yi + 1, seed), d = CV.hash(xi + 1, yi + 1, seed);
      const u = s(xf), v = s(yf);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  }

  // ---------- nouvelle partie ----------
  CV.newGame = function (seed) {
    seed = seed || (Math.random() * 1e9) | 0;
    const rnd = mulberry32(seed);
    const n1 = valueNoise(seed), n2 = valueNoise(seed + 77);
    const terrain = new Array(N * N).fill(T_GRASS);
    const trees = new Array(N * N).fill(0);

    // Rivière qui serpente sur le côté ouest
    const rx0 = 6 + rnd() * 4, amp = 3 + rnd() * 2, ph = rnd() * 6;
    for (let y = 0; y < N; y++) {
      const cx = rx0 + Math.sin(y * 0.18 + ph) * amp + Math.sin(y * 0.07) * 2;
      const w = 1.6 + n1(y * 0.2, 3) * 1.2;
      for (let x = 0; x < N; x++) if (Math.abs(x - cx) < w) terrain[idx(x, y)] = T_WATER;
    }
    // Lac dans la zone de départ (pour pompes / déversoirs)
    const lx = 19 + rnd() * 2, ly = 26 + rnd() * 3;
    // Lac lointain
    const l2x = 36 + rnd() * 6, l2y = 8 + rnd() * 6;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const d1 = Math.hypot(x - lx, (y - ly) * 1.2) + (n2(x * 0.4, y * 0.4) - 0.5) * 2.2;
      const d2 = Math.hypot(x - l2x, y - l2y) + (n2(x * 0.3 + 9, y * 0.3) - 0.5) * 3;
      if (d1 < 2.8 || d2 < 4.5) terrain[idx(x, y)] = T_WATER;
    }
    // Sable près de l'eau, forêts ailleurs
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = idx(x, y);
      if (terrain[i] === T_WATER) continue;
      let nearW = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (inMap(x + dx, y + dy) && terrain[idx(x + dx, y + dy)] === T_WATER) nearW = true;
      }
      if (nearW && n1(x * 0.5, y * 0.5) > 0.45) { terrain[i] = T_SAND; continue; }
      const f = n1(x * 0.13 + 40, y * 0.13 + 40) * 0.7 + n2(x * 0.35, y * 0.35) * 0.3;
      const center = Math.hypot(x - 24, y - 24) < 7; // dégagé au centre
      if (f > 0.58 && !center) { terrain[i] = T_FOREST; trees[i] = 1 + Math.floor(rnd() * 3); }
      else if (rnd() < 0.035 && !center) trees[i] = 1;
    }

    const CH = N / CV.CHUNK;
    const chunks = new Array(CH * CH).fill(0);
    [[2, 2], [3, 2], [2, 3], [3, 3]].forEach(([cx, cy]) => chunks[cy * CH + cx] = 1);

    const S = {
      v: 1, seed, name: 'Cité Vivante',
      money: 30000, gems: 50,
      day: 0,
      taxes: { r: 9, c: 9, i: 9 },
      terrain, trees,
      zone: new Array(N * N).fill(0),
      road: new Array(N * N).fill(0),
      bmap: new Array(N * N).fill(0),
      buildings: {}, nextId: 1,
      chunks, chunksBought: 0,
      unlocked: {}, purchases: {}, flags: {},
      crews: 2, doubleDays: 0, vipUntil: 0,
      missionsDone: {}, missionsClaimed: {}, milestone: 0,
      history: [], loan: null, positiveStreak: 0, lastNet: 0,
      lastSave: Date.now(), lastDaily: '', dailyStreak: 0,
      tutorialDone: false, pollutionClean: 0,
      settings: { sound: true, daynight: true, haptics: true }
    };
    CV.attach(S);
    return S;
  };

  // Reconstruit les structures non sauvegardées
  CV.attach = function (S) {
    S._dirty = true;
    S._cov = null;
    S.st = emptyStats();
    S.feed = S.feed || [];
    CV.recompute(S);
  };

  function emptyStats() {
    return {
      pop: 0, jobs: 0, workers: 0, employed: 0, unemployment: 0, happiness: 50,
      supply: { power: 0, water: 0, sewage: 0, garbage: 0 },
      demand: { power: 0, water: 0, sewage: 0, garbage: 0 },
      rci: { r: 100, c: 20, i: 30 },
      income: { r: 0, c: 0, i: 0, other: 0, tourism: 0 }, expenses: { roads: 0, buildings: 0, loan: 0 },
      count: {}, level3: 0, cleanPower: 0, tourism: 0, net: 0
    };
  }

  // ---------- chunks / terrain ----------
  CV.chunkOf = (x, y) => Math.floor(y / CV.CHUNK) * (N / CV.CHUNK) + Math.floor(x / CV.CHUNK);
  CV.isUnlocked = (S, x, y) => S.chunks[CV.chunkOf(x, y)] === 1;
  CV.chunkPrice = S => ({ money: Math.round(5000 * Math.pow(1.55, S.chunksBought) / 100) * 100, gems: 40 + 15 * S.chunksBought });
  CV.canBuyChunk = function (S, c) {
    const CH = N / CV.CHUNK;
    if (S.chunks[c]) return false;
    const cx = c % CH, cy = Math.floor(c / CH);
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const nx = cx + dx, ny = cy + dy;
      return nx >= 0 && ny >= 0 && nx < CH && ny < CH && S.chunks[ny * CH + nx];
    });
  };
  CV.buyChunk = function (S, c, withGems) {
    if (!CV.canBuyChunk(S, c)) return 'Cette parcelle doit toucher votre territoire.';
    const p = CV.chunkPrice(S);
    if (withGems) { if (S.gems < p.gems) return 'Pas assez de diamants.'; S.gems -= p.gems; }
    else { if (S.money < p.money) return 'Pas assez d\'argent.'; S.money -= p.money; }
    S.chunks[c] = 1; S.chunksBought++;
    S._dirty = true;
    return null;
  };

  // ---------- disponibilité des bâtiments ----------
  CV.isAvailable = function (S, key) {
    const d = CV.BUILDINGS[key];
    if (d.iap) return !!S.unlocked[key];
    return !d.unlock || S.st.pop >= d.unlock || (S.maxPop || 0) >= d.unlock;
  };

  // ---------- placement ----------
  function adjacentToWater(S, x, y, w, h) {
    for (let i = x - 1; i <= x + w; i++) for (let j = y - 1; j <= y + h; j++) {
      if (i >= x && i < x + w && j >= y && j < y + h) continue;
      if (inMap(i, j) && S.terrain[idx(i, j)] === T_WATER) return true;
    }
    return false;
  }

  CV.canPlace = function (S, key, x, y) {
    const d = CV.BUILDINGS[key];
    const [w, h] = d.size;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (!inMap(i, j)) return 'Hors de la carte';
      if (!CV.isUnlocked(S, i, j)) return 'Terrain non acheté';
      const k = idx(i, j);
      if (S.terrain[k] === T_WATER) return 'Impossible sur l\'eau';
      if (S.bmap[k]) return 'Emplacement occupé';
      if (S.road[k]) return 'Il y a une route ici';
    }
    if (d.needsWater && !adjacentToWater(S, x, y, w, h)) return 'Doit toucher l\'eau';
    return null;
  };

  CV.buildCost = function (S, key, x, y) {
    const d = CV.BUILDINGS[key];
    if (key === 'road' && S.terrain[idx(x, y)] === T_WATER) return d.cost * 5; // pont
    return d.cost;
  };

  function clearTrees(S, x, y, w, h) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const k = idx(i, j);
      S.trees[k] = 0;
      if (S.terrain[k] === T_FOREST) S.terrain[k] = T_GRASS;
    }
  }

  CV.placeRoad = function (S, x, y) {
    if (!inMap(x, y) || !CV.isUnlocked(S, x, y)) return 'Terrain non acheté';
    const k = idx(x, y);
    if (S.road[k]) return 'skip';
    if (S.bmap[k]) return 'Emplacement occupé';
    const cost = CV.buildCost(S, 'road', x, y);
    if (S.money < cost) return 'Pas assez d\'argent';
    S.money -= cost;
    S.road[k] = 1; S.zone[k] = 0;
    clearTrees(S, x, y, 1, 1);
    S._dirty = true;
    return null;
  };

  CV.setZone = function (S, x, y, z) {
    if (!inMap(x, y) || !CV.isUnlocked(S, x, y)) return 'Terrain non acheté';
    const k = idx(x, y);
    if (S.terrain[k] === T_WATER || S.road[k]) return 'skip';
    if (S.bmap[k]) {
      const b = S.buildings[S.bmap[k]];
      if (!b || b.t !== 'Z') return 'skip';
      if (z === b.z) return 'skip';
      if (z === 0) return 'skip';
      return 'skip';
    }
    if (S.zone[k] === z) return 'skip';
    const cost = z ? CV.BUILDINGS.zoneR.cost : 0;
    if (S.money < cost) return 'Pas assez d\'argent';
    S.money -= cost;
    S.zone[k] = z;
    if (z) clearTrees(S, x, y, 1, 1);
    S._dirty = true;
    return null;
  };

  CV.placeBuilding = function (S, key, x, y) {
    const d = CV.BUILDINGS[key];
    const err = CV.canPlace(S, key, x, y);
    if (err) return err;
    if (!CV.isAvailable(S, key)) return 'Bâtiment verrouillé';
    if (S.money < d.cost) return 'Pas assez d\'argent';
    S.money -= d.cost;
    const [w, h] = d.size;
    const id = S.nextId++;
    const b = { id, t: key, x, y, w, h, lvl: 1, prog: S.flags.instant ? 0 : (d.build || 2), seed: (Math.random() * 1e6) | 0 };
    S.buildings[id] = b;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const k = idx(i, j); S.bmap[k] = id; S.zone[k] = 0;
    }
    clearTrees(S, x, y, w, h);
    S._dirty = true;
    return null;
  };

  CV.bulldoze = function (S, x, y) {
    if (!inMap(x, y)) return 'skip';
    const k = idx(x, y);
    if (S.bmap[k]) {
      const b = S.buildings[S.bmap[k]];
      removeBuilding(S, b);
      S.money -= 5;
      return null;
    }
    if (S.road[k]) { S.road[k] = 0; S.money -= 1; S._dirty = true; return null; }
    if (S.trees[k]) {
      if (!CV.isUnlocked(S, x, y)) return 'skip';
      S.trees[k] = 0; if (S.terrain[k] === T_FOREST) S.terrain[k] = T_GRASS; S.money -= 5; S._dirty = true; return null;
    }
    if (S.zone[k]) { S.zone[k] = 0; S._dirty = true; return null; }
    return 'skip';
  };

  function removeBuilding(S, b) {
    for (let j = b.y; j < b.y + b.h; j++) for (let i = b.x; i < b.x + b.w; i++) {
      const k = idx(i, j);
      S.bmap[k] = 0;
      if (b.t === 'Z') S.zone[k] = b.z; // la zone reste
    }
    delete S.buildings[b.id];
    S._dirty = true;
  }
  CV.removeBuilding = removeBuilding;

  CV.instantFinish = function (S, b) {
    const cost = CV.finishCost(b);
    if (S.gems < cost) return 'Pas assez de diamants';
    S.gems -= cost; b.prog = 0; b.queued = false;
    S._dirty = true;
    return null;
  };
  CV.finishCost = b => Math.max(1, Math.ceil(b.prog * 2));

  // ---------- besoins d'un bâtiment ----------
  CV.needs = function (b) {
    if (b.t === 'Z') {
      const zs = CV.ZONE_STATS[b.z];
      return { power: zs.power[b.lvl], water: zs.water[b.lvl], sewage: zs.water[b.lvl], garbage: zs.garbage[b.lvl] };
    }
    const d = CV.BUILDINGS[b.t];
    return {
      power: d.power < 0 ? -d.power : 0,
      water: d.water < 0 ? -d.water : 0,
      sewage: d.water < 0 ? -d.water : 0,
      garbage: 0
    };
  };
  CV.produces = function (b) {
    if (b.t === 'Z' || b.prog > 0 || b.fire) return { power: 0, water: 0, sewage: 0, garbage: 0 };
    const d = CV.BUILDINGS[b.t];
    return { power: d.power > 0 ? d.power : 0, water: d.water > 0 ? d.water : 0, sewage: d.sewage || 0, garbage: d.garbage || 0 };
  };

  // ---------- réseaux ----------
  function computeNetworks(S) {
    const comp = new Int32Array(N * N).fill(-1);
    let nc = 0;
    const q = new Int32Array(N * N);
    for (let k = 0; k < N * N; k++) {
      if (!S.road[k] || comp[k] >= 0) continue;
      let h = 0, t = 0; q[t++] = k; comp[k] = nc;
      while (h < t) {
        const c = q[h++], x = c % N, y = (c / N) | 0;
        const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
        for (const [nx, ny] of nb) {
          if (!inMap(nx, ny)) continue;
          const nk = idx(nx, ny);
          if (S.road[nk] && comp[nk] < 0) { comp[nk] = nc; q[t++] = nk; }
        }
      }
      nc++;
    }
    // Accès : distance à la route la plus proche (≤ 3)
    const dist = new Int8Array(N * N).fill(99);
    const tcomp = new Int32Array(N * N).fill(-1);
    let h = 0, t = 0;
    for (let k = 0; k < N * N; k++) if (S.road[k]) { dist[k] = 0; tcomp[k] = comp[k]; q[t++] = k; }
    while (h < t) {
      const c = q[h++], x = c % N, y = (c / N) | 0;
      if (dist[c] >= 3) continue;
      const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
      for (const [nx, ny] of nb) {
        if (!inMap(nx, ny)) continue;
        const nk = idx(nx, ny);
        if (dist[nk] <= dist[c] + 1) continue;
        if (S.terrain[nk] === T_WATER) continue;
        dist[nk] = dist[c] + 1; tcomp[nk] = tcomp[c]; q[t++] = nk;
      }
    }
    S._net = { comp, nc, dist, tcomp };
    // Zones listées pour la croissance
    const zt = [];
    for (let k = 0; k < N * N; k++) if (S.zone[k] && !S.bmap[k]) zt.push(k);
    S._zoneTiles = zt;
    S._dirty = false;
    S._roadVer = (S._roadVer || 0) + 1;
  }

  function buildingComp(S, b) {
    let best = 99, c = -1;
    for (let j = b.y; j < b.y + b.h; j++) for (let i = b.x; i < b.x + b.w; i++) {
      const k = idx(i, j);
      if (S._net.dist[k] < best) { best = S._net.dist[k]; c = S._net.tcomp[k]; }
    }
    return best <= 3 ? c : -1;
  }

  // Distribue électricité / eau / égouts / déchets
  function allocate(S) {
    const net = S._net;
    const sup = {};
    const list = Object.values(S.buildings).sort((a, b) => a.id - b.id);
    const tot = { power: 0, water: 0, sewage: 0, garbage: 0 };
    const dem = { power: 0, water: 0, sewage: 0, garbage: 0 };
    let clean = 0;
    for (const b of list) {
      b.comp = buildingComp(S, b);
      const p = CV.produces(b);
      if (b.comp < 0) continue;
      const s = sup[b.comp] || (sup[b.comp] = { power: 0, water: 0, sewage: 0, garbage: 0 });
      for (const r in p) { s[r] += p[r]; tot[r] += p[r]; }
      if (p.power && b.t !== 'coal' && b.t !== 'incinerator') clean += p.power;
    }
    S._supTotal = sup;
    const left = {};
    for (const c in sup) left[c] = Object.assign({}, sup[c]);
    for (const b of list) {
      const n = CV.needs(b);
      b.sv = {};
      const active = b.prog <= 0 && !b.abandoned;
      for (const r of ['power', 'water', 'sewage', 'garbage']) {
        if (!n[r]) { b.sv[r] = true; continue; }
        if (active) dem[r] += n[r];
        const l = b.comp >= 0 ? left[b.comp] : null;
        if (l && l[r] >= n[r]) { b.sv[r] = true; if (active) l[r] -= n[r]; }
        else b.sv[r] = false;
      }
    }
    S.st.supply = tot; S.st.demand = dem; S.st.cleanPower = clean;
  }

  // Cartes de couverture (police, pompiers, santé, éducation, parcs, loisirs, pollution, valeur foncière)
  function computeCoverage(S) {
    const maps = {};
    ['police', 'fire', 'health', 'edu', 'park', 'fun', 'pollution', 'value', 'waterNear'].forEach(k => maps[k] = new Float32Array(N * N));
    const add = (key, cx, cy, r, s, mode) => {
      const m = maps[key];
      const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(N - 1, Math.ceil(cx + r));
      const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(N - 1, Math.ceil(cy + r));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d > r) continue;
        const v = s * (1 - (d / r) * (d / r) * 0.7);
        const k = y * N + x;
        if (mode === 'sum') m[k] += v; else if (v > m[k]) m[k] = v;
      }
    };
    for (const b of Object.values(S.buildings)) {
      if (b.prog > 0) continue;
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      if (b.t === 'Z') {
        if (b.abandoned) continue;
        const pol = CV.ZONE_STATS[b.z].pollution[b.lvl];
        if (pol) add('pollution', cx, cy, 4.5, pol, 'sum');
        continue;
      }
      const d = CV.BUILDINGS[b.t];
      const powered = !b.sv || b.sv.power;
      if (d.cov && powered && b.comp >= 0) for (const k in d.cov) add(k, cx, cy, d.r, d.cov[k], 'max');
      if (d.cov && powered && b.comp < 0 && (d.cat === 'parcs' || d.cat === 'premium')) for (const k in d.cov) add(k, cx, cy, d.r, d.cov[k], 'max');
      if (d.pollution) add('pollution', cx, cy, d.pollution[1], d.pollution[0], 'sum');
    }
    // proximité de l'eau
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (S.terrain[idx(x, y)] !== T_WATER) continue;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const nx = x + dx, ny = y + dy;
        if (!inMap(nx, ny)) continue;
        const v = 1 - Math.max(Math.abs(dx), Math.abs(dy)) / 4;
        const k = idx(nx, ny);
        if (v > maps.waterNear[k]) maps.waterNear[k] = v;
      }
    }
    const clean = S.pollutionClean > S.day ? 0.3 : 1;
    for (let k = 0; k < N * N; k++) {
      maps.pollution[k] = Math.min(100, maps.pollution[k] * clean);
      const v = 28 + maps.park[k] * 22 + maps.fun[k] * 15 + maps.police[k] * 6 + maps.health[k] * 6 + maps.edu[k] * 10
        + maps.waterNear[k] * 12 + (S.trees[k] ? 4 : 0) - maps.pollution[k] * 0.7;
      maps.value[k] = clamp(v, 0, 100);
    }
    S._cov = maps;
  }

  // ---------- recalcul complet ----------
  CV.recompute = function (S) {
    if (S._dirty || !S._net) computeNetworks(S);
    allocate(S);
    computeCoverage(S);
    computeStats(S);
  };

  function computeStats(S) {
    const st = S.st;
    let pop = 0, jobsC = 0, jobsI = 0, jobsS = 0, hapSum = 0, l3 = 0, tourism = 0;
    const count = { road: 0, zone1: 0, zone2: 0, zone3: 0 };
    for (let k = 0; k < N * N; k++) {
      if (S.road[k]) count.road++;
      if (S.zone[k]) count['zone' + S.zone[k]]++;
    }
    for (const b of Object.values(S.buildings)) {
      if (b.t === 'Z') {
        b.pop = 0; b.jobs = 0;
        if (b.prog > 0 || b.abandoned) continue;
        const zs = CV.ZONE_STATS[b.z];
        if (b.lvl === 3) l3++;
        if (b.z === 1) { b.pop = zs.pop[b.lvl]; pop += b.pop; hapSum += (b.hap || 50) * b.pop; }
        else {
          b.jobs = b.sv && b.sv.power ? zs.jobs[b.lvl] : Math.floor(zs.jobs[b.lvl] / 3);
          if (b.z === 2) jobsC += b.jobs; else jobsI += b.jobs;
        }
      } else {
        const d = CV.BUILDINGS[b.t];
        count['b_' + b.t] = (count['b_' + b.t] || 0) + (b.prog > 0 ? 0 : 1);
        if (b.prog > 0) continue;
        if (d.jobs) jobsS += d.jobs;
        if (d.tourism) tourism += d.tourism;
      }
    }
    const workers = Math.round(pop * 0.6);
    const jobs = jobsC + jobsI + jobsS;
    const employed = Math.min(workers, jobs);
    const staff = jobs > 0 ? Math.min(1, workers / jobs) : 0;
    st.pop = pop; st.jobs = jobs; st.workers = workers; st.employed = employed;
    st.jobsC = jobsC; st.jobsI = jobsI; st.jobsS = jobsS;
    st.unemployment = workers > 0 ? Math.max(0, (workers - jobs) / workers) : 0;
    st.happiness = pop > 0 ? Math.round(hapSum / pop) : 50;
    st.count = count; st.level3 = l3; st.tourism = tourism; st.staff = staff;
    S.maxPop = Math.max(S.maxPop || 0, pop);

    // Demande RCI
    const tx = S.taxes;
    const rDem = ((jobs * 1.15 + 25 - workers) / Math.max(20, workers * 0.25)) * 100 + (st.happiness - 50) * 0.6 - (tx.r - 9) * 6;
    const cTarget = pop * 0.22 + 6 + tourism * 0.15, iTarget = pop * 0.32 + 12;
    let cDem = ((cTarget - jobsC) / Math.max(10, cTarget * 0.3)) * 100 - (tx.c - 9) * 6;
    let iDem = ((iTarget - jobsI) / Math.max(12, iTarget * 0.3)) * 100 - (tx.i - 9) * 6;
    if (st.unemployment > 0.1) { cDem += st.unemployment * 60; iDem += st.unemployment * 80; }
    st.rci = { r: clamp(Math.round(rDem), -100, 100), c: clamp(Math.round(cDem), -100, 100), i: clamp(Math.round(iDem), -100, 100) };

    // Budget mensuel prévisionnel
    const mult = (S.doubleDays > 0 ? 2 : 1) * (CV.isVip(S) ? 1.15 : 1);
    const empC = jobsC * staff, empI = jobsI * staff;
    const inc = {
      r: Math.round(pop * tx.r * 0.33 * mult),
      c: Math.round(empC * tx.c * 0.32 * mult),
      i: Math.round(empI * tx.i * 0.3 * mult),
      tourism: Math.round(tourism * 9 * mult),
      other: 0
    };
    let bm = 0;
    for (const b of Object.values(S.buildings)) {
      if (b.t === 'Z') continue;
      const d = CV.BUILDINGS[b.t];
      bm += d.maint || 0;
      if (d.income && b.prog <= 0) inc.other += d.income;
    }
    const exp = { roads: Math.round(count.road * CV.BUILDINGS.road.maint), buildings: Math.round(bm), loan: S.loan ? S.loan.payment : 0 };
    st.income = inc; st.expenses = exp;
    st.net = inc.r + inc.c + inc.i + inc.tourism + inc.other - exp.roads - exp.buildings - exp.loan;
  }

  CV.isVip = S => S.vipUntil > Date.now();
  CV.crewCount = S => S.crews + (CV.isVip(S) ? 1 : 0);

  // ---------- bonheur d'un bâtiment résidentiel ----------
  function residentHappiness(S, b) {
    const c = S._cov, k = idx(b.x, b.y);
    const reasons = [];
    let h = 58;
    const add = (v, txt) => { h += v; if (Math.abs(v) >= 4) reasons.push([v, txt]); };
    // les services manquants ne pénalisent qu'une fois débloqués (150 hab.) et progressivement
    const sf = clamp(((S.maxPop || 0) - 150) / 500, 0, 1);
    add(c.park[k] * 14, 'Espaces verts');
    add(c.fun[k] * 12, 'Loisirs');
    add(c.police[k] > 0.15 ? 6 : -8 * sf, c.police[k] > 0.15 ? 'Quartier sûr' : 'Insécurité');
    add(c.fire[k] > 0.15 ? 3 : -5 * sf, c.fire[k] > 0.15 ? 'Protégé des incendies' : 'Pas de pompiers');
    add(c.health[k] > 0.15 ? 7 : -7 * sf, c.health[k] > 0.15 ? 'Soins accessibles' : 'Pas de médecin');
    add(c.edu[k] > 0.15 ? 5 : -5 * sf, c.edu[k] > 0.15 ? 'École proche' : 'Pas d\'école');
    add(-c.pollution[k] * 0.45, 'Pollution');
    add(-(S.taxes.r - 9) * 2.5, S.taxes.r > 9 ? 'Impôts élevés' : 'Impôts bas');
    add(-S.st.unemployment * 35, 'Chômage');
    add(c.waterNear[k] * 6, 'Vue sur l\'eau');
    if (!b.sv.power) add(-28, 'Pas d\'électricité');
    if (!b.sv.water) add(-28, 'Pas d\'eau');
    if (!b.sv.sewage) add(-15, 'Pas d\'égouts');
    if (!b.sv.garbage) add(S.st.pop > 40 ? -10 : -3, 'Déchets non collectés');
    if (b.comp < 0) add(-20, 'Pas de route');
    b.reasons = reasons.sort((a, b2) => Math.abs(b2[0]) - Math.abs(a[0])).slice(0, 5);
    return clamp(Math.round(h), 0, 100);
  }

  // ---------- un jour de simulation ----------
  CV.tickDay = function (S, events) {
    S.day++;
    CV.recompute(S);
    const st = S.st, cov = S._cov;
    const rnd = Math.random;

    // Chantiers : limités par les équipes
    const sites = Object.values(S.buildings).filter(b => b.prog > 0 && b.t !== 'Z').sort((a, b) => a.id - b.id);
    const crews = CV.crewCount(S);
    sites.forEach((b, i) => {
      b.queued = i >= crews;
      if (!b.queued) { b.prog -= 1; if (b.prog <= 0) { b.prog = 0; S._dirty = true; events.push({ type: 'built', b }); } }
    });

    // Bâtiments de zone
    for (const b of Object.values(S.buildings)) {
      if (b.t !== 'Z') continue;
      if (b.prog > 0) { b.prog -= 1; if (b.prog <= 0) { b.prog = 0; S._dirty = true; } continue; }
      const k = idx(b.x, b.y);
      const ok = b.sv.power && b.sv.water && b.comp >= 0;
      if (b.z === 1) b.hap = residentHappiness(S, b);
      else {
        const rs = [];
        if (!b.sv.power) rs.push([-30, 'Pas d\'électricité']);
        if (!b.sv.water) rs.push([-30, 'Pas d\'eau']);
        if (!b.sv.sewage) rs.push([-10, 'Pas d\'égouts']);
        if (!b.sv.garbage) rs.push([-10, 'Déchets non collectés']);
        if (st.staff < 0.6) rs.push([-15, 'Manque de travailleurs']);
        if (b.comp < 0) rs.push([-20, 'Pas de route']);
        b.reasons = rs;
        b.hap = clamp(70 + rs.reduce((a, r) => a + r[0], 0), 0, 100);
      }
      // abandon / réoccupation
      if (b.abandoned) {
        if (ok && b.hap > 35) { b.recover = (b.recover || 0) + 1; if (b.recover > 4) { b.abandoned = false; b.bad = 0; b.recover = 0; } }
        else b.recover = 0;
      } else {
        if (!ok || b.hap < 12) b.bad = (b.bad || 0) + 1; else b.bad = Math.max(0, (b.bad || 0) - 1);
        if (b.bad > 25) { b.abandoned = true; b.bad = 0; events.push({ type: 'abandon', b }); }
      }
      // amélioration
      if (!b.abandoned && ok && b.sv.sewage && b.lvl < 3) {
        const lv = cov.value[k];
        const dem = b.z === 1 ? st.rci.r : b.z === 2 ? st.rci.c : st.rci.i;
        if (dem > -30) {
          if (b.lvl === 1 && lv >= 38 && b.hap >= 45 && rnd() < 0.035) { b.lvl = 2; b.prog = 2; S._dirty = true; }
          else if (b.lvl === 2 && lv >= 58 && b.hap >= 60 && b.sv.garbage && (b.z === 2 || cov.edu[k] > 0.15) && rnd() < 0.02) {
            b.lvl = 3; b.prog = 3; S._dirty = true; events.push({ type: 'upgrade', b });
          }
        }
      } else if (!b.abandoned && b.lvl > 1 && cov.value[k] < 15 && rnd() < 0.01) { b.lvl--; S._dirty = true; }
      // incendies
      if (b.fire) {
        b.fire--;
        if (cov.fire[k] > 0.15 && b.fire > 0 && rnd() < 0.5) { b.fire = 0; events.push({ type: 'extinguished', b }); }
        else if (b.fire <= 0) {
          b.fire = 0;
          events.push({ type: 'burned', b });
          removeBuilding(S, b);
          continue;
        }
      } else if (S.st.pop > 120) {
        const risk = cov.fire[k] > 0.15 ? 0.00006 : 0.0007;
        if (rnd() < risk) { b.fire = 6; events.push({ type: 'fire', b }); }
      }
    }

    // Croissance des zones
    if (S._dirty) computeNetworks(S);
    const zt = S._zoneTiles;
    const tries = Math.min(zt.length, 30 + (zt.length >> 2));
    for (let n = 0; n < tries; n++) {
      const k = zt[(rnd() * zt.length) | 0];
      if (S.bmap[k] || !S.zone[k]) continue;
      const net = S._net;
      if (net.dist[k] > 3) continue;
      const c = net.tcomp[k];
      const sup = S._supTotal[c];
      if (!sup || sup.power <= 0 || sup.water <= 0) continue;
      const z = S.zone[k];
      const dem = z === 1 ? st.rci.r : z === 2 ? st.rci.c : st.rci.i;
      if (dem <= 0) continue;
      const desir = z === 3 ? 0.8 : 0.4 + cov.value[k] / 100;
      if (rnd() < (dem / 100) * 0.22 * desir) {
        const x = k % N, y = (k / N) | 0;
        const id = S.nextId++;
        S.buildings[id] = { id, t: 'Z', z, x, y, w: 1, h: 1, lvl: 1, prog: S.flags.instant ? 0 : 2, seed: (rnd() * 1e6) | 0, hap: 60, sv: {} };
        S.bmap[k] = id;
        S._dirty = true;
      }
    }

    // Revenus x2
    if (S.doubleDays > 0) S.doubleDays--;
    // VIP : 50 diamants par jour (de jeu, maximum 1 fois par jour réel)
    if (CV.isVip(S)) {
      const today = new Date().toDateString();
      if (S.vipGemDay !== today) { S.vipGemDay = today; S.gems += 50; events.push({ type: 'toast', text: '⭐ VIP : +50 💎 aujourd\'hui' }); }
    }

    // Fin de mois : budget
    if (S.day % CV.MONTH_DAYS === 0) {
      CV.recompute(S);
      const net = st.net;
      S.money += net;
      S.lastNet = net;
      if (S.loan) {
        S.loan.left -= S.loan.payment;
        if (S.loan.left <= 0) { S.loan = null; events.push({ type: 'toast', text: '🏦 Prêt entièrement remboursé !' }); }
      }
      S.positiveStreak = net > 0 ? S.positiveStreak + 1 : 0;
      S.history.push({ d: S.day, pop: st.pop, money: Math.round(S.money), hap: st.happiness, net });
      if (S.history.length > 60) S.history.shift();
      events.push({ type: 'month', net });
    }

    // Paliers
    const next = CV.MILESTONES[S.milestone + 1];
    if (next && st.pop >= next.pop) {
      S.milestone++;
      S.money += next.reward; S.gems += next.gems;
      events.push({ type: 'milestone', m: next });
    }
    // Missions
    const ctx = { pop: st.pop, count: st.count, supply: st.supply, happiness: st.happiness, chunksBought: S.chunksBought, positiveStreak: S.positiveStreak, level3: st.level3, cleanPower: st.cleanPower };
    for (const m of CV.MISSIONS) {
      if (S.missionsDone[m.id]) continue;
      try { if (m.check(ctx)) { S.missionsDone[m.id] = true; events.push({ type: 'mission', m }); } } catch (e) { /* ignore */ }
    }
    // Le Fil (messages des habitants)
    if (st.pop > 0 && rnd() < 0.25) {
      const msg = CV.citizenMessage(S);
      if (msg) { S.feed.unshift(msg); if (S.feed.length > 30) S.feed.pop(); events.push({ type: 'feed', msg }); }
    }
  };

  CV.claimMission = function (S, m) {
    if (!S.missionsDone[m.id] || S.missionsClaimed[m.id]) return false;
    const mult = S.flags.season ? 2 : 1;
    S.missionsClaimed[m.id] = true;
    S.money += (m.reward || 0) * mult;
    S.gems += (m.gems || 0) * mult;
    return true;
  };
  CV.activeMissions = S => CV.MISSIONS.filter(m => !S.missionsClaimed[m.id]).slice(0, 3);

  // ---------- prêts ----------
  CV.LOANS = [{ amount: 10000, months: 12, rate: 0.08 }, { amount: 50000, months: 24, rate: 0.12 }, { amount: 150000, months: 36, rate: 0.18 }];
  CV.takeLoan = function (S, i) {
    if (S.loan) return 'Vous avez déjà un prêt en cours.';
    const L = CV.LOANS[i];
    const total = Math.round(L.amount * (1 + L.rate));
    S.loan = { amount: L.amount, left: total, payment: Math.ceil(total / L.months) };
    S.money += L.amount;
    return null;
  };

  // ---------- messages des habitants ----------
  CV.citizenName = function (seed) {
    const r = mulberry32(seed);
    return CV.FIRSTNAMES[(r() * CV.FIRSTNAMES.length) | 0] + ' ' + CV.LASTNAMES[(r() * CV.LASTNAMES.length) | 0];
  };
  CV.citizenMessage = function (S) {
    const st = S.st;
    const res = Object.values(S.buildings).filter(b => b.t === 'Z' && b.z === 1 && b.prog <= 0 && !b.abandoned);
    if (!res.length) return null;
    const b = res[(Math.random() * res.length) | 0];
    const who = CV.citizenName(b.seed + S.day);
    const pool = [];
    if (!b.sv.power) pool.push('Encore une panne de courant chez moi… #électricité', 'Je dîne à la bougie ce soir. Merci la mairie ! ⚡');
    if (!b.sv.water) pool.push('Pas d\'eau au robinet depuis des jours ! 💧', 'Comment je fais pour me doucher, M. le Maire ?');
    if (!b.sv.sewage) pool.push('Ça sent très mauvais dans la rue… les égouts débordent 🤢');
    if (!b.sv.garbage) pool.push('Les poubelles s\'entassent devant chez moi 🗑️');
    if (S._cov.pollution[idx(b.x, b.y)] > 30) pool.push('L\'air est irrespirable près des usines 🏭', 'Mon fils tousse à cause de la pollution…');
    if (S._cov.police[idx(b.x, b.y)] < 0.15 && st.pop > 200) pool.push('On m\'a volé mon vélo. Il nous faut des policiers ! 🚓');
    if (S._cov.health[idx(b.x, b.y)] < 0.15 && st.pop > 150) pool.push('La clinique la plus proche est trop loin 🏥');
    if (st.unemployment > 0.15) pool.push('Je cherche du travail, il n\'y a rien ici 😞', 'Il faudrait plus de commerces et d\'usines !');
    if (S.taxes.r > 12) pool.push('Les impôts sont beaucoup trop élevés 💸');
    if (st.rci.r > 60) pool.push('Mes cousins veulent venir habiter ici, il faut plus de logements !');
    if (b.hap > 75) pool.push('J\'adore ma ville ! ❤️', 'Belle journée au parc avec les enfants 🌳', 'Le maire fait du super travail 👏', 'Quelle vue magnifique depuis mon balcon !');
    if (S._cov.park[idx(b.x, b.y)] < 0.1) pool.push('Un petit parc dans le quartier, ce serait chouette 🌷');
    if (S._cov.fun[idx(b.x, b.y)] > 0.3) pool.push('Super soirée à l\'attraction ce week-end ! 🎡');
    if (!pool.length) pool.push('Tranquille aujourd\'hui ☀️', 'Le café du coin est excellent ☕', 'Embouteillage ce matin, mais ça va 🚗');
    return { who, text: pool[(Math.random() * pool.length) | 0], hap: b.hap, day: S.day };
  };

  // ---------- date ----------
  CV.dateText = function (S) {
    const m = Math.floor(S.day / CV.MONTH_DAYS);
    const d = (S.day % CV.MONTH_DAYS) + 1;
    return d + ' ' + CV.MONTHS[m % 12] + ' an ' + (Math.floor(m / 12) + 1);
  };

  // ---------- achats (simulés, mode démo) ----------
  CV.purchaseCount = (S, id) => S.purchases[id] || 0;
  CV.canPurchase = function (S, item) {
    const n = CV.purchaseCount(S, item.id);
    if (item.once && n > 0) return false;
    if (item.max && n >= item.max) return false;
    return true;
  };
  CV.grantPurchase = function (S, item) {
    if (!CV.canPurchase(S, item)) return 'Déjà acheté';
    const g = item.grant || {};
    S.purchases[item.id] = (S.purchases[item.id] || 0) + 1;
    if (g.gems) S.gems += g.gems;
    if (g.money) S.money += g.money;
    if (g.crews) S.crews += g.crews;
    if (g.unlock) g.unlock.forEach(k => S.unlocked[k] = true);
    if (g.flag) S.flags[g.flag] = true;
    if (g.doubleDays) S.doubleDays += g.doubleDays;
    if (g.vipDays) S.vipUntil = Math.max(Date.now(), S.vipUntil) + g.vipDays * 86400000;
    if (g.cleanPollution) S.pollutionClean = S.day + 365;
    if (g.unlockAllLand) { S.chunks = S.chunks.map(() => 1); }
    if (g.flag === 'instant') Object.values(S.buildings).forEach(b => b.prog = 0);
    S._dirty = true;
    return null;
  };

  // ---------- sauvegarde ----------
  const SAVE_KEY = 'citevivante_save_v1';
  CV.save = function (S) {
    const o = {};
    for (const k in S) if (k[0] !== '_' && k !== 'st') o[k] = S[k];
    o.lastSave = Date.now();
    const bs = {};
    for (const id in S.buildings) {
      const b = S.buildings[id];
      bs[id] = { id: b.id, t: b.t, z: b.z, x: b.x, y: b.y, w: b.w, h: b.h, lvl: b.lvl, prog: b.prog, seed: b.seed, hap: b.hap, abandoned: b.abandoned, bad: b.bad, fire: b.fire };
    }
    o.buildings = bs;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); return true; } catch (e) { return false; }
  };
  CV.load = function () {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const S = JSON.parse(raw);
      if (!S || S.v !== 1 || !Array.isArray(S.terrain) || S.terrain.length !== N * N) return null;
      for (const id in S.buildings) S.buildings[id].sv = {};
      S.settings = Object.assign({ sound: true, daynight: true, haptics: true }, S.settings || {});
      CV.attach(S);
      return S;
    } catch (e) { return null; }
  };
  CV.wipeSave = function () { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } };

  // Gains hors-ligne
  CV.offlineEarnings = function (S) {
    const hours = (Date.now() - (S.lastSave || Date.now())) / 3600000;
    if (hours < 0.05 || S.lastNet <= 0) return 0;
    const cap = (S.flags.offline12 || CV.isVip(S)) ? 12 : 2;
    const h = Math.min(hours, cap);
    // 1 mois de jeu = 30 s ; hors-ligne on compte 1 mois / 10 min à 50 %
    return Math.round(S.lastNet * (h * 6) * 0.5);
  };
})();
