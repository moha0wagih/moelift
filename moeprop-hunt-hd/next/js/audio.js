// Recorded effects (footsteps, impacts, taunts, shots: CC0) placed in 3D around the listener, plus a few small interface tones.
let ctx = null, master = null;
export let volume = 0.7;
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: keep sound on with the silent switch
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; lim.attack.value = 0.002; lim.release.value = 0.12; lim.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = volume; master.connect(lim);
    mBus = ctx.createGain(); mBus.gain.value = 1; mBus.connect(lim);
    // a short room tail, fed only while you are indoors
    const len = Math.floor(ctx.sampleRate * 0.45), ir = ctx.createBuffer(1, len, ctx.sampleRate), d = ir.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    const cv = ctx.createConvolver(); cv.buffer = ir; room = ctx.createGain(); room.gain.value = 0; room.connect(cv); cv.connect(master);
    loadSfx();
  } catch (e) { ctx = null; }
}
let mBus = null, room = null, sfx = null, sIdx = null, indoors = 0;
async function loadSfx() {
  try {
    const [j, b] = await Promise.all([fetch('audio/sfx.json').then(r => r.json()), fetch('audio/sfx.mp3').then(r => r.arrayBuffer())]);
    ctx.decodeAudioData(b, buf => { sfx = buf; sIdx = j; }, () => {});
  } catch (e) { /* the synthesized versions below still play */ }
}
// where the ears are: camera position and facing; roof 0..1 = how enclosed the spot is
export function listener(p, f, roof) {
  if (!ctx) return; const L = ctx.listener;
  if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
  else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
  indoors += (roof - indoors) * 0.06; room.gain.value = indoors * 0.3;
}
let voices = 0;
// o: {pos:[x,y,z] or none for "in your own hands", gain, rate, wall: something solid in between, i: variation}
export function sample(name, o = {}) {
  if (!ctx || !sfx || !sIdx[name] || voices > 26) return false;
  const v = sIdx[name], [at, len] = v[o.i === undefined ? Math.floor(Math.random() * v.length) : o.i % v.length];
  const s = ctx.createBufferSource(); s.buffer = sfx; s.playbackRate.value = o.rate || 1;
  const g = ctx.createGain(); g.gain.value = (o.gain ?? 1) * (o.wall ? 0.6 : 1); let n = g; s.connect(g);
  if (o.wall) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 850; n.connect(f); n = f; } // muffled through walls
  if (o.pos) {
    const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = o.ref || 3; p.rolloffFactor = 1.3; p.maxDistance = 80;
    if (p.positionX) { p.positionX.value = o.pos[0]; p.positionY.value = o.pos[1]; p.positionZ.value = o.pos[2]; } else p.setPosition(...o.pos);
    n.connect(p); n = p;
  }
  n.connect(master); if (indoors > 0.2) n.connect(room);
  voices++; s.onended = () => { voices--; n.disconnect(); }; s.start(ctx.currentTime, at, len + 0.05); return true;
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
  const r = 0.94 + Math.random() * 0.12;
  if (name === 'shot' && sample('shot', { ...opt, gain: (opt.gain ?? 1) * (opt.pos ? 1.1 : 0.6), rate: r, ref: 8 })) return;
  if (name === 'taunt' && sample('taunt', { ...opt, i: opt.k || 0, ref: 5 })) return;
  if (name === 'hurt' && sample('punch', { gain: 0.8, rate: r })) return;
  if (name === 'jump' && sample('carpet', { gain: 0.35, rate: 1.25 })) return;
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

// ---------- music and recorded ambience (audio/manifest.json) ----------
// Everything runs through gain nodes: iPhones ignore the volume of a plain audio element.
const music = { files: {}, amb: {}, vol: 0.5 }, chans = { m: null, a: null };
export async function loadMusic() {
  try { const r = await fetch('audio/manifest.json', { cache: 'no-cache' }); if (r.ok) { const j = await r.json(); music.files = j.tracks || {}; music.amb = j.ambience || {}; music.lvl = j.level || {}; } } catch (e) {}
}
export function setMusicVolume(v) { music.vol = v; }
function channel(slot, file, target, bus) {
  if (!ctx) return; let c = chans[slot];
  if (c && c.file !== file) { const o = c; o.g.gain.setTargetAtTime(0, ctx.currentTime, 0.5); setTimeout(() => { o.el.pause(); o.g.disconnect(); }, 2500); c = chans[slot] = null; }
  if (!file) return;
  if (!c) {
    const el = new Audio('audio/' + file); el.loop = true; el.preload = 'auto';
    const src = ctx.createMediaElementSource(el), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 20000; g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(bus); c = chans[slot] = { file, el, g, f, retry: 0 };
  }
  if (c.el.paused && performance.now() > c.retry) { c.retry = performance.now() + 1200; c.el.play().catch(() => {}); }
  c.g.gain.setTargetAtTime(target, ctx.currentTime, 0.6);
  return c;
}
// quieter during a round, so steps and taunts stay on top of it
export function playMusic(slot) { channel('m', music.files[slot], music.vol * (slot === 'menu' ? 1 : 0.38), mBus); }
// indoors the same recording turns into the dull hum of outside heard through walls: the room's own noise
export function playAmbience(map, on, night) {
  const c = channel('a', on ? music.amb[map] : null, (night ? 0.16 : 0.27) * ((music.lvl && music.lvl[map]) || 1) * (1 - 0.25 * indoors), master);
  if (c) c.f.frequency.value = 20000 * Math.pow(0.028, indoors);
}
