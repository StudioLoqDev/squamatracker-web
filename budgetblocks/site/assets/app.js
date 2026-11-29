/* BudgetBlocks — application (aucune connexion bancaire, données stockées sur l'appareil) */
(function () {
  'use strict';
  var KEY = 'budgetblocks_v1';
  var FREE_BUDGETS = 5, FREE_PROJECTS = 2;
  // Pendant le lancement, toutes les fonctions Premium sont offertes (aucun paiement n'est branché).
  // Passer à false quand le paiement sera en place (voir README).
  var LANCEMENT = true;
  var MAX_IMPORT = 8e6; // 8 Mo
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var uid = function () {
    var a = new Uint32Array(2);
    try { crypto.getRandomValues(a); } catch (e) { a[0] = Math.random() * 4294967296; a[1] = Math.random() * 4294967296; }
    return a[0].toString(36) + a[1].toString(36).slice(0, 3);
  };
  var isObj = function (o) { return !!o && typeof o === 'object' && !Array.isArray(o); };
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var MSHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var SPACES = { perso: { name: 'Personnel', icon: '🧑' }, foyer: { name: 'Foyer', icon: '👨‍👩‍👧' }, pro: { name: 'Entreprise', icon: '💼' } };
  var COLORS = ['#efe7ff', '#fff1cf', '#e1f0ff', '#ffe4ee', '#dcf7ef', '#ffe9dc', '#ecf7d9', '#f0e9ff'];
  var ICONS = ['🏠', '🧺', '🚗', '❤️', '🎮', '🍽️', '👕', '📱', '🐾', '🎁', '✈️', '📚', '💡', '🏋️', '☕', '🧾'];
  var PICONS = ['🏖️', '🏡', '🛟', '🚗', '🎓', '💍', '🎮', '🛋️', '✈️', '👶', '🎸', '🏍️'];
  var RATES = [
    { v: 12.3, n: 'Vente de marchandises' },
    { v: 21.2, n: 'Prestations de services commerciales ou artisanales' },
    { v: 26.1, n: 'Profession libérale non réglementée' }
  ];
  // plafonds de chiffre d'affaires 2026-2028 : 203 100 € (vente), 83 600 € (services et libéral)
  var defCeil = function (rate) { return rate === 12.3 ? 203100 : 83600; };
  var defPro = function () { return { rate: 21.2, freq: 'trimestrielle', ceiling: defCeil(21.2) }; };
  var prem = function () { return LANCEMENT || S.premium === true; };
  // un espace déjà utilisé reste toujours accessible : aucune donnée n'est bloquée à la fin du lancement
  var spaceOpen = function (k) { var X = S.spaces[k]; return k === 'perso' || prem() || !!(X && (X.tx.length || X.rec.length || X.projects.length)); };

  // ---------- dates ----------
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var parse = function (s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
  var today = function () { var d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  var ym = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
  var dim = function (y, m) { return new Date(y, m + 1, 0).getDate(); };
  var occ = function (y, m, day) { return new Date(y, m, Math.min(day, dim(y, m))); };
  var addDays = function (d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; };
  var fmtDay = function (d) { return d.getDate() + ' ' + MSHORT[d.getMonth()]; };

  // ---------- argent ----------
  function eur(v, sign) {
    var a = Math.abs(v), dec = Math.round(a * 100) % 100 !== 0;
    var s = a.toLocaleString('fr-FR', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
    if (sign) return (v > 0 ? '+ ' : v < 0 ? '- ' : '') + s;
    return (v < 0 ? '- ' : '') + s;
  }
  var num = function (s) { var v = parseFloat(String(s).replace(/\s/g, '').replace(',', '.')); return isFinite(v) ? v : 0; };

  // ---------- état ----------
  var S;
  function blankSpace() { return { tx: [], rec: [], budgets: [], projects: [], goal: null }; }
  // Toute donnée lue (stockage local ou fichier importé) est reconstruite champ par champ :
  // types, longueurs et formats vérifiés, rien d'inattendu n'arrive jusqu'à l'affichage.
  var ID_RE = /^[A-Za-z0-9_-]{1,40}$/, DATE_RE = /^\d{4}-\d{2}-\d{2}$/, YM_RE = /^\d{4}-\d{2}$/, COLOR_RE = /^#[0-9a-fA-F]{6}$/;
  var str = function (v, max) { return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : ''; };
  var money = function (v) { v = typeof v === 'number' ? v : parseFloat(v); return isFinite(v) ? Math.round(Math.max(-1e9, Math.min(1e9, v)) * 100) / 100 : 0; };
  var icon = function (v, def) { return typeof v === 'string' && v.length > 0 && v.length <= 12 && !/[\u0000-\u007f]/.test(v) ? v : def; };
  var isId = function (v) { return typeof v === 'string' && ID_RE.test(v); };
  var list = function (v, max) { return Array.isArray(v) ? v.slice(0, max).filter(isObj) : []; };
  function cleanSpace(X) {
    X = isObj(X) ? X : {};
    var out = blankSpace(), seen = {};
    var sid = function (v) { var id = isId(v) && !seen[v] ? v : uid(); seen[id] = true; return id; };
    out.budgets = list(X.budgets, 60).map(function (b, i) { return { id: sid(b.id), name: str(b.name, 40) || 'Budget', icon: icon(b.icon, '🧾'), color: COLOR_RE.test(b.color) ? b.color : COLORS[i % COLORS.length], limit: Math.max(0, money(b.limit)) }; });
    out.projects = list(X.projects, 60).map(function (p) { return { id: sid(p.id), name: str(p.name, 60) || 'Projet', icon: icon(p.icon, '🎯'), target: Math.max(0, money(p.target)), saved: Math.max(0, money(p.saved)) }; });
    out.rec = list(X.rec, 300).map(function (r) {
      var o = { id: sid(r.id), label: str(r.label, 80) || 'Opération', amount: Math.abs(money(r.amount)), day: Math.min(31, Math.max(1, parseInt(r.day, 10) || 1)), cat: isId(r.cat) ? r.cat : 'autre', kind: r.kind === 'in' ? 'in' : 'out', start: YM_RE.test(r.start) ? r.start : ym(today()) };
      if (r.paused === true) o.paused = true;
      var sk = Array.isArray(r.skip) ? r.skip.filter(function (x) { return typeof x === 'string' && YM_RE.test(x); }).slice(-120) : [];
      if (sk.length) o.skip = sk;
      return o;
    });
    out.tx = list(X.tx, 50000).filter(function (x) { return typeof x.date === 'string' && DATE_RE.test(x.date) && isFinite(parse(x.date)); }).map(function (x) {
      var o = { id: sid(x.id), date: x.date, amount: money(x.amount), label: str(x.label, 80), cat: isId(x.cat) ? x.cat : 'autre' };
      if (isId(x.rec)) o.rec = x.rec;
      return o;
    });
    if (isObj(X.goal) && isId(X.goal.budget)) out.goal = { budget: X.goal.budget, pct: [5, 10, 15, 20, 30].indexOf(+X.goal.pct) >= 0 ? +X.goal.pct : 10 };
    return out;
  }
  function cleanState(s) {
    if (!isObj(s) || s.v !== 1 || !isObj(s.spaces)) return null;
    var out = { v: 1, name: str(s.name, 30), current: typeof s.current === 'string' && own(SPACES, s.current) ? s.current : 'perso', premium: s.premium === true, example: s.example === true, spaces: {} };
    Object.keys(SPACES).forEach(function (k) { out.spaces[k] = cleanSpace(s.spaces[k]); });
    var p = isObj(s.pro) ? s.pro : {}, rate = +p.rate;
    if (!RATES.some(function (r) { return r.v === rate; })) rate = 21.2;
    var ceil = money(p.ceiling);
    if (!(ceil > 0) || ceil === 77700 || ceil === 188700) ceil = defCeil(rate); // anciens plafonds 2023-2025
    out.pro = { rate: rate, freq: p.freq === 'mensuelle' ? 'mensuelle' : 'trimestrielle', ceiling: ceil };
    ['created', 'lastExport', 'snoozeBackup'].forEach(function (k) { if (typeof s[k] === 'number' && isFinite(s[k])) out[k] = s[k]; });
    out.dismissed = { install: isObj(s.dismissed) && s.dismissed.install === true };
    return out;
  }
  var loadIssue = null, saveOk = true;
  function load() {
    var raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { saveOk = false; return null; }
    if (!raw) return null;
    var s = null;
    try { s = cleanState(JSON.parse(raw)); } catch (e) { s = null; }
    if (!s) {
      // données illisibles : on en garde une copie intacte avant de repartir sur l'exemple
      try { localStorage.setItem(KEY + '_illisible', raw); } catch (e) { /* stockage plein */ }
      loadIssue = 'corrupt';
    }
    return s;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); saveOk = true; } catch (e) { saveOk = false; }
  }
  function sp() { return S.spaces[S.current]; }

  // ---------- données d'exemple ----------
  function seed() {
    var t = today(), Y = t.getFullYear(), M = t.getMonth(), D = t.getDate();
    var s = { v: 1, name: 'Alex', current: 'perso', premium: false, example: true, spaces: { perso: blankSpace(), foyer: blankSpace(), pro: blankSpace() },
      pro: defPro(), dismissed: {} };
    var P = s.spaces.perso;
    P.budgets = [
      { id: 'logement', name: 'Logement', icon: '🏠', color: COLORS[0], limit: 900 },
      { id: 'courses', name: 'Courses', icon: '🧺', color: COLORS[1], limit: 400 },
      { id: 'transports', name: 'Transports', icon: '🚗', color: COLORS[2], limit: 250 },
      { id: 'sante', name: 'Santé', icon: '❤️', color: COLORS[3], limit: 100 },
      { id: 'loisirs', name: 'Loisirs', icon: '🎮', color: COLORS[4], limit: 200 }
    ];
    // quelques échéances encore à venir ce mois-ci (quel que soit le jour)
    var last = dim(Y, M), soon1 = D < last ? Math.min(last, D + 2) : 28, soon2 = D < last ? Math.min(last, D + 5) : 28;
    var st6 = ym(new Date(Y, M - 6, 1));
    P.rec = [
      { id: 'r1', label: 'Salaire', amount: 2400, day: 1, cat: 'revenu', kind: 'in', start: st6 },
      { id: 'r2', label: 'Loyer', amount: 750, day: 3, cat: 'logement', kind: 'out', start: st6 },
      { id: 'r3', label: 'Assurance auto', amount: 65, day: soon1, cat: 'transports', kind: 'out', start: st6 },
      { id: 'r4', label: 'Internet', amount: 29.99, day: soon2, cat: 'logement', kind: 'out', start: st6 },
      { id: 'r5', label: 'Électricité', amount: 85, day: Math.max(1, Math.min(D, 12)), cat: 'logement', kind: 'out', start: st6 },
      { id: 'r6', label: 'Abonnement streaming', amount: 13.49, day: soon1, cat: 'loisirs', kind: 'out', start: st6 }
    ];
    // dépenses du mois en cours (étalées jusqu'à aujourd'hui)
    var ex = [['Courses Lidl', 'courses', 86.4], ['Marché', 'courses', 32.6], ['Courses Carrefour', 'courses', 112.3], ['Boulangerie', 'courses', 14.7], ['Courses Lidl', 'courses', 74],
      ['Essence', 'transports', 62], ['Passe Navigo', 'transports', 58], ['Pharmacie', 'sante', 24.5], ['Médecin', 'sante', 35.5], ['Cinéma', 'loisirs', 24], ['Resto entre amis', 'loisirs', 41], ['Jeu vidéo', 'loisirs', 25]];
    ex.forEach(function (e, i) { var d = Math.max(1, Math.round(1 + (D - 1) * (i + 1) / (ex.length + 1))); P.tx.push({ id: uid(), date: ymd(new Date(Y, M, d)), amount: -e[2], label: e[0], cat: e[1] }); });
    // historique des 5 mois précédents (pour les analyses)
    for (var k = 1; k <= 5; k++) {
      var y = new Date(Y, M - k, 1);
      var f = 0.85 + ((k * 37) % 30) / 100;
      [['Courses', 'courses', 360], ['Essence', 'transports', 140], ['Santé', 'sante', 55], ['Sorties', 'loisirs', 150]].forEach(function (e, i) {
        P.tx.push({ id: uid(), date: ymd(new Date(y.getFullYear(), y.getMonth(), 8 + i * 5)), amount: -Math.round(e[2] * f * 100) / 100, label: e[0], cat: e[1] });
      });
    }
    P.projects = [
      { id: 'p1', name: 'Vacances en famille', icon: '🏖️', target: 2000, saved: 1200 },
      { id: 'p2', name: 'Apport maison', icon: '🏡', target: 20000, saved: 8500 }
    ];
    P.goal = { budget: 'loisirs', pct: 10 };
    // espace entreprise d'exemple
    var E = s.spaces.pro;
    E.budgets = [
      { id: 'outils', name: 'Outils & logiciels', icon: '💻', color: COLORS[2], limit: 60 },
      { id: 'materiel', name: 'Matériel', icon: '🖨️', color: COLORS[1], limit: 150 }
    ];
    E.rec = [{ id: 'e1', label: 'Hébergement web', amount: 12, day: 5, cat: 'outils', kind: 'out', start: ym(new Date(Y, M - 6, 1)) }];
    var inv = [[2, 'Site vitrine — client A', 850], [4, 'Maintenance application', 300], [6, 'Formation WordPress', 240]];
    for (k = 0; k <= 5; k++) inv.forEach(function (e, i) { var dd = new Date(Y, M - k, Math.min(e[0] + i * 6, k === 0 ? Math.max(1, D) : 28)); if (k > 0 || i < 2) E.tx.push({ id: uid(), date: ymd(dd), amount: Math.round(e[2] * (0.8 + ((k + i) % 4) / 10)), label: e[1], cat: 'revenu' }); });
    E.tx.push({ id: uid(), date: ymd(new Date(Y, M, Math.max(1, D - 1))), amount: -24.9, label: 'Filament impression 3D', cat: 'materiel' });
    return s;
  }

  // ---------- opérations récurrentes ----------
  function materialize() {
    var t = today();
    Object.keys(S.spaces).forEach(function (key) {
      var X = S.spaces[key];
      X.rec.forEach(function (r) {
        if (r.paused) return;
        var start = r.start ? parse(r.start + '-01') : new Date(t.getFullYear(), t.getMonth(), 1);
        for (var d = new Date(start.getFullYear(), start.getMonth(), 1); d <= t; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
          var o = occ(d.getFullYear(), d.getMonth(), r.day);
          if (o > t) continue;
          var tag = ym(o);
          if (r.skip && r.skip.indexOf(tag) >= 0) continue;
          if (X.tx.some(function (x) { return x.rec === r.id && x.date.slice(0, 7) === tag; })) continue;
          X.tx.push({ id: uid(), date: ymd(o), amount: r.kind === 'in' ? r.amount : -r.amount, label: r.label, cat: r.cat, rec: r.id });
        }
      });
    });
  }
  function nextIncome(X) {
    var t = today(), best = null;
    X.rec.forEach(function (r) {
      if (r.kind !== 'in' || r.paused) return;
      for (var i = 0; i < 2; i++) {
        var o = occ(t.getFullYear(), t.getMonth() + i, r.day);
        if (o > t) { if (!best || o < best.date) best = { date: o, label: r.label, amount: r.amount }; break; }
      }
    });
    return best;
  }
  // échéances (dépenses récurrentes) entre deux dates exclues/incluses
  function dueBetween(X, from, to) {
    var out = [];
    X.rec.forEach(function (r) {
      if (r.kind !== 'out' || r.paused) return;
      for (var i = 0; i < 3; i++) {
        var o = occ(from.getFullYear(), from.getMonth() + i, r.day);
        if (o > from && o <= to && !(r.skip && r.skip.indexOf(ym(o)) >= 0)) out.push({ date: o, label: r.label, amount: r.amount, cat: r.cat, rec: r.id });
      }
    });
    return out.sort(function (a, b) { return a.date - b.date; });
  }

  // ---------- calculs ----------
  function monthTx(X, y, m) { var tag = y + '-' + pad(m + 1); return X.tx.filter(function (x) { return x.date.slice(0, 7) === tag; }); }
  function stats(X) {
    var t = today(), tx = monthTx(X, t.getFullYear(), t.getMonth());
    var inc = 0, out = 0;
    tx.forEach(function (x) { if (x.amount > 0) inc += x.amount; else out -= x.amount; });
    var ni = nextIncome(X);
    var end = ni ? addDays(ni.date, -1) : new Date(t.getFullYear(), t.getMonth() + 1, 0);
    var upcoming = dueBetween(X, t, end).reduce(function (a, b) { return a + b.amount; }, 0);
    var provision = S.current === 'pro' ? urssaf().provisionMonth : 0;
    return { inc: inc, out: out, upcoming: upcoming, provision: provision, dispo: inc - out - upcoming - provision, next: ni, end: end };
  }
  function spentIn(X, cat, y, m) { return monthTx(X, y, m).filter(function (x) { return x.cat === cat && x.amount < 0; }).reduce(function (a, b) { return a - b.amount; }, 0); }
  function catOf(X, id) {
    if (id === 'revenu') return { name: 'Revenu', icon: '💶', color: '#dff7e9' };
    if (id === 'epargne') return { name: 'Épargne', icon: '🐷', color: '#ffe4ee' };
    if (id === 'urssaf') return { name: 'URSSAF', icon: '🏛️', color: '#e8e3ff' };
    var b = X.budgets.find(function (b) { return b.id === id; });
    return b || { name: 'Autre', icon: '🧾', color: '#f1f0f6' };
  }
  // micro-entreprise
  function urssaf() {
    var E = S.spaces.pro, cfg = S.pro, t = today(), Y = t.getFullYear(), M = t.getMonth();
    var caOf = function (y, m) { return monthTx(E, y, m).filter(function (x) { return x.amount > 0; }).reduce(function (a, b) { return a + b.amount; }, 0); };
    var caMonth = caOf(Y, M);
    var qStart = Math.floor(M / 3) * 3, caQuarter = 0;
    for (var m = qStart; m <= M; m++) caQuarter += caOf(Y, m);
    var caYear = 0; for (m = 0; m <= M; m++) caYear += caOf(Y, m);
    var period = cfg.freq === 'mensuelle' ? caMonth : caQuarter;
    // prochaine échéance : fin du mois suivant (mensuelle) ou 30/04, 31/07, 31/10, 31/01 (trimestrielle)
    var deadline, declareFor;
    if (cfg.freq === 'mensuelle') { deadline = new Date(Y, M + 1, dim(Y, M + 1)); declareFor = MONTHS[M] + ' ' + Y; }
    else { var q = Math.floor(M / 3); deadline = new Date(Y, q * 3 + 4, 0); declareFor = (q + 1) + 'ᵉ trimestre ' + Y; }
    return { rate: cfg.rate, caMonth: caMonth, period: period, cotis: period * cfg.rate / 100, provisionMonth: caMonth * cfg.rate / 100, caYear: caYear, ceiling: cfg.ceiling, deadline: deadline, declareFor: declareFor };
  }

  // ---------- rendu ----------
  var route = 'tableau-de-bord';
  var ROUTES = { 'tableau-de-bord': vDash, operations: vOps, budgets: vBudgets, projets: vProjects, calendrier: vCal, analyses: vAnalyses, parametres: vSettings, premium: vPremium };
  var NAV = [['tableau-de-bord', '🏠', 'Tableau de bord'], ['operations', '💳', 'Mes finances'], ['budgets', '🧱', 'Budgets'], ['projets', '🎯', 'Projets'], ['calendrier', '📅', 'Calendrier'], ['analyses', '📊', 'Analyses']];
  function render(noSave) {
    materialize();
    if (!noSave) save();
    var r = (location.hash || '').replace('#', '');
    route = ROUTES[r] ? r : 'tableau-de-bord';
    // navigation latérale
    $('#nav').innerHTML = NAV.map(function (n) { return '<a class="navlink' + (route === n[0] ? ' on' : '') + '" href="#' + n[0] + '"><span class="e">' + n[1] + '</span>' + n[2] + '</a>'; }).join('');
    $('#spaces').innerHTML = Object.keys(SPACES).map(function (k) {
      var lock = spaceOpen(k) ? '' : '<span class="lock">🔒</span>';
      return '<button class="spacebtn' + (S.current === k ? ' on' : '') + '" data-space="' + k + '"><span class="e">' + SPACES[k].icon + '</span>' + SPACES[k].name + lock + '</button>';
    }).join('');
    $('#pills').innerHTML = Object.keys(SPACES).map(function (k) { return '<button class="' + (S.current === k ? 'on' : '') + '" data-space="' + k + '">' + SPACES[k].icon + ' ' + SPACES[k].name + (spaceOpen(k) ? '' : ' 🔒') + '</button>'; }).join('');
    $('#tabbar').innerHTML = [['tableau-de-bord', '🏠', 'Accueil'], ['operations', '💳', 'Finances'], ['budgets', '🧱', 'Budgets'], ['projets', '🎯', 'Projets'], ['analyses', '📊', 'Analyses']]
      .map(function (n) { return '<button class="' + (route === n[0] ? 'on' : '') + '" data-go="' + n[0] + '"><span class="e">' + n[1] + '</span>' + n[2] + '</button>'; }).join('');
    $('#avatar').textContent = (S.name || '?').charAt(0).toUpperCase();
    renderBanner();
    var alerts = notifications();
    $('#belldot').classList.toggle('hidden', !alerts.length);
    $('#view').innerHTML = ROUTES[route]();
    $('#fab').classList.toggle('hidden', route === 'parametres' || route === 'premium');
    labelButtons($('#view'));
  }
  // les boutons qui n'affichent qu'un symbole reçoivent un nom lisible par les lecteurs d'écran
  function labelButtons(root) { root.querySelectorAll('button[title]:not([aria-label])').forEach(function (b) { b.setAttribute('aria-label', b.title); }); }

  // ---------- protection des données ----------
  var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = function () { return navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches); };
  var installEvt = null;
  var DAY = 864e5;
  function userTxCount() { return Object.keys(S.spaces).reduce(function (a, k) { return a + S.spaces[k].tx.filter(function (x) { return !x.rec; }).length; }, 0); }
  function needBackup() {
    if (S.example || userTxCount() < 5) return false;
    var now = Date.now(), ref = S.lastExport || S.created || now;
    return now - ref > 30 * DAY && now > (S.snoozeBackup || 0);
  }
  function renderBanner() {
    var h = '';
    if (!saveOk) h = '<div class="banner warn">⚠️ Ce navigateur n\'enregistre pas vos données (navigation privée ou stockage plein). Exportez-les avant de fermer la page.<button class="btn small pri" data-act="export">Exporter</button></div>';
    else if (loadIssue === 'corrupt') h = '<div class="banner warn">⚠️ Vos données précédentes n\'ont pas pu être lues. Une copie intacte est gardée sur cet appareil.<button class="btn small" data-act="dl-broken">Télécharger la copie</button><button class="btn small pri" data-act="dismiss-broken">OK</button></div>';
    else if (S.example) h = '<div class="banner">🧪 Ce sont des données d\'exemple pour vous montrer l\'app.<button class="btn small pri" data-act="fresh">Partir de zéro</button></div>';
    else if (needBackup()) h = '<div class="banner">💾 Vos données ne sont que sur cet appareil : pensez à les sauvegarder.<button class="btn small" data-act="snooze-backup">Plus tard</button><button class="btn small pri" data-act="export">Sauvegarder</button></div>';
    else if (!standalone() && !S.dismissed.install && isIOS) h = '<div class="banner">📲 Sur iPhone, ajoutez BudgetBlocks à l\'écran d\'accueil (bouton Partager, puis « Sur l\'écran d\'accueil ») : sinon Safari peut effacer vos données après 7 jours sans visite.<button class="btn small pri" data-act="dismiss-install">J\'ai compris</button></div>';
    else if (!standalone() && !S.dismissed.install && installEvt) h = '<div class="banner">📲 Installez BudgetBlocks pour l\'ouvrir comme une app, même sans connexion.<button class="btn small" data-act="dismiss-install">Plus tard</button><button class="btn small pri" data-act="install">Installer</button></div>';
    $('#banner').innerHTML = h;
  }
  function installHtml() {
    if (standalone()) return '<p style="font-weight:700">✅ BudgetBlocks est installé sur cet appareil. Il fonctionne aussi sans connexion.</p>';
    if (installEvt) return '<p style="color:var(--ink2);font-weight:600">Ouvrez BudgetBlocks comme une app, depuis votre écran d\'accueil, même sans connexion.</p><button class="btn pri" data-act="install">📲 Installer</button>';
    if (isIOS) return '<p style="color:var(--ink2);font-weight:600">Dans Safari, touchez le bouton <b>Partager</b>, puis <b>« Sur l\'écran d\'accueil »</b>. Une fois installé, BudgetBlocks fonctionne sans connexion et Safari ne peut plus effacer vos données au bout de 7 jours.</p>';
    return '<p style="color:var(--ink2);font-weight:600">Dans le menu de votre navigateur, choisissez <b>« Installer l\'application »</b> ou <b>« Ajouter à l\'écran d\'accueil »</b>. BudgetBlocks fonctionnera alors sans connexion.</p>';
  }
  function askPersist() {
    if (S.example || !navigator.storage || !navigator.storage.persist) return;
    navigator.storage.persisted().then(function (ok) { if (!ok) return navigator.storage.persist(); }).catch(function () { /* non pris en charge */ });
  }
  function download(name, text) {
    var url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  // annulation : on garde une copie de l'état avant une action destructrice
  function undoTo(snapshot) { return function () { var s = cleanState(JSON.parse(snapshot)); if (s) { S = s; render(); toast('↩️ Action annulée'); } }; }
  function importText(txt) {
    if (txt.length > MAX_IMPORT) { toast('Fichier trop volumineux'); return; }
    var s = null;
    try { s = cleanState(JSON.parse(txt)); } catch (er) { s = null; }
    if (!s) { toast('Fichier non reconnu : utilisez un export BudgetBlocks'); return; }
    confirmBox('Importer ces données ?', 'Les données actuelles de cet appareil seront remplacées par celles du fichier.', 'Importer', function () {
      var before = JSON.stringify(S);
      s.example = false; s.lastExport = s.lastExport || Date.now(); S = s; render(); askPersist(); toast('⬆️ Données importées', undoTo(before));
    }, false);
  }

  function mascot(w) { return '<img src="../assets/blocky/content.webp" alt="" width="' + w + '" height="' + w + '">'; }
  function bar(p, cls) { var c = p > 1 ? 'over' : p > 0.9 ? 'warn' : ''; return '<div class="bar ' + (cls || '') + '"><i class="' + c + '" style="width:' + Math.min(100, Math.max(0, p * 100)).toFixed(0) + '%"></i></div>'; }

  function vDash() {
    var X = sp(), st = stats(X), t = today();
    var h = '';
    var hour = new Date().getHours();
    var todayTx = X.tx.some(function (x) { return x.date === ymd(t) && !x.rec; });
    var hello = { perso: 'On garde le cap sur vos objectifs !', foyer: 'Le budget commun de la maison.', pro: 'Votre activité, cotisations comprises.' }[S.current];
    h += '<div class="hello"><h1>Bonjour ' + esc(S.name || '') + ' 👋</h1><p>' + hello + '</p></div>';
    if (hour >= 18 && !todayTx && !S.example) h += '<div class="tip">' + mascot(48) + '<div>Blocky : « Tu as dépensé quelque chose aujourd\'hui ? Note-le en 2 secondes avec le bouton + »</div></div>';
    h += '<div class="grid dash">';
    // disponible
    var ratio = st.inc > 0 ? Math.max(0, st.dispo) / st.inc : 0;
    var until = st.next ? 'jusqu\'au ' + fmtDay(st.next.date) + ' (' + esc(st.next.label) + ')' : 'jusqu\'à la fin du mois';
    h += '<div class="card hero"><div><div class="lab">Disponible jusqu\'à votre prochaine rentrée d\'argent <small title="Revenus du mois − dépenses faites − factures à venir avant la prochaine paie' + (S.current === 'pro' ? ' − cotisations URSSAF' : '') + '">ⓘ</small></div>' +
      '<div class="big num' + (st.dispo < 0 ? ' neg' : '') + '">' + eur(st.dispo) + '</div>' + bar(ratio) +
      '<div class="sub">' + eur(st.inc) + ' de revenus − ' + eur(st.out + st.upcoming) + ' de dépenses' + (st.provision ? ' − ' + eur(st.provision) + ' d\'URSSAF' : '') + ' · ' + until + '</div></div>' +
      '<img src="../assets/blocky/scene.webp" alt="" width="190" height="190"></div>';
    // ce mois-ci
    h += '<div class="card month"><div class="head"><h2>📅 Ce mois-ci</h2></div>' +
      '<div class="mrow">🟢 Revenus<span class="v pos num">' + eur(st.inc, true) + '</span></div>' +
      '<div class="mrow">🔻 Dépenses (réalisées)<span class="v neg num">' + eur(-st.out, true) + '</span></div>' +
      '<div class="mrow">🗓️ Restant à payer avant la paie<span class="v neg num">' + eur(-st.upcoming, true) + '</span></div>' +
      (S.current === 'pro' ? '<div class="mrow">🏛️ URSSAF à provisionner<span class="v neg num">' + eur(-st.provision, true) + '</span></div>' : '') + '</div>';
    // budgets
    h += '<div class="card budgets"><div class="head"><h2>🧱 Mes budgets</h2><a href="#budgets">Tout voir →</a></div><div class="btiles">';
    X.budgets.slice(0, 6).forEach(function (b) {
      var s = spentIn(X, b.id, t.getFullYear(), t.getMonth()), p = b.limit ? s / b.limit : 0;
      h += '<button class="btile" style="background:' + b.color + '" data-edit-budget="' + b.id + '"><span class="ic">' + b.icon + '</span><span class="n">' + esc(b.name) + '</span><span class="a num">' + eur(s) + '</span><span class="l">/ ' + eur(b.limit) + '</span>' + bar(p, 'thin') + '<span class="p">' + Math.round(p * 100) + ' %</span></button>';
    });
    h += '<button class="btile add" data-act="add-budget"><span class="plus">+</span>Ajouter<br>un budget</button></div></div>';
    // projets
    h += '<div class="card projects"><div class="head"><h2>🎯 Mes projets</h2><a href="#projets">Tout voir →</a></div>';
    if (!X.projects.length) h += '<div class="empty">Aucun projet pour l\'instant.<br><button class="btn small" data-act="add-project" style="margin-top:8px">Créer un projet</button></div>';
    X.projects.slice(0, 2).forEach(function (p) { h += projRow(p); });
    h += '</div>';
    // échéances
    var bills = dueBetween(X, t, addDays(t, 31)).slice(0, 5);
    h += '<div class="card bills"><div class="head"><h2>🗓️ Prochaines échéances</h2><a href="#calendrier">Voir le calendrier →</a></div>';
    if (!bills.length) h += '<div class="empty">Aucune échéance dans les 30 prochains jours.<br><button class="btn small" data-go="operations" style="margin-top:8px">Ajouter une opération récurrente</button></div>';
    bills.forEach(function (b) { var c = catOf(X, b.cat); h += '<div class="bill"><span>' + c.icon + '</span><span>' + esc(b.label) + '</span><span class="d">' + fmtDay(b.date) + '</span><span class="v num">' + eur(b.amount) + '</span></div>'; });
    h += '</div>';
    // objectif
    h += '<div class="card goal">' + goalHtml(X) + '</div>';
    // micro-entreprise
    if (S.current === 'pro') {
      var u = urssaf();
      var pc = u.ceiling ? u.caYear / u.ceiling : 0;
      h += '<div class="card pro"><div class="head"><h2>🏛️ Micro-entreprise</h2><a href="#parametres" style="color:#d6ccff">Réglages →</a></div><div class="kpis">' +
        '<div class="kpi"><div class="l">À mettre de côté (' + esc(u.declareFor) + ')</div><div class="v num">' + eur(u.cotis) + '</div><small>' + eur(u.period) + ' encaissés × ' + String(u.rate).replace('.', ',') + ' %</small></div>' +
        '<div class="kpi"><div class="l">Prochaine déclaration</div><div class="v">' + fmtDay(u.deadline) + '</div><small>Déclaration ' + esc(S.pro.freq) + ' · ' + Math.max(0, Math.round((u.deadline - t) / 864e5)) + ' jours restants</small></div>' +
        '<div class="kpi"><div class="l">Chiffre d\'affaires ' + t.getFullYear() + '</div><div class="v num">' + eur(u.caYear) + '</div><small>' + Math.round(pc * 100) + ' % du plafond (' + eur(u.ceiling) + ')' + (pc > 0.8 ? ' ⚠️' : '') + '</small>' + bar(pc) + '</div>' +
        '</div><p style="color:#c9bfff;font-size:12.5px;margin:12px 0 0">Taux indicatif à vérifier sur autoentrepreneur.urssaf.fr. Le plafond est modifiable dans les réglages.</p></div>';
    }
    h += '</div>';
    return h;
  }
  function projRow(p) {
    var r = p.target ? p.saved / p.target : 0;
    return '<div class="proj"><span class="ic">' + p.icon + '</span><div class="b"><div class="n">' + esc(p.name) + '</div><div class="a num">' + eur(p.saved) + ' / ' + eur(p.target) + '</div><div class="pr">' + bar(r, 'thin') + Math.round(r * 100) + ' %</div></div><button class="go" data-save-project="' + p.id + '" title="Mettre de l\'argent de côté">＋</button></div>';
  }
  function goalHtml(X) {
    var g = X.goal, t = today();
    if (!g || !X.budgets.find(function (b) { return b.id === g.budget; })) {
      return '<div class="head"><h2>⭐ Mon objectif du mois</h2></div><div class="t">Choisissez un petit défi, par exemple dépenser 10 % de moins en loisirs.</div><button class="btn small" data-act="goal">Choisir un objectif</button><span class="trophy">🏆</span>';
    }
    var b = X.budgets.find(function (x) { return x.id === g.budget; });
    var last = spentIn(X, b.id, t.getFullYear(), t.getMonth() - 1) || b.limit;
    var target = last * (1 - g.pct / 100);
    var spent = spentIn(X, b.id, t.getFullYear(), t.getMonth());
    var left = target - spent;
    var p = target > 0 ? Math.min(1, spent / target) : 1;
    return '<div class="head"><h2>⭐ Mon objectif du mois</h2><button class="lnk" data-act="goal">Modifier</button></div><div class="t">Réduire mes dépenses « ' + esc(b.name) + ' » de ' + g.pct + ' %</div>' +
      '<div class="pr">' + bar(p) + '<span class="num">' + eur(spent) + ' / ' + eur(target) + '</span></div>' +
      '<p style="font-weight:700;color:' + (left >= 0 ? 'var(--green)' : 'var(--red)') + ';margin:10px 0 0;max-width:75%">' + (left >= 0 ? 'Encore ' + eur(left) + ' avant la limite. Vous êtes sur la bonne voie !' : 'Objectif dépassé de ' + eur(-left) + '. Ce n\'est pas grave, on recommence le mois prochain.') + '</p><span class="trophy">🏆</span>';
  }

  var opsFilter = 'tout', opsQuery = '';
  function vOps() {
    var X = sp();
    var h = '<div class="pagetitle">💳 Mes finances <button class="btn pri" data-act="add-tx">+ Ajouter</button></div>';
    h += '<div class="tabs2">' + [['tout', 'Toutes'], ['out', 'Dépenses'], ['in', 'Revenus'], ['rec', 'Récurrentes']].map(function (f) { return '<button class="' + (opsFilter === f[0] ? 'on' : '') + '" data-filter="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>';
    if (opsFilter === 'rec') {
      h += '<p style="color:var(--ink2);font-weight:600">Saisies une seule fois, ces opérations s\'ajoutent automatiquement chaque mois.</p>';
      if (!X.rec.length) h += '<div class="empty">' + mascot(100) + 'Ajoutez votre salaire, votre loyer et vos abonnements : c\'est 80 % de votre budget, sans rien faire ensuite.</div>';
      X.rec.slice().sort(function (a, b) { return a.day - b.day; }).forEach(function (r) {
        var c = catOf(X, r.cat);
        h += '<div class="op"><span class="ic" style="background:' + c.color + '">' + c.icon + '</span><div><div class="n">' + esc(r.label) + (r.paused ? ' (en pause)' : '') + '</div><div class="c">Le ' + r.day + ' de chaque mois · ' + esc(c.name) + '</div></div><span class="v num ' + (r.kind === 'in' ? 'pos' : '') + '">' + eur(r.kind === 'in' ? r.amount : -r.amount, true) + '</span><button class="x" data-del-rec="' + r.id + '" title="Supprimer">✕</button></div>';
      });
      h += '<button class="btn" data-act="add-rec" style="margin-top:6px">+ Nouvelle opération récurrente</button>';
      return h;
    }
    var q = opsQuery.toLowerCase();
    var list = X.tx.filter(function (x) { return (opsFilter === 'tout' || (opsFilter === 'in' ? x.amount > 0 : x.amount < 0)) && (!q || x.label.toLowerCase().indexOf(q) >= 0 || catOf(X, x.cat).name.toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }).slice(0, 200);
    if (q) h += '<p style="font-weight:700">Résultats pour « ' + esc(opsQuery) + ' » <button class="btn small" data-act="clear-search">Effacer</button></p>';
    if (!list.length) h += '<div class="empty">' + mascot(100) + 'Aucune opération. Appuyez sur + pour en ajouter une.</div>';
    var cur = '';
    h += '<div class="list">';
    list.forEach(function (x) {
      if (x.date !== cur) { cur = x.date; var d = parse(x.date); h += '<div class="day">' + d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + '</div>'; }
      var c = catOf(X, x.cat);
      h += '<div class="op edit" data-edit-tx="' + x.id + '" tabindex="0" role="button" aria-label="Modifier : ' + esc(x.label) + ', ' + eur(x.amount, true) + '"><span class="ic" style="background:' + c.color + '">' + c.icon + '</span><div><div class="n">' + esc(x.label) + '</div><div class="c">' + esc(c.name) + (x.rec ? ' · automatique' : '') + '</div></div><span class="v num ' + (x.amount > 0 ? 'pos' : '') + '">' + eur(x.amount, true) + '</span><button class="x" data-del-tx="' + x.id + '" title="Supprimer">✕</button></div>';
    });
    return h + '</div>';
  }
  function vBudgets() {
    var X = sp(), t = today();
    var h = '<div class="pagetitle">🧱 Budgets <button class="btn pri" data-act="add-budget">+ Nouveau budget</button></div>';
    var total = 0, used = 0;
    h += '<div class="card"><div class="btiles">';
    X.budgets.forEach(function (b) {
      var s = spentIn(X, b.id, t.getFullYear(), t.getMonth()), p = b.limit ? s / b.limit : 0; total += b.limit; used += s;
      h += '<button class="btile" style="background:' + b.color + '" data-edit-budget="' + b.id + '"><span class="ic">' + b.icon + '</span><span class="n">' + esc(b.name) + '</span><span class="a num">' + eur(s) + '</span><span class="l">/ ' + eur(b.limit) + '</span>' + bar(p, 'thin') + '<span class="p">' + Math.round(p * 100) + ' %</span></button>';
    });
    h += '<button class="btile add" data-act="add-budget"><span class="plus">+</span>Ajouter<br>un budget</button></div>';
    h += '<p style="font-weight:800;margin:14px 0 4px">Total : <span class="num">' + eur(used) + ' / ' + eur(total) + '</span></p>' + bar(total ? used / total : 0) + '</div>';
    if (!prem()) h += '<p style="color:var(--ink2);font-weight:700">Version gratuite : ' + FREE_BUDGETS + ' budgets maximum. <a href="#premium">Premium</a> : illimité.</p>';
    return h;
  }
  function vProjects() {
    var X = sp();
    var h = '<div class="pagetitle">🎯 Projets d\'épargne <button class="btn pri" data-act="add-project">+ Nouveau projet</button></div><div class="card">';
    if (!X.projects.length) h += '<div class="empty">' + mascot(100) + 'Vacances, voiture, fonds d\'urgence… Créez votre premier projet.</div>';
    X.projects.forEach(function (p) {
      var rest = Math.max(0, p.target - p.saved);
      h += projRow(p) + '<p style="margin:-4px 12px 12px;color:var(--ink2);font-weight:700;font-size:14px">Il reste ' + eur(rest) + '. En mettant 100 € par mois : ' + (rest ? Math.ceil(rest / 100) + ' mois' : 'objectif atteint 🎉') + '. <button class="btn small" data-del-project="' + p.id + '">Supprimer</button></p>';
    });
    h += '</div>';
    if (!prem()) h += '<p style="color:var(--ink2);font-weight:700">Version gratuite : ' + FREE_PROJECTS + ' projets maximum. <a href="#premium">Premium</a> : illimité.</p>';
    return h;
  }
  var calOffset = 0, calSel = null;
  function vCal() {
    var X = sp(), t = today();
    var base = new Date(t.getFullYear(), t.getMonth() + calOffset, 1), Y = base.getFullYear(), M = base.getMonth();
    var h = '<div class="pagetitle">📅 Calendrier</div><div class="calnav"><button class="btn small" data-cal="-1">◀</button><b>' + MONTHS[M] + ' ' + Y + '</b><button class="btn small" data-cal="1">▶</button>' + (calOffset ? '<button class="btn small" data-cal="0">Aujourd\'hui</button>' : '') + '</div>';
    var events = {};
    var push = function (key, e) { (events[key] = events[key] || []).push(e); };
    monthTx(X, Y, M).forEach(function (x) { push(x.date, { cls: x.amount > 0 ? 'in' : 'out', label: x.label, amount: x.amount }); });
    dueBetween(X, t, new Date(Y, M + 1, 0)).forEach(function (d) { if (d.date.getMonth() === M) push(ymd(d.date), { cls: 'due', label: d.label, amount: -d.amount }); });
    h += '<div class="cal">' + ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'].map(function (d) { return '<div class="h">' + d + '</div>'; }).join('');
    var first = (new Date(Y, M, 1).getDay() + 6) % 7;
    for (var i = 0; i < first; i++) h += '<div class="d out"></div>';
    for (var d = 1; d <= dim(Y, M); d++) {
      var key = Y + '-' + pad(M + 1) + '-' + pad(d), ev = events[key] || [];
      h += '<button class="d' + (key === ymd(t) ? ' today' : '') + '" data-day="' + key + '"><span class="dn">' + d + '</span>' + ev.slice(0, 2).map(function (e) { return '<span class="ev ' + e.cls + '">' + eur(e.amount, true) + '</span>'; }).join('') + (ev.length > 2 ? '<span style="font-weight:800;color:var(--mute)">+' + (ev.length - 2) + '</span>' : '') + '</button>';
    }
    h += '</div>';
    if (calSel && events[calSel]) {
      h += '<div class="card" style="margin-top:14px"><h2>' + parse(calSel).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + '</h2>' +
        events[calSel].map(function (e) { return '<div class="bill"><span>' + (e.cls === 'due' ? '🗓️' : e.cls === 'in' ? '🟢' : '🔻') + '</span><span>' + esc(e.label) + (e.cls === 'due' ? ' (à venir)' : '') + '</span><span></span><span class="v num">' + eur(e.amount, true) + '</span></div>'; }).join('') + '</div>';
    }
    h += '<p class="legend" style="margin-top:12px"><span><i style="background:#e3f8ec"></i>Revenu</span><span><i style="background:#ffeef0"></i>Dépense</span><span><i style="background:#fff4d6"></i>Échéance à venir</span></p>';
    return h;
  }
  function vAnalyses() {
    var X = sp(), t = today();
    var h = '<div class="pagetitle">📊 Analyses</div>';
    // dépenses par budget (mois en cours)
    var rows = X.budgets.map(function (b) { return { b: b, s: spentIn(X, b.id, t.getFullYear(), t.getMonth()) }; }).filter(function (r) { return r.s > 0; }).sort(function (a, b) { return b.s - a.s; });
    var other = monthTx(X, t.getFullYear(), t.getMonth()).filter(function (x) { return x.amount < 0 && !X.budgets.some(function (b) { return b.id === x.cat; }); }).reduce(function (a, b) { return a - b.amount; }, 0);
    if (other > 0) rows.push({ b: { name: 'Autre', icon: '🧾' }, s: other });
    var max = rows.reduce(function (a, r) { return Math.max(a, r.s); }, 1);
    h += '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))"><div class="card"><div class="head"><h2>Où part mon argent ce mois-ci</h2></div>';
    if (!rows.length) h += '<div class="empty">Pas encore de dépenses ce mois-ci.</div>';
    rows.forEach(function (r) { h += '<div style="display:grid;grid-template-columns:120px 1fr 90px;gap:10px;align-items:center;margin:8px 0;font-weight:800"><span>' + r.b.icon + ' ' + esc(r.b.name) + '</span>' + bar(r.s / max) + '<span class="num" style="text-align:right">' + eur(r.s) + '</span></div>'; });
    h += '</div>';
    // 6 derniers mois
    var data = [];
    for (var k = 5; k >= 0; k--) {
      var d = new Date(t.getFullYear(), t.getMonth() - k, 1), tx = monthTx(X, d.getFullYear(), d.getMonth()), i = 0, o = 0;
      tx.forEach(function (x) { if (x.amount > 0) i += x.amount; else o -= x.amount; });
      data.push({ m: MSHORT[d.getMonth()], i: i, o: o });
    }
    var vmax = data.reduce(function (a, r) { return Math.max(a, r.i, r.o); }, 1);
    var W = 560, H = 230, pl = 46, pb = 26, cw = (W - pl - 10) / 6;
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Revenus et dépenses des 6 derniers mois">';
    for (var g = 0; g <= 4; g++) { var gy = H - pb - (H - pb - 10) * g / 4; svg += '<line x1="' + pl + '" x2="' + W + '" y1="' + gy + '" y2="' + gy + '" stroke="#ebe6ff"/><text x="' + (pl - 6) + '" y="' + (gy + 4) + '" font-size="11" text-anchor="end" fill="#8580a8">' + Math.round(vmax * g / 4).toLocaleString('fr-FR') + '</text>'; }
    data.forEach(function (r, j) {
      var x = pl + j * cw + cw * 0.15, bw = cw * 0.32, sc = (H - pb - 10) / vmax;
      svg += '<rect x="' + x + '" y="' + (H - pb - r.i * sc) + '" width="' + bw + '" height="' + (r.i * sc) + '" rx="5" fill="#2ee07f"/>';
      svg += '<rect x="' + (x + bw + 4) + '" y="' + (H - pb - r.o * sc) + '" width="' + bw + '" height="' + (r.o * sc) + '" rx="5" fill="#ff8fa3"/>';
      svg += '<text x="' + (x + bw) + '" y="' + (H - 8) + '" font-size="12" text-anchor="middle" fill="#4a4470" font-weight="700">' + r.m + '</text>';
    });
    svg += '</svg>';
    h += '<div class="card chart"><div class="head"><h2>Revenus et dépenses sur 6 mois</h2></div>' + svg + '<div class="legend"><span><i style="background:#2ee07f"></i>Revenus</span><span><i style="background:#ff8fa3"></i>Dépenses</span></div></div>';
    var avgSave = data.reduce(function (a, r) { return a + (r.i - r.o); }, 0) / 6;
    h += '<div class="card"><div class="head"><h2>En résumé</h2></div><p style="font-weight:700">En moyenne, il vous reste <b class="' + (avgSave >= 0 ? 'pos' : 'neg') + '">' + eur(avgSave) + '</b> par mois sur les 6 derniers mois.</p><p style="color:var(--ink2);font-weight:600">' + (avgSave > 0 ? 'Bonne nouvelle : programmez une partie de cette somme vers un projet d\'épargne dès le jour de la paie.' : 'Vos dépenses dépassent vos revenus : commencez par le plus gros bloc de dépenses ci-dessus.') + '</p></div></div>';
    return h;
  }
  function vSettings() {
    var h = '<div class="pagetitle">⚙️ Paramètres</div><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">';
    h += '<div class="card"><h2>Profil</h2><div class="field" style="margin-top:10px"><label for="sName">Votre prénom</label><input id="sName" value="' + esc(S.name) + '" maxlength="30"></div>' +
      '<div class="demo" style="background:#efeaff;color:#4a35b8">🔒 BudgetBlocks n\'a jamais accès à votre banque. Vos données sont enregistrées uniquement sur cet appareil, dans ce navigateur.</div></div>';
    h += '<div class="card"><h2>Micro-entreprise</h2><div class="field" style="margin-top:10px"><label for="sRate">Activité (taux de cotisations)</label><select id="sRate">' + RATES.map(function (r) { return '<option value="' + r.v + '"' + (S.pro.rate === r.v ? ' selected' : '') + '>' + r.n + ' — ' + String(r.v).replace('.', ',') + ' %</option>'; }).join('') + '</select></div>' +
      '<div class="row2"><div class="field"><label for="sFreq">Déclaration</label><select id="sFreq"><option' + (S.pro.freq === 'mensuelle' ? ' selected' : '') + '>mensuelle</option><option' + (S.pro.freq === 'trimestrielle' ? ' selected' : '') + '>trimestrielle</option></select></div>' +
      '<div class="field"><label for="sCeil">Plafond de CA (€)</label><input id="sCeil" inputmode="numeric" value="' + S.pro.ceiling + '"></div></div>' +
      '<p style="font-size:13px;color:var(--mute);font-weight:600;margin:0">Taux indicatifs 2026 hors versement libératoire. Vérifiez votre taux et votre plafond sur autoentrepreneur.urssaf.fr.</p></div>';
    var last = S.lastExport ? new Date(S.lastExport).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
    h += '<div class="card"><h2>Mes données</h2><p style="color:var(--ink2);font-weight:600">Vos données ne sont que sur cet appareil. Exportez-les régulièrement pour ne rien perdre, et pour les retrouver sur un autre appareil.</p>' +
      '<p style="font-weight:800;margin:0 0 10px">' + (last ? '💾 Dernière sauvegarde : ' + last : '💾 Aucune sauvegarde pour l\'instant') + '</p><div class="btnrow">' +
      '<button class="btn pri" data-act="export">⬇️ Exporter (fichier)</button><label class="btn" tabindex="0">⬆️ Importer un fichier<input type="file" id="importFile" accept="application/json,.json" class="hidden"></label>' +
      '<button class="btn" data-act="copy">📋 Copier</button><button class="btn" data-act="paste">📥 Coller des données</button></div>' +
      '<div class="btnrow" style="margin-top:14px"><button class="btn" data-act="example">🧪 Recharger l\'exemple</button><button class="btn danger" data-act="reset">🗑️ Tout effacer</button></div></div>';
    h += '<div class="card"><h2>Installer l\'app</h2>' + installHtml() + '</div>';
    h += '<div class="card"><h2>Premium</h2><p style="font-weight:700">' + (LANCEMENT ? '🎉 Offert pendant le lancement : tout est débloqué.' : prem() ? '⭐ Premium actif' : 'Version gratuite') + '</p><a class="btn" href="#premium">En savoir plus</a></div>';
    return h + '</div>';
  }
  function vPremium() {
    var feats = '<ul style="font-weight:700;color:var(--ink2);line-height:1.9;margin-top:16px"><li>💼 Espace Entreprise : URSSAF, déclarations, plafond de chiffre d\'affaires</li><li>👨‍👩‍👧 Espace Foyer pour le budget commun</li><li>🧱 Budgets et projets illimités</li></ul>';
    var h = '<div class="pagetitle">⭐ BudgetBlocks Premium</div><div class="card">';
    if (LANCEMENT) {
      h += '<div class="demo ok">🎉 Pendant le lancement, Premium est offert : tout est déjà débloqué, sans carte bancaire et sans compte.</div>' + feats;
      h += '<p style="color:var(--ink2);font-weight:600">Ensuite, Premium coûtera 3,99 € par mois ou 34,99 € par an, sans engagement. Vous serez prévenu à l\'avance, ici même. Rien ne sera prélevé automatiquement, et vos données ne seront jamais bloquées : la version gratuite reste disponible.</p>';
      h += '<a class="btn pri" href="#tableau-de-bord">Revenir à mon budget</a>';
    } else {
      h += '<div class="plans"><div class="plan"><b>Mensuel</b><div class="pv">3,99 €<small style="font-size:15px"> / mois</small></div><ul><li>Sans engagement</li></ul></div>' +
        '<div class="plan hot"><b>Annuel · 2 mois offerts</b><div class="pv">34,99 €<small style="font-size:15px"> / an</small></div><ul><li>Soit 2,92 € par mois</li></ul></div></div>' + feats;
      h += prem() ? '<div class="demo ok">⭐ Premium est actif sur cet appareil.</div>' : '<div class="demo">Le paiement en ligne ouvre bientôt.</div>';
    }
    return h + '</div>';
  }

  function notifications() {
    var X = sp(), t = today(), out = [];
    dueBetween(X, t, addDays(t, 3)).forEach(function (b) { out.push('🗓️ ' + b.label + ' (' + eur(b.amount) + ') le ' + fmtDay(b.date)); });
    X.budgets.forEach(function (b) { var s = spentIn(X, b.id, t.getFullYear(), t.getMonth()); if (b.limit && s / b.limit >= 0.9) out.push('⚠️ Budget ' + b.name + ' : ' + Math.round(s / b.limit * 100) + ' % utilisé'); });
    if (S.current === 'pro') { var u = urssaf(); var dl = Math.round((u.deadline - t) / 864e5); if (dl <= 15) out.push('🏛️ Déclaration URSSAF dans ' + dl + ' jours'); if (u.ceiling && u.caYear / u.ceiling > 0.8) out.push('📈 Vous approchez du plafond de chiffre d\'affaires'); }
    return out;
  }

  // ---------- fenêtres ----------
  var opener = null;
  function modal(html, onMount) {
    var m = $('#modal');
    if (!m.innerHTML) opener = document.activeElement;
    m.innerHTML = '<div class="modal" id="mbg"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mTitle">' + html + '</div></div>';
    var h3 = m.querySelector('h3'); if (h3) h3.id = 'mTitle';
    $('#mbg').addEventListener('pointerdown', function (e) { if (e.target.id === 'mbg') close(); });
    m.querySelectorAll('.x').forEach(function (x) { x.setAttribute('aria-label', 'Fermer'); x.onclick = close; });
    if (onMount) onMount(m);
    var f = m.querySelector('input:not([type=hidden]),select,textarea') || m.querySelector('.btns .btn');
    if (f) setTimeout(function () { f.focus(); }, 50);
  }
  function close() {
    var m = $('#modal'); if (!m.innerHTML) return;
    m.innerHTML = '';
    if (opener && document.contains(opener)) try { opener.focus(); } catch (e) { /* élément disparu */ }
    opener = null;
  }
  function toast(t, undo) {
    var d = document.createElement('div'); d.className = 'toast' + (undo ? ' long' : ''); d.setAttribute('role', 'status');
    d.appendChild(document.createTextNode(t));
    if (undo) { var b = document.createElement('button'); b.textContent = 'Annuler'; b.onclick = function () { d.remove(); undo(); }; d.appendChild(b); }
    $('#toasts').appendChild(d); setTimeout(function () { d.remove(); }, undo ? 5600 : 3100);
  }
  function confirmBox(title, text, ok, fn, danger) {
    modal('<h3>' + title + '<button class="x">✕</button></h3><p style="font-weight:600;color:var(--ink2)">' + text + '</p><div class="btns"><button class="btn" id="cNo">Annuler</button><button class="btn ' + (danger === false ? 'pri' : 'danger') + '" id="cOk">' + ok + '</button></div>', function () {
      $('#cNo').onclick = close; $('#cOk').onclick = function () { close(); fn(); };
    });
  }
  function needPremium(what) {
    modal('<h3>⭐ Premium<button class="x">✕</button></h3><p style="font-weight:700">' + what + '</p><div class="btns"><button class="btn" id="pNo">Plus tard</button><a class="btn pri" href="#premium" id="pGo">Voir Premium</a></div>', function () { $('#pNo').onclick = close; $('#pGo').onclick = close; });
  }

  // ajout d'opération (en 2 secondes)
  function addTx(kind, editId) {
    var X = sp();
    var ex = editId ? X.tx.find(function (x) { return x.id === editId; }) : null;
    if (editId && !ex) return;
    kind = kind || (ex ? (ex.amount > 0 ? 'in' : 'out') : 'out');
    var freq = {}, catCount = {};
    X.tx.forEach(function (x) { if (x.amount < 0 && !x.rec && x.cat !== 'epargne') { var k = x.label + '|' + x.cat; freq[k] = (freq[k] || 0) + 1; catCount[x.cat] = (catCount[x.cat] || 0) + 1; } });
    var topCat = Object.keys(catCount).filter(function (c) { return X.budgets.some(function (b) { return b.id === c; }); }).sort(function (a, b) { return catCount[b] - catCount[a]; })[0];
    var cat = kind === 'in' ? 'revenu' : (ex && ex.cat !== 'revenu' ? ex.cat : (topCat || (X.budgets[0] ? X.budgets[0].id : 'autre')));
    var favs = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; }).slice(0, 4);
    var chips = function () {
      if (kind === 'in') return '<button class="on" data-cat="revenu">💶 Revenu</button>';
      return X.budgets.map(function (b) { return '<button data-cat="' + b.id + '" class="' + (b.id === cat ? 'on' : '') + '">' + b.icon + ' ' + esc(b.name) + '</button>'; }).join('') + '<button data-cat="autre" class="' + (cat === 'autre' ? 'on' : '') + '">🧾 Autre</button>';
    };
    modal('<h3>' + (ex ? '✏️ Modifier l\'opération' : kind === 'in' ? '💶 Nouveau revenu' : '🧾 Nouvelle dépense') + '<button class="x">✕</button></h3>' +
      '<div class="seg"><button data-k="out" class="' + (kind === 'out' ? 'on' : '') + '">Dépense</button><button data-k="in" class="' + (kind === 'in' ? 'on' : '') + '">Revenu</button></div>' +
      '<div class="field"><input id="tAmt" class="amount-in" inputmode="decimal" placeholder="0 €" aria-label="Montant"' + (ex ? ' value="' + String(Math.abs(ex.amount)).replace('.', ',') + '"' : '') + '></div>' +
      (kind === 'out' && favs.length && !ex ? '<div class="field"><label>Dépenses fréquentes</label><div class="chips" id="favs">' + favs.map(function (f) { var p = f.split('|'); return '<button data-fav="' + esc(f) + '">' + catOf(X, p[1]).icon + ' ' + esc(p[0]) + '</button>'; }).join('') + '</div></div>' : '') +
      '<div class="field"><label>Bloc</label><div class="chips" id="cats">' + chips() + '</div></div>' +
      '<div class="row2"><div class="field"><label for="tLab">Libellé</label><input id="tLab" maxlength="80" placeholder="' + (kind === 'in' ? 'Salaire, remboursement…' : 'Courses, essence…') + '"' + (ex ? ' value="' + esc(ex.label) + '"' : '') + '></div><div class="field"><label for="tDate">Date</label><input id="tDate" type="date" value="' + (ex ? ex.date : ymd(today())) + '"></div></div>' +
      (ex ? (ex.rec ? '<p style="font-size:13.5px;color:var(--mute);font-weight:700;margin:0 0 12px">🔁 Opération automatique : la modification ne concerne que ce mois-ci.</p>' : '') : '<label class="check"><input type="checkbox" id="tRec"> Se répète chaque mois</label>') +
      '<div class="btns">' + (ex ? '<button class="btn danger" id="tDel">Supprimer</button>' : '') + '<button class="btn pri" id="tOk">Enregistrer</button></div>', function (m) {
        m.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { addTx(b.dataset.k, editId); }; });
        if (ex) $('#tDel').onclick = function () { close(); delTx(ex.id); };
        var bindCats = function () { m.querySelectorAll('#cats [data-cat]').forEach(function (b) { b.onclick = function () { cat = b.dataset.cat; m.querySelectorAll('#cats [data-cat]').forEach(function (o) { o.classList.toggle('on', o === b); }); }; }); };
        bindCats();
        m.querySelectorAll('[data-fav]').forEach(function (b) { b.onclick = function () { var p = b.dataset.fav.split('|'); $('#tLab').value = p[0]; cat = p[1]; m.querySelectorAll('#cats [data-cat]').forEach(function (o) { o.classList.toggle('on', o.dataset.cat === cat); }); $('#tAmt').focus(); }; });
        var submit = function () {
          var a = Math.round(Math.min(1e9, num($('#tAmt').value)) * 100) / 100;
          if (a <= 0) { $('#tAmt').focus(); toast('Indiquez un montant'); return; }
          var label = $('#tLab').value.trim() || (kind === 'in' ? 'Revenu' : catOf(X, cat).name);
          var date = DATE_RE.test($('#tDate').value) ? $('#tDate').value : ymd(today());
          label = label.slice(0, 80);
          if (ex) {
            if (ex.rec && ex.date.slice(0, 7) !== date.slice(0, 7)) skipMonth(X, ex);
            ex.amount = kind === 'in' ? a : -a; ex.label = label; ex.cat = cat; ex.date = date;
            close(); render(); toast('✏️ Opération modifiée'); return;
          }
          if ($('#tRec').checked) {
            var r = { id: uid(), label: label, amount: a, day: parse(date).getDate(), cat: cat, kind: kind, start: date.slice(0, 7) };
            X.rec.push(r);
            if (parse(date) <= today()) X.tx.push({ id: uid(), date: date, amount: kind === 'in' ? a : -a, label: label, cat: cat, rec: r.id });
          } else X.tx.push({ id: uid(), date: date, amount: kind === 'in' ? a : -a, label: label, cat: cat });
          close(); render(); toast(kind === 'in' ? '💶 Revenu ajouté' : '✅ Dépense enregistrée');
        };
        $('#tOk').onclick = submit;
        m.querySelector('.sheet').addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
      });
  }
  function skipMonth(X, x) {
    var r = X.rec.find(function (rr) { return rr.id === x.rec; });
    if (r) { r.skip = (r.skip || []).filter(function (m) { return m !== x.date.slice(0, 7); }).concat([x.date.slice(0, 7)]).slice(-120); }
  }
  function delTx(id) {
    var X = sp(), x = X.tx.find(function (t) { return t.id === id; });
    if (!x) return;
    var before = JSON.stringify(S);
    if (x.rec) skipMonth(X, x); // sinon l'opération automatique réapparaîtrait aussitôt
    X.tx = X.tx.filter(function (t) { return t !== x; });
    render(); toast(x.rec ? 'Supprimée pour ce mois-ci' : 'Opération supprimée', undoTo(before));
  }
  function addRec() {
    var X = sp(), kind = 'out', cat = X.budgets[0] ? X.budgets[0].id : 'autre';
    modal('<h3>🔁 Opération récurrente<button class="x">✕</button></h3><div class="seg"><button data-k="out" class="on">Dépense</button><button data-k="in">Revenu</button></div>' +
      '<div class="row2"><div class="field"><label for="rLab">Libellé</label><input id="rLab" maxlength="80" placeholder="Loyer, salaire…"></div><div class="field"><label for="rAmt">Montant (€)</label><input id="rAmt" inputmode="decimal"></div></div>' +
      '<div class="row2"><div class="field"><label for="rDay">Jour du mois</label><input id="rDay" type="number" min="1" max="31" value="' + today().getDate() + '"></div><div class="field"><label for="rCat">Bloc</label><select id="rCat">' + X.budgets.map(function (b) { return '<option value="' + b.id + '">' + b.icon + ' ' + esc(b.name) + '</option>'; }).join('') + '<option value="autre">🧾 Autre</option></select></div></div>' +
      '<div class="btns"><button class="btn pri" id="rOk">Enregistrer</button></div>', function (m) {
        m.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { kind = b.dataset.k; m.querySelectorAll('[data-k]').forEach(function (o) { o.classList.toggle('on', o === b); }); $('#rCat').disabled = kind === 'in'; }; });
        $('#rOk').onclick = function () {
          var a = num($('#rAmt').value), day = Math.min(31, Math.max(1, parseInt($('#rDay').value, 10) || 1));
          if (a <= 0 || !$('#rLab').value.trim()) { toast('Indiquez un libellé et un montant'); return; }
          cat = kind === 'in' ? 'revenu' : $('#rCat').value;
          X.rec.push({ id: uid(), label: $('#rLab').value.trim().slice(0, 80), amount: a, day: day, cat: cat, kind: kind, start: ym(today()) });
          close(); render(); toast('🔁 Ajoutée : elle reviendra chaque mois');
        };
      });
  }
  function editBudget(id) {
    var X = sp(), b = id ? X.budgets.find(function (x) { return x.id === id; }) : null;
    if (!b && !prem() && X.budgets.length >= FREE_BUDGETS) return needPremium('La version gratuite permet ' + FREE_BUDGETS + ' budgets. Passez en Premium pour en créer autant que vous voulez.');
    var icon = b ? b.icon : ICONS[X.budgets.length % ICONS.length];
    modal('<h3>' + (b ? 'Modifier le budget' : '🧱 Nouveau budget') + '<button class="x">✕</button></h3>' +
      '<div class="field"><label>Icône</label><div class="chips" id="icons">' + ICONS.map(function (i) { return '<button data-i="' + i + '" class="' + (i === icon ? 'on' : '') + '">' + i + '</button>'; }).join('') + '</div></div>' +
      '<div class="row2"><div class="field"><label for="bName">Nom</label><input id="bName" maxlength="40" value="' + esc(b ? b.name : '') + '" placeholder="Courses"></div><div class="field"><label for="bLim">Limite mensuelle (€)</label><input id="bLim" inputmode="decimal" value="' + (b ? b.limit : '') + '"></div></div>' +
      '<div class="btns">' + (b ? '<button class="btn danger" id="bDel">Supprimer</button>' : '') + '<button class="btn pri" id="bOk">Enregistrer</button></div>', function (m) {
        m.querySelectorAll('[data-i]').forEach(function (o) { o.onclick = function () { icon = o.dataset.i; m.querySelectorAll('[data-i]').forEach(function (x) { x.classList.toggle('on', x === o); }); }; });
        $('#bOk').onclick = function () {
          var n = $('#bName').value.trim(), l = num($('#bLim').value);
          if (!n || l <= 0) { toast('Indiquez un nom et une limite'); return; }
          if (b) { b.name = n; b.limit = l; b.icon = icon; } else X.budgets.push({ id: uid(), name: n, icon: icon, color: COLORS[X.budgets.length % COLORS.length], limit: l });
          close(); render(); toast('🧱 Budget enregistré');
        };
        if (b) $('#bDel').onclick = function () { var before = JSON.stringify(S); X.budgets = X.budgets.filter(function (x) { return x !== b; }); close(); render(); toast('Budget supprimé', undoTo(before)); };
      });
  }
  function addProject() {
    var X = sp();
    if (!prem() && X.projects.length >= FREE_PROJECTS) return needPremium('La version gratuite permet ' + FREE_PROJECTS + ' projets. Passez en Premium pour en créer autant que vous voulez.');
    var icon = PICONS[0];
    modal('<h3>🎯 Nouveau projet<button class="x">✕</button></h3><div class="field"><label>Icône</label><div class="chips">' + PICONS.map(function (i, k) { return '<button data-i="' + i + '" class="' + (k === 0 ? 'on' : '') + '">' + i + '</button>'; }).join('') + '</div></div>' +
      '<div class="field"><label for="pName">Nom</label><input id="pName" maxlength="60" placeholder="Vacances, fonds d\'urgence…"></div><div class="row2"><div class="field"><label for="pTarget">Objectif (€)</label><input id="pTarget" inputmode="decimal"></div><div class="field"><label for="pSaved">Déjà de côté (€)</label><input id="pSaved" inputmode="decimal" value="0"></div></div>' +
      '<div class="btns"><button class="btn pri" id="pOk">Créer</button></div>', function (m) {
        m.querySelectorAll('[data-i]').forEach(function (o) { o.onclick = function () { icon = o.dataset.i; m.querySelectorAll('[data-i]').forEach(function (x) { x.classList.toggle('on', x === o); }); }; });
        $('#pOk').onclick = function () {
          var n = $('#pName').value.trim(), t = num($('#pTarget').value);
          if (!n || t <= 0) { toast('Indiquez un nom et un objectif'); return; }
          X.projects.push({ id: uid(), name: n, icon: icon, target: t, saved: Math.max(0, num($('#pSaved').value)) });
          close(); render(); toast('🎯 Projet créé');
        };
      });
  }
  function saveToProject(id) {
    var X = sp(), p = X.projects.find(function (x) { return x.id === id; });
    if (!p) return;
    modal('<h3>' + p.icon + ' ' + esc(p.name) + '<button class="x">✕</button></h3><p style="font-weight:700;color:var(--ink2)">Combien mettez-vous de côté ? Le montant est retiré de votre disponible.</p>' +
      '<div class="field"><input id="sAmt" class="amount-in" inputmode="decimal" placeholder="0 €" aria-label="Montant"></div><div class="chips">' + [20, 50, 100, 200].map(function (v) { return '<button data-v="' + v + '">' + v + ' €</button>'; }).join('') + '</div>' +
      '<div class="btns"><button class="btn pri" id="sOk">Mettre de côté</button></div>', function (m) {
        m.querySelectorAll('[data-v]').forEach(function (o) { o.onclick = function () { $('#sAmt').value = o.dataset.v; }; });
        $('#sOk').onclick = function () {
          var a = num($('#sAmt').value); if (a <= 0) { toast('Indiquez un montant'); return; }
          p.saved += a;
          X.tx.push({ id: uid(), date: ymd(today()), amount: -a, label: 'Épargne : ' + p.name, cat: 'epargne' });
          close(); render(); toast(p.saved >= p.target ? '🎉 Objectif atteint !' : '🐷 ' + eur(a) + ' mis de côté');
        };
      });
  }
  function chooseGoal() {
    var X = sp();
    if (!X.budgets.length) { toast('Créez d\'abord un budget'); return; }
    modal('<h3>⭐ Objectif du mois<button class="x">✕</button></h3><div class="field"><label for="gB">Je veux dépenser moins en…</label><select id="gB">' + X.budgets.map(function (b) { return '<option value="' + b.id + '"' + (X.goal && X.goal.budget === b.id ? ' selected' : '') + '>' + b.icon + ' ' + esc(b.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="gP">De combien ?</label><select id="gP">' + [5, 10, 15, 20, 30].map(function (p) { return '<option value="' + p + '"' + (X.goal && X.goal.pct === p ? ' selected' : '') + '>' + p + ' % par rapport au mois dernier</option>'; }).join('') + '</select></div>' +
      '<div class="btns"><button class="btn pri" id="gOk">C\'est parti</button></div>', function () {
        $('#gOk').onclick = function () { X.goal = { budget: $('#gB').value, pct: +$('#gP').value }; close(); render(); toast('⭐ Objectif enregistré'); };
      });
  }

  // ---------- événements ----------
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a') || e.target.closest('[data-edit-tx]');
    if (!t) { if (!e.target.closest('#notif') && !e.target.closest('#bell')) $('#notif').classList.add('hidden'); return; }
    var d = t.dataset;
    if (d.editTx) return addTx(null, d.editTx);
    if (d.space) {
      if (!spaceOpen(d.space)) return needPremium(d.space === 'pro' ? 'L\'espace Entreprise calcule vos cotisations URSSAF, rappelle vos déclarations et surveille votre plafond de chiffre d\'affaires.' : 'L\'espace Foyer sert à gérer le budget commun de la maison, séparément de votre budget personnel.');
      S.current = d.space; render(); return;
    }
    if (d.go) { location.hash = d.go; return; }
    if (d.filter) { opsFilter = d.filter; render(); return; }
    if (d.cal) { calOffset = d.cal === '0' ? 0 : calOffset + parseInt(d.cal, 10); calSel = null; render(); return; }
    if (d.day) { calSel = d.day; render(); return; }
    if (d.editBudget) return editBudget(d.editBudget);
    if (d.saveProject) return saveToProject(d.saveProject);
    if (d.delTx) return delTx(d.delTx);
    var X = sp(), before;
    if (d.delRec) { before = JSON.stringify(S); X.rec = X.rec.filter(function (x) { return x.id !== d.delRec; }); render(); toast('Opération récurrente supprimée', undoTo(before)); return; }
    if (d.delProject) { confirmBox('Supprimer le projet ?', 'L\'argent déjà mis de côté reste dans votre historique.', 'Supprimer', function () { before = JSON.stringify(S); X.projects = X.projects.filter(function (x) { return x.id !== d.delProject; }); render(); toast('Projet supprimé', undoTo(before)); }); return; }
    switch (d.act) {
      case 'add-tx': return addTx('out');
      case 'add-rec': return addRec();
      case 'add-budget': return editBudget(null);
      case 'add-project': return addProject();
      case 'goal': return chooseGoal();
      case 'clear-search': opsQuery = ''; $('#q').value = ''; render(); return;
      case 'fresh': return confirmBox('Partir de zéro ?', 'Les données d\'exemple seront effacées. Vous pourrez les recharger dans les paramètres.', 'Effacer l\'exemple', function () { wipe(); history.replaceState(null, '', '#tableau-de-bord'); render(); startWizard(); });
      case 'snooze-backup': S.snoozeBackup = Date.now() + 14 * DAY; render(); return;
      case 'dismiss-install': S.dismissed.install = true; render(); return;
      case 'dismiss-broken': loadIssue = null; renderBanner(); return;
      case 'dl-broken': { var raw = null; try { raw = localStorage.getItem(KEY + '_illisible'); } catch (er) { /* indisponible */ } if (raw) download('budgetblocks-copie-illisible.json', raw); return; }
      case 'install':
        if (installEvt) { var ev = installEvt; installEvt = null; ev.prompt(); ev.userChoice.then(function () { render(true); }, function () { /* refus */ }); }
        return;
      case 'paste':
        return modal('<h3>📥 Coller des données<button class="x">✕</button></h3><p style="font-weight:600;color:var(--ink2)">Collez ici le texte copié avec « Copier » sur un autre appareil.</p><div class="field"><textarea id="pTxt" rows="6" aria-label="Données à importer" spellcheck="false"></textarea></div><div class="btns"><button class="btn pri" id="pImp">Importer</button></div>', function () {
          $('#pImp').onclick = function () { var v = $('#pTxt').value.trim(); if (!v) { toast('Collez d\'abord vos données'); return; } importText(v); };
        });
      case 'export': {
        try {
          S.lastExport = Date.now();
          download('budgetblocks-' + ymd(today()) + '.json', JSON.stringify(S, null, 1));
          render(); toast('⬇️ Sauvegarde téléchargée');
        } catch (er) { toast('Export impossible ici : utilisez « Copier »'); }
        return;
      }
      case 'copy':
        if (navigator.clipboard) navigator.clipboard.writeText(JSON.stringify(S)).then(function () { S.lastExport = Date.now(); render(); toast('📋 Données copiées'); }, function () { toast('Copie refusée par le navigateur'); });
        else toast('Copie impossible dans ce navigateur : utilisez « Exporter »');
        return;
      case 'example': return confirmBox('Recharger l\'exemple ?', 'Vos données actuelles seront remplacées par les données d\'exemple.', 'Recharger', function () { before = JSON.stringify(S); S = seed(); render(); toast('🧪 Exemple rechargé', undoTo(before)); });
      case 'reset': return confirmBox('Tout effacer ?', 'Toutes vos données seront supprimées de cet appareil. Pensez à les exporter avant.', 'Tout effacer', function () { before = JSON.stringify(S); wipe(); render(); toast('🗑️ Données effacées', undoTo(before)); });
    }
  });
  function wipe() {
    var keepName = S.example ? '' : S.name;
    S = { v: 1, name: keepName, current: 'perso', premium: S.premium === true, example: false, created: Date.now(), dismissed: S.dismissed || {},
      spaces: { perso: blankSpace(), foyer: blankSpace(), pro: blankSpace() }, pro: defPro() };
    S.spaces.perso.budgets = defaultBudgets();
  }
  function defaultBudgets() {
    return [['logement', 'Logement', '🏠', 700], ['courses', 'Courses', '🧺', 350], ['transports', 'Transports', '🚗', 150], ['loisirs', 'Loisirs', '🎮', 150]].map(function (b, i) { return { id: b[0], name: b[1], icon: b[2], color: COLORS[i], limit: b[3] }; });
  }
  // premier lancement « pour de vrai » : prénom + salaire + loyer
  function startWizard() {
    modal('<h3>👋 Bienvenue !<button class="x">✕</button></h3><p style="font-weight:700;color:var(--ink2)">Trois réponses et votre budget est prêt.</p>' +
      '<div class="field"><label for="wName">Votre prénom</label><input id="wName" maxlength="30"></div>' +
      '<div class="row2"><div class="field"><label for="wSal">Salaire net (€)</label><input id="wSal" inputmode="decimal" placeholder="1 800"></div><div class="field"><label for="wDay">Versé le</label><input id="wDay" type="number" min="1" max="31" value="1"></div></div>' +
      '<div class="row2"><div class="field"><label for="wRent">Loyer ou crédit (€)</label><input id="wRent" inputmode="decimal" placeholder="650"></div><div class="field"><label for="wRDay">Prélevé le</label><input id="wRDay" type="number" min="1" max="31" value="5"></div></div>' +
      '<div class="field"><label for="wBal">Il vous reste combien sur votre compte aujourd\'hui ? (facultatif)</label><input id="wBal" inputmode="decimal" placeholder="Par exemple 640"></div>' +
      '<div class="btns"><button class="btn pri" id="wOk">C\'est parti 🚀</button></div>', function () {
        $('#wOk').onclick = function () {
          var P = S.spaces.perso, st = ym(today());
          S.name = str($('#wName').value, 30);
          var sal = num($('#wSal').value), rent = num($('#wRent').value);
          if (sal > 0) P.rec.push({ id: uid(), label: 'Salaire', amount: sal, day: Math.min(31, Math.max(1, +$('#wDay').value || 1)), cat: 'revenu', kind: 'in', start: st });
          if (rent > 0) P.rec.push({ id: uid(), label: 'Loyer', amount: rent, day: Math.min(31, Math.max(1, +$('#wRDay').value || 5)), cat: 'logement', kind: 'out', start: st });
          // on démarre rarement le 1er du mois : on cale le mois en cours sur le solde réel du compte
          if ($('#wBal').value.trim() !== '') {
            materialize();
            var t = today(), net = monthTx(P, t.getFullYear(), t.getMonth()).reduce(function (a, x) { return a + x.amount; }, 0);
            var diff = Math.round((net - num($('#wBal').value)) * 100) / 100;
            if (diff > 0) P.tx.push({ id: uid(), date: ymd(t), amount: -diff, label: 'Déjà dépensé ce mois-ci', cat: 'autre' });
            else if (diff < 0) P.tx.push({ id: uid(), date: ymd(t), amount: -diff, label: 'Solde de départ', cat: 'revenu' });
          }
          close(); render(); askPersist(); toast('✅ Votre budget est prêt');
        };
      });
  }
  document.addEventListener('change', function (e) {
    var id = e.target.id;
    if (id === 'sName') { S.name = str(e.target.value, 30); render(); }
    if (id === 'sRate') {
      var rate = parseFloat(e.target.value);
      if (S.pro.ceiling === defCeil(S.pro.rate)) S.pro.ceiling = defCeil(rate); // le plafond suit l'activité, sauf s'il a été modifié à la main
      S.pro.rate = rate; render(); toast('Taux enregistré');
    }
    if (id === 'sFreq') { S.pro.freq = e.target.value === 'mensuelle' ? 'mensuelle' : 'trimestrielle'; save(); }
    if (id === 'sCeil') { S.pro.ceiling = Math.max(0, Math.min(1e9, num(e.target.value))); save(); }
    if (id === 'importFile' && e.target.files[0]) {
      var file = e.target.files[0];
      e.target.value = '';
      if (file.size > MAX_IMPORT) { toast('Fichier trop volumineux'); return; }
      var r = new FileReader();
      r.onload = function () { importText(String(r.result)); };
      r.onerror = function () { toast('Lecture du fichier impossible'); };
      r.readAsText(file);
    }
  });
  $('#q').addEventListener('input', function (e) { opsQuery = e.target.value; if (route !== 'operations') { opsFilter = 'tout'; location.hash = 'operations'; } else render(); });
  $('#bell').addEventListener('click', function () {
    var n = notifications(), box = $('#notif');
    box.innerHTML = '<div class="card"><h2 style="margin-bottom:8px">🔔 Notifications</h2>' + (n.length ? n.map(function (x) { return '<div class="item">' + esc(x) + '</div>'; }).join('') : '<div class="empty">Rien à signaler 🎉</div>') + '</div>';
    box.classList.toggle('hidden');
  });
  $('#fab').addEventListener('click', function () { addTx('out'); });
  window.addEventListener('hashchange', function () { close(); if (!shortcut()) render(); window.scrollTo(0, 0); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') close();
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.dataset && e.target.dataset.editTx) { e.preventDefault(); addTx(null, e.target.dataset.editTx); }
    var file = e.target.matches && e.target.matches('label.btn') && e.target.querySelector('input[type=file]');
    if (file) { e.preventDefault(); file.click(); }
  });
  // un autre onglet a modifié les données : on les recharge au lieu de les écraser
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY || !e.newValue) return;
    try { var s = cleanState(JSON.parse(e.newValue)); if (s) { S = s; close(); render(true); } } catch (er) { /* ignoré */ }
  });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; renderBanner(); if (route === 'parametres') render(true); });
  window.addEventListener('appinstalled', function () { installEvt = null; toast('📲 BudgetBlocks est installé'); render(true); });
  // raccourci « Ajouter une dépense » de l'icône de l'app
  function shortcut() {
    if (location.hash !== '#ajouter') return false;
    history.replaceState(null, '', '#tableau-de-bord');
    render(); addTx('out');
    return true;
  }

  // ---------- démarrage ----------
  S = load() || seed();
  if (!S.created && !S.example) S.created = Date.now();
  if (!spaceOpen(S.current)) S.current = 'perso';
  if (!shortcut()) render();
  askPersist();
  // fonctionnement hors connexion (uniquement sur un vrai site en https)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* pas de mode hors connexion */ }); });
  }
})();
