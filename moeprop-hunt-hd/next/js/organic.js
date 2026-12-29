// HD organic and vehicle geometry. Every builder returns a list of parts {geo, tex, col, opts}
// in local space (origin on the ground) so both props (Builder) and map scenery (World) can use them.
import * as THREE from 'three';
import { metersPerRepeat } from './textures.js?v=25';

const PI = Math.PI, W = 0xffffff;
const P = (geo, tex, col = W, opts) => ({ geo, tex, col, opts });
function rnd(seed) { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
const place = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)));

// tapered tube along a list of points. r(t) gives radius.
export function taperTube(pts, r, tex, radial = 8, seg = 10) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const pos = g.attributes.position, uv = g.attributes.uv, L = curve.getLength(), m = metersPerRepeat(tex);
  const R0 = r(0);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = curve.getPointAt(t), rr = r(t);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      pos.setXYZ(k, c.x + (pos.getX(k) - c.x) * rr, c.y + (pos.getY(k) - c.y) * rr, c.z + (pos.getZ(k) - c.z) * rr);
      uv.setXY(k, uv.getY(k) * 2 * PI * R0 / m, t * L / m);
    }
  }
  g.computeVertexNormals();
  return g;
}

// one arched frond: a folded strip along a bending spine. Length L, width Wd. Pointing +z from origin.
export function frondGeo(L, Wd, arch, droop, segs = 10) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, z = t * L * (1 - droop * 0.25 * t), y = Math.sin(t * PI * 0.55) * arch - t * t * droop * L;
    const w = Wd * Math.pow(Math.sin(PI * Math.min(1, t * 1.02 + 0.02)), 0.6) * 0.5, fold = w * 0.35;
    pos.push(-w, y + fold, z, 0, y, z, w, y + fold, z);
    uv.push(0, t, 0.5, t, 1, t);
    if (i < segs) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// irregular leafy blob
function blob(r, sx, sy, sz, seed, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail), R = rnd(seed), p = g.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3);
    if (!seen.has(key)) seen.set(key, 0.82 + R() * 0.32);
    const f = seen.get(key);
    p.setXYZ(i, p.getX(i) * f * sx, p.getY(i) * f * sy, p.getZ(i) * f * sz);
  }
  const m = metersPerRepeat('foliage'), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * PI * r * sx / m, uv.getY(i) * PI * r * sy / m);
  g.computeVertexNormals();
  return g;
}

// ---------------- DATE PALM ----------------
export function palm(h = 4.6, seed = 1, opts = {}) {
  const R = rnd(seed), out = [], lean = (R() - 0.5) * 0.5, lz = (R() - 0.5) * 0.4;
  const top = [lean * h * 0.35, h, lz * h * 0.35];
  const trunkPts = [[0, 0, 0], [lean * 0.05 * h, h * 0.3, lz * 0.05 * h], [lean * 0.18 * h, h * 0.65, lz * 0.18 * h], top];
  out.push(P(taperTube(trunkPts, t => (opts.r || 0.2) * (1.25 - 0.35 * t) * (t < 0.04 ? 1.35 : 1), 'bark', 10, 12), 'bark', W));
  // boot of old leaf bases under the crown
  const boot = new THREE.CylinderGeometry(0.3, 0.2, 0.7, 10, 1); place(boot, top[0], h - 0.25, top[2]);
  out.push(P(boot, 'bark', 0xc8a880));
  const sway = { alpha: 0.5, sway: 1 };
  const n = opts.fronds || 18;
  for (let i = 0; i < n; i++) {
    const tier = i % 3, a = i * 2.39996 + R() * 0.3;
    const L = (opts.len || 2.6) * (0.85 + R() * 0.3) * (tier === 2 ? 0.8 : 1);
    const pitch = tier === 0 ? -0.75 : tier === 1 ? -0.3 : 0.2;
    const g = frondGeo(L, 0.9, 0.4 + tier * 0.1, 0.18 + tier * 0.12);
    place(g, top[0], h + 0.15 - tier * 0.12, top[2], pitch, a, (R() - 0.5) * 0.4);
    out.push(P(g, 'frond', W, sway));
  }
  // dry skirt of drooping dead fronds
  for (let i = 0; i < (opts.dry ?? 6); i++) {
    const a = i * 1.1 + R(); const g = frondGeo(1.7 + R() * 0.4, 0.6, 0.05, 0.6);
    place(g, top[0], h - 0.35, top[2], 0.6 + R() * 0.3, a, 0);
    out.push(P(g, 'frondDry', W, { alpha: 0.5 }));
  }
  // date bunches
  if (opts.dates !== false) for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + 0.4, x = top[0] + Math.cos(a) * 0.35, z = top[2] + Math.sin(a) * 0.35;
    const stalk = new THREE.CylinderGeometry(0.02, 0.025, 0.6, 4); place(stalk, x, h - 0.3, z, 0, 0, Math.cos(a) * 0.5);
    out.push(P(stalk, 'trunk', 0xd09a40));
    const b = blob(0.18, 1, 1.4, 1, seed * 7 + i, 1); place(b, x + Math.cos(a) * 0.12, h - 0.65, z + Math.sin(a) * 0.12);
    out.push(P(b, 'dates', i % 2 ? 0xc06018 : 0xd8a030));
  }
  return out;
}

