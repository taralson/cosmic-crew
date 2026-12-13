'use strict';
/* ============================================================
   Crew tasks 1–9
   ============================================================ */

/* 1. Fix Wiring ------------------------------------------------ */
Game.register({
  id: 'wiring', name: 'Fix Wiring', room: 'Electrical', icon: '🔌', type: 'task',
  hint: 'Drag each wire on the left across to the plug with the same color.',
  mount(stage, api) {
    const COLORS = [
      { n: 'red', c: '#e8262b', s: '#8a0f12' }, { n: 'blue', c: '#2563eb', s: '#0f2d7a' },
      { n: 'yellow', c: '#f5d90a', s: '#8a7a00' }, { n: 'pink', c: '#ff4fc8', s: '#9a1f75' }
    ];
    const pats = COLORS.map(k => `<pattern id="st-${k.n}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="12" height="12" fill="${k.c}"/><rect width="4" height="12" fill="${k.s}"/></pattern>`).join('');
    const svg = makeSVG(stage, 600, 420, `<defs>${pats}</defs>`);
    const Y = i => 75 + i * 90;
    const right = shuffle([0, 1, 2, 3]);
    const g = svgEl('g', {}, svg);
    g.innerHTML = panel(8, 8, 584, 404) + screws(8, 8, 584, 404) +
      `<rect x="120" y="40" width="360" height="340" rx="10" fill="#151a21" stroke="#000" stroke-width="4"/>
       <path d="M140 60h320M140 360h320" stroke="#2a313c" stroke-width="3" stroke-dasharray="10 8"/>` +
      COLORS.map((k, i) => `
        <rect x="30" y="${Y(i) - 20}" width="70" height="40" rx="6" fill="#20252e" stroke="#000" stroke-width="4"/>
        <rect x="70" y="${Y(i) - 13}" width="50" height="26" rx="4" fill="url(#st-${k.n})" stroke="#000" stroke-width="4"/>
        <rect x="118" y="${Y(i) - 7}" width="14" height="14" fill="#c98b3a" stroke="#000" stroke-width="3"/>`).join('') +
      right.map((ci, r) => `
        <rect x="500" y="${Y(r) - 20}" width="62" height="40" rx="6" fill="#20252e" stroke="#000" stroke-width="4"/>
        <rect x="480" y="${Y(r) - 13}" width="50" height="26" rx="4" fill="url(#st-${COLORS[ci].n})" stroke="#000" stroke-width="4"/>
        <rect x="468" y="${Y(r) - 7}" width="14" height="14" fill="#c98b3a" stroke="#000" stroke-width="3"/>
        <circle id="led${r}" cx="575" cy="${Y(r)}" r="9" fill="#2a2f38" stroke="#000" stroke-width="3"/>`).join('');
    const wireLayer = svgEl('g', {}, svg);
    const connected = [false, false, false, false];
    COLORS.forEach((k, i) => {
      const handle = svgEl('rect', { x: 20, y: Y(i) - 30, width: 120, height: 60, fill: 'transparent' }, svg);
      let under, line;
      api.drag(handle, svg, {
        start() {
          if (connected[i]) return false;
          under = svgEl('line', { x1: 128, y1: Y(i), x2: 128, y2: Y(i), stroke: '#000', 'stroke-width': 22, 'stroke-linecap': 'round' }, wireLayer);
          line = svgEl('line', { x1: 128, y1: Y(i), x2: 128, y2: Y(i), stroke: k.c, 'stroke-width': 14, 'stroke-linecap': 'round' }, wireLayer);
          sfx.click();
        },
        move(p) { [under, line].forEach(l => { l.setAttribute('x2', clamp(p.x, 20, 580)); l.setAttribute('y2', clamp(p.y, 20, 400)); }); },
        end(p) {
          const r = [0, 1, 2, 3].find(r => Math.abs(p.y - Y(r)) < 40 && p.x > 420);
          if (r !== undefined && right[r] === i) {
            [under, line].forEach(l => { l.setAttribute('x2', 474); l.setAttribute('y2', Y(r)); });
            connected[i] = true;
            $(`#led${r}`, svg).setAttribute('fill', '#3dff6e');
            $(`#led${r}`, svg).setAttribute('filter', 'url(#glow)');
            sfx.snap();
            if (connected.every(Boolean)) api.complete();
          } else {
            under.remove(); line.remove();
            if (r !== undefined) sfx.buzz();
          }
        }
      });
    });
  }
});

