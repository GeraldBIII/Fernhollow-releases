'use strict';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const lightC = document.createElement('canvas'), lctx = lightC.getContext('2d');

let S = null, playing = false, clock = 0, hint = null;
let VW = 320, VH = 180, SCALE = 3;
const cam = { x: 0, y: 0 };
const P = {
  x: 0, y: 0, dir: 0, frame: 0, animT: 0, moving: false, toolT: 0, toolDur: 0.3, toolId: null, toolDone: true, hurtT: 0, kx: 0, ky: 0, target: [0, 0], holdT: 0, useCD: 0,
  swingT: 0, swingDur: 0.24, swingDone: true, atkHold: 0, combo: 0, comboUntil: 0, comboReady: 0, queued: 0, queuedAt: 0, rollT: 0, rollDur: 0.34, rollCD: 0, rollVx: 0, rollVy: 0, blocking: false, sprinting: false, staDelay: 0, dustT: 0,
};
const ST = { atk: 10, def: 0, crit: 0.05, critMul: 1.75, speed: 1, block: 0, stab: 10, swing: 0.24, reach: 17, knock: 1, toolPow: 1, toolMul: 1, rollSta: 1, spell: 10, castMul: 1, manaRegen: 1, craftCost: 1, hpRegen: 0, food: 1, hunger: 1, resist: 0, buy: 1, sell: 1, quest: 1, friend: 1 }; // derived stats (see recalcStats)
let npcs = [], enemies = [], parts = [], floats = [], drops = [];
const shakes = new Map();
let spawnT = 0, questT = 0, smokeT = 0, ambT = 0;
const DIRV = [[0, 1], [0, -1], [-1, 0], [1, 0]];

