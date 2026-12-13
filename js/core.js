'use strict';
/* ============================================================
   Cosmic Crew Task Trainer — core engine
   Sound (Web Audio), storage, helpers, characters, menu,
   task frame, completion + defeat screens.
   ============================================================ */

/* ---------- Small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const NS = 'http://www.w3.org/2000/svg';
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function svgEl(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function svgPt(svg, e) {
  const p = svg.createSVGPoint();
  p.x = e.clientX; p.y = e.clientY;
  return p.matrixTransform(svg.getScreenCTM().inverse());
}
function shade(hex, amt) {
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  const n = parseInt(c, 16);
  const f = v => clamp(Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt), 0, 255);
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

/* Shared SVG defs used by many tasks */
const SHARED_DEFS = `
<defs>
  <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#7c8797"/><stop offset=".5" stop-color="#4d5665"/><stop offset="1" stop-color="#2d343f"/>
  </linearGradient>
  <linearGradient id="metalDark" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#3a424f"/><stop offset="1" stop-color="#1a1f27"/>
  </linearGradient>
  <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#c9d1dc"/><stop offset=".5" stop-color="#8a95a5"/><stop offset="1" stop-color="#5d6878"/>
  </linearGradient>
  <radialGradient id="screenGreen" cx=".5" cy=".5" r=".7">
    <stop offset="0" stop-color="#0f3d22"/><stop offset="1" stop-color="#03140a"/>
  </radialGradient>
  <radialGradient id="screenBlue" cx=".5" cy=".5" r=".7">
    <stop offset="0" stop-color="#123a6b"/><stop offset="1" stop-color="#050f22"/>
  </radialGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <filter id="softShadow" x="-20%" y="-20%" width="140%" height="160%">
    <feDropShadow dx="0" dy="4" stdDeviation="2" flood-color="#000" flood-opacity=".6"/>
  </filter>
</defs>`;

/* Creates the main SVG for a task inside the stage */
function makeSVG(stage, w, h, extra = '') {
  const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, class: 'game' });
  svg.innerHTML = SHARED_DEFS + extra;
  stage.appendChild(svg);
  return svg;
}
/* Screws in panel corners for a metallic look */
function screws(x, y, w, h, inset = 14) {
  return [[x + inset, y + inset], [x + w - inset, y + inset], [x + inset, y + h - inset], [x + w - inset, y + h - inset]]
    .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="6" fill="url(#steel)" stroke="#000" stroke-width="2"/><path d="M${cx - 3.5} ${cy}h7" stroke="#333" stroke-width="2"/>`).join('');
}
/* Metallic panel rect */
function panel(x, y, w, h, r = 18, fill = 'url(#metal)') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="#000" stroke-width="5"/>
          <rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" rx="${r - 4}" fill="none" stroke="#ffffff22" stroke-width="2"/>`;
}
/* An SVG button, returns the group */
function svgButton(parent, x, y, w, h, label, color, onClick, fontSize = 22) {
  const g = svgEl('g', { class: 'tap' }, parent);
  g.innerHTML = `<rect x="${x}" y="${y + 4}" width="${w}" height="${h}" rx="12" fill="#000"/>
    <rect class="btn-face" x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${color}" stroke="#000" stroke-width="4"/>
    <rect x="${x + 6}" y="${y + 5}" width="${w - 12}" height="${h * 0.32}" rx="8" fill="#ffffff33"/>
    <text class="olt" x="${x + w / 2}" y="${y + h / 2 + fontSize * 0.36}" text-anchor="middle" font-size="${fontSize}">${label}</text>`;
  g.addEventListener('pointerdown', e => { e.preventDefault(); g.setAttribute('transform', 'translate(0 3)'); });
  const up = () => g.removeAttribute('transform');
  g.addEventListener('pointerup', up);
  g.addEventListener('pointerleave', up);
  g.addEventListener('click', e => { if (!g.classList.contains('off')) onClick(e); });
  g.setLabel = t => { g.querySelector('text').textContent = t; };
  g.setEnabled = on => { g.classList.toggle('off', !on); g.style.opacity = on ? 1 : 0.4; g.style.cursor = on ? 'pointer' : 'not-allowed'; };
  return g;
}

