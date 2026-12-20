// Procedural pixel textures (PS1 look). Each one can be replaced later by a
// painted PNG in /textures (listed in textures/manifest.json) without code changes.
import * as THREE from 'three';

let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + rnd() * (b - a);
const ri = (a, b) => Math.floor(rr(a, b + 1));

function hex(c) { return '#' + c.toString(16).padStart(6, '0'); }
function shade(c, f) {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const cl = v => Math.max(0, Math.min(255, Math.round(v)));
  return (cl(r * f) << 16) | (cl(g * f) << 8) | cl(b * f);
}
function noiseFill(ctx, S, base, amt = 0.12, px = 1) {
  for (let y = 0; y < S; y += px) for (let x = 0; x < S; x += px) {
    ctx.fillStyle = hex(shade(base, 1 + rr(-amt, amt)));
    ctx.fillRect(x, y, px, px);
  }
}

// ---------- generators ----------
const G = {
  coral(ctx, S) { // Al-Balad coral-stone blocks
    noiseFill(ctx, S, 0xd9c29c, 0.05);
    const rows = 8, h = S / rows;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * rr(4, 12);
      x = -x;
      while (x < S) {
        const w = ri(10, 22);
        const c = [0xead3ad, 0xdcc299, 0xd2b68d, 0xe4cba2, 0xc9ab84][ri(0, 4)];
        for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
          ctx.fillStyle = hex(shade(c, 1 + rr(-0.07, 0.07) - (rnd() < 0.04 ? 0.18 : 0)));
          ctx.fillRect(((x + xx) % S + S) % S, r * h + yy, 1, 1);
        }
        x += w;
      }
      ctx.fillStyle = '#a88c6a'; ctx.fillRect(0, r * h + h - 1, S, 1);
    }
  },
  plaster(ctx, S) { noiseFill(ctx, S, 0xe7dcc8, 0.05); for (let i = 0; i < 40; i++) { ctx.fillStyle = 'rgba(120,95,70,0.10)'; ctx.fillRect(ri(0, S), ri(0, S), ri(1, 5), ri(1, 3)); } },
  mud(ctx, S) {
    noiseFill(ctx, S, 0xb58a5e, 0.08);
    const rows = 6, h = S / rows;
    for (let r = 0; r < rows; r++) { ctx.fillStyle = 'rgba(80,50,30,0.35)'; ctx.fillRect(0, r * h, S, 1); for (let x = (r % 2) * 10; x < S; x += 21) ctx.fillRect(x, r * h, 1, h); }
    for (let i = 0; i < 60; i++) { ctx.fillStyle = 'rgba(230,200,150,0.25)'; ctx.fillRect(ri(0, S), ri(0, S), 1, ri(1, 3)); }
  },
  wood(ctx, S) { // planks
    const planks = 4, w = S / planks;
    for (let p = 0; p < planks; p++) {
      const c = [0x7a4a2a, 0x6b3f22, 0x845233, 0x70452a][p % 4];
      for (let y = 0; y < S; y++) for (let x = 0; x < w; x++) {
        const grain = Math.sin((y + p * 13) * 0.35 + Math.sin(x * 0.9) * 1.5) * 0.06;
        ctx.fillStyle = hex(shade(c, 1 + grain + rr(-0.04, 0.04)));
        ctx.fillRect(p * w + x, y, 1, 1);
      }
      ctx.fillStyle = '#3b2414'; ctx.fillRect(p * w, 0, 1, S);
    }
  },
  lattice(ctx, S) { // mashrabiya / rawasheen
    ctx.fillStyle = '#4a2e18'; ctx.fillRect(0, 0, S, S);
    const c = 8;
    for (let y = 0; y < S; y += c) for (let x = 0; x < S; x += c) {
      ctx.fillStyle = hex(shade(0x95603a, rr(0.9, 1.1)));
      ctx.fillRect(x, y, c, 2); ctx.fillRect(x, y, 2, c);
      ctx.fillRect(x + 3, y + 3, 2, 2);
    }
    ctx.fillStyle = '#8a5a35'; ctx.fillRect(0, 0, S, 3); ctx.fillRect(0, S - 3, S, 3);
  },
  door(ctx, S) {
    G.wood(ctx, S);
    ctx.strokeStyle = '#2e1b0e'; ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, S / 2 - 9, S - 12); ctx.strokeRect(S / 2 + 3, 6, S / 2 - 9, S - 12);
    ctx.fillStyle = '#1b1b1b';
    for (let y = 10; y < S; y += 10) { ctx.fillRect(10, y, 2, 2); ctx.fillRect(S - 12, y, 2, 2); }
  },
  cobble(ctx, S) {
    noiseFill(ctx, S, 0x7e6a54, 0.06);
    const n = 6, cs = S / n;
    for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
      const ox = gx * cs + (gy % 2) * cs / 2, oy = gy * cs, c = shade([0xcbb08a, 0xbca07c, 0xd6bd96, 0xb59a78, 0xc4a985][ri(0, 4)], rr(0.92, 1.06));
      const rx = cs / 2 - 1, ry = cs / 2 - 1;
      for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) {
        const d = (xx * xx) / (rx * rx) + (yy * yy) / (ry * ry); if (d > 1) continue;
        ctx.fillStyle = hex(shade(c, 1.05 - d * 0.18 - (yy / ry) * 0.06 + rr(-0.03, 0.03)));
        ctx.fillRect(((ox + cs / 2 + xx) | 0) % S, (oy + cs / 2 + yy) | 0, 1, 1);
      }
    }
  },
  sand(ctx, S) {
    noiseFill(ctx, S, 0xd9b27c, 0.05);
    for (let y = 0; y < S; y += 6) for (let x = 0; x < S; x++) { const yy = y + Math.round(Math.sin(x * 0.2 + y) * 1.5); ctx.fillStyle = 'rgba(150,100,50,0.16)'; ctx.fillRect(x, (yy + S) % S, 1, 1); }
  },
  rock(ctx, S) { noiseFill(ctx, S, 0xa77650, 0.1, 2); for (let y = 0; y < S; y += ri(5, 9)) { ctx.fillStyle = 'rgba(70,40,25,0.3)'; ctx.fillRect(0, y, S, 1); } },
  tent(ctx, S) { noiseFill(ctx, S, 0x2a2420, 0.08); ctx.fillStyle = '#d9cbb0'; for (let x = 0; x < S; x += 16) ctx.fillRect(x, 0, 2, S); ctx.fillStyle = '#7a2a20'; for (let x = 8; x < S; x += 16) ctx.fillRect(x, 0, 1, S); },
  sadu(ctx, S) { // red Bedouin weave
    noiseFill(ctx, S, 0x9b2a22, 0.06);
    const band = (y, c, h) => { ctx.fillStyle = c; ctx.fillRect(0, y, S, h); };
    band(0, '#1e1a18', 6); band(S - 6, '#1e1a18', 6); band(8, '#e8dcc0', 2); band(S - 10, '#e8dcc0', 2);
    for (let x = 0; x < S; x += 12) for (let d = 0; d < 6; d++) {
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(x + d, S / 2 - d, 1, 1); ctx.fillRect(x + d, S / 2 + d, 1, 1); ctx.fillRect(x + 12 - d, S / 2 - d, 1, 1); ctx.fillRect(x + 12 - d, S / 2 + d, 1, 1);
      ctx.fillStyle = '#1e1a18'; ctx.fillRect(x + 6, S / 2 - 1, 1, 3);
    }
    for (let x = 0; x < S; x += 4) { ctx.fillStyle = x % 8 ? '#d4a133' : '#1e1a18'; ctx.fillRect(x, 14, 2, 2); ctx.fillRect(x, S - 16, 2, 2); }
  },
  carpet(ctx, S) { // Persian-ish
    noiseFill(ctx, S, 0x7e1f22, 0.05);
    ctx.fillStyle = '#1f2a4a'; ctx.fillRect(0, 0, S, 5); ctx.fillRect(0, S - 5, S, 5); ctx.fillRect(0, 0, 5, S); ctx.fillRect(S - 5, 0, 5, S);
    ctx.fillStyle = '#d6b46a';
    const c = S / 2;
    for (let i = 0; i < 14; i++) { ctx.fillRect(c - i, c - 14 + i, 2 * i + 1, 1); ctx.fillRect(c - i, c + 14 - i, 2 * i + 1, 1); }
    ctx.fillStyle = '#7e1f22'; for (let i = 0; i < 8; i++) { ctx.fillRect(c - i, c - 8 + i, 2 * i + 1, 1); ctx.fillRect(c - i, c + 8 - i, 2 * i + 1, 1); }
    ctx.fillStyle = '#e8dcc0'; for (let x = 8; x < S - 8; x += 6) { ctx.fillRect(x, 8, 2, 2); ctx.fillRect(x, S - 10, 2, 2); }
  },
  fabric(ctx, S) { noiseFill(ctx, S, 0xcfc6b6, 0.05); for (let y = 0; y < S; y += 2) { ctx.fillStyle = 'rgba(0,0,0,0.04)'; ctx.fillRect(0, y, S, 1); } },
  metal(ctx, S) {
    noiseFill(ctx, S, 0xd0d0d0, 0.04);
    for (let x = 0; x < S; x++) { const f = 0.85 + 0.25 * Math.exp(-Math.pow((x - S * 0.3) / 6, 2)); ctx.fillStyle = `rgba(255,255,255,${(f - 0.85) * 0.9})`; ctx.fillRect(x, 0, 1, S); }
    for (let i = 0; i < 25; i++) { ctx.fillStyle = 'rgba(90,60,40,0.25)'; ctx.fillRect(ri(0, S), ri(0, S), ri(1, 3), ri(1, 2)); }
  },
  brass(ctx, S) { noiseFill(ctx, S, 0xc8962e, 0.06); for (let x = 0; x < S; x++) { const f = Math.exp(-Math.pow((x - S * 0.35) / 5, 2)); ctx.fillStyle = `rgba(255,240,190,${f * 0.55})`; ctx.fillRect(x, 0, 1, S); } },
  plastic(ctx, S) { noiseFill(ctx, S, 0xeeeeee, 0.025); },
  rubber(ctx, S) { noiseFill(ctx, S, 0x2a2a2a, 0.08); for (let y = 0; y < S; y += 4) { ctx.fillStyle = '#151515'; ctx.fillRect(0, y, S, 2); } },
  burlap(ctx, S) { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { ctx.fillStyle = hex(shade(0xb79a6a, ((x + y) % 2 ? 1.06 : 0.92) + rr(-0.05, 0.05))); ctx.fillRect(x, y, 1, 1); } },
  leaves(ctx, S) { noiseFill(ctx, S, 0x4f6b2e, 0.15, 2); for (let i = 0; i < 30; i++) { ctx.fillStyle = 'rgba(180,200,90,0.35)'; ctx.fillRect(ri(0, S), ri(0, S), ri(2, 6), 1); } },
  trunk(ctx, S) { noiseFill(ctx, S, 0x6e5236, 0.08); for (let y = 0; y < S; y += 6) { ctx.fillStyle = '#4a3622'; for (let x = 0; x < S; x += 8) ctx.fillRect(x + (y % 12 ? 4 : 0), y, 5, 2); } },
  tiles(ctx, S) {
    const n = 4, t = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const c = (x + y) % 2 ? 0xe2d6c0 : 0xcdbd9f;
      for (let yy = 0; yy < t; yy++) for (let xx = 0; xx < t; xx++) { ctx.fillStyle = hex(shade(c, 1 + rr(-0.03, 0.03))); ctx.fillRect(x * t + xx, y * t + yy, 1, 1); }
      ctx.fillStyle = '#8c7b62'; ctx.fillRect(x * t, y * t, t, 1); ctx.fillRect(x * t, y * t, 1, t);
    }
  },
  marble(ctx, S) { noiseFill(ctx, S, 0xe9e4da, 0.03); ctx.strokeStyle = 'rgba(120,110,100,0.25)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); let x = rr(0, S), y = 0; ctx.moveTo(x, y); while (y < S) { x += rr(-4, 4); y += 4; ctx.lineTo(x, y); } ctx.stroke(); } },
  concrete(ctx, S) { noiseFill(ctx, S, 0xa9a39a, 0.06, 2); },
  glass(ctx, S) { noiseFill(ctx, S, 0xc2702a, 0.04); ctx.fillStyle = 'rgba(255,220,160,0.5)'; ctx.fillRect(S * 0.25, 0, 4, S); },
  screen(ctx, S) { ctx.fillStyle = '#0e1418'; ctx.fillRect(0, 0, S, S); for (let y = 0; y < S; y += 2) { ctx.fillStyle = 'rgba(80,120,140,0.12)'; ctx.fillRect(0, y, S, 1); } },
  books(ctx, S) { let x = 0; while (x < S) { const w = ri(3, 6); ctx.fillStyle = hex([0x7a2a22, 0x2a4a6a, 0x3f5a2a, 0xc8a050, 0x5a3a6a, 0x222222][ri(0, 5)]); ctx.fillRect(x, 0, w, S); ctx.fillStyle = 'rgba(255,220,150,0.5)'; ctx.fillRect(x + 1, S * 0.3, w - 2, 1); x += w + 1; } },
  clay(ctx, S) { noiseFill(ctx, S, 0xb5683e, 0.06); for (let y = 6; y < S; y += 10) { ctx.fillStyle = 'rgba(60,30,15,0.35)'; ctx.fillRect(0, y, S, 1); } },
  dates(ctx, S) { noiseFill(ctx, S, 0x5a2a14, 0.15, 3); },
  orange(ctx, S) { noiseFill(ctx, S, 0xe8841f, 0.07, 2); },
  watermelon(ctx, S) { noiseFill(ctx, S, 0x2f6b2a, 0.05); ctx.fillStyle = '#1a3d17'; for (let x = 0; x < S; x += 8) for (let y = 0; y < S; y++) ctx.fillRect(x + Math.round(Math.sin(y * 0.3) * 1.5) + 2, y, 2, 1); },
  paper(ctx, S) { noiseFill(ctx, S, 0xb98e5a, 0.04); ctx.fillStyle = 'rgba(80,50,20,0.4)'; ctx.fillRect(0, S / 2, S, 2); ctx.fillRect(S / 2, 0, 2, S / 2); },
  sky(ctx, S) { const g = ctx.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#6a7fa8'); g.addColorStop(0.55, '#e8a87c'); g.addColorStop(1, '#f6d3a0'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S); },
  hay(ctx, S) { noiseFill(ctx, S, 0xd8b45a, 0.12); for (let i = 0; i < 80; i++) { ctx.fillStyle = 'rgba(140,100,30,0.4)'; ctx.fillRect(ri(0, S), ri(0, S), ri(2, 7), 1); } },
  skin(ctx, S) { noiseFill(ctx, S, 0xc08a62, 0.03); },
  water(ctx, S) { noiseFill(ctx, S, 0x3b7f8a, 0.05, 2); },
};


// ================= HD generators (richer detail, shading and weathering) =================
function vnoise(S, cell, sd) { // tileable value noise grid -> function(x,y) 0..1
  const n = Math.max(1, Math.round(S / cell)), g = [];
  let st = sd; const r = () => (st = (st * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n * n; i++) g.push(r());
  const sm = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / S * n, fy = y / S * n, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
    const a = g[(iy % n) * n + (ix % n)], b = g[(iy % n) * n + ((ix + 1) % n)], c = g[((iy + 1) % n) * n + (ix % n)], d = g[((iy + 1) % n) * n + ((ix + 1) % n)];
    return (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
  };
}
function fbm(S, sd) { const o = [vnoise(S, S / 4, sd), vnoise(S, S / 8, sd + 7), vnoise(S, S / 16, sd + 13), vnoise(S, S / 32, sd + 29)]; return (x, y) => (o[0](x, y) * 0.5 + o[1](x, y) * 0.25 + o[2](x, y) * 0.15 + o[3](x, y) * 0.1); }
function paint(ctx, S, fn) { const img = ctx.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = fn(x, y), i = (y * S + x) * 4; img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255; } ctx.putImageData(img, 0, 0); }
const rgb = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const mul = (c, f) => [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const HD = {
  coral(ctx, S) { // Hijazi coral-stone: irregular blocks, bevelled mortar, pits and soft stains
    const n = fbm(S, 41), stain = vnoise(S, S / 3, 77);
    const rows = 9, rh = S / rows, blocks = [];
    for (let r = 0; r < rows; r++) { let x = -((r * 37) % 23); while (x < S) { const w = ri(16, 34); blocks.push({ r, x0: x, x1: x + w, c: rgb([0xead3ad, 0xdcc299, 0xd6ba92, 0xe6cda6, 0xcfb08a, 0xe0c6a0][ri(0, 5)]) }); x += w; } }
    const pits = []; for (let i = 0; i < 160; i++) pits.push([ri(0, S), ri(0, S), rr(0.6, 1.8)]);
    paint(ctx, S, (x, y) => {
      const r = Math.floor(y / rh), ly = y - r * rh;
      const b = blocks.find(k => k.r === r && ((x >= k.x0 && x < k.x1) || (x + S >= k.x0 && x + S < k.x1))) || blocks.find(k => k.r === r);
      const lx = x >= b.x0 && x < b.x1 ? x - b.x0 : x + S - b.x0, w = b.x1 - b.x0;
      const edge = Math.min(lx, w - 1 - lx, ly, rh - 1 - ly);
      let c = b.c;
      if (edge < 1) return mul(rgb(0x8c735a), 0.9 + n(x, y) * 0.2);              // mortar
      let f = 0.9 + n(x, y) * 0.22;
      if (ly < 2) f *= 1.08; if (ly > rh - 3) f *= 0.86; if (lx < 2) f *= 1.04; if (lx > w - 3) f *= 0.9; // bevel
      for (const [px, py, pr] of pits) { const d = Math.hypot(x - px, y - py); if (d < pr) f *= 0.78 + d / pr * 0.2; }
      c = mul(c, f);
      const st = stain(x, y); if (st > 0.62) c = mix(c, [150, 120, 92], (st - 0.62) * 0.9);
      return c;
    });
  },
  plaster(ctx, S) {
    const n = fbm(S, 5), st = vnoise(S, S / 4, 9), base = rgb(0xece2cf);
    paint(ctx, S, (x, y) => { let c = mul(base, 0.92 + n(x, y) * 0.14); const t = st(x, y); if (t > 0.66) c = mix(c, [176, 150, 120], (t - 0.66) * 0.7); return c; });
    ctx.strokeStyle = 'rgba(120,96,72,0.28)'; ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); let x = rr(0, S), y = rr(0, S); ctx.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rr(-6, 6); y += rr(2, 7); ctx.lineTo(x, y); } ctx.stroke(); }
  },
  wood(ctx, S) {
    const planks = 4, w = S / planks, n = vnoise(S, 6, 3);
    paint(ctx, S, (x, y) => {
      const p = Math.floor(x / w), lx = x - p * w;
      const base = rgb([0x86522f, 0x7a4828, 0x8e5a35, 0x7f4c2b][p]);
      const grain = Math.sin((y + p * 31) * 0.32 + Math.sin(lx * 0.45 + p) * 2.2 + n(x, y) * 3) * 0.07;
      let f = 0.95 + grain + (n(x * 3 % S, y) - 0.5) * 0.08;
      if (lx < 1) f *= 0.55; if (lx > w - 2) f *= 0.8; if (lx < 3) f *= 1.06;
      const kx = p * w + w * 0.5, ky = (p * 53) % S; const kd = Math.hypot(x - kx, (y - ky) * 0.6); if (kd < 4) f *= 0.7 + kd / 4 * 0.3;
      return mul(base, f);
    });
  },
  cobble(ctx, S) { // rounded paving stones with light from above
    const pts = []; for (let i = 0; i < 60; i++) pts.push([rr(0, S), rr(0, S), rgb([0xcdb08a, 0xbfa27e, 0xd8be96, 0xb89c78, 0xc6aa86][ri(0, 4)])]);
    const n = fbm(S, 23);
    paint(ctx, S, (x, y) => {
      let d1 = 1e9, d2 = 1e9, best = null, bx = 0, by = 0;
      for (const p of pts) for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const dx = x - (p[0] + ox), dy = y - (p[1] + oy), d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; best = p; bx = dx; by = dy; } else if (d < d2) d2 = d; }
      const gap = Math.sqrt(d2) - Math.sqrt(d1);
      if (gap < 1.6) return mul(rgb(0x6a5644), 0.9 + n(x, y) * 0.2);
      const r = Math.sqrt(d1), shade = 1.04 - by / 18 * 0.08 + bx / 18 * 0.02 - Math.max(0, r - 6) * 0.012;
      return mul(best[2], shade * (0.92 + n(x, y) * 0.14) * (gap < 3 ? 0.88 : 1));
    });
  },
  sand(ctx, S) {
    const n = fbm(S, 61), base = rgb(0xdcb47e);
    paint(ctx, S, (x, y) => { const rip = Math.sin((y + n(x, y) * 20) * 0.35) * 0.04; return mul(base, 0.92 + n(x, y) * 0.12 + rip + (Math.random() - 0.5) * 0.06); });
  },
  rock(ctx, S) {
    const n = fbm(S, 17), base = rgb(0xb07a52);
    paint(ctx, S, (x, y) => { const strata = Math.sin(y * 0.55 + n(x, y) * 6) * 0.07; let f = 0.86 + n(x, y) * 0.24 + strata; if (Math.abs(Math.sin(y * 0.55 + n(x, y) * 6)) > 0.97) f *= 0.75; return mul(base, f); });
  },
  mud(ctx, S) {
    const n = fbm(S, 31), base = rgb(0xb98d60), rows = 6, rh = S / rows;
    paint(ctx, S, (x, y) => {
      const r = Math.floor(y / rh), ly = y - r * rh, off = (r % 2) * 21, lx = ((x + off) % 42);
      let f = 0.9 + n(x, y) * 0.2;
      if (ly < 1.5 || lx < 1.5) f *= 0.7; else if (ly < 3) f *= 1.05;
      let c = mul(base, f);
      if (Math.random() < 0.025) c = mix(c, [236, 206, 150], 0.6); // straw
      return c;
    });
  },
  tiles(ctx, S) {
    const n = vnoise(S, 8, 4), t = S / 4;
    paint(ctx, S, (x, y) => {
      const ix = Math.floor(x / t), iy = Math.floor(y / t), lx = x - ix * t, ly = y - iy * t;
      let c = rgb((ix + iy) % 2 ? 0xe6dac4 : 0xd2c2a4); let f = 0.96 + n(x, y) * 0.08;
      if (lx < 1 || ly < 1) return rgb(0x8c7b62);
      if (lx < 2 || ly < 2) f *= 1.08; if (lx > t - 2 || ly > t - 2) f *= 0.9;
      return mul(c, f);
    });
  },
  lattice(ctx, S) { // mashrabiya with depth
    paint(ctx, S, (x, y) => {
      const c = 8, lx = x % c, ly = y % c;
      const bar = lx < 2 || ly < 2 || (lx >= 3 && lx < 5 && ly >= 3 && ly < 5);
      if (!bar) return (lx > 4 && ly > 4) ? [44, 26, 14] : [60, 36, 20];
      let f = 1 + (lx === 0 || ly === 0 ? 0.12 : 0) - (lx === 1 || ly === 1 ? 0.08 : 0);
      return mul(rgb(0x9a6640), f);
    });
    ctx.fillStyle = '#8a5a35'; ctx.fillRect(0, 0, S, 3); ctx.fillRect(0, S - 3, S, 3);
  },
};
const HD_SIZE = { coral: 128, plaster: 64, wood: 64, cobble: 128, sand: 128, rock: 64, mud: 128, tiles: 64, lattice: 32 };

