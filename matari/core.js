/* مطاري · Little Journey Makers — core. Designed by Mohammed Wagih · v4.0 */
'use strict';
const $ = id => document.getElementById(id);
const VERSION = 'v14.0';
const MINIS = [];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- icons ---------- */
const P = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const ICON = {
  plane: `<svg viewBox="0 0 24 24" ${P}><path d="M10.5 13.5 4 11l1.5-1.5 6.5 1 4-4c.9-.9 2.6-1.4 3.3-.7.7.7.2 2.4-.7 3.3l-4 4 1 6.5L14 21.5l-2.5-6.5-3 3v2.5L7 22l-1-3-3-1 1.5-1.5H7l3-3z"/></svg>`,
  bag: `<svg viewBox="0 0 24 24" ${P}><rect x="4" y="7" width="16" height="13" rx="3"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M4 12h16"/></svg>`,
  broom: `<svg viewBox="0 0 24 24" ${P}><path d="M14 3l-4 9M7 12h7l3 9H4z"/><path d="M8 16v5M12 16v5"/></svg>`,
  gear: `<svg viewBox="0 0 24 24" ${P}><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>`,
  coin: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#f2b53a"/><circle cx="12" cy="12" r="7" fill="#f7cc63"/><path d="M12 7.5v9M9.5 10h4a1.6 1.6 0 0 1 0 3.2h-3a1.6 1.6 0 0 0 0 3.2h4" fill="none" stroke="#b07a12" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  star: `<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 6 6.6.8-4.8 4.6 1.2 6.5L12 17.3l-5.9 3.2 1.2-6.5-4.8-4.6 6.6-.8z" fill="currentColor"/></svg>`,
  x: `<svg viewBox="0 0 24 24" ${P}><path d="M6 6l12 12M18 6 6 18"/></svg>`,
  back: `<svg viewBox="0 0 24 24" ${P}><path d="M9 6l6 6-6 6"/></svg>`,
  one: `<svg viewBox="0 0 24 24" ${P}><circle cx="12" cy="7" r="3.5"/><path d="M5.5 21v-2.5a6.5 6.5 0 0 1 13 0V21"/></svg>`,
  two: `<svg viewBox="0 0 24 24" ${P}><circle cx="8" cy="7" r="3"/><circle cx="17" cy="8.5" r="2.4"/><path d="M2.5 21v-2a5.5 5.5 0 0 1 11 0v2M13.5 21v-1.5a4 4 0 0 1 8 0V21"/></svg>`,
  hand: `<svg viewBox="0 0 24 24" ${P}><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5V4a1.5 1.5 0 0 1 3 0v7.5M14 11.5V6a1.5 1.5 0 0 1 3 0v8c0 4-2.5 7-6.5 7-3 0-4.5-1.5-6-4l-1.8-3a1.5 1.5 0 0 1 2.4-1.8L8 15"/></svg>`,
  team: `<svg viewBox="0 0 24 24" ${P}><rect x="3" y="4" width="8" height="10" rx="2"/><rect x="13" y="4" width="8" height="10" rx="2"/><path d="M5 18h14M7 21h10"/></svg>`,
  hammer: `<svg viewBox="0 0 24 24" ${P}><path d="M14 6l4 4M3 21l9-9M12.5 4.5l3-1.5 5.5 5.5-1.5 3z"/></svg>`,
  sound: `<svg viewBox="0 0 24 24" ${P}><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/></svg>`,
  pass: `<svg viewBox="0 0 24 24" ${P}><rect x="5" y="3" width="14" height="18" rx="2.5"/><circle cx="12" cy="10" r="3"/><path d="M9 16h6"/></svg>`,
  map: `<svg viewBox="0 0 24 24" ${P}><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>`,
  dice: `<svg viewBox="0 0 24 24" ${P}><rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/></svg>`,
  flag: `<svg viewBox="0 0 24 24" ${P}><path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/></svg>`,
  bag: `<svg viewBox="0 0 24 24" ${P}><rect x="5" y="7" width="14" height="13" rx="2.5"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M9 11v5M15 11v5"/></svg>`,
  hammer: `<svg viewBox="0 0 24 24" ${P}><path d="M14 4l6 6-3 3-6-6z"/><path d="M12 9l-8 8 3 3 8-8"/></svg>`,
  cube: `<svg viewBox="0 0 24 24" ${P}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>`,
  pack: `<svg viewBox="0 0 24 24" ${P}><path d="M6 9a6 6 0 0 1 12 0v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M9 5V4a3 3 0 0 1 6 0v1M6 13h12M10 13v3h4v-3"/></svg>`,
  brief: `<svg viewBox="0 0 24 24" ${P}><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5h6v2M3 12h18"/></svg>`,
  duo: `<svg viewBox="0 0 24 24" ${P}><circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20c0-3 2.4-5 5-5s5 2 5 5M13.5 20c.2-2.4 1.6-4 3.5-4 2 0 3.5 1.6 3.5 4"/></svg>`,
  mute: `<svg viewBox="0 0 24 24" ${P}><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>`,
};
const ico = n => ICON[n] || '';

