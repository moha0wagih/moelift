// MOEINGO — a first-person word-puzzle world. Designed by Mohammed Wagih.
import * as THREE from './vendor/three.module.min.js';
import { BANK, COLORS, TEXT, WING_ORDER, norm } from './data.js?v=2.0';
import { createEnv, WEATHER_NAMES } from './env.js?v=2.0';

export const VERSION = '2.0';
const TEST = new URLSearchParams(location.search).has('test');
const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

// ---------------------------------------------------------------- UI strings
const UI = {
  ar: {
    solve: 'حل اللغز', activate: 'شغّل', pressE: 'E', locked: 'مقفل', check: 'تحقق', hint: 'تلميح', close: 'إغلاق',
    placeholder: 'اكتب الإجابة…', wrongLen: (n) => `الإجابة من ${n} حروف`, wrong: 'مو هي، جرّب مرة ثانية',
    correct: 'صح! ✦', noMore: 'ما فيه تلميحات أكثر، الباقي عليك', revealed: (n) => `حروف مكشوفة: ${n}`,
    hintsUsed: 'تلميحات', start: 'ابدأ', cont: 'متابعة', newGame: 'لعبة جديدة', resume: 'كمّل اللعب',
    progress: 'التقدم', settings: 'الإعدادات', menu: 'القائمة الرئيسية', reset: 'مسح التقدم', resetSure: 'متأكد؟ اضغط مرة ثانية',
    sens: 'حساسية النظر', quality: 'جودة عالية', sound: 'المؤثرات الصوتية', music: 'الموسيقى', paused: 'إيقاف مؤقت',
    tutorial: 'امشِ لأي لوحة واضغط E عشان تحلها',
    tutorialTouch: 'حرّك يسار الشاشة للمشي، واسحب يمينها للنظر. قرّب من اللوحة واضغط «حل»',
    startDone: 'انفتح الباب ✦ اطلع للساحة',
    wingDone: (n) => `اكتمل جناح ${n} ✦`, allWings: 'كل الأجنحة اكتملت ✦ انفتح باب قاعة الألوان شمال الساحة',
    mixedDone: 'انفتح باب الممر اللانهائي ✦', hallOpen: 'الممر انكسر… كمّل للأمام ✦', towerReady: 'آخر لوحة انفتحت ✦',
    finalLocked: 'حل ألغاز البرج الست أولاً', doorLocked: 'الباب مقفل',
    hallSign: 'الممر ما ينتهي… إلا لو عرفت الاتجاه',
    endTitle: 'خلّصت موينقو!', endTime: 'الوقت', endHints: 'التلميحات', endSolved: 'الألغاز',
    share: 'شارك اللعبة', keep: 'كمّل استكشاف', copied: 'انسخ الرابط ✦',
    guide: 'دفتر الألوان', guideTitle: 'دفتر الألوان', guideGo: 'تمام', guideSub: 'كل لون له قاعدة ما أحد بيقولها لك. أول ما تحل لوحة بلون معيّن، تنكتب قاعدته هنا.', guideUnknown: 'لسه ما اكتشفتها…',
    report: 'تقريري', repTitle: 'تقرير أدائك', repScore: 'نسبة الأداء', repAcc: 'الدقة', repClean: 'حل نظيف',
    repRight: 'الإصابات', repWrong: 'الأخطاء', repHints: 'التلميحات', repTime: 'الوقت',
    repWrongList: 'أخطاؤك', repRightList: 'إصاباتك', repTyped: 'كتبت', repAnswer: 'الصح', repNoWrong: 'ولا غلطة، أداء كامل ✦',
    repNote: 'نسبة الأداء: كل لغز عليه 100، ينقص 20 عن كل محاولة غلط و10 عن كل تلميح.',
    repCopy: 'نسخ التقرير', repCopied: 'انتسخ التقرير ✦', repLegendHint: 'بتلميح', repLegendFirst: 'من أول محاولة',
    controls: 'WASD للمشي · الماوس للنظر · Shift للجري · E للحل · G دفتر الألوان · Esc للقائمة',
    area: (n) => n, of: 'من',
  },
  en: {
    solve: 'Solve', activate: 'Activate', pressE: 'E', locked: 'Locked', check: 'Check', hint: 'Hint', close: 'Close',
    placeholder: 'Type the answer…', wrongLen: (n) => `The answer has ${n} letters`, wrong: 'Not quite, try again',
    correct: 'Correct! ✦', noMore: 'No more hints, the rest is yours', revealed: (n) => `Letters revealed: ${n}`,
    hintsUsed: 'Hints', start: 'Start', cont: 'Continue', newGame: 'New game', resume: 'Resume',
    progress: 'Progress', settings: 'Settings', menu: 'Main menu', reset: 'Reset progress', resetSure: 'Sure? Press again',
    sens: 'Look sensitivity', quality: 'High quality', sound: 'Sound effects', music: 'Music', paused: 'Paused',
    tutorial: 'Walk up to any panel and press E to solve it',
    tutorialTouch: 'Left side to walk, drag right side to look. Get close to a panel and tap “Solve”',
    startDone: 'The door is open ✦ head to the plaza',
    wingDone: (n) => `${n} wing complete ✦`, allWings: 'All wings complete ✦ the Hall of Colours is open, north of the plaza',
    mixedDone: 'The Endless Hall is open ✦', hallOpen: 'The loop is broken… keep going forward ✦', towerReady: 'The last panel is awake ✦',
    finalLocked: 'Solve the six tower puzzles first', doorLocked: 'The door is locked',
    hallSign: 'This hall never ends… unless you know the way',
    endTitle: 'You finished Moeingo!', endTime: 'Time', endHints: 'Hints', endSolved: 'Puzzles',
    share: 'Share the game', keep: 'Keep exploring', copied: 'Link copied ✦',
    guide: 'Colour notebook', guideTitle: 'Colour notebook', guideGo: 'OK', guideSub: 'Every colour has a rule nobody will tell you. Solve a panel with a colour and its rule gets written here.', guideUnknown: 'Not discovered yet…',
    report: 'My report', repTitle: 'Your performance report', repScore: 'Performance', repAcc: 'Accuracy', repClean: 'Clean solves',
    repRight: 'Correct', repWrong: 'Mistakes', repHints: 'Hints', repTime: 'Time',
    repWrongList: 'Your mistakes', repRightList: 'Your correct answers', repTyped: 'You typed', repAnswer: 'Answer', repNoWrong: 'Not a single mistake ✦',
    repNote: 'Performance: each puzzle is worth 100, minus 20 per wrong attempt and 10 per hint.',
    repCopy: 'Copy report', repCopied: 'Report copied ✦', repLegendHint: 'with hint', repLegendFirst: 'first try',
    controls: 'WASD to walk · Mouse to look · Shift to run · E to solve · G colour notebook · Esc for menu',
    area: (n) => n, of: 'of',
  },
};

// ---------------------------------------------------------------- state
const settings = Object.assign({ sens: 1, quality: !matchMedia('(pointer: coarse)').matches, sound: true, music: true }, store.get('moeingo.settings', {}));
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
let lang = 'ar', T = UI.ar, save = null;
let mode = 'title'; // title | play | puzzle | pause | end
const keys = {};
const player = { x: 0, z: 3, yaw: 0, pitch: 0, bob: 0 };
let prevPos = { x: 0, z: 3 };

// ---------------------------------------------------------------- renderer
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const FOG = new THREE.Color('#efe4d6');
scene.fog = new THREE.FogExp2(FOG, 0.012);
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 1200);
camera.rotation.order = 'YXZ';

function applyQuality() {
  renderer.setPixelRatio(settings.quality ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 1.25));
  renderer.shadowMap.enabled = settings.quality;
  sun.castShadow = settings.quality;
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  resize();
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 82 : 72;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// sky + light
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color('#b4cfe6') }, mid: { value: new THREE.Color('#e6ecef') }, bot: { value: FOG } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=vP.y; vec3 c = h>0.0 ? mix(mid, top, smoothstep(0.0,0.6,h)) : bot; c = mix(bot, c, smoothstep(-0.05,0.12,h)); gl_FragColor=vec4(c,1.0); }',
}));
sky.renderOrder = -1;
scene.add(sky);
const hemi = new THREE.HemisphereLight('#e4eefa', '#dccbb2', 1.65);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0db', 2.0);
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const env = createEnv({ scene, camera, sun, hemi, sky, renderer, fog: scene.fog });
{ const q = new URLSearchParams(location.search); if (q.has('tod')) env.st.t = +q.get('tod'); if (q.has('wx')) env.setWeather(q.get('wx'), true); }

// ---------------------------------------------------------------- materials & geometry helpers
const mats = {};
function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  return mats[k] || (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0 }, opts)));
}
const tint = (hex, amt) => '#' + new THREE.Color('#f1ede6').lerp(new THREE.Color(hex), amt).getHexString();
const WALL = '#efebe4';
const T_W = 0.3;
const colliders = [];
const wallBatches = {}; // color -> [BufferGeometry]

function wall(x1, z1, x2, z2, h = 4.5, color = WALL) {
  const horiz = Math.abs(z1 - z2) < 1e-6;
  const len = horiz ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
  if (len < 0.01) return;
  const sx = horiz ? len + T_W : T_W, sz = horiz ? T_W : len + T_W;
  const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  const g = new THREE.BoxGeometry(sx, h, sz).toNonIndexed();
  g.translate(cx, h / 2, cz);
  (wallBatches[color] ||= []).push(g);
  // top cap trim, slightly wider, reads as a premium edge
  const cap = new THREE.BoxGeometry(sx + 0.06, 0.08, sz + 0.06).toNonIndexed();
  cap.translate(cx, h + 0.04, cz);
  (wallBatches['#ffffff'] ||= []).push(cap);
  const c = { minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2, on: true };
  colliders.push(c);
  return c;
}
function lintel(x1, z1, x2, z2, y0, y1, color = WALL) {
  const horiz = Math.abs(z1 - z2) < 1e-6, len = horiz ? Math.abs(x2 - x1) : Math.abs(z2 - z1), h = y1 - y0;
  const g = new THREE.BoxGeometry(horiz ? len : T_W, h, horiz ? T_W : len).toNonIndexed();
  g.translate((x1 + x2) / 2, y0 + h / 2, (z1 + z2) / 2);
  (wallBatches[color] ||= []).push(g);
}
function flushWalls() {
  for (const [color, list] of Object.entries(wallBatches)) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let o = 0;
    for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; g.dispose(); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const y = pos[i * 3 + 1], k = 0.8 + 0.2 * Math.min(1, y / 2.6); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(geo, mat(color, { roughness: color === '#ffffff' ? 0.5 : 0.92, vertexColors: true }));
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
}