// [generator, size, worldMetersPerRepeat, baseColor]
export const TEX_DEFS = {
  coral: ['coral', 64, 2.0], plaster: ['plaster', 32, 2.0], mud: ['mud', 64, 2.0], wood: ['wood', 32, 1.0],
  lattice: ['lattice', 32, 0.8], door: ['door', 64, 1.2], cobble: ['cobble', 64, 2.2], sand: ['sand', 64, 4.0],
  rock: ['rock', 32, 2.0], tent: ['tent', 64, 3.0], sadu: ['sadu', 64, 1.2], carpet: ['carpet', 64, 2.0],
  fabric: ['fabric', 16, 1.0], metal: ['metal', 32, 1.0], brass: ['brass', 32, 0.6], plastic: ['plastic', 16, 1.0],
  rubber: ['rubber', 16, 0.6], burlap: ['burlap', 32, 1.0], leaves: ['leaves', 32, 1.5], trunk: ['trunk', 32, 1.0],
  tiles: ['tiles', 64, 2.0], marble: ['marble', 32, 2.0], concrete: ['concrete', 32, 2.0], glass: ['glass', 16, 0.3],
  screen: ['screen', 32, 1.0], books: ['books', 64, 1.0], clay: ['clay', 32, 1.0], dates: ['dates', 16, 0.3],
  orange: ['orange', 16, 0.3], watermelon: ['watermelon', 32, 0.6], paper: ['paper', 32, 0.6], hay: ['hay', 32, 1.0],
  skin: ['skin', 16, 1.0], water: ['water', 32, 2.0], sky: ['sky', 64, 1.0],
};

