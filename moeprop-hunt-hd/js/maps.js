// The three maps. Each returns a World with geometry, colliders, prop spots and spawns.
import * as THREE from 'three';
import { World } from './world.js?v=23';
import { mat } from './materials.js?v=23';
import { scaleUV, groundMat } from './materials.js?v=23';
import { metersPerRepeat } from './textures.js?v=23';
import { palm, sedan } from './organic.js?v=23';
import { hasModel, modelParts } from './models.js?v=23';

// HD scenery helper: drop a list of organic parts into the world at (x,y,z) rotated by ry
function scenery(W, parts, x, y, z, ry = 0) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
  for (const p of parts) W.geo(p.geo.clone().applyMatrix4(m), p.tex, p.col, p.opts || {});
}
// weathered boulder: subdivided icosahedron with layered noise (shared vertices move together)
function rockGeo(r, rnd) {
  const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position, mv = new Map(), ph = [rnd() * 9, rnd() * 9, rnd() * 9];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = x.toFixed(3) + ',' + y.toFixed(3) + ',' + z.toFixed(3);
    if (!mv.has(k)) { const nx = x / r, ny = y / r, nz = z / r; let f = 1 + 0.16 * Math.sin(nx * 3.1 + ph[0]) * Math.sin(nz * 2.7 + ph[1]) + 0.08 * Math.sin(ny * 6.3 + nx * 4.1 + ph[2]) + 0.04 * Math.sin(nx * 11 + nz * 9); if (ny > 0.55) f *= 0.92; mv.set(k, f); }
    const f = mv.get(k); p.setXYZ(i, x * f, y * f, z * f);
  }
  g.computeVertexNormals(); return g;
}
// scanned rock model placed in the world (visual); s = height in metres
function realRock(W, name, x, y, z, s, ry = 0, sx = 1, sz = 1, tint = 0xffffff) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s * sx, s, s * sz));
  for (const p of modelParts(name)) { let mt = p.material; if (tint !== 0xffffff) { const key = name + tint; mt = (realRock.c = realRock.c || {})[key] || (realRock.c[key] = Object.assign(p.material.clone(), {})); mt.color.set(tint); }
    W.geo(p.geo.clone().applyMatrix4(m), 'mdl', 0xffffff, { material: mt, collide: false }); }
}
// natural rock mass over a box collider: subdivided block, rounded edges, strata and noise displacement
function rockMass(W, x0, z0, x1, z1, y0, y1, seed = 1) {
  const w = x1 - x0, d = z1 - z0, h = y1 - y0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, cy = (y0 + y1) / 2;
  const g = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.round(w / 0.7)), Math.max(2, Math.round(h / 0.6)), Math.max(2, Math.round(d / 0.7)));
  const p = g.attributes.position, nm = g.attributes.normal, uv = g.attributes.uv, mpr = metersPerRepeat('rock');
  const hsh = (a, b, c) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719 + seed * 4.1) * 43758.5453; return v - Math.floor(v); };
  const vn = (x, y, z) => { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz; const s3 = t => t * t * (3 - 2 * t); const u = s3(fx), v = s3(fy), q = s3(fz);
    const L = (a, b, t) => a + (b - a) * t; return L(L(L(hsh(ix, iy, iz), hsh(ix + 1, iy, iz), u), L(hsh(ix, iy + 1, iz), hsh(ix + 1, iy + 1, iz), u), v), L(L(hsh(ix, iy, iz + 1), hsh(ix + 1, iy, iz + 1), u), L(hsh(ix, iy + 1, iz + 1), hsh(ix + 1, iy + 1, iz + 1), u), v), q); };
  const fb = (x, y, z) => vn(x * 0.35, y * 0.35, z * 0.35) * 0.6 + vn(x * 0.9, y * 0.9, z * 0.9) * 0.28 + vn(x * 2.1, y * 2.1, z * 2.1) * 0.12;
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i), ly = p.getY(i), lz = p.getZ(i), X = lx + cx, Y = ly + cy, Z = lz + cz;
    const nx = nm.getX(i), ny = nm.getY(i), nz = nm.getZ(i);
    if (Math.abs(nx) > 0.5) uv.setXY(i, Z / mpr, Y / mpr); else if (Math.abs(nz) > 0.5) uv.setXY(i, X / mpr, Y / mpr); else uv.setXY(i, X / mpr, Z / mpr);
    const key = lx.toFixed(3) + ',' + ly.toFixed(3) + ',' + lz.toFixed(3);
    if (!map.has(key)) {
      // rounded block: blend towards an ellipsoid near edges, then strata + noise, mostly inwards
      const ex = Math.abs(lx) / (w / 2), ey = Math.abs(ly) / (h / 2), ez = Math.abs(lz) / (d / 2);
      const edge = Math.max(0, Math.min(ex, ez) - 0.7) / 0.3 + (ly > 0 ? Math.max(0, ey - 0.75) / 0.25 * Math.max(ex, ez) : 0);
      const n = fb(X, Y, Z), strata = Math.sin(Y * 2.2 + n * 3.0) * 0.18;
      const inw = -0.75 * Math.min(1, edge) - 0.15 + (n - 0.5) * 1.1 + strata;
      const top = ly > h / 2 - 0.01 ? (n - 0.5) * 0.9 - 0.2 : 0;
      map.set(key, [Math.min(0.25, inw), top]);
    }
    const [k, t] = map.get(key);
    const dx = Math.abs(lx) > w / 2 - 0.01 ? Math.sign(lx) * k : 0, dz = Math.abs(lz) > d / 2 - 0.01 ? Math.sign(lz) * k : 0;
    const dy = ly > h / 2 - 0.01 ? t : ly < -h / 2 + 0.01 ? 0 : 0;
    p.setXYZ(i, lx + dx, ly + dy, lz + dz);
  }
  g.computeVertexNormals(); g.translate(cx, cy, cz);
  W.geo(g, 'rock', 0xffffff, { collide: false });
  W.addCollider(x0 + 0.25, y0, z0 + 0.25, x1 - 0.25, y1 - 0.25, z1 - 0.25);
}
function realParts(name, opts) { return modelParts(name, opts).map(p => ({ geo: p.geo, tex: 'mdl', col: 0xffffff, opts: { material: p.material, collide: false } })); }
function palmTree(W, x, z, h, seed) { scenery(W, hasModel('tallpalm') ? realParts('tallpalm', { height: h + 1.6 }) : palm(h, seed), x, 0, z, seed); W.addCollider(x - 0.25, 0, z - 0.25, x + 0.25, h, z + 0.25); }

const FH = 3.4, T = 0.3, DH = 2.4;
const ST = { n: 12, rise: FH / 12, run: 0.32, w: 1.4 };

export const MAPS = {
  balad: { ar: 'حارة البلد', en: 'Al-Balad Alley', build: buildBalad },
  camp: { ar: 'الكشتة', en: 'Desert Camp', build: buildCamp },
  majlis: { ar: 'بيت المجلس', en: 'Old Majlis House', build: buildMajlis },
};

// ---------- generic building ----------
// spec: x0,z0,x1,z1, floors, tex, col, doors{f:[{s,a,b,h}]}, parts[{f, x? | z?, a,b, gaps}], stairs[{f,x,z,dir}], roofAccess, parapet, floorTex
function building(W, s) {
  const tex = s.tex || 'coral', col = s.col || 0xffffff;
  const floorTex = s.floorTex || 'tiles';
  const holes = {}; // slab index -> holes
  for (const st of (s.stairs || [])) {
    const r = W.stairs(st.x, st.z, st.f * FH, st.dir, ST.n, ST.rise, ST.run, ST.w, 'wood', 0xb08860);
    (holes[st.f + 1] = holes[st.f + 1] || []).push({ x0: r.x0 - 0.05, z0: r.z0 - 0.05, x1: r.x1 + 0.05, z1: r.z1 + 0.05 });
  }
  for (let f = 0; f < s.floors; f++) {
    const y0 = f * FH, d = (s.doors && s.doors[f]) || [];
    const gaps = side => d.filter(g => g.s === side).map(g => ({ a: g.a, b: g.b, h: g.h || DH }));
    W.wallX(s.x0, s.x1, s.z0 + T / 2, y0, FH, T, tex, col, gaps('s'));
    W.wallX(s.x0, s.x1, s.z1 - T / 2, y0, FH, T, tex, col, gaps('n'));
    W.wallZ(s.z0 + T, s.z1 - T, s.x0 + T / 2, y0, FH, T, tex, col, gaps('w'));
    W.wallZ(s.z0 + T, s.z1 - T, s.x1 - T / 2, y0, FH, T, tex, col, gaps('e'));
    for (const p of (s.parts || [])) {
      if (p.f !== undefined && p.f !== f) continue;
      const pg = (p.gaps || []).map(g => ({ a: g[0], b: g[1], h: DH }));
      if (p.x !== undefined) W.wallZ(p.a, p.b, p.x, y0, FH, 0.2, 'plaster', 0xffffff, pg);
      else W.wallX(p.a, p.b, p.z, y0, FH, 0.2, 'plaster', 0xffffff, pg);
    }
    // floor finish
    if (f === 0) W.bx(s.x0 + T, 0, s.z0 + T, s.x1 - T, 0.04, s.z1 - T, floorTex, 0xffffff, { collide: false });
    else W.slab(s.x0 + T, s.z0 + T, s.x1 - T, s.z1 - T, y0, 0.25, floorTex, 0xffffff, holes[f] || []);
  }
  const top = s.floors * FH;
  W.slab(s.x0, s.z0, s.x1, s.z1, top, 0.3, s.roofTex || 'plaster', 0xe8dcc8, s.roofAccess ? (holes[s.floors] || []) : []);
  if (s.parapet !== false) {
    const ph = s.parapet || 0.9, pg = side => (s.pgaps || []).filter(g => g.s === side).map(g => ({ a: g.a, b: g.b, h: 99 }));
    W.wallX(s.x0, s.x1, s.z0 + 0.125, top, ph, 0.25, tex, col, pg('s'));
    W.wallX(s.x0, s.x1, s.z1 - 0.125, top, ph, 0.25, tex, col, pg('n'));
    W.wallZ(s.z0 + 0.25, s.z1 - 0.25, s.x0 + 0.125, top, ph, 0.25, tex, col, pg('w'));
    W.wallZ(s.z0 + 0.25, s.z1 - 0.25, s.x1 - 0.125, top, ph, 0.25, tex, col, pg('e'));
  }
  if (s.roofAccess && holes[s.floors]) {
    // little stair hut over the roof opening
    for (const h of holes[s.floors]) {
      W.bx(h.x0 - 0.2, top, h.z0 - 0.2, h.x0, top + 2.6, h.z1 + 0.2, tex, col);
      W.bx(h.x1, top, h.z0 - 0.2, h.x1 + 0.2, top + 2.6, h.z1 + 0.2, tex, col);
      W.bx(h.x0 - 0.2, top + 2.6, h.z0 - 0.2, h.x1 + 0.2, top + 2.85, h.z1 + 0.2, tex, col);
    }
  }
  return top;
}

