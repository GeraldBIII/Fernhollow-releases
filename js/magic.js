'use strict';
// ---------- Magic: runes and spells ----------
// A spell is built from runes written in your spellbook:
//   one ELEMENT rune (what it is: fire, frost, spark, heal, bloom)
// + one FORM rune, if you like (how it travels: a bolt you throw, or a nova around you)
// + MODIFIER runes, as many as your book has room for (power, wide, echo, swift, lasting, thrift).
// On its own an element does something small and simple: Fire starts a fire somewhere near you.
// Add Bolt and it's a fireball; add Power and Wide and it's a big, bright explosion.
//
// Getting runes: find them in the world (carved on rune stones, or guarded by monsters), then write
// them in your book. Simple elements write themselves the moment you find them. Stronger runes need
// ink to write, and FORM and MODIFIER runes must be crafted at a Rune Table from rare materials.
// The book starts with room for one modifier; better bindings (crafted at the Rune Table) add more.
// Cast by selecting the spellbook on the hotbar and left-clicking (X on a controller, Use on touch);
// V and D-pad up also cast. Spells go where you aim: at the mouse (up to SPELL_REACH away), or the
// way the right stick points. T (or D-pad left/right) switches between your spells.

const RUNES = {
  // ---- Elements ----
  fire: { kind: 'element', name: 'Fire', c: '#ff8a2a', cost: 6, dmg: 1, types: { fire: 1 },
    desc: 'Burns. On its own, it starts a small fire somewhere near you.', where: 'Carved beside the Moonwell, on the festival grounds east of town.' },
  frost: { kind: 'element', name: 'Frost', c: '#8ad8ff', cost: 6, dmg: 0.85, types: { frost: 1 },
    desc: 'Chills and freezes. On its own, it leaves a patch of frost near you.', where: 'Sealed in ice by the lake shore on the festival grounds. Something hot might free it.' },
  heal: { kind: 'element', name: 'Heal', c: '#7ae87a', cost: 10, dmg: 1.2,
    desc: 'Mends wounds. On its own it heals you; as a Nova it keeps healing you for a while.', where: 'On a stone in the park in Fernhollow.' },
  bloom: { kind: 'element', name: 'Bloom', c: '#c8f07a', cost: 8, dmg: 0,
    desc: 'Waters the soil and, with Power, makes crops grow a day. Harmless to monsters.', where: 'On a stone in the fields of your own farm.' },
  spark: { kind: 'element', name: 'Spark', c: '#ffe58a', cost: 8, dmg: 1.1, types: { arcane: 1 }, ink: { aetherink: 2 },
    desc: 'Lightning that leaps to the nearest monster, then to two more.', where: "Beside the shrine in the Aether Vale's Highlands (not open yet). Writing it takes Aether Ink." },
  // ---- Forms ----
  bolt: { kind: 'form', name: 'Bolt', c: '#ffffff', cost: 4, dmg: 1.25, make: { runeink: 2, gloom: 3 },
    desc: 'Throws the spell where you aim. Fire becomes a fireball.', where: 'On a stone in the meadow below Fernhollow, on the way down to the dock.' },
  nova: { kind: 'form', name: 'Nova', c: '#c8a8ff', cost: 8, dmg: 0.9, make: { aetherink: 2, ruby: 1 },
    desc: 'Bursts out all around you, hitting everything close by.', where: 'Guarded by Mossback, on floor 10 of Moonfall Depths.' },
  // ---- Modifiers ----
  power: { kind: 'mod', name: 'Power', c: '#ff6a6a', cost: 3, make: { aetherink: 1, darkiron: 2 },
    desc: '60% stronger: more damage, more healing, and Bloom grows crops.', where: "On a dormant stone on the Aether Vale's Moonlit Meadow. It wakes when a monster falls to magic beside it." },
  wide: { kind: 'mod', name: 'Wide', c: '#6fe3c8', cost: 3, make: { aetherink: 1, moonpetal: 3 },
    desc: 'A bigger area: wider fires and frost, bigger blasts and novas.', where: 'In Sylvaran, the elf town in the treetops of the Aether Vale (not open yet).' },
  echo: { kind: 'mod', name: 'Echo', c: '#b48cff', cost: 5, make: { starink: 2, sapphire: 1 },
    desc: 'The spell happens three times: three bolts in a fan, three fires, or two novas.', where: 'Guarded by Tidewing, on floor 30 of Moonfall Depths.' },
  swift: { kind: 'mod', name: 'Swift', c: '#ffd04a', cost: 2, make: { runeink: 2, batwing: 4 },
    desc: 'Bolts fly much faster, and you can cast again sooner.', where: "On the pier at the Aether Vale's harbor." },
  lasting: { kind: 'mod', name: 'Lasting', c: '#e7b85a', cost: 3, make: { aetherink: 1, glowcap: 4 },
    desc: 'Fires, frost and healing last twice as long.', where: 'Outside the Temple of the Moon in Highhollow.' },
  thrift: { kind: 'mod', name: 'Thrift', c: '#7ac8ff', cost: 0, make: { starink: 1, relic: 1 },
    desc: 'The whole spell costs a third less mana.', where: "Outside Nettle's hut, up on the plateau (not open yet). The witch keeps it hexed shut for anyone she doesn't like." },
};
const RUNE_KINDS = { element: 'Elements', form: 'Forms', mod: 'Modifiers' };
// Inks and book bindings, made at a Rune Table
const RUNE_CRAFTS = [
  { id: 'runeink', qty: 2, need: { gloom: 1, dew: 2 } },
  { id: 'aetherink', qty: 1, need: { shard: 2, glowcap: 1, runeink: 1 } },
  { id: 'starink', qty: 1, need: { sapphire: 1, ruby: 1, aetherink: 1 } },
];
const BOOK_TIERS = [ // each binding adds a modifier slot to every spell, and some mana
  { name: 'Plain Spellbook', mods: 1, mana: 0 },
  { name: 'Silver-Clasped Spellbook', mods: 2, mana: 15, need: { aetherink: 3, pelt: 4, ore: 6 } },
  { name: 'Starbound Spellbook', mods: 3, mana: 30, need: { starink: 3, darkiron: 6, shard: 10 } },
];
const SPELL_SLOTS = 4;

