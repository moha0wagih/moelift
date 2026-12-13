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
  M.st = () => ({ items, plane, engines, engineOn: () => engineOn > 0 });
  M.overlay = (G, c) => {
    if (G.mode === 'duo') { c.fillStyle = 'rgba(74,143,231,.08)'; c.fillRect(G.W / 2, 0, G.W / 2, G.H); c.fillStyle = 'rgba(67,184,131,.08)'; c.fillRect(0, 0, G.W / 2, G.H); }
    engines(G).forEach(e => { c.beginPath(); c.arc(e.x, e.y, 46 + (engineOn > 0 ? Math.sin(G.t * 14) * 4 : 0), Math.PI, TAU); c.closePath(); c.fillStyle = engineOn > 0 ? 'rgba(224,90,90,.32)' : 'rgba(224,90,90,.12)'; c.fill(); c.setLineDash([7, 6]); c.strokeStyle = COL.red; c.lineWidth = 2.5; c.stroke(); c.setLineDash([]); });
    items.forEach(it => { if (!it.bad) return; const k = it.life / it.max; c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(it.x, it.y - 4, 28, 0, TAU); c.stroke(); c.strokeStyle = k < .35 ? COL.red : COL.green; c.beginPath(); c.arc(it.x, it.y - 4, 28, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); });
  };
  MINIS.push(M);
})();
