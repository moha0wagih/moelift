// Simple AABB character physics with step-up, gravity, terrain and ray tests.
const STEP = 0.36, GRAV = 22, EPS = 0.001;
const tmp = [];

function overlaps(c, x0, y0, z0, x1, y1, z1) {
  return c.max[0] > x0 + EPS && c.min[0] < x1 - EPS && c.max[1] > y0 + EPS && c.min[1] < y1 - EPS && c.max[2] > z0 + EPS && c.min[2] < z1 - EPS;
}
function hits(world, x, y, z, hw, hd, h, ignore) {
  const list = world.query(x - hw, z - hd, x + hw, z + hd, tmp);
  const out = [];
  for (const c of list) if (c !== ignore && overlaps(c, x - hw, y, z - hd, x + hw, y + h, z + hd)) out.push(c);
  if (world.actors) for (const c of world.actors) if (overlaps(c, x - hw, y, z - hd, x + hw, y + h, z + hd)) out.push(c);
  return out;
}

// b: {pos:{x,y,z}, vel:{x,y,z}, hw, hd, h, grounded, ignore}
export function moveBody(world, b, dt) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b.vel.x), Math.abs(b.vel.z), Math.abs(b.vel.y)) * dt / 0.2));
  const sdt = dt / steps;
  for (let i = 0; i < steps; i++) step(world, b, sdt);
}
function step(world, b, dt) {
  const p = b.pos;
  // horizontal, one axis at a time
  for (const ax of ['x', 'z']) {
    const d = b.vel[ax] * dt; if (Math.abs(d) < 1e-6) continue;
    const nx = ax === 'x' ? p.x + d : p.x, nz = ax === 'z' ? p.z + d : p.z;
    const hs = hits(world, nx, p.y, nz, b.hw, b.hd, b.h, b.ignore);
    if (!hs.length) { p[ax] += d; continue; }
    let top = -Infinity; for (const c of hs) top = Math.max(top, c.max[1]);
    const rise = top - p.y;
    if (b.grounded && rise > 0 && rise <= STEP && !hits(world, nx, top + EPS * 2, nz, b.hw, b.hd, b.h, b.ignore).length) {
      p[ax] += d; p.y = top + EPS; continue;
    }
    // slide to contact
    let lim = d > 0 ? Infinity : -Infinity;
    for (const c of hs) {
      if (ax === 'x') lim = d > 0 ? Math.min(lim, c.min[0] - b.hw - EPS) : Math.max(lim, c.max[0] + b.hw + EPS);
      else lim = d > 0 ? Math.min(lim, c.min[2] - b.hd - EPS) : Math.max(lim, c.max[2] + b.hd + EPS);
    }
    if ((d > 0 && lim > p[ax]) || (d < 0 && lim < p[ax])) p[ax] = lim;
    b.vel[ax] = 0;
  }
  // terrain follow when walking
  const gh = world.heightAt(p.x, p.z);
  if (b.grounded && p.y < gh + STEP && p.y > gh - 0.05 && b.vel.y <= 0) p.y = Math.max(p.y, gh);
  // vertical
  b.vel.y -= GRAV * dt;
  const dy = b.vel.y * dt;
  const ny = p.y + dy;
  b.grounded = false;
  const hs = hits(world, p.x, Math.min(ny, p.y), p.z, b.hw, b.hd, b.h + Math.abs(dy), b.ignore);
  if (dy <= 0) {
    let land = -Infinity;
    for (const c of hs) if (c.max[1] <= p.y + EPS * 4 && c.max[1] >= ny - EPS) land = Math.max(land, c.max[1]);
    const g = world.heightAt(p.x, p.z);
    if (g >= ny) land = Math.max(land, g);
    if (land > -Infinity) { p.y = land; b.vel.y = 0; b.grounded = true; }
    else p.y = ny;
    // snap down small drops (stairs going down)
    if (!b.grounded && b.wasGrounded && b.vel.y <= 0) {
      const probe = hits(world, p.x, p.y - STEP, p.z, b.hw, b.hd, STEP, b.ignore);
      let t = -Infinity; for (const c of probe) if (c.max[1] <= p.y + EPS) t = Math.max(t, c.max[1]);
      const g2 = world.heightAt(p.x, p.z); if (g2 > p.y - STEP && g2 <= p.y) t = Math.max(t, g2);
      if (t > -Infinity) { p.y = t; b.vel.y = 0; b.grounded = true; }
    }
  } else {
    let ceil = Infinity;
    for (const c of hs) if (c.min[1] >= p.y + b.h - EPS * 4) ceil = Math.min(ceil, c.min[1]);
    if (ceil < ny + b.h) { p.y = ceil - b.h - EPS; b.vel.y = 0; } else p.y = ny;
  }
  b.wasGrounded = b.grounded;
  // map bounds
  const [x0, z0, x1, z1] = world.bounds;
  p.x = Math.min(x1, Math.max(x0, p.x)); p.z = Math.min(z1, Math.max(z0, p.z));
  if (p.y < -20) { p.y = 5; }
}

export function bodyFree(world, x, y, z, hw, hd, h, ignore) { return !hits(world, x, y, z, hw, hd, h, ignore).length; }

// Ray vs static colliders (+terrain). Returns distance or Infinity.
export function rayWorld(world, o, d, maxD, dynamicToo = false) {
  let best = maxD;
  const x1 = o.x + d.x * maxD, z1 = o.z + d.z * maxD;
  const list = world.query(Math.min(o.x, x1), Math.min(o.z, z1), Math.max(o.x, x1), Math.max(o.z, z1), tmp);
  for (const c of list) {
    if (!dynamicToo && world.dynamic.includes(c)) continue;
    const t = rayBox(o, d, c.min, c.max);
    if (t !== null && t < best) best = t;
  }
  if (world.heightFn) {
    for (let t = 0.25; t < best; t += 0.5) {
      if (o.y + d.y * t < world.heightFn(o.x + d.x * t, o.z + d.z * t)) { best = Math.max(0, t - 0.25); break; }
    }
  }
  return best;
}
function rayBox(o, d, mn, mx) {
  let tmin = -Infinity, tmax = Infinity;
  const os = [o.x, o.y, o.z], ds = [d.x, d.y, d.z];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(ds[i]) < 1e-9) { if (os[i] < mn[i] || os[i] > mx[i]) return null; continue; }
    let t1 = (mn[i] - os[i]) / ds[i], t2 = (mx[i] - os[i]) / ds[i];
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  if (tmax < 0) return null;
  return tmin >= 0 ? tmin : 0;
}
