// Day cycle + ambient life (pigeons, bats, owls, walking townspeople).
// Everything is a pure function of the round clock, so every player sees the same thing
// without sending anything over the network.
import * as THREE from 'three';
import { mat } from './materials.js?v=141';

// ---------- day cycle ----------
// t: 0 = dawn … 1 = night
export const DAY_KEYS = [
  { t: 0.00, ar: 'الفجر', top: 0x22305a, hor: 0x9a86a0, fog: 0x7a7490, fn: 40, ff: 140, sun: 0xffb4a0, si: 0.7, el: 3, az: 80, hs: 0x6a78a8, hg: 0x40343e, hi: 1.0, ex: 1.0, lamps: 1.0, stars: 0.5 },
  { t: 0.14, ar: 'الصبح', top: 0x6f9ad0, hor: 0xf2cca6, fog: 0xe8ccac, fn: 60, ff: 190, sun: 0xffdcb4, si: 2.5, el: 18, az: 95, hs: 0xbcd0ee, hg: 0xa08060, hi: 1.45, ex: 1.05, lamps: 0, stars: 0 },
  { t: 0.34, ar: 'الظهر', top: 0x4a86d0, hor: 0xcfe0ee, fog: 0xd6dee6, fn: 70, ff: 210, sun: 0xfff4e2, si: 3.0, el: 68, az: 170, hs: 0xd0e0ff, hg: 0xb09070, hi: 1.55, ex: 1.05, lamps: 0, stars: 0 },
  { t: 0.54, ar: 'العصر', top: 0x5a8ccc, hor: 0xf0dcc0, fog: 0xe8d6bc, fn: 65, ff: 200, sun: 0xffe2b0, si: 2.9, el: 34, az: 240, hs: 0xc8d4ee, hg: 0xa88660, hi: 1.5, ex: 1.05, lamps: 0, stars: 0 },
  { t: 0.71, ar: 'المغرب', top: 0x6f86b4, hor: 0xf2a472, fog: 0xeab88e, fn: 50, ff: 170, sun: 0xffa868, si: 2.7, el: 7, az: 270, hs: 0xc4c0dc, hg: 0xa07850, hi: 1.45, ex: 1.05, lamps: 0.5, stars: 0 },
  { t: 0.85, ar: 'العشا', top: 0x1c2650, hor: 0x6a4c6c, fog: 0x4c3e56, fn: 35, ff: 130, sun: 0xa8b4ff, si: 0.85, el: 38, az: 120, hs: 0x8090c4, hg: 0x4a3c4c, hi: 1.3, ex: 1.12, lamps: 1.0, stars: 0.7 },
  { t: 1.00, ar: 'الليل', top: 0x0b1230, hor: 0x283454, fog: 0x222a3e, fn: 30, ff: 115, sun: 0xb0beff, si: 0.8, el: 50, az: 130, hs: 0x7484bc, hg: 0x3a3240, hi: 1.25, ex: 1.15, lamps: 1.0, stars: 1.0 },
];
const ca = new THREE.Color(), cb = new THREE.Color();
function lerpC(a, b, k) { return ca.set(a).lerp(cb.set(b), k).getHex(); }
export function dayState(t) {
  t = Math.max(0, Math.min(1, t));
  let i = 0; while (i < DAY_KEYS.length - 2 && t > DAY_KEYS[i + 1].t) i++;
  const A = DAY_KEYS[i], B = DAY_KEYS[i + 1];
  const k = THREE.MathUtils.smoothstep((t - A.t) / (B.t - A.t), 0, 1);
  const o = {};
  for (const key of Object.keys(A)) {
    if (key === 't' || key === 'ar') continue;
    if (['top', 'hor', 'fog', 'sun', 'hs', 'hg'].includes(key)) o[key] = lerpC(A[key], B[key], k);
    else o[key] = A[key] + (B[key] - A[key]) * k;
  }
  o.ar = k < 0.5 ? A.ar : B.ar;
  return o;
}

