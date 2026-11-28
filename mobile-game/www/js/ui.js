'use strict';
/* =========================================================
   CITÉ VIVANTE — Interface utilisateur
   ========================================================= */
(function () {
  const $ = id => document.getElementById(id);
  const N = CV.N;
  const U = CV.UI = { tool: 'inspect', cat: null, speed: 1 };
  let S = null;

  const fmt = n => {
    const a = Math.abs(n);
    const s = a >= 1e6 ? (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace('.', ',') + ' M' : Math.round(a).toLocaleString('fr-FR');
    return (n < 0 ? '-' : '') + s;
  };
  U.fmt = fmt;
  const euro = p => p.toFixed(2).replace('.', ',') + ' €';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));

  // ---------- sons (WebAudio, synthétisés) ----------
  let actx = null;
  function sfx(type) {
    if (!S || !S.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const seq = {
        click: [[660, 0.04, 'sine', 0.05]],
        build: [[300, 0.06, 'square', 0.04], [450, 0.08, 'square', 0.035]],
        road: [[220, 0.03, 'triangle', 0.05]],
        coin: [[988, 0.07, 'sine', 0.06], [1319, 0.12, 'sine', 0.06]],
        error: [[180, 0.12, 'sawtooth', 0.04]],
        boom: [[90, 0.25, 'sawtooth', 0.06]],
        win: [[523, 0.1, 'triangle', 0.07], [659, 0.1, 'triangle', 0.07], [784, 0.1, 'triangle', 0.07], [1047, 0.25, 'triangle', 0.07]]
      }[type] || [];
      let t = actx.currentTime;
      seq.forEach(([f, d, w, v]) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = w; o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + d + 0.02);
        t += d * 0.9;
      });
    } catch (e) { /* audio indisponible */ }
  }
  U.sfx = sfx;
  function buzz(ms) { if (S && S.settings.haptics && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* */ } }

  // ---------- boîte de confirmation intégrée (remplace window.confirm) ----------
  U.ask = function (title, text, okLabel, onOk, danger) {
    let el = $('ask');
    if (!el) { el = document.createElement('div'); el.id = 'ask'; document.body.appendChild(el); }
    el.innerHTML = '<div class="ask-box"><h3>' + title + '</h3><p>' + text + '</p><div class="btns"><button class="btn" id="askNo">Annuler</button><button class="btn ' + (danger ? 'danger' : 'pri') + '" id="askOk">' + okLabel + '</button></div></div>';
    el.classList.remove('hidden');
    const close = () => el.classList.add('hidden');
    $('askNo').onclick = close;
    $('askOk').onclick = () => { close(); onOk(); };
    el.onpointerdown = e => { if (e.target === el) close(); };
  };

  // ---------- toasts ----------
  U.toast = function (text, cls) {
    const t = document.createElement('div');
    t.className = 'toast ' + (cls || '');
    t.textContent = text;
    $('toasts').appendChild(t);
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
    setTimeout(() => t.remove(), 3300);
  };

  // ---------- initialisation ----------
  U.init = function (state) {
    S = state;
    // catégories
    const cats = $('cats');
    cats.innerHTML = '';
    CV.CATEGORIES.forEach(c => {
      const b = document.createElement('button');
      b.className = 'cat'; b.dataset.cat = c.id;
      b.innerHTML = '<span>' + c.icon + '</span><small>' + c.name + '</small>';
      b.onclick = () => { sfx('click'); openCat(c.id); };
      cats.appendChild(b);
    });
    document.querySelectorAll('.tool').forEach(b => b.onclick = () => { sfx('click'); setTool(b.dataset.tool); });
    $('speed').querySelectorAll('button').forEach(b => b.onclick = () => setSpeed(+b.dataset.s));
    $('hintCancel').onclick = () => setTool('inspect');
    $('btnShop').onclick = () => openShop('offres');
    $('resGems').onclick = () => openShop('gemmes');
    $('resMoney').onclick = () => openShop('argent');
    $('btnMissions').onclick = openMissions;
    $('btnCity').onclick = () => openCity('budget');
    $('btnViews').onclick = openViews;
    $('btnFeed').onclick = openFeed;
    $('btnSettings').onclick = openSettings;
    $('cityBadge').onclick = () => openCity('stats');
    $('modalWrap').addEventListener('pointerdown', e => { if (e.target === $('modalWrap')) closeModal(); });
    setupInput();
    U.refreshHud(true);
  };
  U.setState = s => { S = s; };

  // ---------- outils ----------
  function setTool(t) {
    U.tool = t;
    document.querySelectorAll('.tool').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
    if (t === 'inspect' || t === 'bulldoze') {
      document.querySelectorAll('.cat').forEach(b => b.classList.remove('on'));
      $('tray').classList.add('hidden'); U.cat = null;
    }
    document.querySelectorAll('.card').forEach(c => c.classList.toggle('on', c.dataset.key === t));
    CV.R.preview = null;
    closeInfo();
    updateHint();
  }
  U.setTool = setTool;
  function updateHint(extra) {
    const t = U.tool, h = $('hint');
    h.classList.toggle('low', $('tray').classList.contains('hidden'));
    if (t === 'inspect') { h.classList.add('hidden'); return; }
    h.classList.remove('hidden');
    let txt;
    if (t === 'bulldoze') txt = '🚜 Touchez ou glissez pour démolir · 2 doigts pour bouger';
    else {
      const d = CV.BUILDINGS[t];
      if (d.drag === 'line') txt = '🛣️ Glissez pour tracer une route · 2 doigts pour bouger';
      else if (d.drag === 'rect') txt = d.icon + ' Glissez pour zoner une zone ' + d.name.toLowerCase();
      else txt = d.icon + ' Touchez la carte pour placer : ' + d.name + ' (' + fmt(d.cost) + ' §)';
    }
    $('hintText').textContent = extra || txt;
  }

  function openCat(id) {
    if (U.cat === id && !$('tray').classList.contains('hidden')) { $('tray').classList.add('hidden'); U.cat = null; document.querySelectorAll('.cat').forEach(b => b.classList.remove('on')); updateHint(); return; }
    U.cat = id;
    document.querySelectorAll('.cat').forEach(b => b.classList.toggle('on', b.dataset.cat === id));
    document.querySelectorAll('.tool').forEach(b => b.classList.remove('on'));
    renderTray();
    $('tray').classList.remove('hidden');
    const first = CV.BUILD_ORDER.find(k => CV.BUILDINGS[k].cat === id && CV.isAvailable(S, k));
    if (first && (id === 'route' || id === 'zones')) selectCard(first);
    else { U.tool = 'inspect'; CV.R.preview = null; updateHint(); }
  }
  function renderTray() {
    const inner = $('trayInner');
    inner.innerHTML = '';
    CV.BUILD_ORDER.filter(k => CV.BUILDINGS[k].cat === U.cat).forEach(k => {
      const d = CV.BUILDINGS[k];
      const av = CV.isAvailable(S, k);
      const c = document.createElement('button');
      c.className = 'card' + (av ? '' : ' locked') + (U.tool === k ? ' on' : '') + (av && S.money < d.cost ? ' cant' : '');
      c.dataset.key = k;
      let stat = '';
      if (d.power > 0) stat = '+' + d.power + ' MW';
      else if (d.water > 0) stat = '+' + d.water + ' m³ eau';
      else if (d.sewage) stat = d.sewage + ' m³ égouts';
      else if (d.garbage) stat = d.garbage + ' t déchets';
      else if (d.r) stat = 'Rayon ' + d.r;
      const price = d.iap ? (av ? 'Débloqué ✓' : 'Exclusif') : (d.cost ? fmt(d.cost) + ' §' : 'Gratuit');
      const lockTxt = !av && d.unlock ? '🔒 ' + fmt(d.unlock) + ' hab.' : '';
      c.innerHTML = (d.iap ? '<div class="prem">' + (av ? 'À VOUS' : 'PREMIUM') + '</div>' : '') +
        '<div class="ci">' + d.icon + '</div><div class="cn">' + esc(d.name) + '</div>' +
        '<div class="cp">' + (lockTxt || price) + '</div><div class="cs">' + stat + (d.size[0] > 1 ? ' · ' + d.size[0] + '×' + d.size[1] : '') + '</div>';
      c.onclick = () => {
        sfx('click');
        if (!av) {
          if (d.iap) { const it = CV.SHOP.find(i => i.id === d.iap); openShop(it ? it.tab : 'batiments', d.iap); }
          else U.toast('🔒 Débloqué à ' + fmt(d.unlock) + ' habitants', 'bad');
          return;
        }
        selectCard(k);
        showBuildInfo(k);
      };
      inner.appendChild(c);
    });
  }
  U.renderTray = renderTray;
  function selectCard(k) {
    U.tool = k;
    document.querySelectorAll('.card').forEach(c => c.classList.toggle('on', c.dataset.key === k));
    updateHint();
  }
  function showBuildInfo(k) {
    const d = CV.BUILDINGS[k];
    if (d.drag) { closeInfo(); return; }
    const lines = [];
    if (d.power > 0) lines.push(['Production', d.power + ' MW']);
    if (d.power < 0) lines.push(['Consommation', -d.power + ' MW']);
    if (d.water > 0) lines.push(['Eau produite', d.water + ' m³']);
    if (d.water < 0) lines.push(['Eau consommée', -d.water + ' m³']);
    if (d.sewage) lines.push(['Eaux usées traitées', d.sewage + ' m³']);
    if (d.garbage) lines.push(['Déchets traités', d.garbage + ' t']);
    if (d.r) lines.push(['Rayon d\'action', d.r + ' cases']);
    if (d.pollution) lines.push(['Pollution', '⚠️ ' + (d.pollution[0] > 40 ? 'Forte' : 'Moyenne')]);
    if (d.jobs) lines.push(['Emplois', d.jobs]);
    if (d.income) lines.push(['Revenu', '+' + fmt(d.income) + ' § / mois']);
    lines.push(['Entretien', fmt(d.maint || 0) + ' § / mois']);
    lines.push(['Taille', d.size[0] + ' × ' + d.size[1]]);
    lines.push(['Construction', (S.flags.instant ? 'instantanée' : (d.build || 2) + ' jours')]);
    showInfo('<h3>' + d.icon + ' ' + esc(d.name) + '</h3><div class="sub">' + esc(d.desc) + '</div>' +
      lines.map(l => '<div class="row"><span>' + l[0] + '</span><span>' + l[1] + '</span></div>').join(''), true);
  }

  // ---------- vitesse ----------
  function setSpeed(s) {
    if (s === 5 && !(S.flags.speed5 || CV.isVip(S))) { sfx('error'); openShop('boosts', 'boost_speed'); return; }
    U.speed = s; sfx('click');
    $('speed').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.s === s));
  }
  U.setSpeed = setSpeed;

  // ---------- HUD ----------
  let lastMoney = null;
  U.refreshHud = function (full) {
    const st = S.st;
    $('money').textContent = fmt(S.money);
    $('resMoney').classList.toggle('neg', S.money < 0);
    $('gems').textContent = fmt(S.gems);
    $('pop').textContent = fmt(st.pop);
    $('hap').textContent = st.happiness + '%';
    $('hapIco').textContent = st.happiness >= 75 ? '😄' : st.happiness >= 55 ? '🙂' : st.happiness >= 35 ? '😐' : '😠';
    $('date').textContent = CV.dateText(S);
    $('clock').textContent = (S.settings.daynight ? CV.R.clock() : '') + (CV.R.weather > 0.3 ? ' 🌧️' : '');
    $('cityName').textContent = S.name;
    const m = CV.MILESTONES[S.milestone], nx = CV.MILESTONES[S.milestone + 1];
    $('cityRank').textContent = m.name;
    $('rankBar').style.width = nx ? Math.min(100, (st.pop - m.pop) / (nx.pop - m.pop) * 100) + '%' : '100%';
    const setR = (id, v, col) => {
      const el = $(id); const h = Math.abs(v) / 2;
      el.style.background = v >= 0 ? col : '#ff5d5d';
      el.style.height = h + '%'; el.style.top = v >= 0 ? (50 - h) + '%' : '50%';
    };
    setR('rciR', st.rci.r, '#5cc85c'); setR('rciC', st.rci.c, '#4aa3ff'); setR('rciI', st.rci.i, '#f2b233');
    const lock = $('speed').querySelector('[data-s="5"]');
    lock.classList.toggle('locked', !(S.flags.speed5 || CV.isVip(S)));
    // alertes
    const al = [];
    const sp = st.supply, dm = st.demand;
    if (dm.power > sp.power) al.push(['⚡ Électricité', 'power', sp.power === 0 ? '' : 'warn']);
    if (dm.water > sp.water) al.push(['💧 Eau', 'water', sp.water === 0 ? '' : 'warn']);
    if (dm.sewage > sp.sewage) al.push(['🚽 Égouts', 'sewage', 'warn']);
    if (dm.garbage > sp.garbage && st.pop > 20) al.push(['🗑️ Déchets', 'garbage', 'warn']);
    if (S.money < 0) al.push(['💸 Déficit', 'budget', '']);
    if (st.unemployment > 0.15 && st.pop > 50) al.push(['👔 Chômage ' + Math.round(st.unemployment * 100) + '%', 'jobs', 'warn']);
    const key = al.map(a => a[0]).join('|');
    if (key !== U._alertKey) {
      U._alertKey = key;
      $('alerts').innerHTML = '';
      al.slice(0, 4).forEach(([t, k, c]) => {
        const d = document.createElement('div'); d.className = 'alert ' + c; d.textContent = t;
        d.onclick = () => {
          if (k === 'budget') openCity('budget');
          else if (k === 'jobs') U.toast('Zonez plus de commerces 🏬 et d\'industries 🏭', '');
          else { setOverlay(k); openCat(k === 'power' ? 'energie' : k === 'water' ? 'eau' : k === 'sewage' ? 'egouts' : 'dechets'); }
        };
        $('alerts').appendChild(d);
      });
    }
    $('missionDot').classList.toggle('on', CV.MISSIONS.some(mm => S.missionsDone[mm.id] && !S.missionsClaimed[mm.id]));
    if (full || U.cat) {
      // rafraîchir l'état "trop cher" des cartes
      document.querySelectorAll('.card').forEach(c => {
        const d = CV.BUILDINGS[c.dataset.key]; if (!d) return;
        c.classList.toggle('cant', CV.isAvailable(S, c.dataset.key) && S.money < d.cost);
      });
    }
    if (U.infoBuilding && !$('info').classList.contains('hidden')) {
      if (!S.buildings[U.infoBuilding]) closeInfo(); else if (full) showBuildingInfo(S.buildings[U.infoBuilding]);
    }
  };
  U.moneyDelta = function (v) {
    const el = $('moneyDelta');
    el.textContent = (v >= 0 ? '+' : '') + fmt(v) + ' §';
    el.style.color = v >= 0 ? '#4cd97b' : '#ff5d5d';
    el.classList.add('show');
    clearTimeout(U._md); U._md = setTimeout(() => el.classList.remove('show'), 2500);
  };

  // ---------- entrée tactile / souris ----------
  const pointers = new Map();
  let gesture = null;
  function setupInput() {
    const cv = $('game');
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      const c = CV.R.cam, st = 40 / c.zoom;
      if (e.key === 'Escape') { if (!$('modalWrap').classList.contains('hidden')) closeModal(); else setTool('inspect'); }
      if (e.key === 'ArrowLeft') c.x -= st; if (e.key === 'ArrowRight') c.x += st;
      if (e.key === 'ArrowUp') c.y -= st; if (e.key === 'ArrowDown') c.y += st;
      if (e.key === ' ') { e.preventDefault(); setSpeed(U.speed ? 0 : 1); }
      if (e.key === '+' || e.key === '=') zoomAt(innerWidth / 2, innerHeight / 2, 1.15);
      if (e.key === '-') zoomAt(innerWidth / 2, innerHeight / 2, 1 / 1.15);
      CV.R.clampCam();
    });
  }
  function zoomAt(sx, sy, f) {
    const R = CV.R, c = R.cam;
    const [wx, wy] = R.screenToWorld(sx, sy);
    c.zoom = CV.clamp(c.zoom * f, 0.35, 2.6);
    c.x = wx - (sx - R.W / 2) / c.zoom; c.y = wy - (sy - R.H / 2) / c.zoom;
    R.clampCam();
  }
  const isPaintTool = () => U.tool !== 'inspect' && (U.tool === 'bulldoze' || (CV.BUILDINGS[U.tool] && CV.BUILDINGS[U.tool].drag));
  function onDown(e) {
    $('game').setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (actx && actx.state === 'suspended') actx.resume();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      gesture = { type: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      CV.R.preview = null;
      return;
    }
    if (pointers.size > 2) return;
    const right = e.button === 2 || e.button === 1;
    gesture = { type: right ? 'pan' : 'maybe', sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), tile: CV.R.screenToTile(e.clientX, e.clientY) };
    if (!right && isPaintTool()) { gesture.type = 'paint'; updatePaintPreview(gesture.tile, gesture.tile); }
  }
  function onMove(e) {
    const R = CV.R;
    if (!pointers.has(e.pointerId)) {
      // survol souris : aperçu du bâtiment
      if (e.pointerType === 'mouse' && CV.BUILDINGS[U.tool] && !CV.BUILDINGS[U.tool].drag) hoverPreview(e.clientX, e.clientY);
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesture) return;
    if (gesture.type === 'pinch' && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      R.cam.x -= (cx - gesture.cx) / R.cam.zoom; R.cam.y -= (cy - gesture.cy) / R.cam.zoom;
      zoomAt(cx, cy, d / gesture.d);
      gesture.d = d; gesture.cx = cx; gesture.cy = cy;
      return;
    }
    if (gesture.type === 'maybe' && Math.hypot(e.clientX - gesture.sx, e.clientY - gesture.sy) > 8) gesture.type = 'pan';
    if (gesture.type === 'pan') {
      R.cam.x -= (e.clientX - gesture.lx) / R.cam.zoom; R.cam.y -= (e.clientY - gesture.ly) / R.cam.zoom;
      R.clampCam();
    } else if (gesture.type === 'paint') {
      const t = R.screenToTile(e.clientX, e.clientY);
      if (t[0] !== gesture.cur?.[0] || t[1] !== gesture.cur?.[1]) { gesture.cur = t; updatePaintPreview(gesture.tile, t); }
    } else if (gesture.type === 'maybe' && CV.BUILDINGS[U.tool] && !CV.BUILDINGS[U.tool].drag) hoverPreview(e.clientX, e.clientY);
    gesture.lx = e.clientX; gesture.ly = e.clientY;
  }
  function onUp(e) {
    pointers.delete(e.pointerId);
    if (!gesture) return;
    if (gesture.type === 'pinch') { if (pointers.size === 0) gesture = null; else gesture = { type: 'none' }; return; }
    if (gesture.type === 'paint') { applyPaint(gesture.tile, gesture.cur || gesture.tile); CV.R.preview = null; }
    else if (gesture.type === 'maybe') tap(e.clientX, e.clientY);
    gesture = null;
  }
  function hoverPreview(sx, sy) {
    const k = U.tool, d = CV.BUILDINGS[k];
    const [tx, ty] = CV.R.screenToTile(sx, sy);
    const x = tx - Math.floor((d.size[0] - 1) / 2), y = ty - Math.floor((d.size[1] - 1) / 2);
    CV.R.preview = { building: { key: k, x, y, ok: !CV.canPlace(S, k, x, y) && S.money >= d.cost } };
  }

  function lineTiles(a, b) {
    const out = [];
    const [x0, y0] = a, [x1, y1] = b;
    const sx = Math.sign(x1 - x0) || 1, sy = Math.sign(y1 - y0) || 1;
    // en L : d'abord l'axe le plus long
    if (Math.abs(x1 - x0) >= Math.abs(y1 - y0)) {
      for (let x = x0; x !== x1 + sx; x += sx) out.push([x, y0]);
      for (let y = y0 + sy; y !== y1 + sy; y += sy) out.push([x1, y]);
      if (y0 === y1) out.length = Math.abs(x1 - x0) + 1;
    } else {
      for (let y = y0; y !== y1 + sy; y += sy) out.push([x0, y]);
      for (let x = x0 + sx; x !== x1 + sx; x += sx) out.push([x, y1]);
      if (x0 === x1) out.length = Math.abs(y1 - y0) + 1;
    }
    return out.filter(([x, y]) => CV.inMap(x, y));
  }
  function rectTiles(a, b) {
    const out = [];
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (CV.inMap(x, y)) out.push([x, y]);
    return out.slice(0, 400);
  }
  function paintTiles(a, b) {
    const d = CV.BUILDINGS[U.tool];
    if (U.tool === 'bulldoze') return rectTiles(a, b);
    return d.drag === 'line' ? lineTiles(a, b) : rectTiles(a, b);
  }
  function updatePaintPreview(a, b) {
    const tiles = paintTiles(a, b);
    let cost = 0, n = 0;
    const pv = tiles.map(([x, y]) => {
      const k = y * N + x;
      let ok = CV.isUnlocked(S, x, y);
      if (U.tool === 'road') { ok = ok && !S.bmap[k]; if (ok && !S.road[k]) { cost += CV.buildCost(S, 'road', x, y); n++; } }
      else if (U.tool === 'bulldoze') ok = !!(S.bmap[k] || S.road[k] || S.trees[k] || S.zone[k]);
      else { ok = ok && S.terrain[k] !== CV.T.WATER && !S.road[k] && (!S.bmap[k]); if (ok) { n++; cost += CV.BUILDINGS[U.tool].cost; } }
      return { x, y, ok };
    });
    CV.R.preview = { tiles: pv };
    if (U.tool === 'road') updateHint('🛣️ ' + n + ' tronçon(s) · ' + fmt(cost) + ' §' + (cost > S.money ? ' ⚠️ trop cher' : ''));
    else if (U.tool === 'bulldoze') updateHint('🚜 ' + pv.filter(p => p.ok).length + ' élément(s) à démolir');
    else updateHint(CV.BUILDINGS[U.tool].icon + ' ' + n + ' parcelle(s) · ' + fmt(cost) + ' §');
  }
  function applyPaint(a, b) {
    const tiles = paintTiles(a, b);
    let done = 0, err = null, spent = S.money;
    if (U.tool === 'bulldoze' && tiles.length > 1 && !U._askedBulldoze) {
      const nb = new Set(tiles.map(([x, y]) => S.bmap[y * N + x]).filter(Boolean));
      if (nb.size >= 3) {
        U.ask('🚜 Démolir ?', 'Cette zone contient ' + nb.size + ' bâtiments.', 'Démolir', () => { U._askedBulldoze = true; const t = U.tool; U.tool = 'bulldoze'; applyPaint(a, b); U.tool = t; U._askedBulldoze = false; }, true);
        return;
      }
    }
    for (const [x, y] of tiles) {
      let r;
      if (U.tool === 'road') r = CV.placeRoad(S, x, y);
      else if (U.tool === 'bulldoze') r = CV.bulldoze(S, x, y);
      else r = CV.setZone(S, x, y, CV.BUILDINGS[U.tool].zone);
      if (r === null) done++;
      else if (r !== 'skip') err = r;
      if (r === 'Pas assez d\'argent') break;
    }
    if (done) {
      sfx(U.tool === 'bulldoze' ? 'boom' : U.tool === 'road' ? 'road' : 'build'); buzz(15);
      const [mx, my] = tiles[tiles.length >> 1];
      if (U.tool === 'bulldoze') CV.R.burst(mx + 0.5, my + 0.5, 0, 10);
      if (S.money - spent) CV.R.floatText(mx + 0.5, my + 0.5, fmt(S.money - spent) + ' §', '#ff8a8a');
      S._roadVer = (S._roadVer || 0) + 1;
      CV.recompute(S); U.refreshHud();
    }
    if (err && !done) { sfx('error'); U.toast('⚠️ ' + err, 'bad'); }
    else if (err) U.toast('⚠️ ' + err, 'bad');
    updateHint();
  }

  function tap(sx, sy) {
    const R = CV.R;
    const [tx, ty] = R.screenToTile(sx, sy);
    const k = U.tool;
    if (k === 'inspect') return inspect(tx, ty);
    if (k === 'bulldoze') return applyPaint([tx, ty], [tx, ty]);
    const d = CV.BUILDINGS[k];
    if (!d) return;
    if (d.drag) return applyPaint([tx, ty], [tx, ty]);
    const x = tx - Math.floor((d.size[0] - 1) / 2), y = ty - Math.floor((d.size[1] - 1) / 2);
    const r = CV.placeBuilding(S, k, x, y);
    if (r) { sfx('error'); U.toast('⚠️ ' + r, 'bad'); R.preview = { building: { key: k, x, y, ok: false } }; setTimeout(() => { if (R.preview && R.preview.building && !R.preview.building.ok) R.preview = null; }, 900); return; }
    sfx('build'); buzz(25);
    R.burst(x + d.size[0] / 2, y + d.size[1] / 2, 0, 16);
    if (d.cost) R.floatText(x + d.size[0] / 2, y + d.size[1] / 2, '-' + fmt(d.cost) + ' §', '#ff8a8a');
    R.preview = null;
    CV.recompute(S); U.refreshHud(true);
  }

  // ---------- inspection ----------
  function inspect(tx, ty) {
    if (!CV.inMap(tx, ty)) { closeInfo(); return; }
    const k = ty * N + tx;
    // cherche un bâtiment haut devant la case touchée
    let bid = S.bmap[k];
    if (!bid) for (let i = 1; i <= 3 && !bid; i++) { const nx = tx + i, ny = ty + i; if (CV.inMap(nx, ny)) { const b = S.buildings[S.bmap[ny * N + nx]]; if (b && b.t === 'Z' && b.lvl === 3) bid = b.id; } }
    if (bid) { sfx('click'); showBuildingInfo(S.buildings[bid]); return; }
    if (!CV.isUnlocked(S, tx, ty)) { openLandBuy(CV.chunkOf(tx, ty)); return; }
    CV.R.selected = null; U.infoBuilding = null;
    if (S.road[k]) {
      const c = S._net.comp[k], sup = S._supTotal[c] || { power: 0, water: 0, sewage: 0, garbage: 0 };
      showInfo('<h3>🛣️ Route' + (S.terrain[k] === CV.T.WATER ? ' (pont)' : '') + '</h3><div class="sub">Les réseaux passent sous la chaussée.</div>' +
        '<div class="section">Ressources de ce réseau</div>' +
        '<div class="row"><span>⚡ Électricité</span><span>' + sup.power + ' MW</span></div>' +
        '<div class="row"><span>💧 Eau</span><span>' + sup.water + ' m³</span></div>' +
        '<div class="row"><span>🚽 Égouts</span><span>' + sup.sewage + ' m³</span></div>' +
        '<div class="row"><span>🗑️ Déchets</span><span>' + sup.garbage + ' t</span></div>' +
        (S._net.nc > 1 ? '<div class="sub" style="margin-top:6px">ℹ️ Votre ville a ' + S._net.nc + ' réseaux routiers séparés. Reliez-les pour partager les ressources.</div>' : ''));
      return;
    }
    if (S.zone[k]) {
      const z = CV.ZONES[S.zone[k]];
      const why = [];
      const dist = S._net.dist[k];
      if (dist > 3) why.push('❌ Aucune route à moins de 3 cases');
      else {
        const sup = S._supTotal[S._net.tcomp[k]];
        if (!sup || sup.power <= 0) why.push('❌ Pas d\'électricité sur ce réseau');
        if (!sup || sup.water <= 0) why.push('❌ Pas d\'eau sur ce réseau');
      }
      const dem = S.st.rci[z.key.toLowerCase()];
      if (dem <= 0) why.push('❌ Demande ' + z.name.toLowerCase() + ' trop faible (' + dem + ')');
      if (!why.length) why.push('✅ Tout est prêt, un bâtiment va bientôt pousser !');
      showInfo('<h3>' + (S.zone[k] === 1 ? '🏠' : S.zone[k] === 2 ? '🏬' : '🏭') + ' Zone ' + z.name.toLowerCase() + '</h3><div class="sub">Parcelle libre</div><div class="reasons">' + why.map(w => '<div>' + w + '</div>').join('') + '</div>' +
        '<div class="row"><span>Valeur foncière</span><span>' + Math.round(S._cov.value[k]) + ' / 100</span></div><div class="row"><span>Pollution</span><span>' + Math.round(S._cov.pollution[k]) + '</span></div>');
      return;
    }
    closeInfo();
  }
  function bName(b) {
    if (b.t !== 'Z') return CV.BUILDINGS[b.t].name;
    const r = CV.rng(b.seed);
    if (b.z === 1) return ['Maison', 'Immeuble', 'Résidence'][b.lvl - 1] + ' ' + CV.LASTNAMES[(r() * CV.LASTNAMES.length) | 0];
    if (b.z === 2) return b.lvl === 3 ? 'Tour d\'affaires' : CV.SHOPNAMES[(r() * (b.lvl === 1 ? 9 : CV.SHOPNAMES.length)) | 0];
    return b.lvl === 3 ? 'Usine high-tech' : CV.FACTORYNAMES[(r() * 7) | 0];
  }
  function showBuildingInfo(b) {
    U.infoBuilding = b.id; CV.R.selected = b;
    const svc = (ok, t) => '<span class="' + (ok ? 'ok' : 'no') + '">' + t + (ok ? ' ✓' : ' ✗') + '</span>';
    let h = '';
    if (b.t === 'Z') {
      const zs = CV.ZONE_STATS[b.z];
      const icon = b.z === 1 ? ['🏠', '🏘️', '🏢'][b.lvl - 1] : b.z === 2 ? ['🏪', '🏬', '🏙️'][b.lvl - 1] : ['🏚️', '🏭', '🔬'][b.lvl - 1];
      h += '<h3>' + icon + ' ' + esc(bName(b)) + '</h3><div class="sub"><span class="stars">' + '★'.repeat(b.lvl) + '☆'.repeat(3 - b.lvl) + '</span> · ' + CV.ZONES[b.z].name + (b.abandoned ? ' · 🏚️ Abandonné' : '') + (b.prog > 0 ? ' · 🚧 En construction' : '') + (b.fire ? ' · 🔥 EN FEU' : '') + '</div>';
      if (b.z === 1) {
        const fam = CV.citizenName(b.seed);
        h += '<div class="row"><span>Habitants</span><span>' + (b.pop || 0) + ' / ' + zs.pop[b.lvl] + '</span></div>';
        h += '<div class="row"><span>Famille de référence</span><span>' + esc(fam) + '</span></div>';
      } else h += '<div class="row"><span>Emplois</span><span>' + (b.jobs || 0) + ' / ' + zs.jobs[b.lvl] + '</span></div>';
      const hap = b.hap || 0;
      h += '<div class="row"><span>' + (b.z === 1 ? 'Bonheur' : 'Satisfaction') + '</span><span>' + hap + '%</span></div><div class="bar"><i style="width:' + hap + '%;background:' + (hap > 60 ? '#4cd97b' : hap > 35 ? '#ffc93c' : '#ff5d5d') + '"></i></div>';
      if (b.sv) h += '<div class="svc">' + svc(b.comp >= 0, '🚗 Route') + svc(b.sv.power, '⚡') + svc(b.sv.water, '💧') + svc(b.sv.sewage, '🚽') + svc(b.sv.garbage, '🗑️') + '</div>';
      if (b.reasons && b.reasons.length) h += '<div class="reasons">' + b.reasons.map(r => '<div class="' + (r[0] > 0 ? 'pos' : 'neg') + '">' + (r[0] > 0 ? '▲ ' : '▼ ') + esc(r[1]) + '</div>').join('') + '</div>';
      const k = b.y * N + b.x;
      h += '<div class="row"><span>Valeur foncière</span><span>' + Math.round(S._cov.value[k]) + ' / 100</span></div>';
      if (b.lvl < 3 && !b.abandoned) {
        const need = b.lvl === 1 ? 'valeur foncière ≥ 38, bonheur ≥ 45, égouts' : 'valeur ≥ 58, bonheur ≥ 60, déchets' + (b.z !== 2 ? ', école proche' : '');
        h += '<div class="sub" style="margin-top:4px">⬆️ Niveau suivant : ' + need + '</div>';
      }
      h += '<div class="btns"><button class="btn danger" id="ibDemo">🚜 Démolir</button>' + (b.fire ? '' : '') + '</div>';
    } else {
      const d = CV.BUILDINGS[b.t];
      h += '<h3>' + d.icon + ' ' + esc(d.name) + '</h3><div class="sub">' + esc(d.desc) + '</div>';
      if (b.prog > 0) {
        const total = d.build || 2;
        h += '<div class="row"><span>🚧 Construction</span><span>' + (b.queued ? '⏳ En attente d\'une équipe' : 'Encore ' + b.prog + ' jour(s)') + '</span></div><div class="bar"><i style="width:' + ((1 - b.prog / total) * 100) + '%;background:#ffc93c"></i></div>';
        h += '<div class="sub">Équipes de construction : ' + CV.crewCount(S) + '</div>';
        h += '<div class="btns"><button class="btn gem" id="ibFinish">⚡ Terminer maintenant · ' + CV.finishCost(b) + ' 💎</button></div>';
      } else {
        const p = CV.produces(b);
        const sup = b.comp >= 0 ? S._supTotal[b.comp] : null;
        if (p.power) h += '<div class="row"><span>⚡ Production</span><span>' + p.power + ' MW</span></div>';
        if (p.water) h += '<div class="row"><span>💧 Eau produite</span><span>' + p.water + ' m³</span></div>';
        if (p.sewage) h += '<div class="row"><span>🚽 Capacité</span><span>' + p.sewage + ' m³</span></div>';
        if (p.garbage) h += '<div class="row"><span>🗑️ Capacité</span><span>' + p.garbage + ' t</span></div>';
        const st = S.st;
        ['power', 'water', 'sewage', 'garbage'].forEach(r => {
          if (!p[r]) return;
          const pct = st.supply[r] ? Math.min(100, st.demand[r] / st.supply[r] * 100) : 0;
          h += '<div class="sub">Utilisation du réseau de la ville : ' + Math.round(pct) + '%</div><div class="bar"><i style="width:' + pct + '%;background:' + (pct > 95 ? '#ff5d5d' : pct > 75 ? '#ffc93c' : '#4cd97b') + '"></i></div>';
        });
        const n = CV.needs(b);
        if (n.power || n.water) h += '<div class="svc">' + svc(b.comp >= 0, '🚗 Route') + (n.power ? svc(b.sv.power, '⚡ ' + n.power + ' MW') : '') + (n.water ? svc(b.sv.water, '💧 ' + n.water + ' m³') : '') + '</div>';
        else if (b.comp < 0 && d.cat !== 'parcs') h += '<div class="svc">' + svc(false, '🚗 Reliez à une route') + '</div>';
        if (d.r) h += '<div class="row"><span>Rayon d\'action</span><span>' + d.r + ' cases</span></div>';
        if (d.jobs) h += '<div class="row"><span>Emplois</span><span>' + d.jobs + '</span></div>';
        if (d.income) h += '<div class="row"><span>Revenu</span><span class="pos">+' + fmt(d.income) + ' § / mois</span></div>';
        if (sup === undefined) { /* */ }
      }
      h += '<div class="row"><span>Entretien</span><span>' + fmt(d.maint || 0) + ' § / mois</span></div>';
      h += '<div class="btns"><button class="btn danger" id="ibDemo">🚜 Démolir' + (d.cost ? ' (remb. ' + fmt(Math.round(d.cost * 0.25)) + ' §)' : '') + '</button></div>';
    }
    showInfo(h);
    const demo = $('ibDemo');
    const doDemo = () => {
      const d = CV.BUILDINGS[b.t];
      if (d && d.cost) S.money += Math.round(d.cost * 0.25);
      CV.R.burst(b.x + b.w / 2, b.y + b.h / 2, 0, 20); sfx('boom'); buzz(40);
      CV.removeBuilding(S, b); CV.recompute(S); closeInfo(); U.refreshHud(true);
    };
    if (demo) demo.onclick = () => {
      if (b.t === 'Z') doDemo();
      else U.ask('🚜 Démolir ?', esc(CV.BUILDINGS[b.t].name) + ' sera détruit(e).', 'Démolir', doDemo, true);
    };
    const fin = $('ibFinish');
    if (fin) fin.onclick = () => {
      const r = CV.instantFinish(S, b);
      if (r) { sfx('error'); openShop('gemmes'); return; }
      sfx('coin'); CV.R.burst(b.x + b.w / 2, b.y + b.h / 2, 10, 20, 'confetti'); CV.recompute(S); showBuildingInfo(b); U.refreshHud();
    };
  }
  function showInfo(html, noClose) {
    const el = $('info');
    el.innerHTML = '<button class="close">✕</button>' + html;
    el.classList.remove('hidden');
    el.querySelector('.close').onclick = closeInfo;
  }
  function closeInfo() { $('info').classList.add('hidden'); U.infoBuilding = null; CV.R.selected = null; }
  U.closeInfo = closeInfo;

  // ---------- fenêtres ----------
  function modal(title, body, opts) {
    opts = opts || {};
    $('modal').innerHTML = '<div class="mh"><h2>' + title + '</h2>' + (opts.noClose ? '' : '<button class="x">✕</button>') + '</div>' + (opts.tabs || '') + '<div class="mb">' + body + '</div>';
    $('modalWrap').classList.remove('hidden');
    const x = $('modal').querySelector('.x'); if (x) x.onclick = closeModal;
    U._modalOpen = true;
    U._noClose = !!opts.noClose;
  }
  function closeModal() { if (U._noClose) return; $('modalWrap').classList.add('hidden'); U._modalOpen = false; U._modalKind = null; }
  U.closeModal = () => { U._noClose = false; closeModal(); };
  U.modal = modal;

  // Boutique
  function openShop(tab, focus) {
    U._modalKind = 'shop';
    const tabs = '<div class="tabs">' + CV.SHOP_TABS.map(t => '<button data-t="' + t.id + '" class="' + (t.id === tab ? 'on' : '') + '">' + t.name + '</button>').join('') + '</div>';
    let body = '<div class="demo">🧪 <b>Mode démo</b> — prix fictifs, aucun paiement n\'est connecté. Toucher « Acheter » simule l\'achat pour tester le contenu.</div>';
    if (tab === 'gemmes' || tab === 'offres') body += dailyBlock();
    body += '<div class="shop-grid">';
    CV.SHOP.filter(i => i.tab === tab).forEach(it => {
      const can = CV.canPurchase(S, it);
      const owned = !can;
      body += '<div class="item' + (it.tag || it.id === focus ? ' hot' : '') + '" id="it_' + it.id + '">' +
        (it.tag ? '<div class="tag">' + it.tag + '</div>' : '') + (it.badge ? '<div class="badge">' + it.badge + '</div>' : '') +
        '<div class="ii">' + it.icon + '</div><div class="in">' + esc(it.name) + '</div><div class="id">' + esc(it.desc) + '</div>' +
        (owned ? '<div class="owned">✓ Acheté</div>' : '<button class="btn pri price" data-buy="' + it.id + '">' + euro(it.price) + (it.period ? ' <small>' + it.period + '</small>' : '') + '</button>') +
        (it.max && !owned ? '<div class="sub center" style="font-size:10px;color:#a9b6d6;margin-top:4px">' + CV.purchaseCount(S, it.id) + ' / ' + it.max + '</div>' : '') +
        '</div>';
    });
    body += '</div>';
    if (tab === 'argent') {
      body += '<div class="section">Échanger des diamants</div><div class="shop-grid">' + CV.EXCHANGE.map((e, i) =>
        '<div class="item"><div class="ii">💱</div><div class="in">' + fmt(e.money) + ' §</div><div class="id">contre ' + e.gems + ' 💎</div><button class="btn gem" data-ex="' + i + '">' + e.gems + ' 💎</button></div>').join('') + '</div>';
    }
    if (tab === 'abonnements' && CV.isVip(S)) body = '<div class="demo">⭐ VIP actif jusqu\'au ' + new Date(S.vipUntil).toLocaleDateString('fr-FR') + '</div>' + body;
    modal('🛒 Boutique', body, { tabs });
    $('modal').querySelectorAll('.tabs button').forEach(b => b.onclick = () => { sfx('click'); openShop(b.dataset.t); });
    $('modal').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => buy(CV.SHOP.find(i => i.id === b.dataset.buy), tab));
    $('modal').querySelectorAll('[data-ex]').forEach(b => b.onclick = () => {
      const e = CV.EXCHANGE[+b.dataset.ex];
      if (S.gems < e.gems) { sfx('error'); U.toast('Pas assez de diamants 💎', 'bad'); openShop('gemmes'); return; }
      S.gems -= e.gems; S.money += e.money; sfx('coin'); U.moneyDelta(e.money); U.refreshHud(true); openShop('argent');
    });
    const cl = $('claimDaily'); if (cl) cl.onclick = () => { claimDaily(); openShop(tab); };
    if (focus) { const el = $('it_' + focus); if (el) setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50); }
  }
  U.openShop = openShop;
  function buy(it, tab) {
    // Point d'intégration futur : remplacer par l'appel StoreKit / Google Play Billing
    // (ex. RevenueCat ou cordova-plugin-purchase) avec it.id comme identifiant produit.
    U.ask(it.icon + ' ' + esc(it.name), '<b>' + euro(it.price) + (it.period ? ' ' + it.period : '') + '</b><br>' + esc(it.desc) + '<br><br>🧪 <i>Mode démo : aucun paiement réel ne sera effectué.</i>', 'Simuler l\'achat', () => completeBuy(it, tab));
  }
  function completeBuy(it, tab) {
    const r = CV.grantPurchase(S, it);
    if (r) { U.toast(r, 'bad'); return; }
    sfx('win'); buzz([30, 40, 30]);
    U.toast('🎉 ' + it.name + ' obtenu !', 'gold');
    if (it.grant.money) U.moneyDelta(it.grant.money);
    const c = CV.R.cam; const [tx, ty] = CV.R.worldToTile(c.x, c.y); CV.R.burst(tx, ty, 40, 60, 'confetti');
    CV.recompute(S); U.refreshHud(true); renderTray(); CV.save(S);
    openShop(tab);
  }

  // Récompense quotidienne
  const DAILY = [10, 15, 20, 25, 30, 40, 80];
  function dailyAvailable() { return S.lastDaily !== new Date().toDateString(); }
  function dailyBlock() {
    const av = dailyAvailable();
    const streak = av ? S.dailyStreak % 7 : (S.dailyStreak - 1) % 7;
    return '<div class="section">🎁 Cadeau quotidien</div><div class="daily">' + DAILY.map((g, i) =>
      '<div class="' + (i < streak || (!av && i === streak) ? 'got' : (av && i === streak ? 'today' : '')) + '">J' + (i + 1) + '<br>' + g + ' 💎</div>').join('') + '</div>' +
      (av ? '<button class="btn ok" id="claimDaily" style="width:100%;margin-bottom:12px">Récupérer ' + DAILY[streak] + ' 💎</button>' : '<div class="sub center" style="margin-bottom:12px;color:#a9b6d6;font-size:12px">Revenez demain pour le prochain cadeau !</div>');
  }
  function claimDaily() {
    if (!dailyAvailable()) return;
    const y = new Date(Date.now() - 86400000).toDateString();
    if (S.lastDaily !== y) S.dailyStreak = 0;
    const g = DAILY[S.dailyStreak % 7];
    S.gems += g; S.dailyStreak++; S.lastDaily = new Date().toDateString();
    sfx('coin'); U.toast('🎁 +' + g + ' 💎 !', 'gold'); U.refreshHud();
  }
  U.dailyAvailable = dailyAvailable;
  U.openDaily = function () {
    modal('🎁 Cadeau du jour', dailyBlock());
    const cl = $('claimDaily'); if (cl) cl.onclick = () => { claimDaily(); closeModal(); };
  };

  // Missions
  function openMissions() {
    U._modalKind = 'missions';
    const act = CV.activeMissions(S);
    const mult = S.flags.season ? 2 : 1;
    let body = '';
    if (!act.length) body += '<div class="center">🏆 Toutes les missions sont accomplies !</div>';
    act.forEach(m => {
      const done = S.missionsDone[m.id];
      body += '<div class="mission' + (done ? ' done' : '') + '"><div style="font-size:26px">' + (done ? '✅' : '🎯') + '</div><div class="mt">' + esc(m.text) +
        '<div class="mr">Récompense : ' + (m.reward ? fmt(m.reward * mult) + ' § ' : '') + (m.gems ? '+ ' + m.gems * mult + ' 💎' : '') + (mult > 1 ? ' (x2 Pass)' : '') + '</div></div>' +
        (done ? '<button class="btn ok" data-claim="' + m.id + '" style="flex:0 0 auto">Récupérer</button>' : '') + '</div>';
    });
    const nx = CV.MILESTONES[S.milestone + 1];
    if (nx) body += '<div class="section">Prochain palier</div><div class="mission"><div style="font-size:26px">🏙️</div><div class="mt">' + nx.name + ' — ' + fmt(nx.pop) + ' habitants<div class="mr">' + fmt(nx.reward) + ' § + ' + nx.gems + ' 💎 et de nouveaux bâtiments</div>' +
      '<div class="bar"><i style="width:' + Math.min(100, S.st.pop / nx.pop * 100) + '%;background:#ffc93c"></i></div></div></div>';
    body += '<div class="sub center" style="color:#a9b6d6;font-size:12px">' + Object.keys(S.missionsClaimed).length + ' / ' + CV.MISSIONS.length + ' missions terminées</div>';
    modal('🎯 Missions', body);
    $('modal').querySelectorAll('[data-claim]').forEach(b => b.onclick = () => {
      const m = CV.MISSIONS.find(mm => mm.id === b.dataset.claim);
      if (CV.claimMission(S, m)) { sfx('coin'); U.moneyDelta(m.reward * mult); U.toast('🎉 Récompense obtenue !', 'gold'); U.refreshHud(); openMissions(); }
    });
  }
  U.openMissions = openMissions;

  // Ville : budget / statistiques / réseaux
  function openCity(tab) {
    U._modalKind = 'city';
    const tabs = '<div class="tabs">' + [['budget', '💰 Budget'], ['stats', '📈 Statistiques'], ['reseaux', '🔌 Réseaux']].map(([id, n]) => '<button data-t="' + id + '" class="' + (id === tab ? 'on' : '') + '">' + n + '</button>').join('') + '</div>';
    const st = S.st;
    let body = '';
    if (tab === 'budget') {
      const inc = st.income, ex = st.expenses;
      const tot = inc.r + inc.c + inc.i + inc.tourism + inc.other;
      body += '<div class="center"><div class="sub" style="color:#a9b6d6">Solde mensuel prévu</div><div class="big ' + (st.net >= 0 ? 'pos' : 'neg') + '">' + (st.net >= 0 ? '+' : '') + fmt(st.net) + ' § / mois</div></div>';
      if (S.doubleDays > 0) body += '<div class="demo">📈 Revenus x2 encore ' + S.doubleDays + ' jours</div>';
      body += '<div class="section">Recettes · ' + fmt(tot) + ' §</div>' +
        row('🏠 Impôts résidentiels', inc.r) + row('🏬 Impôts commerciaux', inc.c) + row('🏭 Impôts industriels', inc.i) + row('🧳 Tourisme', inc.tourism) + row('🎰 Autres revenus', inc.other);
      body += '<div class="section">Dépenses · ' + fmt(ex.roads + ex.buildings + ex.loan) + ' §</div>' + row('🛣️ Entretien des routes', -ex.roads) + row('🏛️ Entretien des bâtiments', -ex.buildings) + (ex.loan ? row('🏦 Remboursement du prêt', -ex.loan) : '');
      body += '<div class="section">Taux d\'imposition</div>';
      [['r', '🏠 Résidentiel'], ['c', '🏬 Commercial'], ['i', '🏭 Industriel']].forEach(([k, n]) => {
        body += '<div class="slider"><label><span>' + n + '</span><span id="tx_' + k + '">' + S.taxes[k] + ' %</span></label><input type="range" min="0" max="20" value="' + S.taxes[k] + '" data-tax="' + k + '"></div>';
      });
      body += '<div class="sub" style="color:#a9b6d6;font-size:12px">💡 Au-dessus de 9 %, la demande et le bonheur baissent.</div>';
      body += '<div class="section">Prêts bancaires</div>';
      if (S.loan) body += '<div class="row"><span>Prêt en cours</span><span>reste ' + fmt(S.loan.left) + ' § (' + fmt(S.loan.payment) + ' § / mois)</span></div>';
      else body += '<div class="btns">' + CV.LOANS.map((l, i) => '<button class="btn" data-loan="' + i + '">' + fmt(l.amount) + ' §<br><small style="font-weight:600;opacity:.75">' + l.months + ' mois · ' + Math.round(l.rate * 100) + ' %</small></button>').join('') + '</div>';
    } else if (tab === 'stats') {
      body += '<div class="row"><span>👥 Population</span><span>' + fmt(st.pop) + '</span></div>' +
        '<div class="row"><span>💼 Emplois (commerce / industrie / services)</span><span>' + fmt(st.jobsC) + ' / ' + fmt(st.jobsI) + ' / ' + fmt(st.jobsS) + '</span></div>' +
        '<div class="row"><span>👷 Actifs</span><span>' + fmt(st.workers) + '</span></div>' +
        '<div class="row"><span>📉 Chômage</span><span>' + Math.round(st.unemployment * 100) + ' %</span></div>' +
        '<div class="row"><span>😊 Bonheur moyen</span><span>' + st.happiness + ' %</span></div>' +
        '<div class="row"><span>⭐ Bâtiments niveau 3</span><span>' + st.level3 + '</span></div>' +
        '<div class="row"><span>🧳 Attractivité touristique</span><span>' + st.tourism + '</span></div>' +
        '<div class="row"><span>🏗️ Équipes de construction</span><span>' + CV.crewCount(S) + '</span></div>';
      body += '<div class="section">Évolution (par mois)</div><canvas class="chart" id="chart"></canvas><div class="sub center" style="font-size:11px;color:#a9b6d6"><span style="color:#5cc85c">■</span> Population &nbsp; <span style="color:#ffc93c">■</span> Argent &nbsp; <span style="color:#ff7ab6">■</span> Bonheur</div>';
    } else {
      const sp = st.supply, dm = st.demand;
      const util = (ic, n, r, u) => {
        const pct = sp[r] ? dm[r] / sp[r] * 100 : (dm[r] ? 100 : 0);
        return '<div class="util"><div class="row"><span>' + ic + ' ' + n + '</span><span>' + fmt(dm[r]) + ' / ' + fmt(sp[r]) + ' ' + u + '</span></div><div class="bar"><i style="width:' + Math.min(100, pct) + '%;background:' + (pct > 100 ? '#ff5d5d' : pct > 80 ? '#ffc93c' : '#4cd97b') + '"></i></div></div>';
      };
      body += '<div class="sub" style="color:#a9b6d6;font-size:12px;margin-bottom:8px">Consommation / capacité. Les réseaux passent sous les routes : un bâtiment doit être relié (≤ 3 cases) à une route connectée à une centrale, une pompe, etc.</div>';
      body += util('⚡', 'Électricité', 'power', 'MW') + util('💧', 'Eau potable', 'water', 'm³') + util('🚽', 'Eaux usées', 'sewage', 'm³') + util('🗑️', 'Déchets', 'garbage', 't');
      body += '<div class="row"><span>🌱 Énergie propre</span><span>' + fmt(st.cleanPower) + ' MW</span></div><div class="row"><span>🛣️ Réseaux routiers séparés</span><span>' + (S._net ? S._net.nc : 0) + '</span></div>';
    }
    modal('🏛️ ' + esc(S.name), body, { tabs });
    $('modal').querySelectorAll('.tabs button').forEach(b => b.onclick = () => { sfx('click'); openCity(b.dataset.t); });
    $('modal').querySelectorAll('[data-tax]').forEach(inp => inp.oninput = () => {
      S.taxes[inp.dataset.tax] = +inp.value; $('tx_' + inp.dataset.tax).textContent = inp.value + ' %';
      CV.recompute(S); U.refreshHud();
      const big = $('modal').querySelector('.big'); if (big) { big.textContent = (S.st.net >= 0 ? '+' : '') + fmt(S.st.net) + ' § / mois'; big.className = 'big ' + (S.st.net >= 0 ? 'pos' : 'neg'); }
    });
    $('modal').querySelectorAll('[data-tax]').forEach(inp => inp.onchange = () => openCity('budget'));
    $('modal').querySelectorAll('[data-loan]').forEach(b => b.onclick = () => {
      const r = CV.takeLoan(S, +b.dataset.loan);
      if (r) U.toast(r, 'bad'); else { sfx('coin'); U.moneyDelta(CV.LOANS[+b.dataset.loan].amount); U.refreshHud(); openCity('budget'); }
    });
    if (tab === 'stats') drawChart();
  }
  U.openCity = openCity;
  function row(n, v) { return '<div class="row"><span>' + n + '</span><span class="' + (v > 0 ? 'pos' : v < 0 ? 'neg' : '') + '">' + (v > 0 ? '+' : '') + fmt(v) + ' §</span></div>'; }
  function drawChart() {
    const cv = $('chart'); if (!cv) return;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = w * dpr; cv.height = h * dpr;
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const H = S.history.slice(-36);
    if (H.length < 2) { c.fillStyle = '#a9b6d6'; c.font = '12px sans-serif'; c.textAlign = 'center'; c.fillText('Les données apparaîtront après 2 mois de jeu', w / 2, h / 2); return; }
    const series = [['pop', '#5cc85c'], ['money', '#ffc93c'], ['hap', '#ff7ab6']];
    series.forEach(([k, col]) => {
      const vals = H.map(p => p[k]);
      const mn = Math.min(0, ...vals), mx = Math.max(1, ...vals);
      c.strokeStyle = col; c.lineWidth = 2; c.beginPath();
      vals.forEach((v, i) => { const x = 8 + i / (vals.length - 1) * (w - 16), y = h - 10 - (v - mn) / (mx - mn) * (h - 20); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.stroke();
    });
  }

  // Vues (calques)
  const VIEWS = [
    { id: null, n: 'Normal', i: '🏙️' },
    { id: 'power', n: 'Électricité', i: '⚡', util: true, res: 'power', color: 'rgba(255,220,60,0.6)' },
    { id: 'water', n: 'Eau', i: '💧', util: true, res: 'water', color: 'rgba(80,170,255,0.6)' },
    { id: 'sewage', n: 'Égouts', i: '🚽', util: true, res: 'sewage', color: 'rgba(160,110,60,0.6)' },
    { id: 'garbage', n: 'Déchets', i: '🗑️', util: true, res: 'garbage', color: 'rgba(140,160,90,0.6)' },
    { id: 'pollution', n: 'Pollution', i: '🏭', map: 'pollution', invert: true },
    { id: 'value', n: 'Valeur foncière', i: '💎', map: 'value' },
    { id: 'police', n: 'Sécurité', i: '🚓', map: 'police' },
    { id: 'fire', n: 'Incendie', i: '🚒', map: 'fire' },
    { id: 'health', n: 'Santé', i: '🏥', map: 'health' },
    { id: 'edu', n: 'Éducation', i: '🎓', map: 'edu' },
    { id: 'park', n: 'Parcs', i: '🌳', map: 'park' }
  ];
  function setOverlay(id) {
    const v = VIEWS.find(vv => vv.id === id);
    CV.R.overlay = v && v.id ? v : null;
    U.toast(v && v.id ? 'Vue : ' + v.n + ' (touchez 👁️ pour revenir)' : 'Vue normale');
  }
  function openViews() {
    const cur = CV.R.overlay ? CV.R.overlay.id : null;
    modal('👁️ Vues', '<div class="views">' + VIEWS.map(v => '<button data-v="' + (v.id || '') + '" class="' + (v.id === cur ? 'on' : '') + '"><span>' + v.i + '</span>' + v.n + '</button>').join('') + '</div>' +
      '<div class="sub" style="color:#a9b6d6;font-size:12px;margin-top:10px">Vert = bien couvert, rouge = manque. Pour les réseaux : bâtiments verts = servis, rouges = non servis, bleus = producteurs.</div>');
    $('modal').querySelectorAll('[data-v]').forEach(b => b.onclick = () => { setOverlay(b.dataset.v || null); closeModal(); });
  }

  // Le Fil
  function openFeed() {
    $('feedDot').classList.remove('on');
    const items = S.feed.slice(0, 25);
    modal('💬 Le Fil des habitants', items.length ? items.map(f => '<div class="feed-item"><span class="fd">jour ' + f.day + '</span><b>@' + esc(f.who.replace(' ', '')) + '</b> ' + (f.hap > 65 ? '😊' : f.hap > 35 ? '😐' : '😠') + '<br>' + esc(f.text) + '</div>').join('') : '<div class="center">Personne n\'habite encore ici… Zonez du résidentiel ! 🏠</div>');
  }
  U.feedDot = () => $('feedDot').classList.add('on');

  // Paramètres
  function openSettings() {
    const t = (k, n) => '<div class="toggle"><span>' + n + '</span><button class="sw ' + (S.settings[k] ? 'on' : '') + '" data-set="' + k + '"></button></div>';
    modal('⚙️ Paramètres', '<div class="section">Nom de la ville</div><input class="txt" id="cityInput" maxlength="24" value="' + esc(S.name) + '">' +
      '<div class="section">Options</div>' + t('sound', '🔊 Effets sonores') + t('daynight', '🌙 Cycle jour / nuit') + t('haptics', '📳 Vibrations') +
      '<div class="btns"><button class="btn" id="setSave">💾 Sauvegarder</button><button class="btn" id="setHelp">❓ Tutoriel</button></div>' +
      '<div class="btns"><button class="btn danger" id="setNew">🗑️ Nouvelle partie</button></div>' +
      '<div class="sub center" style="color:#a9b6d6;font-size:11px;margin-top:14px">Cité Vivante v1.0 · Sauvegarde automatique · Achats en mode démo (non connectés)</div>');
    $('cityInput').onchange = () => { S.name = $('cityInput').value.trim() || 'Cité Vivante'; U.refreshHud(); };
    $('modal').querySelectorAll('[data-set]').forEach(b => b.onclick = () => { S.settings[b.dataset.set] = !S.settings[b.dataset.set]; b.classList.toggle('on'); sfx('click'); });
    $('setSave').onclick = () => { CV.save(S); U.toast('💾 Partie sauvegardée', 'good'); };
    $('setHelp').onclick = () => U.openTutorial(0);
    $('setNew').onclick = () => U.ask('🗑️ Nouvelle partie', 'Votre ville actuelle sera définitivement effacée.', 'Effacer', () => { CV.wipeSave(); U._wiped = true; location.reload(); }, true);
  }

  // Achat de terrain
  function openLandBuy(c) {
    if (!CV.canBuyChunk(S, c)) { U.toast('🔒 Achetez d\'abord un terrain voisin', 'bad'); return; }
    const p = CV.chunkPrice(S);
    modal('🗺️ Nouveau terrain', '<div class="tut-ico">🏞️</div><p class="center">Agrandissez votre ville avec une parcelle de ' + CV.CHUNK + ' × ' + CV.CHUNK + ' cases.</p>' +
      '<div class="btns"><button class="btn pri" id="landMoney">' + fmt(p.money) + ' §</button><button class="btn gem" id="landGems">' + p.gems + ' 💎</button></div>' +
      '<div class="sub center" style="color:#a9b6d6;font-size:12px;margin-top:8px">ou débloquez toute la carte avec « Grand terrain » dans la boutique</div>');
    const go = g => {
      const r = CV.buyChunk(S, c, g);
      if (r) { sfx('error'); U.toast(r, 'bad'); if (g) openShop('gemmes'); return; }
      sfx('win'); closeModal(); U.toast('🗺️ Terrain acheté !', 'gold');
      const CH = N / CV.CHUNK; CV.R.burst((c % CH) * CV.CHUNK + 4, Math.floor(c / CH) * CV.CHUNK + 4, 30, 50, 'confetti');
      CV.recompute(S); U.refreshHud();
    };
    $('landMoney').onclick = () => go(false); $('landGems').onclick = () => go(true);
  }

  // Tutoriel
  const TUT = [
    ['🏗️', 'Bienvenue, Maire !', 'Construisez la ville de vos rêves. Vos habitants ont besoin de <b>routes</b>, d\'<b>électricité</b>, d\'<b>eau</b>, d\'<b>égouts</b> et de <b>services</b> pour être heureux.'],
    ['👆', 'Contrôles', '<b>1 doigt</b> : déplacer la carte (outil Main) ou construire.<br><b>2 doigts</b> : zoomer et se déplacer à tout moment.<br><b>Touchez</b> un bâtiment pour voir ses besoins.'],
    ['🛣️', 'Routes & réseaux', 'Les câbles et tuyaux passent <b>sous les routes</b>. Reliez vos centrales, pompes et stations aux quartiers par la route. Chaque bâtiment doit être à <b>3 cases maximum</b> d\'une route.'],
    ['🏘️', 'Zones R · C · I', 'Zonez du <b style="color:#5cc85c">Résidentiel</b>, du <b style="color:#4aa3ff">Commercial</b> et de l\'<b style="color:#f2b233">Industriel</b>. Les barres à gauche indiquent la demande. L\'industrie pollue : éloignez-la des maisons !'],
    ['🎯', 'Suivez les missions', 'Les missions 🎯 vous guident pas à pas et rapportent de l\'argent et des 💎. Bonne construction !']
  ];
  U.openTutorial = function (i) {
    const [ic, t, p] = TUT[i];
    modal(t, '<div class="tut"><div class="tut-ico">' + ic + '</div><p>' + p + '</p></div><div class="pagedots">' + TUT.map((_, j) => '<i class="' + (j === i ? 'on' : '') + '"></i>').join('') + '</div>' +
      '<div class="btns">' + (i > 0 ? '<button class="btn" id="tutPrev">◀ Retour</button>' : '') + '<button class="btn pri" id="tutNext">' + (i < TUT.length - 1 ? 'Suivant ▶' : 'C\'est parti ! 🚀') + '</button></div>', { noClose: i < TUT.length - 1 && !S.tutorialDone });
    $('tutNext').onclick = () => { sfx('click'); if (i < TUT.length - 1) U.openTutorial(i + 1); else { S.tutorialDone = true; U.closeModal(); openMissions(); } };
    const pv = $('tutPrev'); if (pv) pv.onclick = () => U.openTutorial(i - 1);
  };

  // Célébration de palier
  U.celebrate = function (m) {
    sfx('win'); buzz([40, 60, 40]);
    const c = CV.R.cam; const [tx, ty] = CV.R.worldToTile(c.x, c.y);
    CV.R.burst(tx, ty, 60, 90, 'confetti');
    const unl = CV.BUILD_ORDER.filter(k => CV.BUILDINGS[k].unlock && CV.BUILDINGS[k].unlock <= m.pop && CV.BUILDINGS[k].unlock > (CV.MILESTONES[S.milestone - 1] || { pop: -1 }).pop);
    modal('🎉 Nouveau palier !', '<div class="tut-ico">🏙️</div><p class="center big">' + m.name + '</p><p class="center">Votre ville atteint ' + fmt(m.pop) + ' habitants !</p>' +
      '<p class="center"><b class="pos">+' + fmt(m.reward) + ' §</b> &nbsp; <b style="color:#7fd3ff">+' + m.gems + ' 💎</b></p>' +
      (unl.length ? '<div class="section">Nouveaux bâtiments</div><div class="svc" style="justify-content:center">' + unl.map(k => '<span class="ok">' + CV.BUILDINGS[k].icon + ' ' + CV.BUILDINGS[k].name + '</span>').join('') + '</div>' : '') +
      '<div class="btns"><button class="btn pri" id="celOk">Super ! 🎊</button></div>');
    $('celOk').onclick = closeModal;
    renderTrayIfOpen();
  };
  function renderTrayIfOpen() { if (U.cat) renderTray(); }
  U.renderTrayIfOpen = renderTrayIfOpen;
})();
