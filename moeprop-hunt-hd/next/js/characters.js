// HD character models: townspeople (thobe / abaya), hunters, pigeons, bats, owls.
// Smooth low-poly shapes (lathe / capsule / sphere) instead of boxes. Same userData API as the classic models.
import { aoOnly } from './light.js?v=26';
import * as THREE from 'three';
import { mat } from './materials.js?v=26';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js?v=26';

// merge every mesh that does not sit under an animated group into ONE mesh: per-part colours are baked
// into vertex colours so a whole person / bird costs a single draw call. Glowing parts stay separate.
function flatten(g, keep) {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), geos = [], dead = [];
  g.traverse(o => {
    if (!o.isMesh || o.userData.keepMat || o.material.emissiveIntensity > 0 && o.material.emissive && o.material.emissive.getHex() !== 0) return;
    for (let a = o.parent; a && a !== g; a = a.parent) if (keep.includes(a)) return;
    let geo = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    geo = geo.index ? geo.toNonIndexed() : geo;
    const c = o.material.color, n = geo.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geos.push(geo); dead.push(o);
  });
  if (!geos.length) return g;
  for (const o of dead) o.parent.remove(o);
  const me = new THREE.Mesh(mergeGeometries(geos, false), mat('fabric', 0xffffff, { vc: true, side: 2 }));
  me.castShadow = true; g.add(me);
  return g;
}
const PI = Math.PI;
function mesh(geo, tex, col, x = 0, y = 0, z = 0, opts) { const m = new THREE.Mesh(geo, mat(tex, col, opts || {})); m.position.set(x, y, z); m.castShadow = true; return m; }
const lathe = (pts, seg = 12) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const sph = (r, sx = 1, sy = 1, sz = 1, seg = 12) => new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.6 | 0)).scale(sx, sy, sz);
const cap = (r, l, seg = 8) => new THREE.CapsuleGeometry(r, l, 3, seg);