// solid block with decor (not enterable)
function block(W, x0, z0, x1, z1, h, tex = 'coral', col = 0xffffff) {
  W.bx(x0, 0, z0, x1, h, z1, tex, col);
  W.bx(x0 - 0.1, h, z0 - 0.1, x1 + 0.1, h + 0.25, z1 + 0.1, 'plaster', 0xe8dcc8);
}
// Rawasheen (wooden lattice bay window) on a facade. side normal: 'n','s','e','w'. at: plane coordinate of facade
function rawshan(W, side, at, a, b, y, h = 2.2, depth = 0.55) {
  const o = { collide: false };
  if (side === 'n' || side === 's') {
    const z0 = side === 'n' ? at : at - depth, z1 = side === 'n' ? at + depth : at;
    W.bx(a, y, z0, b, y + h, z1, 'lattice', 0xffffff, o);
    W.bx(a - 0.1, y - 0.25, z0 - 0.05, b + 0.1, y, z1 + 0.05, 'wood', 0x7a4a2a, o);
    W.bx(a - 0.1, y + h, z0 - 0.08, b + 0.1, y + h + 0.3, z1 + 0.08, 'wood', 0x6a3a1a, o);
  } else {
    const x0 = side === 'e' ? at : at - depth, x1 = side === 'e' ? at + depth : at;
    W.bx(x0, y, a, x1, y + h, b, 'lattice', 0xffffff, o);
    W.bx(x0 - 0.05, y - 0.25, a - 0.1, x1 + 0.05, y, b + 0.1, 'wood', 0x7a4a2a, o);
    W.bx(x0 - 0.08, y + h, a - 0.1, x1 + 0.08, y + h + 0.3, b + 0.1, 'wood', 0x6a3a1a, o);
  }
}
function doorPanel(W, side, at, a, b, h = 2.3) {
  const o = { collide: false };
  if (side === 'n') W.bx(a, 0, at, b, h, at + 0.06, 'door', 0xffffff, o);
  if (side === 's') W.bx(a, 0, at - 0.06, b, h, at, 'door', 0xffffff, o);
  if (side === 'e') W.bx(at, 0, a, at + 0.06, h, b, 'door', 0xffffff, o);
  if (side === 'w') W.bx(at - 0.06, 0, a, at, h, b, 'door', 0xffffff, o);
}
function wallLamp(W, x, y, z) {
  (W.lamps = W.lamps || []).push([x, y + 0.1, z + (z > 0 ? -0.5 : 0.5)]);
  W.box(x, y, z, 0.18, 0.26, 0.18, 'glass', 0xffd090, { collide: false, emissive: 0xffa040, emissiveIntensity: 1.2, noShadow: true });
  W.box(x, y + 0.26, z, 0.24, 0.06, 0.24, 'metal', 0x2a2420, { collide: false, noShadow: true });
  W.box(x, y - 0.04, z, 0.22, 0.04, 0.22, 'metal', 0x2a2420, { collide: false, noShadow: true });
  W.box(x, y + 0.32, z + (z > 0 ? 0.12 : -0.12), 0.04, 0.04, 0.3, 'metal', 0x2a2420, { collide: false, noShadow: true });
}