/* 2. Swipe Card ------------------------------------------------ */
Game.register({
  id: 'swipe', name: 'Swipe Card', room: 'Admin', icon: '💳', type: 'task',
  hint: 'Tap the wallet to take out your card, then slide it all the way across the reader — not too fast, not too slow!',
  mount(stage, api) {
    const svg = makeSVG(stage, 600, 440);
    const crewCol = pick(CREW_COLORS);
    svg.insertAdjacentHTML('beforeend', `
      ${panel(8, 8, 584, 424, 18, '#232a34')}
      <rect x="20" y="20" width="560" height="190" rx="14" fill="url(#metal)" stroke="#000" stroke-width="4"/>
      <rect x="50" y="36" width="380" height="54" rx="6" fill="#0c1a10" stroke="#000" stroke-width="4"/>
      <text id="msg" x="240" y="72" text-anchor="middle" font-size="22" fill="#6dff9a" font-family="Courier New, monospace">PLEASE INSERT CARD</text>
      <circle id="redL" cx="475" cy="63" r="14" fill="#ff3b3b" stroke="#000" stroke-width="4" filter="url(#glow)"/>
      <circle id="greenL" cx="530" cy="63" r="14" fill="#1d4026" stroke="#000" stroke-width="4"/>
      <rect x="30" y="150" width="540" height="30" rx="6" fill="#0a0d12" stroke="#000" stroke-width="4"/>
      <path d="M40 165h520" stroke="#333b47" stroke-width="2" stroke-dasharray="6 6"/>
      <g id="wallet">
        <rect x="140" y="290" width="320" height="140" rx="18" fill="#6b3d1d" stroke="#000" stroke-width="5"/>
        <path d="M150 300h300" stroke="#8a5530" stroke-width="3" stroke-dasharray="8 6"/>
      </g>
      <g id="card" class="tap" style="transition: transform .5s ease">
        <rect x="0" y="0" width="170" height="104" rx="10" fill="#e9eef5" stroke="#000" stroke-width="4"/>
        <rect x="0" y="0" width="170" height="24" rx="8" fill="#4a7fd4" stroke="#000" stroke-width="3"/>
        <text x="85" y="18" text-anchor="middle" font-size="14" fill="#fff">S.S. STARLING CREW</text>
        <rect x="10" y="32" width="50" height="60" rx="6" fill="#bcd" stroke="#000" stroke-width="2"/>
        <circle cx="35" cy="55" r="15" fill="${crewCol.c}" stroke="#000" stroke-width="2"/>
        <rect x="24" y="49" width="22" height="12" rx="6" fill="#17263a"/>
        <rect x="68" y="40" width="88" height="8" rx="3" fill="#99a"/><rect x="68" y="56" width="70" height="8" rx="3" fill="#99a"/>
        <rect x="68" y="72" width="80" height="8" rx="3" fill="#99a"/>
      </g>
      <g id="walletFront">
        <path d="M140 330 h320 v82 a18 18 0 0 1 -18 18 h-284 a18 18 0 0 1 -18 -18 z" fill="#7d4a24" stroke="#000" stroke-width="5"/>
        <circle cx="420" cy="372" r="10" fill="#c9a24a" stroke="#000" stroke-width="3"/>
      </g>`);
    const card = $('#card', svg), msg = $('#msg', svg);
    const START = 30, END = 400, CY = 108;
    let state = 'wallet', x = START, t0 = 0, tEnd = 0, offset = 0;
    const place = (px, py, anim) => { card.style.transition = anim ? 'transform .5s ease' : 'none'; card.style.transform = `translate(${px}px, ${py}px)`; };
    place(215, 262, false);
    const say = (t, col = '#6dff9a') => { msg.textContent = t; msg.setAttribute('fill', col); };
    const pull = () => {
      if (state !== 'wallet') return;
      state = 'moving'; sfx.slide(); place(START, CY, true);
      api.timeout(() => { state = 'ready'; say('PLEASE SWIPE CARD'); }, 520);
    };
    $('#wallet', svg).addEventListener('click', pull);
    $('#walletFront', svg).addEventListener('click', pull);
    card.addEventListener('click', pull);
    api.drag(card, svg, {
      start(p) {
        if (state !== 'ready') return false;
        offset = p.x - x; t0 = performance.now(); tEnd = 0; state = 'drag'; sfx.slide();
      },
      move(p) {
        x = clamp(p.x - offset, START, END);
        if (x >= END && !tEnd) tEnd = performance.now();
        if (x < END) tEnd = 0;
        place(x, CY, false);
      },
      end() {
        if (state !== 'drag') return;
        let result;
        if (!tEnd) result = 'BAD READ. TRY AGAIN.';
        else {
          const secs = (tEnd - t0) / 1000;
          if (secs < 0.55) result = 'TOO FAST. TRY AGAIN.';
          else if (secs > 1.5) result = 'TOO SLOW. TRY AGAIN.';
        }
        if (result) {
          say(result, '#ff6b6b'); sfx.error();
          state = 'moving'; x = START; place(START, CY, true);
          api.timeout(() => { state = 'ready'; }, 500);
        } else {
          say('ACCEPTED. THANK YOU.'); sfx.accept();
          $('#greenL', svg).setAttribute('fill', '#3dff6e'); $('#greenL', svg).setAttribute('filter', 'url(#glow)');
          $('#redL', svg).setAttribute('fill', '#4a1515'); $('#redL', svg).removeAttribute('filter');
          state = 'done';
          api.timeout(() => api.complete(), 500);
        }
      }
    });
  }
});

