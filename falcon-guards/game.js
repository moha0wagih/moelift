// Falcon Guards — AR table tank battle (Battle City style)
// Designed by Mohammed Wagih
import * as THREE from './lib/three.module.min.js';

const VERSION = '1.1';
const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
const FORCE_SIM = params.has('sim');
const NET_LOCAL = params.get('net') === 'local';

/* ============================================================
   Constants
============================================================ */
const COLS = 13;
const TANK_SPEED = 2.6;          // tiles / s
const BULLET_SPEED = 9;          // tiles / s
const FIRE_CD = 0.32;
const RESPAWN_T = 2.2;
const SHIELD_T = 2.6;
const LIVES = 3;
const HALF = 0.44;               // tank half size (tiles)
const DIRV = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // 0 = away from player 0
const DIR_ANG = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const TEAM = [0x3E8BFF, 0xFF4D4F];
const TEAM_CSS = ['#3E8BFF', '#FF4D4F'];
const EMPTY = 0, BRICK = 1, STEEL = 2;

/* ============================================================
   Small helpers
============================================================ */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng32(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const store = {
  get(k, d) { try { const v = localStorage.getItem('fg_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('fg_' + k, JSON.stringify(v)); } catch (e) { } }
};
let toastT = 0;
function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
}
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
}
function hideScreens() { document.querySelectorAll('.screen').forEach(s => s.classList.remove('on')); }

/* ============================================================
   Map generation (point-symmetric so both sides are fair)
   layout: 'versus' | 'solo' (stages, one falcon) | 'coop' (stages, two falcons)
============================================================ */
function genMap(C, R, seed, layout = 'versus', extraSteel = 0) {
  const W = C * 2, H = R * 2, cells = new Uint8Array(W * H), rnd = rng32(seed);
  const set = (i, j, v) => {
    if (i < 0 || j < 0 || i >= W || j >= H) return;
    cells[j * W + i] = v; cells[(H - 1 - j) * W + (W - 1 - i)] = v;
  };
  const tile = (tc, tr, v) => { set(tc * 2, tr * 2, v); set(tc * 2 + 1, tr * 2, v); set(tc * 2, tr * 2 + 1, v); set(tc * 2 + 1, tr * 2 + 1, v); };
  const one = (tc, tr, v) => { for (const [i, j] of [[tc * 2, tr * 2], [tc * 2 + 1, tr * 2], [tc * 2, tr * 2 + 1], [tc * 2 + 1, tr * 2 + 1]]) if (i >= 0 && j >= 0 && i < W && j < H) cells[j * W + i] = v; };
  const mid = (R - 1) / 2;
  const ec = Math.floor(C / 2);
  for (let tc = 1; tc < C - 1; tc += 2) {
    if (tc >= ec - 1 && tc <= ec + 1) continue;
    for (let tr = 2; tr < mid; tr++) if (rnd() < 0.74) tile(tc, tr, BRICK);
  }
  for (let tc = 0; tc < C; tc++) for (let tr = 2; tr < mid; tr++) {
    if (tc % 2 === 0 && rnd() < 0.16) { set(tc * 2, tr * 2 + 1, BRICK); set(tc * 2 + 1, tr * 2 + 1, BRICK); }
  }
  for (let tc = 0; tc < C; tc++) {
    if (tc === ec) { tile(tc, mid, STEEL); continue; }
    if (tc === 0) { set(0, mid * 2, STEEL); set(1, mid * 2, STEEL); continue; }
    if ((tc === 2 || tc === 3 || tc === C - 3 || tc === C - 4) && rnd() < 0.85) tile(tc, mid, BRICK);
  }
  for (let tr = 2; tr < mid; tr++) if (rnd() < 0.5) { set(ec * 2, tr * 2, BRICK); set(ec * 2 + 1, tr * 2, BRICK); }
  // harder stages: extra steel blocks (never in the lanes next to the forts)
  for (let k = 0; k < extraSteel; k++) {
    const tc = Math.floor(rnd() * C), tr = 2 + Math.floor(rnd() * Math.max(1, mid - 2));
    if (tc >= ec - 1 && tc <= ec + 1) continue;
    if (rnd() < 0.5) tile(tc, tr, STEEL); else { set(tc * 2, tr * 2, STEEL); set(tc * 2 + 1, tr * 2, STEEL); }
  }
  for (let tc = 1; tc <= 4; tc++) for (let tr = 0; tr <= 1; tr++) tile(tc, tr, EMPTY);
  for (let j = 0; j < 4; j++) { set(ec * 2 - 2, j, EMPTY); set(ec * 2 - 1, j, EMPTY); set(ec * 2 + 2, j, EMPTY); set(ec * 2 + 3, j, EMPTY); }
  for (let i = ec * 2 - 1; i <= ec * 2 + 2; i++) for (let j = 0; j <= 2; j++) {
    const inside = i >= ec * 2 && i <= ec * 2 + 1 && j <= 1;
    set(i, j, inside ? EMPTY : BRICK);
  }
  if (layout === 'solo') {
    // no far fort: the whole far edge becomes the enemy gate
    for (let tc = 0; tc < C; tc++) for (let tr = R - 2; tr < R; tr++) one(tc, tr, EMPTY);
  } else if (layout === 'coop') {
    // enemies come in from both side edges of the centre row
    for (const tc of [0, 1, C - 2, C - 1]) one(tc, mid, EMPTY);
  }
  return cells;
}

/* ============================================================
   Stages: enemy kinds and difficulty curve
============================================================ */
const KINDS = {
  basic: { speed: 1.45, bullet: 7.5, hp: 1, color: 0x9aa3ab },
  fast: { speed: 3.3, bullet: 8, hp: 1, color: 0xd8b75a },
  power: { speed: 2.1, bullet: 13, hp: 1, color: 0x9b74e0 },
  armor: { speed: 1.6, bullet: 9, hp: 4, color: 0x5f9a62 }
};
const KIND_IDS = ['basic', 'fast', 'power', 'armor'];
function stageSpec(s, players) {
  const total = Math.min(28, 6 + s * 2 + (players === 2 ? 4 : 0));
  const w = { basic: Math.max(1, 8 - s), fast: s >= 2 ? 1 + s * 0.6 : 0, power: s >= 3 ? 0.8 + s * 0.5 : 0, armor: s >= 4 ? 0.5 + (s - 3) * 0.6 : 0 };
  const rnd = rng32(s * 7919 + 13), list = [];
  const sum = Object.values(w).reduce((a, b) => a + b, 0);
  for (let i = 0; i < total; i++) {
    let r = rnd() * sum, k = 'basic';
    for (const [n, v] of Object.entries(w)) { if (r < v) { k = n; break; } r -= v; }
    list.push(k);
  }
  return {
    queue: list,
    maxField: Math.min(6, 2 + Math.floor(s / 3) + (players === 2 ? 1 : 0)),
    ai: Math.min(1, 0.12 + s * 0.08),
    speedMul: Math.min(1.35, 1 + s * 0.035),
    steel: Math.min(10, s + 1),
    gap: Math.max(0.8, 2.6 - s * 0.15)
  };
}

/* ============================================================
   Match simulation (runs on the host only)
   opts: { mode: 'versus'|'stages', players: 1|2, bot: bool, stage, lives:[a,b] }
============================================================ */
class Match {
  constructor(R, seed, opts) {
    this.opts = opts; this.C = COLS; this.R = R; this.W = COLS * 2; this.H = R * 2; this.seed = seed;
    this.layout = opts.mode === 'versus' ? 'versus' : (opts.players === 2 ? 'coop' : 'solo');
    this.spec = opts.mode === 'stages' ? stageSpec(opts.stage, opts.players) : null;
    this.cells = genMap(COLS, R, seed, this.layout, this.spec ? this.spec.steel : 0);
    const ex = Math.floor(COLS / 2) + 0.5;
    this.eagles = [{ x: ex, z: 0.5, alive: true, present: true }, { x: COLS - ex, z: R - 0.5, alive: true, present: this.layout !== 'solo' }];
    const humans = opts.mode === 'versus' ? 2 : opts.players;
    const lives = opts.lives || [LIVES, LIVES];
    this.tanks = [];
    for (let i = 0; i < humans; i++) this.tanks.push(this.mkTank(i, 'p', 'player', lives[i]));
    this.bullets = []; this.bid = 1; this.events = []; this.cellEv = []; this.over = null;
    this.inputs = [{ dir: -1, fire: false }, { dir: -1, fire: false }];
    this.bots = [];
    if (opts.mode === 'versus' && opts.bot) this.bots.push(new Bot(this, this.tanks[1], { ai: 0.6, versus: true }));
    this.nextId = 10; this.spawnT = 1.2; this.spawnK = 0;
    this.queue = this.spec ? this.spec.queue.slice() : [];
    this.killed = 0;
  }
  mkTank(id, team, kind, lives) {
    return { id, team, kind, x: 0, z: 0, dir: 0, alive: false, lives, shield: 0, cd: 0, respawn: 0.01, moving: false, stuck: 0, hp: 1, flash: 0 };
  }
  spawnPoint(id) { return id === 0 ? { x: 3.5, z: 0.5, dir: 0 } : { x: COLS - 3.5, z: this.R - 0.5, dir: 2 }; }
  enemyGates() {
    if (this.layout === 'solo') return [{ x: 0.5, z: this.R - 0.5, dir: 2 }, { x: COLS / 2, z: this.R - 0.5, dir: 2 }, { x: COLS - 0.5, z: this.R - 0.5, dir: 2 }];
    const mz = (this.R - 1) / 2 + 0.5;
    return [{ x: 0.5, z: mz, dir: 1 }, { x: COLS - 0.5, z: mz, dir: 3 }];
  }
  cell(i, j) { if (i < 0 || j < 0 || i >= this.W || j >= this.H) return STEEL; return this.cells[j * this.W + i]; }
  free(x, z, self) {
    if (x - HALF < 0 || z - HALF < 0 || x + HALF > this.C || z + HALF > this.R) return false;
    const i0 = Math.floor((x - HALF) * 2), i1 = Math.floor((x + HALF) * 2 - 1e-6);
    const j0 = Math.floor((z - HALF) * 2), j1 = Math.floor((z + HALF) * 2 - 1e-6);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (this.cell(i, j) !== EMPTY) return false;
    for (const e of this.eagles) if (e.present && Math.abs(e.x - x) < 0.5 + HALF - 0.02 && Math.abs(e.z - z) < 0.5 + HALF - 0.02) return false;
    for (const t of this.tanks) if (t.id !== self && t.alive && Math.abs(t.x - x) < HALF * 2 && Math.abs(t.z - z) < HALF * 2) return false;
    return true;
  }
  setCell(i, j, v) { const k = j * this.W + i; if (this.cells[k] === v) return; this.cells[k] = v; this.cellEv.push([k, v]); }
  enemiesLeft() { return this.queue.length + this.tanks.filter(t => t.team === 'e' && t.alive).length; }
  step(dt) {
    if (this.over) return;
    if (this.spec) this.spawnEnemies(dt);
    for (const b of this.bots) b.input = b.think(dt);
    for (const t of this.tanks) {
      const inp = t.team === 'p' ? (this.bots.find(b => b.t === t) ? this.bots.find(b => b.t === t).input : this.inputs[t.id]) : (t.bot ? t.bot.input : null);
      this.stepTank(t, dt, inp || { dir: -1, fire: false });
    }
    this.stepBullets(dt);
    // remove dead enemies
    if (this.spec) {
      this.tanks = this.tanks.filter(t => t.team !== 'e' || t.alive);
      this.bots = this.bots.filter(b => b.t.team !== 'e' || b.t.alive);
      if (!this.over && this.enemiesLeft() === 0) this.over = { result: 'clear', stage: this.opts.stage };
    }
  }
  spawnEnemies(dt) {
    this.spawnT -= dt;
    const onField = this.tanks.filter(t => t.team === 'e').length;
    if (this.spawnT > 0 || !this.queue.length || onField >= this.spec.maxField) return;
    const gates = this.enemyGates();
    for (let k = 0; k < gates.length; k++) {
      const g = gates[(this.spawnK + k) % gates.length];
      if (!this.free(g.x, g.z, -1)) continue;
      const kind = this.queue.shift(), K = KINDS[kind];
      const t = this.mkTank(this.nextId++, 'e', kind, 1);
      Object.assign(t, { x: g.x, z: g.z, dir: g.dir, alive: true, hp: K.hp, shield: 0, cd: 0.8 });
      t.speed = K.speed * this.spec.speedMul; t.bspeed = K.bullet;
      t.bot = new Bot(this, t, { ai: this.spec.ai });
      this.tanks.push(t); this.bots.push(t.bot);
      this.events.push(['warp', g.x, g.z]);
      this.spawnK = (this.spawnK + k + 1) % gates.length;
      this.spawnT = this.spec.gap;
      return;
    }
    this.spawnT = 0.3;
  }
  stepTank(t, dt, inp) {
    if (!t.alive) {
      if (t.team !== 'p' || t.lives <= 0) return;
      t.respawn -= dt;
      if (t.respawn <= 0) {
        const p = this.spawnPoint(t.id);
        if (this.free(p.x, p.z, t.id)) { Object.assign(t, p, { alive: true, shield: SHIELD_T, cd: 0.4 }); this.events.push(['spawn', t.x, t.z, t.id]); }
      }
      return;
    }
    t.shield = Math.max(0, t.shield - dt); t.cd = Math.max(0, t.cd - dt); t.flash = Math.max(0, t.flash - dt);
    t.moving = false;
    if (inp.dir >= 0) {
      const nd = inp.dir;
      if (nd !== t.dir) {
        if ((nd & 1) !== (t.dir & 1)) {
          if ((nd & 1) === 0) { const sx = Math.round(t.x * 2) / 2; if (this.free(sx, t.z, t.id)) t.x = sx; }
          else { const sz = Math.round(t.z * 2) / 2; if (this.free(t.x, sz, t.id)) t.z = sz; }
        }
        t.dir = nd;
      }
      const [dx, dz] = DIRV[nd];
      let d = (t.speed || TANK_SPEED) * dt;
      const ox = t.x, oz = t.z;
      for (let k = 0; k < 6 && d > 1e-4; k++) {
        if (this.free(t.x + dx * d, t.z + dz * d, t.id)) { t.x += dx * d; t.z += dz * d; break; }
        d *= 0.5;
      }
      t.moving = (t.x !== ox || t.z !== oz);
      t.stuck = t.moving ? 0 : t.stuck + dt;
    } else t.stuck = 0;
    if (inp.fire && t.cd <= 0 && !this.bullets.some(b => b.o === t.id)) {
      const [dx, dz] = DIRV[t.dir];
      this.bullets.push({ id: this.bid++, o: t.id, team: t.team, sp: t.bspeed || BULLET_SPEED, x: t.x + dx * 0.45, z: t.z + dz * 0.45, dir: t.dir });
      t.cd = t.team === 'e' ? 0.5 : FIRE_CD;
      this.events.push(['shot', t.x + dx * 0.5, t.z + dz * 0.5, t.id, t.dir]);
    }
  }
  hitTank(t, b) {
    if (t.shield > 0) { this.events.push(['steel', b.x, b.z]); return; }
    if (t.team === 'e') {
      t.hp--;
      if (t.hp > 0) { t.flash = 0.25; this.events.push(['steel', b.x, b.z]); return; }
      t.alive = false; this.killed++;
      this.events.push(['boom', t.x, t.z, -1]);
      return;
    }
    t.alive = false; t.lives--; t.respawn = RESPAWN_T;
    this.events.push(['boom', t.x, t.z, t.id]);
    if (this.opts.mode === 'versus') { if (t.lives <= 0) this.finish({ winner: 1 - t.id, reason: 'tanks' }); }
    else if (this.tanks.filter(q => q.team === 'p').every(q => q.lives <= 0)) this.finish({ result: 'fail', reason: 'tanks', stage: this.opts.stage });
  }
  stepBullets(dt) {
    const dead = new Set();
    for (const b of this.bullets) {
      const [dx, dz] = DIRV[b.dir];
      let left = b.sp * dt;
      while (left > 0 && !dead.has(b)) {
        const s = Math.min(0.1, left); left -= s;
        b.x += dx * s; b.z += dz * s;
        if (b.x < 0 || b.z < 0 || b.x > this.C || b.z > this.R) { dead.add(b); this.events.push(['spark', clamp(b.x, 0, this.C), clamp(b.z, 0, this.R)]); break; }
        let c1, c2;
        if (dz !== 0) { const a = Math.round(b.x * 2), j = Math.floor(b.z * 2); c1 = [a - 1, j]; c2 = [a, j]; }
        else { const a = Math.round(b.z * 2), i = Math.floor(b.x * 2); c1 = [i, a - 1]; c2 = [i, a]; }
        const v1 = this.cell(c1[0], c1[1]), v2 = this.cell(c2[0], c2[1]);
        const inB = (i, j) => i >= 0 && j >= 0 && i < this.W && j < this.H;
        if ((v1 !== EMPTY && inB(...c1)) || (v2 !== EMPTY && inB(...c2))) {
          let broke = false;
          if (v1 === BRICK) { this.setCell(c1[0], c1[1], EMPTY); broke = true; }
          if (v2 === BRICK) { this.setCell(c2[0], c2[1], EMPTY); broke = true; }
          this.events.push([broke ? 'brick' : 'steel', b.x, b.z]);
          dead.add(b); break;
        }
        for (const t of this.tanks) {
          if (!t.alive || t.id === b.o) continue;
          if (Math.abs(t.x - b.x) < HALF && Math.abs(t.z - b.z) < HALF) {
            dead.add(b);
            // same team: no damage (co-op friendly fire and enemy crossfire are harmless)
            if (t.team === b.team && this.opts.mode !== 'versus') { this.events.push(['spark', b.x, b.z]); break; }
            this.hitTank(t, b);
            break;
          }
        }
        if (dead.has(b)) break;
        for (let e = 0; e < 2; e++) {
          const E = this.eagles[e];
          if (E.present && E.alive && Math.abs(E.x - b.x) < 0.5 && Math.abs(E.z - b.z) < 0.5) {
            dead.add(b); E.alive = false; this.events.push(['eagle', E.x, E.z, e]);
            if (this.opts.mode === 'versus') this.finish({ winner: 1 - e, reason: b.o === e ? 'own' : 'eagle' });
            else this.finish({ result: 'fail', reason: 'eagle', stage: this.opts.stage });
            break;
          }
        }
      }
    }
    for (let a = 0; a < this.bullets.length; a++) for (let c = a + 1; c < this.bullets.length; c++) {
      const A = this.bullets[a], B = this.bullets[c];
      if (!dead.has(A) && !dead.has(B) && A.o !== B.o && (A.team !== B.team || this.opts.mode === 'versus') && Math.hypot(A.x - B.x, A.z - B.z) < 0.3) { dead.add(A); dead.add(B); this.events.push(['spark', (A.x + B.x) / 2, (A.z + B.z) / 2]); }
    }
    if (dead.size) this.bullets = this.bullets.filter(b => !dead.has(b));
  }
  finish(o) { if (!this.over) this.over = o; }
  snapshot() {
    const r = v => Math.round(v * 1000) / 1000;
    return {
      tk: this.tanks.map(t => [t.id, r(t.x), r(t.z), t.dir, t.alive ? 1 : 0, t.shield > 0 ? 1 : 0, t.lives, t.moving ? 1 : 0, t.team === 'e' ? KIND_IDS.indexOf(t.kind) : -1, t.flash > 0 ? 1 : 0, t.hp]),
      b: this.bullets.map(b => [b.id, r(b.x), r(b.z), b.dir, b.sp]),
      e: this.eagles.map(e => e.present ? (e.alive ? 1 : 0) : -1),
      left: this.spec ? this.enemiesLeft() : -1,
      over: this.over
    };
  }
}

/* ============================================================
   Bot: drives the practice opponent and every enemy tank
============================================================ */
class Bot {
  constructor(m, t, o) { this.m = m; this.t = t; this.o = o; this.tt = Math.random() * 0.5; this.dir = t.dir; this.input = { dir: -1, fire: false }; }
  ahead(x, z) {
    const t = this.t, [dx, dz] = DIRV[t.dir];
    if (dz !== 0) return Math.abs(x - t.x) < 0.4 && Math.sign(z - t.z) === dz;
    return Math.abs(z - t.z) < 0.4 && Math.sign(x - t.x) === dx;
  }
  think(dt) {
    const m = this.m, me = this.t, ai = this.o.ai;
    if (!me.alive) return { dir: -1, fire: false };
    const foes = m.tanks.filter(q => q.alive && (this.o.versus ? q.id !== me.id : q.team === 'p'));
    const goals = this.o.versus ? [m.eagles[1 - me.id]] : m.eagles.filter(e => e.present && e.alive);
    let goal = goals[0];
    if (goals.length > 1) goal = goals.reduce((a, e) => Math.abs(e.x - me.x) + Math.abs(e.z - me.z) < Math.abs(a.x - me.x) + Math.abs(a.z - me.z) ? e : a);
    const own = this.o.versus ? m.eagles[me.id] : null;
    const aligned = o => o && (Math.abs(o.x - me.x) < 0.35 || Math.abs(o.z - me.z) < 0.35);
    const faceTo = o => Math.abs(o.x - me.x) < 0.35 ? (o.z > me.z ? 0 : 2) : (o.x > me.x ? 1 : 3);
    this.tt -= dt;
    if (this.tt <= 0) {
      this.tt = (0.65 - 0.4 * ai) * (0.6 + Math.random() * 0.8);
      const foe = foes.find(aligned);
      if (foe && Math.random() < 0.45 + 0.5 * ai) this.dir = faceTo(foe);
      else if (goal && aligned(goal) && Math.random() < 0.5 + 0.45 * ai) this.dir = faceTo(goal);
      else if (goal) {
        // chase a player sometimes, otherwise head for the falcon
        const roll = Math.random();
        const tgt = roll > 0.3 + 0.6 * ai ? { x: Math.random() * m.C, z: Math.random() * m.R } // wander
          : (foes.length && roll < 0.12 + 0.25 * ai) ? foes[Math.floor(Math.random() * foes.length)] : goal;
        const dx = tgt.x - me.x, dz = tgt.z - me.z;
        const prefer = Math.abs(dz) > Math.abs(dx) ? (dz > 0 ? 0 : 2) : (dx > 0 ? 1 : 3);
        const other = Math.abs(dz) > Math.abs(dx) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 0 : 2);
        const rr = Math.random();
        this.dir = rr < 0.5 + 0.2 * ai ? prefer : rr < 0.85 ? other : Math.floor(Math.random() * 4);
      }
    }
    let fire = false;
    if (me.stuck > 0.25) { fire = true; if (me.stuck > 0.9) { this.dir = Math.floor(Math.random() * 4); me.stuck = 0; } }
    if (foes.some(f => this.ahead(f.x, f.z))) fire = Math.random() < 0.3 + 0.7 * ai;
    if (goal && this.ahead(goal.x, goal.z)) fire = true;
    if (Math.random() < 0.01 + 0.03 * ai) fire = true;
    if (own && own.alive && this.ahead(own.x, own.z)) fire = false;
    // reaction time: weaker bots pull the trigger less often
    this.fcd = (this.fcd || 0) - dt;
    if (fire) { if (this.fcd > 0) fire = false; else this.fcd = (1.1 - 0.85 * ai) * (0.7 + Math.random() * 0.6); }
    return { dir: this.dir, fire };
  }
}

/* ============================================================
   Networking: PeerJS (real phones) or BroadcastChannel (?net=local, testing)
============================================================ */
class Net {
  constructor() { this.onmsg = null; this.onopen = null; this.onclose = null; this.onerror = null; this.open = false; }
  host(code) {
    if (NET_LOCAL) return this._local(code, true);
    this.peer = new Peer('falconguards-' + code, { debug: 0 });
    this.peer.on('open', () => this.onready && this.onready());
    this.peer.on('connection', c => {
      if (this.conn && this.open) { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); }); return; }
      this._bind(c);
    });
    this.peer.on('error', e => this.onerror && this.onerror(e.type || 'error'));
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) { } });
  }
  join(code) {
    if (NET_LOCAL) return this._local(code, false);
    this.peer = new Peer({ debug: 0 });
    this.peer.on('open', () => this._bind(this.peer.connect('falconguards-' + code, { reliable: true })));
    this.peer.on('error', e => this.onerror && this.onerror(e.type || 'error'));
  }
  _bind(c) {
    this.conn = c;
    c.on('open', () => { this.open = true; this.onopen && this.onopen(); });
    c.on('data', d => this.onmsg && this.onmsg(d));
    c.on('close', () => { if (this.conn === c) { this.open = false; this.onclose && this.onclose(); } });
    c.on('error', () => { });
  }
  _local(code, isHost) {
    this.bc = new BroadcastChannel('fg-' + code);
    const me = isHost ? 'H' : 'G', other = isHost ? 'G' : 'H';
    this.bc.onmessage = ev => {
      const m = ev.data; if (m.to !== me) return;
      if (m.hello) { if (!this.open) { this.open = true; this.bc.postMessage({ to: other, hello: 1 }); this.onopen && this.onopen(); } return; }
      if (m.bye) { this.open = false; this.onclose && this.onclose(); return; }
      this.onmsg && this.onmsg(m.d);
    };
    this._lsend = d => this.bc.postMessage({ to: other, d });
    if (isHost) setTimeout(() => this.onready && this.onready(), 50);
    else this.bc.postMessage({ to: other, hello: 1 });
  }
  send(d) {
    if (!this.open) return;
    if (this._lsend) return this._lsend(d);
    try { this.conn.send(d); } catch (e) { }
  }
  close() {
    try { if (this.bc) { this.bc.postMessage({ to: 'H', bye: 1 }); this.bc.postMessage({ to: 'G', bye: 1 }); this.bc.close(); } } catch (e) { }
    try { this.conn && this.conn.close(); } catch (e) { }
    try { this.peer && this.peer.destroy(); } catch (e) { }
    this.open = false; this.conn = null; this.peer = null; this.bc = null; this._lsend = null;
  }
}