/* ---------- state ---------- */
const DEFAULT = { name: '', av: { skin: 1, face: 0, hair: 0, hairCol: 0, head: 1, headCol: 0, outfit: 0, outCol: 9, acc: 0, back: 0, backCol: 4, shoes: 1 }, stamps: [], parent: { who: 'بابا', dept: '' }, coins: 0, built: [], cards: [], best: {}, plays: 0, sound: true, lang: 'ar' };
const store = {
  load() { try { const s = JSON.parse(localStorage.getItem('matari.v2') || 'null'); return s ? Object.assign(structuredClone(DEFAULT), s) : structuredClone(DEFAULT); } catch (e) { return structuredClone(DEFAULT); } },
  save() { try { localStorage.setItem('matari.v2', JSON.stringify(S)); } catch (e) { /* storage unavailable: keep playing */ } },
};
const S = store.load();
if (S.lang !== 'en') S.lang = 'ar';
const L = (a, e) => S.lang === 'en' ? e : a;
const tx = v => v && typeof v === 'object' && !Array.isArray(v) && 'ar' in v ? (S.lang === 'en' ? v.en : v.ar) : v;
const whoLabel = w => (w === 'ماما' || w === 'mom') ? L('ماما', 'Mom') : L('بابا', 'Dad');

/* ---------- sound ---------- */
// gentle synthesized UI blips (no footsteps in menus); recorded piano for music
const Sound = {
  cache: {}, music: null, ctx: null, track: 0,
  tracks: ['audio/music.mp3'],
  play(n, v = .5) { if (!S.sound) return; try { const a = this.cache[n] || (this.cache[n] = new Audio('audio/' + n + '.mp3')); const c = a.cloneNode(); c.volume = v; c.play().catch(() => {}); } catch (e) {} },
  ac() { try { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; } catch (e) { return null; } },
  tone(f1, f2, dur, vol, type = 'sine', delay = 0) {
    if (!S.sound) return; const c = this.ac(); if (!c) return; const t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + .05);
  },
  ui() { this.tone(880, 1180, .09, .05); },
  coin() { this.tone(1320, 1320, .08, .045, 'triangle'); this.tone(1760, 1760, .14, .04, 'triangle', .07); },
  jump() { this.tone(420, 720, .14, .035); },
  soft() { this.tone(330, 260, .18, .04, 'triangle'); },
  startMusic() {
    if (!S.sound) return;
    try {
      if (!this.music) {
        this.music = new Audio(this.tracks[0]); this.music.volume = .16;
        this.music.addEventListener('ended', () => { this.track = (this.track + 1) % this.tracks.length; this.music.src = this.tracks[this.track]; this.music.play().catch(() => {}); });
        this.music.addEventListener('error', () => { if (this.track !== 0) { this.track = 0; this.music.src = this.tracks[0]; this.music.play().catch(() => {}); } });
      }
      this.music.play().catch(() => {});
    } catch (e) {}
  },
  anthemOn: false,
  anthem() {
    if (!S.sound || this.anthemOn) return;
    try {
      this.anthemOn = true; const wasMusic = this.music && !this.music.paused; if (wasMusic) this.music.pause();
      const a = this._anthem || (this._anthem = new Audio('audio/anthem.mp3')); a.currentTime = 0; a.volume = .7;
      a.onended = () => { this.anthemOn = false; if (wasMusic) this.music.play().catch(() => {}); };
      a.play().catch(() => { this.anthemOn = false; });
    } catch (e) { this.anthemOn = false; }
  },
  stopMusic() { try { this.music && this.music.pause(); } catch (e) {} },
};

/* ---------- ui ---------- */
function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('show', s.id === id)); if (window.World) { id === 'hub' ? World.resume() : World.pause(); } }
let toastT;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2400); }
function openSheet(html, closable = true) { $('sheetBody').innerHTML = html; $('sheetX').classList.toggle('hidden', !closable); $('veil').classList.add('show'); $('sheet').classList.add('show'); $('sheet').scrollTop = 0; }
function closeSheet() { $('veil').classList.remove('show'); $('sheet').classList.remove('show'); }