/* 3. Clear Asteroids ------------------------------------------- */
Game.register({
  id: 'asteroids', name: 'Clear Asteroids', room: 'Weapons', icon: '☄️', type: 'task',
  hint: 'Tap the asteroids to blast them. Destroy 20!',
  mount(stage, api) {
    const W = 520, H = 520, GOAL = 20;
    const svg = makeSVG(stage, W, H);
    svg.insertAdjacentHTML('beforeend', `
      <rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="20" fill="url(#screenGreen)" stroke="#000" stroke-width="6"/>
      ${[80, 160, 240].map(r => `<circle cx="260" cy="260" r="${r}" fill="none" stroke="#1f7a43" stroke-width="2" opacity=".6"/>`).join('')}
      <path d="M260 10V510M10 260H510" stroke="#1f7a43" stroke-width="2" opacity=".6"/>
      <text id="count" class="olt" x="260" y="44" text-anchor="middle" font-size="26">Destroyed: 0/${GOAL}</text>`);
    const field = svgEl('g', {}, svg);
    const fx = svgEl('g', {}, svg);
    const hitbox = svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent', style: 'cursor:crosshair' }, svg);
    let rocks = [], killed = 0, spawnT = 0.3;
    function spawn() {
      const r = rand(22, 36);
      const pts = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2, d = r * rand(0.7, 1.05); return `${(Math.cos(a) * d).toFixed(1)},${(Math.sin(a) * d).toFixed(1)}`; }).join(' ');
      const g = svgEl('g', {}, field);
      g.innerHTML = `<polygon points="${pts}" fill="#2c6b3f" stroke="#7dffa8" stroke-width="3"/>
        <circle cx="${r * 0.2}" cy="${-r * 0.2}" r="${r * 0.22}" fill="#1f4f2e"/><circle cx="${-r * 0.3}" cy="${r * 0.25}" r="${r * 0.14}" fill="#1f4f2e"/>`;
      rocks.push({ g, r, x: W + r, y: rand(70, H - 50), vx: -rand(55, 120), vy: rand(-25, 25), a: 0, va: rand(-90, 90) });
    }
    api.loop(dt => {
      spawnT -= dt;
      if (spawnT <= 0 && rocks.length < 6) { spawn(); spawnT = rand(0.5, 1.0); }
      rocks = rocks.filter(k => {
        k.x += k.vx * dt; k.y += k.vy * dt; k.a += k.va * dt;
        if (k.x < -60 || k.y < -60 || k.y > H + 60) { k.g.remove(); return false; }
        k.g.setAttribute('transform', `translate(${k.x} ${k.y}) rotate(${k.a})`);
        return true;
      });
    });
    hitbox.addEventListener('pointerdown', e => {
      if (api.done) return;
      e.preventDefault();
      const p = svgPt(svg, e);
      sfx.laser();
      // twin lasers from the bottom corners + crosshair
      const shot = svgEl('g', {}, fx);
      shot.innerHTML = `<line x1="20" y1="${H - 20}" x2="${p.x}" y2="${p.y}" stroke="#aaffc8" stroke-width="4"/>
        <line x1="${W - 20}" y1="${H - 20}" x2="${p.x}" y2="${p.y}" stroke="#aaffc8" stroke-width="4"/>
        <circle cx="${p.x}" cy="${p.y}" r="18" fill="none" stroke="#fff" stroke-width="3"/>
        <path d="M${p.x - 26} ${p.y}h14M${p.x + 12} ${p.y}h14M${p.x} ${p.y - 26}v14M${p.x} ${p.y + 12}v14" stroke="#fff" stroke-width="3"/>`;
      shot.style.transition = 'opacity .25s'; requestAnimationFrame(() => { shot.style.opacity = 0; });
      api.timeout(() => shot.remove(), 300);
      const hit = rocks.find(k => Math.hypot(k.x - p.x, k.y - p.y) < k.r + 12);
      if (!hit) return;
      rocks = rocks.filter(k => k !== hit);
      hit.g.remove();
      sfx.boom();
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2;
        const bit = svgEl('circle', { cx: hit.x, cy: hit.y, r: rand(3, 7), fill: '#7dffa8' }, fx);
        bit.style.transition = 'transform .5s ease-out, opacity .5s';
        requestAnimationFrame(() => { bit.style.transform = `translate(${Math.cos(a) * 50}px, ${Math.sin(a) * 50}px)`; bit.style.opacity = 0; });
        api.timeout(() => bit.remove(), 550);
      }
      killed++;
      $('#count', svg).textContent = `Destroyed: ${killed}/${GOAL}`;
      if (killed >= GOAL) api.complete();
    });
  }
});