/* ============================================================
   Sound effects (short synthesized SFX only, no music)
============================================================ */
const Sfx = {
  ctx: null, on: store.get('sound', true),
  init() { if (this.ctx) return; try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } },
  noise(dur, f0, f1, vol, type = 'lowpass') {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, c.currentTime); f.frequency.exponentialRampToValueAtTime(f1, c.currentTime + dur);
    const g = c.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(c.destination); s.start();
  },
  tone(freq, dur, vol, type = 'sine', slide) {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + dur);
  },
  shot() { this.noise(0.12, 2400, 300, 0.25); this.tone(220, 0.1, 0.12, 'square', 90); },
  brick() { this.noise(0.18, 1400, 200, 0.22); },
  steel() { this.tone(1800, 0.12, 0.06, 'triangle', 1200); },
  boom() { this.noise(0.9, 900, 40, 0.5); this.tone(70, 0.6, 0.3, 'sine', 30); },
  beep(hi) { this.tone(hi ? 880 : 520, 0.16, 0.12, 'sine'); }
};

/* ============================================================
   Procedural textures
============================================================ */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
const TEX = {};
function makeTextures() {
  TEX.brick = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#6b4a3a'; g.fillRect(0, 0, w, h);
    const rows = 4, bh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * w / 4;
      for (let k = -1; k < 3; k++) {
        const x = k * w / 2 + off;
        const l = 38 + Math.random() * 10;
        g.fillStyle = `hsl(${12 + Math.random() * 8},${46 + Math.random() * 10}%,${l}%)`;
        g.fillRect(x + 3, r * bh + 3, w / 2 - 6, bh - 6);
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 3, r * bh + 3, w / 2 - 6, 3);
      }
    }
  });
  TEX.steel = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#c9d1da'); gr.addColorStop(1, '#7e8894');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(16, 16, w - 32, 10);
    g.fillStyle = '#5c6570';
    for (const [x, y] of [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  });
  TEX.tread = canvasTex(32, 128, (g, w, h) => {
    g.fillStyle = '#1b1d20'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#34383d'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 7);
  }, true);
  TEX.glow = canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,230,160,.9)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  TEX.wood = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#c8a06a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      g.strokeStyle = `rgba(${120 + Math.random() * 40},${80 + Math.random() * 30},40,${0.08 + Math.random() * 0.12})`;
      g.lineWidth = 1 + Math.random() * 3; g.beginPath();
      const y = Math.random() * h; g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 4);
      g.stroke();
    }
  }, true);
}

