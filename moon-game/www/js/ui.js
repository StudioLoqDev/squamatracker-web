// =========================================================
//  Interface : HUD, contrôles tactiles/clavier, panneaux
// =========================================================
import * as THREE from 'three';
import { TOOLS, BAGS, PERMITS, PERMIT_ORDER, BASES, GEAR, REFINE, ROBOTS, ROBOT_UPGRADES, SPECIALS, VEHICLE_SHOP, SECTORS, MISSIONS, FRAGMENTS, CAST, R, FINAL_PCT, fmt, fmtG } from './config.js';
import { G } from './game.js';
import { world, greatDist } from './world.js';
import * as moon from './moon.js';
import { sfx, setSound, setMusic, initAudio } from './audio.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
export const input = { mx: 0, my: 0, lookX: 0, lookY: 0, jump: false, clean: false, hop: true };
export const UI = { open: null, dialogQ: [], mode: 'walk' };
const keys = {};

export function buildUI() {
  const hud = document.createElement('div');
  hud.id = 'hud';
  hud.innerHTML = `
  <div id="helmet"></div>
  <div class="top">
    <div class="leftcol"><div id="missionCard" class="glass"><div class="mt">🎯 Mission</div><div id="missionText">…</div><div class="mbar"><i id="missionBar"></i></div></div><div id="clock" class="glass"></div></div>
    <div id="compass" class="glass"><div id="cstrip"></div><div class="cneedle"></div></div>
    <div id="statCard" class="glass">
      <div class="money">🪙 <b id="money">0</b> <small>cr</small></div>
      <div class="sub"><span id="price">1 cr/g</span> · 🌕 <b id="pct">0 %</b></div>
    </div>
  </div>
  <div id="gauges">
    <div class="gauge"><span>🧺</span><div class="gbar"><i id="gBag"></i></div><small id="tBag">0 g</small></div>
    <div class="gauge"><span>🫧</span><div class="gbar"><i id="gO2"></i></div><small id="tO2">3:00</small></div>
    <div class="gauge hidden" id="jetG"><span>🎇</span><div class="gbar"><i id="gJet"></i></div><small></small></div>
  </div>
  <div id="sector"></div>
  <div id="cross"><i></i></div>
  <button id="prompt" class="hidden"></button>
  <div id="joy"><div id="knob"></div></div>
  <div id="actBtns">
    <button id="bJump" class="round">⤒<small>Sauter</small></button>
    <button id="bClean" class="round big">🥄<small>Nettoyer</small></button>
  </div>
  <div id="sideBtns">
    <button id="bMap" class="glass" title="Carte (M)">🗺️</button>
    <button id="bInv" class="glass" title="Inventaire (I)">🎒</button>
    <button id="bScope" class="glass hidden" title="Télescope (T)">🔭</button>
    <button id="bMenu" class="glass" title="Menu (Échap)">☰</button>
  </div>
  <div id="keysHint">ZQSD / WASD : marcher · Souris : regarder · Clic maintenu : nettoyer · Espace : sauter · E : interagir · M : carte</div>`;
  document.body.appendChild(hud);
  const extra = document.createElement('div');
  extra.innerHTML = `
  <div id="mapUI" class="hidden"><div class="glass maphead"><b>🗺️ Vue orbitale</b><span id="mapInfo"></span></div><button id="mapExit" class="glass">✕ Revenir sur la Lune</button></div>
  <div id="labels"></div>
  <div id="scopeUI" class="hidden"><div class="scopeRing"></div><button id="scopeExit" class="glass">✕</button></div>
  <div id="panelWrap" class="hidden"><div id="panel"></div></div>
  <div id="dialog" class="hidden"></div>
  <div id="toasts"></div>
  <div id="fade"></div>
  <div id="ending" class="hidden"></div>`;
  while (extra.firstChild) document.body.appendChild(extra.firstChild);
  wireControls();
}

// ---------- toasts ----------
export function toast(text, cls) {
  const t = document.createElement('div');
  t.className = 'toast ' + (cls || '');
  t.textContent = text;
  $('toasts').appendChild(t);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  setTimeout(() => t.remove(), 3600);
}

