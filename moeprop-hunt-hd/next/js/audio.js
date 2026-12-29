// Small synthesized sound effects (no files to load).
let ctx = null, master = null;
export let volume = 0.7;
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination); } catch (e) { ctx = null; }
}
export function setVolume(v) { volume = v; if (master) master.gain.value = v; }

function out(gain = 1, pan = 0) {
  const g = ctx.createGain(); g.gain.value = gain;
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(master); }
  else g.connect(master);
  return g;
}
function tone(type, f0, f1, dur, gain, dest, delay = 0) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, gain, dest, filt = 1800, delay = 0) {
  const t = ctx.currentTime + delay, len = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filt;
  const g = ctx.createGain(); g.gain.value = gain;
  s.connect(f); f.connect(g); g.connect(dest); s.start(t);
}

export const TAUNT_COUNT = 6;
export function play(name, opt = {}) {
  if (!ctx) return;
  const dest = out(opt.gain ?? 1, opt.pan ?? 0);
  switch (name) {
    case 'shot': noise(0.12, 0.5, dest, 2500); tone('square', 220, 60, 0.12, 0.25, dest); break;
    case 'hit': tone('triangle', 900, 1400, 0.07, 0.35, dest); break;
    case 'wrong': tone('sawtooth', 140, 90, 0.18, 0.2, dest); break;
    case 'hurt': tone('square', 300, 120, 0.15, 0.25, dest); noise(0.1, 0.2, dest, 900); break;
    case 'transform': tone('sine', 300, 900, 0.14, 0.3, dest); tone('triangle', 600, 1200, 0.1, 0.15, dest, 0.05); break;
    case 'decoy': tone('sine', 500, 250, 0.16, 0.3, dest); break;
    case 'beep': tone('sine', 880, 0, 0.12, 0.25, dest); break;
    case 'go': tone('sine', 660, 0, 0.12, 0.3, dest); tone('sine', 990, 0, 0.25, 0.3, dest, 0.12); break;
    case 'death': tone('sawtooth', 400, 60, 0.6, 0.25, dest); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, 0, 0.25, 0.25, dest, i * 0.12)); break;
    case 'lose': [392, 330, 262].forEach((f, i) => tone('triangle', f, 0, 0.3, 0.25, dest, i * 0.16)); break;
    case 'jump': tone('sine', 220, 330, 0.08, 0.12, dest); break;
    case 'click': tone('sine', 1250, 900, 0.05, 0.16, dest); noise(0.02, 0.05, dest, 4000); break;
    case 'tap': tone('triangle', 700, 520, 0.05, 0.14, dest); break;
    case 'taunt': {
      const k = opt.k || 0;
      if (k === 0) { tone('sine', 900, 1800, 0.25, 0.3, dest); tone('sine', 1800, 900, 0.3, 0.3, dest, 0.28); }            // whistle
      if (k === 1) { [0, 0.12, 0.24].forEach(dl => tone('sine', 300, 700, 0.1, 0.35, dest, dl)); }                          // bubbles
      if (k === 2) { tone('sawtooth', 500, 420, 0.5, 0.18, dest); }                                                         // baa
      if (k === 3) { tone('square', 260, 200, 0.12, 0.25, dest); tone('square', 260, 200, 0.12, 0.25, dest, 0.18); }       // honk honk
      if (k === 4) { [523, 659, 784, 659, 523].forEach((f, i) => tone('triangle', f, 0, 0.12, 0.25, dest, i * 0.1)); }     // tune
      if (k === 5) { tone('sine', 1200, 300, 0.4, 0.3, dest); }                                                             // falling
      break;
    }
  }
}