// ---------- Time helpers ----------
function fmtTime(m) {
  m = Math.floor(m / 10) * 10;
  let h = Math.floor(m / 60) % 24;
  const mm = String(m % 60).padStart(2, '0');
  if (Settings.clock24) return `${String(h).padStart(2, '0')}:${mm}`;
  const ap = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${h}:${mm}${ap}`;
}
const dayKey = () => (S.year - 1) * DAYS_PER_SEASON * 4 + S.season * DAYS_PER_SEASON + S.day;
const isNight = () => S && S.time >= 20 * 60;

// ---------- Inventory ----------
function canAdd(id, n = 1) {
  const max = maxStack(id);
  for (let i = 0; i < S.invSize && n > 0; i++) { const s = S.inv[i]; if (!s) n -= max; else if (s.id === id) n -= max - s.n; }
  return n <= 0;
}
function addItem(id, n) {
  const max = maxStack(id);
  for (let i = 0; i < S.invSize && n > 0; i++) { const s = S.inv[i]; if (s && s.id === id && s.n < max) { const k = Math.min(n, max - s.n); s.n += k; n -= k; } }
  for (let i = 0; i < S.invSize && n > 0; i++) { if (!S.inv[i]) { const k = Math.min(n, max); S.inv[i] = { id, n: k }; n -= k; } }
  invChanged();
  return n;
}
function countItem(id) { let c = 0; for (let i = 0; i < S.invSize; i++) if (S.inv[i] && S.inv[i].id === id) c += S.inv[i].n; return c; }
function removeItem(id, n) {
  for (let i = S.invSize - 1; i >= 0 && n > 0; i--) { const s = S.inv[i]; if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) S.inv[i] = null; } }
  invChanged();
}
function removeAt(i, n) { const s = S.inv[i]; if (!s) return; s.n -= n; if (s.n <= 0) S.inv[i] = null; invChanged(); }
function invChanged() { if (S && S.attr) recalcStats(); UI.refreshHotbar(); }
function selectSlot(i) { if (S.sel === i) return; S.sel = i; P.holdT = 0; Sound.play('move'); recalcStats(); UI.refreshHotbar(); UI.showItemName(); }
function giveItem(id, n) {
  const left = addItem(id, n);
  if (left > 0) dropItem(id, left, P.x, P.y - 4);
}
const loveText = () => (S && S.loveText) || LOVE_SIGN.text;
// The best crafting station within a few steps of you (0 = none: craft by hand)
function nearbyStation() {
  if (!S || World.dungeon) return 0;
  const cx = Math.floor(P.x / TS), cy = Math.floor((P.y - 3) / TS);
  let best = 0;
  for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) { const o = oAt(x, y), inf = o && OBJ_INFO[o]; if (inf && inf.station > best) best = inf.station; }
  return best;
}
// Shop prices after Charisma's bonus (ST.buy, ST.sell)
const buyPrice = p => Math.max(1, Math.round(p * ST.buy));
const sellPrice = (id, sh) => Math.max(1, Math.floor(ITEMS[id].sell * ((sh && sh.sellMul) || 1) * ST.sell));
// What a recipe takes after Intelligence's "fewer materials" (never less than 1 of anything)
const craftNeed = r => Object.fromEntries(Object.entries(r.need).map(([id, n]) => [id, n > 1 ? Math.max(1, Math.ceil(n * ST.craftCost)) : n]));
function craft(r) {
  if (r.bp && !(S.bp && S.bp[r.bp])) { Sound.play('error'); UI.toastOnce(`You need the ${BLUEPRINTS[r.bp].name} first.`); return; }
  if ((r.st || 0) > nearbyStation()) { Sound.play('error'); UI.toastOnce(`You need to be near a ${STATIONS[r.st]} (or better) to craft that.`); return; }
  const need = craftNeed(r);
  for (const [id, n] of Object.entries(need)) if (countItem(id) < n) { Sound.play('error'); UI.toastOnce("You don't have enough materials."); return; }
  if (!canAdd(r.id, r.qty)) { Sound.play('error'); UI.toastOnce('Your bag is full.'); return; }
  for (const [id, n] of Object.entries(need)) removeItem(id, n);
  addItem(r.id, r.qty);
  const st = r.st || 0; attrXP('int', XP_SOURCES.craft[1] * (st + 1), st * 15 + 3);
  Sound.play('harvest');
  UI.toast(`Crafted ${ITEMS[r.id].name}${r.qty > 1 ? ` ×${r.qty}` : ''}!`, r.id);
}

// ---------- Hero: stats, levels and equipment ----------
// Each stat is the gear's bonus plus the attribute passives (ATTRS in js/progression.js) plus perks.
function recalcStats() {
  const g = { atk: 0, def: 0, hp: 0, sta: 0, speed: 0, crit: 0, block: 0, stab: 0 }, B = PROG.base;
  for (const slot of EQUIP_SLOTS) { const id = S.equip[slot]; if (id && GEAR[id]) for (const [k, v] of Object.entries(GEAR[id].stats)) g[k] += v; }
  const wid = weaponId(), w = wid && GEAR[wid];
  if (w) for (const [k, v] of Object.entries(w.stats)) g[k] += v; // the weapon you're holding
  const v = k => pas(k) + perkStat(k);
  ST.atk = Math.round(g.atk + B.atk + v('atk') + (w ? 0 : B.unarmed));
  ST.def = g.def + perkStat('def');
  ST.crit = B.crit + g.crit + PROG.luck.crit * luckK() + perkStat('crit');
  ST.critMul = B.critMul + v('critMul');
  ST.speed = 1 + v('speed') + g.speed;
  ST.block = g.block;
  ST.stab = Math.round(STAB.hero + v('stab') + g.stab); // stability: heavy gear and strength keep you on your feet
  ST.swing = w ? w.swing : 0.26; ST.reach = w ? w.reach : 13; ST.knock = ((w && w.knock) || 1) * (1 + v('knock'));
  ST.toolPow = 1 + Math.floor(v('toolPow'));
  ST.toolMul = 1 / (1 + v('toolSpeed'));               // tool swing time
  ST.rollSta = clamp(1 - v('rollSta'), 0.2, 1);         // roll stamina cost
  ST.spell = B.spell + v('spell'); ST.castMul = 1 / (1 + v('castSpeed')); ST.manaRegen = 1 + v('manaRegen');
  ST.craftCost = clamp(1 - v('craftCost'), 0.3, 1);
  ST.hpRegen = v('hpRegen'); ST.food = 1 + v('food'); ST.hunger = clamp(1 - v('hunger'), 0.2, 1); ST.resist = clamp(v('resist'), 0, 0.8);
  ST.buy = clamp(1 - v('buy'), 0.5, 1); ST.sell = 1 + v('sell'); ST.quest = 1 + v('quest'); ST.friend = 1 + v('friend');
  S.maxHp = Math.round(B.hp + v('hp') + g.hp + (S.bonusHp || 0));
  if (S.book) initMagic();
  S.maxSta = Math.round(B.sta + v('sta') + g.sta);
  S.maxEnergy = Math.round(B.energy + v('energy'));
  if (inDungeon() && RUN.boons.length) { // boons from Moonfall Depths treasure rooms
    if (hasBoon('moonfang')) ST.atk = Math.round(ST.atk * 1.3);
    if (hasBoon('harefoot')) ST.speed *= 1.2;
    if (hasBoon('quicksilver')) ST.swing *= 0.75;
    if (hasBoon('clover')) ST.crit += 0.15;
    if (hasBoon('ironbark')) { ST.def += 8; ST.stab += 6; }
    if (hasBoon('heartroot')) S.maxHp += 30;
    if (hasBoon('glasscannon')) { ST.atk = Math.round(ST.atk * 1.6); S.maxHp = Math.round(S.maxHp * 0.7); }
  }
  S.hp = Math.min(S.hp, S.maxHp); S.sta = Math.min(S.sta, S.maxSta); S.energy = Math.min(S.energy, S.maxEnergy);
}
// The weapon you fight with: the selected hotbar item if it's a weapon, otherwise the first weapon in your bag.
function weaponId() {
  if (!S) return null;
  const cur = S.inv[S.sel];
  if (cur && isGear(cur.id) && GEAR[cur.id].slot === 'weapon') return cur.id;
  for (let i = 0; i < S.invSize; i++) { const it = S.inv[i]; if (it && isGear(it.id) && GEAR[it.id].slot === 'weapon') return it.id; }
  return null;
}
// The hero's sprite is rebuilt from the equipped gear, and cached per outfit.
const heroCache = new Map();
function heroLook() {
  const L = Object.assign({}, LOOKS.player, { acc: [...LOOKS.player.acc] });
  const e = S ? S.equip : {}, v = id => id && GEAR[id] && GEAR[id].vis;
  if (v(e.head)) { L.helm = v(e.head); L.acc = L.acc.filter(a => a !== 'strawhat'); }
  if (v(e.body)) { L.shirt = v(e.body).c; L.armor = v(e.body).kind; }
  if (v(e.feet)) { L.boots = v(e.feet).c; L.tallBoots = true; }
  if (v(e.shield)) L.shield = v(e.shield);
  if (v(e.trinket)) L.amulet = v(e.trinket).c;
  return L;
}
function heroFrames() {
  if (OVR['char.player']) return CHAR.player; // a custom player sheet replaces the gear-drawn hero
  const key = S ? EQUIP_SLOTS.map(k => S.equip[k] || '').join('|') : '';
  if (!heroCache.has(key)) { const look = heroLook(), fr = makeCharFrames(look); fr.run = makeCharFrames(look, true); heroCache.set(key, fr); }
  return heroCache.get(key);
}
function equipFrom(i) {
  const it = S.inv[i];
  if (!it || !isGear(it.id)) return;
  if (GEAR[it.id].slot === 'weapon') { UI.toastOnce('Weapons go on your hotbar: select one and press Use or Attack.'); return; }
  const slot = GEAR[it.id].slot, old = S.equip[slot];
  S.equip[slot] = it.id;
  S.inv[i] = old ? { id: old, n: 1 } : null;
  recalcStats(); invChanged();
  Sound.play('equip');
  UI.toast(`Equipped ${ITEMS[it.id].name}.`, it.id);
}
function unequip(slot) {
  const id = S.equip[slot];
  if (!id) return;
  if (!canAdd(id)) { Sound.play('error'); UI.toastOnce('Your bag is full.'); return; }
  S.equip[slot] = null; addItem(id, 1);
  recalcStats();
  Sound.play('equip');
}
// ---------- Attributes, XP, player level, perk points and Luck (numbers: js/progression.js) ----------
const freshAttrs = () => Object.fromEntries(ATTR_LIST.map(a => [a, { lvl: 0, xp: 0 }]));
const xpToNext = L => Math.round(PROG.curve.a + PROG.curve.b * L + PROG.curve.c * L * L);
const levelSum = () => ATTR_LIST.reduce((n, a) => n + S.attr[a].lvl, 0);
const playerLevel = () => (S && S.attr ? Math.min(PROG.maxLevel, 1 + Math.floor(levelSum() / PROG.levelsPerPoint)) : 1);
// How far along to the next player level (0-1), counting the XP part-way through each attribute
const levelProgress = () => { let n = levelSum(); for (const a of ATTR_LIST) { const A = S.attr[a]; if (A.lvl < PROG.cap) n += A.xp / xpToNext(A.lvl); } return (n % PROG.levelsPerPoint) / PROG.levelsPerPoint; };
// What an attribute's levels give (its passive) for one stat, e.g. pas('atk')
const pas = k => { for (const a of ATTR_LIST) { const per = ATTRS[a].per[k]; if (per != null) return per * S.attr[a].lvl; } return 0; };
// Perk points: one per PROG.levelsPerPoint attribute levels, plus endgame points, minus what's spent
const bonusPts = () => Math.min(PROG.endgame.max, (S.overPts || 0) + (S.tomes || 0) + (S.challengePts || 0));
const perkPtsEarned = () => Math.floor(levelSum() / PROG.levelsPerPoint) + bonusPts();
const perkPtsSpent = () => Object.keys(S.perks || {}).reduce((n, k) => n + PROG.perkSlots[+k.split(':')[1]].cost, 0);
const perkPts = () => perkPtsEarned() - perkPtsSpent();
// XP for an action: base XP × how hard it was for this attribute's level (difficulty null: × 1)
function diffMul(D, L) { if (D == null) return 1; const d = PROG.diff; return clamp(1 + (D - L) / d.slope, d.min, d.max); }
function attrXP(a, base, D, x, y) {
  if (!S || !S.attr || !(base > 0)) return;
  const A = S.attr[a], n = base * diffMul(D, A.lvl);
  addLuck(n * PROG.luck.perXP); // Luck creeps up as you do things
  if (A.lvl >= PROG.cap) { addOverflow(n); return; }
  A.xp += n; showXP(a, n, x, y);
  const lvl0 = A.lvl, pl0 = playerLevel(), pts0 = perkPtsEarned();
  while (A.lvl < PROG.cap && A.xp >= xpToNext(A.lvl)) { A.xp -= xpToNext(A.lvl); A.lvl++; }
  if (A.lvl >= PROG.cap && A.xp > 0) { addOverflow(A.xp); A.xp = 0; }
  if (A.lvl > lvl0) attrUp(a, lvl0, pl0, pts0);
}
// Little "+3 Strength" pop-ups, gathered up so tiny amounts don't spam
const xpShown = {};
function showXP(a, n, x, y) {
  if (!Settings.xpText) return;
  const k = (xpShown[a] = xpShown[a] || { n: 0, t: 0 });
  k.n += n;
  if (k.n >= 1 && clock - k.t > 0.25) { floatText(x ?? P.x, (y ?? P.y - 34) - 6, `+${Math.floor(k.n)} ${ATTRS[a].name}`, ATTRS[a].c); k.n -= Math.floor(k.n); k.t = clock; }
}
function attrUp(a, lvl0, pl0, pts0) {
  const A = S.attr[a], hp0 = S.maxHp, sta0 = S.maxSta;
  recalcStats(); S.hp += Math.max(0, S.maxHp - hp0); S.sta += Math.max(0, S.maxSta - sta0);
  const pl = playerLevel(), pts = perkPtsEarned();
  if (pl > pl0 || pts > pts0) {
    Sound.play('levelup'); burst(P.x, P.y - 14, '#ffe58a', 24); burst(P.x, P.y - 14, ATTRS[a].c, 16);
    floatText(P.x, P.y - 44, pl > pl0 ? 'LEVEL UP!' : '+1 PERK POINT', '#ffe58a');
    UI.toast(`${pl > pl0 ? `Level ${pl}! ` : ''}+1 perk point (${perkPts()} to spend in Bag → Hero).`);
  } else { Sound.play('quest'); floatText(P.x, P.y - 44, `${ATTRS[a].name} ${A.lvl}`, ATTRS[a].c); }
  const slot = PROG.perkSlots.findIndex(sl => sl.at > lvl0 && sl.at <= A.lvl);
  if (slot >= 0) setTimeout(() => UI.toast(`A new ${ATTRS[a].name} perk slot is open (Bag → Hero).`), 1200);
}
// XP past level 100 fills the overflow bar, which pays out perk points (each costs more)
const overflowCost = k => Math.round(PROG.endgame.overflow.first * Math.pow(PROG.endgame.overflow.grow, k));
function addOverflow(n) {
  S.over = (S.over || 0) + n;
  while ((S.overPts || 0) < PROG.endgame.overflow.max && bonusPts() < PROG.endgame.max && S.over >= overflowCost(S.overPts || 0)) {
    S.over -= overflowCost(S.overPts || 0); S.overPts = (S.overPts || 0) + 1;
    Sound.play('levelup'); UI.toast(`Mastery! +1 perk point (${perkPts()} to spend in Bag → Hero).`);
  }
}
// ---------- Perks (PERKS in js/progression.js) ----------
// S.perks: { 'str:0': 'cleave', ... } (attribute : slot index → the perk chosen there)
const perkKey = (a, slot) => `${a}:${slot}`;
const perkChoices = (a, slot) => Object.entries(PERKS).filter(([, p]) => p.attr === a && p.tier === slot).map(([id]) => id);
const hasPerk = id => !!S && !!S.perks && Object.values(S.perks).includes(id);
function perkStat(k) { let n = 0; if (S && S.perks) for (const id of Object.values(S.perks)) { const st = PERKS[id] && PERKS[id].stats; if (st && st[k]) n += st[k]; } return n; }
// Run a perk behaviour at a named point in the game, e.g. perkHook('onMeleeHit', e, hit)
function perkHook(name, ...args) { if (S && S.perks) for (const id of Object.values(S.perks)) { const h = PERKS[id] && PERKS[id].hooks && PERKS[id].hooks[name]; if (h) h(...args); } }
function choosePerk(a, slot, id) {
  const sl = PROG.perkSlots[slot], key = perkKey(a, slot);
  if (S.perks[key] || S.attr[a].lvl < sl.at || perkPts() < sl.cost || !PERKS[id] || PERKS[id].attr !== a || PERKS[id].tier !== slot) return false;
  S.perks[key] = id; recalcStats(); Sound.play('levelup');
  UI.toast(`Perk learned: ${PERKS[id].name}.`);
  return true;
}
// Forget every perk and get the points back (for the rare respec item)
function resetPerks() { S.perks = {}; recalcStats(); }
// ---------- Luck (hidden) ----------
const luckK = () => (S && S.luck ? S.luck / PROG.luck.cap : 0);
const luckRoll = eff => Math.random() < PROG.luck[eff] * luckK();
function addLuck(n) {
  if (!S || !(n > 0)) return;
  const before = Math.floor(S.luck || 0);
  S.luck = Math.min(PROG.luck.cap, (S.luck || 0) + n);
  if (Math.floor(S.luck) > before && playing) { floatText(P.x, P.y - 50, 'You feel lucky', '#cfe8a0'); if (Math.floor(S.luck) % 5 === 0) recalcStats(); }
}
// Older saves predate levels and gear.
function migrateSave() {
  if (!S.attr) S.attr = freshAttrs();
  if (!S.perks) S.perks = {};
  if (S.luck == null) S.luck = 0;
  if (!S.equip) {
    S.equip = { shield: 'buckler', head: null, body: null, feet: null, trinket: null };
    if (!S.inv.some(x => x && x.id === 'sword')) S.equip.weapon = 'sword';
  }
  // Weapons moved from an equipment slot to the hotbar
  if (S.equip.weapon) {
    const id = S.equip.weapon; delete S.equip.weapon;
    let i = S.inv.findIndex((x, k) => !x && k < 12); if (i < 0) i = S.inv.findIndex((x, k) => !x && k < S.invSize);
    if (i >= 0) S.inv[i] = { id, n: 1 };
  }
  delete S.equip.weapon;
  if (S.sta == null) S.sta = 100;
  if (S.dungeonMax == null) S.dungeonMax = 0;
  if (S.stats.earned == null) S.stats.earned = S.stats.shipped || 0;
}

// ---------- Game start / save / load ----------
function freshFriends() { const f = {}; for (const id of Object.keys(NPCS)) f[id] = { pts: 0, talked: false, gifted: false, met: false, count: 0 }; return f; }
function newGame() {
  DUN.floor = 0; AETHER = CANOPY = null; folk = []; INTERIORS.clear(); INT_RET = null; P.hex = null; P.area = 0;
  genWorld();
  S = {
    v: 1, day: 1, season: 0, year: 1, time: DAY_START, gold: 500, energy: 120, maxEnergy: 120, hp: 100, maxHp: 100,
    inv: new Array(36).fill(null), invSize: 24, sel: 0, water: 40, canMax: 40, weather: 'sun', tomorrow: 'sun',
    crate: [], friends: freshFriends(), stats: { wood: 0, harvest: 0, shards: 0, shipped: 0, earned: 0, talked: [], pumpkin: 0 }, quest: 0, wellDay: 0,
  };
  [['hoe', 1], ['can', 1], ['axe', 1], ['pick', 1], ['sword', 1], ['seed_carrot', 15], ['seed_bloom', 4]].forEach(([id, n], i) => { S.inv[i] = { id, n }; });
  S.attr = freshAttrs(); S.perks = {}; S.luck = 0; S.over = 0; S.overPts = 0; S.sta = 100;
  S.equip = { shield: 'buckler', head: null, body: null, feet: null, trinket: null };
  placePlayerHome();
  startPlaying();
  saveGame();
  UI.say({ name: 'A letter from Elder Oswin', portrait: PORTRAIT_URL.oswin }, [
    "Dear child, welcome to Fernhollow. Your grandmother's farm is yours now. Weeds, stones, and all.",
    'Clear a patch of land, till it with your hoe, plant your seeds, and water them every morning.',
    'Ship your harvest in the Market Crate beside the house. It sells overnight. Your bed is through the front door.',
    "When you're settled, come find me by the fountain in town. Follow the road south, down the hill to the fjord. — Oswin",
  ]);
}
function serialize() {
  const enc = a => { let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(48 + a[i]); return s; };
  const wet = []; for (let i = 0; i < OVERWORLD.wet.length; i++) if (OVERWORLD.wet[i]) wet.push(i);
  // Always save the overworld; saving underground puts you back at the cave mouth
  const out = World.interior && INT_RET ? INT_RET : null, where = out ? out.map : World; // saving indoors saves you at the door
  const Wd = OVERWORLD, p = inDungeon() ? { x: (CAVE.x + 1) * TS + 8, y: (CAVE.y + 2) * TS + 12, dir: 0 } : out ? { x: out.x, y: out.y + 2, dir: 0 } : { x: P.x, y: P.y, dir: P.dir };
  const r = { at: where.realm || null, o: AETHER ? enc(AETHER.obj) : null }; // the Aether Vale, if you've been
  return { s: S, p, r, w: { g: enc(Wd.ground), o: enc(Wd.obj), wet, c: [...Wd.crops].map(([i, c]) => [i, c.id, c.age, c.ready ? 1 : 0]) }, savedAt: Date.now() };
}
function saveGame() { if (!S) return false; return Store.set(SAVE_KEY, serialize()); }
function continueGame() {
  const d = Store.get(SAVE_KEY, null);
  if (!d || !d.s) { UI.toast('No save found.'); return; }
  DUN.floor = 0; AETHER = CANOPY = null; folk = []; INTERIORS.clear(); INT_RET = null; P.hex = null; P.area = 0;
  genWorld();
  const dec = (str, a) => { for (let i = 0; i < a.length && i < str.length; i++) a[i] = str.charCodeAt(i) - 48; };
  dec(d.w.g, World.ground); dec(d.w.o, World.obj);
  for (const i of d.w.wet) World.wet[i] = 1;
  for (const [i, id, age, ready] of d.w.c) if (CROPS[id]) World.crops.set(i, { id, age, ready: !!ready });
  restampStatic();
  S = d.s;
  S.friends = Object.assign(freshFriends(), S.friends || {});
  S.stats = Object.assign({ wood: 0, harvest: 0, shards: 0, shipped: 0, earned: 0, talked: [], pumpkin: 0 }, S.stats || {});
  migrateSave();
  stampRuneStones(OVERWORLD, 'w1');
  P.x = d.p.x; P.y = d.p.y; P.dir = d.p.dir || 0;
  const rv = d.r || {};
  if (rv.at) placePlayerHome(); else if (!boxFree(P.x, P.y)) placePlayerHome();
  startPlaying();
  if (rv.o) { genAether(); dec(rv.o, AETHER.obj); thinTrees(AETHER); stampRuneStones(AETHER, 'aether'); }
  if (rv.at) restoreRealm(rv.at, d.p);
  UI.toast(`Welcome back! ${SEASONS[S.season]} ${S.day}, Year ${S.year}.`);
}
function startPlaying() {
  playing = true;
  UI.closeAll();
  SEAS = buildSeason(S.season);
  enemies = []; drops = []; parts = []; floats = []; critters = [];
  P.toolT = 0; P.hurtT = 0; P.kx = P.ky = 0; P.swingT = 0; P.rollT = 0; P.blocking = false;
  recalcStats();
  spawnNPCs();
  migrateAnimals(); stampCoop(); syncTame();
  document.getElementById('hud').classList.remove('hidden');
  updateTouchVisibility();
  UI.refreshHotbar();
  snapCamera();
}
function quitToTitle() { saveGame(); playing = false; UI.closeAll(); document.getElementById('hud').classList.add('hidden'); updateTouchVisibility(); UI.openTitle(); }
function exitGame() {
  if (playing) saveGame();
  playing = false;
  UI.closeAll();
  document.getElementById('hud').classList.add('hidden');
  updateTouchVisibility();
  try { window.close(); } catch (e) { /* browsers only allow closing windows opened by script */ }
  setTimeout(() => UI.openFarewell(), 250);
}
function openPause() { if (playing && !UI.stack.length) { Sound.play('ok'); UI.openPause(); } }
function placePlayerHome() { P.x = SPAWN.x * TS + 8; P.y = SPAWN.y * TS + 12; P.dir = 0; }

// ---------- Collision ----------
// Can the hero stand here? Once Tamsin has taught you, water is swimmable.
function heroSolid(tx, ty) {
  if (World.areaMap && inb(tx, ty) && !World.areaMap[idx(tx, ty)]) return true; // beyond every area
  if (!solidTile(tx, ty)) return false;
  if (!S || !S.canSwim || !inb(tx, ty)) return true;
  const i = idx(tx, ty), o = World.obj[i];
  return !(World.ground[i] === GND.WATER && World.bmap[i] < 0 && !(o && OBJ_INFO[o].solid));
}
function boxFree(x, y) {
  const l = x - 5, r = x + 4, t = y - 5, b = y - 1;
  return !(heroSolid(Math.floor(l / TS), Math.floor(t / TS)) || heroSolid(Math.floor(r / TS), Math.floor(t / TS)) ||
    heroSolid(Math.floor(l / TS), Math.floor(b / TS)) || heroSolid(Math.floor(r / TS), Math.floor(b / TS)));
}
function tryMove(dx, dy) {
  if (dx) {
    const nx = P.x + dx;
    if (boxFree(nx, P.y)) P.x = nx;
    else if (!dy) { if (boxFree(nx, P.y - 5)) P.y -= 0.8; else if (boxFree(nx, P.y + 5)) P.y += 0.8; }
  }
  if (dy) {
    const ny = P.y + dy;
    if (boxFree(P.x, ny)) P.y = ny;
    else if (!dx) { if (boxFree(P.x - 5, ny)) P.x -= 0.8; else if (boxFree(P.x + 5, ny)) P.x += 0.8; }
  }
}

// ---------- Unstuck ----------
function regionSize(sx, sy, cap) {
  const seen = new Set([idx(sx, sy)]), q = [[sx, sy]];
  for (let qi = 0; qi < q.length && seen.size < cap; qi++) {
    const [x, y] = q[qi];
    for (const [dx, dy] of DIRV) {
      const nx = x + dx, ny = y + dy;
      if (!inb(nx, ny) || seen.has(idx(nx, ny)) || solidTile(nx, ny)) continue;
      seen.add(idx(nx, ny)); q.push([nx, ny]);
    }
  }
  return seen.size;
}
function unstuck(home) {
  if (home) exitDungeon(true);
  P.kx = P.ky = 0; P.toolT = 0;
  if (!home) {
    const cx = Math.floor(P.x / TS), cy = Math.floor((P.y - 3) / TS);
    let best = null, bd = 1e9;
    for (let r = 0; r <= 12 && !best; r++) {
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || !inb(x, y) || solidTile(x, y)) continue;
        const d = (x - cx) ** 2 + (y - cy) ** 2;
        if (d < bd && regionSize(x, y, 80) >= 80) { bd = d; best = [x, y]; }
      }
    }
    if (best) { P.x = best[0] * TS + 8; P.y = best[1] * TS + 12; snapCamera(); UI.toast('You wriggle free!'); return; }
  }
  leaveInterior(true);
  if (inDungeon()) exitDungeon(true);
  if (inRealm()) leaveRealm(true);
  placePlayerHome(); snapCamera();
  UI.toast('You found your way back to the farmhouse.');
}

// ---------- Areas of Fernhollow ----------
// Walking from one area into the next fades the screen and moves the camera over
const heroArea = () => areaAt(Math.floor(P.x / TS), Math.floor((P.y - 3) / TS));
const curArea = () => (World.areaMap ? P.area || heroArea() : 0);
function checkArea() {
  const crossed = checkExits(); // walked off a cell along a road: into the next one
  const a = heroArea();
  if (!a || a === P.area) return;
  const was = P.area; P.area = a;
  if (crossed || was) { collectDrops(); critters = []; syncTame(); } // each cell has its own animals
  if (!was) return;
  enemies = enemies.filter(e => areaAt(Math.floor(e.x / TS), Math.floor(e.y / TS)) === a);
  flashFade(); snapCamera();
  UI.toast(World.cells[a].name);
}

// ---------- Bodies don't pass through each other ----------
// Villagers, the Vale's townsfolk and monsters push apart when they meet, so they walk around each
// other instead of through. The hero can't walk through monsters either (but a dive roll still goes
// through them). Heavy ones hold their ground: bosses, people standing at their posts, and the Test
// Range's dummy. Flying monsters only bump into other flyers. Each push only goes as far as the
// ground allows (walls, water and safe zones still stop it).
function separateBodies() {
  const B = [], near = (x, y) => Math.abs(x - P.x) < 30 * TS && Math.abs(y - P.y) < 22 * TS;
  if (World === OVERWORLD) for (const n of npcs) if (n.visible && near(n.x, n.y)) B.push({ k: 'npc', o: n, x: n.x, y: n.y, r: 5, st: MOB_STAB.npc });
  const fm = folkMapNow();
  if (fm) for (const f of folk) if (f.map === fm && !f.hidden && f.st !== 'dive' && near(f.px, f.py)) B.push({ k: 'folk', o: f, x: f.px, y: f.py, r: 5, st: MOB_STAB.npc, heavy: f.behave === 'stand' });
  if (playing && P.rollT <= 0) B.push({ k: 'hero', o: P, x: P.x, y: P.y, r: 5 });
  for (const e of enemies) if (!e.dead && e.fade > 0.5 && near(e.x, e.y)) B.push({ k: 'mob', o: e, x: e.x, y: e.y, r: e.boss ? e.rad || 10 : 5 * (e.scale || 1) + (e.rad || 0) * 0.5, st: stabilityOf(e), heavy: e.boss || e.dummy, fly: !!e.fly || (e.base || e.kind) === 'bat' });
  for (let a = 0; a < B.length; a++) for (let b = a + 1; b < B.length; b++) {
    const A = B[a], C = B[b];
    if (!!A.fly !== !!C.fly || (A.heavy && C.heavy)) continue;
    if ((A.k === 'hero' || C.k === 'hero') && (A.k === 'hero' ? C.k : A.k) !== 'mob') continue; // the hero only bumps into monsters
    let dx = C.x - A.x, dy = C.y - A.y, d = Math.hypot(dx, dy);
    const over = A.r + C.r - d;
    if (over <= 0) continue;
    if (d < 0.01) { const t = Math.random() * Math.PI * 2; dx = Math.cos(t); dy = Math.sin(t); d = 1; }
    // Monsters mostly stand their ground against the hero (you can't shove them across the room);
    // otherwise the steadier body gives less
    const push = Math.min(over, 3), ux = dx / d, uy = dy / d, sa = A.heavy ? 0 : C.heavy ? 1 : A.k === 'hero' ? 0.85 : C.k === 'hero' ? 0.15 : C.st / ((A.st || 8) + (C.st || 8)) || 0.5, sc = 1 - sa;
    bodyNudge(A, -ux * push * sa, -uy * push * sa); bodyNudge(C, ux * push * sc, uy * push * sc);
  }
}
function bodyNudge(b, mx, my) {
  if (!mx && !my) return;
  const o = b.o, ok = (x, y) => (b.k === 'npc' ? npcBoxFree(x, y) : b.k === 'folk' ? folkFree(o, x, y) : b.k === 'hero' ? boxFree(x, y) : enemyFree(o, x, y));
  if (b.k === 'folk') { if (ok(o.px + mx, o.py)) o.px += mx; if (ok(o.px, o.py + my)) o.py += my; b.x = o.px; b.y = o.py; }
  else { if (ok(o.x + mx, o.y)) o.x += mx; if (ok(o.x, o.y + my)) o.y += my; b.x = o.x; b.y = o.y; }
}

// ---------- Per-frame update ----------
function update(dt) {
  if (hitStop > 0) { hitStop -= dt; return; } // a blow just landed
  S.time += dt * MIN_PER_SEC;
  if (S.time >= nextDawnAt()) { newDay(false); return; }
  updatePlayer(dt);
  if (World.areaMap) checkArea(); // (the valley and the Vale are both made of cells)
  if (World === OVERWORLD) updateNPCs(dt);
  if (World === OVERWORLD || inRealm()) updateCritters(dt);
  if (inRealm()) updateRealm(dt);
  if (World.interior) updateInterior(dt);
  updateEnemies(dt);
  updateMagic(dt);
  separateBodies();
  updateShots(dt);
  if (inDungeon()) updateDungeon(dt);
  updateDrops(dt);
  updateFx(dt);
  for (const [k, v] of shakes) { if (v - dt <= 0) shakes.delete(k); else shakes.set(k, v - dt); }
  questT -= dt;
  if (questT <= 0) { questT = 0.5; checkQuests(); }
  hint = getInteract();
  followCamera(dt);
}

const ROAD = new Set([GND.PATH, GND.PLAZA, GND.BRIDGE]);
function spendSta(n) { S.sta = Math.max(0, S.sta - n); P.staDelay = 0.8; }
function updatePlayer(dt) {
  P.swimming = !!(S.canSwim && gAt(Math.floor(P.x / TS), Math.floor((P.y - 3) / TS)) === GND.WATER);
  if (P.swimming) P.sprinting = false;
  if (P.hurtT > 0) P.hurtT -= dt;
  if (P.useCD > 0) P.useCD -= dt;
  if (P.rollCD > 0) P.rollCD -= dt;
  if (P.staDelay > 0) P.staDelay -= dt;
  if (ST.hpRegen > 0 && S.hp > 0 && S.hp < S.maxHp && P.hurtT <= 0) S.hp = Math.min(S.maxHp, S.hp + ST.hpRegen * dt); // Constitution: slow healing
  if (Math.abs(P.kx) + Math.abs(P.ky) > 4) {
    // Thrown hard into a wall: bounce back off it
    const bx = Math.abs(P.kx) > 140 && !boxFree(P.x + P.kx * dt, P.y), by = Math.abs(P.ky) > 140 && !boxFree(P.x, P.y + P.ky * dt);
    if (bx) P.kx *= -STAB.bounce; if (by) P.ky *= -STAB.bounce;
    if (bx || by) { wallThud(P.x, P.y); Input.rumble(0.5, 80); }
    tryMove(P.kx * dt, P.ky * dt);
    const f = Math.pow(0.002, dt); P.kx *= f; P.ky *= f;
  } else P.kx = P.ky = 0;

  // Dive roll: a quick dash you can't be hurt during
  if (P.rollT > 0) {
    P.rollT -= dt;
    tryMove(P.rollVx * dt, P.rollVy * dt);
    P.blocking = P.sprinting = false;
    P.target = computeTarget();
    return;
  }
  let mx = Input.moveX, my = Input.moveY;
  updateHeroHex(dt);
  if (heroDazed()) mx = my = 0; // seeing stars
  if (heroFrog()) { mx *= 0.8; my *= 0.8; }
  if (P.toolT > 0) {
    P.toolT -= dt;
    if (!P.toolDone && P.toolT <= P.toolDur * 0.5) { P.toolDone = true; applyTool(P.toolId); }
  }
  let slow = P.toolT > 0 ? 0.85 : 1;
  if (P.queued && clock - P.queuedAt > 0.6) P.queued = 0; // a remembered press only lasts a moment
  if (P.swingT > 0) {
    P.swingT -= dt; slow = 0.8;
    if (!P.swingDone && P.swingT <= P.swingDur * (1 - COMBO_TIMING.hitAt)) { P.swingDone = true; weaponHit(); }
    if (P.queued && P.swingDone && P.swingT <= P.swingDur * COMBO_TIMING.chainAt && P.combo < COMBO.length - 1) { P.swingT = 0; attack(true); } // chain straight on
  } else if (P.queued && clock >= (P.comboReady || 0) && P.toolT <= 0 && P.rollT <= 0) attack(true);
  if (quake > 0 && !inDungeon()) quake = Math.max(0, quake - dt); // (underground, the dungeon calms the shaking)
  // Block: hold to raise your shield
  const wantBlock = Input.blockHeld() && P.toolT <= 0 && P.swingT <= 0;
  if (wantBlock && !S.equip.shield) UI.toastOnce('Equip a shield to block (Bag → Hero).');
  P.blocking = wantBlock && !!S.equip.shield && S.sta > 0;
  if (P.blocking) slow = 0.45;
  if (P.charging) slow *= 0.5; // gathering a heavy blow

  const m = Math.hypot(mx, my);
  P.sprinting = Input.sprintHeld() && m > 0.3 && !P.blocking && P.swingT <= 0 && S.sta > 0 && !P.swimming;
  if (m > 0.12) {
    P.moveDir = Math.abs(mx) > Math.abs(my) ? (mx < 0 ? 2 : 3) : (my < 0 ? 1 : 0);
    if (!cursorAim()) P.dir = P.moveDir;
    const onRoad = ROAD.has(gAt(Math.floor(P.x / TS), Math.floor((P.y - 3) / TS)));
    const sp = 82 * ST.speed * Math.min(1, m) * slow * (onRoad ? 1.25 : 1) * (P.sprinting ? 1.6 : 1) * (inDungeon() ? P.terrainMul || 1 : 1) * (P.swimming ? 0.55 : 1);
    tryMove(mx / Math.max(m, 1) * sp * dt, my / Math.max(m, 1) * sp * dt);
    const backward = (P.moveDir ^ 1) === P.dir; // walking away from where you're looking
    P.moving = true; P.animT += dt * 8 * Math.max(0.6, Math.min(1, m)) * (P.sprinting ? 1.5 : 1) * (backward ? 0.75 : 1); P.frame = Math.floor(P.animT) % 4;
    if (P.sprinting) {
      spendSta(20 * dt); P.staDelay = 0.6;
      P.dustT -= dt;
      if (P.dustT <= 0) { P.dustT = 0.09; parts.push({ x: P.x + (Math.random() - 0.5) * 6, y: P.y - 1, vx: -mx * 20, vy: -8, g: 0, life: 0.35, t: 0, c: 'rgba(220,200,160,.8)', s: 2 }); }
    }
  } else { P.moving = false; P.frame = 0; P.animT = 0; }
  // With a mouse over the game, the hero always faces the cursor
  if (cursorAim()) {
    const rect = canvas.getBoundingClientRect(), wx = (Input.mouse.x - rect.left) / SCALE + cam.x, wy = (Input.mouse.y - rect.top) / SCALE + cam.y;
    const dx = wx - P.x, dy = wy - (P.y - 10);
    if (Math.abs(dx) + Math.abs(dy) > 4) P.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
  }
  // Controller right stick: aim, and attack while it's held (twin-stick style)
  const rs = Math.hypot(Input.pad.rx, Input.pad.ry);
  if (Input.mode === 'pad' && rs > 0.5) {
    P.dir = Math.abs(Input.pad.rx) > Math.abs(Input.pad.ry) ? (Input.pad.rx < 0 ? 2 : 3) : (Input.pad.ry < 0 ? 1 : 0);
    if (P.swingT <= 0 && P.toolT <= 0 && !P.blocking && weaponId()) attack(true);
  }
  // Stamina comes back when you're not spending it
  if (P.staDelay <= 0 && !P.sprinting && !P.blocking) S.sta = Math.min(S.maxSta, S.sta + 30 * dt);

  if (Settings.god) { S.sta = S.maxSta; S.energy = S.maxEnergy; S.hp = S.maxHp; S.water = S.canMax; }
  // Hold-to-repeat for tools, seeds and the spellbook
  const it = S.inv[S.sel], wpnInHand = !!(it && isGear(it.id) && GEAR[it.id].slot === 'weapon');
  if (Input.useHeld()) {
    P.holdT += dt;
    if (P.holdT > 0.28 && it && it.id === 'spellbook') castSpell(true); // hold to keep casting
    else if (P.holdT > 0.28 && P.toolT <= 0 && P.swingT <= 0 && P.useCD <= 0 && it && ['tool', 'seed', 'place'].includes(ITEMS[it.id].cat)) useItem();
  } else P.holdT = 0;
  // Holding attack (or use, with a weapon in hand) charges the heavy blow
  const atkDown = Input.attackHeld() || (wpnInHand && Input.useHeld());
  if (atkDown) P.atkHold += dt; else P.atkHold = 0;
  updateCharge(dt, atkDown);
  P.target = computeTarget();
}

const cursorAim = () => Input.mode === 'kb' && Input.mouse.over;
// God mode: jump to a tile (or the nearest open spot to it)
function teleportTo(tx, ty) {
  for (let r = 0; r < 12; r++) for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) {
    if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) !== r || !inb(x, y) || solidTile(x, y)) continue;
    P.x = x * TS + 8; P.y = y * TS + 12; P.kx = P.ky = 0; P.rollT = 0; snapCamera(); return true;
  }
  return false;
}
// God mode: set the clock. Hours before dawn count as the end of tonight.
function setHour(h) {
  let t = h * 60;
  if (t < DAWN[S.season]) t += 24 * 60;
  S.time = Math.min(t, nextDawnAt() - 1);
}
// Attacks go in 8 directions: toward the mouse or right stick, else the way you're moving,
// else the last way you attacked or faced.
const DIR_ANG = [Math.PI / 2, -Math.PI / 2, Math.PI, 0]; // down, up, left, right
const snap8 = a => Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
const dirOfAngle = a => { const c = Math.cos(a), s = Math.sin(a); return Math.abs(c) > Math.abs(s) + 0.01 || Math.abs(Math.abs(c) - Math.abs(s)) < 0.02 ? (c < 0 ? 2 : 3) : (s < 0 ? 1 : 0); };
function attackAngle() {
  if (Input.mode === 'pad' && Math.hypot(Input.pad.rx, Input.pad.ry) > 0.4) return snap8(Math.atan2(Input.pad.ry, Input.pad.rx));
  if (cursorAim()) {
    const rect = canvas.getBoundingClientRect(), wx = (Input.mouse.x - rect.left) / SCALE + cam.x, wy = (Input.mouse.y - rect.top) / SCALE + cam.y;
    return snap8(Math.atan2(wy - (P.y - 10), wx - P.x));
  }
  if (Math.hypot(Input.moveX, Input.moveY) > 0.3) return snap8(Math.atan2(Input.moveY, Input.moveX));
  if (P.aimA != null && dirOfAngle(P.aimA) === P.dir) return P.aimA;
  return DIR_ANG[P.dir];
}
// ---------- The attack combo ----------
// Three swings chain together: a slash, a backslash the other way, then a wider, heavier finisher.
// Press attack again before the chain lapses (or during a swing: the press is remembered) to go on
// to the next swing. Each swing steps you forward a little; hits freeze the action for a moment and
// push you back a touch; the finisher shakes the screen.
const COMBO = [
  { speed: 0.7, dmg: 1, reach: 1, knock: 1, sta: 6, lunge: 55, sweep: 1 },        // slash
  { speed: 0.7, dmg: 1.1, reach: 1, knock: 1, sta: 6, lunge: 55, sweep: -1 },     // backslash
  { speed: 1.05, dmg: 1.7, reach: 1.25, knock: 1.9, sta: 10, lunge: 130, sweep: 1.4 }, // finisher
];
// COMBO[n].speed: that swing's length, times the weapon's swing time. COMBO_TIMING (the Test Range
// can change all of these while you play):
//   speed      every swing's length is also multiplied by this (smaller = faster attacks)
//   window     seconds after a swing during which the next press continues the chain
//   recover    seconds after a finisher before a new chain can start
//   hitAt      how far into a swing the blow lands (0-1)
//   chainAt    once the blow has landed, how much of the swing may still be left when the next
//              swing cuts in (the rest is follow-through, which a fresh press skips)
//   hitStop    how long the action freezes when a blow lands (finisher: hitStopFin), in seconds
//   recoil     how hard a landed blow pushes you back (finisher: recoilFin)
const COMBO_TIMING = { speed: 1.35, window: 0.42, recover: 0.24, hitAt: 0.35, chainAt: 0, hitStop: 0.035, hitStopFin: 0.2, recoil: 45, recoilFin: 85 }; // tuned in the Test Range

// ---------- Stability: who gets pushed when a melee blow lands ----------
// Every fighter has a stability: how hard it is to shove. When a melee blow lands, the attacker's and
// the defender's stability are compared, and the steadier one moves less. At equal stability both get
// the normal knockback (the tuned amounts). Hit something much steadier and it barely moves while you
// bounce off it; hit something much lighter and it flies while you hardly feel a thing.
// Walls, cliffs, rocks, trees and other hard things count as very steady: swing into one and it throws
// you back, and anything knocked into one bounces off it.
//   hero      the hero's stability before gear (Strength adds ATTRS.str.per.stab a level, gear its stab)
//   block     extra stability while blocking, times the shield's block (a 90% shield: +18)
//   wall      a hard surface's stability
//   minMul / maxMul   the least and most a clash can scale a push
//   contact   how hard a monster is thrown back when its body-blow lands on you (times the clash)
//   bounce    how much speed is kept when something knocked flying hits a wall (it comes back that way)
const STAB = { hero: 10, block: 20, wall: 60, minMul: 0.2, maxMul: 2, contact: 80, bounce: 0.5 };
const MOB_STAB = { slime: 4, dslime: 5, wisp: 3, bat: 2, wolf: 8, goblin: 8, skeleton: 10, rockslime: 16, mimic: 18, dummy: 10, npc: 10 };
function stabilityOf(c) {
  if (c === P) return ST.stab + (P.blocking ? STAB.block * ST.block : 0);
  if (c.stab != null) return c.stab; // set by hand (the Test Range's dummy)
  let s = MOB_STAB[c.dummy ? 'dummy' : c.base || c.kind] ?? 8;
  if (c.high) s *= 1.5; // crag wolves
  if (c.champ) s *= 1.5;
  if (c.boss) s = s * (c.scale || 1) + 20; // bosses and great guardians: big and planted
  s += (c.tier || 0) * 2; // deeper monsters are sturdier
  if (c.frozen > 0) s *= 1.5; // frozen solid
  return s;
}
// How much each side of a clash is pushed, times the normal amount: { def, att }
function clash(att, def) {
  const a = Math.max(1, att), d = Math.max(1, def), f = v => clamp(v, STAB.minMul, STAB.maxMul);
  return { def: f(2 * a / (a + d)), att: f(2 * d / (a + d)) };
}
// A hard surface: walls, cliffs, and solid things that aren't soft (bushes and thick leaves give)
function hardTile(tx, ty) {
  if (!inb(tx, ty)) return true;
  const i = idx(tx, ty), g = World.ground[i], o = World.obj[i];
  if (g === GND.CLIFF || g === GND.DWALL || g === GND.IWALL) return true;
  return !!(o && OBJ_INFO[o].solid && o !== OB.BUSH && o !== OB.DENSE);
}
// Something flying from a blow hits a wall: it bounces back off it (with a thud if it was going fast)
function wallThud(x, y) { burst(x, y - 4, '#c8b89a', 6); Sound.play('lidclose'); }

// ---------- Combat feel: read the monster, punish the opening ----------
// Monsters show their attacks before they make them. An everyday attack is quick: the monster stops,
// shakes and flashes white, then strikes in a straight line you can roll through or step out of.
// Every so often (every `powerCD` seconds or so) it saves up for a POWER MOVE instead: a longer
// wind-up with a "!" over its head, and something much nastier (see strike() below). After any
// attack it rests for a moment: that rest is your chance to hit it. A monster's body only hurts
// during its strike; bosses still hurt to touch.
// A blow that lands during an everyday wind-up or strike staggers a light monster and cancels the
// attack. Steady monsters (stability of at least `armor`) shrug it off, and so does anything in the
// middle of a power move. Only the charged heavy blow breaks through those.
// Keep holding attack after a swing to charge a heavy blow. Let go once it flashes and you dash
// through with it. Melee hits give back a little mana. The Test Range can change all of these.
//   windup    seconds an everyday attack is signalled (mimics and champions are quicker)
//   powerWind seconds a power move is signalled, with the "!"
//   powerCD   about how many seconds between a monster's power moves
//   powerDmg  a power move's damage, times an everyday hit
//   rest      seconds a monster rests after a strike (twice as long after a power move)
//   touch     1: monsters hurt to touch, as they used to; 0: only their strikes hurt
//   stagger   seconds a light monster is stunned when a blow interrupts its attack
//   armor     the stability at which a monster can't be interrupted
//   charge    seconds of holding to charge the heavy blow
//   heavyDmg, heavyKnock, heavyLunge, heavySta   the heavy blow's damage and knockback (times a
//             normal hit), how far it dashes you, and its stamina cost
//   manaHit   mana each landed swing gives back (the heavy blow gives twice as much)
//   shake     screen shake on every landed blow
//   hurtStop  how long the action freezes when you're hit
//   rollCD    seconds between rolls
const COMBAT = { windup: 0.35, powerWind: 0.85, powerCD: 7, powerDmg: 1.8, rest: 0.6, touch: 0, stagger: 0.45, armor: 14, charge: 0.45, heavyDmg: 2.6, heavyKnock: 2.4, heavyLunge: 240, heavySta: 16, manaHit: 3, shake: 0.06, hurtStop: 0.08, rollCD: 0.42 };
const HEAVY = { speed: 1.0, reach: 1.45, sweep: 1.7 }; // the heavy blow's swing: its length, reach and arc
const swingC = () => (P.heavy ? { ...HEAVY, dmg: COMBAT.heavyDmg, knock: COMBAT.heavyKnock } : COMBO[P.combo || 0]);
// The power moves, by monster:
//   slimes, rock slimes  LEAP: a high jump onto the spot marked on the ground, landing in a shockwave
//   mimics               FRENZY: three snapping pounces in a row
//   wolves               SAVAGE LUNGE: a faster, longer lunge, then a second one
//   goblins              CHARGE: a long headlong rush; running into a wall stuns it
//   bats                 SCREECH: a ring of sound waves in every direction
//   wisps                SPIRIT VOLLEY: a fan of five orbs
//   skeletons            BONE VOLLEY: a fan of five bones instead of one
const POWER_NAME = { slime: 'leap', dslime: 'leap', rockslime: 'leap', mimic: 'frenzy', wolf: 'savage', goblin: 'charge', bat: 'screech', wisp: 'volley', skeleton: 'volley' };
const baseDmg = e => e.dmg || (ENEMY[e.kind] && ENEMY[e.kind].dmg) || 1;
// Does this monster's next attack become a power move? (each one has its own cooldown)
function rollPower(e) {
  if (e.pcd == null) e.pcd = 2 + Math.random() * COMBAT.powerCD * 0.6; // the first one comes a little sooner
  if (e.dummy || !POWER_NAME[e.base || e.kind] || e.pcd > 0 || Math.random() < 0.35) return false;
  e.pcd = COMBAT.powerCD * (0.7 + Math.random() * 0.6);
  return true;
}
// A monster starts winding up an attack. kind: 'pounce' (slimes, mimics), 'lunge' (wolves,
// goblins), 'dive' (bats) or 'dash' (wisps).
function windUp(e, kind) {
  e.power = rollPower(e);
  e.frenzy = e.power ? ({ mimic: 2, wolf: 1 }[e.base || e.kind] || 0) : 0; // follow-up strikes
  e.wind = e.windMax = (e.power ? COMBAT.powerWind : COMBAT.windup) * (e.kind === 'mimic' || e.champ ? 0.7 : 1) * (e.high ? 0.8 : 1);
  e.atkKind = kind; e.aimA = Math.atan2(P.y - e.y, P.x - e.x); e.run = false;
  if (e.power) Sound.play(kind === 'lunge' ? (e.kind === 'wolf' ? 'howl' : 'goblin') : 'blip');
}
// The next strike of a power move that has several (a mimic's frenzy, a wolf's second lunge)
function followUp(e) { e.frenzy--; e.wind = e.windMax = 0.2; e.aimA = Math.atan2(P.y - e.y, P.x - e.x); }
// A monster's shot (overworld monsters have no dmg of their own, so it's worked out here)
function monShot(e, a, sp, c, mul = 1) {
  shots.push({ x: e.x, y: e.y - 6 * (e.scale || 1), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: Math.max(1, Math.round(baseDmg(e) * mul)), life: 3, rot: 0, c, blob: true, by: e.name });
}
// The wind-up is over: the monster commits to the line it was facing
function strike(e) {
  const a = e.aimA, d = dist(e.x, e.y, P.x, P.y), kk = e.base || e.kind, pw = e.power, rest = COMBAT.rest * (pw ? 2 : 1);
  e.face = Math.cos(a) > 0 ? 1 : -1;
  e.pmul = pw ? COMBAT.powerDmg : 1;
  if (e.atkKind === 'pounce') {
    if (pw && kk !== 'mimic') { // LEAP: up and over, onto the spot where you stood
      const tx = P.x, ty = P.y, T = 0.6;
      e.mark = { x: tx, y: ty }; e.leaping = true; e.air = true;
      e.hop = e.strike = T; e.vx = (tx - e.x) / T; e.vy = (ty - e.y) / T;
      e.t = T + rest + Math.random() * 0.4;
      Sound.play('slime'); return;
    }
    const mim = kk === 'mimic', sp = clamp(d / 0.32 + 30, 90, mim ? (pw ? 230 : 200) : kk === 'rockslime' ? 130 : 165);
    e.hop = e.strike = 0.32; e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp;
    e.t = 0.32 + (e.frenzy > 0 ? 0 : rest) + Math.random() * 0.4;
    Sound.play(mim ? 'lid' : 'slime');
  } else if (e.atkKind === 'lunge') {
    const charge = pw && kk === 'goblin', T = charge ? 0.8 : pw ? 0.45 : 0.35;
    e.lunge = e.strike = T; e.lungeA = a; e.lmul = charge ? 1.6 : pw ? 1.35 : 1; e.cd = T + rest + 0.7;
    Sound.play('swing');
  } else if (pw) { // SCREECH (bats) or SPIRIT VOLLEY (wisps): they keep their distance and fire
    if (kk === 'bat') { const o = Math.random() * Math.PI; for (let k = 0; k < 10; k++) monShot(e, o + k / 10 * Math.PI * 2, 85, '#c8a8ff', 0.8); Sound.play('flap'); }
    else { for (let k = -2; k <= 2; k++) monShot(e, a + k * 0.24, 105, '#b8a4ff', 0.8); Sound.play('magic'); }
    e.cd = rest + 0.8; e.strike = 0;
  } else { // a bat's dive or a wisp's dash
    const sp = e.atkKind === 'dive' ? 175 : 135;
    e.strike = 0.3; e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; e.cd = 0.3 + rest + 0.6;
    Sound.play(e.atkKind === 'dive' ? 'flap' : 'swing');
  }
}
// A leap comes down: a shockwave all around where it lands
function slam(e) {
  const r = (e.kind === 'rockslime' ? 30 : 24) * (e.scale || 1);
  e.leaping = e.air = false; e.mark = null; e.wave = { t: 0, r }; e.strike = 0;
  quake = Math.max(quake, 0.2); Sound.play('break'); Input.rumble(0.4, 90);
  burst(e.x, e.y - 2, e.kind === 'rockslime' ? '#9a9aa8' : '#8ad86a', 12);
  if (dist(e.x, e.y, P.x, P.y) < r && P.rollT > 0) dodged(e, monDiff(e), true);
  else if (dist(e.x, e.y, P.x, P.y) < r && P.hurtT <= 0) hurtPlayer(Math.round(baseDmg(e) * COMBAT.powerDmg), e, true);
}
// A dive roll that carried you through an attack: Dexterity XP, once per attack per roll
function dodged(src, diff, big) {
  if (src.dodgedBy === P.rollId) return;
  src.dodgedBy = P.rollId;
  attrXP('dex', XP_SOURCES.dodge[1] * (big ? 2 : 1), diff, P.x, P.y - 34);
}
// Is this monster dangerous to touch right now?
const strikingNow = e => e.boss || e.strike > 0 || COMBAT.touch >= 1;
let hitStop = 0; // the moment the action freezes when a blow lands
function attack(quiet) {
  if (P.swimming) { if (!quiet) UI.toastOnce("You can't fight while swimming."); return; }
  if (heroFrog() || heroDazed()) { if (!quiet) UI.toastOnce(heroFrog() ? "Frogs can't fight. Ribbit." : "You're seeing stars!"); return; }
  if (P.swingT > 0) { P.queued = Math.min(2, (P.queued | 0) + 1); P.queuedAt = clock; return; } // remembered (up to two presses ahead)
  if (P.rollT > 0) { P.queued = 1; P.queuedAt = clock; return; } // attack straight out of a roll
  if (P.toolT > 0 || P.blocking) return;
  if (clock < (P.comboReady || 0)) { P.queued = 1; P.queuedAt = clock; return; } // catching your breath after a finisher
  const wid = weaponId();
  if (!wid) { if (!quiet) UI.toastOnce('Put a weapon on your hotbar to fight.'); return; }
  recalcStats(); P.swingId = wid;
  const step = clock < (P.comboUntil || 0) && P.combo < COMBO.length - 1 ? P.combo + 1 : 0, C = COMBO[step];
  if (S.sta < C.sta) { if (!quiet) { Sound.play('error'); UI.toastOnce("You're out of stamina. Catch your breath!"); } return; }
  spendSta(C.sta);
  P.combo = step; P.heavy = false; P.queued = Math.max(0, (P.queued | 0) - 1);
  P.swingA = P.aimA = attackAngle(); P.dir = dirOfAngle(P.swingA);
  P.swingT = P.swingDur = Math.max(0.05, ST.swing * C.speed * COMBO_TIMING.speed); P.swingDone = false;
  P.comboUntil = clock + P.swingDur + COMBO_TIMING.window;
  if (step === COMBO.length - 1) P.comboReady = clock + P.swingDur + COMBO_TIMING.recover;
  P.kx += Math.cos(P.swingA) * C.lunge; P.ky += Math.sin(P.swingA) * C.lunge; // step into it
  Sound.play(step === 2 ? 'crit' : 'swing');
  if (inDungeon() && hasBoon('starseed')) fireBolt();
}
// ---------- The charged heavy blow ----------
// Keep holding attack (or the use button with a weapon in hand) once a swing is over. The hero
// slows and gathers power; at full charge the weapon flashes. Let go then to dash forward with a
// wide, heavy blow. Let go early and nothing happens. Rolling cancels the charge.
function updateCharge(dt, down) {
  const can = down && P.atkHold > 0.2 && P.swingT <= 0 && P.toolT <= 0 && P.rollT <= 0 && !P.blocking && !P.swimming && !heroFrog() && !heroDazed() && weaponId();
  if (can) {
    if (!P.charging) { P.charging = true; P.charge = 0; P.queued = 0; }
    P.charge += dt;
    if (!P.charged && P.charge >= COMBAT.charge) {
      P.charged = true; Sound.play('clink'); Input.rumble(0.3, 60);
      const a = attackAngle(); burst(P.x + Math.cos(a) * 8, P.y - 12 + Math.sin(a) * 6, '#ffffff', 6);
    }
  } else if (P.charging) {
    const go = P.charged && !down;
    P.charging = P.charged = false; P.charge = 0;
    if (go) heavyAttack();
  }
}
function heavyAttack() {
  const wid = weaponId();
  if (!wid) return;
  if (S.sta < COMBAT.heavySta * 0.5) { Sound.play('error'); UI.toastOnce("You're out of stamina. Catch your breath!"); return; }
  spendSta(COMBAT.heavySta);
  recalcStats(); P.swingId = wid; P.heavy = true; P.combo = 0; P.queued = 0;
  P.swingA = P.aimA = attackAngle(); P.dir = dirOfAngle(P.swingA);
  P.swingT = P.swingDur = Math.max(0.1, ST.swing * HEAVY.speed * COMBO_TIMING.speed); P.swingDone = false;
  P.comboUntil = 0; P.comboReady = clock + P.swingDur + COMBO_TIMING.recover;
  P.kx = Math.cos(P.swingA) * COMBAT.heavyLunge; P.ky = Math.sin(P.swingA) * COMBAT.heavyLunge; // dash into it
  Sound.play('crit'); Sound.play('swing'); Input.rumble(0.5, 90);
  for (let k = 0; k < 6; k++) parts.push({ x: P.x + (Math.random() - 0.5) * 6, y: P.y - 1, vx: -Math.cos(P.swingA) * 40 + (Math.random() - 0.5) * 30, vy: -Math.sin(P.swingA) * 40 - 8, g: 0, life: 0.35, t: 0, c: 'rgba(220,200,160,.8)', s: 2 });
}
function roll() {
  if (P.swimming) return;
  if (P.rollT > 0 || P.rollCD > 0 || P.toolT > 0) return;
  const base = inDungeon() && hasBoon('feather') ? 9 : 18, fast = base === 9 ? 1.25 : 1, cost = Math.round(base * ST.rollSta); // Dexterity: cheaper rolls
  if (S.sta < cost) { Sound.play('error'); UI.toastOnce("You're out of stamina. Catch your breath!"); return; }
  spendSta(cost);
  let mx = Input.moveX, my = Input.moveY;
  if (Math.hypot(mx, my) < 0.2) [mx, my] = DIRV[P.dir];
  const m = Math.hypot(mx, my) || 1;
  P.rollVx = mx / m * 210 * fast; P.rollVy = my / m * 210 * fast;
  P.rollT = P.rollDur = 0.34; P.rollCD = COMBAT.rollCD; P.swingT = 0; P.kx = P.ky = 0; P.rollId = (P.rollId || 0) + 1; P.combo = 0; P.comboUntil = 0; P.queued = 0;
  P.heavy = P.charging = P.charged = false; P.charge = 0;
  P.dir = Math.abs(mx) > Math.abs(my) ? (mx < 0 ? 2 : 3) : (my < 0 ? 1 : 0);
  Sound.play('roll');
  burst(P.x, P.y - 2, 'rgba(220,200,160,.9)', 6);
}

function computeTarget(useMouse) {
  const m = Input.mouse, ptx = Math.floor(P.x / TS), pty = Math.floor((P.y - 5) / TS);
  if (Input.mode === 'kb' && m.over && (useMouse || clock - m.t < 2.5)) {
    const rect = canvas.getBoundingClientRect();
    const wx = (m.x - rect.left) / SCALE + cam.x, wy = (m.y - rect.top) / SCALE + cam.y;
    const tx = Math.floor(wx / TS), ty = Math.floor(wy / TS);
    if (Math.max(Math.abs(tx - ptx), Math.abs(ty - pty)) <= 1) return [tx, ty];
  }
  const [dx, dy] = DIRV[P.dir];
  return [Math.floor((P.x + dx * 13) / TS), Math.floor((P.y - 5 + dy * 13) / TS)];
}
function faceTile(tx, ty) {
  const dx = tx * TS + 8 - P.x, dy = ty * TS + 8 - (P.y - 6);
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
  P.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
}

// ---------- Actions ----------
const Game = {
  handle(e) {
    if (!playing) return;
    switch (e.a) {
      case 'use': if (e.mouse) { P.target = computeTarget(true); faceTile(...P.target); } useItem(); break;
      case 'interact': if (e.mouse) { P.target = computeTarget(true); faceTile(...P.target); hint = getInteract(); } if (hint && P.toolT <= 0) hint.run(); break;
      case 'attack': attack(); break;
      case 'cast': castSpell(); break;
      case 'spellNext': nextSpell(1); break;
      case 'spellPrev': nextSpell(-1); break;
      case 'roll': case 'back': roll(); break;
      case 'bomb': lightBomb(); break;
      case 'zoomIn': zoomBy(1); break;
      case 'zoomOut': zoomBy(-1); break;
      case 'god': // playtesting shortcut
        Settings.god = !Settings.god; saveSettings();
        Sound.play(Settings.god ? 'magic' : 'ok'); UI.toast(Settings.god ? 'God mode ON (press G to turn it off)' : 'God mode OFF');
        break;
      case 'menu': openPause(); break;
      case 'inventory': Sound.play('ok'); UI.openInventory('items'); break;
      case 'hero': Sound.play('ok'); UI.openInventory('hero'); break;
      case 'map': Sound.play('ok'); UI.openMap(); break;
      case 'hotPrev': selectSlot((S.sel + 11) % 12); break;
      case 'hotNext': selectSlot((S.sel + 1) % 12); break;
      default: if (e.a.startsWith('hot')) selectSlot(+e.a.slice(3));
    }
  },
};

function useItem() {
  { const w = S.inv[S.sel]; if (w && isGear(w.id) && GEAR[w.id].slot === 'weapon') { attack(); return; } } // weapons: straight into the combo, even mid-swing
  { const w = S.inv[S.sel]; if (w && w.id === 'spellbook') { castSpell(); return; } } // the spellbook: cast where you aim
  if (P.swimming) { UI.toastOnce("You can't use that while swimming."); return; }
  if (heroFrog()) { UI.toastOnce("Frogs can't use tools. Ribbit."); return; }
  if (P.toolT > 0 || P.useCD > 0 || P.rollT > 0 || P.swingT > 0 || P.blocking) return;
  const it = S.inv[S.sel];
  if (!it) return;
  const d = ITEMS[it.id], [tx, ty] = P.target;
  if (d.cat === 'gear' && GEAR[it.id].slot === 'weapon') { attack(); return; }
  if (d.cat === 'gear') { P.useCD = 0.3; equipFrom(S.sel); return; }
  if (d.cat === 'tool') {
    const cost = { hoe: 2, can: 1, axe: 2, pick: 2 }[it.id];
    if (S.energy < cost) { Sound.play('error'); UI.toastOnce("You're too tired. Eat something or get some sleep."); return; }
    S.energy = Math.max(0, S.energy - cost * ST.hunger); // Constitution: tools wear you out less
    P.toolId = it.id; P.toolT = P.toolDur = 0.32 * ST.toolMul; P.toolDone = false; // Strength: tools swing faster
    Sound.play('swing');
    return;
  }
  P.useCD = 0.16;
  if (d.cat === 'seed') return plantSeed(tx, ty, it);
  if (d.place) return placeObj(tx, ty, it);
  if (it.id === 'dust') return useDust(tx, ty);
  if (it.id === 'bomb') { lightBomb(); P.useCD = 0.4; return; }
  if (it.id === 'dkey') { UI.toastOnce('Walk up to a locked door in Moonfall Depths to use a key.'); return; }
  if (it.id === 'rope') { if (inDungeon()) { removeAt(S.sel, 1); exitDungeon(); } else UI.toastOnce('Escape Ropes only work in Moonfall Depths.'); return; }
  if (d.food) return eat(it);
  P.useCD = 0.6;
  UI.toastOnce('Ship this in the Market Crate, sell it at a shop, or give it to a villager.');
}

function applyTool(id) {
  const [tx, ty] = P.target;
  if (!inb(tx, ty)) return;
  const i = idx(tx, ty), g = World.ground[i], o = World.obj[i];
  if (id === 'can') {
    if (g === GND.WATER) { S.water = S.canMax; Sound.play('water'); floatText(tx * TS + 8, ty * TS, 'Refilled!', '#a8e0ff'); burst(tx * TS + 8, ty * TS + 8, '#7ab8ff', 8); invChanged(); return; }
    if (S.water <= 0) { Sound.play('error'); UI.toastOnce('Your watering can is empty. Refill it at a pond or the river.'); return; }
    S.water--; Sound.play('water'); burst(tx * TS + 8, ty * TS + 10, '#7ab8ff', 6);
    if (g === GND.TILLED) { const c = World.crops.get(i); if (c && !World.wet[i] && !c.ready) attrXP('dex', XP_SOURCES.water[1], cropDiff(c.id), tx * TS + 8, ty * TS); World.wet[i] = 1; } // watering a thirsty crop: Dexterity
    invChanged();
    return;
  }
  if (World.bmap[i] >= 0) { Sound.play('clink'); return; }
  if (o) { hitObj(tx, ty, id); return; }
  if (id === 'hoe') {
    if (g === GND.TILLED) return;
    if (!inFarm(tx, ty)) { Sound.play('clink'); UI.toastOnce('This ground is too wild to farm. Till the soil on your farm.'); return; }
    if (g === GND.GRASS || g === GND.PATH || g === GND.SAND) { World.ground[i] = GND.TILLED; Sound.play('hoe'); burst(tx * TS + 8, ty * TS + 10, '#8a6240', 6); attrXP('str', XP_SOURCES.hoe[1], 3, tx * TS + 8, ty * TS); } // hoeing: Strength
    return;
  }
  if (id === 'pick' && g === GND.TILLED && !World.crops.has(i)) { World.ground[i] = GND.GRASS; World.wet[i] = 0; Sound.play('hoe'); return; }
  if (id === 'axe' || id === 'pick') Sound.play('clink');
}

function hitObj(tx, ty, tool) {
  const i = idx(tx, ty), o = World.obj[i], inf = OBJ_INFO[o];
  if (!inf || inf.forage) return;
  if (!inf.hp) { Sound.play('clink'); return; }
  if (inRealm() && (o === OB.FENCE || o === OB.LANTERN || o === OB.CRATES)) { Sound.play('clink'); UI.toastOnce("That isn't yours."); return; }
  if (!World.dungeon && !World.realm && RANCH && inRect(RANCH, tx, ty) && (o === OB.FENCE || o === OB.NEST || o === OB.NESTEGG)) { Sound.play('clink'); UI.toastOnce('That belongs to Marigold.'); return; }
  if (!(inf.tool === tool || (inf.tool === 'any' && tool !== 'can'))) { Sound.play('clink'); shakes.set(i, 0.15); UI.toastOnce(`You need ${TOOL_NAMES[inf.tool]} for that.`); return; }
  const hp = Settings.onehit ? 0 : (World.hp.get(i) ?? inf.hp) - (tool === 'sword' ? 1 : ST.toolPow);
  shakes.set(i, 0.22);
  Sound.play(tool === 'axe' ? 'chop' : tool === 'pick' ? 'pick' : 'swing');
  burst(tx * TS + 8, ty * TS + 8, inf.pc, 5);
  Input.rumble(0.25, 50);
  if (hp > 0) { World.hp.set(i, hp); return; }
  breakObj(tx, ty);
}
function breakObj(tx, ty) {
  const i = idx(tx, ty), o = World.obj[i], inf = OBJ_INFO[o];
  World.hp.delete(i);
  const ox = OBJ_XP[{ [OB.OAK]: 'tree', [OB.PINE]: 'tree', [OB.STUMP]: 'stump', [OB.ROCK]: 'rock', [OB.ORE]: 'ore', [OB.CRYSTAL]: 'crystal', [OB.BOULDER]: 'boulder', [OB.BUSH]: 'bush', [OB.TWIG]: 'twig', [OB.WEED]: 'weed', [OB.DARKORE]: 'darkore' }[o]];
  if (ox) attrXP('str', ox[0], Math.max(ox[1], inDungeon() ? DUN.floor : 0), tx * TS + 8, ty * TS - 4); // chopping and mining: Strength
  const extra = luckRoll('yield'); // Luck: now and then, one more
  World.obj[i] = inf.becomes || 0;
  if (inf.give) dropItem(inf.give, 1 + (extra ? 1 : 0), tx * TS + 8, ty * TS + 8);
  (inf.drops || []).forEach(([id, a, b], k) => { const n = ri(a, b) + (extra && !inf.give && !k ? 1 : 0); if (n > 0) dropItem(id, n, tx * TS + 8, ty * TS + 8); });
  if (inf.gems) { dropItem(Math.random() < (DUN.floor >= 10 ? 0.45 : 0.15) ? 'sapphire' : 'ruby', 1, tx * TS + 8, ty * TS + 8); attrXP('str', OBJ_XP.gem[0], Math.max(OBJ_XP.gem[1], DUN.floor)); addLuck(PROG.luck.bump.gem); }
  Sound.play('break');
  burst(tx * TS + 8, ty * TS + 6, inf.pc, 12);
}

function plantSeed(tx, ty, it) {
  const i = idx(tx, ty);
  if (!inb(tx, ty) || World.ground[i] !== GND.TILLED) { UI.toastOnce('Seeds need tilled soil. Use your hoe on your farm first.'); return; }
  if (World.crops.has(i) || World.obj[i]) return;
  const cid = ITEMS[it.id].crop, c = CROPS[cid];
  if (!c.seasons.includes(S.season)) { Sound.play('error'); UI.toastOnce(`${c.name} won't grow in ${SEASONS[S.season]}.`); return; }
  World.crops.set(i, { id: cid, age: 0, ready: false });
  removeAt(S.sel, 1);
  attrXP('cha', XP_SOURCES.plant[1], cropDiff(cid), tx * TS + 8, ty * TS); // planting: Charisma
  Sound.play('plant');
  burst(tx * TS + 8, ty * TS + 12, '#5a3b22', 4);
}
function placeObj(tx, ty, it) {
  if (inDungeon()) { Sound.play('error'); UI.toastOnce("You can't build down here."); return; }
  if (World.interior) {
    if (!(World.interior.kind === 'mycoop' && ITEMS[it.id].place === 'nest')) { Sound.play('error'); UI.toastOnce(World.interior.kind === 'mycoop' ? 'Only nests go in here.' : "You can't place that indoors."); return; }
  } else if (ITEMS[it.id].place === 'nest') { Sound.play('error'); UI.toastOnce('Nests go inside your coop. Walk in and place them there.'); return; }
  if (inRealm()) { Sound.play('error'); UI.toastOnce("This land isn't yours to build on. Build on your farm back home."); return; }
  if (ITEMS[it.id].place === 'coop') return placeCoop(tx, ty);
  const i = idx(tx, ty);
  if (!inb(tx, ty) || World.obj[i] || World.bmap[i] >= 0 || World.crops.has(i)) { Sound.play('error'); UI.toastOnce("You can't place that there."); return; }
  const g = World.ground[i];
  if (blockedGround(g) || g === GND.BRIDGE) { Sound.play('error'); UI.toastOnce("You can't place that there."); return; }
  const l = P.x - 5, r = P.x + 4, t = P.y - 5, b = P.y - 1;
  if (r >= tx * TS && l < tx * TS + TS && b >= ty * TS && t < ty * TS + TS) { Sound.play('error'); UI.toastOnce("You're standing there!"); return; }
  World.obj[i] = PLACE_OBJ[ITEMS[it.id].place];
  removeAt(S.sel, 1);
  Sound.play('hoe');
}
function useDust(tx, ty) {
  const c = World.crops.get(idx(tx, ty));
  if (!c || c.ready) { UI.toastOnce('Sprinkle Growth Dust on a growing crop.'); return; }
  c.age++;
  if (c.age >= CROPS[c.id].days) c.ready = true;
  removeAt(S.sel, 1);
  Sound.play('magic');
  burst(tx * TS + 8, ty * TS + 6, '#ffe58a', 10);
}
function eat(it) {
  const d = ITEMS[it.id];
  if (S.energy >= S.maxEnergy && S.hp >= S.maxHp) { UI.toastOnce("You're not hungry right now."); return; }
  S.energy = Math.min(S.maxEnergy, S.energy + d.food);
  const hp0 = S.hp;
  S.hp = Math.min(S.maxHp, S.hp + Math.round((d.heal || Math.round(d.food / 2)) * ST.food)); // Constitution: food heals more
  removeAt(S.sel, 1);
  Sound.play('eat');
  floatText(P.x, P.y - 30, `+${d.food} energy`, '#9ff07a');
  const healed = Math.round(S.hp - hp0);
  if (healed > 0) { floatText(P.x, P.y - 40, `+${healed} health`, '#ff8a9a'); attrXP('con', XP_SOURCES.eat[1] * healed); } // only health actually restored counts
  P.useCD = 0.5;
}

