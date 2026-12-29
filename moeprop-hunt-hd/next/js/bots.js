// Host-side bots. They live inside the host's game state exactly like remote players:
// the host writes their state into H.states, so every client just sees them as players.
import * as THREE from 'three';
import { moveBody, rayWorld, bodyFree } from './physics.js?v=26';

const rnd = (a, b) => a + Math.random() * (b - a);
const BOT_NAMES = ['بوت سعد', 'بوت نايف', 'بوت ماجد', 'بوت تركي', 'بوت راكان', 'بوت مشعل'];
export function botName(i) { return BOT_NAMES[i % BOT_NAMES.length]; }

// ctx: { H, world, propObjs, footprint, bodyFor, propSize, shot(from, o, pt, hit), taunt(from, p), now }
export function tickBots(dt, ctx) {
  const { H } = ctx;
  if (!H.botState) H.botState = {};
  // the host's actor boxes include the bots' own rendered copies, so bots ignore them
  const actors = ctx.world.actors; ctx.world.actors = [];
  try { tickAll(dt, ctx); } finally { ctx.world.actors = actors; }
}
function tickAll(dt, ctx) {
  const { H } = ctx;
  for (const [id, p] of H.players) {
    if (!p.bot || !(id in H.alive)) continue;
    let b = H.botState[id];
    if (!b) b = H.botState[id] = initBot(id, p.team, ctx);
    if (!b) continue;
    if (!H.alive[id]) continue;
    if (p.team === 'hider') tickHider(b, dt, ctx); else tickHunter(b, dt, ctx);
    writeState(b, ctx);
  }
}

function initBot(id, team, ctx) {
  const { H, world } = ctx;
  const r = (H.roster && H.roster[id]) || { spawn: 0 };
  const list = world.spawns[team]; const sp = list[r.spawn % list.length];
  const b = { id, team, yaw: sp.ry, pitch: 0, t: 0,
    body: { pos: new THREE.Vector3(sp.x + rnd(-0.5, 0.5), sp.y + 0.05, sp.z + rnd(-0.5, 0.5)), vel: new THREE.Vector3(), hw: 0.3, hd: 0.3, h: 1.8, grounded: false },
    q: new THREE.Quaternion(), prop: null, mv: 0 };
  if (team === 'hider') {
    b.prop = ctx.defaultProp; b.q.setFromEuler(new THREE.Euler(0, sp.ry, 0)); sizeBody(b, ctx);
    b.placeAt = rnd(2, Math.max(3, H.hide - 4)); b.tauntT = rnd(18, 40); b.lastHp = H.hp[id]; b.moveT = rnd(24, 48);
  } else {
    b.heading = sp.ry; b.turnT = 0; b.perceiveT = 1; b.propShotT = rnd(4, 8); b.burst = 0; b.fireT = 0; b.lastPos = b.body.pos.clone(); b.stuckT = 0;
  }
  return b;
}
function sizeBody(b, ctx) { const s = ctx.bodyFor(b.prop, b.q); b.body.hw = s.hw; b.body.hd = s.hd; b.body.h = s.h; }

// ---------------- hider ----------------
function pickSpot(b, ctx) {
  const { world, propObjs, H } = ctx;
  const hs = world.spawns.hunter[0];
  const taken = Object.values(H.botState || {}).map(x => x.anchor).filter(Boolean);
  const cands = propObjs.filter(r => r.kind === 'prop' && r.pos && !taken.includes(r) && Math.hypot(r.pos.x - hs.x, r.pos.z - hs.z) > 18);
  for (let tries = 0; tries < 60 && cands.length; tries++) {
    const a = cands[Math.floor(Math.random() * cands.length)];
    const q = a.q.clone();
    const s = ctx.bodyFor(a.id, q);
    const asz = ctx.propSize(a.id), reach = Math.max(asz.x, asz.z) / 2 + Math.max(s.hw, s.hd) + 0.12;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => Math.random() - 0.5);
    for (const [dx, dz] of dirs) {
      const x = a.pos.x + dx * reach, z = a.pos.z + dz * reach, y = a.pos.y;
      if (!bodyFree(world, x, y + 0.02, z, s.hw, s.hd, s.h)) continue;
      const ground = y < 0.1 ? world.heightAt(x, z) : y;
      if (Math.abs(ground - y) > 0.3) continue;
      if (y > 0.1 && bodyFree(world, x, y - 0.15, z, s.hw, s.hd, 0.12)) continue; // nothing to stand on
      return { anchor: a, x, y, z, q, prop: a.id };
    }
  }
  return null;
}
function tickHider(b, dt, ctx) {
  const { H } = ctx;
  b.t += dt;
  if (!b.placed && (b.t > b.placeAt || H.phase === 'seek')) {
    const s = pickSpot(b, ctx);
    if (s) { b.anchor = s.anchor; b.prop = s.prop; b.q.copy(s.q); sizeBody(b, ctx); b.body.pos.set(s.x, s.y, s.z); }
    b.placed = true;
  }
  if (!b.placed) { // wander a little while choosing
    b.body.vel.x = Math.sin(b.t * 0.7 + b.id.length) * 2; b.body.vel.z = Math.cos(b.t * 0.5) * 2; moveBody(ctx.world, b.body, dt); b.mv = 1; return;
  }
  // flee when hurt
  if (H.hp[b.id] < b.lastHp) { b.fleeT = 2.2; b.fleeYaw = Math.random() * Math.PI * 2; }
  b.lastHp = H.hp[b.id];
  // bots obey the stillness rule too: every so often they run a little and take a new shape
  if (H.phase === 'seek' && !(b.fleeT > 0)) {
    b.moveT -= dt;
    if (b.moveT <= 0) {
      let best = 0, bestD = -1;
      for (let i = 0; i < 12; i++) { const y = Math.random() * Math.PI * 2, d = freeAhead(ctx.world, b.body.pos, y, 9); if (d > bestD) { bestD = d; best = y; } }
      b.fleeYaw = best; b.fleeT = rnd(0.7, 1.2); b.reshape = true; b.moveT = rnd(24, 48);
    }
  }
  if (b.fleeT > 0) {
    b.fleeT -= dt;
    b.body.vel.x = -Math.sin(b.fleeYaw) * 7; b.body.vel.z = -Math.cos(b.fleeYaw) * 7;
    const before = b.body.pos.clone(); moveBody(ctx.world, b.body, dt);
    if (before.distanceTo(b.body.pos) < 0.02) b.fleeYaw += 1.3;
    b.mv = 1;
  } else { b.body.vel.set(0, b.body.vel.y, 0); moveBody(ctx.world, b.body, dt); b.mv = 0; if (b.reshape && b.body.grounded) { b.reshape = false; reshape(b, ctx); } }
  if (H.phase === 'seek') {
    b.tauntT -= dt;
    if (b.tauntT <= 0) { b.tauntT = rnd(22, 45); ctx.taunt(b.id, [b.body.pos.x, b.body.pos.y + 0.5, b.body.pos.z]); }
  }
}