/* ============================================================
   Renderer / scene
============================================================ */
const canvas = $('#gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
catch (e) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('on'));
  const d = document.createElement('div'); d.className = 'screen bgdim on';
  d.innerHTML = '<div class="panel"><h2 class="title" style="font-size:30px">المتصفح ما يدعم الرسم ثلاثي الأبعاد</h2><p class="sub">افتح الرابط في Safari على الآيفون.</p></div>';
  document.body.appendChild(d); throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.03, 20);
scene.add(new THREE.HemisphereLight(0xf2f6ff, 0x4a3b2c, 1.15));
makeTextures();

let simMode = false;      // no camera / desktop
let simTable = null;      // wooden table mesh for sim mode

function resize() {
  const W = innerWidth, H = innerHeight;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.fov = computeFov(W, H);
  camera.updateProjectionMatrix();
}
function computeFov(W, H) {
  if (simMode) return W > H ? 48 : 66;
  const v = $('#cam'); const vw = v.videoWidth || 1280, vh = v.videoHeight || 720;
  const longFov = THREE.MathUtils.degToRad(settings.fov);
  const f = (Math.max(vw, vh) / 2) / Math.tan(longFov / 2);
  const k = Math.max(W / vw, H / vh);
  return THREE.MathUtils.radToDeg(2 * Math.atan((H / k / 2) / f));
}
const settings = { fov: store.get('fov', 66), h: store.get('camh', 45) };
addEventListener('resize', resize);

/* ============================================================
   Device orientation (rotation-only tracking)
============================================================ */
const ori = { a: 0, b: 0, g: 0, got: false };
const _e = new THREE.Euler(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)), _z = new THREE.Vector3(0, 0, 1);
addEventListener('deviceorientation', e => {
  if (e.alpha === null && e.beta === null) return;
  ori.a = e.alpha || 0; ori.b = e.beta || 0; ori.g = e.gamma || 0; ori.got = true;
});
function screenAngle() {
  const a = (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (window.orientation || 0);
  return THREE.MathUtils.degToRad(a);
}
function updateCameraFromSensors() {
  const d = THREE.MathUtils.degToRad;
  _e.set(d(ori.b), d(ori.a), -d(ori.g), 'YXZ');
  camera.quaternion.setFromEuler(_e);
  camera.quaternion.multiply(_q1);
  camera.quaternion.multiply(_q0.setFromAxisAngle(_z, -screenAngle()));
  camera.position.set(0, 0, 0);
}
// virtual board: frame the whole board from the player's side, at any screen shape
const _fitV = new THREE.Vector3();
function setSimCamera() {
  const portrait = innerHeight > innerWidth;
  const elev = THREE.MathUtils.degToRad(portrait ? 72 : 54);
  const c = table.A.clone().addScaledVector(table.x, table.w / 2).addScaledVector(table.d, table.dd / 2);
  const back = table.d.clone().negate();
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => table.A.clone().addScaledVector(table.x, table.w * u).addScaledVector(table.d, table.dd * v));
  const top = portrait ? 0.76 : 0.74, bottom = portrait ? -0.5 : -0.96, side = portrait ? 0.96 : 0.6;
  let lo = 0.2, hi = 6;
  const place = dist => {
    camera.position.copy(c).addScaledVector(back, Math.cos(elev) * dist).addScaledVector(UP, Math.sin(elev) * dist);
    camera.lookAt(c.x, c.y, c.z); camera.updateMatrixWorld();
  };
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2; place(mid);
    const ok = corners.every(p => { _fitV.copy(p).project(camera); return Math.abs(_fitV.x) <= side && _fitV.y <= top && _fitV.y >= bottom; });
    if (ok) hi = mid; else lo = mid;
  }
  place(hi);
}

