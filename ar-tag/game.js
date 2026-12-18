// آخر واحد · LAST ONE — AR duels in the browser
// Designed by Mohammed Wagih · v1.8
import * as THREE from './vendor/three.module.min.js';

const VERSION = '1.8';
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => performance.now();
const rnd = (a, b) => a + Math.random() * (b - a);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toAr = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const params = new URLSearchParams(location.search);
const SIM = params.has('sim'); // test mode: fake person box in the centre (no real detection)

/* =========================================================
   WEAPONS — every player picks one and keeps it all game
   ========================================================= */
const WEAPONS = {
  pistol: { ar: 'مسدس', en: 'PISTOL', dmg: 18, head: 32, mag: 12, rate: 230, reload: 1300, auto: false, kick: 1,
    desc: 'دقيق وتعبئته أسرع شي', stats: [0.38, 0.5, 0.6, 0.45],
    ab: { id: 'heal', ar: 'إسعاف', icon: '+٣٠', desc: 'يرجّع ٣٠ من صحتك', cd: 30000 } },
  smg: { ar: 'رشاش', en: 'SMG', dmg: 7, head: 12, mag: 32, rate: 80, reload: 1900, auto: true, kick: 0.45,
    desc: 'إطلاق متواصل وسريع جداً', stats: [0.2, 1, 0.35, 1],
    ab: { id: 'rush', ar: 'اندفاع', icon: '×٢', desc: 'ضعف سرعة الإطلاق ٥ ثواني', cd: 25000, dur: 5000 } },
  rifle: { ar: 'بندقية', en: 'RIFLE', dmg: 12, head: 22, mag: 25, rate: 125, reload: 2200, auto: true, kick: 0.6,
    desc: 'متوازنة في كل شي', stats: [0.5, 0.75, 0.75, 0.8],
    ab: { id: 'shield', ar: 'درع', icon: '½', desc: 'الضرر عليك ينقص للنص ٦ ثواني', cd: 30000, dur: 6000 } },
  sniper: { ar: 'قناص', en: 'SNIPER', dmg: 55, head: 100, mag: 5, rate: 1350, reload: 2700, auto: false, kick: 2.2,
    desc: 'طلقة الرأس تنهي المبارزة', stats: [1, 0.15, 1, 0.2],
    ab: { id: 'scope', ar: 'منظار', icon: '×٢.٥', desc: 'تقريب للتصويب البعيد', cd: 0 } },
  shotgun: { ar: 'شوزن', en: 'SHOTGUN', dmg: 42, head: 56, mag: 6, rate: 900, reload: 2500, auto: false, kick: 2, spread: true,
    desc: 'مدمّر من قريب، ضعيف من بعيد', stats: [0.85, 0.25, 0.25, 0.3],
    ab: { id: 'stun', ar: 'صاعقة', icon: 'ϟ', desc: 'إصابتك الجاية تشلّ خصمك ٣ ثواني', cd: 25000 } },
};
const STAT_NAMES = ['الضرر', 'السرعة', 'المدى', 'المخزن'];

function renderWeaponPicker(el, selected, onPick) {
  el.innerHTML = Object.entries(WEAPONS).map(([k, w]) => `
    <button class="wp${k === selected ? ' sel' : ''}" data-w="${k}">
      <div class="wn">${w.ar}<small>${w.en}</small></div>
      <div class="wab">قدرة: ${w.ab.ar}</div>
      <div class="wd">${w.desc} · ${w.ab.desc}</div>
      <div class="st">${w.stats.map((v, i) => `<span>${STAT_NAMES[i]}</span><i><b style="width:${Math.round(v * 100)}%"></b></i>`).join('')}</div>
    </button>`).join('');
  el.querySelectorAll('.wp').forEach((b) => b.addEventListener('click', () => { sfx.ui(); onPick(b.dataset.w); }));
}

/* =========================================================
   AUDIO — synthesized, no files
   ========================================================= */
const sfx = (() => {
  let ctx = null, master = null, noiseBuf = null;
  function init() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050); b.connect(ctx.destination); b.start(0);
  }
  function noise(t0, dur, f0, f1, vol, type = 'lowpass', q = 0.7) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
  }
  function tone(t0, dur, f0, f1, vol, type = 'sine') {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  const ok = () => ctx && ctx.state === 'running';
  return {
    init,
    shot(w) {
      if (!ok()) return; const t = ctx.currentTime;
      const P = { pistol: [5200, 0.16, 0.9, 120], smg: [6500, 0.09, 0.6, 150], rifle: [5600, 0.14, 0.85, 105],
        sniper: [4200, 0.42, 1.1, 70], shotgun: [3600, 0.34, 1.1, 75] }[w] || [5000, 0.15, 0.8, 110];
      noise(t, 0.012, 9000, 6000, P[2] * 0.9, 'highpass');
      noise(t, P[1], P[0], 200, P[2]);
      tone(t, P[1] * 0.8, P[3], 38, P[2] * 0.9);
      noise(t + 0.02, P[1] * 2.4, 1400, 120, P[2] * 0.12, 'bandpass', 0.4); // room tail
    },
    dry() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.03, 3000, 1500, 0.35, 'bandpass', 3); },
    reload() {
      if (!ok()) return; const t = ctx.currentTime;
      noise(t, 0.05, 2600, 900, 0.4, 'bandpass', 2); noise(t + 0.32, 0.06, 3200, 1200, 0.5, 'bandpass', 2);
    },
    reloadEnd() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.05, 4200, 1800, 0.55, 'bandpass', 2.5); noise(t + 0.09, 0.04, 2600, 1400, 0.4, 'bandpass', 2.5); },
    hitmark(head) { if (!ok()) return; const t = ctx.currentTime; tone(t, 0.07, head ? 2400 : 1700, head ? 2200 : 1500, 0.22, 'triangle'); if (head) tone(t + 0.06, 0.08, 3200, 3000, 0.16, 'triangle'); },
    hurt() { if (!ok()) return; const t = ctx.currentTime; tone(t, 0.25, 140, 50, 0.7); noise(t, 0.18, 900, 120, 0.4); },
    boom() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.9, 1800, 60, 0.9); tone(t, 0.7, 90, 30, 0.8); },
    laser() { if (!ok()) return; const t = ctx.currentTime; tone(t, 0.22, 1500, 260, 0.18, 'sawtooth'); },
    beep(hi) { if (!ok()) return; const t = ctx.currentTime; tone(t, hi ? 0.45 : 0.16, hi ? 1320 : 880, hi ? 1320 : 880, 0.3, 'square'); },
    ability() { if (!ok()) return; const t = ctx.currentTime; tone(t, 0.35, 420, 1260, 0.25, 'triangle'); },
    win() { if (!ok()) return; const t = ctx.currentTime; [523, 659, 784, 1046].forEach((f, i) => tone(t + i * 0.12, 0.5, f, f, 0.22, 'triangle')); },
    lose() { if (!ok()) return; const t = ctx.currentTime; [392, 330, 262].forEach((f, i) => tone(t + i * 0.18, 0.55, f, f * 0.98, 0.22, 'triangle')); },
    ui() { if (!ok()) return; const t = ctx.currentTime; tone(t, 0.05, 1800, 1600, 0.08, 'triangle'); },
  };
})();

/* =========================================================
   SCREENS + helpers
   ========================================================= */
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  document.body.dataset.screen = id;
  document.body.classList.remove('playing');
}
function setPlaying(on) {
  document.body.classList.toggle('playing', on);
  if (on) document.querySelectorAll('.screen').forEach((s) => s.classList.remove('on'));
}
function loading(msg) { $('loading').classList.toggle('on', !!msg); if (msg) $('loadMsg').textContent = msg; }
let bannerT = 0;
function banner(html, ms = 1500) {
  const b = $('banner'); b.innerHTML = html; b.classList.add('on'); clearTimeout(bannerT);
  if (ms) bannerT = setTimeout(() => b.classList.remove('on'), ms);
}
let toastT = 0;
function toast(t, ms = 1800) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }
function flashDamage() { const d = $('dmg'); d.style.transition = 'none'; d.style.opacity = '1'; requestAnimationFrame(() => { d.style.transition = 'opacity .5s'; d.style.opacity = '0'; }); }
const store = {
  get(k, d) { try { const v = localStorage.getItem('lastone.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('lastone.' + k, JSON.stringify(v)); } catch {} },
};

/* =========================================================
   CAMERA + MOTION
   ========================================================= */
const video = $('cam');
let camStream = null;
async function startCamera() {
  if (camStream && camStream.active) { if (video.paused) video.play().catch(() => {}); return true; }
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    video.srcObject = camStream; await video.play().catch(() => {});
    return true;
  } catch (e) { console.warn('camera', e); return false; }
}
// device orientation → camera quaternion (same math as three's DeviceOrientationControls)
const motion = { alpha: 0, beta: 90, gamma: 0, ok: false, yaw0: null, dragYaw: 0, dragPitch: 0 };
async function requestMotion() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const r = await DeviceOrientationEvent.requestPermission(); return r === 'granted';
    }
  } catch (e) { return false; }
  return true;
}
window.addEventListener('deviceorientation', (e) => {
  if (e.alpha == null) return;
  motion.alpha = e.alpha; motion.beta = e.beta; motion.gamma = e.gamma; motion.ok = true;
  if (LAND.rotated && e.gamma != null && Math.abs(e.gamma) > 55 && Math.abs(e.beta) < 50) {
    const a = e.gamma < 0 ? 90 : -90; // top of the phone to the left → 90, to the right → -90
    if (a !== LAND.a) { LAND.a = a; if (typeof resize === 'function') resize(); }
  }
});
const sysAngle = () => (screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : (window.orientation || 0));
// the whole game is landscape-only: when the page is portrait, the stage is rotated ±90° and the sensors use that angle
const LAND = { rotated: false, a: 90 };
const screenAngle = () => (LAND.rotated ? LAND.a : sysAngle());
const _zee = new THREE.Vector3(0, 0, 1), _eul = new THREE.Euler(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
function deviceQuat(q) {
  const D = THREE.MathUtils.DEG2RAD;
  _eul.set(motion.beta * D, motion.alpha * D, -motion.gamma * D, 'YXZ');
  q.setFromEuler(_eul); q.multiply(_q1); q.multiply(_q0.setFromAxisAngle(_zee, -screenAngle() * D));
  return q;
}
// desktop fallback: drag to look
let dragging = null;
window.addEventListener('pointerdown', (e) => { if (!motion.ok && document.body.classList.contains('playing') && !e.target.closest('.ctrl')) dragging = { x: e.clientX, y: e.clientY }; });
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  motion.dragYaw += (e.clientX - dragging.x) * 0.005; motion.dragPitch = clamp(motion.dragPitch + (e.clientY - dragging.y) * 0.005, -1.2, 1.2);
  dragging = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointerup', () => { dragging = null; });

/* =========================================================
   THREE — world scene (drones) + weapon scene
   ========================================================= */
const glCanvas = $('gl');
let renderer, HAS_GL = true;
try { renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
catch (e) { // no WebGL: keep menus + multiplayer working, skip 3D drawing
  console.warn('WebGL unavailable', e); HAS_GL = false;
  renderer = { setPixelRatio() {}, setClearColor() {}, setSize() {}, clear() {}, clearDepth() {}, render() {} };
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.autoClear = false;

// studio-like environment for believable metal reflections
function makeEnv() {
  if (!HAS_GL) return null;
  const s = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }));
  const pos = sky.geometry.attributes.position, col = [];
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 10; const c = 0.12 + Math.max(0, y) * 0.55; col.push(c, c * 0.98, c * 0.95); }
  sky.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); s.add(sky);
  const panel = (w, h, x, y, z, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(6, 2, 0, 7, -2, 4); panel(3, 5, -8, 2, 2, 2.2); panel(3, 5, 8, 1, -3, 1.4); panel(5, 1, 2, -3, 7, 0.8);
  const pm = new THREE.PMREMGenerator(renderer); const tex = pm.fromScene(s, 0.02).texture; pm.dispose(); return tex;
}
const envTex = makeEnv();

const world = new THREE.Scene(); world.environment = envTex;
const cam3 = new THREE.PerspectiveCamera(44, 16 / 9, 0.05, 80);
world.add(new THREE.HemisphereLight(0xdfe7ff, 0x3a3128, 1.2));
const wSun = new THREE.DirectionalLight(0xffffff, 1.6); wSun.position.set(2, 5, 3); world.add(wSun);

