// MOEINGO — living sky: game-time day cycle, random weather, birds, bats, owls and night lamps.
import * as THREE from './vendor/three.module.min.js';

export const DAY_SECONDS = 960; // one full in-game day = 16 real minutes

// sky keyframes over the day (t in 0..1)
const KEYS = [
  { t: 0.00, top: '#34436a', mid: '#c49ea0', hor: '#e3b39c', sun: '#ffb184', si: 0.6, hs: '#8a9bc4', hg: '#a08a7a', hi: 0.95, exp: 1.02, night: 0.45, cloud: '#e9c2b8' },
  { t: 0.10, top: '#9cc3e6', mid: '#dbe7ef', hor: '#f2e6d6', sun: '#fff0d8', si: 2.0, hs: '#e4eefa', hg: '#dccbb2', hi: 1.6, exp: 1.12, night: 0, cloud: '#ffffff' },
  { t: 0.30, top: '#8dbbe6', mid: '#d6e7f3', hor: '#eef0ec', sun: '#ffffff', si: 2.35, hs: '#eef4ff', hg: '#e0d2bd', hi: 1.7, exp: 1.1, night: 0, cloud: '#ffffff' },
  { t: 0.50, top: '#a0c1e0', mid: '#e8e0d0', hor: '#f3dabd', sun: '#ffdfa8', si: 2.1, hs: '#f0e6d6', hg: '#dcc4a2', hi: 1.5, exp: 1.1, night: 0, cloud: '#fff4e4' },
  { t: 0.62, top: '#4c5a8a', mid: '#efa275', hor: '#f5b486', sun: '#ff935a', si: 1.3, hs: '#caa6a0', hg: '#b88a6a', hi: 1.1, exp: 1.06, night: 0.15, cloud: '#ffb79a' },
  { t: 0.70, top: '#1b2445', mid: '#4a3e63', hor: '#6a5470', sun: '#8a7fb0', si: 0.5, hs: '#6a72a0', hg: '#4e4250', hi: 1.0, exp: 1.08, night: 0.75, cloud: '#6d6489' },
  { t: 0.78, top: '#0a1026', mid: '#161f3c', hor: '#212945', sun: '#b4c4ff', si: 0.6, hs: '#6474b0', hg: '#3c3c52', hi: 1.15, exp: 1.18, night: 1, cloud: '#2f3656' },
  { t: 0.94, top: '#0a1026', mid: '#161f3c', hor: '#212945', sun: '#b4c4ff', si: 0.6, hs: '#6474b0', hg: '#3c3c52', hi: 1.15, exp: 1.18, night: 1, cloud: '#2f3656' },
];
const COLS = ['top', 'mid', 'hor', 'sun', 'hs', 'hg', 'cloud'], NUMS = ['si', 'hi', 'exp', 'night'];
const pre = KEYS.map((k) => { const o = { ...k }; for (const c of COLS) o[c] = new THREE.Color(k[c]); return o; });
function sample(t) {
  const n = pre.length;
  let i = n - 1; for (let j = 0; j < n; j++) if (pre[j].t <= t) i = j;
  const a = pre[i], b = pre[(i + 1) % n], span = ((b.t - a.t) + 1) % 1 || 1, f = Math.min(1, ((t - a.t) + 1) % 1 / span);
  const s = f * f * (3 - 2 * f), out = {};
  for (const c of COLS) out[c] = a[c].clone().lerp(b[c], s);
  for (const k of NUMS) out[k] = a[k] + (b[k] - a[k]) * s;
  return out;
}

export const PERIODS = {
  ar: [[0.06, 'فجر', '☾'], [0.22, 'صباح', '☀'], [0.42, 'ظهر', '☀'], [0.58, 'عصر', '☀'], [0.68, 'مغرب', '◐'], [1, 'ليل', '☾']],
  en: [[0.06, 'Dawn', '☾'], [0.22, 'Morning', '☀'], [0.42, 'Noon', '☀'], [0.58, 'Afternoon', '☀'], [0.68, 'Sunset', '◐'], [1, 'Night', '☾']],
};
export const WEATHER_NAMES = {
  ar: { clear: 'صحو', clouds: 'غائم', wind: 'رياح', rain: 'مطر', snow: 'ثلج' },
  en: { clear: 'Clear', clouds: 'Cloudy', wind: 'Windy', rain: 'Rain', snow: 'Snow' },
};
const WEATHER = {
  clear: { cover: 0.18, rain: 0, snow: 0, wind: 0.15, dim: 1 },
  clouds: { cover: 0.85, rain: 0, snow: 0, wind: 0.35, dim: 0.62 },
  wind: { cover: 0.5, rain: 0, snow: 0, wind: 1, dim: 0.85 },
  rain: { cover: 1, rain: 1, snow: 0, wind: 0.5, dim: 0.45 },
  snow: { cover: 0.95, rain: 0, snow: 1, wind: 0.25, dim: 0.6 },
};
const WEATHER_BAG = ['clear', 'clear', 'clear', 'clouds', 'clouds', 'wind', 'rain', 'snow'];