// ---------- contrôles ----------
let joyId = null, lookId = null, joyO = null, lastLook = null;
function wireControls() {
  const cv = $('c');
  const joy = $('joy'), knob = $('knob');
  const isTouch = matchMedia('(pointer: coarse)').matches;
  document.body.classList.toggle('touch', isTouch);
  cv.addEventListener('pointerdown', e => {
    initAudio();
    if (UI.mode === 'map') return mapDown(e);
    if (UI.open) return;
    if (e.pointerType === 'mouse') {
      if (!document.pointerLockElement && !UI.noLock) {
        try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { UI.noLock = true; }); } catch (er) { UI.noLock = true; }
      }
      if (e.button === 0 && document.pointerLockElement) input.clean = true;
      if (!document.pointerLockElement) { lookId = e.pointerId; lastLook = [e.clientX, e.clientY]; if (e.button === 0) UI.dragClean = true; }
      return;
    }
    cv.setPointerCapture(e.pointerId);
    if (e.clientX < innerWidth * 0.42 && joyId === null) {
      joyId = e.pointerId; joyO = [e.clientX, e.clientY];
      joy.style.left = (e.clientX - 60) + 'px'; joy.style.top = (e.clientY - 60) + 'px'; joy.classList.add('on');
    } else if (lookId === null) { lookId = e.pointerId; lastLook = [e.clientX, e.clientY]; }
  });
  cv.addEventListener('pointermove', e => {
    if (UI.mode === 'map') return mapMove(e);
    if (document.pointerLockElement === cv) { input.lookX += e.movementX * 0.0025; input.lookY += e.movementY * 0.0025 * (G.state.settings.invert ? -1 : 1); return; }
    if (e.pointerId === joyId) {
      let dx = e.clientX - joyO[0], dy = e.clientY - joyO[1];
      const l = Math.hypot(dx, dy), m = 55;
      if (l > m) { dx *= m / l; dy *= m / l; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      input.mx = dx / m; input.my = -dy / m;
    } else if (e.pointerId === lookId) {
      const k = e.pointerType === 'mouse' ? 0.004 : 0.0055;
      input.lookX += (e.clientX - lastLook[0]) * k; input.lookY += (e.clientY - lastLook[1]) * k * (G.state.settings.invert ? -1 : 1);
      lastLook = [e.clientX, e.clientY];
    }
  });
  const up = e => {
    if (UI.mode === 'map') return mapUp(e);
    if (e.pointerId === joyId) { joyId = null; input.mx = 0; input.my = 0; knob.style.transform = ''; joy.classList.remove('on'); }
    if (e.pointerId === lookId) { lookId = null; if (UI.dragClean) { UI.dragClean = false; input.clean = false; } }
    if (e.pointerType === 'mouse' && e.button === 0) input.clean = false;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { if (UI.mode === 'map') { UI.mapDist = THREE.MathUtils.clamp(UI.mapDist * Math.exp(e.deltaY * 0.001), 260, 1400); e.preventDefault(); } }, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // boutons tactiles
  const hold = (el, key) => {
    el.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); input[key] = true; el.classList.add('on'); el.setPointerCapture(e.pointerId); });
    const rel = () => { input[key] = false; el.classList.remove('on'); };
    el.addEventListener('pointerup', rel); el.addEventListener('pointercancel', rel); el.addEventListener('lostpointercapture', rel);
  };
  hold($('bClean'), 'clean'); hold($('bJump'), 'jump');
  $('bMap').onclick = () => UI.toggleMap();
  $('bMenu').onclick = () => openMenu();
  $('bInv').onclick = () => openInventory();
  $('bScope').onclick = () => UI.toggleScope();
  $('scopeExit').onclick = () => UI.toggleScope(false);
  $('mapExit').onclick = () => UI.toggleMap(false);
  $('prompt').onclick = () => { sfx('click'); UI.onPrompt && UI.onPrompt(); };
  $('panelWrap').addEventListener('pointerdown', e => { if (e.target === $('panelWrap')) closePanel(); });
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    initAudio();
    keys[e.code] = true;
    if (e.code === 'Space') { input.jump = true; e.preventDefault(); }
    if (e.code === 'KeyE' || e.code === 'Enter') { if (UI.dialogQ.length && !$('dialog').classList.contains('hidden')) nextDialog(); else if (!UI.open && UI.onPrompt) UI.onPrompt(); }
    if (e.code === 'KeyM') UI.toggleMap();
    if (e.code === 'KeyT' && G.state.specials.telescope) UI.toggleScope();
    if (e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); UI.open ? closePanel() : openInventory(); }
    if (e.code === 'Escape') { if (UI.open) closePanel(); else if (UI.mode === 'map') UI.toggleMap(false); else if (!document.pointerLockElement) openMenu(); }
    if (e.code === 'KeyF') input.clean = true;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= 9) G.equipTool(Math.min(n - 1, G.state.toolMax));
  });
  window.addEventListener('keyup', e => {
    keys[e.code] = false;
    if (e.code === 'Space') input.jump = false;
    if (e.code === 'KeyF') input.clean = false;
  });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) input.clean = false; });
}
export function pollKeys() {
  if (joyId !== null) return;
  let x = 0, y = 0;
  if (keys.KeyW || keys.KeyZ || keys.ArrowUp) y += 1;
  if (keys.KeyS || keys.ArrowDown) y -= 1;
  if (keys.KeyA || keys.KeyQ || keys.ArrowLeft) x -= 1;
  if (keys.KeyD || keys.ArrowRight) x += 1;
  input.mx = x; input.my = y;
}