const gunScene = new THREE.Scene(); gunScene.environment = envTex;
const gunCam = new THREE.PerspectiveCamera(48, 16 / 9, 0.005, 5);
const gHemi = new THREE.HemisphereLight(0xf2f0ea, 0x2c2722, 1.1); gunScene.add(gHemi);
const gKey = new THREE.DirectionalLight(0xffffff, 2.2); gKey.position.set(-0.6, 1.2, 0.5); gunScene.add(gKey);
const gRim = new THREE.DirectionalLight(0xbfd4ff, 1.4); gRim.position.set(1, 0.4, -1); gunScene.add(gRim);
const gFlash = new THREE.PointLight(0xffb060, 0, 1.2, 2); gunScene.add(gFlash);

// procedural textures
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const gripRough = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = 120 + Math.random() * 135 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
gripRough.repeat.set(6, 6);
const woodTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#6b4428'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${40 + Math.random() * 30},${22 + Math.random() * 14},10,${0.25 + Math.random() * 0.3})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 3); g.stroke(); } });
woodTex.colorSpace = THREE.SRGBColorSpace;
const flashTex = canvasTex(128, 128, (g, w, h) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,240,1)'); r.addColorStop(0.18, 'rgba(255,214,120,.95)'); r.addColorStop(0.45, 'rgba(255,120,30,.45)'); r.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,220,150,.55)';
  for (let i = 0; i < 6; i++) { g.save(); g.translate(64, 64); g.rotate(i * Math.PI / 3 + 0.3); g.beginPath(); g.moveTo(0, -5); g.lineTo(62, 0); g.lineTo(0, 5); g.fill(); g.restore(); }
});
const glowTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });

const M = {
  steel: new THREE.MeshStandardMaterial({ color: 0x3a3e44, metalness: 0.88, roughness: 0.34, envMapIntensity: 1.1 }),
  steelLight: new THREE.MeshStandardMaterial({ color: 0x5c6066, metalness: 0.92, roughness: 0.28 }),
  poly: new THREE.MeshStandardMaterial({ color: 0x232528, metalness: 0.05, roughness: 0.62 }),
  grip: new THREE.MeshStandardMaterial({ color: 0x18191b, metalness: 0.0, roughness: 0.9, roughnessMap: gripRough }),
  tan: new THREE.MeshStandardMaterial({ color: 0x8a7a5e, metalness: 0.05, roughness: 0.78 }),
  wood: new THREE.MeshStandardMaterial({ map: woodTex, metalness: 0.0, roughness: 0.55 }),
  bore: new THREE.MeshBasicMaterial({ color: 0x050505 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x223a4a, metalness: 0.2, roughness: 0.05, envMapIntensity: 2 }),
  dotRed: new THREE.MeshBasicMaterial({ color: 0xff2a1a }),
};

// geometry helpers — all parts are built with their length along -Z (barrel direction)
function roundedShape(len, h, r) {
  const s = new THREE.Shape(); const x = -len / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + len - r, y); s.quadraticCurveTo(x + len, y, x + len, y + r);
  s.lineTo(x + len, y + h - r); s.quadraticCurveTo(x + len, y + h, x + len - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function extrude(shape, w, bevel = 0.0018) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.0005, w - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -(w - bevel * 2) / 2); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g;
}
function part(len, h, w, mat, x = 0, y = 0, z = 0, r = 0.003, bevel = 0.0016) {
  const m = new THREE.Mesh(extrude(roundedShape(len, h, Math.min(r, h / 2.2, len / 2.2)), w, bevel), mat); m.position.set(x, y, z); return m;
}
function profile(points, w, mat, bevel = 0.0016) { // points in (forward, up) — forward = -Z
  const s = new THREE.Shape(); points.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); s.closePath();
  return new THREE.Mesh(extrude(s, w, bevel), mat);
}
function cyl(r, len, mat, x = 0, y = 0, z = 0, seg = 24, r2) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2 ?? r, r, len, seg), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); return m;
}
function bore(r, x, y, z) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 18), M.bore); m.position.set(x, y, z); return m; }
// profile points are given with "forward" positive; after extrude().rotateY(+90°) shape-x maps to -Z: forward
function grip(len, h, w, rake, mat, x, y, z) {
  const t = Math.tan(rake);
  return profile([[-len / 2, 0], [len / 2, 0], [len / 2 - h * t, -h], [-len / 2 - h * t - 0.004, -h + 0.006], [-len / 2 - h * t - 0.004, -h + 0.016]], w, mat);
}
function placeAt(m, x, y, z) { m.position.set(x, y, z); return m; }

function buildPistol() {
  const g = new THREE.Group();
  g.add(part(0.19, 0.03, 0.026, M.steel, 0, 0.03, 0, 0.004));
  for (let i = 0; i < 7; i++) g.add(part(0.0022, 0.022, 0.0275, M.poly, 0, 0.031, 0.072 + i * 0.0042, 0.0006, 0.0003));
  g.add(part(0.034, 0.009, 0.0268, M.steelLight, 0, 0.043, -0.005, 0.002, 0.0008)); // ejection port
  g.add(part(0.17, 0.018, 0.024, M.poly, 0, 0.008, 0.008, 0.004));
  g.add(placeAt(grip(0.05, 0.1, 0.03, 0.3, M.grip, 0, 0.0, 0), 0, 0.0, 0.07));
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0032, 8, 24, Math.PI * 1.05), M.poly); guard.rotation.set(0, Math.PI / 2, Math.PI); guard.position.set(0, -0.001, 0.024); g.add(guard);
  g.add(part(0.006, 0.02, 0.006, M.steel, 0, -0.008, 0.028, 0.002, 0.0006));
  g.add(part(0.007, 0.006, 0.006, M.steel, 0, 0.048, -0.086, 0.001, 0.0005));
  g.add(part(0.006, 0.006, 0.016, M.steel, 0, 0.048, 0.088, 0.001, 0.0005));
  g.add(cyl(0.0068, 0.012, M.steelLight, 0, 0.034, -0.092));
  g.add(bore(0.0045, 0, 0.034, -0.0985));
  g.userData = { muzzle: new THREE.Vector3(0, 0.034, -0.105), pos: [0.115, -0.115, -0.42], rot: [0.03, 0.12, 0], scale: 1 };
  return g;
}
function buildSMG() {
  const g = new THREE.Group();
  g.add(part(0.25, 0.05, 0.042, M.steel, 0, 0.03, 0.02, 0.006));
  g.add(cyl(0.02, 0.13, M.poly, 0, 0.03, -0.165, 12));
  for (let i = 0; i < 6; i++) g.add(part(0.006, 0.006, 0.043, M.steelLight, 0, 0.05, -0.13 - i * 0.012, 0.002, 0.0006));
  g.add(cyl(0.0085, 0.05, M.steel, 0, 0.03, -0.25));
  g.add(bore(0.005, 0, 0.03, -0.2752));
  const mag = profile([[0.012, 0], [-0.012, 0], [-0.024, -0.16], [0.002, -0.165]], 0.022, M.poly); mag.position.set(0, 0.006, -0.04); g.add(mag);
  g.add(placeAt(grip(0.045, 0.1, 0.032, 0.32, M.grip, 0, 0, 0), 0, 0.006, 0.085));
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0035, 8, 24, Math.PI), M.poly); guard.rotation.set(0, Math.PI / 2, Math.PI); guard.position.set(0, 0.004, 0.04); g.add(guard);
  g.add(part(0.016, 0.014, 0.014, M.steel, 0, 0.062, 0.08, 0.003)); g.add(part(0.012, 0.016, 0.01, M.steel, 0, 0.062, -0.09, 0.003));
  g.add(part(0.07, 0.008, 0.01, M.steelLight, 0.02, 0.018, 0.2, 0.003)); g.add(part(0.07, 0.008, 0.01, M.steelLight, -0.02, 0.018, 0.2, 0.003));
  g.userData = { muzzle: new THREE.Vector3(0, 0.03, -0.28), pos: [0.13, -0.14, -0.5], rot: [0.03, 0.13, 0], scale: 1 };
  return g;
}
function buildRifle() {
  const g = new THREE.Group();
  g.add(part(0.24, 0.05, 0.04, M.steel, 0, 0.03, 0.02, 0.005));
  g.add(part(0.25, 0.008, 0.022, M.steelLight, 0, 0.059, -0.03, 0.002, 0.0008)); // top rail
  for (let i = 0; i < 18; i++) g.add(part(0.004, 0.006, 0.024, M.steel, 0, 0.064, 0.07 - i * 0.012, 0.001, 0.0004));
  g.add(cyl(0.025, 0.22, M.poly, 0, 0.031, -0.2, 8));
  g.add(cyl(0.008, 0.16, M.steel, 0, 0.031, -0.38));
  g.add(cyl(0.011, 0.045, M.steelLight, 0, 0.031, -0.46, 6));
  g.add(bore(0.006, 0, 0.031, -0.4826));
  const mag = profile([[0.016, 0], [-0.016, 0], [-0.03, -0.15], [0.004, -0.157]], 0.022, M.tan); mag.position.set(0, 0.008, -0.03); g.add(mag);
  g.add(placeAt(grip(0.042, 0.095, 0.03, 0.34, M.grip, 0, 0, 0), 0, 0.006, 0.08));
  g.add(part(0.04, 0.03, 0.03, M.poly, 0, 0.085, 0.03, 0.006)); // red-dot body
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.011, 20), M.glass); lens.position.set(0, 0.087, 0.0099); g.add(lens);
  const stock = profile([[0.0, 0.025], [0.0, -0.02], [-0.17, -0.045], [-0.17, 0.03]], 0.035, M.poly); stock.position.set(0, 0.03, 0.13); g.add(stock);
  g.userData = { muzzle: new THREE.Vector3(0, 0.031, -0.49), pos: [0.14, -0.15, -0.56], rot: [0.03, 0.14, 0], scale: 1, red: true };
  return g;
}
function buildSniper() {
  const g = new THREE.Group();
  g.add(part(0.2, 0.045, 0.038, M.steel, 0, 0.03, 0.02, 0.006));
  g.add(cyl(0.011, 0.5, M.steel, 0, 0.032, -0.33, 20, 0.0085));
  g.add(cyl(0.013, 0.05, M.steelLight, 0, 0.032, -0.6));
  g.add(bore(0.006, 0, 0.032, -0.6252));
  const scope = new THREE.Group();
  scope.add(cyl(0.017, 0.2, M.poly, 0, 0, 0)); scope.add(cyl(0.026, 0.06, M.poly, 0, 0, -0.12, 24, 0.017)); scope.add(cyl(0.021, 0.045, M.poly, 0, 0, 0.11, 24, 0.017));
  scope.add(cyl(0.008, 0.016, M.steel, 0, 0.022, 0, 12)); scope.add(placeAt(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 12), M.steel), 0.022, 0, 0));
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.024, 24), M.glass); lens.position.set(0, 0, -0.1505); lens.rotation.y = Math.PI; scope.add(lens);
  scope.position.set(0, 0.085, -0.02); g.add(scope);
  g.add(part(0.012, 0.03, 0.012, M.steel, 0, 0.06, -0.06, 0.002)); g.add(part(0.012, 0.03, 0.012, M.steel, 0, 0.06, 0.05, 0.002));
  const bolt = cyl(0.0045, 0.04, M.steelLight, 0.03, 0.04, 0.06); bolt.rotation.set(0, 0, Math.PI / 2); g.add(bolt);
  g.add(placeAt(new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), M.steelLight), 0.05, 0.04, 0.06));
  const stock = profile([[0.06, 0.02], [0.06, -0.03], [0.0, -0.1], [-0.2, -0.06], [-0.2, 0.035], [-0.02, 0.03]], 0.036, M.tan); stock.position.set(0, 0.03, 0.11); g.add(stock);
  const fore = part(0.2, 0.035, 0.04, M.tan, 0, 0.01, -0.17, 0.008); g.add(fore);
  g.userData = { muzzle: new THREE.Vector3(0, 0.032, -0.63), pos: [0.15, -0.165, -0.6], rot: [0.03, 0.14, 0], scale: 1 };
  return g;
}
function buildShotgun() {
  const g = new THREE.Group();
  g.add(part(0.17, 0.05, 0.04, M.steel, 0, 0.03, 0.02, 0.006));
  g.add(cyl(0.012, 0.45, M.steel, 0, 0.045, -0.29));
  g.add(cyl(0.01, 0.36, M.steel, 0, 0.018, -0.25));
  g.add(bore(0.0095, 0, 0.045, -0.5152));
  const pump = cyl(0.019, 0.13, M.wood, 0, 0.022, -0.22, 20); g.add(pump);
  for (let i = 0; i < 6; i++) g.add(cyl(0.0195, 0.004, M.poly, 0, 0.022, -0.17 - i * 0.02, 20));
  g.add(placeAt(new THREE.Mesh(new THREE.SphereGeometry(0.0035, 10, 8), M.steelLight), 0, 0.06, -0.505));
  const stock = profile([[0.0, 0.03], [0.0, -0.025], [-0.1, -0.06], [-0.2, -0.065], [-0.2, 0.03]], 0.036, M.wood); stock.position.set(0, 0.03, 0.1); g.add(stock);
  g.add(placeAt(grip(0.04, 0.06, 0.032, 0.5, M.wood, 0, 0, 0), 0, 0.008, 0.08));
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0033, 8, 24, Math.PI), M.steel); guard.rotation.set(0, Math.PI / 2, Math.PI); guard.position.set(0, 0.006, 0.045); g.add(guard);
  g.userData = { muzzle: new THREE.Vector3(0, 0.045, -0.52), pos: [0.15, -0.16, -0.58], rot: [0.03, 0.14, 0], scale: 1, pump };
  return g;
}
const BUILDERS = { pistol: buildPistol, smg: buildSMG, rifle: buildRifle, sniper: buildSniper, shotgun: buildShotgun };