/* ---------- avatar (chibi) ---------- */
const SKINS = ['#f1c7a0', '#d9a273', '#a8704a'];
const SHIRTS = ['#4a8fe7', '#43b883', '#e05a5a', '#9b6ad6', '#ef8a4c', '#1f3b63'];
const HEADS = ['ghutra', 'shemagh', 'cap', 'hijab', 'hair'];
const HEAD_NAMES = [{ ar: 'غترة', en: 'Ghutra' }, { ar: 'شماغ', en: 'Shemagh' }, { ar: 'كاب', en: 'Cap' }, { ar: 'حجاب', en: 'Hijab' }, { ar: 'شعر', en: 'Hair' }];
function avatarSVG(av, opts = {}) {
  const skin = SKINS[av.skin] || SKINS[0], shirt = SHIRTS[av.shirt] || SHIRTS[0], head = HEADS[av.head] || 'hair';
  const o = 'stroke="#23262b" stroke-width="3" stroke-linejoin="round"';
  let back = '', front = '';
  if (head === 'ghutra' || head === 'shemagh') {
    const fill = head === 'ghutra' ? '#ffffff' : '#e8e2d8';
    back = `<path d="M24 54c0-22 16-36 36-36s36 14 36 36l6 44H18z" fill="${fill}" ${o}/>`;
    if (head === 'shemagh') back += `<g stroke="#d94848" stroke-width="2.6" opacity=".9"><path d="M30 40l50 56M44 26l52 60M22 64l38 40M24 84l20 22M60 20l38 44"/><path d="M90 40l-50 56M76 26l-52 60M98 64l-38 40M96 84l-20 22M60 20l-38 44"/></g><path d="M24 54c0-22 16-36 36-36s36 14 36 36l6 44H18z" fill="none" ${o}/>`;
    front = `<path d="M26 46c8-12 20-17 34-17s26 5 34 17" fill="none" stroke="#23262b" stroke-width="7" stroke-linecap="round"/><path d="M26 46c8-12 20-17 34-17s26 5 34 17" fill="none" stroke="#1d2127" stroke-width="4" stroke-linecap="round"/>`;
  } else if (head === 'hijab') {
    const hc = shirt;
    back = `<path d="M20 62c0-26 18-44 40-44s40 18 40 44v40H20z" fill="${hc}" ${o}/>`;
    front = `<path d="M30 62c0-16 13-30 30-30s30 14 30 30" fill="none" stroke="${hc}" stroke-width="7"/>`;
  } else if (head === 'cap') {
    front = `<path d="M30 46c2-18 14-26 30-26s28 8 30 26z" fill="#1f3b63" ${o}/><path d="M60 46h40c0 6-6 8-14 8H60z" fill="#1f3b63" ${o}/><circle cx="60" cy="24" r="3" fill="#1f3b63"/>`;
  } else {
    front = `<path d="M32 52c-4-20 10-32 28-32s32 10 28 32c-6-8-14-12-28-12s-22 4-28 12z" fill="#2e2620" ${o}/>`;
  }
  const body = `<path d="M30 140v-22c0-16 14-26 30-26s30 10 30 26v22z" fill="${shirt}" ${o}/><path d="M50 94l10 12 10-12" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="3"/>`;
  const face = `<circle cx="60" cy="60" r="29" fill="${skin}" ${o}/>
    <ellipse cx="49" cy="62" rx="3.6" ry="4.6" fill="#23262b"/><ellipse cx="71" cy="62" rx="3.6" ry="4.6" fill="#23262b"/>
    <circle cx="50.5" cy="60.5" r="1.2" fill="#fff"/><circle cx="72.5" cy="60.5" r="1.2" fill="#fff"/>
    <path d="M51 74c4 5 14 5 18 0" fill="none" stroke="#23262b" stroke-width="3" stroke-linecap="round"/>
    <circle cx="42" cy="72" r="4.5" fill="#f08a7a" opacity=".35"/><circle cx="78" cy="72" r="4.5" fill="#f08a7a" opacity=".35"/>`;
  return `<svg viewBox="0 0 120 140" ${opts.cls ? `class="${opts.cls}"` : ''}>${body}${back}${face}${front}</svg>`;
}