// ---------- ambience (birds by day, wind in the desert, crickets and owls at night) ----------
let amb = null, ambT = 0;
export function ambience(dt, o) { // o: {day:0..1, night:0..1, map, on}
  if (!ctx) return;
  if (!amb) {
    amb = ctx.createGain(); amb.gain.value = 0; amb.connect(master);
    // steady bed: filtered noise (crowd murmur / desert wind)
    const len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(amb); src.start();
    amb.bed = g; amb.bedF = f;
  }
  const target = o.on ? 0.5 : 0;
  amb.gain.value += (target - amb.gain.value) * Math.min(1, dt * 2);
  if (!o.on) return;
  const desert = o.map === 'camp';
  amb.bedF.frequency.value = desert ? 260 : 420;
  amb.bed.gain.value = desert ? 0.05 + 0.03 * Math.sin(performance.now() / 2300) : 0.022 * o.day + 0.006;
  ambT -= dt; if (ambT > 0) return;
  ambT = 0.4 + Math.random() * 1.6;
  const dest = ctx.createGain(); dest.gain.value = 1; dest.connect(amb);
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; dest.disconnect(); dest.connect(pan); pan.connect(amb); }
  if (o.day > 0.5) {
    if (Math.random() < 0.45) { const f = 2600 + Math.random() * 1600; for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) tone('sine', f, f * 1.25, 0.06, 0.05, dest, i * 0.09); }
    else if (!desert && Math.random() < 0.35) { tone('sine', 420, 360, 0.35, 0.05, dest); tone('sine', 400, 330, 0.4, 0.04, dest, 0.4); }
  } else if (o.night > 0.5) {
    if (Math.random() < 0.7) for (let i = 0; i < 6; i++) tone('square', 4300, 4300, 0.02, 0.012, dest, i * 0.05);
    if (Math.random() < 0.08) { tone('sine', 420, 380, 0.35, 0.07, dest); tone('sine', 400, 360, 0.5, 0.07, dest, 0.45); }
  }
}

// ---------- music: real recorded tracks listed in audio/manifest.json ----------
const music = { el: null, cur: null, files: {}, amb: {}, vol: 0.5, want: null, aEl: null, aCur: null };
export async function loadMusic() {
  try { const r = await fetch('audio/manifest.json', { cache: 'no-cache' }); if (r.ok) { const j = await r.json(); music.files = j.tracks || {}; music.amb = j.ambience || {}; } } catch (e) {}
}
export function setMusicVolume(v) { music.vol = v; if (music.el) music.el.volume = v; }
export function playMusic(slot) {
  music.want = slot;
  const file = music.files[slot];
  if (music.cur === file) return;
  if (music.retry && performance.now() < music.retry) return;
  const old = music.el;
  if (old) { const fade = setInterval(() => { old.volume = Math.max(0, old.volume - 0.05); if (old.volume <= 0) { clearInterval(fade); old.pause(); } }, 60); }
  music.el = null; music.cur = file || null;
  if (!file) return;
  const el = new Audio('audio/' + file); el.loop = true; el.volume = 0;
  el.play().then(() => { music.retry = 0; const up = setInterval(() => { el.volume = Math.min(music.vol, el.volume + 0.03); if (el.volume >= music.vol) clearInterval(up); }, 80); }).catch(() => { if (music.el === el) { music.el = null; music.cur = null; music.retry = performance.now() + 1200; } });
  music.el = el;
}

// recorded ambience bed per map (souk / desert wind / courtyard), follows the sound-effects volume
export function playAmbience(map, on, night) {
  const file = on ? music.amb[map] : null;
  if (music.aCur !== file && !(music.aRetry && performance.now() < music.aRetry)) {
    const old = music.aEl; if (old) { const f = setInterval(() => { old.volume = Math.max(0, old.volume - 0.04); if (old.volume <= 0) { clearInterval(f); old.pause(); } }, 60); }
    music.aEl = null; music.aCur = file;
    if (file) { const el = new Audio('audio/' + file); el.loop = true; el.volume = 0; el.play().catch(() => { if (music.aEl === el) { music.aEl = null; music.aCur = null; music.aRetry = performance.now() + 1200; } }); music.aEl = el; }
  }
  if (music.aEl) { const target = Math.min(1, volume) * (night ? 0.18 : 0.38); music.aEl.volume += (target - music.aEl.volume) * 0.03; }
}
