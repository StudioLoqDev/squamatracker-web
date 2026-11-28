// =========================================================
//  Audio synthétisé (WebAudio) : ambiance, combinaison, outils
// =========================================================
export const audio = { on: true, music: true, ctx: null };
let master, musicBus, sfxBus, noiseBuf, breathT = 0, padNodes = [], cleanSrc = null, cleanGain = null, cleanFilter = null, vacOsc = null, chordT = 0, chordI = 0;

export function initAudio() {
  if (audio.ctx) { if (audio.ctx.state === 'suspended') audio.ctx.resume(); return; }
  try {
    const C = new (window.AudioContext || window.webkitAudioContext)();
    audio.ctx = C;
    master = C.createGain(); master.gain.value = audio.on ? 0.8 : 0; master.connect(C.destination);
    musicBus = C.createGain(); musicBus.gain.value = audio.music ? 0.35 : 0; musicBus.connect(master);
    sfxBus = C.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
    noiseBuf = C.createBuffer(1, C.sampleRate * 2, C.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // bruit continu des outils (filtré)
    cleanSrc = C.createBufferSource(); cleanSrc.buffer = noiseBuf; cleanSrc.loop = true;
    cleanFilter = C.createBiquadFilter(); cleanFilter.type = 'bandpass'; cleanFilter.frequency.value = 900; cleanFilter.Q.value = 0.8;
    cleanGain = C.createGain(); cleanGain.gain.value = 0;
    cleanSrc.connect(cleanFilter); cleanFilter.connect(cleanGain); cleanGain.connect(sfxBus); cleanSrc.start();
    vacOsc = C.createOscillator(); vacOsc.type = 'sawtooth'; vacOsc.frequency.value = 180;
    const vf = C.createBiquadFilter(); vf.type = 'lowpass'; vf.frequency.value = 900;
    const vg = C.createGain(); vg.gain.value = 0; vacOsc.connect(vf); vf.connect(vg); vg.connect(sfxBus); vacOsc.start();
    audio.vacGain = vg;
    startPad();
  } catch (e) { audio.ctx = null; }
}
export function setSound(on) { audio.on = on; if (master) master.gain.value = on ? 0.8 : 0; }
export function setMusic(on) { audio.music = on; if (musicBus) musicBus.gain.value = on ? 0.35 : 0; }

function startPad() {
  const C = audio.ctx;
  const notes = [55, 82.4, 110, 164.8];
  const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 0.4;
  const g = C.createGain(); g.gain.value = 0.18;
  lp.connect(g); g.connect(musicBus);
  notes.forEach((f, i) => {
    for (const det of [-6, 6]) {
      const o = C.createOscillator(); o.type = i < 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = det;
      const og = C.createGain(); og.gain.value = i < 2 ? 0.5 : 0.12;
      const lfo = C.createOscillator(); lfo.frequency.value = 0.05 + i * 0.03; const lg = C.createGain(); lg.gain.value = 0.1;
      lfo.connect(lg); lg.connect(og.gain); lfo.start();
      o.connect(og); og.connect(lp); o.start();
      padNodes.push(o);
    }
  });
  audio.padFilter = lp;
}
// suite d'accords douce (arpèges) jouée de temps en temps
const CHORDS = [[220, 277.2, 329.6, 440], [196, 246.9, 293.7, 392], [174.6, 220, 261.6, 349.2], [164.8, 207.7, 246.9, 329.6]];
function arp(chord, t0, vol, len) {
  const C = audio.ctx;
  chord.forEach((f, i) => {
    const o = C.createOscillator(); o.type = 'sine'; o.frequency.value = f * 2;
    const g = C.createGain(); const t = t0 + i * 0.32;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + (len || 3.5));
    const dl = C.createDelay(); dl.delayTime.value = 0.42; const fb = C.createGain(); fb.gain.value = 0.35;
    o.connect(g); g.connect(musicBus); g.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(musicBus);
    o.start(t); o.stop(t + (len || 3.5) + 0.1);
  });
}

