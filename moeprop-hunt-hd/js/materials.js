import * as THREE from 'three';
import { getTexture, getNormal, getWear, getScreen, metersPerRepeat, isNoTile } from './textures.js?v=28';
import { addAO, aoOnly } from './light.js?v=28';

const cache = new Map();
// roughness for surfaces that have no scanned map
const ROUGH = { glass: 0.12, screen: 0.2, darkglass: 0.1, chrome: 0.18, brass: 0.75, gunmetal: 0.8, polymer: 0.85, plastic: 0.75, paint: 0.6, water: 0.08, watermelon: 0.4, orange: 0.55, marble: 0.75, tiles: 0.85, dates: 0.5 };
const METAL = { chrome: 1, brass: 0.9, gunmetal: 0.65, metal: 0.12 };
// how strongly the wear map (scratches, dust, scuffs) shows on each kind of surface
const WEAR = { metal: 1, paint: 0.8, plastic: 0.55, wood: 0.8, door: 0.7, tiles: 1, marble: 0.7, cobble: 0.8, sandflag: 0.8, concrete: 1, plaster: 0.8, coral: 0.6, mud: 0.6, fabric: 0.3, carpet: 0.45, sadu: 0.35, burlap: 0.3, brass: 0.7, gunmetal: 0.6, rubber: 0.8, clay: 0.7, paper: 0.7, lattice: 0.5, tent: 0.5, leather: 0.6 };

export function mat(tex, color = 0xffffff, opts = {}) {
  const k = tex + '|' + color + '|' + (opts.emissive || 0) + '|' + (opts.side || 0) + '|' + (opts.vc ? 1 : 0) + '|' + (opts.alpha || 0) + '|' + (opts.sway || 0);
  if (cache.has(k)) return cache.get(k);
  const c = new THREE.Color(color); const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
  if (!opts.emissive) c.lerp(new THREE.Color(l, l, l), 0.22);   // HD: muted, natural tints
  const m = new THREE.MeshStandardMaterial({ map: getTexture(tex), color: c, vertexColors: !!opts.vc, roughness: ROUGH[tex] ?? 1, metalness: METAL[tex] ?? 0 });
  if (opts.alpha) { m.alphaTest = opts.alpha; m.side = THREE.DoubleSide; m.map.wrapS = m.map.wrapT = THREE.ClampToEdgeWrapping; }
  if (opts.sway) { m.roughness = 0.85; addSway(m, opts.sway); }
  else if (!opts.alpha) addPBR(m, tex); else aoOnly(m);
  if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.emissiveIntensity || 1; }
  if (tex === 'screen' && !opts.emissive) { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = getScreen(); m.emissiveIntensity = 0.8; m.userData.screen = true; }
  if (opts.side) m.side = opts.side;
  cache.set(k, m); LIVE.add(m);
  return m;
}
const LIVE = new Set();
let detail = true;
// low quality drops relief and wear, so weak phones pay for one texture only
export function setDetail(on) {
  detail = on;
  for (const m of LIVE) if (m.userData.nMap) { m.normalMap = on ? m.userData.nMap : null; m.needsUpdate = true; }
}
// material.clone() forgets shader edits; this keeps them
export function cloneMat(m) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return c; }

const NOISE = `
  float ntHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ntNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(ntHash(i), ntHash(i + vec2(1.0, 0.0)), f.x), mix(ntHash(i + vec2(0.0, 1.0)), ntHash(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
// One packed map per surface (normal in RG, roughness in B) plus one shared wear map: three texture reads in total,
// fewer than the bump mapping this replaces.
const PBR_ROUGH = `float roughnessFactor = roughness;
  #ifdef USE_NORMALMAP
    roughnessFactor *= gPack.b;
    vec3 wear = texture2D(tWear, vMapUv * uWear.x).rgb;
    float scr = wear.r * uWear.y, scf = wear.b * uWear.y;
    diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * 1.7 + 0.05, vec3(0.95)), scr * 0.55);
    diffuseColor.rgb *= 1.0 - scf * 0.3;
    roughnessFactor = clamp(roughnessFactor + scr * 0.2 - scf * 0.12, 0.05, 1.0);
  #endif`;
const PBR_NORMAL = `#ifdef USE_NORMALMAP
    vec3 mapN; mapN.xy = (gPack.xy * 2.0 - 1.0) * normalScale; mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy)));
    float upness = dot(normal, viewMatrix[1].xyz);
    normal = normalize(tbn * mapN);
    // dust settles on what faces up, and in blotches
    float dust = smoothstep(0.55, 0.95, upness) * smoothstep(0.25, 0.75, wear.g) * uWear.y * 0.38;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.42, 0.33), dust);
    diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.0, 0.5, wear.g)) * 0.10 * uWear.y;
    roughnessFactor = mix(roughnessFactor, 1.0, dust);
  #endif`;
