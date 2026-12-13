'use strict';
/* ============================================================
   Sabotages: O2, Reactor, Lights, Comms
   ============================================================ */

/* Shared countdown for timed sabotages */
function countdown(api, secs, label, onZero) {
  const box = document.createElement('div');
  box.className = 'big-timer';
  api.stage.prepend(box);
  let left = secs;
  const end = performance.now() + secs * 1000;
  const paint = () => { box.textContent = `${label} ${Math.max(0, Math.ceil(left))}`; box.classList.toggle('low', left <= 10); };
  paint();
  let lastWhole = Math.ceil(left);
  const id = api.interval(() => {
    if (api.done) return;
    left = (end - performance.now()) / 1000;
    if (Math.ceil(left) !== lastWhole) { lastWhole = Math.ceil(left); if (left <= 10) sfx.tick(); }
    paint();
    if (left <= 0) { clearInterval(id); onZero(); }
  }, 100);
  return box;
}

/* Red Saboteur eyes that appear next to whatever they are about to mess with */
function sabEyes(api, stage) {
  const eyes = document.createElement('div');
  eyes.className = 'sab-eyes';
  eyes.innerHTML = '<i></i><i></i>';
  stage.appendChild(eyes);
  return {
    showAt(el, dy = -34) {
      const r = el.getBoundingClientRect(), sr = stage.getBoundingClientRect();
      eyes.style.left = (r.left + r.width / 2 - sr.left) + 'px';
      eyes.style.top = (r.top - sr.top + dy) + 'px';
      eyes.classList.add('show');
    },
    hide() { eyes.classList.remove('show'); }
  };
}
/* How often the Saboteurs interfere: fewer in Speedrun so best times stay fair */
const meddles = (normal, speed) => Game.speedrun ? speed : normal;

