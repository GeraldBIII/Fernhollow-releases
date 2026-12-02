'use strict';
// ---------- The test range ----------
// testrange.html loads the whole game, then starts here instead of at the title screen. It puts a
// throwaway hero in one stone arena room (a real dungeon room, so perks, bosses, bombs and elemental
// effects all behave exactly as in the Depths) with a panel for spawning monsters, changing gear,
// toggling perks, and placing any sprite next to the hero to compare sizes. Nothing is ever saved.
const RANGE = {
  floor: 10, champ: false, ai: true, grid: true, bright: true, dummyAs: '',
  log: [], total: 0, hits: 0, best: 0, dot: 0, kills: 0, downs: 0, start: 0,
  placed: [], placing: null, sprites: null,
};

// ---------- The arena ----------
function rangeStart() {
  saveGame = () => false; // never touch the real save
  newGame(); UI.closeAll();
  S.inv = new Array(36).fill(null);
  S.inv[0] = { id: 'sword', n: 1 }; S.inv[1] = { id: 'bomb', n: 20 }; S.sel = 0;
  S.equip = { shield: 'buckler', head: null, body: null, feet: null, trinket: null };
  buildRange();
  buildRangeDummy();
  buildRangePanel();
  invChanged();
  setTimeout(() => UI.toast('Welcome to the test range. Nothing here is saved.'), 400);
}
function buildRange() {
  const n = RANGE.floor, M = makeMap(RW, RH);
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) M.ground[y * RW + x] = x === 0 || y === 0 || x === RW - 1 || y === RH - 1 ? GND.DWALL : GND.DFLOOR;
  const grid = new Int16Array(GW * GH).fill(-1); grid[0] = 0;
  const room = { gx: 0, gy: 0, x0: 0, y0: 0, i: 0, type: 'start', cleared: true, visited: true, known: true, spawns: [] };
  Object.assign(DUN, { floor: n, tier: bandOf(n), map: M, rooms: [room], grid, doors: [], doorAt: new Map(), peds: new Map(), pedRoom: new Map(), mimics: new Set(), darts: [], strikes: [], pools: [], cur: 0, prev: -1, transT: 0, active: false, boss: null, pending: [], mapDirty: true });
  RUN.boons = RUN.boons || []; RUN.usedSecond = false; RUN.cause = '';
  RUN.stats = { start: performance.now(), startFloor: n, deepest: n, rooms: 0, kills: 0, bosses: 0, gold: 0, items: 0, perks: 0, uniques: 0, level0: playerLevel() };
  World = M; W = M.W; H = M.H; lids.clear();
  P.x = 4 * TS + 8; P.y = 5 * TS + 12; P.dir = 3; P.kx = P.ky = 0; P.rollT = 0; P.safe = [P.x, P.y];
  enemies = []; shots = []; bolts = []; bombs = []; picks = []; parts = []; floats = []; critters = []; drops = [];
  recalcStats(); snapCamera();
}
function setRangeFloor(n) { RANGE.floor = clamp(n, 1, MAX_FLOOR); DUN.floor = RANGE.floor; DUN.tier = bandOf(RANGE.floor); }

// ---------- A training dummy: never moves, never fights back, never dies ----------
function buildRangeDummy() {
  const frame = sway => outlined(mk(16, 26, g => {
    R(g, '#6b4429', 7, 12, 2, 13); R(g, '#4b2e1c', 4, 23, 8, 2);
    R(g, '#d8b060', 3 + sway, 9, 10, 9); R(g, '#b8903a', 3 + sway, 16, 10, 2); R(g, '#c0503a', 3 + sway, 12, 10, 2);
    R(g, '#d8b060', 1 + sway, 10, 2, 3); R(g, '#d8b060', 13 + sway, 10, 2, 3);
    disc(g, 8 + sway, 5, 4, '#e8c870'); R(g, '#c0303a', 6 + sway, 4, 2, 2); R(g, '#c0303a', 9 + sway, 4, 2, 2); R(g, '#8a5a34', 7 + sway, 7, 2, 1);
  }));
  SPR.dummy = [frame(0), frame(1)]; SPR.dummyW = SPR.dummy.map(whiteC);
  ENEMY.dummy = { hp: 1, dmg: 0, spr: 'dummy', drops: [] };
}

