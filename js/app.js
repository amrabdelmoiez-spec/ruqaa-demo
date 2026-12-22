/* Ruqaa demo app: screens, game flow, AI, sounds */
(function () {
  'use strict';
  const E = window.Engine, PC = window.Pieces, D = window.DATA;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const view = $('#view');
  const KEY = 'ruqaa_demo_v1';

  // ---------- state ----------
  const DEF = { name: 'اللاعب', onboard: false, set: { board: 'walnut', fin: 'classic', sound: true, vib: true, legal: true, coords: true, eval: true },
    stages: {}, puzzles: {}, stats: { games: 0, w: 0, l: 0, d: 0, recent: [] }, ach: {}, saved: null, lastLevel: 3 };
  let S;
  try { S = Object.assign(JSON.parse(JSON.stringify(DEF)), JSON.parse(localStorage.getItem(KEY) || '{}')); S.set = Object.assign({}, DEF.set, S.set || {}); S.stats = Object.assign(JSON.parse(JSON.stringify(DEF.stats)), S.stats || {}); }
  catch (e) { S = JSON.parse(JSON.stringify(DEF)); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };

  // ---------- helpers ----------
  const pcUrl = (t, c) => PC.url(t, c, S.set.fin);
  const ic = (t, c) => `<i class="pc-ic" style="background-image:${pcUrl(t, c || 'w')}"></i>`;
  const ICONS = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    map: '<path d="M9 4l6 2 5-2v14l-5 2-6-2-5 2V6z"/><path d="M9 4v14M15 6v14"/>',
    puzzle: '<path d="M10 3h4v3a2 2 0 1 0 4 0V3h3v7h-3a2 2 0 1 0 0 4h3v7h-7v-3a2 2 0 1 0-4 0v3H3v-7h3a2 2 0 1 0 0-4H3V3z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    back: '<path d="M9 18l6-6-6-6"/>',
    undo: '<path d="M9 14l-5-5 5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    bulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
    flip: '<path d="M7 3v18M7 21l-4-4M7 21l4-4M17 21V3M17 3l-4 4M17 3l4 4"/>',
    flag: '<path d="M5 22V3M5 4h12l-2 4 2 4H5"/>',
    hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-2.5-4.5a1.5 1.5 0 0 1 2.6-1.5L8 15"/>',
    more: '<circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>',
    redo: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>'
  };
  const svgI = (n, w) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`;
  const STAR = on => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}"><path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z" fill="${on ? '#ffc94d' : '#55606a'}" stroke="${on ? '#b47a12' : 'none'}" stroke-width="1"/></svg>`;
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); }
  function vib(ms) { if (S.set.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmtT = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // ---------- sound (synthesised, no files) ----------
  let AC = null;
  function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
  function knock(vol, f) {
    const a = ac(); if (!a) return; const t = a.currentTime;
    const n = a.createBufferSource(), buf = a.createBuffer(1, a.sampleRate * 0.08, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
    n.buffer = buf; const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f || 1100; bp.Q.value = 1.4;
    const g = a.createGain(); g.gain.value = vol; n.connect(bp); bp.connect(g); g.connect(a.destination); n.start(t);
    const o = a.createOscillator(), og = a.createGain(); o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.08);
    og.gain.setValueAtTime(vol * 0.5, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(og); og.connect(a.destination); o.start(t); o.stop(t + 0.12);
  }
  function ting(base, delay) {
    const a = ac(); if (!a) return; const t = a.currentTime + (delay || 0);
    [[1, 0.16], [2.01, 0.05], [3.02, 0.025]].forEach(([m, v]) => {
      const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = (base || 1318) * m;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 1);
    });
  }
  const SND = {
    move: () => S.set.sound && knock(0.5, 1000), cap: () => S.set.sound && (knock(0.8, 700), knock(0.4, 1500)),
    check: () => S.set.sound && ting(1318), tap: () => S.set.sound && knock(0.18, 2200),
    win: () => S.set.sound && [1046, 1318, 1568, 2093].forEach((f, i) => ting(f, i * 0.12)),
    lose: () => S.set.sound && [784, 659, 523].forEach((f, i) => ting(f, i * 0.16)),
    star: i => S.set.sound && ting(1568 + i * 200, 0)
  };

  // ---------- AI worker ----------
  let worker = null, wReq = 0, wCb = {};
  function initWorker() {
    try {
      const src = 'var E=(' + RUQAA_ENGINE.toString() + ')();onmessage=function(e){var p=E.fromFen(e.data.fen);(e.data.keys||[]).forEach(function(k){p.keys.push(k)});var r=E.search(p,e.data.opts);postMessage({id:e.data.id,r:r});};';
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      worker.onmessage = e => { const q = wCb[e.data.id]; delete wCb[e.data.id]; if (q) { clearTimeout(q.t); q.cb(e.data.r); } };
      worker.onerror = () => { worker = null; Object.keys(wCb).forEach(id => { const q = wCb[id]; delete wCb[id]; clearTimeout(q.t); syncThink(q.fen, q.opts, q.cb); }); };
    } catch (e) { worker = null; }
  }
  function think(pos, opts, cb) {
    const fen = pos.fen();
    if (worker) {
      const id = ++wReq;
      // if the worker never answers (blocked on some phones), think on the page instead
      const t = setTimeout(() => { if (wCb[id]) { delete wCb[id]; worker = null; syncThink(fen, opts, cb); } }, (opts.time || 1500) + 6000);
      wCb[id] = { cb, fen, opts, t };
      try { worker.postMessage({ id, fen, opts }); } catch (e) { clearTimeout(t); delete wCb[id]; worker = null; syncThink(fen, opts, cb); }
      return;
    }
    syncThink(fen, opts, cb);
  }
  function syncThink(fen, opts, cb) { setTimeout(() => { const p = E.fromFen(fen); cb(E.search(p, opts)); }, 30); }

  // ---------- navigation ----------
  const stack = [];
  let cur = null;
  function go(name, arg, noPush) {
    if (cur && !noPush && cur.name !== name) stack.push(cur);
    cur = { name, arg };
    closeModal(true);
    stopClock();
    const fn = SCREENS[name];
    view.scrollTop = 0;
    view.classList.toggle('nogap', name === 'game');
    view.innerHTML = '<div class="screen">' + fn.html(arg) + '</div>';
    $('#tabs').classList.toggle('hide', !fn.tab);
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.go === fn.tab));
    fn.init && fn.init(arg);
  }
  function back() {
    if ($('#modal').classList.contains('on') || $('#modal').classList.contains('pend')) { if (!modalLock) closeModal(); return true; }
    if (cur && cur.name === 'game' && G && !G.over && G.moves.length) { persist(); }
    if (stack.length) { const p = stack.pop(); go(p.name, p.arg, true); return true; }
    if (cur && cur.name !== 'home') { go('home', null, true); return true; }
    return false;
  }
  window.__appBack = back;

  // ---------- modal ----------
  let modalLock = false, sheetTok = 0;
  function sheet(html, opt) {
    const m = $('#modal');
    m.innerHTML = '<div class="dim"></div><div class="' + (opt && opt.center ? 'ctr' : 'sh') + '">' + html + '</div>';
    modalLock = !!(opt && opt.lock);
    const tok = ++sheetTok; m.classList.add('pend');
    requestAnimationFrame(() => requestAnimationFrame(() => { if (tok === sheetTok) { m.classList.remove('pend'); m.classList.add('on'); } }));
    m.querySelector('.dim').onclick = () => { if (!modalLock) closeModal(); };
    return m;
  }
  function closeModal(instant) {
    const m = $('#modal'); sheetTok++;
    if (m.classList.contains('pend')) { m.classList.remove('pend'); m.innerHTML = ''; modalLock = false; return; }
    if (!m.classList.contains('on')) return;
    m.classList.remove('on'); modalLock = false;
    if (instant) m.innerHTML = ''; else setTimeout(() => { if (!m.classList.contains('on')) m.innerHTML = ''; }, 380);
  }

  // ---------- mini board ----------
  function miniBoard(fen, size) {
    const p = E.fromFen(fen); let h = '<div class="mini th-' + S.set.board + '"' + (size ? ' style="grid-template-columns:repeat(' + size + ',1fr)"' : '') + '>';
    const n = size || 8;
    for (let r = 7; r >= 8 - n; r--) for (let f = 0; f < n; f++) {
      const v = p.b[r * 8 + f], d = (r + f) % 2 === 0;
      const st = v ? ' style="background-image:' + pcUrl('pnbrqk'[Math.abs(v) - 1], v > 0 ? 'w' : 'b') + '"' : '';
      h += '<i class="' + (d ? 'd' : '') + '"' + st + '></i>';
    }
    return h + '</div>';
  }

  // ---------- progress helpers ----------
  const starsTotal = () => Object.values(S.stages).reduce((a, s) => a + (s.stars || 0), 0);
  const stagesDone = () => Object.values(S.stages).filter(s => s.stars > 0).length;
  const nextStage = () => D.STAGES.find(s => !(S.stages[s.id] && S.stages[s.id].stars)) || D.STAGES[D.STAGES.length - 1];
  const unlocked = id => id === 1 || (S.stages[id - 1] && S.stages[id - 1].stars > 0);
  const puzDone = () => Object.keys(S.puzzles).length;

  // ======================================================
  const SCREENS = {};

  SCREENS.home = {
    tab: 'home',
    html() {
      const ns = nextStage(), done = stagesDone();
      const tip = D.TIPS[new Date().getDate() % D.TIPS.length];
      const sv = S.saved;
      return `
      <div class="hello"><div class="av"></div><div style="flex:1"><span>أهلاً بك</span><b>${esc(S.name)}</b></div><span class="pill"><i></i>يعمل بدون إنترنت</span></div>
      <div class="hero"><div class="shine"></div><div class="in">
        <small>المرحلة ${ns.id} من ${D.STAGES.length}</small>
        <h2>واجه «${ns.name}»</h2>
        <p>${ns.d}</p>
        <div class="prog"><i style="width:${Math.round(done / D.STAGES.length * 100)}%"></i></div>
        <button class="btn gold" data-a="stage" data-id="${ns.id}">${done ? 'تابع المراحل' : 'ابدأ الرحلة'}</button>
      </div></div>
      ${sv ? `<div class="sec"><div class="card cont" data-a="resume"><div style="width:64px;flex:none;border-radius:10px;overflow:hidden">${miniBoard(sv.fen)}</div><div class="t"><b>استكمل مباراتك</b><span>${esc(sv.label)} · ${sv.n} نقلة</span></div><button class="btn teal sm" style="width:auto;padding:0 16px">استكمال</button></div></div>` : ''}
      <div class="sec"><div class="sec-t"><h3>اختر طريقة اللعب</h3></div>
        <div class="tiles">
          <button class="tile" data-a="ai" style="background-image:url(img/knight.jpg)"><span class="ic">${ic('n', 'w')}</span><span class="tag">10 مستويات</span><span class="t"><b>ضد الذكاء الاصطناعي</b><span>من المبتدئ إلى الأسطورة</span></span></button>
          <button class="tile" data-a="two" style="background-image:url(img/hand.jpg)"><span class="ic">${ic('q', 'b')}</span><span class="t"><b>لاعبان بجوال واحد</b><span>العب مع صديقك وجهاً لوجه</span></span></button>
          <button class="tile wide" data-go="stages" style="background-image:url(img/pawn.jpg);background-position:center 40%"><span class="ic">${ic('r', 'w')}</span><span class="tag">${starsTotal()} / ${D.STAGES.length * 3} نجمة</span><span class="t"><b>المراحل</b><span>${D.STAGES.length} خصماً، كل مرحلة تفتح التي بعدها</span></span></button>
          <button class="tile wide" data-go="puzzles" style="background-image:url(img/wood.jpg);background-position:center 55%"><span class="ic">${ic('b', 'b')}</span><span class="tag">${puzDone()} / ${D.PUZZLES.length}</span><span class="t"><b>تحديات كش مات</b><span>ألغاز قصيرة تقوّي مستواك</span></span></button>
        </div></div>
      <div class="sec"><div class="sec-t"><h3>إنجازك</h3><a data-go="stats">التفاصيل</a></div>
        <div class="stats">
          <div class="card st"><b>${S.stats.games}</b><span>مباراة</span></div>
          <div class="card st"><b style="color:var(--green)">${S.stats.w}</b><span>فوز</span></div>
          <div class="card st"><b style="color:var(--gold)">${starsTotal()}</b><span>نجمة</span></div>
          <div class="card st"><b style="color:var(--teal)">${puzDone()}</b><span>تحدٍ</span></div>
        </div>
        <div class="card tip">${ic('n', 'b')}<div><b>نصيحة اليوم</b>${tip}</div></div>
      </div>`;
    }
  };

  SCREENS.stages = {
    tab: 'stages',
    html() {
      let h = `<div class="hdr"><h1>المراحل</h1><span class="pill" style="background:rgba(232,194,122,.12);color:var(--gold);border-color:rgba(232,194,122,.3)">${starsTotal()} نجمة</span></div>
      <div class="sumbar"><div class="card">${ic('k', 'w')}<div><b>${stagesDone()} / ${D.STAGES.length}</b><span>مرحلة مكتملة</span></div></div><div class="card">${STAR(true).replace('<svg', '<svg style="width:28px;height:28px"')}<div><b>${starsTotal()}</b><span>من ${D.STAGES.length * 3} نجمة</span></div></div></div>`;
      const ns = nextStage();
      D.TIERS.forEach((t, ti) => {
        h += `<div class="tier" style="background-image:url(${t.img});background-position:center ${ti === 1 ? '85%' : '50%'}"><div class="t"><small>المستوى ${ti + 1}</small><b>${t.n}</b><span>${t.d}</span></div></div><div class="path">`;
        D.STAGES.filter(s => s.id >= t.from && s.id < t.from + 3).forEach(s => {
          const st = S.stages[s.id], lock = !unlocked(s.id), cls = lock ? 'lock' : (st && st.stars ? 'done' : (s.id === ns.id ? 'cur' : ''));
          let stars = ''; for (let i = 0; i < 3; i++) stars += STAR(st && st.stars > i);
          h += `<button class="node ${cls}" data-a="stage" data-id="${s.id}"><span class="o">${ic(s.icon, s.id > 6 ? 'w' : 'b')}<span class="num">${s.id}</span></span><span><b>${s.name}</b><span>${D.LEVELS[s.lvl - 1].n} · ${s.color > 0 ? 'بالأبيض' : 'بالأسود'}</span><span class="mstars">${stars}</span></span></button>`;
        });
        h += '</div>';
      });
      return h;
    }
  };

  SCREENS.puzzles = {
    tab: 'puzzles',
    html() {
      let h = `<div class="hdr"><h1>تحديات كش مات</h1><span class="pill">${puzDone()} / ${D.PUZZLES.length}</span></div>
      <p class="muted small" style="padding:0 18px 12px">أنت تلعب بالأبيض. ابحث عن الكش مات في عدد النقلات المطلوب.</p><div class="plist">`;
      D.PUZZLES.forEach(p => {
        h += `<button class="card pz" data-a="puzzle" data-id="${p.id}">${S.puzzles[p.id] ? '<span class="ok">' + svgI('check', 3) + '</span>' : ''}<div class="mini-w">${miniBoard(p.fen)}</div><b>${p.name}</b><span>كش مات في ${p.n === 1 ? 'نقلة' : 'نقلتين'}</span></button>`;
      });
      return h + '</div>';
    }
  };

  SCREENS.stats = {
    tab: 'stats',
    html() {
      const st = S.stats, tot = st.w + st.l + st.d, C = 2 * Math.PI * 42;
      const seg = (v, off, col) => tot ? `<circle cx="50" cy="50" r="42" fill="none" stroke="${col}" stroke-width="12" stroke-dasharray="${v / tot * C} ${C}" stroke-dashoffset="${-off / tot * C}"/>` : '';
      const rate = tot ? Math.round(st.w / tot * 100) : 0;
      let h = `<div class="hdr"><h1>إحصائياتي</h1></div>
      <div class="card prof"><div class="donut"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="12"/>${seg(st.w, 0, '#5fdc8f')}${seg(st.d, st.w, '#b8c4bf')}${seg(st.l, st.w + st.d, '#ff6b5e')}</svg><div class="c"><div><b>${rate}%</b><span>نسبة الفوز</span></div></div></div>
      <div class="leg"><div><i style="background:#5fdc8f"></i>فوز <b style="margin-right:auto">${st.w}</b></div><div><i style="background:#b8c4bf"></i>تعادل <b>${st.d}</b></div><div><i style="background:#ff6b5e"></i>خسارة <b>${st.l}</b></div><div class="muted small">${st.games} مباراة · ${puzDone()} تحدٍ محلول</div></div></div>
      <div class="sec-t" style="padding:0 18px"><h3>الإنجازات</h3><span class="muted small">${Object.keys(S.ach).length} / ${D.ACH.length}</span></div><div class="ach">`;
      D.ACH.forEach(a => { h += `<div class="card ac ${S.ach[a.id] ? 'on' : ''}"><div class="o">${ic(a.ic, S.ach[a.id] ? 'b' : 'w')}</div><b>${a.n}</b></div>`; });
      h += `</div><div class="sec-t" style="padding:0 18px"><h3>آخر المباريات</h3></div>`;
      if (!st.recent.length) h += `<p class="muted" style="padding:0 18px">لا توجد مباريات بعد. ابدأ أول مباراة!</p>`;
      st.recent.slice(0, 8).forEach(r => {
        const c = r.res === 1 ? 'w' : r.res === -1 ? 'l' : 'd', t = r.res === 1 ? 'فوز' : r.res === -1 ? 'خسارة' : 'تعادل';
        h += `<div class="card rec"><span class="r ${c}">${t}</span><div class="t"><b>${esc(r.label)}</b><span>${esc(r.why)} · ${r.n} نقلة</span></div><span class="muted small">${r.date}</span></div>`;
      });
      return h;
    }
  };

  SCREENS.settings = {
    tab: 'settings',
    html() {
      const th = [['walnut', 'خشب الجوز'], ['marble', 'رخام'], ['emerald', 'زمرد'], ['night', 'ليلي']];
      const fins = [['classic', 'عاج وأبنوس'], ['royal', 'ذهب وفضة']];
      const tg = (k, n, d) => `<div class="it" data-tg="${k}"><div class="t"><b>${n}</b><span>${d}</span></div><span class="tg ${S.set[k] ? 'on' : ''}"></span></div>`;
      let h = `<div class="hdr"><h1>الإعدادات</h1></div>
      <div class="sec-t" style="padding:0 18px;margin-top:6px"><h3>شكل الرقعة</h3></div><div class="themes">`;
      th.forEach(([k, n]) => { h += `<button class="theme ${S.set.board === k ? 'on' : ''}" data-th="${k}"><div class="mini th-${k}" style="grid-template-columns:repeat(4,1fr)">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map(i => `<i class="${((i >> 2) + i) % 2 ? 'd' : ''}"></i>`).join('')}</div><span>${n}</span></button>`; });
      h += `</div><div class="sec-t" style="padding:0 18px"><h3>شكل القطع</h3></div><div class="fins">`;
      fins.forEach(([k, n]) => { h += `<button class="card fin ${S.set.fin === k ? 'on' : ''}" data-fin="${k}">${['k', 'q', 'n'].map(t => `<i class="pc-ic" style="background-image:${PC.url(t, 'w', k)}"></i>`).join('')}${['k', 'q', 'n'].map(t => `<i class="pc-ic" style="background-image:${PC.url(t, 'b', k)}"></i>`).join('')}<span>${n}</span></button>`; });
      h += `</div><div class="sec-t" style="padding:0 18px"><h3>اللعب</h3></div><div class="card set">
        ${tg('sound', 'الأصوات', 'صوت النقلة والكش')}
        ${tg('vib', 'الاهتزاز', 'اهتزاز خفيف مع كل نقلة')}
        ${tg('legal', 'إظهار النقلات المتاحة', 'نقاط على المربعات المسموحة')}
        ${tg('coords', 'إحداثيات الرقعة', 'الحروف والأرقام على الأطراف')}
        ${tg('eval', 'شريط التقييم', 'يوضح من المتقدم ضد الكمبيوتر')}
      </div>
      <div class="sec-t" style="padding:0 18px"><h3>الملف الشخصي</h3></div><div class="card set"><div class="it"><div class="t"><b>اسمك في اللعبة</b><input class="field" id="nm" value="${esc(S.name)}" maxlength="18" style="margin-top:8px"></div></div>
      <div class="it" data-a="reset"><div class="t"><b style="color:var(--coral)">مسح التقدم</b><span>يرجع المراحل والإحصائيات للبداية</span></div></div></div>
      <div class="card set"><div class="it"><div class="t"><b>عن «رقعة»</b><span>نسخة تجريبية للعرض · تعمل بالكامل بدون إنترنت</span></div></div></div>`;
      return h;
    },
    init() {
      const n = $('#nm'); n.onchange = () => { S.name = n.value.trim() || 'اللاعب'; save(); toast('تم حفظ الاسم'); };
    }
  };

  // ---------- setup sheets ----------
  function aiSheet() {
    let lv = S.lastLevel || 3, col = 1;
    const draw = () => {
      const L = D.LEVELS[lv - 1];
      sheet(`<h2>ضد الذكاء الاصطناعي</h2><p class="muted small">اختر المستوى واللون، واللعبة تعمل بدون إنترنت.</p>
        <div class="lab">المستوى</div><div class="lvl">${D.LEVELS.map((l, i) => `<button class="${i + 1 === lv ? 'on' : ''}" data-lv="${i + 1}">${i + 1}<i style="background:hsl(${160 - i * 16},70%,55%)"></i></button>`).join('')}</div>
        <div class="card lvinfo">${ic(['p', 'p', 'n', 'n', 'b', 'b', 'r', 'r', 'q', 'k'][lv - 1], 'b')}<div style="flex:1"><b>${L.n}</b><div class="muted small">${L.d}</div><div class="meter">${D.LEVELS.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div></div></div>
        <div class="lab">تلعب بـ</div><div class="seg">
          <button data-col="1" class="${col === 1 ? 'on' : ''}">${ic('k', 'w')}الأبيض</button>
          <button data-col="0" class="${col === 0 ? 'on' : ''}"><span style="display:flex">${ic('k', 'w')}${ic('k', 'b')}</span>عشوائي</button>
          <button data-col="-1" class="${col === -1 ? 'on' : ''}">${ic('k', 'b')}الأسود</button></div>
        <div style="margin-top:20px"><button class="btn gold" data-go-ai>ابدأ المباراة</button></div>`);
      $$('[data-lv]').forEach(b => b.onclick = () => { lv = +b.dataset.lv; SND.tap(); draw(); });
      $$('[data-col]').forEach(b => b.onclick = () => { col = +b.dataset.col; SND.tap(); draw(); });
      $('[data-go-ai]').onclick = () => { S.lastLevel = lv; save(); const c = col || (Math.random() < .5 ? 1 : -1); newGame({ mode: 'ai', level: lv, color: c }); };
    };
    draw();
  }
  function twoSheet() {
    let tc = 0, vmode = 'face';
    const TC = [[0, 0, 'بدون وقت'], [3, 2, '3+2'], [5, 0, '5 د'], [10, 0, '10 د'], [15, 10, '15+10']];
    const draw = () => {
      const n1 = $('#p1') ? $('#p1').value : S.name, n2 = $('#p2') ? $('#p2').value : 'صديقي';
      sheet(`<h2>لاعبان بجوال واحد</h2><p class="muted small">ضع الجوال بينكما، وكل لاعب يلعب في دوره.</p>
        <div class="lab">أسماء اللاعبين</div><div class="row2"><div><label>${ic('k', 'w')} الأبيض</label><input class="field" id="p1" value="${esc(n1)}" maxlength="14"></div><div><label>${ic('k', 'b')} الأسود</label><input class="field" id="p2" value="${esc(n2)}" maxlength="14"></div></div>
        <div class="lab">الوقت لكل لاعب</div><div class="seg">${TC.map((t, i) => `<button data-tc="${i}" class="${tc === i ? 'on' : ''}">${t[2]}</button>`).join('')}</div>
        <div class="lab">طريقة العرض</div><div class="seg">
          <button data-vm="face" class="${vmode === 'face' ? 'on' : ''}">وجهاً لوجه<span class="small muted">قطع الأسود مقلوبة</span></button>
          <button data-vm="flip" class="${vmode === 'flip' ? 'on' : ''}">قلب الرقعة<span class="small muted">بعد كل نقلة</span></button>
          <button data-vm="fixed" class="${vmode === 'fixed' ? 'on' : ''}">ثابتة<span class="small muted">بدون قلب</span></button></div>
        <div style="margin-top:20px"><button class="btn gold" data-go-two>ابدأ المباراة</button></div>`);
      $$('[data-tc]').forEach(b => b.onclick = () => { tc = +b.dataset.tc; SND.tap(); draw(); });
      $$('[data-vm]').forEach(b => b.onclick = () => { vmode = b.dataset.vm; SND.tap(); draw(); });
      $('[data-go-two]').onclick = () => {
        const t = TC[tc];
        newGame({ mode: 'two', names: [$('#p1').value.trim() || 'اللاعب 1', $('#p2').value.trim() || 'اللاعب 2'], time: t[0] * 60000, inc: t[1] * 1000, vmode });
      };
    };
    draw();
  }
  function stageSheet(id) {
    const s = D.STAGES.find(x => x.id === id);
    if (!unlocked(id)) { toast('أنهِ المرحلة ' + (id - 1) + ' أولاً لتفتح هذه'); vib(30); return; }
    const st = S.stages[id] || {};
    let stars = ''; for (let i = 0; i < 3; i++) stars += STAR(st.stars > i);
    sheet(`<div style="text-align:center"><div class="res"><div class="crown" style="margin-top:4px">${ic(s.icon, 'b')}</div></div>
      <small style="color:var(--gold);font-weight:800">المرحلة ${s.id}</small><h2>${s.name}</h2><p class="muted">${s.d}</p>
      <div class="stars" style="margin-top:10px">${stars}</div></div>
      <div class="card set" style="margin:0 0 14px">
        <div class="it"><div class="t"><b>${D.LEVELS[s.lvl - 1].n}</b><span>مستوى الخصم ${s.lvl} من 10</span></div>${ic(s.icon, 'w')}</div>
        <div class="it"><div class="t"><b>${s.color > 0 ? 'تلعب بالأبيض' : 'تلعب بالأسود'}</b><span>${s.color > 0 ? 'أنت تبدأ' : 'الخصم يبدأ'}</span></div>${ic('k', s.color > 0 ? 'w' : 'b')}</div>
        <div class="it"><div class="t"><b>النجوم</b><span>⭐ فوز · ⭐⭐ بدون تراجع أو تلميح · ⭐⭐⭐ في ${s.limit} نقلة أو أقل</span></div></div>
      </div><button class="btn gold" data-go-st>${st.stars ? 'العب مرة أخرى' : 'ابدأ المرحلة'}</button>`);
    $('[data-go-st]').onclick = () => newGame({ mode: 'stage', stage: id, level: s.lvl, color: s.color });
  }

  // ======================================================
  // GAME
  let G = null, clockT = null;
  function newGame(o) {
    const g = { mode: o.mode, level: o.level || 3, my: o.color || 1, stage: o.stage || 0, puzzle: o.puzzle || 0, names: o.names, vmode: o.vmode || 'fixed',
      start: o.fen || E.START, moves: [], over: null, undoUsed: 0, hintUsed: 0, time: o.time || 0, inc: o.inc || 0, clock: [o.time || 0, o.time || 0], evalScore: 0, view: -1 };
    if (g.mode === 'two') g.my = 1;
    if (g.mode === 'puzzle') { const P = D.PUZZLES.find(p => p.id === g.puzzle); g.start = P.fen; g.my = 1; g.limit = P.n; }
    g.pos = E.fromFen(g.start);
    g.flipped = g.my < 0;
    G = g; S.saved = null; save();
    go('game');
  }
  function label(g) {
    if (g.mode === 'ai') return 'ضد الكمبيوتر · ' + D.LEVELS[g.level - 1].n;
    if (g.mode === 'stage') return 'المرحلة ' + g.stage + ' · ' + D.STAGES[g.stage - 1].name;
    if (g.mode === 'two') return g.names[0] + ' ضد ' + g.names[1];
    return 'تحدي · ' + D.PUZZLES.find(p => p.id === g.puzzle).name;
  }
  function persist() {
    if (!G || G.over || G.mode === 'puzzle' || !G.moves.length) return;
    S.saved = { mode: G.mode, level: G.level, my: G.my, stage: G.stage, names: G.names, vmode: G.vmode, start: G.start, moves: G.moves.map(m => m.m), fen: G.pos.fen(), label: label(G), n: Math.ceil(G.moves.length / 2), time: G.time, inc: G.inc, clock: G.clock, undoUsed: G.undoUsed, hintUsed: G.hintUsed };
    save();
  }
  function resume() {
    const s = S.saved; if (!s) return;
    const g = { mode: s.mode, level: s.level, my: s.my, stage: s.stage, names: s.names, vmode: s.vmode, start: s.start, moves: [], over: null, undoUsed: s.undoUsed || 0, hintUsed: s.hintUsed || 0, time: s.time || 0, inc: s.inc || 0, clock: s.clock || [0, 0], evalScore: 0, view: -1 };
    g.pos = E.fromFen(g.start);
    for (const m of s.moves) { const lg = g.pos.legal(); const san = g.pos.san(m, lg); const cap = capturedAt(g.pos, m); g.pos.make(m); g.moves.push({ m, san, cap }); }
    g.flipped = g.my < 0;
    G = g; go('game');
  }
  function capturedAt(pos, m) { return E.FLAG(m) === 2 ? -pos.turn : pos.b[E.TO(m)]; }
  const isAI = () => G.mode === 'ai' || G.mode === 'stage' || G.mode === 'puzzle';
  const aiTurn = () => isAI() && G.pos.turn !== G.my && !G.over;

  function plrHtml(side, top) {
    // side: 1 white, -1 black
    let name, sub, av;
    if (G.mode === 'two') { name = G.names[side > 0 ? 0 : 1]; sub = side > 0 ? 'الأبيض' : 'الأسود'; av = ic('k', side > 0 ? 'w' : 'b'); }
    else if (side === G.my) { name = S.name; sub = side > 0 ? 'الأبيض' : 'الأسود'; av = ic('k', side > 0 ? 'w' : 'b'); }
    else if (G.mode === 'stage') { const s = D.STAGES[G.stage - 1]; name = s.name; sub = D.LEVELS[G.level - 1].n; av = ic(s.icon, side > 0 ? 'w' : 'b'); }
    else if (G.mode === 'puzzle') { name = 'الخصم'; sub = 'تحدي'; av = ic('k', 'b'); }
    else { name = 'الكمبيوتر'; sub = 'مستوى ' + G.level + ' · ' + D.LEVELS[G.level - 1].n; av = ic(['p', 'p', 'n', 'n', 'b', 'b', 'r', 'r', 'q', 'k'][G.level - 1], side > 0 ? 'w' : 'b'); }
    const ai = isAI() && side !== G.my;
    return `<div class="plr ${top ? 'top' : 'bot'}" data-side="${side}"><span class="av">${av}</span><div class="nm"><b>${esc(name)} ${ai ? '<em>AI</em>' : ''}<span class="think"><i></i><i></i><i></i></span></b><div class="caps" data-caps="${side}"></div></div>${G.time ? `<span class="clock" data-clk="${side}">${fmtT(G.clock[side > 0 ? 0 : 1])}</span>` : ''}</div>`;
  }

  SCREENS.game = {
    html() {
      const g = G, topSide = g.flipped ? 1 : -1;
      let sq = '';
      for (let i = 0; i < 64; i++) sq += '<div class="sq"></div>';
      const acts = g.mode === 'two'
        ? `<button data-act="undo">${svgI('undo')}تراجع</button><button data-act="flip">${svgI('flip')}قلب</button><button data-act="draw">${svgI('hand')}تعادل</button><button data-act="resign">${svgI('flag')}استسلام</button>`
        : g.mode === 'puzzle'
          ? `<button data-act="retry">${svgI('redo')}إعادة</button><button data-act="hint">${svgI('bulb')}تلميح</button><button data-act="flip">${svgI('flip')}قلب</button>`
          : `<button data-act="undo">${svgI('undo')}تراجع</button><button data-act="hint">${svgI('bulb')}تلميح</button><button data-act="flip">${svgI('flip')}قلب</button><button data-act="more">${svgI('more')}المزيد</button>`;
      const P = g.mode === 'puzzle' ? D.PUZZLES.find(p => p.id === g.puzzle) : null;
      return `<div class="game ${g.vmode === 'face' ? 'face' : ''}">
        <div class="gtop"><button class="ib" data-a="back">${svgI('back')}</button><div class="ti"><b>${esc(label(g))}</b><span id="gst">دورك</span></div><button class="ib" data-a="gset">${svgI('gear')}</button></div>
        ${P ? `<div class="banner" id="pzb">كش مات في ${P.n === 1 ? 'نقلة واحدة' : 'نقلتين'} · ${P.tip}</div>` : ''}
        <div id="ptop">${plrHtml(topSide, true)}</div>
        ${isAI() && g.mode !== 'puzzle' && S.set.eval ? '<div class="evalbar"><i id="evb" style="width:50%"></i></div>' : ''}
        <div class="bwrap"><div class="board th-${S.set.board}" id="board"><div class="sqs">${sq}</div><div class="pcs" id="pcs"></div><svg class="arrow" id="arw" viewBox="0 0 8 8"></svg></div></div>
        <div id="pbot">${plrHtml(-topSide, false)}</div>
        <div class="moves" id="mvs"></div>
        <div class="acts">${acts}</div></div>`;
    },
    init() {
      buildBoard(); renderAll(); bindBoard();
      $$('[data-act]').forEach(b => b.onclick = () => act(b.dataset.act));
      if (G.time) startClock();
      if (aiTurn()) setTimeout(aiMove, 500);
    }
  };

  // ----- board rendering -----
  let pieceEls = {};
  const sqXY = s => { const f = s & 7, r = s >> 3; return G.flipped ? [7 - f, r] : [f, 7 - r]; };
  const rot = el => G.vmode === 'face' && el.classList.contains('b') ? ' rotate(180deg)' : '';
  const place = (el, s) => { const [x, y] = sqXY(s); el.style.transform = `translate(${x * 100}%,${y * 100}%)` + rot(el); };
  function buildBoard() {
    const sqs = $$('#board .sq');
    sqs.forEach((el, i) => {
      const x = i & 7, y = i >> 3;
      const f = G.flipped ? 7 - x : x, r = G.flipped ? y : 7 - y, s = r * 8 + f;
      el.dataset.s = s; el.className = 'sq' + ((r + f) % 2 === 0 ? ' d' : '');
      let co = '';
      if (S.set.coords) { if (y === 7) co += `<span class="co f">${'abcdefgh'[f]}</span>`; if (x === 0) co += `<span class="co r">${r + 1}</span>`; }
      el.innerHTML = co;
    });
  }
  function posShown() {
    if (G.view < 0) return G.pos;
    const p = E.fromFen(G.start); for (let i = 0; i <= G.view; i++) p.make(G.moves[i].m); return p;
  }
  function renderPieces(pos) {
    const box = $('#pcs'); box.innerHTML = ''; pieceEls = {};
    for (let s = 0; s < 64; s++) {
      const v = pos.b[s]; if (!v) continue;
      const el = document.createElement('div'); el.className = 'pc ' + (v > 0 ? 'w' : 'b');
      el.style.backgroundImage = pcUrl('pnbrqk'[Math.abs(v) - 1], v > 0 ? 'w' : 'b');
      el.style.transition = 'none'; place(el, s); box.appendChild(el); pieceEls[s] = el;
    }
    requestAnimationFrame(() => Object.values(pieceEls).forEach(e => e.style.transition = ''));
  }
  function marks() {
    const pos = posShown();
    $$('#board .sq').forEach(el => { el.classList.remove('last', 'sel', 'chk', 'hint-f', 'hint-t'); $$('.dot,.ring', el).forEach(d => d.remove()); });
    const idx = G.view < 0 ? G.moves.length - 1 : G.view;
    if (idx >= 0) { const m = G.moves[idx].m; sqEl(E.FROM(m)).classList.add('last'); sqEl(E.TO(m)).classList.add('last'); }
    if (pos.inCheck()) sqEl(pos.k[pos.turn > 0 ? 0 : 1]).classList.add('chk');
    if (sel >= 0 && G.view < 0) {
      sqEl(sel).classList.add('sel');
      if (S.set.legal) targets.forEach(t => { const d = document.createElement('i'); d.className = G.pos.b[t] || (E.FLAG(targetsM[t]) === 2) ? 'ring' : 'dot'; sqEl(t).appendChild(d); });
    }
  }
  const sqEl = s => $('#board .sq[data-s="' + s + '"]');
  function renderAll() {
    renderPieces(posShown()); marks(); renderSide(); renderMoves(); clearArrow();
    const vb = $('#board .viewing'); if (vb) vb.remove();
    if (G.view >= 0) { const v = document.createElement('div'); v.className = 'viewing'; v.textContent = 'تشاهد النقلة ' + (G.view + 1) + ' · اضغط على الرقعة للرجوع'; $('#board').appendChild(v); }
  }
  function renderSide() {
    const pos = G.pos;
    $$('.plr').forEach(p => { const s = +p.dataset.side; p.classList.toggle('turn', !G.over && pos.turn === s); });
    // captured pieces & material
    const cnt = { 1: [0, 0, 0, 0, 0, 0, 0], '-1': [0, 0, 0, 0, 0, 0, 0] };
    for (let s = 0; s < 64; s++) { const v = pos.b[s]; if (v) cnt[v > 0 ? 1 : -1][Math.abs(v)]++; }
    const st0 = E.fromFen(G.start), init = { 1: [0, 0, 0, 0, 0, 0, 0], '-1': [0, 0, 0, 0, 0, 0, 0] }, val = [0, 1, 3, 3, 5, 9, 0];
    for (let s = 0; s < 64; s++) { const v = st0.b[s]; if (v) init[v > 0 ? 1 : -1][Math.abs(v)]++; }
    let mat = { 1: 0, '-1': 0 };
    [1, -1].forEach(c => { for (let t = 1; t <= 5; t++) mat[c] += cnt[c][t] * val[t]; });
    [1, -1].forEach(side => {
      const el = $('[data-caps="' + side + '"]'); if (!el) return;
      const opp = -side; let h = '';
      for (const t of [5, 4, 3, 2, 1]) { const n = Math.max(0, init[opp][t] - cnt[opp][t]); for (let i = 0; i < n; i++) h += `<i style="background-image:${pcUrl('pnbrqk'[t - 1], opp > 0 ? 'w' : 'b')}"></i>`; }
      let adv = mat[side] - mat[opp];
      if (G.mode === 'puzzle') adv = 0;
      el.innerHTML = (adv > 0 ? `<em>+${adv}</em>` : '') + h;
    });
    const st = $('#gst');
    if (st) {
      if (G.over) st.textContent = G.over.title;
      else if (G.mode === 'two') st.textContent = 'دور ' + G.names[pos.turn > 0 ? 0 : 1] + (pos.inCheck() ? ' · كش!' : '');
      else st.textContent = (pos.turn === G.my ? 'دورك' : 'الخصم يفكّر…') + (pos.inCheck() ? ' · كش!' : '');
    }
    const ev = $('#evb'); if (ev) { const sc = Math.max(-800, Math.min(800, G.evalScore)); ev.style.width = (50 + sc / 16) + '%'; }
    $$('[data-act="undo"]').forEach(b => b.disabled = !G.moves.length);
  }
  const FIG = { N: 'n', B: 'b', R: 'r', Q: 'q', K: 'k' };
  function renderMoves() {
    const box = $('#mvs'); if (!box) return;
    let h = '';
    G.moves.forEach((mv, i) => {
      const white = (E.fromFen(G.start).turn > 0) === (i % 2 === 0);
      let s = mv.san, fig = '';
      if (FIG[s[0]]) { fig = `<i class="fg" style="background-image:${pcUrl(FIG[s[0]], white ? 'w' : 'b')}"></i>`; s = s.slice(1); }
      const no = white ? `<small>${Math.floor(i / 2) + 1}.</small>` : '';
      h += `<button class="mv ${(G.view < 0 ? G.moves.length - 1 : G.view) === i ? 'cur' : ''}" data-i="${i}">${no}${fig}${esc(s)}</button>`;
    });
    box.innerHTML = h || '<span class="muted small" style="padding:6px">النقلات ستظهر هنا</span>';
    const c = box.querySelector('.cur'); if (c && c.scrollIntoView) c.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    $$('.mv', box).forEach(b => b.onclick = () => { const i = +b.dataset.i; G.view = i === G.moves.length - 1 ? -1 : i; sel = -1; renderAll(); });
  }

  // ----- input -----
  let sel = -1, targets = [], targetsM = {}, drag = null;
  function select(s) {
    sel = s; targets = []; targetsM = {};
    if (s >= 0) for (const m of G.pos.legal()) if (E.FROM(m) === s) { const t = E.TO(m); if (!targetsM[t]) targets.push(t); targetsM[t] = m; }
    marks();
  }
  function canMove() { return !G.over && G.view < 0 && !aiTurn() && !G.busy; }
  function own(s) { const v = G.pos.b[s]; return v && (v > 0 ? 1 : -1) === G.pos.turn; }
  function sqFromPoint(x, y) {
    const r = $('#board').getBoundingClientRect();
    const cx = Math.floor((x - r.left) / r.width * 8), cy = Math.floor((y - r.top) / r.height * 8);
    if (cx < 0 || cx > 7 || cy < 0 || cy > 7) return -1;
    const f = G.flipped ? 7 - cx : cx, rk = G.flipped ? cy : 7 - cy; return rk * 8 + f;
  }
  function bindBoard() {
    const bd = $('#board');
    bd.addEventListener('pointerdown', e => {
      ac();
      if (G.view >= 0) { G.view = -1; renderAll(); return; }
      if (!canMove()) return;
      const s = sqFromPoint(e.clientX, e.clientY); if (s < 0) return;
      if (sel >= 0 && targets.includes(s)) { tryMove(sel, s, true); return; }
      if (own(s)) {
        select(s); SND.tap();
        const el = pieceEls[s]; if (el) { drag = { s, el, x: e.clientX, y: e.clientY, moved: false }; try { bd.setPointerCapture(e.pointerId); } catch (er) { } }
      } else { select(-1); }
    });
    bd.addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.moved = true; drag.el.classList.add('drag');
      const r = bd.getBoundingClientRect(), w = r.width / 8;
      drag.el.style.transform = `translate(${e.clientX - r.left - w / 2}px,${e.clientY - r.top - w * 0.7}px)` + rot(drag.el);
    });
    const up = e => {
      if (!drag) return; const d = drag; drag = null; d.el.classList.remove('drag');
      if (!d.moved) return;
      const s = sqFromPoint(e.clientX, e.clientY);
      if (s >= 0 && targets.includes(s)) { d.el.style.transition = 'none'; place(d.el, s); requestAnimationFrame(() => d.el.style.transition = ''); tryMove(d.s, s, false); }
      else { place(d.el, d.s); }
    };
    bd.addEventListener('pointerup', up); bd.addEventListener('pointercancel', up);
  }
  function tryMove(from, to, anim) {
    const m = targetsM[to];
    if (E.PROMO(m)) {
      const c = G.pos.turn > 0 ? 'w' : 'b';
      sheet(`<h2 style="text-align:center">ترقية البيدق</h2><p class="muted small" style="text-align:center">اختر القطعة الجديدة</p><div class="promo">${[5, 4, 3, 2].map(p => `<button data-pr="${p}" style="background-image:${pcUrl('pnbrqk'[p - 1], c)}"></button>`).join('')}</div>`, { lock: true });
      $$('[data-pr]').forEach(b => b.onclick = () => { closeModal(); const mm = G.pos.findMove(from, to, +b.dataset.pr); doMove(mm, true); });
      if (!anim && pieceEls[from]) place(pieceEls[from], from);
      return;
    }
    doMove(m, anim);
  }

  // ----- applying moves -----
  function doMove(m, anim) {
    const pos = G.pos, from = E.FROM(m), to = E.TO(m), fl = E.FLAG(m), pr = E.PROMO(m);
    const lg = pos.legal(); const san = pos.san(m, lg); const cap = capturedAt(pos, m);
    const capSq = fl === 2 ? to - 8 * pos.turn : to;
    pos.make(m);
    G.moves.push({ m, san, cap });
    if (G.time && G.moves.length > 1) G.clock[pos.turn > 0 ? 1 : 0] += G.inc;
    sel = -1; targets = []; targetsM = {};
    // animate pieces
    const el = pieceEls[from];
    if (cap && pieceEls[capSq] && pieceEls[capSq] !== el) { const c = pieceEls[capSq]; c.classList.add('out'); setTimeout(() => c.remove(), 360); burst(capSq); }
    if (el) { delete pieceEls[from]; pieceEls[to] = el; place(el, to); if (pr) el.style.backgroundImage = pcUrl('pnbrqk'[pr - 1], pos.turn > 0 ? 'b' : 'w'); }
    if (fl === 3) { const rf = to === 6 ? 7 : to === 2 ? 0 : to === 62 ? 63 : 56, rt = to === 6 ? 5 : to === 2 ? 3 : to === 62 ? 61 : 59; const r = pieceEls[rf]; if (r) { delete pieceEls[rf]; pieceEls[rt] = r; place(r, rt); } }
    const chk = pos.inCheck();
    if (chk) { SND.check(); vib([20, 40, 20]); } else if (cap) { SND.cap(); vib(25); } else { SND.move(); vib(12); }
    clearArrow(); marks(); renderSide(); renderMoves();
    checkEnd();
    if (G.mode === 'puzzle' && !G.over) puzzleCheck();
    if (!G.over && G.mode === 'two' && G.vmode === 'flip') setTimeout(() => { G.flipped = pos.turn < 0; swapBars(); buildBoard(); renderAll(); }, 350);
    if (!G.over) { persist(); if (aiTurn()) setTimeout(aiMove, 380); }
  }
  function swapBars() {
    const topSide = G.flipped ? 1 : -1;
    $('#ptop').innerHTML = plrHtml(topSide, true); $('#pbot').innerHTML = plrHtml(-topSide, false);
  }
  function burst(s) {
    const b = document.createElement('div'); b.className = 'burst'; const [x, y] = sqXY(s);
    b.style.left = x * 12.5 + '%'; b.style.top = y * 12.5 + '%';
    for (let i = 0; i < 12; i++) { const p = document.createElement('i'); const a = i / 12 * Math.PI * 2, d = 26 + Math.random() * 18; p.style.setProperty('--x', Math.cos(a) * d + 'px'); p.style.setProperty('--y', Math.sin(a) * d + 'px'); p.style.background = i % 2 ? 'var(--gold)' : 'var(--teal)'; b.appendChild(p); }
    $('#board').appendChild(b); setTimeout(() => b.remove(), 700);
  }
  function aiMove() {
    if (!G || !aiTurn() || cur.name !== 'game') return;
    const g = G; g.busy = true;
    const me = $('.plr[data-side="' + g.pos.turn + '"]'); if (me) me.classList.add('thinking');
    const opts = g.mode === 'puzzle' ? { depth: 4, time: 1500 } : D.LEVELS[g.level - 1].o;
    const t0 = Date.now();
    think(g.pos, opts, r => {
      const wait = Math.max(0, 450 - (Date.now() - t0));
      setTimeout(() => {
        if (G !== g || cur.name !== 'game' || g.over) { g.busy = false; return; }
        g.busy = false; if (me) me.classList.remove('thinking');
        if (!r.move) return;
        if (r.depth) g.evalScore = (g.pos.turn > 0 ? r.score : -r.score);
        doMove(r.move, true);
      }, wait);
    });
  }
  function clearArrow() { const a = $('#arw'); if (a) a.innerHTML = ''; }
  function showArrow(m) {
    const [x1, y1] = sqXY(E.FROM(m)), [x2, y2] = sqXY(E.TO(m));
    const ax = x1 + .5, ay = y1 + .5, bx = x2 + .5, by = y2 + .5, L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L;
    const ex = bx - ux * .32, ey = by - uy * .32;
    $('#arw').innerHTML = `<defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0 0L10 5L0 10z" fill="#3fd0c3"/></marker></defs><line x1="${ax}" y1="${ay}" x2="${ex}" y2="${ey}" stroke="#3fd0c3" stroke-width=".2" stroke-linecap="round" marker-end="url(#ah)" opacity=".9"><animate attributeName="opacity" values=".3;.95;.3" dur="1.4s" repeatCount="indefinite"/></line>`;
  }

  // ----- actions -----
  function act(a) {
    ac();
    if (a === 'flip') { G.flipped = !G.flipped; swapBars(); buildBoard(); renderAll(); SND.tap(); return; }
    if (a === 'retry') { newGame({ mode: 'puzzle', puzzle: G.puzzle }); return; }
    if (G.over && a !== 'undo') { showResult(); return; }
    if (a === 'undo') {
      if (G.busy) return;
      if (G.over && G.mode !== 'two') { toast('انتهت المباراة'); return; }
      let n = isAI() ? (G.pos.turn === G.my ? 2 : 1) : 1;
      n = Math.min(n, G.moves.length); if (!n) return;
      if (isAI() && G.moves.length - n < 0) return;
      G.over = null; G.undoUsed++;
      const keep = G.moves.slice(0, G.moves.length - n); G.moves = []; G.pos = E.fromFen(G.start);
      keep.forEach(mv => { G.pos.make(mv.m); G.moves.push(mv); });
      if (isAI() && aiTurn()) { /* e.g. black to move at start: let AI play again */ setTimeout(aiMove, 400); }
      G.view = -1; sel = -1; renderAll(); SND.tap(); toast('تم التراجع'); persist(); if (G.time && !clockT) startClock(); return;
    }
    if (a === 'hint') {
      if (aiTurn() || G.busy) return;
      G.hintUsed++; G.busy = true; const b = $('[data-act="hint"]'); b.classList.add('hl');
      think(G.pos, { depth: 5, time: 1400 }, r => {
        G.busy = false; b.classList.remove('hl'); if (!r.move) return;
        showArrow(r.move); sqEl(E.FROM(r.move)).classList.add('hint-f'); sqEl(E.TO(r.move)).classList.add('hint-t');
        const nm = ['', 'البيدق', 'الحصان', 'الفيل', 'الطابية', 'الوزير', 'الملك'][Math.abs(G.pos.b[E.FROM(r.move)])];
        toast('اقتراح: حرّك ' + nm + ' إلى ' + E.sqName(E.TO(r.move))); SND.check();
      });
      return;
    }
    if (a === 'more') {
      sheet(`<h2>خيارات المباراة</h2><div class="card set" style="margin:10px 0">
        <div class="it" data-x="draw"><div class="t"><b>اعرض التعادل</b><span>الكمبيوتر يقبل لو كان متأخراً</span></div>${svgI('hand')}</div>
        <div class="it" data-x="resign"><div class="t"><b style="color:var(--coral)">استسلام</b><span>تنتهي المباراة كخسارة</span></div>${svgI('flag')}</div>
        <div class="it" data-x="new"><div class="t"><b>مباراة جديدة</b><span>بنفس الإعدادات</span></div>${svgI('redo')}</div></div>`);
      $$('[data-x]').forEach(b => b.onclick = () => { closeModal(); setTimeout(() => act(b.dataset.x), 250); });
      return;
    }
    if (a === 'new') { restart(); return; }
    if (a === 'draw') {
      if (G.mode === 'two') { confirmBox('عرض تعادل', 'هل يوافق ' + G.names[G.pos.turn > 0 ? 1 : 0] + ' على التعادل؟', 'موافق', () => endGame(0, 'تعادل بالاتفاق')); return; }
      const adv = G.evalScore * G.my; // >0 means player is better
      if (adv > -60 && G.moves.length > 20) endGame(0, 'قبل الكمبيوتر التعادل');
      else toast(G.moves.length <= 20 ? 'الكمبيوتر يرفض التعادل مبكراً' : 'الكمبيوتر رفض التعادل، يرى أنه متقدم');
      return;
    }
    if (a === 'resign') {
      confirmBox('استسلام', 'متأكد أنك تريد الاستسلام؟', 'استسلام', () => {
        if (G.mode === 'two') endGame(-G.pos.turn, 'استسلم ' + G.names[G.pos.turn > 0 ? 0 : 1]); else endGame(-G.my, 'استسلام');
      });
    }
  }
  function confirmBox(t, d, ok, fn) {
    sheet(`<h2>${t}</h2><p class="muted" style="margin-bottom:18px">${d}</p><div class="row2"><button class="btn ghost" data-no>إلغاء</button><button class="btn gold" data-ok>${ok}</button></div>`, { center: true });
    $('[data-no]').onclick = () => closeModal(); $('[data-ok]').onclick = () => { closeModal(); setTimeout(fn, 200); };
  }
  function restart() {
    if (G.mode === 'two') newGame({ mode: 'two', names: G.names, time: G.time, inc: G.inc, vmode: G.vmode });
    else if (G.mode === 'stage') newGame({ mode: 'stage', stage: G.stage, level: G.level, color: G.my });
    else if (G.mode === 'puzzle') newGame({ mode: 'puzzle', puzzle: G.puzzle });
    else newGame({ mode: 'ai', level: G.level, color: G.my });
  }

  // ----- clocks -----
  let lastTick = 0;
  function startClock() { stopClock(); lastTick = Date.now(); clockT = setInterval(tick, 200); }
  function stopClock() { if (clockT) clearInterval(clockT); clockT = null; }
  function tick() {
    if (!G || G.over || !G.time || cur.name !== 'game') return;
    const now = Date.now(), dt = now - lastTick; lastTick = now;
    if (!G.moves.length) return; // clock starts after first move
    const i = G.pos.turn > 0 ? 0 : 1; G.clock[i] -= dt;
    [1, -1].forEach(s => { const el = $('[data-clk="' + s + '"]'); if (el) { const v = G.clock[s > 0 ? 0 : 1]; el.textContent = fmtT(v); el.classList.toggle('low', v < 20000 && G.pos.turn === s); } });
    if (G.clock[i] <= 0) { G.clock[i] = 0; endGame(G.pos.turn > 0 ? -1 : 1, 'انتهى وقت ' + (G.mode === 'two' ? G.names[i] : 'اللاعب')); }
  }

  // ----- end of game -----
  function checkEnd() {
    const p = G.pos, lg = p.legal();
    if (!lg.length) { if (p.inCheck()) endGame(-p.turn, 'كش مات'); else endGame(0, 'لا توجد نقلات (جمود)'); return; }
    if (p.half >= 100) { endGame(0, 'قاعدة الخمسين نقلة'); return; }
    if (p.insufficient()) { endGame(0, 'قطع غير كافية للكش مات'); return; }
    const key = p.fen(true); let reps = 0; const q = E.fromFen(G.start); if (q.fen(true) === key) reps++;
    for (const mv of G.moves) { q.make(mv.m); if (q.fen(true) === key) reps++; }
    if (reps >= 3) endGame(0, 'تكرار الوضع ثلاث مرات');
  }
  function endGame(winner, why) {
    if (G.over) return;
    stopClock();
    let res; // from player's view for AI modes
    if (G.mode === 'two') res = winner;
    else res = winner === 0 ? 0 : (winner === G.my ? 1 : -1);
    const title = G.mode === 'two' ? (winner === 0 ? 'تعادل' : 'فاز ' + G.names[winner > 0 ? 0 : 1]) : res > 0 ? 'فوز!' : res < 0 ? 'خسارة' : 'تعادل';
    G.over = { winner, res, why, title };
    S.saved = null;
    let stars = 0, newAch = [];
    if (G.mode !== 'puzzle') {
      S.stats.games++;
      if (G.mode === 'two') { if (res === 0) S.stats.d++; }
      else { if (res > 0) S.stats.w++; else if (res < 0) S.stats.l++; else S.stats.d++; }
      const d = new Date();
      S.stats.recent.unshift({ label: label(G), res: G.mode === 'two' ? (res === 0 ? 0 : 1) : res, why: G.mode === 'two' && res !== 0 ? title + ' · ' + why : why, n: Math.ceil(G.moves.length / 2), date: d.getDate() + '/' + (d.getMonth() + 1) });
      S.stats.recent = S.stats.recent.slice(0, 20);
    }
    const fullMoves = Math.ceil(G.moves.length / 2);
    if (G.mode === 'stage' && res > 0) {
      const st = D.STAGES[G.stage - 1]; stars = 1;
      if (!G.undoUsed && !G.hintUsed) stars = 2;
      if (stars === 2 && fullMoves <= st.limit) stars = 3;
      const prev = S.stages[G.stage] || {}; S.stages[G.stage] = { stars: Math.max(prev.stars || 0, stars) };
    }
    if (G.mode === 'puzzle' && res > 0) S.puzzles[G.puzzle] = 1;
    // achievements
    const give = id => { if (!S.ach[id]) { S.ach[id] = 1; newAch.push(D.ACH.find(a => a.id === id)); } };
    if (G.mode !== 'two' && G.mode !== 'puzzle' && res > 0) {
      give('first');
      if (why === 'كش مات' && fullMoves < 25) give('fast');
      if (G.level >= 7) give('strong');
      if (!G.undoUsed && !G.hintUsed) give('clean');
    }
    if (stagesDone() >= 3) give('stages3');
    if (starsTotal() >= 10) give('stars10');
    if (puzDone() >= 5) give('puz5');
    if (S.stats.games >= 10) give('games10');
    G.newAch = newAch; G.stars = stars;
    save();
    renderSide(); marks();
    if (res > 0 || G.mode === 'two' && winner !== 0) { SND.win(); confetti(); } else if (res < 0) SND.lose(); else if (S.set.sound) ting(988);
    setTimeout(showResult, 900);
  }
  function showResult() {
    const o = G.over; if (!o) return;
    const win = G.mode === 'two' ? o.winner !== 0 : o.res > 0;
    const crownPiece = G.mode === 'two' ? (o.winner > 0 ? ['k', 'w'] : o.winner < 0 ? ['k', 'b'] : ['p', 'w']) : o.res > 0 ? ['k', G.my > 0 ? 'w' : 'b'] : o.res < 0 ? ['k', G.my > 0 ? 'b' : 'w'] : ['p', 'w'];
    let starsH = '';
    if (G.mode === 'stage') { starsH = '<div class="stars">'; for (let i = 0; i < 3; i++) starsH += STAR(G.stars > i); starsH += '</div>'; }
    const ach = (G.newAch || []).map(a => `<div class="card" style="display:flex;align-items:center;gap:10px;padding:10px;margin-bottom:10px;text-align:right">${ic(a.ic, 'w')}<div><b style="color:var(--gold);font-size:13px">إنجاز جديد</b><div>${a.n}</div></div></div>`).join('');
    let btns = '';
    if (G.mode === 'stage' && o.res > 0 && G.stage < D.STAGES.length) btns += `<button class="btn gold" data-r="next">المرحلة التالية</button>`;
    if (G.mode === 'puzzle' && o.res > 0 && G.puzzle < D.PUZZLES.length) btns += `<button class="btn gold" data-r="pnext">التحدي التالي</button>`;
    btns += `<button class="btn ${btns ? 'ghost' : 'gold'}" data-r="again">${G.mode === 'puzzle' ? 'أعد المحاولة' : 'مباراة جديدة'}</button>`;
    btns += `<div class="row2"><button class="btn ghost sm" data-r="review">راجع النقلات</button><button class="btn ghost sm" data-r="home">الرئيسية</button></div>`;
    sheet(`<div class="res" style="padding-top:40px"><div class="crown">${ic(crownPiece[0], crownPiece[1])}</div>
      <div class="big ${win ? 'win' : ''}">${o.title}</div><div class="why">${o.why}</div>${starsH}
      <div class="kv"><div><b>${Math.ceil(G.moves.length / 2)}</b>نقلة</div>${G.mode !== 'two' && G.mode !== 'puzzle' ? `<div><b>${G.undoUsed}</b>تراجع</div><div><b>${G.hintUsed}</b>تلميح</div>` : ''}</div>
      ${ach}<div class="bt">${btns}</div></div>`, { center: true });
    if (G.mode === 'stage') $$('.stars svg.on').forEach((s, i) => setTimeout(() => SND.star(i), 250 * i + 200));
    $$('[data-r]').forEach(b => b.onclick = () => {
      const r = b.dataset.r; closeModal();
      if (r === 'next') { const n = D.STAGES[G.stage]; setTimeout(() => newGame({ mode: 'stage', stage: n.id, level: n.lvl, color: n.color }), 200); }
      else if (r === 'pnext') setTimeout(() => newGame({ mode: 'puzzle', puzzle: G.puzzle + 1 }), 200);
      else if (r === 'again') setTimeout(restart, 200);
      else if (r === 'home') { stack.length = 0; go('home', null, true); }
    });
  }
  function puzzleCheck() {
    // player moves counted; if player used all moves without mate -> fail
    const playerMoves = Math.ceil(G.moves.length / 2);
    if (G.pos.turn !== G.my && playerMoves >= G.limit) {
      const b = $('#pzb'); if (b) { b.classList.add('bad'); b.textContent = 'ليست هذه النقلة. اضغط «إعادة» وحاول مرة أخرى.'; }
      G.over = { winner: -G.my, res: -1, why: 'لم يتحقق الكش مات', title: 'حاول مرة أخرى' };
      SND.lose(); vib([30, 50, 30]); renderSide();
      setTimeout(showResult, 900);
    }
  }

  // ----- confetti -----
  function confetti() {
    const cv = $('#fx'), x = cv.getContext && cv.getContext('2d'); if (!x) return; const W = cv.width = cv.offsetWidth * 2, H = cv.height = cv.offsetHeight * 2;
    const cols = ['#ffd67a', '#3fd0c3', '#fff3d6', '#ff8a6b', '#9be7a9'];
    const ps = Array.from({ length: 140 }, () => ({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .45, vx: (Math.random() - .5) * 26, vy: -Math.random() * 30 - 12, r: Math.random() * 10 + 6, c: cols[Math.floor(Math.random() * cols.length)], a: Math.random() * 6, va: (Math.random() - .5) * .4 }));
    let f = 0;
    (function step() {
      x.clearRect(0, 0, W, H); f++;
      ps.forEach(p => { p.vy += .9; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); });
      if (f < 150) requestAnimationFrame(step); else x.clearRect(0, 0, W, H);
    })();
  }

  // ---------- global clicks ----------
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-go],[data-a],[data-tg],[data-th],[data-fin]'); if (!t) return;
    ac();
    if (t.dataset.go) { SND.tap(); stack.length = 0; go(t.dataset.go, null, true); return; }
    if (t.dataset.tg) { S.set[t.dataset.tg] = !S.set[t.dataset.tg]; save(); t.querySelector('.tg').classList.toggle('on', S.set[t.dataset.tg]); SND.tap(); return; }
    if (t.dataset.th) { S.set.board = t.dataset.th; save(); go('settings', null, true); SND.tap(); return; }
    if (t.dataset.fin) { S.set.fin = t.dataset.fin; save(); go('settings', null, true); SND.tap(); return; }
    const a = t.dataset.a;
    if (a === 'ai') aiSheet();
    else if (a === 'two') twoSheet();
    else if (a === 'stage') stageSheet(+t.dataset.id);
    else if (a === 'puzzle') newGame({ mode: 'puzzle', puzzle: +t.dataset.id });
    else if (a === 'resume') resume();
    else if (a === 'back') back();
    else if (a === 'gset') gameSettings();
    else if (a === 'reset') confirmBox('مسح التقدم', 'سيتم مسح المراحل والنجوم والإحصائيات. متأكد؟', 'مسح', () => { const keep = { name: S.name, set: S.set, onboard: true }; S = Object.assign(JSON.parse(JSON.stringify(DEF)), keep); save(); go('settings', null, true); toast('تم مسح التقدم'); });
  });
  function gameSettings() {
    const th = [['walnut', 'جوز'], ['marble', 'رخام'], ['emerald', 'زمرد'], ['night', 'ليلي']];
    sheet(`<h2>إعدادات سريعة</h2><div class="lab">الرقعة</div><div class="seg">${th.map(([k, n]) => `<button data-gth="${k}" class="${S.set.board === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="lab">القطع</div><div class="seg"><button data-gfin="classic" class="${S.set.fin === 'classic' ? 'on' : ''}">عاج وأبنوس</button><button data-gfin="royal" class="${S.set.fin === 'royal' ? 'on' : ''}">ذهب وفضة</button></div>
      <div class="card set" style="margin:16px 0 0"><div class="it" data-gtg="sound"><div class="t"><b>الأصوات</b></div><span class="tg ${S.set.sound ? 'on' : ''}"></span></div><div class="it" data-gtg="legal"><div class="t"><b>إظهار النقلات المتاحة</b></div><span class="tg ${S.set.legal ? 'on' : ''}"></span></div></div>`);
    $$('[data-gth]').forEach(b => b.onclick = () => { S.set.board = b.dataset.gth; save(); $('#board').className = 'board th-' + S.set.board; gameSettings(); });
    $$('[data-gfin]').forEach(b => b.onclick = () => { S.set.fin = b.dataset.gfin; save(); renderAll(); swapBars(); renderSide(); gameSettings(); });
    $$('[data-gtg]').forEach(b => b.onclick = () => { const k = b.dataset.gtg; S.set[k] = !S.set[k]; save(); b.querySelector('.tg').classList.toggle('on', S.set[k]); marks(); });
  }

  // ---------- onboarding & boot ----------
  function onboarding(done) {
    const sl = [
      ['img/king.jpg', 'شطرنج كامل بدون إنترنت', 'العب في أي مكان وأي وقت، حتى بدون شبكة. كل شيء يعمل من داخل جوالك.'],
      ['img/knight.jpg', 'ذكاء اصطناعي بـ10 مستويات', 'من المبتدئ إلى الأسطورة، و12 مرحلة تفتحها واحدة تلو الأخرى وتجمع نجومها.'],
      ['img/hand.jpg', 'العب مع صديقك على نفس الجوال', 'وضع وجهاً لوجه، مع ساعة شطرنج لكل لاعب، وتراجع وإعادة المباراة.']
    ];
    let i = 0;
    const el = document.createElement('div'); el.className = 'onb';
    el.innerHTML = sl.map((s, k) => `<div class="sl ${k ? '' : 'on'}" style="background-image:url(${s[0]});background-position:center ${k === 1 ? '85%' : '40%'}"></div>`).join('') + `<button class="skip">تخطي</button><div class="tx"><div class="dots">${sl.map((_, k) => `<i class="${k ? '' : 'on'}"></i>`).join('')}</div><h2></h2><p></p><button class="btn gold" id="onn">التالي</button></div>`;
    $('#app').appendChild(el);
    const show = () => { $$('.sl', el).forEach((s, k) => s.classList.toggle('on', k === i)); $$('.dots i', el).forEach((d, k) => d.classList.toggle('on', k === i)); $('h2', el).textContent = sl[i][1]; $('p', el).textContent = sl[i][2]; $('#onn').textContent = i === sl.length - 1 ? 'ابدأ اللعب' : 'التالي'; };
    const finish = () => { S.onboard = true; save(); el.style.transition = 'opacity .4s'; el.style.opacity = 0; setTimeout(() => el.remove(), 400); done(); };
    $('#onn').onclick = () => { ac(); SND.tap(); if (i < sl.length - 1) { i++; show(); } else finish(); };
    $('.skip', el).onclick = finish;
    show();
  }
  function boot() {
    initWorker();
    $$('#tabs button').forEach(b => b.onclick = () => { ac(); SND.tap(); stack.length = 0; go(b.dataset.go, null, true); });
    go('home', null, true);
    setTimeout(() => {
      $('#splash').classList.add('gone');
      if (!S.onboard) onboarding(() => { });
    }, window.__fastBoot ? 0 : 2300);
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
  }
  window.__ruqaa = { get G() { return G; }, get S() { return S; }, go, newGame, act, doMove, back, resume, endGame, stageSheet };
  boot();
})();