/* 4. Start Reactor (memory game) ------------------------------- */
Game.register({
  id: 'reactor-start', name: 'Start Reactor', room: 'Reactor', icon: '🧠', type: 'task',
  hint: 'Press Start. Watch the blue squares on the left light up, then repeat the pattern on the right keypad. Get through 5 rounds!',
  mount(stage, api) {
    const svg = makeSVG(stage, 660, 420);
    const g = svgEl('g', {}, svg);
    const cell = (ox, i) => ({ x: ox + 30 + (i % 3) * 82, y: 90 + Math.floor(i / 3) * 82 });
    g.innerHTML = panel(8, 8, 644, 404) +
      `<rect x="28" y="70" width="282" height="282" rx="12" fill="#0b1424" stroke="#000" stroke-width="5"/>
       <rect x="350" y="70" width="282" height="282" rx="12" fill="#262c36" stroke="#000" stroke-width="5"/>` +
      Array.from({ length: 5 }, (_, i) => `<circle id="ll${i}" cx="${84 + i * 42}" cy="42" r="11" fill="#1d2a1f" stroke="#000" stroke-width="3"/>
        <circle id="rl${i}" cx="${406 + i * 42}" cy="42" r="11" fill="#1d2a1f" stroke="#000" stroke-width="3"/>`).join('') +
      Array.from({ length: 9 }, (_, i) => { const a = cell(10, i); return `<rect id="sc${i}" x="${a.x}" y="${a.y}" width="72" height="72" rx="8" fill="#14233d" stroke="#0a1220" stroke-width="3"/>`; }).join('');
    const keys = Array.from({ length: 9 }, (_, i) => {
      const a = cell(332, i);
      const k = svgEl('rect', { x: a.x, y: a.y, width: 72, height: 72, rx: 10, fill: '#cfd6e0', stroke: '#000', 'stroke-width': 4, class: 'tap' }, svg);
      k.addEventListener('pointerdown', e => { e.preventDefault(); press(i); });
      return k;
    });
    const screen = i => $(`#sc${i}`, svg);
    const flashScreen = (i, col = '#3aa0ff') => { screen(i).setAttribute('fill', col); api.timeout(() => screen(i).setAttribute('fill', '#14233d'), 380); };
    const setLeds = (pref, n, col = '#3dff6e') => { for (let i = 0; i < 5; i++) $(`#${pref}${i}`, svg).setAttribute('fill', i < n ? col : '#1d2a1f'); };
    let seq = [], step = 0, accepting = false, round = 0;
    function playRound() {
      round++; accepting = false; step = 0;
      seq.push(randInt(0, 8));
      setLeds('ll', round);
      api.info(`Round ${round} of 5 — watch closely!`);
      seq.forEach((n, i) => api.timeout(() => { flashScreen(n); sfx.simon(n); }, 700 + i * 560));
      api.timeout(() => { accepting = true; api.info(`Round ${round} of 5 — your turn!`); }, 700 + seq.length * 560);
    }
    function press(i) {
      if (!accepting || api.done) return;
      keys[i].setAttribute('fill', '#3aa0ff');
      api.timeout(() => keys[i].setAttribute('fill', '#cfd6e0'), 200);
      if (i === seq[step]) {
        sfx.simon(i); step++;
        if (step === seq.length) {
          accepting = false; setLeds('rl', round);
          if (round === 5) api.timeout(() => api.complete(), 400);
          else api.timeout(playRound, 900);
        }
      } else {
        accepting = false; sfx.error();
        for (let n = 0; n < 9; n++) flashScreen(n, '#ff3b3b');
        keys.forEach(k => k.setAttribute('fill', '#ff8a8a'));
        api.timeout(() => keys.forEach(k => k.setAttribute('fill', '#cfd6e0')), 400);
        setLeds('ll', 5, '#ff3b3b'); setLeds('rl', 5, '#ff3b3b');
        api.info('Oops! Starting over…');
        seq = []; round = 0;
        api.timeout(() => { setLeds('ll', 0); setLeds('rl', 0); playRound(); }, 1300);
      }
    }
    const btn = svgButton(svg, 230, 170, 200, 76, '▶ START', '#2fbf5a', () => { sfx.accept(); btn.remove(); playRound(); }, 30);
    api.info('Press START when you are ready.');
  }
});