// ---------- Spawning ----------
const RANGE_MONSTERS = [
  ['Practice', [['dummy', 'Training dummy']]],
  ['Overworld', [['slime', 'Slime'], ['rockslime', 'Rock slime'], ['wisp', 'Wisp'], ['wolf', 'Wolf'], ['highwolf', 'Crag wolf (Highlands)']]],
  ['The Depths', [['dslime', 'Slime'], ['bat', 'Bat'], ['skeleton', 'Skeleton'], ['goblin', 'Goblin'], ['mimic', 'Mimic']]],
  ['Bosses', Object.entries(BOSSES).map(([id, b]) => ['boss:' + id, b.name])],
  ['Great guardians', Object.entries(UBOSSES).map(([f, u]) => ['ub:' + f, `${u.name} (floor ${f})`])],
];
function rangeSpot() {
  const left = P.x / TS < RW / 2;
  for (let k = 0; k < 60; k++) { const x = left ? ri(9, RW - 3) : ri(2, 7), y = ri(2, RH - 3); if (!solidTile(x, y) && dist(x * TS, y * TS, P.x, P.y) > 3 * TS) return [x, y]; }
  return [left ? RW - 4 : 3, RH >> 1];
}
function rangeSpawn(key) {
  const [tx, ty] = rangeSpot(), n = RANGE.floor;
  let e;
  if (key === 'dummy') e = { kind: 'dummy', dummy: true, base: RANGE.dummyAs || undefined, name: 'Training dummy', x: tx * TS + 8, y: ty * TS + 12, hp: 1e9, max: 1e9, fly: false, t: 0, vx: 0, vy: 0, kx: 0, ky: 0, flash: 0, hop: 0, fade: 1, face: -1 };
  else if (key.startsWith('boss:')) { e = spawnBoss(key.slice(5), tx, ty, n); DUN.boss = e; }
  else if (key.startsWith('ub:')) { e = spawnUBoss(UBOSSES[key.slice(3)], tx, ty, n); DUN.boss = e; }
  else if (DMOBS[key]) e = spawnDungeonMob(key, tx, ty, n, RANGE.champ);
  else { // the overworld's monsters (crag wolves are the Highlands' tougher wolves)
    const kind = key === 'highwolf' ? 'wolf' : key, t = ENEMY[kind], hi = key === 'highwolf', hp = t.hp * (hi ? 3 : 1);
    e = { kind, high: hi, x: tx * TS + 8, y: ty * TS + 12, hp, max: hp, dmg: hi ? Math.round(t.dmg * 2.2) : undefined, fly: !!t.fly, t: Math.random(), vx: 0, vy: 0, kx: 0, ky: 0, flash: 0, hop: 0, fade: 0 };
  }
  e.fade = e.fade || 0.2; enemies.push(e);
  burst(e.x, e.y - 6, '#b48cff', 10); Sound.play('magic');
}

// ---------- Keeping score: damage per second, totals, damage over time ----------
function rangeHit(e, n, dot) {
  if (!(n > 0)) return;
  if (!RANGE.log.length) RANGE.start = clock;
  RANGE.log.push([clock, n]); RANGE.total += n;
  if (dot) RANGE.dot += n; else { RANGE.hits++; RANGE.best = Math.max(RANGE.best, n); }
}
function rangeDps() {
  RANGE.log = RANGE.log.filter(([t]) => clock - t < 5);
  if (!RANGE.log.length) return 0;
  const span = Math.max(1, Math.min(5, clock - RANGE.log[0][0]));
  return RANGE.log.reduce((a, [, n]) => a + n, 0) / span;
}
function rangeResetScore() { Object.assign(RANGE, { log: [], total: 0, hits: 0, best: 0, dot: 0, kills: 0, downs: 0 }); }

// ---------- Hooks into the game (only on this page) ----------
const _rangeUpdate = update;
update = function (dt) { // the clock stands still at noon
  S.time = 12 * 60;
  _rangeUpdate(dt);
};
const _rangeDamage = damageEnemy;
damageEnemy = function (e, ...rest) { const h = e.hp, was = e.dead; _rangeDamage(e, ...rest); if (!was) rangeHit(e, h - e.hp, false); };
const _rangeTick = tickElements;
tickElements = function (e, dt) { const h = e.hp, r = _rangeTick(e, dt); if (e.hp < h) rangeHit(e, h - e.hp, true); return r; };
const _rangeKill = killEnemy;
killEnemy = function (e) { RANGE.kills++; _rangeKill(e); };
const _rangeEnemies = updateEnemies;
updateEnemies = function (dt) { // dummies (and everyone, with "monsters move" off) stand still, but still burn and freeze
  const still = enemies.filter(e => e.dummy || !RANGE.ai);
  if (still.length) {
    enemies = enemies.filter(e => !(e.dummy || !RANGE.ai));
    for (const e of still) { e.flash -= dt; if (e.fade < 1) e.fade = Math.min(1, e.fade + dt * 2); e.kx = e.ky = 0; tickElements(e, dt); if (e.dummy) e.hp = Math.max(e.hp, 1); }
  }
  _rangeEnemies(dt);
  enemies.push(...still.filter(e => !e.dead));
};
const _rangeFaint = faint;
faint = function () { // knocked out: just get back up
  if (hasBoon('secondwind') && !RUN.usedSecond) { _rangeFaint(); return; }
  RANGE.downs++; S.hp = S.maxHp; S.sta = S.maxSta; P.hurtT = 1.5; shots = [];
  Sound.play('magic'); UI.toast('Knocked out! In the test range you just get back up.');
};
const _rangeCam = camTarget;
camTarget = function () { // keep the arena centred in the part of the screen the panel doesn't cover
  const [x, y] = _rangeCam(), el = document.getElementById('range');
  return el && !el.classList.contains('min') ? [x + el.offsetWidth / SCALE / 2, y] : [x, y];
};
const _rangeDark = darkness;
darkness = t => (RANGE.bright ? 0 : _rangeDark(t));
const _rangeDrawables = dungeonDrawables;
dungeonDrawables = function (list) {
  _rangeDrawables(list);
  for (const s of RANGE.placed) list.push({ y: s.y - 2, k: 9, fn: g => g.drawImage(s.img, Math.round(s.x - s.img.width / 2), Math.round(s.y - s.img.height)) });
};
const _rangeTop = drawDungeonTop;
drawDungeonTop = function (g) {
  _rangeTop(g);
  g.font = '6px "Pixelify Sans", monospace'; g.textAlign = 'center';
  if (RANGE.grid) {
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1; g.beginPath();
    for (let x = 1; x < RW; x++) { g.moveTo(x * TS + 0.5, TS); g.lineTo(x * TS + 0.5, (RH - 1) * TS); }
    for (let y = 1; y < RH; y++) { g.moveTo(TS, y * TS + 0.5); g.lineTo((RW - 1) * TS, y * TS + 0.5); }
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText('hero 16×27', Math.round(P.x), Math.round(P.y) + 8);
    for (const s of RANGE.placed) g.fillText(`${s.img.width}×${s.img.height}`, s.x, s.y + 7);
  }
  if (RANGE.placing && Input.mouse.over) { // a ghost of what you're about to place
    const [tx, ty] = rangeMouseTile(), img = RANGE.placing.img;
    g.globalAlpha = 0.55; g.drawImage(img, tx * TS + 8 - Math.round(img.width / 2), (ty + 1) * TS - img.height); g.globalAlpha = 1;
    g.strokeStyle = '#ffd04a'; g.strokeRect(tx * TS + 0.5, ty * TS + 0.5, TS - 1, TS - 1);
  }
  g.textAlign = 'left';
};