/* ============================================================
   Table frame (from calibration) and arena placement
============================================================ */
const UP = new THREE.Vector3(0, 1, 0);
const table = { ok: false, A: new THREE.Vector3(), x: new THREE.Vector3(1, 0, 0), d: new THREE.Vector3(0, 0, -1), w: 1, dd: 1 };
const ray = new THREE.Raycaster();
function rayToTable(nx, ny) {
  ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
  const h = settings.h / 100;
  const dy = ray.ray.direction.y;
  if (dy > -0.06) return null;
  const t = (-h - ray.ray.origin.y) / dy;
  if (t <= 0 || t > 8) return null;
  return ray.ray.origin.clone().addScaledVector(ray.ray.direction, t);
}
function screenToNdc(px, py) { return [px / innerWidth * 2 - 1, -(py / innerHeight) * 2 + 1]; }

const arenaRoot = new THREE.Group(); arenaRoot.matrixAutoUpdate = false; scene.add(arenaRoot);
const arenaFlip = new THREE.Group(); arenaRoot.add(arenaFlip);
const calGroup = new THREE.Group(); scene.add(calGroup);

function placeArena(R, me) {
  const s = Math.min(table.w * 0.94 / COLS, table.dd * 0.94 / R);
  const ox = (table.w - COLS * s) / 2, oz = (table.dd - R * s) / 2;
  const o = table.A.clone().addScaledVector(table.x, ox).addScaledVector(table.d, oz).addScaledVector(UP, 0.11 * s);
  const m = new THREE.Matrix4().makeBasis(table.x, UP, table.d).scale(new THREE.Vector3(s, s, s));
  m.setPosition(o);
  arenaRoot.matrix.copy(m); arenaRoot.matrixWorldNeedsUpdate = true;
  // the guest sits on the other side: rotate the board 180° so their base is near them
  if (me === 1) { arenaFlip.rotation.set(0, Math.PI, 0); arenaFlip.position.set(COLS, 0, R); }
  else { arenaFlip.rotation.set(0, 0, 0); arenaFlip.position.set(0, 0, 0); }
  arenaFlip.updateMatrix();
}

/* ============================================================
   Arena view (renders any snapshot)
============================================================ */
class ArenaView {
  constructor() { this.g = new THREE.Group(); arenaFlip.add(this.g); this.fx = new Fx(this.g); }
  dispose() {
    this.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material._shared) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); } });
    arenaFlip.remove(this.g);
  }
  build(R, cells, layout = 'versus') {
    const C = COLS, g = this.g; this.R = R; this.W = C * 2; this.H = R * 2; this.cells = Uint8Array.from(cells);
    // lighting attached to the board so the shadow fits it at any scale
    const sun = new THREE.DirectionalLight(0xfff3e0, 2.2);
    sun.position.set(C * 0.2, 18, R * 0.15); sun.target.position.set(C / 2, 0, R / 2);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera; sc.left = -C; sc.right = C; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 40;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.0025;
    g.add(sun, sun.target);
    // shadow catcher on the real table
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(C + 6, R + 6), new THREE.ShadowMaterial({ opacity: 0.38 }));
    catcher.rotation.x = -Math.PI / 2; catcher.position.set(C / 2, -0.1, R / 2); catcher.receiveShadow = true; g.add(catcher);
    // base slab + mat
    const base = new THREE.Mesh(new THREE.BoxGeometry(C + 0.7, 0.1, R + 0.7), new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.6, metalness: 0.2 }));
    base.position.set(C / 2, -0.06, R / 2); base.castShadow = true; base.receiveShadow = true; g.add(base);
    const T = 48, matTex = canvasTex(C * T, R * T, (g2, w, h) => {
      g2.fillStyle = '#272d35'; g2.fillRect(0, 0, w, h);
      for (let i = 0; i < C * R * 30; i++) { g2.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; g2.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      g2.strokeStyle = 'rgba(255,255,255,.055)'; g2.lineWidth = 2;
      for (let i = 1; i < C; i++) { g2.beginPath(); g2.moveTo(i * T, 0); g2.lineTo(i * T, h); g2.stroke(); }
      for (let j = 1; j < R; j++) { g2.beginPath(); g2.moveTo(0, j * T); g2.lineTo(w, j * T); g2.stroke(); }
    });
    const mat = new THREE.Mesh(new THREE.BoxGeometry(C, 0.02, R), new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.9, metalness: 0.05 }));
    mat.position.set(C / 2, -0.01, R / 2); mat.receiveShadow = true; g.add(mat);
    // border rails + team lines
    const railM = new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.45, metalness: 0.6 });
    const rails = [[C / 2, -0.2, C + 0.7, 0.3], [C / 2, R + 0.2, C + 0.7, 0.3], [-0.2, R / 2, 0.3, R], [C + 0.2, R / 2, 0.3, R]];
    for (const [x, z, w, d] of rails) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.32, d), railM); m.position.set(x, 0.12, z); m.castShadow = true; m.receiveShadow = true; g.add(m); }
    for (const [z, col] of [[-0.03, TEAM[0]], [R + 0.03, layout === 'solo' ? 0x8a9098 : TEAM[1]]]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(C, 0.03, 0.05), new THREE.MeshBasicMaterial({ color: col }));
      l.position.set(C / 2, 0.02, z); g.add(l);
    }
    // walls (instanced)
    const nB = cells.reduce((a, v) => a + (v === BRICK), 0), nS = cells.reduce((a, v) => a + (v === STEEL), 0);
    const brickM = new THREE.MeshStandardMaterial({ map: TEX.brick, roughness: 0.85, metalness: 0 });
    const steelM = new THREE.MeshStandardMaterial({ map: TEX.steel, roughness: 0.35, metalness: 0.75 });
    this.bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.49, 0.46, 0.49), brickM, Math.max(1, nB));
    this.steels = new THREE.InstancedMesh(new THREE.BoxGeometry(0.49, 0.52, 0.49), steelM, Math.max(1, nS));
    for (const im of [this.bricks, this.steels]) { im.castShadow = true; im.receiveShadow = true; g.add(im); }
    this.bricks.count = nB; this.steels.count = nS;
    this.inst = new Int32Array(cells.length).fill(-1);
    const M = new THREE.Matrix4(); let ib = 0, is = 0;
    for (let k = 0; k < cells.length; k++) {
      const i = k % this.W, j = Math.floor(k / this.W);
      if (cells[k] === BRICK) { M.makeTranslation(i / 2 + 0.25, 0.23, j / 2 + 0.25); this.bricks.setMatrixAt(ib, M); this.inst[k] = ib++; }
      else if (cells[k] === STEEL) { M.makeTranslation(i / 2 + 0.25, 0.26, j / 2 + 0.25); this.steels.setMatrixAt(is, M); this.inst[k] = is++; }
    }
    this.bricks.instanceMatrix.needsUpdate = true; this.steels.instanceMatrix.needsUpdate = true;
    // eagles
    const ex = Math.floor(C / 2) + 0.5;
    this.eagles = [makeEagle(0), makeEagle(1)];
    this.eagles[0].position.set(ex, 0, 0.5);
    this.eagles[1].position.set(C - ex, 0, R - 0.5); this.eagles[1].rotation.y = Math.PI;
    this.eagles.forEach(e => g.add(e));
    this.eagleAlive = [1, 1];
    // tanks (created on demand, keyed by id)
    this.tanks = new Map();
    // bullets
    this.bulletPool = [];
    this.bmap = new Map();
  }
  setCell(k, v) {
    if (this.cells[k] === v) return;
    const old = this.cells[k]; this.cells[k] = v;
    if (v === EMPTY && this.inst[k] >= 0) {
      const im = old === BRICK ? this.bricks : this.steels;
      const M = new THREE.Matrix4().makeScale(0, 0, 0); im.setMatrixAt(this.inst[k], M); im.instanceMatrix.needsUpdate = true;
      const i = k % this.W, j = Math.floor(k / this.W);
      this.fx.debris(i / 2 + 0.25, 0.25, j / 2 + 0.25, old === BRICK ? 0x9a5a40 : 0x9aa3ad, 7);
    }
  }
  event(ev) {
    const [k, x, z, a, b] = ev;
    if (k === 'shot') { this.fx.flash(x, 0.38, z, 0.5); this.recoil(a); Sfx.shot(); }
    else if (k === 'brick') { this.fx.flash(x, 0.3, z, 0.35); Sfx.brick(); }
    else if (k === 'steel') { this.fx.flash(x, 0.3, z, 0.3); this.fx.debris(x, 0.3, z, 0xffe08a, 5, 0.5); Sfx.steel(); }
    else if (k === 'spark') { this.fx.flash(x, 0.3, z, 0.25); }
    else if (k === 'boom') { this.fx.explode(x, z, a >= 0 ? TEAM[a] : 0x8a9098, a >= 0 ? 1 : 0.8); Sfx.boom(); }
    else if (k === 'warp') { this.fx.ring(x, z, 0xdfe6ee); this.fx.sprite(x, 0.3, z, 1.2, 0.5, 0xbfd4ff, 2); }
    else if (k === 'eagle') { this.fx.explode(x, z, 0xffc94a, 1.6); Sfx.boom(); }
    else if (k === 'spawn') { this.fx.ring(x, z, TEAM[a]); }
  }
  recoil(id) { const t = this.tanks.get(id); if (t) t.userData.recoil = 1; }
  apply(snap, dt, now) {
    // tanks
    const seenT = new Set();
    for (const s of snap.tk) {
      const [id, x, z, dir, alive, shield, , moving, kind, flash] = s;
      seenT.add(id);
      let t = this.tanks.get(id);
      if (!t) {
        t = kind >= 0 ? makeTank(KINDS[KIND_IDS[kind]].color, KIND_IDS[kind]) : makeTank(TEAM[id], 'player');
        t.visible = false; this.g.add(t); this.tanks.set(id, t);
      }
      if (!alive) { t.visible = false; continue; }
      if (!t.visible) { t.position.set(x, 0, z); t.rotation.y = DIR_ANG[dir]; }
      t.visible = true;
      const k = 1 - Math.exp(-dt * 20);
      t.position.x += (x - t.position.x) * k; t.position.z += (z - t.position.z) * k;
      const target = DIR_ANG[dir], cur = t.rotation.y, diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
      t.rotation.y = cur + diff * (1 - Math.exp(-dt * 26));
      const u = t.userData;
      u.shield.visible = !!shield; if (shield) { u.shield.material.opacity = 0.18 + 0.12 * Math.sin(now * 14); u.shield.rotation.y += dt * 2; }
      if (moving) { u.tread.offset.y -= dt * 2.2; u.bob = (u.bob || 0) + dt * 30; u.body.position.y = 0.005 * Math.sin(u.bob); }
      u.hull.emissive.setHex(flash ? 0xffffff : 0x000000); u.hull.emissiveIntensity = flash ? 0.6 : 0;
      u.recoil = Math.max(0, (u.recoil || 0) - dt * 6);
      u.barrel.position.z = 0.3 - 0.07 * u.recoil;
    }
    for (const [id, t] of this.tanks) if (!seenT.has(id)) { t.visible = false; if (id >= 10) { this.g.remove(t); this.tanks.delete(id); } }
    // bullets (extrapolate for smoothness)
    const seen = new Set();
    const lag = Math.min(0.12, now - (snap._t || now));
    for (const [id, x, z, dir, sp] of snap.b) {
      seen.add(id);
      let m = this.bmap.get(id);
      if (!m) { m = this.bulletPool.pop() || makeBullet(); this.g.add(m); this.bmap.set(id, m); }
      const [dx, dz] = DIRV[dir];
      m.position.set(x + dx * (sp || BULLET_SPEED) * lag, 0.38, z + dz * (sp || BULLET_SPEED) * lag);
      m.rotation.y = DIR_ANG[dir];
    }
    for (const [id, m] of this.bmap) if (!seen.has(id)) { this.g.remove(m); this.bulletPool.push(m); this.bmap.delete(id); }
    // eagles
    snap.e.forEach((a, i) => {
      this.eagles[i].visible = a !== -1;
      if (this.eagleAlive[i] && a === 0) { this.eagles[i].userData.kill(); }
      this.eagleAlive[i] = a === 1;
    });
    this.eagles.forEach((e, i) => e.userData.tick(dt, now, this.eagleAlive[i]));
    this.fx.update(dt);
  }
}