/* 5. Prime Shields --------------------------------------------- */
Game.register({
  id: 'shields', name: 'Prime Shields', room: 'Shields', icon: '🛡️', type: 'task',
  hint: 'Tap the red hexagons to turn them white. Make all 7 white!',
  mount(stage, api) {
    const svg = makeSVG(stage, 520, 520);
    svg.insertAdjacentHTML('beforeend', `${panel(8, 8, 504, 504)}${screws(8, 8, 504, 504)}
      <circle cx="260" cy="260" r="230" fill="#1a2230" stroke="#000" stroke-width="5"/>
      <circle cx="260" cy="260" r="215" fill="none" stroke="#4ef2ff33" stroke-width="3"/>`);
    const R = 64;
    const centers = [[260, 260], ...Array.from({ length: 6 }, (_, k) => { const a = (k * 60 - 90) * Math.PI / 180; return [260 + Math.cos(a) * R * 1.78, 260 + Math.sin(a) * R * 1.78]; })];
    const hexPts = (cx, cy) => Array.from({ length: 6 }, (_, k) => { const a = (k * 60) * Math.PI / 180; return `${cx + Math.cos(a) * R},${cy + Math.sin(a) * R}`; }).join(' ');
    let red = centers.map(() => Math.random() < 0.55);
    if (red.filter(Boolean).length < 2) red = red.map((_, i) => i < 3 ? true : red[i]);
    const hexes = centers.map(([cx, cy], i) => {
      const h = svgEl('polygon', { points: hexPts(cx, cy), stroke: '#000', 'stroke-width': 5, class: 'tap' }, svg);
      h.addEventListener('pointerdown', e => {
        e.preventDefault(); if (api.done) return;
        red[i] = !red[i]; paint(); red[i] ? sfx.buzz() : sfx.beep(3);
        if (red.every(r => !r)) api.complete();
      });
      return h;
    });
    function paint() {
      hexes.forEach((h, i) => {
        h.setAttribute('fill', red[i] ? '#e8343a' : '#f3f6fb');
        h.setAttribute('filter', red[i] ? 'url(#glow)' : '');
      });
    }
    paint();
  }
});

/* 6. Calibrate Distributor ------------------------------------- */
Game.register({
  id: 'distributor', name: 'Calibrate Distributor', room: 'Electrical', icon: '⚙️', type: 'task',
  hint: 'Each wheel has a spinning tab. Press CALIBRATE just as the tab reaches the little node on its right side.',
  mount(stage, api) {
    const svg = makeSVG(stage, 620, 460);
    svg.insertAdjacentHTML('beforeend', panel(8, 8, 604, 444) + screws(8, 8, 604, 444));
    const ROWS = [{ c: '#f5c400', y: 90, sp: 200 }, { c: '#3b82f6', y: 230, sp: 260 }, { c: '#14d3c4', y: 370, sp: 320 }];
    const rows = ROWS.map((r, i) => {
      const g = svgEl('g', {}, svg);
      g.innerHTML = `
        <rect x="30" y="${r.y - 62}" width="556" height="124" rx="14" fill="#1b2028" stroke="#000" stroke-width="4"/>
        <line id="wire${i}" x1="232" y1="${r.y}" x2="420" y2="${r.y}" stroke="#2a2f38" stroke-width="10" stroke-linecap="round"/>
        <circle cx="140" cy="${r.y}" r="56" fill="#0d1117" stroke="#000" stroke-width="4"/>
        <g id="disc${i}"><circle cx="140" cy="${r.y}" r="46" fill="${shade(r.c, -0.45)}" stroke="#000" stroke-width="3"/>
          <circle cx="140" cy="${r.y}" r="30" fill="${shade(r.c, -0.2)}" stroke="#000" stroke-width="3"/>
          <rect x="178" y="${r.y - 9}" width="26" height="18" rx="4" fill="${r.c}" stroke="#000" stroke-width="3"/></g>
        <circle cx="222" cy="${r.y}" r="11" fill="${r.c}" stroke="#000" stroke-width="3"/>
        <circle id="lamp${i}" cx="420" cy="${r.y}" r="16" fill="#2a2f38" stroke="#000" stroke-width="4"/>`;
      const btn = svgButton(svg, 450, r.y - 32, 120, 64, 'CALIBRATE', '#5d6b80', () => press(i), 17);
      return { ...r, a: rand(40, 300), locked: false, disc: $(`#disc${i}`, svg), btn };
    });
    let active = 0;
    function refresh() { rows.forEach((r, i) => r.btn.setEnabled(i === active)); }
    function reset() {
      rows.forEach((r, i) => { r.locked = false; r.a = rand(60, 300); $(`#wire${i}`, svg).setAttribute('stroke', '#2a2f38'); $(`#lamp${i}`, svg).setAttribute('fill', '#2a2f38'); $(`#lamp${i}`, svg).removeAttribute('filter'); });
      active = 0; refresh();
    }
    function press(i) {
      if (i !== active || api.done) return;
      const r = rows[i];
      const a = ((r.a % 360) + 360) % 360;
      const off = Math.min(a, 360 - a);
      if (off < 22) {
        r.locked = true; r.a = 0; sfx.accept();
        $(`#wire${i}`, svg).setAttribute('stroke', r.c);
        $(`#lamp${i}`, svg).setAttribute('fill', '#3dff6e'); $(`#lamp${i}`, svg).setAttribute('filter', 'url(#glow)');
        active++; refresh();
        if (active === 3) api.timeout(() => api.complete(), 300);
      } else {
        sfx.error(); reset();
      }
    }
    api.loop(dt => {
      rows.forEach((r, i) => {
        if (i === active && !r.locked) r.a += r.sp * dt;
        r.disc.setAttribute('transform', `rotate(${r.a} 140 ${r.y})`);
      });
    });
    refresh();
  }
});

