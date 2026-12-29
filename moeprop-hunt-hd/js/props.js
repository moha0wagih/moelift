// Disguise props. Every map has its own set; no prop is shared between maps.
// Each prop is built from simple low-poly primitives, merged per material.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js?v=28';
import { mat, boxGeo, scaleUV, unifyGeos } from './materials.js?v=28';
import { metersPerRepeat } from './textures.js?v=28';
import { palm, pottedPalm, acacia, bush, pickupTruck, toyCar, frondGeo } from './organic.js?v=28';
import { hasModel, modelParts } from './models.js?v=28';
const M = (name, fb, fn) => B => hasModel(name) ? fn(B) : fb(B);
const shift = (parts, x, y, z, s = 1) => parts.map(p => ({ ...p, geo: p.geo.clone().scale(s, s, s).translate(x, y, z) }));

const PI = Math.PI;
const W = 0xffffff;

class Builder {
  constructor() { this.parts = new Map(); }
  _add(geo, tex, col, x, y, z, rx = 0, ry = 0, rz = 0, opts) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    geo.applyMatrix4(m);
    const k = tex + '|' + col + '|' + (opts ? JSON.stringify(opts) : '');
    if (!this.parts.has(k)) this.parts.set(k, { tex, col, opts, geos: [] });
    this.parts.get(k).geos.push(geo);
    return this;
  }
  box(w, h, d, tex, col = W, x = 0, y = h / 2, z = 0, rx = 0, ry = 0, rz = 0, opts) {
    return this._add(boxGeo(w, h, d, tex), tex, col, x, y, z, rx, ry, rz, opts);
  }
  cyl(rt, rb, h, tex, col = W, x = 0, y = h / 2, z = 0, seg = 12, rx = 0, ry = 0, rz = 0, opts) {
    const m = metersPerRepeat(tex);
    const g = scaleUV(new THREE.CylinderGeometry(rt, rb, h, seg), (2 * PI * Math.max(rt, rb)) / m, h / m);
    return this._add(g, tex, col, x, y, z, rx, ry, rz, opts);
  }
  sph(r, tex, col = W, x = 0, y = r, z = 0, sx = 1, sy = 1, sz = 1, seg = 10, opts) {
    const m = metersPerRepeat(tex);
    const g = scaleUV(new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0)), 2 * PI * r / m, PI * r / m);
    g.scale(sx, sy, sz);
    return this._add(g, tex, col, x, y, z, 0, 0, 0, opts);
  }
  tor(R, r, tex, col = W, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 16) {
    const m = metersPerRepeat(tex);
    const g = scaleUV(new THREE.TorusGeometry(R, r, 6, seg), 2 * PI * R / m, 2 * PI * r / m);
    return this._add(g, tex, col, x, y, z, rx, ry, rz);
  }
  lathe(pts, tex, col = W, x = 0, y = 0, z = 0, seg = 14, opts) {
    const m = metersPerRepeat(tex);
    const maxR = Math.max(...pts.map(p => p[0]));
    const h = pts[pts.length - 1][1] - pts[0][1];
    const g = scaleUV(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), 2 * PI * maxR / m, Math.max(h, 0.1) / m);
    return this._add(g, tex, col, x, y, z, 0, 0, 0, opts);
  }
  raw(geo, tex, col = W, opts) { return this._add(geo, tex, col, 0, 0, 0, 0, 0, 0, opts); }
  // real model parts (keep their own materials); tint multiplies the colour
  model(parts, x = 0, y = 0, z = 0, ry = 0, tint) {
    for (const p of parts) {
      const geo = p.geo.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1)));
      let material = p.material; if (tint) { material = material.clone(); material.color.multiply(new THREE.Color(tint)); material.onBeforeCompile = p.material.onBeforeCompile; material.customProgramCacheKey = p.material.customProgramCacheKey; }
      const k = 'm:' + material.uuid;
      if (!this.parts.has(k)) this.parts.set(k, { material, geos: [] });
      this.parts.get(k).geos.push(geo);
    }
    return this;
  }
  parts_(list) { for (const p of list) this.raw(p.geo, p.tex, p.col, p.opts); return this; }
  // emissive glowing part (lantern glass)
  glow(geoFn, col) { return geoFn(this, col); }
  build() {
    const group = new THREE.Group();
    for (const p of this.parts.values()) {
      const geo = p.geos.length === 1 ? p.geos[0] : mergeGeometries(unifyGeos(p.geos), false);
      const material = p.material || mat(p.tex, p.col, p.opts || {});
      const mesh = new THREE.Mesh(geo, material);
      mesh.castShadow = true; mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

export const PROPS = {};      // id -> {id, ar, en, map, fn}
export const MAP_PROPS = { balad: [], camp: [], majlis: [] };
function reg(id, ar, en, map, fn) { PROPS[id] = { id, ar, en, map, fn }; MAP_PROPS[map].push(id); }

// ---------- reusable shapes ----------
const gasCyl = (col) => B => B.cyl(0.17, 0.17, 0.8, 'metal', col, 0, 0.48, 0, 14)
  .sph(0.17, 'metal', col, 0, 0.88, 0, 1, 0.45, 1, 14)
  .cyl(0.17, 0.15, 0.08, 'metal', col, 0, 0.04, 0, 14)
  .cyl(0.05, 0.05, 0.08, 'brass', W, 0, 0.98, 0)
  .tor(0.11, 0.025, 'metal', col, 0, 1.06, 0, 0, 0, 0);
const sack = (col, filled) => B => {
  B.cyl(0.24, 0.26, 0.55, 'burlap', W, 0, 0.275, 0, 10);
  B.tor(0.24, 0.04, 'burlap', W, 0, 0.55, 0, PI / 2);
  if (filled) B.sph(0.22, 'dates', col, 0, 0.5, 0, 1, 0.45, 1);
  else B.sph(0.25, 'burlap', W, 0, 0.55, 0, 1, 0.5, 1);
};
const plasticChair = (col) => B => {
  B.box(0.46, 0.05, 0.44, 'plastic', col, 0, 0.44, 0);
  for (const [x, z] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) B.cyl(0.025, 0.03, 0.44, 'plastic', col, x, 0.22, z, 6, x > 0 ? 0 : 0, 0, x * 0.25);
  B.box(0.46, 0.42, 0.05, 'plastic', col, 0, 0.68, -0.21, -0.12);
  B.box(0.05, 0.05, 0.4, 'plastic', col, -0.22, 0.64, 0); B.box(0.05, 0.05, 0.4, 'plastic', col, 0.22, 0.64, 0);
};
const crate = (w, h, d) => B => {
  B.box(w, h, d, 'wood', 0xd6b089, 0, h / 2, 0);
  B.box(w + 0.02, 0.06, 0.06, 'wood', 0x9a6a40, 0, h * 0.25, d / 2); B.box(w + 0.02, 0.06, 0.06, 'wood', 0x9a6a40, 0, h * 0.75, d / 2);
  B.box(w + 0.02, 0.06, 0.06, 'wood', 0x9a6a40, 0, h * 0.25, -d / 2); B.box(w + 0.02, 0.06, 0.06, 'wood', 0x9a6a40, 0, h * 0.75, -d / 2);
};
const tire = (B, x = 0, y = 0.12, z = 0) => B.tor(0.3, 0.12, 'rubber', W, x, y, z, PI / 2).cyl(0.2, 0.2, 0.16, 'metal', 0x888888, x, y, z, 10);
const thermos = (col) => B => {
  B.cyl(0.09, 0.1, 0.34, 'plastic', col, 0, 0.17, 0, 12).cyl(0.06, 0.09, 0.07, 'brass', W, 0, 0.375, 0, 12)
    .cyl(0.035, 0.05, 0.06, 'plastic', col, 0, 0.44, 0, 10).box(0.03, 0.22, 0.05, 'plastic', col, 0.11, 0.2, 0);
};
const dallah = (col) => B => {
  B.lathe([[0, 0], [0.13, 0], [0.14, 0.03], [0.12, 0.12], [0.07, 0.17], [0.05, 0.24], [0.07, 0.28], [0.04, 0.32], [0, 0.36]], 'brass', col);
  B.cyl(0.012, 0.025, 0.2, 'brass', col, 0.12, 0.2, 0, 6, 0, 0, -1.0);
  B.tor(0.05, 0.012, 'brass', col, -0.1, 0.2, 0, 0, 0, 0.3);
};
const cushion = (tex, col) => B => B.box(0.75, 0.16, 0.6, tex, col, 0, 0.08, 0).box(0.77, 0.04, 0.62, 'fabric', 0x2a1f1a, 0, 0.16, 0);
const masnad = (tex, col) => B => B.cyl(0.17, 0.17, 0.7, tex, col, 0, 0.17, 0, 12, 0, 0, PI / 2).cyl(0.15, 0.15, 0.03, 'fabric', 0xd4a133, 0.36, 0.17, 0, 12, 0, 0, PI / 2).cyl(0.15, 0.15, 0.03, 'fabric', 0xd4a133, -0.36, 0.17, 0, 12, 0, 0, PI / 2);
const cardBox = (s) => B => B.box(s, s * 0.8, s * 0.9, 'paper', W, 0, s * 0.4, 0);
const pickup = (col) => B => {
  B.box(1.9, 0.6, 4.8, 'metal', col, 0, 0.75, 0);
  B.box(1.8, 0.7, 1.7, 'metal', col, 0, 1.4, 0.55);
  B.box(1.7, 0.5, 0.06, 'darkglass', 0x88aabb, 0, 1.45, 1.42, -0.35);
  B.box(1.9, 0.35, 0.05, 'metal', col, 0, 1.2, -2.4).box(0.05, 0.35, 2.1, 'metal', col, 0.93, 1.22, -1.35).box(0.05, 0.35, 2.1, 'metal', col, -0.93, 1.22, -1.35);
  B.box(1.95, 0.2, 0.12, 'metal', 0x333333, 0, 0.55, 2.42).box(0.3, 0.12, 0.04, 'glass', 0xfff0c0, 0.65, 0.85, 2.41).box(0.3, 0.12, 0.04, 'glass', 0xfff0c0, -0.65, 0.85, 2.41);
  for (const [x, z] of [[0.85, 1.5], [-0.85, 1.5], [0.85, -1.5], [-0.85, -1.5]]) B.tor(0.3, 0.13, 'rubber', W, x, 0.42, z, 0, PI / 2).cyl(0.2, 0.2, 0.2, 'metal', 0xaaaaaa, x, 0.42, z, 10, 0, 0, PI / 2);
};

// ================= AL-BALAD ALLEY =================
reg('gas_blue', 'أسطوانة غاز زرقا', 'Gas cylinder (blue)', 'balad', M('gas', gasCyl(0x3c5f8a), B => B.model(modelParts('gas', { select: n => /clean/.test(n), height: 0.95 }))));
reg('gas_orange', 'أسطوانة غاز برتقالية', 'Gas cylinder (orange)', 'balad', M('gas', gasCyl(0xc8602a), B => B.model(modelParts('gas', { select: n => /fire/.test(n), height: 0.95 }))));
reg('gas_rust', 'أسطوانة غاز مصدّية', 'Rusty gas cylinder', 'balad', M('gas', gasCyl(0x8a4a30), B => B.model(modelParts('gas', { select: n => /dirt/.test(n), height: 0.95, upright: true }))));
reg('gas_small', 'أسطوانة غاز صغيرة', 'Small gas cylinder', 'balad', B => B.cyl(0.13, 0.13, 0.45, 'metal', 0x9aa0a6, 0, 0.27, 0, 12).sph(0.13, 'metal', 0x9aa0a6, 0, 0.5, 0, 1, 0.5, 1).cyl(0.04, 0.04, 0.08, 'brass', W, 0, 0.6, 0));
const tank = col => B => B.cyl(0.6, 0.6, 1.2, 'plastic', col, 0, 0.7, 0, 16).cyl(0.62, 0.62, 0.06, 'plastic', col, 0, 0.35, 0, 16).cyl(0.62, 0.62, 0.06, 'plastic', col, 0, 0.75, 0, 16).cyl(0.62, 0.62, 0.06, 'plastic', col, 0, 1.15, 0, 16).cyl(0.2, 0.2, 0.12, 'plastic', col, 0, 1.36, 0, 12).box(1.1, 0.1, 1.1, 'metal', 0x555555, 0, 0.05, 0);
reg('tank_white', 'خزان موية أبيض', 'Water tank (white)', 'balad', tank(0xe8e8e2));
reg('tank_black', 'خزان موية أسود', 'Water tank (black)', 'balad', tank(0x3a3a3a));
reg('crate_s', 'صندوق خشب صغير', 'Small wooden crate', 'balad', crate(0.5, 0.4, 0.4));
reg('crate_l', 'صندوق خشب كبير', 'Large wooden crate', 'balad', crate(0.9, 0.7, 0.7));
reg('crate_stack', 'صناديق فوق بعض', 'Crate stack', 'balad', B => { crate(0.8, 0.6, 0.6)(B); B.box(0.6, 0.45, 0.45, 'wood', 0xc8a07a, 0.05, 0.825, 0, 0, 0.3); });
reg('sack_spice_red', 'خيشة بهارات حمرا', 'Red spice sack', 'balad', sack(0xc0441c, true));
reg('sack_spice_yel', 'خيشة كركم', 'Turmeric sack', 'balad', sack(0xe0a020, true));
reg('sack_spice_grn', 'خيشة حبهان', 'Cardamom sack', 'balad', sack(0x7c8f3a, true));
reg('sack_rice', 'كيس رز', 'Rice sack', 'balad', sack(0, false));
reg('lantern_balad', 'فانوس', 'Lantern', 'balad', B => B.box(0.2, 0.02, 0.2, 'metal', 0x2a2a2a, 0, 0.01, 0).box(0.16, 0.26, 0.16, 'glass', 0xffc070, 0, 0.15, 0, 0, 0, 0, { emissive: 0xffa040, emissiveIntensity: 0.9 }).cyl(0.01, 0.13, 0.1, 'metal', 0x2a2a2a, 0, 0.33, 0, 4, 0, PI / 4).tor(0.04, 0.008, 'metal', 0x2a2a2a, 0, 0.42, 0));
reg('zeer_s', 'زير فخار صغير', 'Small clay jar', 'balad', B => B.lathe([[0, 0], [0.1, 0], [0.18, 0.12], [0.19, 0.22], [0.12, 0.36], [0.08, 0.4], [0.1, 0.44], [0, 0.44]], 'clay'));
reg('zeer_l', 'زير فخار كبير', 'Large clay jar', 'balad', B => B.lathe([[0, 0], [0.16, 0], [0.32, 0.25], [0.34, 0.45], [0.22, 0.72], [0.14, 0.8], [0.17, 0.86], [0, 0.86]], 'clay'));
reg('chair_white', 'كرسي بلاستيك أبيض', 'White plastic chair', 'balad', plasticChair(0xeeeeee));
reg('chair_green', 'كرسي بلاستيك أخضر', 'Green plastic chair', 'balad', plasticChair(0x3f7a45));
reg('table_plastic', 'طاولة بلاستيك', 'Plastic table', 'balad', B => { B.cyl(0.45, 0.45, 0.04, 'plastic', 0xeeeeee, 0, 0.72, 0, 16); for (let i = 0; i < 4; i++) B.cyl(0.025, 0.03, 0.72, 'plastic', 0xeeeeee, Math.cos(i * PI / 2) * 0.33, 0.36, Math.sin(i * PI / 2) * 0.33, 6); });
reg('wheelbarrow', 'عربية بناء', 'Wheelbarrow', 'balad', B => { B.box(0.6, 0.3, 0.8, 'metal', 0x2e6b3a, 0, 0.5, 0.05, 0.15); B.tor(0.18, 0.05, 'rubber', W, 0, 0.2, 0.55, 0, PI / 2); B.box(0.04, 0.04, 1.2, 'metal', 0x333333, 0.25, 0.38, -0.2, 0.25); B.box(0.04, 0.04, 1.2, 'metal', 0x333333, -0.25, 0.38, -0.2, 0.25); });
reg('tire', 'كفر', 'Tire', 'balad', B => B.tor(0.32, 0.13, 'rubber', W, 0, 0.13, 0, PI / 2, 0, 0, 18));
reg('tire_stack', 'كفرات فوق بعض', 'Tire stack', 'balad', B => { for (let i = 0; i < 3; i++) B.tor(0.32, 0.13, 'rubber', W, 0.02 * i, 0.13 + i * 0.25, 0, PI / 2, 0, 0, 18); });
reg('bin_green', 'برميل زبالة أخضر', 'Wheelie bin', 'balad', B => B.box(0.6, 0.95, 0.7, 'plastic', 0x2f6a3a, 0, 0.55, 0).box(0.64, 0.06, 0.76, 'plastic', 0x245530, 0, 1.05, 0).tor(0.09, 0.04, 'rubber', W, 0.26, 0.09, -0.3, 0, PI / 2).tor(0.09, 0.04, 'rubber', W, -0.26, 0.09, -0.3, 0, PI / 2));
reg('barrel_blue', 'برميل بلاستيك أزرق', 'Blue plastic barrel', 'balad', B => B.cyl(0.3, 0.3, 0.9, 'plastic', 0x2d5d9a, 0, 0.45, 0, 14).tor(0.3, 0.025, 'plastic', 0x2d5d9a, 0, 0.3, 0, PI / 2).tor(0.3, 0.025, 'plastic', 0x2d5d9a, 0, 0.6, 0, PI / 2));
reg('drum_rust', 'برميل حديد', 'Oil drum', 'balad', B => B.cyl(0.3, 0.3, 0.88, 'metal', 0x7a3a22, 0, 0.44, 0, 14).tor(0.3, 0.02, 'metal', 0x5a2a18, 0, 0.3, 0, PI / 2).tor(0.3, 0.02, 'metal', 0x5a2a18, 0, 0.6, 0, PI / 2));
reg('palm_pot', 'نخلة في قصرية', 'Potted palm', 'balad', M('youngpalm', B => { B.lathe([[0, 0], [0.2, 0], [0.24, 0.05], [0.28, 0.4], [0.3, 0.42], [0, 0.42]], 'clay'); B.cyl(0.25, 0.25, 0.02, 'sand', 0x8a6a4a, 0, 0.4, 0, 12); B.parts_(shift(pottedPalm(7), 0, 0.4, 0)); }, B => { B.lathe([[0, 0], [0.2, 0], [0.24, 0.05], [0.28, 0.4], [0.3, 0.42], [0, 0.42]], 'clay'); B.cyl(0.25, 0.25, 0.02, 'sand', 0x8a6a4a, 0, 0.4, 0, 12); B.model(modelParts('youngpalm'), 0, 0.38, 0); }));
reg('flower_pot', 'قصرية ورد', 'Flower pot', 'balad', B => B.lathe([[0, 0], [0.12, 0], [0.16, 0.25], [0, 0.25]], 'clay').sph(0.2, 'leaves', 0x8aa050, 0, 0.35, 0, 1, 0.7, 1).sph(0.05, 'fabric', 0xd03050, 0.08, 0.48, 0.05).sph(0.05, 'fabric', 0xe060a0, -0.07, 0.45, -0.06));
reg('ac_unit', 'مكيف خارجي', 'AC outdoor unit', 'balad', B => B.box(0.85, 0.6, 0.32, 'plastic', 0xdcdcd4, 0, 0.36, 0).cyl(0.22, 0.22, 0.02, 'metal', 0x444444, 0.12, 0.36, 0.165, 16, PI / 2).box(0.85, 0.06, 0.4, 'metal', 0x666666, 0, 0.03, 0));
reg('meter_box', 'صندوق عداد كهربا', 'Electricity meter box', 'balad', B => B.box(0.4, 0.55, 0.22, 'metal', 0xb8b8a8, 0, 0.275, 0).box(0.14, 0.14, 0.02, 'glass', 0x99ccaa, 0, 0.36, 0.115));
reg('sat_dish', 'دش', 'Satellite dish', 'balad', B => B.cyl(0.03, 0.03, 0.8, 'metal', 0x888888, 0, 0.4, 0, 6).lathe([[0, 0], [0.4, 0.12], [0.42, 0.13], [0, 0.03]], 'plastic', 0xe6e6e6, 0, 0.75, 0, 16).box(0.08, 0.08, 0.08, 'plastic', 0x333333, 0, 1.05, 0));
reg('bench_wood', 'كرسي خشب طويل', 'Wooden bench', 'balad', B => B.box(1.5, 0.08, 0.4, 'wood', W, 0, 0.45, 0).box(0.08, 0.45, 0.36, 'wood', 0x8a5a35, 0.65, 0.22, 0).box(0.08, 0.45, 0.36, 'wood', 0x8a5a35, -0.65, 0.22, 0));
reg('stool', 'كرسي صغير', 'Stool', 'balad', B => { B.cyl(0.18, 0.18, 0.05, 'wood', W, 0, 0.45, 0, 10); for (let i = 0; i < 3; i++) B.cyl(0.02, 0.025, 0.45, 'wood', 0x7a4a2a, Math.cos(i * 2.1) * 0.13, 0.22, Math.sin(i * 2.1) * 0.13, 5); });
reg('carpet_roll', 'سجادة ملفوفة', 'Rolled carpet', 'balad', B => B.cyl(0.18, 0.18, 1.8, 'carpet', W, 0, 0.18, 0, 12, 0, 0, PI / 2));
reg('bucket', 'سطل', 'Bucket', 'balad', B => B.cyl(0.16, 0.12, 0.3, 'plastic', 0xd04030, 0, 0.15, 0, 12).tor(0.15, 0.01, 'metal', 0x888888, 0, 0.3, 0, 0, 0, 0));
reg('jerrycan_grn', 'جالون أخضر', 'Green jerry can', 'balad', M('jerry', B => B.box(0.35, 0.45, 0.16, 'metal', 0x3f5a2a, 0, 0.225, 0).box(0.06, 0.08, 0.04, 'metal', 0x2a3a1a, 0.12, 0.49, 0).box(0.16, 0.04, 0.04, 'metal', 0x2a3a1a, -0.05, 0.47, 0), B => B.model(modelParts('jerry', { select: n => n === 'Object_10', height: 0.47 }))));
reg('orange_crate', 'صندوق برتقال', 'Orange crate', 'balad', B => { B.box(0.55, 0.3, 0.38, 'wood', 0xe0c090, 0, 0.15, 0); for (let i = 0; i < 6; i++) B.sph(0.07, 'orange', W, -0.18 + (i % 3) * 0.18, 0.3, (i < 3 ? -0.08 : 0.08)); });
reg('watermelon', 'حبحبة', 'Watermelon', 'balad', B => B.sph(0.22, 'watermelon', W, 0, 0.18, 0, 1.25, 0.85, 1));
reg('watermelon_pile', 'كومة حبحب', 'Watermelon pile', 'balad', B => { for (const [x, z, y] of [[-0.3, 0, 0.18], [0.25, 0.05, 0.18], [0, -0.3, 0.18], [0, 0.3, 0.18], [0, 0, 0.5]]) B.sph(0.22, 'watermelon', W, x, y, z, 1.2, 0.85, 1); });
reg('bread_basket', 'سلة عيش', 'Bread basket', 'balad', B => B.lathe([[0, 0], [0.22, 0], [0.3, 0.15], [0.28, 0.16], [0, 0.04]], 'hay').cyl(0.16, 0.16, 0.04, 'paper', 0xffe0b0, 0.04, 0.16, 0, 12, 0.2).cyl(0.16, 0.16, 0.04, 'paper', 0xffd8a0, -0.06, 0.19, 0.03, 12, -0.15));
reg('birdcage', 'قفص عصافير', 'Bird cage', 'balad', B => { B.cyl(0.22, 0.22, 0.03, 'metal', 0xc8a040, 0, 0.02, 0, 12); for (let i = 0; i < 10; i++) B.cyl(0.006, 0.006, 0.42, 'metal', 0xc8a040, Math.cos(i * PI / 5) * 0.21, 0.22, Math.sin(i * PI / 5) * 0.21, 3); B.sph(0.22, 'metal', 0xc8a040, 0, 0.42, 0, 1, 0.4, 1, 10); B.sph(0.05, 'fabric', 0xe8d040, 0, 0.18, 0, 1.4, 1, 1); });
reg('tv_old', 'تلفزيون قديم', 'Old CRT TV', 'balad', B => B.box(0.6, 0.48, 0.5, 'plastic', 0x6a5a48, 0, 0.24, 0).box(0.46, 0.34, 0.02, 'screen', W, 0, 0.26, 0.25).cyl(0.004, 0.004, 0.4, 'metal', 0x999999, 0.08, 0.6, 0, 3, 0, 0, -0.4).cyl(0.004, 0.004, 0.4, 'metal', 0x999999, -0.08, 0.6, 0, 3, 0, 0, 0.4));
reg('suitcase_brown', 'شنطة سفر بني', 'Brown suitcase', 'balad', B => B.box(0.5, 0.7, 0.24, 'fabric', 0x6a4028, 0, 0.37, 0).box(0.16, 0.04, 0.04, 'metal', 0x222222, 0, 0.75, 0).tor(0.03, 0.015, 'rubber', W, 0.2, 0.03, 0.08, 0, PI / 2).tor(0.03, 0.015, 'rubber', W, -0.2, 0.03, 0.08, 0, PI / 2));
reg('box_s', 'كرتون صغير', 'Small cardboard box', 'balad', cardBox(0.35));
reg('box_m', 'كرتون وسط', 'Medium cardboard box', 'balad', cardBox(0.55));
reg('box_l', 'كرتون كبير', 'Large cardboard box', 'balad', cardBox(0.85));
reg('cone', 'قمع مرور', 'Traffic cone', 'balad', B => B.box(0.42, 0.04, 0.42, 'rubber', 0x333333, 0, 0.02, 0).cyl(0.03, 0.15, 0.62, 'plastic', 0xe8601a, 0, 0.35, 0, 10).cyl(0.1, 0.12, 0.1, 'plastic', W, 0, 0.32, 0, 10));
reg('extinguisher', 'طفاية حريق', 'Fire extinguisher', 'balad', B => B.cyl(0.09, 0.09, 0.5, 'metal', 0xc02020, 0, 0.25, 0, 12).sph(0.09, 'metal', 0xc02020, 0, 0.5, 0, 1, 0.5, 1).box(0.04, 0.1, 0.12, 'metal', 0x222222, 0, 0.6, 0.02).cyl(0.015, 0.015, 0.3, 'rubber', W, 0.1, 0.4, 0, 4, 0, 0, 0.3));
reg('bicycle', 'سيكل', 'Bicycle', 'balad', B => { B.tor(0.32, 0.03, 'rubber', W, 0.5, 0.34, 0, 0, 0, 0, 16).tor(0.32, 0.03, 'rubber', W, -0.5, 0.34, 0, 0, 0, 0, 16); B.cyl(0.02, 0.02, 0.9, 'metal', 0x2a6aa0, 0, 0.62, 0, 5, 0, 0, PI / 2).cyl(0.02, 0.02, 0.6, 'metal', 0x2a6aa0, -0.2, 0.5, 0, 5, 0, 0, -0.9).cyl(0.02, 0.02, 0.55, 'metal', 0x2a6aa0, 0.3, 0.5, 0, 5, 0, 0, 0.7).box(0.22, 0.05, 0.1, 'fabric', 0x222222, -0.25, 0.85, 0).box(0.04, 0.04, 0.45, 'metal', 0x333333, 0.45, 0.95, 0); });
reg('date_palm', 'نخلة', 'Date palm', 'balad', M('tallpalm', B => B.parts_(palm(4.2, 21)), B => B.model(modelParts('tallpalm'))));
reg('food_cart', 'عربية بليلة', 'Street food cart', 'balad', B => { B.box(1.2, 0.5, 0.7, 'metal', 0xb8b8b0, 0, 0.75, 0); B.cyl(0.22, 0.22, 0.25, 'metal', 0x999999, 0.25, 1.12, 0, 12); B.box(1.3, 0.04, 0.8, 'fabric', 0xb03028, 0, 1.75, 0); for (const x of [-0.6, 0.6]) B.cyl(0.015, 0.015, 0.75, 'metal', 0x666666, x, 1.38, 0.35, 4); tire(B, 0.4, 0.25, 0.38); tire(B, -0.4, 0.25, 0.38); });
reg('sabeel', 'برادة موية سبيل', 'Street water cooler', 'balad', B => B.box(0.7, 1.1, 0.5, 'metal', 0xd8d8d2, 0, 0.55, 0).box(0.72, 0.1, 0.52, 'metal', 0x2a6a9a, 0, 1.12, 0).box(0.05, 0.05, 0.08, 'metal', 0x888888, 0.15, 0.9, 0.28).box(0.05, 0.05, 0.08, 'metal', 0x888888, -0.15, 0.9, 0.28).box(0.5, 0.04, 0.15, 'metal', 0x777777, 0, 0.6, 0.3));
reg('shoe_rack_balad', 'رف جزم خشب', 'Wooden shoe shelf', 'balad', B => { B.box(0.8, 0.04, 0.3, 'wood', W, 0, 0.02, 0).box(0.8, 0.04, 0.3, 'wood', W, 0, 0.3, 0).box(0.8, 0.04, 0.3, 'wood', W, 0, 0.58, 0).box(0.04, 0.6, 0.3, 'wood', W, 0.38, 0.3, 0).box(0.04, 0.6, 0.3, 'wood', W, -0.38, 0.3, 0).box(0.25, 0.1, 0.12, 'fabric', 0x3a2a1a, -0.15, 0.36, 0).box(0.25, 0.1, 0.12, 'fabric', 0x222244, 0.15, 0.08, 0); });
reg('broom_bucket', 'مكنسة وسطل', 'Broom & bucket', 'balad', B => B.cyl(0.16, 0.12, 0.3, 'plastic', 0x3060c0, 0, 0.15, 0, 12).cyl(0.015, 0.015, 1.2, 'wood', W, 0.2, 0.6, 0, 5, 0, 0, -0.15).box(0.3, 0.12, 0.06, 'hay', W, 0.29, 0.06, 0));

// ================= DESERT CAMP =================
reg('dallah_gold', 'دلّة ذهبية', 'Golden dallah', 'camp', dallah(W));
reg('dallah_silver', 'دلّة فضية', 'Silver dallah', 'camp', dallah(0x9a9a9a));
reg('thermos_red', 'ترمس أحمر', 'Red thermos', 'camp', thermos(0xb02a28));
reg('thermos_blue', 'ترمس أزرق', 'Blue thermos', 'camp', thermos(0x2a4aa0));
reg('thermos_green', 'ترمس أخضر', 'Green thermos', 'camp', thermos(0x2a7a4a));
reg('thermos_cream', 'ترمس كريمي', 'Cream thermos', 'camp', thermos(0xe8dcc0));
reg('tea_tray', 'صينية شاهي', 'Tea tray', 'camp', B => { B.cyl(0.25, 0.25, 0.02, 'brass', W, 0, 0.01, 0, 18); for (let i = 0; i < 5; i++) B.cyl(0.03, 0.025, 0.08, 'glass', W, Math.cos(i * 1.25) * 0.14, 0.06, Math.sin(i * 1.25) * 0.14, 8); B.sph(0.07, 'metal', 0xd0d0d0, 0, 0.08, 0, 1, 0.9, 1); });
reg('firewood', 'كومة حطب', 'Firewood pile', 'camp', B => { for (let i = 0; i < 9; i++) B.cyl(0.06, 0.07, 0.9, 'trunk', W, (i % 3 - 1) * 0.14, 0.07 + Math.floor(i / 3) * 0.12, 0, 6, PI / 2, i * 0.3, 0); });
reg('log', 'جذع حطب', 'Log', 'camp', B => B.cyl(0.14, 0.16, 1.1, 'trunk', W, 0, 0.15, 0, 8, 0, 0, PI / 2));
reg('fire_pit', 'منقلة نار', 'Fire pit', 'camp', B => { for (let i = 0; i < 9; i++) B.sph(0.1, 'rock', 0x888888, Math.cos(i * 0.7) * 0.38, 0.07, Math.sin(i * 0.7) * 0.38, 1.2, 0.7, 1); B.cyl(0.32, 0.32, 0.03, 'concrete', 0x333333, 0, 0.02, 0, 12); B.cyl(0.04, 0.04, 0.4, 'trunk', W, 0, 0.1, 0, 5, 0.9, 0.5, 0); B.cyl(0.04, 0.04, 0.4, 'trunk', W, 0, 0.1, 0, 5, 0.9, 2.5, 0); });
reg('cushion_sadu', 'مركى سدو أحمر', 'Red sadu floor cushion', 'camp', cushion('sadu', W));
reg('cushion_green', 'مركى أخضر', 'Green floor cushion', 'camp', cushion('fabric', 0x3a6a4a));
reg('masnad_red', 'مسند أحمر', 'Red arm pillow', 'camp', masnad('sadu', W));
reg('masnad_black', 'مسند أسود', 'Black arm pillow', 'camp', masnad('fabric', 0x2a2420));
reg('rug_sadu', 'بساط سدو ملفوف', 'Rolled sadu rug', 'camp', B => B.cyl(0.2, 0.2, 1.4, 'sadu', W, 0, 0.2, 0, 12, 0, 0, PI / 2));
reg('cooler_red', 'ثلاجة رحلات حمرا', 'Red cooler box', 'camp', B => B.box(0.6, 0.4, 0.4, 'plastic', 0xc83028, 0, 0.2, 0).box(0.62, 0.08, 0.42, 'plastic', W, 0, 0.44, 0).box(0.3, 0.04, 0.04, 'plastic', W, 0, 0.5, 0));
reg('cooler_blue', 'ثلاجة رحلات زرقا', 'Blue cooler box', 'camp', B => B.box(0.6, 0.4, 0.4, 'plastic', 0x2a5ab0, 0, 0.2, 0).box(0.62, 0.08, 0.42, 'plastic', W, 0, 0.44, 0).box(0.3, 0.04, 0.04, 'plastic', W, 0, 0.5, 0));
reg('water_jug', 'جالون موية كبير', 'Big water jug', 'camp', B => B.cyl(0.14, 0.14, 0.4, 'plastic', 0x4a8ad0, 0, 0.2, 0, 12).sph(0.14, 'plastic', 0x4a8ad0, 0, 0.4, 0, 1, 0.5, 1).cyl(0.05, 0.05, 0.08, 'plastic', 0x2050a0, 0, 0.5, 0, 8));
reg('gas_camp', 'غاز رحلات صغير', 'Camping gas', 'camp', B => B.sph(0.16, 'metal', 0x2a6ac0, 0, 0.16, 0, 1, 1.1, 1).cyl(0.05, 0.05, 0.1, 'brass', W, 0, 0.36, 0).cyl(0.17, 0.17, 0.04, 'metal', 0x2a6ac0, 0, 0.02, 0));
reg('camp_stove', 'دافور', 'Camp stove', 'camp', B => { B.cyl(0.18, 0.18, 0.06, 'metal', 0x333333, 0, 0.12, 0, 12); for (let i = 0; i < 3; i++) B.box(0.03, 0.12, 0.03, 'metal', 0x333333, Math.cos(i * 2.1) * 0.15, 0.06, Math.sin(i * 2.1) * 0.15); B.tor(0.12, 0.012, 'metal', 0x555555, 0, 0.17, 0, PI / 2); });
reg('kerosene_lamp', 'تريك', 'Kerosene lamp', 'camp', B => B.cyl(0.09, 0.1, 0.1, 'metal', 0x8a2a20, 0, 0.05, 0, 10).sph(0.08, 'glass', 0xffd080, 0, 0.2, 0, 1, 1.2, 1, 10, { emissive: 0xffa040, emissiveIntensity: 1.0 }).cyl(0.06, 0.09, 0.06, 'metal', 0x8a2a20, 0, 0.32, 0, 10).tor(0.08, 0.008, 'metal', 0x333333, 0, 0.42, 0));
reg('rock_s', 'صخرة صغيرة', 'Small rock', 'camp', B => B.sph(0.3, 'rock', W, 0, 0.2, 0, 1.3, 0.8, 1, 6));
reg('rock_l', 'صخرة كبيرة', 'Big rock', 'camp', B => B.sph(0.8, 'rock', W, 0, 0.6, 0, 1.4, 0.9, 1.1, 6).sph(0.5, 'rock', W, 0.6, 0.4, 0.3, 1, 0.8, 1, 6));
reg('rock_flat', 'صخرة مسطحة', 'Flat rock', 'camp', B => B.sph(0.6, 'rock', W, 0, 0.1, 0, 1.3, 0.3, 1, 6));
reg('bush', 'شجيرة يابسة', 'Dry bush', 'camp', B => B.parts_(bush(9).map(p => ({ ...p, col: 0xc8b078, opts: { sway: 0.3 } }))));
reg('acacia', 'شجرة سمر', 'Acacia tree', 'camp', M('acacia', B => B.parts_(acacia(5)), B => B.model(modelParts('acacia'))));
reg('camel', 'ناقة', 'Camel', 'camp', M('camel', B => B.box(0.6, 1.2, 2.2, 'fabric', 0xc09060, 0, 1.0, 0), B => B.model(modelParts('camel'))));
reg('sandbag', 'كيس رمل', 'Sandbag', 'camp', B => B.box(0.7, 0.22, 0.4, 'burlap', 0xd8c090, 0, 0.11, 0).sph(0.22, 'burlap', 0xd8c090, 0, 0.18, 0, 1.6, 0.3, 0.9));
reg('spare_tire', 'سبير', 'Spare tire', 'camp', B => { tire(B, 0, 0.42, 0); }), PROPS.spare_tire.rot = [PI / 2, 0, 0];
reg('generator', 'ماطور كهربا', 'Generator', 'camp', B => B.box(0.7, 0.5, 0.5, 'metal', 0xe0b020, 0, 0.35, 0).box(0.75, 0.04, 0.04, 'metal', 0x222222, 0, 0.62, 0.25).box(0.75, 0.04, 0.04, 'metal', 0x222222, 0, 0.62, -0.25).box(0.04, 0.6, 0.04, 'metal', 0x222222, 0.37, 0.3, 0.25).box(0.04, 0.6, 0.04, 'metal', 0x222222, -0.37, 0.3, -0.25).cyl(0.08, 0.08, 0.05, 'metal', 0x333333, 0.1, 0.62, 0));
reg('jerrycan_red', 'جالون بنزين أحمر', 'Red fuel can', 'camp', M('jerry', B => B.box(0.35, 0.45, 0.16, 'metal', 0xb02020, 0, 0.225, 0).box(0.06, 0.08, 0.04, 'metal', 0x222222, 0.12, 0.49, 0).box(0.16, 0.04, 0.04, 'metal', 0x222222, -0.05, 0.47, 0), B => B.model(modelParts('jerry', { select: n => n === 'Object_6', height: 0.47 }))));
const campChair = col => B => { B.box(0.5, 0.04, 0.45, 'fabric', col, 0, 0.42, 0); B.box(0.5, 0.45, 0.04, 'fabric', col, 0, 0.66, -0.22, -0.15); B.box(0.04, 0.42, 0.04, 'metal', 0x222222, 0.24, 0.21, 0.2, 0.3); B.box(0.04, 0.42, 0.04, 'metal', 0x222222, -0.24, 0.21, 0.2, 0.3); B.box(0.04, 0.42, 0.04, 'metal', 0x222222, 0.24, 0.21, -0.2, -0.3); B.box(0.04, 0.42, 0.04, 'metal', 0x222222, -0.24, 0.21, -0.2, -0.3); B.box(0.06, 0.04, 0.4, 'fabric', 0x222222, 0.27, 0.6, 0).box(0.06, 0.04, 0.4, 'fabric', 0x222222, -0.27, 0.6, 0); };
reg('chair_camp_green', 'كرسي رحلات أخضر', 'Green camping chair', 'camp', campChair(0x3a5a3a));
reg('chair_camp_blue', 'كرسي رحلات أزرق', 'Blue camping chair', 'camp', campChair(0x2a3a6a));
reg('camp_table', 'طاولة رحلات', 'Camping table', 'camp', B => B.box(0.9, 0.04, 0.6, 'metal', 0xc0c0c0, 0, 0.7, 0).box(0.04, 0.7, 0.04, 'metal', 0x444444, 0.4, 0.35, 0.26).box(0.04, 0.7, 0.04, 'metal', 0x444444, -0.4, 0.35, 0.26).box(0.04, 0.7, 0.04, 'metal', 0x444444, 0.4, 0.35, -0.26).box(0.04, 0.7, 0.04, 'metal', 0x444444, -0.4, 0.35, -0.26));
reg('kettle_black', 'براد شاهي أسود', 'Black tea kettle', 'camp', B => B.lathe([[0, 0], [0.13, 0], [0.14, 0.08], [0.1, 0.18], [0.05, 0.2], [0, 0.22]], 'metal', 0x2a2a2a).cyl(0.012, 0.02, 0.16, 'metal', 0x2a2a2a, 0.14, 0.12, 0, 5, 0, 0, -0.9).tor(0.08, 0.01, 'metal', 0x2a2a2a, 0, 0.24, 0));
reg('cook_pot', 'قدر طبخ كبير', 'Big cooking pot', 'camp', B => B.cyl(0.4, 0.38, 0.45, 'metal', 0xb8b8b8, 0, 0.225, 0, 16).cyl(0.41, 0.41, 0.04, 'metal', 0x999999, 0, 0.47, 0, 16).box(0.12, 0.04, 0.06, 'metal', 0x666666, 0.45, 0.4, 0).box(0.12, 0.04, 0.06, 'metal', 0x666666, -0.45, 0.4, 0));
reg('bucket_metal', 'سطل حديد', 'Metal bucket', 'camp', B => B.cyl(0.17, 0.13, 0.32, 'metal', 0x9a9a9a, 0, 0.16, 0, 12).tor(0.16, 0.008, 'metal', 0x555555, 0, 0.32, 0, 0, 0, 0));
reg('pickup_white', 'ونيت أبيض', 'White pickup', 'camp', M('hilux', B => B.parts_(pickupTruck(0xe8e8e4)), B => B.model(modelParts('hilux'))));
reg('pickup_red', 'ونيت أحمر', 'Red pickup', 'camp', M('hilux', B => B.parts_(pickupTruck(0xa8241e)), B => B.model(modelParts('hilux'), 0, 0, 0, 0, 0xd88070)));
reg('camel_saddle', 'شداد جمل', 'Camel saddle', 'camp', B => { B.box(0.7, 0.1, 0.5, 'sadu', W, 0, 0.35, 0); B.box(0.06, 0.6, 0.06, 'wood', 0x6a3a1a, 0.3, 0.6, 0, 0, 0, 0.2); B.box(0.06, 0.6, 0.06, 'wood', 0x6a3a1a, -0.3, 0.6, 0, 0, 0, -0.2); B.box(0.5, 0.3, 0.06, 'wood', 0x6a3a1a, 0, 0.15, 0.2); B.box(0.5, 0.3, 0.06, 'wood', 0x6a3a1a, 0, 0.15, -0.2); });
reg('dates_box', 'كرتون تمر', 'Dates box', 'camp', B => B.box(0.5, 0.2, 0.35, 'paper', 0xd8a860, 0, 0.1, 0).box(0.46, 0.05, 0.31, 'dates', W, 0, 0.21, 0));
reg('hay_bale', 'بالة برسيم', 'Hay bale', 'camp', B => B.box(0.9, 0.45, 0.5, 'hay', W, 0, 0.225, 0).box(0.92, 0.03, 0.03, 'plastic', 0xc03020, 0, 0.46, 0.12).box(0.92, 0.03, 0.03, 'plastic', 0xc03020, 0, 0.46, -0.12));
reg('ammo_crate', 'صندوق عدّة أخضر', 'Green tool crate', 'camp', B => B.box(0.7, 0.35, 0.4, 'wood', 0x4a5a32, 0, 0.175, 0).box(0.72, 0.05, 0.42, 'wood', 0x3a4a28, 0, 0.36, 0).box(0.08, 0.06, 0.02, 'metal', 0x333333, 0, 0.3, 0.21));
reg('speaker', 'سماعة رحلات', 'Portable speaker', 'camp', B => B.box(0.45, 0.6, 0.3, 'plastic', 0x1a1a1a, 0, 0.3, 0).cyl(0.13, 0.13, 0.02, 'rubber', W, 0, 0.22, 0.155, 14, PI / 2).cyl(0.06, 0.06, 0.02, 'rubber', W, 0, 0.48, 0.155, 10, PI / 2).box(0.3, 0.04, 0.04, 'plastic', 0x333333, 0, 0.63, 0));
reg('mihbash', 'نجر قهوة', 'Coffee mortar', 'camp', B => B.lathe([[0, 0], [0.12, 0], [0.1, 0.06], [0.13, 0.28], [0.1, 0.3], [0, 0.22]], 'brass', W).cyl(0.025, 0.03, 0.4, 'brass', W, 0.04, 0.38, 0, 6, 0, 0, -0.3));
reg('falcon_perch', 'وكر صقر', 'Falcon perch', 'camp', B => B.cyl(0.25, 0.3, 0.06, 'sadu', W, 0, 0.03, 0, 10).cyl(0.03, 0.03, 0.9, 'wood', 0x5a3a1a, 0, 0.48, 0, 6).cyl(0.07, 0.07, 0.12, 'fabric', 0x8a6a3a, 0, 0.95, 0, 8).sph(0.13, 'fabric', 0x8a6a4a, 0, 1.13, 0, 0.9, 1.3, 1).sph(0.07, 'fabric', 0x3a2a1a, 0, 1.33, 0.04).box(0.06, 0.05, 0.25, 'fabric', 0x6a4a2a, 0, 1.0, -0.14, 0.6));
reg('led_lantern', 'كشاف إضاءة رحلات', 'LED camp light', 'camp', B => B.cyl(0.08, 0.09, 0.06, 'plastic', 0x2a2a2a, 0, 0.03, 0, 10).cyl(0.07, 0.07, 0.18, 'plastic', 0xf8f8f0, 0, 0.15, 0, 10, 0, 0, 0, { emissive: 0xffffff, emissiveIntensity: 0.8 }).cyl(0.08, 0.08, 0.04, 'plastic', 0x2a2a2a, 0, 0.26, 0, 10).tor(0.05, 0.008, 'plastic', 0x2a2a2a, 0, 0.3, 0));
reg('sleepbag_blue', 'شنطة نوم زرقا', 'Blue sleeping bag', 'camp', B => B.cyl(0.18, 0.18, 0.5, 'fabric', 0x2a4a8a, 0, 0.18, 0, 10, 0, 0, PI / 2).tor(0.18, 0.015, 'fabric', 0x111111, 0.12, 0.18, 0, 0, PI / 2, 0).tor(0.18, 0.015, 'fabric', 0x111111, -0.12, 0.18, 0, 0, PI / 2, 0));
reg('sleepbag_green', 'شنطة نوم خضرا', 'Green sleeping bag', 'camp', B => B.cyl(0.18, 0.18, 0.5, 'fabric', 0x4a6a2a, 0, 0.18, 0, 10, 0, 0, PI / 2).tor(0.18, 0.015, 'fabric', 0x111111, 0.12, 0.18, 0, 0, PI / 2, 0).tor(0.18, 0.015, 'fabric', 0x111111, -0.12, 0.18, 0, 0, PI / 2, 0));
reg('backpack', 'شنطة ظهر', 'Backpack', 'camp', B => B.box(0.35, 0.5, 0.22, 'fabric', 0x8a5a2a, 0, 0.25, 0).box(0.3, 0.2, 0.08, 'fabric', 0x6a4220, 0, 0.18, 0.14).sph(0.18, 'fabric', 0x8a5a2a, 0, 0.5, 0, 1, 0.4, 0.62));
reg('palm_stump', 'جذع نخلة', 'Palm stump', 'camp', B => B.cyl(0.25, 0.3, 0.7, 'trunk', W, 0, 0.35, 0, 8).cyl(0.24, 0.24, 0.02, 'wood', 0xc8a070, 0, 0.71, 0, 8));

// ================= OLD MAJLIS HOUSE =================
reg('cushion_blue', 'جلسة أرضية زرقا', 'Blue floor cushion', 'majlis', cushion('fabric', 0x3e5fa8));
reg('cushion_gold', 'جلسة أرضية ذهبية', 'Gold floor cushion', 'majlis', cushion('carpet', 0xffd890));
reg('masnad_blue', 'مسند أزرق', 'Blue arm pillow', 'majlis', masnad('fabric', 0x3e5fa8));
reg('cushion_sq', 'مخدة مربعة', 'Square pillow', 'majlis', B => B.box(0.45, 0.45, 0.14, 'carpet', 0xffe0a0, 0, 0.225, 0, -0.15));
reg('carpet_stack', 'سجاد مطوي', 'Folded carpet stack', 'majlis', B => { for (let i = 0; i < 4; i++) B.box(0.9 - i * 0.03, 0.09, 0.6, 'carpet', [W, 0xc0d0ff, 0xffd0a0, W][i], 0, 0.045 + i * 0.09, 0, 0, i * 0.05, 0); });
reg('coffee_table', 'طاولة قهوة واطية', 'Low coffee table', 'majlis', B => B.box(1.0, 0.06, 0.6, 'wood', 0xa06a40, 0, 0.33, 0).box(0.06, 0.3, 0.06, 'wood', 0x7a4a2a, 0.44, 0.15, 0.24).box(0.06, 0.3, 0.06, 'wood', 0x7a4a2a, -0.44, 0.15, 0.24).box(0.06, 0.3, 0.06, 'wood', 0x7a4a2a, 0.44, 0.15, -0.24).box(0.06, 0.3, 0.06, 'wood', 0x7a4a2a, -0.44, 0.15, -0.24));
reg('finjan_tray', 'صينية فناجيل', 'Coffee cup tray', 'majlis', B => { B.box(0.45, 0.02, 0.3, 'metal', 0xd0d0d0, 0, 0.01, 0); for (let i = 0; i < 6; i++) B.cyl(0.03, 0.02, 0.04, 'plastic', 0xf8f4e8, -0.15 + (i % 3) * 0.15, 0.04, i < 3 ? -0.07 : 0.07, 8); B.cyl(0.08, 0.1, 0.3, 'brass', W, 0.28, 0.15, 0, 10); });
reg('mabkhara', 'مبخرة', 'Incense burner', 'majlis', B => B.box(0.18, 0.06, 0.18, 'wood', 0x5a2a14, 0, 0.03, 0).box(0.14, 0.14, 0.14, 'brass', W, 0, 0.13, 0).box(0.2, 0.04, 0.2, 'wood', 0x5a2a14, 0, 0.22, 0).cyl(0.07, 0.04, 0.08, 'brass', W, 0, 0.28, 0, 8));
reg('vase_s', 'فازة صغيرة', 'Small vase', 'majlis', B => B.lathe([[0, 0], [0.07, 0], [0.12, 0.12], [0.06, 0.28], [0.08, 0.32], [0, 0.32]], 'marble', 0x6a90b0));
reg('vase_l', 'فازة أرضية كبيرة', 'Large floor vase', 'majlis', B => B.lathe([[0, 0], [0.14, 0], [0.26, 0.35], [0.22, 0.65], [0.12, 0.85], [0.16, 0.95], [0, 0.95]], 'brass', 0xc0a060));
reg('floor_lamp', 'أباجورة أرضية', 'Floor lamp', 'majlis', B => B.cyl(0.18, 0.2, 0.04, 'metal', 0x333333, 0, 0.02, 0, 12).cyl(0.02, 0.02, 1.5, 'metal', 0x333333, 0, 0.77, 0, 6).cyl(0.16, 0.25, 0.3, 'fabric', 0xf0e0c0, 0, 1.6, 0, 12, 0, 0, 0, { emissive: 0xffc080, emissiveIntensity: 0.6 }));
reg('table_lamp', 'أباجورة صغيرة', 'Table lamp', 'majlis', B => B.lathe([[0, 0], [0.08, 0], [0.1, 0.12], [0.03, 0.22], [0, 0.22]], 'marble', 0xd0b080).cyl(0.1, 0.15, 0.16, 'fabric', 0xf0e0c0, 0, 0.3, 0, 10, 0, 0, 0, { emissive: 0xffc080, emissiveIntensity: 0.6 }));
reg('tv_flat', 'شاشة تلفزيون', 'Flat TV', 'majlis', B => B.box(1.2, 0.7, 0.06, 'plastic', 0x1a1a1a, 0, 0.45, 0).box(1.14, 0.64, 0.01, 'screen', W, 0, 0.45, 0.031).box(0.3, 0.04, 0.2, 'plastic', 0x1a1a1a, 0, 0.02, 0).box(0.06, 0.1, 0.04, 'plastic', 0x1a1a1a, 0, 0.08, 0));
reg('tv_stand', 'طاولة تلفزيون', 'TV stand', 'majlis', B => B.box(1.5, 0.45, 0.45, 'wood', 0xc09060, 0, 0.225, 0).box(0.7, 0.3, 0.02, 'wood', 0x8a5a35, -0.36, 0.22, 0.226).box(0.7, 0.3, 0.02, 'wood', 0x8a5a35, 0.36, 0.22, 0.226));
reg('bookshelf', 'مكتبة كتب', 'Bookshelf', 'majlis', B => { B.box(1.0, 1.8, 0.04, 'wood', 0x7a4a2a, 0, 0.9, -0.16); B.box(0.04, 1.8, 0.36, 'wood', 0x7a4a2a, 0.48, 0.9, 0).box(0.04, 1.8, 0.36, 'wood', 0x7a4a2a, -0.48, 0.9, 0); for (let i = 0; i < 5; i++) { B.box(1.0, 0.04, 0.36, 'wood', 0x7a4a2a, 0, 0.02 + i * 0.44, 0); if (i < 4) B.box(0.9, 0.32, 0.28, 'books', W, 0, 0.2 + i * 0.44, 0); } });
reg('chest_mubayyat', 'صندوق مبيّت', 'Brass-studded chest', 'majlis', B => { B.box(0.9, 0.55, 0.5, 'wood', 0x8a4020, 0, 0.3, 0); for (let i = 0; i < 4; i++) B.box(0.92, 0.04, 0.52, 'brass', W, 0, 0.08 + i * 0.15, 0); B.box(0.12, 0.14, 0.02, 'brass', W, 0, 0.42, 0.26); });
reg('plant_big', 'زرعة كبيرة', 'Big indoor plant', 'majlis', B => { B.lathe([[0, 0], [0.2, 0], [0.26, 0.45], [0.28, 0.47], [0, 0.47]], 'marble', 0xd8d0c0); B.cyl(0.03, 0.04, 0.7, 'trunk', W, 0, 0.8, 0, 6); for (let i = 0; i < 12; i++) { const g = frondGeo(0.75, 0.42, 0.2, 0.35); g.rotateX(-0.9 + (i % 3) * 0.35); g.rotateY(i * 2.4); g.translate(0, 0.75 + (i % 3) * 0.18, 0); B.raw(g, 'frond', 0x9ad080, { alpha: 0.5, sway: 0.2 }); } });
reg('plant_small', 'زرعة صغيرة', 'Small plant', 'majlis', B => B.lathe([[0, 0], [0.1, 0], [0.12, 0.18], [0, 0.18]], 'clay').sph(0.16, 'leaves', 0x6a9a3a, 0, 0.3, 0, 1, 0.8, 1));
reg('fridge', 'ثلاجة', 'Fridge', 'majlis', B => B.box(0.75, 1.8, 0.7, 'plastic', 0xe8e8e8, 0, 0.9, 0).box(0.02, 0.4, 0.04, 'metal', 0x888888, 0.3, 1.4, 0.37).box(0.02, 0.4, 0.04, 'metal', 0x888888, 0.3, 0.8, 0.37).box(0.74, 0.01, 0.02, 'plastic', 0xaaaaaa, 0, 1.15, 0.355));
reg('oven', 'فرن غاز', 'Gas oven', 'majlis', B => B.box(0.6, 0.85, 0.6, 'metal', 0xd8d8d8, 0, 0.425, 0).box(0.45, 0.3, 0.01, 'darkglass', W, 0, 0.4, 0.305).box(0.6, 0.02, 0.6, 'metal', 0x222222, 0, 0.86, 0).cyl(0.08, 0.08, 0.02, 'metal', 0x333333, 0.15, 0.88, 0.15, 10).cyl(0.08, 0.08, 0.02, 'metal', 0x333333, -0.15, 0.88, -0.15, 10));
reg('washer', 'غسالة', 'Washing machine', 'majlis', B => B.box(0.6, 0.85, 0.6, 'plastic', 0xf0f0f0, 0, 0.425, 0).cyl(0.2, 0.2, 0.03, 'glass', 0x99aabb, 0, 0.42, 0.3, 16, PI / 2).tor(0.2, 0.025, 'plastic', 0xcccccc, 0, 0.42, 0.31).box(0.5, 0.08, 0.02, 'plastic', 0xcccccc, 0, 0.77, 0.3));
reg('microwave', 'مايكرويف', 'Microwave', 'majlis', B => B.box(0.5, 0.3, 0.36, 'plastic', 0xe0e0e0, 0, 0.15, 0).box(0.32, 0.22, 0.01, 'darkglass', W, -0.06, 0.15, 0.181).box(0.08, 0.22, 0.01, 'plastic', 0x333333, 0.18, 0.15, 0.181));
reg('rice_pot', 'قدر رز', 'Rice pot', 'majlis', B => B.cyl(0.22, 0.2, 0.25, 'metal', 0xc8c8c8, 0, 0.125, 0, 14).cyl(0.23, 0.23, 0.03, 'metal', 0xaaaaaa, 0, 0.27, 0, 14).sph(0.03, 'plastic', 0x222222, 0, 0.3, 0));
reg('water_dispenser', 'برادة موية', 'Water dispenser', 'majlis', B => B.box(0.32, 1.0, 0.32, 'plastic', 0xf0f0f0, 0, 0.5, 0).cyl(0.14, 0.14, 0.4, 'glass', 0x6aa0d0, 0, 1.22, 0, 12).box(0.04, 0.05, 0.05, 'plastic', 0x2050c0, 0.06, 0.75, 0.17).box(0.04, 0.05, 0.05, 'plastic', 0xc02020, -0.06, 0.75, 0.17));
reg('bin_kitchen', 'سلة زبالة', 'Kitchen bin', 'majlis', B => B.cyl(0.15, 0.13, 0.5, 'metal', 0xc8c8c8, 0, 0.25, 0, 12).sph(0.15, 'metal', 0xc8c8c8, 0, 0.5, 0, 1, 0.3, 1));
reg('laundry', 'سلة غسيل', 'Laundry basket', 'majlis', B => B.cyl(0.25, 0.22, 0.5, 'hay', 0xffe8c0, 0, 0.25, 0, 12).sph(0.22, 'fabric', 0x6a8ab0, 0, 0.48, 0, 1, 0.35, 1));
reg('bed', 'سرير', 'Bed', 'majlis', B => B.box(1.6, 0.35, 2.0, 'wood', 0x8a5a35, 0, 0.175, 0).box(1.55, 0.2, 1.95, 'fabric', 0xf0ece0, 0, 0.45, 0).box(1.6, 0.9, 0.08, 'wood', 0x6a3a1a, 0, 0.6, -1.0).box(0.6, 0.12, 0.35, 'fabric', W, 0.4, 0.6, -0.75).box(0.6, 0.12, 0.35, 'fabric', W, -0.4, 0.6, -0.75).box(1.56, 0.04, 1.1, 'carpet', 0xa0b8ff, 0, 0.57, 0.4));
reg('pillow', 'مخدة نوم', 'Bed pillow', 'majlis', B => B.sph(0.3, 'fabric', 0xf4f0e8, 0, 0.08, 0, 1, 0.25, 0.6));
reg('wardrobe', 'دولاب', 'Wardrobe', 'majlis', B => B.box(1.2, 2.0, 0.6, 'wood', 0xb08050, 0, 1.0, 0).box(0.01, 1.9, 0.01, 'wood', 0x5a3a1a, 0, 1.0, 0.305).box(0.02, 0.2, 0.03, 'brass', W, 0.06, 1.0, 0.31).box(0.02, 0.2, 0.03, 'brass', W, -0.06, 1.0, 0.31));
reg('office_chair', 'كرسي مكتب', 'Office chair', 'majlis', B => { for (let i = 0; i < 5; i++) B.box(0.3, 0.03, 0.05, 'plastic', 0x222222, Math.cos(i * 1.256) * 0.15, 0.05, Math.sin(i * 1.256) * 0.15, 0, -i * 1.256, 0); B.cyl(0.03, 0.03, 0.4, 'metal', 0x555555, 0, 0.25, 0, 6).box(0.5, 0.08, 0.48, 'fabric', 0x222222, 0, 0.48, 0).box(0.48, 0.6, 0.06, 'fabric', 0x222222, 0, 0.85, -0.22, -0.1); });
reg('desk', 'مكتب', 'Desk', 'majlis', B => B.box(1.3, 0.05, 0.65, 'wood', 0xc09060, 0, 0.74, 0).box(0.04, 0.72, 0.6, 'wood', 0xa07040, 0.62, 0.36, 0).box(0.4, 0.72, 0.6, 'wood', 0xa07040, -0.43, 0.36, 0));
reg('monitor', 'شاشة كمبيوتر', 'Computer monitor', 'majlis', B => B.box(0.55, 0.34, 0.04, 'plastic', 0x1a1a1a, 0, 0.32, 0).box(0.51, 0.3, 0.01, 'screen', W, 0, 0.32, 0.021).box(0.04, 0.15, 0.04, 'plastic', 0x1a1a1a, 0, 0.1, -0.02).box(0.22, 0.02, 0.16, 'plastic', 0x1a1a1a, 0, 0.01, 0));
reg('printer', 'طابعة', 'Printer', 'majlis', B => B.box(0.45, 0.22, 0.38, 'plastic', 0xe8e8e8, 0, 0.11, 0).box(0.3, 0.02, 0.15, 'paper', 0xffffff, 0, 0.23, -0.1).box(0.35, 0.03, 0.08, 'plastic', 0x333333, 0, 0.12, 0.2));
reg('fan', 'مروحة', 'Standing fan', 'majlis', B => B.cyl(0.2, 0.22, 0.04, 'plastic', 0xeeeeee, 0, 0.02, 0, 12).cyl(0.025, 0.025, 1.1, 'metal', 0xcccccc, 0, 0.57, 0, 6).cyl(0.25, 0.25, 0.1, 'plastic', 0xeeeeee, 0, 1.22, 0.05, 16, PI / 2).box(0.12, 0.12, 0.18, 'plastic', 0xeeeeee, 0, 1.22, -0.08));
reg('heater', 'دفاية', 'Heater', 'majlis', B => B.box(0.4, 0.6, 0.25, 'metal', 0xc8c0b0, 0, 0.3, 0).box(0.3, 0.4, 0.01, 'glass', 0xff6020, 0, 0.32, 0.126, 0, 0, 0, { emissive: 0xff4010, emissiveIntensity: 0.7 }));
reg('shoe_rack', 'جزامة', 'Shoe cabinet', 'majlis', B => B.box(0.9, 0.9, 0.35, 'wood', 0xd8d0c0, 0, 0.45, 0).box(0.42, 0.85, 0.01, 'wood', 0xc0b8a8, -0.22, 0.45, 0.176).box(0.42, 0.85, 0.01, 'wood', 0xc0b8a8, 0.22, 0.45, 0.176));
reg('shoes', 'جزمة', 'Pair of shoes', 'majlis', B => B.box(0.11, 0.09, 0.28, 'fabric', 0x3a2a1a, 0.07, 0.045, 0).box(0.11, 0.09, 0.28, 'fabric', 0x3a2a1a, -0.07, 0.045, 0.03));
reg('perfume', 'قارورة عطر', 'Perfume bottle', 'majlis', B => B.box(0.1, 0.14, 0.05, 'glass', 0xd8b070, 0, 0.07, 0).cyl(0.03, 0.03, 0.06, 'brass', W, 0, 0.17, 0, 8));
reg('books_stack', 'كتب فوق بعض', 'Stack of books', 'majlis', B => { for (let i = 0; i < 5; i++) B.box(0.28, 0.05, 0.2, 'books', W, (i % 2) * 0.02, 0.025 + i * 0.05, 0, 0, i * 0.12, 0); });
reg('tissue', 'علبة مناديل', 'Tissue box', 'majlis', B => B.box(0.24, 0.1, 0.12, 'plastic', 0xd8c8f0, 0, 0.05, 0).box(0.06, 0.06, 0.04, 'fabric', 0xffffff, 0, 0.12, 0));
reg('phone', 'تلفون أرضي', 'Landline phone', 'majlis', B => B.box(0.2, 0.08, 0.2, 'plastic', 0x2a2a2a, 0, 0.04, 0).box(0.2, 0.05, 0.06, 'plastic', 0x2a2a2a, 0, 0.1, 0.02));
reg('globe', 'مجسم الكرة الأرضية', 'Globe', 'majlis', B => B.cyl(0.08, 0.1, 0.04, 'wood', 0x6a3a1a, 0, 0.02, 0, 10).cyl(0.012, 0.012, 0.15, 'brass', W, 0, 0.1, 0, 5).sph(0.15, 'water', W, 0, 0.32, 0).tor(0.17, 0.008, 'brass', W, 0, 0.32, 0, 0, PI / 2, 0.4));
reg('sofa', 'كنبة', 'Sofa', 'majlis', B => B.box(2.0, 0.42, 0.85, 'fabric', 0x8a7a68, 0, 0.21, 0).box(2.0, 0.5, 0.2, 'fabric', 0x7a6a58, 0, 0.62, -0.32).box(0.2, 0.25, 0.85, 'fabric', 0x7a6a58, 0.9, 0.55, 0).box(0.2, 0.25, 0.85, 'fabric', 0x7a6a58, -0.9, 0.55, 0));
reg('armchair', 'كرسي كنب', 'Armchair', 'majlis', B => B.box(0.85, 0.42, 0.8, 'fabric', 0x6a3a3a, 0, 0.21, 0).box(0.85, 0.5, 0.18, 'fabric', 0x5a2a2a, 0, 0.62, -0.31).box(0.16, 0.25, 0.8, 'fabric', 0x5a2a2a, 0.35, 0.55, 0).box(0.16, 0.25, 0.8, 'fabric', 0x5a2a2a, -0.35, 0.55, 0));
reg('dining_table', 'طاولة طعام', 'Dining table', 'majlis', B => B.box(1.8, 0.06, 0.95, 'wood', 0x8a5a35, 0, 0.75, 0).box(0.08, 0.72, 0.08, 'wood', 0x6a3a1a, 0.8, 0.36, 0.4).box(0.08, 0.72, 0.08, 'wood', 0x6a3a1a, -0.8, 0.36, 0.4).box(0.08, 0.72, 0.08, 'wood', 0x6a3a1a, 0.8, 0.36, -0.4).box(0.08, 0.72, 0.08, 'wood', 0x6a3a1a, -0.8, 0.36, -0.4));
reg('dining_chair', 'كرسي طعام', 'Dining chair', 'majlis', B => B.box(0.45, 0.06, 0.45, 'fabric', 0xd8c8a0, 0, 0.46, 0).box(0.45, 0.55, 0.05, 'wood', 0x6a3a1a, 0, 0.75, -0.2).box(0.04, 0.45, 0.04, 'wood', 0x6a3a1a, 0.2, 0.22, 0.2).box(0.04, 0.45, 0.04, 'wood', 0x6a3a1a, -0.2, 0.22, 0.2).box(0.04, 0.45, 0.04, 'wood', 0x6a3a1a, 0.2, 0.22, -0.2).box(0.04, 0.45, 0.04, 'wood', 0x6a3a1a, -0.2, 0.22, -0.2));
reg('toy_car', 'سيارة ألعاب', 'Kids ride-on car', 'majlis', B => B.parts_(toyCar()));
reg('ironing_board', 'طاولة كوي', 'Ironing board', 'majlis', B => B.box(0.35, 0.03, 1.2, 'fabric', 0x8ab0d0, 0, 0.85, 0).box(0.03, 0.03, 1.1, 'metal', 0x888888, 0, 0.42, 0, 0.75).box(0.03, 0.03, 1.1, 'metal', 0x888888, 0, 0.42, 0, -0.75).box(0.12, 0.08, 0.24, 'plastic', 0x4a8ab0, 0, 0.91, 0.3));
reg('console', 'بلايستيشن', 'Game console', 'majlis', B => B.box(0.38, 0.08, 0.3, 'plastic', 0x111111, 0, 0.04, 0).box(0.36, 0.01, 0.28, 'plastic', 0xf0f0f0, 0, 0.085, 0).box(0.16, 0.05, 0.1, 'plastic', 0x222222, 0.3, 0.025, 0.1));
reg('suitcase_blue', 'شنطة سفر زرقا', 'Blue suitcase', 'majlis', B => B.box(0.45, 0.65, 0.26, 'plastic', 0x2a4a8a, 0, 0.35, 0).box(0.43, 0.01, 0.27, 'plastic', 0x1a3a6a, 0, 0.35, 0).box(0.14, 0.2, 0.03, 'metal', 0x333333, 0, 0.78, -0.1).tor(0.03, 0.015, 'rubber', W, 0.18, 0.03, 0.1, 0, PI / 2).tor(0.03, 0.015, 'rubber', W, -0.18, 0.03, 0.1, 0, PI / 2));
reg('gift_box', 'علبة هدية', 'Gift box', 'majlis', B => B.box(0.4, 0.3, 0.4, 'plastic', 0x8a2a6a, 0, 0.15, 0).box(0.42, 0.31, 0.06, 'fabric', 0xe8c040, 0, 0.155, 0).box(0.06, 0.31, 0.42, 'fabric', 0xe8c040, 0, 0.155, 0).tor(0.06, 0.02, 'fabric', 0xe8c040, 0, 0.33, 0, 0, 0, 0));
reg('tea_trolley', 'عربية شاهي', 'Tea trolley', 'majlis', B => { B.box(0.7, 0.03, 0.45, 'brass', W, 0, 0.75, 0).box(0.7, 0.03, 0.45, 'brass', W, 0, 0.3, 0); for (const [x, z] of [[0.33, 0.2], [-0.33, 0.2], [0.33, -0.2], [-0.33, -0.2]]) B.cyl(0.015, 0.015, 0.75, 'brass', W, x, 0.42, z, 5).sph(0.04, 'rubber', W, x, 0.04, z); B.cyl(0.08, 0.1, 0.25, 'brass', W, 0.15, 0.89, 0, 10); B.cyl(0.03, 0.025, 0.06, 'glass', W, -0.15, 0.8, 0.05, 8); });
reg('ac_split', 'مكيف شباك', 'Window AC unit', 'majlis', B => B.box(0.7, 0.45, 0.6, 'plastic', 0xe8e4d8, 0, 0.225, 0).box(0.6, 0.3, 0.01, 'metal', 0x999999, 0, 0.24, 0.301).box(0.12, 0.3, 0.01, 'plastic', 0xcccccc, 0.27, 0.24, 0.302));
reg('mirror_stand', 'مراية واقفة', 'Standing mirror', 'majlis', B => B.box(0.6, 1.6, 0.05, 'wood', 0x6a3a1a, 0, 0.85, 0, -0.1).box(0.5, 1.5, 0.01, 'glass', 0xb0c8d8, 0, 0.86, 0.03, -0.1).box(0.05, 0.05, 0.5, 'wood', 0x6a3a1a, 0, 0.025, -0.15));

export const PROP_COUNT = Object.keys(PROPS).length;

// cache built geometry per prop id; returns a fresh Group sharing geometry/materials
const protoCache = new Map();
export function makeProp(id) {
  let proto = protoCache.get(id);
  if (!proto) {
    const def = PROPS[id];
    const B = new Builder();
    def.fn(B);
    const g = B.build();
    if (def.rot) g.rotation.set(...def.rot);
    const box = new THREE.Box3().setFromObject(g);
    // shift so the bottom sits on y=0 and footprint is centred
    const c = box.getCenter(new THREE.Vector3());
    const inner = g;
    const wrap = new THREE.Group();
    inner.position.set(-c.x, -box.min.y, -c.z);
    wrap.add(inner);
    const size = box.getSize(new THREE.Vector3());
    // the material that makes up most of it decides how it sounds when shot
    let big = 0, tex = 'wood';
    for (const p of B.parts.values()) { let v = 0; for (const q of p.geos) { q.computeBoundingBox(); const e = q.boundingBox.getSize(new THREE.Vector3()); v += (e.x + 0.02) * (e.y + 0.02) * (e.z + 0.02); } if (v > big) { big = v; tex = p.tex || 'metal'; } }
    proto = { group: wrap, size, tex };
    protoCache.set(id, proto);
  }
  const clone = proto.group.clone(true);
  clone.userData.propId = id;
  clone.userData.size = proto.size.clone();
  return clone;
}
export function propTex(id) { if (!protoCache.has(id)) makeProp(id); return protoCache.get(id).tex; }
export function propSize(id) { if (!protoCache.has(id)) makeProp(id); return protoCache.get(id).size.clone(); }