// ---------- State ----------
let spellFx = [], spellBolts = [], spellRings = [];
const runeState = id => (S.runes || {})[id]; // undefined, 'found' (seen, not yet written) or 'known'
const knows = id => runeState(id) === 'known';
const magicPower = () => ST.spell || PROG.base.spell; // Intelligence (ATTRS.int.per.spell)
function initMagic() { // older saves and new games
  if (!S.runes) S.runes = {};
  if (!S.spells) S.spells = Array.from({ length: SPELL_SLOTS }, () => ({ base: null, form: null, mods: [] }));
  if (S.spellSel == null) S.spellSel = 0;
  if (S.bookTier == null) S.bookTier = 0;
  if (!S.runeWake) S.runeWake = {};
  S.bookTier = clamp(S.bookTier | 0, 0, BOOK_TIERS.length - 1);
  S.maxMana = Math.round(PROG.base.mana + pas('mana') + perkStat('mana') + BOOK_TIERS[S.bookTier].mana);
  if (!(S.mana >= 0)) S.mana = null; // (a broken number from an old save)
  if (S.mana == null) S.mana = S.maxMana;
  S.mana = Math.min(S.mana, S.maxMana);
}

// ---------- Finding and writing runes ----------
function discoverRune(id, quiet) {
  initMagic();
  const R0 = RUNES[id], st = runeState(id);
  if (st === 'known' || (st === 'found' && quiet)) return;
  if (R0.kind === 'element' && !R0.ink) {
    S.runes[id] = 'known';
    if (!S.spells.some(s => s.base)) S.spells[0].base = id; // your first spell is ready to cast
    else { const empty = S.spells.find(s => !s.base); if (empty) empty.base = id; }
    Sound.play('quest'); UI.banner(`${R0.name} rune`, 'Written into your spellbook. Select the book on your hotbar and left-click to cast.');
  } else if (st !== 'found') {
    S.runes[id] = 'found';
    Sound.play('magic');
    UI.banner(`${R0.name} rune found`, R0.kind === 'element' ? `Writing it takes ${needText2(R0.ink)}. Do it at a Rune Table.` : 'Craft it at a Rune Table to add it to your spellbook.');
  }
}
const needText2 = need => Object.entries(need).map(([k, n]) => `${n} ${ITEMS[k].name}`).join(', ');
const hasAll = need => Object.entries(need).every(([k, n]) => countItem(k) >= n);
const takeAll = need => { for (const [k, n] of Object.entries(need)) removeItem(k, n); };
function writeRune(id) { // at a Rune Table: pay for a found rune and write it
  const R0 = RUNES[id], need = R0.ink || R0.make;
  if (runeState(id) !== 'found' || !need) return;
  if (!hasAll(need)) { Sound.play('error'); UI.toastOnce(`You need ${needText2(need)}.`); return; }
  takeAll(need); S.runes[id] = 'known';
  Sound.play('quest'); burst(P.x, P.y - 12, R0.c, 16);
  UI.toast(`${R0.name} is written into your spellbook.`);
}
function craftRuneItem(r) {
  if (!hasAll(r.need)) { Sound.play('error'); UI.toastOnce("You don't have enough materials."); return; }
  if (!canAdd(r.id, r.qty)) { Sound.play('error'); UI.toastOnce('Your bag is full.'); return; }
  takeAll(r.need); addItem(r.id, r.qty); Sound.play('harvest'); attrXP('int', XP_SOURCES.craft[1] * 2, 18);
}
function upgradeBook() {
  const next = BOOK_TIERS[S.bookTier + 1];
  if (!next) return;
  if (!hasAll(next.need)) { Sound.play('error'); UI.toastOnce(`You need ${needText2(next.need)}.`); return; }
  takeAll(next.need); S.bookTier++; initMagic(); S.mana = S.maxMana; attrXP('int', XP_SOURCES.bind[1] * S.bookTier);
  Sound.play('fanfare'); UI.banner(next.name, `Every spell now has room for ${next.mods} modifier rune${next.mods > 1 ? 's' : ''}.`);
}
const nearRuneTable = () => { const cx = Math.floor(P.x / TS), cy = Math.floor((P.y - 3) / TS); for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) if (oAt(x, y) === OB.RUNETABLE) return true; return false; };

// ---------- Building a spell ----------
function spellInfo(sp) {
  if (!sp || !sp.base) return null;
  const B = RUNES[sp.base], F = sp.form && RUNES[sp.form], mods = (sp.mods || []).filter(Boolean), has = m => mods.includes(m);
  let cost = B.cost + (F ? F.cost : 0) + mods.reduce((a, m) => a + RUNES[m].cost, 0);
  if (has('thrift')) cost = Math.round(cost * 0.65);
  const dmg = magicPower() * B.dmg * (F ? F.dmg : 0.7) * (has('power') ? 1.6 : 1);
  const radius = (sp.form === 'nova' ? 38 : 16) * (has('wide') ? 1.6 : 1);
  return { sp, B, F, mods, has, cost, dmg, radius, dur: (has('lasting') ? 2 : 1), count: has('echo') ? (sp.form === 'nova' ? 2 : 3) : 1, speed: has('swift') ? 300 : 175, cd: has('swift') ? 0.3 : 0.5 };
}
function spellName(sp) {
  const I = spellInfo(sp);
  if (!I) return 'Empty';
  const shape = { fire: ['Kindle', 'Fireball', 'Flame Nova'], frost: ['Frost Patch', 'Frost Bolt', 'Frost Nova'], heal: ['Mend', 'Mend', 'Healing Light'], bloom: ['Bloom', 'Seed Bolt', 'Bloom Wave'], spark: ['Spark', 'Lightning Bolt', 'Thunder Nova'] }[sp.base];
  const n = shape[sp.form === 'bolt' ? 1 : sp.form === 'nova' ? 2 : 0];
  return I.mods.length ? `${I.mods.map(m => RUNES[m].name).join(' ')} ${n}` : n;
}
function spellText(sp) {
  const I = spellInfo(sp);
  if (!I) return 'Choose an element rune to start a spell.';
  const k = sp.base, f = sp.form, bits = [];
  if (k === 'heal') bits.push(f === 'nova' ? `Heals ${Math.round(I.dmg * 0.4)} every half second for ${Math.round(3 * I.dur)}s` : `Heals ${Math.round(I.dmg * 2)} health`);
  else if (k === 'bloom') bits.push(`Waters the soil${I.has('power') ? ' and grows crops one day' : ''} in a ${Math.round(I.radius / 8)}-tile circle`);
  else if (k === 'spark') bits.push(f === 'nova' ? `Strikes everything within ${Math.round(I.radius / 16 * 10) / 10} tiles for ${Math.round(I.dmg)}` : `Strikes for ${Math.round(I.dmg)}, then leaps to two more monsters`);
  else {
    const what = k === 'fire' ? 'fire' : 'frost';
    if (f === 'bolt') bits.push(`A bolt that hits for ${Math.round(I.dmg)} and leaves ${what} behind`);
    else if (f === 'nova') bits.push(`A ring of ${what} that hits everything close by for ${Math.round(I.dmg)}`);
    else bits.push(`Leaves ${what} somewhere near you for ${Math.round(3 * I.dur)}s, hurting monsters in it`);
  }
  if (I.count > 1) bits.push(`×${I.count}`);
  return `${bits.join(' ')}. Costs ${I.cost} mana.`;
}

