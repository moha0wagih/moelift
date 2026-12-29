// MoeProp Hunt  ·  Designed by Mohammed Wagih
import * as THREE from 'three';
import { MAPS, buildMap } from './maps.js?v=28';
import { makeProp, PROPS, MAP_PROPS, propSize, propTex, PROP_COUNT } from './props.js?v=28';
import { moveBody, rayWorld, bodyFree } from './physics.js?v=28';
import { Net } from './net.js?v=28';
import * as A from './audio.js?v=28';
import { loadTextureManifest } from './textures.js?v=28';
import { mat } from './materials.js?v=28';
import { Life, dayState } from './life.js?v=28';
import { tickBots, botName } from './bots.js?v=28';
import { FX } from './fx.js?v=28';
import { Env, bakeAO, AO } from './light.js?v=28';
import { SAFE, fail, healthy, note } from './safe.js?v=28';
import { rifle } from './organic.js?v=28';
import { loadModels, hasModel, modelGroup, CREDITS } from './models.js?v=28';
import { makeHunterBody, loadHumans, hasHuman, makeRealHunter, realHunterPose } from './characters.js?v=28';
import { SWAY, setDetail, cloneMat } from './materials.js?v=28';

export const VERSION = 'v2.5 HD';
const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const NET_KIND = qs.get('net') === 'local' ? 'local' : qs.get('net') === 'mqtt' ? 'mqtt' : 'peer';
// inside a sandboxed preview frame WebRTC is blocked, so online rooms can't work there
const IN_FRAME = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const ONLINE_OK = NET_KIND === 'local' || (!IN_FRAME && (NET_KIND === 'mqtt' ? !!window.mqtt : typeof window.Peer === 'function'));
const NO_ONLINE_MSG = 'اللعب مع أصحابك يشتغل من رابط اللعبة الأساسي. هنا تقدر تجرب لحالك';
const DEFAULT_PROP = { balad: 'box_m', camp: 'cooler_red', majlis: 'gift_box' };
const HUNTER_HP = 100, DMG = 25, PENALTY = 5, FIRE_CD = 0.24, DECOYS = 3, TAUNT_CD = 6;
const SPEED = 5, SPRINT = 7.6, JUMP = 7.2;
// fair play: a hider who stays put, or keeps one shape, starts to shake, then glows, then is revealed
const STILL_T = 45, SHAPE_T = 90, STILL_DIST = 2.5, STILL_WARN = 10, GLOW_AFTER = 10, REVEAL_AFTER = 20;
const COUNTDOWN = 3, LOAD_MAX = 25;
const TEAM_AR = { hider: 'متخفّي', hunter: 'صياد' };

// ---------------- settings ----------------
const TOUCH = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
if (TOUCH) document.body.classList.add('touch');
const settings = { name: '', sens: 1, vol: 0.7, music: 0.5, quality: TOUCH ? 'mid' : 'high', fps: false };
try { Object.assign(settings, JSON.parse(localStorage.getItem('feenrah.settings') || '{}')); } catch (e) {}
function saveSettings() { try { localStorage.setItem('feenrah.settings', JSON.stringify(settings)); } catch (e) {} }

// ---------------- renderer / scene ----------------
const canvas = $('c');
let renderer, NO_GL = false;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) {
  NO_GL = true; // keep menus and rooms working; show a clear message instead of a blank page
  renderer = { outputColorSpace: '', toneMapping: 0, toneMappingExposure: 1, shadowMap: {}, setPixelRatio() {}, setSize() {}, render() {}, info: { render: { calls: 0, triangles: 0 } } };
}
if (!NO_GL) {
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!document.hidden) fail('context lost'); else document.addEventListener('visibilitychange', () => { if (!document.hidden) location.reload(); }, { once: true }); });
  renderer.debug.onShaderError = (gl, prog, vs, fs) => { const log = [vs, fs].map(s => (gl.getShaderInfoLog(s) || '').trim()).join(' ') || gl.getProgramInfoLog(prog) || ''; if (!gl.isContextLost()) fail('shader', log); };
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 420);
scene.add(camera);
const hemi = new THREE.HemisphereLight(0xa9b8d8, 0x8a6448, 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc488, 2.3); sun.castShadow = true;
sun.shadow.camera.left = -45; sun.shadow.camera.right = 45; sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -45;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 220; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);
const hd = NO_GL ? null : new FX(renderer, scene, camera), env = NO_GL ? null : new Env(renderer, scene);
const pLights = []; for (let i = 0; i < 8; i++) { const l = new THREE.PointLight(0xffd0a0, 0, 11, 1.6); l.visible = false; scene.add(l); pLights.push(l); }
// sky dome
const skyGeo = new THREE.SphereGeometry(380, 24, 12);
const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
const sky = new THREE.Mesh(skyGeo, skyMat); sky.renderOrder = -1; scene.add(sky);
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(12, 32), new THREE.MeshBasicMaterial({ color: 0xffe6b0, fog: false, transparent: true, opacity: 0.85 }));
scene.add(sunDisc);
function setSky(top, horizon, bottom) {
  const key = top + '|' + horizon + '|' + bottom; if (key === lastSkyKey) return; lastSkyKey = key;
  const c = [], p = skyGeo.attributes.position, ct = new THREE.Color(top), ch = new THREE.Color(horizon), cb = new THREE.Color(bottom), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 380;
    if (y > 0) tmp.copy(ch).lerp(ct, Math.pow(y, 0.55)); else tmp.copy(ch).lerp(cb, Math.min(1, -y * 3));
    c.push(tmp.r, tmp.g, tmp.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
}

// keeps phones at 60: when frames run long the picture is drawn a little smaller, and it goes back if that did not help
// (a phone in low-power mode is capped at 30 by the system, whatever we do)
const gov = { k: 1, t: 0, n: 0, before: 0, done: false };
function governor(ms) {
  if (gov.done || !TOUCH || mode !== 'game' || R.phase === 'load' || ms > 250) return;
  gov.t += ms; if (++gov.n < 120) return;
  const avg = gov.t / gov.n; gov.t = gov.n = 0;
  if (gov.before) { if (avg > gov.before * 0.93) { gov.k = Math.min(1, gov.k / 0.85); gov.done = true; setRes(); return; } gov.before = 0; }
  if (avg > 18.5 && gov.k > 0.65) { gov.before = avg; gov.k *= 0.85; setRes(); }
}
const Q = () => SAFE.lv >= 2 ? 'low' : settings.quality;
function setRes() {
  const q = Q(); renderer.setPixelRatio(Math.min(devicePixelRatio, q === 'high' ? 1.5 : q === 'mid' ? 1.1 : 0.8) * gov.k);
  renderer.setSize(innerWidth, innerHeight, false); if (hd) hd.resize(innerWidth, innerHeight);
}
function applyQuality() {
  const q = Q(); setDetail(q !== 'low');
  gov.k = 1; gov.t = gov.n = gov.before = 0; gov.done = false; setRes();
  renderer.shadowMap.enabled = q !== 'low';
  sun.castShadow = q !== 'low';
  const ms = q === 'high' ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  renderer.setSize(innerWidth, innerHeight, false);
  sun.shadow.radius = q === 'high' ? 3 : 2;
  if (env) { env.on = q !== 'low'; env.last = -1; env.first = true; } AO.uAoK.value = q === 'low' ? 0 : 1;
  if (hd) hd.setQuality(q, innerWidth, innerHeight);
  // force material recompile for shadow toggle
  scene.traverse(o => { if (o.material) { const ms2 = Array.isArray(o.material) ? o.material : [o.material]; ms2.forEach(m => m.needsUpdate = true); } });
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); if (hd) hd.resize(innerWidth, innerHeight); });

// ---------------- world ----------------
let world = null, worldKey = null;
let propObjs = [];      // {obj, id, col}
const targets = [];     // meshes for raycast (props, decoys)
function loadWorld(key) {
  if (world) { scene.remove(world.group); world.group.traverse(o => { if (o.geometry && o.userData.env) o.geometry.dispose(); }); }
  for (const p of propObjs) if (p.obj) scene.remove(p.obj);
  for (const m of instMeshes) scene.remove(m);
  propObjs = []; targets.length = 0; instMeshes.length = 0;
  world = buildMap(key); worldKey = key; if (!NO_GL) bakeAO(world);
  scene.add(world.group);
  const e = world.env;
  scene.fog = new THREE.Fog(e.fog[0], e.fog[1], e.fog[2]);
  scene.background = new THREE.Color(e.sky);
  setSky(0x6f86b4, e.fog[0], 0xb08060);
  hemi.color.set(e.hemiSky); hemi.groundColor.set(e.hemiGround); hemi.intensity = e.hemiInt;
  sun.color.set(e.sunCol); sun.intensity = e.sunInt;
  sunDir.set(...e.sunDir).normalize();
  sunDisc.position.copy(sunDir).multiplyScalar(360); sunDisc.lookAt(0, 0, 0);
  pLights.forEach((l, i) => { const p = world.lights[i]; l.visible = !!p && settings.quality !== 'low'; l.intensity = p ? 9 : 0; if (p) l.position.set(...p); });
  life.setMap(world, key);
  // props: one InstancedMesh per prop part keeps draw calls low
  const groups = {};
  for (const s of world.propSpots) if (PROPS[s.id]) (groups[s.id] = groups[s.id] || []).push(s);
  for (const id in groups) addInstanced(id, groups[id]);
  collectLamps();
  if (hd) {
    hd.setProps(propObjs);
    const glow = new Set(['lantern_balad', 'kerosene_lamp', 'led_lantern', 'floor_lamp', 'table_lamp']);
    hd.setLamps([...(world.lamps || []), ...(world.lights || []), ...world.propSpots.filter(p => glow.has(p.id)).map(p => [p.x, p.y + 0.6, p.z])]);
  }
}
// emissive materials (lanterns, lamps) glow brighter at night
const lampMats = new Set();
function collectLamps() {
  lampMats.clear();
  scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if (m.emissive && m.emissive.getHex() !== 0) { if (m.userData.baseEI === undefined) m.userData.baseEI = m.emissiveIntensity; lampMats.add(m); } });
}
const life = new Life(scene);
const skyBottom = 0xb08060;
function applyDay(ds) {
  scene.fog.color.setHex(ds.fog); scene.fog.near = ds.fn; scene.fog.far = ds.ff;
  scene.background.setHex(ds.fog);
  setSky(ds.top, ds.hor, ds.lamps > 0.5 ? 0x201820 : skyBottom);
  sun.color.setHex(ds.sun); sun.intensity = ds.si;
  const el = THREE.MathUtils.degToRad(ds.el), az = THREE.MathUtils.degToRad(ds.az);
  sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).normalize(); AO.uSunDir.value.copy(sunDir);
  hemi.color.setHex(ds.hs); hemi.groundColor.setHex(ds.hg); hemi.intensity = ds.hi * (env && env.active ? 0.3 : 2.1); if (env) env.update(ds);
  renderer.toneMappingExposure = ds.ex * (0.93 + 0.13 * Math.min(1, ds.lamps));
  sunDisc.material.color.setHex(ds.stars > 0.4 ? 0xe8eeff : 0xffe6b0); sunDisc.scale.setScalar(ds.stars > 0.4 ? 0.6 : 1);
  const ft = performance.now() / 1000, flame = 1 + 0.05 * Math.sin(ft * 9.1) + 0.04 * Math.sin(ft * 14.7 + 1.3), tv = 0.92 + 0.08 * Math.sin(ft * 2.3) * Math.sin(ft * 5.9);
  for (const m of lampMats) m.emissiveIntensity = m.userData.screen ? m.userData.baseEI * (0.75 + 0.35 * ds.lamps) * tv : m.userData.baseEI * (0.4 + 2.1 * ds.lamps) * flame;
  for (const l of pLights) if (l.visible) l.intensity = 3 + 9 * ds.lamps;
}
let lastSkyKey = '';
const instMeshes = [];
const ONE = new THREE.Vector3(1, 1, 1);
function addInstanced(id, spots) {
  const proto = makeProp(id); proto.updateMatrixWorld(true);
  const size = proto.userData.size;
  const recs = spots.map(s => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.ry, 0));
    const rec = { id, kind: 'prop', pos: new THREE.Vector3(s.x, s.y, s.z), q, size, col: null };
    if (size.y > 0.35 && Math.max(size.x, size.z) > 0.25) {
      const f = footprint(size, q);
      rec.col = world.addDynamic({ min: [s.x + f.cx - f.hw, s.y + f.y0, s.z + f.cz - f.hd], max: [s.x + f.cx + f.hw, s.y + f.y0 + f.h, s.z + f.cz + f.hd] });
    }
    propObjs.push(rec);
    return rec;
  });
  const m = new THREE.Matrix4();
  proto.traverse(o => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, o.material, recs.length);
    const local = o.matrixWorld.clone();
    recs.forEach((r, i) => { m.compose(r.pos, r.q, ONE).multiply(local); im.setMatrixAt(i, m); });
    im.castShadow = true; im.receiveShadow = true;
    im.userData.recs = recs; im.userData.kind = 'propInst';
    im.computeBoundingSphere(); im.computeBoundingBox();
    scene.add(im); instMeshes.push(im); targets.push(im);
  });
}
// what did a raycast hit? -> {kind:'prop'|'decoy'|'player', rec?, id?}
function resolveHit(h) {
  if (h.object.isInstancedMesh && h.object.userData.recs) return { kind: 'prop', rec: h.object.userData.recs[h.instanceId] };
  const root = h.object.userData.root; if (!root) return null;
  if (root.userData.kind === 'player') return { kind: 'player', id: root.userData.pid };
  if (root.userData.kind === 'decoy') return { kind: 'decoy', id: root.userData.did };
  if (root.userData.kind === 'prop') return { kind: 'prop', rec: propObjs.find(r => r.obj === root) };
  if (root.userData.kind === 'npc') return { kind: 'npc' };
  return null;
}
function recBox(rec, out) {
  const size = rec.size || rec.obj.userData.size, q = rec.q || rec.obj.quaternion, p = rec.pos || rec.obj.position;
  const f = footprint(size, q);
  return out.set(new THREE.Vector3(p.x + f.cx - f.hw, p.y + f.y0, p.z + f.cz - f.hd), new THREE.Vector3(p.x + f.cx + f.hw, p.y + f.y0 + f.h, p.z + f.cz + f.hd));
}
const sunDir = new THREE.Vector3(-0.7, 0.45, 0.3).normalize();
function footprint(size, q) {
  const box = new THREE.Box3(new THREE.Vector3(-size.x / 2, 0, -size.z / 2), new THREE.Vector3(size.x / 2, size.y, size.z / 2));
  const pts = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) pts.push(new THREE.Vector3(x, y, z).applyQuaternion(q));
  const b = new THREE.Box3().setFromPoints(pts);
  return { hw: (b.max.x - b.min.x) / 2, hd: (b.max.z - b.min.z) / 2, h: b.max.y - b.min.y, y0: b.min.y, cx: (b.max.x + b.min.x) / 2, cz: (b.max.z + b.min.z) / 2 };
}
function addWorldProp(id, x, y, z, ry, q = null, kind = 'prop', extra = {}) {
  if (!PROPS[id]) return null;
  const obj = makeProp(id);
  obj.position.set(x, y, z);
  if (q) obj.quaternion.copy(q); else obj.rotation.y = ry;
  obj.traverse(o => { o.userData.root = obj; });
  obj.userData.kind = kind; Object.assign(obj.userData, extra);
  scene.add(obj);
  const size = obj.userData.size;
  let col = null;
  if (size.y > 0.35 && Math.max(size.x, size.z) > 0.25) {
    const f = footprint(size, obj.quaternion);
    col = world.addDynamic({ min: [x + f.cx - f.hw, y + f.y0, z + f.cz - f.hd], max: [x + f.cx + f.hw, y + f.y0 + f.h, z + f.cz + f.hd] });
  }
  if (col && kind === 'decoy') col.soft = true;
  const rec = { obj, id, col, kind, pos: obj.position, q: obj.quaternion, size };
  propObjs.push(rec); targets.push(obj);
  return rec;
}
function removeProp(rec) {
  scene.remove(rec.obj);
  if (rec.col) world.removeDynamic(rec.col);
  propObjs.splice(propObjs.indexOf(rec), 1);
  const i = targets.indexOf(rec.obj); if (i >= 0) targets.splice(i, 1);
}

