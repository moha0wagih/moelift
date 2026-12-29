// World building helpers: merged static geometry + AABB colliders + spatial grid.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js?v=27';
import { mat, boxGeo, unifyGeos } from './materials.js?v=27';

export class World {
  constructor() {
    this.buckets = new Map();
    this.colliders = [];        // static AABBs {min:[x,y,z], max:[x,y,z]}
    this.dynamic = [];          // props / decoys AABBs (rebuilt per round)
    this.actors = [];           // other players' boxes, refreshed every frame
    this.cell = 4;
    this.grid = new Map();
    this.dgrid = new Map();
    this.fgrid = new Map();     // walkable tops and rugs, to know what a foot lands on
    this.propSpots = [];
    this.spawns = { hider: [], hunter: [] };
    this.heightFn = null;
    this.group = new THREE.Group();
    this.lights = [];
    this.bounds = [-60, -60, 60, 60];
  }
  heightAt(x, z) { return this.heightFn ? this.heightFn(x, z) : 0; }

  // texture under a foot at (x, y, z), or null
  floorAt(x, y, z) {
    const a = this.fgrid.get(Math.floor(x / this.cell) + ',' + Math.floor(z / this.cell)); let best = null;
    if (a) for (const c of a) if (x >= c.min[0] && x <= c.max[0] && z >= c.min[2] && z <= c.max[2] && c.max[1] <= y + 0.15 && c.max[1] >= y - 0.35 && (!best || c.max[1] > best.max[1])) best = c;
    return best ? best.tex : this.heightFn ? 'sand' : null;
  }