/* ---------- models ---------- */
const sharedM = {};
function std(color, r = 0.5, m = 0.3, extra = {}) { const mm = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: r, metalness: m }, extra)); return mm; }
function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
function makeTank(col, kind = 'player') {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const tread = TEX.tread.clone(); tread.needsUpdate = true; tread.repeat.set(1, 3);
  const treadM = new THREE.MeshStandardMaterial({ map: tread, roughness: 0.9, metalness: 0.1 });
  const hullM = std(col, 0.42, 0.35), darkM = std(new THREE.Color(col).multiplyScalar(0.55), 0.5, 0.3), metal = std(0x2a2e33, 0.35, 0.8);
  for (const sx of [-0.31, 0.31]) {
    body.add(mesh(new THREE.BoxGeometry(0.22, 0.2, 0.88), treadM, sx, 0.1, 0));
    for (const sz of [-0.3, 0, 0.3]) { const w = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 14), metal, sx, 0.1, sz); w.rotation.z = Math.PI / 2; body.add(w); }
  }
  body.add(mesh(new THREE.BoxGeometry(0.46, 0.16, 0.74), hullM, 0, 0.22, -0.02));
  const nose = mesh(new THREE.BoxGeometry(0.46, 0.1, 0.16), darkM, 0, 0.2, 0.39); nose.rotation.x = 0.5; body.add(nose);
  body.add(mesh(new THREE.BoxGeometry(0.4, 0.04, 0.4), darkM, 0, 0.31, -0.12));
  const turret = mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.14, 20), hullM, 0, 0.37, 0); body.add(turret);
  body.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), metal, -0.06, 0.46, -0.06));
  const barrel = new THREE.Group(); barrel.position.set(0, 0.38, 0.3); body.add(barrel);
  const tube = mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.44, 12), metal, 0, 0, 0); tube.rotation.x = Math.PI / 2; barrel.add(tube);
  const muz = mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.07, 12), metal, 0, 0, 0.21); muz.rotation.x = Math.PI / 2; barrel.add(muz);
  const ant = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), metal, 0.14, 0.5, -0.24); body.add(ant);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshBasicMaterial({ color: col })); lamp.position.set(0.14, 0.66, -0.24); body.add(lamp);
  const shield = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, wireframe: true, depthWrite: false }));
  shield.position.y = 0.28; shield.visible = false; g.add(shield);
  if (kind === 'armor') {
    for (const sx of [-0.43, 0.43]) body.add(mesh(new THREE.BoxGeometry(0.05, 0.16, 0.8), darkM, sx, 0.16, 0));
    body.add(mesh(new THREE.BoxGeometry(0.34, 0.06, 0.3), darkM, 0, 0.46, -0.02));
  } else if (kind === 'power') {
    tube.scale.y = 1.35; muz.position.z = 0.29;
  } else if (kind === 'fast') {
    body.scale.set(0.9, 0.82, 1.04); ant.visible = false;
  }
  if (kind !== 'player') lamp.material.color.setHex(0xff3b30);
  g.userData = { tread, body, barrel, shield, hull: hullM };
  return g;
}
function makeBullet() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff2c0 }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffb347, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(0.45, 0.45, 1);
  const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.05, 0.5, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffa24a, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  trail.rotation.x = Math.PI / 2; trail.position.z = -0.27;
  g.add(core, glow, trail);
  return g;
}
function makeEagle(team) {
  const g = new THREE.Group(), col = TEAM[team];
  const gold = std(0xe8b24a, 0.3, 0.85, { emissive: 0x3a2400 }), goldDark = std(0x9c6b1f, 0.35, 0.9), stone = std(0x23272d, 0.55, 0.3);
  const ped = mesh(new THREE.BoxGeometry(0.9, 0.12, 0.9), stone, 0, 0.06, 0); g.add(ped);
  const ring = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.025, 0.92), new THREE.MeshBasicMaterial({ color: col })); ring.position.y = 0.1; g.add(ring);
  const top = mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.1, 6), goldDark, 0, 0.17, 0); g.add(top);
  const bird = new THREE.Group(); bird.position.y = 0.22; bird.scale.setScalar(1.35); g.add(bird);
  const bodyM = mesh(new THREE.SphereGeometry(0.15, 18, 14), gold, 0, 0.2, 0); bodyM.scale.set(0.95, 1.35, 0.85); bird.add(bodyM);
  const chest = mesh(new THREE.SphereGeometry(0.1, 14, 10), std(0xf0d38a, 0.3, 0.8), 0, 0.2, 0.07); chest.scale.set(0.9, 1.3, 0.6); bird.add(chest);
  const head = mesh(new THREE.SphereGeometry(0.085, 16, 12), gold, 0, 0.44, 0.03); bird.add(head);
  const beak = mesh(new THREE.ConeGeometry(0.035, 0.1, 10), goldDark, 0, 0.42, 0.12); beak.rotation.x = Math.PI / 2 + 0.35; bird.add(beak);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 })); eye.position.set(0.045 * s, 0.46, 0.085); bird.add(eye);
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.36, 0.18); sh.lineTo(0.3, 0.06); sh.lineTo(0.34, 0.02); sh.lineTo(0.26, -0.04); sh.lineTo(0.28, -0.1); sh.lineTo(0.08, -0.12); sh.lineTo(0, 0);
    const wing = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }), gold, 0.06 * s, 0.28, -0.03);
    wing.scale.x = s; wing.rotation.y = s * 0.35; bird.add(wing);
    const claw = mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.08, 8), goldDark, 0.05 * s, 0.03, 0.03); bird.add(claw);
  }
  const tail = mesh(new THREE.ConeGeometry(0.08, 0.18, 4), goldDark, 0, 0.06, -0.12); tail.rotation.x = -2.3; bird.add(tail);
  // rubble (shown after destruction)
  const rubble = new THREE.Group(); rubble.visible = false; g.add(rubble);
  const rm = std(0x2b2b2b, 0.9, 0.1);
  for (let i = 0; i < 9; i++) { const r = mesh(new THREE.DodecahedronGeometry(0.06 + Math.random() * 0.06), rm, (Math.random() - 0.5) * 0.5, 0.16, (Math.random() - 0.5) * 0.5); rubble.add(r); }
  let smokeT = 0;
  g.userData = {
    kill() { bird.visible = false; rubble.visible = true; top.material = rm; },
    tick(dt, now, alive) {
      if (alive) { bird.position.y = 0.2 + 0.015 * Math.sin(now * 2 + team); bird.rotation.y = 0.15 * Math.sin(now * 0.9 + team); }
      else if (g.parent && g.parent.userData.fx) { smokeT -= dt; if (smokeT <= 0) { smokeT = 0.12; g.parent.userData.fx.smoke(g.position.x, g.position.z); } }
    }
  };
  return g;
}

/* ---------- particles ---------- */
class Fx {
  constructor(parent) {
    this.parent = parent; parent.userData.fx = this;
    this.max = 420; this.p = [];
    this.im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.1 }), this.max);
    this.im.count = 0; this.im.castShadow = true; this.im.frustumCulled = false; parent.add(this.im);
    this.im.setColorAt(0, new THREE.Color(1, 1, 1));
    this.sprites = []; this.spritePool = [];
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.S = new THREE.Vector3(); this.P = new THREE.Vector3(); this.E = new THREE.Euler(); this.c = new THREE.Color();
  }
  add(x, y, z, vx, vy, vz, life, size, color) { if (this.p.length >= this.max) this.p.shift(); this.p.push({ x, y, z, vx, vy, vz, life, max: life, size, color, rx: Math.random() * 6, ry: Math.random() * 6, spin: (Math.random() - 0.5) * 12 }); }
  debris(x, y, z, color, n, sp = 1) { for (let i = 0; i < n; i++) this.add(x, y, z, (Math.random() - 0.5) * 3 * sp, (1 + Math.random() * 2.5) * sp, (Math.random() - 0.5) * 3 * sp, 0.6 + Math.random() * 0.5, 0.5 + Math.random() * 0.8, color); }
  sprite(x, y, z, scale, life, color, grow = 1.6, rise = 0) {
    const s = this.spritePool.pop() || new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.material.color.set(color); s.material.opacity = 1; s.material.blending = THREE.AdditiveBlending;
    s.position.set(x, y, z); s.scale.set(scale, scale, 1); this.parent.add(s);
    this.sprites.push({ s, life, max: life, scale, grow, rise });
  }
  flash(x, y, z, sc) { this.sprite(x, y, z, sc * 1.8, 0.14, 0xffd27a, 1.2); }
  explode(x, z, color, big = 1) {
    this.sprite(x, 0.35, z, 2.2 * big, 0.35, 0xffc066, 2.2);
    this.sprite(x, 0.35, z, 1.4 * big, 0.5, 0xff6a2a, 2.6);
    for (let i = 0; i < 26 * big; i++) this.add(x, 0.3, z, (Math.random() - 0.5) * 5, 1.5 + Math.random() * 4, (Math.random() - 0.5) * 5, 0.8 + Math.random() * 0.7, 0.6 + Math.random() * 1.2, i % 3 ? color : 0x2a2a2a);
    for (let i = 0; i < 6; i++) this.smoke(x + (Math.random() - 0.5) * 0.5, z + (Math.random() - 0.5) * 0.5);
  }
  smoke(x, z) {
    const s = this.spritePool.pop() || new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, transparent: true, depthWrite: false }));
    s.material.color.set(0x3a3a3a); s.material.blending = THREE.NormalBlending; s.material.opacity = 0.5;
    s.position.set(x, 0.4, z); s.scale.set(0.4, 0.4, 1); this.parent.add(s);
    this.sprites.push({ s, life: 1.3, max: 1.3, scale: 0.4, grow: 3, rise: 0.9, smoke: true });
  }
  ring(x, z, color) { this.sprite(x, 0.1, z, 1.6, 0.6, color, 1.8); }
  update(dt) {
    const p = this.p;
    for (let i = p.length - 1; i >= 0; i--) {
      const q = p[i]; q.life -= dt;
      if (q.life <= 0) { p.splice(i, 1); continue; }
      q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < 0.045) { q.y = 0.045; q.vy *= -0.3; q.vx *= 0.6; q.vz *= 0.6; }
      q.rx += q.spin * dt;
    }
    for (let i = 0; i < p.length; i++) {
      const q = p[i], k = Math.min(1, q.life / q.max * 2);
      this.E.set(q.rx, q.ry, 0); this.Q.setFromEuler(this.E); this.S.setScalar(q.size * k); this.P.set(q.x, q.y, q.z);
      this.M.compose(this.P, this.Q, this.S); this.im.setMatrixAt(i, this.M); this.im.setColorAt(i, this.c.set(q.color));
    }
    this.im.count = p.length; this.im.instanceMatrix.needsUpdate = true; if (this.im.instanceColor) this.im.instanceColor.needsUpdate = true;
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const o = this.sprites[i]; o.life -= dt;
      if (o.life <= 0) { this.parent.remove(o.s); this.spritePool.push(o.s); this.sprites.splice(i, 1); continue; }
      const t = 1 - o.life / o.max, sc = o.scale * (1 + (o.grow - 1) * t);
      o.s.scale.set(sc, sc, 1); o.s.position.y += o.rise * dt;
      o.s.material.opacity = (o.smoke ? 0.5 : 1) * (1 - t);
    }
  }
}