function tileTexture(base, line, size = 512, tiles = 4) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, size, size);
  const s = size / tiles;
  for (let i = 0; i < tiles; i++) for (let j = 0; j < tiles; j++) {
    const v = (Math.sin(i * 12.9 + j * 78.2) * 43758.5) % 1;
    x.fillStyle = `rgba(0,0,0,${0.012 + Math.abs(v) * 0.02})`;
    x.fillRect(i * s, j * s, s, s);
  }
  x.strokeStyle = line; x.lineWidth = 2;
  for (let i = 0; i <= tiles; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, size); x.stroke(); x.beginPath(); x.moveTo(0, i * s); x.lineTo(size, i * s); x.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const floorTex = {};
function floor(x1, z1, x2, z2, color = '#e4ddd1', y = 0) {
  const w = Math.abs(x2 - x1), d = Math.abs(z2 - z1);
  const key = color;
  const base = floorTex[key] || (floorTex[key] = tileTexture(color, 'rgba(90,70,50,0.10)'));
  const t = base.clone(); t.needsUpdate = true; t.repeat.set(w / 8, d / 8);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  m.receiveShadow = true;
  scene.add(m);
}

// local frame (u forward, v side) → world; all axis aligned
function frame(o, u, v) {
  const P = (a, b) => ({ x: o.x + a * u.x + b * v.x, z: o.z + a * u.z + b * v.z });
  return {
    o, u, v, P,
    wall(a1, b1, a2, b2, h, c) { const p = P(a1, b1), q = P(a2, b2); return wall(p.x, p.z, q.x, q.z, h, c); },
    floor(a1, b1, a2, b2, c) { const p = P(a1, b1), q = P(a2, b2); floor(Math.min(p.x, q.x), Math.min(p.z, q.z), Math.max(p.x, q.x), Math.max(p.z, q.z), c); },
    local(x, z) { const dx = x - o.x, dz = z - o.z; return { a: dx * u.x + dz * u.z, b: dx * v.x + dz * v.z }; },
    dir(a, b) { return { x: a * u.x + b * v.x, z: a * u.z + b * v.z }; },
  };
}
const yawOf = (d) => Math.atan2(-d.x, -d.z);

// ---------------------------------------------------------------- panels
const panels = [];
const panelMeshes = [];
let fontsReady = false;

function roundRect(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function fitFont(x, text, weight, max, width) {
  let s = max; x.font = `${weight} ${s}px Tajawal, sans-serif`;
  while (x.measureText(text).width > width && s > 18) { s -= 2; x.font = `${weight} ${s}px Tajawal, sans-serif`; }
  return s;
}
function letters(answer) { return Array.from(answer.replace(/\s+/g, '')); }

function drawEye(x, cx, cy, r) {
  x.save(); x.lineWidth = r * 0.16; x.strokeStyle = '#23262b'; x.fillStyle = '#23262b';
  x.beginPath(); x.moveTo(cx - r * 1.6, cy); x.quadraticCurveTo(cx, cy - r * 1.35, cx + r * 1.6, cy); x.quadraticCurveTo(cx, cy + r * 1.35, cx - r * 1.6, cy); x.closePath(); x.stroke();
  x.beginPath(); x.arc(cx, cy, r * 0.55, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#fbfaf6'; x.beginPath(); x.arc(cx + r * 0.18, cy - r * 0.18, r * 0.16, 0, Math.PI * 2); x.fill(); x.restore();
}
const EYE_SVG = '<svg viewBox="0 0 64 40" width="64" height="40" fill="none" stroke="currentColor" stroke-width="4"><path d="M4 20 Q32 -6 60 20 Q32 46 4 20Z"/><circle cx="32" cy="20" r="8" fill="currentColor"/></svg>';

class Panel {
  constructor(id, puzzle, pos, normal, scale = 1) {
    this.id = id; this.p = puzzle; this.locked = false;
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 512;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const s = 1.8 * scale;
    const back = new THREE.Mesh(new THREE.BoxGeometry(s + 0.12, s + 0.12, 0.08), mat('#ffffff', { roughness: 0.4 }));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.55, emissive: '#ffffff', emissiveMap: this.tex, emissiveIntensity: 0.32 }));
    face.position.z = 0.045;
    const g = new THREE.Group(); g.add(back, face);
    back.castShadow = true;
    g.position.set(pos.x + normal.x * 0.2, 1.8 + (scale - 1) * 0.6, pos.z + normal.z * 0.2);
    g.lookAt(g.position.x + normal.x, g.position.y, g.position.z + normal.z);
    scene.add(g);
    face.userData.panel = this;
    this.mesh = face; this.group = g;
    panelMeshes.push(face); panels.push(this);
  }
  get solved() { return !!save && save.solved.includes(this.id); }
  draw() {
    const x = this.cv.getContext('2d'), S = 512, solved = this.solved;
    x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, S, S);
    if (solved) { x.strokeStyle = '#e2b24a'; x.lineWidth = 18; x.strokeRect(9, 9, S - 18, S - 18); }
    const clues = this.locked ? [['white', '؟']] : this.p.clues;
    const n = clues.length, th = n === 1 ? 190 : 132, gap = 16, total = n * th + (n - 1) * gap;
    let y = 34 + (296 - total) / 2;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = TEXT[lang].dir;
    for (const [c, w] of clues) {
      const col = this.locked ? { bg: '#d9d4ca', fg: '#8a8478' } : COLORS[c];
      x.fillStyle = col.bg; roundRect(x, 30, y, S - 60, th, 26); x.fill();
      if ((c === 'white' || c === 'eye') && !this.locked) { x.strokeStyle = '#d8d1c4'; x.lineWidth = 4; roundRect(x, 30, y, S - 60, th, 26); x.stroke(); }
      x.fillStyle = col.fg;
      if (c === 'eye' && !this.locked) drawEye(x, S / 2, y + th / 2, th * 0.34);
      else { fitFont(x, w, 800, n === 1 ? 118 : 88, S - 100); x.fillText(w, S / 2, y + th / 2 + (lang === 'ar' ? 6 : 4)); }
      y += th + gap;
    }
    // answer slots
    const L = letters(this.p.answer), k = L.length;
    const sw = Math.min(70, (S - 70 - (k - 1) * 8) / k), tot = k * sw + (k - 1) * 8;
    const x0 = (S - tot) / 2, sy = 352;
    for (let i = 0; i < k; i++) {
      const idx = lang === 'ar' ? k - 1 - i : i;
      const sx = x0 + i * (sw + 8);
      x.fillStyle = solved ? '#f7e6b8' : '#eee9e0'; roundRect(x, sx, sy, sw, sw * 1.18, 10); x.fill();
      x.strokeStyle = solved ? '#e2b24a' : '#d6cfc2'; x.lineWidth = 3; roundRect(x, sx, sy, sw, sw * 1.18, 10); x.stroke();
      if (solved) { x.fillStyle = '#3b2f12'; x.font = `800 ${Math.round(sw * 0.72)}px Tajawal, sans-serif`; x.fillText(L[idx], sx + sw / 2, sy + sw * 0.62); }
    }
    this.tex.needsUpdate = true;
    this.mesh.material.emissiveIntensity = solved ? 0.5 : 0.32;
  }
}

// ---------------------------------------------------------------- doors
const doors = {};
function door(name, x1, z1, x2, z2, color = '#2a2f37', h = 4.5) {
  const horiz = Math.abs(z1 - z2) < 1e-6;
  const len = horiz ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
  const geo = new THREE.BoxGeometry(horiz ? len : 0.22, h, horiz ? 0.22 : len);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 768;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex, roughness: 0.5, metalness: 0.1, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.15 }));
  m.position.set((x1 + x2) / 2, h / 2, (z1 + z2) / 2);
  m.castShadow = true;
  scene.add(m);
  const c = { minX: m.position.x - (horiz ? len / 2 : 0.15), maxX: m.position.x + (horiz ? len / 2 : 0.15), minZ: m.position.z - (horiz ? 0.15 : len / 2), maxZ: m.position.z + (horiz ? 0.15 : len / 2), on: true };
  colliders.push(c);
  const d = doors[name] = { m, c, h, open: false, t: 0, cv, tex, color, dots: null };
  drawDoor(d);
  return d;
}
function drawDoor(d) {
  const x = d.cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 768); g.addColorStop(0, '#323843'); g.addColorStop(1, '#1f242b');
  x.fillStyle = g; x.fillRect(0, 0, 512, 768);
  x.strokeStyle = 'rgba(255,255,255,0.08)'; x.lineWidth = 6; x.strokeRect(24, 24, 464, 720);
  if (d.dots) {
    d.dots.forEach((on, i) => {
      const cx = 256 + (i - (d.dots.length - 1) / 2) * 56;
      x.fillStyle = on.on ? on.c : 'rgba(255,255,255,0.12)';
      x.beginPath(); x.arc(cx, 300, 20, 0, Math.PI * 2); x.fill();
    });
  } else {
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.beginPath(); x.arc(256, 300, 22, 0, Math.PI * 2); x.fill();
  }
  d.tex.needsUpdate = true;
}
function openDoor(name, instant = false) {
  const d = doors[name]; if (!d || d.open) return;
  d.open = true; d.c.on = false;
  if (instant) { d.t = 1; d.m.position.y = -d.h / 2 + 0.02; d.m.visible = false; } else sfx('door');
}

// ---------------------------------------------------------------- portals (impossible corridors)
const portals = [];
function zCorridor(F, openA, openC, color) {
  F.wall(0, -1.5, 8, -1.5, 4.5, color); F.wall(0, 1.5, 5, 1.5, 4.5, color);
  F.wall(8, -1.5, 8, 7.5, 4.5, color); F.wall(5, 1.5, 5, 10.5, 4.5, color);
  F.wall(5, 10.5, 13, 10.5, 4.5, color); F.wall(8, 7.5, 13, 7.5, 4.5, color);
  if (!openA) F.wall(0, -1.5, 0, 1.5, 4.5, color);
  if (!openC) F.wall(13, 7.5, 13, 10.5, 4.5, color);
  F.floor(0, -1.5, 8, 1.5, '#e2dacd'); F.floor(5, 1.5, 8, 7.5, '#e2dacd'); F.floor(5, 7.5, 13, 10.5, '#e2dacd');
  // soft wall lamps along the middle run, identical on both ends
  for (const b of [2.5, 6.5]) {
    const p = F.P(5.12, b);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.5), mat('#fff6e6', { emissive: '#ffe9c4', emissiveIntensity: 1.2 }));
    l.position.set(p.x, 3, p.z); scene.add(l);
  }
}

// ---------------------------------------------------------------- world
const areas = {}; // name -> { ids:[], label, wing? }
const wingCaps = {}, wingFloaters = {}, skyTiles = [];
let panelIndex = 0;

