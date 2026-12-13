/* عين السلامة — tap the loose objects before the engines pull them in; leave the cones */
(() => {
  const M = {
    id: 'safety', title: { ar: 'عين السلامة', en: 'Safety Eye' }, icon: 'broom', color: COL.red, dur: 60,
    how: { ar: 'المس أي شي مرمي على الأرض بسرعة، واترك الأقماع مكانها', en: 'Tap anything left on the ground, fast. Leave the cones where they are' },
    duoHint: { ar: 'كل واحد له نص الساحة', en: 'Each player gets half the apron' },
    stars: [100, 200, 300], depts: ['السلامة', 'العمليات', 'الأمن'],
    facts: [{ ar: 'أي قطعة صغيرة على الأرض ممكن يسحبها محرك الطائرة. اسمها في المطارات FOD، وفرق السلامة تمشّط الساحة باستمرار.', en: 'Any small object on the ground can be sucked into an engine. Airports call it FOD, and safety teams sweep the apron all the time.' }, { ar: 'الأقماع البرتقالية حول الطائرة تحدد مناطق ممنوع الاقتراب منها.', en: 'Orange cones around a plane mark the zones no one should enter.' }, { ar: 'في الساحة كل شخص يلبس سترة عاكسة، عشان يبان للسائقين من بعيد.', en: 'On the apron everyone wears a reflective vest, so drivers can see them from far away.' }],
  };
  const FOD = ['bolt', 'bottle', 'can', 'stone'], OK = ['cone', 'chock'];
  let items, spawnT, engineT, engineOn, side;
  M.init = G => { items = []; spawnT = .5; engineT = 12; engineOn = 0; side = 0; };
  M.layout = G => {};
  const plane = G => ({ x: G.W / 2, y: G.H * .52, s: Math.min(G.W, G.H) / 260 });
  const engines = G => { const p = plane(G); return [{ x: p.x - 40 * p.s, y: p.y + 7 * p.s }, { x: p.x + 40 * p.s, y: p.y + 7 * p.s }]; };
  function spawn(G) {
    const duo = G.mode === 'duo'; side = 1 - side;
    let x, y, near = false;
    if (engineOn > 0 && Math.random() < .55) { const e = pickR(engines(G)); x = e.x + rnd(-50, 50); y = e.y - rnd(30, 80); near = true; }
    else {
      const half = duo ? (side ? [G.W / 2 + 30, G.W - 30] : [30, G.W / 2 - 30]) : [30, G.W - 30];
      x = rnd(half[0], half[1]); y = rnd(G.H * .16, G.H * .9);
      const p = plane(G); if (Math.abs(x - p.x) < 20 * p.s && Math.abs(y - p.y) < 60 * p.s) x += 80;
    }
    const bad = Math.random() < (G.t < 8 ? .85 : .72);
    items.push({ x, y, kind: bad ? pickR(FOD) : pickR(OK), bad, life: Math.max(1.6, 2.6 - G.t * .015), max: 0, age: 0, near, rot: rnd(-.6, .6) });
    items[items.length - 1].max = items[items.length - 1].life;
  }
  M.update = (G, dt) => {
    const duo = G.mode === 'duo';
    engineT -= dt; if (engineT <= 0) { engineOn = 5; engineT = 15; G.float(L('المحرك شغال! ×2', 'Engines on! ×2'), G.W / 2, G.H * .26, COL.red, 34); Sound.play('wing', .5); }
    engineOn = Math.max(0, engineOn - dt);
    spawnT -= dt; const cap = duo ? 10 : 6;
    if (spawnT <= 0 && items.length < cap) { spawn(G); spawnT = Math.max(duo ? .32 : .5, .95 - G.t * .008) ; }
    items.forEach(it => { it.age += dt; it.life -= dt; if (it.life <= 0 && it.bad && !it.hit) { G.combo = 0; G.float(L('طار!', 'Gone!'), it.x, it.y, COL.red, 22); } });
    items = items.filter(it => it.life > 0 && !it.hit);
  };
  M.down = (G, p) => {
    let best = null, bd = 40;
    items.forEach(it => { const d = Math.hypot(it.x - p.x, it.y - p.y); if (d < bd) { bd = d; best = it; } });
    if (!best) return;
    best.hit = true;
    if (best.bad) G.hit(best.x, best.y, best.near && engineOn > 0 ? 20 : 10, COL.green);
    else G.miss(best.x, best.y - 24, L('هذا مكانه صح!', 'That one belongs there!'));
  };
  function drawItem(c, it) {
    c.save(); c.translate(it.x, it.y); c.rotate(it.rot); const pop = Math.min(1, it.age * 6); c.scale(pop, pop);
    switch (it.kind) {
      case 'bolt': c.beginPath(); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; c.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); } c.closePath(); c.fillStyle = '#9aa1aa'; c.fill(); D.outline(c); c.fillStyle = '#5d636b'; c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.fill(); break;
      case 'bottle': D.rr(c, -9, -18, 18, 32, 7); c.fillStyle = '#7fc8b0'; c.fill(); D.outline(c); D.rr(c, -5, -25, 10, 9, 3); c.fillStyle = '#4a8fe7'; c.fill(); D.outline(c, 2.5); break;
      case 'can': D.rr(c, -11, -15, 22, 30, 6); c.fillStyle = '#e05a5a'; c.fill(); D.outline(c); c.fillStyle = '#fff'; c.fillRect(-11, -3, 22, 6); break;
      case 'stone': c.beginPath(); c.ellipse(0, 0, 15, 11, .4, 0, TAU); c.fillStyle = '#a08664'; c.fill(); D.outline(c); break;
      case 'cone': c.beginPath(); c.moveTo(0, -20); c.lineTo(14, 14); c.lineTo(-14, 14); c.closePath(); c.fillStyle = '#ef8a4c'; c.fill(); D.outline(c); c.fillStyle = '#fff'; c.fillRect(-7, -2, 14, 5); break;
      case 'chock': D.rr(c, -16, -9, 13, 18, 4); c.fillStyle = '#f2c14e'; c.fill(); D.outline(c); D.rr(c, 3, -9, 13, 18, 4); c.fill(); D.outline(c); break;
    }
    c.restore();
    if (it.bad) { const k = it.life / it.max; c.lineWidth = 4; c.strokeStyle = k < .35 ? COL.red : 'rgba(35,38,43,.35)'; c.beginPath(); c.arc(it.x, it.y, 26, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); }
  }
  M.draw = (G, c) => {
    c.fillStyle = '#c9c4b8'; c.fillRect(0, 0, G.W, G.H);
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; for (let x = 0; x < G.W; x += 90) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, G.H); c.stroke(); } for (let y = 0; y < G.H; y += 90) { c.beginPath(); c.moveTo(0, y); c.lineTo(G.W, y); c.stroke(); }
    if (G.mode === 'duo') { c.fillStyle = 'rgba(74,143,231,.08)'; c.fillRect(G.W / 2, 0, G.W / 2, G.H); c.fillStyle = 'rgba(67,184,131,.08)'; c.fillRect(0, 0, G.W / 2, G.H); c.setLineDash([12, 10]); c.strokeStyle = 'rgba(35,38,43,.3)'; c.lineWidth = 3; c.beginPath(); c.moveTo(G.W / 2, G.H * .12); c.lineTo(G.W / 2, G.H); c.stroke(); c.setLineDash([]); }
    c.strokeStyle = '#f2c14e'; c.lineWidth = 5; c.setLineDash([16, 12]); c.beginPath(); c.moveTo(G.W / 2, 0); c.lineTo(G.W / 2, G.H * .3); c.stroke(); c.setLineDash([]);
    const p = plane(G);
    // engine danger zones
    engines(G).forEach(e => { c.beginPath(); c.arc(e.x, e.y, 46 + (engineOn > 0 ? Math.sin(G.t * 14) * 4 : 0), Math.PI, TAU); c.closePath(); c.fillStyle = engineOn > 0 ? 'rgba(224,90,90,.28)' : 'rgba(224,90,90,.1)'; c.fill(); c.setLineDash([7, 6]); c.strokeStyle = COL.red; c.lineWidth = 2.5; c.stroke(); c.setLineDash([]); });
    c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.ellipse(p.x + 10, p.y + 18, 80 * p.s, 40 * p.s, 0, 0, TAU); c.fill();
    D.plane(c, p.x, p.y, p.s, 0, '#fff', '#62b6f3');
    items.forEach(it => drawItem(c, it));
  };
  MINIS.push(M);
})();
