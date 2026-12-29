// Some phones' graphics drivers refuse a feature and leave an empty screen. This notices it, turns the newest
// features off step by step, restarts the page and says why in the menu.
// 0 = everything, 1 = no HDRI light / 3D ambient occlusion / haze, 2 = also no relief maps or post effects
const KEY = 'moeprop-hd.safe', VER = '2.5';
let st = { v: VER, lv: 0, why: '', boot: 0 };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === VER) st = s; } catch (e) {}
const q = new URLSearchParams(location.search).get('safe'); if (q !== null) { st.lv = Math.max(0, Math.min(2, +q || 0)); st.boot = 0; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; } };
// the last start never reached a healthy picture (the browser killed the page): step down
if (st.boot >= 2 && st.lv < 2) { st.lv++; st.boot = 0; st.why = st.why || 'crash'; }
st.boot++; save();
export const SAFE = st;
let gone = false;
export function healthy() { if (st.boot) { st.boot = 0; save(); } }
export function fail(why, detail = '') {
  if (gone) return; gone = true;
  st.why = (why + ' ' + String(detail)).replace(/\s+/g, ' ').slice(0, 220);
  console.warn('picture failed at level', st.lv, st.why);
  if (st.lv >= 2) { save(); gone = false; note(); return; }
  st.lv++; st.boot = 0; if (save()) location.reload(); else { const u = new URL(location.href); u.searchParams.set('safe', st.lv); location.replace(u); }
}
export function note() {
  if (!st.why && !st.lv) return;
  let d = document.getElementById('safeNote'); if (!d) { d = document.createElement('div'); d.id = 'safeNote'; document.getElementById('menu').append(d); }
  d.textContent = `وضع الرسم المخفف ${st.lv} · ${st.why || 'يدوي'}`;
}