// ---------- carte orbitale ----------
UI.mapDist = 640; UI.mapRot = { yaw: 0, pitch: 0.3 };
let mapPtr = new Map(), mapPinch = 0, mapTap = null;
function mapDown(e) { $('c').setPointerCapture(e.pointerId); mapPtr.set(e.pointerId, [e.clientX, e.clientY]); mapTap = mapPtr.size === 1 ? [e.clientX, e.clientY, performance.now()] : null; if (mapPtr.size === 2) { const [a, b] = [...mapPtr.values()]; mapPinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } }
function mapMove(e) {
  if (!mapPtr.has(e.pointerId)) return;
  const prev = mapPtr.get(e.pointerId);
  mapPtr.set(e.pointerId, [e.clientX, e.clientY]);
  if (mapPtr.size === 2) {
    const [a, b] = [...mapPtr.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    UI.mapDist = THREE.MathUtils.clamp(UI.mapDist * mapPinch / Math.max(1, d), 260, 1400); mapPinch = d; return;
  }
  UI.mapRot.yaw -= (e.clientX - prev[0]) * 0.006; UI.mapRot.pitch = THREE.MathUtils.clamp(UI.mapRot.pitch + (e.clientY - prev[1]) * 0.006, -1.5, 1.5);
  if (mapTap && Math.hypot(e.clientX - mapTap[0], e.clientY - mapTap[1]) > 10) mapTap = null;
}
function mapUp(e) {
  mapPtr.delete(e.pointerId);
  if (mapTap && performance.now() - mapTap[2] < 400) UI.onMapTap && UI.onMapTap(e.clientX, e.clientY);
  mapTap = null;
}

// ---------- HUD ----------
export function updateHUD(h) {
  const s = G.state;
  $('money').textContent = fmt(s.money);
  $('price').textContent = (G.price() < 10 ? G.price().toFixed(2) : fmt(G.price())).replace('.', ',') + ' cr/g';
  const p = G.progress * 100;
  $('pct').textContent = (p < 1 ? p.toFixed(4) : p < 10 ? p.toFixed(2) : p.toFixed(1)).replace('.', ',') + ' %';
  const cap = G.bagCap();
  $('gBag').style.width = (s.specials.teleport ? 100 : Math.min(100, s.bagLoad / cap * 100)) + '%';
  $('gBag').classList.toggle('full', !s.specials.teleport && s.bagLoad >= cap - 0.5);
  $('tBag').textContent = s.specials.teleport ? '🌀 auto' : fmtG(s.bagLoad) + ' / ' + fmtG(cap);
  const o2m = G.o2Max();
  const inf = o2m > 1e8;
  $('gO2').style.width = (inf ? 100 : s.oxygen / o2m * 100) + '%';
  $('gO2').classList.toggle('low', !inf && s.oxygen / o2m < 0.25);
  $('tO2').textContent = inf ? '∞' : Math.floor(s.oxygen / 60) + ':' + String(Math.floor(s.oxygen % 60)).padStart(2, '0');
  const jm = G.jetMax();
  $('jetG').classList.toggle('hidden', !jm);
  if (jm) $('gJet').style.width = (h.fuel / jm * 100) + '%';
  $('clock').innerHTML = h.clock;
  $('sector').innerHTML = h.sector;
  $('bScope').classList.toggle('hidden', !s.specials.telescope);
  $('bClean').firstChild.textContent = G.tool().icon;
  const m = MISSIONS[s.mission];
  $('missionText').textContent = m ? m.text : '🏆 Toutes les missions sont terminées';
  $('missionBar').style.width = (h.missionPct * 100) + '%';
  $('cross').classList.toggle('bad', h.crossBad);
}
export function updateCompass(heading, markers) {
  // heading : radians (0 = Nord), markers : [{bearing, label, color, dist}]
  const W = $('compass').clientWidth;
  const ppr = W / 1.6; // pixels par radian (champ ~92°)
  let html = '';
  const dirs = [['N', 0], ['NE', 0.785], ['E', 1.571], ['SE', 2.356], ['S', 3.1416], ['SO', 3.927], ['O', 4.712], ['NO', 5.498]];
  for (const [l, a] of dirs) {
    let d = a - heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) > 0.85) continue;
    html += `<span class="cd${l.length === 1 ? ' major' : ''}" style="left:${W / 2 + d * ppr}px">${l}</span>`;
  }
  for (const mk of markers) {
    let d = mk.bearing - heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    const clamped = Math.max(-0.78, Math.min(0.78, d));
    html += `<span class="cm${Math.abs(d) > 0.78 ? ' edge' : ''}" style="left:${W / 2 + clamped * ppr}px;color:${mk.color}">${mk.icon}<small>${mk.dist}</small></span>`;
  }
  $('cstrip').innerHTML = html;
}
export function setPrompt(text, fn) {
  const p = $('prompt');
  if (!text) { p.classList.add('hidden'); UI.onPrompt = null; return; }
  if (p.dataset.t !== text) { p.textContent = text; p.dataset.t = text; }
  p.classList.remove('hidden');
  UI.onPrompt = fn;
}
export function setMode(mode) {
  UI.mode = mode;
  document.body.dataset.mode = mode;
  $('mapUI').classList.toggle('hidden', mode !== 'map');
  $('scopeUI').classList.toggle('hidden', mode !== 'scope');
  if (mode !== 'walk' && document.pointerLockElement) document.exitPointerLock();
}