// ---------------- models ----------------
function boxMesh(w, h, d, tex, col, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(tex, col)); m.position.set(x, y, z); m.castShadow = true; return m; }
function makeHunterModel() {
  const g = hasHuman() ? makeRealHunter(makeGun) : makeHunterBody(makeGun);

  if (hd) { const b = hd.makeBlob(0.9, 0.9); b.position.y = 0.03; g.add(b); }
  return g;
}
function makeGun() {
  if (hasModel('ak')) { const g = new THREE.Group(), m = modelGroup('ak'); m.position.set(0, -0.06, 0.12); g.add(m); return g; }
  const g = new THREE.Group();
  for (const p of rifle()) { const m = new THREE.Mesh(p.geo, mat(p.tex, p.col, p.opts || {})); m.castShadow = true; g.add(m); }
  return g;
}
const viewGun = new THREE.Group(); viewGun.scale.setScalar(0.7); viewGun.position.set(0.13, -0.16, -0.34); viewGun.rotation.x = 0.04; viewGun.rotation.y = Math.PI; camera.add(viewGun); viewGun.visible = false;
function buildViewGun() { // first-person rifle + hands and sleeves holding it
  viewGun.clear(); viewGun.add(makeGun());
  const arm = (hx, hy, hz, ex, ey, ez) => {
    const a = new THREE.Vector3(hx, hy, hz), b = new THREE.Vector3(ex, ey, ez), len = a.distanceTo(b);
    const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, len, 3, 8), mat('fabric', 0x6b6a4a)); sl.position.copy(a).add(b).multiplyScalar(0.5);
    sl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); viewGun.add(sl);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8).scale(1, 0.8, 1.3), mat('fabric', 0x7a6a50)); gl.position.copy(a); viewGun.add(gl);
  };
  arm(0, -0.09, -0.01, 0.06, -0.32, -0.32);
  arm(0, -0.025, 0.36, -0.14, -0.3, 0.05);
  viewGun.traverse(o => { o.castShadow = false; o.receiveShadow = false; if (o.material && o.material.isMeshStandardMaterial) { o.material = cloneMat(o.material); o.material.emissive = o.material.color.clone().multiplyScalar(0.45); if (o.material.map) o.material.emissiveMap = o.material.map; } });
}
buildViewGun();
const flash = new THREE.PointLight(0x88e8ff, 0, 6); camera.add(flash); flash.position.set(0.24, -0.2, -0.9);

function nameSprite(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.font = '700 34px Tajawal, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(20,14,10,.55)'; const w = Math.min(250, x.measureText(text).width + 30);
  x.beginPath(); x.roundRect((256 - w) / 2, 8, w, 48, 16); x.fill();
  x.fillStyle = color; x.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(1.6, 0.4, 1); s.renderOrder = 999;
  return s;
}

// ---------------- effects ----------------
const fx = [];
function tracer(a, b) {
  const g = new THREE.BufferGeometry().setFromPoints([a, b]);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x9cf0ff, transparent: true, opacity: 0.9 }));
  scene.add(l); fx.push({ o: l, t: 0, life: 0.09, kind: 'fade' });
  const p = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true }));
  p.position.copy(b); scene.add(p); fx.push({ o: p, t: 0, life: 0.25, kind: 'puff' });
}
function poof(pos, n = 14, color = 0xf0e0c0) {
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color, transparent: true }));
    p.position.copy(pos).add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5));
    p.userData.v = new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 3 + 1, (Math.random() - 0.5) * 3);
    scene.add(p); fx.push({ o: p, t: 0, life: 0.7 + Math.random() * 0.3, kind: 'part' });
  }
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt; const k = f.t / f.life;
    if (f.kind === 'fade') f.o.material.opacity = 0.9 * (1 - k);
    if (f.kind === 'puff') { f.o.scale.setScalar(1 + k * 3); f.o.material.opacity = 1 - k; }
    if (f.kind === 'part') { f.o.userData.v.y -= 9 * dt; f.o.position.addScaledVector(f.o.userData.v, dt); f.o.material.opacity = 1 - k; f.o.rotation.x += dt * 5; }
    if (k >= 1) { scene.remove(f.o); f.o.geometry.dispose(); f.o.material.dispose(); fx.splice(i, 1); }
  }
}

// ---------------- UI helpers ----------------
const screens = ['menu', 'room', 'practice', 'help', 'settings', 'pause', 'endscreen', 'install'];
let backTo = 'menu';
function show(id) { for (const s of screens) $(s).classList.toggle('show', s === id); }
let toastT = 0;
function toast(t, ms = 2200) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), ms); }
let cmT = 0;
function centerMsg(t, ms = 1800) { const el = $('centerMsg'); el.textContent = t; el.classList.add('on'); clearTimeout(cmT); cmT = setTimeout(() => el.classList.remove('on'), ms); }
function killfeed(html) { const d = document.createElement('div'); d.innerHTML = html; $('killfeed').prepend(d); setTimeout(() => d.remove(), 6200); while ($('killfeed').children.length > 5) $('killfeed').lastChild.remove(); }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmt(t) { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
document.querySelectorAll('.ver').forEach(e => e.textContent = VERSION);

// ---------------- app state ----------------
let mode = 'menu';            // menu | room | game
let net = null;
let lobby = { players: [], map: 'balad', hide: 30, round: 240, inRound: false, host: null };
let H = null;                 // host-only authoritative state
const R = { phase: 'lobby', tl: 0, roster: {}, remotes: new Map(), decoys: new Map(), practice: false, hp: {}, alive: {}, maxHp: {}, xl: {} };
const me = {
  id: null, team: 'hider', alive: true, hp: 100, maxHp: 100,
  body: { pos: new THREE.Vector3(), vel: new THREE.Vector3(), hw: 0.3, hd: 0.3, h: 1.8, grounded: false },
  yaw: 0, pitch: 0, prop: 'box_m', propYaw: 0, locked: false, tiltX: 0, tiltZ: 0, decoys: DECOYS, tauntAt: -99, fireAt: 0,
  mesh: null, camY: 0, specPos: new THREE.Vector3(),
};
const keys = {};
let locked = false, wantPause = false;

// ---------------- menu wiring ----------------
$('nameIn').value = settings.name || '';
if (qs.get('room')) $('codeIn').value = qs.get('room').toUpperCase();
function myName() { const n = $('nameIn').value.trim() || 'لاعب'; settings.name = n; saveSettings(); return n.slice(0, 14); }
$('btnCreate').onclick = async () => {
  A.initAudio(); goFull();
  if (!ONLINE_OK) { $('menuMsg').textContent = NO_ONLINE_MSG; return; }
  const name = myName();
  $('menuMsg').textContent = 'نسوّي الغرفة…';
  const code = Net.makeCode();
  net = new Net(NET_KIND);
  try { await net.host(code); } catch (e) { $('menuMsg').textContent = 'ما قدرنا نسوي الغرفة، تأكد من الإنترنت وجرب مرة ثانية'; net = null; return; }
  setupHost(name, false);
  enterRoom();
};
$('btnJoin').onclick = async () => {
  A.initAudio(); goFull();
  if (!ONLINE_OK) { $('menuMsg').textContent = NO_ONLINE_MSG; return; }
  const code = $('codeIn').value.trim().toUpperCase();
  if (code.length !== 4) { $('menuMsg').textContent = 'اكتب كود الغرفة (4 حروف)'; return; }
  const name = myName();
  $('menuMsg').textContent = 'ندخل الغرفة…';
  net = new Net(NET_KIND);
  wireClient();
  try { await net.join(code); } catch (e) { $('menuMsg').textContent = e.message === 'notfound' ? 'ما لقينا غرفة بهذا الكود' : 'صار خطأ في الاتصال، جرب مرة ثانية'; net.close(); net = null; return; }
  me.id = net.id;
  document.body.classList.add('guest');
  net.sendToHost({ t: 'hello', name });
  enterRoom();
};
$('codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnJoin').click(); });
$('btnPractice').onclick = () => { A.initAudio(); goFull(); renderMapCards($('pMapCards'), true); show('practice'); };
$('pBack').onclick = () => show('menu');
let practiceMap = 'balad';
$('pHider').onclick = () => startPractice('hider');
$('pHunter').onclick = () => startPractice('hunter');
$('btnHelp').onclick = () => { backTo = 'menu'; show('help'); };
$('btnSettings').onclick = () => { backTo = 'menu'; openSettings(); };
document.querySelectorAll('.back').forEach(b => b.onclick = () => show(backTo));
function openSettings() {
  $('setSens').value = settings.sens; $('setSensV').textContent = (+settings.sens).toFixed(1);
  $('setVol').value = settings.vol; $('setVolV').textContent = Math.round(settings.vol * 100);
  $('setQ').value = settings.quality; $('setFps').checked = settings.fps;
  $('setMus').value = settings.music; $('setMusV').textContent = Math.round(settings.music * 100);
  show('settings');
}
$('setSens').oninput = e => { settings.sens = +e.target.value; $('setSensV').textContent = settings.sens.toFixed(1); saveSettings(); };
$('setVol').oninput = e => { settings.vol = +e.target.value; $('setVolV').textContent = Math.round(settings.vol * 100); A.setVolume(settings.vol); saveSettings(); };
$('setMus').oninput = e => { settings.music = +e.target.value; $('setMusV').textContent = Math.round(settings.music * 100); A.setMusicVolume(settings.music); saveSettings(); };
$('addBotHunter').onclick = () => H && addBot('hunter');
$('addBotHider').onclick = () => H && addBot('hider');
$('players').addEventListener('click', e => { const k = e.target.closest('.kick'); if (k && H) { H.players.delete(k.dataset.id); hostLobby(); } });
document.addEventListener('pointerdown', e => { if (e.target.closest('.btn,.tbtn,.mapc,select')) { A.initAudio(); A.play('click'); } }, true);
$('setQ').onchange = e => { settings.quality = e.target.value; saveSettings(); applyQuality(); if (world) pLights.forEach((l, i) => l.visible = !!world.lights[i] && settings.quality !== 'low'); };
$('setFps').onchange = e => { settings.fps = e.target.checked; saveSettings(); $('fps').classList.toggle('hidden', !settings.fps); };