/* ============================================================
   Calibration overlay (3D guides drawn on the table)
============================================================ */
const yellowM = new THREE.MeshBasicMaterial({ color: 0xFFD23F, transparent: true, opacity: 0.95, depthTest: false });
function flatBar(a, b, w) {
  const len = a.distanceTo(b); if (len < 1e-4) return null;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), yellowM);
  m.renderOrder = 10;
  m.position.copy(a).add(b).multiplyScalar(0.5);
  const dir = b.clone().sub(a).normalize();
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, new THREE.Vector3().crossVectors(UP, dir), UP));
  return m;
}
function clearCal() { while (calGroup.children.length) { const c = calGroup.children.pop(); c.geometry && c.geometry.dispose(); } }
function drawDotted(a, dir, len, w) {
  const step = w * 2.6;
  for (let s = 0; s < len; s += step * 2) {
    const p0 = a.clone().addScaledVector(dir, s), p1 = a.clone().addScaledVector(dir, Math.min(len, s + step));
    const b = flatBar(p0, p1, w); if (b) calGroup.add(b);
  }
}
function drawRect(A, x, d, w, dd, bw) {
  const p = [A.clone(), A.clone().addScaledVector(x, w), A.clone().addScaledVector(x, w).addScaledVector(d, dd), A.clone().addScaledVector(d, dd)];
  for (let i = 0; i < 4; i++) { const b = flatBar(p[i], p[(i + 1) % 4], bw); if (b) calGroup.add(b); }
}

/* ============================================================
   Game controller
============================================================ */
const G = {
  mode: null,        // 'solo' | 'host' | 'guest'
  me: 0, net: null, code: '',
  stage: 'home',     // home | lobby | perm | cal1 | cal2 | wait | count | play | over
  oppReady: false, myReady: false, oppConnected: false,
  match: null, view: null, snap: null, R: 13, seed: 0,
  pending: { ev: [], ce: [] }, sendAcc: 0, inputAcc: 0,
  input: { dir: -1, fire: false },
  countT: 0, lastNow: 0,
  gm: 'versus',      // 'versus' | 'stages'
  stageNum: 1, lives: [LIVES, LIVES], players: 1, layout: 'versus',
  cam: FORCE_SIM ? false : store.get('cam', true)
};
const MAX_LIVES = 6;

/* ---------- home: camera choice + mode picker ---------- */
function paintCamSeg() { document.querySelectorAll('#camSeg button').forEach(b => b.classList.toggle('on', (b.dataset.cam === '1') === G.cam)); }
document.querySelectorAll('#camSeg button').forEach(b => b.onclick = () => { G.cam = b.dataset.cam === '1'; store.set('cam', G.cam); paintCamSeg(); });
paintCamSeg();
function openModes(kind) {
  G.mode = kind;
  const solo = kind === 'solo';
  $('#mVersusSub').textContent = solo ? 'أنت ضد دبابة الكمبيوتر، كل واحد يحمي صقره' : 'أنت ضد صديقك، كل واحد يحمي صقره';
  $('#mStagesSub').textContent = solo ? 'موجات دبابات تهجم على صقرك، وكل مرحلة أصعب من اللي قبلها' : 'أنت وصديقك فريق واحد ضد موجات دبابات، وكل مرحلة أصعب';
  const best = store.get(solo ? 'bestSolo' : 'bestCoop', 1);
  $('#mContinue').style.display = best > 1 ? 'flex' : 'none';
  $('#mContTitle').textContent = 'كمّل من المرحلة ' + best;
  show('sMode');
}
function pickMode(gm, fromStage) {
  Sfx.init();
  G.gm = gm; G.stageNum = fromStage || 1; G.lives = [LIVES, LIVES];
  if (G.mode === 'solo') { G.players = 1; G.oppConnected = true; G.oppReady = true; goPerm(); return; }
  G.players = 2;
  G.me = 0; G.code = String(1000 + Math.floor(Math.random() * 9000));
  $('#hostCode').textContent = G.code; $('#hostNote').innerHTML = 'جاري تجهيز الغرفة<span class="spinner"></span>';
  show('sHostWait'); G.stage = 'lobby';
  startNet(true);
}
$('#mVersus').onclick = () => pickMode('versus');
$('#mStages').onclick = () => pickMode('stages', 1);
$('#mContinue').onclick = () => pickMode('stages', store.get(G.mode === 'solo' ? 'bestSolo' : 'bestCoop', 1));

function goHome() {
  if (G.net) { G.net.close(); G.net = null; }
  stopCamera();
  G.mode = null; G.stage = 'home'; G.match = null; G.gm = 'versus'; G.snap = null; G.myReady = false; G.oppReady = false; G.oppConnected = false;
  if (G.view) { G.view.dispose(); G.view = null; }
  clearCal(); setCal(null); $('#hud').classList.remove('on');
  $('#banner').classList.remove('on');
  show('sHome');
}
document.querySelectorAll('[data-home]').forEach(b => b.addEventListener('click', goHome));

$('#bSolo').onclick = () => { Sfx.init(); G.me = 0; openModes('solo'); };
$('#bHost').onclick = () => { Sfx.init(); G.me = 0; openModes('host'); };
$('#bJoin').onclick = () => { Sfx.init(); show('sJoin'); $('#joinCode').value = ''; $('#joinNote').textContent = ''; setTimeout(() => $('#joinCode').focus(), 50); };
$('#joinCode').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); });
$('#joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#bJoinGo').click(); });
$('#bJoinGo').onclick = () => {
  const c = $('#joinCode').value;
  if (!/^\d{4}$/.test(c)) { $('#joinNote').innerHTML = '<span class="err">الرمز ٤ أرقام</span>'; return; }
  G.mode = 'guest'; G.me = 1; G.code = c; G.stage = 'lobby';
  $('#joinNote').innerHTML = 'جاري الاتصال<span class="spinner"></span>';
  startNet(false);
};

function startNet(isHost) {
  if (typeof Peer === 'undefined' && !NET_LOCAL) { toast('مكتبة الاتصال ما اشتغلت'); return; }
  const net = new Net(); G.net = net;
  net.onready = () => { if (G.net === net) $('#hostNote').innerHTML = (G.gm === 'stages' ? 'طور المراحل · المرحلة ' + G.stageNum : 'طور المواجهة') + '<br>انتظر صديقك يدخل الرمز<span class="spinner"></span>'; };
  net.onerror = (t) => {
    if (G.net !== net) return;
    if (t === 'unavailable-id') { net.close(); G.code = String(1000 + Math.floor(Math.random() * 9000)); $('#hostCode').textContent = G.code; startNet(true); return; }
    if (t === 'peer-unavailable') { $('#joinNote').innerHTML = '<span class="err">ما لقينا الغرفة، تأكد من الرمز</span>'; net.close(); G.net = null; return; }
    const msg = (t === 'network' || t === 'server-error' || t === 'socket-error') ? 'تأكد من اتصال الإنترنت' : 'صار خطأ في الاتصال';
    if (isHost) $('#hostNote').innerHTML = `<span class="err">${msg}</span>`; else $('#joinNote').innerHTML = `<span class="err">${msg}</span>`;
  };
  net.onopen = () => {
    if (G.net !== net) return;
    G.oppConnected = true;
    if (!isHost) net.send({ t: 'hi', v: VERSION });
    goPerm();
  };
  net.onclose = () => {
    if (G.net !== net) return;
    G.oppConnected = false;
    if (G.stage !== 'home') { toast('صديقك خرج من الغرفة', 3500); goHome(); }
  };
  net.onmsg = onNetMsg;
  if (isHost) net.host(G.code); else net.join(G.code);
}

function onNetMsg(m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'full') { $('#joinNote').innerHTML = '<span class="err">الغرفة فيها لاعبين</span>'; return; }
  if (G.mode === 'host') {
    if (m.t === 'ready') { G.oppReady = true; tryStart(); }
    else if (m.t === 'unready') { G.oppReady = false; }
    else if (m.t === 'in') { if (G.match) G.match.inputs[1] = { dir: (typeof m.d === 'number' && m.d >= 0 && m.d < 4) ? (m.d + 2) % 4 : -1, fire: !!m.f }; }
  } else if (G.mode === 'guest') {
    if (m.t === 'map') {
      G.R = clamp(m.R | 0, 9, 21); G.seed = m.seed >>> 0;
      G.gm = m.gm === 'stages' ? 'stages' : 'versus'; G.stageNum = Math.max(1, m.stage | 0); G.players = 2;
      G.layout = ['versus', 'solo', 'coop'].includes(m.layout) ? m.layout : 'versus';
      buildView(G.R, genMap(COLS, G.R, G.seed, G.layout, Math.max(0, Math.min(12, m.steel | 0))), G.layout);
    } else if (m.t === 'count') { startCountdown(m.n || 3); }
    else if (m.t === 's') {
      m._t = performance.now() / 1000;
      if (G.view) {
        if (Array.isArray(m.ce)) for (const [k, v] of m.ce) G.view.setCell(k, v);
        if (Array.isArray(m.ev)) for (const e of m.ev) G.view.event(e);
      }
      G.snap = m;
      if (m.over && G.stage === 'play') endGame(m.over);
    }
  }
}