// ---------- Interactions ----------
function getInteract() {
  if (!S) return null;
  const [tx, ty] = P.target;
  // Doors, the crate and signs win when you're facing them directly
  if (buildingAt(tx, ty) || [OB.CRATE, OB.SIGN].includes(oAt(tx, ty))) { const h = tileInteract(tx, ty); if (h) return h; }
  const [dx, dy] = DIRV[P.dir], fx = P.x + dx * 12, fy = P.y - 6 + dy * 12;
  if (folkMapNow()) { const fo = folkInteract(fx, fy); if (fo) return fo; }
  let best = null, bd = 18;
  for (const n of npcs) { if (!n.visible || World !== OVERWORLD) continue; const d = dist(fx, fy, n.x, n.y - 8); if (d < bd) { bd = d; best = n; } }
  if (best) {
    const it = S.inv[S.sel], f = S.friends[best.id];
    const gift = it && !isTool(it.id) && !isGear(it.id) && f.met && !f.gifted;
    const n = best;
    return { label: gift ? `Give ${ITEMS[it.id].name}` : 'Talk', x: n.x, y: n.y - 30, run: () => talkTo(n, gift) };
  }
  if (!inDungeon()) { const pet = critterInteract(fx, fy); if (pet) return pet; }
  const h = tileInteract(tx, ty);
  if (h) return h;
  return tileInteract(Math.floor(P.x / TS), Math.floor((P.y - 3) / TS), true);
}
function tileInteract(tx, ty, underfoot) {
  if (!inb(tx, ty)) return null;
  const i = idx(tx, ty), X = tx * TS + 8, Y = ty * TS - 2;
  if (!underfoot) {
    const b = buildingAt(tx, ty);
    if (b) {
      if (!b.any && !(b.doorTile && b.doorTile[0] === tx && b.doorTile[1] === ty)) return null;
      if (interiorKind(b)) return { label: b.id === 'mycoop' ? 'Enter your coop' : b.id === 'house' ? 'Go inside' : 'Enter', x: X, y: b.any ? b.y * TS + 6 : Y, run: () => enterInterior(b) };
      return { label: b.label, x: X, y: b.any ? b.y * TS + 6 : Y, run: () => buildingAction(b) };
    }
    if (World.interior) { const h = interiorInteract(tx, ty); if (h) return h; }
    const o = World.obj[i];
    if (o === OB.RUNESTONE || o === OB.RUNEICE) { const h = runeStoneInteract(i, X, Y); if (h) return h; }
    if (o === OB.RUNETABLE) return { label: 'Rune Table', x: X, y: Y, run: () => { if (!S.book) { UI.toast('A writing table for magic. You need a spellbook to use it.'); return; } Sound.play('ok'); UI.openInventory('spells'); } };
    if (o === OB.LUTE) return { label: 'Pick up lute', x: X, y: Y, run: () => pickUpLute(i) };
    if (o === OB.CRATE) {
      const it = S.inv[S.sel], ok = it && ITEMS[it.id].sell && !isTool(it.id);
      return { label: ok ? `Ship ${ITEMS[it.id].name}` : 'Market Crate', x: X, y: Y, run: () => { openLid(i, 0.7); shipSelected(); } };
    }
    if (o === OB.TESTCHEST) return { label: 'Playtest Chest', x: X, y: Y, run: () => { openLid(i); UI.openTestChest(() => closeLid(i)); } };
    if (o === OB.STAIRS) return { label: `Descend to floor ${DUN.floor + 1}`, x: X, y: Y, run: () => enterDungeon(DUN.floor + 1) };
    if (o === OB.CLIMB) return { label: S.climbGear ? 'Climb up' : 'Sheer cliff', x: X, y: Y, run: () => climbUp(tx, ty) };
    if (o === OB.LADDERUP) return { label: World === CANOPY ? 'Climb down' : 'Climb up to Sylvaran', x: X, y: Y - 8, run: () => (World === CANOPY ? leaveCanopy() : enterCanopy()) };
    if (o === OB.LADDER) return { label: 'Climb to the surface', x: X, y: Y - 16, run: () => exitDungeon() };
    if (o === OB.LOOT) return { label: 'Open', x: X, y: Y, run: () => openLootChest(tx, ty) };
    if (o === OB.PEDESTAL && DUN.peds.has(i)) return { label: 'Take this mystery perk', x: X, y: Y - 14, run: () => takeBoon(i) };
    if (o === OB.DLOCK) return { label: DUN.active || (curRoom() && !curRoom().cleared) ? 'Locked: clear the room first' : S.inv.some(s => s && s.id === 'dkey') || hasBoon('lockpick') ? 'Unlock' : 'Locked', x: X, y: Y, run: () => unlockDoor(i) };
    if (o === OB.LOVESIGN) return { label: 'Read', x: X, y: Y, run: () => UI.openLoveSign() };
    if (o === OB.NESTEGG && inFarm(tx, ty)) return { label: 'Collect egg', x: X, y: Y, run: () => collectEgg(i) };
    if (o === OB.SIGN) return { label: 'Read', x: X, y: Y, run: () => UI.say({ name: 'Signpost', portrait: ICON_URL.fence }, [World.signs.get(i) || '...']) };
    if (World.ground[i] === GND.WATER && S.inv[S.sel] && S.inv[S.sel].id === 'can' && S.water < S.canMax) return null;
  }
  const o = World.obj[i];
  if (o === OB.CLIMBTOP) return { label: 'Climb down', x: X, y: Y, run: () => climbDown(tx, ty) };
  if (OBJ_INFO[o] && OBJ_INFO[o].forage) return { label: 'Pick', x: X, y: Y, run: () => pickForage(tx, ty) };
  const c = World.crops.get(i);
  if (c && c.ready && !inRealm()) return { label: 'Harvest', x: X, y: Y, run: () => harvest(tx, ty) };
  return null;
}
function pickForage(tx, ty) {
  const i = idx(tx, ty), id = OBJ_INFO[World.obj[i]].forage;
  if (!canAdd(id)) { Sound.play('error'); UI.toastOnce('Your bag is full.'); return; }
  World.obj[i] = 0;
  const n = luckRoll('yield') && canAdd(id, 2) ? 2 : 1;
  addItem(id, n);
  attrXP('int', XP_SOURCES.forage[1], 3, tx * TS + 8, ty * TS); // foraging: Intelligence
  Sound.play('pickup');
  floatText(tx * TS + 8, ty * TS, `+${n} ${ITEMS[id].name}`, '#fff3d0');
}
function harvest(tx, ty) {
  const i = idx(tx, ty), c = World.crops.get(i), cr = CROPS[c.id];
  const n = (c.id === 'berry' ? ri(2, 3) : Math.random() < 0.15 ? 2 : 1) + (luckRoll('yield') ? 1 : 0);
  if (!canAdd(c.id, n)) { Sound.play('error'); UI.toastOnce('Your bag is full.'); return; }
  addItem(c.id, n);
  S.stats.harvest++;
  attrXP('int', XP_SOURCES.harvest[1] + cr.sell / 25, cropDiff(c.id), tx * TS + 8, ty * TS - 10); // harvesting: Intelligence
  if (c.id === 'pumpkin') S.stats.pumpkin++;
  if (cr.regrow) { c.ready = false; c.age = cr.days - cr.regrow; } else World.crops.delete(i);
  Sound.play('harvest');
  burst(tx * TS + 8, ty * TS + 6, cr.fruit, 8);
  floatText(tx * TS + 8, ty * TS, `+${n} ${cr.name}`, '#fff3d0');
}
function shipSelected() {
  const it = S.inv[S.sel];
  if (it && ITEMS[it.id].sell && !isTool(it.id)) {
    S.crate.push({ id: it.id, n: it.n });
    S.inv[S.sel] = null; invChanged();
    Sound.play('ship');
    UI.toast(`Shipped ${ITEMS[it.id].name} ×${it.n}. It sells overnight.`, it.id);
  } else {
    const v = S.crate.reduce((a, c) => a + ITEMS[c.id].sell * c.n, 0);
    UI.toast(S.crate.length ? `The crate holds ${v.toLocaleString()}g of goods. They sell tonight.` : 'Hold an item and use the crate to ship it. Goods sell overnight.');
  }
}
function buildingAction(b) {
  switch (b.action) {
    case 'sleep':
      UI.confirm(S.time < 18 * 60 ? "It's still early. Go to bed and end the day?" : 'Go to bed and end the day?', [{ label: 'Sleep', run: () => newDay(true) }, { label: 'Not yet', cancel: true }]);
      break;
    case 'shop': {
      const sh = SHOPS[b.shop], owner = npcs.find(n => n.id === sh.owner), h = sh.always ? [0, 24] : NPCS[sh.owner].hours;
      if (sh.always || (owner && owner.visible)) { Sound.play('ok'); UI.openShop(b.shop); }
      else UI.toast(`${sh.name} is closed. Open ${fmtTime(h[0] * 60)} to ${fmtTime(h[1] * 60)}.`);
      break;
    }
    case 'msg': UI.toast(b.msg); break;
    case 'coop': coopInfo(); break;
    case 'realm': if (inRealm()) leaveRealm(); else enterRealm(); break;
    case 'rshop': Sound.play('ok'); UI.openShop(b.shop); break;
    case 'shrine': shrineBlessing(); break;
    case 'temple': templeBlessing(); break;
    case 'dungeon': dungeonPrompt(); break;
    case 'moonwell':
      if (!S.book) { giveSpellbook(); return; } // the first visit: a spellbook rises from the water
      if (!countItem('spellbook')) { giveItem('spellbook', 1); Sound.play('magic'); UI.toast('Your spellbook rises from the water again.'); return; } // lost it? (or the bag was full)
      if (S.wellDay === dayKey()) { UI.toast('The Moonwell is still. Come back tomorrow.'); return; }
      S.wellDay = dayKey(); S.energy = S.maxEnergy; S.hp = S.maxHp;
      Sound.play('magic'); burst(P.x, P.y - 10, '#a8e0ff', 20); burst(P.x, P.y - 10, '#ffffff', 10);
      UI.toast("The Moonwell's light washes over you. Energy and health restored!");
      break;
    case 'fountain':
      if (S.gold < 1) { UI.toast('You have no coins to toss.'); return; }
      S.gold -= 1; Sound.play('coin'); burst(b.x * TS + 24, b.y * TS + 26, '#ffe58a', 6);
      UI.toast(`You toss a coin. ${FORTUNES[Math.floor(Math.random() * FORTUNES.length)]}`);
      break;
  }
}
function talkTo(n, gift) {
  const f = S.friends[n.id], d = NPCS[n.id];
  const dx = P.x - n.x, dy = P.y - n.y;
  n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
  n.pause = 4;
  if (!S.stats.talked.includes(n.id)) S.stats.talked.push(n.id);
  if (gift) {
    const it = S.inv[S.sel], id = it.id;
    const tier = d.loves.includes(id) ? 'love' : d.likes.includes(id) ? 'like' : d.hates.includes(id) ? 'hate' : 'neutral';
    const before = heartsOf(f.pts);
    const gain = { love: 45, like: 25, neutral: 10, hate: -15 }[tier] + (f.talked ? 0 : 10);
    f.pts = clamp(f.pts + (gain > 0 ? Math.round(gain * ST.friend) : gain), 0, 300); // Charisma: friendships grow faster
    attrXP('cha', XP_SOURCES.gift[1] * { love: 2, like: 1, neutral: 0.5, hate: 0 }[tier] + (f.talked ? 0 : XP_SOURCES.talk[1]));
    f.gifted = true; f.talked = true;
    removeAt(S.sel, 1);
    Sound.play(tier === 'hate' ? 'error' : 'harvest');
    if (tier !== 'hate') floatText(n.x, n.y - 32, '♥', '#ff6a8a');
    const lines = GIFT_LINES[tier];
    UI.say(n.id, [lines[Math.floor(Math.random() * lines.length)]], () => { if (heartsOf(f.pts) > before) UI.toast(`You and ${d.name} are now ${heartsOf(f.pts)}-heart friends!`); });
    return;
  }
  if (n.hex) { const hl = HEX_TALK[n.hex.kind]; UI.say(n.id, [hl[Math.floor(Math.random() * hl.length)]]); return; }
  let lines;
  if (!f.met) { f.met = true; lines = [d.intro]; }
  else {
    const pool = [...d.lines, d.season[S.season]];
    if (S.weather === 'rain') pool.push(...d.rain);
    if (heartsOf(f.pts) >= 3) pool.push(...d.hearts);
    lines = [pool[(dayKey() * 7 + f.count * 3 + n.id.length) % pool.length]];
  }
  if (n.id === 'marigold') {
    migrateAnimals();
    if (!S.bp.coop) lines.push("Thinking of keeping hens? You'll need a proper coop first. I'll sell you my Coop Blueprint, 500g, right here at the barn. You'll build it at a Workbench from Planks, Thatch, Iron Nails and Stone. Refine the wood, fiber and ore at the bench first!");
    else if (!S.coop) lines.push("How's that coop coming along? 20 Planks, 12 Thatch, 15 Iron Nails and 20 Stone. Then give each hen a Nest.");
    else if (!S.chickens.length) lines.push('Your coop is ready? Then come and pick out a hen! Each one needs her own nest.');
    else lines.push(`How are ${S.chickens.map(h => h.name).slice(0, 3).join(' and ')} doing? Collect the eggs from their nests every morning.`);
  }
  if (n.id === 'oswin') {
    const q = QUESTS[S.quest];
    lines.push(q ? `If you're looking for something to do: ${q.desc}` : 'You have done everything I could ask of you. Fernhollow is thriving.');
  }
  const before = heartsOf(f.pts);
  if (!f.talked) { f.talked = true; f.pts = Math.min(300, f.pts + Math.round(10 * ST.friend)); attrXP('cha', XP_SOURCES.talk[1]); } // the first talk of the day
  f.count++;
  UI.say(n.id, lines, () => { if (heartsOf(f.pts) > before) UI.toast(`You and ${d.name} are now ${heartsOf(f.pts)}-heart friends!`); });
}