/* ---------- crew (the Journey Makers team) ---------- */
// staff in safety vests: shirt and trousers, navy cap or white helmet; no vests on female characters
const CREW = [
  { id: 'saqr', name: { ar: 'صقر', en: 'Saqr' }, role: { ar: 'برج المراقبة', en: 'Control Tower' }, game: 'tower', color: '#4a8fe7', att: { ar: 'على أهبة الاستعداد', en: 'We Always Show Up Ready' }, line: { ar: 'يشوف كل الطائرات من فوق، وما يرمش.', en: 'Sees every plane from up high, and never blinks.' }, look: { skin: 1, kind: 'headset', shirt: '#ffffff' } },
  { id: 'fahad', name: { ar: 'فهد', en: 'Fahad' }, role: { ar: 'فريق الحقائب', en: 'Baggage Team' }, game: 'bags', color: '#f2c14e', att: { ar: 'نسعى دائماً للأفضل', en: 'We Always Push to Do Better' }, line: { ar: 'يحفظ ألوان الشنط أسرع من اسمه.', en: 'Knows bag colours faster than his own name.' }, look: { skin: 0, kind: 'vestCap', vest: '#f2c14e', shirt: '#dfe6ee' } },
  { id: 'majed', name: { ar: 'ماجد', en: 'Majed' }, role: { ar: 'السلامة', en: 'Safety' }, game: 'safety', color: '#e05a5a', att: { ar: 'على أهبة الاستعداد', en: 'We Always Show Up Ready' }, line: { ar: 'لو طاحت برغي على الأرض، هو أول من يشوفه.', en: 'If a bolt hits the ground, he spots it first.' }, look: { skin: 2, kind: 'vestHelmet', vest: '#f2c14e', shirt: '#dfe6ee' } },
  { id: 'nawaf', name: { ar: 'نواف', en: 'Nawaf' }, role: { ar: 'تجهيز الطائرة', en: 'Aircraft Turnaround' }, game: 'turn', color: '#ef8a4c', att: { ar: 'نسعى دائماً للأفضل', en: 'We Always Push to Do Better' }, line: { ar: 'يجهز الطائرة قبل ما تخلص قهوتك.', en: 'Gets the plane ready before your coffee is done.' }, look: { skin: 1, kind: 'vestCap', vest: '#4a8fe7', shirt: '#dfe6ee' } },
  { id: 'reem', name: { ar: 'ريم', en: 'Reem' }, role: { ar: 'تجربة المسافر', en: 'Passenger Experience' }, unlock: 'built3', color: '#9b6ad6', att: 'We Always Treat Everyone with Care', line: { ar: 'تعرف كيف تخلي كل مسافر يبتسم.', en: 'Knows how to make every traveller smile.' }, look: { skin: 0, kind: 'hijabUniform', shirt: '#1f3b63' } },
  { id: 'sultan', name: { ar: 'سلطان', en: 'Sultan' }, role: { ar: 'المشاريع والتطوير', en: 'Projects & Development' }, unlock: 'builtAll', color: '#43b883', att: { ar: 'جدة دائماً معنا', en: 'We Always Carry Jeddah with Us' }, line: { ar: 'يرسم مطار المستقبل بروح جدة.', en: 'Draws the airport of the future with Jeddah\'s spirit.' }, look: { skin: 2, kind: 'ghutra', shirt: '#43b883' } },
];
function crewSVG(c) {
  const L = c.look, skin = SKINS[L.skin], o = 'stroke="#23262b" stroke-width="3" stroke-linejoin="round"';
  let body = `<path d="M30 140v-22c0-16 14-26 30-26s30 10 30 26v22z" fill="${L.shirt}" ${o}/>`;
  if (L.kind.startsWith('vest')) body += `<path d="M38 140v-30c4-8 10-12 22-12s18 4 22 12v30z" fill="${L.vest}" ${o}/><path d="M40 120h40M40 130h40" stroke="#eef2f5" stroke-width="4"/><path d="M60 98v42" stroke="#23262b" stroke-width="2"/><rect x="66" y="104" width="9" height="6" rx="1.5" fill="#1f3b63"/>`;
  if (L.kind === 'hijabUniform') body += `<path d="M50 96l10 14 10-14" fill="#fff" ${o}/>`;
  if (L.kind === 'headset') body += `<path d="M50 94l10 12 10-12" fill="none" stroke="#1f3b63" stroke-width="3"/>`;
  let back = '', front = '';
  if (L.kind === 'vestCap') front = `<path d="M30 46c2-18 14-26 30-26s28 8 30 26z" fill="#1f3b63" ${o}/><path d="M60 46h40c0 6-6 8-14 8H60z" fill="#1f3b63" ${o}/>`;
  if (L.kind === 'vestHelmet') front = `<path d="M28 50c0-22 14-32 32-32s32 10 32 32z" fill="#ffffff" ${o}/><path d="M24 50h72" stroke="#23262b" stroke-width="5" stroke-linecap="round"/><circle cx="60" cy="36" r="5" fill="#62b6f3"/>`;
  if (L.kind === 'headset') front = `<path d="M32 56c0-20 12-30 28-30s28 10 28 30" fill="none" stroke="#23262b" stroke-width="5"/><rect x="25" y="52" width="10" height="16" rx="4" fill="#1f3b63" ${o}/><rect x="85" y="52" width="10" height="16" rx="4" fill="#1f3b63" ${o}/><path d="M30 66c0 12 8 16 18 16" fill="none" stroke="#23262b" stroke-width="3"/><path d="M34 46c-2-16 10-26 26-26s28 10 26 26c-6-6-14-9-26-9s-20 3-26 9z" fill="#2e2620" ${o}/>`;
  if (L.kind === 'hijabUniform') { back = `<path d="M20 62c0-26 18-44 40-44s40 18 40 44v40H20z" fill="#7a5ea8" ${o}/>`; front = `<path d="M30 62c0-16 13-30 30-30s30 14 30 30" fill="none" stroke="#7a5ea8" stroke-width="7"/>`; }
  if (L.kind === 'ghutra') { back = `<path d="M24 54c0-22 16-36 36-36s36 14 36 36l6 44H18z" fill="#fff" ${o}/>`; front = `<path d="M26 46c8-12 20-17 34-17s26 5 34 17" fill="none" stroke="#1d2127" stroke-width="7" stroke-linecap="round"/>`; }
  const face = `<circle cx="60" cy="60" r="29" fill="${skin}" ${o}/><ellipse cx="49" cy="62" rx="3.6" ry="4.6" fill="#23262b"/><ellipse cx="71" cy="62" rx="3.6" ry="4.6" fill="#23262b"/><circle cx="50.5" cy="60.5" r="1.2" fill="#fff"/><circle cx="72.5" cy="60.5" r="1.2" fill="#fff"/><path d="M51 74c4 5 14 5 18 0" fill="none" stroke="#23262b" stroke-width="3" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 120 140"><circle cx="60" cy="78" r="58" fill="${c.color}" opacity=".16"/>${body}${back}${face}${front}</svg>`;
}
function unlockCard(id) { if (S.cards.includes(id)) return false; S.cards.push(id); store.save(); const b = $('crewBtn'); if (b) b.innerHTML = `${ico('team')}<i style="font-style:normal">${S.cards.length}/${CREW.length}</i>`; return true; }
function cardSheet(c, isNew) {
  Sound.play(isNew ? 'portal' : 'open');
  openSheet(`<div class="cardBig">${isNew ? `<h3>${L('انضم لفريقك!', 'New crew member!')}</h3>` : ''}${crewSVG(c)}<h3>${tx(c.name)}</h3><p>${tx(c.role)}<br>${tx(c.line)}</p><div class="att"${/[a-z]/i.test(tx(c.att)) ? ' dir="ltr"' : ''}>${tx(c.att)}</div><br><button class="btn y" id="cOk">${L('تمام', 'OK')}</button></div>`);
  $('cOk').onclick = closeSheet;
}
function crewSheet() {
  const html = CREW.map(c => { const on = S.cards.includes(c.id); return `<button class="ccard${on ? '' : ' lock'}" data-c="${c.id}">${crewSVG(c)}<b>${on ? tx(c.name) : '?'}</b><small>${tx(c.role)}</small></button>`; }).join('');
  openSheet(`<h3>${L('فريقي', 'My crew')}</h3><p>${L(`${S.cards.length} من ${CREW.length}. العب الأقسام وابنِ مطارك عشان يكتمل الفريق.`, `${S.cards.length} of ${CREW.length}. Play the departments and build your airport to complete the crew.`)}</p><div class="cards">${html}</div>`);
  document.querySelectorAll('.ccard').forEach(b => b.onclick = () => {
    const c = CREW.find(x => x.id === b.dataset.c);
    if (S.cards.includes(c.id)) cardSheet(c, false);
    else toast(c.unlock === 'built3' ? L('ابنِ 3 أجزاء في مطارك', 'Build 3 parts of your airport') : c.unlock === 'builtAll' ? L('ابنِ مطارك كامل', 'Build your whole airport') : L('العب «' + tx(c.role) + '» واجمع نجمة', 'Play “' + tx(c.role) + '” and win a star'));
  });
}

