'use strict';
/* ============================================================
   Crew tasks 10–18
   ============================================================ */

/* Small helper: draw a crew figure inside an SVG group */
function crewInto(g, color, size = 90) {
  const inner = crewSVG({ color }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const w = size, h = size * 230 / 132;
  g.innerHTML = `<svg x="${-w / 2}" y="${-h * (222 / 230)}" width="${w}" height="${h}" viewBox="-6 -62 132 230">${inner}</svg>`;
}

/* 10. Unlock Manifolds ----------------------------------------- */
Game.register({
  id: 'manifolds', name: 'Unlock Manifolds', room: 'Reactor', icon: '🔢', type: 'task',
  hint: 'Tap the numbers in order from 1 to 10. A wrong tap resets the board!',
  mount(stage, api) {
    const svg = makeSVG(stage, 620, 320);
    svg.insertAdjacentHTML('beforeend', panel(8, 8, 604, 304, 18, '#1e3a66') + screws(8, 8, 604, 304));
    const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    let next = 1, locked = false;
    const btns = nums.map((n, i) => {
      const x = 40 + (i % 5) * 110, y = 50 + Math.floor(i / 5) * 120;
      const g = svgEl('g', { class: 'tap' }, svg);
      g.innerHTML = `<rect x="${x}" y="${y + 5}" width="96" height="100" rx="12" fill="#000"/>
        <rect class="face" x="${x}" y="${y}" width="96" height="100" rx="12" fill="#3a78d8" stroke="#000" stroke-width="4"/>
        <rect x="${x + 8}" y="${y + 6}" width="80" height="26" rx="8" fill="#ffffff2a"/>
        <text class="olt" x="${x + 48}" y="${y + 66}" text-anchor="middle" font-size="40">${n}</text>`;
      g.addEventListener('pointerdown', e => { e.preventDefault(); press(n, g); });
      return { n, g };
    });
    const face = g => g.querySelector('.face');
    function press(n, g) {
      if (locked || api.done || n < next) return;
      if (n === next) {
        face(g).setAttribute('fill', '#2fbf5a'); sfx.beep(n); next++;
        if (next > 10) api.timeout(() => api.complete(), 250);
      } else {
        locked = true; sfx.error();
        btns.forEach(b => face(b.g).setAttribute('fill', '#e8343a'));
        api.timeout(() => { btns.forEach(b => face(b.g).setAttribute('fill', '#3a78d8')); next = 1; locked = false; }, 600);
      }
    }
  }
});

/* 11. Divert Power (two stages) -------------------------------- */
Game.register({
  id: 'divert', name: 'Divert Power', room: 'Electrical → any room', icon: '⚡', type: 'task',
  hint: 'Stage 1: slide the glowing orange lever all the way up. Stage 2: flip the breaker switch.',
  mount(stage, api) {
    const ROOMS = [['ENG', 'Engines'], ['WPN', 'Weapons'], ['SHD', 'Shields'], ['NAV', 'Navigation'], ['COM', 'Communications'], ['O2', 'O2'], ['SEC', 'Security'], ['LAB', 'Lab']];
    const target = randInt(0, ROOMS.length - 1);
    function stage1() {
      stage.innerHTML = '';
      api.info(`Stage 1 of 2 — Electrical: divert power to <b>${ROOMS[target][1]}</b>`);
      const svg = makeSVG(stage, 660, 420);
      svg.insertAdjacentHTML('beforeend', panel(8, 8, 644, 404) + screws(8, 8, 644, 404) +
        `<rect x="30" y="30" width="600" height="40" rx="8" fill="#1b2028" stroke="#000" stroke-width="3"/>
         <path id="bus" d="M50 50 H610" stroke="#4a3a1a" stroke-width="8"/>`);
      const TOP = 110, BOT = 320;
      let knob;
      ROOMS.forEach(([ab], i) => {
        const x = 72 + i * 74, on = i === target;
        svg.insertAdjacentHTML('beforeend', `
          <line x1="${x}" y1="50" x2="${x}" y2="${TOP - 10}" stroke="${on ? '#ff9a1c' : '#3a4250'}" stroke-width="5" ${on ? 'filter="url(#glow)"' : ''}/>
          <rect x="${x - 10}" y="${TOP - 10}" width="20" height="${BOT - TOP + 20}" rx="10" fill="#0d1117" stroke="#000" stroke-width="3"/>
          <text class="olt" x="${x}" y="385" text-anchor="middle" font-size="17">${ab}</text>`);
        const k = svgEl('rect', { x: x - 24, y: BOT - 12, width: 48, height: 24, rx: 6, fill: on ? '#ff9a1c' : '#6b7383', stroke: '#000', 'stroke-width': 4 }, svg);
        if (on) { k.setAttribute('filter', 'url(#glow)'); knob = { k, x }; }
      });
      let y = BOT;
      api.drag(knob.k, svg, {
        start() { sfx.click(); },
        move(p) { y = clamp(p.y, TOP, BOT); knob.k.setAttribute('y', y - 12); if (Math.random() < 0.2) sfx.slide(); },
        end() {
          if (y <= TOP + 12) {
            y = TOP; knob.k.setAttribute('y', y - 12); knob.k.setAttribute('fill', '#3dff6e');
            $('#bus', svg).setAttribute('stroke', '#ffd23b'); $('#bus', svg).setAttribute('filter', 'url(#glow)');
            sfx.zap(); sfx.accept();
            api.info(`Power diverted! Now go to <b>${ROOMS[target][1]}</b>.`);
            svgButton(svg, 200, 170, 260, 70, `Go to ${ROOMS[target][0]} ▶`, '#2fbf5a', () => { sfx.click(); stage2(); }, 26);
          }
        }
      });
    }
    function stage2() {
      stage.innerHTML = '';
      api.info(`Stage 2 of 2 — ${ROOMS[target][1]}: accept the diverted power`);
      const svg = makeSVG(stage, 600, 420);
      svg.insertAdjacentHTML('beforeend', panel(8, 8, 584, 404) + screws(8, 8, 584, 404) + `
        <text class="olt" x="300" y="62" text-anchor="middle" font-size="26">ACCEPT DIVERTED POWER</text>
        <circle cx="300" cy="235" r="120" fill="#1b2028" stroke="#000" stroke-width="6"/>
        <circle cx="300" cy="235" r="96" fill="url(#metalDark)" stroke="#000" stroke-width="4"/>
        <text x="300" y="104" text-anchor="middle" font-size="18" fill="#9aa">OFF</text>
        <text x="440" y="241" text-anchor="middle" font-size="18" fill="#9aa">ON</text>
        <circle id="lamp" cx="520" cy="110" r="18" fill="#4a1515" stroke="#000" stroke-width="4"/>`);
      const lever = svgEl('g', { class: 'tap', style: 'transition: transform .35s cubic-bezier(.3,1.5,.5,1); transform-origin: 300px 235px' }, svg);
      lever.innerHTML = `<rect x="284" y="130" width="32" height="110" rx="10" fill="url(#steel)" stroke="#000" stroke-width="4"/>
        <rect x="276" y="120" width="48" height="34" rx="10" fill="#e8343a" stroke="#000" stroke-width="4"/>
        <circle cx="300" cy="235" r="26" fill="#5d6878" stroke="#000" stroke-width="4"/>`;
      lever.addEventListener('click', () => {
        if (api.done) return;
        lever.style.transform = 'rotate(90deg)';
        sfx.clunk(); sfx.zap();
        $('#lamp', svg).setAttribute('fill', '#3dff6e'); $('#lamp', svg).setAttribute('filter', 'url(#glow)');
        api.timeout(() => api.complete(), 500);
      });
    }
    stage1();
  }
});

/* 12. Align Engine Output (two stages) ------------------------- */
Game.register({
  id: 'align', name: 'Align Engine Output', room: 'Upper & Lower Engine', icon: '🚀', type: 'task',
  hint: 'Drag the slider on the right up or down until the engine lines up with the dotted center line.',
  mount(stage, api) {
    const STAGES = ['Upper Engine', 'Lower Engine'];
    function run(si) {
      stage.innerHTML = '';
      api.info(`Stage ${si + 1} of 2 — ${STAGES[si]}`);
      const svg = makeSVG(stage, 640, 420);
      svg.insertAdjacentHTML('beforeend', panel(8, 8, 624, 404) + `
        <rect x="26" y="26" width="470" height="368" rx="12" fill="#081420" stroke="#000" stroke-width="4"/>
        ${Array.from({ length: 9 }, (_, i) => `<path d="M${26 + i * 58} 30 V390" stroke="#123049" stroke-width="2"/>`).join('')}
        ${Array.from({ length: 7 }, (_, i) => `<path d="M30 ${26 + i * 58} H492" stroke="#123049" stroke-width="2"/>`).join('')}
        <line id="center" x1="30" y1="210" x2="492" y2="210" stroke="#ffd23b" stroke-width="3" stroke-dasharray="12 10"/>
        <rect x="532" y="40" width="70" height="340" rx="14" fill="#12161c" stroke="#000" stroke-width="4"/>
        <path d="M567 60 V360" stroke="#2c333e" stroke-width="8"/>
        <path d="M548 210 H586" stroke="#ffd23b" stroke-width="3"/>`);
      const engine = svgEl('g', {}, svg);
      engine.innerHTML = `
        <path d="M70 160 L250 180 L250 240 L70 260 Z" fill="none" stroke="#4ef2ff" stroke-width="4"/>
        <ellipse cx="70" cy="210" rx="18" ry="50" fill="none" stroke="#4ef2ff" stroke-width="4"/>
        <ellipse cx="250" cy="210" rx="9" ry="30" fill="none" stroke="#4ef2ff" stroke-width="4"/>
        <path d="M70 185 L250 195 M70 235 L250 225 M120 166 V254 M170 172 V248" stroke="#4ef2ff" stroke-width="2" opacity=".7"/>
        <line id="beamLine" x1="250" y1="210" x2="480" y2="210" stroke="#ff6b6b" stroke-width="4" stroke-dasharray="4 8"/>`;
      const handle = svgEl('g', {}, svg);
      handle.innerHTML = `<path d="M545 -18 H592 V18 H545 L530 0 Z" fill="#ff9a1c" stroke="#000" stroke-width="4"/><path d="M552 -6 H584 M552 6 H584" stroke="#00000066" stroke-width="3"/>`;
      let y = 210 + pick([-1, 1]) * rand(70, 140);
      const paint = () => {
        handle.setAttribute('transform', `translate(0 ${y})`);
        engine.setAttribute('transform', `rotate(${(y - 210) * 0.16} 70 210)`);
      };
      paint();
      let locked = false;
      api.drag(handle, svg, {
        start() { if (locked) return false; sfx.click(); },
        move(p) { y = clamp(p.y, 62, 358); paint(); },
        end() {
          if (Math.abs(y - 210) < 9) {
            locked = true;
            y = 210; paint();
            $('#center', svg).setAttribute('stroke', '#3dff6e'); $('#center', svg).setAttribute('filter', 'url(#glow)');
            $('#beamLine', svg).setAttribute('stroke', '#3dff6e');
            handle.querySelector('path').setAttribute('fill', '#3dff6e');
            sfx.accept();
            api.timeout(() => {
              if (si === 0) {
                svgButton(svg, 140, 300, 260, 64, 'Go to Lower Engine ▶', '#2fbf5a', () => { sfx.click(); run(1); }, 22);
              } else api.complete();
            }, 500);
          } else sfx.buzz();
        }
      });
    }
    run(0);
  }
});

/* 13. Fuel Engines (four stages) ------------------------------- */
Game.register({
  id: 'fuel', name: 'Fuel Engines', room: 'Storage → Engines', icon: '⛽', type: 'task',
  hint: 'Hold the button to fill the gas can in Storage, then hold it again at the engine to pour the fuel in. Do it for both engines!',
  mount(stage, api) {
    const STEPS = [
      { place: 'Storage', mode: 'fill' }, { place: 'Upper Engine', mode: 'empty' },
      { place: 'Storage', mode: 'fill' }, { place: 'Lower Engine', mode: 'empty' }
    ];
    let can = 0;
    function run(si) {
      const st = STEPS[si];
      stage.innerHTML = '';
      api.info(`Step ${si + 1} of 4 — ${st.place}: ${st.mode === 'fill' ? 'fill the gas can' : 'fuel the engine'}`);
      const svg = makeSVG(stage, 620, 440, `<defs><clipPath id="canClip"><rect x="200" y="110" width="170" height="250" rx="22"/></clipPath>
        <clipPath id="tankClip"><rect x="440" y="80" width="90" height="280" rx="14"/></clipPath></defs>`);
      svg.insertAdjacentHTML('beforeend', panel(8, 8, 604, 424, 18, '#262c36') + `
        <text class="olt" x="310" y="50" text-anchor="middle" font-size="26">${st.place.toUpperCase()}</text>
        <path d="M230 110 V80 Q230 66 246 66 H300 Q316 66 316 80 V110" fill="none" stroke="#000" stroke-width="16"/>
        <path d="M230 110 V80 Q230 66 246 66 H300 Q316 66 316 80 V110" fill="none" stroke="#b8222a" stroke-width="9"/>
        <path d="M350 110 L380 72 L396 82 L370 116 Z" fill="#9aa5b5" stroke="#000" stroke-width="4"/>
        <rect x="200" y="110" width="170" height="250" rx="22" fill="#5a1015" stroke="#000" stroke-width="5"/>
        <rect id="canFuel" x="200" y="360" width="170" height="0" fill="#e8343a" clip-path="url(#canClip)"/>
        <rect x="200" y="110" width="170" height="250" rx="22" fill="none" stroke="#000" stroke-width="5"/>
        <path d="M222 140 L348 330 M348 140 L222 330" stroke="#00000044" stroke-width="10"/>
        <circle id="light" cx="96" cy="120" r="20" fill="#4a1515" stroke="#000" stroke-width="4"/>
        <text x="96" y="160" text-anchor="middle" font-size="14" fill="#cdd">${st.mode === 'fill' ? 'CAN FULL' : 'TANK FULL'}</text>`);
      const isEngine = st.mode === 'empty';
      let tank = 0;
      if (isEngine) {
        svg.insertAdjacentHTML('beforeend', `
          <rect x="440" y="80" width="90" height="280" rx="14" fill="#10161e" stroke="#000" stroke-width="5"/>
          <rect id="tankFuel" x="440" y="360" width="90" height="0" fill="#ffb21c" clip-path="url(#tankClip)"/>
          <rect x="440" y="80" width="90" height="280" rx="14" fill="none" stroke="#000" stroke-width="5"/>
          ${[0.25, 0.5, 0.75].map(f => `<path d="M440 ${360 - f * 280} h20" stroke="#fff8" stroke-width="3"/>`).join('')}
          <text x="485" y="384" text-anchor="middle" font-size="14" fill="#cdd">ENGINE TANK</text>
          <path d="M380 76 Q420 40 470 76" stroke="#ffb21c" stroke-width="6" fill="none" stroke-dasharray="8 6" id="pour" opacity="0"/>`);
      } else {
        svg.insertAdjacentHTML('beforeend', `
          <rect x="430" y="100" width="120" height="70" rx="10" fill="#3a4250" stroke="#000" stroke-width="4"/>
          <rect x="478" y="168" width="20" height="40" fill="#2a2f38" stroke="#000" stroke-width="3"/>
          <path d="M488 206 V300" stroke="#e8343a" stroke-width="10" id="pour" opacity="0"/>
          <text x="490" y="140" text-anchor="middle" font-size="15" fill="#fff">FUEL PUMP</text>`);
      }
      const paint = () => {
        $('#canFuel', svg).setAttribute('y', 360 - can * 250); $('#canFuel', svg).setAttribute('height', can * 250);
        if (isEngine) { $('#tankFuel', svg).setAttribute('y', 360 - tank * 280); $('#tankFuel', svg).setAttribute('height', tank * 280); }
      };
      paint();
      let holding = false, gT = 0, finished = false;
      const btn = svgButton(svg, 40, 330, 140, 80, isEngine ? 'HOLD' : 'HOLD', '#3a78d8', () => {}, 30);
      btn.style.touchAction = 'none';
      btn.addEventListener('pointerdown', e => { e.preventDefault(); if (!finished) { holding = true; try { btn.setPointerCapture(e.pointerId); } catch (_) {} } });
      ['pointerup', 'pointercancel'].forEach(ev => btn.addEventListener(ev, () => { holding = false; }));
      api.loop(dt => {
        $('#pour', svg).setAttribute('opacity', holding && !finished ? 1 : 0);
        if (!holding || finished) return;
        gT -= dt; if (gT <= 0) { sfx.gurgle(); gT = 0.28; }
        const rate = dt / 3;
        if (isEngine) { can = Math.max(0, can - rate); tank = Math.min(1, tank + rate); }
        else can = Math.min(1, can + rate);
        paint();
        if ((isEngine && tank >= 1) || (!isEngine && can >= 1)) {
          finished = true; holding = false;
          $('#light', svg).setAttribute('fill', '#3dff6e'); $('#light', svg).setAttribute('filter', 'url(#glow)');
          sfx.accept();
          if (si === 3) api.timeout(() => api.complete(), 400);
          else api.timeout(() => {
            svgButton(svg, 360, 380, 240, 46, `Go to ${STEPS[si + 1].place} ▶`, '#2fbf5a', () => { sfx.click(); run(si + 1); }, 19);
          }, 300);
        }
      });
    }
    run(0);
  }
});

/* 14. Download / Upload Data ----------------------------------- */
Game.register({
  id: 'data', name: 'Download & Upload Data', room: 'Any room → Admin', icon: '📁', type: 'task',
  hint: 'Press Download and wait for the files to copy. Then go to Admin and press Upload.',
  mount(stage, api) {
    const room = pick(['Cafeteria', 'Weapons', 'Navigation', 'Communications', 'Electrical']);
    const col = pick(CREW_COLORS).c;
    function run(upload) {
      stage.innerHTML = '';
      api.info(upload ? 'Stage 2 of 2 — Admin: upload the data' : `Stage 1 of 2 — ${room}: download the data`);
      const svg = makeSVG(stage, 640, 400);
      const folder = (x, label, glow) => `
        <g transform="translate(${x} 150)">
          <path d="M-60 -40 H-20 L-10 -52 H60 V50 H-60 Z" fill="#f2b632" stroke="#000" stroke-width="5"/>
          <rect x="-60" y="-30" width="120" height="80" rx="4" fill="#ffd25a" stroke="#000" stroke-width="5"/>
          <text class="olt" x="0" y="86" text-anchor="middle" font-size="18">${label}</text>
          ${glow ? '<circle cx="0" cy="10" r="70" fill="#4ef2ff" opacity=".12"/>' : ''}
        </g>`;
      const tablet = (x, label) => `
        <g transform="translate(${x} 150)">
          <rect x="-46" y="-62" width="92" height="124" rx="12" fill="#222934" stroke="#000" stroke-width="5"/>
          <rect x="-36" y="-50" width="72" height="92" rx="4" fill="#0f2b45"/>
          <path d="M-20 -20 h40 M-20 -4 h40 M-20 12 h26" stroke="#4ef2ff" stroke-width="5"/>
          <text class="olt" x="0" y="96" text-anchor="middle" font-size="18">${label}</text>
        </g>`;
      svg.insertAdjacentHTML('beforeend', panel(8, 8, 624, 384, 18, '#1b2230') +
        (upload ? tablet(110, 'MY TABLET') + folder(530, 'HEADQUARTERS', true) : folder(110, room.toUpperCase()) + tablet(530, 'MY TABLET')) + `
        <rect x="70" y="300" width="500" height="34" rx="8" fill="#0d1117" stroke="#000" stroke-width="4"/>
        <rect id="pbar" x="74" y="304" width="0" height="26" rx="5" fill="#3dff6e"/>
        <text id="ptext" class="olt" x="320" y="366" text-anchor="middle" font-size="19"> </text>`);
      const walker = svgEl('g', { opacity: 0 }, svg);
      const body = svgEl('g', {}, walker);
      crewInto(body, col, 64);
      const paper = svgEl('rect', { x: 14, y: -60, width: 26, height: 32, rx: 3, fill: '#fff', stroke: '#000', 'stroke-width': 3 }, walker);
      const btn = svgButton(svg, 230, 170, 180, 64, upload ? 'Upload' : 'Download', '#3a78d8', () => {
        btn.remove(); sfx.click(); transfer();
      }, 26);
      function transfer() {
        const T = 7;
        let t = 0, x = 190, dir = 1, tick = 0;
        walker.setAttribute('opacity', 1);
        api.loop(dt => {
          if (api.done && upload) return;
          t += dt; tick += dt;
          if (tick > 0.5) { tick = 0; sfx.tick(); }
          x += dir * 150 * dt;
          if (x > 450) { x = 450; dir = -1; } if (x < 190) { x = 190; dir = 1; }
          const bob = Math.abs(Math.sin(t * 10)) * 5;
          walker.setAttribute('transform', `translate(${x} ${238 - bob})`);
          body.setAttribute('transform', `scale(${dir === 1 ? 1 : -1} 1)`);
          paper.setAttribute('opacity', (dir === 1) ? 1 : 0.15);
          const pct = Math.min(1, t / T);
          $('#pbar', svg).setAttribute('width', 492 * pct);
          $('#ptext', svg).textContent = pct < 1 ? `${upload ? 'Uploading' : 'Downloading'}… ${Math.round(pct * 100)}%  ·  Estimated time: ${Math.ceil(T - t)}s` : 'Complete!';
          if (pct >= 1 && walker.getAttribute('opacity') === '1') {
            walker.setAttribute('opacity', 0);
            sfx.accept();
            if (upload) api.complete();
            else svgButton(svg, 200, 170, 240, 64, 'Go to Admin ▶', '#2fbf5a', () => { sfx.click(); run(true); }, 24);
          }
        });
      }
    }
    run(false);
  }
});

/* 15. Clean Vent ----------------------------------------------- */
Game.register({
  id: 'vent', name: 'Clean Vent', room: 'Any room', icon: '🍕', type: 'task',
  hint: 'Tap the vent to open it, then tap every piece of junk to clean it out.',
  mount(stage, api) {
    const svg = makeSVG(stage, 520, 520, `<defs><pattern id="floorP" width="52" height="52" patternUnits="userSpaceOnUse">
      <rect width="52" height="52" fill="#4a5262"/><rect width="50" height="50" fill="#5b6475"/></pattern></defs>`);
    svg.insertAdjacentHTML('beforeend', `<rect width="520" height="520" fill="url(#floorP)"/>
      <rect x="60" y="60" width="400" height="400" rx="10" fill="url(#steel)" stroke="#000" stroke-width="6"/>
      <rect x="84" y="84" width="352" height="352" rx="6" fill="#0d0f13" stroke="#000" stroke-width="4"/>`);
    const junk = svgEl('g', {}, svg);
    const kinds = shuffle(['pizza', 'pizza', 'pizza', 'clip', 'clip', 'clip', 'ball', 'ball', 'ball']);
    const spots = shuffle(Array.from({ length: 9 }, (_, i) => [150 + (i % 3) * 110 + rand(-20, 20), 150 + Math.floor(i / 3) * 110 + rand(-20, 20)]));
    let left = kinds.length;
    kinds.forEach((k, i) => {
      const g = svgEl('g', { class: 'tap' }, junk);
      const [x, y] = spots[i];
      g.setAttribute('transform', `translate(${x} ${y}) rotate(${rand(0, 360)})`);
      if (k === 'pizza') g.innerHTML = `<path d="M0 -36 L30 26 Q0 38 -30 26 Z" fill="#ffd25a" stroke="#000" stroke-width="3"/><path d="M-30 26 Q0 38 30 26 L33 32 Q0 46 -33 32 Z" fill="#c98b3a" stroke="#000" stroke-width="3"/><circle cx="-6" cy="4" r="6" fill="#d33"/><circle cx="9" cy="16" r="6" fill="#d33"/><circle cx="1" cy="-14" r="5" fill="#d33"/>`;
      if (k === 'clip') g.innerHTML = `<path d="M-8 -30 V22 a10 10 0 0 0 20 0 V-24 a7 7 0 0 0 -14 0 V16" fill="none" stroke="#000" stroke-width="8" stroke-linecap="round"/><path d="M-8 -30 V22 a10 10 0 0 0 20 0 V-24 a7 7 0 0 0 -14 0 V16" fill="none" stroke="#d7dde6" stroke-width="4" stroke-linecap="round"/><circle r="34" fill="transparent"/>`;
      if (k === 'ball') g.innerHTML = `<circle r="26" fill="#d6f23b" stroke="#000" stroke-width="3"/><path d="M-22 -14 Q0 0 -22 14 M22 -14 Q0 0 22 14" stroke="#fff" stroke-width="3" fill="none"/>`;
      g.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (api.done || g.dataset.gone) return;
        g.dataset.gone = 1; sfx.pop();
        g.style.transition = 'opacity .3s, transform .3s'; g.style.opacity = 0;
        api.timeout(() => g.remove(), 320);
        left--; api.info(`Junk left: ${left}`);
        if (!left) api.timeout(() => api.complete(), 350);
      });
    });
    const grate = svgEl('g', { class: 'tap', style: 'transition: transform .6s cubic-bezier(.5,-0.3,.7,1)' }, svg);
    grate.innerHTML = `<rect x="70" y="70" width="380" height="380" rx="8" fill="url(#metal)" stroke="#000" stroke-width="5"/>
      ${Array.from({ length: 9 }, (_, i) => `<rect x="100" y="${100 + i * 37}" width="320" height="20" rx="8" fill="#1b2028" stroke="#000" stroke-width="3"/>`).join('')}
      ${screws(70, 70, 380, 380, 16)}`;
    grate.addEventListener('click', () => {
      if (grate.dataset.open) return;
      grate.dataset.open = 1; sfx.clunk(); sfx.slide();
      grate.style.transform = 'translate(380px, -40px) rotate(25deg)';
      api.timeout(() => { grate.style.display = 'none'; }, 650);
      api.info(`Junk left: ${left}`);
    });
    api.info('Tap the vent to open it.');
  }
});