/* 1. Oxygen Depleted ------------------------------------------- */
Game.register({
  id: 'oxygen', name: 'Oxygen Depleted', room: 'O2 + Admin', icon: '🫧', type: 'sabotage',
  hint: 'Type the code from each yellow sticky note into its keypad. Fix BOTH O2 and Admin before the timer hits 0! Check your numbers: a Saboteur may sneak in and change one.',
  mount(stage, api) {
    api.alarm();
    countdown(api, 30, 'Oxygen depleted in', () => api.fail('You ran out of oxygen! The Saboteurs win!'));
    const pads = [
      { name: 'O2', code: String(randInt(10000, 99999)), entry: '', done: false },
      { name: 'Admin', code: String(randInt(10000, 99999)), entry: '', done: false }
    ];
    let cur = 0;
    const wrap = document.createElement('div');
    stage.appendChild(wrap);
    function render() {
      const p = pads[cur];
      wrap.innerHTML = `
        <div class="tabs">${pads.map((q, i) => `<button class="tab ${i === cur ? 'active' : ''} ${q.done ? 'done' : ''}" data-i="${i}">${q.done ? '✓ ' : ''}${q.name}</button>`).join('')}</div>
        <div class="keypad-wrap">
          <div class="sticky">${p.name} code:<b>${p.code}</b></div>
          <div class="keypad">
            <div class="kp-display ${p.done ? 'ok' : ''}" id="kpd">${p.done ? 'ACCEPTED' : showEntry(p)}</div>
            <div class="kp-keys">
              ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}
              <button class="kx" data-k="x" aria-label="clear">✕</button><button data-k="0">0</button><button class="kok" data-k="ok" aria-label="enter">✓</button>
            </div>
          </div>
        </div>`;
      $$('.tab', wrap).forEach(b => b.onclick = () => { cur = +b.dataset.i; sfx.click(); render(); });
      $$('.kp-keys button', wrap).forEach(b => b.onclick = () => key(b.dataset.k));
    }
    const eyes = sabEyes(api, stage);
    let scramblesLeft = meddles(2, 1), scrambling = false;
    // the changed digit glows red for a moment so sharp eyes can spot it
    const showEntry = p => p.entry.split('').map((ch, i) => i === p.hot ? `<span class="tampered">${ch}</span>` : ch).join('');
    function scramble(p) {
      scrambling = true;
      api.timeout(() => {
        if (api.done || p.done || pads[cur] !== p || p.entry.length < 2) { scrambling = false; return; }
        eyes.showAt($('#kpd', wrap), -30);
        sfx.static();
        api.timeout(() => {
          scrambling = false;
          if (api.done || p.done || pads[cur] !== p || p.entry.length < 2) { eyes.hide(); return; }
          const i = randInt(0, p.entry.length - 1);
          let nd; do { nd = String(randInt(0, 9)); } while (nd === p.entry[i]);
          p.entry = p.entry.slice(0, i) + nd + p.entry.slice(i + 1);
          p.hot = i; scramblesLeft--;
          sfx.zap(); api.info('<b style="color:#ff6b6b">👀 A Saboteur changed one of your numbers! Check it against the note.</b>');
          const d = $('#kpd', wrap); if (d) d.innerHTML = showEntry(p);
          api.timeout(() => { eyes.hide(); p.hot = -1; const d2 = $('#kpd', wrap); if (d2 && !p.done) d2.textContent = p.entry; }, 900);
        }, 600);
      }, randInt(150, 500));
    }
    function key(k) {
      const p = pads[cur];
      if (p.done || api.done) return;
      p.hot = -1;
      const d = $('#kpd', wrap);
      if (k === 'x') { p.entry = ''; sfx.buzz(); }
      else if (k === 'ok') {
        if (p.entry === p.code) {
          p.done = true; sfx.accept();
          if (pads.every(q => q.done)) { render(); api.complete(); return; }
          render();
          api.timeout(() => { if (!api.done) { cur = pads.findIndex(q => !q.done); render(); } }, 700);
          return;
        }
        sfx.error(); d.classList.add('err'); d.textContent = 'ERROR'; p.entry = '';
        api.timeout(() => { d.classList.remove('err'); d.textContent = ''; }, 600);
        return;
      } else if (p.entry.length < 5) {
        p.entry += k; sfx.beep(+k);
        // half-way through a code is the sneakiest moment to strike
        if (p.entry.length === randInt(3, 4) && scramblesLeft > 0 && !scrambling && Math.random() < 0.65) scramble(p);
      }
      d.textContent = p.entry;
    }
    render();
  }
});