/* ---------- airport map ---------- */
const PLOTS = [
  { id: 'runway2', name: { ar: 'المدرج الثاني', en: 'Second Runway' }, cost: 60, x: 500, y: 205 },
  { id: 'palms', name: { ar: 'واحة النخيل', en: 'Palm Oasis' }, cost: 40, x: 670, y: 700 },
  { id: 'baggage', name: { ar: 'مبنى الحقائب', en: 'Baggage Hall' }, cost: 70, x: 330, y: 700 },
  { id: 'gates', name: { ar: 'جسور الركاب', en: 'Boarding Bridges' }, cost: 90, x: 500, y: 520 },
  { id: 'coral', name: { ar: 'جدار المرجان', en: 'Coral Wall' }, cost: 120, x: 500, y: 690 },
  { id: 'sails', name: { ar: 'خيام الحجاج', en: 'Pilgrim Tents' }, cost: 160, x: 500, y: 790 },
];
const DEPTS = [{ ar: 'العمليات', en: 'Operations' }, { ar: 'السلامة', en: 'Safety' }, { ar: 'الخدمات الأرضية', en: 'Ground Services' }, { ar: 'تجربة المسافر', en: 'Passenger Experience' }, { ar: 'الأمن', en: 'Security' }, { ar: 'الهندسة والصيانة', en: 'Engineering & Maintenance' }, { ar: 'المشاريع', en: 'Projects' }, { ar: 'التقنية', en: 'Technology' }, { ar: 'الاتصال المؤسسي', en: 'Corporate Communication' }, { ar: 'رأس المال البشري', en: 'Human Capital' }, { ar: 'المالية', en: 'Finance' }, { ar: 'الاستراتيجية', en: 'Strategy' }, { ar: 'التجاري', en: 'Commercial' }, { ar: 'قسم ثاني', en: 'Other' }];
const deptLabel = d => { const x = DEPTS.find(k => k.ar === d); return x ? tx(x) : d; };