// room
$('btnCopy').onclick = async () => {
  const url = location.origin + location.pathname + '?room=' + net.code + (NET_KIND === 'local' ? '&net=local' : NET_KIND === 'mqtt' ? '&net=mqtt' : '');
  try { await navigator.clipboard.writeText(url); toast('تم نسخ رابط الغرفة، أرسله لأصحابك'); } catch (e) { toast(url, 5000); }
};
$('btnLeave').onclick = () => leaveToMenu();
$('pickHider').onclick = () => net && net.sendToHost({ t: 'team', team: 'hider' });
$('pickHunter').onclick = () => net && net.sendToHost({ t: 'team', team: 'hunter' });
$('optHide').onchange = e => { if (H) { H.hide = +e.target.value; hostUnready(); hostLobby(); } };
$('optRound').onchange = e => { if (H) { H.round = +e.target.value; hostUnready(); hostLobby(); } };
$('btnReady').onclick = () => {
  const mine = lobby.players.find(p => p.id === me.id); if (!net || !mine || lobby.inRound) return;
  A.initAudio(); goFull(); net.sendToHost({ t: 'ready', v: !mine.ready });
};

const MAP_BG = { balad: 'linear-gradient(160deg,#c9a274,#7a4a2a 60%,#3e2614)', camp: 'linear-gradient(160deg,#f0b880,#b07040 55%,#5a3420)', majlis: 'linear-gradient(160deg,#d8b090,#7a3a2a 60%,#2a1f3a)' };
function renderMapCards(el, practice) {
  el.innerHTML = '';
  for (const k of Object.keys(MAPS)) {
    const d = document.createElement('div');
    const sel = practice ? practiceMap === k : lobby.map === k;
    d.className = 'mapc' + (sel ? ' on' : '') + (!practice && !H ? ' locked' : '');
    d.innerHTML = `<img src="img/map_${k}.jpg" alt="" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'ph',style:'background:${MAP_BG[k]}'}))"><div class="t">${MAPS[k].ar}</div><div class="e">${MAPS[k].en}</div><div class="n">${MAP_PROPS[k].length} غرض للتخفي</div>`;
    d.onclick = () => {
      if (practice) { practiceMap = k; renderMapCards(el, true); }
      else if (H && H.map !== k) { H.map = k; hostUnready(); hostLobby(); }
    };
    el.appendChild(d);
  }
}
function enterRoom() { mode = 'room'; checkBars(); $('roomCode').textContent = net.code; show('room'); renderLobby(); }
function renderLobby() {
  document.body.classList.toggle('guest', !H);
  const ul = $('players'); ul.innerHTML = '';
  for (const p of lobby.players) {
    const li = document.createElement('li');
    li.innerHTML = `${p.id === lobby.host ? '<span class="crown">★</span>' : ''}<span class="nm">${esc(p.name)}${p.id === me.id ? ' <span class="you">(أنت)</span>' : ''}</span>${p.id === lobby.host ? '<span class="pill admin">المشرف</span>' : ''}${p.bot ? '<span class="pill bot">بوت</span>' : `<span class="pill rdy${p.ready ? ' on' : ''}">${lobby.inRound ? 'يلعب' : p.ready ? 'جاهز' : 'مو جاهز'}</span>`}<span class="pill ${p.team}">${TEAM_AR[p.team]}</span>${p.bot && H ? `<button class="kick" data-id="${esc(p.id)}" aria-label="شيل البوت">✕</button>` : ''}`;
    ul.appendChild(li);
  }
  $('pCount').textContent = `(${lobby.players.length}/6)`;
  const mine = lobby.players.find(p => p.id === me.id);
  $('pickHider').classList.toggle('on', mine && mine.team === 'hider');
  $('pickHunter').classList.toggle('on', mine && mine.team === 'hunter');
  renderMapCards($('mapCards'), false);
  $('optHide').value = lobby.hide; $('optRound').value = lobby.round;
  $('optHide').disabled = $('optRound').disabled = !H;
  $('mapLbl').textContent = H ? 'الخريطة (أنت تختار)' : 'الخريطة (يختارها المشرف)';
  $('optLbl').textContent = H ? 'إعدادات الجولة (أنت تحددها)' : 'إعدادات الجولة (يحددها المشرف)';
  const people = lobby.players.filter(p => !p.bot), waiting = people.filter(p => !p.ready);
  const nh = lobby.players.filter(p => p.team === 'hider').length, nk = lobby.players.length - nh;
  const rb = $('btnReady'); rb.disabled = !!lobby.inRound; rb.classList.toggle('is-ready', !!(mine && mine.ready));
  rb.textContent = mine && mine.ready ? 'أنت جاهز (اضغط للإلغاء)' : 'جاهز';
  $('roomMsg').textContent = lobby.inRound ? 'فيه جولة شغّالة الحين، بتدخل الجولة الجاية'
    : !(nh >= 1 && nk >= 1) ? 'لازم يكون فيه متخفّي واحد وصياد واحد على الأقل'
    : waiting.length ? `جاهزين ${people.length - waiting.length} من ${people.length} · ننتظر: ${waiting.map(p => p.name).join('، ')}` : 'الكل جاهز';
}
let countN = 0;
function showCount(n) {
  if (n > 0 && n !== countN) A.play('beep');
  countN = n; $('countdown').classList.toggle('hidden', !(n > 0)); $('countN').textContent = n;
}