// small potted palm (crown only, short trunk)
export function pottedPalm(seed = 3) {
  const out = palm(1.0, seed, { r: 0.06, fronds: 11, len: 0.8, dry: 0, dates: false });
  return out;
}

// ---------------- ACACIA (SAMR) ----------------
export function acacia(seed = 5, s = 1) {
  const R = rnd(seed), out = [];
  out.push(P(taperTube([[0, 0, 0], [0.05, 0.6 * s, 0], [0.12, 1.2 * s, 0.05]], t => 0.17 * s * (1 - 0.3 * t), 'trunk', 7, 6), 'trunk', 0x9a8068));
  const crowns = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + R() * 0.5, d = (1.0 + R() * 0.7) * s, hy = (2.0 + R() * 0.6) * s;
    const end = [Math.cos(a) * d, hy, Math.sin(a) * d];
    out.push(P(taperTube([[0.12, 1.15 * s, 0.05], [end[0] * 0.45, 1.5 * s + R() * 0.2, end[2] * 0.45], end], t => 0.09 * s * (1 - 0.6 * t), 'trunk', 5, 6), 'trunk', 0x9a8068));
    crowns.push(end);
  }
  // flat umbrella canopy made from clumps
  for (let i = 0; i < 9; i++) {
    const c = crowns[i % crowns.length], a = R() * PI * 2, d = R() * 0.9 * s;
    const g = blob((0.75 + R() * 0.4) * s, 1.2, 0.38, 1.2, seed * 13 + i);
    place(g, c[0] + Math.cos(a) * d, c[1] + 0.15 * s + R() * 0.15, c[2] + Math.sin(a) * d);
    out.push(P(g, 'foliage', 0xc8d098, { sway: 0.35 }));
  }
  return out;
}

export function bush(seed = 9, s = 1) {
  const R = rnd(seed), out = [];
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + R(), d = R() * 0.35 * s; const g = blob((0.35 + R() * 0.2) * s, 1, 0.75, 1, seed * 3 + i); place(g, Math.cos(a) * d, 0.28 * s, Math.sin(a) * d); out.push(P(g, 'foliage', i % 2 ? 0xb8b080 : 0xd0c890, { sway: 0.4 })); }
  return out;
}

