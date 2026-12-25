(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DEBUG = (() => {
    try { return new URLSearchParams(window.location.search).get('debug') === '1'; }
    catch (_) { return false; }
  })();
  // Keep the stage sequence intact for reduced-motion users, just without
  // making them wait through animations they asked the OS to minimise.
  function motionDelay(ms) {
    return prefersReducedMotion ? Math.min(ms, 30) : ms;
  }

  /* ======================================================================
     1. HARDCODED 6 CARDS & ENDFIELD BLESSINGS
     ====================================================================== */
  const CARDS = [
    {
      id: 'E0xfif9',
      code: 'EF-XMAS-01',
      lines: [
        '越過塔衛二的凜冬風雪，',
        '願所有未完成的座標，都在燈火下平安靠岸。',
        '節日安好，前路長明。'
      ]
    },
    {
      id: 'JBiabHl',
      code: 'EF-XMAS-02',
      lines: [
        '觀測站已鎖定今夜最暖的訊號，',
        '無論航程多遠，總有一盞微光為你留著位置。',
        '願歲末無擾，喜樂常伴。'
      ]
    },
    {
      id: 'Jc0Uxi9',
      code: 'EF-XMAS-03',
      lines: [
        '星軌與等高線交會於冬日靜夜，',
        '放下行囊與指令，好好收下這份專屬補給。',
        '聖誕快樂，新年順遂。'
      ]
    },
    {
      id: 'rvC84EP',
      code: 'EF-XMAS-04',
      lines: [
        '第四象限的暴雪訊號已轉為平穩，',
        '協議核心為你點亮營地裡最溫暖的信標。',
        '願冬夜安寧，步履皆有回響。'
      ]
    },
    {
      id: 'ff976Fe',
      code: 'EF-XMAS-05',
      lines: [
        '第五觀測塔傳來歲末最後一道星圖座標，',
        '所有風霜與遠行，終將在重逢的燈火裡落腳。',
        '聖誕快樂，願新年順遂無虞。'
      ]
    },
    {
      id: 'DhWwxQAkYo2',
      code: 'EF-XMAS-06',
      lines: [
        '彩燈已沿著協議網絡一盞盞亮起，',
        '禮物與笑聲都準時抵達，今夜只管安心拆封。',
        '聖誕快樂，願你被溫暖包圍。'
      ]
    }
  ];

  /* Three designs, auto-matched to each artwork's background palette:
     A 暖桃 (01 peach/orange) · B 冷庫 (02/03 cool grey, 05 mint-teal)
     C 夜班 (04 dark brown + gold glow) */
  const DESIGN_BY_CARD = [
    { design: 'a', tint: 'warm', label: '01 暖桃' },
    { design: 'b', tint: 'gray', label: '02 冷庫' },
    { design: 'b', tint: 'gray', label: '02 冷庫' },
    { design: 'c', tint: 'night', label: '03 夜班' },
    { design: 'b', tint: 'mint', label: '02 冷庫' },
    { design: 'a', tint: 'warm', label: '01 暖桃' }
  ];
  const DESIGN_ORDER = [
    { design: 'a', label: '01 暖桃' },
    { design: 'b', label: '02 冷庫' },
    { design: 'c', label: '03 夜班' }
  ];
  let manualDesign = null;
  let currentDesign = 'a';

  function applyDesign() {
    const auto = DESIGN_BY_CARD[currentCardIdx];
    const design = manualDesign || auto.design;
    currentDesign = design;
    document.body.dataset.design = design;
    document.body.dataset.tint = design === 'b' ? auto.tint === 'warm' || auto.tint === 'night' ? 'mint' : auto.tint : auto.tint;
    const meta = DESIGN_ORDER.find((d) => d.design === design);
    const tag = document.getElementById('designTag');
    if (tag) tag.textContent = `No.00${DESIGN_ORDER.indexOf(meta) + 1}`;
    const btn = document.getElementById('btnDesign');
    if (btn) btn.textContent = `設計：${meta.label}`;
  }

  function buildCandidates(id) {
    const encPng = encodeURIComponent(`https://i.meee.com.tw/${id}.png`);
    const encJpg = encodeURIComponent(`https://i.meee.com.tw/${id}.jpg`);
    return [
      // Resized WebP first: the originals can be multi-MB PNGs whose decode
      // alone causes a visible hitch when the card flips open.
      [
        `https://wsrv.nl/?url=${encPng}&w=1320&q=82&output=webp`,
        `https://wsrv.nl/?url=${encJpg}&w=1320&q=82&output=webp`
      ],
      [
        `https://i.meee.com.tw/${id}.png`,
        `https://i.meee.com.tw/${id}.jpg`,
        `https://i.meee.com.tw/${id}.jpeg`,
        `https://i.meee.com.tw/${id}.webp`
      ],
      [
        `https://meee.com.tw/${id}.png`,
        `https://meee.com.tw/${id}.jpg`,
        `https://meee.com.tw/${id}.webp`
      ]
    ];
  }

  /* ======================================================================
     2. INDEXEDDB LOCAL OVERRIDE STORAGE
     ====================================================================== */
  const DB_NAME = 'ef_xmas_cards_v2';
  const STORE = 'slots';
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) { resolve(null); }
    });
    return dbPromise;
  }

  async function idbGet(slot) {
    const db = await openDB();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).get(`slot_${slot}`);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (_) { resolve(null); }
    });
  }

  async function idbSet(slot, dataUrl) {
    const db = await openDB();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(dataUrl, `slot_${slot}`);
        tx.oncomplete = resolve;
        tx.onerror = resolve;
      } catch (_) { resolve(); }
    });
  }

  async function idbClearAll() {
    const db = await openDB();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).clear();
        tx.oncomplete = resolve;
        tx.onerror = resolve;
      } catch (_) { resolve(); }
    });
  }

  /* ======================================================================
     3. PARALLEL WAVE IMAGE PROBER
     ====================================================================== */
  const slotStates = CARDS.map((c) => ({
    status: 'idle', // idle | probing | local | remote | failed
    url: '',
    id: c.id,
    promise: null
  }));

  const IMG_CACHE_PREFIX = 'ef_xmas_img_v2_'; // v2: prefer optimised WebP URLs
  function getCachedImgUrl(id) {
    try { return window.localStorage.getItem(IMG_CACHE_PREFIX + id) || ''; }
    catch (_) { return ''; }
  }
  function setCachedImgUrl(id, url) {
    try { window.localStorage.setItem(IMG_CACHE_PREFIX + id, url); } catch (_) {}
  }
  function clearCachedImgUrl(id) {
    try { window.localStorage.removeItem(IMG_CACHE_PREFIX + id); } catch (_) {}
  }

  function probeSingle(url, timeoutMs = 5500) {
    let img = null;
    let timer = null;
    let done = false;
    const promise = new Promise((resolve, reject) => {
      img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.decoding = 'async';
      timer = setTimeout(() => {
        if (!done) { done = true; img.removeAttribute('src'); reject(new Error('timeout')); }
      }, timeoutMs);
      img.onload = () => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          if (img.naturalWidth > 0) resolve(url);
          else reject(new Error('empty'));
        }
      };
      img.onerror = () => {
        if (!done) { done = true; clearTimeout(timer); reject(new Error('error')); }
      };
      img.src = url;
    });
    promise.cancel = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (img) {
        img.onload = null;
        img.onerror = null;
        img.removeAttribute('src');
      }
    };
    return promise;
  }

  function raceWave(urls) {
    return new Promise((resolve, reject) => {
      let fails = 0;
      let resolved = false;
      const probes = urls.map((u) => probeSingle(u, 5500));
      probes.forEach((probe, i) => {
        probe.then((okUrl) => {
          if (resolved) return;
          resolved = true;
          // Stop the losing extension guesses from competing for bandwidth.
          probes.forEach((other, j) => { if (j !== i) other.cancel(); });
          resolve(okUrl);
        }).catch(() => {
          fails++;
          if (fails === urls.length && !resolved) reject(new Error('wave failed'));
        });
      });
    });
  }

  function resolveSlot(idx, skipLocal = false, force = false) {
    const st = slotStates[idx];
    if (st.promise) return st.promise;
    if (!force && (st.status === 'local' || st.status === 'remote')) {
      return Promise.resolve(st.url);
    }
    st.promise = resolveSlotInternal(idx, skipLocal).finally(() => {
      st.promise = null;
    });
    return st.promise;
  }

  const artScriptPromises = {};
  function loadBundledArt(idx) {
    if (window.EF_ART && window.EF_ART[idx]) return Promise.resolve(window.EF_ART[idx]);
    if (!artScriptPromises[idx]) {
      artScriptPromises[idx] = new Promise((resolve) => {
        const sc = document.createElement('script');
        sc.src = `art-${idx + 1}.js?v=20261225a`;
        sc.onload = () => resolve((window.EF_ART || {})[idx] || '');
        sc.onerror = () => resolve('');
        document.head.appendChild(sc);
      });
    }
    return artScriptPromises[idx];
  }

  async function resolveSlotInternal(idx, skipLocal = false) {
    slotStates[idx].status = 'probing';
    slotStates[idx].url = '';
    updateImgUIIfCurrent(idx);
    updateDockWarn();

    if (!skipLocal) {
      const saved = await idbGet(idx);
      if (saved) {
        slotStates[idx].status = 'local';
        slotStates[idx].url = saved;
        updateImgUIIfCurrent(idx);
        updateDockWarn();
        renderDrawerSlots();
        return saved;
      }
      const bundled = await loadBundledArt(idx);
      if (bundled) {
        slotStates[idx].status = 'local';
        slotStates[idx].url = bundled;
        updateImgUIIfCurrent(idx);
        updateDockWarn();
        renderDrawerSlots();
        return bundled;
      }
      // A URL that worked last visit is tried before guessing extensions again.
      const cached = getCachedImgUrl(CARDS[idx].id);
      if (cached) {
        try {
          const ok = await probeSingle(cached, 5500);
          slotStates[idx].status = 'remote';
          slotStates[idx].url = ok;
          updateImgUIIfCurrent(idx);
          updateDockWarn();
          renderDrawerSlots();
          return ok;
        } catch (_) {
          clearCachedImgUrl(CARDS[idx].id);
        }
      }
    }

    const waves = buildCandidates(CARDS[idx].id);
    for (let w = 0; w < waves.length; w++) {
      try {
        const ok = await raceWave(waves[w]);
        slotStates[idx].status = 'remote';
        slotStates[idx].url = ok;
        setCachedImgUrl(CARDS[idx].id, ok);
        updateImgUIIfCurrent(idx);
        updateDockWarn();
        renderDrawerSlots();
        return ok;
      } catch (_) {}
    }

    slotStates[idx].status = 'failed';
    slotStates[idx].url = '';
    updateImgUIIfCurrent(idx);
    updateDockWarn();
    renderDrawerSlots();
    return '';
  }

  // Only the card on screen loads up front. The rest preload one at a time,
  // in idle time, after the card is open — never 20 requests at once.
  let preloadStarted = false;
  function schedulePreloadRemaining() {
    if (preloadStarted) return;
    preloadStarted = true;
    const run = async () => {
      const order = CARDS.map((_, i) => i)
        .filter((i) => i !== currentCardIdx);
      for (const idx of order) {
        // Sequential on purpose: shuffle stays instant without a request storm.
        await resolveSlot(idx, false);
      }
    };
    setTimeout(() => {
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(() => { run(); }, { timeout: 3000 });
      } else {
        run();
      }
    }, 1500);
  }

  async function probeAllSlots() {
    preloadStarted = true;
    const order = [currentCardIdx, ...CARDS.map((_, i) => i).filter((i) => i !== currentCardIdx)];
    for (const idx of order) {
      await resolveSlot(idx, false, true);
    }
  }

  /* ======================================================================
     4. PROCEDURAL SVG TOPOGRAPHIC CONTOURS (stroke-opacity="1")
     ====================================================================== */
  /* Contour v2: open topographic arcs spilling in from two opposite
     corners (peaks sit off-canvas), plus a soft diagonal ridge.
     Lines never close into ellipses, spacing is irregular, and every
     third ring is a slightly heavier index contour. */
  function buildContours(w, h, seed) {
    const phase = seed * 1.37;
    const peaks = [
      { cx: w * (1.04 - (seed % 3) * 0.03), cy: h * (-0.1 + (seed % 2) * 0.05), a0: Math.PI * 0.42, a1: Math.PI * 1.08 },
      { cx: w * (-0.06 + (seed % 2) * 0.04), cy: h * (1.08 - (seed % 3) * 0.03), a0: Math.PI * -0.58, a1: Math.PI * 0.08 }
    ];
    const radii = [0.16, 0.27, 0.41, 0.53, 0.68, 0.82, 0.99, 1.17];
    let paths = '';
    peaks.forEach((p, pi) => {
      radii.forEach((r, ri) => {
        const n = 36;
        const pts = [];
        for (let i = 0; i <= n; i++) {
          const a = p.a0 + ((p.a1 - p.a0) * i) / n;
          const wob = 1
            + 0.07 * Math.sin(a * 3 + phase + pi * 2.1 + ri * 0.35)
            + 0.04 * Math.cos(a * 6 - phase * 0.7 + ri * 0.2)
            + 0.02 * Math.sin(a * 11 + phase);
          pts.push([
            p.cx + Math.cos(a) * w * r * wob,
            p.cy + Math.sin(a) * h * r * 1.18 * wob
          ]);
        }
        let d = `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} `;
        for (let i = 1; i < pts.length - 1; i++) {
          const mx = (pts[i][0] + pts[i + 1][0]) / 2;
          const my = (pts[i][1] + pts[i + 1][1]) / 2;
          d += `Q ${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)} `;
        }
        const index = ri % 3 === 2;
        paths += `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${index ? 1.5 : 1}" stroke-opacity="${index ? 0.9 : 0.62}" />`;
      });
    });
    /* Diagonal ridge: three long open curves crossing the lower middle */
    for (let k = 0; k < 3; k++) {
      const yBase = h * (0.62 + k * 0.09);
      const n = 24;
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const x = (w * i) / n;
        const y = yBase
          - Math.sin((i / n) * Math.PI) * h * 0.16
          + Math.sin(i * 0.9 + phase + k * 1.3) * h * 0.018;
        pts.push([x, y]);
      }
      let d = `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} `;
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2;
        const my = (pts[i][1] + pts[i + 1][1]) / 2;
        d += `Q ${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)} `;
      }
      paths += `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1" stroke-opacity="0.45" />`;
    }
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">${paths}</svg>`;
  }

  document.getElementById('bgContours').innerHTML = buildContours(1440, 900, 1);
  document.getElementById('slipContours').innerHTML = buildContours(600, 400, 2);
  document.getElementById('envContours').innerHTML = buildContours(600, 400, 3);
  document.getElementById('linerContours').innerHTML = buildContours(600, 260, 4);
  document.getElementById('coverContours').innerHTML = buildContours(600, 400, 5);
  document.getElementById('topContours').innerHTML = buildContours(600, 400, 6);
  document.getElementById('botContours').innerHTML = buildContours(600, 400, 7);

  /* ======================================================================
     5. WEB AUDIO SYNTHESIS
     ====================================================================== */
  let soundOn = true;
  let audioCtx = null;

  function getCtx() {
    if (!soundOn) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(freq, delay, dur, gainPeak = 0.08, type = 'sine') {
    const ctx = getCtx();
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    } catch (_) {}
  }

  function playConfirmSound() {
    playTone(660, 0, 0.14, 0.05, 'triangle');
    playTone(990, 0.06, 0.18, 0.05, 'sine');
  }

  function playUnsealSound() {
    playTone(220, 0, 0.2, 0.09, 'triangle');
    playTone(523.25, 0.14, 0.36, 0.06, 'sine');
    playTone(659.25, 0.26, 0.42, 0.06, 'sine');
  }

  function playOpenChord() {
    [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, i) => {
      playTone(f, i * 0.075, 0.9, 0.06, 'sine');
    });
  }

  /* ======================================================================
     6. AMBIENT SNOW & BURST PARTICLES
     ====================================================================== */
  const ambCanvas = document.getElementById('ambientCanvas');
  const ambCtx = ambCanvas.getContext('2d');
  const burstCanvas = document.getElementById('burstCanvas');
  const burstCtx = burstCanvas.getContext('2d');
  let flakes = [];
  let burstParticles = [];

  function resizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = window.innerWidth;
    const h = window.innerHeight;
    ambCanvas.width = w * dpr;
    ambCanvas.height = h * dpr;
    ambCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    burstCanvas.width = w * dpr;
    burstCanvas.height = h * dpr;
    burstCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initSnow() {
    flakes = [];
    if (prefersReducedMotion) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Scale with screen area instead of always running the desktop count.
    const count = Math.max(16, Math.min(42, Math.round((w * h) / 30000)));
    const types = (typeof custom !== 'undefined' && custom.fx.length ? custom.fx : ['snow']).filter((t) => t !== 'aurora');
    for (let i = 0; i < count; i++) {
      flakes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.9 + Math.random() * 2.1,
        vx: -0.25 + Math.random() * 0.5,
        vy: 0.35 + Math.random() * 0.85,
        a: 0.2 + Math.random() * 0.45,
        type: types.length ? types[i % types.length] : 'snow',
        rot: Math.random() * Math.PI,
        hue: ['#FFD83D', '#FF8FB3', '#7DE6FF', '#2ED3A6', '#FFB31F'][i % 5]
      });
    }
  }

  function spawnBurst() {
    if (prefersReducedMotion) return;
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const colors = ['#FFE600', '#F2DB90', '#F6CBD7', '#FFFFFF', '#C8A048'];
    for (let i = 0; i < 44; i++) {
      const ang = (Math.PI * 2 * i) / 44 + (Math.random() - 0.5) * 0.2;
      const spd = 2.6 + Math.random() * 5.8;
      burstParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.2,
        size: 2.5 + Math.random() * 4.5,
        life: 1,
        decay: 0.014 + Math.random() * 0.016,
        color: colors[i % colors.length]
      });
    }
  }

  let particleRafId = null;
  let lastParticleFrame = 0;
  let burstWasDrawn = false;
  let pauseSnow = false;

  function tickParticles(now = 0) {
    particleRafId = requestAnimationFrame(tickParticles);
    const hasBurst = burstParticles.length > 0;
    // Ambient snow does not need 60fps; burst particles still get every frame.
    if (!hasBurst && now - lastParticleFrame < 33) return;
    lastParticleFrame = now;

    const w = window.innerWidth;
    const h = window.innerHeight;
    ambCtx.clearRect(0, 0, w, h);
    if (typeof custom !== 'undefined' && custom.fx.includes('aurora') && !pauseSnow) {
      const t = now / 2400;
      for (let band = 0; band < 3; band++) {
        const grad = ambCtx.createLinearGradient(0, 0, w, h * 0.5);
        grad.addColorStop(0, 'rgba(46,211,166,0)');
        grad.addColorStop(0.5, band === 1 ? 'rgba(125,230,255,0.13)' : 'rgba(46,211,166,0.15)');
        grad.addColorStop(1, 'rgba(255,0,240,0)');
        ambCtx.fillStyle = grad;
        ambCtx.beginPath();
        ambCtx.moveTo(0, h * (0.08 + band * 0.07));
        for (let x = 0; x <= w; x += 24) {
          ambCtx.lineTo(x, h * (0.08 + band * 0.07) + Math.sin(x / 160 + t + band) * 26);
        }
        ambCtx.lineTo(w, 0);
        ambCtx.lineTo(0, 0);
        ambCtx.closePath();
        ambCtx.fill();
      }
    }
    if (!pauseSnow) flakes.forEach((f) => {
      f.x += f.vx;
      f.y += f.vy;
      if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w; }
      if (f.x < -6) f.x = w + 6;
      if (f.x > w + 6) f.x = -6;
      ambCtx.globalAlpha = f.a;
      f.rot += 0.01;
      if (f.type === 'heart') {
        ambCtx.fillStyle = '#FF8FB3';
        const r = f.r * 2.2;
        ambCtx.beginPath();
        ambCtx.moveTo(f.x, f.y + r * 0.9);
        ambCtx.bezierCurveTo(f.x - r * 1.4, f.y, f.x - r * 0.6, f.y - r * 1.2, f.x, f.y - r * 0.35);
        ambCtx.bezierCurveTo(f.x + r * 0.6, f.y - r * 1.2, f.x + r * 1.4, f.y, f.x, f.y + r * 0.9);
        ambCtx.fill();
      } else if (f.type === 'star') {
        ambCtx.fillStyle = '#FFD83D';
        ambCtx.save();
        ambCtx.translate(f.x, f.y);
        ambCtx.rotate(f.rot);
        const r = f.r * 2.4;
        ambCtx.beginPath();
        for (let k = 0; k < 8; k++) {
          const ang = (Math.PI * k) / 4;
          const rad = k % 2 ? r * 0.38 : r;
          ambCtx[k ? 'lineTo' : 'moveTo'](Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ambCtx.closePath();
        ambCtx.fill();
        ambCtx.restore();
      } else if (f.type === 'confetti') {
        ambCtx.fillStyle = f.hue;
        ambCtx.save();
        ambCtx.translate(f.x, f.y);
        ambCtx.rotate(f.rot * 2);
        ambCtx.fillRect(-f.r * 1.6, -f.r * 0.7, f.r * 3.2, f.r * 1.4);
        ambCtx.restore();
      } else if (f.type === 'bubble') {
        ambCtx.strokeStyle = 'rgba(190,235,255,0.9)';
        ambCtx.lineWidth = 1;
        ambCtx.beginPath();
        ambCtx.arc(f.x, f.y, f.r * 2.2, 0, Math.PI * 2);
        ambCtx.stroke();
      } else {
        ambCtx.fillStyle = '#F5EFE3';
        ambCtx.beginPath();
        ambCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ambCtx.fill();
      }
    });
    ambCtx.globalAlpha = 1;

    // Only clear/redraw the full-screen burst canvas while it has content.
    if (hasBurst || burstWasDrawn) {
      burstCtx.clearRect(0, 0, w, h);
      burstWasDrawn = hasBurst;
    }
    for (let i = burstParticles.length - 1; i >= 0; i--) {
      const p = burstParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.09;
      p.life -= p.decay;
      if (p.life <= 0) {
        burstParticles.splice(i, 1);
        continue;
      }
      burstCtx.globalAlpha = p.life;
      burstCtx.fillStyle = p.color;
      burstCtx.save();
      burstCtx.translate(p.x, p.y);
      burstCtx.rotate(p.life * 6);
      burstCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      burstCtx.restore();
    }
    burstCtx.globalAlpha = 1;
  }

  function startParticles() {
    if (prefersReducedMotion || particleRafId !== null) return;
    lastParticleFrame = 0;
    particleRafId = requestAnimationFrame(tickParticles);
  }

  function stopParticles() {
    if (particleRafId !== null) cancelAnimationFrame(particleRafId);
    particleRafId = null;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopParticles();
    else startParticles();
  });

  /* ======================================================================
     7. STATE, URL SYNC & SCRAMBLE DECODE
     ====================================================================== */
  let recipientName = '指揮官';
  let hasRecipientName = false;
  let hasExplicitCard = false;
  let currentCardIdx = Math.floor(Math.random() * CARDS.length);
  let isCardOpen = false;
  let isAnimating = false;
  let isEnvelopeBusy = false;
  const custom = {
    from: '', title: '', body: '', font: 'classic', ink: '',
    fx: ['snow'], music: 'piano', wax: '', seal: '', trick: '', unlock: '', photoId: '', voiceId: ''
  };

  const pageName = document.getElementById('pageName');
  const envStage = document.getElementById('envStage');
  const cardStage = document.getElementById('cardStage');
  const nameForm = document.getElementById('nameForm');
  const nameWrap = document.getElementById('nameWrap');
  const nameInput = document.getElementById('nameInput');
  const nameError = document.getElementById('nameError');
  const envToName = document.getElementById('envToName');
  const coverSub = document.getElementById('coverSub');
  const botRecipient = document.getElementById('botRecipient');
  const cardCode = document.getElementById('cardCode');
  const botBlessing = document.getElementById('botBlessing');

  const envelope = document.getElementById('envelope');
  const envelopeWrap = document.getElementById('envelopeWrap');
  const waxSeal = document.getElementById('waxSeal');
  const envFlap = document.getElementById('envFlap');
  const envCardSlip = document.getElementById('envCardSlip');

  const cardScroll = document.getElementById('cardScroll');
  const cardStack = document.getElementById('cardStack');
  const lidHinge = document.getElementById('lidHinge');
  const cardCover = document.getElementById('cardCover');
  const shockRing1 = document.getElementById('shockRing1');
  const shockRing2 = document.getElementById('shockRing2');
  const coverSheen = document.getElementById('coverSheen');
  const topSheen = document.getElementById('topSheen');
  const botSheen = document.getElementById('botSheen');
  const bottomDock = document.getElementById('bottomDock');

  const cardArtImg = document.getElementById('cardArtImg');
  const artLoading = document.getElementById('artLoading');
  const artLoadingText = document.getElementById('artLoadingText');
  const artError = document.getElementById('artError');
  const artErrorCode = document.getElementById('artErrorCode');
  const artErrorMsg = document.getElementById('artErrorMsg');
  const btnImgSrc = document.getElementById('btnImgSrc');

  const btnTop = document.getElementById('btnTop');
  const btnBot = document.getElementById('btnBot');
  const btnShuffle = document.getElementById('btnShuffle');
  const btnReplay = document.getElementById('btnReplay');
  const btnSound = document.getElementById('btnSound');
  const btnRename = document.getElementById('btnRename');
  const btnShare = document.getElementById('btnShare');
  const btnMore = document.getElementById('btnMore');
  const moreMenu = document.getElementById('moreMenu');
  const btnOpenCard = document.getElementById('btnOpenCard');
  const toast = document.getElementById('toast');

  const imgDrawer = document.getElementById('imgDrawer');
  const slotList = document.getElementById('slotList');
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');

  function readUrlName() {
    try {
      const sp = new URLSearchParams(window.location.search);
      const q = sp.get('name');
      if (q && q.trim()) return q.trim().slice(0, 24);
    } catch (_) {}
    try {
      const m = window.location.hash.match(/name=([^&]+)/);
      if (m && m[1]) return decodeURIComponent(m[1]).trim().slice(0, 24);
    } catch (_) {}
    return '';
  }

  function readUrlCard() {
    try {
      const raw = new URLSearchParams(window.location.search).get('card');
      const n = Number(raw);
      if (Number.isInteger(n) && n >= 1 && n <= CARDS.length) return n - 1;
    } catch (_) {}
    return -1;
  }

  // Same name -> same card, so a shared link does not change on reload.
  function readUrlDesign() {
    try {
      const d = new URLSearchParams(window.location.search).get('design');
      if (d === 'a' || d === 'b' || d === 'c') return d;
    } catch (_) {}
    return null;
  }

  function cardIndexForName(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
    }
    return Math.abs(hash) % CARDS.length;
  }

  function buildShareUrl() {
    const url = new URL(window.location.href);
    url.hash = '';
    url.searchParams.delete('debug');
    if (hasRecipientName) url.searchParams.set('name', recipientName);
    else url.searchParams.delete('name');
    url.searchParams.set('card', String(currentCardIdx + 1));
    if (manualDesign) url.searchParams.set('design', manualDesign);
    else url.searchParams.delete('design');
    const encoded = encodeCustom();
    if (encoded) url.searchParams.set('d', encoded);
    else url.searchParams.delete('d');
    return url.toString();
  }

  function writeUrlState() {
    try {
      const url = new URL(buildShareUrl());
      if (DEBUG) url.searchParams.set('debug', '1');
      // replaceState: updating name/card should not trap the back button.
      window.history.replaceState({ name: recipientName, card: currentCardIdx + 1 }, '', url.toString());
    } catch (_) {}
  }

  let toastTimer = null;
  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2800);
  }

  async function shareCard() {
    writeUrlState();
    const url = buildShareUrl();
    const shareData = {
      title: '領取你的聖誕卡 // ENDFIELD · 2026',
      text: hasRecipientName
        ? `${recipientName}，來自塔衛二的冬日訊號已送達，拆開你的聖誕卡吧。`
        : '來自塔衛二的冬日訊號已送達，拆開你的聖誕卡吧。',
      url
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('專屬連結已複製，可以傳給朋友了。');
    } catch (_) {
      showToast('複製失敗，請直接複製瀏覽器網址列的連結。');
    }
  }

  function setStage(stage) {
    document.body.setAttribute('data-stage', stage);
    pageName.classList.toggle('is-active', stage === 'input');
    envStage.classList.toggle('is-active', stage === 'envelope');
    cardStage.classList.toggle('is-active', stage === 'card');
    if (stage !== 'card') {
      bottomDock.classList.remove('is-visible');
      closeMoreMenu();
    }
  }

  function updateRecipientLabels() {
    envToName.textContent = `TO: ${recipientName}`;
    coverSub.textContent = `TO // ${recipientName}`;
    botRecipient.textContent = `TO // ${recipientName}`;
  }

  function scrambleTo(el, finalText, duration = 420) {
    if (prefersReducedMotion) {
      el.textContent = finalText;
      return;
    }
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*';
    const start = performance.now();
    function step(now) {
      const p = Math.min(1, (now - start) / duration);
      const keep = Math.floor(p * finalText.length);
      let out = '';
      for (let i = 0; i < finalText.length; i++) {
        const ch = finalText[i];
        if (i < keep || ch === ' ' || ch === '/' || ch === '，' || ch === '。') {
          out += ch;
        } else {
          out += chars[Math.floor(Math.random() * chars.length)];
        }
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = finalText;
    }
    requestAnimationFrame(step);
  }

  function renderCardContent(animateReveal) {
    const card = CARDS[currentCardIdx];
    applyDesign();
    cardCode.textContent = card.code;
    cardArtImg.alt = `終末地聖誕插畫 ${card.code}`;
    lightboxImg.alt = `放大檢視終末地聖誕插畫 ${card.code}`;
    botBlessing.innerHTML = '';
    const lines = custom.body ? custom.body.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 8) : card.lines;
    document.querySelector('.bot-merry').textContent = custom.title || 'Merry Christmas';
    document.getElementById('botFrom').textContent = `FROM // ${custom.from || '管理員'}`;
    document.getElementById('backTo').textContent = `TO // ${recipientName}`;
    document.getElementById('backFrom').innerHTML = `FROM // ${custom.from || '管理員'} <span class="back-sign">Me</span>`;
    document.getElementById('backLines').innerHTML = lines.map((l) => `<p>${l}</p>`).join('');
    const bb = document.querySelector('.back-bottom');
    if (bb) bb.style.backgroundImage = '';
    if (window.EF_ORIGINAL_PARTS) {
      let ct=document.querySelector('.back-contours'); if(!ct&&bb){ct=document.createElement('img');ct.className='back-contours';bb.appendChild(ct);} if(ct) ct.src=window.EF_ORIGINAL_PARTS.contours;
    }
    const bt = document.getElementById('backTree');
    if (bt && window.EF_BACK_ASSETS) bt.src = window.EF_BACK_ASSETS.tree;
    const bp = document.getElementById('backPerlica');
    if (bp && window.EF_BACK_ASSETS) bp.src = window.EF_BACK_ASSETS.perlica;
    document.getElementById('topToName').textContent = recipientName;
    document.getElementById('topFromName').textContent = custom.from || 'ENDFIELD';
    lines.forEach((line, i) => {
      const p = document.createElement('p');
      p.className = 'blessing-line';
      p.textContent = line;
      botBlessing.appendChild(p);
      if (animateReveal) {
        setTimeout(() => {
          p.classList.add('is-shown');
        }, motionDelay(260 + i * 200));
      } else {
        p.classList.add('is-shown');
      }
    });

    updateImgUIIfCurrent(currentCardIdx);
  }

  function updateImgUIIfCurrent(idx) {
    if (idx !== currentCardIdx) return;
    const st = slotStates[idx];
    const card = CARDS[idx];
    if (st.status === 'probing' || st.status === 'idle') {
      cardArtImg.classList.add('is-hidden');
      artError.classList.remove('is-visible');
      artLoading.classList.remove('is-hidden');
      artLoadingText.textContent = DEBUG ? `SIGNAL DECODING // ${card.id}` : 'SIGNAL DECODING // WINTER ARCHIVE';
    } else if (st.status === 'local' || st.status === 'remote') {
      artLoading.classList.add('is-hidden');
      artError.classList.remove('is-visible');
      if (cardArtImg.src !== st.url) cardArtImg.src = st.url;
      if (cardArtImg.dataset.decodedSrc !== st.url) {
        cardArtImg.dataset.decodedSrc = st.url;
        if (cardArtImg.decode) cardArtImg.decode().catch(() => {});
      }
      cardArtImg.classList.remove('is-hidden');
      applyStickerArt(st.url);
      const slip=document.getElementById('envCardSlip');
      if(slip){slip.style.backgroundImage=`url("${st.url}")`;slip.classList.add('has-cover');}
      document.querySelectorAll('.back-cover').forEach((el) => {
        el.style.backgroundImage = `url("${st.url}")`;
        el.classList.add('has-art');
      });
    } else {
      cardArtImg.classList.add('is-hidden');
      artLoading.classList.add('is-hidden');
      // Recipients get a plain message; backend details stay in debug mode.
      artErrorCode.textContent = DEBUG ? `meee.com.tw/${card.id}` : 'SIGNAL LOST // WINTER ARCHIVE';
      artErrorMsg.textContent = DEBUG
        ? '外部圖床直鏈暫時無法載入，可在圖片管理中匯入本機圖片。'
        : '插畫暫時無法載入，請稍後重試。';
      artError.classList.add('is-visible');
    }
  }

  function updateDockWarn() {
    const hasFailed = slotStates.some((s) => s.status === 'failed');
    btnImgSrc.classList.toggle('has-warn', hasFailed);
  }

  /* ======================================================================
     8. STAGE TRANSITIONS & 3D OPENING ANIMATION
     ====================================================================== */
  function handleSubmitName(e) {
    if (e) e.preventDefault();
    const val = nameInput.value.trim();
    if (!val) {
      nameWrap.classList.remove('is-shake');
      void nameWrap.offsetWidth;
      nameWrap.classList.add('is-shake');
      nameError.textContent = '請先輸入你的名字，聖誕卡才知道要送給誰。';
      nameError.hidden = false;
      nameInput.setAttribute('aria-invalid', 'true');
      nameInput.focus();
      return;
    }
    nameError.hidden = true;
    nameInput.setAttribute('aria-invalid', 'false');
    recipientName = val.slice(0, 24);
    hasRecipientName = true;
    if (!hasExplicitCard) currentCardIdx = cardIndexForName(recipientName);
    applyDesign();
    updateRecipientLabels();
    writeUrlState();
    // Load only this recipient's card while they are looking at the envelope.
    resolveSlot(currentCardIdx, false);
    playConfirmSound();
    resetEnvelope();
    setStage('envelope');
  }

  nameForm.addEventListener('submit', handleSubmitName);
  nameInput.addEventListener('input', () => {
    nameError.hidden = true;
    nameInput.setAttribute('aria-invalid', 'false');
  });
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      handleSubmitName(e);
    }
  });

  function resetEnvelope() {
    isEnvelopeBusy = false;
    envelopeWrap.classList.remove('is-leaving');
    waxSeal.classList.remove('is-pressed', 'is-popped', 'is-torn-hidden');
    envFlap.classList.remove('is-open', 'is-behind');
    envCardSlip.classList.remove('is-gliding');
  }

  function openEnvelope() {
    if (performance.now() < suppressArtClickUntil) return;
    if (custom.unlock && Date.now() < new Date(custom.unlock).getTime()) {
      showToast('時光倒數鎖未到時間，信封仲封住。');
      return;
    }
    if (isEnvelopeBusy) return;
    isEnvelopeBusy = true;
    envelope.classList.add('is-opening-env');
    resetDrag();
    playUnsealSound();
    waxSeal.classList.add('is-pressed');
    ['left', 'right'].forEach((side) => {
      const half = waxSeal.cloneNode(true);
      half.removeAttribute('id');
      half.classList.remove('is-pressed');
      half.classList.add('wax-half', `wax-half--${side}`);
      half.setAttribute('aria-hidden', 'true');
      half.tabIndex = -1;
      envelope.appendChild(half);
      requestAnimationFrame(() => half.classList.add('is-torn'));
      setTimeout(() => half.remove(), 900);
    });
    waxSeal.classList.add('is-torn-hidden');
    setTimeout(() => {
      waxSeal.classList.remove('is-pressed');
      waxSeal.classList.add('is-popped');
      envFlap.classList.add('is-open');
    }, motionDelay(120));
    setTimeout(() => {
      envFlap.classList.add('is-behind');
      envCardSlip.classList.add('is-gliding');
    }, motionDelay(480));
    setTimeout(() => {
      envelopeWrap.classList.add('is-leaving');
    }, motionDelay(980));
    setTimeout(() => {
      resetCardClosed();
      renderCardContent(false);
      setStage('card');
    }, motionDelay(1380));
  }

  // Mouse/touch can tap anywhere on the envelope; keyboard users get the
  // real wax-seal button (no nested interactive elements).
  envelope.addEventListener('click', openEnvelope);

  function resetTilt() {
    document.documentElement.style.setProperty('--tilt-x', '0deg');
    document.documentElement.style.setProperty('--tilt-y', '0deg');
    cardStack.style.setProperty('--glare-opacity', '0');
  }

  let dragX = 0;
  let dragY = 0;
  let suppressArtClickUntil = 0;
  function setDrag(x, y) {
    dragX = Math.max(-35, Math.min(35, x));
    dragY = y;
    document.documentElement.style.setProperty('--drag-x', `${dragX.toFixed(2)}deg`);
    document.documentElement.style.setProperty('--drag-y', `${dragY.toFixed(2)}deg`);
    const norm = ((dragY % 360) + 360) % 360;
    const isBack = norm > 90 && norm < 270;
    cardStack.classList.toggle('is-back', isBack);
    envelope.classList.toggle('is-back', isBack);
    cardStack.style.setProperty('--edge-opacity', String(Math.min(1, Math.abs(Math.sin(dragY * Math.PI / 180)))));
    cardStack.style.setProperty('--glare-x', `${50 + Math.sin(dragY * Math.PI / 180) * 40}%`);
    cardStack.style.setProperty('--glare-y', `${50 - dragX * 1.4}%`);
    cardStack.style.setProperty('--glare-opacity', Math.abs(Math.sin(dragY * Math.PI / 180)) > 0.05 || Math.abs(dragX) > 2 ? '1' : '0');
  }
  function resetDrag() {
    setDrag(0, 0);
  }

  function resetCardClosed() {
    resetTilt();
    resetDrag();
    isCardOpen = false;
    isAnimating = false;
    cardStack.classList.remove('is-dipping', 'is-opening', 'is-open');
    cardStack.classList.add('is-closed');
    lidHinge.classList.remove('is-past-mid');
    shockRing1.classList.remove('is-firing');
    shockRing2.classList.remove('is-firing');
    coverSheen.classList.remove('is-sweeping');
    topSheen.classList.remove('is-sweeping');
    botSheen.classList.remove('is-sweeping');
    bottomDock.classList.remove('is-visible');
    closeMoreMenu();
    cardScroll.scrollTop = 0;
  }

  function openCard3D() {
    if (performance.now() < suppressArtClickUntil) return;
    if (isCardOpen || isAnimating) return;
    isAnimating = true;
    playOpenChord();
    renderCardContent(false);
    const from = dragY;
    const target = Math.round(from / 360) * 360 + 180;
    const t0 = performance.now();
    const dur = motionDelay(750) || 1;
    (function step(now) {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      setDrag(dragX * (1 - e), from + (target - from) * e);
      if (p < 1) requestAnimationFrame(step);
      else {
        isCardOpen = true;
        isAnimating = false;
        bottomDock.classList.add('is-visible');
        maybeStartFrost();
        startMusic();
        schedulePreloadRemaining();
      }
    })(t0);
  }

  cardCover.addEventListener('click', openCard3D);
  cardStack.addEventListener('click', () => { if (!isCardOpen) openCard3D(); });
  btnOpenCard.addEventListener('click', (e) => {
    e.stopPropagation();
    openCard3D();
  });

  /* Desktop 3D tilt: the opened card leans toward the pointer with a
     moving glare. rAF-throttled, transform/opacity only. */
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (finePointer && !prefersReducedMotion) {
    let tiltRaf = null;
    let lastPointer = null;
    cardStage.addEventListener('pointermove', (e) => {
      if ((e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen')) return;
      lastPointer = { x: e.clientX, y: e.clientY };
      if (tiltRaf !== null) return;
      tiltRaf = requestAnimationFrame(() => {
        tiltRaf = null;
        if (!lastPointer || !isCardOpen) return;
        const rect = cardStack.getBoundingClientRect();
        const rx = Math.max(-0.5, Math.min(0.5, (lastPointer.x - rect.left) / rect.width - 0.5));
        const ry = Math.max(-0.5, Math.min(0.5, (lastPointer.y - rect.top) / rect.height - 0.5));
        document.documentElement.style.setProperty('--tilt-y', `${(rx * 7).toFixed(2)}deg`);
        document.documentElement.style.setProperty('--tilt-x', `${(-ry * 5).toFixed(2)}deg`);
        cardStack.style.setProperty('--glare-x', `${((rx + 0.5) * 100).toFixed(1)}%`);
        cardStack.style.setProperty('--glare-y', `${((ry + 0.5) * 100).toFixed(1)}%`);
        cardStack.style.setProperty('--glare-opacity', '1');
      });
    }, { passive: true });
    cardStage.addEventListener('pointerleave', resetTilt);
  }

  /* Drag / swipe to view the opened card from other angles.
     Horizontal drag rotates Y, vertical drag rotates X; the angle holds
     after release (with a little inertia), double-tap resets. */
  (function initDragRotate() {
    let dragging = false;
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let startDragX = 0;
    let startDragY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastT = 0;
    let velY = 0;
    let velX = 0;
    let inertiaRaf = null;

    function stopInertia() {
      if (inertiaRaf !== null) cancelAnimationFrame(inertiaRaf);
      inertiaRaf = null;
    }
    function runInertia() {
      if (prefersReducedMotion) return;
      const step = () => {
        velY *= 0.90;
        velX *= 0.90;
        if (Math.abs(velY) < 0.01 && Math.abs(velX) < 0.01) {
          inertiaRaf = null;
          return;
        }
        setDrag(dragX + velX * 16, dragY + velY * 16);
        inertiaRaf = requestAnimationFrame(step);
      };
      inertiaRaf = requestAnimationFrame(step);
    }

    const dragTargets = [cardStack, envelope];
    dragTargets.forEach((target) => target.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      stopInertia();
      dragging = true;
      pointerId = e.pointerId;
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
      startDragX = dragX;
      startDragY = dragY;
      lastT = performance.now();
      velX = 0;
      velY = 0;
      target.classList.add('is-dragging');
      try { target.setPointerCapture(pointerId); } catch (_) {}
    }));

    dragTargets.forEach((target) => target.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const now = performance.now();
      const dt = Math.max(1, now - lastT);
      velY = Math.max(-1.2, Math.min(1.2, ((e.clientX - lastX) / dt) * 0.22));
      velX = (-(e.clientY - lastY) / dt) * 0.14;
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = now;
      setDrag(
        startDragX - (e.clientY - startY) * 0.14,
        startDragY + (e.clientX - startX) * 0.22
      );
    }, { passive: true }));

    function endDrag(e) {
      if (!dragging || (e && e.pointerId !== pointerId)) return;
      dragging = false;
      dragTargets.forEach((t) => t.classList.remove('is-dragging'));
      const moved = Math.hypot(lastX - startX, lastY - startY);
      if (moved > 8) suppressArtClickUntil = performance.now() + 350;
      runInertia();
    }
    dragTargets.forEach((t) => { t.addEventListener('pointerup', endDrag); t.addEventListener('pointercancel', endDrag); });
    dragTargets.forEach((t) => t.addEventListener('dblclick', () => {
      stopInertia();
      resetDrag();
      resetTilt();
    }));
  })();

  /* ======================================================================
     9. DOCK ACTIONS, IMAGE DRAWER & LIGHTBOX
     ====================================================================== */
  function updateScrollNavActive() {
    const atBottom = cardScroll.scrollTop > cardScroll.clientHeight * 0.25;
    btnTop.classList.toggle('is-active', !atBottom);
    btnBot.classList.toggle('is-active', atBottom);
  }

  cardScroll.addEventListener('scroll', updateScrollNavActive, { passive: true });
  const scrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';
  btnTop.addEventListener('click', () => cardScroll.scrollTo({ top: 0, behavior: scrollBehavior }));
  btnBot.addEventListener('click', () => cardScroll.scrollTo({ top: cardScroll.scrollHeight, behavior: scrollBehavior }));

  btnShuffle.addEventListener('click', () => {
    let next = currentCardIdx;
    if (CARDS.length > 1) {
      while (next === currentCardIdx) {
        next = Math.floor(Math.random() * CARDS.length);
      }
    }
    currentCardIdx = next;
    hasExplicitCard = true;
    manualDesign = null;
    resetDrag();
    writeUrlState();
    resolveSlot(currentCardIdx, false);
    schedulePreloadRemaining();
    playConfirmSound();
    renderCardContent(true);
    topSheen.classList.remove('is-sweeping');
    void topSheen.offsetWidth;
    topSheen.classList.add('is-sweeping');
  });


  document.getElementById('btnDesign').addEventListener('click', () => {
    const idx = DESIGN_ORDER.findIndex((d) => d.design === currentDesign);
    manualDesign = DESIGN_ORDER[(idx + 1) % DESIGN_ORDER.length].design;
    applyDesign();
    writeUrlState();
    const meta = DESIGN_ORDER.find((d) => d.design === manualDesign);
    showToast(`已切換設計 ${meta.label}，換一張時會自動配回插畫色調。`);
  });

  document.body.appendChild(moreMenu);
  function closeMoreMenu() {
    moreMenu.hidden = true;
    btnMore.setAttribute('aria-expanded', 'false');
  }
  function toggleMoreMenu() {
    const willOpen = moreMenu.hidden;
    moreMenu.hidden = !willOpen;
    btnMore.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) {
      const first = moreMenu.querySelector('button:not([hidden])');
      if (first) first.focus();
    }
  }
  btnMore.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMoreMenu();
  });
  document.addEventListener('click', (e) => {
    if (!moreMenu.hidden && !bottomDock.contains(e.target)) closeMoreMenu();
  });

  btnReplay.addEventListener('click', () => {
    closeMoreMenu();
    resetCardClosed();
    setTimeout(() => openCard3D(), motionDelay(80));
  });

  btnSound.addEventListener('click', () => {
    soundOn = !soundOn;
    btnSound.textContent = soundOn ? '音效：開' : '音效：關';
    btnSound.setAttribute('aria-pressed', String(soundOn));
    if (soundOn) playConfirmSound();
  });

  let musicOn = true;
  document.getElementById('btnMusic').addEventListener('click', (e) => {
    musicOn = !musicOn;
    e.currentTarget.textContent = musicOn ? '音樂：開' : '音樂：關';
    e.currentTarget.setAttribute('aria-pressed', String(musicOn));
    if (musicOn) startMusic(); else stopMusic();
  });
  document.getElementById('btnCloseCard').addEventListener('click', () => {
    closeMoreMenu();
    stopMusic();
    resetCardClosed();
    showToast('聖誕卡已合上，㩒封面可以再展開。');
  });

  btnRename.addEventListener('click', () => {
    closeMoreMenu();
    setStage('input');
    nameInput.value = hasRecipientName ? recipientName : '';
    setTimeout(() => nameInput.focus(), motionDelay(80));
  });

  function renderDrawerSlots() {
    // Status updates happen in the background; don't rebuild (or wipe a
    // half-typed URL) while the drawer is closed.
    if (!imgDrawer.classList.contains('is-open')) return;

    const typedUrls = {};
    slotList.querySelectorAll('.slot-url-input').forEach((inp) => {
      typedUrls[inp.dataset.slot] = inp.value;
    });
    const active = document.activeElement;
    const activeKey = active && slotList.contains(active)
      ? `${active.dataset.action || ''}:${active.dataset.slot || ''}`
      : '';

    slotList.innerHTML = '';
    CARDS.forEach((c, idx) => {
      const st = slotStates[idx];
      const card = document.createElement('div');
      card.className = 'slot-card';
      const statusCls = st.status === 'failed' ? 'err' : (st.status === 'probing' || st.status === 'idle' ? 'wait' : 'ok');
      const statusLabel =
        st.status === 'local' ? '本機覆蓋' :
        st.status === 'remote' ? '連線正常' :
        st.status === 'probing' ? '探測中…' :
        st.status === 'idle' ? '未載入' : '載入失敗';

      card.innerHTML = `
        <div class="slot-top">
          <span>${c.code} // ${c.id}</span>
          <span class="slot-status ${statusCls}">${statusLabel}</span>
        </div>
        <div class="slot-controls">
          <input class="slot-url-input" type="url" inputmode="url" placeholder="貼上 https 圖片直鏈…" data-slot="${idx}" aria-label="${c.code} 圖片直鏈" />
          <button class="mini-btn" type="button" data-action="apply-url" data-slot="${idx}">套用</button>
          <label class="mini-btn secondary" style="cursor:pointer;">
            匯入本機圖片
            <input type="file" accept="image/*" style="display:none;" data-action="upload-file" data-slot="${idx}" />
          </label>
          <button class="mini-btn secondary" type="button" data-action="retry-slot" data-slot="${idx}">重試</button>
        </div>
      `;
      slotList.appendChild(card);
      const urlInput = card.querySelector('.slot-url-input');
      if (typedUrls[idx]) urlInput.value = typedUrls[idx];
    });

    if (activeKey) {
      const [action, slot] = activeKey.split(':');
      const restore = action
        ? slotList.querySelector(`[data-action="${action}"][data-slot="${slot}"]`)
        : slotList.querySelector(`.slot-url-input[data-slot="${slot}"]`);
      if (restore && restore.type !== 'file') restore.focus();
    }

    slotList.querySelectorAll('[data-action="apply-url"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.dataset.slot);
        const inp = slotList.querySelector(`.slot-url-input[data-slot="${idx}"]`);
        const raw = inp ? inp.value.trim() : '';
        if (!raw) return;
        let url;
        try {
          url = new URL(raw);
          if (url.protocol !== 'https:') throw new Error('protocol');
        } catch (_) {
          showToast('請貼上有效的 https 圖片直鏈。');
          if (inp) inp.focus();
          return;
        }
        btn.disabled = true;
        btn.textContent = '驗證中…';
        try {
          await probeSingle(url.toString(), 8000);
        } catch (_) {
          btn.disabled = false;
          btn.textContent = '套用';
          showToast('這條連結載入不到圖片，未有套用。');
          return;
        }
        slotStates[idx].status = 'remote';
        slotStates[idx].url = url.toString();
        setCachedImgUrl(CARDS[idx].id, url.toString());
        await idbSet(idx, url.toString());
        updateImgUIIfCurrent(idx);
        updateDockWarn();
        renderDrawerSlots();
        showToast('圖片來源已更新。');
      });
    });

    slotList.querySelectorAll('[data-action="upload-file"]').forEach((inp) => {
      inp.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (!file) return;
        const idx = Number(inp.dataset.slot);
        try {
          const dataUrl = await processImageFile(file);
          slotStates[idx].status = 'local';
          slotStates[idx].url = dataUrl;
          await idbSet(idx, dataUrl);
          updateImgUIIfCurrent(idx);
          updateDockWarn();
          renderDrawerSlots();
          showToast('本機圖片已匯入並壓縮保存。');
        } catch (err) {
          showToast(err && err.message ? err.message : '圖片匯入失敗，請換一張再試。');
        }
      });
    });

    slotList.querySelectorAll('[data-action="retry-slot"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.slot);
        clearCachedImgUrl(CARDS[idx].id);
        resolveSlot(idx, true, true);
      });
    });
  }

  // Downscale + re-encode before IndexedDB so a 12MB phone photo does not
  // make every future visit slow.
  async function processImageFile(file) {
    if (!file.type || !file.type.startsWith('image/')) {
      throw new Error('請選擇圖片檔案。');
    }
    if (file.size > 20 * 1024 * 1024) {
      throw new Error('圖片太大，請選擇 20MB 以下的圖片。');
    }
    try {
      const bitmap = await createImageBitmap(file);
      const maxSide = 1600;
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      if (bitmap.close) bitmap.close();
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86));
      if (!blob) throw new Error('encode');
      return await blobToDataUrl(blob);
    } catch (_) {
      if (file.size > 4 * 1024 * 1024) {
        throw new Error('這張圖片無法壓縮，請先縮小至 4MB 以下再匯入。');
      }
      return blobToDataUrl(file);
    }
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('圖片讀取失敗，請再試一次。'));
      reader.readAsDataURL(blob);
    });
  }

  /* Accessible modal handling: Esc, focus trap, focus return. */
  let modalReturnFocus = null;
  function openModal(el, focusEl) {
    modalReturnFocus = document.activeElement;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    if (focusEl) setTimeout(() => focusEl.focus(), 30);
  }
  function closeModal(el) {
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
    if (modalReturnFocus && document.contains(modalReturnFocus)) {
      modalReturnFocus.focus();
    }
    modalReturnFocus = null;
  }
  function trapModalTab(e, el) {
    if (e.key !== 'Tab') return;
    const focusable = Array.from(
      el.querySelectorAll('button:not([disabled]):not([hidden]), input:not([type="file"]), [href], [tabindex]:not([tabindex="-1"])')
    ).filter((node) => node.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
  imgDrawer.addEventListener('keydown', (e) => trapModalTab(e, imgDrawer));
  lightbox.addEventListener('keydown', (e) => trapModalTab(e, lightbox));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (lightbox.classList.contains('is-open')) closeModal(lightbox);
    else if (imgDrawer.classList.contains('is-open')) closeModal(imgDrawer);
    else if (!moreMenu.hidden) {
      closeMoreMenu();
      btnMore.focus();
    }
  });

  function openDrawer() {
    closeMoreMenu();
    openModal(imgDrawer, document.getElementById('btnCloseDrawer'));
    renderDrawerSlots();
  }

  btnImgSrc.addEventListener('click', openDrawer);
  document.getElementById('btnOpenManager').addEventListener('click', openDrawer);
  document.getElementById('btnCloseDrawer').addEventListener('click', () => closeModal(imgDrawer));
  imgDrawer.addEventListener('click', (e) => {
    if (e.target === imgDrawer) closeModal(imgDrawer);
  });
  document.getElementById('btnRetryImg').addEventListener('click', () => {
    clearCachedImgUrl(CARDS[currentCardIdx].id);
    resolveSlot(currentCardIdx, true, true);
  });
  document.getElementById('btnResetAllImgs').addEventListener('click', async () => {
    await idbClearAll();
    CARDS.forEach((c) => clearCachedImgUrl(c.id));
    slotStates.forEach((st) => { st.status = 'idle'; st.url = ''; });
    preloadStarted = false;
    renderDrawerSlots();
    await probeAllSlots();
    renderDrawerSlots();
  });

  cardArtImg.addEventListener('click', () => {
    if (!isCardOpen) return;
    if (performance.now() < suppressArtClickUntil) return;
    if (!cardArtImg.src || cardArtImg.classList.contains('is-hidden')) return;
    lightboxImg.src = cardArtImg.src;
    openModal(lightbox, document.getElementById('lightboxClose'));
  });

  document.getElementById('lightboxClose').addEventListener('click', () => closeModal(lightbox));
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeModal(lightbox);
  });

  /* ======================================================================
     10. CARD MAKER (hug-man style): templates, custom text/font/ink,
         photo + voice, effects + music, wax/seal/frost/countdown,
         QR share, poem, gyro, memorial download, character stickers
     ====================================================================== */
  const STICKER_CROPS = [
    ['18% 38%', '50% 42%', '82% 38%'],
    ['22% 40%', '50% 44%', '78% 40%'],
    ['22% 40%', '50% 44%', '78% 40%'],
    ['24% 42%', '50% 46%', '76% 42%'],
    ['26% 44%', '50% 48%', '74% 44%']
  ];
  function layoutCoverBars() {
    const cover = document.querySelector('.cover-layout');
    const deco = document.querySelector('.cover-deco');
    const cap = document.querySelector('.cover-title-wrap');
    if (!cover || !deco || !cap || !cardArtImg.naturalWidth) return;
    const cw = cover.clientWidth;
    const ch = cover.clientHeight;
    const ratio = cardArtImg.naturalWidth / cardArtImg.naturalHeight;
    const shownH = Math.min(ch, cw / ratio);
    const shownW = Math.min(cw, ch * ratio);
    const leftoverY = (ch - shownH) / 2;
    const leftoverX = (cw - shownW) / 2;
    deco.classList.remove('is-vertical', 'is-horizontal');
    if (leftoverX >= 54) deco.classList.add('is-vertical');
    else if (leftoverY >= 34) deco.classList.add('is-horizontal');
    deco.classList.toggle('is-off', leftoverX < 54 && leftoverY < 34);
    cap.classList.toggle('is-off', leftoverY < 34);
  }
  cardArtImg.addEventListener('load', layoutCoverBars);
  window.addEventListener('resize', layoutCoverBars, { passive: true });
  function applyStickerArt(url) {
    layoutCoverBars();
    const pool = window.EF_STICKERS || {};
    const picks = ['admin-a', 'admin-b'].sort(() => Math.random() - 0.5);
    picks.push('tree');
    document.querySelectorAll('.sticker-stage [data-sticker]').forEach((el, i) => {
      const key = picks[i];
      if (!key || !pool[key]) { el.style.display = 'none'; return; }
      el.style.display = '';
      el.style.backgroundImage = `url("${pool[key]}")`;
      el.style.backgroundPosition = 'center';
    });
  }


  const TEMPLATES = {
    warm: { title: 'Merry Christmas', body: '雪落塔衛二，燈火正暖。\n願你呢個冬天，有人陪你飲熱朱古力，\n有好消息敲門，有好夢陪你瞓。\n聖誕快樂，新一年順順利利。' },
    friend: { title: 'Joy & Warmth', body: '老友，聖誕快樂！\n多謝你今年陪我笑、陪我癲。\n新一年繼續一齊打機、一齊食好西，\n友誼長存，唔准走數。' },
    lover: { title: 'With All My Love', body: '呢個聖誕，因為有你先完整。\n願往後每個冬天，\n都可以牽住你隻手，慢慢行。\n我愛你，聖誕快樂。' },
    teacher: { title: 'With Gratitude', body: '老師，聖誕快樂。\n多謝你今年嘅教導同包容，\n令我學識咗好多課本以外嘅嘢。\n祝你身體健康，桃李滿門。' },
    family: { title: 'Home & Warmth', body: '屋企人，聖誕快樂。\n有你哋喺度，邊度都係屋企。\n願新一年全家平安健康，\n日日都有熱飯同笑聲。' }
  };
  const POEMS = [
    '雪落無聲，燈火有情。\n願你歲歲平安，年年有餘。',
    '冬夜漫長，星光不負趕路人。\n聖誕快樂，願望成真。',
    '一爐暖火，一盞熱茶，\n一個掛念你嘅人，呢個就係聖誕。',
    '雪花落在肩上，\n好運落在你身上。',
    '願你嘅冬天唔凍，\n願你嘅心永遠有光。',
    '塔衛二嘅雪，跨越星海，\n只為同你講一句：聖誕快樂。',
    '鐘聲響起，願望起飛，\n飛去你心入面最想去嘅地方。',
    '寒冬入面最暖嘅，\n係有人記得你。'
  ];

  function encodeCustom() {
    const payload = {};
    if (custom.from) payload.f = custom.from;
    if (custom.title) payload.t = custom.title;
    if (custom.body) payload.b = custom.body;
    if (custom.font !== 'classic') payload.fo = custom.font;
    if (custom.ink) payload.i = custom.ink;
    if (custom.fx.join(',') !== 'snow') payload.fx = custom.fx;
    if (custom.music !== 'piano') payload.m = custom.music;
    if (custom.wax) payload.w = custom.wax;
    if (custom.seal) payload.s = custom.seal;
    if (custom.trick) payload.tr = custom.trick;
    if (custom.unlock) payload.u = custom.unlock;
    if (custom.photoId) payload.p = custom.photoId;
    if (custom.voiceId) payload.v = custom.voiceId;
    if (!Object.keys(payload).length) return '';
    try {
      return btoa(unescape(encodeURIComponent(JSON.stringify(payload))))
        .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (_) { return ''; }
  }
  function decodeCustomFromUrl() {
    try {
      const d = new URLSearchParams(window.location.search).get('d');
      if (!d) return;
      const json = decodeURIComponent(escape(atob(d.replace(/-/g, '+').replace(/_/g, '/'))));
      const p = JSON.parse(json);
      if (p.f) custom.from = String(p.f).slice(0, 24);
      if (p.t) custom.title = String(p.t).slice(0, 32);
      if (p.b) custom.body = String(p.b).slice(0, 240);
      if (p.fo) custom.font = p.fo;
      if (p.i) custom.ink = p.i;
      if (Array.isArray(p.fx) && p.fx.length) custom.fx = p.fx.slice(0, 6);
      if (p.m) custom.music = p.m;
      if (p.w) custom.wax = p.w;
      if (p.s) custom.seal = String(p.s).slice(0, 2);
      if (p.tr) custom.trick = p.tr;
      if (p.u) custom.unlock = p.u;
      if (p.p) custom.photoId = String(p.p).slice(0, 32);
      if (p.v) custom.voiceId = String(p.v).slice(0, 32);
    } catch (_) {}
  }

  function applyCustom() {
    document.body.dataset.font = custom.font;
    if (custom.ink) document.body.style.setProperty('--custom-ink', custom.ink);
    else document.body.style.removeProperty('--custom-ink');
    if (custom.wax) document.body.style.setProperty('--wax-color', custom.wax);
    const seal = document.getElementById('waxSeal');
    const sealChar = document.getElementById('sealChar');
    sealChar.textContent = custom.seal || '';
    seal.classList.toggle('has-char', Boolean(custom.seal));
    initSnow();
    updateCountdown();
    renderCardContent(false);
  }

  /* Countdown lock */
  let countdownTimer = null;
  function updateCountdown() {
    const box = document.getElementById('countdownBox');
    const timeEl = document.getElementById('countdownTime');
    const hint = document.getElementById('envHint');
    clearInterval(countdownTimer);
    const target = custom.unlock ? new Date(custom.unlock).getTime() : 0;
    if (!target || Date.now() >= target) {
      box.hidden = true;
      hint.textContent = '點擊火漆拆封 · 滑動旋轉360°';
      return;
    }
    box.hidden = false;
    hint.textContent = '時光倒數鎖封印中…';
    const tick = () => {
      const diff = target - Date.now();
      if (diff <= 0) { updateCountdown(); showToast('時間到，可以拆封啦！'); return; }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor(diff / 3600000) % 24;
      const m = Math.floor(diff / 60000) % 60;
      const sec = Math.floor(diff / 1000) % 60;
      timeEl.textContent = `${d ? d + '日 ' : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    };
    tick();
    countdownTimer = setInterval(tick, 1000);
  }

  /* Generative background music (WebAudio, public-domain carol motifs) */
  let musicTimer = null;
  let musicStep = 0;
  const MELODIES = {
    piano: { type: 'triangle', gain: 0.05, tempo: 430, notes: [659, 659, 659, 659, 659, 659, 659, 784, 523, 587, 659, 698, 698, 698, 698, 659, 659, 659, 659, 587, 587, 659, 587, 784] },
    box: { type: 'sine', gain: 0.045, tempo: 520, notes: [1318, 1318, 1318, 1318, 1318, 1318, 1318, 1568, 1046, 1174, 1318, 1396, 1396, 1396, 1396, 1318, 1318, 1318, 1318, 1174, 1174, 1318, 1174, 1568] },
    jazz: { type: 'sine', gain: 0.04, tempo: 560, notes: [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1046, 987, 880, 784, 659, 587, 523, 587, 659, 523, 0, 392, 0] }
  };
  function stopMusic() {
    clearInterval(musicTimer);
    musicTimer = null;
  }
  function startMusic() {
    stopMusic();
    if (!soundOn || custom.music === 'off' || !MELODIES[custom.music]) return;
    const mel = MELODIES[custom.music];
    musicTimer = setInterval(() => {
      if (document.hidden) return;
      const freq = mel.notes[musicStep % mel.notes.length];
      musicStep++;
      if (freq) playTone(freq, 0, 1.1, mel.gain, mel.type);
      if (musicStep % 4 === 0) playTone(mel.notes[0] / 2, 0, 1.6, mel.gain * 0.55, 'sine');
    }, mel.tempo);
  }

  /* Frost wipe reveal */
  let frostDone = false;
  function maybeStartFrost() {
    const layer = document.getElementById('frostLayer');
    if (custom.trick !== 'frost' || frostDone) { layer.hidden = true; return; }
    layer.hidden = false;
    layer.classList.remove('is-clear');
    layer.style.maskImage = '';
    layer.style.webkitMaskImage = '';
    const points = [];
    const wipe = (e) => {
      const rect = layer.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      points.push(`radial-gradient(circle 64px at ${x}% ${y}%, transparent 62px, #000 78px)`);
      if (points.length > 42) points.shift();
      const mask = points.join(', ');
      layer.style.maskImage = mask;
      layer.style.webkitMaskImage = mask;
      layer.style.maskComposite = 'intersect';
      layer.style.webkitMaskComposite = 'source-in';
      if (points.length > 34) clearFrost();
    };
    layer.onpointermove = (e) => { if (e.buttons || e.pointerType === 'touch') wipe(e); };
    layer.onpointerdown = wipe;
  }
  function clearFrost() {
    const layer = document.getElementById('frostLayer');
    frostDone = true;
    layer.classList.add('is-clear');
    setTimeout(() => { layer.hidden = true; }, 550);
    spawnBurst();
  }
  document.getElementById('btnDefrost').addEventListener('click', clearFrost);

  /* Maker drawer wiring */
  const makerDrawer = document.getElementById('makerDrawer');
  const shareDrawer = document.getElementById('shareDrawer');
  const poemDrawer = document.getElementById('poemDrawer');
  const $ = (id) => document.getElementById(id);

  function syncMakerUI() {
    $('mkTo').value = recipientName === '指揮官' ? '' : recipientName;
    $('mkFrom').value = custom.from;
    $('mkTitle').value = custom.title;
    $('mkBody').value = custom.body;
    $('mkSeal').value = custom.seal;
    $('mkUnlock').value = custom.unlock ? custom.unlock.slice(0, 16) : '';
    document.querySelectorAll('#mkFonts .maker-opt').forEach((b) => b.classList.toggle('is-active', b.dataset.font === custom.font));
    document.querySelectorAll('#mkInks .maker-opt').forEach((b) => b.classList.toggle('is-active', b.dataset.ink === custom.ink));
    document.querySelectorAll('#mkFx .maker-opt').forEach((b) => b.classList.toggle('is-active', custom.fx.includes(b.dataset.fx)));
    document.querySelectorAll('#mkMusic .maker-opt').forEach((b) => b.classList.toggle('is-active', b.dataset.music === custom.music));
    document.querySelectorAll('#mkWax .maker-opt').forEach((b) => b.classList.toggle('is-active', b.dataset.wax === custom.wax));
    document.querySelectorAll('#mkTrick .maker-opt').forEach((b) => b.classList.toggle('is-active', b.dataset.trick === custom.trick));
    document.querySelectorAll('#makerDesigns .maker-opt').forEach((b) => b.classList.toggle('is-active', (manualDesign || 'auto') === b.dataset.designOpt));
    renderMakerCards();
  }
  function renderMakerCards() {
    const wrap = $('makerCards');
    wrap.innerHTML = '';
    CARDS.forEach((card, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'maker-card' + (i === currentCardIdx ? ' is-active' : '');
      const thumb = document.createElement('div');
      thumb.className = 'maker-thumb';
      const st = slotStates[i];
      if (st && st.url) thumb.style.backgroundImage = `url("${st.url}")`;
      else thumb.style.backgroundImage = `url("${buildCandidates(card.id)[0]}")`;
      const name = document.createElement('span');
      name.className = 'maker-card-name';
      name.textContent = `${card.code} · ${DESIGN_BY_CARD[i].label}`;
      btn.appendChild(thumb);
      btn.appendChild(name);
      btn.addEventListener('click', () => {
        currentCardIdx = i;
        hasExplicitCard = true;
        manualDesign = null;
        resetDrag();
        resolveSlot(i, false);
        renderCardContent(false);
        writeUrlState();
        syncMakerUI();
      });
      wrap.appendChild(btn);
    });
  }
  function openMaker() {
    closeMoreMenu();
    syncMakerUI();
    openModal(makerDrawer, $('btnCloseMaker'));
  }
  $('btnMaker').addEventListener('click', openMaker);
  $('btnCloseMaker').addEventListener('click', () => closeModal(makerDrawer));
  makerDrawer.addEventListener('click', (e) => { if (e.target === makerDrawer) closeModal(makerDrawer); });
  document.querySelectorAll('.maker-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.maker-tab').forEach((t) => t.classList.toggle('is-active', t === tab));
      document.querySelectorAll('.maker-page').forEach((pg) => pg.classList.toggle('is-active', pg.dataset.page === tab.dataset.tab));
    });
  });
  document.querySelectorAll('#makerDesigns .maker-opt').forEach((b) => {
    b.addEventListener('click', () => {
      manualDesign = b.dataset.designOpt === 'auto' ? null : b.dataset.designOpt;
      applyDesign();
      writeUrlState();
      syncMakerUI();
    });
  });
  $('tplSelect').addEventListener('change', (e) => {
    const tpl = TEMPLATES[e.target.value];
    if (!tpl) return;
    custom.title = tpl.title;
    custom.body = tpl.body;
    $('mkTitle').value = tpl.title;
    $('mkBody').value = tpl.body;
    applyCustom();
    writeUrlState();
  });
  $('mkTo').addEventListener('input', (e) => {
    const val = e.target.value.trim().slice(0, 24);
    if (val) {
      recipientName = val;
      hasRecipientName = true;
      nameInput.value = val;
      updateRecipientLabels();
      renderCardContent(false);
      writeUrlState();
    }
  });
  $('mkFrom').addEventListener('input', (e) => { custom.from = e.target.value.trim().slice(0, 24); applyCustom(); writeUrlState(); });
  $('mkTitle').addEventListener('input', (e) => { custom.title = e.target.value.trim().slice(0, 32); applyCustom(); writeUrlState(); });
  $('mkBody').addEventListener('input', (e) => { custom.body = e.target.value.slice(0, 240); applyCustom(); writeUrlState(); });
  $('mkSeal').addEventListener('input', (e) => { custom.seal = e.target.value.trim().slice(0, 2); applyCustom(); writeUrlState(); });
  $('mkUnlock').addEventListener('change', (e) => {
    custom.unlock = e.target.value ? new Date(e.target.value).toISOString() : '';
    applyCustom();
    writeUrlState();
  });
  $('btnClearUnlock').addEventListener('click', () => {
    custom.unlock = '';
    $('mkUnlock').value = '';
    applyCustom();
    writeUrlState();
    showToast('倒數鎖已清除，可以立即拆封。');
  });
  document.querySelectorAll('#mkFonts .maker-opt').forEach((b) => b.addEventListener('click', () => { custom.font = b.dataset.font; applyCustom(); writeUrlState(); syncMakerUI(); }));
  document.querySelectorAll('#mkInks .maker-opt').forEach((b) => b.addEventListener('click', () => { custom.ink = b.dataset.ink; applyCustom(); writeUrlState(); syncMakerUI(); }));
  document.querySelectorAll('#mkFx .maker-opt').forEach((b) => b.addEventListener('click', () => {
    const fx = b.dataset.fx;
    custom.fx = custom.fx.includes(fx) ? custom.fx.filter((x) => x !== fx) : [...custom.fx, fx];
    if (!custom.fx.length) custom.fx = ['snow'];
    applyCustom();
    writeUrlState();
    syncMakerUI();
  }));
  document.querySelectorAll('#mkMusic .maker-opt').forEach((b) => b.addEventListener('click', () => {
    custom.music = b.dataset.music;
    startMusic();
    writeUrlState();
    syncMakerUI();
  }));
  document.querySelectorAll('#mkWax .maker-opt').forEach((b) => b.addEventListener('click', () => { custom.wax = b.dataset.wax; applyCustom(); writeUrlState(); syncMakerUI(); }));
  document.querySelectorAll('#mkTrick .maker-opt').forEach((b) => b.addEventListener('click', () => {
    custom.trick = b.dataset.trick;
    frostDone = false;
    writeUrlState();
    syncMakerUI();
  }));
  $('btnMakerPreview').addEventListener('click', () => {
    closeModal(makerDrawer);
    resetCardClosed();
    resetEnvelope();
    isEnvelopeBusy = false;
    setStage('envelope');
    updateCountdown();
    showToast('全螢幕預覽：拆開信封睇下效果。');
  });
  $('btnMakerShare').addEventListener('click', () => {
    closeModal(makerDrawer);
    openShareModal();
  });

  const MEDIA_API = 'https://endfield-card-media.homanho234.workers.dev';
  async function uploadMedia(type, dataUrl) {
    try {
      const r = await fetch(`${MEDIA_API}/upload`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, data: dataUrl })
      });
      if (!r.ok) return '';
      const j = await r.json();
      return j.id || '';
    } catch (_) { return ''; }
  }
  async function fetchMedia(id) {
    try {
      const r = await fetch(`${MEDIA_API}/m/${encodeURIComponent(id)}`);
      if (!r.ok) return '';
      const j = await r.json();
      return j.data || '';
    } catch (_) { return ''; }
  }
  async function restoreSharedMedia() {
    if (custom.photoId) {
      const data = await fetchMedia(custom.photoId);
      if (data) { $('polaroidImg').src = data; $('polaroid').hidden = false; }
    }
    if (custom.voiceId) {
      const data = await fetchMedia(custom.voiceId);
      if (data) { $('voiceAudio').src = data; $('voiceBar').hidden = false; }
    }
  }

  /* Photo polaroid (shared via cloud media) */
  function restorePhoto() {
    try {
      const data = localStorage.getItem('ef_xmas_photo');
      if (data) {
        $('polaroidImg').src = data;
        $('polaroid').hidden = false;
      }
    } catch (_) {}
  }
  $('mkPhoto').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast('相片要 5MB 以下。'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 720 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL('image/jpeg', 0.82);
        $('polaroidImg').src = data;
        $('polaroid').hidden = false;
        try { localStorage.setItem('ef_xmas_photo', data); } catch (_) {}
        showToast('相片已貼上，上載緊去分享連結…');
        uploadMedia('photo', data).then((id) => {
          if (id) { custom.photoId = id; writeUrlState(); showToast('相片已加入分享連結，收件人睇得到。'); }
          else showToast('相片上載失敗，只會喺呢部機顯示。');
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
  $('btnRemovePhoto').addEventListener('click', () => {
    $('polaroid').hidden = true;
    $('polaroidImg').removeAttribute('src');
    custom.photoId = '';
    try { localStorage.removeItem('ef_xmas_photo'); } catch (_) {}
  });

  /* Voice blessing (local only, max 15s) */
  let recorder = null;
  let recordChunks = [];
  let recordTimer = null;
  $('btnRecord').addEventListener('click', async () => {
    if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      showToast('呢個瀏覽器唔支援錄音。');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordChunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => recordChunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        clearTimeout(recordTimer);
        const blob = new Blob(recordChunks, { type: recorder.mimeType || 'audio/webm' });
        $('voiceAudio').src = URL.createObjectURL(blob);
        $('voiceBar').hidden = false;
        const vr = new FileReader();
        vr.onload = () => uploadMedia('voice', vr.result).then((id) => {
          if (id) { custom.voiceId = id; writeUrlState(); showToast('語音已加入分享連結，收件人聽得到。'); }
          else showToast('語音上載失敗，只會喺呢部機播放。');
        });
        vr.readAsDataURL(blob);
        $('btnRecord').textContent = '● 重新錄音';
        $('recordNote').textContent = '已錄製，內頁可播放';
      };
      recorder.start();
      $('btnRecord').textContent = '■ 停止錄音';
      $('recordNote').textContent = '錄音中…最長 15 秒';
      recordTimer = setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, 15000);
    } catch (_) {
      showToast('拎唔到麥克風權限。');
    }
  });
  $('voicePlay').addEventListener('click', () => {
    const audio = $('voiceAudio');
    if (audio.paused) { audio.play(); $('voicePlay').textContent = '❚❚'; }
    else { audio.pause(); $('voicePlay').textContent = '▶'; }
  });
  $('voiceAudio').addEventListener('ended', () => { $('voicePlay').textContent = '▶'; });

  /* Share modal with QR */
  function openShareModal() {
    writeUrlState();
    const url = buildShareUrl();
    $('shareLink').value = url;
    $('btnWhatsApp').href = `https://wa.me/?text=${encodeURIComponent(`${recipientName}，來自塔衛二的冬日訊號已送達，拆開你的聖誕卡吧。 ${url}`)}`;
    const box = $('qrBox');
    box.innerHTML = '';
    if (window.QRCode) {
      try {
        new window.QRCode(box, { text: url, width: 220, height: 220, correctLevel: window.QRCode.CorrectLevel.M });
      } catch (_) { box.textContent = 'QR 生成失敗，請用連結分享。'; }
    } else {
      box.textContent = 'QR 元件載入中，請用連結分享。';
    }
    openModal(shareDrawer, $('btnCloseShare'));
  }
  $('btnCloseShare').addEventListener('click', () => closeModal(shareDrawer));
  shareDrawer.addEventListener('click', (e) => { if (e.target === shareDrawer) closeModal(shareDrawer); });
  $('btnCopyLink').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('shareLink').value);
      showToast('專屬連結已複製。');
    } catch (_) {
      $('shareLink').select();
      showToast('請手動複製連結。');
    }
  });
  btnShare.addEventListener('click', openShareModal);

  function downloadCanvas(canvas, filename) {
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = filename;
    a.click();
  }
  async function drawMemorialCanvas(withQr) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    const designBg = { a: '#F6E7D2', b: '#E8EEF0', c: '#1A120B' }[currentDesign] || '#F6E7D2';
    const designInk = currentDesign === 'c' ? '#F5E9D2' : '#1C1C1C';
    ctx.fillStyle = designBg;
    ctx.fillRect(0, 0, 1080, 1350);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = cardArtImg.src;
      });
      const scale = Math.max(1080 / img.width, 860 / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (1080 - w) / 2, (860 - h) / 2, w, h);
    } catch (_) {}
    ctx.fillStyle = designInk;
    ctx.textAlign = 'center';
    ctx.font = '800 64px Saira, sans-serif';
    ctx.fillText((custom.title || 'MERRY CHRISTMAS').toUpperCase(), 540, 960);
    ctx.font = '700 34px sans-serif';
    ctx.fillText(`TO // ${recipientName}`, 540, 1030);
    ctx.font = '400 28px sans-serif';
    const lines = custom.body ? custom.body.split('\n').filter(Boolean).slice(0, 3) : CARDS[currentCardIdx].lines.slice(0, 3);
    lines.forEach((line, i) => ctx.fillText(line, 540, 1100 + i * 44));
    if (withQr) {
      const qrImg = $('qrBox').querySelector('img, canvas');
      if (qrImg) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(830, 1060, 210, 210);
        ctx.drawImage(qrImg, 840, 1070, 190, 190);
      }
    }
    ctx.font = '700 24px Saira, sans-serif';
    ctx.fillText('ENDFIELD // 2026.12', 540, 1300);
    return canvas;
  }
  $('btnMemorial').addEventListener('click', async () => {
    downloadCanvas(await drawMemorialCanvas(false), 'endfield-christmas-card.png');
    showToast('紀念圖片已下載。');
  });
  $('btnQrPoster').addEventListener('click', async () => {
    downloadCanvas(await drawMemorialCanvas(true), 'endfield-christmas-qr-poster.png');
    showToast('QR 海報已下載。');
  });
  $('btnDownload').addEventListener('click', async () => {
    closeMoreMenu();
    downloadCanvas(await drawMemorialCanvas(false), 'endfield-christmas-card.png');
  });
  $('btnViewArt').addEventListener('click', () => {
    closeMoreMenu();
    if (cardArtImg.src) {
      lightboxImg.src = cardArtImg.src;
      openModal(lightbox, document.getElementById('lightboxClose'));
    }
  });

  /* Winter poem */
  let currentPoem = '';
  function drawPoem() {
    currentPoem = POEMS[Math.floor(Math.random() * POEMS.length)];
    $('poemText').textContent = currentPoem;
  }
  $('btnPoem').addEventListener('click', () => {
    closeMoreMenu();
    drawPoem();
    openModal(poemDrawer, $('btnClosePoem'));
  });
  $('btnPoemAgain').addEventListener('click', drawPoem);
  $('btnClosePoem').addEventListener('click', () => closeModal(poemDrawer));
  poemDrawer.addEventListener('click', (e) => { if (e.target === poemDrawer) closeModal(poemDrawer); });
  $('btnPoemDownload').addEventListener('click', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = currentDesign === 'c' ? '#1A120B' : '#FBF1E2';
    ctx.fillRect(0, 0, 640, 960);
    ctx.fillStyle = '#FF00F0'; ctx.fillRect(0, 0, 214, 8);
    ctx.fillStyle = '#FFFA00'; ctx.fillRect(214, 0, 212, 8);
    ctx.fillStyle = '#00FFA2'; ctx.fillRect(426, 0, 214, 8);
    ctx.fillStyle = currentDesign === 'c' ? '#F5E9D2' : '#1C1C1C';
    ctx.textAlign = 'center';
    ctx.font = '700 26px Saira, sans-serif';
    ctx.fillText('// WINTER POEM', 320, 130);
    ctx.font = '700 40px serif';
    currentPoem.split('\n').forEach((line, i) => ctx.fillText(line, 320, 380 + i * 84));
    ctx.font = '700 24px Saira, sans-serif';
    ctx.fillText('ENDFIELD // 2026.12', 320, 850);
    downloadCanvas(canvas, 'winter-poem-bookmark.png');
  });

  /* Gyroscope 3D */
  let gyroOn = false;
  $('btnGyro').addEventListener('click', async () => {
    closeMoreMenu();
    if (gyroOn) {
      gyroOn = false;
      $('btnGyro').textContent = '體感3D'; document.querySelectorAll('[data-gyro-proxy]').forEach((b) => { b.textContent = '體感3D'; });
      $('btnGyro').setAttribute('aria-pressed', 'false');
      resetTilt();
      return;
    }
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') { showToast('未獲體感權限。'); return; }
      }
      gyroOn = true;
      $('btnGyro').textContent = '體感3D ✓'; document.querySelectorAll('[data-gyro-proxy]').forEach((b) => { b.textContent = '體感3D ✓'; });
      $('btnGyro').setAttribute('aria-pressed', 'true');
      showToast('體感3D 已開，傾斜手機睇卡片角度。');
    } catch (_) {
      showToast('呢部裝置唔支援體感3D。');
    }
  });
  document.querySelectorAll('[data-gyro-proxy]').forEach((b) => b.addEventListener('click', () => $('btnGyro').click()));
  window.addEventListener('deviceorientation', (e) => {
    if (!gyroOn || e.gamma === null) return;
    const ry = Math.max(-16, Math.min(16, e.gamma * 0.45));
    const rx = Math.max(-10, Math.min(10, ((e.beta || 45) - 45) * -0.3));
    document.documentElement.style.setProperty('--tilt-y', `${ry.toFixed(2)}deg`);
    document.documentElement.style.setProperty('--tilt-x', `${rx.toFixed(2)}deg`);
    cardStack.style.setProperty('--glare-opacity', '1');
  }, { passive: true });

  /* ======================================================================
     11. INITIALIZATION
     ====================================================================== */
  if (DEBUG) {
    btnImgSrc.hidden = false;
    document.getElementById('btnOpenManager').hidden = false;
  }

  resizeCanvases();
  initSnow();
  startParticles();

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeCanvases();
      initSnow();
    }, 150);
  }, { passive: true });

  const initialName = readUrlName();
  const initialCard = readUrlCard();
  manualDesign = readUrlDesign();
  if (initialCard >= 0) {
    currentCardIdx = initialCard;
    hasExplicitCard = true;
  } else if (initialName) {
    currentCardIdx = cardIndexForName(initialName);
  }

  decodeCustomFromUrl();
  restoreSharedMedia();
  applyDesign();
  applyCustom();
  restorePhoto();
  if (initialName) {
    recipientName = initialName;
    hasRecipientName = true;
    nameInput.value = initialName;
    updateRecipientLabels();
    writeUrlState();
    resolveSlot(currentCardIdx, false);
    setStage('envelope');
  } else {
    setStage('input');
    // A shared link already fixes the card, so it can load while typing.
    if (hasExplicitCard) resolveSlot(currentCardIdx, false);
  }
})();
