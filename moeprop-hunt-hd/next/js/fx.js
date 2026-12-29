// HD layer: post-processing (bloom + colour grade + vignette), contact shadows,
// clouds, floating dust / fireflies and night lamp lights. All of it scales with the
// quality setting so phones stay smooth.
import * as THREE from 'three';
import { AO } from './light.js?v=27';
import { SAFE } from './safe.js?v=27';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js?v=27';
import { EffectComposer } from '../lib/postprocessing/EffectComposer.js?v=27';
import { RenderPass } from '../lib/postprocessing/RenderPass.js?v=27';
import { ShaderPass } from '../lib/postprocessing/ShaderPass.js?v=27';
import { UnrealBloomPass } from '../lib/postprocessing/UnrealBloomPass.js?v=27';
import { OutputPass } from '../lib/postprocessing/OutputPass.js?v=27';

// ---------- colour grade ----------
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uWarm: { value: new THREE.Vector3(1, 1, 1) },   // per-channel gain (warm by day, cool at night)
    uLift: { value: new THREE.Vector3(0, 0, 0) },
    uSat: { value: 1.08 },
    uContrast: { value: 1.06 },
    uVig: { value: 0.32 },
    uRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec3 uWarm; uniform vec3 uLift; uniform float uSat; uniform float uContrast; uniform float uVig; uniform vec2 uRes;
    varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * uWarm + uLift;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col = (col - 0.18) * uContrast + 0.18;
      vec2 d = vUv - 0.5; d.x *= uRes.x / uRes.y;
      col *= 1.0 - uVig * smoothstep(0.35, 1.05, length(d) * 1.25);
      gl_FragColor = vec4(max(col, 0.0), c.a);
    }`,
};

export class FX {
  static CORE = 0.66;              // the prop's own edge inside the shadow square
  static blobSize(w) { return Math.max(0.3, w) / FX.CORE * 1.02; }
  constructor(renderer, scene, camera) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    this.enabled = false; this.composer = null;
    // contact shadow texture
    // follows the footprint (rounded square): dark right at the contact line, fading outwards
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), im = x.createImageData(128, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const u = Math.abs(i - 63.5) / 63.5, v = Math.abs(j - 63.5) / 63.5, r = Math.pow(Math.pow(u, 3.2) + Math.pow(v, 3.2), 1 / 3.2);
      const t = Math.min(1, Math.max(0, (1 - r) / (1 - FX.CORE))), q = (j * 128 + i) * 4;
      im.data[q] = 26; im.data[q + 1] = 16; im.data[q + 2] = 9; im.data[q + 3] = 255 * (0.30 * t * t * (3 - 2 * t) + 0.42 * Math.pow(t, 5));
    }
    x.putImageData(im, 0, 0);
    this.blobTex = new THREE.CanvasTexture(c);
    this.blobMat = new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.blobs = null;
    // dust / fireflies
    this.dust = this._dust(420);
    this.flies = this._points(70, 0.16, 0xffe08a, 1.0, true);
    scene.add(this.dust, this.flies);
    this.flySeed = []; for (let i = 0; i < 70; i++) this.flySeed.push([Math.random(), Math.random(), Math.random(), Math.random() * 6.28]);
    // clouds
    this.clouds = new THREE.Group(); scene.add(this.clouds);
    this.cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.94, fog: false });
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) {
      const n = 5 + Math.floor(r() * 5), geos = [];
      for (let j = 0; j < n; j++) {
        const rad = 6 + r() * 9, g = new THREE.IcosahedronGeometry(rad, 2);
        g.scale(1.35, 0.6 + r() * 0.2, 1); g.translate(j * 8 - n * 4 + r() * 4, r() * 5 + (j % 2) * 3, r() * 10 - 5);
        geos.push(g.index ? g.toNonIndexed() : g);
      }
      const geo = mergeGeometries(geos.map(g => { g.deleteAttribute('uv'); return g; }), false), p = geo.attributes.position, col = new Float32Array(p.count * 3);
      geo.computeBoundingBox(); const y0 = geo.boundingBox.min.y, y1 = geo.boundingBox.max.y;
      for (let k = 0; k < p.count; k++) { const t = (p.getY(k) - y0) / (y1 - y0), v = 0.72 + 0.28 * Math.min(1, t * 1.6); col[k * 3] = v; col[k * 3 + 1] = v; col[k * 3 + 2] = v * 1.03; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
      const cl = new THREE.Mesh(geo, this.cloudMat);
      const a = r() * Math.PI * 2, d = 140 + r() * 120;
      cl.position.set(Math.cos(a) * d, 85 + r() * 40, Math.sin(a) * d); cl.rotation.y = r() * 6;
      cl.userData.sp = 0.6 + r() * 0.8;
      this.clouds.add(cl);
    }
    // realistic cloud layer: ray-plane projected fbm with sun-side lighting (replaces the puff meshes)
    this.clouds.visible = false;
    this.cloudSky = new THREE.Mesh(new THREE.SphereGeometry(350, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.52), new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
      uniforms: { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.6, 0.65, 0.75) }, uCover: { value: 0.5 }, uBright: { value: 1 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uCover, uBright; uniform vec3 uSun, uSunCol, uShade; varying vec3 vDir;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ v += a * n(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }
        float dens(vec2 p){ float b = fbm(p * 0.9 + vec2(uTime * 0.012, uTime * 0.004)); float d = fbm(p * 3.1 - vec2(uTime * 0.02, 0.0)); return smoothstep(uCover, uCover + 0.32, b * 0.78 + d * 0.32); }
        void main(){
          if (vDir.y < 0.0) discard;
          vec2 p = vDir.xz / (vDir.y + 0.12) * 1.6;
          float c = dens(p);
          if (c < 0.01) discard;
          vec2 toSun = normalize(uSun.xz + 1e-4) * 0.18;
          float c2 = dens(p + toSun);
          float lit = clamp(1.0 - (c2 - c) * 2.2 - c * 0.35, 0.0, 1.0);
          vec3 col = mix(uShade, uSunCol, lit) * uBright;
          float sunGlow = pow(max(dot(normalize(vDir), normalize(uSun)), 0.0), 12.0);
          col += uSunCol * sunGlow * 0.35 * (1.0 - c);
          float fade = smoothstep(0.0, 0.18, vDir.y);
          gl_FragColor = vec4(col, c * 0.92 * fade);
          #include <colorspace_fragment>
        }`,
    }));
    this.cloudSky.renderOrder = 0; this.cloudSky.frustumCulled = false; scene.add(this.cloudSky);
    // night lamp lights (assigned to the nearest lamps each second)
    this.lampLights = [];
    for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffb060, 0, 9, 1.8); l.visible = false; scene.add(l); this.lampLights.push(l); }
    this.lampPos = []; this.lampT = 0;
  }
  _points(n, size, color, opacity, additive = false) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    if (!FX._dot) { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); FX._dot = new THREE.CanvasTexture(c); }
    const m = new THREE.PointsMaterial({ map: FX._dot, size, color, transparent: true, opacity, depthWrite: false, sizeAttenuation: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
  }

  // dust motes live on the graphics card: they stay put in the world while you walk through them,
  // shine against the sun and fade indoors away from openings
  _dust(n) {
    const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), p = new Float32Array(n);
    for (let i = 0; i < n; i++) { a[i * 3] = Math.random(); a[i * 3 + 1] = Math.random(); a[i * 3 + 2] = Math.random(); p[i] = Math.random(); }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('ph', new THREE.BufferAttribute(p, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color(1, 0.94, 0.82) }, uA: { value: 0.5 }, uPx: { value: 400 }, ...AO },
      vertexShader: `attribute float ph; uniform float uT, uPx; uniform vec3 uC, uAoMin, uAoInv, uSunDir; uniform mediump sampler3D tAO; varying float vA;
        void main(){ vec3 B = vec3(20.0, 7.0, 20.0); float a = ph * 6.283;
          vec3 w = position * B + vec3(sin(uT * 0.21 + a) * 0.7 + uT * 0.05, sin(uT * 0.33 + a * 2.0) * 0.35, cos(uT * 0.17 + a) * 0.7);
          w = uC + mod(w - uC, B) - B * vec3(0.5, 0.3, 0.5);
          vec4 v = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * v;
          float d = -v.z, sky = texture(tAO, (w - uAoMin) * uAoInv).g;
          vA = smoothstep(0.4, 1.4, d) * (1.0 - smoothstep(6.0, 10.0, d)) * (0.25 + 0.75 * sky) * (0.45 + 0.55 * ph) * (0.5 + 1.1 * pow(max(dot(normalize(w - cameraPosition), uSunDir), 0.0), 4.0));
          gl_PointSize = clamp((0.010 + 0.014 * ph) * uPx / max(d, 0.1), 1.0, 9.0); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uCol, uA * vA * smoothstep(1.0, 0.2, r)); }` });
    const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
  }

  setQuality(q, w, h) {
    this.q = q;
    this.enabled = q !== 'low';
    this.lampLights.forEach(l => { l.visible = q === 'high'; });
    if (!this.enabled) { this.composer = null; return; }
    if (!this.composer) {
      const comp = new EffectComposer(this.renderer);
      comp.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.14, 0.5, 1.0);
      comp.addPass(this.bloom);
      this.grade = new ShaderPass(GradeShader);
      comp.addPass(this.grade);
      comp.addPass(new OutputPass());
      this.composer = comp;
    }
    this.bloom.enabled = q === 'high' || q === 'mid';
    this.resize(w, h);
  }
  resize(w, h) {
    if (!this.composer) return;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2);
    this.grade.uniforms.uRes.value.set(w, h);
  }

  // contact shadows under every world prop (one instanced draw call)
  setProps(recs) {
    if (this.blobs) { this.scene.remove(this.blobs); this.blobs.dispose(); this.blobs = null; }
    const list = recs.filter(r => r.kind === 'prop' && r.size && r.size.y < 6);
    if (!list.length) return;
    const im = new THREE.InstancedMesh(this.blobGeo, this.blobMat, list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    list.forEach((r, i) => {
      const w = FX.blobSize(r.size.x), d = FX.blobSize(r.size.z);
      p.set(r.pos.x, r.pos.y + 0.03, r.pos.z); s.set(w, 1, d);
      m.compose(p, r.q, s); im.setMatrixAt(i, m);
    });
    im.renderOrder = 1; im.frustumCulled = false;
    this.blobs = im; this.scene.add(im);
  }
  makeBlob(w, d) { const b = new THREE.Mesh(this.blobGeo, this.blobMat); b.scale.set(w, 1, d); b.renderOrder = 1; return b; }
  setLamps(list) { this.lampPos = list.map(p => new THREE.Vector3(...p)); }

  // ds: day state from life.js; t: seconds
  update(dt, t, ds, focus) {
    const night = Math.min(1, Math.max(0, ds.lamps));
    // grade: warm days, golden sunsets, cool blue nights
    if (this.grade) {
      const u = this.grade.uniforms;
      const warm = ds.el < 15 && ds.stars < 0.3 ? 1 : 0;
      // ACES already gives the contrast and the soft highlights, so the grade only leans warm or cool
      u.uWarm.value.set(1.02 + 0.08 * warm - 0.04 * night, 1.0, 0.97 - 0.05 * warm + 0.07 * night);
      u.uLift.value.set(0.0035 + 0.001 * night, 0.003 + 0.002 * night, 0.0025 + 0.006 * night); // shadows stay readable
      u.uSat.value = 1.06 + 0.1 * warm - 0.08 * night; u.uContrast.value = 1.0;
      u.uVig.value = 0.2 + 0.08 * night;
      // only real light sources and sun glints glow
      if (this.bloom) { this.bloom.strength = 0.14 + 0.2 * night; this.bloom.threshold = 1.0 - 0.15 * night; }
    }
    // clouds drift and take the sky colour
    { const u = this.cloudSky.material.uniforms, el = ds.el * Math.PI / 180, az = ds.az * Math.PI / 180;
      u.uTime.value = t; u.uSun.value.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
      u.uSunCol.value.setHex(ds.sun).lerp(new THREE.Color(1, 1, 1), ds.el > 25 ? 0.6 : 0.15);
      u.uShade.value.setHex(ds.top).lerp(new THREE.Color(ds.hor), 0.5).multiplyScalar(0.85);
      u.uBright.value = 1.0 - 0.72 * ds.stars; u.uCover.value = 0.46;
      this.cloudSky.position.copy(this.camera.position); }
    { const u = this.dust.material.uniforms; u.uT.value = t; u.uC.value.copy(this.camera.position); u.uCol.value.setHex(ds.sun).lerp(new THREE.Color(1, 0.95, 0.86), 0.5);
      u.uA.value = 0.6 * (1 - night) + 0.14; u.uPx.value = this.renderer.domElement.height; this.dust.visible = this.q !== 'low' && !SAFE.lv; }
    // haze: thicker at dawn and dusk, thin at noon so props stay readable
    AO.uHaze.value = this.q === 'low' ? 0 : 0.10 + 0.20 * Math.max(0, 1 - Math.max(0, ds.el) / 30) * (1 - night) + 0.10 * night;
    AO.uSunHaze.value.setHex(ds.sun).multiplyScalar(1 - 0.75 * night);
    // fireflies at night
    this.flies.visible = night > 0.5;
    if (this.flies.visible) {
      const fp = this.flies.geometry.attributes.position;
      for (let i = 0; i < this.flySeed.length; i++) {
        const [a, b, c, ph] = this.flySeed[i];
        fp.setXYZ(i, focus.x + (a - 0.5) * 30 + Math.sin(t * 0.5 + ph) * 1.5, focus.y + 0.3 + b * 3 + Math.sin(t * 1.3 + ph) * 0.4, focus.z + (c - 0.5) * 30 + Math.cos(t * 0.4 + ph) * 1.5);
      }
      fp.needsUpdate = true;
      this.flies.material.opacity = 0.6 + 0.4 * Math.sin(t * 3);
    }
    // lamp lights near the player at night
    this.lampT -= dt;
    if (this.q === 'high' && this.lampT <= 0 && this.lampPos.length) {
      this.lampT = 0.5;
      const near = this.lampPos.map(p => [p, p.distanceToSquared(focus)]).sort((a, b) => a[1] - b[1]).slice(0, this.lampLights.length);
      this.lampLights.forEach((l, i) => { if (near[i]) l.position.copy(near[i][0]); });
    }
    for (const l of this.lampLights) l.intensity = l.visible ? 7 * night : 0;
  }
  render(renderer, scene, camera) {
    if (this.enabled && this.composer) this.composer.render();
    else renderer.render(scene, camera);
  }
}