/* 7. Submit Scan ----------------------------------------------- */
Game.register({
  id: 'scan', name: 'Submit Scan', room: 'MedBay', icon: '🩺', type: 'task',
  hint: 'Press USE to step onto the scanner, then stand still while it scans you.',
  mount(stage, api) {
    const col = pick(CREW_COLORS);
    const svg = makeSVG(stage, 640, 420, `<defs><pattern id="tiles" width="64" height="64" patternUnits="userSpaceOnUse">
      <rect width="64" height="64" fill="#9aa7b5"/><rect width="62" height="62" fill="#b4c0cc"/><rect x="4" y="4" width="22" height="22" fill="#c4cfda"/></pattern></defs>`);
    svg.insertAdjacentHTML('beforeend', `
      <rect x="0" y="0" width="640" height="420" fill="url(#tiles)"/>
      <rect x="0" y="0" width="640" height="110" fill="#5d6b80"/><rect x="0" y="104" width="640" height="10" fill="#2c333e"/>
      <rect x="40" y="24" width="120" height="64" rx="6" fill="#1b2028" stroke="#000" stroke-width="4"/>
      <path d="M52 56h20l8-18 10 36 8-18h50" stroke="#3dff6e" stroke-width="3" fill="none"/>
      <ellipse cx="330" cy="330" rx="110" ry="40" fill="#3a4454" stroke="#000" stroke-width="5"/>
      <ellipse id="padGlow" cx="330" cy="326" rx="92" ry="30" fill="#4ef2ff" opacity=".35" stroke="#000" stroke-width="3"/>
      <ellipse cx="330" cy="326" rx="60" ry="18" fill="none" stroke="#c7fbff" stroke-width="3" opacity=".7"/>`);
    const crew = svgEl('g', {}, svg);
    crew.innerHTML = `<svg x="-60" y="-150" width="120" height="210">${crewSVG({ color: col.c }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>`;
    // nested svg needs a viewBox matching crewSVG
    crew.firstElementChild.setAttribute('viewBox', '-6 -62 132 230');
    let cx = 100;
    const place = (x, y = 330) => crew.setAttribute('transform', `translate(${x} ${y - 30})`);
    place(cx);
    const rings = svgEl('g', { opacity: 0 }, svg);
    rings.innerHTML = `<ellipse id="ring1" cx="330" cy="0" rx="72" ry="16" fill="none" stroke="#3dff6e" stroke-width="5" filter="url(#glow)"/>
      <ellipse id="ring2" cx="330" cy="0" rx="72" ry="16" fill="none" stroke="#3dff6e" stroke-width="5" filter="url(#glow)"/>
      <rect id="beam" x="258" y="150" width="144" height="180" fill="#3dff6e" opacity=".12"/>`;
    const use = document.createElement('button');
    use.className = 'use-btn'; use.textContent = 'USE';
    stage.appendChild(use);
    const ro = document.createElement('div');
    ro.className = 'readout'; ro.style.display = 'none';
    stage.appendChild(ro);
    const blood = pick(['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-']);
    const idn = 'ID: ' + String.fromCharCode(65 + randInt(0, 25)) + String.fromCharCode(65 + randInt(0, 25)) + randInt(100, 999);
    const lines = [idn, `HT: 3' 6"`, 'WT: 92 lb', `COLOR: ${col.name.toUpperCase()}`, `BLOOD TYPE: ${blood}`];
    use.onclick = () => {
      if (use.disabled) return;
      use.disabled = true; sfx.click();
      // walk to pad
      const walk = api.loop(dt => {
        cx = Math.min(330, cx + 160 * dt);
        place(cx, 330 - Math.abs(Math.sin(cx / 12)) * 6);
        if (cx >= 330) { walk(); place(330); startScan(); }
      });
    };
    function startScan() {
      rings.setAttribute('opacity', 1);
      ro.style.display = 'block';
      const T = 10;
      let t = 0, shown = 0, beat = 0;
      sfx.hum();
      api.loop(dt => {
        if (api.done) return;
        t += dt; beat += dt;
        if (beat > 0.6) { beat = 0; sfx.hum(); }
        const y1 = 300 - (Math.sin(t * 2.2) * 0.5 + 0.5) * 160;
        const y2 = 300 - (Math.sin(t * 2.2 + Math.PI) * 0.5 + 0.5) * 160;
        $('#ring1', svg).setAttribute('cy', y1); $('#ring2', svg).setAttribute('cy', y2);
        shown = Math.min(lines.length, Math.floor(t / (T / lines.length)) + 1);
        const pct = Math.min(100, Math.round(t / T * 100));
        ro.innerHTML = `SCANNING… ${pct}%<br>${lines.slice(0, shown).join('<br>')}<div class="pbar"><i style="width:${pct}%"></i></div>`;
        if (t >= T) { ro.innerHTML = `SCAN COMPLETE<br>${lines.join('<br>')}<div class="pbar"><i style="width:100%"></i></div>`; rings.setAttribute('opacity', 0); api.complete(); }
      });
    }
  }
});

