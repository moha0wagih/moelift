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

// ---- organic / vehicle textures (HD) ----
Object.assign(HD, {
  frond(ctx, S) { // one whole palm frond, alpha-cut leaflets; v runs base->tip
    ctx.clearRect(0, 0, S, S * 2);
    const H = S * 2, cx = S / 2;
    for (let i = 0; i < 46; i++) {
      const t = 0.06 + i / 46 * 0.92, y = H - t * H, len = S * 0.48 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.7;
      for (const sd of [-1, 1]) {
        const g = 70 + ((i * 37 + (sd + 1) * 11) % 40);
        ctx.strokeStyle = `rgb(${g - 20},${g + 40},${g - 35})`; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(cx, y); ctx.quadraticCurveTo(cx + sd * len * 0.5, y - len * 0.35, cx + sd * len, y - len * 0.55); ctx.stroke();
        ctx.strokeStyle = 'rgba(200,220,140,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(cx, y); ctx.quadraticCurveTo(cx + sd * len * 0.5, y - len * 0.35 - 1, cx + sd * len * 0.9, y - len * 0.5 - 1); ctx.stroke();
      }
    }
    ctx.strokeStyle = '#8a8a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, H); ctx.lineTo(cx, 2); ctx.stroke();
  },
  frondDry(ctx, S) {
    HD.frond(ctx, S);
    const d = ctx.getImageData(0, 0, S, S * 2);
    for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3]) { const l = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3; d.data[i] = l * 1.35 + 30; d.data[i + 1] = l * 1.05 + 10; d.data[i + 2] = l * 0.6; }
    ctx.putImageData(d, 0, 0);
  },
  bark(ctx, S) { // palm trunk: overlapping diamond leaf-base scars
    const n = fbm(S, 91);
    paint(ctx, S, (x, y) => {
      const rows = 8, cols = 4, rh = S / rows, cw = S / cols;
      const r = Math.floor(y / rh), off = (r % 2) * cw / 2, lx = ((x + off) % cw) / cw - 0.5, ly = (y % rh) / rh;
      const d = Math.abs(lx) * 1.6 + ly * 0.9;
      let f = 0.75 + (1 - ly) * 0.35 + n(x, y) * 0.2;
      if (d > 0.95) f *= 0.55; if (ly > 0.85) f *= 0.6;
      return mul([120, 92, 64], f);
    });
  },
  paint(ctx, S) { const n = fbm(S, 5); paint(ctx, S, (x, y) => mul([235, 235, 235], 0.96 + n(x, y) * 0.06)); },
  tread(ctx, S) { paint(ctx, S, (x, y) => { const g = (Math.floor(x / 4) + Math.floor(y / 6)) % 2 ? 38 : 26; return (y % 12 < 2) ? [16, 16, 16] : [g, g, g + 2]; }); },
  chrome(ctx, S) { paint(ctx, S, (x, y) => { const v = 170 + 70 * Math.sin(y / S * Math.PI * 2) ** 2; return [v, v, v + 6]; }); },
  gunmetal(ctx, S) { const n = fbm(S, 13); paint(ctx, S, (x, y) => { const v = 0.9 + n(x, y) * 0.2 + ((x + y) % 7 === 0 ? 0.05 : 0); return mul([210, 212, 216], v); }); },
  polymer(ctx, S) { const n = vnoise(S, 3, 8); paint(ctx, S, (x, y) => mul([235, 235, 235], 0.9 + n(x, y) * 0.12)); },
  foliage(ctx, S) { // dense acacia/bush leaf clumps
    const n = fbm(S, 33);
    paint(ctx, S, (x, y) => { const v = n(x, y); const c = v > 0.55 ? [118, 140, 64] : v > 0.42 ? [86, 110, 46] : [52, 70, 30]; return mul(c, 0.9 + ((x * 7 + y * 13) % 5) * 0.04); });
  },
  feather(ctx, S) { const n = vnoise(S, 4, 2); paint(ctx, S, (x, y) => { const b = y / S; return mul(b < 0.5 ? [150, 156, 168] : [118, 124, 140], 0.9 + n(x, y) * 0.15 + (y % 4 === 0 ? -0.08 : 0)); }); },
});
Object.assign(HD_SIZE, { frond: 64, frondDry: 64, bark: 64, paint: 32, tread: 32, chrome: 32, gunmetal: 32, polymer: 16, foliage: 64, feather: 16 });