function addPanels(area, slots, list, scale) {
  areas[area] ||= { ids: [] };
  list.forEach((p, i) => {
    const s = slots[i];
    const id = `${area}-${i}`;
    const pn = new Panel(id, p, s.pos, s.n, (scale && scale[i]) || 1);
    pn.area = area; pn.order = panelIndex++;
    areas[area].ids.push(id);
  });
}
const N = (x, z) => ({ x, z });

function signBoard(text, x, y, z, normal, w = 5, h = 0.9, bg = null, fg = '#3a3a3a') {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w);
  const c = cv.getContext('2d');
  if (bg) { c.fillStyle = bg; roundRect(c, 0, 0, cv.width, cv.height, cv.height * 0.3); c.fill(); }
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = TEXT[lang].dir;
  fitFont(c, text, 700, cv.height * 0.56, cv.width * 0.9);
  c.fillText(text, cv.width / 2, cv.height / 2 + cv.height * 0.04);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: true }));
  m.position.set(x + normal.x * 0.17, y, z + normal.z * 0.17);
  m.lookAt(m.position.x + normal.x, y, m.position.z + normal.z);
  scene.add(m);
  return m;
}

// each wing's walls hint at its hidden theme, not its rule
const THEME = { black: '#2f3d6e', yellow: '#f0a43a', orange: '#a07b4e', red: '#e39a86', blue: '#2fa3b5', purple: '#c4875a', green: '#6fa8dc' };
const SPECIAL = { black: 'night', yellow: 'anamorph', orange: 'snow', red: 'shadow', blue: 'rain', purple: 'hidden', green: 'wind' };
const envFx = [];