function addPBR(m, tex) {
  const n = getNormal(tex), nt = isNoTile(tex);
  if (n) { m.userData.nMap = n; if (detail) m.normalMap = n; const s = NSCALE[tex] ?? 1; m.normalScale.set(s, s); }
  const wear = { value: getWear() }, uWear = { value: new THREE.Vector2(metersPerRepeat(tex) / 1.9, WEAR[tex] ?? 0.4) };
  m.onBeforeCompile = sh => {
    sh.uniforms.tWear = wear; sh.uniforms.uWear = uWear;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tWear; uniform vec2 uWear; vec4 gPack;' + NOISE)
      .replace('#include <map_fragment>', nt ? `
      #ifdef USE_MAP
        { vec2 uv = vMapUv, dx = dFdx(uv), dy = dFdy(uv); float l = ntNoise(uv * 0.55) * 8.0, i = floor(l), f = fract(l);
          vec2 oa = uv + sin(vec2(3.0, 7.0) * i), ob = uv + sin(vec2(3.0, 7.0) * (i + 1.0));
          vec4 ca = textureGrad(map, oa, dx, dy), cb = textureGrad(map, ob, dx, dy);
          float k = smoothstep(0.2, 0.8, f - 0.1 * dot(ca.rgb - cb.rgb, vec3(1.0)));
          vec4 c = mix(ca, cb, k); c.rgb *= 0.86 + 0.28 * ntNoise(uv * 0.21 + 17.0); diffuseColor *= c;
          #ifdef USE_NORMALMAP
            gPack = k < 0.5 ? textureGrad(normalMap, oa, dx, dy) : textureGrad(normalMap, ob, dx, dy);
          #endif
        }
      #endif` : `
      #ifdef USE_MAP
        diffuseColor *= texture2D(map, vMapUv);
        #ifdef USE_NORMALMAP
          gPack = texture2D(normalMap, vMapUv);
        #endif
      #endif`)
      .replace('#include <roughnessmap_fragment>', PBR_ROUGH)
      .replace('#include <normal_fragment_maps>', PBR_NORMAL);
    addAO(sh);
  };
  m.customProgramCacheKey = () => nt ? 'pbrN' : 'pbr';
}
const NSCALE = { plastic: 0.5, fabric: 1.6, metal: 1.4, tiles: 1.6, marble: 1.4, concrete: 1.6, paper: 0.7, coral: 1.2, cobble: 1.3 };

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
// Desert ground: fine sand blended with packed dirt and gravel patches (world-scale noise), no visible tiling.
export function groundMat() {
  const m = new THREE.MeshStandardMaterial({ map: getTexture('sand'), roughness: 1, metalness: 0 });
  m.userData.nMap = getNormal('sand'); if (detail) m.normalMap = m.userData.nMap; m.normalScale.set(1.5, 1.5); LIVE.add(m);
  const nDirt = getNormal('dirt');
  const dirt = getTexture('dirt'), gravel = getTexture('gravel');
  const kd = metersPerRepeat('sand') / metersPerRepeat('dirt'), kg = metersPerRepeat('sand') / metersPerRepeat('gravel');
  m.onBeforeCompile = sh => {
    addAO(sh); sh.uniforms.tDirt = { value: dirt }; sh.uniforms.tGravel = { value: gravel }; sh.uniforms.nDirt = { value: nDirt };
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `
      uniform sampler2D tDirt, tGravel, nDirt; vec4 gPack;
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
        #ifdef USE_NORMALMAP
          gPack = mix(texture2D(normalMap, guv), texture2D(nDirt, guv * ${kd.toFixed(3)} + 0.37), smoothstep(0.52, 0.68, nd));
        #endif
      #endif`).replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness;
      #ifdef USE_NORMALMAP
        roughnessFactor *= gPack.b;
      #endif`).replace('#include <normal_fragment_maps>', `#ifdef USE_NORMALMAP
        vec3 mapN; mapN.xy = (gPack.xy * 2.0 - 1.0) * normalScale; mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy)));
        normal = normalize(tbn * mapN);
      #endif`);
  };
  m.customProgramCacheKey = () => 'ground';
  return m;
}
function addSway(m, amt) {
  m.onBeforeCompile = sh => {
    addAO(sh); sh.uniforms.uTime = SWAY.uTime;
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