// ---------- small models ----------
function bx(w, h, d, tex, col, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(tex, col)); m.position.set(x, y, z); m.castShadow = true; return m; }
function makeTownsman(kind) {
  const g = new THREE.Group();
  const robe = kind === 'abaya' ? 0x1a1718 : kind === 'brown' ? 0x8a6a4a : 0xf2efe6;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.45, 8), mat('fabric', robe)); body.position.y = 0.73; body.castShadow = true; g.add(body);
  g.add(bx(0.5, 0.42, 0.24, 'fabric', robe, 0, 1.32, 0));
  g.add(bx(0.26, 0.28, 0.26, 'skin', 0xffffff, 0, 1.68, 0));
  if (kind === 'abaya') { g.add(bx(0.32, 0.34, 0.32, 'fabric', 0x141213, 0, 1.72, -0.02)); }
  else {
    const sh = kind === 'white' ? 0xf4f2ec : 0xd8d0c8;
    g.add(bx(0.34, 0.12, 0.34, 'fabric', sh, 0, 1.86, 0));
    g.add(bx(0.36, 0.42, 0.06, 'fabric', sh, 0, 1.62, -0.16));
    if (kind !== 'white') g.add(bx(0.36, 0.04, 0.36, 'fabric', 0xb02a28, 0, 1.9, 0));
  }
  g.userData.kind = 'npc';
  g.traverse(o => { o.userData.root = g; });
  return g;
}
function makeBird(col, wingCol) {
  const g = new THREE.Group();
  g.add(bx(0.14, 0.12, 0.32, 'fabric', col, 0, 0, 0));
  g.add(bx(0.1, 0.1, 0.1, 'fabric', col, 0, 0.06, 0.18));
  const wl = new THREE.Group(), wr = new THREE.Group();
  wl.add(bx(0.32, 0.02, 0.16, 'fabric', wingCol, -0.16, 0, 0)); wr.add(bx(0.32, 0.02, 0.16, 'fabric', wingCol, 0.16, 0, 0));
  wl.position.x = -0.06; wr.position.x = 0.06; g.add(wl, wr);
  g.userData.wings = [wl, wr];
  g.traverse(o => { o.castShadow = false; });
  return g;
}
function makeOwl() {
  const g = new THREE.Group();
  g.add(bx(0.3, 0.38, 0.26, 'fabric', 0x7a6248, 0, 0.19, 0));
  const head = new THREE.Group(); head.position.y = 0.46;
  head.add(bx(0.3, 0.22, 0.26, 'fabric', 0x8a7052, 0, 0, 0));
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffd060 });
  for (const x of [-0.07, 0.07]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.02), eyeM); e.position.set(x, 0.02, 0.135); head.add(e); }
  g.add(head); g.userData.head = head;
  return g;
}

// per-map ambient definitions
const LIFE = {
  balad: {
    walk: [ // closed loops on the ground (x,z)
      [[-44, -2.2], [44, -2.2], [44, 2.2], [-44, 2.2]],
      [[-18.6, -4], [-18.6, 23], [-17.4, 23], [-17.4, -4]],
      [[7.4, -4], [7.4, 24], [8.6, 24], [8.6, -4]],
      [[-20, 28], [8, 28], [8, 31], [-20, 31]],
    ],
    walkers: 9, stand: [[-12, 2.4, 0], [-5.2, 2.4, 0], [1.6, 2.6, 0], [21.5, 3.2, 3.14], [-26, -3, 0]],
    flock: [0, 2, 26], owls: [[-45, 6.8, 6], [-8, 6.8, 23.7], [30, 10.2, 5.2], [-15, 10.2, -25.8], [44, 6.8, -19.6]],
  },
  camp: {
    walk: [[[-24, -3], [24, -3], [24, 20], [-24, 20]], [[-6, -14], [6, -14], [6, -2], [-6, -2]]],
    walkers: 5, stand: [[-2.5, -10.5, 0.5], [2.8, -5.2, 2.6], [-12, -12, 1], [17, 10.5, 3.1]],
    flock: [10, 10, 30], owls: [[38, 5.6, 42.6], [-36, 1, 30.5]],
  },
  majlis: {
    walk: [[[-8, 16], [8, 16], [8, 31], [-8, 31]], [[-30, 16], [-20, 16], [-20, 31], [-30, 31]], [[-3, -3], [3, -3], [3, 10], [-3, 10]]],
    walkers: 6, stand: [[-17, 22, 3.1], [-14, -14, 0], [10, 8, -1.5]],
    flock: [0, 0, 22], owls: [[-20, 7.6, 11.6], [18, 7.6, -21.6], [-26, 3.4, -9.6]],
  },
};