const cache = {};
let manifest = { files: {} };
const loader = new THREE.TextureLoader();

export async function loadTextureManifest() {
  try {
    const r = await fetch('textures/manifest.json', { cache: 'no-cache' });
    if (r.ok) manifest = await r.json();
  } catch (e) { /* procedural only */ }
}

function setup(t) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;          // crisp PS1 pixels up close
  t.minFilter = THREE.LinearMipmapLinearFilter; // smooth in the distance (no shimmer)
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function getTexture(key) {
  if (cache[key]) return cache[key];
  const def = TEX_DEFS[key] || TEX_DEFS.plaster;
  const file = manifest.files && manifest.files[key];
  let tex;
  if (file) {
    tex = setup(loader.load('textures/' + file));
  } else {
    const hd = HD[def[0]];
    const S = hd ? HD_SIZE[def[0]] : def[1];
    const c = document.createElement('canvas'); c.width = c.height = S;
    const ctx = c.getContext('2d');
    seed = 1000 + Object.keys(TEX_DEFS).indexOf(key) * 97;
    (hd || G[def[0]])(ctx, S);
    tex = setup(new THREE.CanvasTexture(c));
  }
  tex.userData.metersPerRepeat = (file && manifest.scale && manifest.scale[key]) || def[2];
  cache[key] = tex;
  return tex;
}

export function metersPerRepeat(key) { return (TEX_DEFS[key] || TEX_DEFS.plaster)[2]; }
