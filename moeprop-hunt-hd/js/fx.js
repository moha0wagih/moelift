// HD layer: post-processing (bloom + colour grade + vignette), contact shadows,
// clouds, floating dust / fireflies and night lamp lights. All of it scales with the
// quality setting so phones stay smooth.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js?v=22';
import { EffectComposer } from '../lib/postprocessing/EffectComposer.js?v=22';
import { RenderPass } from '../lib/postprocessing/RenderPass.js?v=22';
import { ShaderPass } from '../lib/postprocessing/ShaderPass.js?v=22';
import { UnrealBloomPass } from '../lib/postprocessing/UnrealBloomPass.js?v=22';
import { OutputPass } from '../lib/postprocessing/OutputPass.js?v=22';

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
  constructor(renderer, scene, camera) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    this.enabled = false; this.composer = null;
    // contact shadow texture
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.55, 'rgba(0,0,0,0.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this.blobTex = new THREE.CanvasTexture(c);
    this.blobMat = new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.blobs = null;
    // dust / fireflies
    this.dust = this._points(260, 0.04, 0xfff2d8, 0.55);
    this.flies = this._points(70, 0.16, 0xffe08a, 1.0, true);
    scene.add(this.dust, this.flies);
    this.dustSeed = []; for (let i = 0; i < 260; i++) this.dustSeed.push([Math.random(), Math.random(), Math.random(), Math.random() * 6.28]);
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

  setQuality(q, w, h) {
    this.q = q;
    this.enabled = q !== 'low';
    this.lampLights.forEach(l => { l.visible = q === 'high'; });
    if (!this.enabled) { this.composer = null; return; }
    if (!this.composer) {
      const comp = new EffectComposer(this.renderer);
      comp.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.38, 0.55, 0.82);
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
      const w = Math.max(0.35, r.size.x * 1.35), d = Math.max(0.35, r.size.z * 1.35);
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
      u.uWarm.value.set(1.0 + 0.05 * warm - 0.04 * night, 1.0 - 0.01 * night, 0.97 - 0.05 * warm + 0.08 * night);
      u.uLift.value.set(0.004, 0.004 + 0.006 * night, 0.01 + 0.025 * night);
      u.uSat.value = 1.0 - 0.12 * night; u.uContrast.value = 1.13 - 0.05 * night + 0.03 * warm;
      u.uVig.value = 0.28 + 0.12 * night;
      if (this.bloom) { this.bloom.strength = 0.28 + 0.5 * night; this.bloom.threshold = 0.86 - 0.2 * night; }
    }
    // clouds drift and take the sky colour
    this.clouds.visible = ds.stars < 0.95;
    this.cloudMat.color.setHex(ds.stars > 0.4 ? 0x5a6488 : ds.el < 15 ? 0xffc8a0 : 0xffffff);
    this.cloudMat.opacity = 0.9 - 0.4 * ds.stars;
    for (const cl of this.clouds.children) { cl.position.x += cl.userData.sp * dt; if (cl.position.x > 300) cl.position.x = -300; }
    this.clouds.position.set(focus.x, 0, focus.z);
    // dust around the camera (sunlit by day)
    const dp = this.dust.geometry.attributes.position;
    for (let i = 0; i < this.dustSeed.length; i++) {
      const [a, b, c, ph] = this.dustSeed[i];
      dp.setXYZ(i, focus.x + (a - 0.5) * 24 + Math.sin(t * 0.2 + ph) * 0.6, focus.y - 1 + b * 8 + Math.sin(t * 0.33 + ph) * 0.4, focus.z + (c - 0.5) * 24 + Math.cos(t * 0.17 + ph) * 0.6);
    }
    dp.needsUpdate = true;
    this.dust.material.opacity = 0.35 * (1 - night) + 0.08;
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