// ====================================================================
function buildBalad() {
  const W = new World();
  W.bounds = [-49, -39, 49, 39];
  W.env = { sky: 0xe9b385, fog: [0xeab88e, 45, 150], sunCol: 0xffc88e, sunInt: 3.0, sunDir: [-0.75, 0.5, 0.35], hemiSky: 0xc4cde6, hemiGround: 0xa07850, hemiInt: 1.55 };
  // ground
  W.bx(-60, -1, -50, 60, 0, 50, 'cobble');
  // perimeter backdrop
  block(W, -60, -50, 60, -39, 13); block(W, -60, 39, 60, 50, 13);
  block(W, -60, -39, -49, 39, 13); block(W, 49, -39, 60, 39, 13);
  for (let x = -44; x < 46; x += 9) { rawshan(W, 'n', -39, x, x + 3, 4.5); rawshan(W, 's', 39, x + 2, x + 5, 5); }
  for (let z = -34; z < 36; z += 10) { rawshan(W, 'e', -49, z, z + 3, 5); rawshan(W, 'w', 49, z + 3, z + 6, 4.5); }

  // ---- N1 (enterable, 2 floors) ----
  building(W, { x0: -48, z0: 5, x1: -20, z1: 20, floors: 2, roofAccess: true, pgaps: [{ s: 'e', a: 11.5, b: 13.3 }],
    doors: { 0: [{ s: 's', a: -36, b: -34.6 }, { s: 'e', a: 10, b: 11.4 }, { s: 'n', a: -30, b: -28.6 }], 1: [] },
    parts: [{ x: -34, a: 5.3, b: 19.7, gaps: [[14, 15.4]] }],
    stairs: [{ f: 0, x: -46.5, z: 8, dir: '+z' }, { f: 1, x: -22, z: 8, dir: '+z' }] });
  rawshan(W, 's', 5, -44, -40, FH + 0.6); rawshan(W, 's', 5, -30, -26, FH + 0.6); rawshan(W, 'e', -20, 14, 17, FH + 0.6);
  doorPanel(W, 's', 5, -33, -31.6);
  // ---- N2 (souq shops + upper floor) ----
  building(W, { x0: -16, z0: 5, x1: 6, z1: 24, floors: 2, roofAccess: true, pgaps: [{ s: 'w', a: 11.5, b: 13.3 }],
    doors: { 0: [{ s: 's', a: -14, b: -10.5, h: 2.8 }, { s: 's', a: -7, b: -3.5, h: 2.8 }, { s: 's', a: 0, b: 3.5, h: 2.8 }, { s: 'n', a: -6, b: -4.6 }], 1: [] },
    parts: [{ f: 0, z: 13, a: -15.7, b: 5.7, gaps: [[-12.5, -11.1], [1, 2.4]] }],
    stairs: [{ f: 0, x: 4.3, z: 15, dir: '+z' }, { f: 1, x: -14.3, z: 15, dir: '+z' }] });
  rawshan(W, 's', 5, -12, -8, FH + 0.6); rawshan(W, 's', 5, -2, 2, FH + 0.6);
  // ---- bridge N1 roof -> N2 roof ----
  W.bx(-20.2, 2 * FH - 0.25, 11.5, -15.8, 2 * FH, 13.3, 'wood', 0xa07a50);
  // ---- N3 (3 floors) ----
  building(W, { x0: 10, z0: 5, x1: 48, z1: 18, floors: 3, roofAccess: true,
    doors: { 0: [{ s: 's', a: 20, b: 21.4 }, { s: 'w', a: 8, b: 9.4 }, { s: 's', a: 38, b: 39.4 }] },
    parts: [{ x: 29, a: 5.3, b: 17.7, gaps: [[12, 13.4]] }],
    stairs: [{ f: 0, x: 46.3, z: 7, dir: '+z' }, { f: 1, x: 31, z: 7, dir: '+z' }, { f: 2, x: 46.3, z: 7, dir: '+z' }] });
  for (const x of [13, 24, 33, 42]) { rawshan(W, 's', 5, x, x + 3, FH + 0.6); rawshan(W, 's', 5, x + 1, x + 3, 2 * FH + 0.6); }
  // ---- back blocks north ----
  block(W, -48, 26, -24, 38.9, 9); block(W, 14, 22, 48, 38.9, 11); block(W, -16, 33, 10, 38.9, 7.5);
  rawshan(W, 's', 26, -44, -40, 4); rawshan(W, 's', 26, -32, -28, 4); rawshan(W, 's', 22, 18, 22, 5); rawshan(W, 's', 22, 32, 36, 5);
  doorPanel(W, 's', 26, -37, -35.6); doorPanel(W, 's', 22, 26, 27.4); doorPanel(W, 's', 33, -5, -3.6);
  // ---- S1 solid ----
  block(W, -48, -22, -24, -5, 10);
  rawshan(W, 'n', -5, -45, -41, 4); rawshan(W, 'n', -5, -34, -30, 4); rawshan(W, 'n', -5, -39, -36, 7.2);
  doorPanel(W, 'n', -5, -28, -26.6);
  // ---- S2 big house (3 floors) ----
  building(W, { x0: -20, z0: -26, x1: 6, z1: -5, floors: 3, roofAccess: true,
    doors: { 0: [{ s: 'n', a: -8, b: -6.6 }, { s: 'w', a: -12, b: -10.6 }, { s: 's', a: 0, b: 1.4 }] },
    parts: [{ z: -15, a: -19.7, b: 5.7, gaps: [[-14, -12.6], [0, 1.4]] }, { x: -7, a: -25.7, b: -15, gaps: [[-21, -19.6]] }],
    stairs: [{ f: 0, x: 4.5, z: -24.5, dir: '+z' }, { f: 1, x: -18.5, z: -24.5, dir: '+z' }, { f: 2, x: 4.5, z: -13, dir: '+z' }] });
  for (const x of [-17, -11, -2]) { rawshan(W, 'n', -5, x, x + 3.2, FH + 0.6); rawshan(W, 'n', -5, x + 0.5, x + 2.8, 2 * FH + 0.6); }
  rawshan(W, 'w', -20, -22, -18.5, FH + 0.6);
  // ---- S3 (2 floors) ----
  building(W, { x0: 10, z0: -20, x1: 48, z1: -5, floors: 2, roofAccess: true,
    doors: { 0: [{ s: 'n', a: 24, b: 25.4 }, { s: 'w', a: -14, b: -12.6 }, { s: 'n', a: 40, b: 41.4 }] },
    parts: [{ x: 30, a: -19.7, b: -5.3, gaps: [[-10, -8.6]] }],
    stairs: [{ f: 0, x: 12, z: -18.5, dir: '+z' }, { f: 1, x: 46.3, z: -18.5, dir: '+z' }] });
  for (const x of [14, 33]) rawshan(W, 'n', -5, x, x + 4, FH + 0.6);
  // ---- back blocks south ----
  block(W, -48, -38.9, -24, -26, 8.5); block(W, 10, -38.9, 48, -24, 9.5); block(W, -16, -38.9, 6, -33, 6.5);
  rawshan(W, 'n', -26, -42, -38, 4); rawshan(W, 'n', -24, 16, 20, 4.5); rawshan(W, 'n', -24, 30, 34, 4.5);
  doorPanel(W, 'n', -24, 24, 25.4); doorPanel(W, 'n', -33, -6, -4.6);
  // ---- souq canopy over main alley ----
  for (let x = -16; x <= 6; x += 5.5) { W.box(x, 0, 4.6, 0.18, 4.2, 0.18, 'wood', 0x6a4a2a); W.box(x, 0, -4.6, 0.18, 4.2, 0.18, 'wood', 0x6a4a2a); }
  for (let x = -16; x <= 6; x += 0.9) W.box(x, 4.2, 0, 0.35, 0.08, 9.6, 'wood', 0x9a7048, { collide: false });
  for (let x = -15; x <= 5; x += 4) W.box(x, 4.05, 0, 3.6, 0.04, 9.4, 'sadu', 0xffffff, { collide: false, noShadow: true });
  // ---- minaret backdrop ----
  W.box(30, 0, 44, 4, 26, 4, 'plaster', 0xf0e6d2); W.box(30, 26, 44, 4.8, 0.6, 4.8, 'wood', 0x7a4a2a); W.box(30, 26.6, 44, 2.6, 5, 2.6, 'plaster', 0xf0e6d2);
  // wall lamps
  for (let x = -44; x < 46; x += 8) { wallLamp(W, x, 2.8, 4.7); wallLamp(W, x + 4, 2.8, -4.7); }
  // a small well in the back square
  W.box(-5, 0, 29, 2.2, 0.9, 2.2, 'coral'); W.box(-5.9, 0.9, 29, 0.15, 1.6, 0.15, 'wood', 0x6a4a2a); W.box(-4.1, 0.9, 29, 0.15, 1.6, 0.15, 'wood', 0x6a4a2a); W.box(-5, 2.5, 29, 2, 0.15, 0.15, 'wood', 0x6a4a2a);

  // ---- props ----
  const P = (id, x, z, r = 0, y = 0) => W.prop(id, x, z, r, y);
  // main alley + souq stalls
  ['sack_spice_red', 'sack_spice_yel', 'sack_spice_grn', 'sack_rice', 'sack_spice_red', 'sack_spice_grn'].forEach((id, i) => P(id, -13.5 + i * 0.6, 3.6, i));
  ['sack_rice', 'sack_spice_yel', 'sack_spice_red', 'sack_rice'].forEach((id, i) => P(id, -6.5 + i * 0.6, 3.6, i * 2));
  ['orange_crate', 'watermelon_pile', 'watermelon', 'bread_basket'].forEach((id, i) => P(id, 0.4 + i * 0.9, 3.7, 0));
  P('food_cart', -2, -2.5, 0.2); P('crate_stack', -10, -3.5, 0.3); P('crate_s', -9, -3.8, 1); P('crate_l', 11.5, 3.3, 0); P('crate_s', 12.5, 3.6, 0.5);
  P('gas_blue', 14, -4.3); P('gas_orange', 14.5, -4.2); P('gas_blue', 15, -4.4); P('gas_rust', 15.5, -4.3); P('gas_orange', 16, -4.2); P('gas_small', 16.6, -4.4);
  P('chair_white', 20, 3.5, 3.2); P('chair_white', 21, 3.4, 2.8); P('table_plastic', 20.5, 2.6); P('chair_green', 22, 2.5, 1.5);
  P('bench_wood', -30, -4.2); P('bench_wood', 33, 4.2, 3.14); P('stool', -26, 3.8); P('stool', -25.2, 3.6);
  P('tire_stack', 44, -3.8); P('tire', 45, -2.6, 0); P('tire', 43, -4.3); P('drum_rust', 46, 3.8); P('barrel_blue', 45.2, 3.8); P('jerrycan_grn', 44.5, 4.2);
  P('wheelbarrow', -40, -3.3, 1.2); P('box_l', -44, 3.6); P('box_m', -43, 3.7, 0.4); P('box_s', -43.3, 2.9); P('box_m', -38, -4.2, 0.2);
  P('bin_green', -22.5, -4.2); P('bin_green', 8, 4.2); P('cone', 8.5, -1.5); P('cone', 9.2, -1.2); P('cone', 7.9, -0.8);
  P('sabeel', -18, -4.4); P('palm_pot', -35.5, 4.3); P('palm_pot', -33, -4.3); P('flower_pot', -28.5, 4.4); P('flower_pot', 26, -4.4);
  P('bicycle', 28, 4.2, 0); P('carpet_roll', 0, -4.3); P('carpet_roll', 0.4, -3.9, 0.2); P('birdcage', -24.5, 4.4); P('extinguisher', 9.6, 4.6);
  // cross alleys
  P('ac_unit', -18, 15.5, 1.57); P('crate_l', -17.5, 22); P('broom_bucket', -19.2, 17); P('bucket', -16.8, 19); P('jerrycan_grn', -16.6, 9);
  P('gas_rust', 7, 9); P('gas_blue', 7.5, 9.4); P('crate_stack', 8.5, 13); P('drum_rust', 9.2, 20); P('bin_green', 7, 22);
  P('suitcase_brown', -22.5, -9); P('box_m', -23, -14); P('tire', -21.5, -20); P('barrel_blue', -23, -24); P('watermelon', -21, -11);
  P('meter_box', 7.2, -11); P('box_s', 9, -8); P('chair_white', 8, -18, 1.6); P('zeer_l', 7, -22);
  // back north square
  P('date_palm', -12, 30); P('date_palm', 4, 28); P('bench_wood', -9, 31.5, 0); P('zeer_l', -7.5, 31.2); P('zeer_s', -7, 30.6); P('chair_green', -2, 31, 2); P('table_plastic', -1, 31.2);
  P('crate_l', 8, 26); P('crate_s', 7.5, 27.2); P('wheelbarrow', -19, 26, 0.6); P('tire_stack', 12, 20.5); P('cone', 11, 21);
  P('bicycle', -22, 24, 1.57); P('gas_orange', -23, 22.3); P('gas_small', -22.3, 22.6); P('bin_green', 12.5, 24);
  // back south lane
  P('date_palm', -10, -30); P('crate_stack', 0, -29); P('crate_s', 1.2, -29.5); P('drum_rust', -18, -28); P('drum_rust', -17.2, -28.6); P('tire_stack', 8, -27);
  P('suitcase_brown', -3, -31.5); P('box_l', 4, -31); P('box_m', 3, -31.8); P('wheelbarrow', -22, -32, 2); P('barrel_blue', 8.5, -30); P('bin_green', -21.5, -36);
  // N1 interior
  P('carpet_roll', -45, 18.5); P('chair_white', -42, 12, 1); P('table_plastic', -41, 12.5); P('tv_old', -38, 19.3, 3.14); P('zeer_s', -35, 6); P('crate_l', -32, 17); P('box_m', -31, 18.5); P('suitcase_brown', -26, 6, 0.3); P('birdcage', -24, 18.6); P('lantern_balad', -28, 12);
  P('shoe_rack_balad', -35.5, 7.5, 1.57); P('stool', -44, 10);
  P('crate_stack', -45, 15, 0, FH); P('box_l', -40, 18.5, 0, FH); P('box_m', -39, 18.6, 0, FH); P('tv_old', -30, 19.3, 3.14, FH); P('chair_green', -28, 15, 1, FH); P('carpet_roll', -25, 6.5, 0, FH); P('sack_rice', -37, 6.2, 0, FH); P('zeer_l', -24, 18.5, 0, FH);
  // N2 interior (shops)
  P('sack_spice_red', -14, 7); P('sack_spice_yel', -13.4, 7.2); P('crate_l', -9, 11); P('crate_stack', -3, 11.5); P('box_l', 1, 11); P('box_m', 3, 7.5); P('gas_small', -5, 7); P('sack_rice', -12, 11.5); P('watermelon_pile', -1, 7.5);
  P('bench_wood', -6, 20, 0); P('table_plastic', -2, 18); P('chair_white', -3, 17.5, 1); P('chair_white', -1, 18.5, -2); P('tv_old', -10, 23.3, 3.14); P('zeer_l', -14.5, 22.5);
  P('box_l', -10, 20, 0, FH); P('box_s', -9, 21, 0, FH); P('suitcase_brown', 2, 20, 0, FH); P('carpet_roll', -5, 10, 0, FH); P('birdcage', 0, 7, 0, FH); P('crate_s', -12, 7, 0, FH);
  // N3 interior
  P('crate_stack', 12, 16); P('box_l', 16, 16.5); P('box_m', 17, 16.8); P('gas_blue', 25, 6); P('gas_orange', 25.6, 6.2); P('tire_stack', 27, 16); P('drum_rust', 33, 16.5); P('barrel_blue', 34, 16.5); P('wheelbarrow', 38, 12, 0.5); P('crate_l', 44, 16);
  P('chair_white', 14, 10, 0, FH); P('table_plastic', 15, 10.5, 0, FH); P('tv_old', 20, 17.3, 3.14, FH); P('carpet_roll', 26, 16.5, 0, FH); P('box_m', 35, 7, 0, FH); P('suitcase_brown', 40, 16, 0, FH); P('zeer_l', 44, 12, 0, FH);
  P('crate_s', 14, 16, 0, 2 * FH); P('box_l', 22, 7, 0, 2 * FH); P('sack_rice', 27, 16, 0, 2 * FH); P('birdcage', 36, 16, 0, 2 * FH); P('stool', 40, 10, 0, 2 * FH); P('box_s', 43, 8, 0, 2 * FH);
  // S2 interior
  P('carpet_roll', -18, -7); P('chair_green', -12, -8, 2); P('table_plastic', -11, -9); P('tv_old', -3, -5.7, 0); P('zeer_l', -19, -17); P('crate_l', -15, -24); P('box_m', -10, -23); P('gas_orange', -5, -24.5); P('sack_rice', -2, -24.6); P('lantern_balad', 2, -17);
  P('shoe_rack_balad', -9.5, -6, 0); P('bench_wood', 2, -10, 1.57); P('birdcage', -16, -16);
  P('box_l', -15, -8, 0, FH); P('suitcase_brown', -10, -6, 0, FH); P('tv_old', 0, -6, 0, FH); P('carpet_roll', -2, -20, 0, FH); P('crate_s', -12, -22, 0, FH); P('chair_white', 2, -22, 1, FH); P('zeer_s', -6, -16, 0, FH);
  P('crate_stack', -14, -8, 0, 2 * FH); P('box_m', -5, -7, 0, 2 * FH); P('bicycle', -2, -20, 0, 2 * FH); P('tire', -17, -18, 0, 2 * FH); P('drum_rust', 0, -24, 0, 2 * FH); P('stool', -10, -24, 0, 2 * FH);
  // S3 interior
  P('crate_l', 14, -7); P('box_l', 20, -7); P('box_m', 21, -6.6); P('gas_rust', 26, -19); P('gas_blue', 26.6, -19.2); P('tire_stack', 33, -7); P('drum_rust', 40, -19); P('wheelbarrow', 44, -10, 2); P('zeer_l', 36, -12);
  P('chair_white', 16, -12, 0, FH); P('table_plastic', 17, -12, 0, FH); P('tv_old', 24, -19.4, 0, FH); P('carpet_roll', 34, -7, 0, FH); P('suitcase_brown', 40, -8, 0, FH); P('box_s', 42, -18, 0, FH);
  // rooftops (water tanks, dishes, ACs)
  const roofProps = (y, pts) => pts.forEach(([id, x, z, r]) => P(id, x, z, r || 0, y));
  roofProps(2 * FH, [['tank_white', -45, 17], ['tank_black', -43, 17], ['sat_dish', -38, 7, 2.5], ['ac_unit', -30, 18.5], ['ac_unit', -27, 18.5], ['box_m', -40, 12], ['chair_white', -26, 12, 1], ['bucket', -29, 8]]);
  roofProps(2 * FH, [['tank_white', -12, 21], ['sat_dish', -4, 21, 3], ['ac_unit', 2, 22.5], ['crate_s', -8, 9], ['tire', -1, 12]]);
  roofProps(3 * FH, [['tank_white', 14, 15], ['tank_black', 16, 15], ['tank_white', 36, 15], ['sat_dish', 22, 8, 2.8], ['ac_unit', 30, 6.5], ['ac_unit', 33, 6.5], ['box_l', 40, 10], ['chair_green', 26, 12, 1.5]]);
  roofProps(3 * FH, [['tank_white', -17, -23], ['tank_black', -15, -23], ['sat_dish', -10, -7, 0.3], ['ac_unit', -3, -6.5], ['ac_unit', 0, -6.5], ['crate_l', -12, -18], ['bench_wood', -5, -20, 0], ['flower_pot', 2, -9]]);
  roofProps(2 * FH, [['tank_white', 16, -17], ['tank_black', 18, -17], ['sat_dish', 25, -7, 0.2], ['ac_unit', 36, -6.5], ['tire_stack', 40, -15], ['box_m', 30, -12]]);

  W.spawns.hunter = [[44, 0], [43, -2], [43, 2], [45, -1], [45, 1], [42, 0]].map(([x, z]) => ({ x, y: 0, z, ry: Math.PI / 2 }));
  W.spawns.hider = [[-44, 0], [-40, 2], [-36, -2], [-30, 1], [-25, -1], [-42, -2]].map(([x, z]) => ({ x, y: 0, z, ry: -Math.PI / 2 }));
  W.finish();
  return W;
}