/* ---------- camera + sensors ---------- */
let stream = null;
function stopCamera() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } $('#cam').srcObject = null; }
function goPerm() {
  G.stage = 'perm';
  if (!G.cam) { enterSim(); return; }
  $('#permNote').textContent = '';
  if (FORCE_SIM) { $('#permSub').innerHTML = 'وضع التجربة بدون كاميرا.'; $('#bPerm').textContent = 'ابدأ'; }
  else { $('#permSub').innerHTML = 'اجلس قدام الطاولة، وصديقك في الجهة المقابلة.<br>اللعبة تحتاج الكاميرا وحساس الحركة.'; $('#bPerm').textContent = 'افتح الكاميرا'; }
  if (G.mode === 'solo') $('#permSub').innerHTML = FORCE_SIM ? 'وضع التجربة بدون كاميرا.' : 'وجّه الجوال على طاولة قدامك.<br>اللعبة تحتاج الكاميرا وحساس الحركة.';
  show('sPerm');
}
$('#bPerm').onclick = async () => {
  Sfx.init(); if (Sfx.ctx && Sfx.ctx.state === 'suspended') Sfx.ctx.resume();
  if (FORCE_SIM) { enterSim(); return; }
  // motion permission must be requested inside the tap
  let motionOK = true;
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      motionOK = (await DeviceOrientationEvent.requestPermission()) === 'granted';
    }
  } catch (e) { motionOK = false; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    const v = $('#cam'); v.srcObject = stream; await v.play().catch(() => { });
  } catch (e) {
    $('#permNote').innerHTML = '<span class="err">ما قدرنا نفتح الكاميرا.</span> <button class="ghost" id="bSimNow" style="margin-top:12px;width:100%">العب بدون كاميرا</button>';
    $('#bSimNow').onclick = enterSim; return;
  }
  $('#permNote').innerHTML = 'جاري قراءة الحساسات<span class="spinner"></span>';
  const t0 = performance.now();
  while (!ori.got && performance.now() - t0 < 1800) await new Promise(r => setTimeout(r, 100));
  if (!ori.got) {
    stopCamera();
    $('#permNote').innerHTML = (motionOK ? '<span class="err">هذا الجهاز ما فيه حساس حركة.</span>' : '<span class="err">لازم توافق على حساس الحركة. اقفل الصفحة وافتحها مرة ثانية ووافق.</span>') + ' <button class="ghost" id="bSimNow" style="margin-top:12px;width:100%">العب بدون كاميرا</button>';
    $('#bSimNow').onclick = enterSim; return;
  }
  simMode = false; if (simTable) simTable.visible = false;
  $('#cam').style.display = 'block';
  resize(); hideScreens(); startCal();
};

function enterSim() {
  simMode = true; stopCamera(); $('#cam').style.display = 'none';
  document.body.style.background = 'radial-gradient(120% 90% at 50% 0%,#1a2433,#0b0f14 60%)';
  if (!simTable) {
    const wt = TEX.wood.clone(); wt.needsUpdate = true; wt.repeat.set(2, 2);
    simTable = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 2.2), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.7 }));
    simTable.receiveShadow = true; scene.add(simTable);
  }
  simTable.visible = true;
  settings.h = 47;
  table.A.set(-0.5, -0.47, -0.25); table.x.set(1, 0, 0); table.d.set(0, 0, -1); table.w = 1.0; table.dd = 1.0; table.ok = true;
  simTable.position.set(0, -0.49, -0.75);
  resize(); hideScreens(); setSimCamera();
  calibrated();
}

/* ---------- calibration flow ---------- */
let calA = null, calX = null, calD = null;
function setCal(step) {
  const c = $('#cal');
  if (!step) { c.classList.remove('on'); return; }
  c.classList.add('on');
  const btn = $('#calBtn');
  if (step === 1) {
    $('#calTxt').innerHTML = 'طابق الزاوية الصفراء مع<br>زاوية الطاولة القريبة اليسار';
    $('#Lguide').style.display = 'block'; $('#cross').style.display = 'none';
    btn.textContent = 'الزاوية القريبة'; btn.style.background = 'var(--y)';
    $('#calBack').textContent = 'رجوع';
  } else {
    $('#calTxt').innerHTML = 'وجّه الدائرة على<br>الزاوية البعيدة المقابلة';
    $('#Lguide').style.display = 'none'; $('#cross').style.display = 'block';
    btn.textContent = 'الزاوية البعيدة'; btn.style.background = 'var(--g)';
    $('#calBack').textContent = 'إعادة';
  }
}
function Lpoint() { return [innerWidth * 0.42, innerHeight * 0.64]; }
function placeLguide() { const [x, y] = Lpoint(); const L = $('#Lguide'); L.style.left = x + 'px'; L.style.top = y + 'px'; }
addEventListener('resize', placeLguide);
function startCal() {
  G.stage = 'cal1'; table.ok = false; clearCal();
  if (G.view) G.view.g.visible = false;
  $('#hud').classList.remove('on');
  if (G.mode === 'guest' && G.net) G.net.send({ t: 'unready' });
  G.myReady = false;
  placeLguide(); setCal(1);
}
$('#calBack').onclick = () => {
  if (G.stage === 'cal2') { startCal(); return; }
  if (G.match || G.snap) { setCal(null); clearCal(); calibratedBackToGame(); return; }
  goHome();
};
$('#calBtn').onclick = () => {
  if (G.stage === 'cal1') {
    const [px, py] = Lpoint();
    const a = rayToTable(...screenToNdc(px, py)), b = rayToTable(...screenToNdc(px + 90, py));
    if (!a || !b) { toast('وجّه الجوال على الطاولة أكثر'); return; }
    calA = a; calX = b.clone().sub(a); calX.y = 0; calX.normalize();
    calD = new THREE.Vector3().crossVectors(UP, calX).normalize();
    // depth must point away from the player
    const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd); fwd.y = 0;
    if (fwd.lengthSq() > 1e-6 && calD.dot(fwd) < 0) calD.negate();
    G.stage = 'cal2'; setCal(2); Sfx.beep(false);
  } else if (G.stage === 'cal2') {
    const B = rayToTable(0, 0);
    if (!B) { toast('وجّه الدائرة على الطاولة'); return; }
    const v = B.clone().sub(calA), w = v.dot(calX), dd = v.dot(calD);
    const h = settings.h / 100;
    if (w < h * 0.35 || dd < h * 0.35) { toast('الزاوية البعيدة لازم تكون قدامك وعلى اليمين'); return; }
    table.A.copy(calA); table.x.copy(calX); table.d.copy(calD); table.w = w; table.dd = dd; table.ok = true;
    store.set('lastTable', 1);
    Sfx.beep(true);
    setCal(null); clearCal();
    if (G.match || G.snap) calibratedBackToGame(); else calibrated();
  }
};
function calibratedBackToGame() {
  // re-place the existing board after recalibrating mid-game
  placeArena(G.R, G.me); if (G.view) G.view.g.visible = true;
  G.stage = (G.snap && G.snap.over) ? 'over' : 'play';
  if (G.stage === 'play') $('#hud').classList.add('on');
  if (G.mode === 'guest' && G.net) G.net.send({ t: 'ready' });
}
function calibrated() {
  G.myReady = true; G.stage = 'wait';
  if (G.mode === 'guest') { G.net && G.net.send({ t: 'ready' }); $('#waitTxt').textContent = 'انتظر صديقك'; show('sWait'); if (G.view) { placeArena(G.R, G.me); G.view.g.visible = true; } return; }
  if (G.mode === 'host' && !G.oppReady) { $('#waitTxt').textContent = 'انتظر صديقك'; show('sWait'); }
  tryStart();
}
function chooseRows() { let R = Math.round(COLS * table.dd / table.w); R = clamp(R, 9, 19); if (R % 2 === 0) R += (table.dd / table.w * COLS > R) ? 1 : -1; return clamp(R, 9, 19); }
function tryStart() {
  if (G.mode === 'guest') return;
  if (!G.myReady || !G.oppReady) return;
  newRound();
}
function newRound() {
  G.R = chooseRows(); G.seed = (Math.random() * 2 ** 31) >>> 0;
  G.match = new Match(G.R, G.seed, { mode: G.gm, players: G.players, bot: G.mode === 'solo', stage: G.stageNum, lives: G.lives.slice() });
  G.layout = G.match.layout;
  G.pending = { ev: [], ce: [] };
  buildView(G.R, G.match.cells, G.layout);
  if (G.net) {
    G.net.send({ t: 'map', R: G.R, seed: G.seed, gm: G.gm, stage: G.stageNum, layout: G.layout, steel: G.match.spec ? G.match.spec.steel : 0 });
    G.net.send({ t: 'count', n: 3 });
  }
  startCountdown(3);
}
function buildView(R, cells, layout) {
  if (G.view) G.view.dispose();
  G.view = new ArenaView(); G.view.build(R, cells, layout);
  G.snap = null;
  if (table.ok) placeArena(R, G.me);
  G.view.g.visible = table.ok;
  updateHudColors();
}
function updateHudColors() {
  $('#meDot').style.background = TEAM_CSS[G.me]; $('#opDot').style.background = TEAM_CSS[1 - G.me];
  $('#meLives').style.color = TEAM_CSS[G.me]; $('#opLives').style.color = TEAM_CSS[1 - G.me];
  const stages = G.gm === 'stages';
  $('#opName').textContent = stages ? 'صديقك' : (G.mode === 'solo' ? 'الكمبيوتر' : 'الخصم');
  $('#pOp').style.display = (stages && G.players === 1) ? 'none' : 'flex';
  $('#pStage').classList.toggle('on', stages);
  $('#stageTxt').textContent = 'المرحلة ' + G.stageNum;
}
function startCountdown(n) {
  G.stage = 'count'; G.countT = n; hideScreens();
  if (G.view && table.ok) { placeArena(G.R, G.me); G.view.g.visible = true; }
  $('#hud').classList.add('on'); $('#banner').classList.add('on'); $('#bannerTxt').textContent = n; Sfx.beep(false);
  $('#bannerTxt').style.fontSize = '';
}
function setLivesFrom(snap) {
  const get = id => { const t = snap.tk.find(q => q[0] === id); return t ? t[6] : 0; };
  const f = (el, n) => {
    const need = Math.max(LIVES, n);
    while (el.children.length < need) el.appendChild(document.createElement('i'));
    while (el.children.length > need) el.removeChild(el.lastChild);
    [...el.children].forEach((i, k) => i.classList.toggle('on', k < n));
  };
  f($('#meLives'), get(G.me)); f($('#opLives'), get(1 - G.me));
  if (snap.left >= 0) $('#enemyLeft').textContent = snap.left;
}
function banner(txt, ms, small) {
  $('#bannerTxt').textContent = txt; $('#bannerTxt').style.fontSize = small ? 'min(11vw,72px)' : '';
  $('#banner').classList.add('on');
  if (ms) setTimeout(() => { if (G.stage !== 'count') $('#banner').classList.remove('on'); }, ms);
}
function stageCleared(over) {
  G.stage = 'between';
  Sfx.beep(true);
  banner('اجتزت المرحلة ' + over.stage, 2400, true);
  if (G.mode === 'guest') return;
  const key = G.mode === 'solo' ? 'bestSolo' : 'bestCoop';
  G.stageNum = over.stage + 1;
  store.set(key, Math.max(store.get(key, 1), G.stageNum));
  // carry lives over, +1 bonus; a player who ran out comes back with 2
  G.lives = [0, 1].map(i => { const t = G.match.tanks.find(q => q.id === i); const l = t ? t.lives : 0; return Math.min(MAX_LIVES, l > 0 ? l + 1 : 2); });
  setTimeout(() => { if (G.stage === 'between' && (G.mode === 'solo' || G.oppConnected)) newRound(); }, 2600);
}
function endGame(over) {
  if (G.stage === 'over' || G.stage === 'between') return;
  if (over.result === 'clear') { stageCleared(over); return; }
  G.stage = 'over';
  let title, reason, win = false;
  if (over.result === 'fail') {
    const team = G.players === 2;
    title = team ? 'خسرتوا' : 'خسرت';
    reason = (over.reason === 'eagle' ? 'انضرب الصقر' : (team ? 'خلصت دباباتكم' : 'خلصت دباباتك')) + ' في المرحلة ' + over.stage;
  } else {
    win = over.winner === G.me;
    title = win ? 'فزت' : 'خسرت';
    reason = over.reason === 'tanks' ? (win ? 'خلّصت دبابات خصمك' : 'خلصت دباباتك')
      : over.reason === 'own' ? (win ? 'خصمك دمّر صقره بنفسه' : 'دمّرت صقرك بنفسك')
        : (win ? 'دمّرت صقر خصمك' : 'انضرب صقرك');
  }
  setTimeout(() => {
    if (G.stage !== 'over') return;
    $('#resTitle').textContent = title;
    $('#resTitle').className = 'result' + (win ? ' win' : '');
    $('#resSub').textContent = reason;
    $('#bAgain').textContent = over.result === 'fail' ? 'أعد المرحلة ' + over.stage : 'جولة ثانية';
    $('#bAgain').style.display = G.mode === 'guest' ? 'none' : 'block';
    $('#resNote').innerHTML = G.mode === 'guest' ? 'بانتظار صديقك يبدأ<span class="spinner"></span>' : '';
    $('#hud').classList.remove('on'); $('#banner').classList.remove('on');
    show('sResult');
  }, 1400);
}
$('#bAgain').onclick = () => { if (G.mode === 'host' && !G.oppConnected) { toast('صديقك طلع'); return; } G.lives = [LIVES, LIVES]; newRound(); };