function textCanvas(word, w, h, font, fill, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (opts.bg) { x.fillStyle = opts.bg; x.fillRect(0, 0, w, h); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = TEXT[lang].dir;
  x.font = font; if (opts.blur) { x.shadowColor = fill; x.shadowBlur = opts.blur; }
  if (opts.cut) x.globalCompositeOperation = 'destination-out';
  x.fillStyle = fill;
  const spaced = lang === 'ar' ? word : word.split('').join(' ');
  x.fillText(spaced, w / 2, h / 2 + h * 0.04);
  if (opts.noise) {
    x.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(${opts.noise},${Math.random() * 0.12})`; x.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function flatPlane(F, a, b, w, h, tex, y, opacity = 1) {
  const p = F.P(a, b);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity, depthWrite: false, roughness: 0.9 }));
  m.rotation.set(-Math.PI / 2, 0, yawOf(F.v));
  m.position.set(p.x, y, p.z); m.receiveShadow = true; scene.add(m); return m;
}

const wingFrames = {};
function buildWing(wing, F, list) {
  wingFrames[wing] = F;
  const tc = THEME[wing], wc = tint(tc, 0.46), fc = tint(tc, 0.32), col = COLORS[wing].bg;
  const W = (a1, b1, a2, b2) => F.wall(a1, b1, a2, b2, 4.5, wc);
  // chamber A a[13,23] b[3,15]
  W(13, 3, 13, 7.5); W(13, 10.5, 13, 15); W(13, 3, 23, 3); W(13, 15, 23, 15); W(23, 7, 23, 15);
  // chamber B a[23,35] b[-3,9], side opening into D at a[30,33]
  W(23, -3, 23, 4); W(23, -3, 35, -3); W(35, -3, 35, 5); W(35, 8, 35, 13); W(23, 9, 30, 9); W(33, 9, 35, 9);
  // chamber D (secret room) a[27,35] b[9,17]
  W(27, 9, 27, 17); W(27, 17, 35, 17); W(35, 13, 35, 17);
  // chamber C a[35,47] b[1,13]
  W(35, 1, 47, 1); W(35, 13, 47, 13); W(47, 1, 47, 13);
  F.floor(13, 3, 23, 15, fc); F.floor(23, -3, 35, 9, fc); F.floor(27, 9, 35, 17, tint(tc, 0.4)); F.floor(35, 1, 47, 13, fc);
  const dP = (name, a1, b1, a2, b2) => { const p = F.P(a1, b1), q = F.P(a2, b2); door(name, p.x, p.z, q.x, q.z); };
  dP(`${wing}-ab`, 23, 4, 23, 7); dP(`${wing}-bc`, 35, 5, 35, 8);
  const nU = N(-F.u.x, -F.u.z), nV = N(F.v.x, F.v.z), nVm = N(-F.v.x, -F.v.z);
  addPanels(wing, [
    { pos: F.P(18, 3), n: nV }, { pos: F.P(18, 15), n: nVm },
    { pos: F.P(29, -3), n: nV }, { pos: F.P(35, 0.5), n: nU },
    { pos: F.P(47, 4), n: nU }, { pos: F.P(47, 10), n: nU },
    { pos: F.P(31, 17), n: nVm },
  ], list);
  areas[wing].wing = true;
  for (const [a, b, n] of [[21.5, 3, nV], [21.5, 15, nVm], [25.5, -3, nV], [32.5, -3, nV], [41, 1, nV], [41, 13, nVm], [27, 13, N(F.u.x, F.u.z)]]) { const q = F.P(a, b); env.lamp(q.x, q.z, n.x, n.z); }
  // floating beacon above the last chamber
  const c = F.P(41, 7);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, emissive: col, emissiveIntensity: 0.05 }));
  fl.position.set(c.x, 5.8, c.z); fl.castShadow = true; scene.add(fl);
  wingFloaters[wing] = fl;
  buildSpecial(wing, F, list[6].answer);
}

function buildSpecial(wing, F, word) {
  const kind = SPECIAL[wing];
  const panel = panels.find((p) => p.id === `${wing}-6`);
  if (kind === 'night') {
    panel.night = true;
    // a crescent of small stars painted on the dark wall above the panel
    const p = F.P(31, 17); const star = textCanvas('✦  ✧  ✦', 512, 128, '700 70px Tajawal, sans-serif', '#ffe9a8');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: star, transparent: true, opacity: 0 }));
    m.position.set(p.x - F.v.x * 0.18, 3.5, p.z - F.v.z * 0.18); m.lookAt(m.position.x - F.v.x, 3.5, m.position.z - F.v.z); scene.add(m);
    envFx.push((S) => { m.material.opacity = Math.max(0, S.night - 0.4) * 1.6; });
  }
  if (kind === 'anamorph') {
    // letters scattered in depth that only line up from one spot by the door
    const vp = F.P(31.5, 10.1), f = new THREE.Vector3(F.v.x, 0, F.v.z), right = new THREE.Vector3(-f.z, 0, f.x);
    const L = Array.from(word), n = L.length, dists = [6.4, 2.8, 5.0, 3.6, 4.4].slice(0, n), d0 = 4.2;
    L.forEach((ch, i) => {
      const d = dists[i], k = d / d0, off = (lang === 'ar' ? (n - 1) / 2 - i : i - (n - 1) / 2) * 1.05;
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
      x.fillStyle = THEME.yellow; roundRect(x, 8, 8, 240, 240, 46); x.fill();
      x.fillStyle = '#3a2400'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 170px Tajawal, sans-serif'; x.fillText(ch, 128, 140);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.85 * k, 0.85 * k), new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, roughness: 0.6 }));
      const pos = new THREE.Vector3(vp.x, 1.62, vp.z).addScaledVector(f, d).addScaledVector(right, off * k);
      m.position.copy(pos); m.lookAt(vp.x, 1.62, vp.z); m.castShadow = true; scene.add(m);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, pos.y - 0.42 * k, 8), mat('#d9cbb0'));
      stick.position.set(pos.x, (pos.y - 0.42 * k) / 2, pos.z); scene.add(stick);
    });
    const eyeT = textCanvas('◉', 256, 256, '800 180px Tajawal, sans-serif', '#b98b2c');
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.55, 40), new THREE.MeshBasicMaterial({ map: eyeT, transparent: true }));
    disc.rotation.x = -Math.PI / 2; disc.position.set(vp.x, 0.03, vp.z); scene.add(disc);
  }
  if (kind === 'snow') {
    const cover = flatPlane(F, 31, 13.2, 7.7, 7.7, textCanvas(word, 1024, 1024, '800 300px Tajawal, sans-serif', '#000', { bg: '#f7f9fc', cut: true }), 0.035, 0);
    envFx.push((S, Wx) => { cover.material.opacity = Math.min(1, Wx.snow * 1.15); cover.visible = Wx.snow > 0.02; });
  }
  if (kind === 'rain') {
    const wet = flatPlane(F, 31, 13.2, 6.5, 3.2, textCanvas(word, 1024, 512, '800 300px Tajawal, sans-serif', 'rgba(20,55,90,0.85)', { blur: 18 }), 0.03, 0);
    envFx.push((S, Wx) => { wet.material.opacity = Math.min(1, Wx.rain * 1.1); wet.visible = Wx.rain > 0.02; });
  }
  if (kind === 'wind') {
    flatPlane(F, 31, 13.2, 6.5, 3.2, textCanvas(word, 1024, 512, '800 300px Tajawal, sans-serif', '#3d4f66'), 0.028, 1);
    const sand = flatPlane(F, 31, 13, 7.9, 7.9, textCanvas('', 512, 512, '10px sans-serif', '#000', { bg: '#dcc59a', noise: '120,90,40' }), 0.036, 1);
    envFx.push((S, Wx) => { sand.material.opacity = 1 - Math.max(0, Math.min(1, (Wx.wind - 0.5) / 0.35)); });
  }
  if (kind === 'shadow') {
    // a pergola overhead; its shadow spells the word only in the afternoon
    for (const b of [10.5, 13, 15.5]) { const p = F.P(27, b), q = F.P(35, b); lintel(p.x, p.z, q.x, q.z, 4.3, 4.5, tint(THEME.red, 0.5)); }
    const sh = flatPlane(F, 31, 13.2, 6.5, 3.2, textCanvas(word, 1024, 512, '800 300px Tajawal, sans-serif', 'rgba(25,15,10,0.75)', { blur: 26 }), 0.03, 0);
    envFx.push((S, Wx) => { const t = env.st.t, f = Math.max(0, 1 - Math.abs(t - 0.5) / 0.09); sh.material.opacity = Math.min(1, f * 1.4) * Wx.dim; sh.visible = sh.material.opacity > 0.01; });
  }
  // 'hidden': the panel simply waits in the side room off the maze
}

let logoTexture = null;
function buildWorld() {
  const B = BANK[lang], TX = TEXT[lang];

  // START ROOM  x[-7,7] z[-7,7]
  wall(-7, 7, 7, 7); wall(-7, -7, -7, 7); wall(7, -7, 7, 7);
  wall(-7, -7, -1.5, -7); wall(1.5, -7, 7, -7);
  floor(-7, -7, 7, 7, '#e9e2d6');
  door('start', -1.5, -7, 1.5, -7);
  addPanels('start', [
    { pos: N(-4.5, -7), n: N(0, 1) }, { pos: N(4.5, -7), n: N(0, 1) },
    { pos: N(-7, -2), n: N(1, 0) }, { pos: N(7, -2), n: N(-1, 0) },
    { pos: N(-7, 3), n: N(1, 0) }, { pos: N(7, 3), n: N(-1, 0) },
    { pos: N(-4, 7), n: N(0, -1) }, { pos: N(4, 7), n: N(0, -1) },
  ], B.start);
  for (const [x, z, nx, nz] of [[-7, 0.5, 1, 0], [7, 0.5, -1, 0], [-2.7, -7, 0, 1], [2.7, -7, 0, 1], [0, 7, 0, -1]]) env.lamp(x, z, nx, nz);
  // corridor to the plaza
  wall(-1.5, -14, -1.5, -7); wall(1.5, -14, 1.5, -7); floor(-1.5, -14, 1.5, -7, '#e2dacd');

  // PLAZA (hub) x[-20,20] z[-54,-14], walls 6m
  const H = 6;
  wall(-20, -14, -12.5, -14, H); wall(-9.5, -14, -1.5, -14, H); wall(1.5, -14, 9.5, -14, H); wall(12.5, -14, 20, -14, H);
  wall(-20, -54, -20, -45.5, H); wall(-20, -42.5, -20, -27.5, H); wall(-20, -24.5, -20, -14, H);
  wall(20, -54, 20, -45.5, H); wall(20, -42.5, 20, -27.5, H); wall(20, -24.5, 20, -14, H);
  wall(-20, -54, -13.5, -54, H); wall(-10.5, -54, -1.5, -54, H); wall(1.5, -54, 20, -54, H);
  floor(-20, -54, 20, -14, '#e6ded0');
  for (const [x1, z1, x2, z2] of [[-12.5, -14, -9.5, -14], [-1.5, -14, 1.5, -14], [9.5, -14, 12.5, -14], [-20, -45.5, -20, -42.5], [-20, -27.5, -20, -24.5],
    [20, -45.5, 20, -42.5], [20, -27.5, 20, -24.5], [-13.5, -54, -10.5, -54], [-1.5, -54, 1.5, -54]]) lintel(x1, z1, x2, z2, 4.3, H);
  // central inlay ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(8.2, 8.5, 96), mat('#d7cbb6'));
  ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.01, -34); ring.receiveShadow = true; scene.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.2, 64), mat('#ddd2bf'));
  disc.rotation.x = -Math.PI / 2; disc.position.set(0, 0.011, -34); scene.add(disc);
  // monolith with the logo
  const mono = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 0.35), [mat('#f6f3ee'), mat('#f6f3ee'), mat('#ffffff'), mat('#f6f3ee'),
    new THREE.MeshStandardMaterial({ map: logoTexture, roughness: 0.5, emissive: '#ffffff', emissiveMap: logoTexture, emissiveIntensity: 0.25 }),
    new THREE.MeshStandardMaterial({ map: logoTexture, roughness: 0.5, emissive: '#ffffff', emissiveMap: logoTexture, emissiveIntensity: 0.25 })]);
  mono.position.set(0, 2.1, -34); mono.castShadow = true; scene.add(mono);
  const base = new THREE.Mesh(new THREE.BoxGeometry(4, 0.9, 0.8), mat('#e9e3d8')); base.position.set(0, 0.45, -34); base.castShadow = base.receiveShadow = true; scene.add(base);
  colliders.push({ minX: -2.1, maxX: 2.1, minZ: -34.5, maxZ: -33.5, on: true });
  // planters in the plaza corners
  for (const [x, z] of [[-16, -18], [16, -18], [-16, -50], [16, -50]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.75, 0.9, 32), mat('#e3dbcd')); pot.position.set(x, 0.45, z);
    const tree = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 2), mat('#8fb98a', { flatShading: true, roughness: 0.95 })); tree.position.set(x, 2.3, z); tree.scale.set(1, 1.25, 1);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 1.2, 12), mat('#9d8466')); trunk.position.set(x, 1.3, z);
    for (const m of [pot, tree, trunk]) { m.castShadow = m.receiveShadow = true; scene.add(m); }
    colliders.push({ minX: x - 0.95, maxX: x + 0.95, minZ: z - 0.95, maxZ: z + 0.95, on: true });
  }

  for (const [x, z, nx, nz] of [[-20, -20, 1, 0], [-20, -35, 1, 0], [-20, -50, 1, 0], [20, -20, -1, 0], [20, -35, -1, 0], [20, -50, -1, 0],
    [-16, -14, 0, -1], [-5.5, -14, 0, -1], [5.5, -14, 0, -1], [16, -14, 0, -1], [-17, -54, 0, 1], [-6, -54, 0, 1], [6, -54, 0, 1], [16, -54, 0, 1]]) env.lamp(x, z, nx, nz, 4);
  // giant logo tiles floating above the plaza
  'MOEINGO'.split('').forEach((ch, i) => {
    const c = COLORS[['black', 'yellow', 'orange', 'red', 'blue', 'purple', 'green'][i]];
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
    g.fillStyle = c.bg; g.fillRect(0, 0, 256, 256); g.fillStyle = c.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 190px Tajawal, sans-serif'; g.fillText(ch, 128, 146);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const side = new THREE.MeshStandardMaterial({ color: c.bg, roughness: 0.4 });
    const face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.18 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 0.7), [side, side, side, side, face, face]);
    const a = (i - 3) * 0.2;
    m.position.set(Math.sin(a) * 34, 15 + Math.cos(i * 1.7) * 0.8, -34 - 34 * Math.cos(a) + 20);
    m.userData.base = m.position.y; m.userData.i = i;
    m.castShadow = false; scene.add(m); skyTiles.push(m);
  });

  // sky switches: solve them once, then use them to change the time or the weather
  const SKY = B.sky.map((p, i) => {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6, r = 12.5, x = Math.sin(a) * r, z = -34 + Math.cos(a) * r;
    const nx = -Math.sin(a), nz = -Math.cos(a);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.3, 0.36), mat('#f6f2ea', { roughness: 0.6 }));
    slab.position.set(x, 1.65, z); slab.lookAt(x + nx, 1.65, z + nz); slab.castShadow = slab.receiveShadow = true; scene.add(slab);
    colliders.push({ minX: x - 1.1, maxX: x + 1.1, minZ: z - 1.1, maxZ: z + 1.1, on: true });
    return { pos: N(x - nx * 0.06, z - nz * 0.06), n: N(nx, nz) };
  });
  addPanels('sky', SKY, B.sky);

  // WINGS through impossible corridors
  const DOORS = [
    { o: N(-11, -14), u: N(0, 1), v: N(-1, 0) }, { o: N(11, -14), u: N(0, 1), v: N(1, 0) },
    { o: N(-20, -26), u: N(-1, 0), v: N(0, 1) }, { o: N(-20, -44), u: N(-1, 0), v: N(0, 1) },
    { o: N(20, -26), u: N(1, 0), v: N(0, 1) }, { o: N(20, -44), u: N(1, 0), v: N(0, 1) },
    { o: N(-12, -54), u: N(0, -1), v: N(-1, 0) },
  ];
  WING_ORDER.forEach((wing, i) => {
    const d = DOORS[i], col = COLORS[wing].bg, wallC = tint(col, 0.16);
    const Fh = frame(d.o, d.u, d.v);
    zCorridor(Fh, true, false, wallC);
    // same orientation as the plaza side so light and shadows match exactly across the seam
    const Fw = frame(N(2000 + i * 300, 0), d.u, d.v);
    zCorridor(Fw, false, true, wallC);
    portals.push({ H: Fh, W: Fw, dYaw: yawOf(Fw.u) - yawOf(Fh.u) });
    // only the door's colour in the plaza: no rule names, players find the rules themselves
    signBoard('', d.o.x, 5.15, d.o.z, N(-d.u.x, -d.u.z), 1.0, 1.0, col);
    buildWing(wing, Fw, B[wing]);
    // pillar cap in the plaza
    const ang = (i / 7) * Math.PI * 2 + Math.PI / 7, px = Math.sin(ang) * 6.6, pz = -34 + Math.cos(ang) * 6.6;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 2, 32), mat('#f4f0e9')); pil.position.set(px, 1, pz);
    pil.castShadow = pil.receiveShadow = true; scene.add(pil);
    colliders.push({ minX: px - 0.45, maxX: px + 0.45, minZ: pz - 0.45, maxZ: pz + 0.45, on: true });
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshStandardMaterial({ color: '#cfc9be', roughness: 0.4, emissive: col, emissiveIntensity: 0 }));
    cap.position.set(px, 2.4, pz); cap.castShadow = true; scene.add(cap);
    wingCaps[wing] = { cap, col };
  });

  // HALL OF COLOURS (mixed) corridor z[-58,-54], room x[-9,9] z[-78,-58]
  door('mixed', -1.5, -54, 1.5, -54, '#2a2f37', 4.3);
  doors.mixed.dots = WING_ORDER.map((w) => ({ c: COLORS[w].bg, on: false })); drawDoor(doors.mixed);
  wall(-1.5, -58, -1.5, -54); wall(1.5, -58, 1.5, -54); floor(-1.5, -58, 1.5, -54, '#e2dacd');
  wall(-9, -58, -1.5, -58); wall(1.5, -58, 9, -58); wall(-9, -78, -9, -58); wall(9, -78, 9, -58);
  wall(-9, -78, -1.5, -78); wall(1.5, -78, 9, -78);
  floor(-9, -78, 9, -58, '#ebe4f2');
  addPanels('mixed', [
    { pos: N(-6.5, -78), n: N(0, 1) }, { pos: N(-3.5, -78), n: N(0, 1) }, { pos: N(3.5, -78), n: N(0, 1) }, { pos: N(6.5, -78), n: N(0, 1) },
    { pos: N(-9, -62), n: N(1, 0) }, { pos: N(-9, -67), n: N(1, 0) }, { pos: N(-9, -72), n: N(1, 0) },
    { pos: N(9, -62), n: N(-1, 0) }, { pos: N(9, -67), n: N(-1, 0) }, { pos: N(9, -72), n: N(-1, 0) },
  ], B.mixed);
  signBoard(TX.areas.mixed, 0, 5.1, -54, N(0, 1), 3.2, 0.55);
  door('hall', -1.5, -78, 1.5, -78);
  for (const [x, z, nx, nz] of [[-5, -78, 0, 1], [5, -78, 0, 1], [-9, -64.5, 1, 0], [-9, -69.5, 1, 0], [9, -64.5, -1, 0], [9, -69.5, -1, 0]]) env.lamp(x, z, nx, nz);
  // a strip of colour on the hall floor
  WING_ORDER.forEach((w, i) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.2), mat(COLORS[w].bg)); s.rotation.x = -Math.PI / 2; s.position.set(-4.5 + i * 1.5, 0.012, -68); s.receiveShadow = true; scene.add(s); });

  // ENDLESS HALL z[-232,-78]
  wall(-1.5, -232, -1.5, -78); wall(1.5, -232, 1.5, -78);
  floor(-1.5, -232, 1.5, -78, '#ded6ca');
  for (let z = -81; z > -232; z -= 6) for (const x of [-1.33, 1.33]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.6), mat('#fff6e6', { emissive: '#ffe1b0', emissiveIntensity: 1.4 }));
    l.position.set(x, 3.1, z); scene.add(l);
  }
  addPanels('hall', [{ pos: N(-1.5, -84), n: N(1, 0) }], B.hall);

  // TOWER x[-10,10] z[-254,-232]
  wall(-10, -232, -1.5, -232, 7); wall(1.5, -232, 10, -232, 7); wall(-10, -254, -10, -232, 7); wall(10, -254, 10, -232, 7); wall(-10, -254, 10, -254, 7);
  floor(-10, -254, 10, -232, '#efe6d2');
  addPanels('tower', [
    { pos: N(-10, -237), n: N(1, 0) }, { pos: N(-10, -243), n: N(1, 0) }, { pos: N(-10, -249), n: N(1, 0) },
    { pos: N(10, -237), n: N(-1, 0) }, { pos: N(10, -243), n: N(-1, 0) }, { pos: N(10, -249), n: N(-1, 0) },
    { pos: N(0, -254), n: N(0, 1) },
  ], B.tower, { 6: 1.5 });
  signBoard(TX.areas.tower, 0, 4.3, -254, N(0, 1), 4.4, 0.7);
  for (const [x, z, nx, nz] of [[-10, -240, 1, 0], [-10, -246, 1, 0], [10, -240, -1, 0], [10, -246, -1, 0], [-4.2, -254, 0, 1], [4.2, -254, 0, 1]]) env.lamp(x, z, nx, nz, 4.4);

  flushWalls();
  panels.forEach((p) => p.draw());
}

// ---------------------------------------------------------------- progress logic
const finalId = () => 'tower-6';
function areaDone(a) { return areas[a].ids.every((id) => save.solved.includes(id)); }
function refreshWorld(instant = false) {
  if (areaDone('start') || save.solved.some((id) => !id.startsWith('start-'))) openDoor('start', instant);
  let wingsDone = 0;
  WING_ORDER.forEach((w, i) => {
    const done = areaDone(w); if (done) wingsDone++;
    wingCaps[w].cap.material.color.set(done ? wingCaps[w].col : '#cfc9be');
    wingCaps[w].cap.material.emissiveIntensity = done ? 0.55 : 0;
    wingFloaters[w].material.emissiveIntensity = done ? 0.6 : 0.05;
    doors.mixed.dots[i].on = done;
  });
  drawDoor(doors.mixed);
  for (const w of WING_ORDER) {
    const s = (i) => save.solved.includes(`${w}-${i}`);
    if (s(0) && s(1)) openDoor(`${w}-ab`, instant);
    if (s(2) && s(3)) openDoor(`${w}-bc`, instant);
  }
  if (wingsDone === 7) openDoor('mixed', instant);
  if (areaDone('mixed')) openDoor('hall', instant);
  const last = panels.find((p) => p.id === finalId());
  const towerReady = areas.tower.ids.slice(0, 6).every((id) => save.solved.includes(id));
  if (last.locked === towerReady || last.locked === undefined) { last.locked = !towerReady; last.draw(); }
  updateHud();
}

function onSolved(panel) {
  const before = { start: areaDone('start'), mixed: areaDone('mixed') };
  const beforeWings = WING_ORDER.filter(areaDone).length;
  const beforeTower = areas.tower.ids.slice(0, 6).every((id) => save.solved.includes(id));
  save.solved.push(panel.id);
  panel.draw();
  persist();
  sfx('correct');
  refreshWorld();
  const a = panel.area;
  if (a === 'start' && !before.start && areaDone('start')) toast(T.startDone);
  if (areas[a].wing && areaDone(a)) {
    setTimeout(() => sfx('wing'), 500);
    toast(T.wingDone(TEXT[lang].wings[a].split(' · ')[0]));
    if (beforeWings === 6 && WING_ORDER.filter(areaDone).length === 7) setTimeout(() => toast(T.allWings), 2600);
  }
  if (a === 'mixed' && !before.mixed && areaDone('mixed')) toast(T.mixedDone);
  if (a === 'hall') toast(T.hallOpen);
  if (a === 'tower' && !beforeTower && areas.tower.ids.slice(0, 6).every((id) => save.solved.includes(id))) toast(T.towerReady);
  if (panel.id === finalId()) { save.done = true; persist(); setTimeout(showEnd, 900); }
}
const hallOpen = () => save && save.solved.includes('hall-0');

// ---------------------------------------------------------------- save
const saveKey = () => `moeingo.save2.${lang}`;
function freshSave() { return { solved: [], hints: {}, hintsUsed: 0, time: 0, pos: null, done: false, wrong: [], got: {} }; }
function persist() {
  if (!save) return;
  save.pos = { x: player.x, z: player.z, yaw: player.yaw };
  save.tod = env.st.t; save.wx = env.st.weather;
  store.set(saveKey(), save);
}

// ---------------------------------------------------------------- movement & collision
const R = 0.34;
function collide(px, pz) {
  for (let it = 0; it < 2; it++) for (const c of colliders) {
    if (!c.on) continue;
    const cx = Math.max(c.minX, Math.min(px, c.maxX)), cz = Math.max(c.minZ, Math.min(pz, c.maxZ));
    const dx = px - cx, dz = pz - cz, d2 = dx * dx + dz * dz;
    if (d2 < R * R) {
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (R - d) / d; px += dx * k; pz += dz * k; }
      else { // centre inside box: push out the shortest way
        const l = px - c.minX, r = c.maxX - px, t = pz - c.minZ, b = c.maxZ - pz, m = Math.min(l, r, t, b);
        if (m === l) px = c.minX - R; else if (m === r) px = c.maxX + R; else if (m === t) pz = c.minZ - R; else pz = c.maxZ + R;
      }
    }
  }
  return [px, pz];
}
const joy = { x: 0, y: 0 };
function move(dt) {
  let f = 0, s = 0;
  if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1;
  if (keys.KeyD || keys.ArrowRight) s += 1; if (keys.KeyA || keys.ArrowLeft) s -= 1;
  f += -joy.y; s += joy.x;
  const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
  const speed = (keys.ShiftLeft || keys.ShiftRight || Math.hypot(joy.x, joy.y) > 0.92) ? 6.8 : 4.2;
  const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
  const dx = (-sy * f + cy * s) * speed * dt, dz = (-cy * f - sy * s) * speed * dt;
  prevPos = { x: player.x, z: player.z };
  // sub-steps keep fast movement from tunnelling through walls
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.15));
  for (let i = 0; i < steps; i++) { [player.x, player.z] = collide(player.x + dx / steps, player.z + dz / steps); }
  const moving = Math.hypot(dx, dz) > 1e-4;
  footsteps(moving, speed > 5);
  player.bob = moving ? player.bob + dt * speed * 2.1 : player.bob * 0.9;
  checkPortals();
}
function checkPortals() {
  for (const p of portals) {
    const a = p.H.local(player.x, player.z), pa = p.H.local(prevPos.x, prevPos.z);
    if (a.a > 5 && a.a < 8 && Math.abs(a.b - 4.5) < 2 && pa.b < 4.5 && a.b >= 4.5) { warp(p.W, a, p.dYaw); return; }
    const w = p.W.local(player.x, player.z), pw = p.W.local(prevPos.x, prevPos.z);
    if (w.a > 5 && w.a < 8 && Math.abs(w.b - 4.5) < 2 && pw.b >= 4.5 && w.b < 4.5) { warp(p.H, w, -p.dYaw); return; }
  }
  // the endless hall loops until its panel is solved
  if (!hallOpen() && Math.abs(player.x) < 1.6 && player.z < -120 && player.z > -232 && prevPos.z >= -120) player.z += 30;
}
function warp(F, l, dYaw) {
  sfx('portal');
  const p = F.P(l.a, l.b);
  player.x = p.x; player.z = p.z; player.yaw += dYaw;
  prevPos = { x: player.x, z: player.z };
}

// ---------------------------------------------------------------- targeting
const ray = new THREE.Raycaster();
let target = null;
function updateTarget() {
  ray.setFromCamera({ x: 0, y: 0 }, camera); ray.far = 4.6;
  const hit = ray.intersectObjects(panelMeshes, false).find((h) => h.object.userData.panel.group.visible);
  target = hit ? hit.object.userData.panel : null;
  if (target && target.solved && !target.p.act) target = null;
  const pr = $('prompt');
  if (target && mode === 'play') {
    pr.classList.toggle('show', !isTouch);
    const label = target.locked ? T.locked : target.solved ? T.activate : T.solve;
    $('promptText').textContent = label; $('solveBtn').textContent = target.solved ? T.activate : T.solve;
    $('promptKey').style.display = isTouch ? 'none' : '';
    $('solveBtn').classList.toggle('show', isTouch);
  } else { pr.classList.remove('show'); $('solveBtn').classList.remove('show'); }
}

// ---------------------------------------------------------------- sky switches
function usePanel(p) {
  if (!p) return;
  if (p.solved && p.p.act) return activateSky(p.p.act);
  openPuzzle(p);
}
function activateSky(act) {
  if (act === 'day') env.st.t = 0.47;
  else if (act === 'night') env.st.t = 0.82;
  else { env.setWeather(act); env.st.nextWeather = 100 + Math.random() * 60; }
  sfx('portal');
  const p = env.period(lang);
  toast(act === 'day' || act === 'night' ? `${p.icon}  ${p.name}` : `${WEATHER_NAMES[lang][act]}`);
  updateClock();
}

// ---------------------------------------------------------------- puzzle overlay
let open = null;
function openPuzzle(p) {
  if (!p || p.solved) return;
  if (p.locked) { toast(p.id === finalId() ? T.finalLocked : T.doorLocked); return; }
  open = p; mode = 'puzzle'; sfx('open');
  if (document.pointerLockElement) document.exitPointerLock();
  const box = $('puzzle');
  box.dir = TEXT[lang].dir;
  $('pzTiles').innerHTML = '';
  for (const [c, w] of p.p.clues) {
    const d = document.createElement('div'); d.className = 'tile';
    if (c === 'eye') d.innerHTML = EYE_SVG; else d.textContent = w;
    d.style.background = COLORS[c].bg; d.style.color = COLORS[c].fg;
    if (c === 'white' || c === 'eye') d.style.boxShadow = 'inset 0 0 0 2px #d8d1c4';
    $('pzTiles').appendChild(d);
  }
  const inp = $('pzInput'); inp.value = ''; inp.dir = TEXT[lang].dir; inp.placeholder = T.placeholder;
  inp.maxLength = letters(p.p.answer).length + 4;
  $('pzMsg').textContent = ''; $('pzMsg').className = 'msg';
  renderSlots(); renderHints();
  $('pzCheck').textContent = T.check; $('pzHintLabel').textContent = T.hint; $('pzClose').setAttribute('aria-label', T.close);
  box.classList.add('show'); $('veil').classList.add('show');
  setTimeout(() => inp.focus(), 60);
}
function closePuzzle() {
  if (!open) return;
  open = null; $('puzzle').classList.remove('show'); $('veil').classList.remove('show');
  $('pzInput').blur();
  mode = 'play'; lockPointer();
}
function hintLevel() { return (open && save.hints[open.id]) || 0; }
function renderSlots() {
  const L = letters(open.p.answer), typed = Array.from(($('pzInput').value || '').replace(/\s+/g, ''));
  const lvl = hintLevel(), shown = Math.max(0, lvl - 1);
  const wrap = $('pzSlots'); wrap.innerHTML = ''; wrap.dir = TEXT[lang].dir;
  L.forEach((ch, i) => {
    const s = document.createElement('span'); s.className = 'slot';
    if (typed[i]) { s.textContent = lang === 'en' ? typed[i].toUpperCase() : typed[i]; s.classList.add('typed'); }
    else if (i < shown) { s.textContent = ch; s.classList.add('ghost'); }
    wrap.appendChild(s);
  });
}
function renderHints() {
  const lvl = hintLevel(), box = $('pzHints'); box.innerHTML = '';
  if (lvl >= 1) {
    const seen = new Set();
    for (const [c] of open.p.clues) {
      if (seen.has(c)) continue; seen.add(c);
      const r = document.createElement('div'); r.className = 'rule';
      const dot = document.createElement('i'); dot.style.background = COLORS[c].bg; if (c === 'white') dot.style.boxShadow = 'inset 0 0 0 2px #cfc7b8';
      const t = document.createElement('span'); t.textContent = TEXT[lang].rules[c];
      r.append(dot, t); box.appendChild(r);
    }
    if (open.p.clues.length > 1) { const r = document.createElement('div'); r.className = 'rule combo'; r.textContent = TEXT[lang].combo; box.appendChild(r); }
  }
  if (lvl >= 2) { const r = document.createElement('div'); r.className = 'rule small'; r.textContent = T.revealed(lvl - 1); box.appendChild(r); }
  const L = letters(open.p.answer).length;
  $('pzHint').disabled = lvl >= L; // rule + up to (len-1) letters
  $('pzHintCount').textContent = lvl ? `${lvl}` : '';
}
function useHint() {
  if (!open) return;
  const L = letters(open.p.answer).length, lvl = hintLevel();
  if (lvl >= L) { msg(T.noMore, ''); return; }
  save.hints[open.id] = lvl + 1; save.hintsUsed++;
  persist(); sfx('hint'); renderHints(); renderSlots(); updateHud();
  if (lvl + 1 >= L) msg(T.noMore, '');
}
function msg(t, cls) { const m = $('pzMsg'); m.textContent = t; m.className = 'msg ' + cls; }
function checkAnswer() {
  if (!open) return;
  const val = norm($('pzInput').value, lang);
  if (!val) return;
  const ok = [open.p.answer, ...open.p.alt].some((a) => norm(a, lang) === val);
  if (ok) {
    if (val !== norm(open.p.answer, lang)) { const alt = [open.p.answer, ...open.p.alt].find((a) => norm(a, lang) === val); open.p = Object.assign({}, open.p, { answer: alt }); }
    msg(T.correct, 'good');
    (save.got ||= {})[open.id] = open.p.answer;
    const p = open;
    onSolved(p);
    setTimeout(() => { if (open === p) closePuzzle(); }, 650);
  } else {
    const n = norm(open.p.answer, lang).length;
    msg(val.length !== n ? T.wrongLen(n) : T.wrong, 'bad');
    (save.wrong ||= []).push({ id: open.id, typed: $('pzInput').value.trim().slice(0, 24) }); persist();
    sfx('wrong');
    const b = $('puzzle'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
  }
}

// ---------------------------------------------------------------- HUD, toasts
let toastTimer = 0;
function toast(t) {
  const el = $('toast'); el.textContent = t; el.dir = TEXT[lang].dir; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3800);
}
function updateHud() {
  if (!save) return;
  $('hudCount').textContent = `${save.solved.length} / ${panels.length}`;
  $('hudHints').textContent = `${T.hintsUsed} ${save.hintsUsed}`;
  $('hud').dir = TEXT[lang].dir;
}
function fmtTime(s) { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' : '') + String(m).padStart(h ? 2 : 1, '0') + ':' + String(x).padStart(2, '0'); }

// ---------------------------------------------------------------- sound (short UI cues only)
let ac = null;
const SFX_VOL = { correct: 0.55, wrong: 0.4, hint: 0.45, door: 0.5, portal: 0.35, open: 0.4, wing: 0.55, end: 0.5, key: 0.25 };
const buffers = {};
function audioCtx() { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { /* audio unavailable */ } return ac; }
async function loadSfx() {
  const c = audioCtx(); if (!c) return;
  await Promise.all(Object.keys(SFX_VOL).concat('step').map(async (k) => {
    try { const r = await fetch(`./audio/${k}.mp3`); buffers[k] = await c.decodeAudioData(await r.arrayBuffer()); } catch { /* missing sound */ }
  }));
}
function sfx(kind) {
  if (!settings.sound || !buffers[kind]) return;
  const c = audioCtx(); if (!c) return;
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = buffers[kind]; g.gain.value = SFX_VOL[kind] || 0.4;
  src.connect(g).connect(c.destination); src.start();
}
// footsteps: one looping take, faded in while walking
let stepSrc = null, stepGain = null;
function footsteps(moving, fast) {
  const c = ac; if (!c || !buffers.step) return;
  if (!stepSrc) {
    stepSrc = c.createBufferSource(); stepGain = c.createGain(); stepGain.gain.value = 0;
    stepSrc.buffer = buffers.step; stepSrc.loop = true; stepSrc.connect(stepGain).connect(c.destination); stepSrc.start();
  }
  const target = settings.sound && moving && mode === 'play' ? 0.22 : 0;
  stepGain.gain.setTargetAtTime(target, c.currentTime, 0.08);
  stepSrc.playbackRate.setTargetAtTime(fast ? 1.45 : 1, c.currentTime, 0.1);
}
// background music: real recorded piano, quiet, looping
const music = new Audio('./audio/music.mp3');
music.loop = true; music.volume = 0; music.preload = 'auto';
let musicTarget = 0;
function updateMusic() { musicTarget = settings.music && (mode === 'play' || mode === 'puzzle' || mode === 'pause' || mode === 'end') ? 0.28 : 0; if (musicTarget > 0 && music.paused) music.play().catch(() => {}); }
function musicTick(dt) { const v = music.volume + (musicTarget - music.volume) * Math.min(1, dt * 0.8); music.volume = Math.max(0, Math.min(1, v)); if (musicTarget === 0 && v < 0.005 && !music.paused) music.pause(); }

// ---------------------------------------------------------------- input
function lockPointer() {
  if (isTouch || TEST || mode !== 'play') return;
  try { const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch { /* ignore */ }
}
addEventListener('keydown', (e) => {
  if (mode === 'puzzle') {
    if (e.key === 'Escape') { e.preventDefault(); closePuzzle(); }
    else if (e.key === 'Enter') { e.preventDefault(); checkAnswer(); }
    return;
  }
  if (mode === 'guide') { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); closeGuide(); } return; }
  if (e.target && e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (mode === 'play') {
    if (e.code === 'KeyE' || e.code === 'Enter') usePanel(target);
    if (e.code === 'KeyH' && target) { openPuzzle(target); useHint(); }
    if (e.code === 'Escape' || e.code === 'KeyP') pause();
    if (e.code === 'KeyG') showGuide();
  } else if (mode === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) resume();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && mode === 'play' && !isTouch) pause();
});
canvas.addEventListener('click', () => { if (mode === 'play') { updateMusic(); if (!document.pointerLockElement) lockPointer(); } });
document.addEventListener('mousemove', (e) => {
  if (mode !== 'play' || isTouch) return;
  if (document.pointerLockElement === canvas) look(e.movementX, e.movementY, 0.0022);
});
function look(dx, dy, k) {
  player.yaw -= dx * k * settings.sens;
  player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - dy * k * settings.sens));
}

// touch: left half joystick, right half look, tap a panel to solve
const touches = {};
function setupTouch() {
  const stick = $('stick'), knob = $('knob');
  canvas.addEventListener('touchstart', (e) => {
    if (mode !== 'play') return;
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * 0.42 && !Object.values(touches).some((v) => v.kind === 'move')) {
        touches[t.identifier] = { kind: 'move', x0: t.clientX, y0: t.clientY };
        stick.style.left = t.clientX - 60 + 'px'; stick.style.top = t.clientY - 60 + 'px'; stick.classList.add('show');
      } else touches[t.identifier] = { kind: 'look', x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t0: performance.now() };
    }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      const s = touches[t.identifier]; if (!s) continue;
      if (s.kind === 'move') {
        let dx = t.clientX - s.x0, dy = t.clientY - s.y0; const l = Math.hypot(dx, dy), m = 55;
        if (l > m) { dx = dx / l * m; dy = dy / l * m; }
        joy.x = dx / m; joy.y = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`;
      } else { look(t.clientX - s.x, t.clientY - s.y, 0.0048); s.x = t.clientX; s.y = t.clientY; }
    }
    e.preventDefault();
  }, { passive: false });
  const end = (e) => {
    for (const t of e.changedTouches) {
      const s = touches[t.identifier]; if (!s) continue;
      if (s.kind === 'move') { joy.x = joy.y = 0; knob.style.transform = ''; stick.classList.remove('show'); }
      else if (performance.now() - s.t0 < 250 && Math.hypot(t.clientX - s.sx, t.clientY - s.sy) < 10) tapPanel(t.clientX, t.clientY);
      delete touches[t.identifier];
    }
  };
  canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
}
function tapPanel(x, y) {
  ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: -(y / innerHeight) * 2 + 1 }, camera); ray.far = 5.5;
  const hit = ray.intersectObjects(panelMeshes, false).find((h) => h.object.userData.panel.group.visible);
  if (hit) usePanel(hit.object.userData.panel);
}