/* 16. Stabilize Steering --------------------------------------- */
Game.register({
  id: 'steering', name: 'Stabilize Steering', room: 'Navigation', icon: '🎯', type: 'task',
  hint: 'Drag the round target to the very center of the screen and let go.',
  mount(stage, api) {
    const svg = makeSVG(stage, 520, 520);
    svg.insertAdjacentHTML('beforeend', `
      <rect x="4" y="4" width="512" height="512" rx="20" fill="url(#screenGreen)" stroke="#000" stroke-width="6"/>
      ${Array.from({ length: 11 }, (_, i) => `<path d="M${20 + i * 48} 12V508M12 ${20 + i * 48}H508" stroke="#1f7a43" stroke-width="1.5" opacity=".5"/>`).join('')}
      <circle cx="260" cy="260" r="10" fill="none" stroke="#3dff6e" stroke-width="3"/>
      <line id="hx" x1="12" y1="0" x2="508" y2="0" stroke="#6dff9a" stroke-width="3" stroke-dasharray="10 8"/>
      <line id="vy" x1="0" y1="12" x2="0" y2="508" stroke="#6dff9a" stroke-width="3" stroke-dasharray="10 8"/>`);
    const ret = svgEl('g', {}, svg);
    ret.innerHTML = `<circle r="52" fill="#3dff6e22" stroke="#bfffd2" stroke-width="5"/><circle r="22" fill="none" stroke="#bfffd2" stroke-width="3"/>
      <path d="M-70 0H-30M30 0H70M0 -70V-30M0 30V70" stroke="#bfffd2" stroke-width="4"/>`;
    const a = rand(0, Math.PI * 2), d = rand(130, 190);
    let x = 260 + Math.cos(a) * d, y = 260 + Math.sin(a) * d, ox, oy;
    const paint = () => {
      ret.setAttribute('transform', `translate(${x} ${y})`);
      $('#hx', svg).setAttribute('y1', y); $('#hx', svg).setAttribute('y2', y);
      $('#vy', svg).setAttribute('x1', x); $('#vy', svg).setAttribute('x2', x);
    };
    paint();
    api.drag(ret, svg, {
      start(p) { ox = p.x - x; oy = p.y - y; sfx.click(); },
      move(p) { x = clamp(p.x - ox, 40, 480); y = clamp(p.y - oy, 40, 480); paint(); },
      end() {
        if (Math.hypot(x - 260, y - 260) < 14) {
          x = 260; y = 260; paint();
          ['#hx', '#vy'].forEach(s => { $(s, svg).setAttribute('stroke', '#3dff6e'); $(s, svg).setAttribute('stroke-dasharray', ''); $(s, svg).setAttribute('filter', 'url(#glow)'); });
          api.complete();
        } else sfx.buzz();
      }
    });
  }
});

