import * as THREE from 'three';
import { getTexture, metersPerRepeat } from './textures.js?v=20';

const cache = new Map();
export function mat(tex, color = 0xffffff, opts = {}) {
  const k = tex + '|' + color + '|' + (opts.emissive || 0) + '|' + (opts.side || 0) + '|' + (opts.vc ? 1 : 0);
  if (cache.has(k)) return cache.get(k);
  const m = new THREE.MeshLambertMaterial({ map: getTexture(tex), color, vertexColors: !!opts.vc });
  if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.emissiveIntensity || 1; }
  if (opts.side) m.side = opts.side;
  cache.set(k, m);
  return m;
}

// Box with UVs scaled to world size so texel density is the same everywhere.
export function boxGeo(w, h, d, tex) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = metersPerRepeat(tex);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, uv.getX(i) * dims[f][0] / m, uv.getY(i) * dims[f][1] / m);
  }
  return g;
}

export function scaleUV(g, su, sv) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return g;
}
