// Image-based lighting from real HDRIs (Poly Haven) that follows the day cycle, and ambient occlusion that costs
// two texture reads: a distance field of the map's walls and floors is built once when a map loads.
import * as THREE from 'three';
import { SAFE } from './safe.js?v=27';

// ---------- ambient occlusion ----------
const RANGE = 1.6;                       // distances are stored from -RANGE/4 to RANGE
export const AO = { tAO: { value: null }, uAoMin: { value: new THREE.Vector3() }, uAoInv: { value: new THREE.Vector3(1, 1, 1) }, uAoK: { value: 1 },
  // air: haze that hugs the ground and lights up towards the sun
  uHaze: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunHaze: { value: new THREE.Color(1, 1, 1) } };
{ const t = new THREE.Data3DTexture(new Uint8Array([255, 255]), 1, 1, 1); t.format = THREE.RGFormat; t.needsUpdate = true; AO.tAO.value = t; }

export function bakeAO(world) {
  const B = world.bounds, C = 0.42, H = 12.6, x0 = B[0] - 2, z0 = B[1] - 2;
  const nx = Math.min(300, Math.ceil((B[2] - B[0] + 4) / C)), nz = Math.min(300, Math.ceil((B[3] - B[1] + 4) / C)), ny = Math.ceil(H / C);
  const cx = (B[2] - B[0] + 4) / nx, cz = (B[3] - B[1] + 4) / nz, cy = H / ny, y0 = -0.6;
  const d = new Float32Array(nx * ny * nz), roof = new Float32Array(nx * nz).fill(-99), at = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const h = world.heightAt(x0 + (i + 0.5) * cx, z0 + (k + 0.5) * cz);
    for (let j = 0; j < ny; j++) d[at(i, j, k)] = Math.min(RANGE, y0 + (j + 0.5) * cy - h);
  }
  const cl = (v, n) => Math.max(0, Math.min(n - 1, v));
  for (const c of world.colliders) {
    if (c.max[1] > 30) continue; // invisible map borders
    const i0 = cl(Math.floor((c.min[0] - RANGE - x0) / cx), nx), i1 = cl(Math.ceil((c.max[0] + RANGE - x0) / cx), nx);
    const k0 = cl(Math.floor((c.min[2] - RANGE - z0) / cz), nz), k1 = cl(Math.ceil((c.max[2] + RANGE - z0) / cz), nz);
    const j0 = cl(Math.floor((c.min[1] - RANGE - y0) / cy), ny), j1 = cl(Math.ceil((c.max[1] + RANGE - y0) / cy), ny);
    const wide = Math.min(c.max[0] - c.min[0], c.max[2] - c.min[2]) > 1.2;
    for (let k = k0; k <= k1; k++) {
      const z = z0 + (k + 0.5) * cz, dz = Math.max(c.min[2] - z, z - c.max[2]);
      for (let i = i0; i <= i1; i++) {
        const x = x0 + (i + 0.5) * cx, dx = Math.max(c.min[0] - x, x - c.max[0]);
        if (wide && dx < 0 && dz < 0) { const q = k * nx + i; if (c.min[1] > roof[q]) roof[q] = c.min[1]; }
        const ox = Math.max(dx, 0), oz = Math.max(dz, 0), h2 = ox * ox + oz * oz; if (h2 > RANGE * RANGE) continue;
        const m2 = Math.max(dx, dz);
        for (let j = j0; j <= j1; j++) {
          const y = y0 + (j + 0.5) * cy, dy = Math.max(c.min[1] - y, y - c.max[1]), oy = Math.max(dy, 0);
          const s = Math.sqrt(h2 + oy * oy) + Math.min(0, Math.max(m2, dy)), q = at(i, j, k);
          if (s < d[q]) d[q] = s;
        }
      }
    }
  }
  world.enclosed = (x, y, z) => { const i = Math.floor((x - x0) / cx), k = Math.floor((z - z0) / cz); return i >= 0 && k >= 0 && i < nx && k < nz && y < roof[k * nx + i] ? 1 : 0; };
  if (SAFE.lv) return;
  // open sky above? blurred sideways so daylight reaches in through doors
  const out = new Uint8Array(nx * ny * nz * 2), a = new Float32Array(nx * nz), b = new Float32Array(nx * nz), R = 4;
  for (let j = 0; j < ny; j++) {
    const y = y0 + (j + 0.5) * cy;
    for (let q = 0; q < a.length; q++) a[q] = y < roof[q] ? 0 : 1;
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < nz; k++) { let s = 0; for (let i = -R; i <= R; i++) s += a[k * nx + cl(i, nx)]; for (let i = 0; i < nx; i++) { b[k * nx + i] = s / (2 * R + 1); s += a[k * nx + cl(i + R + 1, nx)] - a[k * nx + cl(i - R, nx)]; } }
      for (let i = 0; i < nx; i++) { let s = 0; for (let k = -R; k <= R; k++) s += b[cl(k, nz) * nx + i]; for (let k = 0; k < nz; k++) { a[k * nx + i] = s / (2 * R + 1); s += b[cl(k + R + 1, nz) * nx + i] - b[cl(k - R, nz) * nx + i]; } }
    }
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const q = at(i, j, k); out[q * 2] = Math.max(0, Math.min(255, (d[q] + RANGE / 4) / (RANGE * 1.25) * 255)); out[q * 2 + 1] = a[k * nx + i] * 255; }
  }
  const t = new THREE.Data3DTexture(out, nx, ny, nz); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  AO.tAO.value.dispose(); AO.tAO.value = t; AO.uAoMin.value.set(x0, y0, z0); AO.uAoInv.value.set(1 / (nx * cx), 1 / (ny * cy), 1 / (nz * cz));
}

