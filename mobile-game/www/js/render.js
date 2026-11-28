'use strict';
/* =========================================================
   CITÉ VIVANTE — Rendu isométrique (Canvas 2D)
   ========================================================= */
(function () {
  const N = CV.N, TW = 64, TH = 32, HW = 32, HH = 16;
  const T = CV.T;
  const R = CV.R = {
    cam: { x: 0, y: 24 * TH, zoom: 1 },
    time: 0, cars: [], peds: [], parts: [], birds: [], clouds: [],
    overlay: null, preview: null, selected: null, weather: 0, rainT: 0
  };

  // ---------- couleurs ----------
  const shadeCache = new Map();
  function shade(hex, f) {
    const key = hex + f;
    let v = shadeCache.get(key);
    if (v) return v;
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (f >= 1) { r += (255 - r) * (f - 1); g += (255 - g) * (f - 1); b += (255 - b) * (f - 1); }
    else { r *= f; g *= f; b *= f; }
    v = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
    shadeCache.set(key, v);
    return v;
  }
  R.shade = shade;
  const hash = CV.hash;
  const pick = (arr, h) => arr[Math.floor(h * arr.length) % arr.length];

  // ---------- géométrie ----------
  const iso = (x, y) => [(x - y) * HW, (x + y) * HH];
  R.iso = iso;
  let ctx = null, L = false; // L = passe lumières (nuit)

  function P(x, y, z) { return [(x - y) * HW, (x + y) * HH - z]; }
  function poly(pts, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function diamond(x, y, fill, inset) {
    const s = inset || 0;
    poly([P(x + s, y + s, 0), P(x + 1 - s, y + s, 0), P(x + 1 - s, y + 1 - s, 0), P(x + s, y + 1 - s, 0)], fill);
  }
  // Boîte isométrique
  function box(x, y, w, d, z, h, col, topCol) {
    if (L) return;
    poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], shade(col, 0.86));
    poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], shade(col, 0.68));
    poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], topCol || shade(col, 1.08));
  }
  function shadow(x, y, w, d, h) {
    if (L) return;
    const s = Math.min(h, 120) / 40;
    ctx.fillStyle = 'rgba(20,40,20,0.22)';
    poly([P(x, y + d, 0), P(x + w, y + d, 0), P(x + w + s * 0.5, y + d + s * 0.3, 0), P(x + w + s * 0.5, y + s * 0.3, 0), P(x + w, y, 0)], 'rgba(20,40,20,0.2)');
  }
  // Fenêtres sur les faces visibles
  function windows(x, y, w, d, z, h, rows, cols, seed, opt) {
    opt = opt || {};
    const dark = opt.dark || '#3d5a78', lit = opt.lit || '#ffd970';
    const mh = opt.mh || 0.18, mw = opt.mw || 0.2;
    const litRate = opt.litRate == null ? 0.55 : opt.litRate;
    for (let r = 0; r < rows; r++) {
      const v0 = z + h * (r + mh) / rows, v1 = z + h * (r + 1 - mh) / rows;
      for (let c = 0; c < cols; c++) {
        const lu = hash(c, r, seed) < litRate;
        if (L && !lu) continue;
        const col = L ? lit : dark;
        // face droite (x+w)
        const u0 = d * (c + mw) / cols, u1 = d * (c + 1 - mw) / cols;
        poly([P(x + w, y + u0, v0), P(x + w, y + u1, v0), P(x + w, y + u1, v1), P(x + w, y + u0, v1)], L ? col : shade(dark, 0.85));
        // face gauche (y+d)
        const lu2 = hash(c + 7, r, seed) < litRate;
        if (L && !lu2) continue;
        const a0 = w * (c + mw) / cols, a1 = w * (c + 1 - mw) / cols;
        poly([P(x + a0, y + d, v0), P(x + a1, y + d, v0), P(x + a1, y + d, v1), P(x + a0, y + d, v1)], L ? col : dark);
      }
    }
  }
  function roofGable(x, y, w, d, z, rh, col, alongX) {
    if (L) return;
    if (alongX) {
      poly([P(x, y, z), P(x + w, y, z), P(x + w, y + d / 2, z + rh), P(x, y + d / 2, z + rh)], shade(col, 1.1));
      poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d / 2, z + rh)], shade(col, 0.7));
      poly([P(x, y + d / 2, z + rh), P(x + w, y + d / 2, z + rh), P(x + w, y + d, z), P(x, y + d, z)], shade(col, 0.9));
    } else {
      poly([P(x, y, z), P(x + w / 2, y, z + rh), P(x + w / 2, y + d, z + rh), P(x, y + d, z)], shade(col, 1.1));
      poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w / 2, y + d, z + rh)], shade(col, 0.85));
      poly([P(x + w / 2, y, z + rh), P(x + w, y, z), P(x + w, y + d, z), P(x + w / 2, y + d, z + rh)], shade(col, 0.72));
    }
  }
  function roofPyramid(x, y, w, d, z, rh, col) {
    if (L) return;
    const a = P(x + w / 2, y + d / 2, z + rh);
    poly([P(x, y, z), P(x + w, y, z), a], shade(col, 1.12));
    poly([P(x, y, z), P(x, y + d, z), a], shade(col, 1.0));
    poly([P(x, y + d, z), P(x + w, y + d, z), a], shade(col, 0.88));
    poly([P(x + w, y, z), P(x + w, y + d, z), a], shade(col, 0.72));
  }
  function cyl(cx, cy, r, z, h, col, topCol) {
    if (L) return;
    const [X, Y] = P(cx, cy, z);
    const rx = r * 45, ry = r * 22.6;
    const g = ctx.createLinearGradient(X - rx, 0, X + rx, 0);
    g.addColorStop(0, shade(col, 0.95)); g.addColorStop(0.45, shade(col, 1.12)); g.addColorStop(1, shade(col, 0.62));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(X, Y, rx, ry, 0, 0, Math.PI);
    ctx.lineTo(X - rx, Y - h);
    ctx.ellipse(X, Y - h, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = topCol || shade(col, 1.15);
    ctx.beginPath(); ctx.ellipse(X, Y - h, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }
  function ellipseG(cx, cy, r, z, fill) {
    const [X, Y] = P(cx, cy, z);
    ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(X, Y, r * 45, r * 22.6, 0, 0, Math.PI * 2); ctx.fill();
  }
  function glow(X, Y, r, col) {
    const g = ctx.createRadialGradient(X, Y, 0, X, Y, r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = g; ctx.fillRect(X - r, Y - r, r * 2, r * 2);
  }
  function smoke(cx, cy, z, rate, dark) {
    if (L || Math.random() > rate * R.dt * 60) return;
    const [X, Y] = P(cx, cy, z);
    R.parts.push({ x: X, y: Y, vx: 6 + Math.random() * 6, vy: -14 - Math.random() * 8, life: 0, max: 3 + Math.random() * 2, r: 4, c: dark ? 90 : 235, kind: 'smoke' });
  }

  // ---------- arbres ----------
  function treeVector(X, Y, kind, s, sway) {
    ctx.fillStyle = 'rgba(30,60,20,0.25)';
    ctx.beginPath(); ctx.ellipse(X + 3, Y + 1, 9 * s, 4.5 * s, 0, 0, Math.PI * 2); ctx.fill();
    const sw = 0;
    ctx.fillStyle = '#7a5532';
    ctx.fillRect(X - 1.5 * s, Y - 10 * s, 3 * s, 10 * s);
    if (kind === 0) { // conifère
      const cols = ['#2f7d45', '#3a9152', '#46a35e'];
      for (let i = 0; i < 3; i++) {
        const yy = Y - 8 * s - i * 7 * s, ww = (10 - i * 2.5) * s;
        ctx.fillStyle = cols[i];
        ctx.beginPath(); ctx.moveTo(X - ww + sw * i * 0.3, yy); ctx.lineTo(X + ww + sw * i * 0.3, yy); ctx.lineTo(X + sw * (i + 1) * 0.4, yy - 12 * s); ctx.closePath(); ctx.fill();
      }
    } else { // feuillu
      const base = kind === 2 ? ['#d98b3a', '#e8a24a', '#f0c062'] : ['#3f9a3d', '#55b24a', '#6fc75a'];
      const blobs = [[0, -16, 9], [-6, -12, 6.5], [6, -12, 6.5], [0, -22, 6]];
      blobs.forEach(([dx, dy, r], i) => {
        ctx.fillStyle = base[i === 3 ? 2 : i === 0 ? 1 : 0];
        ctx.beginPath(); ctx.arc(X + dx * s + sw, Y + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.arc(X - 3 * s + sw, Y - 20 * s, 4 * s, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Sprites d'arbres pré-rendus (beaucoup plus rapide que le dessin vectoriel)
  const TREE_RES = 3;
  const treeSprites = [];
  function buildTreeSprites() {
    const save = ctx;
    for (let k = 0; k < 3; k++) {
      const c = document.createElement('canvas');
      c.width = 44 * TREE_RES; c.height = 50 * TREE_RES;
      ctx = c.getContext('2d');
      ctx.scale(TREE_RES, TREE_RES);
      treeVector(20, 44, k, 1, 0);
      treeSprites.push(c);
    }
    ctx = save;
  }
  function tree(x, y, kind, s, sway) {
    if (L) return;
    const [X, Y] = P(x, y, 0);
    const sw = Math.sin(R.time * 1.6 + sway * 10) * 0.6 * s;
    ctx.drawImage(treeSprites[kind], X - 20 * s + sw, Y - 44 * s, 44 * s, 50 * s);
  }

  // ---------- terrain ----------
  function grassColor(x, y) {
    const h = hash(x, y, 11);
    const base = [[124, 198, 107], [118, 191, 100], [131, 204, 112], [112, 186, 98]][Math.floor(h * 4)];
    return 'rgb(' + base[0] + ',' + base[1] + ',' + base[2] + ')';
  }
  function drawTile(S, x, y) {
    const k = y * N + x;
    const t = S.terrain[k];
    const locked = !CV.isUnlocked(S, x, y);
    if (t === T.WATER) {
      const deep = waterDepth(S, x, y);
      diamond(x, y, deep ? '#2f8fd0' : '#45a9df');
      shore(S, x, y);
    } else if (t === T.SAND) diamond(x, y, hash(x, y, 3) > 0.5 ? '#e9d8a6' : '#e3cf98');
    else if (t === T.FOREST) diamond(x, y, hash(x, y, 3) > 0.5 ? '#5fae55' : '#58a64f');
    else {
      diamond(x, y, grassColor(x, y));
      const h = hash(x, y, 21);
      if (h > 0.86 && !S.zone[k] && !S.bmap[k] && !S.road[k]) { // fleurs
        const [X, Y] = P(x + 0.3 + h * 0.4, y + 0.5, 0);
        ctx.fillStyle = h > 0.93 ? '#ffe05a' : '#ff8fb5';
        ctx.fillRect(X, Y, 2, 2); ctx.fillRect(X + 6, Y + 3, 2, 2); ctx.fillRect(X - 5, Y + 2, 2, 2);
      }
    }
    if (S.zone[k] && !S.road[k]) {
      const z = CV.ZONES[S.zone[k]];
      diamond(x, y, z.light, 0.04);
      if (!S.bmap[k]) {
        ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
        poly([P(x + 0.12, y + 0.12, 0), P(x + 0.88, y + 0.12, 0), P(x + 0.88, y + 0.88, 0), P(x + 0.12, y + 0.88, 0)], null, z.color);
        ctx.setLineDash([]);
      }
    }
    if (S.road[k]) drawRoad(S, x, y, t === T.WATER);
    if (locked) diamond(x, y, 'rgba(40,50,70,0.38)');
  }
  // Animation de l'eau (dessinée à chaque image par-dessus le cache)
  function drawWaterAnim(S, x, y) {
    const k = y * N + x;
    if (S.terrain[k] !== T.WATER || S.road[k]) return;
    {
      const h = hash(x, y, 5);
      const ph = R.time * 1.2 + h * 6.28;
      const [X, Y] = P(x + 0.5, y + 0.5, 0);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.18 + Math.sin(ph) * 0.12) + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(X - 10 + Math.sin(ph) * 3, Y - 3); ctx.quadraticCurveTo(X - 4, Y - 6, X + 2 + Math.sin(ph) * 3, Y - 3); ctx.stroke();
      if (h > 0.6) { ctx.beginPath(); ctx.moveTo(X + 2, Y + 4); ctx.quadraticCurveTo(X + 7, Y + 1, X + 12, Y + 4); ctx.stroke(); }
      if (h > 0.85 && Math.sin(R.time * 3 + h * 40) > 0.9) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(X + 6, Y - 2, 2, 2); }
    }
  }
  // ---------- cache du sol par parcelle (8x8) ----------
  const CC = CV.CHUNK, CHN = N / CC;
  const chunkCache = new Array(CHN * CHN).fill(null);
  function chunkSig(S, cx, cy) {
    let h = S.chunks[cy * CHN + cx] * 7919;
    const xa = Math.max(0, cx * CC - 1), xb = Math.min(N - 1, cx * CC + CC), ya = Math.max(0, cy * CC - 1), yb = Math.min(N - 1, cy * CC + CC);
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const k = y * N + x;
      h = (h * 31 + S.terrain[k] + S.road[k] * 5 + S.zone[k] * 11 + (S.bmap[k] ? 47 : 0)) | 0;
    }
    return h;
  }
  function drawChunkCached(S, cx, cy, tier) {
    const i = cy * CHN + cx;
    const sig = chunkSig(S, cx, cy);
    let e = chunkCache[i];
    const X0 = (cx * CC - cy * CC - CC) * HW, Y0 = (cx * CC + cy * CC) * HH - 12;
    const W = CC * TW, H = CC * TH + 24;
    if (!e || e.sig !== sig || e.tier !== tier) {
      if (!e || e.tier !== tier) {
        const c = document.createElement('canvas');
        c.width = Math.ceil(W * tier); c.height = Math.ceil(H * tier);
        e = chunkCache[i] = { c, sig: 0, tier };
      }
      const save = ctx;
      ctx = e.c.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, e.c.width, e.c.height);
      ctx.setTransform(tier, 0, 0, tier, -X0 * tier, -Y0 * tier);
      for (let y = cy * CC; y < cy * CC + CC; y++) for (let x = cx * CC; x < cx * CC + CC; x++) drawTile(S, x, y);
      ctx = save;
      e.sig = sig;
    }
    e.used = R.frame;
    ctx.drawImage(e.c, X0, Y0, W, H);
  }
  R.invalidateCache = () => chunkCache.fill(null);

  function waterDepth(S, x, y) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (CV.inMap(nx, ny) && S.terrain[ny * N + nx] !== T.WATER) return false;
    }
    return true;
  }
  function shore(S, x, y) {
    const land = (nx, ny) => CV.inMap(nx, ny) && S.terrain[ny * N + nx] !== T.WATER;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5;
    const off = 0.06;
    ctx.beginPath();
    if (land(x, y - 1)) { const a = P(x, y + off, 0), b = P(x + 1, y + off, 0); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    if (land(x - 1, y)) { const a = P(x + off, y, 0), b = P(x + off, y + 1, 0); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    if (land(x + 1, y)) { const a = P(x + 1 - off, y, 0), b = P(x + 1 - off, y + 1, 0); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    if (land(x, y + 1)) { const a = P(x, y + 1 - off, 0), b = P(x + 1, y + 1 - off, 0); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    ctx.stroke();
  }
  function isRoad(S, x, y) { return CV.inMap(x, y) && S.road[y * N + x] === 1; }
  function drawRoad(S, x, y, bridge) {
    const e = isRoad(S, x + 1, y), w = isRoad(S, x - 1, y), s = isRoad(S, x, y + 1), n = isRoad(S, x, y - 1);
    if (bridge) {
      // piles
      const [X, Y] = P(x + 0.5, y + 0.5, 0);
      ctx.fillStyle = '#8b8f96'; ctx.fillRect(X - 3, Y - 2, 6, 8);
      poly([P(x, y, 6), P(x + 1, y, 6), P(x + 1, y + 1, 6), P(x, y + 1, 6)], '#9a8f80');
      poly([P(x + 0.08, y + 0.08, 6), P(x + 0.92, y + 0.08, 6), P(x + 0.92, y + 0.92, 6), P(x + 0.08, y + 0.92, 6)], '#5b6068');
      ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 1.5;
      if (!n && !s) { line3(x, y, 9, x + 1, y, 9); line3(x, y + 1, 9, x + 1, y + 1, 9); }
      if (!e && !w) { line3(x, y, 9, x, y + 1, 9); line3(x + 1, y, 9, x + 1, y + 1, 9); }
      return;
    }
    diamond(x, y, '#cbc6b9');
    poly([P(x + 0.1, y + 0.1, 0), P(x + 0.9, y + 0.1, 0), P(x + 0.9, y + 0.9, 0), P(x + 0.1, y + 0.9, 0)], '#596069');
    // prolongements vers les voisins
    if (e) poly([P(x + 0.9, y + 0.1, 0), P(x + 1, y + 0.1, 0), P(x + 1, y + 0.9, 0), P(x + 0.9, y + 0.9, 0)], '#596069');
    if (w) poly([P(x, y + 0.1, 0), P(x + 0.1, y + 0.1, 0), P(x + 0.1, y + 0.9, 0), P(x, y + 0.9, 0)], '#596069');
    if (s) poly([P(x + 0.1, y + 0.9, 0), P(x + 0.9, y + 0.9, 0), P(x + 0.9, y + 1, 0), P(x + 0.1, y + 1, 0)], '#596069');
    if (n) poly([P(x + 0.1, y, 0), P(x + 0.9, y, 0), P(x + 0.9, y + 0.1, 0), P(x + 0.1, y + 0.1, 0)], '#596069');
    const cnt = e + w + s + n;
    ctx.strokeStyle = '#f3e7b5'; ctx.lineWidth = 1.1;
    if (cnt <= 2) {
      ctx.setLineDash([4, 4]);
      if (e || w || cnt === 0) line3(w ? x : x + 0.5, y + 0.5, 0, e ? x + 1 : x + 0.5, y + 0.5, 0);
      if (n || s) line3(x + 0.5, n ? y : y + 0.5, 0, x + 0.5, s ? y + 1 : y + 0.5, 0);
      ctx.setLineDash([]);
    } else {
      // passages piétons
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const t0 = 0.25 + i * 0.15;
        if (e) line3(x + 0.86, y + t0, 0, x + 0.96, y + t0, 0);
        if (s) line3(x + t0, y + 0.86, 0, x + t0, y + 0.96, 0);
      }
    }
  }
  function line3(x1, y1, z1, x2, y2, z2) {
    const a = P(x1, y1, z1), b = P(x2, y2, z2);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }

  // ---------- bâtiments de zones ----------
  const WALLS = ['#f4e3c8', '#efd2b0', '#e6eef2', '#f7f2e6', '#f1c9b4', '#d9e5c9', '#f3dca1', '#e8c4c4'];
  const ROOFS = ['#c4553e', '#a8432f', '#6d7a8a', '#8a5a3c', '#3f6d8f', '#b06b45'];
  function drawZoneBuilding(S, b) {
    const x = b.x, y = b.y, h1 = hash(b.seed, 1, 1), h2 = hash(b.seed, 2, 2), h3 = hash(b.seed, 3, 3);
    if (b.prog > 0) return construction(b, b.lvl * 22 + 10);
    const ab = b.abandoned;
    const wall = ab ? '#9a9890' : pick(WALLS, h1);
    const roof = ab ? '#6e6a66' : pick(ROOFS, h2);
    const lit = ab || !(b.sv && b.sv.power) ? 0 : 0.6;
    if (b.z === 1) {
      if (b.lvl === 1) {
        const ox = x + 0.15, oy = y + 0.18;
        shadow(ox, oy, 0.68, 0.62, 20);
        if (!L) { // jardin
          diamond(x, y, ab ? '#8a9a70' : '#86cf6f', 0.04);
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8;
          line3(x + 0.05, y + 0.95, 1.5, x + 0.95, y + 0.95, 1.5);
        }
        box(ox, oy, 0.68, 0.6, 0, 14, wall);
        windows(ox, oy, 0.68, 0.6, 0, 14, 1, 2, b.seed, { lit: '#ffd36b', litRate: lit, mh: 0.3 });
        if (!L) { const a = P(ox + 0.3, oy + 0.6, 0); ctx.fillStyle = '#7a4a2c'; ctx.fillRect(a[0] - 2, a[1] - 8, 4, 8); }
        roofGable(ox - 0.04, oy - 0.04, 0.76, 0.68, 14, 12, roof, h3 > 0.5);
        if (!L && h3 > 0.65) tree(x + 0.85, y + 0.25, 1, 0.55, h1);
      } else if (b.lvl === 2) {
        const fl = 3 + Math.floor(h3 * 2), hh = fl * 11;
        const ox = x + 0.1, oy = y + 0.1;
        shadow(ox, oy, 0.8, 0.8, hh);
        box(ox, oy, 0.8, 0.8, 0, hh, wall);
        windows(ox, oy, 0.8, 0.8, 0, hh, fl, 3, b.seed, { litRate: lit });
        if (!L) { box(ox - 0.02, oy - 0.02, 0.84, 0.84, hh, 3, shade(wall, 0.9)); }
        if (h1 > 0.5) roofPyramid(ox, oy, 0.8, 0.8, hh + 3, 10, roof);
        else if (!L) { box(ox + 0.5, oy + 0.15, 0.18, 0.18, hh + 3, 6, '#9aa4ad'); }
      } else {
        const fl = 8 + Math.floor(h3 * 6), hh = fl * 10;
        const ox = x + 0.12, oy = y + 0.12;
        const col = ab ? '#8f8f8f' : pick(['#dfe7ee', '#e9dccb', '#cfd9e2', '#f0e6da', '#c8d3c0'], h1);
        shadow(ox, oy, 0.76, 0.76, hh);
        box(ox, oy, 0.76, 0.76, 0, hh, col);
        windows(ox, oy, 0.76, 0.76, 0, hh, fl, 3, b.seed, { litRate: lit * 0.9, dark: '#4c6a8a' });
        if (!L) {
          box(ox + 0.1, oy + 0.1, 0.56, 0.56, hh, 6, shade(col, 0.85));
          if (h2 > 0.5) box(ox + 0.3, oy + 0.3, 0.12, 0.12, hh + 6, 12, '#b0b8bf');
          // balcons verts
          if (h2 < 0.4) for (let i = 1; i < fl; i += 2) { const a = P(ox + 0.76, oy + 0.4, i * 10); ctx.fillStyle = '#5bb85b'; ctx.fillRect(a[0] - 3, a[1] - 3, 6, 3); }
        }
        if (L && !ab && b.sv && b.sv.power && Math.sin(R.time * 3 + b.seed) > 0) { const a = P(ox + 0.38, oy + 0.38, hh + 8); ctx.fillStyle = '#ff4040'; ctx.fillRect(a[0] - 1.5, a[1] - 1.5, 3, 3); }
      }
    } else if (b.z === 2) {
      if (b.lvl === 1) {
        const ox = x + 0.1, oy = y + 0.12;
        shadow(ox, oy, 0.8, 0.76, 18);
        if (!L) diamond(x, y, '#d8d2c4', 0.03);
        box(ox, oy, 0.8, 0.76, 0, 18, wall);
        const aw = ab ? '#777' : pick(['#e74c3c', '#2e86de', '#27ae60', '#f39c12', '#8e44ad'], h2);
        if (!L) {
          // vitrine + auvent
          poly([P(ox + 0.8, oy + 0.1, 3), P(ox + 0.8, oy + 0.66, 3), P(ox + 0.8, oy + 0.66, 11), P(ox + 0.8, oy + 0.1, 11)], ab ? '#555' : '#9fd3f0');
          poly([P(ox + 0.1, oy + 0.76, 3), P(ox + 0.7, oy + 0.76, 3), P(ox + 0.7, oy + 0.76, 11), P(ox + 0.1, oy + 0.76, 11)], ab ? '#555' : '#b6e0f5');
          poly([P(ox + 0.8, oy, 13), P(ox + 0.8, oy + 0.76, 13), P(ox + 0.95, oy + 0.76, 9), P(ox + 0.95, oy, 9)], aw);
          poly([P(ox, oy + 0.76, 13), P(ox + 0.8, oy + 0.76, 13), P(ox + 0.8, oy + 0.9, 9), P(ox, oy + 0.9, 9)], shade(aw, 1.15));
          box(ox + 0.2, oy + 0.25, 0.4, 0.3, 18, 5, aw);
        } else if (lit) {
          poly([P(ox + 0.8, oy + 0.1, 3), P(ox + 0.8, oy + 0.66, 3), P(ox + 0.8, oy + 0.66, 11), P(ox + 0.8, oy + 0.1, 11)], '#b88a3a');
          poly([P(ox + 0.1, oy + 0.76, 3), P(ox + 0.7, oy + 0.76, 3), P(ox + 0.7, oy + 0.76, 11), P(ox + 0.1, oy + 0.76, 11)], '#b88a3a');
        }
      } else if (b.lvl === 2) {
        const fl = 4 + Math.floor(h3 * 3), hh = fl * 11;
        const ox = x + 0.08, oy = y + 0.08;
        const col = ab ? '#8a8a8a' : pick(['#9fb9cf', '#c9b79c', '#b5c4b1', '#d6c6e1', '#e3d3b3'], h1);
        shadow(ox, oy, 0.84, 0.84, hh);
        box(ox, oy, 0.84, 0.84, 0, hh, col);
        windows(ox, oy, 0.84, 0.84, 0, hh, fl, 4, b.seed, { dark: '#5f87a8', mw: 0.08, mh: 0.12, litRate: lit });
        if (!L) {
          box(ox + 0.55, oy + 0.1, 0.2, 0.25, hh, 7, '#a8b0b8');
          const a = P(ox + 0.84, oy + 0.42, hh - 4); ctx.fillStyle = ab ? '#666' : pick(['#ff5a5a', '#3fb4ff', '#ffc93f'], h2);
          ctx.fillRect(a[0] - 1, a[1] - 9, 3, 12);
        }
      } else {
        const fl = 12 + Math.floor(h3 * 8), hh = fl * 10;
        const ox = x + 0.14, oy = y + 0.14;
        shadow(ox, oy, 0.72, 0.72, hh);
        if (!L) {
          const glass = ab ? ['#777', '#555'] : pick([['#7fc1ea', '#2f6f9e'], ['#8fd4c4', '#2f7f70'], ['#a6b8e8', '#3a4f9a']], h1);
          const [A, B, C, D] = [P(ox + 0.72, oy, 0), P(ox + 0.72, oy + 0.72, 0), P(ox + 0.72, oy + 0.72, hh), P(ox + 0.72, oy, hh)];
          let g = ctx.createLinearGradient(A[0], A[1], D[0], D[1] - 40);
          g.addColorStop(0, glass[1]); g.addColorStop(1, glass[0]);
          poly([A, B, C, D], g);
          const [E, F, G2, H] = [P(ox, oy + 0.72, 0), P(ox + 0.72, oy + 0.72, 0), P(ox + 0.72, oy + 0.72, hh), P(ox, oy + 0.72, hh)];
          g = ctx.createLinearGradient(E[0], E[1], H[0], H[1]);
          g.addColorStop(0, shade(glass[1], 1.2)); g.addColorStop(1, shade(glass[0], 1.25));
          poly([E, F, G2, H], g);
          poly([P(ox, oy, hh), P(ox + 0.72, oy, hh), P(ox + 0.72, oy + 0.72, hh), P(ox, oy + 0.72, hh)], '#c9d6df');
          // reflets
          ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
          for (let i = 1; i < fl; i += 1) line3(ox + 0.72, oy, i * 10, ox + 0.72, oy + 0.72, i * 10);
          for (let i = 1; i < fl; i += 1) line3(ox, oy + 0.72, i * 10, ox + 0.72, oy + 0.72, i * 10);
          box(ox + 0.18, oy + 0.18, 0.36, 0.36, hh, 10, '#aab6bf');
          const a = P(ox + 0.36, oy + 0.36, hh + 10); ctx.strokeStyle = '#d0d0d0'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0], a[1] - 18); ctx.stroke();
        } else if (lit) {
          windows(ox, oy, 0.72, 0.72, 0, hh, fl, 4, b.seed, { litRate: 0.5, lit: '#fff1b8', mw: 0.06, mh: 0.2 });
          if (Math.sin(R.time * 3 + b.seed) > 0) { const a = P(ox + 0.36, oy + 0.36, hh + 28); ctx.fillStyle = '#ff3030'; ctx.fillRect(a[0] - 2, a[1] - 2, 4, 4); }
        }
      }
    } else {
      const col = ab ? '#8a8580' : pick(['#c9b38f', '#b8a690', '#a9b0b5', '#c4a484'], h1);
      if (b.lvl === 1) {
        const ox = x + 0.08, oy = y + 0.12;
        shadow(ox, oy, 0.84, 0.76, 16);
        if (!L) diamond(x, y, '#b9b2a0', 0.03);
        box(ox, oy, 0.84, 0.76, 0, 14, col);
        if (!L) {
          for (let i = 0; i < 3; i++) { // toit en dents de scie
            const xx = ox + i * 0.28;
            poly([P(xx, oy, 14), P(xx, oy + 0.76, 14), P(xx + 0.28, oy + 0.76, 22), P(xx + 0.28, oy, 22)], shade('#8d99a6', 1.05 - i * 0.03));
            poly([P(xx + 0.28, oy, 14), P(xx + 0.28, oy + 0.76, 14), P(xx + 0.28, oy + 0.76, 22), P(xx + 0.28, oy, 22)], '#9fd0ea');
          }
          poly([P(ox + 0.84, oy + 0.2, 0), P(ox + 0.84, oy + 0.55, 0), P(ox + 0.84, oy + 0.55, 9), P(ox + 0.84, oy + 0.2, 9)], '#6b6f74');
        }
        if (!ab) smoke(ox + 0.15, oy + 0.15, 30, 0.04);
        if (!L) cyl(ox + 0.15, oy + 0.15, 0.05, 14, 16, '#8a7f75');
      } else if (b.lvl === 2) {
        const ox = x + 0.05, oy = y + 0.05;
        shadow(ox, oy, 0.9, 0.9, 30);
        if (!L) diamond(x, y, '#aaa392', 0.02);
        box(ox, oy + 0.3, 0.6, 0.6, 0, 26, col);
        windows(ox, oy + 0.3, 0.6, 0.6, 0, 26, 2, 3, b.seed, { dark: '#56636e', litRate: lit * 0.7, lit: '#ffe39a' });
        if (!L) {
          cyl(ox + 0.78, oy + 0.65, 0.13, 0, 22, '#d6d9dc');
          cyl(ox + 0.78, oy + 0.3, 0.1, 0, 18, '#c9ccd0');
          cyl(ox + 0.25, oy + 0.15, 0.07, 0, 50, '#9b6b55');
          ctx.fillStyle = '#e74c3c'; const a = P(ox + 0.25, oy + 0.15, 46); ctx.fillRect(a[0] - 3, a[1], 6, 3);
        }
        if (!ab) smoke(ox + 0.25, oy + 0.15, 52, 0.12, true);
      } else {
        const ox = x + 0.08, oy = y + 0.08;
        shadow(ox, oy, 0.84, 0.84, 34);
        if (!L) diamond(x, y, '#c7d0c8', 0.02);
        const c3 = ab ? '#888' : '#eef2f5';
        box(ox, oy, 0.84, 0.84, 0, 30, c3);
        if (!L) {
          poly([P(ox + 0.84, oy + 0.05, 8), P(ox + 0.84, oy + 0.79, 8), P(ox + 0.84, oy + 0.79, 24), P(ox + 0.84, oy + 0.05, 24)], ab ? '#555' : '#4fa8d8');
          poly([P(ox + 0.05, oy + 0.84, 8), P(ox + 0.79, oy + 0.84, 8), P(ox + 0.79, oy + 0.84, 24), P(ox + 0.05, oy + 0.84, 24)], ab ? '#666' : '#6cc0e8');
          for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
            poly([P(ox + 0.08 + i * 0.25, oy + 0.08 + j * 0.25, 31), P(ox + 0.28 + i * 0.25, oy + 0.08 + j * 0.25, 33), P(ox + 0.28 + i * 0.25, oy + 0.28 + j * 0.25, 33), P(ox + 0.08 + i * 0.25, oy + 0.28 + j * 0.25, 31)], '#2c4f7c');
          }
        } else if (lit) {
          poly([P(ox + 0.84, oy + 0.05, 8), P(ox + 0.84, oy + 0.79, 8), P(ox + 0.84, oy + 0.79, 24), P(ox + 0.84, oy + 0.05, 24)], '#bfe8ff');
        }
      }
    }
    if (b.fire) fireFx(x + 0.5, y + 0.5, b.lvl * 20);
  }

  function fireFx(cx, cy, z) {
    const [X, Y] = P(cx, cy, z);
    if (L) { glow(X, Y - 10, 50, 'rgba(255,120,30,0.6)'); return; }
    for (let i = 0; i < 5; i++) {
      const fl = Math.sin(R.time * 12 + i * 2) * 3;
      ctx.fillStyle = i % 2 ? 'rgba(255,90,20,0.85)' : 'rgba(255,200,40,0.9)';
      ctx.beginPath(); ctx.ellipse(X - 8 + i * 4, Y - 6 + fl, 4, 10 + fl, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (Math.random() < 0.3) R.parts.push({ x: X, y: Y - 14, vx: 4, vy: -20, life: 0, max: 2.5, r: 5, c: 60, kind: 'smoke' });
  }

  // chantier : échafaudage + grue
  function construction(b, hh) {
    const x = b.x, y = b.y, w = b.w, d = b.h;
    if (L) { const a = P(x + w / 2, y + d / 2, 4); glow(a[0], a[1], 20, 'rgba(255,170,60,0.35)'); return; }
    diamond(x, y, '#c9a46a', 0.02);
    if (w > 1 || d > 1) for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) diamond(x + i, y + j, '#c9a46a', 0.02);
    const total = b.t === 'Z' ? 3 : (CV.BUILDINGS[b.t].build || 2);
    const p = 1 - b.prog / (total + 0.001);
    const h = Math.max(6, hh * (0.3 + p * 0.6));
    box(x + 0.15, y + 0.15, w - 0.3, d - 0.3, 0, h * 0.6, '#b9b2a8');
    // échafaudage
    ctx.strokeStyle = '#d9822b'; ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const fx = x + 0.1 + (w - 0.2) * i / 3;
      line3(fx, y + d - 0.1, 0, fx, y + d - 0.1, h);
      const fy = y + 0.1 + (d - 0.2) * i / 3;
      line3(x + w - 0.1, fy, 0, x + w - 0.1, fy, h);
    }
    for (let k = 1; k <= 3; k++) { line3(x + 0.1, y + d - 0.1, h * k / 3, x + w - 0.1, y + d - 0.1, h * k / 3); line3(x + w - 0.1, y + 0.1, h * k / 3, x + w - 0.1, y + d - 0.1, h * k / 3); }
    // grue
    const cx = x + 0.2, cy = y + 0.2, ch = h + 30;
    ctx.strokeStyle = '#f2c21b'; ctx.lineWidth = 2;
    line3(cx, cy, 0, cx, cy, ch);
    const ang = R.time * 0.5 + b.seed;
    const ex = cx + Math.cos(ang) * (w * 0.9), ey = cy + Math.sin(ang) * (d * 0.9);
    ctx.lineWidth = 1.6; line3(cx - Math.cos(ang) * 0.3, cy - Math.sin(ang) * 0.3, ch, ex, ey, ch);
    ctx.strokeStyle = '#555'; ctx.lineWidth = 0.8; line3(ex, ey, ch, ex, ey, ch - 16 - Math.sin(R.time) * 6);
    const hk = P(ex, ey, ch - 16 - Math.sin(R.time) * 6); ctx.fillStyle = '#8a5a2b'; ctx.fillRect(hk[0] - 3, hk[1], 6, 4);
    if (b.queued) { const a = P(x + w / 2, y + d / 2, h + 20); bubble(a[0], a[1], '⏳'); }
  }

  // ---------- bâtiments posés ----------
  const DRAW = {};
  DRAW.wind = (b, d) => {
    const cx = b.x + 0.5, cy = b.y + 0.5;
    if (!L) { diamond(b.x, b.y, '#9fd68a', 0.1); cyl(cx, cy, 0.1, 0, 4, '#d0d4d8'); }
    const [X, Y] = P(cx, cy, 0);
    if (!L) {
      ctx.fillStyle = 'rgba(20,40,20,0.2)'; ctx.beginPath(); ctx.ellipse(X + 18, Y + 6, 22, 5, 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#f1f3f5'; ctx.beginPath(); ctx.moveTo(X - 2.5, Y); ctx.lineTo(X + 2.5, Y); ctx.lineTo(X + 1.2, Y - 62); ctx.lineTo(X - 1.2, Y - 62); ctx.fill();
      ctx.fillStyle = '#dfe3e6'; ctx.fillRect(X - 4, Y - 66, 8, 5);
      const a = R.time * (b.prog > 0 ? 0 : 3) + b.seed;
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#c7ccd1'; ctx.lineWidth = 0.6;
      for (let i = 0; i < 3; i++) {
        const t = a + i * 2.094;
        ctx.beginPath(); ctx.moveTo(X, Y - 63);
        ctx.lineTo(X + Math.cos(t) * 26 + Math.cos(t + 1.57) * 2, Y - 63 + Math.sin(t) * 26 + Math.sin(t + 1.57) * 2);
        ctx.lineTo(X + Math.cos(t) * 26, Y - 63 + Math.sin(t) * 26);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(X, Y - 63, 2, 0, 7); ctx.fill();
    } else if (Math.sin(R.time * 2 + b.seed) > 0.3) { ctx.fillStyle = '#ff3b3b'; ctx.fillRect(X - 2, Y - 69, 4, 3); }
  };
  DRAW.goldwind = (b, d) => {
    const cx = b.x + 0.5, cy = b.y + 0.5;
    const [X, Y] = P(cx, cy, 0);
    if (L) { glow(X, Y - 63, 30, 'rgba(255,215,80,0.5)'); return; }
    diamond(b.x, b.y, '#f7e9a8', 0.1);
    ctx.fillStyle = '#e0b43a'; ctx.beginPath(); ctx.moveTo(X - 3, Y); ctx.lineTo(X + 3, Y); ctx.lineTo(X + 1.4, Y - 64); ctx.lineTo(X - 1.4, Y - 64); ctx.fill();
    const a = R.time * 4;
    ctx.fillStyle = '#ffd94a';
    for (let i = 0; i < 3; i++) {
      const t = a + i * 2.094; ctx.beginPath(); ctx.moveTo(X, Y - 64);
      ctx.lineTo(X + Math.cos(t) * 28 + Math.cos(t + 1.57) * 3, Y - 64 + Math.sin(t) * 28 + Math.sin(t + 1.57) * 3); ctx.lineTo(X + Math.cos(t) * 28, Y - 64 + Math.sin(t) * 28); ctx.fill();
    }
    if (Math.random() < 0.1) R.parts.push({ x: X + (Math.random() - 0.5) * 40, y: Y - 64 + (Math.random() - 0.5) * 40, vx: 0, vy: -6, life: 0, max: 1, r: 1.5, kind: 'spark' });
  };
  DRAW.coal = (b) => {
    const x = b.x, y = b.y;
    if (!L) { for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) diamond(x + i, y + j, '#a49c8e', 0.02); }
    shadow(x + 0.3, y + 0.8, 2, 1.9, 40);
    box(x + 0.3, y + 0.9, 1.9, 1.8, 0, 34, '#8f6b5a');
    windows(x + 0.3, y + 0.9, 1.9, 1.8, 0, 34, 3, 6, b.seed, { dark: '#4a3a33', litRate: 0.5, lit: '#ffbe6b' });
    roofGable(x + 0.3, y + 0.9, 1.9, 1.8, 34, 10, '#5d5f63', true);
    if (!L) { cyl(x + 0.6, y + 0.4, 0.17, 0, 80, '#b45b46'); cyl(x + 1.4, y + 0.4, 0.17, 0, 80, '#b45b46'); }
    if (!L) { const a = P(x + 0.6, y + 0.4, 70); ctx.fillStyle = '#eee'; ctx.fillRect(a[0] - 7, a[1], 14, 4); const c = P(x + 1.4, y + 0.4, 70); ctx.fillRect(c[0] - 7, c[1], 14, 4); }
    if (!L) { box(x + 2.3, y + 1.6, 0.6, 1.2, 0, 8, '#3a3a3a', '#222'); } // tas de charbon
    if (b.prog <= 0) { smoke(x + 0.6, y + 0.4, 82, 0.35, true); smoke(x + 1.4, y + 0.4, 82, 0.35, true); }
  };
  DRAW.solar = (b) => {
    const x = b.x, y = b.y;
    if (!L) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) diamond(x + i, y + j, '#a9d494', 0.02);
    if (L) return;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
      const px = x + 0.12 + i * 0.62, py = y + 0.12 + j * 0.45;
      poly([P(px, py, 4), P(px + 0.5, py, 4), P(px + 0.5, py + 0.32, 10), P(px, py + 0.32, 10)], '#2a4d86');
      ctx.strokeStyle = 'rgba(160,200,255,0.5)'; ctx.lineWidth = 0.6; line3(px + 0.25, py, 4, px + 0.25, py + 0.32, 10);
      const gl = Math.sin(R.time * 0.8 - i - j) > 0.92;
      if (gl) poly([P(px + 0.1, py + 0.05, 5), P(px + 0.3, py + 0.05, 5), P(px + 0.3, py + 0.2, 8), P(px + 0.1, py + 0.2, 8)], 'rgba(255,255,255,0.6)');
    }
  };
  DRAW.nuclear = (b) => {
    const x = b.x, y = b.y;
    if (!L) for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) diamond(x + i, y + j, '#b7c0b5', 0.02);
    // tours de refroidissement
    const tower = (cx, cy) => {
      if (L) return;
      const [X, Y] = P(cx, cy, 0);
      const g = ctx.createLinearGradient(X - 30, 0, X + 30, 0);
      g.addColorStop(0, '#d7d9db'); g.addColorStop(0.5, '#f2f3f4'); g.addColorStop(1, '#a9acb0');
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(X - 28, Y); ctx.quadraticCurveTo(X - 12, Y - 40, X - 18, Y - 70); ctx.lineTo(X + 18, Y - 70); ctx.quadraticCurveTo(X + 12, Y - 40, X + 28, Y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7e8287'; ctx.beginPath(); ctx.ellipse(X, Y - 70, 18, 7, 0, 0, 7); ctx.fill();
      if (b.prog <= 0 && Math.random() < 0.5 * R.dt * 60) R.parts.push({ x: X + (Math.random() - 0.5) * 20, y: Y - 72, vx: 5, vy: -16, life: 0, max: 4, r: 9, c: 250, kind: 'smoke' });
    };
    tower(x + 0.8, y + 0.8);
    shadow(x + 1.4, y + 1.5, 1.4, 1.3, 40);
    box(x + 1.6, y + 1.6, 1.2, 1.2, 0, 30, '#e8ecef');
    if (!L) cyl(x + 2.2, y + 0.8, 0.45, 0, 40, '#dfe3e6', '#c2c7cc');
    if (!L) { const a = P(x + 2.2, y + 0.8, 40); ctx.fillStyle = '#c2c7cc'; ctx.beginPath(); ctx.ellipse(a[0], a[1] - 8, 20, 12, 0, Math.PI, 0); ctx.fill(); }
    windows(x + 1.6, y + 1.6, 1.2, 1.2, 0, 30, 2, 4, b.seed, { litRate: 0.6 });
    tower(x + 0.8, y + 2.3);
  };
  DRAW.fusion = (b) => {
    const x = b.x, y = b.y;
    const [X, Y] = P(x + 1.5, y + 1.5, 36);
    if (L) { glow(X, Y, 90, 'rgba(120,220,255,0.6)'); return; }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) diamond(x + i, y + j, '#c8d3de', 0.02);
    shadow(x + 0.3, y + 0.3, 2.4, 2.4, 40);
    cyl(x + 1.5, y + 1.5, 1.15, 0, 26, '#eef3f7', '#d7e2ea');
    ctx.strokeStyle = 'rgba(90,210,255,' + (0.7 + Math.sin(R.time * 4) * 0.3) + ')'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(X, Y - 2, 40, 18, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(X, Y - 2, 40, 18, 0, 0, 7); ctx.stroke();
    const g = ctx.createRadialGradient(X, Y - 8, 2, X, Y - 8, 22);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#9ff0ff'); g.addColorStop(1, 'rgba(80,200,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y - 8, 22, 0, 7); ctx.fill();
  };
  DRAW.watertower = (b) => {
    const cx = b.x + 0.5, cy = b.y + 0.5;
    if (L) return;
    diamond(b.x, b.y, '#a8cf96', 0.1);
    ctx.strokeStyle = '#7d858c'; ctx.lineWidth = 2;
    [[-0.22, -0.22], [0.22, -0.22], [0.22, 0.22], [-0.22, 0.22]].forEach(([dx, dy]) => line3(cx + dx, cy + dy, 0, cx + dx * 0.6, cy + dy * 0.6, 34));
    cyl(cx, cy, 0.32, 34, 22, '#5fb0e0', '#8dcaf0');
    const a = P(cx, cy, 56); ctx.fillStyle = '#4b9ccc'; ctx.beginPath(); ctx.ellipse(a[0], a[1], 14, 7, 0, Math.PI, 0); ctx.fill();
  };
  DRAW.pump = (b) => {
    const x = b.x, y = b.y;
    if (!L) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) diamond(x + i, y + j, '#b9c5c9', 0.02);
    shadow(x + 0.2, y + 0.2, 1.1, 1.1, 24);
    box(x + 0.2, y + 0.2, 1.1, 1.1, 0, 22, '#d8e4ea');
    windows(x + 0.2, y + 0.2, 1.1, 1.1, 0, 22, 1, 3, b.seed, { litRate: 0.7 });
    roofGable(x + 0.2, y + 0.2, 1.1, 1.1, 22, 8, '#3f7fb0', true);
    if (!L) { cyl(x + 1.55, y + 1.5, 0.22, 0, 12, '#6aa8d4'); cyl(x + 1.55, y + 0.6, 0.18, 0, 10, '#6aa8d4');
      ctx.strokeStyle = '#4c88b4'; ctx.lineWidth = 3; line3(x + 1.3, y + 0.75, 6, x + 1.9, y + 0.75, 6); line3(x + 1.3, y + 1.5, 6, x + 1.95, y + 1.95, 2); }
  };
  DRAW.waterplant = (b) => {
    const x = b.x, y = b.y;
    if (!L) for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) diamond(x + i, y + j, '#c3cdd0', 0.02);
    if (!L) {
      [[0.8, 0.8], [2.2, 0.8], [0.8, 2.2]].forEach(([cx, cy]) => {
        cyl(x + cx, y + cy, 0.55, 0, 8, '#b8c2c6');
        ellipseG(x + cx, y + cy, 0.48, 8, '#3fa2d8');
        const [X, Y] = P(x + cx, y + cy, 8); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1;
        const a = R.time; ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + Math.cos(a) * 20, Y + Math.sin(a) * 10); ctx.stroke();
      });
    }
    shadow(x + 1.7, y + 1.7, 1.1, 1.1, 30);
    box(x + 1.7, y + 1.7, 1.1, 1.1, 0, 26, '#e7eef2');
    windows(x + 1.7, y + 1.7, 1.1, 1.1, 0, 26, 2, 3, b.seed, { litRate: 0.6 });
  };
  DRAW.outlet = (b) => {
    if (L) return;
    const x = b.x, y = b.y;
    diamond(x, y, '#9a9384', 0.05);
    box(x + 0.25, y + 0.25, 0.5, 0.5, 0, 8, '#7d7368');
    cyl(x + 0.5, y + 0.5, 0.12, 8, 4, '#555');
    // écoulement brunâtre animé
    const [X, Y] = P(x + 0.5, y + 0.5, 4);
    ctx.fillStyle = 'rgba(120,95,50,0.5)';
    for (let i = 0; i < 3; i++) { const t = (R.time * 0.5 + i / 3) % 1; ctx.beginPath(); ctx.ellipse(X + 14 + t * 20, Y + 6 + t * 10, 4 + t * 8, 2 + t * 4, 0, 0, 7); ctx.fill(); }
  };
  DRAW.sewage = (b) => {
    const x = b.x, y = b.y;
    if (!L) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) diamond(x + i, y + j, '#b8b4a6', 0.02);
    if (!L) {
      [[0.55, 0.55], [1.45, 0.55], [0.55, 1.45]].forEach(([cx, cy], i) => {
        cyl(x + cx, y + cy, 0.4, 0, 8, '#a0a8ab'); ellipseG(x + cx, y + cy, 0.34, 8, i === 2 ? '#5f9fb0' : '#7b8a5a');
        const [X, Y] = P(x + cx, y + cy, 8); ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1.2; const a = R.time * 0.8 + i;
        ctx.beginPath(); ctx.moveTo(X - Math.cos(a) * 14, Y - Math.sin(a) * 7); ctx.lineTo(X + Math.cos(a) * 14, Y + Math.sin(a) * 7); ctx.stroke();
      });
    }
    box(x + 1.15, y + 1.15, 0.7, 0.7, 0, 16, '#e3e0d6');
    windows(x + 1.15, y + 1.15, 0.7, 0.7, 0, 16, 1, 2, b.seed, { litRate: 0.6 });
  };
  DRAW.sewagebig = (b) => {
    const x = b.x, y = b.y;
    if (!L) for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) diamond(x + i, y + j, '#b8b4a6', 0.02);
    if (!L) [[0.7, 0.7], [1.7, 0.6], [2.4, 1.4], [0.7, 1.8], [1.6, 2.4]].forEach(([cx, cy], i) => {
      cyl(x + cx, y + cy, 0.42, 0, 9, '#a0a8ab'); ellipseG(x + cx, y + cy, 0.36, 9, i > 2 ? '#5fa7b8' : '#86915e');
    });
    box(x + 2.1, y + 2.1, 0.8, 0.8, 0, 22, '#e3e0d6');
    windows(x + 2.1, y + 2.1, 0.8, 0.8, 0, 22, 2, 2, b.seed, { litRate: 0.6 });
  };
  DRAW.landfill = (b) => {
    if (L) return;
    const x = b.x, y = b.y;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) diamond(x + i, y + j, '#9c8f74', 0.02);
    const piles = [[0.6, 0.6, '#8a7d62'], [1.3, 0.7, '#7c8a5a'], [0.8, 1.4, '#9a6a5a'], [1.4, 1.4, '#6f7a8a']];
    piles.forEach(([cx, cy, c]) => {
      const [X, Y] = P(x + cx, y + cy, 0);
      ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(X, Y, 20, 9, 0, Math.PI, 0); ctx.quadraticCurveTo(X, Y - 26, X - 20, Y); ctx.fill();
      ctx.fillStyle = shade(c, 1.2); ctx.fillRect(X - 6, Y - 10, 4, 3); ctx.fillStyle = '#d0453a'; ctx.fillRect(X + 3, Y - 7, 3, 3);
    });
    ctx.strokeStyle = '#ccc'; ctx.lineWidth = 0.8;
    line3(x + 0.05, y + 1.95, 0, x + 1.95, y + 1.95, 0); line3(x + 1.95, y + 0.05, 0, x + 1.95, y + 1.95, 0);
    // mouettes
    const [X, Y] = P(x + 1, y + 1, 40);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 2; i++) { const a = R.time * 1.5 + i * 3; const bx = X + Math.cos(a) * 26, by = Y + Math.sin(a) * 10; const f = Math.sin(R.time * 10 + i) * 3;
      ctx.beginPath(); ctx.moveTo(bx - 5, by - f); ctx.lineTo(bx, by); ctx.lineTo(bx + 5, by - f); ctx.stroke(); }
  };
  DRAW.incinerator = (b) => {
    const x = b.x, y = b.y;
    if (!L) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) diamond(x + i, y + j, '#aaa498', 0.02);
    shadow(x + 0.2, y + 0.5, 1.5, 1.3, 30);
    box(x + 0.2, y + 0.6, 1.5, 1.2, 0, 26, '#8d9aa4');
    windows(x + 0.2, y + 0.6, 1.5, 1.2, 0, 26, 2, 4, b.seed, { litRate: 0.6, lit: '#ffb36b' });
    if (!L) { cyl(x + 1.5, y + 0.35, 0.16, 0, 70, '#c0c5ca'); const a = P(x + 1.5, y + 0.35, 62); ctx.fillStyle = '#e74c3c'; ctx.fillRect(a[0] - 7, a[1], 14, 3); }
    if (b.prog <= 0) smoke(x + 1.5, y + 0.35, 72, 0.2);
  };
  DRAW.recycling = (b) => {
    const x = b.x, y = b.y;
    if (!L) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) diamond(x + i, y + j, '#b9c4a8', 0.02);
    shadow(x + 0.15, y + 0.15, 1.7, 1.2, 26);
    box(x + 0.15, y + 0.15, 1.7, 1.2, 0, 22, '#4fa86a');
    roofGable(x + 0.15, y + 0.15, 1.7, 1.2, 22, 8, '#e8eef0', true);
    if (!L) { ['#3a7bd5', '#f5c518', '#2ecc71', '#95a5a6'].forEach((c, i) => box(x + 0.2 + i * 0.42, y + 1.5, 0.32, 0.32, 0, 10, c)); }
    windows(x + 0.15, y + 0.15, 1.7, 1.2, 0, 22, 1, 4, b.seed, { litRate: 0.6 });
  };
  function serviceBase(b, ground) { if (!L) for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) diamond(b.x + i, b.y + j, ground || '#cfc9bb', 0.02); }
  DRAW.police = (b) => {
    const x = b.x, y = b.y; serviceBase(b);
    shadow(x + 0.2, y + 0.2, 1.6, 1.1, 28);
    box(x + 0.2, y + 0.2, 1.6, 1.1, 0, 26, '#e9edf2');
    windows(x + 0.2, y + 0.2, 1.6, 1.1, 0, 26, 2, 4, b.seed, { litRate: 0.8 });
    if (!L) { box(x + 0.2, y + 0.2, 1.6, 1.1, 26, 4, '#2b5ea8'); const a = P(x + 1.0, y + 1.3, 20); ctx.fillStyle = '#2b5ea8'; ctx.fillRect(a[0] - 12, a[1] - 4, 24, 6);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 5px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('POLICE', a[0], a[1] + 1); }
    parkedCar(x + 0.6, y + 1.65, '#ffffff', '#2b5ea8'); parkedCar(x + 1.3, y + 1.65, '#ffffff', '#2b5ea8');
    const s = P(x + 0.6, y + 1.65, 9);
    if (Math.sin(R.time * 8) > 0) { if (L) glow(s[0], s[1], 14, 'rgba(60,120,255,0.8)'); else { ctx.fillStyle = '#3d7bff'; ctx.fillRect(s[0] - 1, s[1] - 2, 3, 2); } }
    else { if (L) glow(s[0], s[1], 14, 'rgba(255,50,50,0.8)'); else { ctx.fillStyle = '#ff3d3d'; ctx.fillRect(s[0] - 1, s[1] - 2, 3, 2); } }
  };
  DRAW.fire = (b) => {
    const x = b.x, y = b.y; serviceBase(b);
    shadow(x + 0.2, y + 0.2, 1.6, 1.2, 30);
    box(x + 0.2, y + 0.2, 1.6, 1.2, 0, 28, '#c0392b');
    if (!L) {
      for (let i = 0; i < 3; i++) poly([P(x + 0.35 + i * 0.48, y + 1.4, 0), P(x + 0.72 + i * 0.48, y + 1.4, 0), P(x + 0.72 + i * 0.48, y + 1.4, 16), P(x + 0.35 + i * 0.48, y + 1.4, 16)], '#ececec');
      box(x + 1.45, y + 0.3, 0.3, 0.3, 28, 14, '#a83226');
    }
    windows(x + 0.2, y + 0.2, 1.6, 1.2, 18, 10, 1, 4, b.seed, { litRate: 0.8 });
    parkedCar(x + 0.7, y + 1.75, '#e02a1d', '#e02a1d', true);
  };
  DRAW.clinic = (b) => {
    const x = b.x, y = b.y; serviceBase(b, '#d9e2d3');
    shadow(x + 0.25, y + 0.25, 1.5, 1.5, 26);
    box(x + 0.25, y + 0.25, 1.5, 1.5, 0, 24, '#f5f7f8');
    windows(x + 0.25, y + 0.25, 1.5, 1.5, 0, 24, 2, 4, b.seed, { dark: '#7fb3d5', litRate: 0.8 });
    if (!L) { cross(x + 1, y + 1, 26); }
  };
  function cross(cx, cy, z) {
    const [X, Y] = P(cx, cy, z);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(X, Y, 12, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e53935'; ctx.fillRect(X - 7, Y - 1.5, 14, 3); ctx.fillRect(X - 1.5, Y - 4.5, 3, 9);
  }
  DRAW.hospital = (b) => {
    const x = b.x, y = b.y; serviceBase(b, '#d9e2d3');
    shadow(x + 0.3, y + 0.3, 2.4, 2.4, 50);
    box(x + 0.3, y + 0.3, 2.4, 1.2, 0, 30, '#f2f5f7');
    windows(x + 0.3, y + 0.3, 2.4, 1.2, 0, 30, 3, 7, b.seed, { dark: '#7fb3d5', litRate: 0.8 });
    box(x + 0.3, y + 1.5, 1.2, 1.2, 0, 52, '#e9eef1');
    windows(x + 0.3, y + 1.5, 1.2, 1.2, 0, 52, 5, 3, b.seed + 1, { dark: '#7fb3d5', litRate: 0.8 });
    if (!L) { const [X, Y] = P(x + 0.9, y + 2.1, 53); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(X, Y, 14, 7, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('H', X, Y + 3); cross(x + 2.2, y + 0.9, 32); }
  };
  DRAW.school = (b) => {
    const x = b.x, y = b.y; serviceBase(b, '#c9d9b8');
    if (!L) { poly([P(x + 1.2, y + 1.1, 0), P(x + 1.9, y + 1.1, 0), P(x + 1.9, y + 1.9, 0), P(x + 1.2, y + 1.9, 0)], '#d56b4b');
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8; line3(x + 1.55, y + 1.1, 0, x + 1.55, y + 1.9, 0); }
    shadow(x + 0.15, y + 0.15, 1.7, 0.9, 24);
    box(x + 0.15, y + 0.15, 1.7, 0.9, 0, 22, '#e8a35f');
    windows(x + 0.15, y + 0.15, 1.7, 0.9, 0, 22, 2, 5, b.seed, { litRate: 0.4 });
    roofGable(x + 0.1, y + 0.1, 1.8, 1, 22, 9, '#8c3b2c', true);
    box(x + 0.15, y + 1.05, 0.8, 0.8, 0, 16, '#e8a35f');
    windows(x + 0.15, y + 1.05, 0.8, 0.8, 0, 16, 1, 2, b.seed + 3, { litRate: 0.4 });
    if (!L) { const a = P(x + 1.0, y + 1.05, 30); ctx.strokeStyle = '#888'; ctx.beginPath(); ctx.moveTo(a[0], a[1] + 10); ctx.lineTo(a[0], a[1] - 12); ctx.stroke();
      ctx.fillStyle = '#2e5fcc'; ctx.fillRect(a[0], a[1] - 12, 5, 6); ctx.fillStyle = '#fff'; ctx.fillRect(a[0] + 5, a[1] - 12, 5, 6); ctx.fillStyle = '#e53935'; ctx.fillRect(a[0] + 10, a[1] - 12, 5, 6); }
  };
  DRAW.university = (b) => {
    const x = b.x, y = b.y; serviceBase(b, '#bcd6a8');
    shadow(x + 0.3, y + 0.3, 2.4, 1.4, 40);
    box(x + 0.3, y + 0.3, 2.4, 1.4, 0, 36, '#efe4cf');
    windows(x + 0.3, y + 0.3, 2.4, 1.4, 0, 36, 3, 7, b.seed, { litRate: 0.5 });
    if (!L) {
      for (let i = 0; i < 5; i++) cyl(x + 0.55 + i * 0.5, y + 1.85, 0.06, 0, 30, '#f7f2e8');
      poly([P(x + 0.3, y + 1.7, 30), P(x + 2.7, y + 1.7, 30), P(x + 2.7, y + 2.0, 30), P(x + 0.3, y + 2.0, 30)], '#e6dcc6');
      roofGable(x + 0.3, y + 1.7, 2.4, 0.3, 30, 10, '#d7ccb4', true);
      cyl(x + 1.5, y + 1.0, 0.4, 36, 10, '#c7b99c');
      const a = P(x + 1.5, y + 1.0, 46); ctx.fillStyle = '#5b8c6a'; ctx.beginPath(); ctx.ellipse(a[0], a[1], 18, 9, 0, Math.PI, 0); ctx.quadraticCurveTo(a[0], a[1] - 30, a[0] - 18, a[1]); ctx.fill();
    }
    if (!L) { tree(x + 0.4, y + 2.6, 1, 0.8, 0.1); tree(x + 2.6, y + 2.6, 1, 0.8, 0.5); tree(x + 2.7, y + 0.3, 0, 0.8, 0.7); }
  };
  function parkGround(b) {
    if (L) return;
    for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) diamond(b.x + i, b.y + j, '#79c96a', 0.0);
  }
  DRAW.park = (b) => {
    parkGround(b);
    if (L) { const a = P(b.x + 0.5, b.y + 0.5, 14); glow(a[0], a[1], 16, 'rgba(255,220,140,0.5)'); return; }
    const x = b.x, y = b.y;
    ctx.strokeStyle = '#e5d6ae'; ctx.lineWidth = 3; line3(x, y + 0.5, 0, x + 1, y + 0.5, 0); line3(x + 0.5, y, 0, x + 0.5, y + 1, 0);
    tree(x + 0.25, y + 0.25, 1, 0.75, hash(b.seed, 1, 0)); tree(x + 0.78, y + 0.22, 0, 0.7, 0.4); tree(x + 0.22, y + 0.8, 2, 0.7, 0.2); tree(x + 0.8, y + 0.78, 1, 0.7, 0.9);
    const a = P(x + 0.55, y + 0.62, 0); ctx.fillStyle = '#8a5a2b'; ctx.fillRect(a[0] - 4, a[1] - 3, 8, 2);
  };
  DRAW.plaza = (b) => {
    const x = b.x, y = b.y;
    if (L) { const a = P(x + 0.5, y + 0.5, 10); glow(a[0], a[1], 22, 'rgba(140,210,255,0.5)'); return; }
    diamond(x, y, '#e3dccb'); diamond(x, y, '#d6ccb6', 0.15);
    cyl(x + 0.5, y + 0.5, 0.28, 0, 4, '#c9c1ae'); ellipseG(x + 0.5, y + 0.5, 0.24, 4, '#58b6ea');
    cyl(x + 0.5, y + 0.5, 0.04, 4, 10, '#c9c1ae');
    if (Math.random() < 0.6) { const [X, Y] = P(x + 0.5, y + 0.5, 14); R.parts.push({ x: X, y: Y, vx: (Math.random() - 0.5) * 18, vy: -22, life: 0, max: 0.6, r: 1.2, kind: 'drop', g: 80 }); }
    tree(x + 0.1, y + 0.9, 1, 0.5, 0.3); tree(x + 0.9, y + 0.1, 1, 0.5, 0.6);
  };
  DRAW.playground = (b) => {
    parkGround(b); if (L) return;
    const x = b.x, y = b.y;
    diamond(x, y, '#e8c88a', 0.2);
    box(x + 0.25, y + 0.25, 0.25, 0.25, 0, 14, '#e74c3c'); poly([P(x + 0.5, y + 0.3, 12), P(x + 0.5, y + 0.45, 12), P(x + 0.85, y + 0.45, 1), P(x + 0.85, y + 0.3, 1)], '#f1c40f');
    ctx.strokeStyle = '#3498db'; ctx.lineWidth = 1.5; line3(x + 0.3, y + 0.7, 0, x + 0.3, y + 0.7, 14); line3(x + 0.7, y + 0.7, 0, x + 0.7, y + 0.7, 14); line3(x + 0.3, y + 0.7, 14, x + 0.7, y + 0.7, 14);
    const sw = Math.sin(R.time * 3) * 0.08; ctx.strokeStyle = '#555'; ctx.lineWidth = 0.6; line3(x + 0.5, y + 0.7, 14, x + 0.5 + sw, y + 0.7, 5);
    tree(x + 0.85, y + 0.85, 1, 0.55, 0.5);
  };
  DRAW.bigpark = (b) => {
    parkGround(b);
    const x = b.x, y = b.y;
    if (L) { [[0.4, 1], [1.6, 1]].forEach(([dx, dy]) => { const a = P(x + dx, y + dy, 14); glow(a[0], a[1], 18, 'rgba(255,220,140,0.45)'); }); return; }
    ctx.fillStyle = '#4fb0e0'; const c = P(x + 1.25, y + 1.25, 0); ctx.beginPath(); ctx.ellipse(c[0], c[1], 26, 12, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(c[0], c[1], 26, 12, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#e5d6ae'; ctx.lineWidth = 3; ctx.beginPath(); const p1 = P(x, y + 0.6, 0), p2 = P(x + 1, y + 0.7, 0), p3 = P(x + 2, y + 0.4, 0);
    ctx.moveTo(p1[0], p1[1]); ctx.quadraticCurveTo(p2[0], p2[1], p3[0], p3[1]); ctx.stroke();
    // canard
    const dk = P(x + 1.25 + Math.cos(R.time * 0.4) * 0.3, y + 1.25 + Math.sin(R.time * 0.4) * 0.3, 0); ctx.fillStyle = '#fff'; ctx.fillRect(dk[0] - 2, dk[1] - 2, 4, 3); ctx.fillStyle = '#f39c12'; ctx.fillRect(dk[0] + 2, dk[1] - 2, 1.5, 1);
    [[0.3, 0.3, 1], [0.9, 0.2, 0], [1.7, 0.3, 1], [0.3, 1.3, 2], [0.4, 1.8, 0], [1.8, 1.7, 1], [1.8, 1.1, 0]].forEach(([dx, dy, k], i) => tree(x + dx, y + dy, k, 0.85, i * 0.13));
  };
  DRAW.stadium = (b) => stadiumDraw(b, '#d8dde2', '#3a9a4f', false);
  DRAW.arena = (b) => stadiumDraw(b, '#f0f3f6', '#2f9a48', true);
  function stadiumDraw(b, col, pitch, gold) {
    const x = b.x, y = b.y; serviceBase(b, '#c5c9c2');
    const [X, Y] = P(x + 2, y + 2, 0);
    if (L) { [[0.3, 0.3], [3.7, 0.3], [0.3, 3.7], [3.7, 3.7]].forEach(([dx, dy]) => { const a = P(x + dx, y + dy, 60); glow(a[0], a[1], 40, 'rgba(255,255,230,0.7)'); }); return; }
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(X + 10, Y + 6, 120, 58, 0, 0, 7); ctx.fill();
    ctx.fillStyle = shade(col, 0.7); ctx.beginPath(); ctx.ellipse(X, Y, 118, 56, 0, 0, Math.PI); ctx.lineTo(X - 118, Y - 26); ctx.ellipse(X, Y - 26, 118, 56, 0, Math.PI, 0, true); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(X, Y - 26, 118, 56, 0, 0, 7); ctx.fill();
    ctx.fillStyle = gold ? '#c9a227' : '#b03a3a'; ctx.beginPath(); ctx.ellipse(X, Y - 24, 100, 47, 0, 0, 7); ctx.fill();
    ctx.fillStyle = pitch; ctx.beginPath(); ctx.ellipse(X, Y - 12, 70, 32, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(X, Y - 12, 14, 7, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X - 30, Y - 26); ctx.lineTo(X + 30, Y + 2); ctx.stroke();
    // foule animée
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; const jump = Math.sin(R.time * 6 + i) > 0.8 ? 2 : 0;
      ctx.fillStyle = ['#ffeb3b', '#e91e63', '#2196f3', '#fff'][i % 4]; ctx.fillRect(X + Math.cos(a) * 88, Y - 24 + Math.sin(a) * 41 - jump, 2, 2); }
    [[0.3, 0.3], [3.7, 0.3], [0.3, 3.7], [3.7, 3.7]].forEach(([dx, dy]) => { ctx.strokeStyle = '#888'; ctx.lineWidth = 2; line3(x + dx, y + dy, 0, x + dx, y + dy, 60); const a = P(x + dx, y + dy, 60); ctx.fillStyle = '#fffbe0'; ctx.fillRect(a[0] - 5, a[1] - 3, 10, 5); });
  }
  DRAW.wheel = (b) => {
    const x = b.x, y = b.y; serviceBase(b, '#d9d1c2');
    const [X, Y] = P(x + 1, y + 1, 52);
    const n = 12, r = 44, rot = R.time * 0.25;
    if (L) {
      for (let i = 0; i < n; i++) { const a = rot + i / n * 6.28; ctx.fillStyle = ['#ff4fa3', '#4fd1ff', '#ffe14f'][i % 3]; ctx.beginPath(); ctx.arc(X + Math.cos(a) * r, Y + Math.sin(a) * r, 3, 0, 7); ctx.fill(); }
      glow(X, Y, 60, 'rgba(255,120,200,0.25)'); return;
    }
    ctx.strokeStyle = '#7a8591'; ctx.lineWidth = 3; const f = P(x + 1, y + 1, 0);
    ctx.beginPath(); ctx.moveTo(f[0] - 26, f[1]); ctx.lineTo(X, Y); ctx.lineTo(f[0] + 26, f[1]); ctx.stroke();
    ctx.strokeStyle = '#e8ecf0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.stroke();
    ctx.lineWidth = 0.8;
    for (let i = 0; i < n; i++) {
      const a = rot + i / n * 6.28, cx = X + Math.cos(a) * r, cy = Y + Math.sin(a) * r;
      ctx.strokeStyle = '#c7ced6'; ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(cx, cy); ctx.stroke();
      ctx.fillStyle = ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71'][i % 4]; ctx.fillRect(cx - 4, cy, 8, 7);
    }
    ctx.fillStyle = '#555'; ctx.beginPath(); ctx.arc(X, Y, 4, 0, 7); ctx.fill();
  };
  DRAW.tower = (b) => {
    const x = b.x, y = b.y; serviceBase(b, '#d4d8dc');
    const [X, Y] = P(x + 1, y + 1, 0);
    if (L) { glow(X, Y - 150, 30, 'rgba(255,240,200,0.6)'); if (Math.sin(R.time * 2) > 0) { ctx.fillStyle = '#ff2a2a'; ctx.fillRect(X - 2, Y - 216, 4, 4); }
      for (let i = 0; i < 8; i++) { ctx.fillStyle = 'rgba(160,220,255,0.8)'; ctx.fillRect(X - 3 + Math.sin(R.time + i) * 2, Y - 20 - i * 15, 6, 3); } return; }
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(X + 40, Y + 8, 50, 8, 0.3, 0, 7); ctx.fill();
    const g = ctx.createLinearGradient(X - 10, 0, X + 10, 0); g.addColorStop(0, '#d8dde2'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#a5adb5');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X - 14, Y); ctx.lineTo(X + 14, Y); ctx.lineTo(X + 5, Y - 140); ctx.lineTo(X - 5, Y - 140); ctx.fill();
    ctx.fillStyle = '#7fc8ef'; ctx.beginPath(); ctx.ellipse(X, Y - 148, 22, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e6ebef'; ctx.beginPath(); ctx.ellipse(X, Y - 154, 22, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c9d0d6'; ctx.fillRect(X - 3, Y - 200, 6, 46); ctx.fillStyle = '#e0e0e0'; ctx.fillRect(X - 1, Y - 215, 2, 16);
  };
  DRAW.casino = (b) => {
    const x = b.x, y = b.y; serviceBase(b, '#3a3a4a');
    shadow(x + 0.15, y + 0.15, 1.7, 1.7, 40);
    box(x + 0.15, y + 0.15, 1.7, 1.7, 0, 34, '#5b2d7a');
    windows(x + 0.15, y + 0.15, 1.7, 1.7, 0, 34, 3, 5, b.seed, { dark: '#c9a227', lit: '#ffde59', litRate: 0.9 });
    if (!L) { box(x + 0.5, y + 0.5, 1, 1, 34, 14, '#c9a227'); }
    const [X, Y] = P(x + 1, y + 1.85, 30);
    const on = Math.sin(R.time * 5) > 0;
    if (L) glow(X, Y, 40, on ? 'rgba(255,60,200,0.6)' : 'rgba(255,220,60,0.6)');
    ctx.fillStyle = on ? '#ff3fd1' : '#ffd83f'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('CASINO', X, Y);
  };
  DRAW.airport = (b) => {
    const x = b.x, y = b.y; serviceBase(b, '#9fc58a');
    if (!L) {
      poly([P(x + 0.2, y + 2.6, 0.5), P(x + 3.8, y + 2.6, 0.5), P(x + 3.8, y + 3.5, 0.5), P(x + 0.2, y + 3.5, 0.5)], '#4a4f55');
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.setLineDash([5, 5]); line3(x + 0.3, y + 3.05, 1, x + 3.7, y + 3.05, 1); ctx.setLineDash([]);
    }
    box(x + 0.3, y + 0.3, 2.2, 1.2, 0, 22, '#e8edf1');
    windows(x + 0.3, y + 0.3, 2.2, 1.2, 0, 22, 1, 6, b.seed, { dark: '#6fb7e3', litRate: 0.9, mh: 0.1 });
    if (!L) { cyl(x + 3.2, y + 0.8, 0.15, 0, 50, '#e0e4e8'); cyl(x + 3.2, y + 0.8, 0.3, 50, 12, '#5ab0e0'); }
    // avion qui décolle
    const t = (R.time * 0.08 + b.seed * 0.001) % 1;
    const px = x + 0.3 + t * 5, pz = t > 0.5 ? (t - 0.5) * 300 : 2;
    const [X, Y] = P(px, y + 3.05, pz);
    if (L) { ctx.fillStyle = '#ff3b3b'; ctx.fillRect(X - 1, Y - 1, 3, 3); return; }
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; const sh = P(px + pz / 60, y + 3.05, 0); ctx.beginPath(); ctx.ellipse(sh[0], sh[1], 12, 4, 0.45, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(X, Y); ctx.rotate(0.46 - (t > 0.5 ? 0.25 : 0));
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-14, -2, 28, 4); ctx.fillStyle = '#2f6fb0'; ctx.fillRect(-14, -1, 28, 1);
    ctx.fillStyle = '#e8ecef'; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-8, -10); ctx.lineTo(-4, -10); ctx.lineTo(4, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-8, 10); ctx.lineTo(-4, 10); ctx.lineTo(4, 0); ctx.fill();
    ctx.fillStyle = '#e74c3c'; ctx.fillRect(-15, -6, 3, 6);
    ctx.restore();
  };
  DRAW.garden = (b) => {
    parkGround(b);
    const x = b.x, y = b.y;
    if (L) { const a = P(x + 1.5, y + 1.5, 30); glow(a[0], a[1], 50, 'rgba(160,255,200,0.4)'); return; }
    [[1, 1, 0.75, 34], [2.2, 1.6, 0.5, 24], [1.2, 2.3, 0.45, 20]].forEach(([cx, cy, r, h]) => {
      const [X, Y] = P(x + cx, y + cy, 0);
      const g = ctx.createRadialGradient(X - 10, Y - h, 2, X, Y - h / 2, r * 50);
      g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(120,200,220,0.55)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(X, Y, r * 45, r * 22, 0, 0, Math.PI); ctx.ellipse(X, Y, r * 45, h + r * 10, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(X, Y - h - r * 10); ctx.lineTo(X, Y); ctx.stroke();
      ctx.fillStyle = '#3e9a4a'; ctx.beginPath(); ctx.arc(X - 4, Y - 6, 5, 0, 7); ctx.arc(X + 6, Y - 4, 4, 0, 7); ctx.fill();
    });
    ['#ff6b9d', '#ffd166', '#c77dff', '#ff8c42'].forEach((c, i) => { for (let k = 0; k < 6; k++) { const a = P(x + 0.2 + k * 0.45, y + 0.2 + i * 0.1 + (i > 1 ? 2.3 : 0), 0); ctx.fillStyle = c; ctx.fillRect(a[0], a[1], 3, 3); } });
    tree(x + 2.7, y + 0.3, 1, 0.9, 0.2); tree(x + 0.3, y + 2.7, 1, 0.9, 0.5);
  };
  DRAW.arch = (b) => {
    const x = b.x, y = b.y; serviceBase(b, '#e3dccb');
    if (L) { const a = P(x + 1, y + 1, 30); glow(a[0], a[1], 50, 'rgba(255,220,150,0.5)'); return; }
    shadow(x + 0.4, y + 0.6, 1.2, 0.8, 50);
    box(x + 0.4, y + 0.7, 0.35, 0.6, 0, 40, '#efe6d2'); box(x + 1.25, y + 0.7, 0.35, 0.6, 0, 40, '#efe6d2');
    box(x + 0.35, y + 0.65, 1.3, 0.7, 40, 18, '#efe6d2');
    poly([P(x + 0.75, y + 1.3, 0), P(x + 1.25, y + 1.3, 0), P(x + 1.25, y + 1.3, 32), P(x + 0.75, y + 1.3, 32)], 'rgba(0,0,0,0.25)');
    ctx.strokeStyle = '#c9b98f'; ctx.lineWidth = 1; line3(x + 0.35, y + 1.35, 50, x + 1.65, y + 1.35, 50);
    const a = P(x + 1, y + 1, 60); ctx.fillStyle = '#d4af37'; ctx.fillRect(a[0] - 2, a[1] - 10, 4, 10);
  };
  function parkedCar(x, y, c1, c2, truck) {
    if (L) return;
    const l = truck ? 0.55 : 0.32;
    box(x, y, l, 0.18, 1, truck ? 8 : 5, c1);
    if (!truck) box(x + 0.08, y + 0.02, 0.16, 0.14, 6, 3, c2);
    else box(x + l - 0.15, y, 0.15, 0.18, 9, 3, '#ddd');
  }

  // bulle d'alerte
  function bubble(X, Y, icon) {
    if (L) return;
    const bob = Math.sin(R.time * 4) * 2;
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(X, Y - 12 + bob, 9, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X - 3, Y - 4 + bob); ctx.lineTo(X + 3, Y - 4 + bob); ctx.lineTo(X, Y + bob); ctx.fill();
    ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(icon, X, Y - 11.5 + bob);
    ctx.textBaseline = 'alphabetic';
  }
  function problemIcon(b) {
    if (b.fire) return '🔥';
    if (b.prog > 0) return null;
    if (b.comp < 0) return '🚗';
    if (!b.sv) return null;
    if (!b.sv.power) return '⚡';
    if (!b.sv.water) return '💧';
    if (!b.sv.sewage) return '🚽';
    if (!b.sv.garbage) return '🗑️';
    if (b.abandoned) return '🏚️';
    return null;
  }
  function bHeight(b) {
    if (b.t === 'Z') return [0, 22, 45, 120][b.lvl];
    return 40;
  }

  function drawBuilding(S, b) {
    const show = R.overlay && R.overlay.util;
    if (show && !L) ctx.globalAlpha = 0.8;
    if (b.t === 'Z') drawZoneBuilding(S, b);
    else {
      const d = CV.BUILDINGS[b.t];
      if (b.prog > 0) construction(b, 30);
      else (DRAW[b.t] || DRAW.police)(b, d);
    }
    ctx.globalAlpha = 1;
    if (!L && R.cam.zoom > 0.45) {
      const ic = problemIcon(b);
      if (ic && (b.t !== 'Z' || hash(b.seed, Math.floor(R.time / 3), 9) > 0.7 || ic === '🔥')) {
        const a = P(b.x + b.w / 2, b.y + b.h / 2, bHeight(b) + 6);
        bubble(a[0], a[1], ic);
      }
    }
  }

  // ---------- véhicules et piétons ----------
  const CAR_COLS = ['#e74c3c', '#3498db', '#f1c40f', '#ecf0f1', '#2c3e50', '#27ae60', '#e67e22', '#9b59b6', '#95a5a6', '#c0392b'];
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  function roadNeighbors(S, x, y) {
    const r = [];
    for (let i = 0; i < 4; i++) if (isRoad(S, x + DIRS[i][0], y + DIRS[i][1])) r.push(i);
    return r;
  }
  function updateAgents(S, dt) {
    const st = S.st;
    const roads = st.count.road || 0;
    if (!R._roadList || R._roadVer !== S._roadVer) {
      R._roadList = []; for (let k = 0; k < N * N; k++) if (S.road[k]) R._roadList.push(k);
      R._roadVer = S._roadVer;
    }
    const want = roads < 3 ? 0 : Math.min(180, Math.floor(roads * 0.5), 2 + Math.floor(st.pop / 7 + st.jobs / 12));
    const wantP = roads < 3 ? 0 : Math.min(140, Math.floor(st.pop / 6));
    const spawn = (arr, ped) => {
      const k = R._roadList[(Math.random() * R._roadList.length) | 0];
      if (k == null) return;
      const x = k % N, y = (k / N) | 0;
      const nb = roadNeighbors(S, x, y);
      if (!nb.length) return;
      const dir = nb[(Math.random() * nb.length) | 0];
      const r = Math.random();
      arr.push({ x, y, dir, t: Math.random(), sp: ped ? 0.35 + Math.random() * 0.2 : 0.9 + Math.random() * 0.8, col: ped ? pick(['#e74c3c', '#3498db', '#f1c40f', '#9b59b6', '#1abc9c', '#ecf0f1', '#e67e22'], r) : pick(CAR_COLS, r),
        kind: ped ? 0 : (r < 0.08 ? 2 : r < 0.18 ? 1 : 0), side: Math.random() < 0.5 ? 1 : -1, skin: pick(['#f1c27d', '#e0ac69', '#8d5524', '#ffdbac', '#c68642'], Math.random()) });
    };
    if (R.cars.length < want && Math.random() < 0.3) spawn(R.cars, false);
    if (R.cars.length > want) R.cars.pop();
    if (R.peds.length < wantP && Math.random() < 0.3) spawn(R.peds, true);
    if (R.peds.length > wantP) R.peds.pop();
    const move = (a, i, arr) => {
      if (!isRoad(S, a.x, a.y)) { arr.splice(i, 1); return; }
      a.t += a.sp * dt * (R.speedMul || 1);
      while (a.t >= 1) {
        a.t -= 1;
        const nx = a.x + DIRS[a.dir][0], ny = a.y + DIRS[a.dir][1];
        if (isRoad(S, nx, ny)) { a.x = nx; a.y = ny; }
        const nb = roadNeighbors(S, a.x, a.y);
        const back = (a.dir + 2) % 4;
        const opts = nb.filter(d => d !== back);
        a.dir = opts.length ? opts[(Math.random() * opts.length) | 0] : (nb.length ? back : a.dir);
      }
    };
    for (let i = R.cars.length - 1; i >= 0; i--) move(R.cars[i], i, R.cars);
    for (let i = R.peds.length - 1; i >= 0; i--) move(R.peds[i], i, R.peds);
  }
  function agentPos(a, lane) {
    const d = DIRS[a.dir];
    // trajet centre->centre ; lane = décalage à droite
    const fx = a.x + 0.5 + d[0] * (a.t - 0.5) * 1 + (-d[1]) * lane * -1;
    const fy = a.y + 0.5 + d[1] * (a.t - 0.5) * 1 + (d[0]) * lane * -1;
    return [fx, fy];
  }
  function drawCar(a) {
    const [fx, fy] = agentPos(a, 0.17);
    const d = DIRS[a.dir];
    const alongX = d[0] !== 0;
    const l = a.kind === 1 ? 0.42 : a.kind === 2 ? 0.55 : 0.3, w = a.kind === 2 ? 0.18 : 0.15;
    const bw = alongX ? l : w, bd = alongX ? w : l;
    const x0 = fx - bw / 2, y0 = fy - bd / 2;
    if (L) {
      const hx = fx + d[0] * l * 0.6, hy = fy + d[1] * l * 0.6;
      const [X, Y] = P(hx, hy, 3); ctx.drawImage(R.glowImg, X - 9, Y - 9, 18, 18);
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; poly([P(x0 + 0.03, y0 + 0.03, 0), P(x0 + bw + 0.03, y0 + 0.03, 0), P(x0 + bw + 0.03, y0 + bd + 0.03, 0), P(x0 + 0.03, y0 + bd + 0.03, 0)], 'rgba(0,0,0,0.22)');
    if (a.kind === 2) { // bus
      box(x0, y0, bw, bd, 1, 9, '#f5b82e');
      windows(x0, y0, bw, bd, 4, 4, 1, 3, 1, { litRate: 1, dark: '#2c3e50' });
    } else if (a.kind === 1) { // camionnette
      box(x0, y0, bw, bd, 1, 7, '#ecf0f1');
      const cx = alongX ? (d[0] > 0 ? x0 + bw - 0.12 : x0) : x0, cy = alongX ? y0 : (d[1] > 0 ? y0 + bd - 0.12 : y0);
      box(cx, cy, alongX ? 0.12 : bw, alongX ? bd : 0.12, 1, 6, a.col);
    } else {
      box(x0, y0, bw, bd, 1, 4, a.col);
      const s = 0.3;
      box(x0 + bw * s * 0.6, y0 + bd * s * 0.6, bw * (1 - s * 1.2), bd * (1 - s * 1.2), 5, 3, '#a9cce3');
    }
  }
  function drawPed(a) {
    const [fx, fy] = agentPos(a, 0.4 * a.side);
    const [X, Y] = P(fx, fy, 0);
    if (L) return;
    const step = Math.sin(R.time * 10 + a.x * 3 + a.y) * 1.2;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(X, Y, 2.5, 1.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#34495e'; ctx.fillRect(X - 1.2 + step * 0.3, Y - 3, 1, 3); ctx.fillRect(X + 0.2 - step * 0.3, Y - 3, 1, 3);
    ctx.fillStyle = a.col; ctx.fillRect(X - 1.6, Y - 7, 3.2, 4.2);
    ctx.fillStyle = a.skin; ctx.beginPath(); ctx.arc(X, Y - 8.5, 1.5, 0, 7); ctx.fill();
  }
  function lamp(x, y) {
    const [X, Y] = P(x, y, 0);
    if (L) { ctx.drawImage(R.glowImg, X - 22, Y - 34, 44, 44); return; }
    ctx.strokeStyle = '#4a4f55'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X, Y - 15); ctx.lineTo(X + 3, Y - 16); ctx.stroke();
    ctx.fillStyle = '#f5f0d0'; ctx.fillRect(X + 2, Y - 17, 3, 2);
  }

  // ---------- particules / ciel ----------
  function updateParts(dt) {
    for (let i = R.parts.length - 1; i >= 0; i--) {
      const p = R.parts[i];
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'smoke') { p.r += dt * 6; p.vx += dt * 2; }
      if (p.kind === 'drop') p.vy += (p.g || 60) * dt;
      if (p.kind === 'confetti') { p.vy += 40 * dt; p.rot = (p.rot || 0) + dt * 8; }
      if (p.life > p.max) R.parts.splice(i, 1);
    }
    if (R.parts.length > 700) R.parts.splice(0, R.parts.length - 700);
  }
  function drawParts() {
    for (const p of R.parts) {
      const a = 1 - p.life / p.max;
      if (p.kind === 'smoke') { ctx.fillStyle = 'rgba(' + p.c + ',' + p.c + ',' + p.c + ',' + (a * 0.45) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
      else if (p.kind === 'drop') { ctx.fillStyle = 'rgba(200,235,255,' + a + ')'; ctx.fillRect(p.x, p.y, 1.5, 1.5); }
      else if (p.kind === 'spark') { ctx.fillStyle = 'rgba(255,240,150,' + a + ')'; ctx.fillRect(p.x, p.y, 2, 2); }
      else if (p.kind === 'confetti') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col; ctx.globalAlpha = a; ctx.fillRect(-3, -1.5, 6, 3); ctx.restore(); ctx.globalAlpha = 1; }
      else if (p.kind === 'coin') { ctx.globalAlpha = a; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = p.col || '#ffd700'; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 3; ctx.strokeText(p.text, p.x, p.y); ctx.fillText(p.text, p.x, p.y); ctx.globalAlpha = 1; }
      else if (p.kind === 'dust') { ctx.fillStyle = 'rgba(200,180,140,' + (a * 0.6) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.life * 2), 0, 7); ctx.fill(); }
    }
  }
  R.burst = function (x, y, z, n, kind) {
    const [X, Y] = P(x, y, z || 0);
    for (let i = 0; i < n; i++) {
      if (kind === 'confetti') R.parts.push({ x: X, y: Y, vx: (Math.random() - 0.5) * 160, vy: -80 - Math.random() * 100, life: 0, max: 2, kind, col: pick(['#ff4f81', '#ffd93d', '#6bcB77', '#4d96ff', '#c77dff'], Math.random()) });
      else R.parts.push({ x: X + (Math.random() - 0.5) * 30, y: Y + (Math.random() - 0.5) * 12, vx: (Math.random() - 0.5) * 20, vy: -10 - Math.random() * 10, life: 0, max: 0.9, r: 3 + Math.random() * 3, kind: 'dust' });
    }
  };
  R.floatText = function (x, y, text, col) {
    const [X, Y] = P(x, y, 20);
    R.parts.push({ x: X, y: Y, vx: 0, vy: -30, life: 0, max: 1.4, kind: 'coin', text, col });
  };

  function initSky() {
    for (let i = 0; i < 7; i++) R.clouds.push({ x: Math.random() * N * TW - N * HW, y: Math.random() * N * TH, s: 0.6 + Math.random() * 0.9, v: 6 + Math.random() * 6 });
    for (let i = 0; i < 3; i++) R.birds.push({ x: Math.random() * 2000 - 1000, y: Math.random() * 800, v: 30 + Math.random() * 20, n: 3 + ((Math.random() * 4) | 0), ph: Math.random() * 6 });
    const g = document.createElement('canvas'); g.width = g.height = 64;
    const gc = g.getContext('2d');
    const rg = gc.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,230,160,0.9)'); rg.addColorStop(0.3, 'rgba(255,210,120,0.45)'); rg.addColorStop(1, 'rgba(255,200,100,0)');
    gc.fillStyle = rg; gc.fillRect(0, 0, 64, 64);
    R.glowImg = g;
  }
  function drawClouds(dt, shadowPass) {
    for (const c of R.clouds) {
      if (shadowPass) {
        c.x += c.v * dt;
        if (c.x > N * HW + 300) { c.x = -N * HW - 300; c.y = Math.random() * N * TH; }
        ctx.fillStyle = 'rgba(20,40,60,0.08)';
        ctx.beginPath(); ctx.ellipse(c.x + 60, c.y + 80, 90 * c.s, 40 * c.s, 0, 0, 7); ctx.fill();
      } else {
        const ca = CV.clamp(0.85 - R.cam.zoom, 0, 0.3);
        if (ca <= 0.02) continue;
        ctx.fillStyle = 'rgba(255,255,255,' + ca + ')';
        const X = c.x, Y = c.y - 260;
        [[0, 0, 50], [-45, 10, 34], [45, 8, 38], [15, -20, 34], [-20, -12, 30]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(X + dx * c.s, Y + dy * c.s, r * c.s, 0, 7); ctx.fill(); });
      }
    }
  }
  function drawBirds(dt) {
    ctx.strokeStyle = 'rgba(40,40,50,0.7)'; ctx.lineWidth = 1.2;
    for (const b of R.birds) {
      b.x += b.v * dt; if (b.x > N * HW + 500) { b.x = -N * HW - 500; b.y = Math.random() * N * TH; }
      for (let i = 0; i < b.n; i++) {
        const X = b.x - i * 12, Y = b.y - 200 + Math.abs(i - b.n / 2) * 6;
        const f = Math.sin(R.time * 9 + i + b.ph) * 3;
        ctx.beginPath(); ctx.moveTo(X - 5, Y - f); ctx.lineTo(X, Y); ctx.lineTo(X + 5, Y - f); ctx.stroke();
      }
    }
  }

  // ---------- jour / nuit ----------
  R.dayPhase = function () { return ((R.time / 240) + 0.33) % 1; };
  R.darkness = function (S) {
    if (!S.settings.daynight) return 0;
    const ph = R.dayPhase();
    return CV.clamp((Math.cos(ph * Math.PI * 2) * 0.5 + 0.5) * 1.5 - 0.55, 0, 1) * 0.62;
  };
  R.clock = function () { const h = R.dayPhase() * 24; return String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0'); };

  // ---------- overlays ----------
  function heatColor(v, invert) {
    v = CV.clamp(v, 0, 1); if (invert) v = 1 - v;
    const r = Math.round(255 * Math.min(1, 2 - v * 2)), g = Math.round(255 * Math.min(1, v * 2));
    return 'rgba(' + r + ',' + g + ',60,0.5)';
  }
  function drawOverlayTile(S, x, y) {
    const ov = R.overlay; if (!ov || !S._cov) return;
    const k = y * N + x;
    if (ov.util) {
      if (S.road[k]) diamond(x, y, ov.color, 0.3);
      return;
    }
    if (S.terrain[k] === T.WATER) return;
    const m = S._cov[ov.map];
    if (!m) return;
    let v = m[k];
    if (ov.map === 'pollution') v = v / 60;
    else if (ov.map === 'value') v = v / 100;
    diamond(x, y, heatColor(v, ov.invert));
  }
  function drawUtilFootprint(S, b) {
    const ov = R.overlay;
    const n = CV.needs(b), p = CV.produces(b);
    const res = ov.res;
    let col = null;
    if (p[res] > 0) col = 'rgba(80,160,255,0.75)';
    else if (n[res] > 0 && b.prog <= 0) col = b.sv && b.sv[res] ? 'rgba(70,210,90,0.6)' : 'rgba(255,60,60,0.7)';
    if (!col) return;
    for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) diamond(b.x + i, b.y + j, col, 0.05);
  }

  // ---------- caméra ----------
  R.screenToWorld = function (sx, sy) {
    const c = R.cam;
    return [(sx - R.W / 2) / c.zoom + c.x, (sy - R.H / 2) / c.zoom + c.y];
  };
  R.worldToTile = function (wx, wy) {
    const x = (wx / HW + wy / HH) / 2, y = (wy / HH - wx / HW) / 2;
    return [Math.floor(x), Math.floor(y), x, y];
  };
  R.screenToTile = function (sx, sy) { const [wx, wy] = R.screenToWorld(sx, sy); return R.worldToTile(wx, wy); };
  R.tileToScreen = function (x, y, z) {
    const [wx, wy] = P(x, y, z || 0); const c = R.cam;
    return [(wx - c.x) * c.zoom + R.W / 2, (wy - c.y) * c.zoom + R.H / 2];
  };
  R.clampCam = function () {
    const c = R.cam;
    c.zoom = CV.clamp(c.zoom, 0.35, 2.6);
    c.x = CV.clamp(c.x, -N * HW, N * HW);
    c.y = CV.clamp(c.y, 0, N * TH);
  };
  R.centerOn = function (x, y) { const [wx, wy] = P(x, y, 0); R.cam.x = wx; R.cam.y = wy; };

  // ---------- boucle de rendu ----------
  R.init = function (canvas) {
    R.canvas = canvas; ctx = canvas.getContext('2d');
    initSky();
    buildTreeSprites();
    R.resize();
  };
  R.resize = function () {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    R.dpr = dpr;
    R.W = window.innerWidth; R.H = window.innerHeight;
    R.canvas.width = Math.round(R.W * dpr); R.canvas.height = Math.round(R.H * dpr);
    R.canvas.style.width = R.W + 'px'; R.canvas.style.height = R.H + 'px';
  };

  R.draw = function (S, dt) {
    R.dt = dt; R.time += dt;
    const c = R.cam, dpr = R.dpr;
    const dark = R.darkness(S);
    // ciel / fond
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, R.H);
    const n = dark / 0.62;
    bg.addColorStop(0, mix('#8fd3ff', '#0d1633', n)); bg.addColorStop(1, mix('#d8f1ff', '#1b2a4a', n));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, R.W, R.H);

    const z = c.zoom * dpr;
    ctx.setTransform(z, 0, 0, z, dpr * (R.W / 2 - c.x * c.zoom), dpr * (R.H / 2 - c.y * c.zoom));

    // limites visibles
    const corners = [[0, 0], [R.W, 0], [0, R.H], [R.W, R.H]].map(([sx, sy]) => R.screenToTile(sx, sy));
    let x0 = Math.min(...corners.map(c2 => c2[0])) - 2, x1 = Math.max(...corners.map(c2 => c2[0])) + 2;
    let y0 = Math.min(...corners.map(c2 => c2[1])) - 2, y1 = Math.max(...corners.map(c2 => c2[1])) + 6;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(N - 1, x1 + 4); y1 = Math.min(N - 1, y1);
    const visible = (x, y) => {
      const [wx, wy] = P(x + 0.5, y + 0.5, 0);
      const sx = (wx - c.x) * c.zoom + R.W / 2, sy = (wy - c.y) * c.zoom + R.H / 2;
      return sx > -120 && sx < R.W + 120 && sy > -60 && sy < R.H + 300 * c.zoom;
    };

    // socle de la carte
    L = false;
    poly([P(0, 0, 0), P(N, 0, 0), P(N, N, 0), P(0, N, 0)], '#6bb85c');
    poly([P(0, N, 0), P(N, N, 0), P(N, N, -24), P(0, N, -24)], '#7a5a3a');
    poly([P(N, 0, 0), P(N, N, 0), P(N, N, -24), P(N, 0, -24)], '#5e4529');

    // terrain (cache par parcelle) + eau animée
    const zd = c.zoom * dpr;
    const tier = zd <= 0.7 ? 0.75 : zd <= 1.4 ? 1.5 : zd <= 2.6 ? 2.5 : 3.5;
    for (let cy = 0; cy < CHN; cy++) for (let cx = 0; cx < CHN; cx++) {
      if (cx * CC > x1 + 1 || cy * CC > y1 + 1 || cx * CC + CC < x0 - 1 || cy * CC + CC < y0 - 1) continue;
      const [wx, wy] = P(cx * CC + CC / 2, cy * CC + CC / 2, 0);
      const sx = (wx - c.x) * c.zoom + R.W / 2, sy = (wy - c.y) * c.zoom + R.H / 2;
      const rw = CC * HW * c.zoom + 20, rh = CC * HH * c.zoom + 20;
      if (sx + rw < 0 || sx - rw > R.W || sy + rh < 0 || sy - rh > R.H) continue;
      drawChunkCached(S, cx, cy, tier);
    }
    // libère la mémoire des parcelles hors écran
    R.frame = (R.frame || 0) + 1;
    if (R.frame % 60 === 0) for (let i = 0; i < chunkCache.length; i++) if (chunkCache[i] && chunkCache[i].used < R.frame - 120) chunkCache[i] = null;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!visible(x, y)) continue;
      if (c.zoom > 0.5) drawWaterAnim(S, x, y);
      if (R.overlay) drawOverlayTile(S, x, y);
    }
    // bordures des parcelles achetables
    drawChunkBorders(S);
    if (R.overlay && R.overlay.util) for (const b of Object.values(S.buildings)) drawUtilFootprint(S, b);
    drawClouds(dt, true);

    // objets triés en profondeur
    const objs = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * N + x;
      if (!visible(x, y)) continue;
      if (S.trees[k] && !S.bmap[k] && !S.road[k]) objs.push({ d: x + y + 0.5, f: 0, x, y, n: S.trees[k] });
      if (S.road[k] && S.terrain[k] !== T.WATER && (x * 7 + y * 3) % 5 === 0) objs.push({ d: x + y + 0.2, f: 3, x, y });
    }
    for (const b of Object.values(S.buildings)) {
      const cx = b.x + b.w - 1, cy = b.y + b.h - 1;
      if (cx < x0 - 4 || cy < y0 - 4 || b.x > x1 + 1 || b.y > y1 + 1) continue;
      objs.push({ d: cx + cy + 0.6, f: 1, b });
    }
    for (const a of R.cars) { const [fx, fy] = agentPos(a, 0.17); objs.push({ d: fx + fy - 1 + 0.4, f: 2, a }); }
    for (const a of R.peds) { const [fx, fy] = agentPos(a, 0.4 * a.side); objs.push({ d: fx + fy - 1 + 0.4, f: 4, a }); }
    objs.sort((a, b) => a.d - b.d);
    const drawObjs = () => {
      for (const o of objs) {
        if (o.f === 0) {
          if (L) continue;
          const h = hash(o.x, o.y, 4), locked = !CV.isUnlocked(S, o.x, o.y);
          const kind = S.terrain[o.y * N + o.x] === T.FOREST ? (h > 0.5 ? 0 : 1) : (h > 0.7 ? 2 : 1);
          if (locked) ctx.globalAlpha = 0.75;
          if (o.n >= 2) { tree(o.x + 0.3, o.y + 0.35, kind, 0.8, h); tree(o.x + 0.75, o.y + 0.7, (kind + 1) % 2, 0.9, h + 0.3); if (o.n >= 3) tree(o.x + 0.3, o.y + 0.8, kind, 0.7, h + 0.6); }
          else tree(o.x + 0.5, o.y + 0.5, kind, 0.9, h);
          ctx.globalAlpha = 1;
        } else if (o.f === 1) drawBuilding(S, o.b);
        else if (o.f === 2) drawCar(o.a);
        else if (o.f === 3) lamp(o.x + 0.05, o.y + 0.05);
        else if (o.f === 4) drawPed(o.a);
      }
    };
    drawObjs();
    drawPreview(S);
    drawParts();
    drawBirds(dt);
    drawClouds(dt, false);
    drawForSale(S);

    // nuit
    if (dark > 0.01) {
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'rgba(12,22,64,' + dark + ')'; ctx.fillRect(0, 0, R.W, R.H);
      const ph = R.dayPhase();
      const dusk = Math.max(0, 1 - Math.abs(ph - 0.77) * 14) + Math.max(0, 1 - Math.abs(ph - 0.23) * 14);
      if (dusk > 0) { ctx.fillStyle = 'rgba(255,130,60,' + (dusk * 0.18) + ')'; ctx.fillRect(0, 0, R.W, R.H); }
      ctx.restore();
      if (dark > 0.12) {
        L = true; ctx.globalAlpha = Math.min(0.62, (dark - 0.1) * 2);
        ctx.globalCompositeOperation = 'lighter';
        drawObjs();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1; L = false;
      }
    }
    // pluie
    if (R.weather > 0) {
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'rgba(60,70,90,' + (0.15 * R.weather) + ')'; ctx.fillRect(0, 0, R.W, R.H);
      ctx.strokeStyle = 'rgba(200,220,255,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 120 * R.weather; i++) {
        const rx = (hash(i, 1, 1) * R.W + R.time * 200) % R.W, ry = (hash(i, 2, 2) * R.H + R.time * 700) % R.H;
        ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 12);
      }
      ctx.stroke(); ctx.restore();
    }
    updateAgents(S, dt);
    updateParts(dt);
  };

  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = ((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t;
    const g = ((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t;
    const bb = (pa & 255) * (1 - t) + (pb & 255) * t;
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (bb | 0) + ')';
  }

  function drawChunkBorders(S) {
    const CH = N / CV.CHUNK, C = CV.CHUNK;
    ctx.lineWidth = 2;
    for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CH; cx++) {
      const c = cy * CH + cx;
      if (S.chunks[c]) continue;
      if (!CV.canBuyChunk(S, c)) continue;
      ctx.setLineDash([6, 5]);
      poly([P(cx * C + 0.1, cy * C + 0.1, 0), P(cx * C + C - 0.1, cy * C + 0.1, 0), P(cx * C + C - 0.1, cy * C + C - 0.1, 0), P(cx * C + 0.1, cy * C + C - 0.1, 0)], null, 'rgba(255,255,255,0.6)');
      ctx.setLineDash([]);
    }
  }
  function drawForSale(S) {
    if (R.cam.zoom < 0.4) return;
    const CH = N / CV.CHUNK, C = CV.CHUNK;
    for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CH; cx++) {
      const c = cy * CH + cx;
      if (S.chunks[c] || !CV.canBuyChunk(S, c)) continue;
      const [X, Y] = P(cx * C + C / 2, cy * C + C / 2, 0);
      ctx.fillStyle = '#7a5a3a'; ctx.fillRect(X - 1.5, Y - 26, 3, 26);
      ctx.fillStyle = 'rgba(255,255,255,0.95)'; roundRect(X - 30, Y - 42, 60, 20, 6); ctx.fill();
      ctx.fillStyle = '#2d7d46'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🔓 À VENDRE', X, Y - 28);
    }
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawPreview(S) {
    if (R.selected) {
      const b = R.selected;
      ctx.lineWidth = 2.5;
      poly([P(b.x, b.y, 0), P(b.x + b.w, b.y, 0), P(b.x + b.w, b.y + b.h, 0), P(b.x, b.y + b.h, 0)], 'rgba(255,255,255,0.15)', '#ffffff');
    }
    const pv = R.preview;
    if (!pv) return;
    if (pv.tiles) for (const t of pv.tiles) diamond(t.x, t.y, t.ok ? 'rgba(80,255,120,0.45)' : 'rgba(255,70,70,0.5)', 0.02);
    if (pv.building) {
      const { key, x, y, ok } = pv.building;
      const d = CV.BUILDINGS[key];
      if (d.r) {
        const [X, Y] = P(x + d.size[0] / 2, y + d.size[1] / 2, 0);
        ctx.fillStyle = 'rgba(120,200,255,0.12)'; ctx.strokeStyle = 'rgba(120,200,255,0.8)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(X, Y, d.r * 45, d.r * 22.6, 0, 0, 7); ctx.fill(); ctx.stroke();
      }
      for (let j = 0; j < d.size[1]; j++) for (let i = 0; i < d.size[0]; i++) diamond(x + i, y + j, ok ? 'rgba(80,255,120,0.5)' : 'rgba(255,70,70,0.55)', 0.02);
      ctx.globalAlpha = 0.75;
      const fake = { id: -1, t: key, x, y, w: d.size[0], h: d.size[1], lvl: 1, prog: 0, seed: 7, sv: { power: true } };
      (DRAW[key] || DRAW.police)(fake, d);
      ctx.globalAlpha = 1;
    }
  }
})();