// ================= REALISTIC set (overrides HD): 256px, tileable, muted natural colours =================
const clamp8 = v => v < 0 ? 0 : v > 255 ? 255 : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash2(x, y, sd) { let h = (x * 374761393 + y * 668265263 + sd * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
// tileable worley: cells per side n. returns [f1, f2, cellId]
function worley(S, n, sd) {
  const c = S / n, pts = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([(i + 0.15 + hash2(i, j, sd) * 0.7) * c, (j + 0.15 + hash2(i, j, sd + 9) * 0.7) * c]);
  return (x, y) => {
    const ci = Math.floor(x / c), cj = Math.floor(y / c); let f1 = 1e9, f2 = 1e9, id = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      let ii = ci + di, jj = cj + dj, ox = 0, oy = 0;
      if (ii < 0) { ii += n; ox = -S; } else if (ii >= n) { ii -= n; ox = S; }
      if (jj < 0) { jj += n; oy = -S; } else if (jj >= n) { jj -= n; oy = S; }
      const p = pts[jj * n + ii], dx = x - (p[0] + ox), dy = y - (p[1] + oy), d = Math.sqrt(dx * dx + dy * dy);
      if (d < f1) { f2 = f1; f1 = d; id = jj * n + ii; } else if (d < f2) f2 = d;
    }
    return [f1 / c, f2 / c, id];
  };
}
function paintRGB(ctx, S, fn) { const img = ctx.createImageData(S, S), d = img.data; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = fn(x, y), i = (y * S + x) * 4; d[i] = clamp8(c[0]); d[i + 1] = clamp8(c[1]); d[i + 2] = clamp8(c[2]); d[i + 3] = 255; } ctx.putImageData(img, 0, 0); }
const grain = (x, y, sd) => hash2(x, y, sd) - 0.5;