// ---------- Placing sprites to compare sizes ----------
function rangeMouseTile() {
  const rect = canvas.getBoundingClientRect(), wx = (Input.mouse.x - rect.left) / SCALE + cam.x, wy = (Input.mouse.y - rect.top) / SCALE + cam.y;
  return [clamp(Math.floor(wx / TS), 1, RW - 2), clamp(Math.floor(wy / TS), 1, RH - 2)];
}
function rangePlace(img, tx, ty, name) { RANGE.placed.push({ img, name, x: tx * TS + 8, y: (ty + 1) * TS }); }
addEventListener('mousedown', e => { // while placing, clicks on the game place the sprite instead of swinging
  if (!RANGE.placing || e.target !== canvas) return;
  e.stopPropagation(); e.preventDefault();
  if (e.button === 2) { rangeStopPlacing(); return; }
  Input.mouse.x = e.clientX; Input.mouse.y = e.clientY;
  const [tx, ty] = rangeMouseTile(); rangePlace(RANGE.placing.img, tx, ty, RANGE.placing.name); Sound.play('ok');
}, true);
function rangeStopPlacing() { RANGE.placing = null; const b = document.getElementById('r-placing'); if (b) b.classList.remove('on'); }
// Every sprite there is to compare, by group (built when first needed)
function findCanvas(o, depth = 0) {
  if (!o || depth > 4) return null;
  if (o instanceof HTMLCanvasElement || o instanceof HTMLImageElement) return o;
  for (const v of Array.isArray(o) ? o : Object.values(o)) { const c = findCanvas(v, depth + 1); if (c) return c; }
  return null;
}
function rangeSprites() {
  if (RANGE.sprites) return RANGE.sprites;
  const G = {}, add = (grp, name, img) => { if (img && img.width) (G[grp] = G[grp] || []).push([name, img]); };
  for (const id of Object.keys(ITEMS)) add('Items', ITEMS[id].name, ICONS[id]);
  SEAS.oaks.forEach((c, k) => add('Trees and plants', `Oak ${k + 1}`, c)); SEAS.pines.forEach((c, k) => add('Trees and plants', `Pine ${k + 1}`, c));
  for (const k of ['giant', 'hometree', 'bigshroom', 'moonbloom']) add('Trees and plants', k, SPR[k]);
  add('Trees and plants', 'Bush', SEAS.bush); add('Trees and plants', 'Weed', SEAS.weed);
  for (const [k, c] of Object.entries(SPR.bld || {})) add('Buildings', k, c);
  const obName = Object.fromEntries(Object.entries(OB).map(([k, v]) => [v, k.toLowerCase()]));
  for (const [k, c] of Object.entries(SPR.furn || {})) add('Furniture', obName[k] || k, c);
  for (const [k, v] of Object.entries(SPR)) if (v instanceof HTMLCanvasElement && !['dummy'].includes(k) && !/W$/.test(k)) add('Objects', k, v);
  for (const k of Object.keys(CHAR)) add('People', NPCS[k] ? NPCS[k].name : k, CHAR[k][0] && CHAR[k][0][0]);
  for (const k of Object.keys(CRITTERS)) { try { add('Animals', k, findCanvas(critterFrames(k, 0))); } catch (err) { /* skip */ } }
  for (const [set, name, w, h, , draw] of clutterArt()) add('Clutter (not in the game yet)', `${set}: ${name}`, outlined(mk(w, h, draw)));
  return (RANGE.sprites = G);
}