function seeded(n) { let s = n * 9301 + 49297; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export class Life {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group);
    this.npcs = []; this.birds = []; this.bats = []; this.owls = []; this.targets = [];
    // stars
    const sg = new THREE.BufferGeometry(), pts = [], r = seeded(3);
    for (let i = 0; i < 700; i++) { const u = r() * 2 - 1, th = r() * Math.PI * 2, y = Math.abs(u); const s = Math.sqrt(1 - y * y); pts.push(Math.cos(th) * s * 360, y * 360, Math.sin(th) * s * 360); }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    scene.add(this.stars);
  }
  setMap(world, key) {
    this.scene.remove(this.group); this.group = new THREE.Group(); this.scene.add(this.group);
    this.npcs = []; this.birds = []; this.bats = []; this.owls = []; this.targets = [];
    this.world = world; this.key = key;
    const L = LIFE[key]; if (!L) return;
    const r = seeded(key.length * 17);
    const kinds = ['red', 'white', 'abaya', 'red', 'brown', 'white', 'abaya', 'red', 'white'];
    this.paths = L.walk.map(loop => {
      const segs = []; let len = 0;
      for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a, b, l, s: len }); len += l; }
      return { segs, len };
    });
    for (let i = 0; i < L.walkers; i++) {
      const m = makeTownsman(kinds[i % kinds.length]); this.group.add(m);
      this.npcs.push({ m, path: this.paths[i % this.paths.length], off: r() * 400, sp: 0.9 + r() * 0.5, dir: i % 2 ? 1 : -1 });
      this.targets.push(m);
    }
    for (const [x, z, ry] of L.stand) {
      const m = makeTownsman(kinds[Math.floor(r() * kinds.length)]); m.position.set(x, world.heightAt(x, z), z); m.rotation.y = ry; this.group.add(m);
      this.npcs.push({ m, stand: true, ph: r() * 6 }); this.targets.push(m);
    }
    const [fx, fz, fy] = L.flock;
    for (let i = 0; i < 14; i++) { const b = makeBird(0x9a9aa4, 0x7a7a88); this.group.add(b); this.birds.push({ b, ph: r() * 6.28, rad: 10 + r() * 10, h: fy + r() * 6, sp: 0.35 + r() * 0.15, cx: fx, cz: fz }); }
    const batM = new THREE.MeshBasicMaterial({ color: 0x0c0a0e });
    for (let i = 0; i < 10; i++) { const b = makeBird(0x1c1a1e, 0x141216); b.scale.setScalar(0.8); b.traverse(o => { if (o.isMesh) o.material = batM; }); this.group.add(b); this.bats.push({ b, ph: r() * 6.28, rad: 5 + r() * 9, h: 7 + r() * 7, sp: 0.9 + r() * 0.6, cx: fx + (r() - 0.5) * 20, cz: fz + (r() - 0.5) * 20 }); }
    for (const [x, y, z] of L.owls) { const o = makeOwl(); o.position.set(x, y, z); this.group.add(o); this.owls.push({ o, ph: r() * 6 }); }
  }
  // clock: seconds since the round started (shared by everyone); night: 0..1
  update(dt, clock, ds) {
    if (!this.world) return;
    const night = ds.lamps > 0.6 && ds.stars > 0.3 ? 1 : 0;
    this.stars.material.opacity = ds.stars;
    for (const n of this.npcs) {
      const m = n.m;
      if (n.stand) { m.position.y = this.world.heightAt(m.position.x, m.position.z) + Math.abs(Math.sin(clock * 0.8 + n.ph)) * 0.02; m.rotation.y += Math.sin(clock * 0.3 + n.ph) * 0.002; continue; }
      const P = n.path; let d = ((n.off + clock * n.sp) * n.dir) % P.len; if (d < 0) d += P.len;
      let s = P.segs[0]; for (const g of P.segs) if (d >= g.s && d < g.s + g.l) { s = g; break; }
      const k = (d - s.s) / s.l, x = s.a[0] + (s.b[0] - s.a[0]) * k, z = s.a[1] + (s.b[1] - s.a[1]) * k;
      m.position.set(x, this.world.heightAt(x, z) + Math.abs(Math.sin(clock * 6 * n.sp)) * 0.04, z);
      const dx = (s.b[0] - s.a[0]) * n.dir, dz = (s.b[1] - s.a[1]) * n.dir;
      m.rotation.y = Math.atan2(dx, dz); m.rotation.z = Math.sin(clock * 3 * n.sp) * 0.03;
    }
    for (const b of this.birds) {
      b.b.visible = !night;
      if (night) continue;
      const a = b.ph + clock * b.sp;
      b.b.position.set(b.cx + Math.cos(a) * b.rad, b.h + Math.sin(a * 2) * 1.5, b.cz + Math.sin(a) * b.rad);
      b.b.rotation.y = -a; b.b.rotation.z = 0.3;
      const f = Math.sin(clock * 14 + b.ph) * 0.8; b.b.userData.wings[0].rotation.z = f; b.b.userData.wings[1].rotation.z = -f;
    }
    for (const b of this.bats) {
      b.b.visible = !!night;
      if (!night) continue;
      const a = b.ph + clock * b.sp;
      b.b.position.set(b.cx + Math.cos(a) * b.rad + Math.sin(a * 3.1) * 2, b.h + Math.sin(a * 4.3), b.cz + Math.sin(a * 1.3) * b.rad);
      b.b.rotation.y = -a;
      const f = Math.sin(clock * 24 + b.ph) * 1.0; b.b.userData.wings[0].rotation.z = f; b.b.userData.wings[1].rotation.z = -f;
    }
    for (const o of this.owls) { o.o.visible = !!night; o.o.userData.head.rotation.y = Math.sin(clock * 0.4 + o.ph) * 1.2; }
  }
}
