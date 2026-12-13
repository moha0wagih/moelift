/* برج المراقبة — draw a path, land each plane on the runway of its colour */
(() => {
  const M = {
    id: 'tower', title: { ar: 'برج المراقبة', en: 'Control Tower' }, icon: 'plane', color: COL.blue, dur: 60,
    how: { ar: 'اسحب من الطائرة إلى المدرج اللي بنفس لونها', en: 'Draw a line from each plane to the runway of its colour' },
    duoHint: { ar: 'كل واحد يرسم بإصبعه', en: 'Each player draws with a finger' },
    stars: [50, 110, 170], depts: ['العمليات', 'السلامة'],
    facts: [{ ar: 'الطائرات تهبط عكس اتجاه الرياح، عشان تخفّ سرعتها على الأرض ويصير الهبوط أقصر.', en: 'Planes land into the wind, so they slow down faster and need less runway.' }, { ar: 'برج المراقبة هو اللي يعطي كل طائرة إذن الهبوط والإقلاع، ويرتّب دورها.', en: 'The control tower gives every plane permission to land and take off, and sets its turn.' }, { ar: 'كل مدرج له رقم مكتوب في أوله، والرقم يدل على اتجاهه.', en: 'Every runway has a number painted at its start that tells its direction.' }],
  };
  let planes, runways, spawnT, hintT, drags;
  M.init = G => { planes = []; spawnT = 1; hintT = 0; drags = new Map(); };
  M.layout = G => {
    const w = G.W * .76, x = (G.W - w) / 2, h = Math.max(30, Math.min(44, G.H * .045));
    runways = [
      { col: 'blue', x, y: G.H * .56, w, h },
      { col: 'yellow', x, y: G.H * .74, w, h },
    ];
  };
  function spawn(G) {
    const big = Math.random() < .5, side = Math.floor(rnd(0, 3)); // 0 top, 1 left, 2 right
    let x, y, a;
    if (side === 0) { x = rnd(G.W * .15, G.W * .85); y = -30; a = rnd(Math.PI * .3, Math.PI * .7); }
    else if (side === 1) { x = -30; y = rnd(G.H * .14, G.H * .42); a = rnd(-.3, .5); }
    else { x = G.W + 30; y = rnd(G.H * .14, G.H * .42); a = Math.PI + rnd(-.5, .3); }
    planes.push({ x, y, a, v: big ? 42 : 52, s: big ? .4 : .3, col: big ? 'blue' : 'yellow', fuel: 1, life: 24, path: [], state: 'fly', k: 0 });
  }
  M.update = (G, dt) => {
    hintT += dt;
    const duo = G.mode === 'duo', cap = duo ? 9 : 6;
    const interval = Math.max(duo ? 1.1 : 1.5, 3.2 - G.t * .03) * (duo ? .75 : 1);
    spawnT -= dt; if (spawnT <= 0 && planes.filter(p => p.state === 'fly').length < cap) { spawn(G); spawnT = interval; }
    planes.forEach(p => {
      if (p.state === 'land') { p.k += dt / 1.2; p.x += Math.cos(p.a) * 60 * dt; p.s *= (1 - dt * .5); if (p.k >= 1) p.state = 'done'; return; }
      if (p.state === 'leave') { p.x += Math.cos(p.a) * 140 * dt; p.y += Math.sin(p.a) * 140 * dt; p.k += dt; if (p.k > 2) p.state = 'done'; return; }
      // steer along the drawn path
      if (p.path.length) {
        const t = p.path[0], dx = t.x - p.x, dy = t.y - p.y;
        if (Math.hypot(dx, dy) < 10) p.path.shift(); else { const want = Math.atan2(dy, dx); let d = want - p.a; d = Math.atan2(Math.sin(d), Math.cos(d)); p.a += d * Math.min(1, dt * 9); }
      }
      p.x += Math.cos(p.a) * p.v * dt; p.y += Math.sin(p.a) * p.v * dt;
      // stay on screen
      const m = 24, top = G.H * .1;
      if (p.x < m && Math.cos(p.a) < 0 || p.x > G.W - m && Math.cos(p.a) > 0) { if (p.k > 2) { p.a = Math.PI - p.a; p.path = []; } }
      if (p.y < top && Math.sin(p.a) < 0 && p.k > 2) { p.a = -p.a; p.path = []; }
      if (p.y > G.H - m && Math.sin(p.a) > 0) { p.a = -p.a; p.path = []; }
      p.k += dt;
      // landing: plane over its own runway
      const r = runways.find(r => r.col === p.col);
      if (p.k > 1 && p.x > r.x + 10 && p.x < r.x + r.w - 10 && Math.abs(p.y - (r.y + r.h / 2)) < r.h * .5) {
        p.state = 'land'; p.k = 0; p.y = r.y + r.h / 2; p.a = Math.cos(p.a) >= 0 ? 0 : Math.PI; p.path = [];
        G.hit(p.x, p.y - 20, 10, COL[p.col]);
      }
      // fuel
      p.life -= dt; p.fuel = Math.max(0, p.life / 24);
      if (p.life <= 0) { p.state = 'leave'; p.k = 0; p.path = []; p.a = -Math.PI / 2; G.miss(p.x, p.y, L('راحت لمطار ثاني', 'Diverted!')); }
    });
    planes = planes.filter(p => p.state !== 'done');
  };
  M.down = (G, pt) => {
    let best = null, bd = 46;
    planes.forEach(p => { if (p.state !== 'fly') return; const d = Math.hypot(p.x - pt.x, p.y - pt.y); if (d < bd) { bd = d; best = p; } });
    if (best) { best.path = [{ x: pt.x, y: pt.y }]; drags.set(pt.id, best); hintT = 99; Sound.play('step', .3); }
  };
  M.move = (G, pt) => { const p = drags.get(pt.id); if (!p || p.state !== 'fly') return; const l = p.path[p.path.length - 1]; if (!l || Math.hypot(l.x - pt.x, l.y - pt.y) > 9) p.path.push({ x: pt.x, y: pt.y }); };
  M.up = (G, pt) => { drags.delete(pt.id); };
  M.draw = (G, c) => {
    // ground
    c.fillStyle = '#cfd8c4'; c.fillRect(0, 0, G.W, G.H);
    c.fillStyle = '#c6d0ba'; for (let y = 0; y < G.H; y += 46) c.fillRect(0, y, G.W, 20);
    c.fillStyle = '#e8dcc2'; c.fillRect(0, G.H * .88, G.W, G.H * .12);
    // runways
    runways.forEach(r => {
      D.rr(c, r.x, r.y, r.w, r.h, 8); c.fillStyle = '#4a4f57'; c.fill(); D.outline(c);
      c.fillStyle = '#fff'; for (let x = r.x + 40; x < r.x + r.w - 40; x += 34) c.fillRect(x, r.y + r.h / 2 - 2, 18, 4);
      c.fillStyle = COL[r.col]; D.rr(c, r.x - 4, r.y - 4, 26, r.h + 8, 7); c.fill(); D.outline(c, 2.5); D.rr(c, r.x + r.w - 22, r.y - 4, 26, r.h + 8, 7); c.fill(); D.outline(c, 2.5);
    });
    // paths
    planes.forEach(p => { if (!p.path.length || p.state !== 'fly') return; c.save(); c.setLineDash([10, 9]); c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = COL[p.col]; c.globalAlpha = .9; c.beginPath(); c.moveTo(p.x, p.y); p.path.forEach(q => c.lineTo(q.x, q.y)); c.stroke(); c.restore(); });
    // planes
    planes.forEach(p => {
      c.save(); if (p.state === 'leave') c.globalAlpha = Math.max(0, 1 - p.k / 2);
      // shadow
      c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.ellipse(p.x + 8, p.y + 14, 26 * p.s / .4, 12 * p.s / .4, 0, 0, TAU); c.fill();
      D.plane(c, p.x, p.y, p.s, p.a + Math.PI / 2, '#fff', COL[p.col]);
      if (p.state === 'fly') {
        const R = 40 * p.s / .4 + 6, low = p.fuel < .3, blink = low && Math.floor(G.t * 6) % 2;
        c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(p.x, p.y, R, 0, TAU); c.stroke();
        c.strokeStyle = blink ? COL.red : COL[p.col]; c.beginPath(); c.arc(p.x, p.y, R, -Math.PI / 2, -Math.PI / 2 + TAU * p.fuel); c.stroke();
      }
      c.restore();
    });
    // first-time hint: a hand dragging to the right runway
    if (hintT < 6 && planes.length && G.running) {
      const p = planes.find(q => q.state === 'fly'); if (p) { const r = runways.find(r => r.col === p.col); const k = (hintT % 1.6) / 1.6;
        const hx = p.x + (r.x + r.w / 2 - p.x) * k, hy = p.y + (r.y + r.h / 2 - p.y) * k;
        c.save(); c.globalAlpha = .9; c.fillStyle = '#fff'; c.beginPath(); c.arc(hx, hy, 16, 0, TAU); c.fill(); D.outline(c, 3); c.restore(); }
    }
  };
  MINIS.push(M);
})();