const REAL = {
  coral(ctx, S) { // Hijazi coral-stone masonry with thick lime joints
    const n = fbm(S, 41), pores = vnoise(S, 4, 7), stain = fbm(S, 77);
    const rows = [], heights = [34, 28, 38, 30, 36, 26, 32, 32]; let y0 = 0; for (const h of heights) { rows.push([y0, y0 + h]); y0 += h; }
    const blocks = rows.map((r, ri) => { const out = []; let x = -Math.floor(hash2(ri, 1, 3) * 30); while (x < S) { const w = 30 + Math.floor(hash2(ri, x, 5) * 42); out.push([x, x + w, hash2(ri, x, 11)]); x += w; } return out; });
    paintRGB(ctx, S, (x, y) => {
      const ri = rows.findIndex(r => y >= r[0] && y < r[1]), r = rows[ri];
      let b = null, lx = 0; for (const k of blocks[ri]) { const xx = x >= k[0] ? x : x + S; if (xx >= k[0] && xx < k[1]) { b = k; lx = xx - k[0]; break; } } if (!b) b = blocks[ri][0];
      const w = b[1] - b[0], ly = y - r[0], hgt = r[1] - r[0];
      const e = Math.min(lx, w - lx, ly, hgt - ly) + (n(x, y) - 0.5) * 6;   // ragged edges
      const g = grain(x, y, 1) * 14;
      const mortar = [196 + g, 188 + g, 170 + g];
      if (e < 2.5) return mortar.map(v => v * (0.9 + n(x, y) * 0.15));
      const tone = b[2];
      let c = [lerp(205, 178, tone), lerp(188, 160, tone), lerp(158, 132, tone)];
      let f = 0.88 + n(x * 2 % S, y * 2 % S) * 0.2 + g / 255;
      f *= 1 - (1 - sstep(2.5, 7, e)) * 0.18;                  // rounded stone edge
      if (ly < 5) f *= 1.05;
      const pv = pores(x, y); if (pv > 0.72) f *= 1 - (pv - 0.72) * 1.6;   // porous coral pits
      if (hash2(x, y, 33) > 0.985) f *= 0.65;
      c = c.map(v => v * f);
      const st = stain(x, y); if (st > 0.58) c = c.map((v, i) => lerp(v, [120, 104, 86][i], (st - 0.58) * 1.1));
      return c;
    });
  },
  plaster(ctx, S) { // weathered lime render, patches fallen off showing stone
    const n = fbm(S, 5), m = fbm(S, 19), fine = vnoise(S, 3, 4);
    paintRGB(ctx, S, (x, y) => {
      const g = grain(x, y, 2) * 10, patch = m(x, y);
      let c = [232 + g, 224 + g, 206 + g];
      let f = 0.9 + n(x, y) * 0.14 + (fine(x, y) - 0.5) * 0.05;
      c = c.map(v => v * f);
      if (patch > 0.74) { const t = sstep(0.74, 0.77, patch) * 0.75; c = c.map((v, i) => lerp(v, [190, 172, 146][i] * (0.9 + fine(x, y) * 0.2), t)); }
      else if (patch > 0.72) c = c.map(v => v * 0.92);              // shadow lip of the broken render
      const st = n((x + 90) % S, y); if (st > 0.6) c = c.map((v, i) => lerp(v, [170, 158, 138][i], (st - 0.6) * 0.6));
      return c;
    });
    ctx.strokeStyle = 'rgba(90,76,60,0.35)'; ctx.lineWidth = 0.7;
    for (let i = 0; i < 7; i++) { ctx.beginPath(); let x = rr(0, S), y = rr(0, S); ctx.moveTo(x, y); for (let k = 0; k < 9; k++) { x += rr(-7, 7); y += rr(2, 9); ctx.lineTo(x, y); } ctx.stroke(); }
  },
  cobble(ctx, S) { // worn irregular flagstones with dusty joints
    const wv = worley(S, 7, 3), n = fbm(S, 23), d = vnoise(S, 6, 9);
    paintRGB(ctx, S, (x, y) => {
      const [f1, f2, id] = wv(x + (n(x, y) - 0.5) * 10, y + (n(y, x) - 0.5) * 10), edge = f2 - f1, g = grain(x, y, 3) * 16;
      const dust = [176 + g, 160 + g, 134 + g];
      if (edge < 0.06) return dust.map(v => v * (0.75 + d(x, y) * 0.2));
      const t = hash2(id, 1, 7), t2 = hash2(id, 2, 7);
      let c = [lerp(172, 140, t) + t2 * 10, lerp(160, 128, t), lerp(140, 112, t) - t2 * 6];
      let f = 0.86 + n(x, y) * 0.22 + g / 255 + sstep(0.06, 0.22, edge) * 0.08 - (1 - sstep(0.06, 0.14, edge)) * 0.2;
      if (d(x, y) > 0.7) f *= 0.9;
      return c.map(v => v * f);
    });
  },
  sand(ctx, S) {
    const n = fbm(S, 61), r = vnoise(S, 16, 4);
    paintRGB(ctx, S, (x, y) => {
      const rip = Math.sin((y + n(x, y) * 40 + r(x, y) * 10) * 0.18) * 0.035, g = grain(x, y, 6) * 22;
      const f = 0.93 + n(x, y) * 0.1 + rip;
      let c = [226 * f + g, 204 * f + g, 168 * f + g];
      if (hash2(x, y, 81) > 0.992) c = c.map(v => v * 0.7);           // pebbles
      return c;
    });
  },
  rock(ctx, S) { // layered sandstone
    const n = fbm(S, 17), w = fbm(S, 29), cr = worley(S, 5, 8);
    paintRGB(ctx, S, (x, y) => {
      const yy = y + w(x, y) * 30, band = Math.sin(yy * 0.12) * 0.5 + 0.5, g = grain(x, y, 8) * 14;
      let c = [lerp(196, 168, band), lerp(156, 128, band), lerp(118, 96, band)];
      let f = 0.85 + n(x, y) * 0.25 + g / 255;
      const [a, b] = cr(x, y); if (b - a < 0.035) f *= 0.6;
      if (Math.abs(Math.sin(yy * 0.12)) > 0.985) f *= 0.78;
      return c.map(v => v * f);
    });
  },
  mud(ctx, S) { // hand-smoothed mud render with straw
    const n = fbm(S, 31), t = vnoise(S, 10, 2);
    paintRGB(ctx, S, (x, y) => {
      const g = grain(x, y, 9) * 12, f = 0.9 + n(x, y) * 0.18 + Math.sin((x + t(x, y) * 30) * 0.08) * 0.02;
      let c = [184 * f + g, 150 * f + g, 112 * f + g];
      if (hash2(x >> 1, y, 4) > 0.985) c = [214, 190, 140];
      return c;
    });
  },
  tiles(ctx, S) { // beige marble floor tiles
    const n = fbm(S, 4), v = fbm(S, 51), t = S / 2;
    paintRGB(ctx, S, (x, y) => {
      const lx = x % t, ly = y % t;
      if (lx < 1.5 || ly < 1.5) return [150, 140, 124];
      const k = (Math.floor(x / t) + Math.floor(y / t) * 3) * 17, vein = Math.abs(Math.sin((x + y * 0.6 + v((x + k) % S, y) * 90) * 0.05));
      let c = [228, 218, 198].map(c0 => c0 * (0.95 + n((x + k) % S, y) * 0.08));
      if (vein > 0.97) c = c.map(c0 => c0 * 0.86);
      if (lx < 3 || ly < 3) c = c.map(c0 => c0 * 1.03);
      return c;
    });
  },
  marble(ctx, S) {
    const v = fbm(S, 52), n = fbm(S, 8);
    paintRGB(ctx, S, (x, y) => { const vein = Math.abs(Math.sin((x * 0.7 + y + v(x, y) * 120) * 0.04)); let c = [236, 232, 224].map(c0 => c0 * (0.96 + n(x, y) * 0.06)); if (vein > 0.96) c = c.map(c0 => c0 * (0.82 + (1 - vein) * 3)); return c; });
  },
  wood(ctx, S) { // weathered planks
    const n = fbm(S, 3), planks = 4, w = S / planks;
    paintRGB(ctx, S, (x, y) => {
      const p = Math.floor(x / w), lx = x - p * w, g = grain(x, y, 10) * 10;
      const ring = Math.sin((y * 0.08 + Math.sin(lx * 0.06 + p * 2) * 2 + n(x, (y + p * 40) % S) * 6) * 3.1) * 0.06;
      let f = 0.92 + ring + n(x, y) * 0.1;
      if (lx < 1.5) f *= 0.5; else if (lx < 3) f *= 0.85;
      const base = [[150, 108, 72], [140, 100, 66], [158, 116, 78], [144, 104, 70]][p];
      return base.map(c => c * f + g);
    });
  },
  concrete(ctx, S) {
    const n = fbm(S, 12);
    paintRGB(ctx, S, (x, y) => { const g = grain(x, y, 12) * 18; let f = 0.9 + n(x, y) * 0.16; if (hash2(x, y, 5) > 0.99) f *= 0.7; return [196 * f + g, 192 * f + g, 186 * f + g]; });
  },
  metal(ctx, S) { // painted metal: scratches, edge wear and light rust (neutral, tinted by material colour)
    const n = fbm(S, 14), r = fbm(S, 66);
    paintRGB(ctx, S, (x, y) => {
      const g = grain(x, y, 14) * 8; let c = [226 + g, 226 + g, 226 + g].map(v => v * (0.94 + n(x, y) * 0.08));
      const rs = r(x, y); if (rs > 0.66) c = c.map((v, i) => lerp(v, [150, 96, 64][i], (rs - 0.66) * 1.6));
      return c;
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 0.6;
    for (let i = 0; i < 40; i++) { const x = rr(0, S), y = rr(0, S), a = rr(0, 3.14), l = rr(3, 14); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }
  },
  fabric(ctx, S) { const n = fbm(S, 15); paintRGB(ctx, S, (x, y) => { const wv = ((x % 2) !== (y % 2)) ? 1.008 : 0.992, g = grain(x, y, 15) * 4; const f = wv * (0.95 + n(x, y) * 0.07); return [232 * f + g, 232 * f + g, 232 * f + g]; }); },
  trunk(ctx, S) { const n = fbm(S, 16); paintRGB(ctx, S, (x, y) => { const f = 0.85 + n(x, y) * 0.25 + Math.sin(x * 0.5 + n(x, y) * 8) * 0.05 + grain(x, y, 16) * 0.08; return [118 * f, 94 * f, 70 * f]; }); },
  plastic(ctx, S) { const n = fbm(S, 17); paintRGB(ctx, S, (x, y) => { const f = 0.96 + n(x, y) * 0.06 + grain(x, y, 17) * 0.02; return [235 * f, 235 * f, 235 * f]; }); },
};
const REAL_SIZE = { coral: 256, plaster: 256, cobble: 256, sand: 256, rock: 256, mud: 256, tiles: 256, marble: 128, wood: 128, concrete: 128, metal: 128, fabric: 64, trunk: 64, plastic: 64 };
Object.assign(HD, REAL); Object.assign(HD_SIZE, REAL_SIZE);

// [generator, size, worldMetersPerRepeat, baseColor]
export const TEX_DEFS = {
  coral: ['coral', 64, 3.0], plaster: ['plaster', 32, 3.0], mud: ['mud', 64, 3.0], wood: ['wood', 32, 1.2],
  lattice: ['lattice', 32, 0.8], door: ['door', 64, 1.2], cobble: ['cobble', 64, 3.0], sand: ['sand', 64, 5.0],
  rock: ['rock', 32, 4.0], tent: ['tent', 64, 3.0], sadu: ['sadu', 64, 1.2], carpet: ['carpet', 64, 2.0],
  fabric: ['fabric', 16, 0.5], metal: ['metal', 32, 1.0], brass: ['brass', 32, 0.6], plastic: ['plastic', 16, 1.0],
  rubber: ['rubber', 16, 0.6], burlap: ['burlap', 32, 1.0], leaves: ['leaves', 32, 1.5], trunk: ['trunk', 32, 1.0],
  tiles: ['tiles', 64, 1.6], marble: ['marble', 32, 2.0], concrete: ['concrete', 32, 2.5], glass: ['glass', 16, 0.3],
  screen: ['screen', 32, 0.6], darkglass: ['screen', 32, 1.0], books: ['books', 64, 1.0], clay: ['clay', 32, 1.0], dates: ['dates', 16, 0.3],
  orange: ['orange', 16, 0.3], watermelon: ['watermelon', 32, 0.6], paper: ['paper', 32, 0.6], hay: ['hay', 32, 1.0],
  skin: ['skin', 16, 1.0], water: ['water', 32, 2.0], sky: ['sky', 64, 1.0],
  frond: ['frond', 64, 1.0], frondDry: ['frondDry', 64, 1.0], bark: ['bark', 64, 1.2], paint: ['paint', 32, 2.0], tread: ['tread', 32, 0.5],
  chrome: ['chrome', 32, 0.5], gunmetal: ['gunmetal', 32, 0.4], polymer: ['polymer', 16, 0.5], foliage: ['foliage', 64, 1.6], feather: ['feather', 16, 0.3],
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
  t.magFilter = THREE.LinearFilter;           // HD: smooth, realistic up close
  t.minFilter = THREE.LinearMipmapLinearFilter; // smooth in the distance (no shimmer)
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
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
    const c = document.createElement('canvas'); c.width = c.height = S; if (def[0].startsWith('frond')) c.height = S * 2;
    const ctx = c.getContext('2d');
    seed = 1000 + Object.keys(TEX_DEFS).indexOf(key) * 97;
    (hd || G[def[0]])(ctx, S);
    tex = setup(new THREE.CanvasTexture(c));
  }
  tex.userData.metersPerRepeat = (file && manifest.scale && manifest.scale[key]) || def[2];
  cache[key] = tex;
  return tex;
}

// what a switched-on television shows: a soft blurred picture with scanlines (repeats without a seam)
let screenTex = null;
export function getScreen() {
  if (screenTex) return screenTex;
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#2a4a78'); g.addColorStop(0.45, '#5f86a8'); g.addColorStop(0.55, '#d8a068'); g.addColorStop(0.7, '#6a5038'); g.addColorStop(1, '#2a4a78'); x.fillStyle = g; x.fillRect(0, 0, S, S);
  for (const [cx, cy, r, col] of [[30, 40, 26, 'rgba(255,230,190,.5)'], [92, 78, 30, 'rgba(40,90,120,.55)'], [64, 100, 22, 'rgba(190,120,80,.4)']]) for (const ox of [-S, 0, S]) { const q = x.createRadialGradient(cx + ox, cy, 0, cx + ox, cy, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, S, S); }
  x.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < S; y += 3) x.fillRect(0, y, S, 1);
  return (screenTex = setup(new THREE.CanvasTexture(c)));
}
// packed maps are data, not colour
const nCache = {};
function dataTex(file) {
  if (nCache[file]) return nCache[file];
  const t = setup(loader.load('textures/' + file)); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return (nCache[file] = t);
}
export function getNormal(key) { const f = manifest.normal && manifest.normal[key]; return f ? dataTex(f) : null; }
export function getWear() { return manifest.wear ? dataTex(manifest.wear) : null; }
export function metersPerRepeat(key) { return (manifest.files && manifest.files[key] && manifest.scale && manifest.scale[key]) || (TEX_DEFS[key] || TEX_DEFS.plaster)[2]; }
export function isNoTile(key) { return !!(manifest.notile && manifest.notile.includes(key) && manifest.files[key]); }