const FOG = `#ifdef USE_FOG
  { float f = smoothstep(fogNear, fogFar, vFogDepth);
    vec3 vd = normalize(vAoP - cameraPosition);
    float low = (1.0 - exp(-max(0.0, vFogDepth - 5.0) * 0.022)) * exp(-max(0.0, vAoP.y) * 0.32) * uHaze;
    float glow = pow(max(dot(vd, uSunDir), 0.0), 5.0);
    f = 1.0 - (1.0 - f) * (1.0 - low * (0.55 + 0.75 * glow));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uSunHaze, glow * 0.6), clamp(f, 0.0, 1.0)); }
#endif`;
export function addAO(sh) {
  if (SAFE.lv) return;
  Object.assign(sh.uniforms, AO);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAoP;')
    .replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 ap = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        ap = instanceMatrix * ap;
      #endif
      vAoP = (modelMatrix * ap).xyz; }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vAoP; uniform mediump sampler3D tAO; uniform vec3 uAoMin, uAoInv, uSunDir, uSunHaze; uniform float uAoK, uHaze;`)
    .replace('#include <fog_fragment>', FOG)
    .replace('#include <aomap_fragment>', `
    if (uAoK > 0.0) {
      vec3 wn = inverseTransformDirection(nonPerturbedNormal, viewMatrix), p0 = vAoP - uAoMin;
      float d1 = texture(tAO, (p0 + wn * 0.42) * uAoInv).r * ${(RANGE * 1.25).toFixed(3)} - ${(RANGE / 4).toFixed(3)};
      vec2 s2 = texture(tAO, (p0 + wn * 1.15) * uAoInv).rg;
      float d2 = s2.r * ${(RANGE * 1.25).toFixed(3)} - ${(RANGE / 4).toFixed(3)};
      float occ = clamp(d1 / 0.42, 0.0, 1.0) * 0.55 + clamp(d2 / 1.15, 0.0, 1.0) * 0.45;
      occ = mix(1.0, occ * occ * 0.45 + occ * 0.55, uAoK);
      float open = mix(0.6, 1.0, s2.g);
      // creases go warm, not black: light bounces off sandy walls
      reflectedLight.indirectDiffuse *= mix(vec3(0.34, 0.27, 0.22), vec3(1.0), occ) * mix(vec3(0.72, 0.62, 0.52), vec3(1.0), s2.g);
      reflectedLight.indirectSpecular *= occ * open * open;
      reflectedLight.directDiffuse *= 0.75 + 0.25 * occ;
    }`);
}
// for materials with no shader edits of their own
export function aoOnly(m) { m.onBeforeCompile = addAO; m.customProgramCacheKey = () => 'ao'; return m; }

// ---------- image-based light ----------
export class Env {
  constructor(renderer, scene) { this.renderer = renderer; this.scene = scene; this.maps = null; this.last = -1; this.on = true; }
  async load() {
    if (SAFE.lv) return;
    const get = async n => {
      const u = new Uint8Array(await (await fetch('env/' + n + '.rgbe')).arrayBuffer()), W = 256, H = 128, o = new Uint16Array(W * H * 4), hf = THREE.DataUtils.toHalfFloat;
      for (let i = 0; i < W * H; i++) { const f = Math.pow(2, u[i * 4 + 3] - 136); for (let c = 0; c < 3; c++) o[i * 4 + c] = hf(u[i * 4 + c] * f); o[i * 4 + 3] = hf(1); }
      // rows run top to bottom in the file
      const fl = new Uint16Array(o.length); for (let y = 0; y < H; y++) fl.set(o.subarray(y * W * 4, (y + 1) * W * 4), (H - 1 - y) * W * 4);
      const t = new THREE.DataTexture(fl, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.LinearSRGBColorSpace; t.needsUpdate = true; return t;
    };
    try {
      const src = await Promise.all(['day', 'dusk', 'night'].map(get)), gen = new THREE.PMREMGenerator(this.renderer);
      this.gen = gen; this.maps = src.map(t => { const r = gen.fromEquirectangular(t); t.dispose(); return r.texture; });
      this.rt = gen._allocateTarget(); this.lods = this.rt.texture.mipmaps.length;
      this.mix = new THREE.ShaderMaterial({ side: THREE.BackSide, blending: THREE.NoBlending, depthTest: false, depthWrite: false, toneMapped: false,
        uniforms: { a: { value: this.maps[0] }, b: { value: this.maps[0] }, k: { value: 0 }, lod: { value: 0 }, tint: { value: new THREE.Color(1, 1, 1) } },
        vertexShader: THREE.ShaderChunk.cube_vert,
        fragmentShader: 'varying vec3 vWorldDirection; uniform samplerCube a, b; uniform float k, lod; uniform vec3 tint; void main(){ vec3 d = normalize(vWorldDirection); gl_FragColor = vec4(mix(textureLod(a, d, lod).rgb, textureLod(b, d, lod).rgb, k) * tint, 1.0); }' });
      this.todo = 0; this.first = true;
    } catch (e) { console.warn('env', e); this.maps = null; }
  }
  get active() { return !!(this.on && this.maps); }
  // blends the two nearest HDRIs, only when the light has really moved
  update(ds) {
    if (!this.active) { this.scene.environment = null; return; }
    const night = Math.min(1, Math.max(0, ds.stars * 1.15)), dusk = Math.max(0, 1 - Math.max(0, ds.el - 5) / 16) * (1 - night), key = Math.round(night * 60) * 100 + Math.round(dusk * 60);
    if (key !== this.last && this.todo === 0) {
      this.last = key; const u = this.mix.uniforms, [D, S, N] = this.maps;
      if (night > 0) { u.a.value = dusk > 0.05 || ds.el < 21 ? S : D; u.b.value = N; u.k.value = night; } else { u.a.value = D; u.b.value = S; u.k.value = dusk; }
      u.tint.value.setRGB(1.12, 1.0, 0.86).lerp(new THREE.Color(1.3, 0.98, 0.7), dusk).lerp(new THREE.Color(0.86, 0.96, 1.16), night); // warm by day, cool moonlight at night
      this.todo = this.lods; // roughest level first (it carries the diffuse light)
    }
    for (let n = this.first ? this.lods : 1; n > 0 && this.todo > 0; n--) { // one mip level per frame, so there is never a hitch
      const l = --this.todo; this.mix.uniforms.lod.value = l;
      const ac = this.renderer.autoClear; this.gen._renderCube(this.rt, l, this.mix); this.renderer.autoClear = ac;
    }
    this.first = false;
    this.scene.environment = this.rt.texture;
    this.scene.environmentIntensity = 0.42 * (1 - night) * (1 - 0.12 * dusk) + 0.17 * night;
  }
}