// ====================================================================
function buildCamp() {
  const W = new World();
  W.bounds = [-68, -68, 68, 68];
  W.env = { sky: 0xe7ad7e, fog: [0xecb88c, 55, 170], sunCol: 0xffc488, sunInt: 3.0, sunDir: [-0.8, 0.42, -0.4], hemiSky: 0xc8d0e6, hemiGround: 0xb08050, hemiInt: 1.5 };
  // terrain: dunes, flattened around the camp, fort and canyon
  const flat = [[0, 0, 24], [38, 34, 20], [-36, 30, 18], [-30, -34, 20], [34, -30, 14]];
  W.heightFn = (x, z) => {
    let h = 1.2 * Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.06) + 0.8 * Math.sin((x + z) * 0.11) + 0.5 * Math.cos(x * 0.17 - z * 0.05);
    h += 1.6 * Math.max(0, (Math.hypot(x, z) - 45) / 25); // rises toward the edge
    h = Math.max(h, -0.5) + 0.5;
    let k = 1;
    for (const [fx, fz, r] of flat) { const d = Math.hypot(x - fx, z - fz); k = Math.min(k, THREE.MathUtils.smoothstep(d, r * 0.75, r * 1.15)); }
    return h * k;
  };
  const S = 140, N = 110;
  const tg = new THREE.PlaneGeometry(S, S, N, N); tg.rotateX(-Math.PI / 2);
  const pos = tg.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, W.heightFn(pos.getX(i), pos.getZ(i)));
  tg.computeVertexNormals(); scaleUV(tg, S / 4, S / 4);
  const terrain = new THREE.Mesh(tg, groundMat()); terrain.receiveShadow = true; terrain.userData.env = true; W.group.add(terrain);
  // boundary: invisible walls + distant dune ring
  W.addCollider(-80, -5, -80, -68, 40, 80); W.addCollider(68, -5, -80, 80, 40, 80); W.addCollider(-80, -5, -80, 80, 40, -68); W.addCollider(-80, -5, 68, 80, 40, 80);
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let a = 0; a < Math.PI * 2; a += 0.16) {
    const r = 88 + rnd() * 14, g = new THREE.SphereGeometry(16 + rnd() * 10, 10, 6);
    g.scale(1.4, 0.32 + rnd() * 0.25, 0.8); g.rotateY(-a); g.translate(Math.cos(a) * r, -1, Math.sin(a) * r);
    scaleUV(g, 12, 6); W.geo(g, 'dune', 0xf0e2d6);
  }
  // natural-looking boulders hugging a rock block (visual only; the block keeps the collision)
  const boulders = (x0, z0, x1, z1, h) => {
    if (hasModel('rockC')) { // real scanned rocks (uniform scale) around the base and corners; the block itself wears the sandstone photo
      const put = (name, x, y, z, sc, ry) => {
        realRock(W, name, x, y, z, sc, ry, 1, 1);
        const dims = name === 'rockB' ? [2.23, 1.42] : [1.09, 1.79], r = Math.max(dims[0], dims[1]) * sc * 0.42;
        W.addCollider(x - r, -0.5, z - r, x + r, y + sc * 0.9, z + r);
      };
      const sides = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
      for (const [ax, az, bx, bz] of sides) {
        const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 7));
        for (let i = 0; i < n; i++) {
          const t = (i + 0.2 + rnd() * 0.6) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
          put('rockB', x, -0.35, z, 1.1 + rnd() * 1.1, rnd() * 6.28);
        }
        if (rnd() < 0.55) put(rnd() < 0.2 ? 'rockC' : 'rockB', ax, -0.4, az, 1.6 + rnd() * 0.8, rnd() * 6.28);   // corner rock
      }
      if (h >= 7) for (let i = 0; i < Math.round((x1 - x0) * (z1 - z0) / 25) + 1; i++)
        realRock(W, 'rockB', x0 + 1.5 + rnd() * (x1 - x0 - 3), h - 0.3, z0 + 1.5 + rnd() * (z1 - z0 - 3), 0.6 + rnd() * 0.6, rnd() * 6.28, 1, 1);
      return;
    }
    const n = Math.round(((x1 - x0) + (z1 - z0)) / 2.2);
    for (let i = 0; i < n; i++) {
      const side = i % 4, t = rnd();
      const x = side === 0 ? x0 : side === 1 ? x1 : x0 + (x1 - x0) * t;
      const z = side === 2 ? z0 : side === 3 ? z1 : z0 + (z1 - z0) * t;
      const r = 1.2 + rnd() * 1.8, y = rnd() * (h - 1);
      const g = rockGeo(r, rnd); g.scale(1, 0.7 + rnd() * 0.5, 1); g.rotateY(rnd() * 6); g.rotateX(rnd() * 0.6);
      g.translate(x, y + r * 0.4, z); scaleUV(g, r, r); W.geo(g, 'rock', 0xe8c098);
      const k = r * 0.72; W.addCollider(x - k, -0.5, z - k, x + k, y + r * 0.4 + k * 0.8, z + k);
    }
    if (h >= 7) for (let i = 0; i < Math.round((x1 - x0) * (z1 - z0) / 18) + 1; i++) {
      const r = 1.4 + rnd() * 1.6, g = rockGeo(r, rnd); g.scale(1.2, 0.5, 1.1); g.rotateY(rnd() * 6);
      g.translate(x0 + 0.5 + rnd() * (x1 - x0 - 1), h - r * 0.15, z0 + 0.5 + rnd() * (z1 - z0 - 1)); scaleUV(g, r, r); W.geo(g, 'rock', 0xe0b890);
    }
  };

  // ---- Big Bedouin tent (open front) ----
  const tent = (cx, cz, w, d, h, open = 's') => {
    const o = {};
    for (let x = cx - w / 2; x <= cx + w / 2 + 0.01; x += w / 4) { W.box(x, 0, cz - d / 2, 0.15, h, 0.15, 'wood', 0x6a4a2a); W.box(x, 0, cz + d / 2, 0.15, h, 0.15, 'wood', 0x6a4a2a); W.box(x, 0, cz, 0.18, h + 0.6, 0.18, 'wood', 0x6a4a2a); }
    // roof (two slopes)
    const rg = new THREE.BoxGeometry(w + 0.6, 0.08, d / 2 + 0.6);
    const ang = Math.atan2(0.6, d / 2);
    for (const sgn of [1, -1]) {
      const g = rg.clone(); g.rotateX(sgn * ang); g.translate(cx, h + 0.3, cz + sgn * d / 4);
      scaleUV(g, (w + 0.6) / 3, d / 6); W.geo(g, 'tent');
    }
    W.addCollider(cx - w / 2 - 0.3, h, cz - d / 2 - 0.3, cx + w / 2 + 0.3, h + 0.9, cz + d / 2 + 0.3);
    // side walls with sadu band, front open
    if (open !== 'n') W.bx(cx - w / 2, 0, cz + d / 2 - 0.05, cx + w / 2, h, cz + d / 2 + 0.05, 'tent');
    if (open !== 's') W.bx(cx - w / 2, 0, cz - d / 2 - 0.05, cx + w / 2, h, cz - d / 2 + 0.05, 'tent');
    W.bx(cx - w / 2 - 0.05, 0, cz - d / 2, cx - w / 2 + 0.05, h, cz + d / 2, 'tent');
    W.bx(cx + w / 2 - 0.05, 0, cz - d / 2, cx + w / 2 + 0.05, h, cz + d / 2, 'tent');
    W.bx(cx - w / 2 + 0.1, 0.01, cz - d / 2 + 0.1, cx + w / 2 - 0.1, 0.05, cz + d / 2 - 0.1, 'carpet', 0xffffff, { collide: false });
  };
  tent(0, 4, 16, 8, 2.6, 's');
  tent(-16, 10, 8, 6, 2.3, 's');
  tent(16, 12, 8, 6, 2.3, 's');
  // low sitting wall around fire area
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 10) if (Math.abs(a - Math.PI * 1.5) > 0.4) W.box(Math.cos(a) * 7, 0, -8 + Math.sin(a) * 7, 1.6, 0.45, 0.5, 'rock', 0xc8a080);

  // ---- Mud fort ruin (NE) ----
  const fx = 38, fz = 34, fs = 18, fh = 5;
  W.wallX(fx - fs / 2, fx + fs / 2, fz - fs / 2, 0, fh, 0.8, 'mud', 0xffffff, [{ a: fx - 1.5, b: fx + 1.5, h: 3.2 }]);
  W.wallX(fx - fs / 2, fx + fs / 2, fz + fs / 2, 0, fh, 0.8, 'mud', 0xffffff, [{ a: fx + 4, b: fx + 5.4 }]);
  W.wallZ(fz - fs / 2, fz + fs / 2, fx - fs / 2, 0, fh, 0.8, 'mud', 0xffffff, [{ a: fz + 2, b: fz + 3.4 }]);
  W.wallZ(fz - fs / 2, fz + fs / 2, fx + fs / 2, 0, fh, 0.8, 'mud');
  // rampart walkway along north + east walls, with stairs up
  W.bx(fx - fs / 2, fh - 0.3, fz + fs / 2 - 2.2, fx + fs / 2, fh, fz + fs / 2 - 0.4, 'wood', 0x9a7048);
  W.bx(fx + fs / 2 - 2.2, fh - 0.3, fz - 2.3, fx + fs / 2 - 0.4, fh, fz + fs / 2, 'wood', 0x9a7048);
  W.stairs(fx, fz + fs / 2 - 2.2 - 17 * 0.32, 0, '+z', 17, fh / 17, 0.32, 1.6, 'mud', 0xffffff);
  for (let x = fx - fs / 2; x < fx + fs / 2; x += 1.2) W.box(x + 0.3, fh, fz + fs / 2 - 0.4, 0.6, 0.6, 0.4, 'mud');
  // inner rooms (west side)
  W.bx(fx - fs / 2 + 0.4, 0, fz - 1, fx - 2, 3, fz - 0.8, 'mud', 0xffffff);
  W.wallZ(fz - fs / 2 + 0.4, fz - 1, fx - 2, 0, 3, 0.3, 'mud', 0xffffff, [{ a: fz - 5, b: fz - 3.6 }]);
  W.slab(fx - fs / 2 + 0.4, fz - fs / 2 + 0.4, fx - 1.85, fz - 0.8, 3.25, 0.25, 'wood', 0x9a7048);
  // corner tower (SE) 3 levels
  const tx = fx + fs / 2 - 3, tz = fz - fs / 2 + 3;
  building(W, { x0: tx - 3.5, z0: tz - 3.5, x1: tx + 3.5, z1: tz + 3.5, floors: 2, tex: 'mud', floorTex: 'wood', roofTex: 'mud', roofAccess: true,
    doors: { 0: [{ s: 'n', a: tx - 2, b: tx - 0.6 }] },
    stairs: [{ f: 0, x: tx + 2.2, z: tz - 3, dir: '+z' }, { f: 1, x: tx - 2.2, z: tz - 3, dir: '+z' }] });
  // ---- Canyon + cave (SW) ----
  const cx = -30, cz = -34;
  const rockW = (x0, z0, x1, z1, h) => { rockMass(W, x0, z0, x1, z1, -0.5, h, x0 * 3 + z0); boulders(x0, z0, x1, z1, h); };
  rockW(cx - 16, cz - 12, cx - 4, cz - 6, 7); rockW(cx - 16, cz + 6, cx - 4, cz + 12, 8); rockW(cx - 18, cz - 12, cx - 16, cz + 12, 9);
  rockW(cx + 4, cz - 14, cx + 14, cz - 4, 6); rockW(cx + 4, cz + 4, cx + 12, cz + 14, 7.5);
  // cave: tunnel with roof through the west block
  rockW(cx - 4, cz - 6, cx + 4, cz - 2, 5); rockW(cx - 4, cz + 2, cx + 4, cz + 6, 5); W.bx(cx - 4, 3, cz - 2, cx + 4, 5, cz + 2, 'rock');
  // ramp up onto the south rock
  W.stairs(cx + 13.5, cz - 6, 0, '-z', 20, 0.3, 0.45, 2, 'rock', 0xffffff);
  // ---- Old well + palm grove (NW) ----
  W.box(-36, 0, 30, 2.6, 1, 2.6, 'mud'); W.box(-36, 1, 30, 0.2, 2, 0.2, 'wood', 0x6a4a2a);
  for (const [x, z] of [[-42, 24], [-30, 22], [-44, 36], [-28, 38], [-38, 42], [-24, 28]]) {
    palmTree(W, x, z, 4.6 + ((x * 7 + z * 3) % 5 + 5) % 5 * 0.25, Math.abs(x * 13 + z * 7));
  }
  // ---- props ----
  const P = (id, x, z, r = 0, y = null) => W.prop(id, x, z, r, y);
  P('camel', -18, 26, 0.5); P('camel', 14, 28, 2.5);
  // big tent interior
  for (let i = 0; i < 6; i++) { P('cushion_sadu', -6 + i * 2.2, 7.3, 0); P('masnad_red', -6 + i * 2.2, 7.9, 0); }
  P('cushion_green', -7.2, 2, 1.57); P('cushion_green', -7.2, 4.2, 1.57); P('masnad_black', 7.3, 3, 1.57); P('cushion_sadu', 7.2, 5, 1.57);
  P('tea_tray', -2, 5); P('dallah_gold', -1.4, 5.2); P('thermos_red', -2.6, 4.6); P('thermos_blue', 1, 5.5); P('dallah_silver', 2.5, 5);   P('mihbash', 4, 6.5); P('kerosene_lamp', -4, 6.8); P('rug_sadu', 6, 1.5); P('backpack', -6, 1.4); P('speaker', 6.8, 7.5); P('dates_box', 0.2, 6.2);
  // fire area
  P('fire_pit', 0, -8); P('firewood', 3.5, -11.5, 0.4); P('log', -4.5, -6, 1); P('log', 4.5, -5, 2.2); P('kettle_black', 0.6, -8.4); P('dallah_gold', -0.5, -7.4);
  P('chair_camp_green', -4, -9, 1.2); P('chair_camp_blue', 4, -9, -1.2); P('chair_camp_green', -2, -12.5, 0.4); P('chair_camp_blue', 2.4, -12.4, -0.4); P('camp_table', 6, -10); P('cooler_red', 6.5, -11.2); P('thermos_green', 5.8, -9.8, 0, 0.72);
  // small tents
  P('sleepbag_blue', -18, 11); P('sleepbag_green', -14.5, 11); P('backpack', -18.5, 8.5); P('led_lantern', -16, 12); P('cushion_green', -14, 8.5);
  P('sleepbag_green', 14, 13); P('sleepbag_blue', 17.5, 13); P('cooler_blue', 18.5, 10); P('water_jug', 13.5, 10); P('gas_camp', 15, 9.5); P('camp_stove', 16.2, 9.6);
  // vehicles + supplies
  P('pickup_white', -14, -14, 0.5); P('pickup_red', 13, -16, -0.3); P('spare_tire', -11, -17.5, 0.5); P('jerrycan_red', -12.3, -17.6); P('jerrycan_red', 15.4, -19); P('generator', 18, -12); P('ammo_crate', 16.8, -13.6);
  P('water_jug', -9, -14); P('water_jug', -9.4, -13.4); P('cooler_blue', -8.6, -12.6); P('hay_bale', -20, -4); P('hay_bale', -19, -5.2, 0.3); P('camel_saddle', -21, -7); P('falcon_perch', -10, 2);
  P('sandbag', 10, 0, 0.2); P('sandbag', 10.6, 0.6, 0.4); P('cook_pot', 9.5, -3); P('bucket_metal', 8.6, -3.4); P('camp_table', 11, -5, 1.57); P('gas_camp', 11.4, -3.8); P('camp_stove', 11.2, -5.2, 0, 0.74);
  // scattered desert
  [['rock_s', 22, 4], ['rock_l', 26, -2], ['rock_flat', 24, 9], ['bush', 20, 22], ['bush', -22, 18], ['acacia', 25, 18], ['acacia', -24, -12], ['rock_s', -26, -6], ['bush', 6, 24], ['rock_l', -8, 26], ['rock_flat', 8, 30],
    ['acacia', 0, 40], ['bush', 12, 44], ['rock_s', -12, 46], ['rock_l', 50, 0], ['bush', 52, 12], ['acacia', 54, -14], ['rock_flat', 46, -8], ['bush', -50, 4], ['rock_l', -54, -8], ['acacia', -50, 14], ['rock_s', -46, -16],
    ['bush', 20, -40], ['rock_l', 10, -48], ['acacia', 0, -38], ['rock_s', -6, -44], ['palm_stump', -32, 26], ['palm_stump', -40, 34], ['bush', -34, 40], ['rock_flat', 30, 50], ['bush', 44, 54], ['rock_s', 56, 30]
  ].forEach(([id, x, z], i) => P(id, x, z, i * 1.3));
  // fort
  P('hay_bale', fx - 6, fz - 6); P('ammo_crate', fx - 7, fz - 4.5); P('firewood', fx - 4, fz + 6); P('cook_pot', fx - 7, fz - 7.5); P('sandbag', fx + 2, fz - 7.6); P('sandbag', fx + 3, fz - 7.6);
  P('camel_saddle', fx + 1, fz + 2); P('water_jug', fx - 7.2, fz - 2.5); P('rug_sadu', fx - 5, fz - 3); P('kerosene_lamp', fx - 3, fz - 7.6);
  P('ammo_crate', fx + 2, fz + 7.6, 0, fh); P('sandbag', fx - 4, fz + 7.6, 0, fh); P('sandbag', fx + 7.6, fz - 2, 1.57, fh); P('led_lantern', fx + 7.6, fz + 3, 0, fh);
  P('cushion_sadu', fx - 5, fz - 1.8); P('thermos_cream', fx - 4.2, fz - 2.2); P('backpack', fx - 8, fz - 1.8);
  P('sleepbag_green', tx, tz + 1, 0, FH); P('speaker', tx + 1, tz - 2, 0, FH); P('cooler_red', tx - 1.5, tz + 1.8, 0, FH); P('hay_bale', tx - 2, tz + 1.5); P('generator', tx - 1, tz - 1.5);
  P('sandbag', tx - 1.5, tz + 1.8, 0, 2 * FH); P('falcon_perch', tx + 1, tz, 0, 2 * FH);
  // canyon & cave
  P('rock_s', cx, cz - 0.5); P('rock_flat', cx + 1.5, cz + 1); P('led_lantern', cx - 2.5, cz - 1.2); P('backpack', cx + 2.5, cz + 0.8); P('firewood', cx - 1, cz + 1.2);
  P('rock_l', cx - 9, cz); P('rock_s', cx - 7, cz + 3); P('bush', cx + 8, cz); P('rock_flat', cx - 12, cz - 2); P('acacia', cx + 18, cz + 2);
  P('rock_s', cx + 9, cz - 9, 0, 6); P('bush', cx + 11, cz - 6, 0, 6); P('rock_flat', cx + 7, cz - 11, 0, 6);
  // well / grove
  P('bucket_metal', -34.6, 30); P('water_jug', -37.6, 31.6); P('hay_bale', -32, 34); P('dates_box', -40, 26); P('palm_stump', -26, 24); P('cooler_red', -42, 30);

  W.spawns.hunter = [[0, 55], [2, 54], [-2, 54], [4, 53], [-4, 53], [0, 52]].map(([x, z]) => ({ x, y: 0, z, ry: 0 }));
  W.spawns.hider = [[0, -2], [2, -1], [-2, -1], [3, 1], [-3, 1], [0, 1]].map(([x, z]) => ({ x, y: 0, z, ry: 0 }));
  for (const s of [...W.spawns.hunter, ...W.spawns.hider]) s.y = W.heightAt(s.x, s.z);
  W.finish();
  return W;
}