function mapSVG(justBuilt) {
  const has = id => S.built.includes(id);
  const o = 'stroke="#23262b" stroke-width="3" stroke-linejoin="round"';
  let s = `<defs>
    <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd0f2"/><stop offset="1" stop-color="#d8eef7"/></linearGradient>
    <linearGradient id="sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ead9bb"/><stop offset="1" stop-color="#e2cba5"/></linearGradient>
    <pattern id="dash" width="40" height="8" patternUnits="userSpaceOnUse"><rect width="22" height="6" y="1" rx="3" fill="#fff" opacity=".9"/></pattern></defs>
    <rect x="-1500" y="-1000" width="4000" height="3000" fill="url(#sand)"/>
    <rect x="-1500" y="-1000" width="4000" height="1150" fill="#9fd0f2"/><rect x="-1500" width="4000" height="150" fill="url(#skyG)"/>
    <path d="M-1000 150 Q-750 128 -500 150 T0 150 T500 150 T1000 150 T1500 150 T2000 150 V180 H-1000z" fill="#3aa7c9"/><path d="M-1000 172 Q-750 160 -500 176 T0 172 T500 176 T1000 170 T1500 176 T2000 172 V190 H-1000z" fill="#e2cba5"/>
    <g fill="#fff" opacity=".9"><ellipse cx="160" cy="70" rx="46" ry="16"/><ellipse cx="190" cy="60" rx="30" ry="18"/><ellipse cx="820" cy="95" rx="50" ry="15"/><ellipse cx="850" cy="85" rx="28" ry="16"/></g>`;
  // main runway
  s += `<rect x="-1500" y="280" width="4000" height="64" fill="#4a4f57"/><rect x="-1480" y="308" width="3960" height="8" fill="url(#dash)"/>
        <g fill="#fff"><rect x="40" y="288" width="8" height="48" rx="2"/><rect x="56" y="288" width="8" height="48" rx="2"/><rect x="936" y="288" width="8" height="48" rx="2"/><rect x="952" y="288" width="8" height="48" rx="2"/></g>
        <path d="M500 344v60" stroke="#f2c14e" stroke-width="5" stroke-dasharray="12 10"/>`;
  // apron
  s += `<rect x="250" y="400" width="500" height="150" rx="30" fill="#d4d0c6" stroke="#bdb6a8" stroke-width="3"/>`;
  // parked plane (top view)
  s += planeTop(500, 465, 1.15, '#ffffff');
  // terminal base
  s += `<g><rect x="300" y="565" width="400" height="88" rx="22" fill="#f7f3ec" ${o}/><rect x="300" y="565" width="400" height="26" rx="13" fill="#1f3b63" ${o}/>
        ${[0, 1, 2, 3, 4, 5, 6].map(k => `<rect x="${322 + k * 52}" y="604" width="36" height="32" rx="8" fill="#a9d3f2" stroke="#23262b" stroke-width="2.5"/>`).join('')}</g>`;
  // parent flag
  if (S.parent.dept) s += `<g transform="translate(672 548)"><path d="M0 0v-46" stroke="#23262b" stroke-width="3.5"/><path d="M0 -46h64l-10 12 10 12H0z" fill="#f2b53a" ${o}/><text x="30" y="-29" text-anchor="middle" font-family="Tajawal" font-weight="800" font-size="13" fill="#23262b">${esc(whoLabel(S.parent.who))}</text></g>`;
  // plots
  PLOTS.forEach(p => {
    const b = has(p.id), anim = justBuilt === p.id ? ' class="pop"' : '';
    s += `<g class="plot" data-p="${p.id}"><g${anim} style="transform-origin:${p.x}px ${p.y}px">${b ? plotArt(p.id) : plotEmpty(p)}</g></g>`;
  });
  // little cars / life
  s += `<g><rect x="200" y="676" width="44" height="24" rx="8" fill="#e05a5a" ${o}/><rect x="760" y="752" width="44" height="24" rx="8" fill="#4a8fe7" ${o}/></g>`;
  return s;
}
function planeTop(x, y, sc, col) {
  return `<g transform="translate(${x} ${y}) scale(${sc})"><path d="M0 -62c7 0 9 9 9 20v28l70 18v10L9 8v34l18 12v7L0 55l-27 6v-7l18-12V8l-70 6V4l70-18v-28c0-11 2-20 9-20z" fill="${col}" stroke="#23262b" stroke-width="3" stroke-linejoin="round"/><rect x="-46" y="-2" width="11" height="18" rx="5" fill="#dfe6ee" stroke="#23262b" stroke-width="2.5"/><rect x="35" y="-2" width="11" height="18" rx="5" fill="#dfe6ee" stroke="#23262b" stroke-width="2.5"/><path d="M-4 -48h8" stroke="#62b6f3" stroke-width="5" stroke-linecap="round"/></g>`;
}
function plotEmpty(p) {
  const can = S.coins >= p.cost;
  return `<g><rect x="${p.x - 70}" y="${p.y - 34}" width="140" height="68" rx="20" fill="rgba(255,255,255,.35)" stroke="#23262b" stroke-width="2.5" stroke-dasharray="9 7" opacity=".55"/>
    <g class="badge"><rect x="${p.x - 54}" y="${p.y - 20}" width="108" height="40" rx="20" fill="${can ? '#f2b53a' : '#fff'}" stroke="#23262b" stroke-width="3"/>
    <g transform="translate(${p.x + 22} ${p.y - 11}) scale(.95)">${ICON.coin.replace('<svg viewBox="0 0 24 24">', '<svg viewBox="0 0 24 24" width="22" height="22">')}</g>
    <text x="${p.x - 10}" y="${p.y + 9}" text-anchor="middle" font-family="Tajawal" font-weight="800" font-size="22" fill="#23262b">${p.cost}</text></g></g>`;
}
function plotArt(id) {
  const o = 'stroke="#23262b" stroke-width="3" stroke-linejoin="round"';
  switch (id) {
    case 'runway2': return `<rect x="-20" y="180" width="1040" height="50" rx="9" fill="#555b64"/><rect x="0" y="201" width="1000" height="7" fill="url(#dash)"/>${planeTop(260, 205, .75, '#fff').replace('translate(260 205)', 'translate(260 205) rotate(90)')}`;
    case 'palms': return [0, 1, 2].map(k => palm(632 + k * 38, 712 - (k % 2) * 16)).join('');
    case 'baggage': return `<rect x="270" y="666" width="120" height="70" rx="16" fill="#f2c14e" ${o}/><rect x="282" y="690" width="96" height="16" rx="8" fill="#4a4f57" ${o}/><rect x="292" y="678" width="20" height="14" rx="4" fill="#e05a5a" ${o}/><rect x="320" y="676" width="22" height="16" rx="4" fill="#4a8fe7" ${o}/><rect x="350" y="679" width="18" height="13" rx="4" fill="#43b883" ${o}/>`;
    case 'gates': return `<g>${[380, 620].map(x => `<rect x="${x - 12}" y="${x < 500 ? 470 : 470}" width="24" height="96" rx="8" fill="#dfe6ee" ${o} transform="rotate(${x < 500 ? -28 : 28} ${x} 560)"/>`).join('')}</g>`;
    case 'coral': return `<rect x="410" y="664" width="180" height="52" rx="16" fill="#1d6f8f" ${o}/>${[0, 1, 2, 3, 4].map(k => `<path d="M${428 + k * 34} 712c0-14 6-22 10-30M${438 + k * 34} 712c0-10 4-16 9-22" fill="none" stroke="${['#ef8a4c', '#e05a5a', '#f2c14e', '#ef8a4c', '#e05a5a'][k]}" stroke-width="6" stroke-linecap="round"/>`).join('')}<circle cx="560" cy="680" r="5" fill="#f2c14e"/><path d="M548 690l10-5v10z" fill="#f2c14e"/>`;
    case 'sails': return `<g>${[0, 1, 2, 3, 4].map(k => `<path d="M${380 + k * 60} 830l30-62 30 62z" fill="#fbf9f5" ${o}/><path d="M${410 + k * 60} 768v62" stroke="#23262b" stroke-width="2"/>`).join('')}</g>`;
  }
  return '';
}
function palm(x, y) { return `<g><path d="M${x} ${y + 30}c-2-12 0-24 2-34" stroke="#8a5a32" stroke-width="7" stroke-linecap="round" fill="none"/><g fill="#43b883" stroke="#23262b" stroke-width="2.5"><path d="M${x + 2} ${y - 4}c-14-10-28-6-32 4 10-4 22-2 32-4z"/><path d="M${x + 2} ${y - 4}c14-10 28-6 32 4-10-4-22-2-32-4z"/><path d="M${x + 2} ${y - 4}c-6-14 2-24 10-26-4 8-6 18-10 26z"/></g></g>`; }