const gunRig = new THREE.Group(); gunScene.add(gunRig);
let gunModel = null;
const muzzleFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
muzzleFlash.scale.set(0.09, 0.09, 1);
function setGun(key) {
  if (gunModel) { gunRig.remove(gunModel); gunModel.traverse((o) => o.geometry && o.geometry.dispose()); }
  gunModel = BUILDERS[key](); gunRig.add(gunModel);
  gunModel.add(muzzleFlash); muzzleFlash.position.copy(gunModel.userData.muzzle).add(new THREE.Vector3(0, 0, -0.03));
  muzzleFlash.scale.setScalar(key === 'smg' ? 0.08 : key === 'shotgun' || key === 'sniper' ? 0.15 : 0.1);
}

/* =========================================================
   WEAPON STATE (shared by solo + duel)
   ========================================================= */
const W = {
  key: 'pistol', def: WEAPONS.pistol, ammo: 12, reloading: false, reloadEnd: 0, reloadStart: 0, lastShot: 0, triggerHeld: false,
  recoil: 0, sway: 0, abReadyAt: 0, abActiveUntil: 0, scoped: false, stunArmed: false, stunnedUntil: 0,
};
function equip(key) {
  W.key = key; W.def = WEAPONS[key]; W.ammo = W.def.mag; W.reloading = false; W.recoil = 0; W.abReadyAt = 0; W.abActiveUntil = 0;
  W.scoped = false; W.stunArmed = false; W.stunnedUntil = 0; setScope(false); setGun(key); updateAmmo(); updateAbilityUI();
}
function updateAmmo() {
  $('ammo').innerHTML = W.reloading ? '<small>تعبئة…</small>' : `${W.ammo}<small> / ${W.def.mag}</small>`;
}
function startReload() {
  if (W.reloading || W.ammo === W.def.mag) return;
  W.reloading = true; W.reloadStart = now(); W.reloadEnd = W.reloadStart + W.def.reload; sfx.reload(); updateAmmo();
}
function fireRate() { return W.def.ab.id === 'rush' && now() < W.abActiveUntil ? W.def.rate / 2 : W.def.rate; }
function tryFire() {
  const t = now();
  if (mode.kind === 'duel' && !duel.canShoot()) return false;
  if (t < W.stunnedUntil) { toast('مشلول! ما تقدر تطلق'); return false; }
  if (W.reloading || t - W.lastShot < fireRate()) return false;
  if (W.ammo <= 0) { sfx.dry(); startReload(); W.lastShot = t; return false; }
  W.ammo--; W.lastShot = t; W.recoil = Math.min(1.6, W.recoil + W.def.kick * (W.scoped ? 0.5 : 1));
  sfx.shot(W.key); muzzleFlash.material.opacity = 1; muzzleFlash.material.rotation = Math.random() * 6; gFlash.intensity = 6;
  gFlash.position.copy(gunModel.userData.muzzle).applyMatrix4(gunModel.matrixWorld);
  if (gunModel.userData.pump) setTimeout(() => (gunModel && (gunModel.userData.pumpT = now())), 160);
  updateAmmo();
  if (W.ammo === 0) setTimeout(startReload, 260);
  mode.onShot();
  return true;
}

// ability
function setScope(on) {
  W.scoped = on; $('scope').classList.toggle('on', on);
  video.style.transform = on ? 'scale(2.5)' : '';
  cam3.zoom = on ? 2.5 : 1; cam3.updateProjectionMatrix();
  gunRig.visible = !on;
}
function useAbility() {
  const ab = W.def.ab, t = now();
  if (ab.id === 'scope') { setScope(!W.scoped); sfx.ui(); return; }
  if (t < W.abReadyAt) return;
  if (mode.kind === 'duel' && !duel.canShoot()) return;
  W.abReadyAt = t + ab.cd; sfx.ability();
  if (ab.dur) W.abActiveUntil = t + ab.dur;
  if (ab.id === 'stun') { W.stunArmed = true; toast('الصاعقة جاهزة — صب خصمك'); }
  if (ab.id === 'heal') toast('+٣٠ صحة');
  if (ab.id === 'shield') toast('الدرع شغّال');
  if (ab.id === 'rush') toast('اندفاع!');
  mode.onAbility(ab.id);
}
function updateAbilityUI() {
  const ab = W.def.ab, t = now(), b = $('ability');
  $('abIcon').textContent = ab.icon; $('abLab').textContent = ab.ar;
  const ring = $('abRing');
  if (ab.cd === 0) { ring.style.strokeDashoffset = W.scoped ? 0 : 103.7; b.classList.toggle('ready', !W.scoped); b.classList.toggle('active', W.scoped); return; }
  const left = Math.max(0, W.abReadyAt - t);
  ring.style.strokeDashoffset = (103.7 * (left / ab.cd)).toFixed(1);
  b.classList.toggle('ready', left === 0 && !W.stunArmed);
  b.classList.toggle('active', t < W.abActiveUntil || W.stunArmed);
}

