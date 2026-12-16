(async () => {
  // 所有文案和点位都在 content.json 里，改那个文件就行。
  // sky / skyWide 是星星在竖版 / 横版首页的位置。
  // key 写进二维码对应的网址：?spot=1&k=3046db
  const $ = s => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const localFile = location.protocol === 'file:' || !!window.airstarPreviewContent;
  const DEMO = localFile || params.has('demo');
  // Preview links never overwrite the visitor's saved check-ins.
  const posterPreview = DEMO && params.get('preview') === 'poster';
  const ephemeral = posterPreview || (DEMO && params.get('preview') === 'waves');
  document.body.classList.toggle('is-demo', DEMO);
  function loadOfflineContent() {
    if (window.airstarPreviewContent) return Promise.resolve(window.airstarPreviewContent);
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'content-preview.js';
      script.onload = () => window.airstarPreviewContent ? resolve(window.airstarPreviewContent) : reject();
      script.onerror = reject;
      document.head.append(script);
    });
  }
  let T, imageLoader;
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
  const JPEG = 'assets/bg.jpg';
  const PREVIEW = 'assets/reveal-preview.jpg';
  const wechat = /MicroMessenger/i.test(navigator.userAgent);
  const LETTERING = 'assets/opening-lettering.png';
  const STORE = DEMO ? 'airstar-ria-demo' : 'airstarwater-live';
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
  let state = posterPreview
    ? {stars:Object.fromEntries(SPOTS.map((spot,i)=>[spot.id,{t:i+1}])),all:null,name:''}
    : Object.assign({ stars: {}, all: null }, ephemeral ? {} : store.get());
  const save = () => { if (!ephemeral) store.set(state); };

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

  if (!DEMO) $('#hint').textContent = T.sky.hint;
  $('#stars').innerHTML = `
    <svg width="0" height="0" style="position:absolute" aria-hidden="true">
      <defs>
        <radialGradient id="skyStarHalo">
          <stop stop-color="#ecfdff" stop-opacity="1"/>
          <stop offset=".22" stop-color="#ccf5ff" stop-opacity=".96"/>
          <stop offset=".46" stop-color="#70ceff" stop-opacity=".68"/>
          <stop offset=".72" stop-color="#4aacf9" stop-opacity=".26"/>
          <stop offset="1" stop-color="#78d1ff" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="skyStarCore">
          <stop stop-color="white"/>
          <stop offset=".45" stop-color="#fffef1"/>
          <stop offset="1" stop-color="#c4ecff"/>
        </radialGradient>
      </defs>
    </svg>` + SPOTS.map(s => {
    const [x,y] = s.sky;
    const [wx,wy] = s.skyWide || s.sky;
    return `<button class="star" type="button" data-id="${esc(s.id)}" style="--x:${x}%;--y:${y}%;--wide-x:${wx}%;--wide-y:${wy}%">
      <svg viewBox="-28 -28 56 56" aria-hidden="true">
        <g class="halo">
          <circle r="42" fill="url(#skyStarHalo)"/>
          <circle class="flash" r="21" fill="none" stroke="#effcff" stroke-width="1.25"/>
        </g>
        <ellipse rx="26" ry="6.5" cy="8" class="water-ring"/>
        <ellipse rx="18" ry="4.5" cy="8" class="water-ring"/>
        <path class="core" d="${STAR}"/>
      </svg>
      <span class="station">${esc(s.name)}</span>
    </button>`;
  }).join('');

  // The phone unlocks audio on the sound button's user gesture.
  const Audio = window.AudioContext || window.webkitAudioContext;
  let audio, chimes, soundOn = false;
  $('#sound').hidden = !Audio;
  $('#sound').onclick = async () => {
    try {
      if (soundOn) {
        chimes.hush();
        soundOn = false;
      } else {
        if (!audio) audio = new Audio();
        if (audio.state !== 'running') await audio.resume();
        if (!chimes) chimes = createWindChime(audio);
        chimes.play(0);
        soundOn = true;
      }
      $('#sound').setAttribute('aria-pressed',String(soundOn));
      toast(soundOn ? T.a11y.soundOn : T.a11y.soundOff);
    } catch { $('#sound').hidden = true; }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) chimes?.hush();
  });

  const litCount = () => SPOTS.filter(s => state.stars[s.id]).length;
  if (localFile) {
    try { await prepareLocalImages(); } catch { /* The interactive field can run without export assets. */ }
  }
  // Keep the artwork in an independent image layer in the WeChat webview.
  const layered = wechat || (DEMO && params.has('lite'));
  const water = createWaterSurface($('#sky'), SPOTS, layered);
  const retryArt = $('#artRetry');
  let loadingArt = false;
  async function loadArtwork(retry = false) {
    if (loadingArt || water.ready()) return;
    loadingArt = true;
    retryArt.hidden = true;
    const mobile = layered || matchMedia('(max-width:760px)').matches;
    const sources = mobile ? [PREVIEW, JPEG, ART] : [ART, JPEG, PREVIEW];
    try {
      for (const src of sources) {
        try {
          const image = await loadImg(src, src === PREVIEW ? 4500 : 7500, retry);
          water.setArtwork(image);
          return;
        } catch { /* The next URL has an independent cache entry. */ }
      }
      retryArt.hidden = false;
    } finally {
      loadingArt = false;
    }
  }
  retryArt.onclick = () => loadArtwork(true);
  const recoverArtwork = () => {
    if (!document.hidden && !retryArt.hidden) loadArtwork(true);
  };
  window.addEventListener('online', recoverArtwork);
  window.addEventListener('pageshow', recoverArtwork);
  document.addEventListener('visibilitychange', recoverArtwork);
  loadArtwork();
  let arrivalTimer, rankGeneration = 0;
  function posterAction() {
    return state.name === undefined ? T.litModal.finish : T.sky.viewResult;
  }
  function renderProgress(showResult = true) {
    const n = litCount();
    $('#count').innerHTML = tplHtml(T.sky.count, { n: `<b>${n}</b>`, total: SPOTS.length });
    document.querySelectorAll('.star').forEach(g => {
      const lit = !!state.stars[g.dataset.id];
      g.classList.toggle('lit', lit);
      if (!lit) g.classList.remove('pop');
      g.setAttribute('aria-label', byId[g.dataset.id].name + ' · ' + (lit ? T.sky.lit : T.sky.pending));
    });
    $('#progressStars').innerHTML = SPOTS.map(s =>
      `<svg viewBox="-20 -20 40 40" class="${state.stars[s.id] ? 'on' : ''}" focusable="false"><path d="${STAR}"/></svg>`).join('');
    $('#viewResult span').textContent = posterAction();
    $('#viewResult').hidden = n < SPOTS.length || !showResult;
    $('#hint').hidden = DEMO || !$('#viewResult').hidden;
    document.querySelectorAll('#demo [data-spot]').forEach(b => {
      b.dataset.lit = String(!!state.stars[b.dataset.spot]);
    });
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

  // Freeze the field under a modal and restore focus to its actual opener.
  let opener;
  function dialog(el, visible, focus) {
    if (visible) opener = document.activeElement;
    el.classList.toggle('show', visible);
    $('.page').inert = $('#demo').inert = visible;
    document.body.style.overflow = visible ? 'hidden' : '';
    water.pause(visible);
    if (visible) {
      el.scrollTop = 0;
      focus.focus({preventScroll:true});
    } else if (opener?.isConnected) opener.focus({preventScroll:true});
  }
  const guide = $('#guide');
  function openGuide() {
    if (arrivalTimer) return;
    $('#guideText').textContent = T.guide.how;
    $('#route').innerHTML = SPOTS.map((s,i) => {
      const on = !!state.stars[s.id];
      return `<li data-lit="${on}">
        <small>0${i+1}</small><span>${esc(s.name)}</span>
        <span class="route-place">${esc(s.place || '')}</span>
        <small>${esc(on ? T.sky.lit : T.sky.pending)}</small>
      </li>`;
    }).join('');
    dialog(guide,true,$('#closeGuide'));
  }
  const closeGuide = () => dialog(guide,false);
  $('#openGuide').onclick = openGuide;
  $('#closeGuide').onclick = closeGuide;
  guide.onclick = e => { if (e.target===guide) closeGuide(); };
  document.querySelectorAll('.star').forEach(b => b.onclick = () => {
    if (arrivalTimer) return;
    const spot = byId[b.dataset.id];
    if (state.stars[spot.id]) return showLit(spot,litCount()===SPOTS.length,true);
    if (DEMO) light(spot.id);
    else openGuide();
  });
  for (const m of document.querySelectorAll('.lit-modal')) {
    m.onkeydown = e => {
      if (e.key==='Escape') {
        e.preventDefault();
        if (m === guide) closeGuide();
        else cancelId();
      }
      if (e.key==='Tab') {
        const controls = m.querySelectorAll('button, input');
        const first = controls[0], last = controls[controls.length-1];
        if (e.shiftKey && document.activeElement===first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement===last) { e.preventDefault(); first.focus(); }
      }
    };
  }

  function light(id) {
    if (arrivalTimer) return;
    const spot = byId[id];
    if (!spot) return toast(T.toast.unknownSpot);
    if (state.stars[id]) return toast(tpl(T.toast.already, { name: spot.name }));
    if (guide.classList.contains('show')) closeGuide();
    hideLit();
    state.stars[id] = { t: Date.now() };
    save();
    const {reveal, hold} = water.sync(state.stars, id, () => {
      renderProgress(false);
      if (loadingArt && !water.ready()) toast(T.sky.loadingArt);
      if (soundOn && !document.hidden) chimes.play(litCount()-1);
      const g = document.querySelector(`.star[data-id="${id}"]`);
      g.classList.remove('pop');
      void g.getBoundingClientRect();
      g.classList.add('pop');

    });

    const count = litCount();
    const done = count === SPOTS.length;
    // 集齐时先去拿「第几位」，弹窗出现期间请求在后台进行
    const generation = rankGeneration;
    if (done && !DEMO) rankReq = hit('all').then(v => { if (generation === rankGeneration) { state.all = v; save(); } });
    const announce = () => {
      arrivalTimer = 0;
      showLit(spot, done);
    };
    arrivalTimer = setTimeout(() => {
      water.settle();
      if (hold) arrivalTimer = setTimeout(announce, hold);
      else announce();
    }, reveal);
  }

  // Replaying a lit star shows its original position in the visit order.
  let rankReq = Promise.resolve();
  function showLit(spot, done, replay = false) {
    const position = water.orderOf(spot.id);
    const complete = done && (!replay || position === SPOTS.length);
    renderProgress();
    if (complete) return hideLit(); // Show the live progress row and its poster button.
    $('#litName').textContent = spot.name;
    $('#litEyebrow').textContent = tpl(T.litModal.eyebrow,{count:position,total:SPOTS.length});
    $('#litNext').textContent = done
      ? posterAction()
      : replay ? T.guide.close : T.litModal.next;
    $('#lit').dataset.done = done ? '1' : '';
    $('#homeNote').hidden = true;
    $('#lit').hidden = false;
  }
  function hideLit() {
    $('#lit').hidden = true;
    $('#homeNote').hidden = false;
  }
  $('#litNext').onclick = () => {
    hideLit();
    if ($('#lit').dataset.done) toResult();
  };

  // ---------- 填写 ID 弹窗：集齐后、看结果图前填一次，可以匿名 ----------
  let idDone = null;
  function askId() {
    $('#idNote').textContent = T.idModal.note;
    $('#idNote').classList.remove('warn');
    $('#idInput').value = state.name || '';
    const m = $('#idm');
    dialog(m,true,$('#idAnon'));
    fitKeyboard();
    return new Promise(ok => { idDone = ok; });
  }
  function fitKeyboard() {
    const v = window.visualViewport, m = $('#idm');
    if (!v || !m.classList.contains('show')) return;
    m.style.setProperty('--visible-top',v.offsetTop+'px');
    m.style.setProperty('--visible-height',v.height+'px');
    m.classList.toggle('compact',v.height<520);
  }
  window.visualViewport?.addEventListener('resize',fitKeyboard);
  window.visualViewport?.addEventListener('scroll',fitKeyboard);
  function cancelId() {
    dialog($('#idm'),false);
    idDone?.(false); idDone = null;
    $('#viewResult').focus({preventScroll:true});
  }
  function setId(name) {
    state.name = name; save(); releasePoster();
    $('#viewResult span').textContent = posterAction();
    dialog($('#idm'),false);
    idDone?.(true); idDone = null;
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
    if (state.name === undefined && !(await askId())) return;
    showDone();
  }


  // ---------- 结果海报：保留原画构图，在人物之外排页眉、署名和名次 ----------
  async function prepareLocalImages() {
    if (!localFile || window.airstarOfflineImages) return;
    if (!imageLoader) imageLoader = new Promise((resolve,reject) => {
      const s = document.createElement('script');
      s.src = 'assets/poster-preview.js';
      s.onload = resolve; s.onerror = reject; document.head.append(s);
    });
    await imageLoader;
  }
  function loadImg(src, timeout = 12000, retry = false) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      const timer = setTimeout(() => {
        finish(false);
        image.removeAttribute('src');
      }, timeout);
      function finish(loaded) {
        clearTimeout(timer);
        image.onload = image.onerror = null;
        if (loaded && image.naturalWidth && image.naturalHeight) resolve(image);
        else reject(new Error('Could not load ' + src));
      }
      image.onload = () => finish(true);
      image.onerror = () => finish(false);
      const suffix = retry && !localFile ? '?retry=' + Date.now() : '';
      image.src = window.airstarOfflineImages?.[src] || src + suffix;
    });
  }
  const resultInk = '#143f66';
  const resultBlue = '#205787';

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
    const number = rank ? String(all).padStart(3,'0') : '';
    return {
      number,
      serial: number ? 'NO.' + number : '',
      copy: rank ? tpl(T.done.rank, {rank}) : T.done.noRank,
    };
  }

  // Use the artwork's own dimensions. Coordinates below are in the original 1080-wide layout.
  async function makeResult(name, {number, serial}) {
    await prepareLocalImages();
    const {headerLead, headerTrail} = T.sky;
    const caption = headerLead + headerTrail + serial;
    const [img, signature] = await Promise.all([
      loadImg(ART).catch(() => loadImg(JPEG)), loadImg(LETTERING),
      document.fonts?.load('400 32px ' + SERIF, caption + (name || '')).catch(() => {}),
      document.fonts?.load('600 42px "Noto Serif SC"', headerLead + serial).catch(() => {})
    ]);
    const W = 1080, H = 1579, inset = 64;
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(img,0,0);
    ctx.scale(c.width/W,c.height/H);

    // Use the actual RIA paths so the screen and exported image share the same lettering.
    ctx.save();
    ctx.translate(inset-5,45);
    ctx.fillStyle = resultInk;
    for (const part of document.querySelectorAll('#riaMark path')) {
      ctx.fill(new Path2D(part.getAttribute('d')));
    }
    ctx.restore();
    posterText(ctx,headerLead,W-inset,85,{align:'right',weight:600,size:38,tracking:.19,width:500});
    posterText(ctx,headerTrail,W-inset,132,{align:'right',size:25,tracking:.1,width:500,color:resultBlue});

    // Follow the unpainted area left of the figures with the original handwritten title.
    const mark = document.createElement('canvas');
    mark.width = 626; mark.height = 744;
    const ink = mark.getContext('2d');
    ink.drawImage(signature,250,125,626,744,0,0,626,744);
    ink.globalCompositeOperation = 'source-in';
    ink.fillStyle = resultBlue;
    ink.fillRect(0,0,mark.width,mark.height);
    wash(ctx,212,1200,230,224,.37);
    const markWidth = 384, markHeight = markWidth*mark.height/mark.width;
    ctx.drawImage(mark,inset,1326-markHeight,markWidth,markHeight);

    // Reserve the open patch of water to the left of the shoe for the edition and ID.
    const id=name ? T.result.idPrefix+name : '';
    ctx.font='30px '+SERIF;
    const twoLines=number && id && ctx.measureText(id).width>318;
    const base=H-(twoLines ? 137 : 83);
    if (number || id) wash(ctx,310,base-10,397,132,.48);
    let next=inset;
    if (number) {
      next+=posterText(ctx,'NO.',next,base-1,{size:25,tracking:.1,color:resultBlue})+10;
      next+=posterText(ctx,number,next,base,{size:59,weight:500,tracking:.035,width:186});
    }
    if (twoLines) {
      posterText(ctx,id,inset,base+55,{size:34,width:585});
    } else if (id) {
      if (number) {
        ctx.fillStyle='#42779db3';
        ctx.fillRect(next+28,base-37,1.5,42);
        next+=56;
      }
      posterText(ctx,id,next,base-4,{size:40,width:666-next});
    }

    return new Promise((resolve,reject) =>
      c.toBlob(blob => blob ? resolve(blob) : reject(new Error('JPEG export failed')), 'image/jpeg', .96));
  }

  const done = $('#done');
  done.classList.toggle('is-wechat', wechat);
  $('#saveImg').hidden = wechat;

  let resultUrl = '', renderId = 0;
  const saveLink = $('#saveImg');
  function releasePoster() {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultUrl = '';
    for (const image of [$('#resultImg'), $('#doneBackdrop')]) {
      image.hidden = true;
      image.removeAttribute('src');
    }
    $('#doneHint').hidden = $('#posterRank').hidden = true;
    $('#resultLoading').hidden = false;
    saveLink.removeAttribute('href');
    saveLink.setAttribute('aria-disabled','true');
  }
  async function showDone() {
    document.body.classList.add('has-result');
    dialog(done,true,$('#closeDone'));
    if (resultUrl) return;
    const ticket = ++renderId;
    const loading = $('#resultLoading');
    loading.textContent = T.done.loading;
    try {
      await rankReq;
      if (ticket!==renderId) return;
      const credit = posterCredit(DEMO ? T.demo.posterRank : state.all);
      const blob = await makeResult(state.name,credit);
      if (ticket!==renderId) return;
      resultUrl = URL.createObjectURL(blob);
      saveLink.href = resultUrl;
      saveLink.download = T.result.fileName;
      saveLink.removeAttribute('aria-disabled');
      const result = $('#resultImg'), backing = $('#doneBackdrop');
      $('#posterRank').textContent = credit.copy;
      $('#posterRank').hidden = false;
      result.alt = [T.a11y.resultImg,state.name && T.result.idPrefix+state.name,credit.serial].filter(Boolean).join('，');
      result.src = backing.src = resultUrl;
      result.hidden = backing.hidden = $('#doneHint').hidden = false;
      loading.hidden = true;
    } catch (e) {
      if (ticket===renderId) loading.textContent = localFile ? '请先生成离线素材，或用本地网页预览' : T.done.failed;
    }
  }
  function hideDone() {
    if (!$('#done').classList.contains('show')) return;
    ++renderId;
    document.body.classList.remove('has-result');
    dialog(done,false);
    $('#viewResult').focus({preventScroll:true});
  }

  $('#closeDone').onclick = hideDone;
  $('#editName').onclick = async () => {
    hideDone();
    await askId();
    showDone();
  };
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
  saveLink.onclick = () => { if (resultUrl) toast(T.toast.saveHint); };

  // 演示模式：网址加 ?demo=1 显示底部模拟按钮，计数走单独的演示命名空间
  if (DEMO) {
    $('#demo').hidden = false;
    document.querySelectorAll('#demo [data-spot]').forEach(b => b.onclick = () => light(b.dataset.spot));
    $('#reset').onclick = () => {
      clearTimeout(arrivalTimer); arrivalTimer = 0; ++rankGeneration; rankReq = Promise.resolve();
      state = { stars: {}, all: null }; releasePoster(); ++renderId;
      $('#idm').classList.remove('show'); idDone = null;
      chimes?.hush();
      if (!ephemeral) store.clear();
      hideLit(); render(); toast(T.toast.reset);
    };
  }

  render();

  if (posterPreview) return showDone();

  // 扫描二维码打开 ?spot=1&k=xxxx 时自动点亮对应的星
  const spot = params.get('spot');
  if (spot) {
    const ok = byId[spot] && params.get('k') === byId[spot].key;
    if (ok) light(spot); else toast(T.toast.invalidLink);
    try { history.replaceState(null, '', location.pathname + (DEMO ? '?demo=1' : '')); } catch (e) {}
  }
})();