// ---------------- HOST ----------------
function setupHost(name, practice) {
  H = { players: new Map(), map: practice ? practiceMap : 'balad', hide: 30, round: 240, phase: 'lobby', tl: 0, hp: {}, maxHp: {}, alive: {}, states: {}, decoyN: {}, decoySeq: 0, tauntAt: {}, practice, snapT: 0, endT: 0 };
  me.id = net.id; document.body.classList.remove('guest');
  H.players.set(me.id, { id: me.id, name, team: 'hider', score: 0 });
  net.onHostMsg = hostOnMsg;
  net.onMsg = clientOnMsg;
  net.onJoin = () => {};
  net.onLeave = id => {
    const p = H.players.get(id); if (!p) return;
    H.players.delete(id);
    if (H.phase !== 'lobby' && H.alive[id]) { H.alive[id] = false; net.broadcast({ t: 'left', id, name: p.name }); hostCheckEnd(); }
    if (H.phase === 'load') hostLoaded();
    hostLobby();
  };
  hostLobby();
}
function hostLobby() {
  const players = [...H.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, score: p.score, bot: !!p.bot, ready: !!p.ready }));
  hostCheckReady();
  net.broadcast({ t: 'lobby', players, map: H.map, hide: H.hide, round: H.round, inRound: H.phase !== 'lobby', host: me.id });
}
// the round starts by itself once every real player has pressed ready
function hostCheckReady() {
  if (H.practice || H.phase !== 'lobby') return;
  const ps = [...H.players.values()];
  const ok = ps.every(p => p.bot || p.ready) && ps.some(p => p.team === 'hider') && ps.some(p => p.team === 'hunter');
  if (ok && !(H.count > 0)) { H.count = COUNTDOWN; H.countShown = COUNTDOWN; net.broadcast({ t: 'count', n: COUNTDOWN }); }
  else if (!ok && H.count > 0) { H.count = 0; net.broadcast({ t: 'count', n: 0 }); }
}
function hostUnready() { for (const p of H.players.values()) p.ready = false; }
// everyone builds the map at a different speed; the clock starts only when all of them are in
function hostLoaded(force) {
  if (H.phase !== 'load') return;
  const ids = Object.keys(H.roster).filter(id => H.players.has(id) && !H.players.get(id).bot);
  const n = ids.filter(id => H.loaded.has(id)).length;
  if (n < ids.length && !force) { net.broadcast({ t: 'loading', n, of: ids.length }); return; }
  H.phase = 'hide'; H.tl = H.hide; hostUnready();
  net.broadcast({ t: 'phase', phase: 'hide', tl: H.tl });
}
function hostStill(dt) {
  H.stillClock = (H.stillClock || 0) + dt; H.xl = {};
  for (const [id, p] of H.players) {
    const st = H.states[id]; if (p.team !== 'hider' || !H.alive[id] || !st || !st.p) continue;
    let s = H.still[id]; const now = H.stillClock;
    if (!s) s = H.still[id] = { x: st.p[0], z: st.p[2], y: st.p[1], at: now, pr: st.pr, prAt: now };
    if (Math.hypot(st.p[0] - s.x, st.p[1] - s.y, st.p[2] - s.z) > STILL_DIST) { s.x = st.p[0]; s.y = st.p[1]; s.z = st.p[2]; s.at = now; }
    if (st.pr !== s.pr) { s.pr = st.pr; s.prAt = now; }
    const a = now - s.at - STILL_T, b = now - s.prAt - SHAPE_T, over = Math.max(a, b);
    if (over < -STILL_WARN) continue;
    const lvl = over < 0 ? 0 : over < GLOW_AFTER ? 1 : over < REVEAL_AFTER ? 2 : 3;
    H.xl[id] = [lvl, Math.ceil(Math.max(0, -over)), (a >= -STILL_WARN ? 1 : 0) + (b >= -STILL_WARN ? 2 : 0)];
  }
}
function maxHpFor(prop) { const s = propSize(prop); return Math.round(Math.min(200, Math.max(50, 50 + s.x * s.y * s.z * 60))); }
function hostStart() {
  const roster = {}; const idx = { hider: 0, hunter: 0 };
  for (const p of H.players.values()) { roster[p.id] = { team: p.team, name: p.name, spawn: idx[p.team]++ }; }
  H.phase = 'load'; H.tl = H.hide; H.loadT = LOAD_MAX; H.loaded = new Set(); H.count = 0; H.still = {}; H.stillClock = 0; H.xl = {}; H.roster = roster; H.botState = {}; H.botInterest = null; H.lastMove = {}; H.decoys = {};
  H.hp = {}; H.alive = {}; H.maxHp = {}; H.states = {}; H.decoyN = {}; H.tauntAt = {};
  for (const id in roster) {
    const mh = roster[id].team === 'hunter' ? HUNTER_HP : maxHpFor(DEFAULT_PROP[H.map]);
    H.hp[id] = mh; H.maxHp[id] = mh; H.alive[id] = true; H.decoyN[id] = 0;
  }
  net.broadcast({ t: 'start', map: H.map, roster, phase: H.phase, tl: H.tl, hide: H.hide, round: H.round, practice: H.practice });
  hostLobby();
}
function hostOnMsg(m, from) {
  const p = H.players.get(from);
  switch (m.t) {
    case 'hello': {
      if (H.players.size >= 6 && !p) { net.sendTo(from, { t: 'full' }); return; }
      const nh = [...H.players.values()].filter(x => x.team === 'hider').length;
      H.players.set(from, { id: from, name: String(m.name || 'لاعب').slice(0, 14), team: nh <= H.players.size - nh ? 'hider' : 'hunter', score: 0 });
      hostLobby(); break;
    }
    case 'team': if (p && (m.team === 'hider' || m.team === 'hunter')) { p.team = m.team; p.ready = false; hostLobby(); } break;
    case 'ready': if (p && H.phase === 'lobby') { p.ready = !!m.v; hostLobby(); } break;
    case 'loaded': if (H.phase === 'load') { H.loaded.add(from); hostLoaded(); } break;
    case 'st': {
      if (H.phase === 'lobby' || !(from in H.alive)) return;
      const prev = H.states[from];
      if (prev && prev.pr !== m.pr && PROPS[m.pr] && H.alive[from]) {
        const nm = maxHpFor(m.pr), om = H.maxHp[from] || nm;
        H.hp[from] = Math.max(1, Math.round(H.hp[from] / om * nm)); H.maxHp[from] = nm;
      }
      H.states[from] = m; if (m.mv) { H.lastMove = H.lastMove || {}; H.lastMove[from] = performance.now() / 1000; } break;
    }
    case 'shot': hostShot(from, m.o, m.pt, m.hit); break;
    case 'decoy': {
      if (!H.alive[from] || H.phase === 'end' || H.phase === 'lobby' || H.decoyN[from] >= DECOYS || !PROPS[m.pr]) return;
      H.decoyN[from]++;
      const did = 'd' + (++H.decoySeq);
      H.decoys = H.decoys || {}; H.decoys[did] = from;
      net.broadcast({ t: 'decoy', did, owner: from, pr: m.pr, p: m.p, q: m.q, left: DECOYS - H.decoyN[from] });
      break;
    }
    case 'taunt': hostTaunt(from, m.p, m.k); break;
  }
}
function hostShot(from, o, pt, h) {
  if (H.phase !== 'seek' || !H.alive[from]) return;
  net.broadcast({ t: 'fx', id: from, o, pt, mt: h && h.mt });
  if (h && h.kind === 'player' && H.alive[h.id]) {
    H.hp[h.id] -= DMG;
    if (H.hp[h.id] <= 0) { H.hp[h.id] = 0; H.alive[h.id] = false; addScore(from, 100); net.broadcast({ t: 'kill', killer: from, victim: h.id }); hostCheckEnd(); }
  } else if (h && (h.kind === 'prop' || h.kind === 'decoy')) {
    if (h.kind === 'decoy' && H.decoys && H.decoys[h.id]) { delete H.decoys[h.id]; net.broadcast({ t: 'decoyGone', did: h.id }); }
    H.hp[from] -= PENALTY;
    if (H.hp[from] <= 0) { H.hp[from] = 0; H.alive[from] = false; net.broadcast({ t: 'kill', killer: null, victim: from }); hostCheckEnd(); }
  }
}
function hostTaunt(from, p, k) {
  const now = performance.now() / 1000;
  if (!H.alive[from] || (H.tauntAt[from] && now - H.tauntAt[from] < TAUNT_CD - 0.5)) return;
  H.tauntAt[from] = now; if (H.phase === 'seek') addScore(from, 10);
  if (k === undefined) k = Math.floor(Math.random() * A.TAUNT_COUNT);
  const pl = H.players.get(from); if (pl && !pl.bot) H.botInterest = { p, until: now + 12 };
  net.broadcast({ t: 'taunt', id: from, p, k });
}
function addBot(team) {
  if (H.players.size >= 6) { toast('الغرفة مليانة (6)'); return; }
  H.botSeq = (H.botSeq || 0) + 1;
  const id = 'bot' + H.botSeq;
  H.players.set(id, { id, name: botName(H.botSeq - 1), team, score: 0, bot: true });
  hostLobby();
}
function addScore(id, n) { const p = H.players.get(id); if (p) p.score += n; }
function hostCheckEnd() {
  if (H.phase !== 'seek') return;
  const ids = Object.keys(H.alive).filter(id => H.players.has(id));
  const team = id => H.players.get(id).team;
  const hidersAlive = ids.filter(id => team(id) === 'hider' && H.alive[id]).length;
  const huntersAlive = ids.filter(id => team(id) === 'hunter' && H.alive[id]).length;
  if (hidersAlive === 0) hostEnd('hunter');
  else if (huntersAlive === 0) hostEnd('hider');
}
function hostEnd(winner) {
  H.phase = 'end'; H.endT = 8;
  for (const [id, p] of H.players) {
    if (winner === 'hider' && p.team === 'hider' && H.alive[id]) p.score += 150;
    if (winner === 'hunter' && p.team === 'hunter' && H.alive[id]) p.score += 50;
  }
  const scores = [...H.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, score: p.score, alive: !!H.alive[p.id] }));
  net.broadcast({ t: 'end', winner, scores });
}
function hostTick(dt) {
  if (!H) return;
  if (H.phase === 'lobby') {
    if (H.count > 0) {
      H.count -= dt; const n = Math.ceil(H.count);
      if (H.count <= 0) { net.broadcast({ t: 'count', n: 0 }); hostStart(); }
      else if (n !== H.countShown) { H.countShown = n; net.broadcast({ t: 'count', n }); }
    }
    return;
  }
  if (H.phase === 'load') { H.loadT -= dt; if (H.loadT <= 0) hostLoaded(true); return; }
  if (H.phase === 'end') { H.endT -= dt; if (H.endT <= 0) { H.phase = 'lobby'; net.broadcast({ t: 'toLobby' }); hostLobby(); } return; }
  if (world && worldKey === H.map) tickBots(dt, { H, world, propObjs, footprint, bodyFor, propSize, maxHpFor, defaultProp: DEFAULT_PROP[H.map], now: performance.now() / 1000, hitSound: id => HITS[propTex(id)] || 'hWood', shot: hostShot, taunt: (id, p) => hostTaunt(id, p) });
  H.tl -= dt;
  if (H.tl <= 0) {
    if (H.phase === 'hide') { H.phase = 'seek'; H.tl = H.round; net.broadcast({ t: 'phase', phase: 'seek' }); hostCheckEnd(); }
    else if (H.phase === 'seek') hostEnd('hider');
  }
  if (H.phase === 'seek') hostStill(dt);
  H.snapT -= dt;
  if (H.snapT <= 0) {
    H.snapT = NET_KIND === 'mqtt' ? 1 / 10 : 1 / 15;
    const s = {};
    for (const id in H.states) { const st = H.states[id]; s[id] = [st.p, st.y, st.pi, st.pr, st.q, st.mv]; }
    net.broadcast({ t: 'snap', s, hp: H.hp, mh: H.maxHp, al: H.alive, ph: H.phase, tl: H.tl, xl: H.xl });
  }
}

// ---------------- CLIENT ----------------
function wireClient() {
  net.onMsg = clientOnMsg;
  net.onLeave = () => { toast('صاحب الغرفة طلع، انتهت الغرفة', 4000); leaveToMenu(); };
}
function clientOnMsg(m) {
  switch (m.t) {
    case 'lobby': lobby = m; if (mode === 'room') renderLobby(); break;
    case 'full': toast('الغرفة مليانة (6 لاعبين)', 4000); leaveToMenu(); break;
    case 'start': startRound(m); break;
    case 'snap': onSnap(m); break;
    case 'count': if (mode === 'room') showCount(m.n); break;
    case 'loading': if (mode === 'game') $('loadingTxt').textContent = `ننتظر الباقين يدخلون (${m.n} من ${m.of})`; break;
    case 'phase': R.phase = m.phase; if (m.phase === 'hide') roundGo(m); if (m.phase === 'seek') { A.play('go'); centerMsg(me.team === 'hunter' ? 'يلا… صيد!' : 'الصيادين فتحوا عيونهم!'); } break;
    case 'fx': if (m.id !== me.id && mode === 'game') { const a = new THREE.Vector3(...m.o), b = new THREE.Vector3(...m.pt); tracer(a, b); A.play('shot', spatial(a, 0.8)); if (HIT_SET.has(m.mt)) impact(m.mt, b, 0.9); } break;
    case 'kill': onKill(m); break;
    case 'decoy': onDecoy(m); break;
    case 'decoyGone': { const d = R.decoys.get(m.did); if (d) { poof(d.obj.position.clone().add(new THREE.Vector3(0, 0.3, 0))); removeProp(d); R.decoys.delete(m.did); } break; }
    case 'taunt': if (mode === 'game') { const p = new THREE.Vector3(...m.p); A.play('taunt', { k: m.k, ...spatial(p, 1.1) }); if (m.id !== me.id) tauntFlash(p); } break;
    case 'end': onEnd(m); break;
    case 'toLobby': backToRoom(); break;
    case 'left': killfeed(`<b>${esc(m.name)}</b> طلع من اللعبة`); break;
  }
}
// flash on the screen edge in the direction a taunt came from (behind = bottom, right = right…)
function tauntFlash(p) {
  const f = new THREE.Vector3(-Math.sin(me.yaw), 0, -Math.cos(me.yaw)), r = new THREE.Vector3(Math.cos(me.yaw), 0, -Math.sin(me.yaw));
  const d = p.clone().sub(camera.position); d.y = 0;
  const ang = Math.atan2(d.dot(r), d.dot(f));
  const el = document.createElement('div'); el.className = 'tdir';
  el.style.transform = `rotate(${ang}rad)`;
  el.style.setProperty('--o', Math.max(0.45, 1 - d.length() / 60));
  el.innerHTML = '<i></i><b></b>';
  $('tauntDirs').appendChild(el); setTimeout(() => el.remove(), 1900);
}
// a sound at a point in the world: direction, distance and whether a wall muffles it
function spatial(p, base = 1) {
  const dir = p.clone().sub(camera.position), d = dir.length(); dir.normalize();
  const wall = !!world && d > 1.5 && rayWorld(world, camera.position, dir, d) < d - 0.7;
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  return { pos: [p.x, p.y, p.z], wall, gain: base, pan: right.dot(dir) * 0.8 };
}
// synthesized cues have no 3D position, so they get a plain distance fade
function flat(p, base) { const s = spatial(p, base); return { gain: base / (1 + camera.position.distanceTo(p) / 12), pan: s.pan }; }

// ---------- footsteps and impacts ----------
const HIT_SET = new Set(['hWood', 'hMetal', 'hSoft', 'hGlass', 'hStone']);
const FLOOR = { wood: 'wood', door: 'wood', lattice: 'wood', carpet: 'carpet', sadu: 'carpet', tent: 'carpet', fabric: 'carpet', burlap: 'carpet', sand: 'sand', dune: 'sand', dirt: 'sand', gravel: 'sand', earth: 'sand', mudflat: 'sand', hay: 'sand' };
const HITS = { metal: 'hMetal', chrome: 'hMetal', gunmetal: 'hMetal', brass: 'hMetal', paint: 'hMetal', wood: 'hWood', door: 'hWood', lattice: 'hWood', trunk: 'hWood', bark: 'hWood', books: 'hWood', paper: 'hSoft', fabric: 'hSoft', burlap: 'hSoft', carpet: 'hSoft', sadu: 'hSoft', hay: 'hSoft', tent: 'hSoft', rubber: 'hSoft', plastic: 'hWood', polymer: 'hWood', glass: 'hGlass', screen: 'hGlass', clay: 'hGlass', marble: 'hStone', rock: 'hStone', concrete: 'hStone' };
const surface = (x, y, z) => FLOOR[world.floorAt(x, y, z)] || 'stone';
const lastP = new THREE.Vector3(), stepP = new THREE.Vector3(); let myStep = 0;
function stepSound(x, y, z, gain, mine) {
  const n = surface(x, y, z), rate = 0.93 + Math.random() * 0.14;
  if (mine) A.sample(n, { gain, rate }); else { const o = spatial(stepP.set(x, y + 0.1, z), gain); A.sample(n, { pos: o.pos, wall: o.wall, gain, rate }); }
}
// one step per stride, driven by the distance really covered; everyone who moves can be heard
function walkSounds(dt) {
  const b = me.body;
  if (me.alive && b.grounded) {
    const v = Math.hypot(b.vel.x, b.vel.z);
    if (v > 0.8) { myStep += v * dt; if (myStep > (v > 6 ? 2.5 : 1.9)) { myStep = 0; stepSound(b.pos.x, b.pos.y, b.pos.z, me.team === 'hunter' ? 0.3 : 0.2, true); } } else myStep = 1.2;
  }
  for (const r of R.remotes.values()) {
    if (!r.alive || !r.buf.length) continue; const p = r.group.position;
    if (!r.sp) { r.sp = p.clone(); r.sd = 0; continue; }
    const dx = p.x - r.sp.x, dz = p.z - r.sp.z, dy = Math.abs(p.y - r.sp.y), d = Math.hypot(dx, dz); r.sp.copy(p);
    if (d > 2) continue; // placed there by the game, not walked
    if (d < 0.004) { r.sd = Math.max(r.sd, 1.2); continue; }
    r.sd += d; const v = d / Math.max(dt, 0.001);
    if (r.sd > (v > 6 ? 2.5 : 1.9) && v > 0.8 && dy < d) { r.sd = 0; if (p.distanceTo(camera.position) < 34) stepSound(p.x, p.y, p.z, r.team === 'hunter' ? 1.0 : 0.75); }
  }
  // townspeople close by, softer than any player
  for (const n of life.npcs) if (!n.stand && n.m.position.distanceToSquared(camera.position) < 100) { const s = Math.floor(R.clock * 5.2 * n.sp / Math.PI); if (n.st !== s) { if (n.st !== undefined) stepSound(n.m.position.x, n.m.position.y, n.m.position.z, 0.22); n.st = s; } }
}
function impact(mt, p, gain, near) { const o = p ? spatial(p, gain) : { gain }; A.sample(mt, { pos: o.pos, wall: o.wall, gain, ref: near ? 6 : 4, rate: 0.95 + Math.random() * 0.1 }); }