/* 8. Clean O2 Filter ------------------------------------------- */
Game.register({
  id: 'o2filter', name: 'Clean O2 Filter', room: 'O2', icon: '🍃', type: 'task',
  hint: 'Drag every leaf to the suction chute on the left.',
  mount(stage, api) {
    const svg = makeSVG(stage, 620, 420);
    svg.insertAdjacentHTML('beforeend', `
      ${panel(8, 8, 604, 404, 18, 'url(#metalDark)')}
      <rect x="20" y="20" width="120" height="380" rx="10" fill="#07090c" stroke="#000" stroke-width="4"/>
      <g id="chev">${[0, 1, 2, 3].map(i => `<path d="M${110 - i * 24} 180 l-18 30 l18 30" stroke="#4ef2ff" stroke-width="6" fill="none" opacity="${0.25 + i * 0.2}"/>`).join('')}</g>
      <text class="olt" x="80" y="60" text-anchor="middle" font-size="16">SUCTION</text>
      <rect x="150" y="20" width="450" height="380" rx="10" fill="#2a313c" stroke="#000" stroke-width="4"/>
      ${Array.from({ length: 11 }, (_, i) => `<rect x="165" y="${34 + i * 33}" width="420" height="14" rx="7" fill="#1b2028" stroke="#000" stroke-width="2"/>`).join('')}`);
    const COLS = ['#8b5a2b', '#a0522d', '#6b8e23', '#3f9b3a', '#b5651d', '#2e7d32', '#9c6b30'];
    const leaves = COLS.map((c, i) => {
      const L = { x: rand(250, 560), y: rand(60, 360), a: rand(0, 360), gone: false };
      L.g = svgEl('g', {}, svg);
      L.g.innerHTML = `<path d="M-30 0 C-16 -22 16 -22 30 0 C16 22 -16 22 -30 0 Z" fill="${c}" stroke="#000" stroke-width="3"/>
        <path d="M-30 0 H26 M-8 0 L4 -10 M-8 0 L4 10 M8 0 L18 -8 M8 0 L18 8" stroke="#00000066" stroke-width="2" fill="none"/>
        <circle r="34" fill="transparent"/>`;
      const put = () => L.g.setAttribute('transform', `translate(${L.x} ${L.y}) rotate(${L.a})`);
      put();
      let ox, oy;
      api.drag(L.g, svg, {
        start(p) { if (L.gone) return false; ox = p.x - L.x; oy = p.y - L.y; svg.appendChild(L.g); sfx.slide(); },
        move(p) { L.x = clamp(p.x - ox, 20, 590); L.y = clamp(p.y - oy, 30, 390); L.a += 2; put(); if (L.x < 140) suck(); },
        end() { if (L.x < 150) suck(); }
      });
      function suck() {
        if (L.gone) return;
        L.gone = true; sfx.suck();
        L.g.style.transition = 'transform .5s ease-in, opacity .5s';
        L.g.style.transform = `translate(${-L.x + 30}px, ${210 - L.y}px) scale(.2)`;
        L.g.style.opacity = 0;
        api.timeout(() => L.g.remove(), 520);
        const left = leaves.filter(l => !l.gone).length;
        api.info(`Leaves left: ${left}`);
        if (!left) api.timeout(() => api.complete(), 400);
      }
      return L;
    });
    // leaves drift gently like they float in air
    api.loop((dt, now) => {
      $$('#chev path', svg).forEach((p, i) => p.setAttribute('opacity', 0.2 + 0.8 * ((Math.sin(now / 150 - i) + 1) / 2)));
    });
    api.info(`Leaves left: ${leaves.length}`);
  }
});