function fitMap() {
  const m = $('map'), d = $('dock'); if (!m || !d) return;
  const top = 62, bot = d.offsetHeight + 18; m.style.top = top + 'px'; m.style.height = Math.max(200, innerHeight - top - bot) + 'px';
  const a = m.clientWidth / Math.max(1, m.clientHeight), w = Math.min(1000, Math.max(540, a * 840));
  m.setAttribute('viewBox', `${500 - w / 2} 40 ${w} 840`);
}
function paintHub(justBuilt) {
  if (window.World) World.sync(justBuilt);
  $('coins').innerHTML = `${ico('coin')}<i>${S.coins}</i>`;
  $('crewBtn').innerHTML = `${ico('team')}<i style="font-style:normal">${S.cards.length}/${CREW.length}</i>`;
  $('meBtn').innerHTML = `${window.World && World.headShot ? `<img src="${World.headShot()}" alt="">` : ''}<b>${esc(S.name || L('أنا', 'Me'))}</b>`;
}
function buildPlot(id) {
  const p = PLOTS.find(x => x.id === id); if (S.built.includes(id)) { toast(tx(p.name)); return; }
  if (S.coins < p.cost) { Sound.play('wrong', .35); toast(L(`${tx(p.name)} يحتاج ${p.cost} عملة. العب وجمّع!`, `${tx(p.name)} needs ${p.cost} coins. Play and collect!`)); return; }
  openSheet(`<h3>${tx(p.name)}</h3><p>${L(`تبي تبنيه بـ ${p.cost} عملة؟`, `Build it for ${p.cost} coins?`)}</p><div class="row2"><button class="btn w" id="bNo">${L('بعدين', 'Later')}</button><button class="btn y" id="bYes">${ico('hammer')} ${L('ابنِ', 'Build')}</button></div>`);
  $('bNo').onclick = closeSheet;
  $('bYes').onclick = () => {
    S.coins -= p.cost; S.built.push(id); store.save(); closeSheet(); Sound.play('door'); paintHub(id); burst();
    setTimeout(() => {
      if (S.built.length >= 3 && unlockCard('reem')) cardSheet(CREW.find(c => c.id === 'reem'), true);
      else if (S.built.length === PLOTS.length && unlockCard('sultan')) cardSheet(CREW.find(c => c.id === 'sultan'), true);
    }, 900);
  };
}
function burst() {
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:50';
  const cols = ['#4a8fe7', '#f2c14e', '#ef8a4c', '#e05a5a', '#9b6ad6', '#43b883'];
  for (let i = 0; i < 40; i++) { const d = document.createElement('i'); const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 220;
    d.style.cssText = `position:absolute;left:50%;top:50%;width:12px;height:16px;border-radius:3px;background:${cols[i % 6]};transition:transform 1.1s cubic-bezier(.2,.8,.3,1),opacity 1.1s`;
    box.appendChild(d); requestAnimationFrame(() => { d.style.transform = `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + 120}px) rotate(${Math.random() * 720}deg)`; d.style.opacity = '0'; }); }
  document.body.appendChild(box); setTimeout(() => box.remove(), 1300);
}
function paintDock() { /* v3: the games live as stations in the 3D world */ }
function paintDockV2() {
  $('dock').innerHTML = MINIS.map((m, k) => `<button class="gbtn" data-k="${k}"><i style="background:${m.color}">${ico(m.icon)}</i><b>${tx(m.title)}</b><small>${S.best[m.id] ? '★ ' + S.best[m.id] : ''}</small></button>`).join('');
  document.querySelectorAll('.gbtn').forEach(b => b.onclick = () => gameIntro(MINIS[+b.dataset.k]));
  requestAnimationFrame(fitMap);
}