// ---------- painted textures for faces and shemagh ----------
const texCache = {};
function canvasTex(key, w, h, draw) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache[key] = t; return t;
}
// face painted around u = 0.25 (sphere front = +z)
function faceTex(skin, beard, woman) {
  return canvasTex('face2' + skin + beard + woman, 256, 128, (x, W, H) => {
    const sk = '#' + skin.toString(16).padStart(6, '0'), cx = W * 0.25;
    x.fillStyle = sk; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '90,50,30' : '255,230,210'},0.04)`; x.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    const soft = (px, py, rx, ry, col, a) => { const g = x.createRadialGradient(px, py, 0, px, py, Math.max(rx, ry)); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); x.save(); x.translate(px, py); x.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); x.translate(-px, -py); x.fillStyle = g; x.beginPath(); x.arc(px, py, Math.max(rx, ry), 0, 7); x.fill(); x.restore(); };
    for (const s of [-1, 1]) {
      const ex = cx + s * 12, ey = H * 0.48;
      soft(ex, ey - 1, 9, 5, '60,30,20', 0.45);                     // eye socket shadow
      x.fillStyle = 'rgba(235,225,215,0.9)'; x.beginPath(); x.ellipse(ex, ey, 4, 1.6, 0, 0, 7); x.fill();
      x.fillStyle = '#20140c'; x.beginPath(); x.ellipse(ex + s * 0.3, ey, 1.7, 1.6, 0, 0, 7); x.fill();
      if (!woman) { x.strokeStyle = 'rgba(28,18,12,0.85)'; x.lineWidth = 2; x.beginPath(); x.moveTo(ex - 6, ey - 5 + (s > 0 ? 0.5 : 0)); x.quadraticCurveTo(ex, ey - 7, ex + 6, ey - 5); x.stroke(); }
      soft(cx + s * 15, H * 0.64, 8, 6, '170,80,60', 0.12);         // cheeks
    }
    soft(cx, H * 0.6, 4, 7, '70,35,20', 0.25);                         // nose shadow
    if (beard) { // full trimmed beard: dense soft stubble covering jaw, chin and upper lip
      const inBeard = (px, py) => { const dx = (px - cx) / 25, dy = (py - H * 0.56) / 42; const outer = dx * dx + dy * dy < 1 && py > H * 0.57; const mouth = Math.abs(px - cx) < 13 && py > H * 0.6 && py < H * 0.72; return outer && (Math.abs(px - cx) > 9 || py > H * 0.64 || mouth); };
      for (let i = 0; i < 9000; i++) { const px = cx - 26 + Math.random() * 52, py = H * 0.56 + Math.random() * H * 0.44; if (!inBeard(px, py)) continue; const edge = Math.min(1, (py - H * 0.57) / 6); x.fillStyle = `rgba(40,28,20,${(0.08 + Math.random() * 0.14) * edge})`; x.fillRect(px, py, 1, 1.6); }
      x.fillStyle = 'rgba(120,60,50,0.55)'; x.beginPath(); x.ellipse(cx, H * 0.75, 5, 1.4, 0, 0, 7); x.fill();
    } else { x.fillStyle = 'rgba(150,80,70,0.6)'; x.beginPath(); x.ellipse(cx, H * 0.73, 5, 1.6, 0, 0, 7); x.fill(); }
  });
}
function shmaghTex(red) {
  return canvasTex('shmagh' + red, 128, 128, (x, W, H) => {
    x.fillStyle = '#f2efe8'; x.fillRect(0, 0, W, H);
    if (red) { x.fillStyle = '#b8262a'; for (let j = 0; j < H; j += 8) for (let i = 0; i < W; i += 8) { x.beginPath(); x.moveTo(i + ((j / 8) % 2) * 4, j); x.lineTo(i + 4 + ((j / 8) % 2) * 4, j + 4); x.lineTo(i + ((j / 8) % 2) * 4, j + 8); x.lineTo(i - 4 + ((j / 8) % 2) * 4, j + 4); x.fill(); } }
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; x.fillRect(Math.random() * W, Math.random() * H, 2, 1); }
  });
}
function texMesh(geo, tex, col = 0xffffff, side, glow = 0) { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9, map: tex, color: col, side: side || THREE.FrontSide, emissive: 0xffffff, emissiveMap: glow ? tex : null, emissiveIntensity: glow })); m.castShadow = true; m.userData.keepMat = true; return m; }

// head with painted face; origin at the neck base
function head(skin = 0xc99a78, beard = true, woman = false) {
  const h = new THREE.Group();
  const hd = new THREE.SphereGeometry(1, 20, 14); hd.scale(0.092, 0.118, 0.104);
  // jaw: pull the lower front vertices down/in slightly
  const p = hd.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); if (y < 0) { p.setX(i, p.getX(i) * (1 + y * 2.2)); if (z > 0) p.setY(i, y * 1.08); } }
  hd.computeVertexNormals(); hd.translate(0, 0.14, 0.008);
  const face = texMesh(hd, faceTex(skin, beard, woman), 0xffffff, 0, 0.22); face.castShadow = false; h.add(face);
  const nose = new THREE.SphereGeometry(0.012, 8, 6); nose.scale(0.9, 1.7, 1.0); h.add(mesh(nose, 'skin', skin, 0, 0.13, 0.104));
  for (const s of [-1, 1]) h.add(mesh(sph(0.022, 0.45, 1, 0.8, 8), 'skin', skin, s * 0.092, 0.14, 0)); // ears
  h.add(mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.1, 10), 'skin', skin, 0, 0.02, -0.005)); // neck
  return h;
}
// shemagh draped over the head + double igal
function shemagh(h, red, igal = true) {
  const t = shmaghTex(red);
  const top = new THREE.SphereGeometry(1, 18, 10, 0, PI * 2, 0, PI * 0.4); top.scale(0.106, 0.13, 0.116); top.translate(0, 0.145, -0.006);
  h.add(texMesh(top, t));
  // drape: open cone behind and beside the face, with cloth folds
  const dr = new THREE.CylinderGeometry(0.112, 0.24, 0.4, 22, 4, true, PI * 0.2, PI * 1.6);
  const p = dr.attributes.position; for (let i = 0; i < p.count; i++) { const ang = Math.atan2(p.getX(i), p.getZ(i)), y = p.getY(i), k = (0.21 - y) / 0.42; const f = 1 + Math.sin(ang * 9) * 0.05 * k; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f * 0.92); }
  dr.computeVertexNormals(); dr.translate(0, 0.0, -0.02);
  const drm = texMesh(dr, t, 0xffffff, THREE.DoubleSide); drm.castShadow = false; h.add(drm);
  for (const s of [-1, 1]) { const f = texMesh(new THREE.PlaneGeometry(0.1, 0.34, 1, 3), t, 0xffffff, THREE.DoubleSide); f.castShadow = false; f.position.set(s * 0.15, -0.1, 0.05); f.rotation.set(-0.1, s * 0.55, s * 0.05); h.add(f); }
  if (igal) for (const y of [0.235, 0.212]) h.add(mesh(new THREE.TorusGeometry(0.108, 0.012, 8, 26).rotateX(PI / 2).scale(1, 1, 1.1), 'fabric', 0x121012, 0, y, -0.004));
}

// arm: shoulder pivot -> upper sleeve -> elbow pivot (userData.elbow) -> forearm + cuff + hand
function arm(col, skin, side) {
  const a = new THREE.Group();
  a.add(mesh(cap(0.056, 0.22, 10), 'fabric', col, 0, -0.15, 0));
  const el = new THREE.Group(); el.position.y = -0.29; a.add(el);
  el.add(mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.25, 10), 'fabric', col, 0, -0.12, 0));
  const hand = new THREE.SphereGeometry(0.046, 10, 8); hand.scale(0.7, 1.15, 1); el.add(mesh(hand, 'skin', skin, 0, -0.29, 0.005));
  el.add(mesh(cap(0.014, 0.035, 6), 'skin', skin, side * 0.03, -0.27, 0.03)); // thumb
  a.userData.elbow = el;
  return a;
}
function foot(skin) {
  const f = new THREE.Group();
  f.add(mesh(new THREE.BoxGeometry(0.1, 0.022, 0.25).translate(0, 0.011, 0.04), 'rubber', 0x3a2a1e)); // sandal sole
  const top = new THREE.SphereGeometry(0.05, 10, 6, 0, PI * 2, 0, PI / 2); top.scale(0.9, 0.7, 2.2); top.translate(0, 0.022, 0.04);
  f.add(mesh(top, 'skin', skin));
  return f;
}

export function makeTownsman(kind) {
  const g = new THREE.Group();
  const abaya = kind === 'abaya';
  const robe = abaya ? 0x18161a : kind === 'brown' ? 0xe9e4d8 : 0xf2efe6;
  const skin = [0xc99a78, 0xb98a68, 0xd2a580, 0xa87a58][Math.floor(Math.random() * 4)];
  // thobe / abaya body: lathe silhouette with cloth folds, flatter front-to-back
  const prof = [[0, 0.06], [0.235, 0.06], [0.24, 0.1], [0.22, 0.5], [0.185, 0.92], [0.18, 1.05], [0.2, 1.25], [0.215, 1.36], [0.2, 1.42], [0.11, 1.47], [0.06, 1.49], [0, 1.49]];
  const body = new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(q[0], q[1])), 28);
  const bp = body.attributes.position;
  for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), ang = Math.atan2(x, z); const fold = 1 + Math.sin(ang * 11 + y * 1.5) * 0.035 * Math.max(0, 1 - y / 1.0); bp.setX(i, x * fold); bp.setZ(i, z * fold * 0.66); }
  body.computeVertexNormals();
  g.add(mesh(body, 'fabric', robe));
  if (!abaya) { // collar, button placket
    g.add(mesh(new THREE.TorusGeometry(0.062, 0.012, 6, 18).rotateX(PI / 2), 'fabric', robe, 0, 1.475, 0.005));
    g.add(mesh(new THREE.BoxGeometry(0.03, 0.22, 0.01), 'fabric', 0xe0dcd2, 0, 1.33, 0.142));
  }
  if (kind === 'brown') { // bisht (cloak) over the thobe
    const bisht = new THREE.LatheGeometry([[0.25, 0.25], [0.27, 0.6], [0.25, 1.1], [0.25, 1.36], [0.23, 1.43], [0.13, 1.47]].map(q => new THREE.Vector2(q[0], q[1])), 26, PI * 0.12, PI * 1.76);
    const p2 = bisht.attributes.position; for (let i = 0; i < p2.count; i++) p2.setZ(i, p2.getZ(i) * 0.7); bisht.computeVertexNormals(); bisht.rotateY(PI);
    g.add(mesh(bisht, 'fabric', 0x5a3e26, 0, 0, 0, { side: 2 }));
    g.add(mesh(new THREE.TorusGeometry(0.2, 0.008, 4, 30, PI * 1.2).rotateX(PI / 2).rotateZ(0).scale(1, 1, 0.7), 'brass', 0xd0a040, 0, 1.4, 0));
  }
  const robeArm = kind === 'brown' ? 0x5a3e26 : robe;
  const arms = [];
  for (const s of [-1, 1]) { const a = arm(robeArm, skin, s); a.position.set(s * 0.215, 1.4, 0); a.rotation.z = s * 0.07; g.add(a); arms.push(a); }
  const feet = [];
  for (const s of [-1, 1]) { const f = foot(skin); f.position.set(s * 0.09, 0, 0); g.add(f); feet.push(f); }
  const h = head(skin, !abaya, abaya); h.position.set(0, 1.47, 0.0); g.add(h);
  if (abaya) {
    h.add(mesh(sph(0.118, 1, 1.12, 1.12, 16), 'fabric', 0x141213, 0, 0.14, -0.012));
    const dr = new THREE.CylinderGeometry(0.125, 0.25, 0.36, 20, 1, true, PI * 0.22, PI * 1.56); dr.translate(0, 0.0, -0.02);
    h.add(mesh(dr, 'fabric', 0x141213, 0, 0, 0, { side: 2 }));
    const nq = new THREE.SphereGeometry(1, 14, 8, PI * 0.15, PI * 0.7, PI * 0.5, PI * 0.38); nq.scale(0.1, 0.13, 0.112); nq.translate(0, 0.14, 0);
    h.add(mesh(nq, 'fabric', 0x141213, 0, 0, 0.002, { side: 2 }));
  } else shemagh(h, kind === 'red', true);
  // merge everything static into one mesh; limbs stay separate so they can animate
  flatten(g, [...arms, ...feet]);
  for (const a of arms) { flatten(a, [a.userData.elbow]); flatten(a.userData.elbow, []); }
  for (const f of feet) flatten(f, []);
  g.userData.arms = arms; g.userData.feet = feet;
  g.userData.kind = 'npc';
  g.traverse(o => { o.userData.root = g; });
  return g;
}

// walk pose shared by townspeople (phase t in radians, amount 0..1)
export function walkPose(g, t, amt) {
  const a = g.userData.arms, f = g.userData.feet; if (!a) return;
  const sw = Math.sin(t) * amt;
  a[0].rotation.x = sw * 0.45; a[1].rotation.x = -sw * 0.45;
  a[0].userData.elbow.rotation.x = -0.25 - Math.max(0, sw) * 0.35 * amt; a[1].userData.elbow.rotation.x = -0.25 - Math.max(0, -sw) * 0.35 * amt;
  if (f) { f[0].position.z = -sw * 0.2; f[1].position.z = sw * 0.2; f[0].position.y = Math.max(0, Math.cos(t)) * 0.04 * amt; f[1].position.y = Math.max(0, -Math.cos(t)) * 0.04 * amt; }
}

// Hunter: field uniform, vest, boots, red shemagh. Legs/arms are pivot groups (userData.legs / arms).
export function makeHunterBody(makeGun) {
  const g = new THREE.Group(), uni = 0x6b6a4a, vest = 0x3e4230;
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 0.12, 0.92, 0);
    leg.add(mesh(cap(0.085, 0.5), 'fabric', uni, 0, -0.38, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.15, 0.14, 0.28).translate(0, 0, 0.04), 'rubber', 0x3a2c20, 0, -0.84, 0)); // boot
    g.add(leg); legs.push(leg);
  }
  g.add(mesh(lathe([[0, 0.86], [0.2, 0.86], [0.22, 1.0], [0.24, 1.3], [0.26, 1.46], [0.18, 1.52], [0, 1.53]], 12).scale(1, 1, 0.68), 'fabric', uni));
  g.add(mesh(lathe([[0.2, 1.02], [0.25, 1.04], [0.27, 1.3], [0.27, 1.44], [0.2, 1.47]], 12).scale(1, 1, 0.72), 'fabric', vest, 0, 0, 0, { side: 2 }));
  for (const x of [-0.1, 0, 0.1]) g.add(mesh(new THREE.BoxGeometry(0.08, 0.1, 0.05), 'fabric', 0x34382a, x, 1.12, 0.19)); // pouches
  g.add(mesh(new THREE.BoxGeometry(0.46, 0.05, 0.32), 'rubber', 0x2a2620, 0, 0.92, 0)); // belt
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 0.3, 1.44, 0);
    arm.add(mesh(cap(0.07, 0.42), 'fabric', uni, 0, -0.26, 0));
    arm.add(mesh(sph(0.05, 1, 1.1, 1), 'rubber', 0x2a2620, 0, -0.52, 0)); // glove
    g.add(arm); arms.push(arm);
  }
  arms[0].rotation.set(-1.2, 0, 0.35); arms[1].rotation.set(-1.3, 0, 0);
  const h = head(0xc49270, true); h.position.set(0, 1.5, 0); g.add(h);
  shemagh(h, true, true);
  flatten(g, [...legs, ...arms]); for (const a of [...legs, ...arms]) flatten(a, []);
  if (makeGun) { const gun = makeGun(); gun.scale.setScalar(0.85); gun.position.set(0.16, 1.28, 0.3); g.add(gun); }
  g.userData.legs = legs; g.userData.arms = arms;
  return g;
}

// pigeon / bat (same rig: userData.wings)
export function makeBird(col, wingCol, bat = false) {
  const g = new THREE.Group();
  g.add(mesh(sph(0.08, 1, 0.9, 1.7, 10), 'feather', col));
  if (!bat) {
    g.add(mesh(sph(0.05, 1, 1, 1.05, 8), 'feather', col, 0, 0.05, 0.13));
    g.add(mesh(new THREE.ConeGeometry(0.012, 0.04, 5).rotateX(PI / 2), 'brass', 0x3a3030, 0, 0.045, 0.19));
    g.add(mesh(sph(0.04, 1, 0.85, 1, 8), 'feather', 0x6a8a7a, 0, 0.02, 0.09)); // iridescent neck
    const tail = new THREE.Shape(); tail.moveTo(-0.025, 0); tail.lineTo(0.025, 0); tail.lineTo(0.05, -0.13); tail.lineTo(-0.05, -0.13); tail.closePath();
    const t = mesh(new THREE.ShapeGeometry(tail).rotateX(-PI / 2), 'feather', wingCol, 0, 0.01, -0.12, { side: 2 }); g.add(t);
  } else g.add(mesh(sph(0.04, 1, 1, 1), 'feather', col, 0, 0.03, 0.12));
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(s * 0.04, 0.02, 0.02);
    const sh = new THREE.Shape();
    if (bat) { sh.moveTo(0, 0.06); sh.lineTo(0.12, 0.04); sh.lineTo(0.22, 0.06); sh.lineTo(0.2, -0.04); sh.lineTo(0.14, -0.02); sh.lineTo(0.1, -0.08); sh.lineTo(0.05, -0.03); sh.lineTo(0, -0.06); }
    else { sh.moveTo(0, 0.05); sh.quadraticCurveTo(0.16, 0.06, 0.3, -0.02); sh.lineTo(0.24, -0.05); sh.lineTo(0.18, -0.06); sh.lineTo(0.1, -0.08); sh.lineTo(0, -0.06); }
    sh.closePath();
    const geo = new THREE.ShapeGeometry(sh).rotateX(-PI / 2); if (s < 0) geo.scale(-1, 1, 1);
    w.add(mesh(geo, 'feather', wingCol, 0, 0, 0, { side: 2 }));
    g.add(w); wings.push(w);
  }
  flatten(g, wings); for (const w of wings) flatten(w, []);
  g.userData.wings = wings;
  g.traverse(o => { o.castShadow = false; });
  return g;
}

export function makeOwl() {
  const g = new THREE.Group();
  g.add(mesh(sph(0.15, 1, 1.35, 0.95, 12), 'feather', 0x8a7052, 0, 0.2, 0));
  g.add(mesh(sph(0.1, 1, 1.2, 0.5, 10), 'feather', 0xd8c8a8, 0, 0.18, 0.08)); // chest
  const head = new THREE.Group(); head.position.y = 0.42;
  head.add(mesh(sph(0.13, 1.05, 0.9, 0.95, 12), 'feather', 0x8a7052));
  head.add(mesh(sph(0.09, 1.3, 0.85, 0.4, 10), 'feather', 0xe0d4b8, 0, 0, 0.08)); // face disc
  const eyeM = { emissive: 0xffb020, emissiveIntensity: 1.5 };
  for (const x of [-0.045, 0.045]) { head.add(mesh(sph(0.026), 'glass', 0xffd060, x, 0.01, 0.115, eyeM)); head.add(mesh(sph(0.012), 'rubber', 0x050505, x, 0.01, 0.138)); }
  head.add(mesh(new THREE.ConeGeometry(0.014, 0.04, 5).rotateX(PI / 2 + 0.6), 'brass', 0x3a3020, 0, -0.03, 0.13));
  for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.025, 0.08, 4), 'feather', 0x6a5238, s * 0.08, 0.11, 0); e.rotation.z = -s * 0.4; head.add(e); }
  g.add(head); g.userData.head = head;
  for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.03, 0.02, 0.06), 'brass', 0x6a5a40, s * 0.05, 0.01, 0.04));
  flatten(g, [head]); flatten(head, []);
  return g;
}

// ================= REAL HUMAN MODEL (Sketchfab "3d model Saudi man :)" by mohmmad.mwolld, CC-BY) =================
// Rigged CC/UE4 skeleton, procedural walk cycle on the bones, shemagh + igal attached to the head bone.
import { GLTFLoader } from '../lib/loaders/GLTFLoader.js?v=26';
import { clone as skClone } from '../lib/utils/SkeletonUtils.js?v=26';
let HUMAN = null;
export async function loadHumans() {
  try {
    const g = await new GLTFLoader().loadAsync('models/man.glb');
    g.scene.traverse(o => {
      if (o.isMesh) {
        if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
        const m = o.material; const lm = new THREE.MeshStandardMaterial({ map: m.map, side: THREE.FrontSide, roughness: 0.88 }); aoOnly(lm);
        if (lm.map) lm.map.colorSpace = THREE.SRGBColorSpace;
        o.material = lm; o.castShadow = true;
      }
    });
    g.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g.scene);
    HUMAN = { scene: g.scene, height: box.max.y - box.min.y, minY: box.min.y };
  } catch (e) { console.warn('human model not loaded', e); HUMAN = null; }
}
export const hasHuman = () => !!HUMAN;

const BONES = { pelvis: 'pelvis', spine: 'spine_02', neck: 'neck_01', head: 'head', thighL: 'thigh_l', thighR: 'thigh_r', calfL: 'calf_l', calfR: 'calf_r', footL: 'foot_l', footR: 'foot_r', uarmL: 'upperarm_l', uarmR: 'upperarm_r', larmL: 'lowerarm_l', larmR: 'lowerarm_r', handL: 'hand_l', handR: 'hand_r' };
function findBone(root, base) { let f = null; root.traverse(o => { if (!f && o.isBone && (o.name === base || o.name.startsWith(base + '_0') || o.name.replace(/_\d+$/, '') === base)) f = o; }); return f; }

export function makeRealPerson(kind) {
  const inner = skClone(HUMAN.scene);
  const s = 1.76 / HUMAN.height;
  inner.scale.setScalar(s); inner.position.y = -HUMAN.minY * s;
  const g = new THREE.Group(); g.add(inner);
  g.updateMatrixWorld(true);
  const b = {}; for (const k in BONES) b[k] = findBone(inner, BONES[k]);
  // per-bone rest data: rest rotation, parent orientation (model space) and the rest direction towards the child bone
  const CHILD = { thighL: 'calfL', thighR: 'calfR', calfL: 'footL', calfR: 'footR', uarmL: 'larmL', uarmR: 'larmR', larmL: 'handL', larmR: 'handR' };
  const rig = {}, gq = new THREE.Quaternion(), pq = new THREE.Quaternion(), tv = new THREE.Vector3();
  g.getWorldQuaternion(gq); gq.invert();
  for (const k in b) {
    const bone = b[k]; if (!bone) continue;
    bone.parent.getWorldQuaternion(pq); const parentModel = gq.clone().multiply(pq);       // parent orientation in model space
    const r = { bone, rest: bone.quaternion.clone(), pInv: parentModel.clone().invert(), ax: new THREE.Vector3(1, 0, 0).applyQuaternion(parentModel.clone().invert()).normalize(), az: new THREE.Vector3(0, 0, 1).applyQuaternion(parentModel.clone().invert()).normalize(), ay: new THREE.Vector3(0, 1, 0).applyQuaternion(parentModel.clone().invert()).normalize() };
    const ch = CHILD[k] && b[CHILD[k]];
    if (ch) { const w0 = new THREE.Vector3(), w1 = new THREE.Vector3(); bone.getWorldPosition(w0); ch.getWorldPosition(w1); r.d0 = w1.sub(w0).applyQuaternion(gq).applyQuaternion(r.pInv).normalize(); }
    rig[k] = r;
  }
  // (no shemagh/ghutra: removed at Moe's request)
  g.userData.rig = rig; g.userData.kind = 'npc'; g.userData.real = true;
  g.traverse(o => { o.userData.root = g; if (o.isMesh) o.castShadow = true; });
  realWalk(g, 0, 0);
  return g;
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), av = new THREE.Vector3();
function setRot(r, ax, a, az, b2, ay, c) {
  if (!r) return;
  qa.setFromAxisAngle(r.ax, ax ? a : 0); qb.setFromAxisAngle(r.az, az ? b2 : 0); qa.multiply(qb);
  if (ay) { qb.setFromAxisAngle(r.ay, c); qa.multiply(qb); }
  r.bone.quaternion.copy(qa).multiply(r.rest);
}
// point a bone along a direction given in MODEL space (x = character's left, y = up, z = forward)
// (directions of child bones are expressed relative to the model too; parents are assumed near their rest pose)
function aim(r, x, y, z) {
  if (!r || !r.d0) return;
  av.set(x, y, z).normalize().applyQuaternion(r.pInv);
  qa.setFromUnitVectors(r.d0, av);
  r.bone.quaternion.copy(qa).multiply(r.rest);
}
// t: phase (radians), amt: 0 idle .. 1 walking
export function realWalk(g, t, amt, armsFree = true) {
  const R = g.userData.rig; if (!R) return;
  const s = Math.sin(t), c = Math.cos(t);
  aim(R.thighL, 0.04, -1, s * 0.42 * amt); aim(R.thighR, -0.04, -1, -s * 0.42 * amt);
  // knees bend while the leg swings forward
  aim(R.calfL, 0.0, -1, s * 0.42 * amt - Math.max(0, c) * 0.55 * amt - 0.03); aim(R.calfR, 0.0, -1, -s * 0.42 * amt - Math.max(0, -c) * 0.55 * amt - 0.03);
  if (armsFree) {
    const idle = Math.sin(performance.now() / 900) * 0.02 * (1 - amt);
    aim(R.uarmL, 0.16, -1, -s * 0.3 * amt + idle); aim(R.uarmR, -0.16, -1, s * 0.3 * amt - idle);
    aim(R.larmL, 0.1, -1, 0.25 + Math.max(0, -s) * 0.35 * amt); aim(R.larmR, -0.1, -1, 0.25 + Math.max(0, s) * 0.35 * amt);
  }
  setRot(R.spine, 0, 0, 0, 0, 1, s * 0.05 * amt);
}
// Hunter: the real model with a red shemagh, a dark vest and the rifle held at the chest.
export function makeRealHunter(makeGun) {
  const g = makeRealPerson('red');
  const vest = new THREE.LatheGeometry([[0.2, 1.0], [0.215, 1.05], [0.225, 1.25], [0.215, 1.4], [0.15, 1.46]].map(q => new THREE.Vector2(q[0], q[1])), 20);
  vest.scale(1, 1, 0.68);
  const vm = new THREE.Mesh(vest, mat('fabric', 0x3e4230, { side: 2 })); vm.castShadow = true; g.add(vm);
  for (const x of [-0.09, 0, 0.09]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.05), mat('fabric', 0x34382a)); p.position.set(x, 1.12, 0.16); g.add(p); }
  if (makeGun) { const gun = makeGun(); gun.scale.setScalar(0.85); gun.position.set(0.1, 1.22, 0.32); gun.rotation.y = -0.12; g.add(gun); }
  g.userData.hunter = true;
  realHunterPose(g, 0, 0);
  return g;
}
export function realHunterPose(g, t, amt) {
  realWalk(g, t, amt, false);
  const R = g.userData.rig; if (!R) return;
  // rifle at the chest: right hand on the grip, left hand under the handguard
  aim(R.uarmR, -0.35, -0.75, 0.45); aim(R.larmR, 0.75, 0.05, 0.65);
  aim(R.uarmL, 0.3, -0.65, 0.65); aim(R.larmL, -0.45, 0.12, 0.9);
}