// ---------- Attack tuning: every speed and timing in the combo, live ----------
const COMBO_DEFAULTS = JSON.stringify({ COMBO, COMBO_TIMING, STAB, MOB_STAB, COMBAT, HEAVY });
const TUNE = [
  ['All swings', 'Every swing\'s length (lower = faster)', () => COMBO_TIMING.speed, v => { COMBO_TIMING.speed = v; }, 0.3, 2, 0.05, v => v.toFixed(2) + '×'],
  ['Slash', 'Length of swing 1, times the weapon\'s swing time', () => COMBO[0].speed, v => { COMBO[0].speed = v; }, 0.2, 2, 0.05, v => v.toFixed(2) + '×'],
  ['Backslash', 'Length of swing 2', () => COMBO[1].speed, v => { COMBO[1].speed = v; }, 0.2, 2, 0.05, v => v.toFixed(2) + '×'],
  ['Finisher', 'Length of swing 3', () => COMBO[2].speed, v => { COMBO[2].speed = v; }, 0.2, 2.5, 0.05, v => v.toFixed(2) + '×'],
  ['Hit lands at', 'How far into a swing the blow lands', () => COMBO_TIMING.hitAt, v => { COMBO_TIMING.hitAt = v; }, 0.05, 0.95, 0.05, v => Math.round(v * 100) + '%'],
  ['Cut in with', 'How much of a swing can be left when the next one cuts in (the follow-through you skip)', () => COMBO_TIMING.chainAt, v => { COMBO_TIMING.chainAt = v; }, 0, 0.95, 0.05, v => Math.round(v * 100) + '% left'],
  ['Chain window', 'How long after a swing the next press still continues the combo', () => COMBO_TIMING.window, v => { COMBO_TIMING.window = v; }, 0.05, 1.5, 0.05, v => Math.round(v * 1000) + ' ms'],
  ['Recovery', 'The pause after a finisher before a new combo', () => COMBO_TIMING.recover, v => { COMBO_TIMING.recover = v; }, 0, 1, 0.02, v => Math.round(v * 1000) + ' ms'],
  ['Hit freeze', 'How long the action freezes when a blow lands', () => COMBO_TIMING.hitStop, v => { COMBO_TIMING.hitStop = v; }, 0, 0.2, 0.005, v => Math.round(v * 1000) + ' ms'],
  ['Finisher freeze', 'The freeze when the finisher lands', () => COMBO_TIMING.hitStopFin, v => { COMBO_TIMING.hitStopFin = v; }, 0, 0.3, 0.005, v => Math.round(v * 1000) + ' ms'],
  ['Step forward', 'How far each slash steps you forward', () => COMBO[0].lunge, v => { COMBO[0].lunge = COMBO[1].lunge = v; }, 0, 200, 5, v => String(v)],
  ['Finisher step', 'How far the finisher steps you forward', () => COMBO[2].lunge, v => { COMBO[2].lunge = v; }, 0, 300, 5, v => String(v)],
  ['Recoil', 'How hard a landed blow pushes you back', () => COMBO_TIMING.recoil, v => { COMBO_TIMING.recoil = v; }, 0, 250, 5, v => String(v)],
  ['Finisher recoil', 'Push back when the finisher lands', () => COMBO_TIMING.recoilFin, v => { COMBO_TIMING.recoilFin = v; }, 0, 300, 5, v => String(v)],
  ['Finisher damage', 'Finisher damage, times a normal hit', () => COMBO[2].dmg, v => { COMBO[2].dmg = v; }, 0.5, 4, 0.1, v => v.toFixed(1) + '×'],
  ['Finisher reach', 'Finisher reach, times the weapon\'s reach', () => COMBO[2].reach, v => { COMBO[2].reach = v; }, 0.5, 2, 0.05, v => v.toFixed(2) + '×'],
  // Stability: who gets pushed when a blow lands (see STAB in js/game.js)
  ['Hero stability', 'The hero\'s stability before Strength and gear', () => STAB.hero, v => { STAB.hero = v; recalcStats(); }, 1, 50, 1, v => String(v)],
  ['Dummy stability', 'How steady the training dummy is (the hero bounces off steadier things)', () => MOB_STAB.dummy, v => { MOB_STAB.dummy = v; }, 1, 80, 1, v => String(v)],
  ['Wall stability', 'How steady walls, rocks and trees are: swing into one and you bounce off', () => STAB.wall, v => { STAB.wall = v; }, 1, 200, 1, v => String(v)],
  ['Blocking steadiness', 'Stability added while blocking, times the shield\'s block', () => STAB.block, v => { STAB.block = v; }, 0, 80, 1, v => String(v)],
  ['Monster bounce', 'How hard a monster is thrown back when its body-blow lands on you', () => STAB.contact, v => { STAB.contact = v; }, 0, 300, 5, v => String(v)],
  ['Wall bounce', 'Speed kept when something knocked flying hits a wall', () => STAB.bounce, v => { STAB.bounce = v; }, 0, 1, 0.05, v => Math.round(v * 100) + '%'],
  ['Most push', 'The most a clash can multiply a push', () => STAB.maxMul, v => { STAB.maxMul = v; }, 1, 4, 0.1, v => v.toFixed(1) + '×'],
  ['Least push', 'The least a clash can multiply a push', () => STAB.minMul, v => { STAB.minMul = v; }, 0, 1, 0.05, v => v.toFixed(2) + '×'],
  // Combat feel: monster wind-ups, staggers, the charged heavy blow (see COMBAT in js/game.js)
  ['Monster wind-up', 'How long a monster shakes and flashes before an everyday attack', () => COMBAT.windup, v => { COMBAT.windup = v; }, 0.1, 1.5, 0.05, v => Math.round(v * 1000) + ' ms'],
  ['Power wind-up', 'How long a monster shows its "!" before a power move', () => COMBAT.powerWind, v => { COMBAT.powerWind = v; }, 0.2, 2, 0.05, v => Math.round(v * 1000) + ' ms'],
  ['Power move every', 'About how many seconds between a monster\'s power moves', () => COMBAT.powerCD, v => { COMBAT.powerCD = v; for (const e of enemies) e.pcd = Math.min(e.pcd ?? 0, v); }, 1, 30, 0.5, v => v + ' s'],
  ['Power damage', 'A power move\'s damage, times an everyday hit', () => COMBAT.powerDmg, v => { COMBAT.powerDmg = v; }, 1, 4, 0.1, v => v.toFixed(1) + '×'],
  ['Monster rest', 'How long a monster rests after a strike (your opening)', () => COMBAT.rest, v => { COMBAT.rest = v; }, 0, 2, 0.05, v => Math.round(v * 1000) + ' ms'],
  ['Touch damage', 'On: monsters hurt to touch, as they used to. Off: only their strikes hurt', () => COMBAT.touch, v => { COMBAT.touch = v; }, 0, 1, 1, v => (v >= 1 ? 'on' : 'off')],
  ['Stagger', 'How long a light monster reels when a blow interrupts its attack', () => COMBAT.stagger, v => { COMBAT.stagger = v; }, 0, 1.5, 0.05, v => Math.round(v * 1000) + ' ms'],
  ['Super armor at', 'Monsters at least this steady can\'t be interrupted (slime 4, wolf 8, rock slime 16, mimic 18)', () => COMBAT.armor, v => { COMBAT.armor = v; }, 1, 60, 1, v => String(v)],
  ['Charge time', 'How long to hold attack for the heavy blow', () => COMBAT.charge, v => { COMBAT.charge = v; }, 0.1, 1.5, 0.05, v => Math.round(v * 1000) + ' ms'],
  ['Heavy damage', 'Heavy blow damage, times a normal hit', () => COMBAT.heavyDmg, v => { COMBAT.heavyDmg = v; }, 1, 6, 0.1, v => v.toFixed(1) + '×'],
  ['Heavy knockback', 'Heavy blow knockback, times a normal hit', () => COMBAT.heavyKnock, v => { COMBAT.heavyKnock = v; }, 0.5, 5, 0.1, v => v.toFixed(1) + '×'],
  ['Heavy dash', 'How far the heavy blow carries you forward', () => COMBAT.heavyLunge, v => { COMBAT.heavyLunge = v; }, 0, 500, 10, v => String(v)],
  ['Heavy reach', 'Heavy blow reach, times the weapon\'s reach', () => HEAVY.reach, v => { HEAVY.reach = v; }, 0.5, 2.5, 0.05, v => v.toFixed(2) + '×'],
  ['Heavy stamina', 'Stamina the heavy blow costs', () => COMBAT.heavySta, v => { COMBAT.heavySta = v; }, 0, 60, 1, v => String(v)],
  ['Mana per hit', 'Mana a landed swing gives back (the heavy blow: twice this)', () => COMBAT.manaHit, v => { COMBAT.manaHit = v; }, 0, 20, 1, v => String(v)],
  ['Hit shake', 'Screen shake on every landed blow', () => COMBAT.shake, v => { COMBAT.shake = v; }, 0, 0.3, 0.01, v => Math.round(v * 1000) + ' ms'],
  ['Hurt freeze', 'How long the action freezes when you are hit', () => COMBAT.hurtStop, v => { COMBAT.hurtStop = v; }, 0, 0.3, 0.01, v => Math.round(v * 1000) + ' ms'],
  ['Roll cooldown', 'Seconds between rolls', () => COMBAT.rollCD, v => { COMBAT.rollCD = v; }, 0.1, 1.5, 0.02, v => Math.round(v * 1000) + ' ms'],
];
function tuneHTML() {
  return TUNE.map(([label, tip, get, , min, max, step, fmt], k) => `<div class="r-row" title="${esc(tip)}"><span>${esc(label)}</span><input type="range" data-tune="${k}" min="${min}" max="${max}" step="${step}" value="${get()}"><b>${esc(fmt(get()))}</b></div>`).join('');
}
function swingTimesText() {
  const t = k => Math.round(Math.max(0.05, ST.swing * COMBO[k].speed * COMBO_TIMING.speed) * 1000);
  return `With this weapon: slash ${t(0)} ms, backslash ${t(1)} ms, finisher ${t(2)} ms. The blow lands ${Math.round(t(0) * COMBO_TIMING.hitAt)} ms after you click.`;
}
// The current values as code, to paste into js/game.js (or send to Claude) to make them the defaults
function tuneCode() {
  const n = v => +v.toFixed(3), C = COMBO.map(c => `  { speed: ${n(c.speed)}, dmg: ${n(c.dmg)}, reach: ${n(c.reach)}, knock: ${n(c.knock)}, sta: ${c.sta}, lunge: ${n(c.lunge)}, sweep: ${n(c.sweep)} },`).join('\n');
  const obj = o => JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, n(v)]))).replace(/"(\w+)":/g, ' $1: ');
  return `const COMBO = [\n${C}\n];\nconst COMBO_TIMING = ${obj(COMBO_TIMING)};\nconst STAB = ${obj(STAB)};\nconst MOB_STAB = ${obj(MOB_STAB)};\nconst COMBAT = ${obj(COMBAT)};\nconst HEAVY = ${obj(HEAVY)};`;
}

