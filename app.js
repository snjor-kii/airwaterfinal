(async () => {
  // 所有文案和点位都在 content.json 里，改那个文件就行。
  // sky / skyWide 是星星在竖版 / 横版首页的位置。
  // key 写进 NFC 标签和二维码的网址：?spot=1&k=3046db
  const $ = s => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const localFile = location.protocol === 'file:';
  const DEMO = localFile || params.has('demo');
  document.body.classList.toggle('is-demo', DEMO);
  function loadOfflineContent() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'content-preview.js';
      script.onload = () => window.airstarPreviewContent ? resolve(window.airstarPreviewContent) : reject();
      script.onerror = reject;
      document.head.append(script);
    });
  }
  let T;
  try {
    if (localFile) T = await loadOfflineContent();
    else {
      const copy = await fetch('content.json', { cache: 'no-cache' });
      if (!copy.ok) throw new Error(String(copy.status));
      T = await copy.json();
    }
  } catch (e) {
    const t = $('#toast'); t.textContent = '文案加载失败，请刷新重试'; t.classList.add('show');
    return;
  }
  const SPOTS = T.spots;
  const ART = 'assets/illustration-revealed.webp';
  const LETTERING = 'assets/opening-lettering.png';
  const STORE = DEMO ? 'airstar-water-demo' : 'airstarwater-live';
  const STAR = 'M0-16C2-5 5-2 16 0C5 2 2 5 0 16C-2 5-5 2-16 0C-5-2-2-5 0-16Z';
  const SERIF = getComputedStyle(document.documentElement).getPropertyValue('--type').trim();
  const byId = Object.fromEntries(SPOTS.map(s => [s.id, s]));

  // Only real check-ins use the counter. A demo poster shows a fixed sample rank.
  const COUNTER = 'https://abacus.jasoncameron.dev/hit/aircans-airstarwater/';
  const validRank = n => Number.isSafeInteger(n) && n > 0;
  async function hit(key) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const r = await fetch(COUNTER + key, { signal: ctrl.signal, cache: 'no-store' });
      const v = (await r.json()).value;
      return validRank(v) ? v : null;
    } catch (e) { return null; } finally { clearTimeout(timer); }
  }

  // 预览窗口、无痕模式等环境里 localStorage 可能不可用，退回到内存存储
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } },
    set(v) { try { localStorage.setItem(STORE, JSON.stringify(v)); } catch (e) {} },
    clear() { try { localStorage.removeItem(STORE); } catch (e) {} }
  };
  // state = { stars: { '1': { t: 时间戳 } }, all: 第几位集齐, name: 用户 ID（'' 为匿名，未填过时没有这个字段） }
  let state = Object.assign({ stars: {}, all: null }, store.get());
  const save = () => store.set(state);

  // 文案工具：tpl 把 {name} 这类占位符换成实际值；html 版会先转义文案，再把占位符换成传入的 HTML
  const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const tpl = (str, vars = {}) => String(str).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  const tplHtml = (str, vars = {}) => esc(str).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  const pick = path => path.split('.').reduce((o, k) => (o == null ? o : o[k]), T);
  const num = n => n.toLocaleString('zh-CN');

  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = pick(el.dataset.t) ?? ''; });
  document.querySelectorAll('[data-t-attr]').forEach(el => el.dataset.tAttr.split(';').forEach(pair => {
    const [attr, path] = pair.split(':');
    el.setAttribute(attr, pick(path) ?? '');
  }));
  $('#demoSpots').innerHTML = SPOTS.map(s => `<button data-spot="${esc(s.id)}">${esc(s.name)}</button>`).join('');

  $('#stars').innerHTML =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<radialGradient id="gold"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#E6F6FF"/><stop offset="1" stop-color="#7EC4EE"/></radialGradient>' +
    '<radialGradient id="haloG"><stop offset="0" stop-color="#F2FBFF" stop-opacity=".95"/><stop offset=".3" stop-color="#C9EBFC" stop-opacity=".8"/><stop offset=".6" stop-color="#6FBDF0" stop-opacity=".4"/><stop offset="1" stop-color="#8FCFF5" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="skyStarHalo"><stop offset="0" stop-color="#a7daff" stop-opacity=".82"/><stop offset=".46" stop-color="#65b8ee" stop-opacity=".62"/><stop offset=".71" stop-color="#70bced" stop-opacity=".28"/><stop offset="1" stop-color="#8fcff5" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="skyStarCore"><stop offset="0" stop-color="#fff" stop-opacity=".96"/><stop offset=".56" stop-color="#edf8ff" stop-opacity=".74"/><stop offset="1" stop-color="#d9efff" stop-opacity=".32"/></radialGradient>' +
    '</defs></svg>' +
    SPOTS.map(s => {
      const [x, y] = s.sky;
      const [wideX, wideY] = s.skyWide ?? [x, y];
      return `<div class="star" role="img" data-id="${s.id}" style="--x:${x}%;--y:${y}%;--wide-x:${wideX}%;--wide-y:${wideY}%">` +
        `<svg viewBox="-24 -24 48 48" aria-hidden="true"><circle class="halo" r="35" fill="url(#skyStarHalo)"/><circle class="ring" r="22"/><path class="core" d="${STAR}"/></svg></div>`;
    }).join('');

  const litCount = () => SPOTS.filter(s => state.stars[s.id]).length;
  const water = createWaterSurface($('#sky'), SPOTS, ART);
  let arrivalTimer, rankGeneration = 0;
  function renderProgress(showResult = true) {
    const n = litCount();
    $('#count').innerHTML = tplHtml(T.sky.count, { n: `<b>${n}</b>`, total: SPOTS.length });
    document.querySelectorAll('.star').forEach(g => {
      const lit = !!state.stars[g.dataset.id];
      g.classList.toggle('lit', lit);
      g.setAttribute('aria-label', byId[g.dataset.id].name + ' · ' + (lit ? T.sky.lit : T.sky.pending));
    });
    $('#progressStars').innerHTML = SPOTS.map(s =>
      `<svg viewBox="-20 -20 40 40" class="${state.stars[s.id] ? 'on' : ''}" focusable="false"><path d="${STAR}"/></svg>`).join('');
    $('#viewResult').hidden = n < SPOTS.length || !showResult;
  }
  function render() {
    renderProgress();
    water.sync(state.stars);
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  async function light(id) {
    if (arrivalTimer) return;
    const spot = byId[id];
    if (!spot) return toast(T.toast.unknownSpot);
    if (state.stars[id]) return toast(tpl(T.toast.already, { name: spot.name }));
    state.stars[id] = { t: Date.now() };
    save();
    const {reveal, hold} = water.sync(state.stars, id, () => {
      renderProgress(false);
      const g = document.querySelector(`.star[data-id="${id}"]`);
      g.classList.remove('pop');
      void g.getBoundingClientRect();
      g.classList.add('pop');
      try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}
    });

    const count = litCount();
    const done = count === SPOTS.length;
    // 集齐时先去拿「第几位」，弹窗出现期间请求在后台进行
    const generation = rankGeneration;
    if (done && !DEMO) rankReq = hit('all').then(v => { if (generation === rankGeneration) { state.all = v; save(); } });
    const announce = () => {
      arrivalTimer = 0;
      showLit(spot, count, done);
    };
    arrivalTimer = setTimeout(() => {
      water.settle();
      if (hold) arrivalTimer = setTimeout(announce, hold);
      else announce();
    }, reveal);
  }

  // ---------- 点亮弹窗：站名 + 这一站的歌词 + 去下一站 ----------
  let rankReq = Promise.resolve();
  function showLit(spot, count, done) {
    const M = T.litModal;
    const rest = SPOTS.filter(s => !state.stars[s.id]);
    $('#litEyebrow').textContent = tpl(M.eyebrow, { count, total: SPOTS.length });
    $('#litName').textContent = spot.name;
    $('#litLyric').textContent = spot.lyric || '';
    $('#litDots').innerHTML = SPOTS.map(s =>
      `<i class="${state.stars[s.id] ? 'on' : ''}${s.id === spot.id ? ' now' : ''}"></i>`).join('');
    $('#litNext').textContent = done ? M.finish : M.next;
    $('#litLeft').textContent = done ? M.finishNote : tpl(M.left, { left: rest.length, names: rest.map(s => s.name).join(' · ') });
    const m = $('#lit');
    if (done) $('#viewResult').hidden = false;
    m.dataset.done = done ? '1' : '';
    m.classList.remove('show'); void m.offsetWidth; m.classList.add('show');
    document.body.style.overflow = 'hidden';
  }
  function hideLit() { $('#lit').classList.remove('show'); document.body.style.overflow = ''; }
  $('#litNext').onclick = async () => {
    const done = $('#lit').dataset.done;
    hideLit();
    if (done) toResult();
  };

  // ---------- 填写 ID 弹窗：集齐后、看结果图前填一次，可以匿名 ----------
  let idDone = null;
  function askId() {
    $('#idNote').textContent = T.idModal.note;
    $('#idNote').classList.remove('warn');
    $('#idInput').value = state.name || '';
    const m = $('#idm');
    m.classList.remove('show'); void m.offsetWidth; m.classList.add('show');
    document.body.style.overflow = 'hidden';
    return new Promise(ok => { idDone = ok; });
  }
  function setId(name) {
    state.name = name; save(); resultUrl = '';
    $('#idm').classList.remove('show'); document.body.style.overflow = '';
    if (idDone) { idDone(); idDone = null; }
  }
  $('#idForm').onsubmit = e => {
    e.preventDefault();
    const name = $('#idInput').value.trim().replace(/^[@＠]+/, '').trim();
    if (!name) { $('#idNote').textContent = T.idModal.empty; $('#idNote').classList.add('warn'); return $('#idInput').focus(); }
    $('#idInput').blur();
    setId(name);
  };
  $('#idAnon').onclick = () => setId('');

  async function toResult() {
    if (state.name === undefined) await askId();
    await rankReq;
    showDone();
  }
  $('#lit').onclick = e => { if (e.target.id === 'lit' && $('#lit').dataset.done === '0') hideLit(); };

  // ---------- 结果海报：保留原画构图，在人物之外排页眉、署名和名次 ----------
  const loadImg = src => new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });
  const resultInk = '#19384d';
  const resultBlue = '#245c94';

  function posterText(ctx, text, x, y, {size, weight = 400, color = resultInk, align = 'left', width = Infinity, tracking = 0}) {
    ctx.save();
    const chars = Array.from(text);
    const measure = () => tracking
      ? chars.reduce((sum, char, i) => sum + ctx.measureText(char).width + (i ? size * tracking : 0), 0)
      : ctx.measureText(text).width;
    ctx.font = weight + ' ' + size + 'px ' + SERIF;
    const full = measure();
    if (full > width) {
      size *= width / full;
      ctx.font = weight + ' ' + size + 'px ' + SERIF;
    }
    const length = measure();
    ctx.fillStyle = color;
    if (align === 'right') x -= length;
    if (align === 'center') x -= length / 2;
    if (tracking) {
      for (const char of chars) {
        ctx.fillText(char, x, y);
        x += ctx.measureText(char).width + size * tracking;
      }
    } else ctx.fillText(text, x, y);
    ctx.restore();
    return length;
  }

  function wash(ctx, x, y, rx, ry, a) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(.6, `rgba(255,255,255,${a * .6})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }

  function posterCredit(all) {
    const rank = validRank(all) ? num(all) : '';
    return {
      rank,
      serial: rank ? 'NO.' + String(all).padStart(3, '0') : T.done.noSerial,
      copy: rank ? tpl(T.done.rank, {rank}) : T.done.noRank,
    };
  }

  async function makeResult(name, {rank, serial, copy}) {
    const header = T.sky.headerLead + ' / ' + T.sky.headerTrail;
    const [img, signature] = await Promise.all([
      loadImg(ART), loadImg(LETTERING),
      document.fonts?.load('400 32px ' + SERIF, header + serial + copy).catch(() => {}),
      document.fonts?.load('700 52px "Noto Serif SC"', rank).catch(() => {}),
      name && document.fonts?.load('400 26px "Noto Serif SC Names"', name).catch(() => {})
    ]);
    const W = 1080, H = Math.round(W * img.naturalHeight / img.naturalWidth);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, W, H);

    // The header sits above the highest part of the figures.
    const inset = 68, headerY = 88;
    const ruleColor = '#4a7ca292';
    ctx.fillStyle = ruleColor; ctx.fillRect(inset, headerY - 12, 262, 1);
    ctx.fillStyle = resultBlue;
    ctx.beginPath(); ctx.arc(inset, headerY - 11.5, 4, 0, 2 * Math.PI); ctx.fill();
    posterText(ctx, header, W - inset, headerY, {size: 30, align: 'right', tracking: .06, width: 640});

    // Tint the existing brush lettering using its alpha channel.
    const mark = document.createElement('canvas');
    mark.width = 626; mark.height = 744;
    const ink = mark.getContext('2d');
    ink.drawImage(signature, 250, 125, 626, 744, 0, 0, 626, 744);
    ink.globalCompositeOperation = 'source-in';
    ink.fillStyle = resultBlue; ink.fillRect(0, 0, mark.width, mark.height);
    wash(ctx, 198, 1295, 220, 205, .48);
    const markWidth = 390;
    const markHeight = markWidth * mark.height / mark.width;
    ctx.drawImage(mark, inset, H - 229 - markHeight, markWidth, markHeight);

    // Mirror the header, with the rule ending well before the shoe.
    const serialY = H - 146, baseline = H - 86;
    wash(ctx, 276, H - 108, 313, 114, .5);
    const serialWidth = posterText(ctx, serial, inset, serialY,
      {size: 25, tracking: .17, color: resultBlue, width: 310});
    const lineStart = inset + serialWidth + 27;
    ctx.fillStyle = ruleColor;
    ctx.fillRect(lineStart, serialY - 9, 590 - lineStart, 1);
    const [before, after] = T.done.rank.split('{rank}');
    if (rank && after !== undefined) {
      const words = {size: 28, color: resultBlue};
      const run = posterText(ctx, before.trimEnd(), inset, baseline, words);
      const place = posterText(ctx, rank, inset + run + 10, baseline,
        {size: 50, weight: 700, color: resultBlue, width: 154});
      posterText(ctx, after.trimStart(), inset + run + place + 20, baseline, {...words, width: 250});
    } else {
      posterText(ctx, copy, inset, baseline, {size: 32, color: resultBlue, width: 435});
    }
    if (name) posterText(ctx, T.result.idPrefix + name, inset, H - 45,
      {size: 22, color: resultBlue, width: 400});

    return c.toDataURL('image/jpeg', .94);
  }

  const done = $('#done');
  const wechat = /MicroMessenger/i.test(navigator.userAgent);
  done.classList.toggle('is-wechat', wechat);
  $('#saveImg').hidden = wechat;
  if (wechat) $('#doneHint').textContent = T.done.wechatHint;

  let resultUrl = '';
  async function showDone() {
    done.scrollTop = 0;
    done.classList.add('show');
    document.body.classList.add('has-result');
    $('.page').inert = $('#demo').inert = true;
    document.body.style.overflow = 'hidden';
    $('#closeDone').focus({preventScroll:true});
    if (!resultUrl) {
      const generation = rankGeneration;
      $('#resultLoading').textContent = T.done.loading;
      try {
        const credit = posterCredit(DEMO ? T.demo.posterRank : state.all);
        const url = await makeResult(state.name, credit);
        if (generation !== rankGeneration) return;
        resultUrl = url;
        const {serial, copy} = credit;
        $('#resultImg').alt = [T.a11y.resultImg, serial, copy].join('，');
        $('#resultImg').src = $('#doneBackdrop').src = resultUrl;
        $('#resultImg').hidden = $('#doneBackdrop').hidden = false;
        $('#resultLoading').hidden = true;
        $('#doneHint').hidden = false;
        $('#saveImg').disabled = false;
      } catch (e) {
        if (generation === rankGeneration) {
          $('#resultLoading').textContent = localFile ? '请使用本地网页预览生成结果图' : T.done.failed;
        }
      }
    }
  }
  function hideDone() {
    if (!$('#done').classList.contains('show')) return;
    $('#done').classList.remove('show');
    document.body.classList.remove('has-result');
    document.body.style.overflow = '';
    $('.page').inert = $('#demo').inert = false;
    $('#viewResult').focus({preventScroll:true});
  }

  $('#closeDone').onclick = hideDone;
  $('#done').addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); hideDone(); }
    if (e.key !== 'Tab') return;
    const first = $('#closeDone'), last = $('.done-message');
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  });
  $('#viewResult').onclick = toResult;
  $('#saveImg').onclick = () => {
    if (!resultUrl) return;
    const a = document.createElement('a');
    a.href = resultUrl;
    a.download = T.result.fileName;
    document.body.appendChild(a); a.click(); a.remove();
    toast(T.toast.saveHint);
  };

  // 演示模式：网址加 ?demo=1 显示底部模拟按钮，计数走单独的演示命名空间
  if (DEMO) {
    $('#demo').hidden = false;
    document.querySelectorAll('#demo [data-spot]').forEach(b => b.onclick = () => light(b.dataset.spot));
    $('#reset').onclick = () => {
      clearTimeout(arrivalTimer); arrivalTimer = 0; ++rankGeneration; rankReq = Promise.resolve();
      state = { stars: {}, all: null }; resultUrl = '';
      $('#idm').classList.remove('show'); idDone = null;
      for (const img of [$('#resultImg'), $('#doneBackdrop')]) { img.hidden = true; img.removeAttribute('src'); }
      $('#doneHint').hidden = true;
      $('#saveImg').disabled = true; $('#resultLoading').hidden = false; $('#resultLoading').textContent = T.done.loading;
      store.clear(); hideLit(); hideDone(); render(); toast(T.toast.reset);
    };
  }

  render();

  // NFC 标签 / 二维码打开 ?spot=1&k=xxxx 时自动点亮对应的星
  const spot = params.get('spot');
  if (spot) {
    const ok = byId[spot] && params.get('k') === byId[spot].key;
    try { history.replaceState(null, '', location.pathname + (DEMO ? '?demo=1' : '')); } catch (e) {}
    setTimeout(() => ok ? light(spot) : toast(T.toast.invalidLink), 600);
  }
})();
