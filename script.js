(function () {
  'use strict';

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

  function buildCandidates(id) {
    const encPng = encodeURIComponent(`https://i.meee.com.tw/${id}.png`);
    const encJpg = encodeURIComponent(`https://i.meee.com.tw/${id}.jpg`);
    return [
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
      ],
      [
        `https://wsrv.nl/?url=${encPng}&output=png`,
        `https://wsrv.nl/?url=${encJpg}&output=jpg`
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
    status: 'probing',
    url: '',
    id: c.id
  }));

  function probeSingle(url, timeoutMs = 5500) {
    return new Promise((resolve, reject) => {
      let done = false;
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.decoding = 'async';
      const timer = setTimeout(() => {
        if (!done) { done = true; img.src = ''; reject(new Error('timeout')); }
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
  }

  function raceWave(urls) {
    return new Promise((resolve, reject) => {
      let fails = 0;
      let resolved = false;
      urls.forEach((u) => {
        probeSingle(u, 5500).then((okUrl) => {
          if (!resolved) { resolved = true; resolve(okUrl); }
        }).catch(() => {
          fails++;
          if (fails === urls.length && !resolved) reject(new Error('wave failed'));
        });
      });
    });
  }

  async function resolveSlot(idx, skipLocal = false) {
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
        return;
      }
    }

    const waves = buildCandidates(CARDS[idx].id);
    for (let w = 0; w < waves.length; w++) {
      try {
        const ok = await raceWave(waves[w]);
        slotStates[idx].status = 'remote';
        slotStates[idx].url = ok;
        updateImgUIIfCurrent(idx);
        updateDockWarn();
        renderDrawerSlots();
        return;
      } catch (_) {}
    }

    slotStates[idx].status = 'failed';
    slotStates[idx].url = '';
    updateImgUIIfCurrent(idx);
    updateDockWarn();
    renderDrawerSlots();
  }

  function probeAllSlots() {
    CARDS.forEach((_, idx) => resolveSlot(idx, false));
  }

  /* ======================================================================
     4. PROCEDURAL SVG TOPOGRAPHIC CONTOURS (stroke-opacity="1")
     ====================================================================== */
  function buildContours(w, h, seed) {
    const peaks = [
      { cx: w * (0.24 + ((seed * 13) % 10) * 0.01), cy: h * (0.42 + ((seed * 7) % 8) * 0.01), rx: w * 0.34, ry: h * 0.48 },
      { cx: w * (0.78 - ((seed * 11) % 10) * 0.01), cy: h * (0.6 - ((seed * 5) % 8) * 0.01), rx: w * 0.3, ry: h * 0.42 }
    ];
    const rings = [0.22, 0.36, 0.5, 0.66, 0.82, 0.98];
    let paths = '';
    peaks.forEach((p, pi) => {
      rings.forEach((s, si) => {
        const n = 28;
        const pts = [];
        for (let i = 0; i < n; i++) {
          const a = (Math.PI * 2 * i) / n;
          const wob = 1 + 0.09 * Math.sin(a * 3 + seed + pi * 1.7 + si * 0.24) + 0.045 * Math.cos(a * 5 - seed * 0.8);
          pts.push([p.cx + Math.cos(a) * p.rx * s * wob, p.cy + Math.sin(a) * p.ry * s * wob]);
        }
        let d = '';
        for (let i = 0; i < n; i++) {
          const c = pts[i];
          const nx = pts[(i + 1) % n];
          const mx = (c[0] + nx[0]) / 2;
          const my = (c[1] + nx[1]) / 2;
          if (i === 0) {
            const pv = pts[n - 1];
            d += `M ${((pv[0] + c[0]) / 2).toFixed(1)},${((pv[1] + c[1]) / 2).toFixed(1)} `;
          }
          d += `Q ${c[0].toFixed(1)},${c[1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)} `;
        }
        d += 'Z';
        paths += `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1" stroke-opacity="1" />`;
      });
    });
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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = 0; i < 42; i++) {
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

  function tickParticles() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    ambCtx.clearRect(0, 0, w, h);
    flakes.forEach((f) => {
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

    burstCtx.clearRect(0, 0, w, h);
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
    requestAnimationFrame(tickParticles);
  }

  /* ======================================================================
     7. STATE, URL SYNC & SCRAMBLE DECODE
     ====================================================================== */
  let recipientName = '指揮官';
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
  const btnImgSrc = document.getElementById('btnImgSrc');

  const btnTop = document.getElementById('btnTop');
  const btnBot = document.getElementById('btnBot');
  const btnShuffle = document.getElementById('btnShuffle');
  const btnReplay = document.getElementById('btnReplay');
  const btnSound = document.getElementById('btnSound');
  const btnRename = document.getElementById('btnRename');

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

  function writeUrlName(name) {
    const enc = encodeURIComponent(name);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('name', name);
      window.history.pushState({ name }, '', url.toString());
    } catch (_) {
      try {
        window.location.hash = `name=${enc}`;
      } catch (__) {}
    }
  }

  function setStage(stage) {
    document.body.setAttribute('data-stage', stage);
    pageName.classList.toggle('is-active', stage === 'input');
    envStage.classList.toggle('is-active', stage === 'envelope');
    cardStage.classList.toggle('is-active', stage === 'card');
    if (stage !== 'card') {
      bottomDock.classList.remove('is-visible');
    }
  }

  function updateRecipientLabels() {
    envToName.textContent = `TO: ${recipientName}`;
    coverSub.textContent = `TO // ${recipientName}`;
    botRecipient.textContent = `TO // ${recipientName}`;
  }

  function scrambleTo(el, finalText, duration = 420) {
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
    cardCode.textContent = card.code;
    botBlessing.innerHTML = '';
    card.lines.forEach((line, i) => {
      const p = document.createElement('p');
      p.className = 'blessing-line';
      p.textContent = line;
      botBlessing.appendChild(p);
      if (animateReveal) {
        setTimeout(() => {
          p.classList.add('is-shown');
        }, 260 + i * 200);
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
    if (st.status === 'probing') {
      cardArtImg.classList.add('is-hidden');
      artError.classList.remove('is-visible');
      artLoading.classList.remove('is-hidden');
      artLoadingText.textContent = `SIGNAL DECODING // ${card.id}`;
    } else if (st.status === 'local' || st.status === 'remote') {
      artLoading.classList.add('is-hidden');
      artError.classList.remove('is-visible');
      if (cardArtImg.src !== st.url) cardArtImg.src = st.url;
      cardArtImg.classList.remove('is-hidden');
    } else {
      cardArtImg.classList.add('is-hidden');
      artLoading.classList.add('is-hidden');
      artErrorCode.textContent = `meee.com.tw/${card.id}`;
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
      nameInput.focus();
      return;
    }
    recipientName = val.slice(0, 24);
    updateRecipientLabels();
    writeUrlName(recipientName);
    playConfirmSound();
    resetEnvelope();
    setStage('envelope');
  }

  nameForm.addEventListener('submit', handleSubmitName);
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
    }, 120);
    setTimeout(() => {
      envFlap.classList.add('is-behind');
      envCardSlip.classList.add('is-gliding');
    }, 480);
    setTimeout(() => {
      envelopeWrap.classList.add('is-leaving');
    }, 980);
    setTimeout(() => {
      resetCardClosed();
      renderCardContent(false);
      setStage('card');
    }, 1380);
  }

  envelope.addEventListener('click', openEnvelope);
  envelope.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEnvelope(); }
  });

  function resetCardClosed() {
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
    cardScroll.scrollTop = 0;
  }

  function openCard3D() {
    if (isCardOpen || isAnimating) return;
    isAnimating = true;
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
      }, 420);

      setTimeout(() => {
        cardStack.classList.remove('is-opening');
        cardStack.classList.add('is-open');
        isCardOpen = true;
        isAnimating = false;
        topSheen.classList.add('is-sweeping');
        botSheen.classList.add('is-sweeping');
        bottomDock.classList.add('is-visible');
        scrambleTo(botRecipient, `TO // ${recipientName}`, 520);
        renderCardContent(true);
        updateScrollNavActive();
      }, 1060);
    }, 140);
  }

  cardCover.addEventListener('click', openCard3D);
  cardCover.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCard3D(); }
  });

  /* ======================================================================
     9. DOCK ACTIONS, IMAGE DRAWER & LIGHTBOX
     ====================================================================== */
  function updateScrollNavActive() {
    const atBottom = cardScroll.scrollTop > cardScroll.clientHeight * 0.25;
    btnTop.classList.toggle('is-active', !atBottom);
    btnBot.classList.toggle('is-active', atBottom);
  }

  cardScroll.addEventListener('scroll', updateScrollNavActive, { passive: true });
  btnTop.addEventListener('click', () => cardScroll.scrollTo({ top: 0, behavior: 'smooth' }));
  btnBot.addEventListener('click', () => cardScroll.scrollTo({ top: cardScroll.scrollHeight, behavior: 'smooth' }));

  btnShuffle.addEventListener('click', () => {
    let next = currentCardIdx;
    if (CARDS.length > 1) {
      while (next === currentCardIdx) {
        next = Math.floor(Math.random() * CARDS.length);
      }
    }
    currentCardIdx = next;
    playConfirmSound();
    renderCardContent(true);
    topSheen.classList.remove('is-sweeping');
    void topSheen.offsetWidth;
    topSheen.classList.add('is-sweeping');
  });

  btnReplay.addEventListener('click', () => {
    resetCardClosed();
    setTimeout(() => openCard3D(), 80);
  });

  btnSound.addEventListener('click', () => {
    soundOn = !soundOn;
    btnSound.textContent = soundOn ? '音效開' : '音效關';
  });

  btnRename.addEventListener('click', () => {
    setStage('input');
    nameInput.value = recipientName;
    setTimeout(() => nameInput.focus(), 80);
  });

  function renderDrawerSlots() {
    slotList.innerHTML = '';
    CARDS.forEach((c, idx) => {
      const st = slotStates[idx];
      const card = document.createElement('div');
      card.className = 'slot-card';
      const statusCls = st.status === 'failed' ? 'err' : (st.status === 'probing' ? 'wait' : 'ok');
      const statusLabel =
        st.status === 'local' ? '本機覆蓋' :
        st.status === 'remote' ? '連線正常' :
        st.status === 'probing' ? '探測中…' : '載入失敗';

      card.innerHTML = `
        <div class="slot-top">
          <span>${c.code} // ${c.id}</span>
          <span class="slot-status ${statusCls}">${statusLabel}</span>
        </div>
        <div class="slot-controls">
          <input class="slot-url-input" type="url" placeholder="貼上圖片直鏈 URL…" data-slot="${idx}" />
          <button class="mini-btn" type="button" data-action="apply-url" data-slot="${idx}">套用</button>
          <label class="mini-btn secondary" style="cursor:pointer;">
            匯入本機圖片
            <input type="file" accept="image/*" style="display:none;" data-action="upload-file" data-slot="${idx}" />
          </label>
          <button class="mini-btn secondary" type="button" data-action="retry-slot" data-slot="${idx}">重試</button>
        </div>
      `;
      slotList.appendChild(card);
    });

    slotList.querySelectorAll('[data-action="apply-url"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.dataset.slot);
        const inp = slotList.querySelector(`.slot-url-input[data-slot="${idx}"]`);
        const url = inp ? inp.value.trim() : '';
        if (!url) return;
        slotStates[idx].status = 'remote';
        slotStates[idx].url = url;
        await idbSet(idx, url);
        updateImgUIIfCurrent(idx);
        updateDockWarn();
        renderDrawerSlots();
      });
    });

    slotList.querySelectorAll('[data-action="upload-file"]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const idx = Number(inp.dataset.slot);
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = String(reader.result || '');
          slotStates[idx].status = 'local';
          slotStates[idx].url = dataUrl;
          await idbSet(idx, dataUrl);
          updateImgUIIfCurrent(idx);
          updateDockWarn();
          renderDrawerSlots();
        };
        reader.readAsDataURL(file);
      });
    });

    slotList.querySelectorAll('[data-action="retry-slot"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        resolveSlot(Number(btn.dataset.slot), true);
      });
    });
  }

  function openDrawer() {
    renderDrawerSlots();
    imgDrawer.classList.add('is-open');
  }

  btnImgSrc.addEventListener('click', openDrawer);
  document.getElementById('btnOpenManager').addEventListener('click', openDrawer);
  document.getElementById('btnCloseDrawer').addEventListener('click', () => imgDrawer.classList.remove('is-open'));
  document.getElementById('btnRetryImg').addEventListener('click', () => resolveSlot(currentCardIdx, true));
  document.getElementById('btnResetAllImgs').addEventListener('click', async () => {
    await idbClearAll();
    probeAllSlots();
  });

  cardArtImg.addEventListener('click', () => {
    if (!cardArtImg.src || cardArtImg.classList.contains('is-hidden')) return;
    lightboxImg.src = cardArtImg.src;
    lightbox.classList.add('is-open');
  });

  document.getElementById('lightboxClose').addEventListener('click', () => lightbox.classList.remove('is-open'));
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) lightbox.classList.remove('is-open');
  });

  /* ======================================================================
     10. INITIALIZATION
     ====================================================================== */
  resizeCanvases();
  initSnow();
  tickParticles();
  window.addEventListener('resize', resizeCanvases);
  probeAllSlots();

  const initialName = readUrlName();
  if (initialName) {
    recipientName = initialName;
    nameInput.value = initialName;
    updateRecipientLabels();
    setStage('envelope');
  } else {
    setStage('input');
  }
})();