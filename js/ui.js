'use strict';
// DOM-based menus. Every menu is a "screen" on a stack; the top screen gets input.
// Elements with [data-nav] can be reached with D-pad / stick / arrow keys.
const UI = {
  stack: [], root: null, hud: {},

  init() {
    this.root = document.getElementById('screens');
    this.root.addEventListener('click', e => {
      const el = e.target.closest('[data-act]');
      const s = this.top();
      if (!el || !s || !s.el.contains(el)) return;
      if (el.classList.contains('off')) { Sound.play('error'); if (el.dataset.why) UI.toastOnce(el.dataset.why); return; }
      const fn = s.actions && s.actions[el.dataset.act];
      if (fn) { Sound.play('ok'); fn(el, 1); }
    });
    this.root.addEventListener('mouseover', e => {
      const el = e.target.closest('[data-nav]');
      const typing = document.activeElement && document.activeElement.type === 'text';
      if (el && Input.mode === 'kb' && !typing && document.activeElement !== el) el.focus({ preventScroll: true });
    });
    this.root.addEventListener('focusin', e => { const s = this.top(); if (s && s.onFocus) s.onFocus(e.target); });
    this.root.addEventListener('input', e => { const s = this.top(); if (s && s.onInput) s.onInput(e.target); });
    for (const id of ['god', 'clock-date', 'clock-time', 'gold', 'en-bar', 'hp-bar', 'sta-bar', 'xp-bar', 'lv', 'task', 'itemname', 'hint', 'tb-act-label', 'tb-use-icon', 'tb-atk-icon', 'dhud', 'dmap', 'dcount', 'bossbar', 'bossname', 'boss-hp', 'banner', 'banner-t', 'banner-s', 'mana-row', 'mana-bar', 'tb-cast']) this.hud[id] = document.getElementById(id);
    this.buildHotbar();
  },

  top() { return this.stack[this.stack.length - 1]; },
  blocking() { return this.stack.length > 0; },
  focusables(s) { return [...s.el.querySelectorAll('[data-nav]')].filter(e => e.offsetParent !== null); },
  focusFirst(s) {
    const f = (s.focus && s.el.querySelector(s.focus)) || this.focusables(s)[0];
    if (f) f.focus({ preventScroll: true });
  },
  open(def) {
    const prev = this.top();
    if (prev) prev.lastFocus = document.activeElement;
    const el = document.createElement('div');
    el.className = 'screen ' + (def.cls || '');
    el.innerHTML = def.html || '';
    this.root.appendChild(el);
    const s = Object.assign({}, def, { el });
    this.stack.push(s);
    document.body.classList.add('ui-open');
    if (s.init) s.init(s);
    if (!s.el.contains(document.activeElement)) this.focusFirst(s);
    return s;
  },
  close(s) {
    s = s || this.top();
    const i = this.stack.indexOf(s);
    if (i < 0) return;
    this.stack.splice(i, 1);
    s.el.remove();
    if (s.onClose) s.onClose();
    const t = this.top();
    if (t) {
      if (t.onReveal) t.onReveal();
      if (t.lastFocus && t.el.contains(t.lastFocus)) t.lastFocus.focus({ preventScroll: true }); else this.focusFirst(t);
    } else {
      document.body.classList.remove('ui-open');
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    }
  },
  closeAll() { while (this.stack.length) this.close(); },

  nav(dir) {
    const s = this.top(), els = this.focusables(s);
    if (!els.length) return;
    const cur = document.activeElement;
    if (!els.includes(cur)) { els[0].focus(); Sound.play('move'); return; }
    if (dir === 'left' || dir === 'right') {
      const d = dir === 'left' ? -1 : 1;
      if (cur.type === 'range') {
        cur.value = clamp(+cur.value + d * +(cur.dataset.navstep || 10), +cur.min, +cur.max);
        cur.dispatchEvent(new Event('input', { bubbles: true }));
        Sound.play('move'); return;
      }
      if (cur.dataset.cycle !== undefined && s.actions && s.actions.cycle) { s.actions.cycle(cur, d); Sound.play('move'); return; }
    }
    const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let best = null, bs = 1e9;
    for (const el of els) {
      if (el === cur) continue;
      const q = el.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy;
      let p, o;
      if (dir === 'right') { p = dx; o = dy; } else if (dir === 'left') { p = -dx; o = dy; } else if (dir === 'down') { p = dy; o = dx; } else { p = -dy; o = dx; }
      if (p <= 2) continue;
      const sc = p + Math.abs(o) * 2.5;
      if (sc < bs) { bs = sc; best = el; }
    }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); Sound.play('move'); }
  },

  handle(e) {
    const s = this.top();
    if (!s) return;
    const a = e.a;
    if (s.onAction && s.onAction(a, e)) return;
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right') { this.nav(a); return; }
    if (a === 'interact' || ((a === 'use' || a === 'roll') && e.src === 'kb')) {
      const el = document.activeElement;
      if (el && s.el.contains(el) && el.matches('[data-nav]')) { if (el.type !== 'range') el.click(); }
      else if (s.onOk) s.onOk();
      return;
    }
    if (a === 'menu' && s.kind === 'pause') { Sound.play('ok'); this.close(); return; }
    if (a === 'submit') { if (s.onSubmit) s.onSubmit(); return; }
    if (a === 'back' || a === 'menu') { if (s.onBack) { Sound.play('ok'); s.onBack(); } return; }
    if (a === 'hotPrev' || a === 'hotNext') { if (s.onTab) { s.onTab(a === 'hotPrev' ? -1 : 1); Sound.play('move'); } return; }
    if (a === 'inventory' && s.kind === 'inventory') { this.close(); return; }
    if (a === 'map' && s.kind === 'map') { this.close(); return; }
  },

  // ---------- Toasts ----------
  toast(msg, icon) {
    const box = document.getElementById('toasts'), d = document.createElement('div');
    d.className = 'toast';
    d.innerHTML = (icon && ICON_URL[icon] ? `<img class="px" src="${ICON_URL[icon]}" alt="">` : '') + `<span>${esc(msg)}</span>`;
    box.appendChild(d);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => d.classList.add('out'), 2800);
    setTimeout(() => d.remove(), 3300);
  },
  // A big title across the screen (new floors, bosses, boons)
  banner(title, sub) {
    const b = this.hud.banner;
    this.hud['banner-t'].textContent = title; this.hud['banner-s'].textContent = sub || '';
    b.classList.add('show');
    clearTimeout(this._bannerT); this._bannerT = setTimeout(() => b.classList.remove('show'), 2600);
  },
  toastOnce(msg) {
    const now = performance.now();
    if (this._lt === msg && now - this._lts < 2500) return;
    this._lt = msg; this._lts = now;
    this.toast(msg);
  },

  // ---------- HUD ----------
  buildHotbar() {
    const hb = document.getElementById('hotbar');
    hb.innerHTML = '';
    for (let i = 0; i < 12; i++) {
      const d = document.createElement('div');
      d.className = 'slot';
      d.innerHTML = `<img class="px" alt=""><span class="qty"></span><span class="key">${'1234567890-='[i]}</span><span class="wl"><i></i></span>`;
      d.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (playing && !UI.stack.length) selectSlot(i); });
      hb.appendChild(d);
    }
  },
  refreshHotbar() {
    if (!S) return;
    const slots = document.getElementById('hotbar').children;
    for (let i = 0; i < 12; i++) {
      const it = S.inv[i], el = slots[i], img = el.querySelector('img');
      el.classList.toggle('sel', i === S.sel);
      if (it) { if (img.dataset.id !== it.id) { img.src = ICON_URL[it.id]; img.dataset.id = it.id; } img.style.visibility = 'visible'; }
      else { img.style.visibility = 'hidden'; img.dataset.id = ''; }
      el.querySelector('.qty').textContent = it && it.n > 1 ? it.n : '';
      const wl = el.querySelector('.wl');
      wl.style.display = it && it.id === 'can' ? 'block' : 'none';
      if (it && it.id === 'can') wl.firstChild.style.width = (S.water / S.canMax * 100) + '%';
    }
    const it = S.inv[S.sel];
    this.hud['tb-use-icon'].src = it ? ICON_URL[it.id] : ICON_URL.hoe;
    this.hud['tb-use-icon'].style.visibility = it ? 'visible' : 'hidden';
  },
  showItemName() {
    const it = S.inv[S.sel], el = this.hud.itemname;
    el.textContent = it ? ITEMS[it.id].name : '';
    el.classList.remove('show'); void el.offsetWidth;
    if (it) el.classList.add('show');
  },
  _hud: {},
  setText(id, v) { if (this._hud[id] !== v) { this._hud[id] = v; this.hud[id].textContent = v; } },
  updateHUD() {
    if (!playing || !S) return;
    this.setText('clock-date', inDungeon() ? `Moonfall Depths · Floor ${DUN.floor}` : World.interior ? World.interior.name : inRealm() ? `${World.realm === 'canopy' ? 'Sylvaran' : 'Aether Vale'} · ${SEASONS[S.season]} ${S.day}` : `${SEASONS[S.season]} ${S.day} · Year ${S.year}`);
    const godTxt = Settings.god || Settings.onehit ? `${Settings.god ? 'GOD' : ''}${Settings.god && Settings.onehit ? ' + ' : ''}${Settings.onehit ? '1-HIT' : ''} · PWR ${powerLevel()}${inDungeon() ? ` / floor ${floorPower(DUN.floor)}` : ''}` : '';
    this.setText('god', godTxt);
    this.hud.god.classList.toggle('hidden', !godTxt);
    const wIcon = S.weather === 'rain' ? (S.season === 3 ? '❄' : '☂') : (S.time >= 20 * 60 ? '☾' : '☀');
    this.setText('clock-time', `${wIcon} ${fmtTime(S.time)}`);
    this.setText('gold', `${S.gold.toLocaleString()}g`);
    const ew = Math.round(S.energy / S.maxEnergy * 100) + '%', hw = Math.round(S.hp / S.maxHp * 100) + '%';
    if (this._hud.en !== ew) { this._hud.en = ew; this.hud['en-bar'].style.width = ew; }
    if (this._hud.hp !== hw) { this._hud.hp = hw; this.hud['hp-bar'].style.width = hw; }
    const sw = Math.round(S.sta / S.maxSta * 100) + '%', xw = Math.round(levelProgress() * 100) + '%'; // the bar: on to the next player level
    if (this._hud.sta !== sw) { this._hud.sta = sw; this.hud['sta-bar'].style.width = sw; }
    if (this._hud.xp !== xw) { this._hud.xp = xw; this.hud['xp-bar'].style.width = xw; }
    const book = !!S.book, mw = book ? Math.round(S.mana / S.maxMana * 100) + '%' : '';
    if (this._hud.book !== book) { this._hud.book = book; this.hud['mana-row'].classList.toggle('hidden', !book); if (this.hud['tb-cast']) this.hud['tb-cast'].classList.toggle('hidden', !book); }
    if (book && this._hud.mana !== mw) { this._hud.mana = mw; this.hud['mana-bar'].style.width = mw; }
    this.setText('lv', `Lv ${playerLevel()}${perkPts() > 0 ? ' ★' : ''}`);
    const wid = weaponId(), wi = wid ? ICON_URL[wid] : '';
    if (this._hud.wi !== wi) { this._hud.wi = wi; this.hud['tb-atk-icon'].src = wi || ICON_URL.sword; }
    const q = QUESTS[S.quest];
    this.setText('task', q ? `📜 ${q.title} ${Math.min(q.goal, q.prog(S)).toLocaleString()}/${q.goal.toLocaleString()}` : '📜 All tasks complete!');
    this.setText('tb-act-label', hint ? hint.label : 'Act');
    updateDungeonHUD();
    // Interaction hint bubble over the target
    const h = this.hud.hint;
    if (hint && !UI.stack.length && Input.mode !== 'touch') {
      const glyph = Input.mode === 'pad' ? '<b class="g-a">A</b>' : '<b class="g-k">E</b>';
      const html = glyph + esc(hint.label);
      if (this._hud.hint !== html) { this._hud.hint = html; h.innerHTML = html; }
      const rect = canvas.getBoundingClientRect();
      h.style.transform = `translate(${Math.round(rect.left + (hint.x - cam.x) * SCALE)}px, ${Math.round(rect.top + (hint.y - cam.y) * SCALE)}px) translate(-50%,-100%)`;
      h.classList.add('show');
    } else h.classList.remove('show');
  },

  // Desktop: hotbar at the bottom. Touch, landscape: hotbar at the top between the clock and the
  // top-right buttons, leaving the bottom for the thumbs. Touch, portrait: above the controls.
  layout() {
    const touch = document.body.classList.contains('touch-on'), w = innerWidth, h = innerHeight, root = document.documentElement.style;
    let slot, top = false, up = false;
    if (touch && w > h) {
      const clockR = (document.getElementById('clock').getBoundingClientRect().right || 190) + 8, tt = document.getElementById('ttop').getBoundingClientRect(), right = (tt.width ? tt.left : w - 260) - 8;
      slot = Math.floor((right - clockR - 30) / 12);
      top = true;
      root.setProperty('--hb-left', Math.round((clockR + right) / 2) + 'px');
    } else if (touch) { slot = Math.floor((w - 40) / 12); up = true; }
    else slot = Math.floor((Math.min(w - 24, 640) - 32) / 12);
    document.body.classList.toggle('hotbar-top', top);
    document.body.classList.toggle('hotbar-up', up);
    root.setProperty('--slot', clamp(slot, 20, 46) + 'px');
  },

  // ---------- Dialogue ----------
  say(who, texts, cb) {
    const name = typeof who === 'string' ? NPCS[who].name : who.name;
    const por = typeof who === 'string' ? PORTRAIT_URL[who] : who.portrait;
    let i = 0, shown = 0, full = '', timer = null, downHere = false, textEl = null;
    const s = this.open({
      kind: 'dialog', cls: 'dlg',
      html: `<div class="panel dialog"><img class="portrait px" src="${por}" alt=""><div class="dbody"><div class="name">${esc(name)}</div><div class="text"></div><div class="more"><span class="kb-only">E</span><span class="pad-only">Ⓐ</span><span class="touch-only">tap</span> ▼</div></div></div>`,
      onAction: a => { if (['interact', 'use', 'back', 'menu'].includes(a)) next(); return true; },
      init: s => {
        s.el.addEventListener('pointerdown', () => { downHere = true; });
        s.el.addEventListener('pointerup', () => { if (downHere) next(); downHere = false; });
        textEl = s.el.querySelector('.text');
        show();
      },
      onClose: () => clearInterval(timer),
    });
    function show() {
      full = texts[i]; shown = 0; textEl.textContent = '';
      clearInterval(timer);
      timer = setInterval(() => {
        shown = Math.min(full.length, shown + 2);
        textEl.textContent = full.slice(0, shown);
        if (shown % 6 === 0) Sound.play('blip');
        if (shown >= full.length) clearInterval(timer);
      }, 22);
    }
    function next() {
      if (shown < full.length) { shown = full.length; textEl.textContent = full; clearInterval(timer); return; }
      i++;
      if (i >= texts.length) { UI.close(s); if (cb) cb(); return; }
      show();
    }
    return s;
  },

  // ---------- Confirm ----------
  confirm(text, opts, cls) {
    const s = this.open({
      kind: 'confirm',
      html: `<div class="panel confirm"><p>${esc(text)}</p><div class="menu-list ${cls || ''}">${opts.map((o, i) => `<button data-nav data-act="opt" data-i="${i}" class="${o.cls || ''}">${esc(o.label)}</button>`).join('')}</div></div>`,
      actions: { opt: el => { const o = opts[+el.dataset.i]; UI.close(s); if (o.run) o.run(); } },
      onBack: () => { UI.close(s); const c = opts.find(o => o.cancel); if (c && c.run) c.run(); },
    });
    return s;
  },

  // ---------- Title ----------
  openTitle() {
    const save = Store.get(SAVE_KEY, null);
    const info = save && save.s ? `${SEASONS[save.s.season]} ${save.s.day}, Year ${save.s.year} · ${save.s.gold.toLocaleString()}g` : '';
    const oldSave = !save && OLD_SAVE_KEYS.some(k => Store.get(k, null)); // made by an older version: kept, but it can't load here
    this.open({
      kind: 'title', cls: 'title clear',
      html: `<div class="title-wrap">
        <div class="logo">Fernhollow</div>
        <div class="tagline">a fae farming tale</div>
        <div class="menu-list">
          ${save ? `<button data-nav data-act="cont">Continue<small>${esc(info)}</small></button>` : ''}
          <button data-nav data-act="new">New Game</button>
          <button data-nav data-act="settings">Settings</button>
          <button data-nav data-act="controls">Controls</button>
          <button data-nav data-act="range">Test Range</button>
          <button data-nav data-act="exit">Exit Game</button>
          ${oldSave ? '<p class="muted small oldsave">Fernhollow has a new way to grow stronger (attributes you learn by doing, and perks), so older saves can\'t be continued. Your old save is kept, untouched. Start a new game to try it.</p>' : ''}
        </div>
        <div class="foot">Keyboard &amp; mouse · Touch · Xbox controller</div>
      </div>`,
      actions: {
        cont: () => continueGame(),
        new: () => {
          if (save) UI.confirm('Start a new game? Your current save will be overwritten.', [{ label: 'Start New Game', run: newGame, cls: 'danger' }, { label: 'Cancel', cancel: true }]);
          else newGame();
        },
        settings: () => UI.openSettings(),
        controls: () => UI.openControls(),
        range: () => { location.href = 'testrange.html'; }, // a separate page for trying out combat, magic and sprite sizes
        exit: () => exitGame(),
      },
    });
  },

  // ---------- Pause ----------
  openPause() {
    let s = null;
    s = this.open({
      kind: 'pause',
      html: `<div class="panel pause">
        <h2>Paused</h2>
        <p class="sub">${SEASONS[S.season]} ${S.day}, Year ${S.year} · ${fmtTime(S.time)} · ${S.gold.toLocaleString()}g</p>
        <div class="menu-list two">
          <button data-nav data-act="resume">Resume</button>
          <button data-nav data-act="hero">Hero</button>
          <button data-nav data-act="inv">Inventory</button>
          <button data-nav data-act="map">Map</button>
          <button data-nav data-act="save">Save Game</button>
          <button data-nav data-act="settings">Settings</button>
          <button data-nav data-act="controls">Controls</button>
          <button data-nav data-act="unstuck">Unstuck</button>
          <button data-nav data-act="title">Quit to Title</button>
          <button data-nav data-act="exit" class="danger">Exit Game</button>
        </div>
      </div>`,
      onBack: () => UI.close(s),
      actions: {
        resume: () => UI.close(s),
        inv: () => UI.openInventory('items'),
        hero: () => UI.openInventory('hero'),
        map: () => UI.openMap(),
        save: () => { if (saveGame()) UI.toast('Game saved.'); else UI.toast('Could not save. Is browser storage blocked?'); },
        settings: () => UI.openSettings(),
        controls: () => UI.openControls(),
        unstuck: () => UI.confirm('Stuck? Choose where to go.', [
          { label: 'Nearest open spot', run: () => { UI.closeAll(); unstuck(false); } },
          { label: 'Back to my farmhouse', run: () => { UI.closeAll(); unstuck(true); } },
          { label: 'Cancel', cancel: true },
        ]),
        title: () => UI.confirm('Save and return to the title screen?', [{ label: 'Save & Quit', run: quitToTitle }, { label: 'Cancel', cancel: true }]),
        exit: () => UI.confirm('Save and exit the game?', [{ label: 'Save & Exit', run: exitGame, cls: 'danger' }, { label: 'Cancel', cancel: true }]),
      },
    });
  },

  // ---------- Settings ----------
  openSettings() {
    const opts = { zoom: [-2, -1, 0, 1, 2, 3], touch: ['auto', 'on', 'off'], rumble: [true, false], clock24: [false, true], highlight: [true, false], xpText: [true, false], god: [false, true], onehit: [false, true] };
    const names = { zoom: ZOOM_NAMES, touch: { auto: 'Auto', on: 'Always', off: 'Off' } };
    const lbl = (k, v) => (names[k] ? names[k][v] : k === 'clock24' ? (v ? '24-hour' : '12-hour') : v ? 'On' : 'Off');
    const range = (k, label) => `<div class="set-row"><label>${label}</label><input type="range" min="0" max="100" step="5" value="${Settings[k]}" data-nav data-set="${k}"><span class="val">${Settings[k]}</span></div>`;
    const cyc = (k, label) => `<div class="set-row"><label>${label}</label><button data-nav data-act="cycle" data-cycle data-key="${k}">‹ ${lbl(k, Settings[k])} ›</button></div>`;
    let s = null;
    s = this.open({
      kind: 'settings',
      html: `<div class="panel settings"><h2>Settings</h2>
        ${range('music', 'Music')}${range('sfx', 'Sound effects')}
        ${cyc('zoom', 'Camera zoom')}${cyc('touch', 'Touch controls')}${cyc('rumble', 'Controller vibration')}${cyc('clock24', 'Clock')}${cyc('highlight', 'Target highlight')}${cyc('xpText', 'XP pop-ups')}
        <h3 class="sect">Playtesting</h3>
        ${cyc('god', 'God mode (no damage, endless energy and stamina)')}${cyc('onehit', 'One-hit kills (monsters and rocks)')}
        ${playing ? `<div class="set-row"><label>Set time (God mode)</label><input type="range" min="0" max="23" step="1" value="${Math.floor(S.time / 60) % 24}" data-nav data-hour data-navstep="1"><span class="val wide">${fmtTime((Math.floor(S.time / 60) % 24) * 60)}</span><button data-nav data-act="settime" class="small">Set</button></div>
        <p class="muted small">With God mode on, click anywhere on the map to teleport there.</p>` : ''}
        <div class="set-row"><label>Fullscreen</label><button data-nav data-act="full">Toggle</button></div>
        <div class="menu-list"><button data-nav data-act="back">Back</button></div></div>`,
      onBack: () => UI.close(s),
      onInput: el => {
        if (el.dataset.hour !== undefined) { el.nextElementSibling.textContent = fmtTime(+el.value * 60); return; }
        Settings[el.dataset.set] = +el.value; el.nextElementSibling.textContent = el.value; Sound.applyVolumes(); saveSettings();
      },
      actions: {
        cycle: (el, d) => {
          const k = el.dataset.key, list = opts[k];
          const i = (list.indexOf(Settings[k]) + (d === -1 ? -1 : 1) + list.length) % list.length;
          Settings[k] = list[i]; el.textContent = `‹ ${lbl(k, list[i])} ›`;
          saveSettings(); applySettings();
          if (k === 'rumble' && list[i]) Input.rumble(0.6, 150);
        },
        full: () => toggleFullscreen(),
        settime: () => {
          if (!Settings.god) { Sound.play('error'); UI.toastOnce('Turn on God mode first.'); return; }
          setHour(+s.el.querySelector('[data-hour]').value);
          UI.toast(`The time is now ${fmtTime(S.time)}.`);
        },
        back: () => UI.close(s),
      },
    });
  },

  // ---------- Controls ----------
  openControls() {
    const tabs = {
      kb: ['Keyboard & Mouse', [['Move', 'W A S D / Arrow keys'], ['Sprint', 'Hold Shift'], ['Attack', 'F, or select a weapon and Use. Press again quickly for a 3-hit combo: slash, backslash, finisher. Keep holding to charge a heavy blow; let go when it flashes'], ['Block', 'Hold the right mouse button or Q (needs a shield; turn while blocking)'], ['Dive roll', 'Space or R'], ['Face a direction', 'Point the mouse: your hero always faces the cursor'], ['Use tool, weapon or item', 'Left-click or J (hold to repeat tools; with a weapon, hold to charge)'], ['Talk, harvest, open, ship', 'E, Enter or K'], ['Hero sheet', 'C'], ['Drop a bomb (Moonfall Depths)', 'B'], ['Cast a spell (with the spellbook)', 'Select the spellbook on the hotbar, then left-click where you want it (hold to keep casting). V also casts'], ['Switch spells', 'T (Shift+T: back)'], ['God mode on/off (playtesting)', 'G'], ['Zoom the camera in / out', 'Z / X, or Ctrl + mouse wheel'], ['Pick hotbar slot', '1–9, 0, −, = or mouse wheel'], ['Previous / next slot', '[ and ]'], ['Inventory', 'I or Tab'], ['Map', 'M'], ['Pause', 'Esc or P'], ['In menus', 'Arrows to move, Enter to choose, Esc to go back']]],
      pad: ['Xbox Controller', [['Move', 'Left stick or D-pad'], ['Sprint', 'Click the left stick (toggles on until you stop)'], ['Attack', 'RT. Press again quickly for a 3-hit combo. Keep holding to charge a heavy blow; let go when it flashes'], ['Block', 'Hold LT (needs a shield; you can still turn)'], ['Dive roll', 'B'], ['Aim and attack', 'Right stick (hold to keep attacking)'], ['Drop a bomb (Moonfall Depths)', 'Click the right stick'], ['Cast a spell (with the spellbook)', 'Select the spellbook and press X; aim with the right stick (push further to cast further). D-pad up also casts'], ['Switch spells', 'D-pad left / right'], ['Use tool, weapon or item', 'X (hold to repeat)'], ['Talk, harvest, open, ship', 'A'], ['Previous / next slot', 'LB / RB'], ['Inventory', 'Y'], ['Map', 'View button (⧉)'], ['Pause', 'Menu button (☰)'], ['In menus', 'D-pad / stick to move, A to choose, B to go back, LB / RB to switch tabs', ['Zoom in / out', 'Settings → Camera zoom']]]],
      touch: ['Touch', [['Move', 'Drag anywhere on the left side of the screen'], ['Sprint', 'Push the stick all the way to the edge'], ['Attack / Block / Roll', 'Sword, shield and roll buttons (hold Block)'], ['Bomb', 'Bomb button (in Moonfall Depths)'], ['Zoom in / out', 'The ＋ and － buttons at the top'], ['Use tool or item', 'Big button with your item (hold to repeat)'], ['Talk, harvest, open, ship', 'Act button (it shows what it will do)'], ['Pick item', 'Tap a hotbar slot'], ['Move items in the bag', 'Drag them, or tap one and then where it goes'], ['Inventory / Map', 'Bag and Map buttons'], ['Pause', '❚❚ button at the top right']]],
    };
    let cur = Input.mode === 'pad' ? 'pad' : Input.mode === 'touch' ? 'touch' : 'kb';
    const keys = Object.keys(tabs);
    let s = null;
    s = this.open({
      kind: 'controls',
      html: `<div class="panel big controls"><h2>Controls</h2><div class="tabs">${keys.map(k => `<button data-nav data-act="tab" data-tab="${k}">${tabs[k][0]}</button>`).join('')}</div><div class="tabbody"></div><div class="menu-list"><button data-nav data-act="back">Back</button></div></div>`,
      onBack: () => UI.close(s),
      onTab: d => { cur = keys[(keys.indexOf(cur) + d + keys.length) % keys.length]; render(); },
      actions: { tab: el => { cur = el.dataset.tab; render(); }, back: () => UI.close(s) },
      init: x => { s = x; render(); },
    });
    function render() {
      s.el.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === cur));
      s.el.querySelector('.tabbody').innerHTML = `<table class="ctl">${tabs[cur][1].map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>`;
    }
  },

  // ---------- After falling in Moonfall Depths: how the trip went ----------
  openRunSummary(sum, after) {
    const t = `${Math.floor(sum.secs / 60)}:${String(sum.secs % 60).padStart(2, '0')}`;
    const rows = [
      ['Floor reached', `${sum.floor} (started on ${sum.startFloor})`], ['Deepest floor this trip', sum.deepest], ['Rooms cleared', sum.rooms], ['Monsters defeated', sum.kills],
      ['Bosses defeated', sum.bosses], ['Gold found', `${sum.gold.toLocaleString()}g`], ['Items picked up', sum.items], ['Unique items found', sum.uniques],
      ['Levels gained', sum.levels], ['Power level', `${sum.power} / 100`], ['Time in the Depths', t],
    ];
    const s = this.open({
      kind: 'runsummary',
      html: `<div class="panel runsum"><h2>Run over</h2><p class="muted">Knocked out by ${esc(sum.cause)} on floor ${sum.floor}.</p>
        <table class="ctl">${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>
        <h3 class="sth">Perks (${sum.boons.length})</h3><div class="rsboons">${sum.boons.length ? sum.boons.map(b => `<span title="${esc(BOONS[b].name)}: ${esc(BOONS[b].desc)}"><img class="px" src="${ICON_URL['boon_' + b]}" alt="">${esc(BOONS[b].name)}</span>`).join('') : '<span class="muted">None this time.</span>'}</div>
        <div class="menu-list"><button data-nav data-act="ok">Continue</button></div></div>`,
      onBack: () => done(),
      actions: { ok: () => done() },
    });
    function done() { UI.close(s); if (after) after(); }
    Sound.play('sleep');
  },

  // ---------- Map ----------
  openMap() {
    const s = this.open({
      kind: 'map',
      html: `<div class="panel big mapp"><h2>${inDungeon() ? `Moonfall Depths · Floor ${DUN.floor}` : 'Map'}</h2><canvas class="mapc"></canvas><div class="menu-list"><button data-nav data-act="back">Close</button></div></div>`,
      onBack: () => UI.close(s),
      actions: { back: () => UI.close(s) },
    });
    drawMapCanvas(s.el.querySelector('canvas'), () => UI.close(s));
  },

  // ---------- Day summary ----------
  openSummary(info, cb) {
    const rows = Object.entries(info.sold).map(([id, n]) => `<tr><td><img class="px ico" src="${ICON_URL[id]}" alt=""> ${esc(ITEMS[id].name)} ×${n}</td><td>${(ITEMS[id].sell * n).toLocaleString()}g</td></tr>`).join('');
    const s = this.open({
      kind: 'summary',
      html: `<div class="panel summary">
        <h2>${info.slept ? 'Good morning!' : 'The sun rises'}</h2>
        <p class="sub">${SEASONS[S.season]} ${S.day}, Year ${S.year}${info.newSeason ? ` · ${SEASONS[S.season]} has arrived!` : ''}</p>
        <p class="sub">Dawn breaks at ${fmtTime(DAWN[S.season])}.${info.slept ? '' : ' You stayed up all night, so you only have half your energy.'}</p>
        ${rows ? `<table class="sold">${rows}<tr class="tot"><td>Total earned</td><td>${info.total.toLocaleString()}g</td></tr></table>` : '<p>Nothing was shipped yesterday.</p>'}
        ${info.withered ? `<p class="warn">${info.withered} crop${info.withered > 1 ? 's' : ''} withered with the change of season.</p>` : ''}
        <p>Today's weather: ${S.weather === 'rain' ? (S.season === 3 ? 'snow ❄ (your crops are watered)' : 'rain ☂ (your crops are watered)') : 'sunny ☀'}</p>
        <div class="menu-list"><button data-nav data-act="go">Start the day</button></div></div>`,
      actions: { go: () => { UI.close(s); cb && cb(); } },
    });
  },

  // ---------- Farewell ----------
  openFarewell() {
    this.open({
      kind: 'farewell',
      html: `<div class="panel"><h2>Thanks for playing!</h2><p>Your progress is saved. You can close this tab or window now.</p><div class="menu-list"><button data-nav data-act="title">Back to Title</button></div></div>`,
      actions: { title: () => { UI.closeAll(); UI.openTitle(); } },
    });
  },

  // ---------- Inventory: Bag / Hero / Crafting / Friends / Journal / Map / Settings ----------
  // The Bag tab puts the bag grid on top (hotbar = first row) and the hero below, with
  // equipment slots on either side of a portrait. Choose an item, then where it goes:
  // another bag slot, an equipment slot, or the trash can.
  openInventory(tab) {
    const tabs = ['items', 'hero', 'craft', ...(S.book ? ['spells'] : []), 'depths', 'friends', 'journal', 'map', 'options'];
    const names = { items: 'Bag', hero: 'Hero', craft: 'Crafting', spells: 'Spells', depths: 'Depths', friends: 'Friends', journal: 'Journal', map: 'Map', options: 'Settings' };
    const icon = { items: ICON_URL.bag, hero: PORTRAIT_URL.player, craft: ICON_URL.hammer, spells: ICON_URL.spellbook, depths: ICON_URL.mystery, friends: ICON_URL.heart, journal: ICON_URL.scroll, map: ICON_URL.mapicon, options: ICON_URL.cog };
    const GHOST = { shield: 'buckler', head: 'leathercap', body: 'tunic', feet: 'boots', trinket: 'amulet' };
    const cycle = tabs.filter(t => t !== 'options');
    let cur = tab || 'items', held = null, s = null, quiet = false;
    s = this.open({
      kind: 'inventory',
      html: `<div class="panel big inv inv2"><div class="itabs">${tabs.map(t => `<button class="itab" data-nav data-act="tab" data-tab="${t}" aria-label="${names[t]}" title="${names[t]}"><img class="px" src="${icon[t]}" alt=""></button>`).join('')}<span class="tabname"></span><button class="itab x" data-nav data-act="close" aria-label="Close">✕</button></div><div class="tabbody"></div><div class="itip hidden"></div></div>`,
      onBack: () => { if (held) { held = null; render(); } else UI.close(s); },
      onTab: d => { cur = cycle[(cycle.indexOf(cur) + d + cycle.length) % cycle.length]; held = null; render(); },
      onFocus: el => tip(el),
      onClose: () => { UI.refreshHotbar(); endDrag(); removeEventListener('pointermove', dragMove); removeEventListener('pointerup', dragUp); removeEventListener('pointercancel', endDrag); },
      actions: {
        tab: el => {
          if (el.dataset.tab === 'options') { UI.openSettings(); return; }
          cur = el.dataset.tab; held = null; render(null, `[data-tab="${cur}"]`);
        },
        close: () => UI.close(s),
        slot: el => {
          const i = +el.dataset.slot, it = S.inv[i];
          if (!held) { if (it) held = { inv: i }; }
          else if (held.inv != null) {
            if (held.inv !== i) { const t = S.inv[i]; S.inv[i] = S.inv[held.inv]; S.inv[held.inv] = t; invChanged(); }
            held = null;
          } else {
            const sl = held.eq, id = S.equip[sl];
            if (!it) { S.inv[i] = { id, n: 1 }; S.equip[sl] = null; recalcStats(); Sound.play('equip'); invChanged(); held = null; }
            else if (isGear(it.id) && GEAR[it.id].slot === sl) { held = null; equipFrom(i); }
            else { Sound.play('error'); UI.toastOnce('Put it in an empty slot, or swap it with matching gear.'); }
          }
          render(null, `[data-slot="${i}"]`);
        },
        eq: el => {
          const sl = el.dataset.eq;
          if (!held) {
            if (S.equip[sl]) held = { eq: sl };
            else UI.toastOnce(`Empty ${SLOT_NAMES[sl].toLowerCase()} slot. Choose ${SLOT_NAMES[sl].toLowerCase()} gear in your bag, then this slot.`);
          } else if (held.eq) held = held.eq === sl ? null : S.equip[sl] ? { eq: sl } : null;
          else {
            const it = S.inv[held.inv];
            if (it && isGear(it.id) && GEAR[it.id].slot === sl) { equipFrom(held.inv); held = null; }
            else { Sound.play('error'); UI.toastOnce(`${it ? ITEMS[it.id].name : 'That'} doesn't go in the ${SLOT_NAMES[sl].toLowerCase()} slot.`); }
          }
          render(null, `[data-eq="${sl}"]`);
        },
        trash: () => {
          if (held && held.eq) { UI.toastOnce('Take it off first: move it into your bag.'); return; }
          const i = held ? held.inv : -1, it = S.inv[i];
          if (!it) { UI.toastOnce('Choose an item first, then the trash can.'); return; }
          if (isTool(it.id)) { Sound.play('error'); UI.toast("You can't throw away your tools."); return; }
          if (isKeyItem(it.id)) { Sound.play('error'); UI.toast('You should hold on to that. It matters.'); return; }
          UI.confirm(`Throw away ${ITEMS[it.id].name}${it.n > 1 ? ` ×${it.n}` : ''}?`, [{ label: 'Throw away', cls: 'danger', run: () => { S.inv[i] = null; held = null; invChanged(); render(null, '[data-act="trash"]'); } }, { label: 'Cancel', cancel: true }]);
        },
        sort: () => { organizeBag(); held = null; Sound.play('equip'); render(null, '[data-act="sort"]'); },
        craft: el => { craft(RECIPES[+el.dataset.i]); render(null, `[data-act="craft"][data-i="${el.dataset.i}"]`); },
        spell: el => { const d = { ...el.dataset }; spellAction(d); render(null, d.op === 'cycle' ? `[data-op="cycle"][data-slot="${d.slot}"][data-part="${d.part}"][data-j="${d.j}"]` : `[data-op="${d.op}"]`); },
        perk: el => { // a perk slot: choose one of its perks
          const a = el.dataset.attr, k = +el.dataset.slot, sl = PROG.perkSlots[k], cur = S.perks[perkKey(a, k)], ch = perkChoices(a, k), back = `[data-act="perk"][data-attr="${a}"][data-slot="${k}"]`;
          if (cur) { UI.toast(`${PERKS[cur].name}: ${PERKS[cur].desc}`); return; }
          if (S.attr[a].lvl < sl.at) { UI.toastOnce(`This slot opens at ${ATTRS[a].name} ${sl.at}.`); return; }
          if (!ch.length) { UI.toastOnce('The perks for this slot are still being designed.'); return; }
          const can = perkPts() >= sl.cost;
          UI.confirm(can ? `Choose a ${ATTRS[a].name} perk (${sl.cost} perk points). You can't change it later.` : `These perks cost ${sl.cost} perk points; you have ${perkPts()}.`,
            [...ch.map(id => ({ label: `${PERKS[id].name}: ${PERKS[id].desc}`, cls: can ? '' : 'off', run: () => { if (can && choosePerk(a, k, id)) render(null, back); } })), { label: 'Not now', cancel: true }]);
        },
      },
      init: x => {
        s = x; render(cur === 'items' ? `[data-slot="${S.sel}"]` : null);
        s.el.addEventListener('pointerdown', dragStart);
        s.el.addEventListener('dragstart', e => e.preventDefault()); // stop the browser's own image dragging
        addEventListener('pointermove', dragMove); addEventListener('pointerup', dragUp); addEventListener('pointercancel', endDrag);
        // A drag that ends shouldn't also count as a click
        s.el.addEventListener('click', e => { if (clock - dropT < 0.05 || performance.now() - dropMs < 120) { e.stopPropagation(); e.preventDefault(); } }, true);
      },
    });

    // ---- Drag and drop (mouse or touch): drag an item onto a slot, a gear slot or the trash can ----
    let drag = null, dropMs = 0, dropT = -1;
    const srcOf = el => (el.dataset.slot !== undefined ? { inv: +el.dataset.slot } : { eq: el.dataset.eq });
    const idOf = src => (src.inv != null ? S.inv[src.inv] && S.inv[src.inv].id : S.equip[src.eq]);
    function dragStart(e) {
      if (cur !== 'items' || e.button > 0) return;
      const el = e.target.closest('.islot[data-nav], .eqs');
      if (!el) return;
      const src = srcOf(el), id = idOf(src);
      if (!id) return;
      drag = { src, id, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, over: null };
    }
    function dragMove(e) {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
      if (!drag.moved) {
        drag.moved = true;
        const g = drag.ghost = document.createElement('img');
        g.src = ICON_URL[drag.id]; g.className = 'px dragghost'; document.body.appendChild(g);
        s.el.querySelector('.itip').classList.add('hidden');
        const from = drag.src.inv != null ? s.el.querySelector(`[data-slot="${drag.src.inv}"]`) : s.el.querySelector(`[data-eq="${drag.src.eq}"]`);
        if (from) from.classList.add('dragfrom');
      }
      drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
      const over = document.elementFromPoint(e.clientX, e.clientY);
      const t = over && over.closest('.islot[data-nav], .eqs, .trashbtn');
      if (drag.over !== t) { if (drag.over) drag.over.classList.remove('dropover'); drag.over = t; if (t) t.classList.add('dropover'); }
    }
    function dragUp(e) {
      if (!drag) return;
      // Quick flicks can skip the move events, so also judge by where the button was released
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) { drag = null; return; } // a plain tap/click
      const at = document.elementFromPoint(e.clientX, e.clientY);
      const t = (at && at.closest('.islot[data-nav], .eqs, .trashbtn')) || drag.over, src = drag.src;
      endDrag();
      dropMs = performance.now(); dropT = clock;
      if (!t) return;
      held = src; // reuse the choose-then-place logic
      if (t.classList.contains('trashbtn')) s.actions.trash();
      else if (t.dataset.slot !== undefined) s.actions.slot(t);
      else s.actions.eq(t);
      if (held) { held = null; render(); }
    }
    function endDrag() {
      if (!drag) return;
      if (drag.ghost) drag.ghost.remove();
      if (drag.over) drag.over.classList.remove('dropover');
      s.el.querySelectorAll('.dragfrom').forEach(x => x.classList.remove('dragfrom'));
      drag = null;
    }

    // Tooltip next to the focused slot
    function tip(el) {
      const box = s.el.querySelector('.itip');
      if (quiet || (drag && drag.moved)) { box.classList.add('hidden'); return; }
      let id = null, n = 1, extra = '';
      if (el.dataset.slot !== undefined) { const it = S.inv[+el.dataset.slot]; if (it) { id = it.id; n = it.n; } else if (+el.dataset.slot >= S.invSize) extra = 'Locked. Buy a Big Backpack from Thistle.'; }
      else if (el.dataset.eq) { id = S.equip[el.dataset.eq]; if (!id) extra = `${SLOT_NAMES[el.dataset.eq]} slot: empty`; }
      if (!id && !extra) { box.classList.add('hidden'); return; }
      const d = id && ITEMS[id];
      // Comparing gear: against the item you've chosen (if it goes in the same slot), else what you're using now
      let cmp = '';
      if (d && isGear(id)) {
        const slot = GEAR[id].slot, selId = held ? (held.inv != null ? S.inv[held.inv] && S.inv[held.inv].id : S.equip[held.eq]) : null;
        const fromEl = held && ((held.inv != null && +el.dataset.slot === held.inv) || (held.eq && el.dataset.eq === held.eq));
        let other = null, label = '';
        if (selId && !fromEl && isGear(selId) && GEAR[selId].slot === slot) { other = selId; label = 'Chosen'; }
        else if (el.dataset.slot !== undefined) {
          if (slot === 'weapon') { const w = weaponId(); if (w && !(S.inv[S.sel] && S.inv[S.sel].id === id && +el.dataset.slot === S.sel)) { other = w; label = 'In hand'; } }
          else if (S.equip[slot]) { other = S.equip[slot]; label = 'Equipped'; }
        }
        if (other) cmp = compareHTML(id, other, label);
      }
      box.classList.toggle('wide', !!cmp);
      box.innerHTML = d ? `<b class="${d.unique ? 'uniq' : ''}">${esc(d.name)}${n > 1 ? ` ×${n}` : ''}</b>${d.unique ? '<div class="uniq small">Unique</div>' : ''}<p>${esc(d.desc)}</p>${d.slot === 'weapon' ? `<p class="small">Damage: ${typesHTML(weaponTypes(id))}</p>` : ''}${cmp}${d.sell ? `<p class="muted">Sells for ${d.sell}g each</p>` : ''}` : `<p>${esc(extra)}</p>`;
      box.classList.remove('hidden');
      const pr = s.el.querySelector('.panel').getBoundingClientRect(), r = el.getBoundingClientRect();
      let x = r.right - pr.left + 6, y = r.bottom - pr.top + 4;
      if (x + box.offsetWidth > pr.width - 8) x = r.left - pr.left - box.offsetWidth - 6;
      if (x < 8) x = 8;
      if (y + box.offsetHeight > pr.height - 8) y = r.top - pr.top - box.offsetHeight - 4;
      box.style.left = x + 'px'; box.style.top = Math.max(8, y) + 'px';
    }
    // Focus without popping the tooltip: it only appears once you move to or hover over a slot
    function focus(body, sel) { const f = (sel && body.querySelector(sel)) || body.querySelector('[data-nav]'); quiet = true; if (f) f.focus({ preventScroll: true }); quiet = false; }

    function render(focusSel) {
      s.el.querySelectorAll('.itab[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === cur));
      s.el.querySelector('.tabname').textContent = names[cur];
      s.el.querySelector('.itip').classList.add('hidden');
      const body = s.el.querySelector('.tabbody');
      if (cur === 'items') {
        let grid = '';
        for (let i = 0; i < 36; i++) {
          const it = S.inv[i], locked = i >= S.invSize;
          grid += `<button class="islot${i === S.sel ? ' sel' : ''}${held && held.inv === i ? ' held' : ''}${locked ? ' locked' : ''}${i < 12 ? ' hot' : ''}" ${locked ? '' : 'data-nav data-act="slot"'} data-slot="${i}">${i < 12 ? `<span class="knum">${'1234567890-='[i]}</span>` : ''}${it ? `<img class="px" src="${ICON_URL[it.id]}" alt=""><span class="qty">${it.n > 1 ? it.n : ''}</span>` : locked ? '🔒' : ''}</button>`;
        }
        const eqBtn = sl => { const id = S.equip[sl]; return `<button class="eqs${held && held.eq === sl ? ' held' : ''}" data-nav data-act="eq" data-eq="${sl}" aria-label="${SLOT_NAMES[sl]}"><img class="px${id ? '' : ' ghost'}" src="${ICON_URL[id || GHOST[sl]]}" alt=""></button>`; };
        body.innerHTML = `<div class="bag">
          <div class="bag-top"><div class="invgrid">${grid}</div>
            <div class="bag-side"><button class="sidebtn" data-nav data-act="sort" aria-label="Organize" title="Organize"><img class="px" src="${ICON_URL.sortico}" alt=""></button><button class="sidebtn trashbtn" data-nav data-act="trash" aria-label="Trash" title="Trash"><img class="px" src="${ICON_URL.trashico}" alt=""></button></div></div>
          <div class="bag-bottom">
            <div class="eqcol">${['shield', 'trinket'].map(eqBtn).join('')}</div>
            <div class="pvbox"><div class="pvwin"><canvas class="hero-pv2 px" width="16" height="28"></canvas></div><div class="plvl">Level ${playerLevel()} Farmer</div></div>
            <div class="eqcol">${['head', 'body', 'feet'].map(eqBtn).join('')}</div>
            <div class="farminfo">
              <div class="fname">Fernhollow Farm</div>
              <div>Current funds: <b class="gold">${S.gold.toLocaleString()}g</b></div>
              <div>Total earnings: <b class="gold">${(S.stats.earned || 0).toLocaleString()}g</b></div>
              <div class="xprow"><span class="muted small">On to level ${playerLevel() + 1}${perkPts() > 0 ? ` · ${perkPts()} perk point${perkPts() > 1 ? 's' : ''} to spend` : ''}</span><div class="qbar"><i style="width:${Math.round(levelProgress() * 100)}%"></i></div></div>
              <div class="muted small hintline">${held ? 'Now choose where it goes: a slot, a gear slot, or the trash.' : 'Choose an item, then where it goes. Top row is your hotbar.'}</div>
            </div>
          </div></div>`;
        body.querySelector('.hero-pv2').getContext('2d').drawImage(heroFrames()[0][0], 0, 0);
        focus(body, focusSel);
      } else if (cur === 'hero') {
        const statRows = [['Attack', ST.atk], ['Defense', ST.def], ['Max HP', S.maxHp], ['Max Stamina', S.maxSta], ['Max Energy', S.maxEnergy], ...(S.book ? [['Max Mana', S.maxMana]] : []), ['Speed', Math.round(ST.speed * 100) + '%'], ['Crit chance', Math.round(ST.crit * 100) + '%'], ['Crit damage', Math.round(ST.critMul * 100) + '%'], ['Block', S.equip.shield ? Math.round(ST.block * 100) + '%' : '—'], ['Stability', ST.stab], ...(Settings.god || Settings.onehit ? [['Power level (hidden)', `${powerLevel()} / 100`], ['Luck (hidden)', `${(S.luck || 0).toFixed(1)} / ${PROG.luck.cap}`]] : [])];
        const pts = perkPts(), pl = playerLevel();
        const attrCard = a => {
          const A = S.attr[a], D = ATTRS[a], max = A.lvl >= PROG.cap, need = xpToNext(A.lvl);
          const passives = Object.keys(D.per).filter(k => passiveShown(k, pas(k))).map(k => PASSIVES[k](pas(k))).join(' · ') || `Nothing yet. It grows with: ${D.does.toLowerCase()}.`;
          const slots = PROG.perkSlots.map((sl, k) => {
            const cur = S.perks[perkKey(a, k)], open = A.lvl >= sl.at, n = perkChoices(a, k).length;
            const txt = cur ? esc(PERKS[cur].name) : !open ? `🔒 ${sl.at}` : n ? `Choose · ${sl.cost} pts` : 'Coming soon';
            return `<button data-nav data-act="perk" data-attr="${a}" data-slot="${k}" class="pslot${cur ? ' got' : open && n && pts >= sl.cost ? ' ready' : open ? ' open' : ''}" title="Level ${sl.at} · ${sl.cost} perk points">${txt}</button>`;
          }).join('');
          return `<div class="attr2" style="--ac:${D.c}">
            <div class="ahead"><b>${D.name}</b> <span class="av">${A.lvl}</span><span class="muted small grow">${esc(D.does)}</span><span class="muted small">${max ? 'Mastered' : `${Math.floor(A.xp)} / ${need} XP`}</span></div>
            <div class="qbar abar"><i style="width:${max ? 100 : Math.min(100, A.xp / need * 100)}%"></i></div>
            <div class="muted small">${esc(passives)}</div>
            <div class="pslots">${slots}</div></div>`;
        };
        body.innerHTML = `<div class="hero">
          <div class="hero-left">
            <canvas class="hero-pv px" width="16" height="28"></canvas>
            <table class="ctl stats">${statRows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>
            <p class="muted small">Change your gear in the Bag tab.</p>
          </div>
          <div class="hero-right">
            <div class="lvbox"><b>Level ${pl}</b><span class="muted small">${pl < PROG.maxLevel ? `${PROG.levelsPerPoint - (levelSum() % PROG.levelsPerPoint)} attribute level${PROG.levelsPerPoint - (levelSum() % PROG.levelsPerPoint) > 1 ? 's' : ''} to level ${pl + 1}` : 'Highest level'}</span></div>
            <div class="qbar"><i style="width:${Math.round(levelProgress() * 100)}%"></i></div>
            <div class="pts">${pts > 0 ? `<b>${pts}</b> perk point${pts > 1 ? 's' : ''} to spend` : '<span class="muted">You get better at what you do. Every 10 attribute levels: +1 level and +1 perk point.</span>'}${S.overPts ? ` <span class="muted small">(${S.overPts} from mastery)</span>` : ''}</div>
            ${ATTR_LIST.map(attrCard).join('')}
          </div></div>`;
        body.querySelector('.hero-pv').getContext('2d').drawImage(heroFrames()[0][0], 0, 0);
        focus(body, focusSel);
      } else if (cur === 'craft') {
        const st = nearbyStation();
        const where = World.dungeon ? "You can only craft by hand down here." : st ? `You're at a <b>${STATIONS[st]}</b>: you can craft everything up to tier ${st}.` : 'No crafting station nearby: you can craft by hand. Make a Workbench, place it on your farm and stand next to it.';
        let html = `<p class="muted">${where}</p>`;
        for (let t = 0; t < STATIONS.length; t++) {
          const list = RECIPES.map((r, i) => [r, i]).filter(([r]) => (r.st || 0) === t);
          html += `<h3 class="sth">${t ? `Tier ${t}: ${STATIONS[t]}` : 'By hand'}${t > st ? ' <span class="muted small">(not nearby)</span>' : ''}</h3><div class="rows">${list.map(([r, i]) => {
            const rn = craftNeed(r), ok = Object.entries(rn).every(([id, n]) => countItem(id) >= n), here = t <= st, known = !r.bp || (S.bp && S.bp[r.bp]);
            const need = Object.entries(rn).map(([id, n]) => `<span class="${countItem(id) >= n ? '' : 'lack'}"><img class="px ico" src="${ICON_URL[id]}" alt="">${n} ${esc(ITEMS[id].name)} (${countItem(id)})</span>`).join(' ');
            const d = ITEMS[r.id], stats = isGear(r.id) ? `<div class="muted small">${esc(gearStatsText(r.id))}</div>` : '';
            if (!known) return `<div class="row"><img class="px ico2 lockedbp" src="${ICON_URL[r.id]}" alt=""><div class="grow"><b>${esc(d.name)}</b> <span class="muted small">(needs the ${esc(BLUEPRINTS[r.bp].name)})</span><div class="muted small">Buy it from ${esc(BLUEPRINTS[r.bp].from)}.</div></div><button data-nav class="off" data-why="You need the ${esc(BLUEPRINTS[r.bp].name)} first.">Craft</button></div>`;
            return `<div class="row"><img class="px ico2" src="${ICON_URL[r.id]}" alt=""><div class="grow"><b>${esc(d.name)}${r.qty > 1 ? ` ×${r.qty}` : ''}</b>${stats}<div class="need">${need}</div></div><button data-nav data-act="craft" data-i="${i}" class="${ok && here ? '' : 'off'}" data-why="${here ? "You don't have enough materials." : `Stand near a ${STATIONS[t]} (or better) to craft this.`}">Craft</button></div>`;
          }).join('')}</div>`;
        }
        body.innerHTML = html;
        focus(body, focusSel);
      } else if (cur === 'spells') {
        body.innerHTML = spellsTabHTML();
        focus(body, focusSel);
      } else if (cur === 'depths') {
        const seen = S.boonsSeen || [], shards = S.shards || [], beaten = S.guardians || [];
        const ub = Object.entries(UBOSSES);
        body.innerHTML = `<div class="depths">
          <table class="ctl"><tr><th>Deepest floor reached</th><td>${S.dungeonMax || 0} / ${MAX_FLOOR}</td></tr><tr><th>Guardians defeated</th><td>${beaten.length} / ${ub.length}</td></tr><tr><th>Perks discovered</th><td>${seen.length} / ${Object.keys(BOONS).length}</td></tr></table>
          ${inDungeon() ? `<h3 class="sth">Perks on this trip</h3><div class="rows">${RUN.boons.length ? RUN.boons.map(b => `<div class="row" tabindex="-1" data-nav><img class="px ico2" src="${ICON_URL['boon_' + b]}" alt=""><div class="grow"><b>${esc(BOONS[b].name)}</b><div class="muted small">${esc(BOONS[b].desc)}</div></div></div>`).join('') : '<p class="muted">None yet. Perk rooms hold three mystery perks: take one.</p>'}</div>` : ''}
          <h3 class="sth">Monster notes</h3><p class="muted small">Weapons deal Slashing, Piercing or Blunt damage, and some add Fire, Frost, Arcane or Poison. Monsters take more from some types and less from others. What you discover in a fight is noted here.</p>
          <div class="rows">${Object.values(S.dnotes || {}).length ? Object.values(S.dnotes).map(n => { const ts = Object.entries(n.t), weak = ts.filter(([, m]) => m >= 1.2).map(([k]) => k), res = ts.filter(([, m]) => m <= 0.8).map(([k]) => k), norm = ts.filter(([, m]) => m > 0.8 && m < 1.2).map(([k]) => k);
            const list = ks => ks.map(k => `<span style="color:${DTYPES[k].c}">${DTYPES[k].name}</span>`).join(', ');
            return `<div class="row" tabindex="-1" data-nav><div class="grow"><b>${esc(n.name)}</b><div class="small">${weak.length ? `Weak to ${list(weak)}. ` : ''}${res.length ? `Resists ${list(res)}. ` : ''}${norm.length ? `<span class="muted">Normal: ${list(norm)}.</span>` : ''}</div></div></div>`; }).join('') : '<p class="muted">Nothing yet. Hit some monsters and see what works.</p>'}</div>
          <h3 class="sth">Moonshards</h3><div class="shards">${ub.map(([f, u]) => { const got = shards.includes(u.shard); return `<div class="shard${got ? '' : ' none'}" tabindex="-1" data-nav title="${got ? esc(ITEMS[u.shard].name) : `Guardian of floor ${f}`}"><img class="px" src="${ICON_URL[u.shard]}" alt=""><span>${got ? esc(ITEMS[u.shard].name) : `Floor ${f}`}</span></div>`; }).join('')}</div>
          <p class="muted small">A great guardian waits on every 10th floor. Each one guards a Moonshard.</p>
          <h3 class="sth">Perks</h3><p class="muted small">Perks are a mystery until you take one. Once you've found a perk, it's listed here.</p>
          <div class="rows">${Object.entries(BOONS).map(([k, b]) => seen.includes(k)
            ? `<div class="row" tabindex="-1" data-nav><img class="px ico2" src="${ICON_URL['boon_' + k]}" alt=""><div class="grow"><b>${esc(b.name)}</b>${RUN.boons.includes(k) ? ' <span class="tagon">active</span>' : ''}<div class="muted small">${esc(b.desc)}</div></div></div>`
            : `<div class="row unk" tabindex="-1" data-nav><img class="px ico2" src="${ICON_URL.mystery}" alt=""><div class="grow"><b>???</b><div class="muted small">Not discovered yet.</div></div></div>`).join('')}</div>
        </div>`;
        focus(s.el, '[data-tab="depths"]');
      } else if (cur === 'friends') {
        body.innerHTML = `<div class="rows">${Object.entries(NPCS).map(([id, n]) => {
          const f = S.friends[id], hts = heartsOf(f.pts);
          const likes = hts >= 2 ? `<div class="muted small">Loves: ${n.loves.map(x => ITEMS[x].name).join(', ')}</div>` : '<div class="muted small">Become better friends to learn their favorite gifts.</div>';
          return `<div class="row" tabindex="-1" data-nav><img class="px portrait-s" src="${PORTRAIT_URL[id]}" alt=""><div class="grow"><b>${esc(n.name)}</b> <span class="hearts">${'♥'.repeat(hts)}${'♡'.repeat(5 - hts)}</span>${likes}</div><div class="today">${n.away ? `<span class="muted">Away: ${esc(n.away)}</span>` : f.met ? `${f.talked ? '✓' : '·'} Talked<br>${f.gifted ? '✓' : '·'} Gift` : '<span class="muted">Not met yet</span>'}</div></div>`;
        }).join('')}</div>
        <h3 class="sth">Animals</h3><p class="muted small">Two stray cats and two stray dogs live around the valley. Pet one once a day; after ${PET_HEARTS} days it trusts you enough to adopt.</p>
        <div class="rows">${(S.pets || []).map(p => `<div class="row" tabindex="-1" data-nav><img class="px ico2" src="${petIconURL(p)}" alt=""><div class="grow"><b>${esc(p.name)}</b> <span class="muted small">the ${p.kind}</span> <span class="hearts">${'♥'.repeat(Math.min(PET_HEARTS, p.f))}${'♡'.repeat(Math.max(0, PET_HEARTS - p.f))}</span><div class="muted small">${p.adopted ? 'Lives on your farm.' : p.f >= PET_HEARTS ? 'Ready to adopt! Find them and choose Adopt.' : p.seen ? `A stray, often seen ${esc(PET_HOMES[p.id].where)}.` : 'Not met yet.'}</div></div><div class="today">${p.petDay === dayKey() ? '✓ Petted' : '· Pet'}</div></div>`).join('')}
        ${(S.chickens || []).map(c => `<div class="row" tabindex="-1" data-nav><img class="px ico2" src="${ICON_URL.chickenico}" alt=""><div class="grow"><b>${esc(c.name)}</b> <span class="muted small">your hen</span><div class="muted small">Roosts in a nest by your coop and lays an egg each morning.</div></div></div>`).join('')}</div>`;
        focus(body, focusSel);
      } else if (cur === 'map') {
        body.innerHTML = `<canvas class="mapc"></canvas>`;
        drawMapCanvas(body.querySelector('canvas'), () => UI.closeAll());
        focus(s.el, '[data-tab="map"]');
      } else {
        const q = QUESTS[S.quest];
        body.innerHTML = `<div class="journal">
          ${q ? `<div class="quest"><div class="muted small">Current task from Elder Oswin</div><b>${esc(q.title)}</b><p>${esc(q.desc)}</p><div class="qbar"><i style="width:${Math.min(100, q.prog(S) / q.goal * 100)}%"></i></div><div class="muted small">${Math.min(q.goal, q.prog(S)).toLocaleString()} / ${q.goal.toLocaleString()} · Reward: ${rewardText(q.reward)}</div></div>` : '<div class="quest"><b>All tasks complete!</b><p>Fernhollow is thriving thanks to you.</p></div>'}
          <div class="done">${QUESTS.slice(0, S.quest).map(x => `<div>✓ ${esc(x.title)}</div>`).join('')}</div>
          ${Object.entries(S.rq || {}).length ? `<h3 class="sth">Favors in the Aether Vale</h3>${Object.entries(S.rq).map(([id, st]) => { const q = RQUESTS[id]; return st === 'done' ? `<div class="done"><div>✓ ${esc(q.title)} (${esc(q.giver)})</div></div>` : `<div class="quest"><b>${esc(q.title)}</b><p>For ${esc(q.giver)}: ${q.need ? `bring ${esc(giveText(q))}` : 'see it done'}.</p><div class="muted small">${esc(needText(q, id))}</div></div>`; }).join('')}` : ''}
          <table class="ctl"><tr><th>Crops harvested</th><td>${S.stats.harvest}</td></tr><tr><th>Earned from the crate</th><td>${S.stats.shipped.toLocaleString()}g</td></tr><tr><th>Total earnings</th><td>${(S.stats.earned || 0).toLocaleString()}g</td></tr><tr><th>Days on the farm</th><td>${dayKey()}</td></tr></table>
          </div>`;
        focus(s.el, '[data-tab="journal"]');
      }
    }
  },

  // ---------- The heart sign: read it, or change its message ----------
  openLoveSign() {
    const pic = spriteURL(SPR.lovesign);
    const s = this.open({
      kind: 'lovesign',
      html: `<div class="panel lovesign"><img class="px signpic" src="${pic}" alt=""><p class="signtext">${esc(loveText())}</p>
        <div class="menu-list two"><button data-nav data-act="close">Close</button><button data-nav data-act="edit">Edit message</button></div></div>`,
      onBack: () => UI.close(s),
      actions: { close: () => UI.close(s), edit: () => { UI.close(s); UI.openSignEditor(); } },
    });
  },
  openSignEditor() {
    const MAX = 80;
    let shift = false, s = null;
    const rows = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM', ".,!?'♥-"];
    const keys = () => rows.map(r => `<div class="krow">${[...r].map(ch => { const k = /[A-Z]/.test(ch) && !shift ? ch.toLowerCase() : ch; return `<button class="key" data-nav data-act="key" data-k="${esc(k)}">${esc(k)}</button>`; }).join('')}</div>`).join('')
      + `<div class="krow"><button class="key wide" data-nav data-act="shift">${shift ? 'abc' : 'ABC'}</button><button class="key space" data-nav data-act="key" data-k=" ">Space</button><button class="key wide" data-nav data-act="bksp">⌫</button></div>`;
    s = this.open({
      kind: 'signedit',
      html: `<div class="panel signedit"><h2>Edit the sign</h2>
        <input type="text" id="sign-input" maxlength="${MAX}" data-nav autocomplete="off" spellcheck="false" value="${esc(loveText())}">
        <p class="muted small count"></p>
        <div class="osk ${Input.mode === 'pad' ? '' : 'hidden'}">${keys()}</div>
        <div class="menu-list two"><button data-nav data-act="cancel">Cancel</button><button data-nav data-act="save">Save</button></div></div>`,
      onBack: () => UI.close(s),
      onSubmit: () => save(),
      onInput: () => count(),
      actions: {
        cancel: () => UI.close(s),
        save: () => save(),
        key: el => { const inp = s.el.querySelector('#sign-input'); if (inp.value.length < MAX) inp.value += el.dataset.k; if (shift) { shift = false; redraw(el.dataset.k); } count(); },
        bksp: () => { const inp = s.el.querySelector('#sign-input'); inp.value = inp.value.slice(0, -1); count(); },
        shift: () => { shift = !shift; redraw(null, true); },
      },
      init: x => {
        s = x; count();
        const target = Input.mode === 'pad' ? s.el.querySelector('.key') : s.el.querySelector('#sign-input');
        target.focus({ preventScroll: true });
        if (target.tagName === 'INPUT') target.setSelectionRange(target.value.length, target.value.length);
      },
    });
    function count() { const n = s.el.querySelector('#sign-input').value.length; s.el.querySelector('.count').textContent = `${n} / ${MAX}`; }
    function redraw(k, keepShift) {
      const osk = s.el.querySelector('.osk'); osk.innerHTML = keys();
      const f = keepShift ? osk.querySelector('[data-act="shift"]') : osk.querySelector(`[data-k="${CSS.escape(k || 'a')}"]`) || osk.querySelector('.key');
      if (f) f.focus({ preventScroll: true });
    }
    function save() {
      const v = s.el.querySelector('#sign-input').value.replace(/\s+/g, ' ').trim().slice(0, MAX);
      S.loveText = v || LOVE_SIGN.text;
      UI.close(s); Sound.play('harvest'); UI.toast('The sign has been updated.');
    }
  },

  // ---------- Playtest chest: every item in the game ----------
  // Built from ITEMS, so anything added to the game shows up here automatically.
  openTestChest(onClosed) {
    const cats = { tool: 'Tools', gear: 'Gear', seed: 'Seeds', crop: 'Crops', forage: 'Forage', food: 'Food', mat: 'Materials', loot: 'Monster loot', place: 'Placeables', special: 'Special' };
    const ids = Object.keys(ITEMS).sort((a, b) => Object.keys(cats).indexOf(ITEMS[a].cat) - Object.keys(cats).indexOf(ITEMS[b].cat));
    let s = null;
    s = this.open({
      kind: 'chest',
      html: `<div class="panel big"><div class="shop-head"><img class="portrait px" src="${spriteURL(SPR.testchest)}" alt=""><div class="grow"><h3>Playtest Chest</h3><p class="muted">Every item in the game (${ids.length}). It never runs out.</p></div><button data-nav data-act="close" class="x">✕</button></div>
        <div class="tabs"><button data-nav data-act="gold">+10,000g</button><button data-nav data-act="lvl">+1 every attribute</button><button data-nav data-act="heal">Full heal</button><button data-nav data-act="night">Skip to night</button></div>
        <div class="tbody"></div></div>`,
      onBack: () => UI.close(s),
      onClose: () => onClosed && onClosed(),
      actions: {
        close: () => UI.close(s),
        take: el => {
          const id = el.dataset.id, n = +el.dataset.n;
          if (!canAdd(id, n)) { Sound.play('error'); UI.toastOnce('Your bag is full.'); return; }
          addItem(id, n); UI.toastOnce(`Took ${ITEMS[id].name}${n > 1 ? ` ×${n}` : ''}.`);
        },
        gold: () => { S.gold += 10000; UI.toastOnce('+10,000g'); },
        lvl: () => { for (const a of ATTR_LIST) attrXP(a, xpToNext(S.attr[a].lvl) - S.attr[a].xp); }, // +1 level in every attribute
        heal: () => { S.hp = S.maxHp; S.sta = S.maxSta; S.energy = S.maxEnergy; UI.toastOnce('Fully restored.'); },
        night: () => { S.time = Math.max(S.time, 20 * 60 + 30); UI.toastOnce('It is now night.'); },
      },
      init: x => {
        s = x;
        let h = '', last = '';
        for (const id of ids) {
          const it = ITEMS[id];
          if (it.cat !== last) { last = it.cat; h += `<h3 class="sect">${cats[it.cat] || it.cat}</h3>`; }
          const single = maxStack(id) === 1;
          h += `<div class="row"><img class="px ico2" src="${ICON_URL[id] || ICON_URL.bag}" alt=""><div class="grow"><b>${esc(it.name)}</b><div class="muted small">${esc(it.desc || '')}</div></div><button data-nav data-act="take" data-id="${id}" data-n="1">Take</button>${single ? '' : `<button data-nav data-act="take" data-id="${id}" data-n="50">×50</button>`}</div>`;
        }
        s.el.querySelector('.tbody').innerHTML = `<div class="rows">${h}</div>`;
      },
    });
  },

  // ---------- Shop ----------
  openShop(id) {
    const sh = SHOPS[id];
    let tab = 'buy';
    let s = null;
    s = this.open({
      kind: 'shop',
      html: `<div class="panel big shop"><div class="shop-head"><img class="portrait px" src="${PORTRAIT_URL[sh.owner]}" alt=""><div class="grow"><h3>${esc(sh.name)}</h3><p class="muted">${esc(typeof sh.greet === 'function' ? sh.greet() : sh.greet)}</p></div><div class="goldbox"><b class="g"></b></div></div>
        <div class="tabs"><button data-nav data-act="tab" data-tab="buy">Buy</button><button data-nav data-act="tab" data-tab="sell">Sell</button><button data-nav data-act="close" class="x">✕</button></div><div class="tabbody"></div></div>`,
      onBack: () => UI.close(s),
      onTab: () => { tab = tab === 'buy' ? 'sell' : 'buy'; render(); },
      actions: {
        tab: el => { tab = el.dataset.tab; render(); },
        close: () => UI.close(s),
        buy: el => { buy(sh.stock()[+el.dataset.i], +el.dataset.n); render(`[data-act="buy"][data-i="${el.dataset.i}"][data-n="${el.dataset.n}"]`); },
        sell: el => {
          const i = +el.dataset.slot, it = S.inv[i];
          if (!it) return;
          const n = el.dataset.all ? it.n : 1, v = sellPrice(it.id, sh) * n;
          it.n -= n; if (it.n <= 0) S.inv[i] = null;
          S.gold += v; S.stats.earned = (S.stats.earned || 0) + v; Sound.play('coin'); invChanged();
          attrXP('cha', v * XP_SOURCES.trade[1]); // trading: Charisma
          render(`[data-act="sell"][data-slot="${i}"]${el.dataset.all ? '[data-all]' : ':not([data-all])'}`);
        },
      },
      init: x => { s = x; render(); },
    });
    function render(focusSel) {
      s.el.querySelector('.g').textContent = `${S.gold.toLocaleString()}g`;
      s.el.querySelectorAll('.tabs button[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
      const body = s.el.querySelector('.tabbody');
      if (tab === 'buy') {
        const stock = sh.stock();
        body.innerHTML = `<div class="rows">${stock.map((e, i) => {
          if (e.special && !e.avail()) return `<div class="row"><img class="px ico2" src="${ICON_URL[e.icon]}" alt=""><div class="grow"><b>${esc(e.name)}</b><div class="muted small">Sold out. You own this upgrade.</div></div></div>`;
          const name = e.special ? e.name : ITEMS[e.id].name, desc = e.special ? e.desc : ITEMS[e.id].desc, icon = e.special ? e.icon : e.id;
          const price = buyPrice(e.price), can1 = S.gold >= price, can5 = S.gold >= price * 5;
          return `<div class="row"><img class="px ico2" src="${ICON_URL[icon]}" alt=""><div class="grow"><b>${esc(name)}</b> <span class="price">${price.toLocaleString()}g</span><div class="muted small">${esc(desc)}</div></div>
            <button data-nav data-act="buy" data-i="${i}" data-n="1" class="${can1 ? '' : 'off'}" data-why="Not enough gold.">Buy</button>${e.special || isGear(e.id) ? '' : `<button data-nav data-act="buy" data-i="${i}" data-n="5" class="${can5 ? '' : 'off'}" data-why="Not enough gold.">×5</button>`}</div>`;
        }).join('')}</div>`;
      } else {
        const rows = [];
        for (let i = 0; i < S.invSize; i++) {
          const it = S.inv[i];
          if (!it || !ITEMS[it.id].sell || isTool(it.id) || (sh.buys && !sh.buys(it.id))) continue;
          const d = ITEMS[it.id];
          const each = sellPrice(it.id, sh);
          rows.push(`<div class="row"><img class="px ico2" src="${ICON_URL[it.id]}" alt=""><div class="grow"><b>${esc(d.name)} ×${it.n}</b> <span class="price">${each}g each</span></div><button data-nav data-act="sell" data-slot="${i}">Sell 1</button><button data-nav data-act="sell" data-slot="${i}" data-all="1">All (${(each * it.n).toLocaleString()}g)</button></div>`);
        }
        const who = `<p class="muted small">${esc(NPCS[sh.owner] ? NPCS[sh.owner].name : 'Grimble')} buys ${esc(sh.buysText || 'anything')}. Anything else can go in your Market Crate.</p>`;
        body.innerHTML = who + (rows.length ? `<div class="rows">${rows.join('')}</div>` : '<p class="muted pad">You have nothing this shop wants.</p>');
      }
      const f = (focusSel && body.querySelector(focusSel)) || body.querySelector('[data-nav]') || s.el.querySelector('[data-nav]');
      if (f) f.focus({ preventScroll: true });
    }
    function buy(e, n) {
      if (!e) return;
      const cost = buyPrice(e.price) * n; // Charisma: better prices
      if (S.gold < cost) { Sound.play('error'); UI.toastOnce('Not enough gold.'); return; }
      if (e.special === 'backpack') { S.invSize = 36; S.gold -= cost; UI.toast('Your bag is bigger! 12 more slots.', 'bag'); }
      else if (e.special === 'can') { S.canMax = 100; S.water = 100; S.gold -= cost; UI.toast('Your watering can now holds 100 water.', 'can'); }
      else if (e.special === 'bp_coop') {
        S.bp = S.bp || {}; S.bp.coop = true; S.gold -= cost;
        UI.toast('You learned the Chicken Coop and Nest! Craft them at a Workbench (Bag → Crafting).', 'scroll');
      } else if (e.special === 'chicken') {
        const why = chickenBlocker();
        if (why) { Sound.play('error'); UI.toast(why); return; }
        S.gold -= cost;
        const hen = buyChicken();
        UI.toast(`Marigold carries ${hen.name} over to your coop. Say hello!`, 'chickenico');
      }
      else {
        if (!canAdd(e.id, n)) { Sound.play('error'); UI.toastOnce('Your bag is full.'); return; }
        S.gold -= cost; addItem(e.id, n);
      }
      Sound.play('coin'); invChanged();
      attrXP('cha', cost * XP_SOURCES.trade[1]); // trading: Charisma
    }
  },
};

// Draws the map; with God mode on, clicking it teleports you there.
function drawMapCanvas(c, onTeleport) {
  if (World.interior && INT_RET) { // indoors: show the map outside, with you at the door
    const keep = World, px = P.x, py = P.y;
    setMap(INT_RET.map); P.x = INT_RET.x; P.y = INT_RET.y;
    try { drawMapCanvas(c, null); } finally { setMap(keep); P.x = px; P.y = py; }
    c.onclick = null; return;
  }
  if (inDungeon()) { drawDungeonMapScreen(c, onTeleport); return; }
  if (World.cells) { drawWorldMap(c, onTeleport); return; } // the valley or the Vale: the drawn world map
  c.onclick = e => {
    if (!Settings.god) return;
    const r = c.getBoundingClientRect(), tx = Math.floor((e.clientX - r.left) / r.width * W), ty = Math.floor((e.clientY - r.top) / r.height * H);
    if (teleportTo(tx, ty)) { Sound.play('magic'); onTeleport && onTeleport(); UI.toast('Teleported.'); }
    else { Sound.play('error'); UI.toast("There's nowhere to stand there."); }
  };
  c.classList.toggle('tp', !!Settings.god);
  const K = W > 400 ? 2 : W < 100 ? 8 : 3, img = mapImage();
  c.width = W * K; c.height = H * K;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, W * K, H * K);
  g.font = 'bold 22px "Pixelify Sans", monospace'; g.textAlign = 'center'; g.lineWidth = 4;
  for (const [t, x, y] of inDungeon() || World === CANOPY ? [] : []) { g.strokeStyle = 'rgba(20,12,30,.85)'; g.strokeText(t, x * K, y * K); g.fillStyle = '#fff3d0'; g.fillText(t, x * K, y * K); }
  const px = P.x / TS * K, py = P.y / TS * K;
  g.fillStyle = '#ff4060'; g.strokeStyle = '#fff'; g.lineWidth = 2;
  g.beginPath(); g.arc(px, py, 8, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.fillText('You', px, py - 10);
}
// Side-by-side stats for two pieces of gear that go in the same slot
const CMP_LABEL = { atk: 'Attack', def: 'Defense', hp: 'Max HP', sta: 'Stamina', speed: 'Speed', crit: 'Crit', block: 'Block', stab: 'Stability', spd: 'Swings / sec', reach: 'Reach' };
function gearRows(id) {
  const g = GEAR[id], r = { ...g.stats };
  if (g.slot === 'weapon') { r.spd = Math.round(10 / g.swing) / 10; r.reach = g.reach; }
  return r;
}
// "Slashing 60% + Fire 40%", each in its own colour
const typesHTML = t => Object.entries(t).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span style="color:${DTYPES[k].c}">${DTYPES[k].name}${Object.keys(t).length > 1 ? ` ${Math.round(v * 100)}%` : ''}${DTYPES[k].fx ? ` <small>(${DTYPES[k].fx})</small>` : ''}</span>`).join(' + ');
function compareHTML(a, b, label) {
  const ra = gearRows(a), rb = gearRows(b), keys = Object.keys(CMP_LABEL).filter(k => ra[k] != null || rb[k] != null);
  const pct = k => ['speed', 'crit', 'block'].includes(k);
  const fmt = (k, v) => (v == null ? '—' : pct(k) ? Math.round(v * 100) + '%' : v);
  const rows = keys.map(k => {
    const va = ra[k] || 0, vb = rb[k] || 0, dlt = va - vb;
    const cls = Math.abs(dlt) < 1e-6 ? '' : dlt > 0 ? 'up' : 'down';
    const ds = Math.abs(dlt) < 1e-6 ? '' : ` <span class="${cls}">${dlt > 0 ? '▲' : '▼'}${pct(k) ? Math.round(Math.abs(dlt) * 100) + '%' : Math.round(Math.abs(dlt) * 10) / 10}</span>`;
    return `<tr><th>${CMP_LABEL[k]}</th><td>${fmt(k, ra[k])}${ds}</td><td>${fmt(k, rb[k])}</td></tr>`;
  }).join('');
  const dmgRow = GEAR[a].slot === 'weapon' ? `<tr><th>Damage</th><td>${typesHTML(weaponTypes(a))}</td><td>${typesHTML(weaponTypes(b))}</td></tr>` : '';
  return `<table class="cmp"><tr><th></th><td><img class="px" src="${ICON_URL[a]}" alt=""><span>This</span></td><td><img class="px" src="${ICON_URL[b]}" alt=""><span>${esc(label)}: ${esc(ITEMS[b].name)}</span></td></tr>${rows}${dmgRow}</table>`;
}
// Underground, the map shows the rooms you know about. God mode: click any room to go there.
function drawDungeonMapScreen(c, onTeleport) {
  const m = drawDungeonMap(c, 48, 32, !!Settings.god);
  c.style.background = '#0d0a16';
  c.classList.toggle('tp', !!Settings.god);
  c.onclick = e => {
    if (!Settings.god || !m) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * c.width, y = (e.clientY - r.top) / r.height * c.height;
    const gx = m.x0 + Math.floor((x - m.pad) / (m.cw + m.gap)), gy = m.y0 + Math.floor((y - m.pad) / (m.ch + m.gap));
    const ri = gx >= 0 && gy >= 0 && gx < GW && gy < GH ? DUN.grid[gy * GW + gx] : -1;
    if (ri < 0) { Sound.play('error'); return; }
    const room = DUN.rooms[ri];
    room.known = true;
    if (DUN.active) { UI.toast('Finish this fight first (or use a bomb on it).'); Sound.play('error'); return; }
    if (teleportTo(room.x0 + 8, room.y0 + 6)) { Sound.play('magic'); onTeleport && onTeleport(); UI.toast('Teleported.'); }
  };
}
// Organize: merge stacks and sort the bag (the hotbar row is left alone)
function organizeBag() {
  const order = ['tool', 'gear', 'key', 'seed', 'crop', 'forage', 'food', 'mat', 'loot', 'place', 'special'];
  const items = [];
  for (let i = 12; i < S.invSize; i++) if (S.inv[i]) { items.push(S.inv[i]); S.inv[i] = null; }
  const merged = [];
  for (const it of items) {
    let left = it.n;
    for (const m of merged) if (m.id === it.id && m.n < maxStack(it.id)) { const k = Math.min(left, maxStack(it.id) - m.n); m.n += k; left -= k; }
    if (left > 0) merged.push({ id: it.id, n: left });
  }
  merged.sort((a, b) => order.indexOf(ITEMS[a.id].cat) - order.indexOf(ITEMS[b.id].cat) || ITEMS[a.id].name.localeCompare(ITEMS[b.id].name));
  merged.forEach((it, k) => { S.inv[12 + k] = it; });
  invChanged();
}
function rewardText(r) {
  const parts = [];
  if (r.gold) parts.push(`${Math.round(r.gold * (ST.quest || 1)).toLocaleString()}g`); // (with Charisma's bonus)
  for (const [id, n] of r.items || []) parts.push(`${ITEMS[id].name} ×${n}`);
  return parts.join(' + ');
}