// ---------------------------------------------------------------- menus
function pause() {
  if (mode !== 'play') return;
  mode = 'pause';
  for (const k in keys) keys[k] = false;
  renderPause(); $('pause').classList.add('show'); $('veil').classList.add('show');
}
function resume() {
  $('pause').classList.remove('show'); $('veil').classList.remove('show');
  mode = 'play'; lockPointer();
}
function renderPause() {
  const p = $('pause'); p.dir = TEXT[lang].dir;
  $('psTitle').textContent = T.paused;
  $('psResume').textContent = T.resume; $('psReport').textContent = T.report; $('psGuide').textContent = T.guide; $('psMenu').textContent = T.menu; $('psReset').textContent = T.reset;
  $('psReset').dataset.armed = '';
  $('lbSens').textContent = T.sens; $('lbQuality').textContent = T.quality; $('lbSound').textContent = T.sound; $('lbMusic').textContent = T.music;
  $('sens').value = settings.sens; $('quality').checked = settings.quality; $('sound').checked = settings.sound; $('music').checked = settings.music;
  $('psProgTitle').textContent = T.progress;
  const list = $('psProg'); list.innerHTML = '';
  const row = (label, a, color) => {
    const ids = areas[a].ids, n = ids.filter((id) => save.solved.includes(id)).length;
    const r = document.createElement('div'); r.className = 'prog' + (n === ids.length ? ' done' : '');
    const dot = document.createElement('i'); dot.style.background = color || '#e2b24a';
    const l = document.createElement('span'); l.textContent = label;
    const c = document.createElement('b'); c.textContent = `${n}/${ids.length}`;
    const bar = document.createElement('em'); bar.style.setProperty('--w', (n / ids.length * 100) + '%');
    r.append(dot, l, bar, c); list.appendChild(r);
  };
  row(TEXT[lang].areas.start, 'start', '#f4f1ea');
  WING_ORDER.forEach((w) => row(TEXT[lang].wings[w].split(' · ')[0], w, COLORS[w].bg));
  row(lang === 'ar' ? 'مفاتيح السماء' : 'Sky switches', 'sky', '#8fb8e6');
  row(TEXT[lang].areas.mixed, 'mixed', 'conic-gradient(#f2c14e,#ef8a4c,#e05a5a,#9b6ad6,#4a8fe7,#43b883,#f2c14e)');
  row(TEXT[lang].areas.hall, 'hall', '#1d2127');
  row(TEXT[lang].areas.tower, 'tower', '#e2b24a');
  $('psControls').textContent = isTouch ? T.tutorialTouch : T.controls;
}

