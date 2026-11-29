// Scène 3D de l'accueil : Blocky sur sa pile de blocs.
// Il suit le pointeur, salue, fait des clins d'œil et saute quand on le touche.
import { createScene } from './blocky3d.js';

const stage = document.getElementById('stage');
const canvas = stage && stage.querySelector('canvas');

function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

if (stage && canvas && webglOk()) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let S;
  try { S = createScene(canvas, { mode: 'scene', shadowColor: '#0b0530', shadowOpacity: 0.4 }); } catch (e) { S = null; }
  if (S) init(S, reduce);
}

function init(S, reduce) {
  const fit = () => { const r = stage.getBoundingClientRect(); if (r.width > 0) S.resize(Math.round(r.width), Math.round(r.height)); };
  fit();
  new ResizeObserver(fit).observe(stage);

  // chorégraphie de repos
  const SEQ = [['salut', 3.2], ['neutre', 2.5], ['clin', 1.4], ['neutre', 3.5], ['content', 1.6], ['neutre', 3]];
  let si = 0, sT = 0;
  S.blocky.setPose(SEQ[0][0]);

  // le regard suit le pointeur
  addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -(((e.clientY - r.top) / r.height) * 2 - 1);
    S.blocky.state.look.set(Math.max(-1, Math.min(1, nx * 0.9)), Math.max(-1, Math.min(1, ny * 0.9 - 0.2)));
  }, { passive: true });
  canvas.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -(((e.clientY - r.top) / r.height) * 2 - 1);
    S.blocky.jump(S.hitMascot(nx, ny) ? 'celebre' : 'content');
  });

  let visible = true, last = performance.now(), t = 0, running = false;
  const loop = now => {
    if (!visible || document.hidden) { running = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    sT += dt;
    if (sT > SEQ[si][1] && S.blocky.state.jumpT < 0) { sT = 0; si = (si + 1) % SEQ.length; S.blocky.setPose(SEQ[si][0]); }
    S.frame(t, dt, true);
    requestAnimationFrame(loop);
  };
  const start = () => { if (!running && !reduce) { running = true; last = performance.now(); requestAnimationFrame(loop); } };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) start(); }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });

  if (reduce) S.frame(0, 0, false); else start();
  // le canvas remplace l'image fixe quand la première image est prête
  requestAnimationFrame(() => stage.classList.add('ready'));
}