// ---------------- round lifecycle ----------------
function startRound(m) {
  showCount(0); $('loadingTxt').textContent = 'نجهّز الخريطة…';
  $('loading').classList.remove('hidden');
  setTimeout(() => {
    R.roster = m.roster; R.phase = m.phase; R.tl = m.tl; R.practice = !!m.practice; R.hideT = m.hide; R.roundT = m.round; R.clock = 0; R.hp = {}; R.alive = {}; R.maxHp = {}; R.xl = {};
    clearRemotes(); R.decoys.clear();
    loadWorld(m.map);
    const r = m.roster[me.id];
    me.team = r ? r.team : 'hider';
    me.alive = !!r; me.decoys = DECOYS; me.tauntAt = -99; me.locked = false; me.tiltX = me.tiltZ = 0; me.propYaw = 0;
    const sp = world.spawns[me.team][(r ? r.spawn : 0) % world.spawns[me.team].length];
    me.body.pos.set(sp.x, sp.y + 0.05, sp.z); me.body.vel.set(0, 0, 0); me.yaw = sp.ry; me.pitch = 0; me.camY = sp.y + 1.6;
    me.hp = me.maxHp = me.team === 'hunter' ? HUNTER_HP : maxHpFor(DEFAULT_PROP[m.map]);
    if (me.mesh) { scene.remove(me.mesh); me.mesh = null; }
    if (me.team === 'hider') setProp(DEFAULT_PROP[m.map], true); else { me.body.hw = me.body.hd = 0.3; me.body.h = 1.8; }
    me.body.pushable = me.team === 'hunter';
    if (!me.alive) { me.specPos.set(sp.x, sp.y + 6, sp.z); }
    for (const id in m.roster) if (id !== me.id) makeRemote(id, m.roster[id]);
    mode = 'game';
    show(null); $('hud').classList.remove('hidden');
    $('propBox').classList.toggle('hidden', me.team !== 'hider');
    viewGun.visible = me.team === 'hunter';
    const n = net; // report in after the first frames are drawn, so slow phones are really ready
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => { if (net === n && n && mode === 'game') n.sendToHost({ t: 'loaded' }); }, 0)));
  }, 30);
}
function roundGo(m) { // everybody is in: same moment, same clock
  if (mode !== 'game') return;
  R.tl = m.tl; $('loading').classList.add('hidden');
  if (me.team === 'hunter') A.play('beep'); else A.play('go');
  centerMsg(me.team === 'hider' ? (TOUCH ? 'اختبي! وجّه على غرض واضغط «تحوّل»' : 'اختبي! تحوّل لأي غرض بزر E') : 'استنى… المتخفّين يختبون', 2600);
  requestLock();
}
function clearRemotes() { for (const r of R.remotes.values()) { scene.remove(r.group); if (r.beam) r.beam.geometry.dispose(); } R.remotes.clear(); }
function makeRemote(id, info) {
  const group = new THREE.Group(); scene.add(group);
  const r = { id, team: info.team, name: info.name, group, model: null, prop: null, buf: [], alive: true, tag: null };
  if (info.team === 'hunter') { r.model = makeHunterModel(); group.add(r.model); }
  const mates = info.team === me.team;
  if (mates) { r.tag = nameSprite(info.name, info.team === 'hider' ? '#8fd0ff' : '#ffa080'); group.add(r.tag); r.tag.position.y = 2.3; }
  R.remotes.set(id, r);
}
function setRemoteProp(r, prop) {
  if (r.prop === prop) return;
  if (r.model) r.group.remove(r.model);
  r.model = makeProp(prop); r.model.traverse(o => { o.userData.root = r.model; }); r.model.userData.kind = 'player'; r.model.userData.pid = r.id;
  r.group.add(r.model); r.prop = prop;
  if (hd) { if (!r.blob) { r.blob = hd.makeBlob(1, 1); r.group.add(r.blob); } const sz = propSize(prop); r.blob.scale.set(FX.blobSize(sz.x), 1, FX.blobSize(sz.z)); r.blob.position.y = 0.03; }
  if (r.tag) r.tag.position.y = propSize(prop).y + 0.6;
}
function onSnap(m) {
  if (mode !== 'game') return;
  R.phase = m.ph; R.tl = m.tl; R.hp = m.hp; R.alive = m.al; R.maxHp = m.mh; R.xl = m.xl || {};
  const now = performance.now();
  for (const id in m.s) {
    if (id === me.id) continue;
    const r = R.remotes.get(id); if (!r) continue;
    const [p, y, pi, pr, q, mv] = m.s[id];
    r.buf.push({ t: now, p, y, q, mv }); if (r.buf.length > 20) r.buf.shift();
    if (r.team === 'hider' && pr) setRemoteProp(r, pr);
  }
  if (me.alive && m.hp[me.id] !== undefined) {
    if (m.hp[me.id] < me.hp) { A.play('hurt'); flashHurt(); }
    me.hp = m.hp[me.id]; me.maxHp = m.mh[me.id] || me.maxHp;
  }
}
let hurtT = 0; function flashHurt() { hurtT = 0.25; }
function onKill(m) {
  const vic = m.victim === me.id ? 'أنت' : (R.roster[m.victim] || {}).name || '؟';
  if (m.killer) killfeed(`<b style="color:var(--hunter)">${esc((R.roster[m.killer] || {}).name || '؟')}</b> صاد <b style="color:var(--hider)">${esc(vic)}</b>`);
  else killfeed(`<b style="color:var(--hunter)">${esc(vic)}</b> طلّق على أغراض كثير وطاح`);
  if (m.victim === me.id) {
    me.alive = false; me.hp = 0; A.play('death');
    poof(me.body.pos.clone().add(new THREE.Vector3(0, 0.4, 0)), 20, me.team === 'hider' ? 0x9fd6ff : 0xffb090);
    if (me.mesh) { scene.remove(me.mesh); me.mesh = null; }
    viewGun.visible = false;
    me.specPos.copy(camera.position); centerMsg(me.team === 'hider' ? 'انصدت! تقدر تتفرج' : 'طحت! تقدر تتفرج', 3000);
  } else {
    const r = R.remotes.get(m.victim);
    if (r) { r.alive = false; poof(r.group.position.clone().add(new THREE.Vector3(0, 0.4, 0)), 20); r.group.visible = false; }
    if (m.killer === me.id) { A.play('hit'); centerMsg('صدته! +100'); }
  }
}
function onDecoy(m) {
  if (mode !== 'game') return;
  const q = new THREE.Quaternion(...m.q);
  const rec = addWorldProp(m.pr, m.p[0], m.p[1], m.p[2], 0, q, 'decoy', { did: m.did });
  if (rec) R.decoys.set(m.did, rec);
  if (m.owner === me.id) { me.decoys = m.left; A.play('decoy'); }
}
function onEnd(m) {
  $('touch').classList.add('hidden');
  const win = m.winner;
  $('endTitle').textContent = win === 'hider' ? 'فاز المتخفّين' : 'فاز الصيادين';
  $('endTitle').className = 'end-title ' + win;
  $('endSub').textContent = (R.roster[me.id] && R.roster[me.id].team === win) ? 'كفو! فريقك فاز' : 'المرة الجاية لكم';
  A.play(R.roster[me.id] && R.roster[me.id].team === win ? 'win' : 'lose');
  $('endBody').innerHTML = m.scores.sort((a, b) => b.score - a.score).map(s => `<tr><td>${esc(s.name)}${s.id === me.id ? ' (أنت)' : ''}</td><td><span class="pill ${s.team}">${TEAM_AR[s.team]}</span></td><td class="num">${s.score}</td></tr>`).join('');
  R.phase = 'end';
  unlock(); show('endscreen');
}
function backToRoom() {
  $('loading').classList.add('hidden');
  $('touch').classList.add('hidden');
  mode = 'room'; $('hud').classList.add('hidden'); $('blind').classList.add('hidden'); $('clickToPlay').classList.add('hidden');
  viewGun.visible = false; unlock();
  if (R.practice) { leaveToMenu(); return; }
  show('room'); renderLobby();
}
function leaveToMenu() {
  $('loading').classList.add('hidden'); showCount(0);
  $('touch').classList.add('hidden'); $('rotateHint').classList.add('hidden');
  if (net) { net.close(); net = null; }
  H = null; mode = 'menu'; document.body.classList.remove('guest');
  clearRemotes(); R.decoys.clear();
  $('hud').classList.add('hidden'); $('blind').classList.add('hidden'); $('clickToPlay').classList.add('hidden');
  viewGun.visible = false; if (me.mesh) { scene.remove(me.mesh); me.mesh = null; }
  unlock(); show('menu'); $('menuMsg').textContent = '';
  if (worldKey !== 'balad') loadWorld('balad'); else { for (const r of [...propObjs]) if (r.kind === 'decoy') removeProp(r); }
}
function startPractice(team) {
  net = new Net('solo');
  net.host('SOLO').then(() => {
    setupHost(myName(), true);
    H.players.get(me.id).team = team;
    if (team === 'hider') { addBot('hunter'); addBot('hunter'); } else { addBot('hider'); addBot('hider'); addBot('hider'); }
    hostStart();
  });
}

// ---------------- hider prop ----------------
function propQuat(yaw) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
  const t = new THREE.Quaternion().setFromEuler(new THREE.Euler(me.tiltX, 0, me.tiltZ));
  return q.multiply(t);
}
function bodyFor(prop, q) {
  const s = propSize(prop); const f = footprint(s, q);
  return { hw: Math.max(0.14, f.hw), hd: Math.max(0.14, f.hd), h: Math.max(0.2, f.h), y0: f.y0 };
}
function setProp(prop, force = false) {
  const q = propQuat(me.locked ? me.propYaw : me.yaw);
  const b = bodyFor(prop, q);
  const p = me.body.pos;
  if (!force && !bodyFree(world, p.x, p.y + 0.02, p.z, b.hw, b.hd, b.h)) { toast('ما فيه مكان كافي تتحول لهذا الغرض هنا'); return false; }
  if (me.mesh) scene.remove(me.mesh);
  me.mesh = makeProp(prop); scene.add(me.mesh);
  me.prop = prop; me.body.hw = b.hw; me.body.hd = b.hd; me.body.h = b.h;
  $('propName').textContent = PROPS[prop].ar;
  if (!force) { A.play('transform'); poof(p.clone().add(new THREE.Vector3(0, b.h / 2, 0)), 8, 0xffffff); }
  return true;
}
function tryReorient(nyaw, ntx, ntz) {
  const otx = me.tiltX, otz = me.tiltZ; me.tiltX = ntx; me.tiltZ = ntz;
  const b = bodyFor(me.prop, propQuat(nyaw));
  const p = me.body.pos;
  if (!bodyFree(world, p.x, p.y + 0.02, p.z, b.hw, b.hd, b.h)) { me.tiltX = otx; me.tiltZ = otz; return false; }
  me.body.hw = b.hw; me.body.hd = b.hd; me.body.h = b.h; return true;
}

