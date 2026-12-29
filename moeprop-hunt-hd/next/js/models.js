// Real 3D models (Sketchfab, CC Attribution — credits in the Help screen) loaded once and normalised:
// bottom on y = 0, centred, forward = +z, real-world size. Materials become Standard so they match the scene lighting.
import * as THREE from 'three';
import { GLTFLoader } from '../lib/loaders/GLTFLoader.js?v=28';
import { SWAY } from './materials.js?v=28';
import { addAO, aoOnly } from './light.js?v=28';

const SPECS = {
  tallpalm: { file: 'tallpalm', height: 6.6, xz: 1.55 },
  youngpalm: { file: 'palm', height: 1.1 },
  hilux: { file: 'hilux', length: 4.9 },
  sedan: { file: 'sedan', length: 5.0, ry: Math.PI / 2 },
  gas: { file: 'gas' },
  jerry: { file: 'jerry' },
  acacia: { file: 'acacia', height: 4.6 },
  ak: { file: 'ak', length: 0.88, ry: -Math.PI / 2 },
  camel: { file: 'camel', height: 2.1, ry: -Math.PI / 2 },
  rockA: { file: 'rockA', height: 1 }, rockB: { file: 'rockB', height: 1 }, rockC: { file: 'rockC', height: 1 },
};
const RAW = {}, CACHE = {};
export const CREDITS = [
  ['Saudi man', 'mohmmad.mwolld'], ['Date palms', 'PlantCatalog'], ['Toyota Hilux 1983', 'elkarimeldino'],
  ["Fairheaven LT '80", 'Daniel Zhabotinsky'], ['Gas Bottles Set', 'Gamefruit'], ['Acacia tree', 'evolveduk'],
  ['AK-47', 'Lokeig'], ['Jerry Cans', 'Nicholas-3D'], ['Camel', 'omarme37'],
  ['Eroded Desert Rock', 'bilgehan.korkmaz'], ['Rock Stone 14 RAWscan', 'Andrea Spognetta (Spogna)'], ['Rock (17)', 'mohamedhussien'],
];

function swayMat(m, amt) {
  m.onBeforeCompile = sh => {
    addAO(sh);
    sh.uniforms.uTime = SWAY.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 swp = transformed;
      #ifdef USE_INSTANCING
        swp = (instanceMatrix * vec4(transformed, 1.0)).xyz;
      #endif
      float swh = max(0.0, transformed.y - 1.0);
      float sws = sin(uTime * 1.2 + swp.x * 0.21 + swp.z * 0.17) * 0.6 + sin(uTime * 2.5 + swp.x * 0.9) * 0.25;
      transformed.x += sws * 0.012 * swh * ${amt.toFixed(2)};
      transformed.z += sws * 0.008 * swh * ${amt.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => 'msway' + amt;
}
function convert(src, name) {
  const n = (src.name || '') + ' ' + name;
  const foliage = /lft|leaf|branch|frond|stk/i.test(n);
  const glass = /glass|transp|window/i.test(n) && !/Lights_and_Glass$/.test(src.name || '');
  const m = new THREE.MeshStandardMaterial({ map: src.map || null, color: src.color ? src.color.clone() : 0xffffff, roughness: glass ? 0.12 : foliage ? 0.9 : /hilux|sedan/i.test(name) ? 0.55 : 0.8, metalness: 0 });
  if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
  if (foliage) { m.alphaTest = 0.45; m.side = THREE.DoubleSide; swayMat(m, 1); }
  else aoOnly(m);
  if (glass) { m.transparent = true; m.opacity = 0.55; m.depthWrite = false; }
  if (src.side === THREE.DoubleSide && (foliage || glass)) m.side = THREE.DoubleSide;
  if (src.emissiveMap) { m.emissiveMap = src.emissiveMap; m.emissive = new THREE.Color(0xffffff); }
  return m;
}
export async function loadModels() {
  const L = new GLTFLoader(), files = [...new Set(Object.values(SPECS).map(s => s.file))];
  await Promise.all(files.map(f => L.loadAsync('models/' + f + '.glb').then(g => { RAW[f] = g.scene; }).catch(e => console.warn('model', f, e))));
}
export const hasModel = name => !!(SPECS[name] && RAW[SPECS[name].file]);

// parts: [{geo, material}] in normalised space. select(meshName) filters meshes. upright: rotate lying parts upright.
export function modelParts(name, { select, height, length, upright } = {}) {
  const key = name + '|' + (select ? select.toString() : '') + '|' + height + '|' + length + '|' + upright;
  if (CACHE[key]) return CACHE[key];
  const sp = SPECS[name], root = RAW[sp.file]; if (!root) return [];
  root.updateMatrixWorld(true);
  const parts = [];
  root.traverse(o => {
    if (!o.isMesh || (select && !select(o.name))) return;
    const geo = o.geometry.clone();
    for (const k of Object.keys(geo.attributes)) {
      if (!['position', 'normal', 'uv'].includes(k)) { geo.deleteAttribute(k); continue; }
      const at = geo.attributes[k];   // de-quantise (KHR_mesh_quantization) into plain floats before transforming
      const f = new Float32Array(at.count * at.itemSize);
      for (let i = 0; i < at.count; i++) for (let c = 0; c < at.itemSize; c++) f[i * at.itemSize + c] = at.getComponent(i, c);
      geo.setAttribute(k, new THREE.BufferAttribute(f, at.itemSize));
    }
    geo.applyMatrix4(o.matrixWorld);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    parts.push({ geo, material: convert(mats[0], o.name) });
  });
  if (!parts.length) return parts;
  const box = new THREE.Box3(); for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); }
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const m = new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z);
  if (upright && size.y < Math.max(size.x, size.z)) { // lying object: stand it up along its long axis
    const r = new THREE.Matrix4(); if (size.x > size.z) r.makeRotationZ(Math.PI / 2); else r.makeRotationX(Math.PI / 2);
    for (const p of parts) p.geo.applyMatrix4(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)).applyMatrix4(r);
    const b2 = new THREE.Box3(); for (const p of parts) { p.geo.computeBoundingBox(); b2.union(p.geo.boundingBox); }
    m.makeTranslation(0, -b2.min.y, 0); size.copy(b2.getSize(new THREE.Vector3()));
  }
  if (sp.ry) m.premultiply(new THREE.Matrix4().makeRotationY(sp.ry));
  const H = height || sp.height, Lg = length || sp.length;
  let s = H ? H / size.y : Lg ? Lg / Math.max(size.x, size.z) : 1;
  const sm = new THREE.Matrix4().makeScale(s * (sp.xz || 1), s, s * (sp.xz || 1));
  m.premultiply(sm);
  for (const p of parts) { p.geo.applyMatrix4(m); p.geo.computeBoundingBox(); p.geo.computeBoundingSphere(); }
  CACHE[key] = parts;
  return parts;
}
// a ready Group (for scenery / hand-held items)
export function modelGroup(name, opts) {
  const g = new THREE.Group();
  for (const p of modelParts(name, opts)) { const me = new THREE.Mesh(p.geo, p.material); me.castShadow = true; me.receiveShadow = true; g.add(me); }
  return g;
}