function checkQuests() {
  while (S.quest < QUESTS.length) {
    const q = QUESTS[S.quest];
    if (q.prog(S) < q.goal) break;
    S.quest++;
    if (q.reward.gold) S.gold += Math.round(q.reward.gold * ST.quest); // Charisma: bigger rewards
    attrXP('cha', XP_SOURCES.quest[1]);
    for (const [id, n] of q.reward.items || []) giveItem(id, n);
    Sound.play('quest');
    UI.toast(`Task complete: ${q.title}! Reward: ${rewardText(q.reward)}`);
    const nq = QUESTS[S.quest];
    if (nq) setTimeout(() => UI.toast(`New task: ${nq.title}`), 1200);
  }
}

// ---------- Drops ----------
function dropItem(id, n, x, y) {
  drops.push({ id, n, x, y, z: 0, vz: -70 - Math.random() * 40, vx: (Math.random() - 0.5) * 50, vy: (Math.random() - 0.5) * 30, t: 0 });
}
function updateDrops(dt) {
  for (const d of drops) {
    d.t += dt;
    if (d.t < 0.6) {
      d.vz += 260 * dt; d.z += d.vz * dt;
      if (d.z > 0) { d.z = 0; d.vz *= -0.4; }
      d.x += d.vx * dt; d.y += d.vy * dt;
      continue;
    }
    const dd = dist(d.x, d.y, P.x, P.y - 6);
    if (dd < (inDungeon() && hasBoon('lodestone') ? 90 : 40) && canAdd(d.id, 1)) {
      const k = Math.min(1, dt * 9);
      d.x += (P.x - d.x) * k; d.y += (P.y - 6 - d.y) * k;
      if (dd < 8) {
        const left = addItem(d.id, d.n), got = d.n - left;
        if (got > 0) {
          if (d.id === 'wood') S.stats.wood += got;
          if (d.id === 'shard') S.stats.shards += got;
          if (inDungeon() && RUN.stats) RUN.stats.items += got;
          Sound.play('pickup');
          floatText(P.x, P.y - 30, `+${got} ${ITEMS[d.id].name}`, '#fff3d0');
        }
        d.n = left;
      }
    }
  }
  drops = drops.filter(d => d.n > 0);
}