/* 2. Reactor Meltdown ------------------------------------------ */
Game.register({
  id: 'meltdown', name: 'Reactor Meltdown', room: 'Reactor', icon: '☢️', type: 'sabotage',
  hint: 'Both hand scanners must be held at the same time for 3 seconds. Tap "Lock hand" on one scanner, then press and HOLD the other one. If a Saboteur shoves a hand off, put it back fast!',
  mount(stage, api) {
    api.alarm();
    countdown(api, 30, 'Reactor meltdown in', () => api.fail('The reactor melted down! The Saboteurs win!'));
    const wrap = document.createElement('div');
    stage.appendChild(wrap);
    const hand = `<svg viewBox="0 0 200 200" class="hand-pad">
      <rect width="200" height="200" fill="#10141b"/>
      <g class="grid">${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 25} 0V200M0 ${i * 25}H200" stroke="#1c2430" stroke-width="2"/>`).join('')}</g>
      <path class="palm" d="M62 178 Q46 150 48 118 L40 76 Q38 64 48 63 Q57 63 59 74 L66 104 L64 44 Q64 32 74 32 Q84 32 84 44 L86 96 L90 34 Q91 22 101 22 Q111 23 110 35 L107 96 L116 44 Q118 33 128 34 Q137 36 135 48 L126 104 L144 84 Q152 76 160 83 Q166 90 159 99 L130 140 Q120 166 116 178 Z"
        fill="none" stroke="#4ef2ff" stroke-width="5" stroke-linejoin="round"/>
      <rect class="sweep" x="0" y="0" width="200" height="14" fill="#4ef2ff" opacity="0"/>
    </svg>`;
    wrap.innerHTML = `<div class="scanners">
      ${['Upper Reactor', 'Lower Reactor'].map((n, i) => `<div class="scanner" data-i="${i}">
        <h3 class="ol">${n}</h3>${hand}
        <div class="state">Hold to stop meltdown</div>
        <button class="big-btn lock-btn">🔒 Lock hand</button></div>`).join('')}
      </div>
      <div class="reactor-progress"><div class="bar"><i id="rprog"></i></div></div>`;
    const sc = $$('.scanner', wrap).map(el => ({ el, pad: $('.hand-pad', el), state: $('.state', el), lock: $('.lock-btn', el), pressed: false, locked: false }));
    sc.forEach(s => {
      s.pad.addEventListener('pointerdown', e => { e.preventDefault(); if (api.done) return; s.pressed = true; try { s.pad.setPointerCapture(e.pointerId); } catch (_) {} sfx.click(); });
      ['pointerup', 'pointercancel'].forEach(ev => s.pad.addEventListener(ev, () => { s.pressed = false; }));
      s.lock.onclick = () => { s.locked = !s.locked; s.lock.classList.toggle('on', s.locked); s.lock.textContent = s.locked ? '🔓 Unlock hand' : '🔒 Lock hand'; sfx.clunk(); };
    });
    const eyes = sabEyes(api, stage);
    let shovesLeft = meddles(2, 1), shoving = false;
    function shove() {
      shoving = true; shovesLeft--;
      const s = pick(sc.filter(x => x.pressed || x.locked));
      eyes.showAt(s.pad, -20);
      sfx.static();
      api.timeout(() => {
        shoving = false;
        if (api.done) { eyes.hide(); return; }
        s.pressed = false;
        if (s.locked) s.lock.onclick();
        s.el.classList.remove('shoved'); void s.el.offsetWidth; s.el.classList.add('shoved');
        sfx.boom();
        api.info(`<b style="color:#ff6b6b">👀 A Saboteur shoved the hand off ${$('h3', s.el).textContent}! Put it back!</b>`);
        api.timeout(() => eyes.hide(), 500);
      }, 550);
    }
    let prog = 0, humT = 0, t = 0;
    api.loop(dt => {
      if (api.done) return;
      t += dt;
      if (!shoving && shovesLeft > 0 && prog > 0.3 && prog < 0.32 + dt / 3 && Math.random() < 0.7) shove();
      const on = sc.map(s => s.pressed || s.locked);
      sc.forEach((s, i) => {
        const palm = $('.palm', s.pad), sweep = $('.sweep', s.pad);
        palm.setAttribute('stroke', on[i] ? '#3dff6e' : '#4ef2ff');
        palm.setAttribute('fill', on[i] ? '#3dff6e33' : 'none');
        sweep.setAttribute('opacity', on[i] ? 0.5 : 0);
        sweep.setAttribute('y', 93 + Math.sin(t * 4) * 90);
        s.state.textContent = on[i] ? (on.every(Boolean) ? 'Stabilizing…' : 'Waiting for second user') : 'Hold to stop meltdown';
        s.state.style.color = on[i] ? '#6dff9a' : '#fff';
      });
      if (on.every(Boolean)) {
        prog += dt / 3;
        humT -= dt; if (humT <= 0) { sfx.hum(); humT = 0.5; }
      } else prog = 0;
      $('#rprog', wrap).style.width = Math.min(100, prog * 100) + '%';
      if (prog >= 1) api.complete();
    });
  }
});

/* 3. Fix Lights ------------------------------------------------ */
Game.register({
  id: 'lights', name: 'Fix Lights', room: 'Electrical', icon: '💡', type: 'sabotage',
  hint: 'It is dark! Flip all 5 switches ON. Watch out: the Saboteurs keep flicking them back off!',
  mount(stage, api) {
    const svg = makeSVG(stage, 600, 420);
    svg.insertAdjacentHTML('beforeend', panel(8, 8, 584, 404, 18, '#3a424f') + screws(8, 8, 584, 404) + `
      <rect x="40" y="40" width="520" height="340" rx="12" fill="#1b2028" stroke="#000" stroke-width="5"/>
      <text class="olt" x="300" y="78" text-anchor="middle" font-size="22">LIGHTS BREAKER</text>`);
    let on = [0, 1, 2, 3, 4].map(() => Math.random() < 0.5);
    if (on.every(Boolean)) on[randInt(0, 4)] = false;
    const sw = on.map((_, i) => {
      const x = 110 + i * 95;
      svg.insertAdjacentHTML('beforeend', `
        <circle id="lt${i}" cx="${x}" cy="125" r="18" stroke="#000" stroke-width="4"/>
        <rect x="${x - 26}" y="170" width="52" height="170" rx="10" fill="#0d1117" stroke="#000" stroke-width="4"/>
        <text x="${x}" y="164" text-anchor="middle" font-size="13" fill="#9aa">ON</text>
        <text x="${x}" y="358" text-anchor="middle" font-size="13" fill="#9aa">OFF</text>`);
      const g = svgEl('g', { class: 'tap' }, svg);
      g.innerHTML = `<rect x="${x - 30}" y="0" width="60" height="70" rx="10" fill="url(#steel)" stroke="#000" stroke-width="4"/>
        <path d="M${x - 18} 24h36M${x - 18} 36h36M${x - 18} 48h36" stroke="#5d6878" stroke-width="3"/>`;
      g.addEventListener('pointerdown', e => {
        e.preventDefault(); if (api.done) return;
        on[i] = !on[i]; sfx.clunk(); paint();
        if (on.every(Boolean)) { api.complete(); hideEyes(); }
      });
      return g;
    });
    const dark = document.createElement('div');
    dark.className = 'darkness';
    stage.appendChild(dark);
    let mx = 50, my = 50;
    api.listen(stage, 'pointermove', e => {
      const r = stage.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width * 100; my = (e.clientY - r.top) / r.height * 100;
      paintDark();
    });
    function paintDark() {
      const off = on.filter(v => !v).length;
      const a = off ? 0.55 + off * 0.08 : 0;
      dark.style.background = `radial-gradient(circle at ${mx}% ${my}%, rgba(0,0,0,${a * 0.35}) 0, rgba(0,0,0,${a}) 22%, rgba(0,0,0,${Math.min(0.97, a + 0.05)}) 60%)`;
    }
    function paint() {
      on.forEach((v, i) => {
        sw[i].setAttribute('transform', `translate(0 ${v ? 172 : 268})`);
        const l = $(`#lt${i}`, svg);
        l.setAttribute('fill', v ? '#3dff6e' : '#1d2a1f');
        if (v) l.setAttribute('filter', 'url(#glow)'); else l.removeAttribute('filter');
      });
      paintDark();
    }
    paint();
    // flickering hum while broken
    api.interval(() => { if (!api.done && Math.random() < 0.5) sfx.buzz(); }, 1500);

    /* ---- Saboteurs in the dark ----
       Every few seconds a pair of red eyes appears by a switch and flicks it OFF,
       and the whole room stutters. They give up after a few tries, so it is always winnable. */
    const eyes = sabEyes(api, stage);
    function hideEyes() { eyes.hide(); }
    function showEyesAt(i) { eyes.showAt(sw[i]); }
    // the lights stutter on and off: a few quick blackouts
    dark.style.transition = 'none';
    function stutter(times = 3) {
      let n = 0;
      const step = () => {
        if (api.done) { dark.style.opacity = ''; return; }
        dark.style.opacity = n % 2 ? '1' : '0.25';
        n++;
        if (n < times * 2) api.timeout(step, randInt(60, 140));
        else dark.style.opacity = '';
      };
      step();
    }
    let flicksLeft = meddles(randInt(4, 6), 3);
    function scheduleFlick() {
      api.timeout(() => {
        if (api.done) return;
        const lit = on.map((v, i) => v ? i : -1).filter(i => i >= 0);
        if (!lit.length) { scheduleFlick(); return; }
        // the sneakiest Saboteurs go for the switch you just turned on
        const i = pick(lit);
        showEyesAt(i);
        sfx.static();
        api.timeout(() => {
          if (api.done) { hideEyes(); return; }
          on[i] = false; sfx.clunk(); paint(); stutter(randInt(2, 4));
          api.info(`<b style="color:#ff6b6b">👀 A Saboteur flicked switch ${i + 1} off!</b>`);
          api.timeout(hideEyes, 500);
          flicksLeft--;
          if (flicksLeft > 0) scheduleFlick();
          else api.timeout(() => { if (!api.done) api.info('The Saboteurs ran off. Quick, finish the job!'); }, 1500);
        }, 650);
      }, randInt(2600, 4800));
    }
    scheduleFlick();
    // random flicker even when nobody is there: the wiring is fried
    api.interval(() => { if (!api.done && Math.random() < 0.35) stutter(1); }, 2200);
  }
});