// ---------- dialogues ----------
export function dialog(who, text) {
  UI.dialogQ.push({ who, text });
  if ($('dialog').classList.contains('hidden')) showDialog();
}
function showDialog() {
  const d = UI.dialogQ[0];
  if (!d) { $('dialog').classList.add('hidden'); return; }
  const c = CAST[d.who] || CAST.celeste;
  $('dialog').innerHTML = `<div class="dport">${c.icon}</div><div class="dbody"><div class="dname">${esc(c.name)} <small>${esc(c.role)}</small></div><div class="dtext">${esc(d.text)}</div></div><button id="dOk" class="btn pri">OK ▸</button>`;
  $('dialog').classList.remove('hidden');
  $('dOk').onclick = nextDialog;
}
function nextDialog() { sfx('click'); UI.dialogQ.shift(); showDialog(); }

// ---------- panneaux ----------
export function openPanel(title, html, tabs, onRender) {
  UI.open = title;
  if (document.pointerLockElement) document.exitPointerLock();
  $('panel').innerHTML = `<div class="ph"><h2>${title}</h2><button class="x" id="pClose">✕</button></div>${tabs || ''}<div class="pb">${html}</div>`;
  $('panelWrap').classList.remove('hidden');
  $('pClose').onclick = closePanel;
  if (onRender) onRender($('panel'));
}
export function closePanel() { $('panelWrap').classList.add('hidden'); UI.open = null; input.clean = false; }
UI.closePanel = closePanel;

function card(o) {
  // o : {icon, name, desc, stat, price, state:'buy'|'owned'|'locked'|'na', lockText, action, btnText}
  const cant = o.state === 'buy' && G.state.money < o.price;
  return `<div class="card ${o.state}${cant ? ' cant' : ''}"><div class="ci">${o.icon}</div><div class="cb"><div class="cn">${esc(o.name)}</div><div class="cdsc">${esc(o.desc || '')}</div>${o.stat ? `<div class="cst">${o.stat}</div>` : ''}</div>
    <div class="ca">${o.state === 'owned' ? `<span class="own">${o.ownText || '✓ Possédé'}</span>` : o.state === 'locked' ? `<span class="lock">🔒 ${esc(o.lockText || '')}</span>` : o.state === 'na' ? `<span class="lock">${esc(o.lockText || '')}</span>` :
    `<button class="btn ${cant ? '' : 'pri'}" data-act="${o.action}">${o.btnText || '🪙 ' + fmt(o.price)}</button>`}</div></div>`;
}
const CAT_NAMES = { tools: '🥄 Outils', bags: '🧺 Sacs', gear: '🧑‍🚀 Équipement', refine: '⚗️ Raffinerie', permits: '📝 Autorisations', robots: '🤖 Robotique', vehicles: '🚙 Véhicules', observ: '🔭 Observatoire', research: '🧪 Recherche', orbital: '🛰️ Orbital' };