/* 9. Empty Garbage --------------------------------------------- */
Game.register({
  id: 'garbage', name: 'Empty Garbage', room: 'Cafeteria / Storage', icon: '🗑️', type: 'task',
  hint: 'Pull the lever DOWN and hold it to open the hatch until all the trash falls out.',
  mount(stage, api) {
    const svg = makeSVG(stage, 600, 500, `<defs><clipPath id="chuteClip"><rect x="175" y="20" width="250" height="480"/></clipPath></defs>`);
    svg.insertAdjacentHTML('beforeend', `
      ${panel(8, 8, 584, 484, 18, '#262c36')}
      <rect x="170" y="20" width="260" height="392" rx="6" fill="#bfe6ff22" stroke="#000" stroke-width="6"/>
      <rect x="180" y="26" width="18" height="370" fill="#ffffff22"/>
      <rect x="140" y="408" width="320" height="16" fill="#1b2028" stroke="#000" stroke-width="4"/>
      <rect x="470" y="70" width="60" height="320" rx="28" fill="#12161c" stroke="#000" stroke-width="5"/>
      <path d="M500 100 V360" stroke="#333b47" stroke-width="10" stroke-linecap="round"/>
      <path d="M500 330 l-14 -18 h28 z" fill="#ffd23b" opacity=".7"/>`);
    const items = svgEl('g', { 'clip-path': 'url(#chuteClip)' }, svg);
    const hatchL = svgEl('rect', { x: 175, y: 404, width: 125, height: 12, fill: 'url(#steel)', stroke: '#000', 'stroke-width': 3 }, svg);
    const hatchR = svgEl('rect', { x: 300, y: 404, width: 125, height: 12, fill: 'url(#steel)', stroke: '#000', 'stroke-width': 3 }, svg);
    const FLOOR = 402;
    const kinds = ['leaf', 'leaf', 'leaf', 'box', 'box', 'box', 'diamond', 'leaf', 'box', 'leaf', 'can', 'leaf'];
    let trash = kinds.map(k => {
      const g = svgEl('g', {}, items);
      let r = 22;
      if (k === 'leaf') { g.innerHTML = `<path d="M-24 0 C-12 -18 12 -18 24 0 C12 18 -12 18 -24 0 Z" fill="${pick(['#6b8e23', '#8b5a2b', '#3f9b3a'])}" stroke="#000" stroke-width="3"/><path d="M-24 0 H20" stroke="#0006" stroke-width="2"/>`; r = 16; }
      if (k === 'box') { g.innerHTML = `<rect x="-24" y="-24" width="48" height="48" rx="3" fill="#b07d45" stroke="#000" stroke-width="3"/><path d="M-24 -6 H24 M0 -24 V-6" stroke="#e2c38a" stroke-width="5"/>`; r = 24; }
      if (k === 'diamond') { g.innerHTML = `<path d="M-20 -8 L-10 -20 H10 L20 -8 L0 20 Z" fill="#7fe8ff" stroke="#000" stroke-width="3"/><path d="M-20 -8 H20 M-10 -20 L0 20 L10 -20" stroke="#fff" stroke-width="1.5" fill="none"/>`; r = 20; }
      if (k === 'can') { g.innerHTML = `<rect x="-14" y="-22" width="28" height="44" rx="5" fill="#d33" stroke="#000" stroke-width="3"/><rect x="-14" y="-6" width="28" height="12" fill="#fff"/>`; r = 22; }
      return { g, r, x: rand(205, 395), y: rand(120, 360), vy: 0, a: rand(-30, 30), va: rand(-120, 120) };
    });
    const leverG = svgEl('g', {}, svg);
    leverG.innerHTML = `<rect x="490" y="-6" width="20" height="40" fill="#5d6878" stroke="#000" stroke-width="3"/>
      <circle cx="500" cy="0" r="30" fill="#e8343a" stroke="#000" stroke-width="5"/><circle cx="492" cy="-8" r="9" fill="#ff9a9a"/>`;
    const TOP = 110, BOT = 350;
    let ly = TOP, held = false, open = false, rumbleT = 0;
    const setLever = () => leverG.setAttribute('transform', `translate(0 ${ly})`);
    setLever();
    api.drag(leverG, svg, {
      start() { held = true; sfx.clunk(); },
      move(p) { ly = clamp(p.y, TOP, BOT); setLever(); },
      end() { held = false; }
    });
    api.loop(dt => {
      if (!held) { ly = Math.max(TOP, ly - 600 * dt); setLever(); }
      const nowOpen = ly > BOT - 30;
      if (nowOpen !== open) { open = nowOpen; sfx.clunk(); }
      hatchL.setAttribute('transform', open ? 'rotate(70 175 410)' : '');
      hatchR.setAttribute('transform', open ? 'rotate(-70 425 410)' : '');
      if (open) { rumbleT -= dt; if (rumbleT <= 0) { sfx.rumble(); rumbleT = 0.45; } }
      trash.forEach(t => {
        const rest = FLOOR - t.r;
        const above = t.y <= rest + 1;
        if (open || !above) { t.vy += 1100 * dt; t.y += t.vy * dt; t.a += t.va * dt; if (!open && above && t.y > rest) { t.y = rest; t.vy = 0; } }
        else if (t.y < rest) { t.vy += 1100 * dt; t.y = Math.min(rest, t.y + t.vy * dt); if (t.y === rest) t.vy = 0; }
        t.g.setAttribute('transform', `translate(${t.x} ${t.y}) rotate(${t.a})`);
      });
      const before = trash.length;
      trash = trash.filter(t => { if (t.y > 560) { t.g.remove(); return false; } return true; });
      if (trash.length !== before) api.info(`Trash left: ${trash.length}`);
      if (!trash.length && !api.done) api.complete();
    });
    api.info(`Trash left: ${trash.length}`);
  }
});