// ---------- Casting ----------
let castReady = 0;
// Where a spell goes: the mouse (no further than SPELL_REACH), or the way the right stick points
// (further the more you push it), else the way you're moving, else the way you face.
const SPELL_REACH = 7 * TS;
function spellAim() {
  const ox = P.x, oy = P.y - 8;
  let a, d = 4 * TS;
  if (cursorAim()) {
    const rect = canvas.getBoundingClientRect(), wx = (Input.mouse.x - rect.left) / SCALE + cam.x, wy = (Input.mouse.y - rect.top) / SCALE + cam.y;
    a = Math.atan2(wy - oy, wx - ox); d = Math.min(SPELL_REACH, Math.hypot(wx - ox, wy - oy));
  } else if (Input.mode === 'pad' && Math.hypot(Input.pad.rx, Input.pad.ry) > 0.3) {
    const m = Math.min(1, Math.hypot(Input.pad.rx, Input.pad.ry)); a = Math.atan2(Input.pad.ry, Input.pad.rx); d = (1.5 + 5.5 * m) * TS;
  } else if (Math.hypot(Input.moveX, Input.moveY) > 0.3) a = Math.atan2(Input.moveY, Input.moveX);
  else a = P.aimA ?? DIR_ANG[P.dir];
  // Don't land inside a wall: come back toward the hero until there's open ground
  let x = ox + Math.cos(a) * d, y = oy + Math.sin(a) * d;
  for (let k = 0; k < 12 && solidTile(Math.floor(x / TS), Math.floor((y + 6) / TS)); k++) { x -= Math.cos(a) * 8; y -= Math.sin(a) * 8; }
  return { a, x, y: y + 6 };
}
function castSpell(quiet) {
  if (!S.book) { UI.toastOnce('You need a spellbook to cast spells.'); return; }
  initMagic();
  const sp = S.spells[S.spellSel], I = spellInfo(sp);
  if (!I) { UI.toastOnce('That spell slot is empty. Open Bag → Spells to make a spell.'); return; }
  if (P.swimming) { UI.toastOnce("You can't cast while swimming."); return; }
  if (heroFrog()) { UI.toastOnce('Ribbit. (Frogs cannot cast spells.)'); return; }
  if (clock < castReady || P.rollT > 0) return;
  if (S.mana < I.cost && !Settings.god) { if (!quiet) Sound.play('error'); UI.toastOnce(`Not enough mana (${I.cost} needed).`); return; }
  if (!Settings.god) S.mana -= I.cost;
  castReady = clock + I.cd * ST.castMul; // Intelligence: faster casting
  const aim = spellAim(), a = aim.a; P.dir = dirOfAngle(a); P.aimA = a;
  Sound.play('magic');
  for (let k = 0; k < 8; k++) parts.push({ x: P.x + (Math.random() - 0.5) * 10, y: P.y - 14 - Math.random() * 8, vx: (Math.random() - 0.5) * 20, vy: -20, g: 0, life: 0.5, t: 0, c: I.B.c, s: 1 });
  const k = sp.base;
  if (k === 'heal') { castHeal(I); return; }
  if (sp.form === 'bolt') { const n = I.count, spread = 0.28; for (let j = 0; j < n; j++) spellBolts.push({ x: P.x, y: P.y - 10, a: a + (j - (n - 1) / 2) * spread, sp: I.speed, life: 1.4, I }); return; }
  if (sp.form === 'nova') { for (let j = 0; j < I.count; j++) spellRings.push({ x: P.x, y: P.y - 6, r: 4, R: I.radius, t: -j * 0.35, I, hit: new Set() }); return; }
  // No form: the element happens where you aim (with Echo, three times around that spot)
  for (let j = 0; j < I.count; j++) {
    const t = j ? Math.random() * Math.PI * 2 : 0, off = j ? I.radius * 1.3 : 0, x = aim.x + Math.cos(t) * off, y = aim.y + Math.sin(t) * off * 0.7;
    if (k === 'spark') sparkAt(x, y, I, 3); else landElement(x, y, I);
  }
}
// Lightning from the sky onto the spot (or the monster nearest it), then leaping on to others
function sparkAt(x, y, I, jumps) {
  let best = null, bd = 2.5 * TS * (I.has('wide') ? 1.4 : 1);
  for (const e of enemies) { if (e.dead || e.fade < 0.5) continue; const d = dist(x, y, e.x, e.y - 6); if (d < bd) { bd = d; best = e; } }
  const tx = best ? best.x : x, ty = best ? best.y - 8 : y;
  spellFx.push({ kind: 'bolt', x0: tx + (Math.random() - 0.5) * 10, y0: ty - 70, x1: tx, y1: ty, t: 0.22 });
  burst(tx, ty, '#ffe58a', 10); Sound.play('zap');
  if (best) { spellHit(best, I.dmg, I, tx, ty - 20, 60); if (jumps > 1) sparkChain(best.x, best.y - 8, Object.assign({}, I, { dmg: I.dmg * 0.7 }), jumps - 1, best); }
}
// A healing spell: Intelligence XP for the health it actually restores
function healSpell(n) { const got = Math.min(n, S.maxHp - S.hp); S.hp += got; if (got > 0) attrXP('int', XP_SOURCES.heal[1] * got); }
function castHeal(I) {
  if (I.sp.form === 'nova') { spellFx.push({ kind: 'regen', x: P.x, y: P.y, t: 3 * I.dur, tick: 0, I }); UI.toastOnce('Healing light surrounds you.'); }
  else { const n = Math.round(I.dmg * 2 * (I.count > 1 ? 1.5 : 1)); healSpell(n); floatText(P.x, P.y - 30, `+${n}`, '#7ae87a'); }
  for (let k = 0; k < 16; k++) parts.push({ x: P.x + (Math.random() - 0.5) * 16, y: P.y - Math.random() * 20, vx: 0, vy: -24, g: 0, life: 0.8, t: 0, c: k % 2 ? '#7ae87a' : '#e8ffe0', s: 1 });
}
// Where an element lands: a patch of fire or frost, a bloom of water and growth
function landElement(x, y, I) {
  const k = I.sp.base;
  if (k === 'fire' || k === 'frost') {
    spellFx.push({ kind: k, x, y, r: I.radius * (I.sp.form ? 0.8 : 1), t: (I.sp.form ? 1.6 : 3) * I.dur, tick: 0, I });
    if (k === 'fire') meltIce(x, y, I.radius + 10);
  } else if (k === 'bloom') bloomAt(x, y, I);
  else if (k === 'spark') sparkChain(x, y, I, 2);
}
function bloomAt(x, y, I) {
  const r = Math.max(1, Math.round(I.radius / 12)), cx = Math.floor(x / TS), cy = Math.floor(y / TS);
  let n = 0;
  for (let ty = cy - r; ty <= cy + r; ty++) for (let tx = cx - r; tx <= cx + r; tx++) {
    if (!inb(tx, ty) || (tx - cx) ** 2 + (ty - cy) ** 2 > r * r + 1) continue;
    const i = idx(tx, ty);
    if (World.ground[i] === GND.TILLED) { World.wet[i] = 1; n++; }
    const c = World.crops.get(i);
    if (c && I.has('power') && !c.ready && c.bloomDay !== dayKey()) { c.bloomDay = dayKey(); c.age++; if (c.age >= CROPS[c.id].days) c.ready = true; }
    if (Math.random() < 0.5) parts.push({ x: tx * TS + 8, y: ty * TS + 8, vx: 0, vy: -14, g: 0, life: 0.8, t: 0, c: Math.random() < 0.5 ? '#c8f07a' : '#a8d4f5', s: 1 });
  }
  if (n) UI.toastOnce(I.has('power') ? 'The soil drinks deep, and the crops stretch toward the sky.' : 'The soil drinks deep.');
}
// Hurting monsters with magic (a kill beside the Wolfwood stone wakes it)
function spellHit(e, dmg, I, fx, fy, push = 90) {
  if (e.dead || e.fade < 0.5 || dmg <= 0) return;
  damageEnemy(e, Math.max(1, Math.round(dmg * (0.9 + Math.random() * 0.2))), false, fx, fy, push, I.B.types || { arcane: 1 }, 'int');
  if (e.dead) onMagicKill(e);
}
function sparkChain(x, y, I, jumps, skip) {
  let from = [x, y];
  const hit = new Set(skip ? [skip] : []);
  for (let j = 0; j < jumps; j++) {
    let best = null, bd = (j ? 4.5 : 7.5) * TS * (I.has('wide') ? 1.4 : 1);
    for (const e of enemies) { if (e.dead || hit.has(e) || e.fade < 0.5) continue; const d = dist(from[0], from[1], e.x, e.y - 6); if (d < bd) { bd = d; best = e; } }
    if (!best) { if (!j) spellFx.push({ kind: 'bolt', x0: from[0], y0: from[1], x1: from[0] + (Math.random() - 0.5) * 40, y1: from[1] + 20, t: 0.18 }); break; }
    hit.add(best); spellFx.push({ kind: 'bolt', x0: from[0], y0: from[1], x1: best.x, y1: best.y - 8, t: 0.2 });
    spellHit(best, I.dmg * (j ? 0.7 : 1), I, from[0], from[1], 60);
    from = [best.x, best.y - 8];
  }
  Sound.play('zap');
}