// ---------------- input ----------------
function requestLock() {
  if (TOUCH) { if (mode === 'game' && R.phase !== 'load') { locked = true; $('clickToPlay').classList.add('hidden'); } return; }
  if (mode !== 'game' || R.phase === 'load' || document.pointerLockElement) return;
  const fail = () => { if (mode === 'game' && !document.pointerLockElement) $('clickToPlay').classList.remove('hidden'); };
  try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(fail); } catch (e) { fail(); }
  setTimeout(() => { if (!$('pause').classList.contains('show') && R.phase !== 'end') fail(); }, 700);
}
function unlock() { wantPause = false; if (TOUCH) { locked = false; touchReset(); } if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (mode === 'game') {
    $('clickToPlay').classList.toggle('hidden', locked || $('pause').classList.contains('show') || R.phase === 'end');
    if (!locked && R.phase !== 'end' && !$('settings').classList.contains('show') && !$('help').classList.contains('show')) { show('pause'); $('clickToPlay').classList.add('hidden'); }
  }
});
document.addEventListener('pointerlockerror', () => { if (mode === 'game') $('clickToPlay').classList.remove('hidden'); });
$('clickToPlay').onclick = () => requestLock();
canvas.addEventListener('click', () => { if (mode === 'game' && !locked) requestLock(); });
$('btnResume').onclick = () => { goFull(); show(null); requestLock(); };
$('btnPSettings').onclick = () => { backTo = 'pause'; openSettings(); };
$('btnPHelp').onclick = () => { backTo = 'pause'; show('help'); };
$('btnQuit').onclick = () => leaveToMenu();
document.addEventListener('mousemove', e => {
  if (!locked || mode !== 'game') return;
  const s = 0.0022 * settings.sens;
  me.yaw -= e.movementX * s; me.pitch -= e.movementY * s;
  me.pitch = Math.max(-1.45, Math.min(1.45, me.pitch));
});
document.addEventListener('mousedown', e => { if (locked && mode === 'game' && e.button === 0) keys.Fire = true; });
document.addEventListener('mouseup', e => { if (e.button === 0) keys.Fire = false; });
document.addEventListener('wheel', e => {
  if (!locked || mode !== 'game' || me.team !== 'hider' || !me.alive) return;
  if (!me.locked) { me.locked = true; me.propYaw = me.yaw; }
  const ny = me.propYaw + Math.sign(e.deltaY) * Math.PI / 12;
  if (tryReorient(ny, me.tiltX, me.tiltZ)) me.propYaw = ny;
}, { passive: true });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (mode !== 'game') return;
  if (e.code === 'Tab') { e.preventDefault(); $('scoreboard').classList.remove('hidden'); renderScoreboard(); }
  if (!locked) return;
  hiderAction(e.code);
});
function hiderAction(code) {
  if (mode !== 'game' || !locked) return;
  if (me.team === 'hider' && me.alive) {
    const e = { code };
    if (e.code === 'KeyE') tryTransform();
    if (e.code === 'KeyQ') { me.locked = !me.locked; if (me.locked) me.propYaw = me.yaw; else if (!tryReorient(me.yaw, me.tiltX, me.tiltZ)) me.locked = true; }
    if (e.code === 'KeyR') { if (!me.locked) { me.locked = true; me.propYaw = me.yaw; } const ny = me.propYaw + Math.PI / 12; if (tryReorient(ny, me.tiltX, me.tiltZ)) me.propYaw = ny; }
    if (e.code === 'KeyZ') { const nt = (me.tiltX + Math.PI / 2) % (Math.PI * 2); tryReorient(me.locked ? me.propYaw : me.yaw, nt, me.tiltZ) || toast('ما فيه مكان تقلبه هنا'); }
    if (e.code === 'KeyX') { const nt = (me.tiltZ + Math.PI / 2) % (Math.PI * 2); tryReorient(me.locked ? me.propYaw : me.yaw, me.tiltX, nt) || toast('ما فيه مكان تقلبه هنا'); }
    if (e.code === 'KeyC') { if (tryReorient(me.yaw, 0, 0)) { me.locked = false; } }
    if (e.code === 'KeyG') placeDecoy();
    if (e.code === 'KeyT') taunt();
  }
}
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Tab') $('scoreboard').classList.add('hidden'); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// ---------------- touch controls ----------------
const stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
const looks = new Map();
function touchReset() { stick.x = stick.y = 0; stick.id = null; looks.clear(); keys.Fire = false; keys.Space = false; $('stickKnob').style.transform = ''; $('stick').classList.remove('on'); $('stick').style.left = $('stick').style.top = ''; }
const tz = $('touch');
tz.addEventListener('touchstart', e => {
  if (mode !== 'game') return;
  for (const t of e.changedTouches) {
    if (t.target.closest('.tb')) continue;
    if (t.clientX < innerWidth * 0.42 && stick.id === null) {
      stick.id = t.identifier; stick.ox = t.clientX; stick.oy = t.clientY;
      const st = $('stick'); st.style.left = (t.clientX - 60) + 'px'; st.style.top = (t.clientY - 60) + 'px'; st.classList.add('on');
    } else looks.set(t.identifier, { x: t.clientX, y: t.clientY });
  }
  e.preventDefault();
}, { passive: false });
tz.addEventListener('touchmove', e => {
  if (mode !== 'game') return;
  for (const t of e.changedTouches) {
    if (t.identifier === stick.id) {
      let dx = t.clientX - stick.ox, dy = t.clientY - stick.oy; const m = Math.hypot(dx, dy), R0 = 55;
      if (m > R0) { dx *= R0 / m; dy *= R0 / m; }
      stick.x = dx / R0; stick.y = -dy / R0;
      $('stickKnob').style.transform = `translate(${dx}px,${dy}px)`;
    } else if (looks.has(t.identifier)) {
      const l = looks.get(t.identifier);
      if (locked) {
        const s = 0.0055 * settings.sens;
        me.yaw -= (t.clientX - l.x) * s; me.pitch -= (t.clientY - l.y) * s;
        me.pitch = Math.max(-1.45, Math.min(1.45, me.pitch));
      }
      l.x = t.clientX; l.y = t.clientY;
    }
  }
  e.preventDefault();
}, { passive: false });
const touchEnd = e => {
  for (const t of e.changedTouches) {
    if (t.identifier === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stickKnob').style.transform = ''; const st = $('stick'); st.classList.remove('on'); st.style.left = st.style.top = ''; }
    looks.delete(t.identifier);
  }
};
tz.addEventListener('touchend', touchEnd); tz.addEventListener('touchcancel', touchEnd);
function holdBtn(id, key) {
  const b = $(id);
  b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); keys[key] = true; b.classList.add('down'); A.initAudio(); }, { passive: false });
  const up = e => { keys[key] = false; b.classList.remove('down'); };
  b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
}
function tapBtn(id, fn) {
  const b = $(id);
  b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('down'); A.initAudio(); A.play('tap', { gain: 0.6 }); fn(); }, { passive: false });
  const up = () => b.classList.remove('down');
  b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
  b.addEventListener('click', e => { if (!TOUCH) fn(); });
}
holdBtn('tbFire', 'Fire'); holdBtn('tbJump', 'Space'); holdBtn('tbJump2', 'Space');
tapBtn('tbE', () => hiderAction('KeyE'));
tapBtn('tbG', () => hiderAction('KeyG'));
tapBtn('tbT', () => hiderAction('KeyT'));
tapBtn('tbQ', () => hiderAction('KeyQ'));
tapBtn('tbR', () => hiderAction('KeyR'));
tapBtn('tbZ', () => hiderAction('KeyZ'));
tapBtn('tbC', () => hiderAction('KeyC'));
tapBtn('tbMenu', () => { locked = false; touchReset(); show('pause'); });
tapBtn('tbScore', () => { const sb = $('scoreboard'); sb.classList.toggle('hidden'); if (!sb.classList.contains('hidden')) renderScoreboard(); });

// ---------------- actions ----------------
const ray = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0);
let aimed = null;
const aimBox = new THREE.Box3Helper(new THREE.Box3(), 0xffd37a); aimBox.visible = false; scene.add(aimBox);
function findAimProp() {
  ray.setFromCamera(center, camera); ray.far = 14;
  const hits = ray.intersectObjects(targets, true);
  for (const h of hits) {
    const r = resolveHit(h); if (!r || r.kind !== 'prop' || !r.rec) continue;
    if (h.point.distanceTo(me.body.pos) > 4.2) return null;
    const envD = rayWorld(world, ray.ray.origin, ray.ray.direction, h.distance);
    if (envD < h.distance - 0.05) return null;
    return r.rec;
  }
  return null;
}
function tryTransform() {
  if (!aimed) { toast('وجّه على غرض قريب منك وبعدين اضغط E'); return; }
  const id = aimed.id;
  if (id === me.prop) { toast('أنت أصلاً متحول لهذا الغرض'); return; }
  setProp(id);
}
function placeDecoy() {
  if (me.decoys <= 0) { toast('خلصت النسخ الوهمية'); return; }
  if (R.phase === 'end') return;
  // place one step in front of you, on the same level
  const f = new THREE.Vector3(-Math.sin(me.yaw), 0, -Math.cos(me.yaw));
  const d = Math.max(me.body.hw, me.body.hd) * 2 + 0.4;
  const p = me.body.pos.clone().addScaledVector(f, d);
  const q = propQuat(me.locked ? me.propYaw : me.yaw); // not the mesh's own angle: it may be shaking
  const b = bodyFor(me.prop, q);
  if (!bodyFree(world, p.x, p.y + 0.02, p.z, b.hw, b.hd, b.h)) { toast('ما فيه مكان قدامك للنسخة'); return; }
  net.sendToHost({ t: 'decoy', pr: me.prop, p: [p.x, me.body.pos.y + (me.mesh.position.y - me.body.pos.y), p.z], q: [q.x, q.y, q.z, q.w] });
}
function taunt() {
  const now = performance.now() / 1000;
  if (now - me.tauntAt < TAUNT_CD) return;
  me.tauntAt = now;
  const p = me.body.pos;
  net.sendToHost({ t: 'taunt', p: [p.x, p.y + 0.5, p.z], k: Math.floor(Math.random() * A.TAUNT_COUNT) });
}
function fire() {
  const now = performance.now() / 1000;
  if (now - me.fireAt < FIRE_CD) return;
  me.fireAt = now;
  ray.setFromCamera(center, camera); ray.far = 90;
  const o = ray.ray.origin, d = ray.ray.direction;
  const envD = rayWorld(world, o, d, 90);
  const list = targets.slice();
  for (const r of R.remotes.values()) if (r.alive && r.team === 'hider' && r.model) list.push(r.model);
  for (const n of life.targets) list.push(n);
  ray.far = envD;
  const hits = ray.intersectObjects(list, true);
  let hit = { kind: 'none' }, dist = envD;
  if (hits.length) {
    const h = hits[0], r = resolveHit(h);
    dist = h.distance;
    if (r && r.kind === 'player') hit = { kind: 'player', id: r.id };
    else if (r && r.kind === 'decoy') hit = { kind: 'decoy', id: r.id, mt: HITS[propTex(h.object.userData.root.userData.propId)] || 'hWood' };
    else if (r) hit = { kind: 'prop', mt: r.rec ? HITS[propTex(r.rec.id)] || 'hWood' : 'hSoft' }; // real props and townspeople both cost the hunter health
  }
  const pt = o.clone().addScaledVector(d, Math.min(dist, 90));
  const muzzle = new THREE.Vector3(0.24, -0.2, -0.9).applyMatrix4(camera.matrixWorld);
  tracer(muzzle, pt);
  A.play('shot'); flash.intensity = 6; me.pitch += 0.012; kick = 1;
  const hm = $('hitmark');
  if (hit.kind === 'player') { A.play('hit'); hm.classList.remove('bad'); hm.classList.add('on'); setTimeout(() => hm.classList.remove('on'), 120); }
  else if (hit.kind === 'prop' || hit.kind === 'decoy') { impact(hit.mt, pt, 1.2, true); A.play('wrong', { gain: 0.55 }); hm.classList.add('bad', 'on'); setTimeout(() => hm.classList.remove('on'), 120); }
  if (R.phase === 'seek') net.sendToHost({ t: 'shot', o: [muzzle.x, muzzle.y, muzzle.z], pt: [pt.x, pt.y, pt.z], hit });
}
let kick = 0;