function reshape(b, ctx) { // become something that already stands nearby
  const p = b.body.pos;
  const near = ctx.propObjs.filter(r => r.kind === 'prop' && r.pos && r.id !== b.prop && Math.abs(r.pos.y - p.y) < 1.5).sort((x, y) => x.pos.distanceToSquared(p) - y.pos.distanceToSquared(p)).slice(0, 14);
  for (const r of near) {
    const s = ctx.bodyFor(r.id, r.q);
    if (!bodyFree(ctx.world, p.x, p.y + 0.02, p.z, s.hw, s.hd, s.h)) continue;
    b.prop = r.id; b.q.copy(r.q); sizeBody(b, ctx); return;
  }
}

// ---------------- hunter ----------------
const eye = new THREE.Vector3(), dir = new THREE.Vector3(), tgt = new THREE.Vector3();
function los(world, a, b) { dir.subVectors(b, a); const d = dir.length(); dir.normalize(); return rayWorld(world, a, dir, d) >= d - 0.3; }
function freeAhead(world, pos, yaw, dist) { eye.set(pos.x, pos.y + 0.9, pos.z); dir.set(-Math.sin(yaw), 0, -Math.cos(yaw)); return rayWorld(world, eye, dir, dist); }
function targets(ctx) {
  const { H } = ctx, out = [];
  for (const [id, p] of H.players) {
    if (p.team !== 'hider' || !H.alive[id]) continue;
    const st = H.states[id]; if (!st || !st.p) continue;
    const pr = st.pr; const sz = pr ? ctx.propSize(pr) : { y: 1 };
    const moved = p.bot ? (H.botState[id] && H.botState[id].mv) : (H.lastMove && ctx.now - (H.lastMove[id] || -99) < 1.5);
    out.push({ id, pos: new THREE.Vector3(st.p[0], st.p[1] + sz.y * 0.5, st.p[2]), prop: pr, moved });
  }
  return out;
}
function tickHunter(b, dt, ctx) {
  const { H, world } = ctx;
  if (H.phase !== 'seek') { b.body.vel.set(0, b.body.vel.y, 0); moveBody(world, b.body, dt); b.mv = 0; return; }
  b.fireT -= dt; b.perceiveT -= dt; b.propShotT -= dt; b.turnT -= dt;
  // engaged: turn to target and fire a burst
  if (b.burst > 0 && b.target) {
    const st = targets(ctx).find(t => t.id === b.target);
    if (!st) { b.burst = 0; b.target = null; }
    else {
      b.yaw = Math.atan2(-(st.pos.x - b.body.pos.x), -(st.pos.z - b.body.pos.z));
      b.body.vel.set(0, b.body.vel.y, 0); moveBody(world, b.body, dt); b.mv = 0;
      if (b.fireT <= 0) {
        b.fireT = 0.32; b.burst--;
        const o = [b.body.pos.x, b.body.pos.y + 1.4, b.body.pos.z];
        const d = b.body.pos.distanceTo(st.pos);
        const hitP = Math.max(0.2, 0.68 - d * 0.025);
        if (Math.random() < hitP) ctx.shot(b.id, o, [st.pos.x, st.pos.y, st.pos.z], { kind: 'player', id: st.id });
        else ctx.shot(b.id, o, [st.pos.x + rnd(-0.8, 0.8), st.pos.y + rnd(-0.3, 0.6), st.pos.z + rnd(-0.8, 0.8)], { kind: 'none' });
      }
      return;
    }
  }
  // perceive
  if (b.perceiveT <= 0) {
    b.perceiveT = 0.9;
    eye.set(b.body.pos.x, b.body.pos.y + 1.6, b.body.pos.z);
    for (const t of targets(ctx)) {
      const d = eye.distanceTo(t.pos); if (d > 16) continue;
      const fwdDot = (-(Math.sin(b.yaw)) * (t.pos.x - eye.x) + -(Math.cos(b.yaw)) * (t.pos.z - eye.z)) / Math.max(0.1, Math.hypot(t.pos.x - eye.x, t.pos.z - eye.z));
      if (fwdDot < 0.2 && d > 4) continue; // not in front
      if (!los(world, eye, t.pos)) continue;
      let sus = 0.1;
      if (t.moved) sus += 0.55;
      if (t.prop && !ctx.propObjs.some(r => r.kind === 'prop' && r.id === t.prop && r.pos.distanceTo(t.pos) < 3.5)) sus += 0.25;
      if (d < 6) sus += 0.15;
      if (Math.random() < sus) { b.target = t.id; b.burst = 3; b.fireT = 0.25; return; }
    }
  }
  // random shot at a suspicious real prop
  if (b.propShotT <= 0) {
    b.propShotT = rnd(3.5, 7);
    if (Math.random() < 0.4) {
      eye.set(b.body.pos.x, b.body.pos.y + 1.6, b.body.pos.z);
      const near = ctx.propObjs.filter(r => r.kind === 'prop' && r.pos && r.pos.distanceTo(b.body.pos) < 10 && Math.abs(r.pos.y - b.body.pos.y) < 2);
      const r = near[Math.floor(Math.random() * near.length)];
      if (r) {
        tgt.set(r.pos.x, r.pos.y + Math.min(1, ctx.propSize(r.id).y * 0.5), r.pos.z);
        if (los(world, eye, tgt)) { b.yaw = Math.atan2(-(tgt.x - eye.x), -(tgt.z - eye.z)); ctx.shot(b.id, [eye.x, eye.y - 0.2, eye.z], [tgt.x, tgt.y, tgt.z], { kind: 'prop', mt: ctx.hitSound(r.id) }); }
      }
    }
  }
  // move: head toward a taunt if heard, else wander with obstacle avoidance
  const it = H.botInterest && ctx.now < H.botInterest.until ? H.botInterest.p : null;
  if (it && b.turnT <= 0 && Math.hypot(it[0] - b.body.pos.x, it[2] - b.body.pos.z) > 3) { b.heading = Math.atan2(-(it[0] - b.body.pos.x), -(it[2] - b.body.pos.z)); b.turnT = 1.2; }
  if (freeAhead(world, b.body.pos, b.heading, 1.6) < 1.5 || b.stuckT > 0.8 || (b.turnT <= -6 && Math.random() < 0.02)) {
    let best = b.heading, bestD = -1;
    for (let i = 0; i < 10; i++) { const h = b.heading + (Math.random() - 0.5) * Math.PI * 2; const d = freeAhead(world, b.body.pos, h, 8); if (d > bestD) { bestD = d; best = h; } }
    b.heading = best; b.stuckT = 0; b.turnT = 0.8;
  }
  const sp = 3.8;
  b.body.vel.x = -Math.sin(b.heading) * sp; b.body.vel.z = -Math.cos(b.heading) * sp;
  moveBody(world, b.body, dt);
  // stuck detection
  if (b.body.pos.distanceTo(b.lastPos) < sp * dt * 0.3) b.stuckT += dt; else b.stuckT = 0;
  b.lastPos.copy(b.body.pos);
  let dy = b.heading - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); b.yaw += dy * Math.min(1, dt * 6);
  b.mv = 1;
}

function writeState(b, ctx) {
  const { H } = ctx, p = b.body.pos;
  let pos = [p.x, p.y, p.z], q = [0, 0, 0, 1];
  if (b.team === 'hider' && b.prop) {
    const f = ctx.footprint(ctx.propSize(b.prop), b.q);
    pos = [p.x - f.cx, p.y - f.y0, p.z - f.cz]; q = [b.q.x, b.q.y, b.q.z, b.q.w];
  }
  const prev = H.states[b.id];
  if (prev && prev.pr && b.prop && prev.pr !== b.prop && H.alive[b.id]) {
    const nm = ctx.maxHpFor(b.prop), om = H.maxHp[b.id] || nm; H.hp[b.id] = Math.max(1, Math.round(H.hp[b.id] / om * nm)); H.maxHp[b.id] = nm; b.lastHp = H.hp[b.id];
  }
  H.states[b.id] = { p: pos, y: b.yaw, pi: b.pitch, pr: b.team === 'hider' ? b.prop : null, q, mv: b.mv };
}