// ---------- Every frame ----------
let magicWorld = null;
function updateMagic(dt) {
  if (!S || !S.book) return;
  if (World !== magicWorld) { magicWorld = World; spellFx = []; spellBolts = []; spellRings = []; } // spells stay where they were cast
  if (S.mana < S.maxMana) S.mana = Math.min(S.maxMana, S.mana + dt * (2 + S.maxMana / 60) * ST.manaRegen); // Intelligence: faster regen
  // Bolts
  for (const b of spellBolts) {
    b.life -= dt;
    const vx = Math.cos(b.a) * b.sp, vy = Math.sin(b.a) * b.sp;
    b.x += vx * dt; b.y += vy * dt;
    if (Math.random() < dt * 40) parts.push({ x: b.x, y: b.y, vx: -vx * 0.1, vy: -vy * 0.1, g: 0, life: 0.3, t: 0, c: b.I.B.c, s: 1 });
    let hitE = null;
    for (const e of enemies) if (!e.dead && e.fade > 0.5 && dist(b.x, b.y, e.x, e.y - 6 * (e.scale || 1)) < 8 + (e.rad || 0)) { hitE = e; break; }
    const wall = solidTile(Math.floor(b.x / TS), Math.floor((b.y + 6) / TS));
    if (hitE || wall || b.life <= 0) { boltImpact(b, hitE); b.life = 0; }
  }
  spellBolts = spellBolts.filter(b => b.life > 0);
  // Novas
  for (const r of spellRings) {
    r.t += dt; if (r.t < 0) continue;
    if (r.t > 0 && !r.started) { r.started = true; r.x = P.x; r.y = P.y - 6; }
    r.r = 4 + (r.R - 4) * Math.min(1, r.t / 0.3);
    const k = r.I.sp.base;
    for (const e of enemies) if (!r.hit.has(e) && !e.dead && e.fade > 0.5 && dist(r.x, r.y, e.x, e.y - 6) < r.r + (e.rad || 0)) { r.hit.add(e); if (k !== 'bloom') spellHit(e, r.I.dmg, r.I, r.x, r.y, 180); if (k === 'spark') spellFx.push({ kind: 'bolt', x0: r.x, y0: r.y - 20, x1: e.x, y1: e.y - 8, t: 0.15 }); }
    if (k === 'bloom' && !r.bloomed) { r.bloomed = true; bloomAt(r.x, r.y, Object.assign({}, r.I, { radius: r.R })); }
    if (k === 'fire' && !r.melted) { r.melted = true; meltIce(r.x, r.y, r.R + 8); }
  }
  spellRings = spellRings.filter(r => r.t < 0.5);
  // Patches of fire and frost, healing light, lightning
  for (const f of spellFx) {
    f.t -= dt;
    if (f.kind === 'fire' || f.kind === 'frost') {
      f.tick -= dt;
      if (f.tick <= 0) { f.tick = 0.5; for (const e of enemies) if (!e.dead && dist(f.x, f.y, e.x, e.y - 4) < f.r + (e.rad || 0) + 4) spellHit(e, f.I.dmg * 0.45, f.I, f.x, f.y, 0); }
      if (Math.random() < dt * (f.kind === 'fire' ? 30 : 12)) { const a = Math.random() * Math.PI * 2, d = Math.random() * f.r; parts.push({ x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d * 0.6, vx: 0, vy: f.kind === 'fire' ? -30 : -6, g: 0, life: f.kind === 'fire' ? 0.45 : 0.8, t: 0, c: f.kind === 'fire' ? (Math.random() < 0.5 ? '#ffd04a' : '#ff6a2a') : '#e8f6ff', s: f.kind === 'fire' ? 2 : 1 }); }
    } else if (f.kind === 'regen') {
      f.x = P.x; f.y = P.y; f.tick -= dt;
      if (f.tick <= 0) { f.tick = 0.5; const n = Math.max(1, Math.round(f.I.dmg * 0.4)); healSpell(n); floatText(P.x, P.y - 30, `+${n}`, '#7ae87a'); }
      if (Math.random() < dt * 14) parts.push({ x: P.x + (Math.random() - 0.5) * 20, y: P.y - Math.random() * 6, vx: 0, vy: -20, g: 0, life: 0.7, t: 0, c: '#7ae87a', s: 1 });
    }
  }
  spellFx = spellFx.filter(f => f.t > 0);
}
function boltImpact(b, e) {
  const I = b.I, k = I.sp.base;
  burst(b.x, b.y, I.B.c, 10);
  if (k === 'spark') { if (e) { spellHit(e, I.dmg, I, b.x, b.y); sparkChain(e.x, e.y - 8, Object.assign({}, I, { dmg: I.dmg * 0.7 }), 2); } return; }
  if (k === 'bloom') { bloomAt(b.x, b.y + 6, I); return; }
  if (e) spellHit(e, I.dmg, I, b.x - Math.cos(b.a) * 10, b.y - Math.sin(b.a) * 10, 150);
  if (I.has('wide')) for (const o of enemies) if (o !== e && !o.dead && dist(b.x, b.y, o.x, o.y - 6) < I.radius + 8) spellHit(o, I.dmg * 0.6, I, b.x, b.y, 120); // a blast
  landElement(b.x, b.y + 6, I);
}