// controls
function bindHold(el, down, up) {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); down(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => el.addEventListener(n, (e) => { e.preventDefault(); up(); }));
}
const pressFire = () => { sfx.init(); W.triggerHeld = true; tryFire(); };
const releaseFire = () => { W.triggerHeld = false; };
bindHold($('fire'), pressFire, releaseFire);
bindHold($('fire2'), pressFire, releaseFire);
bindHold($('reload'), () => startReload(), () => {});
bindHold($('ability'), () => useAbility(), () => {});
// styled yes/no dialog (replaces the browser's confirm)
function ask(q, d, yesLabel = 'اطلع') {
  return new Promise((res) => {
    $('askQ').textContent = q; $('askD').textContent = d; $('askYes').textContent = yesLabel; $('ask').classList.add('on');
    W.triggerHeld = false;
    const done = (v) => { $('ask').classList.remove('on'); $('askYes').onclick = $('askNo').onclick = null; res(v); };
    $('askYes').onclick = () => done(true); $('askNo').onclick = () => done(false);
  });
}
$('quit').addEventListener('click', () => mode.quit());
window.addEventListener('keydown', (e) => {
  if (!document.body.classList.contains('playing')) return;
  if (e.code === 'Space' && !e.repeat) pressFire();
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyE') useAbility();
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space') releaseFire(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

/* =========================================================
   HUD canvas (crosshair, target brackets, hit markers, arrows)
   ========================================================= */
const hud = $('hud'), hx = hud.getContext('2d');
let VW = innerWidth, VH = innerHeight, DPR = Math.min(devicePixelRatio, 2);
function resize() {
  const PW = innerWidth, PH = innerHeight, st = document.getElementById('stage');
  if (PH > PW) { // page is portrait → keep the game landscape by rotating the stage
    if (!LAND.rotated) { const sa = sysAngle(); if (sa === 90 || sa === -90 || sa === 270) LAND.a = sa === 270 ? -90 : sa; }
    LAND.rotated = true; VW = PH; VH = PW;
    st.style.width = VW + 'px'; st.style.height = VH + 'px';
    st.style.transform = LAND.a === 90 ? `translate(${PW}px,0) rotate(90deg)` : `translate(0,${PH}px) rotate(-90deg)`;
  } else {
    const sa = sysAngle(); if (sa === 90 || sa === -90 || sa === 270) LAND.a = sa === 270 ? -90 : sa;
    LAND.rotated = false; VW = PW; VH = PH; st.style.width = '100%'; st.style.height = '100%'; st.style.transform = '';
  }
  document.body.classList.toggle('compact', VH <= 520);
  DPR = Math.min(devicePixelRatio, 2);
  renderer.setSize(VW, VH, false); hud.width = VW * DPR; hud.height = VH * DPR;
  cam3.aspect = VW / VH; gunCam.aspect = VW / VH;
  // narrow the vertical fov in landscape to match a phone's main camera
  cam3.fov = VW > VH ? 44 : 66; cam3.updateProjectionMatrix(); gunCam.updateProjectionMatrix();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200)); resize();
let hitMarker = { t: 0, head: false, kill: false };
function drawCrosshair(target) {
  const cx = VW / 2, cy = VH / 2, k = W.key;
  hx.save(); hx.translate(cx, cy);
  const col = target ? '#ff4a3d' : 'rgba(255,255,255,.92)';
  hx.strokeStyle = col; hx.fillStyle = col; hx.lineWidth = 2; hx.shadowColor = 'rgba(0,0,0,.6)'; hx.shadowBlur = 4;
  const spread = 6 + W.recoil * 10;
  if (W.scoped) {
    hx.lineWidth = 1.4; hx.beginPath(); hx.moveTo(-VH * 0.3, 0); hx.lineTo(-8, 0); hx.moveTo(8, 0); hx.lineTo(VH * 0.3, 0); hx.moveTo(0, -VH * 0.3); hx.lineTo(0, -8); hx.moveTo(0, 8); hx.lineTo(0, VH * 0.3); hx.stroke();
    hx.beginPath(); hx.arc(0, 0, 2, 0, 7); hx.fill();
  } else if (k === 'shotgun') {
    hx.beginPath(); hx.arc(0, 0, 26 + W.recoil * 8, 0, Math.PI * 2); hx.stroke(); hx.beginPath(); hx.arc(0, 0, 2, 0, 7); hx.fill();
  } else if (k === 'sniper') {
    hx.beginPath(); hx.arc(0, 0, 3, 0, 7); hx.fill();
  } else {
    const L = k === 'pistol' ? 8 : 10;
    hx.beginPath();
    hx.moveTo(-spread - L, 0); hx.lineTo(-spread, 0); hx.moveTo(spread, 0); hx.lineTo(spread + L, 0);
    hx.moveTo(0, -spread - L); hx.lineTo(0, -spread); hx.moveTo(0, spread); hx.lineTo(0, spread + L); hx.stroke();
    hx.beginPath(); hx.arc(0, 0, 1.6, 0, 7); hx.fill();
  }
  const ht = now() - hitMarker.t;
  if (ht < 260) {
    const a = 1 - ht / 260, s = 9 + (1 - a) * 6;
    hx.globalAlpha = a; hx.strokeStyle = hitMarker.kill ? '#ff4a3d' : hitMarker.head ? '#ffb547' : '#fff'; hx.lineWidth = 2.6;
    hx.beginPath(); hx.moveTo(-s - 8, -s - 8); hx.lineTo(-s, -s); hx.moveTo(s + 8, -s - 8); hx.lineTo(s, -s); hx.moveTo(-s - 8, s + 8); hx.lineTo(-s, s); hx.moveTo(s + 8, s + 8); hx.lineTo(s, s); hx.stroke();
  }
  hx.restore();
}
function drawBracket(x, y, w, h, label, hot) {
  const c = Math.min(w, h) * 0.18;
  hx.save(); hx.strokeStyle = hot ? '#ff4a3d' : 'rgba(255,255,255,.75)'; hx.lineWidth = 2.2; hx.shadowColor = 'rgba(0,0,0,.5)'; hx.shadowBlur = 4;
  hx.beginPath();
  hx.moveTo(x, y + c); hx.lineTo(x, y); hx.lineTo(x + c, y);
  hx.moveTo(x + w - c, y); hx.lineTo(x + w, y); hx.lineTo(x + w, y + c);
  hx.moveTo(x, y + h - c); hx.lineTo(x, y + h); hx.lineTo(x + c, y + h);
  hx.moveTo(x + w - c, y + h); hx.lineTo(x + w, y + h); hx.lineTo(x + w, y + h - c); hx.stroke();
  if (label) {
    hx.font = '800 15px Tajawal, system-ui'; hx.textAlign = 'center'; hx.direction = 'rtl';
    const tw = hx.measureText(label).width + 20, ly = Math.max(22, y - 14);
    hx.shadowBlur = 0; hx.fillStyle = hot ? 'rgba(255,74,61,.9)' : 'rgba(10,12,15,.7)';
    hx.beginPath(); hx.roundRect(x + w / 2 - tw / 2, ly - 15, tw, 24, 8); hx.fill();
    hx.fillStyle = '#fff'; hx.fillText(label, x + w / 2, ly + 2);
  }
  hx.restore();
}
function drawEdgeArrow(dx, dy) { // direction in screen space (x right, y down), normalised
  const m = 46, cx = VW / 2, cy = VH / 2;
  const s = Math.min((cx - m) / Math.abs(dx || 1e-6), (cy - m) / Math.abs(dy || 1e-6));
  const x = cx + dx * s, y = cy + dy * s, a = Math.atan2(dy, dx);
  hx.save(); hx.translate(x, y); hx.rotate(a); hx.fillStyle = 'rgba(255,74,61,.95)'; hx.shadowColor = 'rgba(0,0,0,.6)'; hx.shadowBlur = 6;
  hx.beginPath(); hx.moveTo(14, 0); hx.lineTo(-8, -10); hx.lineTo(-3, 0); hx.lineTo(-8, 10); hx.closePath(); hx.fill(); hx.restore();
}

/* =========================================================
   VIDEO light estimate — tints the weapon to the room
   ========================================================= */
const lumC = document.createElement('canvas'); lumC.width = lumC.height = 12; const lumX = lumC.getContext('2d', { willReadFrequently: true });
let roomLight = { l: 0.5, r: 1, g: 1, b: 1 }, lumAt = 0;
function sampleLight() {
  if (now() - lumAt < 600 || !video.videoWidth) return; lumAt = now();
  try {
    lumX.drawImage(video, 0, 0, 12, 12); const d = lumX.getImageData(0, 0, 12, 12).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4; r /= n * 255; g /= n * 255; b /= n * 255; const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const m = Math.max(r, g, b, 0.01);
    roomLight = { l, r: 0.75 + 0.25 * r / m, g: 0.75 + 0.25 * g / m, b: 0.75 + 0.25 * b / m };
  } catch {}
}

/* =========================================================
   MAIN LOOP
   ========================================================= */
let last = now();
const mode = { kind: 'none', onShot() {}, onAbility() {}, quit() {}, frame() {} };
function loop() {
  requestAnimationFrame(loop);
  const t = now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (!document.body.classList.contains('playing')) return;

  if (W.reloading && t >= W.reloadEnd) { W.reloading = false; W.ammo = W.def.mag; sfx.reloadEnd(); updateAmmo(); }
  if (W.triggerHeld && W.def.auto) tryFire();
  W.recoil = Math.max(0, W.recoil - dt * (W.def.auto ? 6 : 4.2));
  updateAbilityUI();

  // camera orientation
  if (motion.ok) deviceQuat(cam3.quaternion);
  else cam3.quaternion.setFromEuler(new THREE.Euler(-motion.dragPitch, -motion.dragYaw, 0, 'YXZ'));

  // weapon pose: sway, recoil, reload dip
  sampleLight();
  const L = clamp(0.35 + roomLight.l * 1.5, 0.45, 1.6);
  gHemi.intensity = 1.1 * L; gKey.intensity = 2.0 * L; gKey.color.setRGB(roomLight.r, roomLight.g, roomLight.b); gRim.intensity = 1.2 * L;
  if (gunModel) {
    const u = gunModel.userData, p = u.pos;
    W.sway += dt;
    let rd = 0;
    let jolt = 0;
    if (W.reloading) {
      // snappy: drop fast, hold low while the reload timer runs, a quick mag-slap, then snap back up
      const e = t - W.reloadStart, r = W.reloadEnd - t, ease = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
      rd = Math.min(ease(e / 150), ease(r / 170));
      const slap = (t - (W.reloadStart + W.def.reload * 0.62)) / 110;
      if (slap > 0 && slap < 1) jolt = Math.sin(slap * Math.PI);
    }
    const rc = W.recoil;
    gunRig.position.set(p[0] + Math.sin(W.sway * 1.3) * 0.002, p[1] + Math.sin(W.sway * 2.1) * 0.0018 - rd * 0.06 + jolt * 0.012, p[2] + rc * 0.02 + rd * 0.03);
    gunRig.rotation.set(u.rot[0] + rc * 0.09 + rd * 0.55 - jolt * 0.12, u.rot[1] + rd * 0.25, rd * 0.5 + jolt * 0.06);
    if (u.pump && u.pumpT) { const k = (t - u.pumpT) / 380; u.pump.position.z = -0.22 + (k > 0 && k < 1 ? Math.sin(k * Math.PI) * 0.05 : 0); }
  }
  muzzleFlash.material.opacity = Math.max(0, muzzleFlash.material.opacity - dt * 22);
  gFlash.intensity = Math.max(0, gFlash.intensity - dt * 120);

  mode.frame(t, dt);

  renderer.clear();
  renderer.render(world, cam3);
  renderer.clearDepth();
  if (gunRig.visible) renderer.render(gunScene, gunCam);

  hx.setTransform(DPR, 0, 0, DPR, 0, 0); hx.clearRect(0, 0, VW, VH);
  const tgt = mode.drawHud ? mode.drawHud(t) : false;
  drawCrosshair(tgt);
}
requestAnimationFrame(loop);

/* =========================================================
   SOLO — hostile drones around you
   ========================================================= */
const droneParts = (() => {
  const body = new THREE.SphereGeometry(0.16, 24, 16); body.scale(1, 0.42, 1);
  const arm = new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8); arm.rotateZ(Math.PI / 2);
  const motor = new THREE.CylinderGeometry(0.026, 0.026, 0.04, 12);
  const rotor = new THREE.CircleGeometry(0.11, 24); rotor.rotateX(-Math.PI / 2);
  const eye = new THREE.SphereGeometry(0.035, 16, 12);
  return { body, arm, motor, rotor, eye,
    mBody: new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: 0.75, roughness: 0.35 }),
    mArm: new THREE.MeshStandardMaterial({ color: 0x111214, metalness: 0.4, roughness: 0.6 }),
    mRotor: new THREE.MeshBasicMaterial({ color: 0x9aa0a8, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
    mEye: new THREE.MeshBasicMaterial({ color: 0xff2a1a }) };
})();
function makeDrone() {
  const g = new THREE.Group(), P = droneParts;
  g.add(new THREE.Mesh(P.body, P.mBody));
  const rotors = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, x = Math.cos(a) * 0.2, z = Math.sin(a) * 0.2;
    const arm = new THREE.Mesh(P.arm, P.mArm); arm.rotation.y = -a; arm.position.set(x / 2, 0.01, z / 2); g.add(arm);
    const mo = new THREE.Mesh(P.motor, P.mArm); mo.position.set(x, 0.03, z); g.add(mo);
    const r = new THREE.Mesh(P.rotor, P.mRotor); r.position.set(x, 0.055, z); g.add(r); rotors.push(r);
  }
  const eye = new THREE.Mesh(P.eye, P.mEye); eye.position.set(0, -0.01, 0.15); g.add(eye);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff3020, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
  glow.scale.setScalar(0.22); glow.position.copy(eye.position); g.add(glow);
  g.userData = { rotors, glow };
  return g;
}
const solo = {
  drones: [], fx: [], hp: 100, score: 0, wave: 0, toSpawn: 0, spawnAt: 0, over: false, kills: 0, shieldUntil: 0,
  start() {
    this.drones.forEach((d) => world.remove(d.obj)); this.drones = []; this.fx.forEach((f) => world.remove(f.obj)); this.fx = [];
    this.hp = 100; this.score = 0; this.wave = 0; this.kills = 0; this.over = false; this.nextWave();
    $('hpEn').style.visibility = 'hidden'; $('meName').textContent = 'صحتك'; this.updateHp();
  },
  nextWave() {
    this.wave++; this.toSpawn = 2 + this.wave; this.spawnAt = now() + 1800;
    banner(`الموجة ${toAr(this.wave)}<small>${toAr(this.toSpawn)} درونات</small>`, 1700); sfx.beep(true);
  },
  updateHp() {
    $('meHp').textContent = Math.max(0, Math.round(this.hp)); $('meBar').style.width = Math.max(0, this.hp) + '%';
    $('meBar').style.background = this.hp < 30 ? 'var(--accent)' : 'var(--ok)';
    $('cTop').textContent = String(this.score).padStart(4, '0'); $('cSub').textContent = `الموجة ${toAr(this.wave)} — الإسقاط ${toAr(this.kills)}`;
  },
  spawn() {
    const obj = makeDrone();
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam3.quaternion); fwd.y = 0; fwd.normalize();
    const yaw = Math.atan2(fwd.x, -fwd.z) + rnd(-2.4, 2.4), dist = rnd(6, 9);
    obj.position.set(Math.sin(yaw) * dist, rnd(-0.4, 1.1), -Math.cos(yaw) * dist);
    world.add(obj);
    this.drones.push({ obj, hp: 30 + this.wave * 4, yaw, dist, h: obj.position.y, phase: rnd(0, 6), nextShot: now() + rnd(2500, 4200), hit: 0 });
  },
  frame(t, dt) {
    if (this.over || $('ask').classList.contains('on')) return;
    if (this.toSpawn > 0 && t > this.spawnAt) { this.spawn(); this.toSpawn--; this.spawnAt = t + rnd(700, 1500); }
    const me = new THREE.Vector3(0, 0, 0);
    for (const d of this.drones) {
      d.phase += dt;
      d.dist = Math.max(2.6, d.dist - dt * (0.5 + this.wave * 0.05));
      d.yaw += Math.sin(d.phase * 0.9) * dt * 0.38;
      const p = d.obj.position; p.set(Math.sin(d.yaw) * d.dist, d.h + Math.sin(d.phase * 2.3) * 0.14, -Math.cos(d.yaw) * d.dist);
      d.obj.lookAt(me); d.obj.rotation.z += Math.sin(d.phase * 1.3) * 0.08;
      d.obj.userData.rotors.forEach((r, i) => (r.rotation.y += dt * (40 + i)));
      const hitFlash = t - d.hit < 90; d.obj.userData.glow.material.opacity = hitFlash ? 0.2 : 0.75 + Math.sin(t * 0.012) * 0.2;
      if (t > d.nextShot) {
        d.nextShot = t + rnd(2200, 3800) - this.wave * 90;
        this.tracer(d.obj.position.clone(), true);
        const chance = clamp(0.35 + this.wave * 0.04, 0.35, 0.7);
        if (Math.random() < chance) setTimeout(() => this.hurt(6 + this.wave), 160);
      }
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i], k = (t - f.t0) / f.dur;
      if (k >= 1) { world.remove(f.obj); this.fx.splice(i, 1); continue; }
      f.update(k, dt);
    }
    if (this.toSpawn === 0 && this.drones.length === 0) this.nextWave();
  },
  hurt(n) {
    if (this.over) return;
    if (W.def.ab.id === 'shield' && now() < W.abActiveUntil) n *= 0.5;
    this.hp -= n; sfx.hurt(); flashDamage(); this.updateHp();
    if (this.hp <= 0) this.gameOver();
  },
  tracer(from, enemy) {
    const to = enemy ? new THREE.Vector3(rnd(-0.3, 0.3), rnd(-0.3, 0.1), 0).applyQuaternion(cam3.quaternion) : from.clone();
    const dir = to.clone().sub(from), len = dir.length();
    const geo = new THREE.CylinderGeometry(0.008, 0.008, len, 6); geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff3a20, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(from).add(dir.multiplyScalar(0.5)); m.lookAt(to); world.add(m); sfx.laser();
    this.fx.push({ obj: m, t0: now(), dur: 220, update: (k) => { m.material.opacity = 1 - k; } });
  },
  explode(pos) {
    const n = 40, geo = new THREE.BufferGeometry(), arr = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { arr.set([pos.x, pos.y, pos.z], i * 3); vel.push(new THREE.Vector3(rnd(-1, 1), rnd(-0.6, 1.2), rnd(-1, 1)).multiplyScalar(rnd(1, 3))); }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffa040, size: 0.06, map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    world.add(pts);
    this.fx.push({ obj: pts, t0: now(), dur: 700, update: (k, dt) => {
      for (let i = 0; i < n; i++) { vel[i].y -= dt * 3; arr[i * 3] += vel[i].x * dt; arr[i * 3 + 1] += vel[i].y * dt; arr[i * 3 + 2] += vel[i].z * dt; }
      geo.attributes.position.needsUpdate = true; pts.material.opacity = 1 - k;
    } });
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    fl.position.copy(pos); world.add(fl);
    this.fx.push({ obj: fl, t0: now(), dur: 420, update: (k) => { fl.scale.setScalar(0.4 + k * 1.4); fl.material.opacity = 1 - k; } });
    sfx.boom();
  },
  onShot() {
    // ray from screen centre
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(0, 0), cam3);
    let best = null;
    for (const d of this.drones) {
      const s = new THREE.Sphere(d.obj.position, W.key === 'shotgun' ? 0.42 : 0.26);
      if (ray.ray.intersectsSphere(s)) { const dist = d.obj.position.length(); if (!best || dist < best.dist) best = { d, dist }; }
    }
    if (!best) return;
    const d = best.d; let dmg = W.def.dmg;
    if (W.key === 'shotgun') dmg *= clamp(1.4 - best.dist / 8, 0.35, 1.15);
    if (W.key === 'sniper') dmg = 100;
    d.hp -= dmg; d.hit = now(); hitMarker = { t: now(), head: false, kill: d.hp <= 0 }; sfx.hitmark(false);
    if (d.hp <= 0) {
      this.explode(d.obj.position.clone()); world.remove(d.obj); this.drones.splice(this.drones.indexOf(d), 1);
      this.kills++; this.score += 100 + Math.round(best.dist * 10); this.updateHp();
    }
  },
  onAbility(id) { if (id === 'heal') { this.hp = Math.min(100, this.hp + 30); this.updateHp(); } },
  drawHud() {
    const v = new THREE.Vector3();
    for (const d of this.drones) {
      v.copy(d.obj.position).project(cam3);
      const behind = v.z > 1;
      if (behind || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) {
        let dx = v.x, dy = -v.y; if (behind) { dx = -dx; dy = -dy; }
        const L = Math.hypot(dx, dy) || 1; drawEdgeArrow(dx / L, dy / L);
      }
    }
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(0, 0), cam3);
    return this.drones.some((d) => ray.ray.intersectsSphere(new THREE.Sphere(d.obj.position, 0.26)));
  },
  gameOver() {
    this.over = true; sfx.lose();
    const best = Math.max(store.get('best', 0), this.score); store.set('best', best);
    banner(`انتهى التدريب<small>${toAr(this.score)} نقطة · الموجة ${toAr(this.wave)}</small>`, 0);
    setTimeout(() => { $('banner').classList.remove('on'); exitPlay(); show('sSolo'); soloNote(this.score); }, 3200);
  },
};
function soloNote(score) {
  const best = store.get('best', 0);
  document.querySelector('#sSolo .note').innerHTML = (score != null ? `نتيجتك: <b class="num">${score}</b> · ` : '') + `أفضل نتيجة: <b class="num">${best}</b><br>درونات معادية تطلع حولك من كل الجهات. لف بجسمك وصوّب عليها.`;
}
function exitPlay() {
  setPlaying(false); setScope(false); W.triggerHeld = false;
  solo.drones.forEach((d) => world.remove(d.obj)); solo.drones = []; solo.fx.forEach((f) => world.remove(f.obj)); solo.fx = [];
  mode.kind = 'none'; mode.onShot = () => {}; mode.onAbility = () => {}; mode.frame = () => {}; mode.drawHud = null; mode.quit = () => {};
}