// ---------- NPCs ----------
function spawnNPCs() {
  npcs = Object.keys(NPCS).filter(id => !NPCS[id].away).map(id => { // (villagers who are away live in zones that aren't open yet)
    const h = NPCS[id].home;
    return { id, x: h[0] * TS + 8, y: h[1] * TS + 12, dir: 0, frame: 0, animT: 0, tgt: null, wait: Math.random() * 3, pause: 0, visible: false };
  });
}
function npcBoxFree(x, y) {
  const l = x - 5, r = x + 4, t = y - 5, b = y - 1;
  for (const [px, py] of [[l, t], [r, t], [l, b], [r, b]]) {
    const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
    if (solidTile(tx, ty) || gAt(tx, ty) === GND.TILLED) return false;
  }
  return true;
}
function updateNPCs(dt) {
  for (const n of npcs) {
    const d = NPCS[n.id], vis = S.time >= d.hours[0] * 60 && S.time < d.hours[1] * 60;
    if (vis && !n.visible) { n.x = d.home[0] * TS + 8; n.y = d.home[1] * TS + 12; n.tgt = null; }
    n.visible = vis;
    if (!vis) continue;
    if (n.id === 'nettle') { updateWitch(n, dt); continue; }
    if (n.hex) { updateHex(n, dt); continue; }
    if (n.pause > 0 || dist(n.x, n.y, P.x, P.y) < 24) { n.pause -= dt; n.frame = 0; continue; }
    if (!n.tgt) {
      n.wait -= dt; n.frame = 0;
      if (n.wait <= 0) {
        const tx = d.home[0] + ri(-3, 3), ty = d.home[1] + ri(-2, 2);
        if (!solidTile(tx, ty) && gAt(tx, ty) !== GND.TILLED) n.tgt = [tx * TS + 8, ty * TS + 12];
        n.wait = 1 + Math.random() * 4;
      }
      continue;
    }
    const dx = n.tgt[0] - n.x, dy = n.tgt[1] - n.y, m = Math.hypot(dx, dy);
    if (m < 1.5) { n.tgt = null; continue; }
    const sp = 26 * dt, mx = dx / m * Math.min(sp, m), my = dy / m * Math.min(sp, m);
    const ox = n.x, oy = n.y;
    if (npcBoxFree(n.x + mx, n.y)) n.x += mx;
    if (npcBoxFree(n.x, n.y + my)) n.y += my;
    if (n.x === ox && n.y === oy) { n.tgt = null; continue; }
    n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
    n.animT += dt * 6; n.frame = Math.floor(n.animT) % 4;
  }
}

// ---------- Enemies ----------
const ENEMY = {
  slime: { hp: 18, dmg: 7, spr: 'slime', drops: [['gel', 0.7], ['shard', 0.02]] },
  rockslime: { hp: 30, dmg: 10, spr: 'rockslime', drops: [['gel', 0.6], ['ore', 0.25], ['shard', 0.06]] },
  wisp: { hp: 14, dmg: 9, spr: 'wisp', fly: true, drops: [['gloom', 0.75], ['shard', 0.04]] },
  wolf: { hp: 34, dmg: 12, spr: 'wolf', drops: [['pelt', 0.6], ['shard', 0.05]] },
};
const REALM_SAFE = ['town', 'glade', 'fields', 'canopy', 'sylvaran', 'interior'];
const safeZone = (x, y) => { const z = zoneAt(Math.floor(x / TS), Math.floor(y / TS)); return z === 'farm' || z === 'village' || REALM_SAFE.includes(z); };
function enemyFree(e, x, y) {
  if (safeZone(x, y)) return false;
  if (e.fly) {
    const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    if (!World.dungeon) return inb(tx, ty);
    const o = oAt(tx, ty); // underground, flyers stay inside the room
    return inb(tx, ty) && !blockedGround(gAt(tx, ty)) && o !== OB.DBARS && o !== OB.DLOCK && roomAtTile(tx, ty) === DUN.cur;
  }
  const hw = e.boss ? 9 : 5, l = x - hw, r = x + hw - 1, t = y - (e.boss ? 8 : 5), b = y - 1;
  for (const [px, py] of [[l, t], [r, t], [l, b], [r, b]]) {
    const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
    if (solidTile(tx, ty)) return false;
    if (World.dungeon) { const o = oAt(tx, ty); if (o === OB.PIT || o === OB.LAVA) return false; }
  }
  return true;
}
function trySpawn() {
  if (World === OVERWORLD) return; // the valley is peaceful: monsters live in the Depths and the Aether Vale
  const night = isNight();
  const high = inRealm() && zoneAt(Math.floor(P.x / TS), Math.floor(P.y / TS)) === 'highlands';
  if (enemies.length >= (night || high ? 7 : 4) || Math.random() < (high ? 0.15 : 0.45)) return;
  for (let k = 0; k < 6; k++) {
    const a = Math.random() * Math.PI * 2, r = (11 + Math.random() * 5) * TS;
    const x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r, tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    if (!inb(tx, ty) || solidTile(tx, ty)) continue;
    const z = zoneAt(tx, ty);
    if (z === 'farm' || z === 'village' || z === 'lake' || REALM_SAFE.includes(z)) continue;
    if (World.areaMap && areaAt(tx, ty) !== curArea()) continue;
    let kind;
    if (z === 'highlands') { // the Highlands: fierce crag wolves, rock slimes, and wisps at night
      kind = night && Math.random() < 0.3 ? 'wisp' : Math.random() < 0.6 ? 'wolf' : 'rockslime';
      const t = ENEMY[kind], hp = t.hp * 3;
      enemies.push({ kind, high: true, x: tx * TS + 8, y: ty * TS + 12, hp, max: hp, dmg: Math.round(t.dmg * 2.2), fly: !!t.fly, t: Math.random(), vx: 0, vy: 0, kx: 0, ky: 0, flash: 0, hop: 0, fade: 0 });
      return;
    }
    if (z === 'forest' && !night) continue; // the giant forest is peaceful by day
    if (z === 'wolfwood') kind = night && Math.random() < 0.3 ? 'wisp' : 'wolf';
    else if (night && Math.random() < 0.55) kind = 'wisp';
    else if (z === 'hills') kind = 'rockslime';
    else if (z === 'woods' || Math.random() < 0.3) kind = 'slime';
    else continue;
    const t = ENEMY[kind];
    enemies.push({ kind, x: tx * TS + 8, y: ty * TS + 12, hp: t.hp, max: t.hp, fly: !!t.fly, t: Math.random(), vx: 0, vy: 0, kx: 0, ky: 0, flash: 0, hop: 0, fade: 0 });
    return;
  }
}
function updateEnemies(dt) {
  spawnT -= dt;
  if (spawnT <= 0 && !inDungeon()) { spawnT = 1.6; trySpawn(); }
  for (const e of enemies) {
    const t = ENEMY[e.kind], d = dist(e.x, e.y, P.x, P.y), dt0 = dt;
    e.flash -= dt0;
    if (e.pcd > 0) e.pcd -= dt0; // counting down to its next power move
    if (e.wave && (e.wave.t += dt0) > 0.35) e.wave = null; // a landing's shockwave spreading out
    dt = dt0 * (e.slow > 0 ? 0.5 : 1) * tickElements(e, dt0); // Frost Rune, chill and frost
    if (e.dead) { dt = dt0; continue; }
    if (!inDungeon() && (d > 26 * TS || (e.kind === 'wisp' && !isNight()))) { e.dead = true; continue; }
    if (e.fade < 1) { e.fade = Math.min(1, e.fade + dt * 2); if (inDungeon()) continue; } // underground, monsters wait to fade in
    const knocked = Math.abs(e.kx) + Math.abs(e.ky) > 4;
    if (knocked) { // thrown by a blow (bouncing off walls)
      const nx = e.x + e.kx * dt, ny = e.y + e.ky * dt;
      let thud = false;
      if (enemyFree(e, nx, e.y)) e.x = nx; else if (Math.abs(e.kx) > 100) { e.kx *= -STAB.bounce; thud = true; } else e.kx = 0;
      if (enemyFree(e, e.x, ny)) e.y = ny; else if (Math.abs(e.ky) > 100) { e.ky *= -STAB.bounce; thud = true; } else e.ky = 0;
      if (thud) wallThud(e.x, e.y);
      const f = Math.pow(0.004, dt); e.kx *= f; e.ky *= f;
    } else e.kx = e.ky = 0;
    if (e.strike > 0) { // mid-attack: a trail behind it
      e.strike -= dt;
      if (Math.random() < dt * 40) parts.push({ x: e.x + (Math.random() - 0.5) * 6, y: e.y - 5 * (e.scale || 1), vx: 0, vy: 0, g: 0, life: 0.18, t: 0, c: 'rgba(255,240,220,.55)', s: 3 });
    }
    if (knocked && !e.boss) { /* still flying */ } // bosses keep fighting while they're shoved
    else if (e.boss) {
      updateBoss(e, d, dt);
    } else if (e.stun > 0) { // staggered: an attack was cut short
      e.stun -= dt; e.run = false;
    } else if (e.wind > 0) { // winding up: it follows you with its eyes, then commits to a line
      e.wind -= dt; e.run = false;
      if (e.wind > e.windMax * 0.4) { e.aimA = Math.atan2(P.y - e.y, P.x - e.x); e.face = Math.cos(e.aimA) > 0 ? 1 : -1; }
      if (e.wind <= 0) strike(e);
    } else if (e.kind === 'bat') {
      updateBat(e, d, dt);
    } else if (e.kind === 'skeleton') {
      updateSkeleton(e, d, dt);
    } else if (e.kind === 'wolf' || e.kind === 'goblin') {
      updateWolf(e, d, dt);
    } else if (e.fly) { // wisps drift close, hang back a little, then dash
      e.cd = Math.max(0, (e.cd || 0) - dt);
      if (e.strike > 0) {
        const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt;
        if (enemyFree(e, nx, ny)) { e.x = nx; e.y = ny; } else e.strike = 0;
      } else if (d < 10 * TS) {
        if (d < 3 * TS && e.cd <= 0) windUp(e, 'dash');
        else {
          const away = d < 1.6 * TS ? -0.7 : 1, sp = 30 * dt * away, nx = e.x + (P.x - e.x) / d * sp, ny = e.y + (P.y - 6 - e.y) / d * sp + Math.sin(clock * 3 + e.t * 9) * 0.4;
          if (enemyFree(e, nx, ny)) { e.x = nx; e.y = ny; }
        }
      }
    } else {
      e.t -= dt;
      if (e.hop > 0) {
        e.hop -= dt;
        const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt;
        if (enemyFree(e, nx, e.y)) e.x = nx; if (enemyFree(e, e.x, ny)) e.y = ny;
        if (e.hop <= 0) { if (e.leaping) slam(e); else if (e.frenzy > 0) followUp(e); } // a leap lands; a frenzy snaps again
      } else if (e.t <= 0 && d < (e.kind === 'mimic' ? 5 : 4) * TS && !e.dummy) windUp(e, 'pounce'); // close enough: get ready to pounce
      else if (e.t <= 0) {
        const mim = e.kind === 'mimic';
        e.t = mim ? 0.35 + Math.random() * 0.3 : 0.7 + Math.random() * 0.7; e.hop = 0.32;
        let a;
        if (d < 7 * TS) a = Math.atan2(P.y - e.y, P.x - e.x) + (Math.random() - 0.5) * 0.5;
        else a = Math.random() * Math.PI * 2;
        e.vx = Math.cos(a) * (mim ? 125 : 62); e.vy = Math.sin(a) * (mim ? 125 : 62); e.face = e.vx > 0 ? 1 : -1;
        if (d < 9 * TS && Math.random() < 0.3) Sound.play('slime');
      }
    }
    if (d < (e.boss ? 6 + e.rad : 11 + (e.rad || 0)) && (e.boss || e.strike > 0) && P.rollT > 0 && !e.air && e.fade > 0.5) dodged(e, monDiff(e), e.power); // rolled right through it
    if (d < (e.boss ? 6 + e.rad : 11 + (e.rad || 0)) && strikingNow(e) && !e.air && !(e.frozen > 0) && P.hurtT <= 0 && P.rollT <= 0 && e.fade > 0.5) {
      hurtPlayer(Math.round((e.dmg || t.dmg) * (e.strike > 0 ? e.pmul || 1 : 1)), e, true);
      if (!e.boss && e.strike > 0) { e.strike = 0; e.lunge = 0; if (!e.leaping) e.hop = 0; if (e.frenzy > 0) followUp(e); } // the strike is spent (a frenzy comes again)
    }
    if (e.power && !(e.wind > 0) && !(e.strike > 0) && !e.leaping && !(e.frenzy > 0) && !(e.lunge > 0)) e.power = false; // the power move is over
    dt = dt0;
  }
  enemies = enemies.filter(e => !e.dead);
}
// Wolves prowl until they spot you, then chase and lunge.
function updateWolf(e, d, dt) {
  const was = e.lunge || 0;
  e.t -= dt; e.lunge = Math.max(0, was - dt); e.cd = Math.max(0, (e.cd || 0) - dt);
  if (was > 0 && e.lunge <= 0 && e.frenzy > 0) { followUp(e); return; } // a savage lunge: and again
  let vx = 0, vy = 0;
  e.detour = Math.max(0, (e.detour || 0) - dt);
  if (d < 9 * TS) {
    if (!e.alert) { e.alert = true; Sound.play(e.kind === 'wolf' ? 'howl' : 'goblin'); }
    if (d < 2.6 * TS && e.cd <= 0 && e.lunge <= 0) { windUp(e, 'lunge'); return; } // crouch, then spring
    const a = e.lunge > 0 ? e.lungeA : Math.atan2(P.y - e.y, P.x - e.x) + (e.detour > 0 ? e.side * 1.4 : 0);
    // After a lunge it backs off a step before trying again (that's your opening)
    const sp = e.lunge > 0 ? (e.lspd || 135) * (e.lmul || 1) : e.cd > 0.7 && d < 2 * TS ? -34 : d < 1.2 * TS ? 20 : (e.spd || 66);
    vx = Math.cos(a) * sp; vy = Math.sin(a) * sp;
  } else {
    e.alert = false;
    if (e.t <= 0) { e.t = 1 + Math.random() * 2; const a = Math.random() * Math.PI * 2, moving = Math.random() < 0.6; e.vx = moving ? Math.cos(a) * 26 : 0; e.vy = moving ? Math.sin(a) * 26 : 0; }
    vx = e.vx; vy = e.vy;
  }
  const nx = e.x + vx * dt, ny = e.y + vy * dt;
  if (e.lunge > 0 && e.power && e.kind === 'goblin' && !enemyFree(e, nx, ny)) { // a charge into a wall: dazed
    e.lunge = e.strike = 0; e.power = false; e.stun = 1.3; e.run = false;
    wallThud(e.x, e.y); quake = Math.max(quake, 0.15); return;
  }
  let moved = false;
  if (enemyFree(e, nx, e.y)) { e.x = nx; moved = true; }
  if (enemyFree(e, e.x, ny)) { e.y = ny; moved = true; }
  if (!moved && (vx || vy)) { e.t = 0; if (e.detour <= 0) { e.detour = 0.5; e.side = Math.random() < 0.5 ? -1 : 1; } }
  if (Math.abs(vx) > 1) e.face = vx > 0 ? 1 : -1;
  e.run = Math.abs(vx) + Math.abs(vy) > 1;
}