/* ---------- settings ---------- */
$('#bSet').onclick = () => {
  $('#fov').value = settings.fov; $('#fovVal').textContent = settings.fov + '°';
  $('#camh').value = settings.h; $('#hVal').textContent = settings.h + ' سم';
  $('#bSound').textContent = (Sfx.on ? 'الصوت: شغال' : 'الصوت: مطفي');
  $('#fov').disabled = simMode; $('#camh').disabled = simMode; $('#bRecal').style.display = simMode ? 'none' : 'block';
  show('sSet');
};
$('#fov').oninput = e => { settings.fov = +e.target.value; $('#fovVal').textContent = settings.fov + '°'; store.set('fov', settings.fov); resize(); };
$('#camh').oninput = e => { settings.h = +e.target.value; $('#hVal').textContent = settings.h + ' سم'; store.set('camh', settings.h); };
$('#bSound').onclick = () => { Sfx.on = !Sfx.on; store.set('sound', Sfx.on); $('#bSound').textContent = (Sfx.on ? 'الصوت: شغال' : 'الصوت: مطفي'); };
$('#bSetClose').onclick = () => { hideScreens(); };
$('#bRecal').onclick = () => { hideScreens(); startCal(); };
$('#bQuit').onclick = goHome;

/* ---------- controls ---------- */
const pad = $('#pad'); let padId = null;
function padDir(e) {
  const r = pad.getBoundingClientRect(), x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
  if (Math.hypot(x, y) < r.width * 0.12) return -1;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y < 0 ? 0 : 2);
}
function setDir(d) {
  G.input.dir = d;
  pad.querySelectorAll('.ar').forEach(a => a.classList.remove('on'));
  if (d >= 0) pad.querySelector(['.u', '.r', '.d', '.l'][d]).classList.add('on');
}
pad.addEventListener('pointerdown', e => { e.preventDefault(); padId = e.pointerId; pad.setPointerCapture(e.pointerId); setDir(padDir(e)); });
pad.addEventListener('pointermove', e => { if (e.pointerId === padId) setDir(padDir(e)); });
const padUp = e => { if (e.pointerId === padId) { padId = null; setDir(-1); } };
pad.addEventListener('pointerup', padUp); pad.addEventListener('pointercancel', padUp); pad.addEventListener('lostpointercapture', padUp);
const fire = $('#fire');
fire.addEventListener('pointerdown', e => { e.preventDefault(); fire.setPointerCapture(e.pointerId); G.input.fire = true; fire.classList.add('on'); });
const fireUp = () => { G.input.fire = false; fire.classList.remove('on'); };
fire.addEventListener('pointerup', fireUp); fire.addEventListener('pointercancel', fireUp); fire.addEventListener('lostpointercapture', fireUp);
// keyboard (desktop testing)
const keyMap = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
const held = [];
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.code in keyMap) { const d = keyMap[e.code]; if (!held.includes(d)) held.push(d); setDir(held[held.length - 1]); e.preventDefault(); }
  if (e.code === 'Space') { G.input.fire = true; fire.classList.add('on'); e.preventDefault(); }
});
addEventListener('keyup', e => {
  if (e.code in keyMap) { const d = keyMap[e.code], k = held.indexOf(d); if (k >= 0) held.splice(k, 1); setDir(held.length ? held[held.length - 1] : -1); }
  if (e.code === 'Space') fireUp();
});
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

/* ============================================================
   Main loop
============================================================ */
const clock = new THREE.Clock();
const STEP = 1 / 60; let acc = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta()), now = performance.now() / 1000;
  if (simMode) setSimCamera(); else if (ori.got) updateCameraFromSensors();

  // calibration guides
  if (G.stage === 'cal2' && calA) {
    clearCal();
    const h = settings.h / 100, bw = h * 0.035;
    const B = rayToTable(0, 0);
    if (B) {
      const v = B.clone().sub(calA), w = v.dot(calX), dd = v.dot(calD);
      if (w > 0.02 && dd > 0.02) { drawDotted(calA, calX, w, bw); drawDotted(calA, calD, dd, bw); drawRect(calA, calX, calD, w, dd, bw * 0.9); }
      else { drawDotted(calA, calX, h * 1.2, bw); drawDotted(calA, calD, h * 1.2, bw); }
    }
  }

  // countdown
  if (G.stage === 'count') {
    const before = Math.ceil(G.countT);
    G.countT -= dt;
    const n = Math.ceil(G.countT);
    if (n !== before && n > 0) { $('#bannerTxt').textContent = n; Sfx.beep(false); }
    if (G.countT <= 0) {
      $('#bannerTxt').textContent = 'انطلق'; Sfx.beep(true);
      setTimeout(() => { if (G.stage === 'play') $('#banner').classList.remove('on'); }, 700);
      G.stage = 'play';
    }
  }

  // host simulation
  const live = G.stage === 'play' || G.stage === 'over' || G.stage === 'between' || G.stage === 'count' || G.stage === 'cal1' || G.stage === 'cal2';
  if (G.match && (G.mode === 'host' || G.mode === 'solo') && live) {
    if (G.stage !== 'count') {
      G.match.inputs[0] = (G.stage === 'play') ? { dir: G.input.dir, fire: G.input.fire } : { dir: -1, fire: false };
      acc += dt;
      while (acc >= STEP) { G.match.step(STEP); acc -= STEP; }
    } else acc = 0;
    const s = G.match.snapshot(); s._t = now;
    const ev = G.match.events.splice(0), ce = G.match.cellEv.splice(0);
    if (G.view) { for (const [k, v] of ce) G.view.setCell(k, v); for (const e of ev) G.view.event(e); }
    G.pending.ev.push(...ev); G.pending.ce.push(...ce);
    G.snap = s;
    if (G.net) {
      G.sendAcc += dt;
      if (G.sendAcc >= 0.05 || ev.length) {
        G.sendAcc = 0;
        G.net.send(Object.assign({ t: 's', ev: G.pending.ev, ce: G.pending.ce }, s));
        G.pending = { ev: [], ce: [] };
      }
    }
    if (s.over && G.stage === 'play') endGame(s.over);
  }

  // guest input
  if (G.mode === 'guest' && G.net && (G.stage === 'play')) {
    G.inputAcc += dt;
    const key = G.input.dir + ':' + G.input.fire;
    if (key !== G.lastKey || G.inputAcc > 0.1) { G.inputAcc = 0; G.lastKey = key; G.net.send({ t: 'in', d: G.input.dir, f: G.input.fire }); }
  } else if (G.mode === 'guest' && G.net && G.lastKey !== 'idle' && G.stage !== 'play') { G.lastKey = 'idle'; G.net.send({ t: 'in', d: -1, f: false }); }

  // render
  if (G.view && G.snap) { G.view.apply(G.snap, dt, now); setLivesFrom(G.snap); }
  else if (G.view) G.view.fx.update(dt);
  renderer.render(scene, camera);
}

/* ============================================================
   Boot
============================================================ */
$('#credit').textContent = 'Designed by Mohammed Wagih · v' + VERSION;
resize();
if (FORCE_SIM) { simMode = true; $('#cam').style.display = 'none'; resize(); }
frame();
// hooks for automated testing
window.__fg = { G, table, settings, ori, camera, enterSim, Match, genMap, stageSpec };