const GUIDE_ORDER = ['white', 'black', 'yellow', 'orange', 'red', 'blue', 'purple', 'green', 'eye'];
const COLOR_NAME = { ar: { white: 'الأبيض', black: 'الأسود', yellow: 'الأصفر', orange: 'البرتقالي', red: 'الأحمر', blue: 'الأزرق', purple: 'البنفسجي', green: 'الأخضر', eye: 'العين' }, en: { white: 'White', black: 'Black', yellow: 'Yellow', orange: 'Orange', red: 'Red', blue: 'Blue', purple: 'Purple', green: 'Green', eye: 'Eye' } };
let guideFrom = 'play';
function showGuide() {
  guideFrom = mode; mode = 'guide';
  for (const k in keys) keys[k] = false;
  if (document.pointerLockElement) document.exitPointerLock();
  const box = $('guide'); box.dir = TEXT[lang].dir;
  $('gdTitle').textContent = T.guideTitle; $('gdSub').textContent = T.guideSub; $('gdGo').textContent = T.guideGo;
  const list = $('gdList'); list.innerHTML = '';
  // a notebook: a colour's rule is written down only after you've solved a panel that uses it
  const found = new Set();
  for (const p of panels) if (save && save.solved.includes(p.id)) for (const [c] of p.p.clues) found.add(c);
  for (const c of GUIDE_ORDER) {
    const known = found.has(c);
    const rule = TEXT[lang].rules[c].split(/:\s*/).slice(1).join(': ');
    const row = document.createElement('div'); row.className = 'grow' + (known ? '' : ' unknown');
    const chip = document.createElement('b'); chip.textContent = COLOR_NAME[lang][c];
    chip.style.background = COLORS[c].bg; chip.style.color = COLORS[c].fg;
    if (c === 'white' || c === 'eye') chip.style.boxShadow = 'inset 0 0 0 2px #d8d1c4';
    const t = document.createElement('span'); t.textContent = known ? rule.charAt(0).toUpperCase() + rule.slice(1) : T.guideUnknown;
    row.append(chip, t); list.appendChild(row);
  }
  $('pause').classList.remove('show');
  box.classList.add('show'); $('veil').classList.add('show');
}
function closeGuide() {
  $('guide').classList.remove('show');
  store.set('moeingo.guideSeen', true);
  if (guideFrom === 'pause') { mode = 'play'; pause(); return; }
  $('veil').classList.remove('show'); mode = 'play'; lockPointer();
}