  // centre-x, bottom-y, centre-z box
  box(cx, y0, cz, w, h, d, tex, col = 0xffffff, o = {}) {
    if (w <= 0.001 || h <= 0.001 || d <= 0.001) return;
    const g = boxGeo(w, h, d, tex);
    g.translate(cx, y0 + h / 2, cz);
    this._push(g, tex, col, o);
    if (w > 0.7 && d > 0.7 && tex !== 'water') this._grid(this.fgrid, { min: [cx - w / 2, y0, cz - d / 2], max: [cx + w / 2, y0 + h, cz + d / 2], tex });
    if (o.collide !== false) this.addCollider(cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2);
  }
  // box from min/max corners
  bx(x0, y0, z0, x1, y1, z1, tex, col, o) {
    this.box((x0 + x1) / 2, y0, (z0 + z1) / 2, Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0), tex, col, o);
  }
  geo(g, tex, col = 0xffffff, o = {}) { this._push(g, tex, col, o); }
  _push(g, tex, col, o) {
    const k = tex + '|' + col + '|' + (o.emissive || 0) + '|' + (o.noShadow ? 1 : 0) + '|' + (o.alpha || 0) + '|' + (o.sway || 0) + '|' + (o.material ? o.material.uuid : '');
    if (!this.buckets.has(k)) this.buckets.set(k, { tex, col, o, geos: [] });
    this.buckets.get(k).geos.push(g.index ? g.toNonIndexed() : g);
  }
  addCollider(x0, y0, z0, x1, y1, z1) {
    const c = { min: [Math.min(x0, x1), y0, Math.min(z0, z1)], max: [Math.max(x0, x1), y1, Math.max(z0, z1)] };
    this.colliders.push(c);
    this._grid(this.grid, c);
    return c;
  }
  _grid(grid, c) {
    const s = this.cell;
    for (let gx = Math.floor(c.min[0] / s); gx <= Math.floor(c.max[0] / s); gx++)
      for (let gz = Math.floor(c.min[2] / s); gz <= Math.floor(c.max[2] / s); gz++) {
        const k = gx + ',' + gz;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(c);
      }
  }
  addDynamic(c) { this.dynamic.push(c); this._grid(this.dgrid, c); return c; }
  removeDynamic(c) {
    const i = this.dynamic.indexOf(c); if (i >= 0) this.dynamic.splice(i, 1);
    for (const arr of this.dgrid.values()) { const j = arr.indexOf(c); if (j >= 0) arr.splice(j, 1); }
  }
  clearDynamic() { this.dynamic = []; this.dgrid = new Map(); }
  query(x0, z0, x1, z1, out) {
    out.length = 0;
    const s = this.cell, seen = new Set();
    for (let gx = Math.floor(x0 / s); gx <= Math.floor(x1 / s); gx++)
      for (let gz = Math.floor(z0 / s); gz <= Math.floor(z1 / s); gz++) {
        const k = gx + ',' + gz;
        for (const grid of [this.grid, this.dgrid]) {
          const a = grid.get(k); if (!a) continue;
          for (const c of a) if (!seen.has(c)) { seen.add(c); out.push(c); }
        }
      }
    return out;
  }

  // ---------- architecture helpers ----------
  // Wall along X from x0..x1 at z (centre line), thickness t. gaps: [{a,b,h}] door/arch openings.
  wallX(x0, x1, z, y0, h, t, tex, col, gaps = []) {
    const segs = splitSpan(x0, x1, gaps);
    for (const s of segs) {
      if (s.gap) { if (s.h < h) this.bx(s.a, y0 + s.h, z - t / 2, s.b, y0 + h, z + t / 2, tex, col); }
      else this.bx(s.a, y0, z - t / 2, s.b, y0 + h, z + t / 2, tex, col);
    }
  }
  wallZ(z0, z1, x, y0, h, t, tex, col, gaps = []) {
    const segs = splitSpan(z0, z1, gaps);
    for (const s of segs) {
      if (s.gap) { if (s.h < h) this.bx(x - t / 2, y0 + s.h, s.a, x + t / 2, y0 + h, s.b, tex, col); }
      else this.bx(x - t / 2, y0, s.a, x + t / 2, y0 + h, s.b, tex, col);
    }
  }
  // Floor slab from (x0,z0)-(x1,z1) top at y with thickness t, rectangular holes [{x0,z0,x1,z1}]
  slab(x0, z0, x1, z1, y, t, tex, col, holes = []) {
    const xs = [x0, x1], zs = [z0, z1];
    for (const h of holes) { xs.push(h.x0, h.x1); zs.push(h.z0, h.z1); }
    const ux = [...new Set(xs)].filter(v => v >= x0 && v <= x1).sort((a, b) => a - b);
    const uz = [...new Set(zs)].filter(v => v >= z0 && v <= z1).sort((a, b) => a - b);
    for (let j = 0; j < uz.length - 1; j++) {
      let run = null;
      for (let i = 0; i < ux.length - 1; i++) {
        const cx = (ux[i] + ux[i + 1]) / 2, cz = (uz[j] + uz[j + 1]) / 2;
        const inHole = holes.some(h => cx > h.x0 && cx < h.x1 && cz > h.z0 && cz < h.z1);
        if (!inHole) { if (!run) run = [ux[i], ux[i + 1]]; else run[1] = ux[i + 1]; }
        else if (run) { this.bx(run[0], y - t, uz[j], run[1], y, uz[j + 1], tex, col); run = null; }
      }
      if (run) this.bx(run[0], y - t, uz[j], run[1], y, uz[j + 1], tex, col);
    }
  }
  // Straight stairs. dir: '+x','-x','+z','-z'. (x,z) = foot of the first step, w = width (perpendicular, centred)
  stairs(x, z, y0, dir, n, rise, run, w, tex, col) {
    for (let i = 0; i < n; i++) {
      const top = y0 + rise * (i + 1);
      const a = i * run, b = (i + 1) * run;
      if (dir === '+x') this.bx(x + a, y0, z - w / 2, x + b, top, z + w / 2, tex, col);
      if (dir === '-x') this.bx(x - b, y0, z - w / 2, x - a, top, z + w / 2, tex, col);
      if (dir === '+z') this.bx(x - w / 2, y0, z + a, x + w / 2, top, z + b, tex, col);
      if (dir === '-z') this.bx(x - w / 2, y0, z - b, x + w / 2, top, z - a, tex, col);
    }
    const L = n * run;
    if (dir === '+x') return { x0: x, z0: z - w / 2, x1: x + L, z1: z + w / 2 };
    if (dir === '-x') return { x0: x - L, z0: z - w / 2, x1: x, z1: z + w / 2 };
    if (dir === '+z') return { x0: x - w / 2, z0: z, x1: x + w / 2, z1: z + L };
    return { x0: x - w / 2, z0: z - L, x1: x + w / 2, z1: z };
  }
  prop(id, x, z, ry = 0, y = null) {
    this.propSpots.push({ id, x, y: y === null ? this.heightAt(x, z) : y, z, ry });
  }

  finish() {
    const FH = 3.4;
    for (const b of this.buckets.values()) {
      const geo = mergeGeometries(unifyGeos(b.geos), false);
      if (b.o.material) { const me = new THREE.Mesh(geo, b.o.material); me.castShadow = !b.o.noShadow; me.receiveShadow = true; this.group.add(me); continue; }
      // baked ambient occlusion: walls darken towards the floor they stand on, undersides are shaded
      const pos = geo.attributes.position, nor = geo.attributes.normal, cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i), ny = nor.getY(i);
        let f = 1;
        if (Math.abs(ny) < 0.5) f = 0.5 + 0.5 * Math.min(1, Math.max(0, y / 1.8));
        else if (ny < -0.5) f = 0.78;
        cols[i * 3] = cols[i * 3 + 1] = cols[i * 3 + 2] = f;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      const m = mat(b.tex, b.col, Object.assign({ vc: !b.o.alpha }, b.o.emissive ? { emissive: b.o.emissive, emissiveIntensity: b.o.emissiveIntensity || 1 } : {}, b.o.alpha ? { alpha: b.o.alpha } : {}, b.o.sway ? { sway: b.o.sway } : {}));
      const mesh = new THREE.Mesh(geo, m);
      mesh.castShadow = !b.o.noShadow; mesh.receiveShadow = true;
      mesh.userData.env = true;
      this.group.add(mesh);
    }
    this.buckets.clear();
  }
}

function splitSpan(a0, a1, gaps) {
  const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
  const gs = gaps.map(g => ({ a: Math.max(lo, g.a), b: Math.min(hi, g.b), h: g.h ?? 2.4 })).filter(g => g.b > g.a).sort((p, q) => p.a - q.a);
  const out = []; let cur = lo;
  for (const g of gs) {
    if (g.a > cur) out.push({ a: cur, b: g.a, gap: false });
    out.push({ a: g.a, b: g.b, gap: true, h: g.h });
    cur = g.b;
  }
  if (cur < hi) out.push({ a: cur, b: hi, gap: false });
  return out;
}