let soloPick = store.get('soloWeapon', 'rifle');
function renderSoloPicker() { renderWeaponPicker($('soloWeapons'), soloPick, (k) => { soloPick = k; store.set('soloWeapon', k); renderSoloPicker(); }); }
$('bSolo').addEventListener('click', () => { sfx.init(); renderSoloPicker(); soloNote(); show('sSolo'); });
$('bSoloGo').addEventListener('click', async () => {
  sfx.init();
  const motionP = requestMotion();
  loading('نفتح الكاميرا…');
  const camOk = await startCamera(); await motionP; loading(null);
  if (!camOk) { toastHome('ما قدرنا نفتح الكاميرا. اسمح للمتصفح يستخدمها وجرّب مرة ثانية.'); show('sHome'); return; }
  equip(soloPick); setPlaying(true); resize();
  $('hpEn').style.visibility = 'hidden';
  Object.assign(mode, { kind: 'solo', onShot: () => solo.onShot(), onAbility: (id) => solo.onAbility(id), frame: (t, dt) => solo.frame(t, dt), drawHud: () => solo.drawHud(),
    quit: async () => { if (await ask('تبغى تطلع من التدريب؟', 'نتيجتك في هذي الجولة ما بتنحفظ.') && mode.kind === 'solo') { exitPlay(); show('sSolo'); soloNote(solo.score); } } });
  solo.start();
});
document.querySelectorAll('[data-home]').forEach((b) => b.addEventListener('click', () => show('sHome')));
function toastHome(t) { $('homeErr').textContent = t; setTimeout(() => ($('homeErr').textContent = ''), 5000); }

/* =========================================================
   PERSON DETECTION (MediaPipe, loaded on demand)
   ========================================================= */
const detector = {
  od: null, loading: null, boxes: [], lastRun: 0, lastTs: 0,
  load() {
    if (this.loading) return this.loading;
    this.loading = (async () => {
      const { FilesetResolver, ObjectDetector } = await import('./vendor/mediapipe/vision_bundle.mjs');
      const files = await FilesetResolver.forVisionTasks(new URL('./vendor/mediapipe', import.meta.url).href);
      const opts = (delegate) => ({ baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite', delegate },
        runningMode: 'VIDEO', scoreThreshold: 0.35, maxResults: 4, categoryAllowlist: ['person'] });
      try { this.od = await ObjectDetector.createFromOptions(files, opts('GPU')); }
      catch (e) { console.warn('GPU delegate failed, using CPU', e); this.od = await ObjectDetector.createFromOptions(files, opts('CPU')); }
      return true;
    })().catch((e) => { console.error('detector', e); this.loading = null; return false; });
    return this.loading;
  },
  tick(t) {
    if (SIM) { this.boxes = [{ x: VW * 0.38, y: VH * 0.12, w: VW * 0.24, h: VH * 0.8, score: 0.9 }]; return; }
    if (!this.od || !video.videoWidth || t - this.lastRun < 75) return;
    this.lastRun = t; const ts = Math.max(this.lastTs + 1, t); this.lastTs = ts;
    try {
      let src = video, vw = video.videoWidth, vh = video.videoHeight;
      if (LAND.rotated) { // turn the camera frame so people stand upright in the stage's (landscape) frame
        const c = this.rc || (this.rc = document.createElement('canvas')), k = Math.min(1, 640 / Math.max(vw, vh));
        c.width = Math.round(vh * k); c.height = Math.round(vw * k);
        const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.translate(c.width / 2, c.height / 2); g.rotate(-LAND.a * Math.PI / 180);
        g.drawImage(video, -vw * k / 2, -vh * k / 2, vw * k, vh * k); src = c; vw = c.width; vh = c.height;
      }
      const r = this.od.detectForVideo(src, ts);
      const s = Math.max(VW / vw, VH / vh), ox = (VW - vw * s) / 2, oy = (VH - vh * s) / 2;
      this.boxes = r.detections.map((d) => ({ x: d.boundingBox.originX * s + ox, y: d.boundingBox.originY * s + oy, w: d.boundingBox.width * s, h: d.boundingBox.height * s, score: d.categories[0].score }));
    } catch (e) { console.warn(e); }
  },
  // which box (if any) is under the crosshair; zoom keeps the centre fixed so no remap is needed
  aim() {
    const cx = VW / 2, cy = VH / 2; let best = null;
    for (const b of this.boxes) {
      const pad = W.key === 'shotgun' ? 0.3 : 0.04;
      const x0 = b.x - b.w * pad, x1 = b.x + b.w * (1 + pad), y0 = b.y - b.h * pad * 0.5, y1 = b.y + b.h * (1 + pad * 0.5);
      if (cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1) { if (!best || b.h > best.h) best = b; }
    }
    if (!best) return null;
    const head = cy < best.y + best.h * 0.17 && Math.abs(cx - (best.x + best.w / 2)) < best.w * 0.3;
    return { box: best, head };
  },
};

/* =========================================================
   NETWORK — MQTT on two public brokers (messages deduped)
   ========================================================= */
const BROKERS = [
  { url: 'wss://public.cloud.shiftr.io', opts: { username: 'public', password: 'public' } }, // port 443 — passes strict networks
  { url: 'wss://broker.emqx.io:8084/mqtt', opts: {} },
  { url: 'wss://broker.hivemq.com:8884/mqtt', opts: {} },
];
const net = {
  clients: [], room: null, seen: new Map(), onHost: null, onAll: null, myId: (params.get('pid') || '').replace(/\W/g, '').slice(0, 12) || store.get('pid', null) || (() => { const id = Math.random().toString(36).slice(2, 10); store.set('pid', id); return id; })(),
  connect(room) {
    this.close(); this.room = room;
    const base = `lastone-mw/v1/${room}`;
    return new Promise((resolve) => {
      let resolved = false; const done = (v) => { if (!resolved) { resolved = true; resolve(v); } };
      BROKERS.forEach(({ url, opts }) => {
        try {
          const c = window.mqtt.connect(url, { ...opts, clientId: 'lo_' + this.myId + '_' + Math.random().toString(36).slice(2, 6), keepalive: 20, reconnectPeriod: 2000, connectTimeout: 8000, clean: true });
          c.on('connect', () => { c.subscribe([base + '/h', base + '/a'], { qos: 0 }); done(true); });
          c.on('message', (topic, payload) => {
            let m; try { m = JSON.parse(payload.toString()); } catch { return; }
            if (!m || !m.id || this.seen.has(m.id)) return; this.seen.set(m.id, 1);
            if (this.seen.size > 800) { const k = this.seen.keys().next().value; this.seen.delete(k); }
            if (topic.endsWith('/h') && this.onHost) this.onHost(m); else if (topic.endsWith('/a') && this.onAll) this.onAll(m);
          });
          c.on('error', (e) => console.warn('mqtt', url, e && e.message));
          this.clients.push(c);
        } catch (e) { console.warn('mqtt init', e); }
      });
      setTimeout(() => done(this.clients.some((c) => c.connected)), 9000);
    });
  },
  lan: null, // { host: bool, peers: [{pc, dc, pid}], dc } when playing without internet
  receive(chan, m) {
    if (!m || !m.id || this.seen.has(m.id)) return; this.seen.set(m.id, 1);
    if (this.seen.size > 800) { const k = this.seen.keys().next().value; this.seen.delete(k); }
    if (chan === 'h' && this.onHost) this.onHost(m); else if (chan === 'a' && this.onAll) this.onAll(m);
  },
  send(chan, msg) {
    msg.id = Math.random().toString(36).slice(2, 12); msg.from = this.myId;
    const s = JSON.stringify(msg), topic = `lastone-mw/v1/${this.room}/${chan}`;
    this.clients.forEach((c) => c.connected && c.publish(topic, s, { qos: 0 }));
    if (this.lan) {
      const wire = JSON.stringify({ c: chan, m: msg });
      if (this.lan.host && chan === 'a') this.lan.peers.forEach((p) => { if (p.dc && p.dc.readyState === 'open') try { p.dc.send(wire); } catch {} });
      if (!this.lan.host && chan === 'h' && this.lan.dc && this.lan.dc.readyState === 'open') try { this.lan.dc.send(wire); } catch {}
    }
    // local loopback (host talking to itself / own broadcasts)
    this.seen.set(msg.id, 1);
    if (chan === 'h' && this.onHost) this.onHost(msg);
    if (chan === 'a' && this.onAll) this.onAll(msg);
  },
  close() {
    this.clients.forEach((c) => { try { c.end(true); } catch {} }); this.clients = []; this.onHost = null; this.onAll = null;
    if (this.lan) { (this.lan.peers || []).forEach((p) => { try { p.pc.close(); } catch {} }); try { this.lan.pc && this.lan.pc.close(); } catch {} this.lan = null; }
  },
  get online() { return this.clients.some((c) => c.connected); },
};

/* =========================================================
   DUEL TOURNAMENT
   host = authoritative state; every phone renders from it
   ========================================================= */