// ====================================================================
function buildMajlis() {
  const W = new World();
  W.bounds = [-39.6, -39.6, 39.6, 39.6];
  W.env = { sky: 0xd99a78, fog: [0xdba684, 40, 120], sunCol: 0xffbc7c, sunInt: 2.6, sunDir: [0.7, 0.4, 0.55], hemiSky: 0xd0c8e0, hemiGround: 0xa07a58, hemiInt: 1.75 };
  // ground: garden sand/tiles
  W.bx(-50, -1, -50, 50, 0, 50, 'sand', 0xe0c8a0);
  W.bx(-33.7, 0, -33.7, 33.7, 0.03, 33.7, 'tiles', 0xffffff, { collide: false });
  W.bx(-3, 0.03, 12, 3, 0.05, 33.7, 'marble', 0xe8dcc8, { collide: false });
  // compound wall with gate, back door and garage gate
  W.wallX(-34, 34, 34, 0, 3.2, 0.6, 'plaster', 0xead9c0, [{ a: -2.5, b: 2.5, h: 3.2 }]);
  W.wallX(-34, 34, -34, 0, 3.2, 0.6, 'plaster', 0xead9c0, [{ a: 10, b: 11.6, h: 2.4 }]);
  W.wallZ(-34, 34, -34, 0, 3.2, 0.6, 'plaster', 0xead9c0);
  W.wallZ(-34, 34, 34, 0, 3.2, 0.6, 'plaster', 0xead9c0, [{ a: -4, b: 0, h: 2.8 }]);
  // outside world (beyond gates): short street then invisible bounds
  W.addCollider(-50, -5, 40, 50, 30, 50); W.addCollider(-50, -5, -50, 50, 30, -40); W.addCollider(40, -5, -50, 50, 30, 50); W.addCollider(-50, -5, -50, -40, 30, 50);
  for (const [x0, z0, x1, z1, h] of [[-50, 40, 50, 48, 9], [-50, -48, 50, -40, 10], [40, -40, 48, 40, 8], [-48, -40, -40, 40, 9]]) block(W, x0, z0, x1, z1, h, 'plaster', 0xe0cfb4);
  // gate leaves
  W.box(-3.2, 0, 34.5, 1.4, 3.2, 0.2, 'door', 0xffffff, { collide: false }); W.box(3.2, 0, 34.5, 1.4, 3.2, 0.2, 'door', 0xffffff, { collide: false });

  // ---- main house: 2 floors + roof ----
  const X0 = -22, X1 = 20, Z0 = -22, Z1 = 12;
  building(W, { x0: X0, z0: Z0, x1: X1, z1: Z1, floors: 2, tex: 'plaster', col: 0xf0e2c8, floorTex: 'marble', roofAccess: true,
    doors: {
      0: [{ s: 'n', a: -1.5, b: 1.5, h: 2.8 }, { s: 's', a: 8, b: 9.4 }, { s: 'e', a: 8, b: 9.4 }, { s: 'w', a: 2, b: 3.4 }],
      1: [{ s: 'n', a: -1.2, b: 0.2, h: 2.3 }],
    },
    parts: [
      // ground: hall in the middle, men's majlis west, dining+kitchen east, family room south
      { f: 0, x: -5, a: -5, b: 11.7, gaps: [[2, 3.6]] },
      { f: 0, x: 5, a: -5, b: 11.7, gaps: [[2, 3.6]] },
      { f: 0, z: -5, a: -21.7, b: 19.7, gaps: [[-14, -12.4], [-1, 1], [14, 15.4]] },
      { f: 0, x: 12, a: -5, b: 11.7, gaps: [[6, 7.4]] },
      { f: 0, x: -10, a: -21.7, b: -5, gaps: [[-12, -10.4]] },
      // first floor: corridor along z=-3..1, bedrooms north and south
      { f: 1, z: 1, a: -21.7, b: 19.7, gaps: [[-15, -13.6], [-4, -2.6], [7, 8.4], [15, 16.4]] },
      { f: 1, z: -4, a: -21.7, b: 19.7, gaps: [[-16, -14.6], [-6, -4.6], [9, 10.4]] },
      { f: 1, x: -8, a: 1, b: 11.7 }, { f: 1, x: 6, a: 1, b: 11.7 }, { f: 1, x: -2, a: -21.7, b: -4 },
    ],
    stairs: [{ f: 0, x: -3.5, z: -3.6, dir: '+z' }, { f: 1, x: 18.3, z: -3.6, dir: '+z' }] });
  // decorative: windows with lattice + entrance porch
  for (const x of [-18, -12, 8, 14]) { rawshan(W, 'n', Z1, x, x + 2.4, 0.9, 1.6, 0.25); rawshan(W, 'n', Z1, x, x + 2.4, FH + 0.9, 1.6, 0.25); }
  for (const x of [-18, -6, 12]) rawshan(W, 's', Z0, x, x + 2.4, FH + 0.9, 1.6, 0.25);
  W.bx(-3.5, 3.0, 12, 3.5, 3.25, 15, 'wood', 0x8a5a35); W.box(-3.3, 0, 14.8, 0.3, 3, 0.3, 'plaster', 0xf0e2c8); W.box(3.3, 0, 14.8, 0.3, 3, 0.3, 'plaster', 0xf0e2c8);
  // indoor lamps (emissive)
  for (const [x, z, y] of [[-14, 4, 3.1], [0, 4, 3.1], [14, 4, 3.1], [-14, -13, 3.1], [6, -13, 3.1], [-14, 6, 6.5], [0, -1, 6.5], [12, 6, 6.5], [-12, -12, 6.5], [10, -12, 6.5]])
    W.box(x, y, z, 0.6, 0.12, 0.6, 'glass', 0xfff0d0, { collide: false, emissive: 0xffd8a0, emissiveIntensity: 1.3, noShadow: true });
  W.lights.push([-14, 2.6, 4], [0, 2.6, 4], [14, 2.6, 4], [-14, 2.6, -13], [6, 2.6, -13], [-14, 6.0, 6], [12, 6.0, 6], [0, 6.0, -12]);

  // ---- garage (east) ----
  building(W, { x0: 22, z0: -10, x1: 33.7, z1: 4, floors: 1, tex: 'plaster', col: 0xe8d6bc, floorTex: 'concrete', parapet: 0.6,
    doors: { 0: [{ s: 'e', a: -4, b: 0, h: 2.8 }, { s: 'w', a: -2, b: -0.6 }] } });
  // car (scenery)
  scenery(W, hasModel('sedan') ? realParts('sedan') : sedan(0x6a7a8a), 28, 0, -6, 0); W.addCollider(27.1, 0, -8.5, 28.9, 1.5, -3.5);
  // ---- servants/storage annex (west) with roof terrace stairs outside ----
  building(W, { x0: -33.7, z0: -10, x1: -25, z1: 6, floors: 1, tex: 'plaster', col: 0xe8d6bc, floorTex: 'concrete', parapet: false,
    doors: { 0: [{ s: 'e', a: -3, b: -1.6 }, { s: 'e', a: 2, b: 3.4 }] }, parts: [{ z: -1, a: -33.4, b: -25.3, gaps: [[-30, -28.6]] }] });
  W.stairs(-24.3, -12.5, 0, '+z', 12, FH / 12, 0.32, 1.4, 'plaster', 0xe8d6bc);
  // ---- garden: fountain, palms, swing, majlis kharji (outdoor seating) ----
  W.box(0, 0, 24, 4, 0.6, 4, 'marble', 0xffffff); W.box(0, 0.6, 24, 3.4, 0.05, 3.4, 'water', 0xffffff, { collide: false }); W.box(0, 0.6, 24, 0.5, 1.4, 0.5, 'marble', 0xffffff);
  for (const [x, z] of [[-14, 20], [14, 20], [-26, 26], [26, 26], [-26, 14], [26, 14]]) {
    palmTree(W, x, z, 4.4 + Math.abs(x + z) % 3 * 0.3, Math.abs(x * 11 + z * 5));
  }
  // outdoor shade (pergola)
  for (const [x, z] of [[-22, 20], [-12, 20], [-22, 28], [-12, 28]]) W.box(x, 0, z, 0.25, 2.8, 0.25, 'wood', 0x6a4a2a);
  for (let x = -22; x <= -12; x += 0.8) W.box(x, 2.8, 24, 0.12, 0.12, 8.4, 'wood', 0x8a5a35, { collide: false });
  W.bx(-22, 0.03, 20, -12, 0.06, 28, 'sadu', 0xffffff, { collide: false });

  // rugs
  const rug = (x0, z0, x1, z1, y, col = 0xffffff) => W.bx(x0, y + 0.04, z0, x1, y + 0.07, z1, 'carpet', col, { collide: false });
  rug(-19.5, -3.5, -7, 10, 0); rug(-2, 4, 2, 10, 0, 0xd0c0ff); rug(-6, -19, 14, -8, 0, 0xffd8b0); rug(-20, -20, -12, -8, 0, 0xc0d0ff);
  rug(-20, 2, -10, 11, FH); rug(-6, 2, 4, 11, FH, 0xffd0c0); rug(8, 2, 18, 11, FH, 0xc8d8ff); rug(-20, -20, -4, -6, FH, 0xffe0b0); rug(0, -20, 18, -6, FH);
  // ---- props ----
  const P = (id, x, z, r = 0, y = 0.07) => W.prop(id, x, z, r, y);
  const F1 = FH;
  // men's majlis (west, x -21.7..-5, z -5..11.7)
  for (let i = 0; i < 6; i++) { P('cushion_blue', -20.5, -3 + i * 2.2, 1.57); P('masnad_blue', -21.1, -3 + i * 2.2, 1.57); }
  for (let i = 0; i < 5; i++) { P('cushion_gold', -18 + i * 2.2, 11, 3.14); P('masnad_blue', -18 + i * 2.2, 11.4, 3.14); }
  P('coffee_table', -14, 3); P('finjan_tray', -14, 3, 0, 0.4); P('mabkhara', -12.8, 3.2, 0, 0.4); P('vase_l', -6, 10.8); P('vase_l', -6, -4.2); P('carpet_stack', -10, -4.2); P('tv_flat', -6, 4, -1.57, 0.5); P('tv_stand', -5.6, 4, -1.57); P('plant_big', -21, -4.3);
  P('tissue', -16, 6); P('cushion_sq', -19.5, 7.5); P('chest_mubayyat', -9, 10.8, 3.14); P('table_lamp', -9, 10.8, 0, 0.6);
  // hall (x -5..5, z -5..12)
  P('shoe_rack', -3.5, 11.4, 3.14); P('shoes', -2.6, 10.6); P('shoes', 2.2, 10.8, 0.4); P('plant_big', 4.2, 11.2); P('mirror_stand', 4.5, 7, -1.57); P('vase_s', 3.5, 2, 0, 0); P('gift_box', -4, 7);
  // dining (x 5..12, z -5..12)
  P('dining_table', 8.5, 4, 1.57); for (const dz of [-0.6, 0.6]) { P('dining_chair', 7.7, 4 + dz, 1.57); P('dining_chair', 9.3, 4 + dz, -1.57); } P('dining_chair', 8.5, 5.4, 3.14); P('dining_chair', 8.5, 2.6, 0);
  P('tea_trolley', 6, 10.5); P('water_dispenser', 11.2, 11.2); P('plant_small', 11.2, -4.2); P('table_lamp', 6, -4.2, 0, 0.04);
  // kitchen (x 12..20, z -5..12)
  P('fridge', 19.2, 10.8, -1.57); P('oven', 19.3, 7.5, -1.57); P('washer', 19.3, 0, -1.57); P('microwave', 19.2, 5.4, -1.57, 0.9); P('rice_pot', 16, 11.2); P('bin_kitchen', 13, 11.2); P('laundry', 18.8, -3.8); P('water_dispenser', 13, -4.2); P('ironing_board', 16, -3.6);
  W.bx(19.2, 0, 4.6, 19.7, 0.9, 6.2, 'wood', 0xd8d0c0);
  // family room (south, x -10..19.7, z -21.7..-5)
  P('sofa', 4, -20.6); P('armchair', -2, -17, 1.57); P('armchair', 10, -17, -1.57); P('coffee_table', 4, -16.5, 0, 0.04); P('tv_flat', 4, -6, 3.14, 0.5); P('tv_stand', 4, -5.6, 3.14); P('console', 3.5, -5.6, 3.14, 0.45);
  P('toy_car', 14, -10, 0.6); P('gift_box', 15, -20); P('plant_big', 19, -21); P('floor_lamp', -1, -21); P('heater', 18.5, -14, -1.57); P('books_stack', 4, -16.4, 0, 0.4); P('phone', -2, -20.8, 0, 0.04);
  // west south room (study, x -21.7..-10, z -21.7..-5)
  P('desk', -16, -20.8); P('office_chair', -16, -19.6, 3.14); P('monitor', -16, -21, 0, 0.8); P('printer', -14.6, -21, 0, 0.8); P('bookshelf', -21.2, -14, 1.57); P('bookshelf', -21.2, -11.6, 1.57); P('globe', -12, -21); P('books_stack', -11, -6); P('fan', -11.4, -20);
  // first floor bedrooms
  P('bed', -15, 8, 3.14, F1); P('wardrobe', -21, 4, 1.57, F1); P('pillow', -12, 10, 0, F1); P('suitcase_blue', -9, 10.8, 0, F1); P('floor_lamp', -9, 2.4, 0, F1); P('mirror_stand', -20.8, 10.5, 1.57, F1);
  P('bed', -1, 8, 3.14, F1); P('wardrobe', 5, 4, -1.57, F1); P('toy_car', -6, 4, 1, F1); P('gift_box', 3, 10.8, 0, F1); P('heater', -7.2, 10, 1.57, F1);
  P('bed', 13, 8, 3.14, F1); P('wardrobe', 19, 6, -1.57, F1); P('desk', 10, 2.2, 0, F1); P('office_chair', 10, 3.4, 3.14, F1); P('monitor', 10, 2, 0, F1 + 0.79); P('laundry', 19, 2.2, 0, F1);
  P('sofa', -12, -20.8, 0, F1); P('tv_flat', -12, -5, 3.14, F1 + 0.46); P('tv_stand', -12, -4.6, 3.14, F1); P('armchair', -18, -12, 1.57, F1); P('plant_big', -21, -21, 0, F1); P('cushion_sq', -11, -19.8, 0, F1 + 0.42);
  P('bed', 8, -16, 0, F1); P('wardrobe', 19, -14, -1.57, F1); P('fan', 2, -20.5, 0, F1); P('suitcase_blue', 0, -6, 0, F1); P('pillow', 12, -20, 0, F1); P('ironing_board', 16, -7, 1.57, F1);
  // corridor upstairs
  P('vase_l', -21, -1.5, 0, F1); P('plant_small', 15, -1.5, 0, F1); P('carpet_stack', 4, -1.5, 0, F1);
  // roof
  const R = 2 * FH;
  P('ac_split', -18, 10.5, 0, R); P('ac_split', -14, 10.5, 0, R); P('ac_split', 8, 10.5, 0, R); P('laundry', 0, 6, 0, R); P('ironing_board', 4, 4, 0.5, R); P('bin_kitchen', 14, -18, 0, R); P('plant_small', -20, -20, 0, R); P('suitcase_blue', -10, -10, 1, R); P('gift_box', 10, 0, 0, R);
  P('water_dispenser', 16, 8, 0, R); P('carpet_stack', -4, -16, 0, R);
  // annex storage
  P('carpet_stack', -32, 4); P('suitcase_blue', -31, 1); P('gift_box', -27, 5); P('laundry', -32.5, -8); P('washer', -33, -4, 1.57); P('ironing_board', -28, -8); P('fan', -26, -9); P('heater', -32.6, -2, 1.57);
  P('chest_mubayyat', -30, -9.4); P('books_stack', -29, 5);
  // garage
  P('toy_car', 24, 2.5); P('bin_kitchen', 23, -9); P('fan', 24, -8);
  // garden
  P('cushion_gold', -21, 24, 1.57); P('cushion_gold', -21, 26.2, 1.57); P('masnad_blue', -21.6, 25, 1.57); P('cushion_blue', -13, 24, -1.57); P('cushion_blue', -13, 26, -1.57);
  P('coffee_table', -17, 25); P('finjan_tray', -17, 25, 0, 0.4); P('mabkhara', -16, 24.6, 0, 0.4); P('tea_trolley', -18, 21); P('plant_big', -10, 29); P('vase_l', 6, 15); P('vase_l', -6, 15);
  P('plant_small', 12, 30); P('plant_big', 20, 30); P('toy_car', 8, 22, 1); P('gift_box', 18, 22); P('bin_kitchen', 31, 31); P('shoes', -4, 13); P('plant_small', -30, 30); P('laundry', -30, 18);

  W.spawns.hunter = [[0, 38], [2, 38], [-2, 38], [4, 37], [-4, 37], [0, 37]].map(([x, z]) => ({ x, y: 0, z, ry: 0 }));
  W.spawns.hider = [[0, 8], [2, 8], [-2, 8], [0, 6], [2, 6], [-2, 6]].map(([x, z]) => ({ x, y: 0.04, z, ry: 0 }));
  W.finish();
  return W;
}

export function buildMap(key) { return MAPS[key].build(); }