/* ---------- Storage (never crashes) ---------- */
const Store = {
  get(k, d) { try { const v = localStorage.getItem('cosmiccrew.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cosmiccrew.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
};

/* ---------- Sound: everything is synthesized ---------- */
const Sound = (() => {
  let ctx = null, master = null, noiseBuf = null;
  let muted = Store.get('muted', false);
  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.7;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(f, dur, o = {}) {
    const c = ac(); if (!c || muted) return;
    const t = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const v = o.vol == null ? 0.25 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  function noise(dur, o = {}) {
    const c = ac(); if (!c || muted) return;
    const t = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.freq || 1000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    f.Q.value = o.q || 1;
    const g = c.createGain(); const v = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  const NOTES = [262, 294, 330, 349, 392, 440, 494, 523, 587];
  const sfx = {
    click() { tone(2200, 0.03, { type: 'square', vol: 0.08 }); noise(0.025, { freq: 5000, vol: 0.15 }); },
    clunk() { tone(140, 0.16, { type: 'square', vol: 0.18, to: 60 }); noise(0.1, { freq: 900, vol: 0.3 }); },
    beep(n = 0) { tone(620 + n * 70, 0.09, { type: 'square', vol: 0.09 }); },
    snap() { noise(0.05, { freq: 3500, q: 2, vol: 0.45 }); tone(1100, 0.08, { type: 'triangle', vol: 0.2, to: 500 }); },
    zap() { tone(90, 0.25, { type: 'sawtooth', vol: 0.15, to: 300 }); noise(0.2, { freq: 2500, q: 4, vol: 0.2 }); },
    whoosh() { noise(0.35, { freq: 400, to: 3200, q: 1.4, vol: 0.4 }); },
    suck() { noise(0.45, { freq: 2600, to: 250, q: 2, vol: 0.4 }); tone(500, 0.3, { vol: 0.06, to: 120 }); },
    accept() { tone(880, 0.12, { type: 'square', vol: 0.1 }); tone(1320, 0.22, { type: 'square', vol: 0.1, delay: 0.1 }); },
    error() { tone(190, 0.22, { type: 'sawtooth', vol: 0.16 }); tone(150, 0.3, { type: 'sawtooth', vol: 0.16, delay: 0.14 }); },
    buzz() { tone(120, 0.15, { type: 'sawtooth', vol: 0.12 }); },
    laser() { tone(1500, 0.18, { type: 'sawtooth', vol: 0.1, to: 180 }); tone(1800, 0.12, { type: 'square', vol: 0.05, to: 400 }); },
    boom() { noise(0.45, { filter: 'lowpass', freq: 1500, to: 90, vol: 0.55 }); tone(100, 0.35, { vol: 0.3, to: 35 }); },
    simon(i) { tone(NOTES[i % 9], 0.32, { type: 'triangle', vol: 0.25 }); tone(NOTES[i % 9] * 2, 0.2, { vol: 0.05 }); },
    hum() { tone(110, 0.55, { type: 'sawtooth', vol: 0.04 }); tone(220, 0.55, { vol: 0.08 }); tone(700, 0.5, { vol: 0.04, to: 950 }); },
    gurgle() {
      for (let i = 0; i < 3; i++) tone(rand(160, 320), 0.09, { vol: 0.16, delay: i * 0.07, to: rand(420, 760) });
      noise(0.22, { filter: 'lowpass', freq: 600, vol: 0.12 });
    },
    rumble() { noise(0.5, { filter: 'lowpass', freq: 300, vol: 0.4 }); },
    klaxon() { tone(700, 0.36, { type: 'square', vol: 0.07 }); tone(470, 0.36, { type: 'square', vol: 0.07, delay: 0.4 }); },
    static(v = 0.2) { if (v > 0.01) noise(0.28, { filter: 'highpass', freq: 1800, vol: v }); },
    pop() { tone(420, 0.09, { vol: 0.22, to: 1300 }); },
    slide() { noise(0.12, { freq: 1600, q: 3, vol: 0.18 }); },
    tick() { tone(1000, 0.04, { type: 'square', vol: 0.06 }); },
    chime() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { type: 'triangle', vol: 0.18, delay: i * 0.085 }));
      tone(1568, 0.7, { vol: 0.08, delay: 0.34 });
    },
    defeat() {
      tone(220, 1.6, { type: 'sawtooth', vol: 0.14, to: 82 });
      tone(233, 1.6, { type: 'sawtooth', vol: 0.12, to: 87, delay: 0.05 });
      tone(55, 1.8, { vol: 0.35 });
      noise(1.4, { filter: 'lowpass', freq: 700, to: 80, vol: 0.4 });
      [392, 370, 349, 311].forEach((f, i) => tone(f, 0.5, { type: 'square', vol: 0.05, delay: 0.4 + i * 0.35 }));
    }
  };
  function setMuted(m) { muted = m; Store.set('muted', m); if (master) master.gain.value = m ? 0 : 0.7; }
  return { sfx, setMuted, isMuted: () => muted, unlock: ac };
})();
const sfx = Sound.sfx;

/* ---------- Crew characters (original astronaut design) ---------- */
/*
  opts: color, legs, eyes ('cute'|'evil'|'happy'|'sleepy'),
        hat ('none'|'cap'|'icecream'|'crown'|'tophat'|'party'|'flower'|'horns'),
        goo, shades, mustache, coat (+shirt), uniform, cape,
        pet ('goose'|'snowball'|'kitten'|'mini'|'puppy'|'robot'|'slime'),
        visor (tint key of VISOR_TINTS), visorDeco ('crack'|'stars'|'hearts'),
        pants ('plain'|'jeans'|'striped'|'shorts'|'overalls'|'cargo'|'spots'|'camo')
  viewBox gives room for hats above and a pet on the right.
*/
const VISOR_TINTS = {
  classic: ['#17263a', '#9fd8ff'], sky: ['#2a6fb0', '#cdeeff'], gold: ['#9a6c08', '#ffe9a0'],
  rose: ['#8a2357', '#ffc1e0'], mint: ['#106b55', '#b4ffe6'], mirror: ['#5b6676', '#ffffff'],
  night: ['#0e3d12', '#7dff7a'], grape: ['#3b1d6e', '#d6b8ff'], lava: ['#7a1a06', '#ffb36b']
};
function crewSVG(o = {}) {
  const c = o.color || '#3b82f6';
  const dk = shade(c, -0.38), lt = shade(c, 0.45);
  const legs = o.legs || dk;
  const body = o.coat ? o.coat : c;
  const pet = o.pet && o.pet !== 'none' ? o.pet : null;
  const [vTint, vShine] = VISOR_TINTS[o.visor] || VISOR_TINTS.classic;
  // Each drawing gets its own gradient ids so many characters can share a page
  const id = 'cw' + (crewSVG.n = (crewSVG.n || 0) + 1);
  let defs = '';
  const grads = {};
  const G = col => { // soft 3D shading lit from the top-left
    if (!grads[col]) {
      grads[col] = `${id}g${Object.keys(grads).length}`;
      defs += `<radialGradient id="${grads[col]}" cx=".32" cy=".26" r=".9"><stop offset="0" stop-color="${shade(col, 0.42)}"/><stop offset=".42" stop-color="${col}"/><stop offset="1" stop-color="${shade(col, -0.45)}"/></radialGradient>`;
    }
    return `url(#${grads[col]})`;
  };
  defs += `<linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(vTint, -0.35)}"/><stop offset=".55" stop-color="${vTint}"/><stop offset="1" stop-color="${shade(vTint, 0.4)}"/></linearGradient>
    <linearGradient id="${id}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f5f9"/><stop offset=".5" stop-color="#b6bfcc"/><stop offset="1" stop-color="#6d7787"/></linearGradient>
    <radialGradient id="${id}w" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#dde3ea"/><stop offset="1" stop-color="#99a3b1"/></radialGradient>
    <linearGradient id="${id}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#565e6c"/><stop offset="1" stop-color="#1a1e25"/></linearGradient>`;
  const METAL = `url(#${id}m)`, GLOVE = `url(#${id}w)`, BOOT = `url(#${id}k)`;
  let s = `<svg xmlns="${NS}" viewBox="${pet ? '-6 -62 176 230' : o.wide ? '-28 -62 176 230' : '-6 -62 132 230'}" aria-hidden="true">`;
  // soft ground shadow
  s += `<ellipse cx="60" cy="159" rx="46" ry="8" fill="#000" opacity=".5" filter="url(#crewBlur)"/>`;
  if (o.cape) {
    s += `<path d="M34 88 Q60 80 86 88 L104 150 Q60 162 16 150 Z" fill="${G(o.cape)}" stroke="#000" stroke-width="3"/>
          <path d="M44 92 Q40 120 32 148 M76 92 Q80 120 88 148" stroke="${shade(o.cape, -0.35)}" stroke-width="2" fill="none" opacity=".6"/>
          <path d="M30 148 Q60 156 90 148" stroke="${shade(o.cape, -0.3)}" stroke-width="3" fill="none"/>`;
  }
  // legs + boots
  const leg = x => `<rect x="${x}" y="122" width="19" height="34" rx="8" fill="${G(legs)}" stroke="#000" stroke-width="3"/>
        <path d="M${x + 5} 127 V142" stroke="${shade(legs, 0.45)}" stroke-width="2.2" stroke-linecap="round" opacity=".45"/>`;
  const boot = (x, dir) => `<path d="M${x} 158 V148 Q${x} 143 ${x + 6} 143 H${x + 19} Q${x + 25} 143 ${x + 25} 149 V158 Z" fill="${BOOT}" stroke="#000" stroke-width="3" transform="${dir < 0 ? `translate(${2 * x + 25} 0) scale(-1 1)` : ''}"/>
        <rect x="${x - 1}" y="155" width="27" height="5" rx="2.5" fill="#0d0f13" stroke="#000" stroke-width="2"/>
        <path d="M${x + 5} 147.5 H${x + 18}" stroke="#7a8392" stroke-width="2" stroke-linecap="round"/>`;
  s += leg(37) + leg(64) + pantsDetail(o.pants, legs, c) + boot(33, -1) + boot(62, 1);
  // arms
  const arm = (x, side) => `<rect x="${x}" y="90" width="17" height="34" rx="8" fill="${G(body)}" stroke="#000" stroke-width="3"/>
        <path d="M${x + 4} 96 V112" stroke="${shade(body, 0.45)}" stroke-width="2" stroke-linecap="round" opacity=".45"/>
        <rect x="${x - 1}" y="117" width="19" height="7" rx="3" fill="${METAL}" stroke="#000" stroke-width="2.2"/>
        <circle cx="${x + 8.5}" cy="130" r="7.5" fill="${GLOVE}" stroke="#000" stroke-width="3"/>
        <ellipse cx="${x + 8.5 + side * 6}" cy="127" rx="3" ry="4" fill="${GLOVE}" stroke="#000" stroke-width="2"/>`;
  s += arm(16, 1) + arm(87, -1);
  // torso
  s += `<rect x="29" y="82" width="62" height="54" rx="20" fill="${G(o.coat && o.shirt ? o.shirt : c)}" stroke="#000" stroke-width="3"/>
        <path d="M38 92 Q35 112 40 132 M82 92 Q85 112 80 132" stroke="${shade(c, -0.3)}" stroke-width="2" fill="none" opacity=".55"/>`;
  if (o.coat) {
    // open jacket over an undershirt
    s += `<path d="M31 100 Q31 84 49 83 L52 135 L40 135 Q31 134 31 122 Z" fill="${G(o.coat)}" stroke="#000" stroke-width="3"/>
          <path d="M89 100 Q89 84 71 83 L68 135 L80 135 Q89 134 89 122 Z" fill="${G(o.coat)}" stroke="#000" stroke-width="3"/>
          <path d="M52 84 L60 96 L68 84" fill="none" stroke="#000" stroke-width="2"/>`;
  } else if (o.uniform) {
    s += `<path d="M30 112 H90 V118 Q90 136 72 136 H48 Q30 136 30 118 Z" fill="${G(o.uniform)}" stroke="#000" stroke-width="3"/>
          <path d="M42 84 L56 112 M78 84 L64 112" stroke="${o.uniform}" stroke-width="7"/>
          <rect x="52" y="108" width="16" height="9" rx="2" fill="#d9b44a" stroke="#000" stroke-width="2"/>`;
  } else {
    // life-support chest panel and utility belt
    s += `<rect x="30" y="119" width="60" height="7" fill="${shade(c, -0.5)}" stroke="#000" stroke-width="2"/>
          <rect x="54" y="118" width="12" height="9" rx="2" fill="${METAL}" stroke="#000" stroke-width="2"/>
          <rect x="46" y="97" width="28" height="17" rx="4" fill="${METAL}" stroke="#000" stroke-width="2.5"/>
          <rect x="49" y="100" width="22" height="11" rx="2" fill="#141a22"/>
          <circle cx="54" cy="105.5" r="2.6" fill="#ff4d4d" filter="url(#crewGlow)"/><circle cx="61" cy="105.5" r="2.6" fill="#3dff6e" filter="url(#crewGlow)"/>
          <rect x="65" y="102.5" width="3.5" height="6" rx="1" fill="#4ef2ff" filter="url(#crewGlow)"/>`;
  }
  if (o.pants === 'overalls') {
    s += `<path d="M30 118 H90 V120 Q90 136 72 136 H48 Q30 136 30 120 Z" fill="${G(legs)}" stroke="#000" stroke-width="3"/>
          <rect x="45" y="102" width="30" height="20" rx="4" fill="${G(legs)}" stroke="#000" stroke-width="3"/>
          <path d="M37 86 L47 104 M83 86 L73 104" stroke="#000" stroke-width="9" stroke-linecap="round"/>
          <path d="M37 86 L47 104 M83 86 L73 104" stroke="${legs}" stroke-width="5" stroke-linecap="round"/>
          <circle cx="48" cy="106" r="2.8" fill="#ffd23b" stroke="#000" stroke-width="1.5"/><circle cx="72" cy="106" r="2.8" fill="#ffd23b" stroke="#000" stroke-width="1.5"/>
          <rect x="54" y="110" width="12" height="8" rx="2" fill="none" stroke="${shade(legs, -0.35)}" stroke-width="2"/>`;
  }
  // antenna (only without hats)
  if (!o.hat || o.hat === 'none') {
    s += `<rect x="57" y="5" width="6" height="18" rx="2" fill="${METAL}" stroke="#000" stroke-width="2"/>
          <circle cx="60" cy="4" r="6.5" fill="${G(lt)}" stroke="#000" stroke-width="3"/>
          <circle cx="58" cy="2" r="1.8" fill="#fff" opacity=".8"/>`;
  }
  // helmet head
  s += `<rect x="36" y="79" width="48" height="11" rx="5.5" fill="${METAL}" stroke="#000" stroke-width="2.5"/>
        <circle cx="60" cy="54" r="35" fill="${G(c)}" stroke="#000" stroke-width="3"/>
        <path d="M36 32 Q46 21 62 20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".45"/>
        <path d="M86 32 Q96 48 91 68" fill="none" stroke="${shade(c, 0.5)}" stroke-width="2.5" stroke-linecap="round" opacity=".5"/>
        <circle cx="25.5" cy="56" r="5" fill="${METAL}" stroke="#000" stroke-width="2"/><circle cx="94.5" cy="56" r="5" fill="${METAL}" stroke="#000" stroke-width="2"/>
        <rect x="28.5" y="34.5" width="63" height="41" rx="20.5" fill="${shade(c, -0.55)}" stroke="#000" stroke-width="3"/>
        <rect x="32" y="38" width="56" height="34" rx="17" fill="url(#${id}v)"/>
        <path d="M38 50 Q41 41 54 40" fill="none" stroke="${vShine}" stroke-width="4.5" stroke-linecap="round" opacity=".85"/>
        <circle cx="60" cy="41.5" r="1.8" fill="${vShine}" opacity=".8"/>
        <path d="M46 68 Q60 72 76 67" fill="none" stroke="${vShine}" stroke-width="2" stroke-linecap="round" opacity=".3"/>`;
  if (o.visor === 'mirror') s += `<path d="M70 42 L82 42 L76 52 Z" fill="#fff" opacity=".35"/>`;
  // eyes
  if (o.eyes === 'evil') {
    s += `<path d="M42 52 L56 57 L42 59 Z" fill="#ff2a2a" filter="url(#crewGlow)"/>
          <path d="M78 52 L64 57 L78 59 Z" fill="#ff2a2a" filter="url(#crewGlow)"/>
          <path d="M42 63 Q60 76 78 63 Q60 70 42 63 Z" fill="#5a0000" stroke="#000" stroke-width="2"/>
          <path d="M44 64 L47 69 L50 65.5 L53 70.5 L56 66.5 L60 71.5 L64 66.5 L67 70.5 L70 65.5 L73 69 L76 64" fill="#fff" stroke="#000" stroke-width="1.2"/>`;
  } else if (o.eyes === 'happy') {
    s += `<path d="M45 58 Q51 49 57 58 M63 58 Q69 49 75 58" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/>
          <path d="M52 64 Q60 70 68 64" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  } else if (o.eyes === 'sleepy') {
    s += `<path d="M45 56 Q51 61 57 56 M63 56 Q69 61 75 56" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/>
          <text x="80" y="46" font-size="10" fill="#9fd8ff" font-weight="900">z</text>`;
  } else {
    s += `<ellipse cx="51" cy="56" rx="4.5" ry="6.5" fill="#fff"/><ellipse cx="69" cy="56" rx="4.5" ry="6.5" fill="#fff"/>
          <circle cx="52" cy="54" r="1.8" fill="#17263a"/><circle cx="70" cy="54" r="1.8" fill="#17263a"/>`;
  }
  if (o.visorDeco === 'crack') {
    s += `<path d="M80 40 L72 50 L79 54 L68 70 M72 50 L62 47 M79 54 L86 60" stroke="#fff" stroke-width="1.8" fill="none" opacity=".9" stroke-linecap="round"/>`;
  } else if (o.visorDeco === 'stars') {
    s += `<g fill="#ffe98a" font-size="9" font-weight="900"><text x="36" y="50">★</text><text x="77" y="49">★</text><text x="40" y="69" font-size="7">★</text><text x="73" y="70" font-size="7">★</text></g>`;
  } else if (o.visorDeco === 'hearts') {
    s += `<g fill="#ff6fb5" font-size="9" font-weight="900"><text x="35" y="51">♥</text><text x="78" y="51">♥</text><text x="42" y="70" font-size="7">♥</text><text x="72" y="70" font-size="7">♥</text></g>`;
  }
  if (o.shades) {
    s += `<path d="M33 48 H87 V53 Q86 64 75 64 Q65 64 63 54 H57 Q55 64 45 64 Q34 64 33 53 Z" fill="#0b0b0f" stroke="#000" stroke-width="2.5"/>
          <path d="M38 51 L44 51 M66 51 L72 51" stroke="#8ab4ff" stroke-width="2.5" stroke-linecap="round"/>`;
  }
  if (o.goo) {
    s += `<path d="M30 40 Q32 30 44 31 Q60 26 76 31 Q88 30 90 40 L90 46 Q88 50 86 46 L85 42 Q82 58 78 58 Q74 58 74 48 L73 42 Q70 46 66 44 Q63 62 58 62 Q54 62 54 48 L53 42 Q49 47 46 44 Q44 54 40 54 Q36 54 37 44 L36 42 Q33 48 31 46 Z"
          fill="#ff8a1c" stroke="#000" stroke-width="2.5"/>
          <path d="M42 34 Q56 30 70 33" stroke="#ffc27a" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  }
  if (o.mustache) {
    s += `<path d="M60 64 Q52 58 42 62 Q34 66 30 61 Q32 72 44 72 Q55 72 60 67 Q65 72 76 72 Q88 72 90 61 Q86 66 78 62 Q68 58 60 64 Z"
          fill="#ff7a12" stroke="#000" stroke-width="2.5"/>
          <path d="M40 66 L42 69 M48 64 L49 68 M72 64 L71 68 M80 66 L78 69" stroke="#b84a00" stroke-width="2"/>
          <path d="M56 61 Q58 55 61 57 Q63 54 64 61" fill="#3cb043" stroke="#000" stroke-width="1.5"/>`;
  }
  if (o.hat === 'cap') {
    // backwards cap: dome on top, brim sticking out the back (to the left)
    s += `<path d="M27 40 Q28 6 60 5 Q92 6 93 40 Q60 30 27 40 Z" fill="#16181d" stroke="#000" stroke-width="3"/>
          <path d="M30 36 Q12 33 2 40 Q14 45 30 42 Z" fill="#16181d" stroke="#000" stroke-width="3"/>
          <circle cx="60" cy="6" r="4" fill="#2c3038" stroke="#000" stroke-width="2"/>
          <path d="M60 8 V30 M42 12 Q48 22 44 34 M78 12 Q72 22 76 34" stroke="#2c3038" stroke-width="2" fill="none"/>
          <path d="M80 26 q6 2 8 8" stroke="#3a3f49" stroke-width="3" fill="none"/>`;
  }
  if (o.hat === 'icecream') {
    s += `<path d="M44 -6 L76 -6 L60 26 Z" fill="#d9a55b" stroke="#000" stroke-width="3"/>
          <path d="M48 0 L66 0 M50 6 L70 6 M53 12 L67 12 M52 -4 L62 18 M60 -6 L68 10 M68 -6 L57 20" stroke="#9c6a2c" stroke-width="1.6"/>
          <path d="M40 -8 Q38 -22 52 -24 Q60 -32 70 -24 Q83 -22 80 -8 Q72 -2 60 -6 Q48 -2 40 -8 Z" fill="#fff6dc" stroke="#000" stroke-width="3"/>
          <path d="M44 -30 Q42 -44 56 -46 Q63 -53 71 -46 Q82 -42 77 -30 Q70 -24 60 -28 Q50 -24 44 -30 Z" fill="#fff6dc" stroke="#000" stroke-width="3"/>
          <circle cx="52" cy="-14" r="1.6" fill="#3b2a1a"/><circle cx="66" cy="-17" r="1.6" fill="#3b2a1a"/><circle cx="58" cy="-37" r="1.6" fill="#3b2a1a"/><circle cx="68" cy="-40" r="1.6" fill="#3b2a1a"/>`;
  }
  if (o.hat === 'crown') {
    s += `<path d="M34 24 L36 -4 L48 10 L60 -10 L72 10 L84 -4 L86 24 Q60 16 34 24 Z" fill="#ffd23b" stroke="#000" stroke-width="3"/>
          <circle cx="60" cy="10" r="4.5" fill="#e3262b" stroke="#000" stroke-width="2"/>
          <circle cx="45" cy="16" r="3.5" fill="#2f6df0" stroke="#000" stroke-width="2"/><circle cx="75" cy="16" r="3.5" fill="#1fa64a" stroke="#000" stroke-width="2"/>`;
  }
  if (o.hat === 'tophat') {
    s += `<rect x="30" y="18" width="60" height="9" rx="4" fill="#16181d" stroke="#000" stroke-width="3"/>
          <rect x="40" y="-22" width="40" height="42" rx="3" fill="#16181d" stroke="#000" stroke-width="3"/>
          <rect x="40" y="8" width="40" height="8" fill="#b8222a" stroke="#000" stroke-width="2"/>`;
  }
  if (o.hat === 'party') {
    s += `<path d="M42 24 L60 -26 L78 24 Q60 18 42 24 Z" fill="#ff5fcf" stroke="#000" stroke-width="3"/>
          <path d="M47 12 L72 8 M52 -2 L68 -6 M56 -14 L64 -16" stroke="#ffd23b" stroke-width="4"/>
          <circle cx="60" cy="-28" r="7" fill="#4ef2ff" stroke="#000" stroke-width="3"/>`;
  }
  if (o.hat === 'flower') {
    s += `<g transform="translate(84 26)">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-9" rx="6" ry="9" fill="#ff8ad8" stroke="#000" stroke-width="2" transform="rotate(${a})"/>`).join('')}
          <circle r="6" fill="#ffd23b" stroke="#000" stroke-width="2"/></g>`;
  }
  if (o.hat === 'horns') {
    s += `<path d="M34 30 Q22 14 28 -2 Q34 14 46 22 Z" fill="#c4161c" stroke="#000" stroke-width="3"/>
          <path d="M86 30 Q98 14 92 -2 Q86 14 74 22 Z" fill="#c4161c" stroke="#000" stroke-width="3"/>`;
  }
  if (o.hat === 'beanie') {
    s += `<path d="M27 34 Q27 0 60 0 Q93 0 93 34 Z" fill="#2f6df0" stroke="#000" stroke-width="3"/>
          <path d="M44 6 V28 M60 2 V28 M76 6 V28" stroke="#1d4cb0" stroke-width="3"/>
          <rect x="24" y="24" width="72" height="14" rx="7" fill="#1d4cb0" stroke="#000" stroke-width="3"/>
          <circle cx="60" cy="-4" r="9" fill="#fff" stroke="#000" stroke-width="3"/>`;
  }
  if (o.hat === 'chef') {
    s += `<rect x="38" y="12" width="44" height="16" rx="3" fill="#fff" stroke="#000" stroke-width="3"/>
          <path d="M38 14 Q22 8 30 -6 Q36 -18 50 -12 Q56 -26 70 -12 Q84 -18 90 -6 Q98 8 82 14 Z" fill="#fff" stroke="#000" stroke-width="3"/>
          <path d="M50 12 V0 M60 12 V-4 M70 12 V0" stroke="#d6dde6" stroke-width="2"/>`;
  }
  if (o.hat === 'halo') {
    s += `<ellipse cx="60" cy="4" rx="26" ry="7" fill="none" stroke="#000" stroke-width="9"/>
          <ellipse cx="60" cy="4" rx="26" ry="7" fill="none" stroke="#ffe066" stroke-width="5" filter="url(#crewGlow)"/>`;
  }
  if (o.hat === 'bow') {
    s += `<g transform="translate(78 20) rotate(20)">
          <path d="M0 0 L-18 -12 L-18 12 Z M0 0 L18 -12 L18 12 Z" fill="#ff4f9a" stroke="#000" stroke-width="3" stroke-linejoin="round"/>
          <circle r="6" fill="#ff8ac0" stroke="#000" stroke-width="2.5"/></g>`;
  }
  if (o.hat === 'wizard') {
    s += `<path d="M38 24 Q50 -10 64 -38 Q68 -30 72 -26 Q76 0 84 24 Z" fill="#5a2fb8" stroke="#000" stroke-width="3"/>
          <ellipse cx="60" cy="24" rx="38" ry="7" fill="#4a2596" stroke="#000" stroke-width="3"/>
          <g fill="#ffe066" font-size="10" font-weight="900"><text x="54" y="6">★</text><text x="64" y="-12" font-size="8">★</text><text x="66" y="16" font-size="7">☾</text></g>`;
  }
  if (o.hat === 'headphones') {
    s += `<path d="M24 52 Q24 10 60 10 Q96 10 96 52" fill="none" stroke="#000" stroke-width="10"/>
          <path d="M24 52 Q24 10 60 10 Q96 10 96 52" fill="none" stroke="#e3262b" stroke-width="5"/>
          <rect x="15" y="40" width="16" height="28" rx="7" fill="#25262e" stroke="#000" stroke-width="3"/>
          <rect x="89" y="40" width="16" height="28" rx="7" fill="#25262e" stroke="#000" stroke-width="3"/>`;
  }
  if (o.hat === 'sprout') {
    s += `<path d="M60 22 Q58 8 60 -4" stroke="#000" stroke-width="6" fill="none" stroke-linecap="round"/>
          <path d="M60 22 Q58 8 60 -4" stroke="#3cb043" stroke-width="3" fill="none" stroke-linecap="round"/>
          <path d="M60 -2 Q44 -14 38 -2 Q48 6 60 -2 Z" fill="#7cf03b" stroke="#000" stroke-width="2.5"/>
          <path d="M60 -4 Q74 -20 84 -8 Q74 2 60 -4 Z" fill="#7cf03b" stroke="#000" stroke-width="2.5"/>`;
  }
  if (o.hat === 'cowboy') {
    s += `<path d="M42 22 Q38 -4 50 -6 Q60 2 70 -6 Q82 -4 78 22 Z" fill="#a8672e" stroke="#000" stroke-width="3"/>
          <path d="M14 18 Q20 30 60 28 Q100 30 106 18 Q96 24 60 21 Q24 24 14 18 Z" fill="#8a5222" stroke="#000" stroke-width="3"/>
          <rect x="42" y="14" width="36" height="6" fill="#3a2414"/>`;
  }
  if (o.pet === 'puppy') {
    const pc = o.petColor || '#c8894a', pd = shade(pc, -0.4);
    s += `<g transform="translate(138 138)">
      <path d="M16 6 Q28 0 26 -12" stroke="#000" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M16 6 Q28 0 26 -12" stroke="${pc}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <rect x="-12" y="16" width="7" height="10" rx="3" fill="${pc}" stroke="#000" stroke-width="2"/><rect x="8" y="16" width="7" height="10" rx="3" fill="${pc}" stroke="#000" stroke-width="2"/>
      <ellipse cx="2" cy="10" rx="18" ry="11" fill="${pc}" stroke="#000" stroke-width="3"/>
      <circle cx="-4" cy="-8" r="14" fill="${pc}" stroke="#000" stroke-width="3"/>
      <path d="M-15 -16 Q-26 -4 -18 6 Q-12 -2 -11 -14 Z" fill="${pd}" stroke="#000" stroke-width="2.5"/>
      <path d="M7 -16 Q18 -4 10 6 Q4 -2 3 -14 Z" fill="${pd}" stroke="#000" stroke-width="2.5"/>
      <circle cx="-9" cy="-10" r="2.2" fill="#000"/><circle cx="1" cy="-10" r="2.2" fill="#000"/>
      <ellipse cx="-4" cy="-4" rx="3.5" ry="2.5" fill="#000"/>
      <path d="M-6 0 Q-4 6 -2 0 Z" fill="#ff7aa2" stroke="#000" stroke-width="1.2"/>
    </g>`;
  }
  if (o.pet === 'robot') {
    const pc = o.petColor || '#9aa5b5';
    s += `<g transform="translate(138 130)">
      <circle cx="-9" cy="30" r="6" fill="#2a2f38" stroke="#000" stroke-width="2.5"/><circle cx="9" cy="30" r="6" fill="#2a2f38" stroke="#000" stroke-width="2.5"/>
      <rect x="-14" y="6" width="28" height="22" rx="4" fill="${pc}" stroke="#000" stroke-width="2.5"/>
      <circle cx="-6" cy="16" r="2.5" fill="#ff4d4d"/><circle cx="1" cy="16" r="2.5" fill="#3dff6e"/><rect x="6" y="13" width="4" height="6" fill="#4ef2ff"/>
      <rect x="-4" y="1" width="8" height="6" fill="${shade(pc, -0.3)}" stroke="#000" stroke-width="2"/>
      <rect x="-13" y="-19" width="26" height="21" rx="5" fill="${pc}" stroke="#000" stroke-width="2.5"/>
      <rect x="-9" y="-15" width="18" height="12" rx="3" fill="#0b1a14" stroke="#000" stroke-width="1.5"/>
      <rect x="-6" y="-12" width="4" height="5" fill="#3dff6e"/><rect x="2" y="-12" width="4" height="5" fill="#3dff6e"/>
      <line x1="0" y1="-19" x2="0" y2="-27" stroke="#000" stroke-width="2"/><circle cx="0" cy="-28" r="3" fill="#ff4d4d" stroke="#000" stroke-width="1.5"/>
    </g>`;
  }
  if (o.pet === 'slime') {
    const pc = o.petColor || '#5cf07a';
    s += `<g transform="translate(138 142)">
      <path d="M-20 14 Q-24 -16 0 -18 Q24 -16 20 14 Q10 19 0 15 Q-10 19 -20 14 Z" fill="${pc}" fill-opacity=".88" stroke="#000" stroke-width="3"/>
      <ellipse cx="-9" cy="-9" rx="5" ry="3" fill="#fff" opacity=".6" transform="rotate(-25 -9 -9)"/>
      <circle cx="-6" cy="-1" r="2.6" fill="#000"/><circle cx="6" cy="-1" r="2.6" fill="#000"/>
      <path d="M-4 6 Q0 9 4 6" stroke="#000" stroke-width="2" fill="none"/>
    </g>`;
  }
  if (o.pet === 'kitten') {
    s += `<g transform="translate(138 136)">
      <path d="M14 8 Q30 4 26 -12" stroke="#000" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M14 8 Q30 4 26 -12" stroke="${o.petColor || '#ff9a3c'}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="0" cy="12" rx="17" ry="12" fill="${o.petColor || '#ff9a3c'}" stroke="#000" stroke-width="3"/>
      <path d="M-15 -10 L-13 -26 L-3 -16 M15 -10 L13 -26 L3 -16" fill="${o.petColor || '#ff9a3c'}" stroke="#000" stroke-width="3"/>
      <circle cx="0" cy="-6" r="15" fill="${o.petColor || '#ff9a3c'}" stroke="#000" stroke-width="3"/>
      <circle cx="-5" cy="-7" r="2.4" fill="#000"/><circle cx="5" cy="-7" r="2.4" fill="#000"/>
      <path d="M-3 -1 L0 1 L3 -1" stroke="#000" stroke-width="1.8" fill="#ff8ab0"/>
      <path d="M-8 -2 L-18 -4 M-8 0 L-18 2 M8 -2 L18 -4 M8 0 L18 2" stroke="#000" stroke-width="1.2"/>
    </g>`;
  }
  if (o.pet === 'mini') {
    const pc = o.petColor || c;
    s += `<g transform="translate(140 128)">
      <rect x="-10" y="20" width="8" height="12" rx="3" fill="${shade(pc, -0.38)}" stroke="#000" stroke-width="2"/>
      <rect x="2" y="20" width="8" height="12" rx="3" fill="${shade(pc, -0.38)}" stroke="#000" stroke-width="2"/>
      <rect x="-13" y="6" width="26" height="20" rx="8" fill="${pc}" stroke="#000" stroke-width="2.5"/>
      <circle cx="0" cy="-4" r="15" fill="${pc}" stroke="#000" stroke-width="2.5"/>
      <rect x="-11" y="-10" width="22" height="13" rx="6.5" fill="#17263a" stroke="#000" stroke-width="2"/>
      <circle cx="-4" cy="-4" r="1.8" fill="#fff"/><circle cx="4" cy="-4" r="1.8" fill="#fff"/>
      <line x1="0" y1="-19" x2="0" y2="-26" stroke="#9aa5b5" stroke-width="2"/><circle cx="0" cy="-27" r="3" fill="${shade(pc, 0.45)}" stroke="#000" stroke-width="1.5"/>
    </g>`;
  }
  if (o.pet === 'goose') {
    s += `<g transform="translate(118 112)">
      <path d="M8 34 L4 44 M20 34 L22 44" stroke="#ff9a1c" stroke-width="4" stroke-linecap="round"/>
      <path d="M0 44 h8 M18 44 h8" stroke="#ff9a1c" stroke-width="4" stroke-linecap="round"/>
      <path d="M-2 22 Q-4 8 12 8 Q30 8 34 22 Q30 36 14 36 Q2 36 -2 22 Z" fill="#fff" stroke="#000" stroke-width="3"/>
      <path d="M-2 22 L-10 16 L-2 26" fill="#fff" stroke="#000" stroke-width="2.5"/>
      <path d="M26 18 Q30 -2 34 -12" stroke="#000" stroke-width="12" stroke-linecap="round" fill="none"/>
      <path d="M26 18 Q30 -2 34 -12" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/>
      <circle cx="35" cy="-15" r="8" fill="#fff" stroke="#000" stroke-width="3"/>
      <path d="M41 -17 L52 -13 L41 -10 Z" fill="#ff9a1c" stroke="#000" stroke-width="2"/>
      <circle cx="37" cy="-17" r="1.8" fill="#000"/>
      <path d="M8 18 Q16 14 22 22" stroke="#cfd6de" stroke-width="2.5" fill="none"/>
    </g>`;
  }
  if (o.pet === 'snowball') {
    s += `<g transform="translate(138 140)">
      <circle r="18" fill="#fff" stroke="#000" stroke-width="3"/>
      <path d="M-14 6 Q0 18 14 6" fill="none" stroke="#bfe3ff" stroke-width="4"/>
      <circle cx="-6" cy="-4" r="2.4" fill="#000"/><circle cx="6" cy="-4" r="2.4" fill="#000"/>
      <path d="M-5 4 Q0 8 5 4" stroke="#000" stroke-width="2" fill="none"/>
      <circle cx="-11" cy="2" r="2.6" fill="#ffb3c7"/><circle cx="11" cy="2" r="2.6" fill="#ffb3c7"/>
      <circle cx="-7" cy="-11" r="3" fill="#fff" opacity=".9"/>
    </g>`;
  }
  s = s.replace('<svg ', '<svg ').replace('aria-hidden="true">', `aria-hidden="true"><defs>${defs}<filter id="crewBlur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="2.5"/></filter><filter id="crewGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`);
  return s + '</svg>';
}

function pantsDetail(style, legs, body) {
  const lt = shade(legs, 0.4), dk = shade(legs, -0.35);
  const both = f => f(37) + f(64);
  switch (style) {
    case 'jeans': return both(x => `<path d="M${x + 9.5} 128 V146" stroke="${lt}" stroke-width="1.6" stroke-dasharray="3 2"/><rect x="${x + 1.5}" y="140" width="16" height="5" fill="${lt}" opacity=".7"/>`);
    case 'striped': return both(x => `<path d="M${x + 1.5} 131 H${x + 17.5} M${x + 1.5} 137 H${x + 17.5} M${x + 1.5} 143 H${x + 17.5}" stroke="#fff" stroke-width="3" opacity=".75"/>`);
    case 'shorts': return both(x => `<rect x="${x + 1.5}" y="137" width="16" height="10" fill="${body}"/><path d="M${x} 137 H${x + 19}" stroke="#000" stroke-width="2.5"/>`);
    case 'cargo': return `<rect x="38.5" y="131" width="8" height="9" rx="1.5" fill="${dk}" stroke="#000" stroke-width="1.5"/><rect x="73.5" y="131" width="8" height="9" rx="1.5" fill="${dk}" stroke="#000" stroke-width="1.5"/>`;
    case 'spots': return both(x => `<circle cx="${x + 6}" cy="131" r="2.6" fill="${lt}"/><circle cx="${x + 13}" cy="137" r="2.6" fill="${lt}"/><circle cx="${x + 6}" cy="143" r="2.6" fill="${lt}"/>`);
    case 'camo': return both(x => `<path d="M${x + 2} 130 q5 -4 9 0 q-2 5 -9 0 Z M${x + 8} 139 q6 -3 9 1 q-4 5 -9 -1 Z" fill="${dk}"/><path d="M${x + 3} 140 q4 -2 5 2 q-3 2 -5 -2 Z" fill="${lt}"/>`);
    default: return '';
  }
}

const CREW_COLORS = [
  { name: 'Red', c: '#e3262b' }, { name: 'Blue', c: '#2f6df0' }, { name: 'Green', c: '#1fa64a' },
  { name: 'Pink', c: '#ff5fcf' }, { name: 'Orange', c: '#ff8a1c' }, { name: 'Yellow', c: '#f5d90a' },
  { name: 'Purple', c: '#8a3df0' }, { name: 'Cyan', c: '#2ee6e6' }, { name: 'Lime', c: '#7cf03b' },
  { name: 'White', c: '#e8edf3' }, { name: 'Brown', c: '#8a5a2b' }, { name: 'Black', c: '#3a3f49' }
];

/* Izzy's saboteur crew, shown on the Defeat screen */
const SABOTEURS = [
  { name: 'Legendwaxy', role: 'Saboteur', opts: { color: '#7cf03b', hat: 'cap', goo: true, coat: '#25262e', shirt: '#e3262b', legs: '#7a4a22', pet: 'goose' } },
  { name: 'Turbidbark', role: 'Saboteur', opts: { color: '#ff8a1c', hat: 'icecream', mustache: true, uniform: '#2a3340', legs: '#2a3340', pet: 'snowball' } },
  { name: 'The Saboteur', role: 'Classic Red', opts: { color: '#d81d24', eyes: 'evil', wide: true } }
];

/* ---------- Starfield background ---------- */
function startStars() {
  const cv = $('#stars'); const g = cv.getContext('2d');
  let stars = [];
  function size() {
    cv.width = innerWidth; cv.height = innerHeight;
    stars = Array.from({ length: Math.round(innerWidth * innerHeight / 5000) }, () => ({
      x: Math.random() * cv.width, y: Math.random() * cv.height, z: rand(0.2, 1.2), t: rand(0, 6)
    }));
  }
  size(); addEventListener('resize', size);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame() {
    const grd = g.createRadialGradient(cv.width * 0.7, cv.height * 0.2, 0, cv.width * 0.7, cv.height * 0.2, cv.width);
    grd.addColorStop(0, '#0d1a33'); grd.addColorStop(0.5, '#060a16'); grd.addColorStop(1, '#020308');
    g.fillStyle = grd; g.fillRect(0, 0, cv.width, cv.height);
    for (const s of stars) {
      if (!reduce) { s.x -= s.z * 0.35; s.t += 0.03; if (s.x < 0) { s.x = cv.width; s.y = Math.random() * cv.height; } }
      g.globalAlpha = 0.5 + 0.5 * Math.sin(s.t);
      g.fillStyle = '#fff';
      g.fillRect(s.x, s.y, s.z * 1.6, s.z * 1.6);
    }
    g.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  frame();
}

/* ============================================================
   Game: menu + task runner
   ============================================================ */
const Game = {
  tasks: [],
  progress: Store.get('progress', {}),
  best: Store.get('best', {}),
  speedrun: Store.get('speedrun', false),
  current: null,

  register(t) { this.tasks.push(t); },

  boot() {
    startStars();
    const mute = $('#muteBtn');
    const paintMute = () => {
      const m = Sound.isMuted();
      mute.textContent = m ? '🔇 Sound off' : '🔊 Sound on';
      mute.setAttribute('aria-pressed', String(m));
    };
    paintMute();
    mute.onclick = () => { Sound.setMuted(!Sound.isMuted()); paintMute(); if (!Sound.isMuted()) sfx.beep(4); };
    $('#logo').onclick = () => { sfx.click(); this.showMenu(); };
    document.addEventListener('pointerdown', () => Sound.unlock(), { capture: true });
    addEventListener('hashchange', () => this.route());
    this.route();
  },

  route() {
    const id = location.hash.slice(1);
    if (id === 'create') { Creator.open(); return; }
    const t = this.tasks.find(x => x.id === id);
    if (t) this.openTask(t.id, true); else this.showMenu(true);
  },

  unmount() {
    if (this.current) { this.current.api._cleanup(); this.current = null; }
    $$('.defeat').forEach(d => d.remove());
  },

  showMenu(fromRoute) {
    this.unmount();
    if (!fromRoute && location.hash) { history.replaceState(null, '', location.pathname + location.search); }
    const tasks = this.tasks.filter(t => t.type === 'task');
    const sabs = this.tasks.filter(t => t.type === 'sabotage');
    const done = this.tasks.filter(t => this.progress[t.id]).length;
    const card = t => {
      const best = this.best[t.id];
      return `<button class="card ${t.type === 'sabotage' ? 'sab' : ''}" data-id="${t.id}">
        <span class="card-icon" aria-hidden="true">${t.icon}</span>
        <span><span class="card-name">${t.name}</span>
        <span class="card-room">${t.room}</span>
        ${best ? `<span class="card-best">⏱ Best ${best.toFixed(1)}s</span>` : ''}</span>
        ${this.progress[t.id] ? '<span class="check" aria-label="completed">✓</span>' : ''}
      </button>`;
    };
    $('#main').innerHTML = `
      <section class="hero">
        <div>
          <h1>Crew Task Trainer</h1>
          <p>Welcome aboard the S.S. Starling! Practice every crew task and fix every sabotage before the saboteurs take over the ship. Pick any game to play.</p>
          <button class="big-btn red maker-btn" id="makerBtn">🎨 Make a Saboteur</button>
        </div>
        <div class="hero-crew">${crewSVG({ color: '#2ee6e6' })}${crewSVG({ color: '#ff5fcf' })}${crewSVG({ color: '#f5d90a' })}</div>
      </section>
      <div class="controls">
        <div class="progress"><span>Crew progress</span><div class="bar"><i style="width:${(done / this.tasks.length) * 100}%"></i></div><span>${done}/${this.tasks.length}</span></div>
        <button class="chip ${this.speedrun ? 'on' : ''}" id="speedBtn" aria-pressed="${this.speedrun}">⏱ Speedrun ${this.speedrun ? 'ON' : 'OFF'}</button>
        <button class="chip danger" id="resetAll">↺ Reset all progress</button>
      </div>
      <div class="section-head"><h2>Crew Tasks</h2><span>${tasks.filter(t => this.progress[t.id]).length} of ${tasks.length} done</span></div>
      <div class="grid">${tasks.map(card).join('')}</div>
      <div class="section-head sab"><h2>Sabotages</h2><span>Fix them fast!</span></div>
      <div class="grid">${sabs.map(card).join('')}</div>
      <p class="footnote">An original fan-made practice game. Sounds are made live by your browser. Progress saves on this device.</p>`;
    $('#makerBtn').onclick = () => { sfx.click(); history.replaceState(null, '', '#create'); Creator.open(); };
    $$('.card').forEach(b => b.onclick = () => { sfx.click(); this.openTask(b.dataset.id); });
    $('#speedBtn').onclick = () => { this.speedrun = !this.speedrun; Store.set('speedrun', this.speedrun); sfx.beep(this.speedrun ? 5 : 1); this.showMenu(); };
    const rb = $('#resetAll');
    rb.onclick = () => {
      if (rb.dataset.armed) {
        this.progress = {}; this.best = {}; Store.set('progress', {}); Store.set('best', {});
        sfx.clunk(); this.showMenu();
      } else {
        rb.dataset.armed = '1'; rb.textContent = '⚠ Tap again to erase'; sfx.buzz();
        setTimeout(() => { if (rb.isConnected) { delete rb.dataset.armed; rb.textContent = '↺ Reset all progress'; } }, 3000);
      }
    };
    scrollTo(0, 0);
  },

  openTask(id, fromRoute) {
    const t = this.tasks.find(x => x.id === id);
    if (!t) return this.showMenu();
    this.unmount();
    if (!fromRoute) history.replaceState(null, '', '#' + id);
    const sab = t.type === 'sabotage';
    $('#main').innerHTML = `
      <div class="task-bar">
        <div class="task-btns"><button class="chip" id="backBtn">◀ Menu</button></div>
        <div class="task-title">${t.name}<small>${sab ? '⚠ Sabotage' : 'Task'} · ${t.room}</small></div>
        <div class="task-btns" style="justify-content:flex-end"><button class="chip" id="resetBtn">↻ Reset</button></div>
      </div>
      <div class="task-info" id="info"></div>
      <div class="stage ${sab ? 'sab' : ''}" id="stage"></div>
      <p class="hint">${t.hint}</p>`;
    $('#backBtn').onclick = () => { sfx.click(); this.showMenu(); };
    $('#resetBtn').onclick = () => { sfx.click(); this.restart(); };
    this.start(t);
    scrollTo(0, 0);
  },

  restart() { if (this.current) { const t = this.current.t; this.current.api._cleanup(); $$('.defeat').forEach(d => d.remove()); this.start(t); } },

  start(t) {
    const stage = $('#stage');
    stage.innerHTML = '';
    $('#info').innerHTML = '';
    const api = makeApi(t, stage, this);
    this.current = { t, api };
    try { t.mount(stage, api); } catch (e) { console.error(e); stage.innerHTML = '<p style="padding:20px">Oops, this game had a problem. Try Reset.</p>'; }
  },

  next(t) {
    const list = this.tasks;
    const i = list.indexOf(t);
    return list[(i + 1) % list.length];
  },

  showComplete(t, secs) {
    const stage = $('#stage'); if (!stage) return;
    const sab = t.type === 'sabotage';
    const best = this.best[t.id];
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `<div class="banner good">${sab ? 'Sabotage Fixed!' : 'Task Complete!'}</div>
      ${this.speedrun ? `<div class="sub">⏱ ${secs.toFixed(1)}s ${best && Math.abs(best - secs) < 0.001 ? ' — NEW BEST!' : best ? ` (best ${best.toFixed(1)}s)` : ''}</div>` : ''}
      <div class="row">
        <button class="big-btn" id="ovReplay">↻ Play again</button>
        <button class="big-btn go" id="ovNext">Next: ${this.next(t).name} ▶</button>
        <button class="big-btn blue" id="ovMenu">☰ Menu</button>
      </div>`;
    stage.appendChild(ov);
    $('#ovReplay').onclick = () => { sfx.click(); this.restart(); };
    $('#ovNext').onclick = () => { sfx.click(); this.openTask(this.next(t).id); };
    $('#ovMenu').onclick = () => { sfx.click(); this.showMenu(); };
  },

  showDefeat(t, reason, preview) {
    const lineup = Creator.defeatLineup();
    const d = document.createElement('div');
    d.className = 'defeat';
    d.setAttribute('role', 'dialog');
    d.innerHTML = `<div class="defeat-title">DEFEAT</div>
      <div class="defeat-sub">${reason || 'The Saboteurs took over the ship!'}</div>
      <div class="lineup ${lineup.length > 4 ? 'many' : ''}">${lineup.map(s => `<figure><div class="crew-name plate plate-${s.plate || 'plain'}">${esc(s.name)}</div>${crewSVG(s.opts)}<div class="role">${s.role}</div></figure>`).join('')}</div>
      <div class="row" style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center">
        ${preview ? '<button class="big-btn blue" id="dfClose">✕ Close preview</button>' : `<button class="big-btn red" id="dfRetry">↻ Try again</button>
        <button class="big-btn blue" id="dfMenu">☰ Menu</button>`}
      </div>`;
    document.body.appendChild(d);
    if (preview) { $('#dfClose').onclick = () => { sfx.click(); d.remove(); }; $('#dfClose').focus(); return; }
    $('#dfRetry').onclick = () => { sfx.click(); d.remove(); this.restart(); };
    $('#dfMenu').onclick = () => { sfx.click(); d.remove(); this.showMenu(); };
    $('#dfRetry').focus();
  }
};

/* ---------- Per-task API: timers, drags & cleanup handled for you ---------- */
function makeApi(t, stage, game) {
  const cleanups = [];
  const startTime = performance.now();
  const info = $('#info');
  let timerEl = null;
  const api = {
    done: false,
    stage,
    timeout(fn, ms) { const id = setTimeout(fn, ms); cleanups.push(() => clearTimeout(id)); return id; },
    interval(fn, ms) { const id = setInterval(fn, ms); cleanups.push(() => clearInterval(id)); return id; },
    loop(fn) {
      let last = performance.now(), alive = true;
      const f = now => { if (!alive) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; fn(dt, now); requestAnimationFrame(f); };
      requestAnimationFrame(f);
      const stop = () => { alive = false; };
      cleanups.push(stop);
      return stop;
    },
    listen(target, ev, fn, opts) { target.addEventListener(ev, fn, opts); cleanups.push(() => target.removeEventListener(ev, fn, opts)); },
    onCleanup(fn) { cleanups.push(fn); },
    /* Drag helper: handlers get SVG-space points. start() may return false to cancel. */
    drag(el, svg, h) {
      el.style.touchAction = 'none';
      el.classList.add('grab');
      let active = null;
      el.addEventListener('pointerdown', e => {
        if (api.done || active !== null) return;
        e.preventDefault();
        if (h.start && h.start(svgPt(svg, e), e) === false) return;
        active = e.pointerId;
        try { el.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      });
      el.addEventListener('pointermove', e => { if (e.pointerId === active && !api.done && h.move) h.move(svgPt(svg, e), e); });
      const end = e => {
        if (e.pointerId !== active) return;
        active = null;
        if (h.end && !api.done) h.end(svgPt(svg, e), e);
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    },
    /* Text in the info line above the stage */
    info(html) {
      let box = $('#infoText', info);
      if (!box) { box = document.createElement('span'); box.id = 'infoText'; info.appendChild(box); }
      box.innerHTML = html;
    },
    /* Flashing red alarm + klaxon (sabotages) */
    alarm() {
      const fl = document.createElement('div'); fl.className = 'alarm-flash'; document.body.appendChild(fl);
      sfx.klaxon();
      const id = setInterval(() => sfx.klaxon(), 1600);
      const stop = () => { clearInterval(id); fl.remove(); };
      cleanups.push(stop);
      return stop;
    },
    elapsed() { return (performance.now() - startTime) / 1000; },
    complete() {
      if (api.done) return;
      api.done = true;
      const secs = api.elapsed();
      game.progress[t.id] = true; Store.set('progress', game.progress);
      if (game.speedrun && (!game.best[t.id] || secs < game.best[t.id])) { game.best[t.id] = secs; Store.set('best', game.best); }
      api._stopSounds();
      sfx.chime();
      api.timeout(() => game.showComplete(t, secs), 500);
    },
    fail(reason) {
      if (api.done) return;
      api.done = true;
      api._stopSounds();
      sfx.defeat();
      game.showDefeat(t, reason);
    },
    _soundStops: [],
    _stopSounds() { api._soundStops.forEach(f => f()); },
    _cleanup() { api.done = true; cleanups.splice(0).forEach(f => { try { f(); } catch (e) { /* ignore */ } }); }
  };
  // alarm should stop as soon as the task ends
  const origAlarm = api.alarm;
  api.alarm = () => { const stop = origAlarm(); api._soundStops.push(stop); return stop; };
  if (game.speedrun) {
    timerEl = document.createElement('span'); timerEl.className = 'timer'; info.appendChild(timerEl);
    const id = setInterval(() => { if (!api.done) timerEl.textContent = '⏱ ' + api.elapsed().toFixed(1) + 's'; }, 100);
    cleanups.push(() => clearInterval(id));
  }
  return api;
}
