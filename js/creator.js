'use strict';
/* ============================================================
   Make a Saboteur — character creator.
   Saved characters (up to 6) join the Defeat screen line-up.
   ============================================================ */

const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const Creator = {
  MAX: 6,
  HATS: [['none', 'None'], ['cap', 'Backwards cap'], ['icecream', 'Ice cream'], ['crown', 'Crown'], ['tophat', 'Top hat'], ['party', 'Party hat'],
    ['flower', 'Flower'], ['horns', 'Horns'], ['beanie', 'Beanie'], ['chef', 'Chef hat'], ['halo', 'Halo'], ['bow', 'Bow'],
    ['wizard', 'Wizard hat'], ['headphones', 'Headphones'], ['sprout', 'Sprout'], ['cowboy', 'Cowboy hat']],
  VISORS: [['classic', 'Classic'], ['sky', 'Sky'], ['gold', 'Gold'], ['rose', 'Rose'], ['mint', 'Mint'], ['mirror', 'Mirror'], ['night', 'Night vision'], ['grape', 'Grape'], ['lava', 'Lava']],
  DECOS: [['none', 'None'], ['crack', 'Cracked'], ['stars', 'Stars'], ['hearts', 'Hearts']],
  PANTS: [['plain', 'Plain'], ['jeans', 'Jeans'], ['striped', 'Striped'], ['shorts', 'Shorts'], ['overalls', 'Overalls'], ['cargo', 'Cargo'], ['spots', 'Spotty'], ['camo', 'Camo']],
  PLATES: [['plain', 'Plain'], ['stars', 'Starry night'], ['flames', 'Flames'], ['rainbow', 'Rainbow'], ['ocean', 'Ocean'], ['candy', 'Candy cane'],
    ['forest', 'Forest'], ['gold', 'Gold'], ['galaxy', 'Galaxy'], ['checker', 'Checkers'], ['lava', 'Lava'], ['ice', 'Ice']],
  TABS: [['color', '🎨', 'Color'], ['hat', '🎩', 'Hat'], ['visor', '🥽', 'Visor'], ['pants', '👖', 'Pants'], ['outfit', '🧥', 'Outfit'], ['pet', '🐾', 'Pet'], ['plate', '🏷️', 'Nameplate']],
  FACES: [['cute', 'Cute'], ['evil', 'Evil grin'], ['happy', 'Happy'], ['sleepy', 'Sleepy']],
  EXTRAS: [['goo', 'Melted goo'], ['shades', 'Sunglasses'], ['mustache', 'Carrot mustache']],
  OUTFITS: [['none', 'Space suit'], ['jacket', 'Open jacket'], ['pilot', 'Pilot uniform'], ['cape', 'Cape']],
  PETS: [['none', 'None'], ['goose', 'Goose'], ['snowball', 'Snowball'], ['kitten', 'Kitten'], ['mini', 'Mini crew'], ['puppy', 'Puppy'], ['robot', 'Robot'], ['slime', 'Slime']],
  COLOR_PETS: ['kitten', 'mini', 'puppy', 'robot', 'slime'],
  EXTRA_COLORS: ['#16181d', '#25262e', '#7a4a22', '#2a3340', '#b8222a', '#ffd23b', '#ffffff', '#6b2fb8'],

  list() { return Store.get('myCrew', []); },
  save(list) { Store.set('myCrew', list); },

  blank() {
    return { name: '', color: pick(CREW_COLORS).c, legs: '', eyes: 'cute', hat: 'none', goo: false, shades: false, mustache: false,
      outfit: 'none', outfitColor: '#25262e', shirt: '#e3262b', pet: 'none', petColor: '#ff9a3c',
      visor: 'classic', visorDeco: 'none', pants: 'plain', plate: 'plain' };
  },
  random() {
    const s = this.blank();
    s.color = pick(CREW_COLORS).c;
    s.legs = Math.random() < 0.5 ? '' : pick(this.EXTRA_COLORS);
    s.eyes = pick(this.FACES)[0];
    s.hat = pick(this.HATS)[0];
    s.goo = Math.random() < 0.2; s.shades = Math.random() < 0.25; s.mustache = Math.random() < 0.2;
    s.outfit = pick(this.OUTFITS)[0];
    s.outfitColor = pick(this.EXTRA_COLORS); s.shirt = pick(CREW_COLORS).c;
    s.pet = pick(this.PETS)[0]; s.petColor = pick(CREW_COLORS).c;
    s.visor = pick(this.VISORS)[0]; s.visorDeco = Math.random() < 0.6 ? 'none' : pick(this.DECOS)[0];
    s.pants = pick(this.PANTS)[0]; s.plate = pick(this.PLATES)[0];
    s.name = pick(['Sneaky', 'Zappy', 'Cosmo', 'Vent', 'Shadow', 'Blaze', 'Pixel', 'Nova', 'Glitch', 'Comet']) + pick(['bean', 'paws', 'zoom', 'tron', 'star', 'byte', 'fang', 'moon']);
    return s;
  },
  /* Creator state → crewSVG options */
  toOpts(s) {
    return {
      color: s.color, legs: s.legs || undefined, eyes: s.eyes, hat: s.hat,
      goo: s.goo, shades: s.shades, mustache: s.mustache,
      coat: s.outfit === 'jacket' ? s.outfitColor : undefined,
      shirt: s.outfit === 'jacket' ? s.shirt : undefined,
      uniform: s.outfit === 'pilot' ? s.outfitColor : undefined,
      cape: s.outfit === 'cape' ? s.outfitColor : undefined,
      pet: s.pet, petColor: s.petColor, wide: true,
      visor: s.visor, visorDeco: s.visorDeco, pants: s.pants
    };
  },
  /* Characters to show on the Defeat screen */
  defeatLineup() {
    const mine = this.list().filter(c => c.show).map(c => ({ name: c.name || 'Mystery', role: 'Made by you', plate: c.state.plate, opts: this.toOpts(c.state) }));
    return [...mine, ...SABOTEURS];
  },

  open() {
    Game.unmount();
    const list = this.list();
    let editing = null; // id being edited, or null for a new one
    let st = this.blank();
    const main = $('#main');

    const chips = (key, items) => items.map(([v, label]) =>
      `<button class="opt ${st[key] === v ? 'sel' : ''}" data-k="${key}" data-v="${v}">${label}</button>`).join('');
    const swatches = (key, colors, allowNone) =>
      (allowNone ? `<button class="sw none ${!st[key] ? 'sel' : ''}" data-k="${key}" data-v="" title="Same as body">=</button>` : '') +
      colors.map(c => `<button class="sw ${st[key] === c ? 'sel' : ''}" data-k="${key}" data-v="${c}" style="background:${c}" aria-label="color ${c}"></button>`).join('');

    let tab = 'color';
    // A tile shows the character as it would look with this choice
    const tiles = (key, items) => `<div class="tiles">${items.map(([v, label]) =>
      `<button class="tile ${st[key] === v ? 'sel' : ''}" data-k="${key}" data-v="${v}">${crewSVG(this.toOpts({ ...st, [key]: v }))}<span>${label}</span></button>`).join('')}</div>`;
    const tabBody = () => {
      const allColors = [...this.EXTRA_COLORS, ...CREW_COLORS.map(c => c.c)];
      switch (tab) {
        case 'color': return `<h3>Body color</h3><div class="swatches big">${CREW_COLORS.map(c =>
          `<button class="sw ${st.color === c.c ? 'sel' : ''}" data-k="color" data-v="${c.c}" style="background:${c.c}" title="${c.name}" aria-label="${c.name}"></button>`).join('')}</div>`;
        case 'hat': return tiles('hat', this.HATS);
        case 'visor': return `<h3>Visor color</h3>${tiles('visor', this.VISORS)}
          <h3>Visor sticker</h3><div class="opts">${chips('visorDeco', this.DECOS)}</div>
          <h3>Face</h3><div class="opts">${chips('eyes', this.FACES)}</div>
          <h3>Extras</h3><div class="opts">${this.EXTRAS.map(([k, label]) => `<button class="opt ${st[k] ? 'sel' : ''}" data-toggle="${k}">${st[k] ? '✓ ' : ''}${label}</button>`).join('')}</div>`;
        case 'pants': return `<h3>Style</h3>${tiles('pants', this.PANTS)}
          <h3>Pants color</h3><div class="swatches">${swatches('legs', allColors, true)}</div>`;
        case 'outfit': return `${tiles('outfit', this.OUTFITS)}
          ${st.outfit !== 'none' ? `<h3>Outfit color</h3><div class="swatches">${swatches('outfitColor', allColors)}</div>` : ''}
          ${st.outfit === 'jacket' ? `<h3>Shirt color</h3><div class="swatches">${swatches('shirt', CREW_COLORS.map(c => c.c))}</div>` : ''}`;
        case 'pet': return `${tiles('pet', this.PETS)}
          ${this.COLOR_PETS.includes(st.pet) ? `<h3>Pet color</h3><div class="swatches">${swatches('petColor', CREW_COLORS.map(c => c.c))}</div>` : ''}`;
        case 'plate': return `<div class="plates">${this.PLATES.map(([v, label]) =>
          `<button class="plate-tile ${st.plate === v ? 'sel' : ''}" data-k="plate" data-v="${v}"><span class="plate plate-${v}">${esc(st.name || 'Your name')}</span><small>${label}</small></button>`).join('')}</div>`;
      }
      return '';
    };

    const render = () => {
      const saved = this.list();
      const full = !editing && saved.length >= this.MAX;
      main.innerHTML = `
        <div class="task-bar">
          <div class="task-btns"><button class="chip" id="backBtn">◀ Menu</button></div>
          <div class="task-title">Make a Saboteur<small>Your characters appear on the Defeat screen</small></div>
          <div class="task-btns" style="justify-content:flex-end"><button class="chip" id="randBtn">🎲 Random</button></div>
        </div>
        <div class="maker">
          <div class="maker-preview">
            <div class="preview-box">${crewSVG(this.toOpts(st))}<div class="plate plate-${st.plate || 'plain'}" id="prevPlate">${esc(st.name || 'Your name')}</div></div>
            <label class="name-field">Name
              <input id="nameIn" maxlength="14" autocomplete="off" placeholder="Type a name" value="${esc(st.name)}">
            </label>
            <div class="row-btns">
              <button class="big-btn go" id="saveBtn" ${full ? 'disabled' : ''}>💾 ${editing ? 'Save changes' : 'Save character'}</button>
              ${editing ? '<button class="big-btn" id="newBtn">➕ New</button>' : ''}
            </div>
            ${full ? `<p class="note">You have ${this.MAX} characters. Delete one to make room.</p>` : ''}
          </div>
          <div class="maker-opts">
            <div class="tabs wardrobe-tabs" role="tablist">${this.TABS.map(([k, icon, label]) =>
              `<button class="tab ${tab === k ? 'on' : ''}" role="tab" aria-selected="${tab === k}" data-tab="${k}"><b>${icon}</b>${label}</button>`).join('')}</div>
            <div class="tab-body">${tabBody()}</div>
          </div>
        </div>
        <div class="section-head"><h2>My Saboteurs</h2><span>${saved.length} of ${this.MAX}</span></div>
        ${saved.length ? `<div class="saved">${saved.map(c => `
          <div class="saved-card ${editing === c.id ? 'editing' : ''}">
            ${crewSVG(this.toOpts(c.state))}
            <div class="plate plate-${c.state.plate || 'plain'}">${esc(c.name || 'Mystery')}</div>
            <button class="opt ${c.show ? 'sel' : ''}" data-show="${c.id}">${c.show ? '✓ On Defeat screen' : 'Hidden'}</button>
            <div class="saved-btns"><button class="chip" data-edit="${c.id}">✏️ Edit</button><button class="chip danger" data-del="${c.id}">🗑</button></div>
          </div>`).join('')}</div>
          <div class="row-btns" style="justify-content:center;margin-top:16px"><button class="big-btn red" id="peekBtn">👀 Preview the Defeat screen</button></div>`
          : '<p class="note">No characters yet. Design one above and press Save!</p>'}`;
      bind();
    };

    const bind = () => {
      $('#backBtn').onclick = () => { sfx.click(); Game.showMenu(); };
      $('#randBtn').onclick = () => { const n = this.random(); st = n; sfx.pop(); render(); };
      const nameIn = $('#nameIn');
      nameIn.oninput = () => {
        st.name = nameIn.value;
        const shown = st.name || 'Your name';
        $('#prevPlate').textContent = shown;
        $$('.plate-tile .plate', main).forEach(p => p.textContent = shown);
      };
      $$('[data-tab]', main).forEach(b => b.onclick = () => { tab = b.dataset.tab; sfx.click(); keepScroll(render); });
      $$('[data-k]', main).forEach(b => b.onclick = () => { st[b.dataset.k] = b.dataset.v; sfx.click(); keepScroll(render); });
      $$('[data-toggle]', main).forEach(b => b.onclick = () => { st[b.dataset.toggle] = !st[b.dataset.toggle]; sfx.click(); keepScroll(render); });
      $('#saveBtn').onclick = () => {
        const all = this.list();
        st.name = nameIn.value.trim().slice(0, 14);
        if (editing) {
          const c = all.find(x => x.id === editing);
          if (c) { c.name = st.name; c.state = { ...st }; }
        } else {
          if (all.length >= this.MAX) return;
          const id = 'c' + Date.now().toString(36) + randInt(0, 999);
          all.push({ id, name: st.name, show: true, state: { ...st } });
          editing = id;
        }
        this.save(all); sfx.chime();
        render();
        const b = $('#saveBtn'); b.textContent = '✓ Saved!';
      };
      const nb = $('#newBtn');
      if (nb) nb.onclick = () => { editing = null; st = this.blank(); sfx.click(); render(); };
      $$('[data-show]', main).forEach(b => b.onclick = () => {
        const all = this.list(); const c = all.find(x => x.id === b.dataset.show);
        if (c) { c.show = !c.show; this.save(all); sfx.beep(c.show ? 5 : 1); keepScroll(render); }
      });
      $$('[data-edit]', main).forEach(b => b.onclick = () => {
        const c = this.list().find(x => x.id === b.dataset.edit);
        if (c) { editing = c.id; st = { ...this.blank(), ...c.state, name: c.name }; sfx.click(); render(); scrollTo(0, 0); }
      });
      $$('[data-del]', main).forEach(b => b.onclick = () => {
        if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Sure?'; sfx.buzz(); return; }
        const all = this.list().filter(x => x.id !== b.dataset.del);
        this.save(all);
        if (editing === b.dataset.del) { editing = null; st = this.blank(); }
        sfx.clunk(); keepScroll(render);
      });
      const pk = $('#peekBtn');
      if (pk) pk.onclick = () => { sfx.defeat(); Game.showDefeat(null, 'This is who wins if you fail a sabotage!', true); };
    };
    const keepScroll = fn => { const y = scrollY; fn(); scrollTo(0, y); };

    render();
    scrollTo(0, 0);
  }
};
