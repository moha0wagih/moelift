/* سير الحقائب — drag each bag to the cart of its tag colour */
(() => {
  const M = {
    id: 'bags', title: { ar: 'سير الحقائب', en: 'Baggage Belt' }, icon: 'bag', color: COL.yellow, dur: 60,
    how: { ar: 'اسحب كل شنطة للعربة اللي بلون بطاقتها', en: 'Drag each bag to the cart that matches its tag colour' },
    duoHint: { ar: 'كل واحد له سير', en: 'Each player gets a belt' },
    stars: [80, 160, 240], depts: ['الخدمات الأرضية', 'العمليات'],
    facts: [{ ar: 'كل شنطة عليها بطاقة فيها رمز المطار اللي رايحة له. رمز مطار جدة هو JED.', en: 'Every bag has a tag with the code of the airport it is going to. Jeddah\'s code is JED.' }, { ar: 'تحت صالات المطار شبكة طويلة من السيور توصل كل شنطة لطائرتها.', en: 'Under the terminals, a long network of belts carries every bag to its plane.' }, { ar: 'فريق الحقائب يحمّل الشنط بترتيب، عشان الطائرة تكون متوازنة.', en: 'The baggage team loads bags in order, so the plane stays balanced.' }],
  };
  const COLS = ['blue', 'red', 'green', 'purple'];
  let belts, carts, bags, spawnT, drags, speed;
  M.init = G => { bags = []; spawnT = .4; drags = new Map(); speed = 70; };
  M.layout = G => {
    const duo = G.mode === 'duo', bh = Math.min(120, G.H * .13);
    belts = duo ? [{ y: G.H * .34, h: bh }, { y: G.H * .56, h: bh }] : [{ y: G.H * .4, h: bh }];
    const mk = y => COLS.map((col, k) => { const gap = 10, w = (G.W - gap * 5) / 4; return { col, x: G.W - gap - (k + 1) * (w + gap) + gap, y, w, h: Math.min(110, G.H * .12) }; });
    carts = duo ? mk(G.H * .14).concat(mk(G.H * .76)) : mk(G.H * .7);
  };
  M.update = (G, dt) => {
    speed = Math.min(160, 70 + G.t * 1.6);
    const n = G.t < 12 ? 3 : 4, interval = Math.max(.75, 1.7 - G.t * .015) * (G.mode === 'duo' ? .9 : 1);
    spawnT -= dt;
    if (spawnT <= 0) {
      spawnT = interval;
      belts.forEach((b, i) => { if (G.mode === 'duo' || i === 0) {
        const gold = Math.random() < .06;
        bags.push({ belt: i, x: G.W + 50 + rnd(0, 30), y: b.y + b.h / 2, col: gold ? 'gold' : COLS[Math.floor(rnd(0, n))], body: pickR(['#3a3f47', '#6b4e3d', '#1f3b63', '#8a8f96']), w: 66, h: 48, drag: false, s: 1, out: 0 });
      } });
    }
    bags.forEach(b => {
      if (b.drag) return;
      if (b.out) { b.out += dt; b.s = Math.max(0, 1 - b.out * 3); return; }
      const belt = belts[b.belt]; b.y += (belt.y + belt.h / 2 - b.y) * Math.min(1, dt * 10);
      b.x -= speed * dt;
      if (b.x < -50) { b.out = .01; b.gone = true; G.miss(40, belt.y - 10, L('فاتت!', 'Missed!')); }
    });
    bags = bags.filter(b => !(b.out && b.s <= 0));
  };
  const cartAt = (x, y) => carts.find(c => x > c.x && x < c.x + c.w && y > c.y - 20 && y < c.y + c.h + 20);
  M.down = (G, p) => {
    for (let i = bags.length - 1; i >= 0; i--) { const b = bags[i]; if (b.out || b.drag) continue;
      if (Math.abs(p.x - b.x) < 44 && Math.abs(p.y - b.y) < 40) { b.drag = true; b.ox = b.x - p.x; b.oy = b.y - p.y; drags.set(p.id, b); Sound.play('step', .3); return; } }
  };
  M.move = (G, p) => { const b = drags.get(p.id); if (b) { b.x = p.x + b.ox; b.y = p.y + b.oy; } };
  M.up = (G, p) => {
    const b = drags.get(p.id); if (!b) return; drags.delete(p.id); b.drag = false;
    const c = cartAt(b.x, b.y);
    if (!c) return; // back to the belt
    if (b.col === 'gold' || b.col === c.col) { b.out = .01; c.pulse = 1; G.hit(c.x + c.w / 2, c.y, b.col === 'gold' ? 30 : 10, COL[c.col]); }
    else { G.miss(b.x, b.y - 30, L('عربة ثانية!', 'Wrong cart!')); }
  };
  M.draw = (G, c) => {
    c.fillStyle = '#e9e2d4'; c.fillRect(0, 0, G.W, G.H);
    c.fillStyle = '#e1d8c7'; for (let x = 0; x < G.W; x += 60) c.fillRect(x, 0, 2, G.H);
    belts.forEach(b => {
      D.rr(c, -10, b.y, G.W + 20, b.h, 14); c.fillStyle = '#3a3f47'; c.fill(); D.outline(c);
      c.fillStyle = '#4a4f57'; const off = (G.t * speed) % 40; for (let x = -40 + (40 - off); x < G.W + 40; x += 40) c.fillRect(x, b.y + 8, 4, b.h - 16);
      c.fillStyle = '#f2c14e'; c.fillRect(0, b.y + b.h - 6, G.W, 4);
    });
    carts.forEach(k => {
      k.pulse = Math.max(0, (k.pulse || 0) - .04); const sc = 1 + k.pulse * .12;
      c.save(); c.translate(k.x + k.w / 2, k.y + k.h / 2); c.scale(sc, sc);
      D.rr(c, -k.w / 2, -k.h / 2, k.w, k.h * .78, 14); c.fillStyle = COL[k.col]; c.fill(); D.outline(c);
      c.fillStyle = 'rgba(255,255,255,.28)'; D.rr(c, -k.w / 2 + 8, -k.h / 2 + 8, k.w - 16, 8, 4); c.fill();
      c.fillStyle = COL.ink; [-k.w / 3, k.w / 3].forEach(x => { c.beginPath(); c.arc(x, k.h * .3, 9, 0, TAU); c.fill(); });
      c.restore();
    });
    bags.slice().sort((a, b) => a.drag - b.drag).forEach(b => {
      c.save(); c.translate(b.x, b.y); c.scale(b.s * (b.drag ? 1.15 : 1), b.s * (b.drag ? 1.15 : 1));
      if (b.drag) { c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(6, 34, 34, 10, 0, 0, TAU); c.fill(); }
      D.bag(c, 0, 0, b.w, b.h, b.body, b.col === 'gold' ? '#f2b53a' : COL[b.col]);
      if (b.col === 'gold') { c.strokeStyle = '#f2b53a'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 44 + Math.sin(G.t * 8) * 3, 0, TAU); c.stroke(); }
      c.restore();
    });
  };
  MINIS.push(M);
})();