function radialTex(inner, outer = 'rgba(255,255,255,0)', size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner); g.addColorStop(1, outer); x.fillStyle = g; x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function cloudTex(seed) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d'); let s = seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = 0; i < 14; i++) {
    const px = 50 + rnd() * 156, py = 50 + rnd() * 34, r = 22 + rnd() * 30;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(0.6, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const rand = (a, b) => a + Math.random() * (b - a);

export function createEnv({ scene, camera, sun, hemi, sky, renderer, fog }) {
  const st = { t: 0.1, weather: 'clear', w: { ...WEATHER.clear }, wTarget: WEATHER.clear, nextWeather: rand(150, 260), night: 0, windDir: rand(0, Math.PI * 2) };

  // stars
  const sg = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 900; i++) { const u = Math.random(), v = rand(0.08, 1), th = u * Math.PI * 2, r = Math.sqrt(1 - v * v); sp.push(Math.cos(th) * r * 850, v * 850, Math.sin(th) * r * 850); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const stars = new THREE.Points(sg, starMat); stars.renderOrder = -1; scene.add(stars);
  // moon
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex('rgba(255,255,245,1)', 'rgba(255,255,245,0)'), transparent: true, opacity: 0, depthWrite: false, fog: false }));
  moon.scale.set(60, 60, 1); scene.add(moon);
  const sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex('rgba(255,244,214,1)', 'rgba(255,220,170,0)'), transparent: true, opacity: 0.9, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  sunDisc.scale.set(110, 110, 1); scene.add(sunDisc);

  // clouds
  const clouds = [];
  for (let i = 0; i < 30; i++) {
    const m = new THREE.SpriteMaterial({ map: cloudTex(i * 7919 + 13), transparent: true, opacity: 0, depthWrite: false, fog: false });
    const s = new THREE.Sprite(m); const sc = rand(45, 95); s.scale.set(sc, sc * 0.5, 1);
    s.userData = { x: rand(-320, 320), z: rand(-320, 320), y: rand(60, 95), th: Math.random() };
    scene.add(s); clouds.push(s);
  }

  // precipitation (rain streaks / snow flakes / wind dust) around the player
  const N = 1600, pg = new THREE.BufferGeometry(), pp = new Float32Array(N * 6), seeds = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { seeds[i * 3] = rand(-22, 22); seeds[i * 3 + 1] = rand(0, 18); seeds[i * 3 + 2] = rand(-22, 22); }
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: '#c9d6e6', transparent: true, opacity: 0, depthWrite: false });
  const rain = new THREE.LineSegments(pg, rainMat); rain.frustumCulled = false; scene.add(rain);
  const sgeo = new THREE.BufferGeometry(), spos = new Float32Array(N * 3); sgeo.setAttribute('position', new THREE.BufferAttribute(spos, 3));
  const snowMat = new THREE.PointsMaterial({ map: radialTex('rgba(255,255,255,1)'), color: '#ffffff', size: 0.16, transparent: true, opacity: 0, depthWrite: false });
  const snow = new THREE.Points(sgeo, snowMat); snow.frustumCulled = false; scene.add(snow);
  const dgeo = new THREE.BufferGeometry(), dpos = new Float32Array(300 * 3); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dustMat = new THREE.PointsMaterial({ map: radialTex('rgba(235,215,180,1)'), color: '#e8d6b4', size: 0.09, transparent: true, opacity: 0, depthWrite: false });
  const dust = new THREE.Points(dgeo, dustMat); dust.frustumCulled = false; scene.add(dust);
  let precipTime = 0;

  // creatures
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.12, 0, 0, 0.12, 0.7, 0.05, 0], 3));
  wingGeo.computeVertexNormals();
  function flyer(color, size) {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: true });
    const l = new THREE.Mesh(wingGeo, m), r = new THREE.Mesh(wingGeo, m); r.scale.x = -1;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), m); body.scale.set(1, 0.8, 1.8);
    g.add(l, r, body); g.scale.setScalar(size); g.userData = { l, r, ph: Math.random() * 6 };
    scene.add(g); return g;
  }
  const birds = Array.from({ length: 7 }, () => flyer('#3b3a3f', 1.6));
  let flock = null, nextFlock = rand(6, 14);
  const bats = Array.from({ length: 6 }, () => flyer('#18161c', 1.1));
  bats.forEach((b, i) => { b.userData.a = i; b.userData.cx = rand(-10, 10); b.userData.cz = -34 + rand(-10, 10); });
  // owls perched on plaza walls; eyes glow at night
  const owls = [];
  const owlMat = new THREE.MeshStandardMaterial({ color: '#6b5a48', roughness: 0.9 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffd35a', transparent: true, opacity: 0 });
  for (const [x, z, ry] of [[-19.6, -40, Math.PI / 2], [19.6, -20, -Math.PI / 2], [6, -53.6, 0], [-6.5, 6.7, Math.PI]]) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), owlMat); body.scale.set(1, 1.35, 0.9); body.position.y = 0.32;
    const head = new THREE.Group(); head.position.y = 0.72;
    const hm = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), owlMat); hm.scale.set(1.1, 0.95, 0.9);
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), eyeMat), e2 = e1.clone();
    e1.position.set(-0.08, 0.02, 0.16); e2.position.set(0.08, 0.02, 0.16);
    head.add(hm, e1, e2); g.add(body, head);
    g.position.set(x, z > 0 ? 4.55 : 6.05, z); g.rotation.y = ry; g.userData.head = head; g.userData.ph = Math.random() * 10;
    scene.add(g); owls.push(g);
  }

  // night lamps: shared materials so the whole world lights up together
  const lampMat = new THREE.MeshStandardMaterial({ color: '#fff3df', emissive: '#ffcf8a', emissiveIntensity: 0.1, roughness: 0.4 });
  const washMat = new THREE.MeshBasicMaterial({ map: radialTex('rgba(255,196,120,0.9)', 'rgba(255,196,120,0)'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
  const poolMat = washMat.clone();
  const lampGeo = new THREE.BoxGeometry(0.34, 0.5, 0.16), washGeo = new THREE.PlaneGeometry(2.6, 3.4), poolGeo = new THREE.PlaneGeometry(4.2, 4.2);
  function lamp(x, z, nx, nz, y = 3.2) {
    const l = new THREE.Mesh(lampGeo, lampMat);
    l.position.set(x + nx * 0.23, y, z + nz * 0.23); l.lookAt(l.position.x + nx, y, l.position.z + nz); scene.add(l);
    const w = new THREE.Mesh(washGeo, washMat);
    w.position.set(x + nx * 0.17, y - 0.3, z + nz * 0.17); w.lookAt(w.position.x + nx, w.position.y, w.position.z + nz); scene.add(w);
    const p = new THREE.Mesh(poolGeo, poolMat); p.rotation.x = -Math.PI / 2; p.position.set(x + nx * 1.6, 0.025, z + nz * 1.6); scene.add(p);
  }

  const sunDir = new THREE.Vector3();
  function pickWeather() {
    let w = WEATHER_BAG[Math.floor(Math.random() * WEATHER_BAG.length)];
    if (w === st.weather) w = 'clear';
    setWeather(w);
    st.nextWeather = rand(140, 280);
  }
  function setWeather(w, instant = false) {
    st.weather = w; st.wTarget = WEATHER[w]; st.windDir = rand(0, Math.PI * 2);
    if (instant) Object.assign(st.w, WEATHER[w]);
  }

  function update(dt, px, pz, inHall) {
    st.t = (st.t + dt / DAY_SECONDS) % 1;
    st.nextWeather -= dt; if (st.nextWeather <= 0) pickWeather();
    const k = Math.min(1, dt * 0.25);
    for (const key of ['cover', 'rain', 'snow', 'wind', 'dim']) st.w[key] += (st.wTarget[key] - st.w[key]) * k;
    const S = sample(st.t), W = st.w;
    st.night = S.night;
    const grey = new THREE.Color('#9aa3ad').lerp(new THREE.Color('#2a3040'), S.night);
    const overcast = Math.max(0, W.cover - 0.5) * 2 * 0.65;
    sky.material.uniforms.top.value.copy(S.top).lerp(grey, overcast);
    sky.material.uniforms.mid.value.copy(S.mid).lerp(grey, overcast * 0.8);
    const hor = S.hor.clone().lerp(grey, overcast * 0.6);
    sky.material.uniforms.bot.value.copy(hor);
    fog.color.copy(hor);
    // sun arc during the day, moon at night
    const dayA = (st.t - 0.02) / 0.66;
    if (dayA > 0 && dayA < 1) { const a = dayA * Math.PI; sunDir.set(Math.cos(a) * 0.85, Math.max(0.08, Math.sin(a)), 0.38).normalize(); }
    else { const nA = (((st.t - 0.68) + 1) % 1) / 0.34 * Math.PI; sunDir.set(-Math.cos(nA) * 0.7, Math.max(0.25, Math.sin(nA) * 0.9), -0.3).normalize(); }
    sun.color.copy(S.sun); sun.intensity = S.si * W.dim;
    sun.position.set(px + sunDir.x * 40, sunDir.y * 40, pz + sunDir.z * 40); sun.target.position.set(px, 0, pz);
    hemi.color.copy(S.hs); hemi.groundColor.copy(S.hg); hemi.intensity = S.hi * (0.75 + 0.25 * W.dim);
    renderer.toneMappingExposure = S.exp;
    const cp = camera.position;
    stars.position.copy(cp); starMat.opacity = Math.max(0, S.night - 0.2) * (1 - W.cover * 0.85);
    const isDay = dayA > 0 && dayA < 1;
    sunDisc.position.set(cp.x + sunDir.x * 800, cp.y + sunDir.y * 800, cp.z + sunDir.z * 800);
    sunDisc.material.opacity = isDay ? 0.85 * (1 - W.cover * 0.8) : 0;
    moon.position.copy(sunDisc.position); moon.material.opacity = isDay ? 0 : 0.9 * (1 - W.cover * 0.7);
    // clouds drift with the wind and wrap around the player
    const wind = 2 + W.wind * 14, wx = Math.cos(st.windDir) * wind * dt, wz = Math.sin(st.windDir) * wind * dt;
    const ct = S.cloud.clone().lerp(new THREE.Color('#8e96a2').lerp(new THREE.Color('#1c2236'), S.night), overcast);
    for (const c of clouds) {
      const u = c.userData; u.x += wx; u.z += wz;
      if (u.x > 320) u.x -= 640; if (u.x < -320) u.x += 640; if (u.z > 320) u.z -= 640; if (u.z < -320) u.z += 640;
      c.position.set(px + u.x, u.y, pz + u.z);
      c.material.color.copy(ct);
      c.material.opacity = Math.max(0, Math.min(1, (W.cover - u.th * 0.85) * 3)) * 0.92;
    }
    // rain, snow, wind dust
    precipTime += dt;
    const rainOn = W.rain > 0.02 && !inHall, snowOn = W.snow > 0.02 && !inHall, dustOn = W.wind > 0.6 && !inHall && !rainOn && !snowOn;
    rain.visible = rainOn; snow.visible = snowOn; dust.visible = dustOn;
    const sx = Math.cos(st.windDir) * W.wind, sz = Math.sin(st.windDir) * W.wind;
    if (rainOn) {
      rainMat.opacity = 0.45 * W.rain; rainMat.color.set(S.night > 0.5 ? '#7c88a8' : '#c9d6e6');
      for (let i = 0; i < N; i++) {
        const y = 18 - ((seeds[i * 3 + 1] + precipTime * 22) % 18), x = px + seeds[i * 3] + sx * (18 - y) * 0.3, z = pz + seeds[i * 3 + 2] + sz * (18 - y) * 0.3;
        pp.set([x, y, z, x - sx * 0.12, y + 0.55, z - sz * 0.12], i * 6);
      }
      pg.attributes.position.needsUpdate = true;
    }
    if (snowOn) {
      snowMat.opacity = 0.9 * W.snow;
      for (let i = 0; i < N; i++) {
        const y = 18 - ((seeds[i * 3 + 1] + precipTime * 1.4) % 18);
        spos[i * 3] = px + seeds[i * 3] + Math.sin(precipTime * 0.8 + i) * 0.6 + sx * (18 - y) * 0.4;
        spos[i * 3 + 1] = y; spos[i * 3 + 2] = pz + seeds[i * 3 + 2] + Math.cos(precipTime * 0.7 + i) * 0.6 + sz * (18 - y) * 0.4;
      }
      sgeo.attributes.position.needsUpdate = true;
    }
    if (dustOn) {
      dustMat.opacity = 0.7 * (W.wind - 0.6) / 0.4;
      for (let i = 0; i < 300; i++) {
        const span = 44, ox = ((seeds[i * 3] + precipTime * 9 * Math.cos(st.windDir) + span * 10) % span) - span / 2;
        const oz = ((seeds[i * 3 + 2] + precipTime * 9 * Math.sin(st.windDir) + span * 10) % span) - span / 2;
        dpos[i * 3] = px + ox; dpos[i * 3 + 1] = 0.2 + (seeds[i * 3 + 1] % 3) + Math.sin(precipTime * 3 + i) * 0.3; dpos[i * 3 + 2] = pz + oz;
      }
      dgeo.attributes.position.needsUpdate = true;
    }
    // birds by day (not in rain/snow)
    const time = performance.now() / 1000;
    nextFlock -= dt;
    if (!flock && nextFlock <= 0 && S.night < 0.3 && W.rain < 0.3 && W.snow < 0.3) {
      const a = rand(0, Math.PI * 2), d = 140;
      flock = { x: px + Math.cos(a) * d, z: pz + Math.sin(a) * d, vx: -Math.cos(a + rand(-0.4, 0.4)) * 11, vz: -Math.sin(a + rand(-0.4, 0.4)) * 11, y: rand(22, 34), life: 26 };
    }
    if (flock) {
      flock.x += flock.vx * dt; flock.z += flock.vz * dt; flock.life -= dt;
      const yaw = Math.atan2(flock.vx, flock.vz);
      birds.forEach((b, i) => {
        const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
        b.visible = true;
        b.position.set(flock.x - Math.sin(yaw) * row * 2.2 + Math.cos(yaw) * side * row * 1.6, flock.y + Math.sin(time * 1.3 + i) * 0.4, flock.z - Math.cos(yaw) * row * 2.2 - Math.sin(yaw) * side * row * 1.6);
        b.rotation.set(0, yaw, 0);
        const f = Math.sin(time * 9 + b.userData.ph) * 0.6; b.userData.l.rotation.z = f; b.userData.r.rotation.z = -f;
      });
      if (flock.life <= 0) { flock = null; nextFlock = rand(18, 40); birds.forEach((b) => { b.visible = false; }); }
    } else birds.forEach((b) => { b.visible = false; });
    // bats circle the plaza at night
    const batsOn = S.night > 0.6 && W.rain < 0.5;
    bats.forEach((b, i) => {
      b.visible = batsOn; if (!batsOn) return;
      const u = b.userData, a = time * (0.9 + i * 0.13) + u.a * 1.7, r = 7 + Math.sin(time * 0.7 + i) * 3;
      b.position.set(u.cx + Math.cos(a) * r, 9 + Math.sin(time * 2.3 + i) * 1.6, u.cz + Math.sin(a * 1.3) * r);
      b.rotation.set(0, -a, Math.sin(time * 5 + i) * 0.3);
      const f = Math.sin(time * 22 + u.ph) * 0.9; u.l.rotation.z = f; u.r.rotation.z = -f;
    });
    // owls: visible from dusk, eyes glow, head turns now and then
    owls.forEach((o) => {
      o.visible = S.night > 0.35;
      o.userData.head.rotation.y = Math.sin(time * 0.35 + o.userData.ph) > 0.6 ? Math.sin(time * 1.1 + o.userData.ph) * 1.1 : 0;
    });
    eyeMat.opacity = Math.min(1, S.night * 1.3);
    // lamps
    lampMat.emissiveIntensity = 0.1 + S.night * 2.4 + (1 - W.dim) * 0.4;
    washMat.opacity = S.night * 0.7; poolMat.opacity = S.night * 0.55;
    return S;
  }

  function period(lang) { for (const [end, name, icon] of PERIODS[lang]) if (st.t < end) return { name, icon }; return { name: PERIODS[lang][5][1], icon: '☾' }; }
  return { st, update, lamp, period, setWeather, get night() { return st.night; } };
}