const NAMES = ['الصقر', 'الذيب', 'النمر', 'الفهد', 'العقاب', 'الشاهين', 'الأسد', 'الذيبة'];
const MATCH_MS = 120000, COUNT_MS = 4000, BETWEEN_MS = 4200;
const host = {
  on: false, s: null, lastSeen: {}, tickT: 0, phaseEnd: 0, shield: {}, stun: {},
  create(room) {
    this.on = true; this.lastSeen = {}; this.shield = {}; this.stun = {};
    this.s = { room, phase: 'lobby', players: [], bracket: [], round: 1, match: null, champion: null, ver: 0 };
    net.onHost = (m) => this.handle(m);
    clearInterval(this.tickT); this.tickT = setInterval(() => this.tick(), 400);
  },
  stop() { this.on = false; clearInterval(this.tickT); },
  player(id) { return this.s.players.find((p) => p.id === id); },
  push() { this.s.ver++; const s = { ...this.s }; if (s.match) s.match = { ...s.match, left: Math.max(0, this.phaseEnd - now()) }; net.send('a', { t: 'state', s, phaseLeft: Math.max(0, this.phaseEnd - now()) }); },
  handle(m) {
    const s = this.s; this.lastSeen[m.from] = now();
    if (m.t === 'join') {
      let p = this.player(m.from);
      if (!p) {
        if (s.phase !== 'lobby') { net.send('a', { t: 'reject', to: m.from, why: 'started' }); return; }
        if (s.players.length >= 5) { net.send('a', { t: 'reject', to: m.from, why: 'full' }); return; }
        const used = s.players.map((x) => x.name); const name = NAMES.find((n) => !used.includes(n)) || 'لاعب';
        p = { id: m.from, name, weapon: WEAPONS[m.weapon] ? m.weapon : 'pistol', out: false, conn: true, wins: 0 };
        s.players.push(p);
      }
      p.conn = true; this.push();
    } else if (m.t === 'weapon') {
      const p = this.player(m.from); if (p && s.phase === 'lobby' && WEAPONS[m.weapon]) { p.weapon = m.weapon; this.push(); }
    } else if (m.t === 'leave') {
      this.drop(m.from);
    } else if (m.t === 'start') {
      if (m.from === net.myId && s.phase === 'lobby' && s.players.length >= 2) this.startTournament();
    } else if (m.t === 'reset') {
      if (m.from === net.myId) { s.phase = 'lobby'; s.players.forEach((p) => { p.out = false; p.wins = 0; }); s.players = s.players.filter((p) => p.conn); s.match = null; s.champion = null; s.bracket = []; this.push(); }
    } else if (m.t === 'hit' && s.phase === 'match' && s.match && m.mid === s.match.id) {
      const M_ = s.match; const shooter = m.from; if (shooter !== M_.a && shooter !== M_.b) return;
      const victim = shooter === M_.a ? M_.b : M_.a; const t = now();
      let dmg = clamp(Number(m.dmg) || 0, 0, 100); if ((this.shield[victim] || 0) > t) dmg = Math.round(dmg * 0.5);
      if ((this.stun[shooter] || 0) > t) return; // stunned players can't land hits
      M_.hp[victim] = Math.max(0, M_.hp[victim] - dmg); M_.lastHit = { by: shooter, to: victim, dmg, head: !!m.head, stun: !!m.stun, n: (M_.lastHit?.n || 0) + 1 };
      if (m.stun) this.stun[victim] = t + 3000;
      if (M_.hp[victim] <= 0 || M_.sudden) this.endMatch(shooter);
      else this.push();
    } else if (m.t === 'ability' && s.phase === 'match' && s.match) {
      const M_ = s.match, me = m.from; if (me !== M_.a && me !== M_.b) return;
      if (m.kind === 'heal') { M_.hp[me] = Math.min(100, M_.hp[me] + 30); this.push(); }
      if (m.kind === 'shield') this.shield[me] = now() + 6000;
    }
  },
  drop(id) {
    const s = this.s, p = this.player(id); if (!p) return;
    if (s.phase === 'lobby') s.players = s.players.filter((x) => x.id !== id);
    else {
      p.conn = false; p.out = true;
      if (s.match && (s.match.a === id || s.match.b === id) && (s.phase === 'match' || s.phase === 'countdown')) this.endMatch(s.match.a === id ? s.match.b : s.match.a, true);
    }
    this.push();
  },
  startTournament() {
    const s = this.s; s.players.forEach((p) => { p.out = false; p.wins = 0; });
    s.round = 1; s.bracket = this.pairs(s.players.map((p) => p.id)); s.champion = null; this.nextMatch();
  },
  pairs(ids) {
    ids = ids.slice().sort(() => Math.random() - 0.5); const out = [];
    for (let i = 0; i < ids.length; i += 2) out.push(ids[i + 1] ? { a: ids[i], b: ids[i + 1], winner: null } : { a: ids[i], b: null, winner: ids[i] });
    return out;
  },
  nextMatch() {
    const s = this.s; let m = s.bracket.find((x) => !x.winner);
    // skip pairs whose players disconnected
    while (m) {
      const A = this.player(m.a), B = this.player(m.b);
      if (A && B && A.conn && B.conn) break;
      m.winner = A && A.conn ? m.a : B && B.conn ? m.b : m.a; m = s.bracket.find((x) => !x.winner);
    }
    if (!m) {
      const winners = s.bracket.map((x) => x.winner).filter((id) => this.player(id)?.conn);
      if (winners.length <= 1) { s.phase = 'champion'; s.champion = winners[0] || null; s.match = null; this.phaseEnd = 0; this.push(); return; }
      s.round++; s.bracket = this.pairs(winners); return this.nextMatch();
    }
    s.match = { id: Math.random().toString(36).slice(2, 8), a: m.a, b: m.b, hp: { [m.a]: 100, [m.b]: 100 }, sudden: false, lastHit: null };
    s.phase = 'countdown'; this.phaseEnd = now() + COUNT_MS; this.push();
  },
  endMatch(winner, forfeit) {
    const s = this.s, m = s.match; if (!m || s.phase === 'result') return;
    const loser = winner === m.a ? m.b : m.a;
    const pair = s.bracket.find((x) => !x.winner && ((x.a === m.a && x.b === m.b) || (x.a === m.b && x.b === m.a))); if (pair) pair.winner = winner;
    const L = this.player(loser); if (L) L.out = true; const Wp = this.player(winner); if (Wp) Wp.wins++;
    m.winner = winner; m.forfeit = !!forfeit; s.phase = 'result'; this.phaseEnd = now() + BETWEEN_MS; this.push();
  },
  tick() {
    if (!this.on) return; const s = this.s, t = now();
    // presence
    s.players.forEach((p) => {
      if (p.id === net.myId) return;
      const seen = this.lastSeen[p.id] || t;
      if (!this.lastSeen[p.id]) this.lastSeen[p.id] = t;
      if (t - seen > 9000 && p.conn) this.drop(p.id);
    });
    if (s.phase === 'countdown' && t >= this.phaseEnd) { s.phase = 'match'; this.phaseEnd = t + MATCH_MS; this.push(); }
    else if (s.phase === 'match' && t >= this.phaseEnd && !s.match.sudden) {
      const ha = s.match.hp[s.match.a], hb = s.match.hp[s.match.b];
      if (ha !== hb) this.endMatch(ha > hb ? s.match.a : s.match.b); else { s.match.sudden = true; this.phaseEnd = t + 60000; this.push(); }
    } else if (s.phase === 'match' && s.match.sudden && t >= this.phaseEnd) this.endMatch(Math.random() < 0.5 ? s.match.a : s.match.b);
    else if (s.phase === 'result' && t >= this.phaseEnd) this.nextMatch();
    if (t - (this._lastPush || 0) > 1500) { this._lastPush = t; this.push(); }
  },
};
const _origPush = host.push.bind(host); host.push = function () { this._lastPush = now(); _origPush(); };

