/* جاهز للإقلاع — give each plane what it needs, then push it back on time */
(() => {
  const M = {
    id: 'turn', title: { ar: 'جاهز للإقلاع', en: 'Ready for Take-off' }, icon: 'gear', color: COL.orange, dur: 60,
    how: { ar: 'شوف ايش تحتاج الطائرة، واسحب لها السيارة الصح', en: 'See what the plane needs, and drag the right vehicle to it' },
    duoHint: { ar: 'كل واحد له بوابة', en: 'Each player gets a gate' },
    stars: [120, 250, 380], depts: ['الخدمات الأرضية', 'العمليات', 'الهندسة والصيانة'],
    facts: [{ ar: 'بين هبوط الطائرة وإقلاعها من جديد تشتغل فرق كثيرة في نفس الوقت: الوقود والتنظيف والأكل والشنط.', en: 'Between landing and the next take-off, many teams work at once: fuel, cleaning, food and bags.' }, { ar: 'سيارة صغيرة قوية اسمها القاطرة تدفع الطائرة للخلف من البوابة.', en: 'A small, strong vehicle called a pushback tug pushes the plane back from the gate.' }, { ar: 'كل دقيقة تأخير عند البوابة ممكن تأخر رحلات ثانية بعدها.', en: 'Every minute of delay at the gate can delay other flights after it.' }],
  };
  const NEEDS = [
    { id: 'fuel', col: COL.red }, { id: 'food', col: COL.green }, { id: 'bags', col: COL.blue }, { id: 'clean', col: COL.purple },
  ];
  let gates, docks, drags, tokens;
  function icon(c, id, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = 3; c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineCap = 'round'; c.lineJoin = 'round';
    if (id === 'fuel') { c.beginPath(); c.moveTo(0, -13); c.bezierCurveTo(9, -2, 11, 3, 11, 6); c.arc(0, 6, 11, 0, Math.PI); c.bezierCurveTo(-11, 3, -9, -2, 0, -13); c.fill(); }
    if (id === 'food') { c.beginPath(); c.arc(0, 2, 11, Math.PI, 0); c.fill(); c.fillRect(-14, 3, 28, 4); c.beginPath(); c.arc(0, -10, 2.5, 0, TAU); c.fill(); }
    if (id === 'bags') { c.strokeRect(-11, -6, 22, 16); c.beginPath(); c.moveTo(-5, -6); c.lineTo(-5, -11); c.lineTo(5, -11); c.lineTo(5, -6); c.stroke(); }
    if (id === 'clean') { [[0, -2, 9], [-9, 8, 4], [10, 8, 4]].forEach(([a, b, r]) => { c.beginPath(); c.moveTo(a, b - r); c.lineTo(a + r * .35, b - r * .35); c.lineTo(a + r, b); c.lineTo(a + r * .35, b + r * .35); c.lineTo(a, b + r); c.lineTo(a - r * .35, b + r * .35); c.lineTo(a - r, b); c.lineTo(a - r * .35, b - r * .35); c.closePath(); c.fill(); }); }
    c.restore();
  }
  function newPlane(g) {
    const k = 2 + Math.floor(rnd(0, 3)); // 2 to 4 needs
    g.needs = NEEDS.slice().sort(() => Math.random() - .5).slice(0, Math.min(4, k)).map(n => ({ ...n, done: false }));
    g.state = 'in'; g.k = 0; g.wait = 14; g.col = pickR(['#ffffff', '#fdf6e8', '#eef4fb']);
  }
  M.init = G => { drags = new Map(); tokens = []; gates = null; };
  M.layout = G => {
    const duo = G.mode === 'duo';
    const xs = duo ? [G.W * .73, G.W * .27] : [G.W / 2];
    const keep = gates;
    gates = xs.map((x, i) => (keep && keep[i] ? Object.assign(keep[i], { x }) : { x, y: G.H * .42 }));
    gates.forEach(g => { g.y = G.H * .42; g.s = Math.min(1.25, Math.min(G.W / xs.length, G.H * .62) / 250); if (!g.needs) newPlane(g); });
    const dy = G.H - Math.max(70, G.H * .11);
    docks = [];
    const per = duo ? [[G.W / 2, G.W], [0, G.W / 2]] : [[0, G.W]];
    per.forEach(([a, b]) => { const w = (b - a) / 4; NEEDS.forEach((n, k) => docks.push({ ...n, x: b - w * (k + .5), y: dy, r: Math.min(34, w * .36) })); });
  };
  M.update = (G, dt) => {
    gates.forEach(g => {
      g.k += dt;
      if (g.state === 'in' && g.k > .8) { g.state = 'wait'; g.k = 0; }
      else if (g.state === 'wait') {
        g.wait -= dt;
        if (g.needs.every(n => n.done)) { g.state = 'out'; g.k = 0; G.hit(g.x, g.y - 70 * g.s, 30, COL.orange); G.float(L('أقلعت في وقتها!', 'On time!'), g.x, g.y - 110 * g.s, COL.green, 26); Sound.play('wing', .5); }
        else if (g.wait <= 0) { g.state = 'out'; g.k = 0; g.late = true; G.miss(g.x, g.y - 90 * g.s, L('تأخرت الرحلة!', 'Delayed!')); }
      } else if (g.state === 'out' && g.k > 1.1) { g.late = false; newPlane(g); }
    });
    tokens.forEach(t => { t.k += dt * 2.6; });
    tokens = tokens.filter(t => t.k < 1);
  };
  const dockAt = (x, y) => docks.find(d => Math.hypot(d.x - x, d.y - y) < d.r + 14);
  const gateAt = (x, y) => gates.find(g => Math.abs(g.x - x) < 120 * g.s && Math.abs(g.y - y) < 120 * g.s);
  M.down = (G, p) => { const d = dockAt(p.x, p.y); if (d) { drags.set(p.id, { d, x: p.x, y: p.y }); Sound.play('step', .3); } };
  M.move = (G, p) => { const q = drags.get(p.id); if (q) { q.x = p.x; q.y = p.y; } };
  M.up = (G, p) => {
    const q = drags.get(p.id); if (!q) return; drags.delete(p.id);
    const g = gateAt(q.x, q.y); if (!g || g.state !== 'wait') return;
    const need = g.needs.find(n => n.id === q.d.id && !n.done);
    if (need) { need.done = true; tokens.push({ x0: q.x, y0: q.y, g, col: q.d.col, id: q.d.id, k: 0 }); G.hit(g.x, g.y - 40 * g.s, 10, q.d.col); }
    else G.miss(q.x, q.y - 30, L('ما تحتاجها!', 'Not needed!'));
  };
  M.draw = (G, c) => {
    c.fillStyle = '#d4d0c6'; c.fillRect(0, 0, G.W, G.H);
    // terminal strip at the top
    D.rr(c, -10, G.H * .1, G.W + 20, G.H * .1, 0); c.fillStyle = '#f7f3ec'; c.fill(); D.outline(c);
    c.fillStyle = '#a9d3f2'; for (let x = 14; x < G.W; x += 48) { D.rr(c, x, G.H * .12, 32, G.H * .06, 6); c.fill(); }
    gates.forEach(g => {
      // stand marking
      c.strokeStyle = '#f2c14e'; c.lineWidth = 5; c.setLineDash([14, 10]); c.beginPath(); c.moveTo(g.x, G.H * .2); c.lineTo(g.x, G.H * .8); c.stroke(); c.setLineDash([]);
      let py = g.y;
      if (g.state === 'in') py = g.y + (1 - Math.min(1, g.k / .8)) * G.H * .5;
      if (g.state === 'out') py = g.y + Math.pow(Math.min(1, g.k / 1.1), 2) * G.H * .7;
      c.save(); if (g.state === 'out') c.globalAlpha = Math.max(0, 1 - g.k / 1.1);
      D.plane(c, g.x, py, g.s, 0, g.col, '#62b6f3');
      c.restore();
      if (g.state === 'wait') {
        // need bubbles
        const n = g.needs.length, R = Math.min(30, 26 * Math.max(.8, g.s * .9));
        g.needs.forEach((nd, k) => {
          const bx = g.x + (k - (n - 1) / 2) * (R * 2.4), by = Math.max(G.H * .22 + R, g.y - 92 * g.s - R);
          c.beginPath(); c.arc(bx, by, R, 0, TAU); c.fillStyle = nd.done ? '#e8f6ee' : nd.col; c.fill(); D.outline(c);
          if (nd.done) { c.strokeStyle = COL.green; c.lineWidth = 5; c.beginPath(); c.moveTo(bx - R * .4, by); c.lineTo(bx - R * .1, by + R * .3); c.lineTo(bx + R * .45, by - R * .3); c.stroke(); }
          else icon(c, nd.id, bx, by, R / 16);
        });
        // patience bar
        const w = 120 * g.s + 20, k = Math.max(0, g.wait / 14);
        D.rr(c, g.x - w / 2, g.y + 75 * g.s, w, 10, 5); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill();
        D.rr(c, g.x - w / 2, g.y + 75 * g.s, w * k, 10, 5); c.fillStyle = k < .3 ? COL.red : k < .6 ? COL.yellow : COL.green; c.fill();
      }
    });
    // tokens flying to the plane
    tokens.forEach(t => { const x = t.x0 + (t.g.x - t.x0) * t.k, y = t.y0 + (t.g.y - t.y0) * t.k; c.beginPath(); c.arc(x, y, 18 * (1 - t.k * .5), 0, TAU); c.fillStyle = t.col; c.fill(); D.outline(c); });
    // dock
    const dy = docks.length ? docks[0].y : G.H - 60;
    D.rr(c, 6, dy - 48, G.W - 12, 96, 24); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill(); D.outline(c, 2.5);
    docks.forEach(d => { D.rr(c, d.x - d.r, d.y - d.r, d.r * 2, d.r * 2, d.r * .5); c.fillStyle = d.col; c.fill(); D.outline(c); icon(c, d.id, d.x, d.y, d.r / 18); });
    drags.forEach(q => { c.globalAlpha = .9; D.rr(c, q.x - 30, q.y - 30, 60, 60, 16); c.fillStyle = q.d.col; c.fill(); D.outline(c); icon(c, q.d.id, q.x, q.y, 1.6); c.globalAlpha = 1; });
  };
  MINIS.push(M);
})();
