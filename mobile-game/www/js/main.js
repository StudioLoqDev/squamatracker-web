'use strict';
/* =========================================================
   CITÉ VIVANTE — Démarrage et boucle de jeu
   ========================================================= */
(function () {
  const R = CV.R, U = CV.UI;
  let S = CV.load();
  const fresh = !S;
  if (!S) S = CV.newGame();
  CV.S = S;

  R.init(document.getElementById('game'));
  R.centerOn(24, 24);
  R.cam.zoom = window.innerWidth < 600 ? 0.8 : 1;
  window.addEventListener('resize', () => R.resize());
  U.init(S);

  // Accueil
  setTimeout(() => {
    if (fresh || !S.tutorialDone) U.openTutorial(0);
    else {
      const off = CV.offlineEarnings(S);
      if (off > 0) {
        S.money += off;
        U.modal('🕰️ Bon retour, Maire !', '<div class="tut-ico">💰</div><p class="center">Pendant votre absence, votre ville a rapporté</p><p class="center big pos">+' + U.fmt(off) + ' §</p>' +
          '<div class="btns"><button class="btn pri" id="offOk">Merci !</button></div>');
        document.getElementById('offOk').onclick = () => { U.closeModal(); if (U.dailyAvailable()) U.openDaily(); };
        U.sfx('coin');
      } else if (U.dailyAvailable()) U.openDaily();
    }
  }, 300);

  // Boucle
  let last = performance.now(), acc = 0, hudT = 0, saveT = 0, weatherT = 40;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const speed = U._modalOpen && U._modalKind !== 'city' ? 0 : U.speed;
    R.speedMul = Math.max(0.15, speed || 0.15);
    acc += dt * speed;
    let ticks = 0;
    while (acc >= 1 && ticks < 6) {
      acc -= 1; ticks++;
      const ev = [];
      CV.tickDay(S, ev);
      handleEvents(ev);
    }
    if (acc > 6) acc = 0;
    // météo
    weatherT -= dt;
    if (weatherT <= 0) { R._wTarget = Math.random() < 0.3 ? 0.6 + Math.random() * 0.4 : 0; weatherT = 40 + Math.random() * 80; }
    R.weather += ((R._wTarget || 0) - R.weather) * Math.min(1, dt * 0.5);
    if (R.weather < 0.02) R.weather = 0;

    R.draw(S, dt);
    hudT += dt;
    if (hudT > 0.25) { hudT = 0; U.refreshHud(ticks > 0); }
    saveT += dt;
    if (saveT > 15) { saveT = 0; if (!U._wiped) CV.save(S); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function handleEvents(ev) {
    for (const e of ev) {
      switch (e.type) {
        case 'built': U.toast('✅ ' + CV.BUILDINGS[e.b.t].name + ' terminé(e) !', 'good'); U.sfx('build'); R.burst(e.b.x + e.b.w / 2, e.b.y + e.b.h / 2, 10, 30, 'confetti'); break;
        case 'fire': U.toast(Object.values(S.buildings).some(b => b.t === 'fire') ? '🔥 Incendie hors de portée des pompiers !' : '🔥 Incendie ! Construisez une caserne de pompiers', 'bad'); break;
        case 'extinguished': U.toast('🚒 Incendie maîtrisé par les pompiers', 'good'); break;
        case 'burned': U.toast('🔥 Un bâtiment a été détruit par les flammes', 'bad'); R.burst(e.b.x + 0.5, e.b.y + 0.5, 0, 24); break;
        case 'abandon': U.toast('🏚️ Un bâtiment a été abandonné : vérifiez ses besoins', 'bad'); break;
        case 'upgrade': R.floatText(e.b.x + 0.5, e.b.y + 0.5, '★★★', '#ffd700'); break;
        case 'month':
          U.moneyDelta(e.net);
          if (e.net < 0 && S.money < 0) U.toast('💸 Déficit ! Augmentez les impôts ou prenez un prêt', 'bad');
          break;
        case 'milestone': U.celebrate(e.m); break;
        case 'mission': U.toast('🎯 Mission accomplie : ' + e.m.text, 'gold'); U.sfx('coin'); break;
        case 'feed': U.feedDot(); break;
        case 'toast': U.toast(e.text, 'gold'); break;
      }
    }
  }

  // Sauvegarde quand l'app passe en arrière-plan
  document.addEventListener('visibilitychange', () => { if (document.hidden && !U._wiped) CV.save(S); });
  window.addEventListener('pagehide', () => { if (!U._wiped) CV.save(S); });
})();