export function updateAudio(dt, s) {
  // s : { cleaning, collecting, toolKind, breathRate, night, vehicle }
  if (!audio.ctx) return;
  const C = audio.ctx, now = C.currentTime;
  const vac = s.toolKind === 'vac' || s.toolKind === 'veh';
  const target = s.cleaning ? (s.collecting ? 0.22 : 0.06) : 0;
  cleanGain.gain.setTargetAtTime(vac ? target * 0.6 : target, now, 0.05);
  cleanFilter.frequency.setTargetAtTime(s.toolKind === 'spoon' ? 2400 : s.toolKind === 'brush' ? 1400 : 700, now, 0.1);
  audio.vacGain.gain.setTargetAtTime(vac && (s.cleaning || s.vehicle) ? (s.vehicle ? 0.03 : 0.045) : 0, now, 0.1);
  vacOsc.frequency.setTargetAtTime(s.vehicle ? 70 + s.speed * 12 : 190, now, 0.2);
  // respiration dans le casque
  breathT -= dt;
  if (breathT <= 0) { breathT = s.breathRate; breathe(s.breathRate < 2.5 ? 0.09 : 0.05); }
  // musique
  chordT -= dt;
  if (chordT <= 0 && audio.music) { chordT = 9 + Math.random() * 7; arp(CHORDS[chordI++ % CHORDS.length], now + 0.05, 0.035); }
  if (audio.padFilter) audio.padFilter.frequency.setTargetAtTime(s.night ? 380 : 650, now, 2);
}
function breathe(vol) {
  const C = audio.ctx, t = C.currentTime;
  for (const [st, len, f] of [[0, 1.1, 700], [1.5, 1.4, 450]]) {
    const src = C.createBufferSource(); src.buffer = noiseBuf;
    const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 1.2;
    const g = C.createGain(); g.gain.setValueAtTime(0, t + st); g.gain.linearRampToValueAtTime(vol, t + st + len * 0.4); g.gain.linearRampToValueAtTime(0, t + st + len);
    src.connect(bp); bp.connect(g); g.connect(sfxBus); src.start(t + st, Math.random()); src.stop(t + st + len + 0.05);
  }
}
export function sfx(type) {
  if (!audio.ctx) return;
  const C = audio.ctx, t = C.currentTime;
  const tone = (f, d, w, v, at) => {
    const o = C.createOscillator(), g = C.createGain(); o.type = w; o.frequency.setValueAtTime(f, t + (at || 0));
    g.gain.setValueAtTime(v, t + (at || 0)); g.gain.exponentialRampToValueAtTime(0.0001, t + (at || 0) + d);
    o.connect(g); g.connect(sfxBus); o.start(t + (at || 0)); o.stop(t + (at || 0) + d + 0.05);
  };
  switch (type) {
    case 'click': tone(880, 0.05, 'sine', 0.06); break;
    case 'sell': tone(988, 0.08, 'sine', 0.08); tone(1319, 0.18, 'sine', 0.08, 0.07); break;
    case 'buy': tone(523, 0.08, 'triangle', 0.08); tone(784, 0.2, 'triangle', 0.08, 0.08); break;
    case 'error': tone(170, 0.18, 'sawtooth', 0.05); break;
    case 'discover': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.6, 'sine', 0.07, i * 0.12)); break;
    case 'fragment': [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 1.2, 'sine', 0.06, i * 0.09)); break;
    case 'land': tone(70, 0.15, 'sine', 0.12); break;
    case 'mission': [659, 784, 988].forEach((f, i) => tone(f, 0.35, 'triangle', 0.07, i * 0.1)); break;
    case 'warn': tone(660, 0.12, 'square', 0.04); tone(660, 0.12, 'square', 0.04, 0.2); break;
    case 'laser': { const o = C.createOscillator(), g = C.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(80, t + 0.6); g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.75); break; }
  }
}
export function playEnding() {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  const prog = [[261.6, 329.6, 392, 523.3], [220, 277.2, 329.6, 440], [174.6, 220, 261.6, 349.2], [196, 246.9, 293.7, 392], [261.6, 329.6, 392, 523.3], [349.2, 440, 523.3, 698.5], [392, 493.9, 587.3, 784], [523.3, 659.3, 784, 1046.5]];
  prog.forEach((c, i) => arp(c, t + 1 + i * 3.2, 0.06, 5));
}
