import * as THREE from 'three';
import { getTexture, metersPerRepeat, isNoTile } from './textures.js?v=24';

const cache = new Map();
export function mat(tex, color = 0xffffff, opts = {}) {
  const k = tex + '|' + color + '|' + (opts.emissive || 0) + '|' + (opts.side || 0) + '|' + (opts.vc ? 1 : 0) + '|' + (opts.alpha || 0) + '|' + (opts.sway || 0);
  if (cache.has(k)) return cache.get(k);
  const c = new THREE.Color(color); const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
  if (!opts.emissive) c.lerp(new THREE.Color(l, l, l), 0.22);   // HD: muted, natural tints
  const m = new THREE.MeshLambertMaterial({ map: getTexture(tex), color: c, vertexColors: !!opts.vc });
  if (opts.alpha) { m.alphaTest = opts.alpha; m.side = THREE.DoubleSide; m.map.wrapS = m.map.wrapT = THREE.ClampToEdgeWrapping; }
  if (BUMP[tex] && m.map && m.map.image !== undefined && !opts.alpha) { m.bumpMap = m.map; m.bumpScale = BUMP[tex]; }
  if (opts.sway) addSway(m, opts.sway);
  else if (isNoTile(tex)) addNoTile(m);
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

// Wind sway for foliage. Amplitude grows with height above the ground (object or world space).
export const SWAY = { uTime: { value: 0 } };
// relief from the photo itself (bump mapping) for rough natural surfaces
const BUMP = { sand: 1.6, dune: 1.4, dirt: 1.4, gravel: 2.2, earth: 1.2, mudflat: 1.6, rock: 2.6, coral: 2.4, cobble: 2.0, plaster: 0.8, mud: 1.2, concrete: 0.8, sandflag: 1.8, wood: 0.8, bark: 1.6 };

// Desert ground: fine sand blended with packed dirt and gravel patches (world-scale noise), no visible tiling.
export function groundMat() {
  const m = new THREE.MeshLambertMaterial({ map: getTexture('sand') });
  m.bumpMap = m.map; m.bumpScale = 1.5;
  const dirt = getTexture('dirt'), gravel = getTexture('gravel');
  const kd = metersPerRepeat('sand') / metersPerRepeat('dirt'), kg = metersPerRepeat('sand') / metersPerRepeat('gravel');
  m.onBeforeCompile = sh => {
    sh.uniforms.tDirt = { value: dirt }; sh.uniforms.tGravel = { value: gravel };
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `
      uniform sampler2D tDirt, tGravel;
      float gH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float gN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gH(i), gH(i + vec2(1.0, 0.0)), f.x), mix(gH(i + vec2(0.0, 1.0)), gH(i + vec2(1.0, 1.0)), f.x), f.y); }
      float gF(vec2 p) { return gN(p) * 0.55 + gN(p * 2.3 + 7.1) * 0.3 + gN(p * 5.1 + 3.3) * 0.15; }
      vec4 gTex(sampler2D s, vec2 uv) { float k = gN(uv * 0.5); vec2 dx = dFdx(uv), dy = dFdy(uv); float l = k * 8.0, i = floor(l), f = fract(l);
        vec4 a = textureGrad(s, uv + sin(vec2(3.0, 7.0) * i), dx, dy), b = textureGrad(s, uv + sin(vec2(3.0, 7.0) * (i + 1.0)), dx, dy); return mix(a, b, smoothstep(0.2, 0.8, f)); }
      void main() {`).replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec2 guv = vMapUv;
        vec4 cs = gTex(map, guv);
        vec4 cd = gTex(tDirt, guv * ${kd.toFixed(3)} + 0.37);
        vec4 cg = gTex(tGravel, guv * ${kg.toFixed(3)} + 0.71);
        float nd = gF(guv * 0.09), ng = gF(guv * 0.13 + 11.0);
        vec4 c = mix(cs, cd, smoothstep(0.52, 0.68, nd));
        c = mix(c, cg, smoothstep(0.62, 0.74, ng) * 0.85);
        c.rgb *= 0.9 + 0.2 * gN(guv * 0.05 + 5.0);
        diffuseColor *= c;
      #endif`);
  };
  m.customProgramCacheKey = () => 'ground';
  return m;
}
function addSway(m, amt) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = SWAY.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 swp = transformed;
      #ifdef USE_INSTANCING
        swp = (instanceMatrix * vec4(transformed, 1.0)).xyz;
      #endif
      float swh = max(0.0, transformed.y - 1.0);
      float sws = sin(uTime * 1.3 + swp.x * 0.21 + swp.z * 0.17) * 0.6 + sin(uTime * 2.7 + swp.x * 0.9) * 0.25;
      float swf = sin(uTime * 6.0 + swp.x * 3.1 + swp.y * 2.3 + swp.z * 2.7);
      transformed.x += (sws * 0.035 * swh + swf * 0.012 * swh) * ${amt.toFixed(2)};
      transformed.z += (sws * 0.02 * swh) * ${amt.toFixed(2)};
      transformed.y += swf * 0.01 * swh * ${amt.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => 'sway' + amt;
}

// Merge geometries that may mix indexed / non-indexed and different attribute sets.
export function unifyGeos(geos) {
  const anyNon = geos.some(g => !g.index);
  return geos.map(g => {
    let o = anyNon && g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k);
    if (!o.attributes.uv) o.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(o.attributes.position.count * 2), 2));
    if (!o.attributes.normal) o.computeVertexNormals();
    o.morphAttributes = {};
    return o;
  });
}

// Anti-repetition: every region of a surface samples the texture at a different random offset
// (smoothly blended) plus a large-scale brightness variation, so walls and floors never show the same stones twice.
function addNoTile(m) {
  m.onBeforeCompile = sh => {
    const fns = `
      float ntHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ntNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(ntHash(i), ntHash(i + vec2(1.0, 0.0)), f.x), mix(ntHash(i + vec2(0.0, 1.0)), ntHash(i + vec2(1.0, 1.0)), f.x), f.y); }
      vec4 noTile(sampler2D s, vec2 uv) {
        float k = ntNoise(uv * 0.55);
        vec2 dx = dFdx(uv), dy = dFdy(uv);
        float l = k * 8.0, i = floor(l), f = fract(l);
        vec2 oa = sin(vec2(3.0, 7.0) * i), ob = sin(vec2(3.0, 7.0) * (i + 1.0));
        vec4 ca = textureGrad(s, uv + oa, dx, dy), cb = textureGrad(s, uv + ob, dx, dy);
        vec4 c = mix(ca, cb, smoothstep(0.2, 0.8, f - 0.1 * dot(ca.rgb - cb.rgb, vec3(1.0))));
        c.rgb *= 0.86 + 0.28 * ntNoise(uv * 0.21 + 17.0);
        return c;
      }
    `;
    // bump relief follows the same random offsets as the colour
    const bump = THREE.ShaderChunk.bumpmap_pars_fragment.replace(/texture2D\( bumpMap, ([^)]*)\)/g, 'noTile( bumpMap, $1 )');
    sh.fragmentShader = sh.fragmentShader.replace('#include <bumpmap_pars_fragment>', fns + bump).replace('#include <map_fragment>', `
      #ifdef USE_MAP
        diffuseColor *= noTile(map, vMapUv);
      #endif`);
  };
  m.customProgramCacheKey = () => 'notile';
}
