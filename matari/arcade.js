/* مطاري — arcade engine: canvas, loop, multi-touch, juice */
'use strict';
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pickR = arr => arr[Math.floor(Math.random() * arr.length)];
const COL = { blue: '#4a8fe7', yellow: '#f2c14e', red: '#e05a5a', green: '#43b883', purple: '#9b6ad6', orange: '#ef8a4c', ink: '#23262b' };

/* ---- drawing helpers ---- */
const D = {
  rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); },
  outline(c, w = 3) { c.lineWidth = w; c.strokeStyle = COL.ink; c.lineJoin = 'round'; c.stroke(); },
  text(c, t, x, y, size, col = COL.ink, align = 'center', weight = 800) { c.font = `${weight} ${size}px Tajawal, system-ui, sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, x, y); },
  plane(c, x, y, s, rot, col = '#fff', stripe = '#62b6f3') {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    c.beginPath(); c.moveTo(0, -62); c.bezierCurveTo(7, -62, 9, -53, 9, -42); c.lineTo(9, -14); c.lineTo(79, 4); c.lineTo(79, 14); c.lineTo(9, 8); c.lineTo(9, 42); c.lineTo(27, 54); c.lineTo(27, 61); c.lineTo(0, 55); c.lineTo(-27, 61); c.lineTo(-27, 54); c.lineTo(-9, 42); c.lineTo(-9, 8); c.lineTo(-79, 14); c.lineTo(-79, 4); c.lineTo(-9, -14); c.lineTo(-9, -42); c.bezierCurveTo(-9, -53, -7, -62, 0, -62); c.closePath();
    c.fillStyle = col; c.fill(); D.outline(c, 3 / s * .9);
    c.fillStyle = '#dfe6ee'; D.rr(c, -46, -2, 11, 18, 5); c.fill(); D.outline(c, 2.4 / s * .9); D.rr(c, 35, -2, 11, 18, 5); c.fill(); D.outline(c, 2.4 / s * .9);
    c.strokeStyle = stripe; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-5, -48); c.lineTo(5, -48); c.stroke();
    c.restore();
  },
  bag(c, x, y, w, h, col, tag) {
    c.save(); c.translate(x, y);
    c.strokeStyle = COL.ink; c.lineWidth = 3; c.beginPath(); c.roundRect(-w * .18, -h / 2 - h * .22, w * .36, h * .3, 6); c.stroke();
    D.rr(c, -w / 2, -h / 2, w, h, 10); c.fillStyle = col; c.fill(); D.outline(c);
    c.fillStyle = 'rgba(255,255,255,.25)'; D.rr(c, -w / 2 + 6, -h / 2 + 6, w - 12, 6, 3); c.fill();
    if (tag) { c.save(); c.rotate(-.18); D.rr(c, -12, -4, 24, 26, 5); c.fillStyle = '#fff'; c.fill(); D.outline(c, 2.5); c.fillStyle = tag; D.rr(c, -7, 2, 14, 14, 4); c.fill(); c.restore(); }
    c.restore();
  },
};

/* ---- engine ---- */
const Arcade = {
  cv: null, c: null, W: 0, H: 0, dpr: 1, mini: null, mode: 'solo', running: false, t: 0, dur: 60, score: 0, combo: 0, parts: [], floats: [], shakeT: 0, raf: 0, last: 0, pointers: new Map(), paused: false,
  init() {
    this.cv = $('cv'); this.c = this.cv.getContext('2d');
    const pos = e => { const r = this.cv.getBoundingClientRect(); return { id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top }; };
    this.cv.addEventListener('pointerdown', e => { e.preventDefault(); try { this.cv.setPointerCapture(e.pointerId); } catch (err) {} const p = pos(e); this.pointers.set(p.id, p); if (this.running && this.mini.down) this.mini.down(this, p); });
    this.cv.addEventListener('pointermove', e => { if (!this.pointers.has(e.pointerId)) return; const p = pos(e); this.pointers.set(p.id, p); if (this.running && this.mini.move) this.mini.move(this, p); });
    const up = e => { if (!this.pointers.has(e.pointerId)) return; const p = pos(e); this.pointers.delete(p.id); if (this.running && this.mini.up) this.mini.up(this, p); };
    this.cv.addEventListener('pointerup', up); this.cv.addEventListener('pointercancel', up);
    window.addEventListener('resize', () => { if (this.mini) { this.resize(); this.mini.layout && this.mini.layout(this); if (window.World) World.arenaRelayout(); } });
    document.addEventListener('visibilitychange', () => { this.paused = document.hidden; this.last = performance.now(); });
    $('gExit').innerHTML = ico('x');
    $('gExit').onclick = () => { Sound.ui(); this.stop(); paintHub(); paintDock(); show('hub'); };
  },
  resize() { const r = this.cv.getBoundingClientRect(); this.dpr = Math.min(2, window.devicePixelRatio || 1); this.W = r.width; this.H = r.height; this.cv.width = Math.round(r.width * this.dpr); this.cv.height = Math.round(r.height * this.dpr); },
  start(mini, mode) {
    this.mini = mini; this.mode = mode; this.score = 0; this.combo = 0; this.t = 0; this.dur = mini.dur || 60; this.parts = []; this.floats = []; this.pointers.clear(); this.running = false;
    show('game'); this.resize(); mini.init(this); mini.layout && mini.layout(this); this.hud(); if (window.World) World.enterArena(this);
    cancelAnimationFrame(this.raf); this.last = performance.now(); this.loop();
    let n = 3; const cnt = $('count');
    const tick = () => { cnt.textContent = n > 0 ? n : L('يلا!', 'Go!'); cnt.classList.remove('go'); void cnt.offsetWidth; cnt.classList.add('go'); n > 0 ? Sound.tone(660, 660, .12, .05, 'triangle') : Sound.tone(880, 1320, .3, .05, 'triangle');
      if (n > 0) { n--; this._cd = setTimeout(tick, 700); } else { this._cd = setTimeout(() => { cnt.textContent = ''; }, 600); this.running = true; } };
    tick();
  },
  stop() { this.running = false; cancelAnimationFrame(this.raf); clearTimeout(this._cd); this.mini = null; $('count').textContent = ''; if (window.World) World.exitArena(); },
  loop() {
    this.raf = requestAnimationFrame(() => this.loop());
    const now = performance.now(); let dt = Math.min(.05, (now - this.last) / 1000); this.last = now;
    if (this.paused) dt = 0;
    if (this.running) {
      this.t += dt; this.mini.update(this, dt);
      if (this.t >= this.dur) { this.end(); return; }
    }
    this.shakeT = Math.max(0, this.shakeT - dt);
    this.parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 600 * dt; p.life -= dt; p.rot += p.vr * dt; });
    this.parts = this.parts.filter(p => p.life > 0);
    this.floats.forEach(f => { f.y -= 50 * dt; f.life -= dt; });
    this.floats = this.floats.filter(f => f.life > 0);
    this.draw(); this.hud();
  },
  draw() {
    const c = this.c; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.W, this.H);
    if (this.shakeT > 0) c.translate(rnd(-6, 6) * this.shakeT * 4, rnd(-6, 6) * this.shakeT * 4);
    this.mini && this.mini.overlay && this.mini.overlay(this, c);
    this.parts.forEach(p => { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = Math.min(1, p.life * 2); c.fillStyle = p.col; c.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .7); c.restore(); });
    this.floats.forEach(f => { c.globalAlpha = Math.min(1, f.life * 2); c.lineWidth = 6; c.strokeStyle = '#fff'; c.font = `800 ${f.size}px Tajawal, system-ui`; c.textAlign = 'center'; c.strokeText(f.t, f.x, f.y); D.text(c, f.t, f.x, f.y, f.size, f.col); c.globalAlpha = 1; });
  },
  hud() {
    $('gScore').innerHTML = `${ico('star').replace('<svg', '<svg style="color:#f2b53a"')}<i style="font-style:normal">${this.score}</i>`;
    const left = Math.max(0, Math.ceil(this.dur - this.t)); $('gTime').textContent = left;
    const k = 1 - this.t / this.dur; const bar = $('tbar'); bar.style.width = (k * 100) + '%'; bar.style.background = k < .2 ? COL.red : k < .45 ? COL.yellow : COL.green;
  },
  // juice
  burst(x, y, col, n = 14) { for (let i = 0; i < n; i++) this.parts.push({ x, y, vx: rnd(-260, 260), vy: rnd(-420, -80), life: rnd(.5, .9), s: rnd(7, 13), col: col || pickR(Object.values(COL)), rot: rnd(0, 6), vr: rnd(-12, 12) }); },
  float(t, x, y, col = COL.ink, size = 30) { this.floats.push({ t, x, y, col, size, life: 1 }); },
  hit(x, y, base = 10, col) {
    this.combo++; const mult = this.combo >= 8 ? 3 : this.combo >= 4 ? 2 : 1; const pts = base * mult; this.score += pts;
    this.float('+' + pts, x, y - 10, mult > 1 ? '#c98a00' : COL.green, mult > 1 ? 36 : 30); this.burst(x, y, col);
    if (this.combo === 4 || this.combo === 8) { this.float(this.combo === 8 ? L('خرافي! ×3', 'Legendary! ×3') : L('رهيب! ×2', 'Awesome! ×2'), this.W / 2, this.H * .3, COL.purple, 44); Sound.tone(660, 1320, .25, .05, 'triangle'); Sound.tone(990, 1980, .25, .035, 'triangle', .1); } else Sound.coin();
    return pts;
  },
  miss(x, y, msg) { this.combo = 0; this.shakeT = .18; Sound.soft(); if (msg) this.float(msg, x, y, COL.red, 24); },
  end() {
    this.running = false; const m = this.mini, score = this.score, mode = this.mode;
    const stars = m.stars.filter(s => score >= s).length;
    const coins = Math.max(5, Math.round(score / 4));
    const best = S.best[m.id] || 0; const isBest = score > best;
    if (isBest) S.best[m.id] = score;
    S.coins += coins; S.plays++; store.save();
    const card = CREW.find(c => c.game === m.id); const newCard = stars >= 1 && card && unlockCard(card.id);
    const dadLine = S.parent.dept && m.depts.includes(S.parent.dept) ? `<div class="fact" style="background:#fbf0d6;color:#7a560c">${L(`هذا قريب من شغل ${esc(whoLabel(S.parent.who))} في ${esc(deptLabel(S.parent.dept))}! اسأله كيف يسوونه في المطار الحقيقي.`, `This is close to what ${esc(whoLabel(S.parent.who))} does in ${esc(deptLabel(S.parent.dept))}! Ask how it's done at the real airport.`)}</div>` : '';
    Sound.play(stars ? 'end' : 'wing', .4);
    openSheet(`<h3>${stars === 3 ? L('أسطوري!', 'Legendary!') : stars === 2 ? L('رهيب!', 'Awesome!') : stars === 1 ? L('حلو!', 'Nice!') : L('قربت!', 'So close!')}</h3>
      <div class="stars">${[0, 1, 2].map(k => `<span>${ico('star').replace('<svg', `<svg class="${k < stars ? 'on' : 'off'}" style="animation-delay:${k * .18}s"`)}</span>`).join('')}</div>
      <div class="score">${score}</div>${isBest && best ? `<p style="margin:4px 0 0;color:#c98a00">${L('رقم قياسي جديد!', 'New best score!')}</p>` : ''}
      <div class="earn">${ico('coin')} +${coins}</div>
      ${dadLine}<div class="fact">${tx(pickR(m.facts))}</div>
      <div class="row2"><button class="btn w" id="rAgain">${L('مرة ثانية', 'Again')}</button><button class="btn y" id="rHome">${L('مطاري', 'My airport')}</button></div>`, false);
    $('rAgain').onclick = () => { closeSheet(); Arcade.start(m, mode); };
    $('rHome').onclick = () => { closeSheet(); this.stop(); paintHub(); paintDock(); show('hub'); if (newCard) setTimeout(() => cardSheet(card, true), 350); };
    if (newCard) $('rHome').innerHTML = L('مطاري', 'My airport') + ' <span class="newDot">+1</span>';
  },
};

function gameIntro(m) {
  Sound.ui();
  openSheet(`<div class="big" style="background:${m.color}">${ico(m.icon)}</div><h3>${tx(m.title)}</h3>
    <div class="how">${ico('hand')}<span>${tx(m.how)}</span></div>
    <div class="modes"><button class="mode" id="mSolo">${ico('one')}${L('لحالي', 'Solo')}<small>${L('تحدّى رقمك', 'Beat your score')}</small></button><button class="mode" id="mDuo" style="box-shadow:0 0 0 3px ${m.color},inset 0 -5px 0 rgba(0,0,0,.05)">${ico('two')}${L('نلعب سوا', 'Play together')}<small>${tx(m.duoHint)}</small></button></div>`);
  $('mSolo').onclick = () => { closeSheet(); Arcade.start(m, 'solo'); };
  $('mDuo').onclick = () => { closeSheet(); Arcade.start(m, 'duo'); };
}