/* ---------- setup: a big wardrobe with a live 3D preview ---------- */
let setupTab = 'look';
const SETUP_TABS = [
  { id: 'look', t: { ar: 'الوجه', en: 'Face' } }, { id: 'hair', t: { ar: 'الشعر', en: 'Hair' } }, { id: 'head', t: { ar: 'الراس', en: 'Head' } },
  { id: 'outfit', t: { ar: 'اللبس', en: 'Outfit' } }, { id: 'extra', t: { ar: 'إكسسوار', en: 'Extras' } },
];
function paintSetup() {
  const A = window.AV; if (!A) return;
  S.av = A.normAv(S.av);
  const chips = (key, list) => `<div class="chips">${list.map((t, k) => `<button class="chip${S.av[key] === k ? ' on' : ''}" data-k="${key}" data-v="${k}">${esc(tx(t))}</button>`).join('')}</div>`;
  const sw = (key, cols, lbl) => `<div class="swRow">${lbl ? `<span>${lbl}</span>` : ''}${cols.map((c, k) => `<button class="sw${S.av[key] === k ? ' on' : ''}" data-k="${key}" data-v="${k}" style="background:${c}" aria-label="${k + 1}"></button>`).join('')}</div>`;
  let body = '';
  const B = A.BASIC, cut = (key, list) => list.slice(0, B[key]);
  if (setupTab === 'look') body = sw('skin', A.SKINS, L('البشرة', 'Skin')) + chips('face', A.OPT.face);
  if (setupTab === 'hair') body = chips('hair', cut('hair', A.OPT.hair)) + sw('hairCol', cut('hairCol', A.HAIRC), L('اللون', 'Colour'));
  if (setupTab === 'head') body = chips('head', A.OPT.head) + ([4, 5, 7].includes(S.av.head) ? sw('headCol', A.PAL, L('اللون', 'Colour')) : '');
  if (setupTab === 'outfit') body = chips('outfit', cut('outfit', A.OPT.outfit)) + ([3].includes(S.av.outfit) ? '' : sw('outCol', A.PAL, L('اللون', 'Colour'))) + sw('shoes', cut('shoes', A.SHOES), L('الجزمة', 'Shoes'));
  if (S.av.hair >= B.hair || S.av.outfit >= B.outfit || S.av.lip >= 0 || S.av.crown >= 0 || S.av.watch >= 0) body += `<div class="sub" style="margin-top:8px">${L('عندك أشياء من الصالون أو الحلاق، تقدر تغيّرها هناك', 'You have items from the salon or barber; change them there')}</div>`;
  if (setupTab === 'extra') body = `<div class="sub">${L('على الوجه', 'On the face')}</div>` + chips('acc', A.OPT.acc) + `<div class="sub">${L('معي', 'Carrying')}</div>` + chips('back', A.OPT.back) + (S.av.back ? sw('backCol', A.PAL, L('اللون', 'Colour')) : '');
  $('avTabs').innerHTML = SETUP_TABS.map(t => `<button class="tab${t.id === setupTab ? ' on' : ''}" data-t="${t.id}">${tx(t.t)}</button>`).join('') + `<button class="tab dice" id="avDice" aria-label="${L('عشوائي', 'Random')}">${ico('dice')}</button>`;
  $('avOpts').innerHTML = body;
  document.querySelectorAll('#avTabs .tab[data-t]').forEach(b => b.onclick = () => { setupTab = b.dataset.t; Sound.ui(); paintSetup(); });
  document.querySelectorAll('#avOpts [data-k]').forEach(b => b.onclick = () => { S.av[b.dataset.k] = +b.dataset.v; Sound.ui(); paintSetup(); if (window.World) World.preview.update(S.av); });
  $('avDice').onclick = () => {
    const r = n => Math.floor(Math.random() * n);
    Object.assign(S.av, { skin: r(A.SKINS.length), face: r(A.OPT.face.length), hair: r(A.BASIC.hair - 1), hairCol: r(A.BASIC.hairCol), head: r(A.OPT.head.length), headCol: r(A.PAL.length), outfit: r(A.BASIC.outfit), outCol: r(A.PAL.length), acc: Math.random() < .5 ? 0 : r(A.OPT.acc.length), back: Math.random() < .4 ? 0 : r(A.OPT.back.length), backCol: r(A.PAL.length), shoes: r(A.BASIC.shoes) });
    Sound.tone(500, 900, .12, .04); Sound.tone(700, 1300, .12, .04, 'sine', .08); paintSetup(); if (window.World) World.preview.update(S.av);
  };
}