// ---------------- VEHICLES ----------------
function extrudeSide(pts, width, bevel = 0.05, holes = []) {
  const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) sh.holes.push(h);
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 });
  // profile drawn in (z,y); extrusion along +z -> rotate so profile x becomes world z, depth becomes world x
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-PI / 2);
  // planar UVs scaled to world size
  const m = metersPerRepeat('paint'), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / m, uv.getY(i) / m);
  return g;
}
// side profile with wheel arches carved from the bottom edge
function bodyProfile(z0, z1, yb, top, arches) {
  const pts = [[z0, yb]];
  for (const [zc, r] of arches.slice().sort((a, b) => a[0] - b[0])) { const seg = 10; for (let i = 0; i <= seg; i++) { const a = PI - i / seg * PI; pts.push([zc + Math.cos(a) * r, yb + Math.sin(a) * r * 0.95]); } }
  pts.push([z1, yb]);
  for (const p of top) pts.push(p);
  return pts;
}
function wheel(x, y, z, r = 0.4, side = 1, rimCol = 0xc8c8c8) {
  const out = [];
  const tp = [[r * 0.62, -0.12], [r * 0.9, -0.13], [r, -0.09], [r * 1.0, 0.09], [r * 0.9, 0.13], [r * 0.62, 0.12]];
  const tire = new THREE.LatheGeometry(tp.map(p => new THREE.Vector2(p[0], p[1])), 18);
  tire.rotateZ(PI / 2); tire.translate(x, y, z); out.push(P(tire, 'tread', W));
  const rim = new THREE.LatheGeometry([[0, 0.1], [r * 0.25, 0.11], [r * 0.5, 0.06], [r * 0.6, 0.1], [r * 0.62, -0.1]].map(p => new THREE.Vector2(p[0], p[1] * side)), 14);
  rim.rotateZ(PI / 2); rim.translate(x, y, z); out.push(P(rim, 'chrome', rimCol));
  for (let i = 0; i < 6; i++) { const sp = new THREE.BoxGeometry(0.03, r * 0.95, 0.06); sp.translate(0, 0, 0); place(sp, x + side * 0.1, y, z, i * PI / 3, 0, 0); out.push(P(sp, 'chrome', rimCol)); }
  return out;
}
function quad(a, b, c, d) { // flat quad (window glass)
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.computeVertexNormals(); return g;
}
const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => place(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
const glassCol = 0x2c3a46, GL = { side: 2 };

// Double-cab style pickup (Hilux-like) along +z, 5.2 m long.
export function pickupTruck(col = 0xe6e6e2, seed = 1) {
  const out = [], Wd = 1.82, yb = 0.42;
  // lower body: bed floor at 0.85 at the back, front body to 1.12 with sloping hood
  const lower = bodyProfile(-2.6, 2.6, yb, [[2.62, 0.62], [2.6, 0.95], [2.45, 1.1], [1.3, 1.18], [-0.55, 1.18], [-0.55, 0.88], [-2.6, 0.88]], [[1.6, 0.5], [-1.6, 0.5]]);
  lower.reverse();
  out.push(P(extrudeSide(lower, Wd, 0.06), 'paint', col));
  // cab
  const cab = [[-0.55, 1.14], [1.3, 1.14], [0.6, 1.86], [-0.42, 1.88], [-0.55, 1.75]].reverse();
  out.push(P(extrudeSide(cab, Wd - 0.12, 0.06), 'paint', col));
  // windows: side (front + rear door), windshield, rear
  for (const s of [-1, 1]) {
    const x = s * (Wd / 2 - 0.04);
    out.push(P(quad([x, 1.22, 1.15], [x, 1.22, 0.33], [x, 1.78, 0.33], [x, 1.78, 0.6]), 'glass', glassCol, GL));
    out.push(P(quad([x, 1.22, 0.23], [x, 1.22, -0.45], [x, 1.78, -0.4], [x, 1.78, 0.23]), 'glass', glassCol, GL));
    out.push(P(box(0.02, 0.62, 0.05, x * 1.01, 1.12 + 0.12, 0.28), 'paint', col));
    out.push(P(box(0.05, 0.035, 0.16, x * 1.02, 1.02, 0.62), 'chrome', W)); // handles
    out.push(P(box(0.05, 0.035, 0.16, x * 1.02, 1.02, -0.18), 'chrome', W));
    out.push(P(box(0.02, 0.5, 0.012, x * 1.01, 0.82, 0.28), 'rubber', 0x222222)); // door gap
    out.push(P(box(0.02, 0.5, 0.012, x * 1.01, 0.82, 1.18), 'rubber', 0x222222));
    out.push(P(box(0.14, 0.1, 0.18, x + s * 0.1, 1.3, 1.1), 'paint', col)); // mirror
    out.push(P(box(0.12, 0.05, 2.0, s * 0.95, 0.47, 0.35), 'rubber', 0x2a2a2a)); // side step
    out.push(P(box(0.06, 0.32, 2.05, s * (Wd / 2 - 0.03), 1.04, -1.57), 'paint', col)); // bed walls
  }
  out.push(P(quad([-0.82, 1.2, 1.26], [0.82, 1.2, 1.26], [0.78, 1.8, 0.66], [-0.78, 1.8, 0.66]), 'glass', glassCol, GL));
  out.push(P(quad([0.78, 1.25, -0.57], [-0.78, 1.25, -0.57], [-0.74, 1.76, -0.57], [0.74, 1.76, -0.57]), 'glass', glassCol, GL));
  out.push(P(box(Wd - 0.06, 0.4, 0.06, 0, 1.04, -2.58), 'paint', col)); // tailgate
  out.push(P(box(Wd - 0.2, 0.02, 2.0, 0, 0.89, -1.57), 'rubber', 0x2a2a2a)); // bed liner
  // front: grille, lights, bumpers
  out.push(P(box(1.1, 0.26, 0.06, 0, 0.86, 2.6), 'rubber', 0x1a1a1c));
  for (let i = 0; i < 4; i++) out.push(P(box(1.1, 0.025, 0.07, 0, 0.76 + i * 0.065, 2.61), 'chrome', W));
  for (const s of [-1, 1]) {
    out.push(P(box(0.32, 0.13, 0.06, s * 0.72, 0.93, 2.58), 'glass', 0xfff4d8, { emissive: 0x6a6040 }));
    out.push(P(box(0.08, 0.3, 0.05, s * 0.86, 0.95, -2.62), 'glass', 0xc02020, { emissive: 0x400808 }));
  }
  out.push(P(box(Wd + 0.04, 0.2, 0.16, 0, 0.55, 2.64), 'chrome', 0xd8d8d8));
  out.push(P(box(Wd + 0.04, 0.16, 0.14, 0, 0.55, -2.64), 'rubber', 0x2a2a2a));
  out.push(P(box(0.32, 0.14, 0.02, 0, 0.55, -2.72), 'paper', W)); // plate
  // wheels
  for (const [x, z] of [[0.82, 1.6], [-0.82, 1.6], [0.82, -1.6], [-0.82, -1.6]]) out.push(...wheel(x, 0.41, z, 0.41, x > 0 ? 1 : -1));
  // undercarriage shadow block
  out.push(P(box(1.5, 0.12, 4.6, 0, 0.36, 0), 'rubber', 0x1a1a1a));
  return out;
}

// family sedan (older Saudi family car look)
export function sedan(col = 0x5a6a7a) {
  const out = [], Wd = 1.8, yb = 0.36;
  const lower = bodyProfile(-2.45, 2.45, yb, [[2.48, 0.55], [2.45, 0.85], [2.3, 0.95], [1.2, 1.0], [-1.5, 1.0], [-2.35, 0.98], [-2.48, 0.82], [-2.47, 0.5]], [[1.5, 0.42], [-1.5, 0.42]]).reverse();
  out.push(P(extrudeSide(lower, Wd, 0.07), 'paint', col));
  const cab = [[-1.45, 0.97], [1.15, 0.97], [0.45, 1.5], [-0.85, 1.52], [-1.45, 1.05]].reverse();
  out.push(P(extrudeSide(cab, Wd - 0.14, 0.07), 'paint', col));
  for (const s of [-1, 1]) {
    const x = s * (Wd / 2 - 0.05);
    out.push(P(quad([x, 1.03, 1.0], [x, 1.03, 0.0], [x, 1.44, 0.0], [x, 1.44, 0.5]), 'glass', glassCol, GL));
    out.push(P(quad([x, 1.03, -0.08], [x, 1.03, -1.25], [x, 1.4, -0.85], [x, 1.44, -0.08]), 'glass', glassCol, GL));
    out.push(P(box(0.05, 0.035, 0.15, x * 1.03, 0.88, 0.5), 'chrome', W)); out.push(P(box(0.05, 0.035, 0.15, x * 1.03, 0.88, -0.6), 'chrome', W));
    out.push(P(box(0.13, 0.09, 0.16, x + s * 0.09, 1.08, 0.95), 'paint', col));
    out.push(P(box(0.02, 0.04, 4.6, x * 1.04, 0.62, 0), 'chrome', W));
  }
  out.push(P(quad([-0.8, 1.0, 1.12], [0.8, 1.0, 1.12], [0.72, 1.49, 0.5], [-0.72, 1.49, 0.5]), 'glass', glassCol, GL));
  out.push(P(quad([0.8, 1.0, -1.42], [-0.8, 1.0, -1.42], [-0.72, 1.48, -0.9], [0.72, 1.48, -0.9]), 'glass', glassCol, GL));
  out.push(P(box(1.0, 0.18, 0.06, 0, 0.75, 2.47), 'chrome', W));
  for (const s of [-1, 1]) { out.push(P(box(0.34, 0.12, 0.06, s * 0.68, 0.78, 2.45), 'glass', 0xfff4d8, { emissive: 0x6a6040 })); out.push(P(box(0.36, 0.12, 0.05, s * 0.62, 0.86, -2.47), 'glass', 0xc02020, { emissive: 0x400808 })); }
  out.push(P(box(Wd + 0.02, 0.14, 0.14, 0, 0.48, 2.5), 'chrome', 0xd0d0d0)); out.push(P(box(Wd + 0.02, 0.14, 0.14, 0, 0.48, -2.5), 'chrome', 0xd0d0d0));
  for (const [x, z] of [[0.8, 1.5], [-0.8, 1.5], [0.8, -1.5], [-0.8, -1.5]]) out.push(...wheel(x, 0.34, z, 0.34, x > 0 ? 1 : -1, 0xb8b8b8));
  out.push(P(box(1.5, 0.1, 4.3, 0, 0.3, 0), 'rubber', 0x1a1a1a));
  return out;
}

// kids ride-on car (scaled sedan look-alike, bright plastic)
export function toyCar() {
  const out = sedan(0xd02a2a).map(p => { const g = p.geo.clone(); g.scale(0.22, 0.24, 0.2); return P(g, p.tex === 'paint' ? 'plastic' : p.tex, p.col, p.opts); });
  return out;
}

// ---------------- RIFLE (hunter) ----------------
// along +z (muzzle forward), origin at the pistol grip top. ~0.9 m long.
export function rifle() {
  const out = [], gm = 0x66635c, pol = 0x9a8866, blk = 0x4a4844;
  const side = (pts, w, tex, col, bevel = 0.006) => { const g = extrudeSide(pts.slice().reverse(), w, bevel); out.push(P(g, tex, col)); return g; };
  // receiver
  side([[-0.12, -0.03], [0.2, -0.03], [0.22, 0.0], [0.22, 0.06], [-0.1, 0.07], [-0.14, 0.04]], 0.06, 'gunmetal', gm);
  // stock
  side([[-0.12, 0.05], [-0.38, 0.06], [-0.4, 0.035], [-0.4, -0.1], [-0.36, -0.12], [-0.3, -0.06], [-0.12, -0.02]], 0.05, 'polymer', pol);
  out.push(P(box(0.052, 0.16, 0.02, 0, -0.025, -0.405), 'rubber', blk));
  // pistol grip
  side([[-0.02, -0.03], [0.04, -0.03], [0.02, -0.15], [-0.04, -0.16], [-0.05, -0.14]], 0.04, 'polymer', pol);
  // curved magazine
  const mag = []; for (let i = 0; i <= 8; i++) { const t = i / 8; mag.push([0.1 + t * 0.07, -0.03 - t * 0.19 + t * t * 0.03]); }
  const back = mag.map(([z, y]) => [z + 0.06, y + 0.005]).reverse();
  side([...mag, ...back], 0.035, 'gunmetal', blk);
  // trigger guard
  out.push(P(box(0.012, 0.012, 0.07, 0, -0.055, 0.03), 'gunmetal', gm));
  // handguard with vents
  const hg = new THREE.CylinderGeometry(0.032, 0.032, 0.28, 10); hg.rotateX(PI / 2); hg.translate(0, 0.025, 0.36); out.push(P(hg, 'polymer', pol));
  for (let i = 0; i < 5; i++) out.push(P(box(0.07, 0.012, 0.015, 0, 0.025, 0.25 + i * 0.05), 'gunmetal', blk));
  // barrel, front sight, muzzle
  const br = new THREE.CylinderGeometry(0.011, 0.011, 0.24, 8); br.rotateX(PI / 2); br.translate(0, 0.025, 0.62); out.push(P(br, 'gunmetal', gm));
  const mz = new THREE.CylinderGeometry(0.018, 0.016, 0.06, 8); mz.rotateX(PI / 2); mz.translate(0, 0.025, 0.76); out.push(P(mz, 'gunmetal', blk));
  out.push(P(box(0.012, 0.05, 0.02, 0, 0.065, 0.5), 'gunmetal', blk));
  // rail + scope
  out.push(P(box(0.03, 0.015, 0.3, 0, 0.078, 0.05), 'gunmetal', blk));
  const sc = new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12); sc.rotateX(PI / 2); sc.translate(0, 0.12, 0.05); out.push(P(sc, 'gunmetal', blk));
  for (const z of [-0.06, 0.16]) { const b = new THREE.CylinderGeometry(0.03, 0.026, 0.05, 12); b.rotateX(PI / 2); b.translate(0, 0.12, z); out.push(P(b, 'gunmetal', blk)); }
  for (const z of [-0.02, 0.1]) out.push(P(box(0.02, 0.04, 0.015, 0, 0.098, z), 'gunmetal', blk));
  const lens = new THREE.CircleGeometry(0.024, 12); lens.translate(0, 0.12, 0.186); out.push(P(lens, 'glass', 0x66e0ff, { emissive: 0x2288aa }));
  // sling loop + charging handle
  out.push(P(box(0.01, 0.02, 0.03, 0.04, 0.03, 0.12), 'gunmetal', gm));
  return out;
}