function weaponHit() {
  const C = swingC(), a = P.swingA ?? DIR_ANG[P.dir], dx = Math.cos(a), dy = Math.sin(a), r = ST.reach * C.reach, hx = P.x + dx * (r - 4), hy = P.y - 7 + dy * (r - 4);
  let landed = false, back = 0;
  // Weapons also cut grass tufts in front of you
  const [tx, ty] = P.target;
  if (oAt(tx, ty) === OB.WEED) hitObj(tx, ty, 'sword');
  for (const e of enemies) {
    if (e.dead || dist(hx, hy, e.x, e.y - 6 * (e.scale || 1)) > r + (e.rad || 0)) continue;
    const crit = Math.random() < ST.crit;
    const dmg = Math.max(1, Math.round(ST.atk * C.dmg * (0.9 + Math.random() * 0.2) * (crit ? ST.critMul : 1)));
    // Stability decides the knockback: how far it goes, and how hard you bounce back off it
    const m = clash(stabilityOf(P), stabilityOf(e)), push = 170 * ST.knock * C.knock * m.def;
    damageEnemy(e, dmg, crit, P.x, P.y, push, weaponTypes(P.swingId || weaponId()), 'str');
    if (e.boss && !e.dead) { const k = dist(e.x, e.y, P.x, P.y) || 1; e.kx = (e.x - P.x) / k * push; e.ky = (e.y - P.y) / k * push; } // (only blows shift a boss)
    if (inDungeon()) onDungeonHit(e);
    landed = true; back = Math.max(back, m.att);
    // A bright streak where the blade bit
    for (let k = 0; k < 4; k++) { const s = (Math.random() - 0.5) * 1.2; parts.push({ x: e.x, y: e.y - 8 * (e.scale || 1), vx: Math.cos(a + s) * (90 + Math.random() * 60), vy: Math.sin(a + s) * (90 + Math.random() * 60), g: 0, life: 0.16, t: 0, c: crit ? '#ffe58a' : '#ffffff', s: 2 }); }
  }
  if (landed && S.book && S.mana != null && S.mana < S.maxMana) { // melee hits feed your magic
    S.mana = Math.min(S.maxMana, S.mana + COMBAT.manaHit * (P.heavy ? 2 : 1));
    parts.push({ x: P.x, y: P.y - 16, vx: 0, vy: -20, g: 0, life: 0.4, t: 0, c: '#7ab8ff', s: 2 });
  }
  // Nothing in the way: does the blade strike a wall, a rock or a tree?
  let wall = null;
  if (!landed) for (const f of [0.6, 1]) { const x = P.x + dx * r * f, y = P.y - 3 + dy * r * f; if (hardTile(Math.floor(x / TS), Math.floor(y / TS))) { wall = [x, y]; break; } }
  if (landed || wall) { // the blow lands: a split-second freeze, and a push back
    const fin = P.heavy || P.combo === COMBO.length - 1, T = COMBO_TIMING;
    hitStop = Math.max(hitStop, fin && landed ? T.hitStopFin : T.hitStop);
    const rc = (fin ? T.recoilFin : T.recoil) * (wall ? clash(stabilityOf(P), STAB.wall).att : back);
    if (wall) { P.kx = -dx * rc; P.ky = -dy * rc; } else { P.kx -= dx * rc; P.ky -= dy * rc; } // a wall stops your step dead and throws you back
    if (wall) { Sound.play('clink'); Sound.play('block'); burst(wall[0], wall[1] - 6, '#ffe8a0', 8); Input.rumble(0.35, 60); }
    else quake = Math.max(quake, P.heavy ? 0.28 : P.combo === 2 ? 0.18 : COMBAT.shake);
  }
}
// How monsters take each type of damage (1 = normal; more is a weakness, less a resistance).
// Bosses use their kind's profile; the great guardians have their own twists.
const RESIST = {
  slime: { slash: 1.25, pierce: 0.75, blunt: 0.5, fire: 1.5, poison: 0.5 },
  rockslime: { slash: 0.5, pierce: 0.5, blunt: 1.75, fire: 0.75, poison: 0.5 },
  wisp: { slash: 0.6, pierce: 0.6, blunt: 0.6, frost: 1.25, arcane: 1.75, poison: 0.25 },
  wolf: { slash: 1.25, fire: 1.5, frost: 0.5, poison: 1.25 },
  bat: { pierce: 1.5, blunt: 0.75, fire: 1.25, frost: 1.25 },
  skeleton: { slash: 0.75, pierce: 0.5, blunt: 1.75, frost: 0.75, arcane: 1.5, poison: 0.25 },
  goblin: { pierce: 1.25, fire: 1.25, poison: 1.25 },
  mimic: { slash: 0.75, pierce: 0.75, blunt: 1.5, fire: 1.5, poison: 0.25 },
  u_mossback: { poison: 0.25 }, u_sporemother: { poison: 0.25, fire: 2, frost: 0.75 }, u_tidewing: { frost: 0.5, arcane: 1.25 },
  u_cinderjaw: { fire: 0.25, frost: 1.75 }, u_prismara: { slash: 0.5, pierce: 0.5, blunt: 1.75, arcane: 0.5, fire: 1.25 },
  u_rimefang: { frost: 0.25, fire: 1.75 }, u_hollowking: { arcane: 0.75, fire: 1.25 }, u_astrael: { arcane: 0.5, frost: 1.5 }, u_nocturne: { arcane: 0.75 },
};
RESIST.dslime = RESIST.slime;
const MOB_NAME = { slime: 'Slimes', rockslime: 'Rock slimes', wisp: 'Wisps', wolf: 'Wolves', dslime: 'Slimes', bat: 'Bats', skeleton: 'Skeletons', goblin: 'Goblins', mimic: 'Mimics' };
const resistKey = e => (e.ub ? 'u_' + e.ub.id : e.base || e.kind);
const resistOf = e => { const k = resistKey(e), base = RESIST[e.base || e.kind] || {}; return e.ub ? { ...base, ...(RESIST[k] || {}) } : base; };
const mobName = e => (e.ub ? e.ub.name : MOB_NAME[e.base || e.kind] || e.name || 'Monsters');
// Remember what you've learned about each kind of monster (shown in Bag → Depths)
function noteResist(e, types, prof) {
  const key = resistKey(e), N = (S.dnotes = S.dnotes || {}), n = (N[key] = N[key] || { name: mobName(e), t: {} });
  for (const t of Object.keys(types)) {
    if (n.t[t] != null) continue;
    const m = prof[t] ?? 1; n.t[t] = m;
    if (m >= 1.2) UI.toast(`${n.name} are weak to ${DTYPES[t].name} damage!`);
    else if (m <= 0.8) UI.toast(`${n.name} resist ${DTYPES[t].name} damage.`);
  }
}
// ---------- Elemental effects ----------
// The elemental share of a hit leaves an effect behind. Its strength is the element's share of the
// hit times the monster's weakness to it, so a 40% fire axe burns less than pure fire would, and
// fire barely singes Cinderjaw.
//   Fire: burns for 3 seconds.  Poison: a dose that lasts 6 seconds, stacking up to 5.
//   Frost: chills (slower); build up enough chill and it freezes solid for a moment.
//   Arcane: exposed, taking extra damage from every hit for 4 seconds.
function applyElements(e, raw, types, prof) {
  for (const [t, w] of Object.entries(types)) {
    if (!DTYPES[t].fx) continue;
    const k = w * (prof[t] ?? 1);
    if (t === 'fire') { const dps = raw * k * 0.25; if (!e.burn || e.burn.dps * e.burn.t < dps * 3) e.burn = { dps, t: 3 }; }
    else if (t === 'poison') { (e.poison = e.poison || []).push({ dps: raw * k * 0.12, t: 6 }); if (e.poison.length > 5) e.poison.shift(); }
    else if (t === 'frost') {
      e.chill = Math.min(1, (e.chill || 0) + k * 0.6);
      if (e.chill >= 1 && !(e.frozen > 0)) { e.frozen = e.boss ? 0.6 : 1.4; e.chill = 0.3; Sound.play('block'); burst(e.x, e.y - 8, '#c8f0ff', 14); floatText(e.x, e.y - 34 * (e.scale || 1), 'Frozen!', '#8ad8ff'); }
    } else if (t === 'arcane') e.expose = { k: Math.min(0.4, 0.3 * k), t: 4 };
  }
}
// Damage over time, the chill wearing off, and how slow a chilled monster moves (0 = frozen)
function tickElements(e, dt) {
  let dot = 0;
  if (e.burn) { dot += e.burn.dps * dt; if ((e.burn.t -= dt) <= 0) e.burn = null; else if (Math.random() < dt * 14) parts.push({ x: e.x + (Math.random() - 0.5) * 10 * (e.scale || 1), y: e.y - 6 - Math.random() * 10 * (e.scale || 1), vx: 0, vy: -26, g: 0, life: 0.4, t: 0, c: Math.random() < 0.5 ? '#ffd04a' : '#ff6a2a', s: 1 }); }
  if (e.poison && e.poison.length) {
    for (const d of e.poison) { dot += d.dps * dt; d.t -= dt; }
    e.poison = e.poison.filter(d => d.t > 0);
    if (Math.random() < dt * 5 * e.poison.length) parts.push({ x: e.x + (Math.random() - 0.5) * 10 * (e.scale || 1), y: e.y - 4 - Math.random() * 8 * (e.scale || 1), vx: 0, vy: -10, g: 0, life: 0.6, t: 0, c: '#7ae87a', s: 2 });
  }
  if (e.expose && (e.expose.t -= dt) <= 0) e.expose = null;
  if (e.frozen > 0) e.frozen -= dt;
  if (e.chill > 0) { e.chill = Math.max(0, e.chill - dt * 0.25); if (Math.random() < dt * 4 * e.chill) parts.push({ x: e.x + (Math.random() - 0.5) * 12, y: e.y - 14, vx: 0, vy: 12, g: 0, life: 0.7, t: 0, c: '#e8f6ff', s: 1 }); }
  if (dot > 0) {
    e.dot = (e.dot || 0) + dot; e.dotT = (e.dotT || 0) + dt;
    if (e.dotT >= 0.5) { // show it in little chunks
      const n = Math.max(1, Math.round(e.dot)); e.dot = 0; e.dotT = 0;
      e.hp -= n; floatText(e.x + (Math.random() - 0.5) * 8, e.y - 18 * (e.scale || 1), `${n}`, e.burn ? '#ff8a2a' : '#7ae87a');
      if (e.hp <= 0 && !e.dead) killEnemy(e);
    }
  }
  return e.frozen > 0 ? 0 : 1 - 0.5 * (e.chill || 0);
}
// Any damage to a monster: your weapon, moon bolts, wisps, bombs and thorns all come through here.
// types: the damage types of the hit, e.g. { slash: 0.6, fire: 0.4 }.
// How much XP a whole monster is worth, and how hard it is (underground: its floor)
const monXP = e => e.xp || MON_XP[e.base || e.kind] || 5;
const monDiff = e => (e.pow != null ? e.pow + (e.boss ? 10 : 0) + (e.champ ? 5 : 0) : (MON_DIFF[e.base || e.kind] ?? 5) * (e.high ? 3 : 1));
// src: the attribute that dealt the blow ('str' melee, 'dex' ranged, 'int' spells). Each blow
// gives that attribute its share of the monster's XP: the share of its health the blow took.
function damageEnemy(e, dmg, crit, fx, fy, push = 170, types, src) {
  if (e.dead) return;
  let eff = 1;
  if (types) {
    if (typeof types === 'string') types = { [types]: 1 };
    const prof = resistOf(e);
    eff = Object.entries(types).reduce((a, [t, w]) => a + w * (prof[t] ?? 1), 0);
    const raw = dmg;
    dmg = Math.max(1, Math.round(dmg * eff * (e.expose ? 1 + e.expose.k : 1)));
    noteResist(e, types, prof);
    applyElements(e, raw, types, prof);
  }
  if (Settings.onehit) dmg = 9999;
  if (src && !e.dummy && e.hp > 0) attrXP(src, monXP(e) * Math.min(dmg, e.hp) / e.max, monDiff(e), e.x, e.y - 30);
  if (crit) addLuck(PROG.luck.bump.crit);
  e.hp -= dmg; e.flash = 0.15;
  const k = dist(e.x, e.y, fx, fy) || 1, kr = e.boss ? 0 : 1; // bosses can't be knocked back
  e.kx = (e.x - fx) / k * push * kr; e.ky = (e.y - fy) / k * push * kr;
  if (!e.boss) {
    const attacking = e.wind > 0 || e.strike > 0 || e.leaping, heavy = P.heavy && P.swingT > 0;
    if (attacking && (e.power || stabilityOf(e) >= COMBAT.armor) && !heavy) { // too steady (or too set on a power move) to interrupt
      e.kx = e.ky = 0; burst(e.x, e.y - 8 * (e.scale || 1), '#ffffff', 4);
    } else {
      if (attacking) { // staggered: the attack is cut short (the heavy blow even breaks a power move)
        e.stun = COMBAT.stagger * (e.power ? 1.6 : 1); e.wind = e.strike = 0;
        e.power = e.leaping = e.air = false; e.mark = null; e.frenzy = 0;
        burst(e.x, e.y - 12 * (e.scale || 1), '#ffe58a', 6);
      }
      e.hop = 0; e.lunge = 0; e.cd = Math.max(e.cd || 0, 0.8);
      if (e.shootT != null && (!e.powerShot || heavy)) { e.shootT = Math.max(e.shootT, 0.7); e.powerShot = false; } // a skeleton has to aim again
    }
  }
  Sound.play(crit ? 'crit' : 'hit'); Input.rumble(crit ? 0.6 : 0.4, 70);
  const weak = eff >= 1.2, tough = eff <= 0.8;
  floatText(e.x, e.y - 22 * (e.scale || 1), crit ? `${dmg}!` : `${dmg}`, crit ? '#ffe58a' : weak ? '#ff9a3c' : tough ? '#9a9aa8' : '#ffffff');
  if ((weak || tough) && !e.typeNote) { e.typeNote = true; floatText(e.x, e.y - 32 * (e.scale || 1), weak ? 'Weak!' : 'Resisted', weak ? '#ff9a3c' : '#9a9aa8'); }
  burst(e.x, e.y - 6, { wisp: '#b8a4ff', rockslime: '#7aa0d8', wolf: '#c8ccd6' }[e.kind] || '#6ac24a', crit ? 12 : 6);
  if (crit && inDungeon()) onDungeonCrit(e, dmg);
  if (e.hp <= 0 && !e.dead) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true; Sound.play('kill');
  burst(e.x, e.y - 6, '#ffffff', 10);
  for (const [id, p] of ENEMY[e.kind].drops) if (Math.random() < p) dropItem(id, 1, e.x, e.y - 4);
  if (e.set) { // dungeon monsters: extra loot that improves with depth
    const gd = DMOBS[e.kind] && DMOBS[e.kind].gold; if (gd) addGold(ri(...gd) * (1 + e.tier), e.x, e.y - 40);
    if (Math.random() < 0.03 + e.tier * 0.02) dropItem(e.tier >= 2 && Math.random() < 0.5 ? 'sapphire' : 'ruby', 1, e.x, e.y - 4);
    if (e.tier >= 2 && Math.random() < 0.25) dropItem('darkiron', 1, e.x, e.y - 4);
  }
  if (inDungeon()) onDungeonKill(e);
  if (inRealm()) onRealmKill(e);
  if (e.ub) onGuardianFall(e);
}
function hurtPlayer(raw, e, melee) { // melee: a monster's body-blow (stability decides who's pushed)
  if (Settings.god) { P.hurtT = 0.6; floatText(P.x, P.y - 30, 'God mode', '#ffe58a'); return; }
  // Armor soaks part of every hit; a raised shield stops much more but costs stamina
  let dmg = raw * (1 - ST.def / (ST.def + 20)) * (inDungeon() && hasBoon('stoneskin') ? 0.8 : 1);
  if (inDungeon()) RUN.cause = e.name || e.by || (e.t != null && e.big != null ? 'your own bomb' : 'a monster');
  const k = dist(e.x, e.y, P.x, P.y) || 1;
  let push = 190;
  if (P.blocking) {
    dmg *= 1 - ST.block; push = 90;
    spendSta(8 + raw);
    Sound.play('block'); Input.rumble(0.4, 90);
    burst(P.x + DIRV[P.dir][0] * 8, P.y - 12 + DIRV[P.dir][1] * 6, '#ffe8a0', 8);
    if (S.sta <= 0) { P.blocking = false; P.staDelay = 1.4; UI.toastOnce('Guard broken!'); }
    else if (melee && e.strike > 0 && !e.boss && e.kx != null) { e.strike = 0; e.stun = COMBAT.stagger * 0.7; } // a strike stopped by your shield leaves it reeling
  } else {
    Sound.play('hurt'); Input.rumble(0.8, 160);
    hitStop = Math.max(hitStop, COMBAT.hurtStop); quake = Math.max(quake, 0.12); // the hit lands hard
  }
  dmg = Math.max(P.blocking ? 0 : 1, Math.round(dmg));
  S.hp -= dmg; P.hurtT = P.blocking ? 0.5 : 1.0;
  if (melee) { // the clash: you're pushed by how steady it is against you, and it bounces off you
    const m = clash(stabilityOf(e), stabilityOf(P));
    push = 190 * m.def;
    if (!e.dead && e.kx != null) { const rb = STAB.contact * m.att; e.kx = (e.x - P.x) / k * rb; e.ky = (e.y - P.y) / k * rb; }
  }
  P.kx = (P.x - e.x) / k * push; P.ky = (P.y - e.y) / k * push;
  floatText(P.x, P.y - 30, dmg ? `-${dmg}` : 'Blocked!', dmg ? '#ff6a6a' : '#ffe8a0');
  if (e && e.hp != null && !e.dead && inDungeon() && hasBoon('thornshell')) damageEnemy(e, Math.max(1, Math.round(ST.atk * 0.6)), false, P.x, P.y, 140, 'pierce');
  if (S.hp <= 0 && luckRoll('save') && clock >= (P.luckSaveAt || 0)) { // Luck: a blow that should have knocked you out doesn't
    S.hp = 1; P.luckSaveAt = clock + PROG.luck.saveCD; P.hurtT = 1.2; floatText(P.x, P.y - 44, 'Lucky!', '#cfe8a0'); Sound.play('magic');
  }
  if (S.hp <= 0) faint();
}
function faint() {
  if (inDungeon() && hasBoon('secondwind') && !RUN.usedSecond) { // Second Wind: get back up once
    RUN.usedSecond = true; S.hp = Math.round(S.maxHp * 0.3); P.hurtT = 2;
    Sound.play('magic'); UI.banner('Second Wind!', "You're not done yet."); burst(P.x, P.y - 10, '#6fe3c8', 20);
    return;
  }
  const sum = inDungeon() ? runSummary() : null;
  leaveInterior(true); exitDungeon(true); leaveRealm(true);
  const lost = Math.min(1000, Math.floor(S.gold * 0.1));
  S.gold -= lost; S.hp = Math.round(S.maxHp * 0.5); S.energy = Math.round(S.maxEnergy * 0.5); S.sta = S.maxSta;
  S.time = Math.min(S.time + 120, nextDawnAt() - 1);
  enemies = []; P.kx = P.ky = 0;
  placePlayerHome(); snapCamera();
  const tell = () => UI.say('mirabel', [`You were found collapsed and carried home. Mirabel patched you up and charged ${lost}g for the potion.`, 'Be careful out there. Eat to restore health, and carry your blade.']);
  if (sum) UI.openRunSummary(sum, tell); else tell();
}

// ---------- A new day ----------
// Days roll over at dawn. Sleeping skips ahead to dawn at home; staying up all night just
// watches the sun rise wherever you are (you only get half your energy back).
const seasonOfNextDay = () => (S.day >= DAYS_PER_SEASON ? (S.season + 1) % 4 : S.season);
const nextDawnAt = () => 24 * 60 + DAWN[seasonOfNextDay()];
function newDay(slept) {
  if (S.book) S.mana = S.maxMana;
  const under = World !== OVERWORLD, keep = { World, W, H };
  if (slept) exitDungeon(true);
  else if (under) { World = OVERWORLD; W = OW; H = OH; } // farm work happens back home
  // Collect any items still lying around
  for (const d of drops) { const left = addItem(d.id, d.n); if (d.id === 'wood') S.stats.wood += d.n - left; if (d.id === 'shard') S.stats.shards += d.n - left; }
  drops = [];
  const sold = {};
  let total = 0;
  for (const c of S.crate) { total += ITEMS[c.id].sell * c.n; sold[c.id] = (sold[c.id] || 0) + c.n; }
  S.gold += total; S.stats.shipped += total; S.stats.earned = (S.stats.earned || 0) + total; S.crate = [];
  const eggs = layEggs();
  if (eggs) setTimeout(() => UI.toast(`Your hens laid ${eggs} egg${eggs > 1 ? 's' : ''}. Collect them from the nests.`, 'egg'), 2500);
  // Crops grow if watered
  for (const [i, c] of World.crops) {
    if (World.wet[i] && !c.ready) { c.age++; if (c.age >= CROPS[c.id].days) c.ready = true; }
  }
  // Advance the calendar
  S.day++;
  let newSeason = false, withered = 0;
  if (S.day > DAYS_PER_SEASON) {
    S.day = 1; S.season = (S.season + 1) % 4; newSeason = true;
    if (S.season === 0) S.year++;
    for (const [i, c] of [...World.crops]) if (!CROPS[c.id].seasons.includes(S.season)) { World.crops.delete(i); withered++; }
    SEAS = buildSeason(S.season);
  }
  S.weather = S.tomorrow;
  S.tomorrow = Math.random() < [0.25, 0.15, 0.25, 0.3][S.season] ? 'rain' : 'sun';
  if (S.day === 1) S.weather = 'sun';
  // Soil
  World.wet.fill(0);
  for (let i = 0; i < World.ground.length; i++) {
    if (World.ground[i] !== GND.TILLED) continue;
    if (!World.crops.has(i) && Math.random() < 0.12) { World.ground[i] = GND.GRASS; continue; }
    if (S.weather === 'rain') World.wet[i] = 1;
  }
  for (let i = 0; i < World.obj.length; i++) {
    if (World.obj[i] !== OB.SPRINKLER) continue;
    const x = i % W, y = Math.floor(i / W);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if (inb(x + ox, y + oy) && gAt(x + ox, y + oy) === GND.TILLED) World.wet[idx(x + ox, y + oy)] = 1;
  }
  World.hp.clear();
  dailyRespawn();
  if (!slept && under) { World = keep.World; W = keep.W; H = keep.H; }
  for (const f of Object.values(S.friends)) { f.talked = false; f.gifted = false; }
  S.time = DAWN[S.season];
  S.sta = S.maxSta;
  if (slept) {
    S.energy = S.maxEnergy; S.hp = S.maxHp;
    setTimeout(() => attrXP('con', XP_SOURCES.sleep[1]), 1500); // a night's sleep (once a day): Constitution
    enemies = []; P.toolT = 0; P.kx = P.ky = 0;
    placePlayerHome();
  } else S.energy = Math.max(S.energy, Math.round(S.maxEnergy * 0.5));
  if (!inDungeon()) { enemies = enemies.filter(e => e.kind !== 'wisp'); spawnNPCs(); }
  snapCamera();
  saveGame();
  Sound.play(slept ? 'sleep' : 'magic');
  const fade = document.getElementById('fade');
  fade.classList.toggle('dawn', !slept);
  fade.classList.add('on');
  UI.openSummary({ sold, total, slept, newSeason, withered }, () => fade.classList.remove('on'));
}

