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
     1. HARDCODED 5 CARDS & ENDFIELD BLESSINGS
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
    { design: 'b', tint: 'mint', label: '02 冷庫' }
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
    for (let i = 0; i < count; i++) {
      flakes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.9 + Math.random() * 2.1,
        vx: -0.25 + Math.random() * 0.5,
        vy: 0.35 + Math.random() * 0.85,
        a: 0.2 + Math.random() * 0.45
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
    if (!pauseSnow) flakes.forEach((f) => {
      f.x += f.vx;
      f.y += f.vy;
      if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w; }
      if (f.x < -6) f.x = w + 6;
      if (f.x > w + 6) f.x = -6;
      ambCtx.globalAlpha = f.a;
      ambCtx.fillStyle = '#F5EFE3';
      ambCtx.beginPath();
      ambCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ambCtx.fill();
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
    card.lines.forEach((line, i) => {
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
    waxSeal.classList.remove('is-pressed', 'is-popped');
    envFlap.classList.remove('is-open', 'is-behind');
    envCardSlip.classList.remove('is-gliding');
  }

  function openEnvelope() {
    if (isEnvelopeBusy) return;
    isEnvelopeBusy = true;
    playUnsealSound();
    waxSeal.classList.add('is-pressed');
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
    cardStack.style.setProperty('--tilt-x', '0deg');
    cardStack.style.setProperty('--tilt-y', '0deg');
    cardStack.style.setProperty('--glare-opacity', '0');
  }

  let dragX = 0;
  let dragY = 0;
  let suppressArtClickUntil = 0;
  function setDrag(x, y) {
    dragX = Math.max(-20, Math.min(20, x));
    dragY = Math.max(-42, Math.min(42, y));
    cardStack.style.setProperty('--drag-x', `${dragX.toFixed(2)}deg`);
    cardStack.style.setProperty('--drag-y', `${dragY.toFixed(2)}deg`);
    cardStack.style.setProperty('--edge-opacity', String(Math.min(1, Math.abs(dragY) / 22)));
    cardStack.style.setProperty('--glare-x', `${50 + dragY * 1.1}%`);
    cardStack.style.setProperty('--glare-y', `${50 - dragX * 1.4}%`);
    cardStack.style.setProperty('--glare-opacity', Math.abs(dragY) > 2 || Math.abs(dragX) > 2 ? '1' : '0');
  }
  function resetDrag() {
    setDrag(0, 0);
  }

  function resetCardClosed() {
    resetTilt();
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
    if (isCardOpen || isAnimating) return;
    isAnimating = true;
    pauseSnow = true;
    playOpenChord();

    cardStack.classList.add('is-dipping');
    setTimeout(() => {
      cardStack.classList.remove('is-dipping', 'is-closed');
      cardStack.classList.add('is-opening');
      shockRing1.classList.add('is-firing');
      shockRing2.classList.add('is-firing');
      spawnBurst();

      // Hard midpoint swap guarantees ZERO mirrored cover bleed
      setTimeout(() => {
        lidHinge.classList.add('is-past-mid');
      }, motionDelay(420));

      setTimeout(() => {
        cardStack.classList.remove('is-opening');
        cardStack.classList.add('is-open');
        isCardOpen = true;
        isAnimating = false;
        pauseSnow = false;
        topSheen.classList.add('is-sweeping');
        botSheen.classList.add('is-sweeping');
        bottomDock.classList.add('is-visible');
        scrambleTo(botRecipient, `TO // ${recipientName}`, 520);
        renderCardContent(true);
        updateScrollNavActive();
        schedulePreloadRemaining();
      }, motionDelay(1060));
    }, motionDelay(140));
  }

  cardCover.addEventListener('click', openCard3D);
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
      if (!isCardOpen || (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen')) return;
      lastPointer = { x: e.clientX, y: e.clientY };
      if (tiltRaf !== null) return;
      tiltRaf = requestAnimationFrame(() => {
        tiltRaf = null;
        if (!lastPointer || !isCardOpen) return;
        const rect = cardStack.getBoundingClientRect();
        const rx = Math.max(-0.5, Math.min(0.5, (lastPointer.x - rect.left) / rect.width - 0.5));
        const ry = Math.max(-0.5, Math.min(0.5, (lastPointer.y - rect.top) / rect.height - 0.5));
        cardStack.style.setProperty('--tilt-y', `${(rx * 7).toFixed(2)}deg`);
        cardStack.style.setProperty('--tilt-x', `${(-ry * 5).toFixed(2)}deg`);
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
        velY *= 0.94;
        velX *= 0.94;
        if (Math.abs(velY) < 0.01 && Math.abs(velX) < 0.01) {
          inertiaRaf = null;
          return;
        }
        setDrag(dragX + velX * 16, dragY + velY * 16);
        inertiaRaf = requestAnimationFrame(step);
      };
      inertiaRaf = requestAnimationFrame(step);
    }

    cardStack.addEventListener('pointerdown', (e) => {
      if (!isCardOpen) return;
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
      cardStack.classList.add('is-dragging');
      try { cardStack.setPointerCapture(pointerId); } catch (_) {}
    });

    cardStack.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const now = performance.now();
      const dt = Math.max(1, now - lastT);
      velY = ((e.clientX - lastX) / dt) * 0.22;
      velX = (-(e.clientY - lastY) / dt) * 0.14;
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = now;
      setDrag(
        startDragX - (e.clientY - startY) * 0.14,
        startDragY + (e.clientX - startX) * 0.22
      );
    }, { passive: true });

    function endDrag(e) {
      if (!dragging || (e && e.pointerId !== pointerId)) return;
      dragging = false;
      cardStack.classList.remove('is-dragging');
      const moved = Math.hypot(lastX - startX, lastY - startY);
      if (moved > 8) suppressArtClickUntil = performance.now() + 350;
      runInertia();
    }
    cardStack.addEventListener('pointerup', endDrag);
    cardStack.addEventListener('pointercancel', endDrag);
    cardStack.addEventListener('dblclick', () => {
      stopInertia();
      resetDrag();
      resetTilt();
    });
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

  btnShare.addEventListener('click', shareCard);

  document.getElementById('btnDesign').addEventListener('click', () => {
    const idx = DESIGN_ORDER.findIndex((d) => d.design === currentDesign);
    manualDesign = DESIGN_ORDER[(idx + 1) % DESIGN_ORDER.length].design;
    applyDesign();
    writeUrlState();
    const meta = DESIGN_ORDER.find((d) => d.design === manualDesign);
    showToast(`已切換設計 ${meta.label}，換一張時會自動配回插畫色調。`);
  });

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
     10. INITIALIZATION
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

  applyDesign();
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