export function openNode(nodeId, tab) {
  const node = world.nodes[nodeId];
  const def = node.def;
  const s = G.state;
  const rec = G.nodeRec(nodeId);
  const cats = def ? def.shop : [];
  const tabsList = ['info'].concat(cats);
  tab = tab || (cats[0] || 'info');
  const tabs = '<div class="tabs">' + tabsList.map(c => `<button data-tab="${c}" class="${c === tab ? 'on' : ''}">${c === 'info' ? '🏠 Base' : CAT_NAMES[c]}</button>`).join('') + '</div>';
  let h = '';
  const actions = {};
  let ai = 0;
  const act = fn => { const k = 'a' + (ai++); actions[k] = fn; return k; };
  if (tab === 'info') {
    h += `<p class="lead">${esc(def ? def.desc : 'Silo collecteur : dépôt de poussière et station d\'oxygène.')}</p>`;
    h += `<div class="row"><span>Réseau</span><span>${G.connected[nodeId] ? '<b class="pos">✓ Relié au marché</b>' : '<b class="neg">✗ Non relié — la poussière est stockée</b>'}</span></div>`;
    if (rec && rec.stored > 0) h += `<div class="row"><span>Poussière stockée</span><span>${fmtG(rec.stored)}</span></div>`;
    const robotsHere = s.robots.filter(r => r.home === nodeId).length;
    h += `<div class="row"><span>Robots rattachés</span><span>${robotsHere}</span></div>`;
    h += '<div class="btnrow">';
    if (s.permits.lic_tube) h += `<button class="btn" data-act="${act(() => openTubes(nodeId))}">🧪 Construire un tube</button>`;
    else h += `<button class="btn" data-act="${act(() => { closePanel(); toast('🧑‍💼 Licence de transport par tube requise (Bureau des Autorisations, Base Alpha)', 'bad'); })}">🧪 Tube (licence requise)</button>`;
    if (s.robotStock.robot > 0) h += `<button class="btn" data-act="${act(() => { UI.deploy('robot', nodeId); openNode(nodeId, 'info'); })}">🤖 Déployer un robot (${s.robotStock.robot})</button>`;
    if (s.robotStock.drone > 0) h += `<button class="btn" data-act="${act(() => { UI.deploy('drone', nodeId); openNode(nodeId, 'info'); })}">🚁 Déployer un drone (${s.robotStock.drone})</button>`;
    const dests = s.nodes.filter(n => n.id !== nodeId && G.connected[n.id] && G.connected[nodeId] && world.nodes[n.id]);
    if (dests.length) h += `<button class="btn" data-act="${act(() => openTravel(nodeId))}">🚇 Voyager par tube</button>`;
    h += '</div>';
    if (def && def.sanctuary) {
      const ok = G.canActivateHeart();
      h += `<div class="lore">« Quand la pierre sera presque entièrement nue, pose ta main. »</div>`;
      h += `<div class="row"><span>Lune nettoyée</span><span>${(G.progress * 100).toFixed(2).replace('.', ',')} % / ${FINAL_PCT * 100} %</span></div>`;
      h += `<div class="bar"><i style="width:${Math.min(100, G.progress / FINAL_PCT * 100)}%"></i></div>`;
      h += ok ? `<button class="btn gold wide" data-act="${act(() => { closePanel(); UI.onActivateHeart(); })}">✨ Poser la main sur le Cœur</button>` : `<div class="muted">Le Cœur ne répond pas encore.</div>`;
    }
  } else if (tab === 'tools') {
    TOOLS.forEach((t, i) => {
      const owned = i <= s.toolMax;
      const elsewhere = t.shop && !(def.shop.includes('vehicles') && VEHICLE_SHOP.gamma.includes(t.id)) && !(def.shop.includes('research') && VEHICLE_SHOP.epsilon.includes(t.id));
      let state = owned ? 'owned' : i !== s.toolMax + 1 ? 'locked' : elsewhere ? 'na' : 'buy';
      const lock = i > s.toolMax + 1 ? 'Achetez d\'abord : ' + TOOLS[i - 1].name : elsewhere ? (t.shop === 'gamma' ? '🚙 En vente au Garage (Base Gamma)' : '🧪 En vente au Centre de recherche (Epsilon)') : '';
      if (state === 'buy' && t.permit && !s.permits[t.permit]) { state = 'locked'; }
      h += card({ icon: t.icon, name: t.name, desc: t.desc, stat: `Rayon ${t.r.toString().replace('.', ',')} m · ${t.depth >= 255 ? 'aspire tout' : 'profondeur ' + t.depth} · ${t.rate}/s${t.speed ? ' · vitesse x' + t.speed : ''}${t.permit ? ' · 📝 ' + PERMITS[t.permit].name : ''}`,
        price: t.price, state, lockText: state === 'locked' && t.permit && !s.permits[t.permit] && i === s.toolMax + 1 ? 'Nécessite : ' + PERMITS[t.permit].name : lock,
        ownText: owned ? (i === s.tool ? '✓ En main' : '✓ Possédé') : '', action: act(() => { G.buyTool(i); openNode(nodeId, tab); }) });
    });
  } else if (tab === 'vehicles' || tab === 'research' && false) {
    VEHICLE_SHOP.gamma.forEach(id => h += vehicleCard(id, act, nodeId, tab));
  } else if (tab === 'bags') {
    BAGS.forEach((b, i) => {
      if (i === 0) return;
      const state = i <= s.bag ? 'owned' : i === s.bag + 1 ? 'buy' : 'locked';
      h += card({ icon: b.icon, name: b.name, desc: 'Capacité : ' + fmtG(b.cap), price: b.price, state, lockText: 'Achetez d\'abord : ' + BAGS[i - 1].name, action: act(() => { G.buyBag(i); openNode(nodeId, tab); }) });
    });
  } else if (tab === 'gear') {
    const tracks = {};
    GEAR.forEach(g => {
      if (g.track === 'item') { h += card({ icon: g.icon, name: g.name, desc: g.desc, stat: s.siloStock ? 'En stock : ' + s.siloStock : '', price: g.price, state: 'buy', action: act(() => { G.buyGear(g); openNode(nodeId, tab); }) }); return; }
      const idx = (tracks[g.track] = (tracks[g.track] || 0) + 1) - 1;
      const lv = s.gear[g.track];
      let state = idx < lv ? 'owned' : idx === lv ? 'buy' : 'locked';
      if (state === 'buy' && g.permit && !s.permits[g.permit]) state = 'locked';
      h += card({ icon: g.icon, name: g.name, desc: g.desc, price: g.price, state, lockText: g.permit && !s.permits[g.permit] ? 'Nécessite : ' + PERMITS[g.permit].name : 'Niveau précédent requis', action: act(() => { G.buyGear(g); openNode(nodeId, tab); }) });
    });
  } else if (tab === 'refine') {
    const p = G.refinePrice();
    h += `<p class="lead">La raffinerie purifie la poussière : chaque niveau augmente son prix de vente de 40 %.</p>`;
    h += `<div class="row"><span>Niveau actuel</span><span>${s.refine} / ${REFINE.prices.length}</span></div><div class="row"><span>Prix de vente</span><span><b>${G.price().toFixed(2).replace('.', ',')} cr/g</b></span></div>`;
    h += `<div class="row"><span>Bonus fragments</span><span>+${G.fragCount() * 5} %</span></div>`;
    h += p != null ? card({ icon: '⚗️', name: 'Raffinage niveau ' + (s.refine + 1), desc: 'Prix : ' + (G.price() * REFINE.mult).toFixed(2).replace('.', ',') + ' cr/g', price: p, state: 'buy', action: act(() => { G.buyRefine(); openNode(nodeId, tab); }) }) : '<div class="muted">Raffinerie au maximum.</div>';
  } else if (tab === 'permits') {
    h += `<p class="lead">🧑‍💼 « Bureau Lunaire des Autorisations. Prenez un ticket. Ah, vous êtes le seul. Bon. »</p>`;
    PERMIT_ORDER.forEach(id => {
      const p = PERMITS[id];
      h += card({ icon: p.icon, name: p.name, desc: p.desc + ' (formulaire ' + p.form + ')', price: p.price, state: s.permits[id] ? 'owned' : 'buy', ownText: '✓ Tamponné', action: act(() => { G.buyPermit(id); openNode(nodeId, tab); }) });
    });
  } else if (tab === 'robots') {
    h += `<p class="lead">🤖 « BIP. Robots en stock : ${s.robotStock.robot} · Drones : ${s.robotStock.drone}. Déployez-les depuis l\'onglet Base de n\'importe quelle base ou silo. »</p>`;
    for (const type of ['robot', 'drone']) {
      const r = ROBOTS[type];
      const locked = !s.permits[r.permit];
      h += card({ icon: r.icon, name: r.name, desc: r.desc, stat: `Rayon ${r.r} m · ${r.rate}/s · capacité ${fmtG(r.cap)} · portée ${r.range} m · en service : ${s.robots.filter(x => x.type === type).length}`,
        price: G.robotPrice(type), state: locked ? 'locked' : 'buy', lockText: 'Nécessite : ' + PERMITS[r.permit].name, action: act(() => { G.buyRobot(type); openNode(nodeId, tab); }) });
    }
    ROBOT_UPGRADES.forEach(u => h += card({ icon: u.icon, name: u.name, desc: u.desc, price: u.price, state: s.specials[u.id] ? 'owned' : !s.permits[u.permit] ? 'locked' : 'buy', lockText: 'Nécessite : ' + PERMITS[u.permit].name, action: act(() => { G.buyUpgrade(u); openNode(nodeId, tab); }) }));
  } else if (tab === 'vehicles') {
    // (géré plus haut)
  } else if (tab === 'research' || tab === 'observ' || tab === 'orbital') {
    if (tab === 'research') VEHICLE_SHOP.epsilon.forEach(id => h += vehicleCard(id, act, nodeId, tab));
    SPECIALS[tab].forEach(u => {
      let state = s.specials[u.id] ? 'owned' : u.permit && !s.permits[u.permit] ? 'locked' : 'buy';
      if (u.id === 'cannon2' && !s.specials.cannon) state = 'locked';
      h += card({ icon: u.icon, name: u.name, desc: u.desc, price: u.price, state, lockText: u.id === 'cannon2' && !s.specials.cannon ? 'Canon orbital requis' : u.permit ? 'Nécessite : ' + PERMITS[u.permit].name : '', action: act(() => { G.buyUpgrade(u); openNode(nodeId, tab); }) });
    });
  }
  const title = def ? (def.sanctuary ? '✨ ' : '🏠 ') + esc(def.name) : '🛢️ Silo collecteur';
  openPanel(title, h, tabs, p => {
    p.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { sfx('click'); openNode(nodeId, b.dataset.tab); });
    p.querySelectorAll('[data-act]').forEach(b => b.onclick = () => actions[b.dataset.act]());
  });
}
function vehicleCard(id, act, nodeId, tab) {
  const s = G.state;
  const i = TOOLS.findIndex(t => t.id === id), t = TOOLS[i];
  const owned = i <= s.toolMax;
  let state = owned ? 'owned' : i !== s.toolMax + 1 ? 'locked' : t.permit && !s.permits[t.permit] ? 'locked' : 'buy';
  const lock = i > s.toolMax + 1 ? 'Achetez d\'abord : ' + TOOLS[i - 1].name : 'Nécessite : ' + PERMITS[t.permit].name;
  return card({ icon: t.icon, name: t.name, desc: t.desc, stat: `Brosse ${t.r} m · vitesse x${t.speed}`, price: t.price, state, lockText: lock, action: act(() => { G.buyTool(i); openNode(nodeId, tab); }) });
}