// ---------- Drawing ----------
function drawMagicGround(g) { // patches lie on the ground
  for (const f of spellFx) {
    if (f.kind !== 'fire' && f.kind !== 'frost') continue;
    const a = Math.min(1, f.t * 2), fire = f.kind === 'fire';
    g.globalAlpha = a * (fire ? 0.28 + 0.08 * Math.sin(clock * 20 + f.x) : 0.35);
    g.fillStyle = fire ? '#ff6a2a' : '#c8f0ff';
    g.beginPath(); g.ellipse(f.x, f.y, f.r, f.r * 0.6, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = a * 0.6; g.strokeStyle = fire ? '#ffd04a' : '#ffffff'; g.beginPath(); g.ellipse(f.x, f.y, f.r * 0.7, f.r * 0.42, 0, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
  }
}
function drawMagicTop(g) {
  for (const b of spellBolts) {
    const c = b.I.B.c;
    g.fillStyle = c; g.beginPath(); g.arc(b.x, b.y, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(b.x - 1, b.y - 1, 1.6, 0, Math.PI * 2); g.fill();
  }
  for (const r of spellRings) {
    if (r.t < 0) continue;
    g.globalAlpha = Math.max(0, 1 - r.t / 0.5); g.strokeStyle = r.I.B.c; g.lineWidth = 3;
    g.beginPath(); g.ellipse(r.x, r.y, r.r, r.r * 0.7, 0, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1; g.strokeStyle = '#ffffff'; g.beginPath(); g.ellipse(r.x, r.y, r.r - 3, (r.r - 3) * 0.7, 0, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
  }
  for (const f of spellFx) {
    if (f.kind === 'bolt') { // lightning
      g.strokeStyle = '#fff8c0'; g.lineWidth = 2; g.beginPath(); g.moveTo(f.x0, f.y0);
      for (let s = 1; s <= 5; s++) { const t = s / 5; g.lineTo(f.x0 + (f.x1 - f.x0) * t + (s < 5 ? (Math.random() - 0.5) * 8 : 0), f.y0 + (f.y1 - f.y0) * t + (s < 5 ? (Math.random() - 0.5) * 8 : 0)); }
      g.stroke(); g.lineWidth = 1;
    } else if (f.kind === 'regen') { g.globalAlpha = 0.3 + 0.1 * Math.sin(clock * 6); g.strokeStyle = '#7ae87a'; g.beginPath(); g.ellipse(P.x, P.y - 1, 12, 5, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
  }
}
// While the spellbook is in hand, a marker shows where the spell will go
function drawSpellAim(g) {
  const it = S.inv[S.sel];
  if (!it || it.id !== 'spellbook' || !S.book || !(cursorAim() || Input.mode === 'pad')) return;
  const sp = S.spells[S.spellSel], I = spellInfo(sp);
  if (!I || sp.base === 'heal') return;
  const c = I.B.c, pulse = 0.55 + 0.25 * Math.sin(clock * 6);
  g.save(); g.globalAlpha = pulse; g.strokeStyle = c;
  if (sp.form === 'nova') { g.beginPath(); g.ellipse(P.x, P.y - 6, I.radius, I.radius * 0.7, 0, 0, Math.PI * 2); g.stroke(); g.restore(); return; }
  const aim = spellAim();
  if (sp.form === 'bolt') { // a short dotted line the way it will fly
    for (let d = 14; d < 70; d += 8) g.fillRect(Math.round(P.x + Math.cos(aim.a) * d), Math.round(P.y - 10 + Math.sin(aim.a) * d), 2, 2);
  } else {
    const r = sp.base === 'spark' ? 2.5 * TS * (I.has('wide') ? 1.4 : 1) * 0.5 : I.radius;
    g.beginPath(); g.ellipse(aim.x, aim.y, r, r * 0.6, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = c; g.fillRect(Math.round(aim.x) - 3, Math.round(aim.y), 7, 1); g.fillRect(Math.round(aim.x), Math.round(aim.y) - 3, 1, 7);
  }
  g.restore();
}
function magicLights(lights) {
  for (const f of spellFx) if (f.kind === 'fire') lights.push([f.x, f.y, f.r * 2.5, '#ff8a2a']);
  for (const b of spellBolts) lights.push([b.x, b.y, 34, b.I.B.c]);
}

// ---------- Rune stones in the world ----------
// Each site: which map, which rune, roughly where (the stone goes on the nearest clear spot), and any
// condition: ice (melt it with fire), wake (a monster must fall to magic beside it), witch (Nettle
// must like you), or none.
function runeSites(mapKey) {
  if (mapKey === 'w1') return [
    { rune: 'fire', at: at('festival', 37, 9) }, { rune: 'bolt', at: at('town', 56, 80) }, { rune: 'heal', at: at('town', 31, 40) },
    { rune: 'frost', at: at('festival', 12, 27), cond: 'ice' }, { rune: 'bloom', at: at('farm', 52, 40) },
    // (Thrift waits by Nettle's hut on the plateau, zone 2, which isn't open yet)
  ].map(s => Object.assign(s, { at: [s.at.x, s.at.y] }));
  if (mapKey === 'aether' && typeof RV !== 'undefined') {
    const L = [], tmp = AETHER && AETHER.buildings.find(b => b.id === 'temple'), corwin = folk.find(f => f.quest === 'pier');
    if (RV.shrine) L.push({ rune: 'spark', at: [RV.shrine.x + 4, RV.shrine.y + 2] });
    const pw = valeAt('meadow', 72, 44); L.push({ rune: 'power', at: [pw.x, pw.y], cond: 'wake' }); // out on the Moonlit Meadow, where the wisps roam
    if (corwin) L.push({ rune: 'swift', at: [Math.floor(corwin.px / TS) + 2, Math.floor(corwin.py / TS) + 1] });
    if (tmp) L.push({ rune: 'lasting', at: [tmp.x + tmp.w + 1, tmp.y + tmp.h] });
    return L;
  }
  if (mapKey === 'canopy') { const th = folk.find(f => f.quest === 'festival'); return th ? [{ rune: 'wide', at: [Math.floor(th.px / TS) + 2, Math.floor(th.py / TS)] }] : []; }
  return [];
}
// Put the stones down (new worlds, and after loading a save). Returns nothing; marks m.runeAt.
function stampRuneStones(m, mapKey) {
  const keep = World; setMapQuiet(m);
  try { placeRuneStones(m, mapKey); } finally { setMapQuiet(keep); } // never leave the wrong map in place
}
function placeRuneStones(m, mapKey) {
  for (let i = 0; i < m.obj.length; i++) if (m.obj[i] === OB.RUNESTONE || m.obj[i] === OB.RUNEICE) m.obj[i] = 0;
  m.runeAt = new Map();
  for (const site of runeSites(mapKey)) {
    const [ax, ay] = site.at;
    let spot = null;
    for (let r = 0; r < 10 && !spot; r++) for (let dy = -r; dy <= r && !spot; dy++) for (let dx = -r; dx <= r && !spot; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = ax + dx, y = ay + dy;
      if (!inb(x, y)) continue;
      const i = idx(x, y), g = m.ground[i];
      if (m.obj[i] || m.bmap[i] >= 0 || blockedGround(g) || (g === GND.BRIDGE && mapKey !== 'canopy') || g === GND.PATH || g === GND.TILLED || m.crops.has(i)) continue; // (Sylvaran's platforms are all planks)
      if (m.areaMap && !m.areaMap[i]) continue; // (only inside a cell)
      spot = [x, y];
    }
    if (!spot) continue;
    const i = idx(...spot), melted = site.cond === 'ice' && S && S.runeWake && S.runeWake[site.rune];
    m.obj[i] = site.cond === 'ice' && !melted ? OB.RUNEICE : OB.RUNESTONE;
    m.runeAt.set(i, site);
  }
}
function setMapQuiet(m) { World = m; W = m.W; H = m.H; }
function runeStoneInteract(i, X, Y) {
  const site = World.runeAt && World.runeAt.get(i);
  if (!site) return null;
  const R0 = RUNES[site.rune], st = runeState(site.rune);
  const label = !S.book ? 'Look' : st === 'known' ? `${R0.name} rune` : 'Read the rune';
  return { label, x: X, y: Y, run: () => {
    if (World.obj[i] === OB.RUNEICE) { UI.toast('An old stone, sealed in a block of ice. Something carved on it glows faintly through the frost.'); return; }
    if (!S.book) { UI.toast('Strange marks glow on this old stone. If only you had something to copy them into... The Moonwell, on the festival grounds, is said to hold old secrets.'); return; }
    if (site.cond === 'wake' && !(S.runeWake && S.runeWake[site.rune])) { UI.toast('The stone is cold and dark. The old tales say it wakes when a monster falls to magic beside it.'); return; }
    if (site.cond === 'witch' && !(S.friends.nettle && heartsOf(S.friends.nettle.pts) >= 3) && st !== 'known') { UI.toast('Purple sparks crackle across the stone: it\'s hexed shut. A note is pinned to it: "Friends of Nettle only. Hee hee."'); return; }
    if (st === 'known') { UI.toast(`The ${R0.name} rune. It's already in your spellbook.`); return; }
    if (st === 'found') { UI.toast(`The ${R0.name} rune. ${R0.kind === 'element' ? `Write it at a Rune Table with ${needText2(R0.ink)}.` : 'Craft it at a Rune Table to add it to your spellbook.'}`); return; }
    burst(X, Y, R0.c, 20);
    discoverRune(site.rune);
  } };
}
// Fire frees the Frost rune from its ice
function meltIce(x, y, r) {
  for (let ty = Math.floor((y - r) / TS); ty <= Math.floor((y + r) / TS); ty++) for (let tx = Math.floor((x - r) / TS); tx <= Math.floor((x + r) / TS); tx++) {
    if (oAt(tx, ty) !== OB.RUNEICE || dist(tx * TS + 8, ty * TS + 8, x, y) > r + 8) continue;
    const i = idx(tx, ty), site = World.runeAt && World.runeAt.get(i);
    World.obj[i] = OB.RUNESTONE; if (site) S.runeWake[site.rune] = true;
    Sound.play('water'); burst(tx * TS + 8, ty * TS + 6, '#e8f6ff', 24);
    UI.toast('The ice cracks and melts away, revealing a carved stone!');
  }
}
// A monster felled by magic near a dormant stone wakes it
function onMagicKill(e) {
  if (!World.runeAt) return;
  for (const [i, site] of World.runeAt) {
    if (site.cond !== 'wake' || (S.runeWake && S.runeWake[site.rune])) continue;
    const tx = i % W, ty = Math.floor(i / W);
    if (dist(tx * TS + 8, ty * TS + 8, e.x, e.y) > 7 * TS) continue;
    S.runeWake[site.rune] = true; Sound.play('magic'); burst(tx * TS + 8, ty * TS + 4, RUNES[site.rune].c, 30);
    UI.toast('A nearby stone flares to life!');
  }
}
// Great guardians guard some runes
function onGuardianFall(e) { if (!S.book && !(e.ub && (e.ub.id === 'mossback' || e.ub.id === 'tidewing'))) return; if (e.ub && e.ub.id === 'mossback') discoverRune('nova', !S.book); if (e.ub && e.ub.id === 'tidewing') discoverRune('echo', !S.book); }
// The Moonwell gives you your spellbook
function giveSpellbook() {
  S.book = true; initMagic(); giveItem('spellbook', 1); // with a full bag it lands at your feet
  Sound.play('fanfare');
  UI.banner('A Spellbook', 'A book of blank pages rose from the Moonwell. Look for rune stones, and read them to write runes into it.');
  setTimeout(() => UI.toast('Select the spellbook on your hotbar and left-click to cast where you aim. T switches spells; Bag → Spells shows them all.'), 2600);
}

// ---------- Art ----------
function buildMagicStatic() {
  const page = (g, c) => { R(g, '#5a3a7a', 2, 2, 12, 12); R(g, '#7a5aa8', 2, 2, 12, 2); R(g, '#f0ead8', 3, 4, 10, 9); R(g, '#3a2a4a', 8, 4, 1, 9); R(g, c, 5, 6, 2, 2); R(g, c, 10, 8, 2, 2); R(g, '#e7b85a', 2, 8, 1, 2); };
  const icons = {
    spellbook: g => page(g, '#ff8a2a'),
    runeink: g => { R(g, '#2a2234', 5, 4, 6, 10); R(g, '#4a3a6a', 6, 6, 4, 7); R(g, '#c8a878', 6, 2, 4, 3); R(g, '#9a7aff', 7, 9, 2, 3); },
    aetherink: g => { R(g, '#2a2234', 5, 4, 6, 10); R(g, '#6fe3c8', 6, 6, 4, 7); R(g, '#c8a878', 6, 2, 4, 3); R(g, '#ffffff', 7, 7, 1, 2); },
    starink: g => { R(g, '#2a2234', 5, 4, 6, 10); R(g, '#ffe58a', 6, 6, 4, 7); R(g, '#c8a878', 6, 2, 4, 3); R(g, '#ffffff', 8, 8, 1, 1); R(g, '#ff8fb8', 7, 10, 1, 1); },
    runetable: g => { R(g, '#6b4429', 2, 7, 12, 3); R(g, '#8a5a34', 2, 7, 12, 1); R(g, '#4b2e1c', 3, 10, 2, 5); R(g, '#4b2e1c', 11, 10, 2, 5); R(g, '#f0ead8', 4, 4, 7, 4); R(g, '#9a7aff', 6, 5, 3, 2); },
  };
  for (const [id, fn] of Object.entries(icons)) { ICONS[id] = outlined(mk(16, 16, fn)); ICON_URL[id] = ICONS[id].toDataURL(); }
  // Rune icons for the spellbook page
  for (const [id, R0] of Object.entries(RUNES)) {
    const c = outlined(mk(16, 16, g => {
      R(g, '#3a3448', 3, 2, 10, 12); R(g, '#5a5468', 3, 2, 10, 2); R(g, '#2a2234', 3, 12, 10, 2);
      const h = id.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0;
      for (let k = 0; k < 4; k++) { const x0 = 5 + ((h >> (k * 3)) % 6), y0 = 4 + ((h >> (k * 3 + 1)) % 7), x1 = 5 + ((h >> (k * 3 + 2)) % 6), y1 = 4 + ((h >> (k * 3 + 4)) % 7); line(g, R0.c, x0, y0, x1, y1); }
    }));
    ICONS['rune_' + id] = c; ICON_URL['rune_' + id] = c.toDataURL();
  }
  // The stones: a weathered standing stone with a glowing carving, a block of ice, and the table
  SPR.runestone = outlined(mk(16, 24, g => {
    R(g, '#6a6478', 3, 4, 10, 19); R(g, '#8a8298', 4, 4, 4, 19); R(g, '#4a4458', 11, 6, 2, 17); R(g, '#7a7488', 4, 2, 8, 3);
    R(g, '#3f8f45', 3, 20, 4, 3); R(g, '#5fbf4a', 9, 21, 3, 2);
  }));
  SPR.runeice = outlined(mk(18, 24, g => {
    R(g, '#a8d8f0', 1, 4, 16, 19); R(g, '#e8f6ff', 2, 5, 5, 16); R(g, '#7ab8d8', 13, 6, 3, 16); R(g, '#c8f0ff', 3, 2, 12, 3);
    R(g, '#6a6478', 6, 9, 6, 12); R(g, '#8a8298', 7, 9, 2, 12); R(g, '#ffffff', 3, 6, 1, 4);
  }));
  SPR.runetable = outlined(mk(16, 22, g => {
    R(g, '#4b2e1c', 2, 12, 2, 10); R(g, '#4b2e1c', 12, 12, 2, 10); R(g, '#6b4429', 1, 9, 14, 4); R(g, '#8a5a34', 1, 9, 14, 1);
    R(g, '#f0ead8', 3, 5, 10, 5); R(g, '#d8d0b8', 3, 9, 10, 1); R(g, '#3a2a4a', 8, 5, 1, 5); R(g, '#9a7aff', 4, 6, 3, 1); R(g, '#9a7aff', 10, 7, 2, 1);
    R(g, '#2a2234', 13, 3, 2, 4); R(g, '#c8a878', 13, 1, 1, 3);
  }));
}
function drawRuneStone(g, o, tx, ty, i) {
  const X = tx * TS, Y = ty * TS;
  if (o === OB.RUNEICE) { g.drawImage(SPR.runeice, X - 1, Y + 16 - 24); return; }
  g.drawImage(SPR.runestone, X, Y + 16 - 24);
  const site = World.runeAt && World.runeAt.get(i), R0 = site && RUNES[site.rune];
  if (!R0) return;
  const awake = !(site.cond === 'wake' && !(S.runeWake && S.runeWake[site.rune])), st = runeState(site.rune);
  if (!awake) return;
  const glow = 0.55 + 0.45 * Math.sin(clock * 2.5 + tx);
  g.globalAlpha = st === 'known' ? 0.45 : glow; g.fillStyle = R0.c;
  const h = site.rune.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0;
  for (let k = 0; k < 3; k++) { const x = X + 5 + ((h >> (k * 3)) % 5), y = Y - 3 + ((h >> (k * 3 + 1)) % 9); g.fillRect(x, y, 2, 1); g.fillRect(x + 1, y, 1, 3); }
  g.globalAlpha = 1;
  if (S.book && st !== 'known' && Math.random() < 0.05) parts.push({ x: X + 4 + Math.random() * 8, y: Y - 4, vx: 0, vy: -10, g: 0, life: 0.8, t: 0, c: R0.c, s: 1 });
}

// ---------- The Spells page (Bag → Spells) ----------
function spellsTabHTML() {
  initMagic();
  const tier = BOOK_TIERS[S.bookTier], table = nearRuneTable();
  const chip = id => `<img class="px ico" src="${ICON_URL['rune_' + id]}" alt="">`;
  const known = kind => Object.keys(RUNES).filter(id => RUNES[id].kind === kind && knows(id));
  // Your spells
  let html = `<p class="muted">Mana ${Math.floor(S.mana)} / ${S.maxMana} · ${esc(tier.name)}: each spell takes one element, an optional form, and up to ${tier.mods} modifier${tier.mods > 1 ? 's' : ''}. Choose a rune to change it. To cast the ready spell, select the spellbook on your hotbar and left-click where you want it (or press <b>V</b>); <b>T</b> switches spells.</p><div class="rows">`;
  S.spells.forEach((sp, k) => {
    const cell = (part, j, id, opts) => `<button data-nav data-act="spell" data-op="cycle" data-slot="${k}" data-part="${part}" data-j="${j}" class="runebtn" title="${opts}">${id ? `${chip(id)}${esc(RUNES[id].name)}` : '<span class="muted">—</span>'}</button>`;
    const mods = Array.from({ length: tier.mods }, (_, j) => cell('mod', j, sp.mods[j], 'Modifier: choose to switch'));
    html += `<div class="row spellrow${k === S.spellSel ? ' on' : ''}"><div class="grow"><b>${k + 1}. ${esc(spellName(sp))}</b>${k === S.spellSel ? ' <span class="tagon">ready</span>' : ` <button data-nav data-act="spell" data-op="select" data-slot="${k}" class="small">Use this one</button>`}
      <div class="spellparts">${cell('base', 0, sp.base, 'Element: choose to switch')} + ${cell('form', 0, sp.form, 'Form: choose to switch')} + ${mods.join(' ')}</div>
      <div class="muted small">${esc(spellText(sp))}</div></div></div>`;
  });
  html += '</div>';
  // At a Rune Table: write runes, make inks, rebind the book
  html += `<h3 class="sth">Rune Table</h3>`;
  if (!table) html += `<p class="muted small">Stand next to a Rune Table to write runes you've found, make inks and rebind your book. Craft a Rune Table at a Workbench (10 Planks, 15 Stone, 3 Aether Shards).</p>`;
  const found = Object.keys(RUNES).filter(id => runeState(id) === 'found');
  const needHTML = need => Object.entries(need).map(([id, n]) => `<span class="${countItem(id) >= n ? '' : 'lack'}"><img class="px ico" src="${ICON_URL[id]}" alt="">${n} ${esc(ITEMS[id].name)} (${countItem(id)})</span>`).join(' ');
  if (found.length) html += `<div class="rows">${found.map(id => { const R0 = RUNES[id], need = R0.ink || R0.make; return `<div class="row"><img class="px ico2" src="${ICON_URL['rune_' + id]}" alt=""><div class="grow"><b>${esc(R0.name)} rune</b> <span class="muted small">(${RUNE_KINDS[R0.kind].slice(0, -1).toLowerCase()})</span><div class="muted small">${esc(R0.desc)}</div><div class="need">${needHTML(need)}</div></div><button data-nav data-act="spell" data-op="write" data-rune="${id}" class="${table && hasAll(need) ? '' : 'off'}">Write</button></div>`; }).join('')}</div>`;
  html += `<div class="rows">${RUNE_CRAFTS.map((r, k) => `<div class="row"><img class="px ico2" src="${ICON_URL[r.id]}" alt=""><div class="grow"><b>${esc(ITEMS[r.id].name)}${r.qty > 1 ? ` ×${r.qty}` : ''}</b><div class="need">${needHTML(r.need)}</div></div><button data-nav data-act="spell" data-op="ink" data-k="${k}" class="${table && hasAll(r.need) ? '' : 'off'}">Make</button></div>`).join('')}`;
  const next = BOOK_TIERS[S.bookTier + 1];
  if (next) html += `<div class="row"><img class="px ico2" src="${ICON_URL.spellbook}" alt=""><div class="grow"><b>Rebind: ${esc(next.name)}</b><div class="muted small">Room for ${next.mods} modifiers in every spell, and +${next.mana - tier.mana} mana.</div><div class="need">${needHTML(next.need)}</div></div><button data-nav data-act="spell" data-op="bind" class="${table && hasAll(next.need) ? '' : 'off'}">Rebind</button></div>`;
  html += '</div>';
  // Every rune, and where to look for the ones you don't have
  for (const kind of Object.keys(RUNE_KINDS)) {
    html += `<h3 class="sth">${RUNE_KINDS[kind]}</h3><div class="rows">${Object.keys(RUNES).filter(id => RUNES[id].kind === kind).map(id => {
      const R0 = RUNES[id], st = runeState(id);
      return `<div class="row" tabindex="-1" data-nav><img class="px ico2${st ? '' : ' lockedbp'}" src="${ICON_URL['rune_' + id]}" alt=""><div class="grow"><b style="color:${st ? R0.c : 'inherit'}">${esc(R0.name)}</b> ${st === 'known' ? '<span class="tagon">in your book</span>' : st === 'found' ? '<span class="muted small">found: write it at a Rune Table</span>' : '<span class="muted small">not found yet</span>'}<div class="muted small">${esc(R0.desc)}</div><div class="small">${st === 'known' ? '' : `Where: ${esc(R0.where)}`}</div></div></div>`;
    }).join('')}</div>`;
  }
  return html;
}
function spellAction(d) {
  initMagic();
  if (d.op === 'select') { S.spellSel = +d.slot; Sound.play('ok'); return; }
  if (d.op === 'write') { if (!nearRuneTable()) { UI.toastOnce('Stand next to a Rune Table to write runes.'); return; } writeRune(d.rune); return; }
  if (d.op === 'ink') { if (!nearRuneTable()) { UI.toastOnce('Stand next to a Rune Table to make inks.'); return; } craftRuneItem(RUNE_CRAFTS[+d.k]); return; }
  if (d.op === 'bind') { if (!nearRuneTable()) { UI.toastOnce('Stand next to a Rune Table to rebind your book.'); return; } upgradeBook(); return; }
  if (d.op === 'cycle') { // switch a rune in a spell to the next one you know (or none)
    const sp = S.spells[+d.slot], kind = d.part === 'base' ? 'element' : d.part === 'form' ? 'form' : 'mod';
    let opts = Object.keys(RUNES).filter(id => RUNES[id].kind === kind && knows(id));
    if (kind === 'mod') opts = opts.filter(id => !sp.mods.includes(id) || sp.mods[+d.j] === id);
    const list = [null, ...opts], cur = d.part === 'mod' ? sp.mods[+d.j] || null : sp[d.part];
    if (!opts.length) { UI.toastOnce(kind === 'element' ? 'You know no element runes yet.' : kind === 'form' ? 'You know no form runes yet. Find one, then craft it at a Rune Table.' : 'You know no modifier runes yet. Find one, then craft it at a Rune Table.'); return; }
    const nx = list[(list.indexOf(cur) + 1) % list.length];
    if (d.part === 'mod') { sp.mods[+d.j] = nx; sp.mods = sp.mods.slice(0, BOOK_TIERS[S.bookTier].mods); } else sp[d.part] = nx;
    Sound.play('ok');
  }
}
function nextSpell(dir = 1) {
  if (!S.book) return;
  initMagic();
  for (let k = 1; k <= SPELL_SLOTS; k++) { const j = (S.spellSel + dir * k + SPELL_SLOTS * 4) % SPELL_SLOTS; if (S.spells[j].base) { S.spellSel = j; Sound.play('ok'); UI.toast(`Spell ${j + 1}: ${spellName(S.spells[j])}`); return; } }
  UI.toastOnce('Make a spell in Bag → Spells first.');
}