// ---------- The panel ----------
function buildRangePanel() {
  const el = document.createElement('div'); el.id = 'range';
  const opt = (v, t, sel) => `<option value="${esc(String(v))}"${sel ? ' selected' : ''}>${esc(t)}</option>`;
  const weapons = Object.keys(GEAR).filter(k => GEAR[k].slot === 'weapon');
  const slotOpts = s => opt('', '(none)') + Object.keys(GEAR).filter(k => GEAR[k].slot === s).map(k => opt(k, GEAR[k].name, S.equip[s] === k)).join('');
  const groups = Object.keys(rangeSprites());
  el.innerHTML = `
    <div class="r-top"><h2>Test Range</h2><button id="r-min" title="Hide or show this panel">◀▶</button><button id="r-back" title="Back to the game">Back to game</button></div>
    <p class="r-note">A practice arena. Nothing here is saved. Move and fight as usual; B drops a bomb.</p>
    <h3>Readout</h3><div class="r-read" id="r-read"></div>
    <div class="r-row"><button id="r-reset">Reset numbers</button><button id="r-heal">Heal me</button></div>
    <h3>Monsters</h3>
    <select id="r-mon">${RANGE_MONSTERS.map(([g, list]) => `<optgroup label="${esc(g)}">${list.map(([k, n]) => opt(k, n)).join('')}</optgroup>`).join('')}</select>
    <div class="r-row"><button id="r-spawn">Spawn</button><button id="r-spawn3">Spawn 3</button><button id="r-clear">Clear all</button></div>
    <div class="r-row"><span>Floor</span><input type="range" id="r-floor" min="1" max="${MAX_FLOOR}" value="${RANGE.floor}"><b id="r-floorv">${RANGE.floor}</b></div>
    <p class="r-note">Floor sets how strong Depths monsters, bosses and guardians are (and the arena's stone).</p>
    <label class="r-chk"><input type="checkbox" id="r-champ"> Champions</label><label class="r-chk"><input type="checkbox" id="r-ai" checked> Monsters move</label>
    <div class="r-row"><span>Dummy takes damage like</span><select id="r-dummyas">${opt('', 'nothing special')}${['slime', 'rockslime', 'wisp', 'wolf', 'bat', 'skeleton', 'goblin', 'mimic'].map(k => opt(k, MOB_NAME[k] || k)).join('')}</select></div>
    <h3>Hero</h3>
    <div class="r-row"><span>Weapon</span><select id="r-weapon">${opt('', '(bare hands)')}${weapons.map(k => opt(k, `${GEAR[k].name} · ${typesText(weaponTypes(k))}`, k === 'sword')).join('')}</select></div>
    ${EQUIP_SLOTS.map(s => `<div class="r-row"><span>${SLOT_NAMES[s]}</span><select data-slot="${s}">${slotOpts(s)}</select></div>`).join('')}
    ${ATTR_LIST.map(a => `<div class="r-row"><span>${ATTRS[a].name}</span><input type="range" data-attr="${a}" min="0" max="${PROG.cap}" value="${S.attr[a].lvl}"><b>${S.attr[a].lvl}</b></div>`).join('')}
    <div class="r-row"><span>Luck (hidden)</span><input type="range" id="r-luck" min="0" max="${PROG.luck.cap}" value="${Math.round(S.luck || 0)}"><b id="r-luckv">${Math.round(S.luck || 0)}</b></div>
    <p class="r-note" id="r-level"></p>
    <label class="r-chk"><input type="checkbox" id="r-god"${Settings.god ? ' checked' : ''}> God mode</label><label class="r-chk"><input type="checkbox" id="r-onehit"${Settings.onehit ? ' checked' : ''}> One-hit kills</label>
    <h3>Attack tuning</h3>
    <p class="r-note" id="r-swings"></p>
    <div id="r-tune">${tuneHTML()}</div>
    <div class="r-row"><button id="r-tunereset">Reset to the game's values</button><button id="r-tunecopy">Copy values</button></div>
    <p class="r-note">Changes apply to the next swing. Nothing here changes the real game; copy the values to keep the ones you like.</p>
    <h3>Magic and perks</h3>
    <div class="r-perks">${Object.entries(BOONS).map(([k, b]) => `<label title="${esc(b.desc)}"><input type="checkbox" data-boon="${k}"> ${esc(b.name)} <span class="r-note">${esc(b.desc)}</span></label>`).join('')}</div>
    <div class="r-row"><button id="r-allperks">All perks</button><button id="r-noperks">No perks</button><button id="r-bombs">+20 bombs</button></div>
    <div class="r-row"><button id="r-magic">Spellbook + every rune</button><button id="r-mana">Fill mana</button></div>
    <p class="r-note">Select the spellbook on the hotbar (3) and left-click where you want the spell; T switches spells. Build spells in Bag → Spells (I). God mode makes spells free.</p>
        <div class="r-row"><span>Nettle's hexes</span><button data-hex="frog">Frog</button><button data-hex="zap">Zap</button><button data-hex="cloud">Cloud</button></div>
    <h3>Sizes</h3>
    <select id="r-group">${groups.map(g => opt(g, g)).join('')}${opt('png', 'Your own PNG…')}</select>
    <select id="r-sprite"></select>
    <input type="file" id="r-file" accept="image/png" style="display:none">
    <div class="r-row"><button id="r-placing">Place with the mouse</button><button id="r-near">Next to hero</button></div>
    <div class="r-row"><button id="r-undo">Undo</button><button id="r-clearp">Clear placed</button></div>
    <label class="r-chk"><input type="checkbox" id="r-grid" checked> Tile grid</label><label class="r-chk"><input type="checkbox" id="r-bright" checked> Bright light</label>
    <p class="r-note">Sprites stand on their tile by the bottom-middle, as in the game. While placing, click to drop one; right-click stops.</p>`;
  document.body.appendChild(el);
  const $ = id => el.querySelector('#' + id);
  // Typing in the panel shouldn't move the hero, and buttons shouldn't keep the focus
  el.addEventListener('keydown', e => { const t = e.target; if (t.tagName === 'SELECT' || (t.tagName === 'INPUT' && /range|number|text|file/.test(t.type))) e.stopPropagation(); }); // checkboxes and buttons pass keys to the game
  el.addEventListener('click', e => { if (e.target.tagName === 'BUTTON') setTimeout(() => e.target.blur(), 0); });
  el.addEventListener('change', e => { if (e.target.tagName === 'SELECT' || e.target.type === 'range' || e.target.type === 'checkbox') setTimeout(() => e.target.blur(), 0); });
  $('r-min').onclick = () => { el.classList.toggle('min'); snapCamera(); };
  $('r-back').onclick = () => { if (history.length > 1) history.back(); else location.href = 'index.html'; };
  $('r-reset').onclick = rangeResetScore;
  $('r-heal').onclick = () => { S.hp = S.maxHp; S.sta = S.maxSta; S.energy = S.maxEnergy; P.hex = null; };
  $('r-spawn').onclick = () => rangeSpawn($('r-mon').value);
  $('r-spawn3').onclick = () => { for (let k = 0; k < 3; k++) rangeSpawn($('r-mon').value); };
  $('r-clear').onclick = () => { enemies = []; shots = []; DUN.boss = null; };
  $('r-floor').oninput = e => { setRangeFloor(+e.target.value); $('r-floorv').textContent = RANGE.floor; };
  $('r-champ').onchange = e => { RANGE.champ = e.target.checked; };
  $('r-ai').onchange = e => { RANGE.ai = e.target.checked; };
  $('r-dummyas').onchange = e => { RANGE.dummyAs = e.target.value; for (const d of enemies) if (d.dummy) d.base = RANGE.dummyAs || undefined; };
  $('r-weapon').onchange = e => { const id = e.target.value; for (let i = 0; i < S.inv.length; i++) if (S.inv[i] && isGear(S.inv[i].id) && GEAR[S.inv[i].id].slot === 'weapon') S.inv[i] = null; S.inv[0] = id ? { id, n: 1 } : null; S.sel = 0; recalcStats(); invChanged(); };
  el.querySelectorAll('[data-slot]').forEach(s => { s.onchange = () => { S.equip[s.dataset.slot] = s.value || null; recalcStats(); invChanged(); }; });
  const levelNote = () => { $('r-level').textContent = `Level ${playerLevel()} · ${perkPts()} perk points (perks are chosen in Bag → Hero)`; };
  el.querySelectorAll('[data-attr]').forEach(s => { s.oninput = () => { S.attr[s.dataset.attr] = { lvl: +s.value, xp: 0 }; s.nextElementSibling.textContent = s.value; recalcStats(); S.hp = S.maxHp; S.sta = S.maxSta; levelNote(); }; });
  $('r-luck').oninput = e => { S.luck = +e.target.value; $('r-luckv').textContent = S.luck; recalcStats(); };
  levelNote();
  $('r-god').onchange = e => { Settings.god = e.target.checked; };
  $('r-onehit').onchange = e => { Settings.onehit = e.target.checked; };
  const syncPerks = () => { el.querySelectorAll('[data-boon]').forEach(c => { c.checked = RUN.boons.includes(c.dataset.boon); }); recalcStats(); };
  el.querySelectorAll('[data-boon]').forEach(c => { c.onchange = () => { RUN.boons = RUN.boons.filter(b => b !== c.dataset.boon); if (c.checked) RUN.boons.push(c.dataset.boon); if (c.checked && c.dataset.boon === 'heartroot') S.hp = S.maxHp; recalcStats(); }; });
  $('r-allperks').onclick = () => { RUN.boons = Object.keys(BOONS); syncPerks(); };
  $('r-noperks').onclick = () => { RUN.boons = []; syncPerks(); };
  $('r-bombs').onclick = () => { addItem('bomb', 20); };
  $('r-magic').onclick = () => {
    if (!S.book) { S.book = true; if (!S.inv[2]) S.inv[2] = { id: 'spellbook', n: 1 }; else addItem('spellbook', 1); invChanged(); }
    initMagic(); for (const id of Object.keys(RUNES)) S.runes[id] = 'known'; S.bookTier = BOOK_TIERS.length - 1; initMagic(); S.mana = S.maxMana;
    S.spells[0] = { base: 'fire', form: 'bolt', mods: ['power', 'wide', 'echo'] }; S.spells[1] = { base: 'frost', form: 'nova', mods: ['wide', 'lasting', 'thrift'] };
    S.spells[2] = { base: 'spark', form: null, mods: ['power', 'echo', 'swift'] }; S.spells[3] = { base: 'heal', form: 'nova', mods: ['lasting', 'power', 'thrift'] };
    UI.toast('Every rune is in your book, with four example spells. Select the spellbook (hotbar 3) and left-click to cast where you aim; T switches.');
  };
  $('r-mana').onclick = () => { if (S.book) S.mana = S.maxMana; };
  el.querySelectorAll('[data-hex]').forEach(b => { b.onclick = () => { P.hex = null; hexHero({ cd: 0 }, b.dataset.hex); }; });
  // Sizes
  const fillSprites = () => {
    const g = $('r-group').value;
    if (g === 'png') { $('r-sprite').innerHTML = RANGE.own ? opt(0, `${RANGE.own.name} (${RANGE.own.img.width}×${RANGE.own.img.height})`) : opt('', 'Choose a PNG…'); if (!RANGE.own) $('r-file').click(); return; }
    $('r-sprite').innerHTML = rangeSprites()[g].map(([n, c], k) => opt(k, `${n} (${c.width}×${c.height})`)).join('');
  };
  const chosen = () => { const g = $('r-group').value; if (g === 'png') return RANGE.own || null; const s = rangeSprites()[g][+$('r-sprite').value]; return s && { name: s[0], img: s[1] }; };
  $('r-group').onchange = fillSprites;
  $('r-file').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const img = new Image(); img.onload = () => { RANGE.own = { name: f.name, img }; fillSprites(); }; img.src = URL.createObjectURL(f);
  };
  $('r-placing').onclick = () => { if (RANGE.placing) { rangeStopPlacing(); return; } const c = chosen(); if (!c) return; RANGE.placing = c; $('r-placing').classList.add('on'); };
  $('r-sprite').onchange = () => { if (RANGE.placing) RANGE.placing = chosen() || RANGE.placing; };
  $('r-near').onclick = () => { const c = chosen(); if (!c) return; const tx = clamp(Math.floor(P.x / TS) + (P.dir === 2 ? -2 : 2), 1, RW - 2), ty = clamp(Math.floor((P.y - 3) / TS), 1, RH - 2); rangePlace(c.img, tx, ty, c.name); };
  $('r-undo').onclick = () => { RANGE.placed.pop(); };
  $('r-clearp').onclick = () => { RANGE.placed = []; };
  $('r-grid').onchange = e => { RANGE.grid = e.target.checked; };
  $('r-bright').onchange = e => { RANGE.bright = e.target.checked; };
  fillSprites();
  // Attack tuning
  const syncTune = () => { el.querySelectorAll('[data-tune]').forEach(i => { const T = TUNE[+i.dataset.tune]; i.value = T[2](); i.nextElementSibling.textContent = T[7](T[2]()); }); };
  el.querySelectorAll('[data-tune]').forEach(i => { i.oninput = () => { const T = TUNE[+i.dataset.tune]; T[3](+i.value); i.nextElementSibling.textContent = T[7](+i.value); }; });
  $('r-tunereset').onclick = () => { const d = JSON.parse(COMBO_DEFAULTS); d.COMBO.forEach((c, k) => Object.assign(COMBO[k], c)); Object.assign(COMBO_TIMING, d.COMBO_TIMING); Object.assign(STAB, d.STAB); Object.assign(MOB_STAB, d.MOB_STAB); Object.assign(COMBAT, d.COMBAT); Object.assign(HEAVY, d.HEAVY); recalcStats(); syncTune(); };
  $('r-tunecopy').onclick = () => {
    const code = tuneCode();
    const done = () => UI.toast('Copied. Paste it to Claude (or into js/game.js) to make these the defaults.');
    if (navigator.clipboard) navigator.clipboard.writeText(code).then(done, () => { prompt('Copy these values:', code); }); else prompt('Copy these values:', code);
  };
  setInterval(() => { $('r-swings').textContent = swingTimesText(); }, 300);
  // The readout, a few times a second
  setInterval(() => {
    const boss = enemies.find(e => e.boss && !e.dead), tgt = boss || enemies.find(e => !e.dead && !e.dummy);
    const rows = [
      ['Damage per second', Math.round(rangeDps())], ['Total damage', Math.round(RANGE.total)], ['Hits', RANGE.hits], ['Biggest hit', Math.round(RANGE.best)],
      ['Burn and poison', Math.round(RANGE.dot)], ['Kills', RANGE.kills], ['Knocked out', RANGE.downs],
      ['Attack', ST.atk], ['Crit chance', Math.round(ST.crit * 100) + '%'], ['Swing time', ST.swing.toFixed(2) + 's'], ['Defense', ST.def], ['Health', `${Math.round(S.hp)} / ${S.maxHp}`], ['Power level', powerLevel()],
    ];
    const near = tgt || enemies.find(e => !e.dead);
    rows.splice(7, 0, ['Your stability', Math.round(stabilityOf(P))]);
    if (near) rows.splice(8, 0, [`Its stability`, `${Math.round(stabilityOf(near))} (you push ${clash(stabilityOf(P), stabilityOf(near)).def.toFixed(2)}×, bounce ${clash(stabilityOf(P), stabilityOf(near)).att.toFixed(2)}×)`]);
    if (tgt) rows.splice(7, 0, [tgt.name || MOB_NAME[tgt.kind] || tgt.kind, `${Math.max(0, Math.round(tgt.hp))} / ${tgt.max}`]);
    $('r-read').innerHTML = rows.map(([a, b]) => `<span>${esc(String(a))}</span><b>${esc(String(b))}</b>`).join('');
  }, 250);
}