const duel = {
  room: null, s: null, lastState: 0, myWeapon: store.get('duelWeapon', 'rifle'), pingT: 0, phaseEndLocal: 0, prevHp: null, lastHitN: 0, inGame: false, lastPhase: null, lastMid: null, joinTimer: 0,
  canShoot() { return this.s && this.s.phase === 'match' && this.isFighter(); },
  isFighter() { const m = this.s && this.s.match; return !!m && (m.a === net.myId || m.b === net.myId); },
  opp() { const m = this.s.match; return m.a === net.myId ? m.b : m.a; },
  name(id) { const p = this.s && this.s.players.find((x) => x.id === id); return p ? p.name : '—'; },
  async enter(room, asHost) {
    sfx.init();
    loading('نتصل بالغرفة…');
    const camP = startCamera();
    const ok = await net.connect(room);
    if (!ok) { loading(null); net.close(); toastHome('ما قدرنا نتصل. تأكد من الإنترنت وجرّب مرة ثانية.'); return; }
    this.room = room; this.s = null; this.lastState = 0;
    net.onAll = (m) => this.onMsg(m);
    if (asHost) host.create(room);
    net.send('h', { t: 'join', weapon: this.myWeapon });
    detector.load();
    const camOk = await camP;
    if (!camOk) toast('الكاميرا مقفلة — اسمح لها عشان تقدر تتبارز', 3500);
    clearInterval(this.pingT); this.pingT = setInterval(() => { net.send('h', { t: 'ping' }); this.watchdog(); }, 2000);
    clearTimeout(this.joinTimer);
    this.joinTimer = setTimeout(() => { if (!this.s) { loading(null); this.leave(); toastHome('ما لقينا غرفة بهذا الرمز.'); } }, 7000);
    history.replaceState(null, '', '?room=' + room);
  },
  enterLan(asHost) {
    sfx.init(); startCamera();
    if (asHost) { net.close(); net.lan = { host: true, peers: [] }; }
    this.room = 'LAN'; net.room = 'LAN'; this.s = null; this.lastState = now();
    net.onAll = (m) => this.onMsg(m);
    if (asHost) host.create('LAN');
    net.send('h', { t: 'join', weapon: this.myWeapon });
    detector.load();
    clearInterval(this.pingT); this.pingT = setInterval(() => { net.send('h', { t: 'ping' }); this.watchdog(); }, 2000);
    clearTimeout(this.joinTimer);
    if (!asHost) this.joinTimer = setTimeout(() => { if (!this.s) { this.leave(); toastHome('ما وصلنا رد من المضيف.'); } }, 8000);
  },
  watchdog() {
    if (host.on || !this.s) return;
    if (now() - this.lastState > 9000) { toastHome('انقطع الاتصال بصاحب الغرفة.'); this.leave(); }
  },
  leave() {
    if (this.room) net.send('h', { t: 'leave' });
    net.onAll = null; pair.stop();
    clearInterval(this.pingT); clearTimeout(this.joinTimer); host.stop();
    setTimeout(() => net.close(), 200);
    this.room = null; this.s = null; this.inGame = false; exitPlay(); show('sHome');
    history.replaceState(null, '', location.pathname);
  },
  onMsg(m) {
    if (!this.room) return;
    if (m.t === 'reject' && m.to === net.myId) {
      loading(null); toastHome(m.why === 'full' ? 'الغرفة مليانة (٥ لاعبين).' : 'البطولة بدأت في هذي الغرفة.'); this.leave(); return;
    }
    if (m.t !== 'state') return;
    if (this.s && m.s.ver < this.s.ver && m.s.phase === this.s.phase) return;
    const first = !this.s; this.s = m.s; this.lastState = now(); this.phaseEndLocal = now() + (m.phaseLeft || 0);
    if (first) { loading(null); clearTimeout(this.joinTimer); }
    if (!this.s.players.find((p) => p.id === net.myId) && this.s.phase === 'lobby') { net.send('h', { t: 'join', weapon: this.myWeapon }); }
    this.render();
  },
  render() {
    const s = this.s, phaseChanged = s.phase !== this.lastPhase || (s.match && s.match.id) !== this.lastMid;
    this.lastPhase = s.phase; this.lastMid = s.match && s.match.id;
    if (s.phase === 'lobby') { this.exitGame(); this.renderLobby(); if (!(host.on && $('sPair').classList.contains('on'))) { pair.stopScan(); show('sLobby'); } return; }
    if (s.phase === 'champion') { this.exitGame(); if (phaseChanged || !$('sWatch').classList.contains('on')) this.renderChampion(); show('sWatch'); if (phaseChanged) (s.champion === net.myId ? sfx.win() : sfx.ui()); return; }
    const fighter = this.isFighter();
    if (fighter && (s.phase === 'countdown' || s.phase === 'match' || (s.phase === 'result' && this.inGame))) {
      this.enterGame(phaseChanged);
      this.renderFight(phaseChanged);
    } else { this.exitGame(); this.renderWatch(); show('sWatch'); }
  },
  renderLobby() {
    const s = this.s; $('lobbyCode').textContent = s.room;
    const slots = [];
    for (let i = 0; i < 5; i++) {
      const p = s.players[i];
      slots.push(p ? `<div class="pl${p.id === net.myId ? ' me' : ''}"><i></i>${esc(p.name)}<span class="wpn">${WEAPONS[p.weapon].ar}</span><span class="tag">${p.id === net.myId ? 'أنت' : ''}${i === 0 ? (p.id === net.myId ? ' · ' : '') + 'المضيف' : ''}</span></div>`
        : `<div class="pl empty"><i></i>بانتظار لاعب…</div>`);
    }
    $('lobbyPlayers').innerHTML = slots.join('');
    const me = s.players.find((p) => p.id === net.myId); const sel = me ? me.weapon : this.myWeapon;
    if (this._pickSel !== sel) { this._pickSel = sel; renderWeaponPicker($('lobbyWeapons'), sel, (k) => { this.myWeapon = k; store.set('duelWeapon', k); this._pickSel = null; net.send('h', { t: 'weapon', weapon: k }); }); }
    const amHost = host.on, local = !!net.lan;
    $('lobbyCode').textContent = local ? 'بدون إنترنت' : s.room;
    $('lobbyCode').style.fontSize = local ? '34px' : '';
    document.querySelector('#sLobby .room-label').textContent = local ? 'غرفة محلية على نفس الواي فاي' : 'رمز الغرفة';
    $('bShare').style.display = local ? 'none' : '';
    $('bAddLan').style.display = local && amHost ? '' : 'none';
    $('bAddLan').disabled = s.players.length >= 5;
    $('bStart').style.display = amHost ? '' : 'none';
    $('bStart').disabled = s.players.length < 2;
    if (!pair.nT || $('lobbyNote').style.color === '') $('lobbyNote').textContent = amHost ? (s.players.length < 2 ? 'تحتاج لاعب ثاني على الأقل عشان تبدأ.' : 'كل واحد يختار سلاحه، وبعدها ابدأ البطولة.') : 'بانتظار المضيف يبدأ البطولة…';
  },
  bracketHtml() {
    const s = this.s; const rows = s.bracket.map((x) => {
      const A = esc(this.name(x.a)), B = x.b ? esc(this.name(x.b)) : null;
      const st = x.winner ? `الفايز: ${esc(this.name(x.winner))}` : (s.match && ((s.match.a === x.a && s.match.b === x.b) || (s.match.a === x.b && s.match.b === x.a)) ? 'الحين' : 'جاية');
      return `<div class="pl"><i style="background:${x.winner ? '#3a3e45' : 'var(--accent2)'}"></i>${B ? `${A} ضد ${B}` : A}<span class="tag">${B ? st : 'يتأهل مباشرة'}</span></div>`;
    }).join('');
    const out = s.players.filter((p) => p.out).map((p) => `<div class="pl out"><i></i>${esc(p.name)}</div>`).join('');
    return `<div class="list-title">الجولة ${toAr(s.round)}</div><div class="players" style="margin:0">${rows}</div>${out ? `<div class="list-title">طلعوا</div><div class="players" style="margin:0">${out}</div>` : ''}`;
  },
  renderWatch() {
    const s = this.s, m = s.match; let head = '';
    if (m) {
      const hpA = m.hp[m.a], hpB = m.hp[m.b];
      const left = Math.max(0, this.phaseEndLocal - now());
      const status = s.phase === 'countdown' ? 'تبدأ بعد لحظات…' : s.phase === 'result' ? `فاز ${esc(this.name(m.winner))}${m.forfeit ? ' (انسحاب)' : ''}` : m.sudden ? 'موت مفاجئ — أول إصابة تفوز' : `باقي ${toAr(Math.ceil(left / 1000))} ثانية`;
      head = `<div class="big-msg">مبارزة الحين</div><div class="sub-msg">${status}</div>
      <div class="vs"><div class="fighter"><div class="n">${esc(this.name(m.a))}</div><div class="bar"><b style="width:${hpA}%"></b></div></div><div class="x">ضد</div>
      <div class="fighter"><div class="n">${esc(this.name(m.b))}</div><div class="bar"><b style="width:${hpB}%;background:var(--accent)"></b></div></div></div>`;
      const me = s.players.find((p) => p.id === net.myId);
      if (me && me.out) head += `<div class="sub-msg" style="margin-bottom:14px">طلعت من البطولة — تقدر تتفرج لين النهاية</div>`;
      else if (s.bracket.some((x) => !x.winner && (x.a === net.myId || x.b === net.myId)) && !this.isFighter()) head += `<div class="sub-msg" style="color:var(--accent2);margin-bottom:14px">جهّز نفسك — دورك جاي</div>`;
    }
    $('watchBody').innerHTML = head + this.bracketHtml();
  },
  renderChampion() {
    const s = this.s, me = s.champion === net.myId;
    $('watchBody').innerHTML = `<div class="trophy">🏆</div><div class="big-msg">${me ? 'أنت آخر واحد!' : esc(this.name(s.champion)) + ' ياخذ الفكتوري'}</div>
      <div class="sub-msg">${me ? 'الفكتوري لك' : 'انتهت البطولة'}</div>
      <div class="stack" style="margin:28px auto 0">${host.on ? '<button class="btn primary" id="bAgain">بطولة جديدة <small>REMATCH</small></button>' : '<div class="sub-msg">بانتظار المضيف يبدأ بطولة جديدة…</div>'}</div>`;
    const b = $('bAgain'); if (b) b.addEventListener('click', () => net.send('h', { t: 'reset' }));
  },
  enterGame() {
    if (this.inGame) return;
    this.inGame = true; this.prevHp = null; this.lastHitN = 0; W.stunnedUntil = 0; $('toast').classList.remove('on');
    const me = this.s.players.find((p) => p.id === net.myId);
    equip(me ? me.weapon : this.myWeapon);
    startCamera(); setPlaying(true); resize(); $('hpEn').style.visibility = 'visible';
    Object.assign(mode, { kind: 'duel', onShot: () => this.onShot(), onAbility: (id) => this.onAbility(id), frame: (t) => this.frame(t), drawHud: () => this.drawHud(),
      quit: async () => { if (await ask('تبغى تنسحب؟', 'لو طلعت الحين بتخسر المبارزة وتطلع من البطولة.', 'انسحب')) this.leave(); } });
  },
  exitGame() { if (!this.inGame) return; this.inGame = false; exitPlay(); },
  renderFight(changed) {
    const s = this.s, m = s.match, me = net.myId, op = this.opp();
    $('meName').textContent = this.name(me) + ' · ' + WEAPONS[W.key].ar; $('enName').textContent = this.name(op);
    const hm = m.hp[me], ho = m.hp[op];
    $('meHp').textContent = hm; $('meBar').style.width = hm + '%'; $('meBar').style.background = hm < 30 ? 'var(--accent)' : 'var(--ok)';
    $('enHp').textContent = ho; $('enBar').style.width = ho + '%';
    if (this.prevHp != null && hm < this.prevHp) { sfx.hurt(); flashDamage(); }
    this.prevHp = hm;
    if (m.lastHit && m.lastHit.n !== this.lastHitN) {
      this.lastHitN = m.lastHit.n;
      if (m.lastHit.by === me) { hitMarker = { t: now(), head: m.lastHit.head, kill: ho <= 0 }; sfx.hitmark(m.lastHit.head); if (m.lastHit.stun) toast('شلّيت خصمك ٣ ثواني'); }
      if (m.lastHit.to === me && m.lastHit.stun) { W.stunnedUntil = now() + 3000; toast('انشلّيت ٣ ثواني!', 2600); }
    }
    if (changed) {
      if (s.phase === 'countdown') { W.ammo = W.def.mag; W.reloading = false; W.abReadyAt = 0; updateAmmo(); this.countdown(); }
      if (s.phase === 'match') { banner('قاتل!', 900); sfx.beep(true); }
      if (s.phase === 'result') {
        const win = m.winner === me; win ? sfx.win() : sfx.lose();
        banner(win ? `فزت!<small>${m.forfeit ? 'خصمك انسحب' : 'تتأهل للجولة الجاية'}</small>` : `خسرت<small>طلعت من البطولة</small>`, 0);
        setTimeout(() => { $('banner').classList.remove('on'); if (this.s && this.s.phase !== 'match' && this.s.phase !== 'countdown') { this.exitGame(); this.render(); } }, 3400);
      }
    }
  },
  countdown() {
    const end = this.phaseEndLocal; let lastN = -1;
    const step = () => {
      if (!this.s || this.s.phase !== 'countdown') return;
      const n = Math.ceil((end - now()) / 1000);
      if (n !== lastN && n > 0) { lastN = n; banner(n <= 3 ? toAr(n) : `استعد<small>${esc(this.name(this.opp()))} ضدك</small>`, 0); sfx.beep(false); }
      requestAnimationFrame(step);
    };
    step();
  },
  frame(t) {
    detector.tick(t);
    if (!this.s || !this.s.match) return;
    const left = Math.max(0, this.phaseEndLocal - t);
    $('cTop').textContent = this.s.phase === 'match' ? (this.s.match.sudden ? 'موت مفاجئ' : `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`) : '';
    $('cSub').textContent = this.s.phase === 'match' ? `الجولة ${toAr(this.s.round)}` : '';
  },
  drawHud() {
    const a = detector.aim(); const op = this.s && this.s.match ? this.name(this.opp()) : '';
    const z = W.scoped ? 2.5 : 1, cx = VW / 2, cy = VH / 2;
    for (const b of detector.boxes) {
      const x = cx + (b.x - cx) * z, y = cy + (b.y - cy) * z;
      drawBracket(x, y, b.w * z, b.h * z, detector.boxes.length === 1 || (a && a.box === b) ? op : '', a && a.box === b);
    }
    if (!detector.od && !SIM) { hx.save(); hx.font = '700 13px Tajawal'; hx.fillStyle = 'rgba(255,255,255,.8)'; hx.textAlign = 'center'; hx.fillText('جاري تجهيز التعرّف…', VW / 2, VH - 30); hx.restore(); }
    return !!a;
  },
  onShot() {
    if (!this.canShoot()) return;
    const a = detector.aim(); if (!a) return;
    let dmg = a.head ? W.def.head : W.def.dmg;
    if (W.key === 'shotgun') dmg = Math.round(dmg * clamp((a.box.h / VH) / 0.55, 0.35, 1.15));
    const stun = W.stunArmed; W.stunArmed = false;
    net.send('h', { t: 'hit', mid: this.s.match.id, dmg: Math.round(dmg), head: a.head, stun });
  },
  onAbility(id) {
    if (id === 'heal' || id === 'shield') net.send('h', { t: 'ability', kind: id });
  },
};


/* =========================================================
   PLAY WITHOUT INTERNET — phones on the same Wi-Fi talk directly
   (WebRTC data channels). The handshake is swapped by scanning
   QR codes between the screens, so no server is involved at all.
   ========================================================= */