/* 17. Chart Course --------------------------------------------- */
Game.register({
  id: 'chart', name: 'Chart Course', room: 'Navigation', icon: '🗺️', type: 'task',
  hint: 'Drag the little ship along the dotted path through all four waypoints.',
  mount(stage, api) {
    const svg = makeSVG(stage, 660, 420);
    const pts = [[60, rand(80, 340)], [200, rand(70, 350)], [340, rand(70, 350)], [470, rand(70, 350)], [600, rand(80, 340)]];
    svg.insertAdjacentHTML('beforeend', `
      <rect x="4" y="4" width="652" height="412" rx="20" fill="url(#screenBlue)" stroke="#000" stroke-width="6"/>
      ${Array.from({ length: 12 }, (_, i) => `<path d="M${10 + i * 56} 10V410" stroke="#2a5a9a" stroke-width="1.5" opacity=".5"/>`).join('')}
      ${Array.from({ length: 8 }, (_, i) => `<path d="M10 ${10 + i * 56}H650" stroke="#2a5a9a" stroke-width="1.5" opacity=".5"/>`).join('')}
      ${Array.from({ length: 40 }, () => `<circle cx="${rand(10, 650)}" cy="${rand(10, 410)}" r="${rand(0.8, 2.2)}" fill="#fff" opacity="${rand(0.3, 0.9)}"/>`).join('')}
      <polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#c7e3ff" stroke-width="4" stroke-dasharray="3 12" stroke-linecap="round"/>
      <polyline id="trail" points="${pts[0].join(',')}" fill="none" stroke="#4ef2ff" stroke-width="5" stroke-linecap="round"/>
      ${pts.slice(1).map((p, i) => `<circle id="wp${i}" cx="${p[0]}" cy="${p[1]}" r="18" fill="#0b1c33" stroke="#c7e3ff" stroke-width="4"/>`).join('')}`);
    const ship = svgEl('g', {}, svg);
    ship.innerHTML = `<circle r="36" fill="transparent"/>
      <path d="M26 0 L-14 -16 L-8 0 L-14 16 Z" fill="#e9eef5" stroke="#000" stroke-width="3"/>
      <path d="M-10 -6 L-24 0 L-10 6" fill="#ff9a1c" stroke="#000" stroke-width="2"/>
      <circle cx="6" cy="0" r="5" fill="#4ef2ff" stroke="#000" stroke-width="2"/>`;
    let seg = 0, t = 0;
    const done = [pts[0].join(',')];
    const pos = () => { const [a, b] = [pts[seg], pts[seg + 1]]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    const paint = () => {
      const [x, y] = pos(); const [a, b] = [pts[seg], pts[seg + 1]];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
      ship.setAttribute('transform', `translate(${x} ${y}) rotate(${ang})`);
      $('#trail', svg).setAttribute('points', [...done, `${x},${y}`].join(' '));
    };
    paint();
    api.drag(ship, svg, {
      start() { sfx.click(); },
      move(p) {
        const [a, b] = [pts[seg], pts[seg + 1]];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const nt = ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (dx * dx + dy * dy);
        // must stay near the path
        const [px, py] = [a[0] + dx * clamp(nt, 0, 1), a[1] + dy * clamp(nt, 0, 1)];
        if (Math.hypot(p.x - px, p.y - py) > 90) return;
        t = clamp(nt, 0, 1);
        if (t > 0.97) {
          const wp = $(`#wp${seg}`, svg);
          wp.setAttribute('fill', '#3dff6e'); wp.setAttribute('filter', 'url(#glow)');
          sfx.accept();
          done.push(pts[seg + 1].join(','));
          if (seg === pts.length - 2) { t = 1; paint(); api.complete(); return; }
          seg++; t = 0;
        }
        paint();
      }
    });
  }
});

/* 18. Inspect Sample ------------------------------------------- */
Game.register({
  id: 'sample', name: 'Inspect Sample', room: 'MedBay', icon: '🧪', type: 'task',
  hint: 'Press the green button and wait for the test to finish (or Fast-Forward). Then press the button under the RED tube.',
  mount(stage, api) {
    const svg = makeSVG(stage, 620, 460, `<defs>${[0, 1, 2, 3, 4].map(i => `<clipPath id="tube${i}"><rect x="${100 + i * 95}" y="110" width="50" height="200" rx="25"/></clipPath>`).join('')}</defs>`);
    svg.insertAdjacentHTML('beforeend', panel(8, 8, 604, 444) + `
      <rect x="40" y="28" width="440" height="56" rx="8" fill="#0c1a10" stroke="#000" stroke-width="4"/>
      <text id="disp" x="260" y="65" text-anchor="middle" font-size="22" fill="#6dff9a" font-family="Courier New, monospace">PRESS TO START →</text>
      <rect x="60" y="300" width="500" height="26" rx="6" fill="#2c333e" stroke="#000" stroke-width="4"/>
      ${[0, 1, 2, 3, 4].map(i => `
        <rect id="fill${i}" x="${100 + i * 95}" y="310" width="50" height="0" fill="#3aa0ff" clip-path="url(#tube${i})"/>
        <rect x="${100 + i * 95}" y="110" width="50" height="200" rx="25" fill="#bfe6ff22" stroke="#000" stroke-width="4"/>
        <rect x="${108 + i * 95}" y="122" width="8" height="160" rx="4" fill="#ffffff55"/>`).join('')}`);
    const startBtn = svgButton(svg, 500, 26, 90, 60, '▶', '#2fbf5a', () => begin(), 30);
    const sel = [0, 1, 2, 3, 4].map(i => {
      const g = svgButton(svg, 95 + i * 95, 350, 60, 60, '', '#5d6b80', () => choose(i), 20);
      g.setEnabled(false);
      return g;
    });
    let state = 'idle', bad = -1, remain = 60, ff;
    const disp = t => { $('#disp', svg).textContent = t; };
    function begin() {
      if (state !== 'idle') return;
      state = 'filling'; startBtn.setEnabled(false); sfx.accept();
      disp('ADDING REAGENT…');
      let f = 0;
      const stop = api.loop(dt => {
        f = Math.min(1, f + dt / 2);
        if (Math.random() < 0.06) sfx.gurgle();
        for (let i = 0; i < 5; i++) { const fi = clamp(f * 1.6 - i * 0.15, 0, 1); $(`#fill${i}`, svg).setAttribute('y', 310 - fi * 170); $(`#fill${i}`, svg).setAttribute('height', fi * 170); }
        if (f >= 1) { stop(); wait(); }
      });
    }
    function wait() {
      state = 'waiting'; remain = 60;
      ff = document.createElement('button');
      ff.className = 'big-btn'; ff.textContent = '⏩ Fast-forward';
      Object.assign(ff.style, { position: 'absolute', right: '16px', bottom: '16px', zIndex: 3, fontSize: '16px', minHeight: '44px' });
      stage.appendChild(ff);
      ff.onclick = () => { sfx.click(); remain = 0; };
      const tick = () => {
        if (state !== 'waiting') return;
        disp(`ETA ${remain}s — GO DO OTHER TASKS`);
        if (remain <= 0) { results(); return; }
        remain--; api.timeout(tick, 1000);
      };
      ff.addEventListener('click', () => { if (state === 'waiting') { remain = 0; tick(); } });
      tick();
    }
    function results() {
      state = 'choose'; ff.remove();
      bad = randInt(0, 4);
      $(`#fill${bad}`, svg).setAttribute('fill', '#e8343a');
      sfx.beep(6);
      disp('SELECT ANOMALY');
      sel.forEach(s => s.setEnabled(true));
    }
    function choose(i) {
      if (state !== 'choose' || api.done) return;
      if (i === bad) { sel[i].querySelector('.btn-face').setAttribute('fill', '#2fbf5a'); disp('ANOMALY FOUND!'); api.complete(); }
      else {
        sfx.error(); disp('BAD RESULT — TRY AGAIN');
        sel.forEach(s => s.setEnabled(false));
        api.timeout(() => {
          for (let n = 0; n < 5; n++) { $(`#fill${n}`, svg).setAttribute('height', 0); $(`#fill${n}`, svg).setAttribute('y', 310); $(`#fill${n}`, svg).setAttribute('fill', '#3aa0ff'); }
          state = 'idle'; startBtn.setEnabled(true); disp('PRESS TO START →');
        }, 1200);
      }
    }
  }
});