// ---------------- per-frame ----------------
const fwd = new THREE.Vector3(), rgt = new THREE.Vector3(), tmpV = new THREE.Vector3();
let sendT = 0;
function updateMe(dt) {
  const b = me.body;
  if (meBlob && (me.team !== 'hider' || !me.alive)) meBlob.visible = false;
  const frozen = R.phase === 'load' || (R.phase === 'hide' && me.team === 'hunter');
  if (!me.alive) { // spectator fly
    fwd.set(-Math.sin(me.yaw) * Math.cos(me.pitch), Math.sin(me.pitch), -Math.cos(me.yaw) * Math.cos(me.pitch));
    rgt.set(Math.cos(me.yaw), 0, -Math.sin(me.yaw));
    const sp = (keys.ShiftLeft ? 18 : 9) * dt;
    if (locked) {
      if (keys.KeyW) me.specPos.addScaledVector(fwd, sp); if (keys.KeyS) me.specPos.addScaledVector(fwd, -sp);
      if (keys.KeyD) me.specPos.addScaledVector(rgt, sp); if (keys.KeyA) me.specPos.addScaledVector(rgt, -sp);
      if (stick.x || stick.y) { me.specPos.addScaledVector(fwd, sp * stick.y); me.specPos.addScaledVector(rgt, sp * stick.x); }
      if (keys.Space) me.specPos.y += sp; if (keys.ControlLeft || keys.KeyC) me.specPos.y -= sp;
    }
    camera.position.copy(me.specPos);
    camera.quaternion.setFromEuler(new THREE.Euler(me.pitch, me.yaw, 0, 'YXZ'));
    return;
  }
  // movement
  let mx = 0, mz = 0;
  if (locked && !frozen) { if (keys.KeyW) mz += 1; if (keys.KeyS) mz -= 1; if (keys.KeyD) mx += 1; if (keys.KeyA) mx -= 1; }
  let tmag = 0;
  if (locked && !frozen && (stick.x || stick.y)) { mx = stick.x; mz = stick.y; tmag = Math.hypot(mx, mz); }
  const speed = keys.ShiftLeft || keys.ShiftRight || tmag > 0.92 ? SPRINT : SPEED;
  fwd.set(-Math.sin(me.yaw), 0, -Math.cos(me.yaw)); rgt.set(Math.cos(me.yaw), 0, -Math.sin(me.yaw));
  tmpV.set(0, 0, 0).addScaledVector(fwd, mz).addScaledVector(rgt, mx);
  if (tmpV.lengthSq() > 0) tmpV.normalize().multiplyScalar(speed * (tmag ? Math.min(1, tmag * 1.25) : 1));
  const accel = b.grounded ? 14 : 4;
  b.vel.x += (tmpV.x - b.vel.x) * Math.min(1, accel * dt);
  b.vel.z += (tmpV.z - b.vel.z) * Math.min(1, accel * dt);
  if (locked && !frozen && keys.Space && b.grounded) { b.vel.y = JUMP; b.grounded = false; A.play('jump', { gain: 0.5 }); }
  // hider: orientation follows camera unless locked
  if (me.team === 'hider' && !me.locked) {
    const q = propQuat(me.yaw), nb = bodyFor(me.prop, q);
    if (nb.hw !== b.hw || nb.hd !== b.hd) { if (bodyFree(world, b.pos.x, b.pos.y + 0.02, b.pos.z, nb.hw, nb.hd, nb.h)) { b.hw = nb.hw; b.hd = nb.hd; b.h = nb.h; } }
  }
  moveBody(world, b, dt);
  if (b.pos.y < (world.heightFn ? world.heightAt(b.pos.x, b.pos.z) - 3 : -3)) b.pos.y += 5;
  // mesh + camera
  if (me.team === 'hider') {
    const q = propQuat(me.locked ? me.propYaw : me.yaw);
    const s = propSize(me.prop), f = footprint(s, q);
    if (me.mesh) { me.mesh.quaternion.copy(q); me.mesh.position.set(b.pos.x - f.cx, b.pos.y - f.y0, b.pos.z - f.cz); }
    if (meBlob) { meBlob.visible = !!me.mesh; meBlob.position.set(b.pos.x, b.pos.y + 0.03, b.pos.z); meBlob.scale.set(FX.blobSize(b.hw * 2), 1, FX.blobSize(b.hd * 2)); }
    const target = tmpV.set(b.pos.x, b.pos.y + Math.max(0.6, b.h * 0.9), b.pos.z);
    const dist = Math.min(9, Math.max(2.6, 1.6 + Math.max(s.x, s.y, s.z) * 1.4));
    const dir = new THREE.Vector3(Math.sin(me.yaw) * Math.cos(me.pitch), -Math.sin(me.pitch), Math.cos(me.yaw) * Math.cos(me.pitch));
    const hitD = rayWorld(world, target, dir, dist);
    const cd = Math.max(0.3, Math.min(dist, hitD - 0.25));
    camera.position.copy(target).addScaledVector(dir, cd);
    camera.lookAt(target);
  } else {
    me.camY += (b.pos.y + 1.62 - me.camY) * Math.min(1, dt * 18);
    if (Math.abs(b.pos.y + 1.62 - me.camY) > 1.2) me.camY = b.pos.y + 1.62;
    const bob = b.grounded ? Math.sin(performance.now() / 110) * 0.035 * Math.min(1, Math.hypot(b.vel.x, b.vel.z) / SPEED) : 0;
    camera.position.set(b.pos.x, me.camY + bob, b.pos.z);
    kick = Math.max(0, kick - dt * 10);
    camera.quaternion.setFromEuler(new THREE.Euler(me.pitch + kick * 0.02, me.yaw, 0, 'YXZ'));
    viewGun.position.z = -0.34 + kick * 0.05;
    if (keys.Fire && locked && R.phase === 'seek') fire();
  }
  flash.intensity = Math.max(0, flash.intensity - dt * 60);
  // aim highlight (hider)
  aimed = me.team === 'hider' && locked ? findAimProp() : null;
  if (aimed) { recBox(aimed, aimBox.box).expandByScalar(0.05); aimBox.visible = true; const ah = $('aimHint'); ah.style.display = 'block'; ah.innerHTML = `${TOUCH ? '' : '<kbd>E</kbd> '}تحوّل إلى: <b>${esc(PROPS[aimed.id].ar)}</b>`; }
  else { aimBox.visible = false; $('aimHint').style.display = 'none'; }
  // send state
  sendT -= dt;
  if (sendT <= 0 && net) {
    sendT = NET_KIND === 'mqtt' ? 1 / 10 : 1 / 15;
    const q = me.mesh ? me.mesh.quaternion : new THREE.Quaternion();
    const p = me.team === 'hider' && me.mesh ? me.mesh.position : b.pos;
    const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
    net.sendToHost({ t: 'st', p: [r2(p.x), r2(p.y), r2(p.z)], y: r3(me.yaw), pi: r3(me.pitch), pr: me.team === 'hider' ? me.prop : null, q: [r3(q.x), r3(q.y), r3(q.z), r3(q.w)], mv: Math.hypot(b.vel.x, b.vel.z) > 0.6 ? 1 : 0 });
  }
}
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), blobE = new THREE.Euler();
const meBlob = hd ? hd.makeBlob(1, 1) : null; if (meBlob) { meBlob.visible = false; scene.add(meBlob); }
function updateRemotes(dt) {
  const rt = performance.now() - (NET_KIND === 'mqtt' ? 170 : 110);
  for (const r of R.remotes.values()) {
    if (r.alive && R.alive && R.alive[r.id] === false) { r.alive = false; r.group.visible = false; }
    if (!r.alive || r.buf.length === 0) continue;
    let a = r.buf[0], b = r.buf[r.buf.length - 1];
    for (let i = 0; i < r.buf.length - 1; i++) if (r.buf[i].t <= rt && r.buf[i + 1].t >= rt) { a = r.buf[i]; b = r.buf[i + 1]; break; }
    const k = b.t === a.t ? 1 : Math.min(1, Math.max(0, (rt - a.t) / (b.t - a.t)));
    r.group.position.set(a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k);
    if (r.team === 'hider') {
      qa.set(...a.q); qb.set(...b.q); if (r.model) r.model.quaternion.copy(qa.slerp(qb, k));
      if (r.blob && r.model) { blobE.setFromQuaternion(r.model.quaternion, 'YXZ'); r.blob.rotation.set(0, blobE.y, 0); }
    } else if (r.model) {
      let dy = b.y - a.y; if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2;
      r.model.rotation.y = a.y + dy * k + Math.PI;
      if (r.model.userData.rig) { r.walkT = (r.walkT || 0) + (b.mv ? 0.1 : 0); realHunterPose(r.model, r.walkT, b.mv ? 1 : 0); }
      const legs = r.model.userData.legs, sw = b.mv ? Math.sin(performance.now() / 120) * 0.6 : 0;
      if (legs) { legs[0].rotation.x = sw; legs[1].rotation.x = -sw; }
      const arms = r.model.userData.arms; if (arms) { arms[0].rotation.x = -1.2 - sw * 0.25; arms[1].rotation.x = -1.3 + sw * 0.15; }
    }
  }
  // other players block movement (so you can't walk through a disguised hider)
  world.actors.length = 0;
  for (const r of R.remotes.values()) {
    if (!r.alive || !r.buf.length) continue;
    const p = r.group.position;
    if (r.team === 'hunter') { world.actors.push({ mate: r.team === me.team, min: [p.x - 0.3, p.y, p.z - 0.3], max: [p.x + 0.3, p.y + 1.8, p.z + 0.3] }); continue; }
    if (!r.prop || !r.model) continue;
    const f = footprint(propSize(r.prop), r.model.quaternion);
    world.actors.push({ mate: r.team === me.team, min: [p.x + f.cx - f.hw, p.y + f.y0, p.z + f.cz - f.hd], max: [p.x + f.cx + f.hw, p.y + f.y0 + f.h, p.z + f.cz + f.hd] });
  }
}
// ---------- stillness penalty: shake, glow, reveal ----------
const glowMats = [0xffc860, 0xff5a3c].map(color => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
const beamMat = new THREE.MeshBasicMaterial({ color: 0xff4a22, transparent: true, opacity: 0.6, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide, vertexColors: true });
function makeBeam() {
  const g = new THREE.CylinderGeometry(0.1, 0.1, 18, 10, 1, true); g.translate(0, 9, 0);
  const c = []; for (let i = 0; i < g.attributes.position.count; i++) { const v = g.attributes.position.getY(i) > 1 ? 0 : 1; c.push(1, 1, 1, v); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
  const m = new THREE.Mesh(g, beamMat); m.renderOrder = 998; m.raycast = () => {}; return m;
}
function setGlow(model, lvl) { // redraws the prop's own shape on top of itself as light
  const k = lvl >= 3 ? 2 : lvl >= 2 ? 1 : 0; if ((model.userData.glow || 0) === k) return;
  model.userData.glow = k;
  for (const s of model.userData.shells || []) s.removeFromParent();
  model.userData.shells = []; if (!k) return;
  const ms = []; model.traverse(o => { if (o.isMesh) ms.push(o); });
  for (const o of ms) { const s = new THREE.Mesh(o.geometry, glowMats[k - 1]); s.raycast = () => {}; o.add(s); model.userData.shells.push(s); }
}
const shakeE = new THREE.Euler(), shakeQ = new THREE.Quaternion();
function shakeModel(model, lvl, t, base) {
  const on = lvl >= 2 || (t % 1.5) < 0.65, a = lvl >= 2 ? 0.075 : 0.06;
  if (!on) return;
  model.quaternion.multiply(shakeQ.setFromEuler(shakeE.set(Math.sin(t * 41) * a * 0.6, 0, Math.sin(t * 53) * a)));
  model.position.x = base.x + Math.sin(t * 61) * 0.025; model.position.z = base.z + Math.cos(t * 47) * 0.025;
}
const ZERO = new THREE.Vector3(), baseP = new THREE.Vector3();
let pingT = 0;
function updateStill(dt) {
  const t = performance.now() / 1000, pulse = 0.5 + 0.5 * Math.sin(t * 6);
  glowMats[0].opacity = 0.12 + 0.3 * pulse; glowMats[1].opacity = 0.25 + 0.4 * pulse; beamMat.opacity = 0.45 + 0.4 * pulse;
  const lv = id => (R.phase === 'seek' && R.xl[id] ? R.xl[id][0] : 0);
  pingT -= dt; const ping = pingT <= 0; if (ping) pingT = 4;
  for (const r of R.remotes.values()) {
    if (r.team !== 'hider' || !r.model) continue;
    const l = r.alive ? lv(r.id) : 0;
    r.model.position.set(0, 0, 0); if (l) shakeModel(r.model, l, t, ZERO);
    setGlow(r.model, l);
    if (l >= 3 && !r.beam) { r.beam = makeBeam(); r.group.add(r.beam); }
    if (r.beam) r.beam.visible = l >= 3;
    if (l >= 3 && ping && me.alive && me.team === 'hunter') { tauntFlash(r.group.position); A.play('beep', flat(r.group.position, 1.2)); }
  }
  const mine = me.team === 'hider' && me.alive && R.phase === 'seek' ? R.xl[me.id] : null;
  if (me.mesh && me.team === 'hider') { const l = mine ? mine[0] : 0; if (l) shakeModel(me.mesh, l, t, baseP.copy(me.mesh.position)); setGlow(me.mesh, l); }
  const w = $('stillWarn'); w.classList.toggle('hidden', !mine);
  if (mine) {
    const [l, eta, why] = mine, act = why === 3 ? 'تحرّك وغيّر شكلك' : why === 2 ? 'غيّر شكلك' : 'تحرّك من مكانك';
    w.className = 'lv' + l;
    w.textContent = l === 0 ? `${act} خلال ${eta}` : l === 1 ? `بديت تهتز! ${act}` : l === 2 ? `صرت تنوّر! ${act}` : `مكانك مكشوف للصيادين! ${act}`;
  }
}
// ---------- browser bars on phones ----------
const STANDALONE = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
const CAN_FULL = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled);
function goFull() { // Android and iPad: real full screen, locked sideways. Must run inside a tap
  if (!TOUCH || STANDALONE || !CAN_FULL || document.fullscreenElement) return;
  try {
    const p = document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    if (p && p.then) p.then(() => { if (screen.orientation && screen.orientation.lock) return screen.orientation.lock('landscape'); }).catch(() => {});
  } catch (e) {}
}
// iPhone browsers have no full-screen button for pages: the home-screen icon opens without bars, and a swipe up shrinks them
const NEEDS_ICON = TOUCH && !STANDALONE && !CAN_FULL && !IN_FRAME;
let barsAsked = false;
if (NEEDS_ICON) $('btnInstall').classList.remove('hidden');
$('btnInstall').onclick = () => { backTo = 'menu'; show('install'); };
function checkBars() {
  if (!NEEDS_ICON || barsAsked || mode === 'game' || innerWidth < innerHeight || innerHeight > Math.min(screen.width, screen.height) - 30) return;
  barsAsked = true; document.documentElement.classList.add('tall'); $('swipeUp').classList.remove('hidden');
}
function barsDone() { $('swipeUp').classList.add('hidden'); }
$('swipeUp').addEventListener('touchend', () => { if (scrollY > 30) setTimeout(barsDone, 350); });
$('swipeSkip').onclick = barsDone;
addEventListener('resize', () => { if (mode === 'room') setTimeout(checkBars, 300); });
function updateHud() {
  if (mode !== 'game') return;
  const ids = Object.keys(R.roster);
  const al = id => (id === me.id ? me.alive : R.alive[id] !== false);
  $('hidersAlive').textContent = ids.filter(id => R.roster[id].team === 'hider' && al(id)).length;
  $('huntersAlive').textContent = ids.filter(id => R.roster[id].team === 'hunter' && al(id)).length;
  $('phaseLbl').textContent = (R.phase === 'hide' || R.phase === 'load' ? 'وقت الاختباء' : R.phase === 'seek' ? 'الصيد' : 'انتهت') + ' · ' + curDay.ar;
  $('timer').textContent = fmt(R.tl);
  $('hpNum').textContent = Math.max(0, Math.round(me.hp));
  $('hpFill').style.width = Math.max(0, Math.min(100, me.hp / me.maxHp * 100)) + '%';
  $('hpBox').classList.toggle('hidden', !me.alive);
  $('propBox').classList.toggle('hidden', me.team !== 'hider' || !me.alive);
  $('lockTag').textContent = me.locked ? 'الاتجاه مثبّت' : 'الاتجاه حر'; $('lockTag').classList.toggle('on', me.locked);
  $('decoyN').textContent = me.decoys;
  const tr = TAUNT_CD - (performance.now() / 1000 - me.tauntAt);
  $('tauntTag').textContent = tr > 0 ? `استفزاز بعد ${Math.ceil(tr)}` : 'استفزاز جاهز (T)';
  if (TOUCH) {
    $('touch').classList.toggle('hidden', !locked);
    $('tHider').classList.toggle('hidden', !(me.team === 'hider' && me.alive));
    $('tHunter').classList.toggle('hidden', !(me.team === 'hunter' && me.alive));
    $('tbE').classList.toggle('ready', !!aimed);
    $('tbQ').classList.toggle('on', me.locked);
    $('rotateHint').classList.toggle('hidden', innerWidth > innerHeight);
  }
  const blind = R.phase === 'hide' && me.team === 'hunter' && me.alive;
  $('blind').classList.toggle('hidden', !blind);
  if (blind) $('blindT').textContent = Math.max(0, Math.ceil(R.tl));
  $('crosshair').style.display = me.alive ? 'block' : 'none';
  document.body.style.boxShadow = hurtT > 0 ? 'inset 0 0 120px rgba(220,40,20,.6)' : '';
}
function renderScoreboard() {
  const rows = Object.keys(R.roster).map(id => {
    const p = (lobby.players || []).find(x => x.id === id) || { score: 0 };
    const alive = id === me.id ? me.alive : R.alive[id] !== false;
    return { id, name: R.roster[id].name, team: R.roster[id].team, score: p.score || 0, alive };
  }).sort((a, b) => b.score - a.score);
  $('sbBody').innerHTML = rows.map(r => `<tr class="${r.alive ? '' : 'dead'}"><td>${esc(r.name)}${r.id === me.id ? ' (أنت)' : ''}</td><td><span class="pill ${r.team}">${TEAM_AR[r.team]}</span></td><td class="num">${r.score}</td><td>${r.alive ? '' : 'طاح'}</td></tr>`).join('');
}

// menu background camera
let menuT = 0;
function menuCam(dt) {
  menuT += dt * 0.05;
  camera.position.set(Math.cos(menuT) * 30, 14 + Math.sin(menuT * 0.7) * 3, Math.sin(menuT) * 22);
  camera.lookAt(0, 3, 0);
}

// ---------------- main loop ----------------
let frameN = 0, last = performance.now(), fpsAcc = 0, fpsN = 0, menuClock = 40, curDay = dayState(0.7);
// is there really a picture? A few spots of the menu view are read back once; all the same means nothing was drawn
let probeN = 0;
function probe() {
  if (NO_GL || probeN > 40 || mode === 'game' || document.hidden) return; if (++probeN < 25) return; probeN = 99;
  const gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(4), lo = [255, 255, 255], hi = [0, 0, 0];
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.resetState();
  for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) { gl.readPixels(W * i / 8 | 0, H * j / 8 | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], px[c]); hi[c] = Math.max(hi[c], px[c]); } }
  if (Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) < 6) fail('empty picture', lo.join(',') + ' err ' + gl.getError()); else healthy();
}
let frameErr = 0, soundErr = false;
function frame(now) {
  requestAnimationFrame(frame);
  try { drawFrame(now); probe(); frameErr = 0; }
  catch (e) { if (++frameErr === 1) console.error(e); if (frameErr === 20) fail('script', (e && e.message) + ' ' + String(e && e.stack).split('\n').slice(0, 3).join(' ')); }
}
function drawFrame(now) {
  const realDt = Math.min(1, (now - last) / 1000), dt = Math.min(0.05, realDt); last = now;
  hurtT = Math.max(0, hurtT - dt); governor(realDt * 1000);
  if (H) hostTick(realDt);
  // shared round clock drives the day cycle and the townspeople
  let dayT;
  if (mode === 'game') {
    if (R.phase === 'hide') R.clock = R.hideT - R.tl; else if (R.phase === 'seek') R.clock = R.hideT + (R.roundT - R.tl);
    dayT = R.clock / Math.max(1, R.hideT + R.roundT);
  } else { menuClock += realDt; dayT = 0.5 + 0.5 * Math.sin(menuClock / 30); }
  if (window.__dayT != null) dayT = window.__dayT;
  curDay = dayState(dayT);
  if (world) { applyDay(curDay); life.update(dt, mode === 'game' ? R.clock : menuClock, curDay); }
  if (!soundErr) try { // a sound problem must never stop the picture
  camera.getWorldDirection(fwd); A.listener(camera.position, fwd, mode === 'game' && world && world.enclosed ? world.enclosed(camera.position.x, camera.position.y, camera.position.z) : 0);
  A.ambience(realDt, { on: !!world && mode === 'game', map: worldKey, day: curDay.stars < 0.2 ? 1 : 0, night: curDay.stars > 0.5 ? 1 : 0 });
  A.playMusic(mode === 'game' ? (curDay.stars > 0.5 ? 'night' : 'day') : 'menu');
  A.playAmbience(worldKey, !!world && mode === 'game', curDay.stars > 0.5);
  } catch (e) { soundErr = true; console.error(e); }
  if (mode === 'game' && world) { updateMe(dt); updateRemotes(dt); updateStill(dt); updateHud(); walkSounds(dt); }
  else if (world) menuCam(dt);
  updateFx(dt);
  // shadow camera follows the view
  const focus = mode === 'game' ? me.body.pos : camera.position;
  // whole-metre steps keep shadow edges still; phones refresh shadows every other frame
  sun.target.position.set(Math.round(focus.x / 2) * 2, 0, Math.round(focus.z / 2) * 2);
  renderer.shadowMap.autoUpdate = settings.quality === 'high'; if ((frameN++ & 1) === 0) renderer.shadowMap.needsUpdate = true;
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 110);
  sky.position.copy(camera.position); sunDisc.position.copy(camera.position).addScaledVector(sunDir, 360); sunDisc.lookAt(camera.position);
  SWAY.uTime.value = performance.now() / 1000;
  if (hd) { hd.update(dt, performance.now() / 1000, curDay, focus); hd.render(renderer, scene, camera); } else renderer.render(scene, camera);
  if (settings.fps) { fpsAcc += dt; fpsN++; if (fpsAcc > 0.5) { $('fps').textContent = Math.round(fpsN / fpsAcc) + ' fps · ' + renderer.info.render.calls + ' calls'; fpsAcc = 0; fpsN = 0; } }
}