function showEnd() {
  if (save.done && mode !== 'pause') sfx('end');
  mode = 'end';
  if (document.pointerLockElement) document.exitPointerLock();
  const e = $('end'); e.dir = TEXT[lang].dir;
  $('endTitle').textContent = save.done ? T.endTitle : T.repTitle;
  $('endLogo').style.display = save.done ? '' : 'none';
  buildReport();
  $('endShare').textContent = T.share; $('endKeep').textContent = save.done ? T.keep : T.resume;
  $('endCopy').textContent = T.repCopy;
  e.classList.add('show'); $('veil').classList.add('show');
}

function reportData() {
  const wrong = save.wrong || [], solved = save.solved;
  const per = {};
  for (const w of wrong) per[w.id] = (per[w.id] || 0) + 1;
  let pts = 0, clean = 0;
  for (const id of solved) {
    const h = Math.max(0, (save.hints[id] || 0)), m = per[id] || 0;
    pts += Math.max(0, 100 - 20 * m - 10 * h);
    if (!m && !h) clean++;
  }
  const total = panels.length;
  return {
    wrong, per, solved, clean,
    score: solved.length ? Math.round(pts / solved.length) : 0,
    acc: solved.length + wrong.length ? Math.round(solved.length / (solved.length + wrong.length) * 100) : 0,
  };
}
const panelById = (id) => panels.find((p) => p.id === id);
function cluesEl(p) {
  const w = document.createElement('span'); w.className = 'rclues';
  for (const [c, word] of p.p.clues) {
    const t = document.createElement('em'); t.textContent = word; t.style.background = COLORS[c].bg; t.style.color = COLORS[c].fg;
    if (c === 'white') t.style.boxShadow = 'inset 0 0 0 1.5px #d8d1c4';
    w.appendChild(t);
  }
  return w;
}
function buildReport() {
  const r = reportData(), box = $('endStats'); box.innerHTML = '';
  const hero = document.createElement('div'); hero.className = 'rhero';
  const ring = document.createElement('div'); ring.className = 'rring'; ring.style.setProperty('--p', r.score);
  const num = document.createElement('b'); num.textContent = r.score + '%'; ring.appendChild(num);
  const lab = document.createElement('span'); lab.textContent = T.repScore;
  hero.append(ring, lab); box.appendChild(hero);
  const grid = document.createElement('div'); grid.className = 'rgrid';
  for (const [k, v] of [[T.repRight, `${r.solved.length}/${panels.length}`], [T.repWrong, r.wrong.length], [T.repHints, save.hintsUsed],
    [T.repAcc, r.acc + '%'], [T.repClean, r.clean], [T.repTime, fmtTime(save.time)]]) {
    const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = v; const sp = document.createElement('span'); sp.textContent = k;
    d.append(b, sp); grid.appendChild(d);
  }
  box.appendChild(grid);
  const note = document.createElement('p'); note.className = 'rnote'; note.textContent = T.repNote; box.appendChild(note);
  // mistakes
  const h1 = document.createElement('h3'); h1.textContent = `${T.repWrongList} (${r.wrong.length})`; box.appendChild(h1);
  if (!r.wrong.length) { const p = document.createElement('p'); p.className = 'rnone'; p.textContent = T.repNoWrong; box.appendChild(p); }
  for (const w of r.wrong) {
    const p = panelById(w.id); if (!p) continue;
    const row = document.createElement('div'); row.className = 'rrow bad';
    const a = document.createElement('span'); a.className = 'rtyped'; a.textContent = `${T.repTyped}: ${w.typed || '—'}`;
    const b = document.createElement('span'); b.className = 'rans'; b.textContent = `${T.repAnswer}: ${(save.got && save.got[w.id]) || p.p.answer}`;
    row.append(cluesEl(p), a, b); box.appendChild(row);
  }
  // correct answers
  const h2 = document.createElement('h3'); h2.textContent = `${T.repRightList} (${r.solved.length})`; box.appendChild(h2);
  const leg = document.createElement('p'); leg.className = 'rlegend';
  leg.innerHTML = '<i class="c1"></i><span></span><i class="c2"></i><span></span>';
  leg.children[1].textContent = T.repLegendFirst; leg.children[3].textContent = T.repLegendHint; box.appendChild(leg);
  const chips = document.createElement('div'); chips.className = 'rchips';
  for (const p of panels) {
    if (!r.solved.includes(p.id)) continue;
    const c = document.createElement('span'); c.className = 'rchip';
    if (!r.per[p.id] && !save.hints[p.id]) c.classList.add('clean');
    if (save.hints[p.id]) c.classList.add('hinted');
    c.textContent = (save.got && save.got[p.id]) || p.p.answer;
    chips.appendChild(c);
  }
  box.appendChild(chips);
}
function reportText() {
  const r = reportData();
  const L = [`Moeingo · ${T.repTitle}`, `${T.repScore}: ${r.score}%`, `${T.repRight}: ${r.solved.length}/${panels.length}`, `${T.repWrong}: ${r.wrong.length}`,
    `${T.repHints}: ${save.hintsUsed}`, `${T.repAcc}: ${r.acc}%`, `${T.repTime}: ${fmtTime(save.time)}`];
  if (r.wrong.length) { L.push('', T.repWrongList + ':'); for (const w of r.wrong) { const p = panelById(w.id); if (p) L.push(`• ${p.p.clues.map((c) => c[1]).join(' + ')} → ${T.repTyped}: ${w.typed} / ${T.repAnswer}: ${(save.got && save.got[w.id]) || p.p.answer}`); } }
  L.push('', location.href.split('?')[0]);
  return L.join('\n');
}
async function copyReport() { try { await navigator.clipboard.writeText(reportText()); toast(T.repCopied); } catch { toast(T.repCopied); } }

async function share() {
  const url = location.href.split('?')[0];
  const text = lang === 'ar' ? 'جرّب موينقو، لعبة ألغاز كلمات بعالم كامل' : 'Try Moeingo, a word-puzzle world';
  try { if (navigator.share) { await navigator.share({ title: 'Moeingo', text, url }); return; } } catch { return; }
  try { await navigator.clipboard.writeText(url); toast(T.copied); } catch { toast(url); }
}