/* 4. Comms Sabotage -------------------------------------------- */
Game.register({
  id: 'comms', name: 'Comms Sabotage', room: 'Communications', icon: '📡', type: 'sabotage',
  hint: 'Turn the big dial until the yellow wave matches the red wave. Hold it there until the light turns green. A Saboteur may jam the signal and move the red wave: chase it!',
  mount(stage, api) {
    const svg = makeSVG(stage, 660, 440);
    svg.insertAdjacentHTML('beforeend', panel(8, 8, 644, 424) + screws(8, 8, 644, 424) + `
      <rect x="30" y="30" width="420" height="260" rx="12" fill="#0b120c" stroke="#000" stroke-width="5"/>
      ${Array.from({ length: 8 }, (_, i) => `<path d="M${30 + i * 60} 34V286" stroke="#16301b" stroke-width="2"/>`).join('')}
      <path d="M34 160H446" stroke="#16301b" stroke-width="2"/>
      <path id="target" fill="none" stroke="#ff4545" stroke-width="4" opacity=".9"/>
      <path id="live" fill="none" stroke="#ffe23b" stroke-width="4"/>
      <circle id="lamp" cx="560" cy="70" r="24" fill="#ff3b3b" stroke="#000" stroke-width="5" filter="url(#glow)"/>
      <text x="560" y="120" text-anchor="middle" font-size="15" fill="#cdd">SIGNAL</text>
      <rect x="40" y="310" width="400" height="100" rx="10" fill="#1b2028" stroke="#000" stroke-width="4"/>
      ${Array.from({ length: 18 }, (_, i) => `<rect x="${56 + i * 21}" y="330" width="12" height="60" rx="3" fill="#0d1117"/>`).join('')}
      <text class="olt" x="240" y="368" text-anchor="middle" font-size="20" id="status">NO SIGNAL</text>
      <circle cx="560" cy="300" r="86" fill="#1b2028" stroke="#000" stroke-width="5"/>
      ${Array.from({ length: 19 }, (_, i) => { const a = (-135 + i * 15) * Math.PI / 180; return `<path d="M${560 + Math.sin(a) * 76} ${300 - Math.cos(a) * 76} L${560 + Math.sin(a) * 84} ${300 - Math.cos(a) * 84}" stroke="#9aa5b5" stroke-width="3"/>`; }).join('')}`);
    const dial = svgEl('g', { class: 'grab' }, svg);
    dial.innerHTML = `<circle cx="560" cy="300" r="66" fill="url(#steel)" stroke="#000" stroke-width="5"/>
      ${Array.from({ length: 12 }, (_, i) => `<path d="M560 236 v10" stroke="#5d6878" stroke-width="4" transform="rotate(${i * 30} 560 300)"/>`).join('')}
      <circle cx="560" cy="300" r="40" fill="#8a96a8" stroke="#000" stroke-width="3"/>
      <rect x="553" y="242" width="14" height="40" rx="6" fill="#e8343a" stroke="#000" stroke-width="3"/>`;
    const fOf = ang => 1 + (ang + 135) / 270 * 6; // 1..7 cycles across the screen
    let target = rand(2, 6);
    let ang = 0;
    do { ang = rand(-135, 135); } while (Math.abs(fOf(ang) - target) < 1.5);
    const wave = (f, amp, phase, jitter) => {
      let d = '';
      for (let x = 0; x <= 412; x += 4) {
        const y = 160 + Math.sin(x / 412 * f * Math.PI * 2 + phase) * amp + (jitter ? rand(-jitter, jitter) : 0);
        d += (x ? 'L' : 'M') + (34 + x) + ' ' + y.toFixed(1);
      }
      return d;
    };
    let last = 0, ph = 0, stT = 0, good = 0;
    const eyes = sabEyes(api, stage);
    const screen = svg.querySelector('rect[x="30"][y="30"]');
    let jamsLeft = meddles(randInt(2, 3), 1), jamT = 0, jamFrom = 0, jamTo = 0, checked = false;
    function jam() {
      jamsLeft--;
      jamFrom = target;
      do { jamTo = clamp(target + (Math.random() < 0.5 ? -1 : 1) * rand(0.9, 1.6), 1.5, 6.5); } while (Math.abs(jamTo - target) < 0.6);
      jamT = 1.2;
      eyes.showAt(screen, 6);
      sfx.static(0.35); sfx.zap();
      api.info('<b style="color:#ff6b6b">👀 A Saboteur jammed the signal! Find it again!</b>');
      api.timeout(() => eyes.hide(), 1300);
    }
    api.drag(dial, svg, {
      start(p) { last = Math.atan2(p.x - 560, 300 - p.y) * 180 / Math.PI; sfx.click(); },
      move(p) {
        const a = Math.atan2(p.x - 560, 300 - p.y) * 180 / Math.PI;
        let d = a - last; if (d > 180) d -= 360; if (d < -180) d += 360;
        last = a; ang = clamp(ang + d, -135, 135);
      }
    });
    api.loop(dt => {
      if (api.done) return;
      ph += dt * 3;
      if (jamT > 0) { // the red wave slides to a new frequency
        jamT = Math.max(0, jamT - dt);
        target = jamTo + (jamFrom - jamTo) * (jamT / 1.2);
      }
      const f = fOf(ang), diff = Math.abs(f - target);
      const close = diff < 0.15 && jamT === 0;
      if (!close) checked = false;
      else if (good > 0.4 && !checked) { checked = true; if (jamsLeft > 0 && Math.random() < 0.65) { jam(); good = 0; } }
      dial.setAttribute('transform', `rotate(${ang} 560 300)`);
      $('#target', svg).setAttribute('d', wave(target, 70, ph, 0));
      $('#live', svg).setAttribute('d', wave(f, 70, ph, Math.min(40, diff * 18)));
      stT -= dt; if (stT <= 0) { sfx.static(clamp(diff / 5, 0, 0.25)); stT = 0.3; }
      const lamp = $('#lamp', svg);
      lamp.setAttribute('fill', close ? '#3dff6e' : '#ff3b3b');
      $('#status', svg).textContent = jamT > 0 ? 'JAMMED!' : close ? 'SIGNAL LOCKED…' : diff < 0.8 ? 'GETTING CLOSER…' : 'NO SIGNAL';
      good = close ? good + dt : 0;
      if (good > 0.8) { $('#status', svg).textContent = 'COMMS RESTORED'; api.complete(); }
    });
  }
});