const LANCFG = { iceServers: [] };
const QRTAG = 'LO3';
const b64 = { enc: (hex) => btoa(hex.match(/../g).map((h) => String.fromCharCode(parseInt(h, 16))).join('')), dec: (b) => Array.from(atob(b), (c) => c.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()).join(':') };
const lanErr = (code, msg) => Object.assign(new Error(msg || code), { code });
// compact handshake: only the values that differ between phones go into the QR (small code = quick, reliable scan);
// the SDP is rebuilt with the same lines Safari/Chrome generate for a data-channel-only connection
async function packDesc(desc) {
  const sdp = desc.sdp, get = (k) => ((sdp.match(new RegExp('a=' + k + ':(.+)')) || [])[1] || '').trim();
  const cands = [...sdp.matchAll(/a=candidate:(\S+) 1 udp (\d+) (\S+) (\d+) typ host/gi)].slice(0, 4).map((m) => `${m[1]},${m[2]},${m[3]},${m[4]}`);
  if (!cands.length) throw lanErr('nonet');
  const fp = get('fingerprint').split(' ')[1].replace(/:/g, '');
  const setup = { actpass: 'p', active: 'a', passive: 's' }[get('setup')] || 'p';
  return [QRTAG, desc.type === 'offer' ? 'o' : 'a', get('ice-ufrag'), get('ice-pwd'), b64.enc(fp), setup, get('mid') || '0', get('sctp-port') || '5000', cands.join('~')].join('|');
}
async function unpackDesc(str) {
  const f = str.split('|');
  if (f[0] !== QRTAG || f.length !== 9 || (f[1] !== 'o' && f[1] !== 'a')) throw lanErr('badcode');
  const [, t, ufrag, pwd, fp, setup, mid, port, cands] = f, type = t === 'o' ? 'offer' : 'answer';
  let fph; try { fph = b64.dec(fp); } catch { throw lanErr('badcode'); }
  const lines = ['v=0', `o=- ${Date.now()} 2 IN IP4 127.0.0.1`, 's=-', 't=0 0', `a=group:BUNDLE ${mid}`, 'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0'];
  cands.split('~').forEach((c) => { const [fo, pr, ad, po] = c.split(','); lines.push(`a=candidate:${fo} 1 udp ${pr} ${ad} ${po} typ host`); });
  lines.push('a=end-of-candidates', `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, `a=fingerprint:sha-256 ${fph}`,
    `a=setup:${{ p: 'actpass', a: 'active', s: 'passive' }[setup] || 'actpass'}`, `a=mid:${mid}`, `a=sctp-port:${port}`, 'a=max-message-size:262144');
  return { type, sdp: lines.join('\r\n') + '\r\n' };
}
const LAN_MSG = {
  nonet: 'جوالك مو متصل بأي شبكة. شغّل الواي فاي واتصل على نفس الشبكة اللي عليها أصحابك (حتى لو ما فيها نت).',
  badcode: 'هذا مو كود «آخر واحد». تأكد إنك تصوّر الكود اللي في شاشة اللعبة.',
  wrongstep: 'صوّرت الكود الغلط. المضيف يصوّر كود اللاعب، واللاعب يصوّر كود المضيف.',
  timeout: 'ما قدرنا نربط الجوالين. تأكدوا إنكم متصلين على نفس الواي فاي بالضبط، وجرّبوا مرة ثانية.',
};
const lanMsg = (e) => (e && LAN_MSG[e.code]) || `ما ضبط الربط. جرّبوا مرة ثانية. (${(e && (e.name || e.message)) || 'خطأ'})`;
function gathered(pc) {
  return new Promise((res) => {
    if (pc.iceGatheringState === 'complete') return res();
    const t = setTimeout(res, 3500);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
  });
}
function drawQR(text) {
  pair.lastCode = text;
  const q = qrcode(0, 'L'); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 4, c = $('qrCanvas'), px = 12, size = (n + m * 2) * px;
  c.width = c.height = size; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, size, size); g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect((k + m) * px, (r + m) * px, px, px);
}
const pair = {
  scanning: false, raf: 0, cv: null, onCancel: null, pending: null,
  view({ step, title, sub, next, onNext, mode }) {
    $('pairStep').textContent = step || ''; $('pairTitle').textContent = title || ''; $('pairSub').textContent = sub || '';
    $('pairNext').textContent = next || ''; $('pairNext').parentElement.style.display = next ? '' : 'none'; $('pairNext').onclick = onNext || null;
    $('qrCanvas').style.display = mode === 'qr' ? 'block' : 'none'; $('scanBox').style.display = mode === 'scan' ? 'block' : 'none'; $('pairSpin').style.display = mode === 'wait' ? 'block' : 'none';
    if (mode !== 'scan') this.stopScan();
    show('sPair');
  },
  async scan(onCode) {
    const ok = await startCamera(); if (!ok) { this.fail('الكاميرا مقفلة — اسمح لها عشان تصوّر الكود.'); return; }
    const v = $('scanVid'); v.srcObject = camStream; v.play().catch(() => {});
    this.scanning = true; const cv = this.cv || (this.cv = document.createElement('canvas')); const g = cv.getContext('2d', { willReadFrequently: true });
    let last = 0;
    const tick = (t) => {
      if (!this.scanning) return; this.raf = requestAnimationFrame(tick);
      if (t - last < 120 || !v.videoWidth) return; last = t;
      const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight)); cv.width = v.videoWidth * k | 0; cv.height = v.videoHeight * k | 0;
      g.drawImage(v, 0, 0, cv.width, cv.height);
      const r = window.jsQR(g.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, { inversionAttempts: 'attemptBoth' });
      if (r && r.data && r.data.startsWith(QRTAG + '|')) { this.stopScan(); if (navigator.vibrate) navigator.vibrate(40); sfx.ui(); onCode(r.data); }
    };
    this.raf = requestAnimationFrame(tick);
  },
  stopScan() { this.scanning = false; cancelAnimationFrame(this.raf); },
  stop() { this.stopScan(); if (this.pending) { try { this.pending.pc.close(); } catch {} this.pending = null; } },
  fail(msg) { this.stop(); if (host.on && net.lan) { show('sLobby'); const n = $('lobbyNote'); n.textContent = msg; n.style.color = 'var(--accent)'; clearTimeout(this.nT); this.nT = setTimeout(() => { n.style.color = ''; duel.s && duel.renderLobby(); }, 9000); } else { show('sOffline'); $('offErr').textContent = msg; clearTimeout(this.eT); this.eT = setTimeout(() => ($('offErr').textContent = ''), 9000); } },
  waitOpen(dc, ms = 20000) {
    return new Promise((res) => { if (dc.readyState === 'open') return res(true); const t = setTimeout(() => res(false), ms); dc.addEventListener('open', () => { clearTimeout(t); res(true); }, { once: true }); });
  },
};
// host: add one player (show my code → scan theirs)
async function lanAddPlayer() {
  sfx.init(); pair.stop();
  const pc = new RTCPeerConnection(LANCFG), dc = pc.createDataChannel('lastone', { ordered: true });
  const peer = { pc, dc, pid: null }; pair.pending = peer;
  pair.view({ step: 'إضافة لاعب', title: 'نجهّز الكود…', mode: 'wait' });
  try { await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); drawQR(await packDesc(pc.localDescription)); }
  catch (e) { console.warn(e); pair.fail(lanMsg(e)); return; }
  pair.view({ step: 'الخطوة ١ من ٢', title: 'خل صاحبك يصوّر هذا الكود', sub: 'من جواله: «اللعب بدون إنترنت» ← «أنضم لصاحبي». بعد ما يصوّره بيطلع له كود ثاني.', next: 'صوّرها؟ الحين صوّر كوده', mode: 'qr',
    onNext: () => {
      pair.view({ step: 'الخطوة ٢ من ٢', title: 'صوّر الكود اللي طلع في جوال صاحبك', sub: 'وجّه الكاميرا على شاشته لين يقرأ الكود.', mode: 'scan' });
      pair.scan(async (code) => {
        try { const d = await unpackDesc(code); if (d.type !== 'answer') throw lanErr('wrongstep'); await pc.setRemoteDescription(d); }
        catch (e) { console.warn(e); pair.fail(lanMsg(e)); return; }
        pair.view({ step: 'الخطوة ٢ من ٢', title: 'نربط الجوالين…', sub: 'تأكد إنكم على نفس الواي فاي.', mode: 'wait' });
        if (!(await pair.waitOpen(dc))) { pair.fail(LAN_MSG.timeout); return; }
        pair.pending = null; wirePeer(peer); show('sLobby'); toast('انضم لاعب جديد ✓');
      });
    } });
}
function wirePeer(peer) {
  net.lan.peers.push(peer);
  peer.dc.onmessage = (e) => { let w; try { w = JSON.parse(e.data); } catch { return; } if (w && w.m) { if (!peer.pid) peer.pid = w.m.from; net.receive(w.c, w.m); } };
  peer.dc.onclose = () => { net.lan && (net.lan.peers = net.lan.peers.filter((p) => p !== peer)); if (peer.pid && host.on) host.drop(peer.pid); };
}
// guest: scan the host's code → show mine → wait
function lanJoin() {
  sfx.init(); pair.stop();
  pair.view({ step: 'الخطوة ١ من ٢', title: 'صوّر الكود اللي في جوال المضيف', sub: 'المضيف يضغط «إضافة لاعب بالكود» ويطلع له كود.', mode: 'scan' });
  pair.onCancel = () => show('sOffline');
  pair.scan(async (code) => {
    let pc;
    try {
      const d = await unpackDesc(code); if (d.type !== 'offer') throw lanErr('wrongstep');
      pc = new RTCPeerConnection(LANCFG); pair.pending = { pc };
      const dcP = new Promise((res) => (pc.ondatachannel = (e) => res(e.channel)));
      await pc.setRemoteDescription(d); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
      drawQR(await packDesc(pc.localDescription));
      pair.view({ step: 'الخطوة ٢ من ٢', title: 'خل المضيف يصوّر كودك', sub: 'بعدها تدخل الغرفة على طول.', mode: 'qr' });
      const dc = await Promise.race([dcP, new Promise((r) => setTimeout(() => r(null), 60000))]);
      if (!dc || !(await pair.waitOpen(dc))) { pair.fail(LAN_MSG.timeout); return; }
      pair.pending = null;
      net.close(); net.lan = { host: false, pc, dc, peers: [] };
      dc.onmessage = (e) => { let w; try { w = JSON.parse(e.data); } catch { return; } if (w && w.m) net.receive(w.c, w.m); };
      dc.onclose = () => { if (duel.room) { toastHome('انقطع الاتصال بالمضيف.'); duel.leave(); } };
      duel.enterLan(false);
    } catch (e) { console.warn(e); pair.fail(lanMsg(e)); }
  });
}

/* =========================================================
   HOME / LOBBY buttons
   ========================================================= */
$('bOffline').addEventListener('click', () => { sfx.init(); show('sOffline'); });
$('bLanHost').addEventListener('click', () => duel.enterLan(true));
$('bLanJoin').addEventListener('click', () => lanJoin());
$('bAddLan').addEventListener('click', () => lanAddPlayer());
$('pairBack').addEventListener('click', () => { pair.stop(); if (host.on && net.lan) show('sLobby'); else show('sOffline'); });
$('bCreate').addEventListener('click', () => {
  const room = String(Math.floor(1000 + Math.random() * 9000));
  duel.enter(room, true);
});
function doJoin() {
  const code = $('codeIn').value.replace(/[^0-9٠-٩]/g, '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  if (code.length !== 4) { toastHome('اكتب رمز الغرفة (٤ أرقام).'); return; }
  duel.enter(code, false);
}
$('bJoin').addEventListener('click', doJoin);
$('codeIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });
$('bStart').addEventListener('click', () => { sfx.ui(); net.send('h', { t: 'start' }); });
$('bShare').addEventListener('click', async () => {
  const url = location.origin + location.pathname + '?room=' + duel.room;
  const text = `تعال نتبارز في «آخر واحد» — رمز الغرفة ${duel.room}`;
  try { if (navigator.share) { await navigator.share({ title: 'آخر واحد', text, url }); return; } } catch { return; }
  try { await navigator.clipboard.writeText(text + '\n' + url); $('lobbyNote').textContent = 'انسخ الرابط ✓ أرسله لأصحابك'; } catch { $('lobbyNote').textContent = url; }
});
document.querySelectorAll('[data-leave]').forEach((b) => b.addEventListener('click', () => duel.leave()));
// joining from a shared link prefills the code
const roomParam = (params.get('room') || '').replace(/\D/g, '');
if (roomParam.length === 4) $('codeIn').value = roomParam;
// keep the watch screen timers fresh
setInterval(() => { if (duel.s && $('sWatch').classList.contains('on') && duel.s.phase !== 'champion') duel.renderWatch(); }, 500);
/* =========================================================
   FULLSCREEN — real fullscreen where the browser allows it,
   otherwise (iPhone Safari) a one-time "Add to Home Screen" guide
   ========================================================= */
const isStandalone = () => (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches)) || navigator.standalone === true;
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const fsAPI = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && (document.fullscreenEnabled || document.webkitFullscreenEnabled);
function syncFs() { $('fsBtn').classList.toggle('is-fs', !!fsEl()); document.body.classList.toggle('standalone', isStandalone()); setTimeout(resize, 120); }
$('fsBtn').addEventListener('click', async (e) => {
  e.stopPropagation(); sfx.init();
  if (fsEl()) { try { await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen()); } catch {} return; }
  if (fsAPI) {
    const el = document.documentElement;
    try { await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen()); } catch { $('fsGuide').classList.add('on'); }
    try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch {}
  } else $('fsGuide').classList.add('on');
});
$('fsGuideOk').addEventListener('click', () => $('fsGuide').classList.remove('on'));
document.addEventListener('fullscreenchange', syncFs); document.addEventListener('webkitfullscreenchange', syncFs);
syncFs();
// keep the game on the phone so it opens without internet (and updates itself when online)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch((e) => console.warn('sw', e));
// expose for testing
window.__lastone = { duel, host, net, detector, W, solo, VERSION, packDesc, unpackDesc, pair };