// ---------- Effects ----------
function burst(x, y, c, n) {
  for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 80, vy: -Math.random() * 70 - 10, g: 200, life: 0.4 + Math.random() * 0.3, t: 0, c, s: 2 });
}
function floatText(x, y, text, c) { floats.push({ x, y, text, c, t: 0 }); }
// ---------- Chest lids ----------
const lids = new Map(); // tile index -> { f: 0 closed .. 2 open, target, closeAt }
function openLid(i, closeAfter) {
  const l = lids.get(i) || { f: 0 };
  l.target = 2; l.closeAt = closeAfter ? clock + closeAfter : 0;
  lids.set(i, l); Sound.play('lid');
}
function closeLid(i) { const l = lids.get(i); if (l) { l.target = 0; l.closeAt = 0; } }
function updateLids(dt) {
  for (const [i, l] of lids) {
    if (l.closeAt && clock >= l.closeAt) { l.target = 0; l.closeAt = 0; }
    const before = l.f;
    l.f += Math.sign(l.target - l.f) * Math.min(Math.abs(l.target - l.f), dt * 9);
    if (before > 0.5 && l.f <= 0.5 && l.target === 0) Sound.play('lidclose');
    if (l.f === 0 && l.target === 0) lids.delete(i);
  }
}
function lidFrame(o, i) {
  let fr;
  if (o === OB.CRATE) fr = OVR['obj.crate'] ? [SPR.crate, SPR.crate, SPR.crate] : SPR.crateF;
  else if (o === OB.TESTCHEST) fr = OVR['obj.testchest'] ? [SPR.testchest, SPR.testchest, SPR.testchest] : SPR.testF;
  else fr = OVR['obj.loot'] || OVR['obj.lootOpen'] ? [SPR.loot, SPR.loot, SPR.lootOpen] : SPR.lootF;
  const l = lids.get(i);
  return fr[l ? Math.round(l.f) : o === OB.LOOTOPEN ? 2 : 0];
}
function updateFx(dt) {
  for (const p of parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  parts = parts.filter(p => p.t < p.life);
  for (const f of floats) { f.t += dt; f.y -= 18 * dt; }
  updateWitchFx(dt);
  floats = floats.filter(f => f.t < 1.2);
  // Chimney smoke
  smokeT -= dt;
  if (smokeT <= 0) {
    smokeT = 0.35;
    for (const b of World.buildings) if (b.kind === 'farmhouse' || b.kind === 'forge') {
      const sx = b.x * TS + (b.kind === 'farmhouse' ? 112 : 3 * TS + 8), sy = (b.y + b.h) * TS - SPR.bld[b.kind].height + 2;
      if (Math.abs(sx - P.x) < VW && Math.abs(sy - P.y) < VH) parts.push({ x: sx, y: sy, vx: 6 + Math.random() * 6, vy: -14, g: 0, life: 2.2, t: 0, c: 'rgba(220,220,230,.55)', s: 3 });
    }
  }
  // Ambient particles: petals, leaves, snow, fireflies
  ambT -= dt;
  if (ambT <= 0) {
    ambT = 0.25;
    const x = cam.x + Math.random() * VW, y = cam.y + Math.random() * VH * 0.5;
    if (inDungeon() || World.interior) { /* no weather or wildlife indoors or underground */ }
    else if (isNight() && Math.random() < 0.7) parts.push({ x, y: cam.y + Math.random() * VH, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10, g: 0, life: 3, t: 0, c: '#e8ff8a', s: 1, fly: 1 });
    else if (S.season === 0 && Math.random() < 0.5) parts.push({ x, y: cam.y - 4, vx: 12, vy: 14, g: 0, life: 6, t: 0, c: '#ffc8e0', s: 2 });
    else if (S.season === 2 && Math.random() < 0.6) parts.push({ x, y: cam.y - 4, vx: 10, vy: 16, g: 0, life: 6, t: 0, c: Math.random() < 0.5 ? '#e8902c' : '#c8602c', s: 2 });
  }
}

// ---------- Camera ----------
// Underground the camera frames the room you're in, and slides to the next one as you go through a door.
function camTarget() {
  if (inDungeon() && DUN.cur >= 0) return dungeonCam();
  if (World.interior) return interiorCam();
  const a = curArea();
  if (a) { // stay inside the area you're in
    const b = World.areaBox[a], fit = (p, lo, hi, v) => (hi - lo < v ? (lo + hi - v) / 2 : clamp(p, lo, hi - v));
    return [fit(P.x - VW / 2, b.x0 * TS, (b.x1 + 1) * TS, VW), fit(P.y - 10 - VH / 2, b.y0 * TS, (b.y1 + 1) * TS, VH)];
  }
  return [clamp(P.x - VW / 2, 0, W * TS - VW), clamp(P.y - 10 - VH / 2, 0, H * TS - VH)];
}
function snapCamera() { if (World.areaMap) P.area = heroArea() || P.area; [cam.x, cam.y] = camTarget(); }
function followCamera(dt) {
  const [tx, ty] = camTarget(), k = Math.min(1, dt * 10);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
}
function titleCamera() {
  const t = clock * 0.03;
  const c = cellOf('town'); // drifting over the town and the fjord
  cam.x = clamp((c.x + c.w / 2) * TS + Math.sin(t) * (c.w / 2 - 8) * TS - VW / 2, c.x * TS, (c.x + c.w) * TS - VW);
  cam.y = clamp((c.y + 26) * TS + Math.sin(t * 1.7) * 16 * TS - VH / 2, c.y * TS, (c.y + c.h) * TS - VH);
}

// ---------- Rendering ----------
function render() {
  const g = ctx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = false;
  g.fillStyle = inDungeon() ? '#08060c' : World.interior ? '#0d0a16' : '#10251a'; g.fillRect(0, 0, VW, VH);
  const qk = playing && quake > 0 ? Math.min(1, quake) * 10 : 0;
  const cx = Math.round(cam.x + (Math.random() - 0.5) * qk), cy = Math.round(cam.y + (Math.random() - 0.5) * qk);
  g.translate(-cx, -cy);
  const season = S && playing ? S.season : 0, time = S && playing ? S.time : 12 * 60;
  if (!SEAS) SEAS = buildSeason(season);
  const tx0 = Math.floor(cx / TS) - 1, ty0 = Math.floor(cy / TS) - 1, tx1 = Math.floor((cx + VW) / TS) + 1, ty1 = Math.floor((cy + VH) / TS) + 1;

  // Ground
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) drawGround(g, tx, ty);
  drawEdges(g, tx0, ty0, tx1, ty1);
  if (playing && S && S.book) drawMagicGround(g);
  const AR = playing ? curArea() : 0, away = (x, y) => AR && areaAt(Math.floor(x / TS), Math.floor(y / TS)) !== AR;
  if (AR) { // other areas lie in shadow
    g.fillStyle = 'rgba(6,10,14,.88)';
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (inb(tx, ty) && World.areaMap[idx(tx, ty)] !== AR) g.fillRect(tx * TS, ty * TS, TS, TS);
  }

  // Highlight target tile
  if (playing && Settings.highlight) {
    const it = S.inv[S.sel];
    if (it && ['tool', 'seed', 'place', 'special'].includes(ITEMS[it.id].cat)) {
      const [px, py] = P.target, X = px * TS, Y = py * TS;
      g.fillStyle = 'rgba(255,255,255,.55)';
      for (const [ox, oy, w, h] of [[0, 0, 4, 1], [0, 0, 1, 4], [12, 0, 4, 1], [15, 0, 1, 4], [0, 15, 4, 1], [0, 12, 1, 4], [12, 15, 4, 1], [15, 12, 1, 4]]) g.fillRect(X + ox, Y + oy, w, h);
    }
  }

  // Y-sorted drawables
  const list = [];
  const tall = World.realm ? 12 : 7, wide = World.realm ? 4 : 3; // trees reach this far above and beside their tiles (the Vale's giants even more)
  for (let ty = ty0; ty <= ty1 + tall; ty++) for (let tx = tx0 - wide; tx <= tx1 + wide; tx++) {
    if (!inb(tx, ty) || !dunVis(tx, ty)) continue;
    const i = idx(tx, ty), o = World.obj[i];
    if (AR && World.areaMap[i] !== AR) continue;
    if (o && o !== OB.BLOCK && !OBJ_INFO[o].flat) list.push({ y: ty * TS + 14, k: 0, o, tx, ty, i });
    const c = World.crops.get(i);
    if (c) list.push({ y: ty * TS + 13, k: 1, c, tx, ty });
  }
  for (const b of World.buildings) {
    const spr = b.kind === 'portal' ? SPR.portalF[Math.floor(clock * 6) % 4] : SPR.bld[b.kind], bx = b.x * TS, by = (b.y + b.h) * TS - spr.height;
    if (bx > cx + VW || bx + spr.width < cx || by > cy + VH || by + spr.height < cy || !dunVis(b.x, b.y) || (AR && areaAt(b.x, b.y + b.h - 1) !== AR)) continue;
    list.push({ y: (b.y + b.h) * TS - 1, k: 2, b, spr, bx, by });
  }
  if (playing) {
    if (World === OVERWORLD) for (const n of npcs) if (n.visible && !away(n.x, n.y)) list.push({ y: n.y, k: 3, n });
    if (World === OVERWORLD || inRealm()) for (const c of critters) if (!away(c.x, c.y)) list.push({ y: c.y, k: 8, c });
    if (inRealm() || World.fmap) realmDrawables(list);
    if (World.interior) interiorDrawables(list);
    for (const sh of shots) list.push({ y: sh.y + 10, k: 7, sh });
    for (const e of enemies) if (!away(e.x, e.y)) list.push({ y: e.y, k: 4, e });
    for (const d of drops) if (dunVis(Math.floor(d.x / TS), Math.floor(d.y / TS)) && !away(d.x, d.y)) list.push({ y: d.y, k: 5, d });
    if (inDungeon()) dungeonDrawables(list);
    list.push({ y: P.y, k: 6 });
  }
  list.sort((a, b) => a.y - b.y);
  for (const d of list) {
    switch (d.k) {
      case 0: drawObj(g, d.o, d.tx, d.ty, d.i); break;
      case 1: g.drawImage(SPR.crop[d.c.id][d.c.ready ? 4 : d.c.age === 0 ? 0 : Math.min(3, 1 + Math.floor(d.c.age / CROPS[d.c.id].days * 3))], d.tx * TS, d.ty * TS - 4); break;
      case 2: { // buildings fade a little when you walk behind them
        const behind = playing && P.y < d.b.y * TS + 6 && P.y > d.by + 12 && P.x > d.bx + 4 && P.x < d.bx + d.spr.width - 4;
        if (behind) g.globalAlpha = 0.55;
        g.drawImage(d.spr, d.bx, d.by); g.globalAlpha = 1; break;
      }
      case 3: drawVillager(g, d.n); break;
      case 4: drawEnemy(g, d.e); break;
      case 5: g.drawImage(SPR.shadow, Math.round(d.d.x) - 6, Math.round(d.d.y) - 2); g.drawImage(ICONS[d.d.id], Math.round(d.d.x) - 8, Math.round(d.d.y + d.d.z - 14 + Math.sin(clock * 4 + d.d.x) * 1.5)); break;
      case 6: drawPlayer(g); break;
      case 7: drawShot(g, d.sh); break;
      case 8: drawCritter(g, d.c); break;
      case 9: d.fn(g); break;
    }
  }
  if (playing && inDungeon()) drawDungeonTop(g);
  if (playing && S && S.book) { drawMagicTop(g); drawSpellAim(g); }
  if (playing && inRealm()) drawRealmTop(g);

  // Particles & floating text
  for (const p of parts) {
    let a = 1 - p.t / p.life;
    if (p.fly) a = 0.5 + 0.5 * Math.sin(p.t * 6 + p.x);
    g.globalAlpha = clamp(a, 0, 1); g.fillStyle = p.c;
    g.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
  }
  g.globalAlpha = 1;

  // Weather
  if (S && playing && S.weather === 'rain' && !inDungeon() && !World.interior) {
    if (S.season === 3) {
      g.fillStyle = 'rgba(255,255,255,.85)';
      for (let i = 0; i < 90; i++) { const x = cx + ((i * 73.3 + clock * 14 + Math.sin(clock + i) * 8) % (VW + 20)) - 10, y = cy + ((i * 41.7 + clock * 24) % (VH + 20)) - 10; g.fillRect(Math.round(x), Math.round(y), 2, 2); }
    } else {
      g.strokeStyle = 'rgba(170,200,255,.55)'; g.lineWidth = 1; g.beginPath();
      for (let i = 0; i < 110; i++) { const x = cx + ((i * 53.7 + clock * 70) % (VW + 40)) - 20, y = cy + ((i * 97.1 + clock * 260) % (VH + 20)) - 10; g.moveTo(x, y); g.lineTo(x - 3, y + 7); }
      g.stroke();
    }
  }

  drawLighting(g, cx, cy, time);

  if (playing && World === OVERWORLD) drawWitchTop(g, cx, cy);
  for (const f of floats) {
    g.globalAlpha = clamp(1.4 - f.t, 0, 1);
    g.font = 'bold 8px "Pixelify Sans", monospace'; g.textAlign = 'center';
    g.fillStyle = '#1a1020'; g.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1);
    g.fillStyle = f.c; g.fillText(f.text, Math.round(f.x), Math.round(f.y));
  }
  g.globalAlpha = 1;
}

// Soft edges: every ground in EDGE_LAYERS is drawn on a grid offset by half a tile, lowest layer
// first, so its edges come out soft and rounded (see edgeSet in js/sprites.js). Tilled soil uses
// the watered look in each quarter that lies on a watered tile.
function drawEdges(g, tx0, ty0, tx1, ty1) {
  if (World.dungeon || World.interior) return;
  const G = World.ground;
  for (const L of EDGE_LAYERS) {
    const E = SEAS.edges[L.id], gnd = L.gnd, is = (x, y) => (x >= 0 && y >= 0 && x < W && y < H && G[y * W + x] === gnd ? 1 : 0);
    for (let cy = ty0 - 1; cy <= ty1; cy++) for (let cx = tx0 - 1; cx <= tx1; cx++) {
      const m = is(cx, cy) | (is(cx + 1, cy) << 1) | (is(cx, cy + 1) << 2) | (is(cx + 1, cy + 1) << 3);
      if (!m) continue;
      const X = cx * TS + 8, Y = cy * TS + 8, hv = hash2(cx, cy, 99);
      g.drawImage(m === 15 && !E.sheetMiddle ? pickVariant(E.full, E.plainKey, hv) : E.pieces[m], X, Y); // solid stretches: the plain tiles and their variants
      if (E.wetPieces) for (let k = 0; k < 4; k++) {
        const qx = k & 1, qy = k >> 1;
        if (!((m >> k) & 1) || !World.wet[idx(cx + qx, cy + qy)]) continue;
        g.drawImage(m === 15 && !E.sheetWetMiddle ? E.wetFull[0] : E.wetPieces[m], qx * 8, qy * 8, 8, 8, X + qx * 8, Y + qy * 8, 8, 8);
      }
    }
  }
}
// What shows under the rounded-off corners of a blended ground: the most common lower ground around it
const EDGE_BASES = [GND.GRASS, GND.WATER, GND.SAND, GND.FOREST, GND.PATH, GND.PLAZA, GND.HIGHLAND, GND.ROCKY, GND.TILLED];
function edgeBase(tx, ty, lv) {
  let best = GND.GRASS, bn = 0;
  const cnt = {};
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const t = gAt(tx + dx, ty + dy), l = EDGE_LEVEL[t] || 0;
    if (l >= lv || !EDGE_BASES.includes(t)) continue;
    cnt[t] = (cnt[t] || 0) + 1 + l * 0.01;
    if (cnt[t] > bn) { bn = cnt[t]; best = t; }
  }
  return best;
}
// Which variant of a tile goes where: evenly, or by the weights in TILE_WEIGHTS (assets/sprites.js).
// With 4 or more variants and no weights, the last one is a rare accent on about 6% of tiles.
const variantCum = new WeakMap();
function pickVariant(list, key, h) {
  let cum = variantCum.get(list);
  if (!cum) {
    const n = list.length, TW = typeof TILE_WEIGHTS === 'object' && TILE_WEIGHTS, user = TW && ((list.wkey && TW[list.wkey]) || TW[key]); // a season's own strip has its own weights (tile.grass.spring)
    const w = Array.isArray(user) && user.some(v => +v > 0) ? list.map((_, k) => Math.max(0, +user[k] || 0)) : list.map((_, k) => (n >= 4 && k === n - 1 ? 0.06 * (n - 1) / 0.94 : 1));
    const tot = w.reduce((a, b) => a + b, 0); let acc = 0;
    cum = w.map(v => (acc += v / tot));
    variantCum.set(list, cum);
  }
  for (let k = 0; k < cum.length; k++) if (h < cum[k]) return list[k];
  return list[list.length - 1];
}
function drawGround(g, tx, ty) {
  if (!inb(tx, ty) || !dunVis(tx, ty)) return;
  const i = idx(tx, ty), gt = World.ground[i], X = tx * TS, Y = ty * TS, h = hash2(tx, ty, 99);
  let img;
  switch (EDGE_LEVEL[gt] && !World.dungeon ? edgeBase(tx, ty, EDGE_LEVEL[gt]) : gt) { // blended grounds draw what's beneath them; drawEdges adds the rest
    case GND.GRASS: img = pickVariant(SEAS.grass, 'tile.grass', h); break;
    case GND.FOREST: img = pickVariant(SEAS.forest, 'tile.forest', h); break;
    case GND.PATH: img = pickVariant(SPR.path, 'tile.path', h); break;
    case GND.WATER: {
      const deep = gAt(tx, ty - 7) === GND.WATER && gAt(tx, ty + 7) === GND.WATER && gAt(tx - 7, ty) === GND.WATER && gAt(tx + 7, ty) === GND.WATER && gAt(tx - 5, ty - 5) === GND.WATER && gAt(tx + 5, ty + 5) === GND.WATER;
      img = (deep ? SPR.waterDeep : SPR.water)[(Math.floor(clock * 1.5) + ((tx * 7 + ty * 3) % 3)) % 3]; break;
    }
    case GND.FALLS: img = SPR.falls[Math.floor(clock * 8 + tx) % 3]; break;
    case GND.CLIFF: { // a tall rock face: bottom row, middle rows, and a grassy lip on top; highland plateau behind
      const d = World.cliffD[i], top = d === CLIFF_FACE || (d < CLIFF_FACE && gAt(tx, ty - 1) !== GND.CLIFF);
      img = d > CLIFF_FACE ? pickVariant(SEAS.plateau, 'tile.plateau', h) : top ? SEAS.cliff[0] : d === 1 ? SEAS.cliff[1] : SEAS.cliff[2 + (h < 0.5 ? 0 : 1)];
      break;
    }
    case GND.SAND: img = pickVariant(SPR.sand, 'tile.sand', h); break;
    case GND.TILLED: img = World.wet[i] ? SPR.tilledWet : SPR.tilled; break;
    case GND.PLAZA: img = SPR.plaza; break;
    case GND.ROCKY: img = pickVariant(SPR.rocky, 'tile.rocky', h); break;
    case GND.BRIDGE: img = SPR.bridge; break;
    case GND.DFLOOR: img = dungeonTiles(DUN.tier).floor[h < 0.7 ? 0 : h < 0.88 ? 1 : 2]; break;
    case GND.HIGHLAND: img = pickVariant(SEAS.plateau, 'tile.plateau', h); break;
    case GND.VOID: img = SPR.void[h < 0.75 ? 0 : h < 0.92 ? 1 : 2]; break;
    case GND.IFLOOR: case GND.IWALL: case GND.IDOOR: drawInteriorGround(g, tx, ty, gt, X, Y, h); img = null; break;
    case GND.DWALL: img = gAt(tx, ty + 1) === GND.DFLOOR ? dungeonTiles(DUN.tier).face : dungeonTiles(DUN.tier).top; break;
  }
  if (img) g.drawImage(img, X, Y);
  if (gt === GND.DFLOOR && DUN.doorAt.size) { const d = DUN.doorAt.get(i); if (d) drawDoorFrame(g, X, Y, d); }
  if (World.dungeon) { const o = World.obj[i]; if (o && OBJ_INFO[o].flat) drawHazard(g, o, X, Y, i); }
  else if (World.interior && World.obj[i] === OB.RUG) g.drawImage(SPR.furn[OB.RUG], X, Y);
  if (World.realm && (gt === GND.GRASS || gt === GND.FOREST || gt === GND.HIGHLAND) && h > 0.9) { // tiny glowing spores
    const k = Math.floor(h * 1000), tw = 0.5 + 0.5 * Math.sin(clock * 2 + k);
    g.globalAlpha = tw; g.fillStyle = ['#c8f0ff', '#e8c8ff', '#9ae8c8', '#fff0a0'][k % 4]; g.fillRect(X + (k % 13) + 1, Y + ((k >> 3) % 13) + 1, 1, 1); g.globalAlpha = 1;
  }
  if (gt === GND.CLIFF && World.cliffD[i] > CLIFF_FACE && tx < W - 1 && gAt(tx + 1, ty) !== GND.CLIFF && gAt(tx + 1, ty) !== GND.FALLS) g.drawImage(SEAS.cliffSide, X, Y);
  if (gt === GND.WATER) {
    const w = (x, y) => { const t = gAt(x, y); return t === GND.WATER || t === GND.BRIDGE || t === GND.FALLS; };
    if (gAt(tx, ty - 1) === GND.FALLS) { g.fillStyle = '#ffffff'; for (let k = 0; k < 6; k++) g.fillRect(X + ((k * 5 + Math.floor(clock * 9)) % 15), Y + ((k * 3 + Math.floor(clock * 6)) % 6), 2, 2); }
    if (!w(tx, ty - 1)) { g.fillStyle = '#2c5a8a'; g.fillRect(X, Y, 16, 2); g.fillStyle = '#a8d4f5'; g.fillRect(X, Y + 2, 16, 1); }
    g.fillStyle = '#a8d4f5';
    if (!w(tx, ty + 1)) g.fillRect(X, Y + 15, 16, 1);
    if (!w(tx - 1, ty)) g.fillRect(X, Y, 1, 16);
    if (!w(tx + 1, ty)) g.fillRect(X + 15, Y, 1, 16);
  }
}