// ---------------------------------------------------------------- title flow
function chooseLang(l) {
  lang = l; T = UI[l];
  document.documentElement.lang = l; document.documentElement.dir = TEXT[l].dir;
  const existing = store.get(saveKey(), null);
  const t = $('titleActions'); t.innerHTML = ''; t.dir = TEXT[l].dir;
  const btn = (txt, cls, fn) => { const b = document.createElement('button'); b.className = cls; b.textContent = txt; b.onclick = fn; t.appendChild(b); };
  if (existing && existing.solved && existing.solved.length) {
    btn(`${T.cont}  ·  ${existing.solved.length}/${Object.values(BANK[l]).reduce((n, a) => n + a.length, 0)}`, 'btn primary', () => startGame(existing));
    btn(T.newGame, 'btn ghost', () => startGame(freshSave()));
  } else btn(T.start, 'btn primary', () => startGame(freshSave()));
  $('langPick').classList.add('picked');
  document.querySelectorAll('#langPick button').forEach((b) => b.classList.toggle('on', b.dataset.lang === l));
  $('titleHint').textContent = isTouch ? T.tutorialTouch : T.controls;
  $('titleHint').dir = TEXT[l].dir;
}

let worldLang = null;
async function startGame(s) {
  if (settings.music) music.play().catch(() => {}); // unlock audio inside the click
  audioCtx();
  save = Object.assign(freshSave(), s);
  if (worldLang && worldLang !== lang) { location.href = location.pathname + '?lang=' + lang + (TEST ? '&test' : ''); return; }
  if (!worldLang) { await fontsLoaded(); buildWorld(); worldLang = lang; applyQuality(); }
  panels.forEach((p) => p.draw());
  if (s.pos) { player.x = s.pos.x; player.z = s.pos.z; player.yaw = s.pos.yaw; }
  else { player.x = 0; player.z = 3.5; player.yaw = 0; }
  player.pitch = 0; prevPos = { x: player.x, z: player.z };
  const q = new URLSearchParams(location.search);
  if (!q.has('tod')) env.st.t = typeof save.tod === 'number' ? save.tod : 0.1;
  if (!q.has('wx') && save.wx) env.setWeather(save.wx, true);
  refreshWorld(true); updateClock();
  store.set('moeingo.lastLang', lang);
  $('title').classList.remove('show'); $('hud').classList.add('show');
  if (isTouch) $('touchUi').classList.add('show');
  mode = 'play'; lockPointer();
  audioCtx(); loadSfx(); updateMusic();
  if (!save.solved.length) setTimeout(() => toast(isTouch ? T.tutorialTouch : T.tutorial), 600);
  $('solveBtn').textContent = T.solve;
  updateHud();
}

function fontsLoaded() {
  if (fontsReady) return Promise.resolve();
  const want = ['800 40px Tajawal', '700 40px Tajawal', '500 20px Tajawal'].map((f) => document.fonts.load(f, 'أبج ABC'));
  return Promise.race([Promise.all(want), new Promise((r) => setTimeout(r, 2500))]).then(() => { fontsReady = true; });
}

async function makeLogoTexture() {
  const img = new Image(); img.src = './logo.png';
  try { await img.decode(); } catch { /* fallback below */ }
  const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 800;
  const x = cv.getContext('2d'); x.fillStyle = '#f7f4ef'; x.fillRect(0, 0, 1200, 800);
  if (img.naturalWidth) { const w = 1000, h = w * img.naturalHeight / img.naturalWidth; x.drawImage(img, 100, 400 - h / 2 - 40, w, h); }
  x.fillStyle = '#8c8478'; x.textAlign = 'center'; x.font = '500 40px Tajawal, sans-serif'; x.fillText('Inspired by Lingo & Abdulrahman · v' + VERSION, 600, 690);
  logoTexture = new THREE.CanvasTexture(cv); logoTexture.colorSpace = THREE.SRGBColorSpace; logoTexture.anisotropy = 8;
}

// ---------------------------------------------------------------- loop
let last = performance.now(), saveTick = 0, hudTick = 0;
function updateClock() {
  if (!save) return;
  const p = env.period(lang);
  $('hudTime').textContent = `${p.icon}  ${p.name} · ${WEATHER_NAMES[lang][env.st.weather]}`;
}
function frameStep(dt) {
  musicTick(dt); if (mode !== 'play') footsteps(false, false);
  if (mode === 'play') { move(dt); save.time += dt; saveTick += dt; if (saveTick > 5) { saveTick = 0; persist(); } }
  else if (mode === 'puzzle' && save) save.time += dt;
  for (const d of Object.values(doors)) if (d.open && d.t < 1) {
    d.t = Math.min(1, d.t + dt * 0.8); const e = 1 - Math.pow(1 - d.t, 3);
    d.m.position.y = d.h / 2 - e * (d.h - 0.02); if (d.t >= 1) d.m.visible = false;
  }
  const time = performance.now() / 1000;
  for (const [w, fl] of Object.entries(wingFloaters)) { fl.rotation.y = time * 0.5; fl.rotation.x = time * 0.3; fl.position.y = 5.8 + Math.sin(time * 1.2) * 0.15; }
  for (const m of skyTiles) { m.position.y = m.userData.base + Math.sin(time * 0.6 + m.userData.i) * 0.35; m.rotation.y = Math.sin(time * 0.25 + m.userData.i) * 0.35; }
  // thicker mist inside the endless hall
  const inHall = Math.abs(player.x) < 1.6 && player.z < -80 && player.z > -231;
  scene.fog.density += ((inHall ? 0.055 : 0.012) - scene.fog.density) * Math.min(1, dt * 2);
  camera.position.set(player.x, 1.62 + Math.sin(player.bob) * 0.035, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  sky.position.copy(camera.position);
  env.update(mode === 'play' || mode === 'puzzle' ? dt : 0, player.x, player.z, inHall);
  for (const fx of envFx) fx(env, env.st.w);
  for (const p of panels) if (p.night) p.group.visible = env.night > 0.45;
  const nb = env.night * 0.5;
  for (const p of panels) p.mesh.material.emissiveIntensity = (p.solved ? 0.5 : 0.32) + nb;
  hudTick += dt; if (hudTick > 1) { hudTick = 0; updateClock(); }
  if (mode === 'play') updateTarget();
  $('clickToPlay').classList.toggle('show', mode === 'play' && !isTouch && !TEST && !document.pointerLockElement);
  renderer.render(scene, camera);
}
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  frameStep(dt);
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- boot
function bind() {
  document.querySelectorAll('#langPick button').forEach((b) => b.onclick = () => chooseLang(b.dataset.lang));
  $('pzCheck').onclick = checkAnswer; $('pzHint').onclick = useHint; $('pzClose').onclick = closePuzzle;
  $('pzInput').addEventListener('input', () => { sfx('key'); renderSlots(); if ($('pzMsg').classList.contains('bad')) msg('', ''); });
  $('veil').onclick = () => { if (mode === 'puzzle') closePuzzle(); else if (mode === 'guide') closeGuide(); };
  $('psResume').onclick = resume;
  $('psMenu').onclick = () => { persist(); location.href = location.pathname + (TEST ? '?test' : ''); };
  $('psReset').onclick = (e) => {
    const b = e.currentTarget;
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = T.resetSure; return; }
    store.del(saveKey()); location.href = location.pathname + '?lang=' + lang + (TEST ? '&test' : '');
  };
  $('sens').oninput = (e) => { settings.sens = +e.target.value; store.set('moeingo.settings', settings); };
  $('quality').onchange = (e) => { settings.quality = e.target.checked; store.set('moeingo.settings', settings); applyQuality(); };
  $('sound').onchange = (e) => { settings.sound = e.target.checked; store.set('moeingo.settings', settings); };
  $('music').onchange = (e) => { settings.music = e.target.checked; store.set('moeingo.settings', settings); updateMusic(); };
  $('pauseBtn').onclick = pause;
  $('solveBtn').onclick = () => usePanel(target);
  $('endShare').onclick = share; $('titleShare').onclick = share;
  $('endKeep').onclick = () => { $('end').classList.remove('show'); $('veil').classList.remove('show'); mode = 'play'; lockPointer(); };
  $('endCopy').onclick = copyReport;
  $('psReport').onclick = () => { $('pause').classList.remove('show'); showEnd(); };
  $('psGuide').onclick = showGuide; $('gdGo').onclick = closeGuide;
  $('version').textContent = 'Inspired by Lingo & Abdulrahman · v' + VERSION;
  if (isTouch) setupTouch();
}

(async function boot() {
  bind();
  resize();
  await Promise.all([fontsLoaded(), makeLogoTexture()]);
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'ar' || q === 'en') chooseLang(q);
  $('title').classList.add('show');
  $('boot').classList.add('gone');
  if (!TEST) requestAnimationFrame(loop);
})();

// test hooks (used only for automated checks with ?test)
if (TEST) window.__moe = {
  get state() { return { mode, lang, player: { ...player }, solved: save && save.solved.slice(), target: target && target.id, doors: Object.fromEntries(Object.entries(doors).map(([k, d]) => [k, d.open])), hint: open && hintLevel() }; },
  step(dt = 1 / 60, n = 1) { for (let i = 0; i < n; i++) frameStep(dt); },
  set(x, z, yaw = player.yaw, pitch = 0) { player.x = x; player.z = z; player.yaw = yaw; player.pitch = pitch; prevPos = { x, z }; },
  key(code, down) { keys[code] = down; },
  panels: () => panels.map((p) => ({ id: p.id, x: p.group.position.x, z: p.group.position.z, solved: p.solved, locked: p.locked })),
  solveIds(ids) { for (const id of ids) { const p = panels.find((q) => q.id === id); if (p && !p.solved) onSolved(p); } },
  answer: (id) => panels.find((p) => p.id === id).p.answer,
  open: (id) => openPuzzle(panels.find((p) => p.id === id)),
  near(r = 5) { return colliders.filter((c) => c.on && Math.max(c.minX - player.x, player.x - c.maxX, 0) < r && Math.max(c.minZ - player.z, player.z - c.maxZ, 0) < r).map((c) => [c.minX, c.maxX, c.minZ, c.maxZ].map((v) => +v.toFixed(2))); },
  audio: () => ({ buffers: Object.keys(buffers), paused: music.paused, vol: +music.volume.toFixed(2), err: music.error && music.error.code }),
  env: (t, wx) => { if (t !== undefined) env.st.t = t; if (wx) env.setWeather(wx, true); return { t: env.st.t, wx: env.st.weather, night: env.night }; },
  wp: (w, a, b, da = 0, db = 1) => { const F = wingFrames[w], p = F.P(a, b), d = F.dir(da, db); return { x: p.x, z: p.z, yaw: yawOf(d) }; },
  sky: (act) => activateSky(act),
  portals: () => portals.map((p) => ({ h: p.H.P(6.5, 3), w: p.W.P(6.5, 3), yaw: yawOf(p.H.u) })),
};