function openTubes(fromId) {
  const s = G.state;
  const from = world.nodes[fromId];
  const list = s.nodes.filter(n => n.id !== fromId && world.nodes[n.id]).map(n => ({ n, d: greatDist(from.dir, world.nodes[n.id].dir) })).sort((a, b) => a.d - b.d);
  let h = `<p class="lead">Un tube transporte la poussière sur un tapis roulant jusqu\'au marché de la Base Alpha. 15 cr par mètre, 520 m maximum.</p>`;
  const actions = {};
  list.forEach(({ n, d }, k) => {
    const exists = s.tubes.some(([a, b]) => (a === fromId && b === n.id) || (b === fromId && a === n.id));
    const name = n.type === 'base' ? BASES.find(b => b.id === n.id).name : 'Silo collecteur';
    const cost = G.tubeCost(fromId, n.id);
    actions['t' + k] = () => { if (G.buildTube(fromId, n.id)) { closePanel(); } else openTubes(fromId); };
    h += card({ icon: n.type === 'base' ? '🏠' : '🛢️', name, desc: Math.round(d) + ' m' + (G.connected[n.id] ? ' · relié au marché' : ''), price: cost, state: exists ? 'owned' : d > 520 ? 'na' : 'buy', ownText: '✓ Déjà relié', lockText: 'Trop loin', action: 't' + k, btnText: '🧪 ' + fmt(cost) });
  });
  if (!list.length) h += '<div class="muted">Découvrez d\'autres bases ou posez un silo pour construire un tube.</div>';
  openPanel('🧪 Construire un tube', h, '', p => p.querySelectorAll('[data-act]').forEach(b => b.onclick = () => actions[b.dataset.act]()));
}
function openTravel(fromId) {
  const s = G.state;
  let h = '<p class="lead">Les tubes ont une voie express pour les astronautes. Le voyage est gratuit et instantané.</p>';
  const actions = {};
  s.nodes.filter(n => n.id !== fromId && G.connected[n.id] && world.nodes[n.id]).forEach((n, k) => {
    const name = n.type === 'base' ? BASES.find(b => b.id === n.id).name : 'Silo collecteur';
    actions['v' + k] = () => { closePanel(); UI.travel(n.id); };
    h += card({ icon: n.type === 'base' ? '🏠' : '🛢️', name, desc: Math.round(greatDist(world.nodes[fromId].dir, world.nodes[n.id].dir)) + ' m', price: 0, state: 'buy', action: 'v' + k, btnText: '🚇 Y aller' });
  });
  openPanel('🚇 Voyager par tube', h, '', p => p.querySelectorAll('[data-act]').forEach(b => b.onclick = () => actions[b.dataset.act]()));
}