// Objects taller or wider than a tile: bottom-middle sits on the tile
// Stands an object on its tile: bottom-centre, so art bigger than 16x16 grows up and out (16x16 fills the tile)
function drawTall(g, img, X, Y) { g.drawImage(img, X + 8 - (img.width >> 1), Y + 16 - img.height); }
function drawTree(g, img, x, y, baseY) {
  const behind = playing && P.y < baseY && P.y > baseY - img.height + 10 && Math.abs(P.x - (x + img.width / 2)) < img.width / 2 - 2;
  if (behind) g.globalAlpha = 0.55;
  g.drawImage(img, x, y);
  g.globalAlpha = 1;
}
// An object's look on this tile: one of its variants if you've drawn some (obj.rock2, obj.rock3 ...), picked per tile
const objImg = (name, tx, ty) => { const v = SPR.vars && SPR.vars[name]; return v ? v[Math.floor(hash2(tx, ty, 93) * v.length)] : SPR[name]; };
function drawObj(g, o, tx, ty, i) {
  const sh = shakes.get(i), ox = sh ? Math.round(Math.sin(sh * 70) * 1.5) : 0, X = tx * TS + ox, Y = ty * TS;
  switch (o) {
    case OB.OAK: case OB.PINE: case OB.DENSE: { // a few shapes of each (built-in or your own), picked per tile
      const set = o === OB.OAK ? SEAS.oaks : SEAS.pines, img = set[Math.floor(hash2(tx, ty, 91) * set.length)];
      drawTree(g, img, X + 8 - (img.width >> 1), Y + 17 - img.height, Y + 15); break;
    }
    case OB.STUMP: drawTall(g, objImg('stump', tx, ty), X, Y); break;
    case OB.ROCK: drawTall(g, objImg('rock', tx, ty), X, Y); break;
    case OB.BOULDER: drawTall(g, objImg('boulder', tx, ty), X, Y); break;
    case OB.CRYSTAL: drawTall(g, objImg('crystal', tx, ty), X, Y); break;
    case OB.ORE: drawTall(g, objImg('ore', tx, ty), X, Y); break;
    case OB.WEED: drawTall(g, SEAS.weed, X, Y); break;
    case OB.TWIG: drawTall(g, objImg('twig', tx, ty), X, Y); break;
    case OB.BUSH: drawTall(g, SEAS.bush, X, Y); break;
    case OB.CAP: drawTall(g, objImg('cap', tx, ty), X, Y); break;
    case OB.DEW: drawTall(g, objImg('dew', tx, ty), X, Y); break;
    case OB.GLOW: drawTall(g, objImg('glow', tx, ty), X, Y); break;
    case OB.HEATHER: drawTall(g, objImg('heather', tx, ty), X, Y); break;
    case OB.FENCE: {
      const m = (oAt(tx - 1, ty) === OB.FENCE ? 1 : 0) | (oAt(tx + 1, ty) === OB.FENCE ? 2 : 0) | (oAt(tx, ty - 1) === OB.FENCE ? 4 : 0) | (oAt(tx, ty + 1) === OB.FENCE ? 8 : 0);
      drawTall(g, SPR.fence[m], X, Y); break;
    }
    case OB.SPRINKLER: g.drawImage(SPR.sprinkler, X, Y); break;
    case OB.LANTERN: drawTall(g, SPR.lantern, X, Y); break;
    case OB.LAMP: drawTall(g, SPR.lamp, X, Y); break;
    case OB.CRATE: g.drawImage(lidFrame(o, i), X, Y); break;
    case OB.SIGN: g.drawImage(SPR.sign, X, Y); break;
    case OB.TESTCHEST: g.drawImage(lidFrame(o, i), X, Y); break;
    case OB.STAIRS: g.drawImage(SPR.stairs, X, Y); break;
    case OB.LADDER: drawTall(g, SPR.ladder, X, Y); break;
    case OB.LOOT: case OB.LOOTOPEN: g.drawImage(lidFrame(o, i), X, Y); break;
    case OB.DBARS: g.drawImage(SPR.bars, X, Y); break;
    case OB.DART: g.drawImage(SPR.dart[0], X, Y); break;
    case OB.NEST: g.drawImage(SPR.nest, X, Y); break;
    case OB.RUNESTONE: case OB.RUNEICE: drawRuneStone(g, o, tx, ty, i); break;
    case OB.RUNETABLE: drawTall(g, SPR.runetable, X, Y); break;
    case OB.LUTE: g.drawImage(SPR.furn[OB.LUTE], X, Y - 2 + Math.round(Math.sin(clock * 3) * 1)); break;
    default: if (o >= OB.BED && o <= OB.RACK) drawFurniture(g, o, X, Y); break;
    case OB.GIANT: drawTree(g, SPR.giant, X + 8 - 40, Y + 17 - SPR.giant.height, Y + 15); break;
    case OB.HOMETREE: drawTree(g, SPR.hometree, X + 8 - 56, Y + 17 - SPR.hometree.height, Y + 15); break;
    case OB.BIGSHROOM: drawTall(g, SPR.bigshroom, X, Y); break;
    case OB.MOONBLOOM: drawTall(g, SPR.moonbloom, X, Y); break;
    case OB.CLIMB: g.drawImage(SPR.climb, X, Y + 16 - SPR.climb.height); break;
    case OB.CLIMBTOP: g.drawImage(SPR.climbtop, X, Y); break;
    case OB.CRATES: drawTall(g, SPR.crates, X, Y); break;
    case OB.LEAVES: drawTall(g, SPR.leaves, X, Y); break;
    case OB.LADDERUP: drawTall(g, SPR.ladderup, X, Y); break;
    case OB.NESTEGG: g.drawImage(SPR.nestEgg, X, Y); break;
    case OB.WORKBENCH: g.drawImage(SPR.st_workbench, X, Y); break;
    case OB.FORGE: g.drawImage(SPR.st_forge, X, Y); break;
    case OB.ANVIL: g.drawImage(SPR.st_anvil, X, Y); break;
    case OB.ALTAR: g.drawImage(SPR.st_altar, X, Y); break;
    case OB.STARFORGE: g.drawImage(SPR.st_starforge, X, Y); break;
    case OB.DLOCK: g.drawImage(SPR.lockdoor, X, Y); break;
    case OB.DCRACK: g.drawImage(SPR.crack, X, Y); break;
    case OB.PEDESTAL: {
      g.drawImage(SPR.pedestal, X, Y);
      const b = DUN.peds.get(i);
      if (b) g.drawImage(SPR.mystery, X, Y - 13 + Math.round(Math.sin(clock * 3 + tx) * 2)); // what it does stays a mystery
      break;
    }
    case OB.TORCH: drawTall(g, SPR.torch, X, Y); break;
    case OB.GEMROCK: g.drawImage(SPR.gemrock, X, Y); break;
    case OB.DARKORE: g.drawImage(SPR.darkore, X, Y); break;
    case OB.LOVESIGN: drawTall(g, SPR.lovesign, X, Y); break;
  }
}
function drawPlayer(g) {
  if (drawHeroHex(g, true)) return;
  if (P.hex && P.hex.kind === 'zap') g.filter = 'brightness(0.45)';
  drawPlayerBody(g);
  g.filter = 'none';
  drawHeroHex(g, false);
}
function drawPlayerBody(g) {
  const x = Math.round(P.x), y = Math.round(P.y), frames = heroFrames();
  if (!P.swimming) g.drawImage(SPR.shadow, x - 6, y - 2);
  const blink = P.hurtT > 0 && !P.blocking && Math.floor(P.hurtT * 14) % 2;
  // Dive roll: tumble the whole sprite
  if (P.rollT > 0) {
    const pr = 1 - P.rollT / P.rollDur, spin = (P.rollVx < 0 || (P.rollVx === 0 && P.dir === 2) ? -1 : 1) * pr * Math.PI * 2;
    g.save(); g.translate(x, y - 10); g.rotate(spin); g.drawImage(frames[P.dir][1], -8, -17); g.restore();
    return;
  }
  // Swinging a tool or weapon
  const swing = P.toolT > 0 ? [ICONS[P.toolId], P.toolT, P.toolDur] : P.swingT > 0 && P.swingId ? [ICONS[P.swingId], P.swingT, P.swingDur] : null;
  const drawSwing = () => {
    if (!swing) return;
    const [icon, t, dur] = swing, lin = 1 - t / dur, pr = P.toolT > 0 ? lin : 1 - (1 - lin) * (1 - lin); // weapons snap out fast, then ease
    const base = P.toolT > 0 ? DIR_ANG[P.dir] : P.swingA ?? DIR_ANG[P.dir], dx = Math.cos(base), dy = Math.sin(base);
    const tool = P.toolT > 0, C = tool ? COMBO[0] : swingC(), side = (Math.cos(base) < -0.1 ? -1 : 1) * Math.sign(C.sweep), wide = Math.abs(C.sweep);
    const a = base + side * (pr * 2.0 * wide - 1.2 * wide);
    if (!tool) { // the slash: an arc that sweeps with the blade and fades
      const w = weaponTypes(P.swingId), el = Object.entries(w).filter(([k]) => DTYPES[k].fx).sort((p, q) => q[1] - p[1])[0];
      const col = el ? DTYPES[el[0]].c : '#ffffff', R0 = ST.reach * C.reach - 3, a0 = base - side * 1.2 * wide, a1 = a;
      g.save(); g.globalAlpha = Math.max(0, 0.9 - pr * 0.7); g.strokeStyle = col; g.lineWidth = P.combo === 2 || P.heavy ? 3 : 2;
      g.beginPath(); g.arc(x, y - 10, R0, Math.min(a0, a1), Math.max(a0, a1)); g.stroke();
      g.globalAlpha *= 0.6; g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.beginPath(); g.arc(x, y - 10, R0 - 3, Math.min(a0, a1), Math.max(a0, a1)); g.stroke();
      g.restore();
    }
    g.save();
    g.translate(x + dx * 3, y - 12 + dy * 2);
    g.rotate(a + Math.PI / 4);
    g.drawImage(icon, -2, -14);
    g.restore();
  };
  // Raised shield while blocking
  const drawShield = () => {
    if (!P.blocking || !S.equip.shield) return;
    const [dx, dy] = DIRV[P.dir];
    g.drawImage(ICONS[S.equip.shield], x - 8 + dx * 8, y - 22 + dy * 5);
  };
  const swingBehind = swing && Math.sin(P.toolT > 0 ? DIR_ANG[P.dir] : P.swingA ?? DIR_ANG[P.dir]) < -0.3;
  if (swingBehind) drawSwing(); // swings aimed upward pass behind the hero
  if (P.dir === 1) drawShield();
  if (P.swimming && !blink) {
    const bob = Math.round(Math.sin(clock * 3) * 1), img = frames[P.dir][P.moving ? P.frame : 0];
    g.drawImage(img, 0, 0, 16, 15, x - 8, y - 15 + bob, 16, 15);
    g.strokeStyle = 'rgba(220,240,255,.8)'; g.beginPath(); g.ellipse(x, y - 1 + bob, 8, 2.5, 0, 0, Math.PI * 2); g.stroke();
    if (P.moving && Math.random() < 0.3) parts.push({ x: x + (Math.random() - 0.5) * 10, y: y - 1, vx: 0, vy: -4, g: 0, life: 0.4, t: 0, c: 'rgba(220,240,255,.8)', s: 1 });
    return;
  }
  if (!blink) {
    // The legs follow the way you move; the body and head face where you're looking.
    const look = P.dir, move = P.moving ? (P.moveDir ?? look) : look, set = P.moving && P.sprinting && frames.run ? frames.run : frames;
    let f = P.moving ? P.frame : 0;
    if (P.moving && (move ^ 1) === look) f = (4 - f) % 4; // backpedal: the step cycle runs in reverse
    const breathe = !P.moving && !P.blocking && P.swingT <= 0 && P.toolT <= 0 && Math.floor(clock * 1.4) % 2 ? 1 : 0;
    const lean = P.moving && P.sprinting ? (move === 2 ? -1 : move === 3 ? 1 : 0) : 0, crouch = P.blocking ? 1 : 0;
    g.drawImage(set[move][f], 0, 21, 16, 7, x - 8, y - 6, 16, 7);
    g.drawImage(set[look][f], 0, 0, 16, 21, x - 8 + lean, y - 27 + breathe + crouch, 16, 21);
  }
  if (P.dir !== 1) drawShield();
  if (!swingBehind) drawSwing();
  if (P.charging) drawCharge(g, x, y);
}
// Gathering a heavy blow: sparks drawn in toward the weapon, and a bright flash once it's ready
function drawCharge(g, x, y) {
  const k = Math.min(1, P.charge / COMBAT.charge), a = attackAngle(), hx = x + Math.cos(a) * 9, hy = y - 12 + Math.sin(a) * 7;
  g.save();
  if (P.charged) {
    const on = Math.floor(clock * 16) % 2;
    g.fillStyle = on ? '#ffffff' : '#ffe58a';
    g.fillRect(Math.round(hx) - 3, Math.round(hy), 7, 1); g.fillRect(Math.round(hx), Math.round(hy) - 3, 1, 7);
    g.globalAlpha = 0.35; g.strokeStyle = '#ffe58a'; g.beginPath(); g.ellipse(x, y - 1, 10, 4, 0, 0, Math.PI * 2); g.stroke();
  } else {
    g.fillStyle = '#ffe58a';
    for (let n = 0; n < 4; n++) { const b = clock * 5 + n * Math.PI / 2, r = 14 * (1 - k) + 2; g.fillRect(Math.round(hx + Math.cos(b) * r), Math.round(hy + Math.sin(b) * r * 0.7), 1, 1); }
    g.globalAlpha = 0.5; g.strokeStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y - 1, 10 * k, 4 * k, 0, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
}
function drawEnemy(g, e) {
  const t = ENEMY[e.kind], kk = e.base || e.kind, sc = e.scale || 1;
  // Winding up an attack (or a skeleton taking aim): it shakes, and flashes white just before it goes
  const aimT = e.powerShot ? COMBAT.powerWind : 0.35; // a skeleton taking aim
  const tele = e.wind > 0 ? 1 - e.wind / e.windMax : kk === 'skeleton' && e.shootT > 0 && e.shootT < aimT && !e.dummy ? 1 - e.shootT / aimT : -1;
  const bang = tele >= 0 && (e.wind > 0 ? e.power : e.powerShot); // only power moves get the "!"
  const glint = tele > 0.6 && Math.floor(clock * 24) % 2 === 0, white = e.flash > 0 || glint;
  let f = Math.floor(clock * 4 + e.t * 5) % 2, key = t.spr, set;
  if (e.kind === 'wolf') { key = e.face > 0 ? 'wolfR' : 'wolf'; f = e.run ? Math.floor(clock * 10) % 2 : 0; }
  if (e.set) { // dungeon monsters
    if (kk === 'bat') f = Math.floor(clock * 10) % 2; else if (kk !== 'dslime') f = e.run !== false ? Math.floor(clock * 6) % 2 : 0;
    set = white ? (e.face > 0 ? e.set.RW : e.set.LW) : (e.face > 0 ? e.set.R : e.set.L);
  } else set = white && SPR[key + 'W'] ? SPR[key + 'W'] : SPR[key];
  g.globalAlpha = e.fade * (e.kind === 'wisp' ? 0.88 : 1);
  const ex = Math.round(e.x) + (tele >= 0 ? Math.round(Math.sin(clock * 70)) : 0), ey = Math.round(e.y);
  if (!e.fly || e.boss) { const sw = SPR.shadow.width * sc, sh = SPR.shadow.height * sc; g.drawImage(SPR.shadow, ex - sw / 2, ey - sh / 2, sw, sh); }
  let bob = e.fly || kk === 'bat' ? Math.round((Math.sin(clock * 3 + e.t * 7) * 2 - 8) * sc) : e.hop > 0 ? -2 : 0;
  if (e.bid === 'gelmaw' && e.hop > 0) bob = -Math.round(Math.sin(Math.PI * (1 - e.hop / 0.55)) * 18);
  if (e.leaping) bob = -Math.round(Math.sin(Math.PI * (1 - e.hop / 0.6)) * 26); // a power leap: high in the air
  if (e.mark) { // where a leap will land: a red ring that tightens as it falls
    const k = e.leaping ? 1 - e.hop / 0.6 : 0, r = (e.kind === 'rockslime' ? 30 : 24) * sc * (1.3 - 0.3 * k);
    g.save(); g.globalAlpha = 0.35 + 0.4 * k; g.strokeStyle = '#ff4a4a'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(Math.round(e.mark.x), Math.round(e.mark.y), r, r * 0.45, 0, 0, Math.PI * 2); g.stroke();
    g.globalAlpha *= 0.35; g.fillStyle = '#ff4a4a'; g.fill(); g.restore();
  }
  if (e.wave) { // the shockwave of a landing
    const k = e.wave.t / 0.35, r = e.wave.r * (0.4 + 0.6 * k);
    g.save(); g.globalAlpha = 0.8 * (1 - k); g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(Math.round(e.x), Math.round(e.y), r, r * 0.45, 0, 0, Math.PI * 2); g.stroke(); g.restore();
  }
  const img = set[e.hop > 0 ? 0 : f], iw = img.width * sc, ih = img.height * sc;
  if (e.frozen > 0) g.filter = 'saturate(0.2) brightness(1.5) sepia(0.4) hue-rotate(170deg)';
  else if (e.chill > 0.2) g.filter = `saturate(${1 - e.chill * 0.6}) brightness(${1 + e.chill * 0.3})`;
  g.drawImage(img, Math.round(ex - iw / 2), ey - ih + 1 + bob, iw, ih);
  g.filter = 'none';
  if (e.frozen > 0) { g.globalAlpha = 0.3; g.fillStyle = '#c8f0ff'; g.fillRect(Math.round(ex - iw / 2) - 1, ey - ih + bob, iw + 2, ih + 2); g.globalAlpha = 0.9; g.fillStyle = '#ffffff'; g.fillRect(Math.round(ex - iw / 2), ey - ih + bob + 1, 2, 2); }
  g.globalAlpha = 1;
  const fx = [e.burn && '#ff8a2a', e.poison && e.poison.length && '#7ae87a', (e.chill > 0.05 || e.frozen > 0) && '#8ad8ff', e.expose && '#c8a8ff'].filter(Boolean);
  fx.forEach((c, k) => { const px = ex - fx.length * 2 + k * 4, py = ey - (e.boss ? ih + 6 : 23) + bob; g.fillStyle = '#1a1020'; g.fillRect(px - 1, py - 1, 4, 4); g.fillStyle = c; g.fillRect(px, py, 2, 2); });
  if (e.hp < e.max && !e.boss) { g.fillStyle = '#1a1020'; g.fillRect(ex - 7, ey - 19 + bob, 14, 3); g.fillStyle = '#e0404a'; g.fillRect(ex - 6, ey - 18 + bob, Math.max(0, Math.round(12 * e.hp / e.max)), 1); }
  if (bang && e.fade > 0.5) { // a power move coming: the "!" over its head, yellow, turning red just before
    const mx = Math.round(e.x), my = ey - Math.max(ih, 16) - 9 + bob, c = tele > 0.6 ? '#ff4a4a' : '#ffd84a';
    g.fillStyle = '#1a1020'; g.fillRect(mx - 2, my - 1, 4, 9);
    g.fillStyle = c; g.fillRect(mx - 1, my, 2, 4); g.fillRect(mx - 1, my + 5, 2, 2);
  }
  if (e.stun > 0 && e.fade > 0.5) { // staggered: stars circle its head
    const my = ey - Math.max(ih, 16) - 4 + bob;
    for (let k = 0; k < 3; k++) { const a = clock * 8 + k * 2.1; g.fillStyle = k % 2 ? '#ffe58a' : '#ffffff'; g.fillRect(Math.round(e.x + Math.cos(a) * 6) - 1, Math.round(my + Math.sin(a) * 2) - 1, 2, 2); }
  }
}

function darkness(time) {
  if (inDungeon()) return 0.45;
  if (World.interior) return isNightNow() ? 0.4 : 0.1;
  let a = 0;
  const season = S && playing ? S.season : 0, dawn = DAWN[season], dusk = DUSK[season];
  if (time < dawn + 30) a = 0.25 * (1 - (time - dawn) / 30);
  else if (time >= dusk) a = Math.min(0.72, (time - dusk) / 180 * 0.72);
  if (S && playing) { const left = nextDawnAt() - time; if (left < 60) a = Math.min(a, 0.25 + 0.47 * (left / 60)); } // sky brightens before dawn
  if (S && playing && S.weather === 'rain') a = Math.max(a, 0.2);
  return clamp(a, 0, 0.72);
}
function drawLighting(g, cx, cy, time) {
  // Warm dusk tint
  const dk = DUSK[S && playing ? S.season : 0];
  if (time > dk - 60 && time < dk + 120 && !inDungeon()) {
    const k = 1 - Math.abs(time - (dk + 30)) / 90;
    g.fillStyle = `rgba(255,140,60,${0.14 * k})`; g.fillRect(cx, cy, VW, VH);
  }
  const a = darkness(time);
  if (a <= 0.01) return;
  if (lightC.width !== VW || lightC.height !== VH) { lightC.width = VW; lightC.height = VH; }
  const L = lctx, lights = [];
  L.globalCompositeOperation = 'source-over';
  L.clearRect(0, 0, VW, VH);
  L.fillStyle = `rgba(14,12,44,${a})`; L.fillRect(0, 0, VW, VH);
  const tx0 = Math.floor(cx / TS) - 4, ty0 = Math.floor(cy / TS) - 4, tx1 = Math.floor((cx + VW) / TS) + 4, ty1 = Math.floor((cy + VH) / TS) + 4;
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    if (!inb(tx, ty) || !dunVis(tx, ty)) continue;
    const i = idx(tx, ty), o = World.obj[i], X = tx * TS + 8, Y = ty * TS + 8;
    if (o === OB.LAMP) lights.push([X, Y - 20, 64, '#ffd98a']);
    else if (o === OB.LANTERN) lights.push([X, Y - 6, 72, '#ffd98a']);
    else if (o === OB.GLOW) lights.push([X, Y, 26, '#5ff0d8']);
    else if (o === OB.CRYSTAL) lights.push([X, Y - 2, 22, '#b48cff']);
    else if (o === OB.SPRINKLER) lights.push([X, Y, 14, '#6fe3c8']);
    else if (o === OB.TORCH) lights.push([X, Y - 12, 78, '#ffa040']);
    else if (o === OB.STAIRS) lights.push([X, Y, 30, '#b48cff']);
    else if (o === OB.LADDER) lights.push([X, Y - 12, 40, '#fff0b0']);
    else if (o === OB.GEMROCK) lights.push([X, Y, 20, '#ff6a8a']);
    else if (o === OB.TESTCHEST) lights.push([X, Y, 26, '#c8a8ff']);
    else if (o === OB.LOVESIGN) lights.push([X, Y - 8, 34, '#ff6a9a']);
    else if (o === OB.LAVA) lights.push([X, Y, 24, '#ff6a2a']);
    else if (o === OB.MOONBLOOM) lights.push([X, Y, 22, '#c8f0ff']);
    else if (o === OB.BIGSHROOM) lights.push([X, Y - 14, 40, '#9a6aff']);
    else if (o === OB.HOMETREE) { lights.push([X - 46, Y - 100, 34, '#ffd870']); lights.push([X + 44, Y - 100, 34, '#ffd870']); lights.push([X - 16, Y - 130, 30, '#ffd870']); }
    else if (o === OB.GIANT && (tx * 7 + ty) % 3 === 0) lights.push([X, Y - 70, 40, '#6fe3c8']);
    else if (o === OB.FORGE) lights.push([X, Y, 30, '#ff8a2a']);
    else if (o === OB.ALTAR) lights.push([X, Y - 6, 30, '#b48cff']);
    else if (o === OB.STARFORGE) lights.push([X, Y - 4, 36, '#ffe58a']);
    const c = World.crops.get(i);
    if (c && c.ready && CROPS[c.id].glow) lights.push([X, Y - 4, 26, CROPS[c.id].fruit]);
  }
  for (const b of World.buildings) {
    const bx = b.x * TS, by = (b.y + b.h) * TS;
    if (bx > cx + VW + 40 || bx + b.w * TS < cx - 40 || by < cy - 40 || by - 100 > cy + VH || !dunVis(b.x, b.y)) continue;
    if (b.kind === 'moonwell') lights.push([bx + 24, by - 22, 80, '#7ab8ff']);
    else if (b.kind === 'portal') lights.push([bx + 16, by - 22, 70, '#b48cff']);
    else if (b.kind === 'shrine') lights.push([bx + 24, by - 26, 70, '#6fe3c8']);
    else if (b.kind === 'ship' || b.kind === 'rowboat' || b.kind === 'trunk' || b.kind.startsWith('stall')) continue;
    else if (b.kind === 'fountain') lights.push([bx + 24, by - 30, 60, '#b48cff']);
    else if (b.kind === 'mushhouse') { lights.push([bx + 19, by - 24, 30, '#ffd98a']); lights.push([bx + 45, by - 24, 30, '#ffd98a']); }
    else lights.push([bx + b.w * 8, by - 12, 46, '#ffd98a']);
  }
  if (playing) {
    lights.push([P.x, P.y - 10, inDungeon() ? 84 : 50, null]);
    for (const e of enemies) if (e.kind === 'wisp') lights.push([e.x, e.y - 10, 34, '#a58cff']);
    if (inDungeon()) dungeonLights(lights);
    if (inRealm()) realmLights(lights);
    if (World.interior) interiorLights(lights);
    if (S && S.book) magicLights(lights);
  }
  L.globalCompositeOperation = 'destination-out';
  for (const [x, y, r] of lights) {
    const lx = x - cx, ly = y - cy;
    if (lx < -r || ly < -r || lx > VW + r || ly > VH + r) continue;
    const gr = L.createRadialGradient(lx, ly, 0, lx, ly, r);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.5, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    L.fillStyle = gr; L.fillRect(lx - r, ly - r, r * 2, r * 2);
  }
  g.drawImage(lightC, cx, cy);
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, c] of lights) {
    if (!c) continue;
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 0.6), [cr, cg, cb] = hexRgb(c);
    gr.addColorStop(0, `rgba(${cr},${cg},${cb},${0.22 * a})`); gr.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'source-over';
}