addEventListener('pagehide', () => { if (net) net.close(); });
// ---------------- boot ----------------
(async function boot() { try {
  note();
  if (NO_GL) setTimeout(() => { $('menuMsg').textContent = 'هذا الجهاز أو المتصفح ما يدعم الرسوم ثلاثية الأبعاد، جرّب من جوال أو متصفح ثاني'; }, 200);
  $('fps').classList.toggle('hidden', !settings.fps);
  A.setVolume(settings.vol);
  await loadTextureManifest(); await Promise.all([loadHumans(), loadModels(), env && env.load()]); buildViewGun(); { const c = document.getElementById('credits'); if (c) c.innerHTML = '3D models from Sketchfab (CC BY 4.0): ' + CREDITS.map(([n, a]) => `${n} by ${a}`).join(' · ') + '<br>Textures: Poly Haven (CC0) and ChatGPT · Sound effects: Kenney and OpenGameArt (CC0) · Music & ambience: Pixabay / Freesound · HDRIs: Poly Haven (CC0)'; } await A.loadMusic(); A.setMusicVolume(settings.music ?? 0.5);
  applyQuality();
  loadWorld('balad');
  requestAnimationFrame(frame);
  window.__game = { hd, makeHunterModel, realHunterPose, scene, camera, renderer, me, R, get world() { return world; }, get H() { return H; }, get net() { return net; }, propObjs, PROP_COUNT, VERSION, keys, loadWorld, setProp, fire, tryTransform, placeDecoy, startPractice, hostStart, show, setLocked(v) { locked = v; }, updateMe, findAimProp };
} catch (e) { console.error(e); fail('start', (e && e.message) + ' ' + String(e && e.stack).split('\n').slice(0, 3).join(' ')); } })();