export function openInventory() {
  const s = G.state;
  let h = '<div class="section">Outils (touches 1 à 9)</div><div class="toolgrid">';
  TOOLS.forEach((t, i) => { if (i <= s.toolMax) h += `<button class="tbtn ${i === s.tool ? 'on' : ''}" data-tool="${i}"><span>${t.icon}</span>${esc(t.name)}</button>`; });
  h += '</div>';
  h += `<div class="section">Inventaire</div>`;
  h += `<div class="row"><span>🛢️ Silos à poser</span><span>${s.siloStock}</span></div>`;
  h += `<div class="row"><span>🤖 Robots en stock</span><span>${s.robotStock.robot}</span></div><div class="row"><span>🚁 Drones en stock</span><span>${s.robotStock.drone}</span></div>`;
  h += `<div class="row"><span>🤖 Robots et drones en service</span><span>${s.robots.length}</span></div>`;
  h += `<div class="row"><span>💠 Fragments de mémoire</span><span>${G.fragCount()} / 12</span></div>`;
  h += '<div class="btnrow">';
  if (s.siloStock > 0) h += '<button class="btn pri" id="iSilo">🛢️ Poser un silo ici</button>';
  h += '<button class="btn" id="iJournal">📖 Journal</button><button class="btn" id="iMissions">🎯 Missions</button></div>';
  openPanel('🎒 Inventaire', h, '', p => {
    p.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { G.equipTool(+b.dataset.tool); closePanel(); });
    if ($('iSilo')) $('iSilo').onclick = () => { closePanel(); UI.placeSilo(); };
    $('iJournal').onclick = openJournal; $('iMissions').onclick = openMissions;
  });
}
export function openMissions() {
  const s = G.state;
  let h = '';
  MISSIONS.forEach((m, i) => {
    if (i > s.mission + 2) return;
    const done = i < s.mission, cur = i === s.mission;
    h += `<div class="mrow ${done ? 'done' : cur ? 'cur' : 'next'}"><span>${done ? '✅' : cur ? '🎯' : '🔒'}</span><div>${esc(m.text)}${m.reward ? `<small>Récompense : ${fmt(m.reward)} cr</small>` : ''}</div></div>`;
  });
  h += `<div class="muted center">${s.mission} / ${MISSIONS.length} missions</div>`;
  openPanel('🎯 Missions', h);
}
export function openJournal() {
  const s = G.state;
  let h = '<p class="lead">Les fragments de mémoire racontent l\'histoire de ce qui se cache sous la poussière. Chaque fragment augmente aussi le prix de vente de 5 %.</p>';
  FRAGMENTS.forEach((f, i) => {
    h += s.fragments[i] ? `<div class="lore"><b>${esc(f.title)}</b><br>${esc(f.text)}</div>` : `<div class="lore locked">💠 Fragment ${i + 1} — non trouvé</div>`;
  });
  openPanel('📖 Journal', h);
}
export function openMenu() {
  const s = G.state, st = s.stats;
  const t = st.playTime;
  let h = `<div class="btnrow"><button class="btn" id="mMis">🎯 Missions</button><button class="btn" id="mJour">📖 Journal</button><button class="btn" id="mInv">🎒 Inventaire</button></div>`;
  h += '<div class="section">Statistiques</div>';
  h += `<div class="row"><span>⏱️ Temps de jeu</span><span>${Math.floor(t / 3600)} h ${String(Math.floor(t / 60) % 60).padStart(2, '0')} min</span></div>`;
  h += `<div class="row"><span>🧹 Poussière ramassée à la main</span><span>${fmtG(st.collected)}</span></div><div class="row"><span>🤖 Poussière ramassée par les robots</span><span>${fmtG(st.robotGrams)}</span></div>`;
  h += `<div class="row"><span>🪙 Crédits gagnés</span><span>${fmt(st.earned)}</span></div><div class="row"><span>👣 Distance parcourue</span><span>${(st.distance / 1000).toFixed(2).replace('.', ',')} km</span></div>`;
  h += '<div class="section">Secteurs</div>';
  SECTORS.forEach(sec => { const p = moon.faceProgress(sec.face) * 100; h += `<div class="row"><span>${sec.permit && !s.permits[sec.permit] ? '🔒' : '🗺️'} ${esc(sec.name)}</span><span>${p.toFixed(2).replace('.', ',')} %</span></div>`; });
  h += '<div class="section">Paramètres</div>';
  const tg = (k, n) => `<div class="toggle"><span>${n}</span><button class="sw ${s.settings[k] ? 'on' : ''}" data-set="${k}"></button></div>`;
  h += tg('sound', '🔊 Sons') + tg('music', '🎵 Musique') + tg('hop', '🦘 Petits bonds en marchant') + tg('invert', '↕️ Inverser le regard vertical');
  h += `<div class="toggle"><span>🖱️ Sensibilité</span><input type="range" id="sens" min="0.4" max="2.2" step="0.1" value="${s.settings.sens}"></div>`;
  h += `<div class="toggle"><span>🔭 Champ de vision</span><input type="range" id="fov" min="60" max="95" step="1" value="${s.settings.fov}"></div>`;
  h += `<div class="toggle"><span>✨ Qualité graphique</span><select id="qual"><option value="auto">Auto</option><option value="high">Haute</option><option value="medium">Moyenne</option><option value="low">Basse</option></select></div>`;
  h += '<div class="btnrow"><button class="btn" id="mSave">💾 Sauvegarder</button><button class="btn" id="mEnd">🎬 Voir la fin (spoiler)</button><button class="btn danger" id="mNew">🗑️ Nouvelle partie</button></div>';
  h += '<div class="muted center">Poussière de Lune v1.0 · sauvegarde automatique</div>';
  openPanel('☰ Menu', h, '', p => {
    $('mMis').onclick = openMissions; $('mJour').onclick = openJournal; $('mInv').onclick = openInventory;
    p.querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
      const k = b.dataset.set; s.settings[k] = !s.settings[k]; b.classList.toggle('on');
      if (k === 'sound') setSound(s.settings.sound); if (k === 'music') setMusic(s.settings.music);
      input.hop = s.settings.hop;
    });
    $('sens').oninput = () => s.settings.sens = +$('sens').value;
    $('fov').oninput = () => { s.settings.fov = +$('fov').value; UI.onFov && UI.onFov(); };
    $('qual').value = s.settings.quality;
    $('qual').onchange = () => { s.settings.quality = $('qual').value; toast('La qualité sera appliquée au prochain lancement', ''); };
    $('mSave').onclick = () => { UI.save(); toast('💾 Partie sauvegardée', 'good'); };
    $('mEnd').onclick = () => confirmBox('🎬 Voir la fin', 'Cette cinématique révèle la fin de l\'histoire. Votre partie n\'est pas modifiée.', 'Regarder', () => { closePanel(); UI.onPreviewEnding(); });
    $('mNew').onclick = () => confirmBox('🗑️ Nouvelle partie', 'Toute votre progression sera effacée.', 'Effacer', () => UI.newGame(), true);
  });
}
export function confirmBox(title, text, ok, fn, danger) {
  let el = $('confirm');
  if (!el) { el = document.createElement('div'); el.id = 'confirm'; document.body.appendChild(el); }
  el.innerHTML = `<div class="cbox"><h3>${title}</h3><p>${esc(text)}</p><div class="btnrow"><button class="btn" id="cNo">Annuler</button><button class="btn ${danger ? 'danger' : 'pri'}" id="cOk">${ok}</button></div></div>`;
  el.classList.remove('hidden');
  $('cNo').onclick = () => el.classList.add('hidden');
  $('cOk').onclick = () => { el.classList.add('hidden'); fn(); };
}

// ---------- étiquettes projetées (carte, télescope) ----------
export function setLabels(list) {
  // list : [{x, y, html, cls}]
  const el = $('labels');
  let h = '';
  for (const l of list) h += `<div class="lbl ${l.cls || ''}" style="transform:translate(${l.x}px,${l.y}px)">${l.html}</div>`;
  el.innerHTML = h;
}
export function fade(on, dur) { const f = $('fade'); f.style.transition = `opacity ${dur || 0.6}s`; f.style.opacity = on ? 1 : 0; }
export { $ };
