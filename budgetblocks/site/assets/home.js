/* BudgetBlocks — page d'accueil : calculateur URSSAF, date de la carte, Blocky en 3D chargé à la demande. */
(function () {
  'use strict';
  var here = document.currentScript && document.currentScript.src;

  // calculateur de cotisations
  var ca = document.getElementById('ca'), act = document.getElementById('act'), res = document.getElementById('res');
  if (ca && act && res) {
    var upd = function () {
      var v = Math.max(0, parseFloat(String(ca.value).replace(/\s/g, '').replace(',', '.')) || 0);
      res.textContent = Math.round(v * parseFloat(act.value) / 100).toLocaleString('fr-FR') + ' €';
    };
    ca.addEventListener('input', upd); act.addEventListener('change', upd); upd();
  }

  // la carte « disponible » affiche toujours le 1er du mois suivant
  var np = document.querySelector('[data-next-pay]');
  if (np) {
    var MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    var sup = document.createElement('sup'); sup.textContent = 'er';
    np.textContent = '1';
    np.appendChild(sup);
    np.appendChild(document.createTextNode(' ' + MONTHS[(new Date().getMonth() + 1) % 12]));
  }

  // Blocky en 3D : seulement si l'appareil s'y prête, une fois la page chargée et la scène visible.
  var stage = document.getElementById('stage');
  if (!stage || !here || !('IntersectionObserver' in window)) return;
  var conn = navigator.connection;
  if (conn && (conn.saveData || /2g$/.test(conn.effectiveType || ''))) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (navigator.deviceMemory && navigator.deviceMemory < 2) return;

  var load = function () {
    var s = document.createElement('script');
    s.type = 'module';
    s.src = new URL('hero3d.js', here).href;
    document.head.appendChild(s);
  };
  var watch = function () {
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); load(); }
    }, { rootMargin: '200px' });
    io.observe(stage);
  };
  var idle = window.requestIdleCallback ? function (f) { requestIdleCallback(f, { timeout: 2500 }); } : function (f) { setTimeout(f, 400); };
  if (document.readyState === 'complete') idle(watch);
  else window.addEventListener('load', function () { idle(watch); });
})();
