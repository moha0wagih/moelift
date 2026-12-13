/* مطاري — boot */
(() => {
  const cols = ['#4a8fe7', '#f2c14e', '#ef8a4c', '#e05a5a', '#43b883'];
  const paintLogo = () => { $('logo').innerHTML = (S.lang === 'en' ? ['M', 'A', 'T', 'A', 'R', 'I'] : ['م', 'ط', 'ا', 'ر', 'ي']).map((l, k) => `<b style="background:${cols[k % 5]}${k % 5 === 1 ? ';color:#3b2a06' : ''}">${l}</b>`).join(''); };
  // planes drifting across the title sky
  const sky = $('sky');
  [[8, 14, 22], [70, 30, 30], [30, 78, 26], [82, 70, 34]].forEach(([x, y, d], k) => {
    const el = document.createElement('div'); el.innerHTML = ico('plane');
    const sv = el.firstChild; sv.style.left = x + '%'; sv.style.top = y + '%'; sv.style.color = '#fff';
    sv.animate([{ transform: 'translate(0,0) rotate(-20deg)' }, { transform: 'translate(-60px,-20px) rotate(-20deg)' }], { duration: d * 300, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    sky.appendChild(sv);
  });
  $('sheetX').innerHTML = ico('x'); $('sheetX').onclick = closeSheet; $('veil').onclick = () => { if (!$('sheetX').classList.contains('hidden')) closeSheet(); };
  const paintSnd = () => { $('sndBtn').innerHTML = ico(S.sound ? 'sound' : 'mute'); };
  $('sndBtn').onclick = () => { S.sound = !S.sound; store.save(); paintSnd(); S.sound ? Sound.startMusic() : Sound.stopMusic(); };
  paintSnd();

  // language
  const applyLang = () => {
    document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'en' ? 'ltr' : 'rtl';
    document.querySelectorAll('[data-en]').forEach(el => { if (el.dataset.ar === undefined) el.dataset.ar = el.textContent; el.textContent = S.lang === 'en' ? el.dataset.en : el.dataset.ar; });
    document.querySelectorAll('[data-en-ph]').forEach(el => { if (el.dataset.arPh === undefined) el.dataset.arPh = el.placeholder; el.placeholder = S.lang === 'en' ? el.dataset.enPh : el.dataset.arPh; });
    document.title = S.lang === 'en' ? 'Matari · Little Journey Makers' : 'مطاري · صنّاع الرحلة الصغار';
    $('langT').textContent = $('langH').textContent = S.lang === 'en' ? 'عربي' : 'EN';
    paintLogo(); paintDepts();
    if ($('setup').classList.contains('show')) { paintSetup(); paintWho(); }
    if ($('hub').classList.contains('show')) { paintHub(); paintDock(); }
  };
  const toggleLang = () => { S.lang = S.lang === 'en' ? 'ar' : 'en'; store.save(); applyLang(); Sound.play('step', .3); };
  $('langT').onclick = toggleLang; $('langH').onclick = toggleLang;
  // setup
  const paintDepts = () => { const v = $('deptIn').value; $('deptIn').innerHTML = `<option value="">${L('اختار القسم', 'Choose the department')}</option>` + DEPTS.map(d => `<option value="${d.ar}">${tx(d)}</option>`).join(''); $('deptIn').value = v; };
  const paintWho = () => { $('whoIn').innerHTML = ['بابا', 'ماما'].map(w => `<button class="sw${S.parent.who === w ? ' on' : ''}" style="width:auto;padding:0 18px" data-w="${w}">${whoLabel(w)}</button>`).join('');
    document.querySelectorAll('#whoIn .sw').forEach(b => b.onclick = () => { S.parent.who = b.dataset.w; paintWho(); }); };
  function openSetup() { paintSetup(); paintWho(); $('nameIn').value = S.name; $('deptIn').value = S.parent.dept; show('setup'); }
  $('setupGo').onclick = () => {
    const n = $('nameIn').value.trim().slice(0, 14);
    if (!n) { $('nameIn').focus(); toast(L('اكتب اسمك أول', 'Type your name first')); return; }
    S.name = n; S.parent.dept = $('deptIn').value; store.save(); Sound.play('door'); if (window.World) World.rebuildPlayer();
    paintHub(); paintDock(); show('hub');
    if (!S.plays) setTimeout(() => toast(L('اختار قسم من تحت، العب، وابنِ مطارك بالعملات', 'Pick a department below, play, and build your airport with coins')), 500);
  };
  $('meBtn').onclick = openSetup;
  $('crewBtn').onclick = crewSheet;
  $('playBtn').onclick = () => { Sound.startMusic(); Sound.play('open', .5); if (!S.name) openSetup(); else { paintHub(); paintDock(); show('hub'); } };
  applyLang();
  Arcade.init();
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheetX').classList.contains('hidden')) closeSheet(); });
})();
