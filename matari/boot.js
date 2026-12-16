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
  const toggleLang = () => { S.lang = S.lang === 'en' ? 'ar' : 'en'; store.save(); applyLang(); Sound.ui(); if (window.World && World.preview) World.preview.size(); };
  $('langT').onclick = toggleLang; $('langH').onclick = toggleLang;
  // setup
  const paintDepts = () => { const v = $('deptIn').value; $('deptIn').innerHTML = `<option value="">${L('اختار القسم', 'Choose the department')}</option>` + DEPTS.map(d => `<option value="${d.ar}">${tx(d)}</option>`).join(''); $('deptIn').value = v; };
  const GEN_PRESET = { boy: { skin: 1, face: 0, hair: 0, hairCol: 0, head: 1, outfit: 0, outCol: 9, shoes: 1 }, girl: { skin: 6, face: 0, hair: 7, hairCol: 1, head: 0, outfit: 6, outCol: 7, shoes: 6 } };
  const paintGen = () => { $('genIn').innerHTML = [['boy', L('ولد', 'Boy')], ['girl', L('بنت', 'Girl')]].map(([g, t]) => `<button class="chip gen${S.gender === g ? ' on' : ''}" data-g="${g}">${t}</button>`).join('');
    document.querySelectorAll('#genIn .chip').forEach(bt => bt.onclick = () => { const g = bt.dataset.g; if (S.gender !== g) { S.gender = g; Object.assign(S.av, GEN_PRESET[g]); } Sound.ui(); paintGen(); paintSetup(); if (window.World) World.preview.update(S.av); }); };
  window.paintGen = paintGen;
  const paintWho = () => { $('whoIn').innerHTML = ['بابا', 'ماما'].map(w => `<button class="chip${S.parent.who === w ? ' on' : ''}" data-w="${w}">${whoLabel(w)}</button>`).join('');
    document.querySelectorAll('#whoIn .chip').forEach(b => b.onclick = () => { S.parent.who = b.dataset.w; Sound.ui(); paintWho(); }); };
  window.openSetup = (...a) => openSetup(...a);
  function openSetup() { paintGen(); paintSetup(); paintWho(); $('nameIn').value = S.name; $('deptIn').value = S.parent.dept; show('setup'); requestAnimationFrame(() => { if (window.World) World.preview.mount($('avStage')); }); }
  $('setupGo').onclick = () => {
    const n = $('nameIn').value.trim().slice(0, 14);
    if (!S.gender) { toast(L('اختار: ولد أو بنت', 'Choose: boy or girl')); return; }
    if (!n) { $('nameIn').focus(); toast(L('اكتب اسمك أول', 'Type your name first')); return; }
    S.name = n; S.parent.dept = $('deptIn').value; store.save(); Sound.ui(); if (window.World) { World.preview.unmount(); World.rebuildPlayer(); }
    paintHub(); paintDock(); show('hub');
  };
  $('meBtn').onclick = openSetup;
  $('crewBtn').onclick = crewSheet; $('netBtn').onclick = () => World.netSheet();
  // passport & map
  $('passBtn').onclick = () => {
    const list = World.stampsList();
    openSheet(`<h3>${L('جواز سفري', 'My passport')}</h3><p>${L(`${S.stamps.length} من ${list.length} أختام. استكشف العالم ولقّط الأختام الذهبية.`, `${S.stamps.length} of ${list.length} stamps. Explore the world and find the golden stamps.`)}</p>
      <div class="stamps">${list.map(st => { const on = S.stamps.includes(st.id); return `<div class="stp${on ? '' : ' off'}"><i style="border-color:${st.c};color:${st.c}">${on ? esc(tx(st.name)) : '?'}<small>JED</small></i>${on ? `<p>${esc(tx(st.fact))}</p>` : `<p>${L('لسا ما لقيته', 'Not found yet')}</p>`}</div>`; }).join('')}</div>
      <button class="btn y" id="pOk" style="width:100%">${L('تمام', 'OK')}</button>`);
    $('pOk').onclick = closeSheet; Sound.ui();
  };
  $('mapBtn').innerHTML = ico('map');
  $('invBtn').onclick = () => World.inventory();
  $('carBtn').onclick = () => World.drive(); $('useBtn').onclick = () => World.useItem(0); $('use2Btn').onclick = () => World.useItem(1);
  $('swapBtn').onclick = () => World.swapSides(); $('coopX').onclick = () => World.toggleP2(); $('ride2Btn').innerHTML = $('rideBtn').innerHTML; $('ride2Btn').onclick = () => { const on = World.toggleRide2(); $('ride2Btn').classList.toggle('on', !!on); }; $('raceQuit').onclick = () => World._RC.quit();
  $('missBtn').innerHTML = ico('brief'); $('missBtn').onclick = () => World.missions();
  $('p2Btn').innerHTML = ico('duo'); $('p2Btn').onclick = () => World.toggleP2();
  $('buildBtn').innerHTML = ico('cube'); $('buildBtn').onclick = () => World.toggleBuild();
  $('cpBtn').textContent = L('ارجع لنقطة الحفظ', 'Back to checkpoint'); $('cpBtn').onclick = () => World.toCheckpoint();
  $('rideBtn').onclick = () => { const on = World.toggleRide(); $('rideBtn').classList.toggle('on', on); toast(on ? L('ركبت السكوتر! أسرع بكثير', 'Scooter on! Much faster') : L('نزلت من السكوتر', 'Scooter off')); };
  $('diveExit').innerHTML = ico('x'); $('diveExit').onclick = () => { Sound.ui(); World.exitDive(); paintHub(); };
  $('mapBtn').onclick = () => {
    openSheet(`<h3>${L('خريطة مطاري', 'Map')}</h3><p>${L('اضغط على أي مكان عشان تروح له', 'Tap a place to go there')}</p>${World.mapSVG()}
      <div class="zHot">${World.zones.filter(z => z.hot).map(z => `<button class="zHotB" data-z="${z.id}" style="--zc:${z.c}"><span>${z.hot}</span>${esc(tx(z.name))}</button>`).join('')}</div>
      <div class="chips zones">${World.zones.filter(z => !z.hot).map(z => `<button class="chip" data-z="${z.id}"><span class="dot" style="background:${z.c}"></span>${esc(tx(z.name))}</button>`).join('')}</div>`);
    document.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { World.teleport(b.dataset.z); closeSheet(); Sound.tone(600, 1200, .25, .04); });
    Sound.ui();
  };
  $('playBtn').onclick = () => { Sound.startMusic(); Sound.ui(); if (!S.name) openSetup(); else { paintHub(); paintDock(); show('hub'); } };
  addEventListener('resize', () => { if ($('setup').classList.contains('show') && window.World) World.preview.size(); });
  applyLang();
  Arcade.init();
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheetX').classList.contains('hidden')) closeSheet(); });
})();
