'use strict';
// ---------- Moonfall Depths ----------
// A 100-floor dungeon under the waterfall, fought room by room. Each floor is a grid of
// single-screen rooms. Doors slam shut while monsters are alive and open again once the room is
// clear (cleared rooms often leave a reward). Every floor has:
//   - a boss room at the far end, guarding the stairs down. On floors 10, 20 … 100 it's a unique
//     guardian that drops a Moonshard (a story item),
//   - a perk room with three mystery perks on pedestals: you may take one, and only find out what it
//     does once it's yours (locked from floor 2 on, so you need a Moonfall Key),
//   - a secret room behind a cracked wall that only a bomb can open.
// Rooms also hold traps (spikes, darts, pits) and dangerous ground (bog, lava) as you go deeper,
// and some treasure chests are mimics. Floor 1 and every 5th floor have an escape ladder; every
// 5th floor also has Grimble's shop and becomes a starting point for later visits. Each band of
// ten floors has its own look, monsters' colors and crafting material.
const RW = 17, RH = 11; // one room, walls included (inside: 15 × 9 tiles)
const GW = 9, GH = 8; // the floor's grid of rooms
const DW = GW * RW, DH = GH * RH;
const MAX_FLOOR = 100;
const DEPTH_BANDS = [
  { name: 'The Upper Caves', mat: null }, { name: 'The Fungal Hollows', mat: 'sporecap' }, { name: 'The Drowned Halls', mat: 'tidepearl' },
  { name: 'The Ember Deeps', mat: 'emberite' }, { name: 'The Bone Catacombs', mat: 'gravebone' }, { name: 'The Crystal Vaults', mat: 'prism' },
  { name: 'The Frostbound Reach', mat: 'frostcore' }, { name: 'The Shadow Warrens', mat: 'voidsilk' }, { name: 'The Starfall Ruins', mat: 'starmetal' },
  { name: 'The Heart of Moonfall', mat: 'mooncore' },
];
const bandOf = n => clamp(Math.floor((n - 1) / 10), 0, 9);
// Monsters get much tougher the deeper you go (faster than linearly)
const hpMul = n => 1.15 * (1 + n * 0.1 + n * n * 0.0022);
const dmgMul = n => 1.15 * (1 + n * 0.05 + n * n * 0.0007);
// Gear that can drop in each band (from monsters, chests and bosses)
const GEAR_POOLS = [
  ['dagger', 'leathercap', 'tunic', 'boots', 'buckler', 'charm', 'ironsword', 'kite', 'bonehelm', 'gobshiv'],
  ['ironsword', 'kite', 'ironhelm', 'mail', 'greaves', 'amulet', 'pendant', 'sporeblade', 'batcloak'],
  ['moonblade', 'aegis', 'pearlhelm', 'pearlmail', 'swiftboots', 'rubyring', 'dgreatsword'],
  ['emberaxe', 'emberguard', 'dplate', 'sward', 'dgreatsword', 'rubyring'],
  ['marrowplate', 'marrowboots', 'emberaxe', 'sward'],
  ['prismblade', 'prismcrown', 'marrowplate'],
  ['frostbrand', 'frostplate', 'frostboots', 'prismcrown'],
  ['voidfang', 'voidcloak', 'frostbrand'],
  ['starhammer', 'starhelm', 'staraegis', 'voidcloak'],
  ['moonband', 'starhammer', 'staraegis', 'starhelm'],
];

const DUN = { floor: 0, tier: 0, map: null, rooms: [], grid: null, doors: [], doorAt: new Map(), peds: new Map(), pedRoom: new Map(), mimics: new Set(), darts: [], strikes: [], pools: [], cur: -1, prev: -1, transT: 0, active: false, boss: null, pending: [], mapDirty: true };
// This trip down: perks picked up, and the stats shown if you fall
const RUN = { boons: [], stats: null, cause: '', usedSecond: false };
let shots = []; // monster projectiles (bones, gel, rubble)
let bolts = [], bombs = [], picks = [], quake = 0;

const DMOBS = {
  dslime: { name: 'Slime', hp: 14, dmg: 6, xp: MON_XP.dslime, drops: [['gel', 0.7]] },
  bat: { name: 'Bat', hp: 10, dmg: 5, xp: MON_XP.bat, drops: [['batwing', 0.6]] },
  skeleton: { name: 'Skeleton', hp: 22, dmg: 8, xp: MON_XP.skeleton, drops: [['bone', 0.75]] },
  goblin: { name: 'Goblin', hp: 20, dmg: 9, xp: MON_XP.goblin, drops: [['gobtooth', 0.6]], gold: [3, 9] },
  mimic: { name: 'Mimic', hp: 45, dmg: 12, xp: 40, drops: [], gold: [20, 40] },
};
for (const [k, m] of Object.entries(DMOBS)) ENEMY[k] = { hp: m.hp, dmg: m.dmg, drops: m.drops, dungeon: true };

// One boss per floor, taking turns. They scale with the floor like everything else.
const BOSSES = {
  gelmaw: { name: 'Gelmaw the Swollen', base: 'dslime', hp: 150, dmg: 12, scale: 2.4, xp: 60 },
  duskwing: { name: 'The Duskwing Matriarch', base: 'bat', hp: 120, dmg: 10, scale: 2.6, xp: 70, fly: true },
  ossuary: { name: 'The Ossuary Knight', base: 'skeleton', hp: 190, dmg: 12, scale: 2, xp: 80 },
  warchief: { name: 'Grukk the Warchief', base: 'goblin', hp: 210, dmg: 14, scale: 2, xp: 90 },
};
const BOSS_ORDER = ['gelmaw', 'duskwing', 'ossuary', 'warchief'];
// Floors 10, 20 … 100: unique guardians. Each drops a Moonshard for the story.
// moves: the attacks they cycle through (see startMove).
const UBOSSES = {
  10: { id: 'mossback', name: 'Mossback, the Elder Gel', base: 'dslime', tint: '#3f8f45', crown: '#e7b85a', scale: 3, hp: 300, dmg: 16, moves: ['hop', 'ring', 'summon:dslime', 'hop', 'fan'], shard: 'ms1' },
  20: { id: 'sporemother', name: 'The Spore Mother', base: 'dslime', tint: '#c86ad8', crown: '#5fbf4a', scale: 3, hp: 340, dmg: 17, moves: ['spiral', 'pools:bog', 'summon:dslime', 'fan', 'hop'], shard: 'ms2' },
  30: { id: 'tidewing', name: 'Tidewing', base: 'bat', tint: '#3a7ad8', scale: 3, hp: 360, dmg: 18, fly: true, moves: ['swoop', 'rain', 'summon:bat', 'ring', 'swoop'], shard: 'ms3' },
  40: { id: 'cinderjaw', name: 'Cinderjaw, the Furnace King', base: 'goblin', tint: '#ff6a2a', crown: '#ffd04a', scale: 2.4, hp: 400, dmg: 19, moves: ['charge', 'pools:lava', 'fan', 'charge', 'ring'], shard: 'ms4' },
  50: { id: 'colossus', name: 'The Bone Colossus', base: 'skeleton', tint: '#f0ead0', crown: '#e0302a', scale: 2.8, hp: 440, dmg: 20, moves: ['ring', 'fan', 'summon:skeleton', 'rain', 'spiral'], shard: 'ms5' },
  60: { id: 'prismara', name: 'Prismara, the Crystal Wraith', base: 'wisp', tint: '#c8f0ff', scale: 2.8, hp: 440, dmg: 21, fly: true, moves: ['teleport', 'spiral', 'homing', 'teleport', 'ring'], shard: 'ms6' },
  70: { id: 'rimefang', name: 'Rimefang, the Winter Wolf', base: 'wolf', tint: '#8ad8ff', scale: 2.4, hp: 480, dmg: 22, moves: ['charge', 'ring', 'rain', 'charge', 'fan'], shard: 'ms7' },
  80: { id: 'hollowking', name: 'The Hollow King', base: 'skeleton', tint: '#6a4aa8', crown: '#ffd04a', scale: 2.6, hp: 520, dmg: 23, moves: ['teleport', 'homing', 'summon:goblin', 'spiral', 'fan'], shard: 'ms8' },
  90: { id: 'astrael', name: 'Astrael, the Fallen Star', base: 'wisp', tint: '#ffe58a', scale: 3, hp: 560, dmg: 24, fly: true, moves: ['rain', 'spiral', 'homing', 'teleport', 'ring', 'rain'], shard: 'ms9' },
  100: { id: 'nocturne', name: 'Nocturne, Heart of Moonfall', base: 'dslime', tint: '#ff4a8a', crown: '#c8a8ff', scale: 3.4, hp: 700, dmg: 26, moves: ['hop', 'spiral', 'rain', 'summon:bat', 'pools:lava', 'homing', 'teleport', 'ring'], shard: 'ms10' },
};
for (const u of Object.values(UBOSSES)) ENEMY['u_' + u.id] = { hp: u.hp, dmg: u.dmg, drops: [['ruby', 1], ['sapphire', 1], ['relic', 0.5]], dungeon: true };
for (const [k, b] of Object.entries(BOSSES)) ENEMY['boss_' + k] = { hp: b.hp, dmg: b.dmg, drops: [['ruby', 0.6], ['sapphire', 0.35], ['relic', 0.12]], dungeon: true };

// Boons: found on treasure-room pedestals. They last until you leave Moonfall Depths.
const cutOut = (g, f) => { g.globalCompositeOperation = 'destination-out'; f(); g.globalCompositeOperation = 'source-over'; };
const BOONS = {
  moonfang: { name: 'Moonfang', desc: '+30% damage.', icon: g => { disc(g, 8, 8, 6, '#e8e4d8'); cutOut(g, () => disc(g, 11, 6, 5, '#000')); R(g, '#c8c4b8', 3, 9, 2, 3); R(g, '#b48cff', 4, 5); } },
  harefoot: { name: "Hare's Foot", desc: 'Move 20% faster.', icon: g => { disc(g, 8, 9, 4, '#c8a078'); R(g, '#c8a078', 6, 2, 4, 6); disc(g, 6, 13, 2, '#e8d0b0'); disc(g, 10, 13, 2, '#e8d0b0'); R(g, '#e8d0b0', 7, 3, 1, 4); } },
  heartroot: { name: 'Heartroot', desc: '+30 max health, and heals you fully.', icon: g => { R(g, '#e0406a', 3, 3, 4, 4); R(g, '#e0406a', 9, 3, 4, 4); R(g, '#e0406a', 3, 6, 10, 2); R(g, '#e0406a', 5, 8, 6, 2); R(g, '#e0406a', 7, 10, 2, 1); line(g, '#5fbf4a', 8, 10, 8, 15); line(g, '#5fbf4a', 8, 13, 5, 15); line(g, '#5fbf4a', 8, 12, 11, 15); R(g, '#ffb0c0', 4, 4); } },
  starseed: { name: 'Starseed Wand', desc: 'Every swing also fires a moon bolt where you aim.', icon: g => { line(g, '#8a5a34', 2, 14, 9, 7); line(g, '#a8743e', 3, 14, 10, 7); R(g, '#ffe58a', 10, 2, 2, 7); R(g, '#ffe58a', 7, 5, 8, 2); R(g, '#ffffff', 10, 5, 2, 2); } },
  twinwisps: { name: 'Twin Wisps', desc: 'Two wisps circle you. They burn monsters and stop shots.', icon: g => { disc(g, 5, 9, 3, '#8ab8ff'); disc(g, 11, 6, 3, '#c8a8ff'); R(g, '#ffffff', 4, 8); R(g, '#ffffff', 10, 5); } },
  thornshell: { name: 'Thorn Shell', desc: 'Monsters that hit you take damage back.', icon: g => { disc(g, 8, 9, 5, '#6a8a4a'); disc(g, 8, 9, 3, '#8aaa5a'); for (const [x, y] of [[8, 2], [2, 9], [14, 9], [4, 4], [12, 4], [4, 14], [12, 14]]) R(g, '#e8e4d8', x, y); } },
  vampmoss: { name: 'Vampire Moss', desc: 'Heal 4 health for every monster you defeat.', icon: g => { disc(g, 6, 10, 4, '#3f8f45'); disc(g, 10, 10, 3, '#5fbf4a'); R(g, '#e0303a', 10, 2, 2, 3); R(g, '#e0303a', 9, 4, 4, 2); R(g, '#ff8a8a', 10, 3); } },
  gildtooth: { name: 'Gilded Tooth', desc: 'Monsters drop coins, and cleared rooms give more.', icon: g => { R(g, '#ffd04a', 5, 2, 6, 7); R(g, '#ffd04a', 6, 9, 4, 3); R(g, '#ffd04a', 7, 12, 2, 2); R(g, '#fff0a0', 6, 3, 1, 4); R(g, '#c8963a', 9, 3, 2, 7); } },
  quicksilver: { name: 'Quicksilver', desc: 'Swing 25% faster.', icon: g => { disc(g, 8, 10, 4, '#c8ccd6'); R(g, '#c8ccd6', 7, 3, 2, 4); R(g, '#c8ccd6', 6, 5, 4, 2); R(g, '#ffffff', 6, 8, 2, 2); R(g, '#8a8f9e', 9, 12, 2, 1); } },
  clover: { name: 'Four-Leaf Clover', desc: '+15% critical hit chance.', icon: g => { disc(g, 5, 5, 3, '#5fbf4a'); disc(g, 11, 5, 3, '#5fbf4a'); disc(g, 5, 10, 3, '#5fbf4a'); disc(g, 11, 10, 3, '#5fbf4a'); R(g, '#3f8f45', 8, 8, 1, 7); R(g, '#9ae87a', 4, 4); } },
  feather: { name: 'Owl Feather', desc: 'Dive rolls cost half the stamina and go further.', icon: g => { line(g, '#8a6a4a', 3, 14, 12, 3); for (let k = 0; k < 6; k++) { line(g, '#c8b090', 4 + k, 12 - k, 4 + k + 3, 12 - k - 1); line(g, '#a88a6a', 4 + k, 12 - k, 4 + k - 1, 12 - k - 3); } } },
  ironbark: { name: 'Ironbark', desc: '+8 defense.', icon: g => { R(g, '#6b4429', 4, 2, 8, 12); R(g, '#8a5a34', 5, 2, 2, 12); R(g, '#5a3a22', 9, 4, 1, 8); R(g, '#9aa2b4', 3, 5, 10, 2); R(g, '#9aa2b4', 3, 10, 10, 2); R(g, '#e0e4f0', 3, 5, 10, 1); } },
  emberheart: { name: 'Ember Heart', desc: 'Your hits set monsters on fire.', icon: g => { R(g, '#ff6a2a', 3, 4, 4, 4); R(g, '#ff6a2a', 9, 4, 4, 4); R(g, '#ff6a2a', 3, 7, 10, 3); R(g, '#ff6a2a', 5, 10, 6, 2); R(g, '#ff6a2a', 7, 12, 2, 1); R(g, '#ffd04a', 6, 7, 4, 3); R(g, '#fff0a0', 7, 8, 2, 1); } },
  frostbite: { name: 'Frost Rune', desc: 'Your hits slow monsters down.', icon: g => { R(g, '#8ad8ff', 7, 1, 2, 14); R(g, '#8ad8ff', 1, 7, 14, 2); line(g, '#c8f0ff', 3, 3, 12, 12); line(g, '#c8f0ff', 12, 3, 3, 12); R(g, '#ffffff', 7, 7, 2, 2); } },
  secondwind: { name: 'Second Wind', desc: 'Once per trip, a blow that would knock you out leaves you on 30% health instead.', icon: g => { disc(g, 8, 8, 6, '#6fe3c8'); disc(g, 8, 8, 4, '#1a1020'); R(g, '#6fe3c8', 7, 4, 2, 5); R(g, '#6fe3c8', 7, 10, 2, 2); } },
  lodestone: { name: 'Lodestone', desc: 'Coins, hearts and items fly to you from further away, and coins are worth 50% more.', icon: g => { R(g, '#c0303a', 3, 3, 4, 9); R(g, '#3a7ad8', 9, 3, 4, 9); R(g, '#9aa2b4', 3, 12, 4, 2); R(g, '#9aa2b4', 9, 12, 4, 2); R(g, '#c0303a', 3, 3, 10, 3); } },
  glasscannon: { name: 'Glass Cannon', desc: '+60% damage, but 30% less max health.', icon: g => { R(g, '#c8f0ff', 3, 6, 9, 5); R(g, '#ffffff', 4, 7, 6, 1); R(g, '#8ab8d8', 12, 5, 2, 7); R(g, '#6a7284', 1, 11, 6, 3); line(g, '#3a7ad8', 6, 8, 9, 10); } },
  rampart: { name: 'Rampart', desc: 'Blocking with a shield bounces shots back at monsters.', icon: g => { disc(g, 8, 8, 6, '#9aa2b4'); disc(g, 8, 8, 4, '#c8ccd6'); line(g, '#ffd04a', 2, 2, 7, 7); R(g, '#ffd04a', 2, 2, 3, 1); R(g, '#ffd04a', 2, 2, 1, 3); } },
  swiftstrike: { name: 'Swiftstrike', desc: 'Dive rolling through monsters hurts them.', icon: g => { line(g, '#c8ccd6', 2, 12, 13, 3); line(g, '#ffffff', 3, 12, 13, 4); for (let k = 0; k < 3; k++) R(g, '#8ab8ff', 2 + k * 2, 5 + k * 2, 3, 1); } },
  stoneskin: { name: 'Stoneskin', desc: 'Take 20% less damage.', icon: g => { disc(g, 8, 9, 6, '#8a8272'); disc(g, 7, 8, 4, '#a8a090'); R(g, '#6a6458', 5, 9, 3, 1); R(g, '#6a6458', 9, 6, 1, 3); R(g, '#c0b8a8', 6, 5, 2, 1); } },
  lockpick: { name: "Burglar's Charm", desc: 'Locked doors open without a key.', icon: g => { disc(g, 8, 6, 4, '#e7b85a'); R(g, '#3a2414', 7, 5, 2, 3); R(g, '#e7b85a', 7, 10, 2, 5); R(g, '#e7b85a', 9, 12, 2, 1); R(g, '#e7b85a', 9, 14, 2, 1); } },
  reaper: { name: "Reaper's Toll", desc: 'Defeated monsters sometimes drop a heart.', icon: g => { line(g, '#8a5a34', 4, 14, 10, 3); R(g, '#c8ccd6', 6, 2, 8, 2); R(g, '#c8ccd6', 12, 3, 2, 3); R(g, '#e0406a', 2, 10, 3, 3); R(g, '#e0406a', 3, 13); } },
  chainspark: { name: 'Chain Spark', desc: 'Critical hits arc lightning to two more monsters.', icon: g => { line(g, '#ffe58a', 9, 1, 5, 8); line(g, '#ffe58a', 5, 8, 10, 8); line(g, '#ffe58a', 10, 8, 6, 15); R(g, '#ffffff', 8, 8); } },
  trapsense: { name: 'Trapsense', desc: 'Traps, pits, bog and lava can\'t hurt you.', icon: g => { R(g, '#3a3448', 2, 9, 12, 5); for (let x = 3; x < 13; x += 3) R(g, '#c8ccd6', x, 6, 2, 4); disc(g, 8, 4, 3, '#6fe3c8'); R(g, '#1a1020', 8, 4); } },
  bombsack: { name: 'Bomb Satchel', desc: '+5 bombs, and your bombs blast wider.', icon: g => { R(g, '#8a5a30', 3, 6, 10, 8); R(g, '#a8743e', 3, 6, 10, 2); disc(g, 8, 5, 3, '#2a2834'); R(g, '#ffd04a', 10, 1, 2, 2); R(g, '#c8a060', 9, 2); } },
};
const hasBoon = id => RUN.boons.includes(id);

// ---------- Hidden power level (1-100) ----------
// Rates the hero's overall strength from damage output and toughness. It isn't shown in normal
// play; floors use the same scale for their monsters, so floor N "expects" a hero of that power.
function powerLevel() {
  if (!S) return 1;
  const dps = ST.atk * (1 + ST.crit * 0.75) / Math.max(0.12, ST.swing);
  const ehp = S.maxHp / (1 - ST.def / (ST.def + 20)) * (1 + ST.block * 0.5);
  const raw = Math.sqrt(dps * ehp);
  return clamp(Math.round((raw - 80) / 5.2) + 1, 1, 100);
}
const floorPower = n => clamp(n, 1, 100); // floor N expects a hero of power N

function makeMap(w, h) {
  const n = w * h;
  return {
    W: w, H: h, dungeon: true, ground: new Uint8Array(n), obj: new Uint8Array(n), wet: new Uint8Array(n),
    bmap: new Int16Array(n).fill(-1), farm: new Uint8Array(n), cliffD: new Uint8Array(n),
    crops: new Map(), hp: new Map(), buildings: [], signs: new Map(),
  };
}

// ---------- Floor layout ----------
// Rooms grow outward from the start room. A new room may only touch the room it grew from, so the
// floor is a tree of rooms, and its dead ends become the boss, treasure and shop rooms.
function genLayout(n) {
  const target = clamp(6 + Math.floor(n * 0.7) + ri(0, 2), 7, 16), need = 2 + (n % 5 === 0 ? 1 : 0);
  const nb = (x, y) => [[x, y - 1], [x, y + 1], [x - 1, y], [x + 1, y]].filter(([a, b]) => a >= 0 && b >= 0 && a < GW && b < GH);
  for (let attempt = 0; attempt < 400; attempt++) {
    const grid = new Int16Array(GW * GH).fill(-1), cells = [];
    const filled = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && grid[y * GW + x] >= 0;
    const add = (x, y, from) => { grid[y * GW + x] = cells.length; cells.push({ gx: x, gy: y, from, depth: from < 0 ? 0 : cells[from].depth + 1 }); };
    add(4, 3, -1);
    const q = [0];
    for (let it = 0; it < 400 && cells.length < target; it++) {
      if (!q.length) q.push(Math.floor(Math.random() * cells.length));
      const ci = q.shift(), c = cells[ci];
      for (const [x, y] of nb(c.gx, c.gy)) {
        if (cells.length >= target || filled(x, y) || Math.random() < 0.5) continue;
        if (nb(x, y).filter(([a, b]) => filled(a, b)).length > 1) continue;
        add(x, y, ci); q.push(cells.length - 1);
      }
    }
    if (cells.length < target) continue;
    const deg = c => nb(c.gx, c.gy).filter(([a, b]) => filled(a, b)).length;
    const ends = cells.map((c, i) => i).filter(i => i > 0 && deg(cells[i]) === 1);
    if (ends.length < (attempt < 350 ? need : 2)) continue;
    ends.sort((a, b) => cells[b].depth - cells[a].depth);
    const boss = ends[0];
    if (cells[boss].depth < 2 && attempt < 300) continue;
    const rest = ends.slice(1).sort(() => Math.random() - 0.5);
    // The secret room: an empty spot touching as many rooms as possible (never the boss room)
    let secret = null, best = 0;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      if (filled(x, y)) continue;
      const touch = nb(x, y).filter(([a, b]) => filled(a, b));
      if (touch.some(([a, b]) => grid[b * GW + a] === boss)) continue;
      const score = touch.length + Math.random() * 0.5;
      if (touch.length && score > best) { best = score; secret = [x, y]; }
    }
    return { grid, cells, boss, treasure: rest[0], shop: n % 5 === 0 ? rest[1] : -1, secret };
  }
  return null;
}

// Rock layouts for normal rooms (15 × 9 inside). 'r' is a mineable rock (ore and gems deeper down),
// 'x' a boulder. Door approaches are always kept clear.
const ROOM_LAYOUTS = [
  ['...............', '.rr.........rr.', '.r...........r.', '...............', '...............', '...............', '.r...........r.', '.rr.........rr.', '...............'],
  ['...............', '...............', '....rr...rr....', '....r.....r....', '...............', '....r.....r....', '....rr...rr....', '...............', '...............'],
  ['...............', '..r..r...r..r..', '...............', '..r..r...r..r..', '...............', '..r..r...r..r..', '...............', '..r..r...r..r..', '...............'],
  ['...............', '...............', '..rrrrr.rrrrr..', '...............', '...............', '...............', '..rrrrr.rrrrr..', '...............', '...............'],
  ['...............', '...............', '.......r.......', '......rxr......', '.....rxxxr.....', '......rxr......', '.......r.......', '...............', '...............'],
  ['...............', '...r.......r...', '...r.......r...', '...r.......r...', '...............', '...r.......r...', '...r.......r...', '...r.......r...', '...............'],
  ['...............', '.x...........x.', '...............', '....r.....r....', '......x.x......', '....r.....r....', '...............', '.x...........x.', '...............'],
  null, // scattered
  null, // empty
];

function genDungeon(n) {
  const L = genLayout(n), M = makeMap(DW, DH), G = M.ground, O = M.obj, I = (x, y) => y * DW + x;
  G.fill(GND.DWALL);
  const rooms = L.cells.map((c, i) => ({
    gx: c.gx, gy: c.gy, x0: c.gx * RW, y0: c.gy * RH, i,
    type: i === 0 ? 'start' : i === L.boss ? 'boss' : i === L.treasure ? 'treasure' : i === L.shop ? 'shop' : 'normal',
    cleared: true, visited: false, known: false, spawns: [],
  }));
  if (L.secret) { const [x, y] = L.secret; L.grid[y * GW + x] = rooms.length; rooms.push({ gx: x, gy: y, x0: x * RW, y0: y * RH, i: rooms.length, type: 'secret', cleared: true, visited: false, known: false, spawns: [] }); }
  for (const r of rooms) for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) G[I(r.x0 + x, r.y0 + y)] = GND.DFLOOR;
  // Doors between neighbouring rooms
  const doors = [], doorAt = new Map(), at = (gx, gy) => (gx >= 0 && gy >= 0 && gx < GW && gy < GH ? L.grid[gy * GW + gx] : -1);
  const rank = { boss: 5, treasure: 4, shop: 3, secret: 2, start: 0, normal: 0 };
  for (const a of rooms) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const bi = at(a.gx + dx, a.gy + dy);
    if (bi < 0) continue;
    const b = rooms[bi];
    if ((a.type === 'boss' || b.type === 'boss') && (a.type === 'secret' || b.type === 'secret')) continue;
    const tiles = dx ? [[a.x0 + RW - 1, a.y0 + 5], [b.x0, b.y0 + 5]] : [[a.x0 + 8, a.y0 + RH - 1], [b.x0 + 8, b.y0]];
    const secret = a.type === 'secret' || b.type === 'secret', kind = secret ? 'secret' : rank[a.type] >= rank[b.type] ? a.type : b.type;
    const d = { a: a.i, b: b.i, tiles, v: !!dx, kind: kind === 'start' ? 'normal' : kind, hidden: secret, locked: kind === 'treasure' && n >= 2 };
    for (const [x, y] of tiles) {
      if (d.hidden) O[I(x, y)] = OB.DCRACK; else G[I(x, y)] = GND.DFLOOR;
      if (d.locked) O[I(x, y)] = OB.DLOCK;
      doorAt.set(I(x, y), d);
    }
    doors.push(d);
  }
  const doorIn = r => doors.filter(d => d.a === r.i || d.b === r.i).map(d => d.tiles.find(([x, y]) => at(Math.floor(x / RW), Math.floor(y / RH)) === r.i));
  const rockKind = () => { const h = Math.random(); return h < 0.55 ? OB.ROCK : h < 0.75 ? (n >= 10 && Math.random() < 0.6 ? OB.DARKORE : OB.ORE) : h < 0.87 ? OB.CRYSTAL : n >= 5 ? OB.GEMROCK : OB.ROCK; };
  const peds = new Map(), pedRoom = new Map(), offered = [], mimics = new Set(), darts = [];
  // Mystery perks: you don't learn what one does until you take it
  const pedestal = (x, y, r) => {
    const pool = Object.keys(BOONS).filter(k => !RUN.boons.includes(k) && !offered.includes(k));
    if (!pool.length) { chest(x, y); return; }
    const id = pool[Math.floor(Math.random() * pool.length)];
    offered.push(id); O[I(x, y)] = OB.PEDESTAL; peds.set(I(x, y), id); pedRoom.set(I(x, y), r.i);
  };
  const chest = (x, y) => { O[I(x, y)] = OB.LOOT; if (Math.random() < 0.08 + n * 0.002) mimics.add(I(x, y)); };
  const kinds = n <= 2 ? ['dslime', 'dslime', 'bat'] : n <= 5 ? ['dslime', 'bat', 'skeleton'] : n <= 10 ? ['dslime', 'bat', 'skeleton', 'goblin'] : ['bat', 'skeleton', 'goblin', 'goblin', 'dslime', 'skeleton'];
  const band = bandOf(n);
  const normals = [];
  for (const r of rooms) {
    const cx = r.x0 + 8, cy = r.y0 + 5;
    if (r.type !== 'secret') for (const x of [4, 12]) if (O[I(r.x0 + x, r.y0)] === 0) O[I(r.x0 + x, r.y0)] = OB.TORCH;
    if (r.type === 'start') {
      if (n === 1 || n % 5 === 0) O[I(r.x0 + 4, r.y0 + 1)] = OB.LADDER;
    } else if (r.type === 'treasure') { // the perk room: three mystery perks, take one
      for (const dx of [-3, 0, 3]) pedestal(cx + dx, cy, r);
    } else if (r.type === 'shop') {
      const b = { id: 'dstall', kind: 'dstall', x: cx - 1, y: cy - 2, w: 3, h: 2, label: 'Shop', action: 'shop', shop: 'delve', any: true };
      M.buildings.push(b);
      for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { O[I(x, y)] = OB.BLOCK; M.bmap[I(x, y)] = M.buildings.length - 1; }
    } else if (r.type === 'secret') {
      if (Math.random() < 0.35) pedestal(cx, cy, r); else chest(cx, cy);
      if (Math.random() < 0.6) chest(cx + 3, cy);
    } else if (r.type === 'boss') {
      r.cleared = false;
      if (UBOSSES[n]) r.spawns.push({ ub: n, x: cx, y: cy - 1 });
      else r.spawns.push({ boss: BOSS_ORDER[(n - 1) % BOSS_ORDER.length], x: cx, y: cy - 1 });
    } else {
      r.cleared = false; normals.push(r);
      const lay = ROOM_LAYOUTS[Math.floor(Math.random() * ROOM_LAYOUTS.length)];
      const placed = [];
      const put = (x, y, o) => { const i = I(r.x0 + 1 + x, r.y0 + 1 + y); if (!O[i]) { O[i] = o; placed.push(i); } };
      if (lay) lay.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'r') put(x, y, rockKind()); else if (ch === 'x') put(x, y, OB.BOULDER); }));
      else if (lay === null && Math.random() < 0.6) for (let k = 0; k < 7; k++) { const x = ri(1, 6), y = ri(1, 7); const o = rockKind(); put(x, y, o); put(14 - x, y, o); }
      // Keep the way between every door open; if a layout blocks it, clear it
      const ins = doorIn(r).map(([x, y]) => [clamp(x, r.x0 + 1, r.x0 + RW - 2), clamp(y, r.y0 + 1, r.y0 + RH - 2)]);
      if (!roomConnected(M, r, ins)) for (const i of placed) O[i] = 0;
      // Traps and dangerous ground, more of them deeper down
      const hz = [], nearDoor = (x, y, d) => ins.some(([dx, dy]) => Math.abs(dx - x) + Math.abs(dy - y) < d);
      const patch = (o, size) => {
        let x = r.x0 + ri(2, RW - 3), y = r.y0 + ri(2, RH - 3);
        for (let k = 0; k < size * 3 && size > 0; k++) {
          if (x > r.x0 && y > r.y0 && x < r.x0 + RW - 1 && y < r.y0 + RH - 1 && !O[I(x, y)] && !nearDoor(x, y, 3)) { O[I(x, y)] = o; hz.push(I(x, y)); size--; }
          if (Math.random() < 0.5) x += Math.random() < 0.5 ? 1 : -1; else y += Math.random() < 0.5 ? 1 : -1;
        }
      };
      if (n >= 2 && Math.random() < 0.3 + n * 0.004) { patch(OB.SPIKES, ri(1, 4)); if (n >= 20 && Math.random() < 0.5) patch(OB.SPIKES, ri(2, 4)); }
      if (n >= 6 && Math.random() < 0.22 + n * 0.002) patch(OB.PIT, ri(2, 5));
      if (n >= 11 && Math.random() < (band === 1 ? 0.6 : 0.2)) patch(OB.BOG, ri(3, 8));
      if (n >= 31 && Math.random() < (band === 3 ? 0.6 : 0.25)) patch(OB.LAVA, ri(2, 6));
      if (!roomConnected(M, r, ins)) for (const i of hz) if (O[i] === OB.PIT || O[i] === OB.LAVA) O[i] = 0;
      if (n >= 4 && Math.random() < 0.25 + n * 0.003) for (let k = 0, want = n >= 30 ? 2 : 1; k < 20 && want > 0; k++) { // dart shooters in the walls
        const side = ri(0, 3), [x, y, dx, dy] = side === 0 ? [r.x0, r.y0 + ri(2, RH - 3), 1, 0] : side === 1 ? [r.x0 + RW - 1, r.y0 + ri(2, RH - 3), -1, 0] : side === 2 ? [r.x0 + ri(2, RW - 3), r.y0, 0, 1] : [r.x0 + ri(2, RW - 3), r.y0 + RH - 1, 0, -1];
        if (O[I(x, y)] || doorAt.has(I(x, y)) || Math.abs(x - (r.x0 + 4)) < 1 || Math.abs(x - (r.x0 + 12)) < 1 || (dx && y === r.y0 + 5)) continue;
        O[I(x, y)] = OB.DART; darts.push({ x, y, dx, dy, room: r.i, t: 1 + Math.random() * 2 }); want--;
      }
      // Monsters wait until you step inside. Champions are bigger, tougher and drop better loot.
      const count = clamp(3 + Math.floor(n / 4) + ri(0, 2), 3, 9);
      for (let k = 0; k < 90 && r.spawns.length < count; k++) {
        const x = r.x0 + ri(2, RW - 3), y = r.y0 + ri(2, RH - 3);
        if (O[I(x, y)] || nearDoor(x, y, 5) || r.spawns.some(s => s.x === x && s.y === y)) continue;
        r.spawns.push({ kind: kinds[Math.floor(Math.random() * kinds.length)], x, y, champ: Math.random() < Math.min(0.35, 0.05 + n * 0.003) });
      }
    }
  }
  // From floor 2 the treasure room is locked. Make sure one room gives a key if you have none.
  if (n >= 2 && normals.length && !S.inv.some((s, k) => s && s.id === 'dkey' && k < S.invSize)) normals[Math.floor(Math.random() * normals.length)].forceKey = true;
  return { M, rooms, grid: L.grid, doors, doorAt, peds, pedRoom, mimics, darts };
}
function roomConnected(M, r, starts) {
  if (starts.length < 2) return true;
  const seen = new Set(), q = [starts[0]], key = (x, y) => y * DW + x;
  seen.add(key(...starts[0]));
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of DIRV) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      const o = M.obj[k];
      if (nx <= r.x0 || ny <= r.y0 || nx >= r.x0 + RW - 1 || ny >= r.y0 + RH - 1 || seen.has(k) || (o && o !== OB.SPIKES && o !== OB.BOG)) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return starts.every(([x, y]) => seen.has(key(x, y)));
}

// ---------- Rooms ----------
function roomAtTile(tx, ty) {
  if (!DUN.grid) return -1;
  const gx = Math.floor(tx / RW), gy = Math.floor(ty / RH);
  return gx < 0 || gy < 0 || gx >= GW || gy >= GH ? -1 : DUN.grid[gy * GW + gx];
}
// Only the room you're in (and the one you just left, while the camera slides) is drawn.
function dunVis(tx, ty) {
  if (!inDungeon()) return true;
  const r = roomAtTile(tx, ty);
  return r >= 0 && (r === DUN.cur || (DUN.transT > 0 && r === DUN.prev));
}
const curRoom = () => DUN.rooms[DUN.cur];
function dungeonCam() {
  const r = curRoom(), rx = r.x0 * TS, ry = r.y0 * TS, rw = RW * TS, rh = RH * TS;
  const x = rw <= VW ? rx + (rw - VW) / 2 : clamp(P.x - VW / 2, rx, rx + rw - VW);
  const y = rh <= VH ? ry + (rh - VH) / 2 : clamp(P.y - 10 - VH / 2, ry - 8, ry + rh - VH);
  return [x, y];
}
function enterRoom(ri) {
  DUN.prev = DUN.cur; DUN.cur = ri; DUN.transT = DUN.prev >= 0 ? 0.5 : 0;
  const r = DUN.rooms[ri];
  if (!r.visited) {
    r.visited = r.known = true;
    for (const d of DUN.doors) if (!d.hidden && (d.a === ri || d.b === ri)) DUN.rooms[d.a === ri ? d.b : d.a].known = true;
    if (r.type === 'treasure') UI.toast('A perk room! Choose one of the three mystery perks.');
    if (r.type === 'shop') UI.toast("Grimble's shop. Heh!");
    if (r.type === 'secret') { Sound.play('secret'); UI.toast('You found a secret room!'); }
  }
  DUN.mapDirty = true;
  shots = []; bolts = [];
}
function setBars(r, on) {
  for (const d of DUN.doors) {
    if (d.hidden || d.locked || (d.a !== r.i && d.b !== r.i)) continue;
    for (const [x, y] of d.tiles) {
      if (roomAtTile(x, y) !== r.i) continue;
      const i = idx(x, y);
      if (on) World.obj[i] = OB.DBARS; else if (World.obj[i] === OB.DBARS) World.obj[i] = 0;
    }
  }
}
function activateRoom(r) {
  if (!r.spawns.length) { r.cleared = true; return; }
  DUN.active = true;
  for (const s of r.spawns) {
    const e = s.ub ? spawnUBoss(UBOSSES[s.ub], s.x, s.y, DUN.floor) : s.boss ? spawnBoss(s.boss, s.x, s.y, DUN.floor) : spawnDungeonMob(s.kind, s.x, s.y, DUN.floor, s.champ);
    e.fade = 0; enemies.push(e);
    burst(e.x, e.y - 6, '#b48cff', 8);
    if (e.boss) DUN.boss = e;
  }
  r.spawns = [];
  setBars(r, true);
  Sound.play('doorshut'); quake = Math.max(quake, 0.12);
  if (DUN.boss) { UI.banner(DUN.boss.name, `Guardian of floor ${DUN.floor}`); Sound.play('roar'); }
}
function clearRoom(r) {
  const first = !r.cleared; // a mimic fight in an already-cleared room gives no extra reward
  DUN.active = false; r.cleared = true;
  setBars(r, false);
  Sound.play('clear');
  if (!first) return;
  if (RUN.stats) RUN.stats.rooms++;
  const cx = r.x0 + 8, cy = r.y0 + 5;
  if (r.type === 'boss') {
    DUN.boss = null;
    const [sx, sy] = freeSpot(r, cx, cy);
    const [lx, ly] = freeSpot(r, cx, cy - 3);
    World.obj[idx(lx, ly)] = OB.LOOT;
    spawnPick('heart', sx * TS + 8 - 24, sy * TS + 10);
    if (DUN.floor >= MAX_FLOOR) { // the very bottom
      World.obj[idx(sx, sy)] = OB.LADDER;
      S.depthsDone = true;
      UI.banner('The Heart of Moonfall is quiet', 'You conquered all 100 floors. A ladder leads home.');
      return;
    }
    World.obj[idx(sx, sy)] = OB.STAIRS;
    UI.banner('Floor cleared!', `The stairs down to floor ${DUN.floor + 1} are open.`);
    return;
  }
  const [x, y] = freeSpot(r, cx, cy), X = x * TS + 8, Y = y * TS + 10;
  if (r.forceKey) { dropItem('dkey', 1, X, Y); return; }
  const roll = Math.random(), gild = hasBoon('gildtooth');
  if (roll < (gild ? 0.15 : 0.3)) return;
  if (roll < (gild ? 0.6 : 0.52)) { for (let k = ri(1, 3) + (gild ? 2 : 0); k > 0; k--) spawnPick('coin', X, Y); }
  else if (roll < 0.66) spawnPick('heart', X, Y);
  else if (roll < 0.77) dropItem('dkey', 1, X, Y);
  else if (roll < 0.88) dropItem('bomb', 1, X, Y);
  else { World.obj[idx(x, y)] = OB.LOOT; if (Math.random() < 0.08 + DUN.floor * 0.002) DUN.mimics.add(idx(x, y)); }
  burst(X, Y - 6, '#ffe58a', 10);
}
// The free tile nearest (cx, cy) in this room that isn't where you're standing
function freeSpot(r, cx, cy) {
  for (let rad = 0; rad < 8; rad++) for (let y = cy - rad; y <= cy + rad; y++) for (let x = cx - rad; x <= cx + rad; x++) {
    if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== rad) continue;
    if (x <= r.x0 || y <= r.y0 || x >= r.x0 + RW - 1 || y >= r.y0 + RH - 1 || solidTile(x, y) || oAt(x, y)) continue;
    if (dist(x * TS + 8, y * TS + 8, P.x, P.y - 4) < 22) continue;
    return [x, y];
  }
  return [cx, cy];
}
function unlockDoor(i) {
  const d = DUN.doorAt.get(i);
  if (!d || !d.locked) return;
  const r = curRoom();
  if (DUN.active || (r && !r.cleared)) { Sound.play('error'); UI.toastOnce('The lock won\'t budge while monsters are in the room. Clear it first.'); return; }
  const k = S.inv.findIndex((s, n) => s && s.id === 'dkey' && n < S.invSize);
  if (hasBoon('lockpick')) UI.toast("Your Burglar's Charm clicks the lock open.");
  else if (k < 0) { Sound.play('error'); UI.toastOnce('This door is locked. You need a Moonfall Key.'); return; }
  else removeAt(k, 1);
  d.locked = false;
  for (const [x, y] of d.tiles) { World.obj[idx(x, y)] = 0; burst(x * TS + 8, y * TS + 8, '#e7b85a', 8); }
  Sound.play('lid'); Sound.play('clear');
}
function revealDoor(d) {
  if (!d || !d.hidden) return;
  d.hidden = false;
  for (const [x, y] of d.tiles) {
    const i = idx(x, y);
    World.ground[i] = GND.DFLOOR; World.obj[i] = 0;
    if (DUN.active && roomAtTile(x, y) === DUN.cur) World.obj[i] = OB.DBARS;
    burst(x * TS + 8, y * TS + 8, '#8a8272', 14);
  }
  DUN.rooms[d.a].known = DUN.rooms[d.b].known = true; DUN.mapDirty = true;
  Sound.play('secret');
}
function takeBoon(i) {
  const id = DUN.peds.get(i);
  if (!id) return;
  DUN.peds.delete(i);
  // Only one perk per room: the others crumble away
  const room = DUN.pedRoom.get(i);
  for (const [j] of [...DUN.peds]) if (DUN.pedRoom.get(j) === room) { DUN.peds.delete(j); burst((j % W) * TS + 8, Math.floor(j / W) * TS - 6, '#6a4aa8', 12); }
  RUN.boons.push(id);
  if (!S.boonsSeen) S.boonsSeen = [];
  const fresh = !S.boonsSeen.includes(id);
  if (fresh) S.boonsSeen.push(id);
  if (RUN.stats) RUN.stats.perks++;
  if (id === 'bombsack') addItem('bomb', 5);
  recalcStats();
  if (id === 'heartroot') S.hp = S.maxHp;
  Sound.play('fanfare'); Input.rumble(0.5, 120);
  const [tx, ty] = [i % W, Math.floor(i / W)];
  burst(tx * TS + 8, ty * TS - 4, '#c8a8ff', 20);
  UI.banner(BOONS[id].name, BOONS[id].desc + (fresh ? ' (New! Added to Bag → Depths.)' : ''));
}

// ---------- Monsters ----------
function spawnDungeonMob(kind, tx, ty, n, champ) {
  const m = DMOBS[kind], tier = bandOf(n), c = champ ? 1 : 0;
  const hp = Math.round(m.hp * hpMul(n) * (c ? 2.2 : 1)), dmg = Math.round(m.dmg * dmgMul(n) * (c ? 1.3 : 1));
  const set = kind === 'mimic' ? mimicSet() : enemySet(kind, tier);
  return {
    kind, x: tx * TS + 8, y: ty * TS + 12, hp, max: hp, dmg, pow: n, tier, set, name: (c ? 'Champion ' : '') + TIER_NAMES[tier] + m.name,
    fly: false, t: Math.random() * 2, vx: 0, vy: 0, kx: 0, ky: 0, flash: 0, hop: 0, fade: 1, face: -1, champ: !!c, scale: c ? 1.35 : 1, rad: c ? 2 : 0,
    xp: Math.round((m.xp || 5) * (c ? 3 : 1)), spd: (kind === 'goblin' ? 70 + tier * 6 : 0) * (c ? 1.15 : 1), lspd: 150 + tier * 10, shootT: 1 + Math.random(),
  };
}
let mimicCache = null;
function mimicSet() {
  if (!mimicCache) { const L = [SPR.mimicL[1], SPR.mimicL[0]], Rt = L.map(mirrorC); mimicCache = { L, R: Rt, LW: L.map(whiteC), RW: Rt.map(whiteC) }; }
  return mimicCache;
}
function spawnBoss(id, tx, ty, n) {
  const b = BOSSES[id], tier = bandOf(n);
  const hp = Math.round(b.hp * hpMul(n)), dmg = Math.round(b.dmg * dmgMul(n));
  return {
    kind: 'boss_' + id, bid: id, base: b.base, boss: true, name: b.name, x: tx * TS + 8, y: ty * TS + 12, hp, max: hp, dmg, pow: n, tier,
    set: enemySet(b.base, tier), scale: b.scale, rad: Math.round(5 * b.scale), fly: !!b.fly, xp: b.xp,
    t: 0, vx: 0, vy: 0, kx: 0, ky: 0, flash: 0, hop: 0, fade: 0, face: -1, st: 'idle', timer: 1.4, phase: 1, cycle: 0,
  };
}
// Unique guardians: a tinted, crowned giant built from a regular monster's frames
const ubossCache = {};
function ubossSet(u) {
  if (ubossCache[u.id]) return ubossCache[u.id];
  const c = u.tint, pal = { slime: c, bone: shade(c, 0.3), eye: '#1a1020', gob: c, cloth: shade(c, -0.45), bat: shade(c, -0.25), wing: c };
  // Slimes, bats, skeletons and goblins are redrawn in the guardian's colors; wolves and wisps are tinted
  let base;
  if (u.base === 'wolf' || u.base === 'wisp') base = (u.base === 'wolf' ? SPR.wolf : SPR.wisp).map(img => mk(img.width, img.height, g => {
    g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.5; R(g, c, 0, 0, img.width, img.height);
  }));
  else base = enemySet(u.base, 9, pal, u.id).L;
  const L = base.map(img => {
    // Seat the crown on the top of the sprite's head
    const d = img.getContext('2d').getImageData(0, 0, img.width, img.height).data;
    let top = 0;
    find: for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (d[(y * img.width + x) * 4 + 3] > 0) { top = y; break find; }
    return mk(img.width, img.height + 4, g => {
      g.drawImage(img, 0, 4);
      if (!u.crown) return;
      const cx = Math.floor(img.width / 2), y = top + 4 - 3;
      R(g, '#1a1020', cx - 4, y - 3, 9, 5); R(g, u.crown, cx - 3, y, 7, 2); R(g, u.crown, cx - 3, y - 2, 1, 2); R(g, u.crown, cx, y - 2, 1, 2); R(g, u.crown, cx + 3, y - 2, 1, 2); R(g, '#e0302a', cx, y, 1, 1);
      g.clearRect(cx - 4, y - 3, 1, 1); g.clearRect(cx + 4, y - 3, 1, 1);
    });
  });
  const Rt = L.map(mirrorC);
  return (ubossCache[u.id] = { L, R: Rt, LW: L.map(whiteC), RW: Rt.map(whiteC) });
}
function spawnUBoss(u, tx, ty, n) {
  const hp = Math.round(u.hp * hpMul(n)), dmg = Math.round(u.dmg * dmgMul(n));
  return {
    kind: 'u_' + u.id, ub: u, base: u.base, boss: true, name: u.name, x: tx * TS + 8, y: ty * TS + 12, hp, max: hp, dmg, pow: n, tier: bandOf(n),
    set: ubossSet(u), scale: u.scale, rad: Math.round(5 * u.scale), fly: !!u.fly, xp: 150 + n * 6,
    t: 0, vx: 0, vy: 0, kx: 0, ky: 0, flash: 0, hop: 0, fade: 0, face: -1, st: 'idle', timer: 1.6, phase: 1, mi: 0, spin: 0, alpha: 1,
  };
}
const queueSpawn = e => { e.fade = 0; DUN.pending.push(e); burst(e.x, e.y - 6, '#b48cff', 6); };
function countKind(k) { return enemies.filter(e => !e.dead && e.kind === k).length + DUN.pending.filter(e => e.kind === k).length; }
function mobShot(e, a, sp, c) {
  shots.push({ x: e.x, y: e.y - 6 * (e.scale || 1), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: Math.max(1, Math.round(e.dmg * 0.8)), life: 3.5, rot: 0, c, blob: e.base !== 'skeleton', by: e.name });
}
function ring(e, n, sp, c) { const o = Math.random() * Math.PI; for (let k = 0; k < n; k++) mobShot(e, o + k / n * Math.PI * 2, sp, c); }
function bossMove(e, vx, vy, dt) {
  let hit = false;
  const nx = e.x + vx * dt, ny = e.y + vy * dt;
  if (enemyFree(e, nx, e.y)) e.x = nx; else hit = true;
  if (enemyFree(e, e.x, ny)) e.y = ny; else hit = true;
  return hit;
}
function updateBoss(e, d, dt) {
  if (e.ub) { updateUBoss(e, d, dt); return; }
  e.timer -= dt; e.t += dt;
  const a = Math.atan2(P.y - e.y, P.x - e.x), p = DPAL[e.tier];
  if (e.phase === 1 && e.hp < e.max * 0.5) { e.phase = 2; Sound.play('roar'); quake = Math.max(quake, 0.4); }
  const fast = e.phase === 2 ? 1.35 : 1;
  switch (e.bid) {
    case 'gelmaw': // big hops; every landing sprays gel, and it calls little slimes when hurt
      e.air = e.hop > 0;
      if (e.hop > 0) {
        e.hop -= dt; bossMove(e, e.vx, e.vy, dt);
        if (e.hop <= 0) {
          e.air = false;
          ring(e, e.phase === 2 ? 12 : 8, 85, p.slime); quake = Math.max(quake, 0.22); Sound.play('slime');
          if (e.phase === 2 && countKind('dslime') < 3 && Math.random() < 0.5) queueSpawn(spawnDungeonMob('dslime', Math.floor(e.x / TS), Math.floor((e.y - 4) / TS), DUN.floor));
        }
      } else if (e.timer <= 0) {
        e.timer = 1.15 / fast; e.hop = 0.55;
        const sp = Math.min(150, d / 0.55); e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp;
        e.face = Math.cos(a) > 0 ? 1 : -1;
      }
      break;
    case 'duskwing': { // loops around the room, swoops at you, and calls in bats
      const r = curRoom(), cx = (r.x0 + 8) * TS + 8, cy = (r.y0 + 5) * TS + 10;
      if (e.st === 'swoop') {
        bossMove(e, e.vx, e.vy, dt);
        if (e.timer <= 0) { e.st = 'idle'; e.timer = 2.2 / fast; }
      } else {
        const tx = cx + Math.cos(e.t * 0.9) * 76, ty = cy + Math.sin(e.t * 1.8) * 34, k = Math.min(1, dt * 2);
        bossMove(e, (tx - e.x) * k / dt, (ty - e.y) * k / dt, dt);
        if (e.timer <= 0) {
          if (Math.random() < 0.35 && countKind('bat') < 1 + e.phase) {
            for (let k2 = 0; k2 < 2; k2++) queueSpawn(spawnDungeonMob('bat', Math.floor(e.x / TS) + (k2 ? 1 : -1), Math.floor((e.y - 6) / TS), DUN.floor));
            e.timer = 1.6; Sound.play('roar');
          } else {
            e.st = 'swoop'; e.timer = 0.7; const sp = 190 * fast; e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; Sound.play('swing');
          }
        }
        if (e.phase === 2 && Math.random() < dt * 0.5) ring(e, 6, 75, p.wing);
      }
      e.face = (e.st === 'swoop' ? e.vx : P.x - e.x) > 0 ? 1 : -1;
      break;
    }
    case 'ossuary': { // marches toward you, throwing fans and rings of bones
      const sp = d > 4 * TS ? 28 * fast : d < 2 * TS ? -22 : 0;
      bossMove(e, Math.cos(a) * sp, Math.sin(a) * sp, dt);
      e.run = sp !== 0; e.face = Math.cos(a) > 0 ? 1 : -1;
      if (e.timer <= 0) {
        e.cycle++;
        if (e.cycle % 3 === 0) { ring(e, e.phase === 2 ? 14 : 10, 90, p.bone); e.timer = 1.6 / fast; }
        else { for (let k = -1; k <= 1; k++) mobShot(e, a + k * 0.28, 135, p.bone); if (e.phase === 2) for (const k of [-2, 2]) mobShot(e, a + k * 0.28, 135, p.bone); e.timer = 1.05 / fast; }
        Sound.play('bone');
      }
      break;
    }
    case 'warchief': { // winds up, charges, and is dazed when he hits a wall
      if (e.st === 'tele') {
        e.flash = Math.sin(e.t * 40) > 0 ? 0.05 : 0;
        if (e.timer <= 0) { e.st = 'charge'; e.timer = 1.6; Sound.play('goblin'); }
      } else if (e.st === 'charge') {
        e.run = true;
        if (Math.random() < dt * 20) parts.push({ x: e.x + (Math.random() - 0.5) * 10, y: e.y - 1, vx: -e.vx * 0.1, vy: -10, g: 0, life: 0.35, t: 0, c: 'rgba(180,170,150,.8)', s: 2 });
        if (bossMove(e, e.vx, e.vy, dt) || e.timer <= 0) { e.st = 'stun'; e.timer = 0.9; quake = Math.max(quake, 0.3); ring(e, 8, 80, '#8a8272'); Sound.play('break'); }
      } else if (e.st === 'stun') {
        e.run = false;
        if (e.timer <= 0) { e.st = 'idle'; e.timer = 1.3 / fast; }
      } else {
        const sp = 40 * fast; bossMove(e, Math.cos(a) * sp, Math.sin(a) * sp, dt); e.run = true;
        if (e.timer <= 0) { e.st = 'tele'; e.timer = 0.55; const s2 = 230 * fast; e.vx = Math.cos(a) * s2; e.vy = Math.sin(a) * s2; }
      }
      if (e.st !== 'charge') e.face = Math.cos(a) > 0 ? 1 : -1;
      for (const [f, key] of [[0.66, 's1'], [0.33, 's2']]) if (!e[key] && e.hp < e.max * f) {
        e[key] = true; Sound.play('goblin');
        for (let k = 0; k < 2; k++) queueSpawn(spawnDungeonMob('goblin', Math.floor(e.x / TS) + (k ? 2 : -2), Math.floor((e.y - 6) / TS), DUN.floor));
      }
      break;
    }
  }
}
// ---------- Unique guardians: a library of attacks they cycle through ----------
const roomRect = () => { const r = curRoom(); return [(r.x0 + 1) * TS, (r.y0 + 1) * TS, (r.x0 + RW - 1) * TS, (r.y0 + RH - 1) * TS]; };
function updateUBoss(e, d, dt) {
  e.t += dt; e.timer -= dt;
  const a = Math.atan2(P.y - e.y, P.x - e.x), col = e.ub.tint;
  const lim = DUN.floor >= MAX_FLOOR ? 3 : 2;
  if (e.phase < lim && e.hp < e.max * (e.phase === 1 ? 0.5 : 0.25)) { e.phase++; Sound.play('roar'); quake = Math.max(quake, 0.5); UI.toast(`${e.name} grows furious!`); }
  const fast = 1 + (e.phase - 1) * 0.3;
  switch (e.st) {
    case 'hop':
      e.air = true; e.hop -= dt; bossMove(e, e.vx, e.vy, dt);
      if (e.hop <= 0) { e.air = false; e.st = 'idle'; ring(e, 10 + e.phase * 3, 85, col); quake = Math.max(quake, 0.25); Sound.play('slime'); }
      return;
    case 'tele':
      e.flash = Math.sin(e.t * 40) > 0 ? 0.05 : 0;
      if (e.timer <= 0) { e.st = 'charge'; e.timer = 1.6; Sound.play('roar'); }
      return;
    case 'charge':
      if (Math.random() < dt * 20) parts.push({ x: e.x + (Math.random() - 0.5) * 12, y: e.y - 1, vx: -e.vx * 0.1, vy: -10, g: 0, life: 0.35, t: 0, c: col, s: 2 });
      if (bossMove(e, e.vx, e.vy, dt) || e.timer <= 0) { e.st = 'stun'; e.timer = 0.8; quake = Math.max(quake, 0.3); ring(e, 8 + e.phase * 2, 80, col); Sound.play('break'); }
      return;
    case 'stun': e.run = false; if (e.timer <= 0) { e.st = 'idle'; e.timer = 0.9 / fast; } return;
    case 'swoop': bossMove(e, e.vx, e.vy, dt); e.face = e.vx > 0 ? 1 : -1; if (e.timer <= 0) { e.st = 'idle'; e.timer = 1 / fast; } return;
    case 'spiral':
      e.spin += dt * (2.6 + e.phase * 0.6); e.shotT = (e.shotT || 0) - dt;
      if (e.shotT <= 0) { e.shotT = 0.1; for (let k = 0; k < 1 + e.phase; k++) mobShot(e, e.spin + k * Math.PI * 2 / (1 + e.phase), 95, col); }
      if (e.timer <= 0) { e.st = 'idle'; e.timer = 1 / fast; }
      return;
    case 'vanish':
      e.alpha = Math.max(0, e.alpha - dt * 3); e.air = true;
      if (e.timer <= 0) {
        const [x0, y0, x1, y1] = roomRect();
        for (let k = 0; k < 20; k++) { const ang = Math.random() * Math.PI * 2, nx = clamp(P.x + Math.cos(ang) * 70, x0 + 16, x1 - 16), ny = clamp(P.y + Math.sin(ang) * 50, y0 + 16, y1 - 8); if (e.fly || enemyFree(e, nx, ny)) { e.x = nx; e.y = ny; break; } }
        e.st = 'appear'; e.timer = 0.35; burst(e.x, e.y - 20, col, 16); Sound.play('magic');
      }
      return;
    case 'appear':
      e.alpha = Math.min(1, e.alpha + dt * 3);
      if (e.timer <= 0) { e.alpha = 1; e.air = false; e.st = 'idle'; for (let k = -2; k <= 2; k++) mobShot(e, a + k * 0.22, 130, col); e.timer = 1 / fast; }
      return;
  }
  // Between attacks: walk (or float) toward you
  if (e.fly) {
    const [x0, y0, x1, y1] = roomRect(), tx = clamp(P.x + Math.cos(e.t * 0.8) * 60, x0 + 20, x1 - 20), ty = clamp(P.y - 30 + Math.sin(e.t * 1.6) * 20, y0 + 20, y1 - 10);
    bossMove(e, (tx - e.x) * 1.5, (ty - e.y) * 1.5, dt);
  } else if (d > 2.5 * TS) bossMove(e, Math.cos(a) * 34 * fast, Math.sin(a) * 34 * fast, dt);
  e.run = true; e.face = Math.cos(a) > 0 ? 1 : -1;
  if (e.timer <= 0) startMove(e, a, d, fast);
}
function startMove(e, a, d, fast) {
  const [kind, arg] = e.ub.moves[e.mi++ % e.ub.moves.length].split(':'), col = e.ub.tint;
  e.timer = 1.3 / fast;
  switch (kind) {
    case 'hop': { e.st = 'hop'; e.hop = 0.6; const sp = Math.min(160, d / 0.6); e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; break; }
    case 'ring': ring(e, 12 + e.phase * 4, 90, col); Sound.play('bone'); break;
    case 'fan': for (let k = -3; k <= 3; k++) mobShot(e, a + k * 0.18, 140, col); Sound.play('bone'); break;
    case 'summon': {
      if (countKind(arg) >= 4) { ring(e, 10, 85, col); break; }
      for (let k = 0; k < 1 + e.phase; k++) queueSpawn(spawnDungeonMob(arg, Math.floor(e.x / TS) + (k % 2 ? 2 : -2), Math.floor((e.y - 6) / TS) + (k > 1 ? 1 : 0), DUN.floor));
      Sound.play('roar'); e.timer = 1.8 / fast; break;
    }
    case 'spiral': e.st = 'spiral'; e.timer = 2.4; break;
    case 'rain': { // marked spots, then falling shards
      const [x0, y0, x1, y1] = roomRect();
      for (let k = 0; k < 4 + e.phase * 2; k++) {
        const x = k === 0 ? P.x : clamp(P.x + (Math.random() - 0.5) * 140, x0 + 8, x1 - 8), y = k === 0 ? P.y - 4 : clamp(P.y + (Math.random() - 0.5) * 90, y0 + 8, y1 - 4);
        DUN.strikes.push({ x, y, t: 0.9 + k * 0.08, r: 15, dmg: Math.round(e.dmg * 0.9), c: col, by: e.name });
      }
      Sound.play('magic'); e.timer = 1.6 / fast; break;
    }
    case 'pools': { // patches of bog or lava that fade after a while
      const r = curRoom(), o = arg === 'lava' ? OB.LAVA : OB.BOG;
      for (let k = 0, made = 0; k < 40 && made < 6 + e.phase * 2; k++) {
        const x = r.x0 + ri(1, RW - 2), y = r.y0 + ri(1, RH - 2), i = idx(x, y);
        if (World.obj[i] || dist(x * TS + 8, y * TS + 8, P.x, P.y) < 20) continue;
        World.obj[i] = o; DUN.pools.push({ i, t: 8 }); made++;
        burst(x * TS + 8, y * TS + 8, o === OB.LAVA ? '#ff6a2a' : '#6a9a3a', 6);
      }
      Sound.play('slime'); break;
    }
    case 'charge': { e.st = 'tele'; e.timer = 0.55; const sp = 240 * fast; e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; break; }
    case 'swoop': { e.st = 'swoop'; e.timer = 0.75; const sp = 200 * fast; e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; Sound.play('swing'); break; }
    case 'teleport': e.st = 'vanish'; e.timer = 0.4; break;
    case 'homing': for (let k = 0; k < 2 + e.phase; k++) { const ang = a + (k - 1) * 0.9; shots.push({ x: e.x, y: e.y - 10 * e.scale, vx: Math.cos(ang) * 70, vy: Math.sin(ang) * 70, dmg: Math.round(e.dmg * 0.9), life: 5, rot: 0, c: col, blob: true, home: true }); } Sound.play('magic'); break;
  }
}
function updateStrikes(dt) {
  for (const s of DUN.strikes) {
    s.t -= dt;
    if (s.t > 0) continue;
    burst(s.x, s.y - 6, s.c, 14); Sound.play('break');
    if (dist(s.x, s.y, P.x, P.y - 4) < s.r && P.rollT > 0) dodged(s, DUN.floor + 10, true);
    else if (dist(s.x, s.y, P.x, P.y - 4) < s.r) hurtPlayer(s.dmg, { x: s.x, y: s.y, name: s.by });
  }
  DUN.strikes = DUN.strikes.filter(s => s.t > 0);
  for (const p of DUN.pools) { p.t -= dt; if (p.t <= 0 && (World.obj[p.i] === OB.LAVA || World.obj[p.i] === OB.BOG)) World.obj[p.i] = 0; }
  DUN.pools = DUN.pools.filter(p => p.t > 0);
}

// ---------- Loot ----------
const bandMat = () => DEPTH_BANDS[DUN.tier].mat;
function randomGear(n) {
  const b = bandOf(n), pool = [...GEAR_POOLS[b], ...(b > 0 ? GEAR_POOLS[b - 1] : [])];
  return pool[Math.floor(Math.random() * pool.length)];
}
// Unique gear: pick one you can find at this depth, preferring ones you don't own yet
function uniqueDrop(n) {
  const all = Object.keys(GEAR).filter(k => GEAR[k].unique && GEAR[k].min <= n);
  if (!all.length) return null;
  const owned = id => S.inv.some(s => s && s.id === id) || Object.values(S.equip).includes(id);
  const fresh = all.filter(k => !owned(k)), pool = fresh.length ? fresh : all;
  return pool[Math.floor(Math.random() * pool.length)];
}
function dropUnique(n, x, y) {
  const id = uniqueDrop(n);
  if (!id) return;
  dropItem(id, 1, x, y);
  if (RUN.stats) RUN.stats.uniques++;
  UI.toast(`Unique find: ${GEAR[id].name}!`, id); Sound.play('fanfare'); addLuck(PROG.luck.bump.unique);
}
function addGold(g, x, y) { S.gold += g; if (RUN.stats) RUN.stats.gold += g; if (x != null) floatText(x, y, `+${g}g`, '#ffe58a'); }

// Called by game.js whenever a monster dies down here
function onDungeonKill(e) {
  const n = DUN.floor;
  if (RUN.stats) { RUN.stats.kills++; if (e.boss) RUN.stats.bosses++; }
  if (hasBoon('vampmoss')) { S.hp = Math.min(S.maxHp, S.hp + 4); floatText(P.x, P.y - 34, '+4', '#7ae87a'); }
  if (hasBoon('gildtooth') && Math.random() < 0.4) spawnPick('coin', e.x, e.y - 4);
  if (hasBoon('reaper') && Math.random() < 0.1) spawnPick('heart', e.x, e.y - 4);
  // Gear, deep materials and (rarely) unique items
  if (Math.random() < (e.boss ? 1 : e.champ ? 0.3 : 0.04)) dropItem(randomGear(n), 1, e.x, e.y - 4);
  if (bandMat() && Math.random() < (e.boss ? 1 : e.champ ? 1 : 0.18)) dropItem(bandMat(), e.boss ? ri(3, 5) : 1, e.x, e.y - 4);
  if (Math.random() < (e.ub ? 0.6 : e.boss ? 0.15 : e.champ ? 0.03 : 0.004) * (1 + PROG.luck.loot * luckK())) dropUnique(n, e.x, e.y - 4);
  if (e.kind === 'mimic') { chestLoot(e.x, e.y - 6, true); }
  if (e.boss) {
    quake = 0.6; Sound.play('fanfare'); Input.rumble(1, 300);
    for (let k = 0; k < 4; k++) burst(e.x + (Math.random() - 0.5) * 30, e.y - 10 - Math.random() * 20, ['#ffffff', '#ffe58a', '#b48cff', DPAL[e.tier].slime][k], 14);
    addGold(60 + n * 25, e.x, e.y - 44);
    if (e.bid === 'gelmaw') for (let k = 0; k < 3; k++) { const m = spawnDungeonMob('dslime', Math.floor(e.x / TS) + k - 1, Math.floor((e.y - 4) / TS), n); queueSpawn(m); }
    if (e.ub) { // a Moonshard for the story
      const id = e.ub.shard;
      if (!S.shards) S.shards = [];
      if (!S.shards.includes(id)) {
        S.shards.push(id);
        dropItem(id, 1, e.x, e.y - 6);
        setTimeout(() => UI.banner(ITEMS[id].name, `Moonshard ${S.shards.length} of 10. Keep it safe.`), 1200);
      }
      if (!S.guardians) S.guardians = [];
      if (!S.guardians.includes(e.ub.id)) S.guardians.push(e.ub.id);
    }
    DUN.boss = null;
  }
}
// Critical hits with Chain Spark arc to two more monsters
function onDungeonCrit(e, dmg) {
  if (!hasBoon('chainspark')) return;
  const near = enemies.filter(o => o !== e && !o.dead && o.fade >= 1 && dist(o.x, o.y, e.x, e.y) < 70).sort((p, q) => dist(p.x, p.y, e.x, e.y) - dist(q.x, q.y, e.x, e.y)).slice(0, 2);
  for (const o of near) {
    for (let k = 0; k <= 6; k++) parts.push({ x: lerp(e.x, o.x, k / 6) + (Math.random() - 0.5) * 6, y: lerp(e.y - 8, o.y - 8, k / 6) + (Math.random() - 0.5) * 6, vx: 0, vy: 0, g: 0, life: 0.2, t: 0, c: '#ffe58a', s: 2 });
    o.hp -= Math.round(dmg * 0.5); o.flash = 0.15;
    if (o.hp <= 0) killEnemy(o);
  }
}
// ---------- Pickups: coins and hearts ----------
function spawnPick(kind, x, y) {
  picks.push({ kind, x, y, z: 0, vz: -60 - Math.random() * 40, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 40, t: 0 });
}
function updatePicks(dt) {
  for (const p of picks) {
    p.t += dt;
    if (p.t < 0.6) {
      p.vz += 260 * dt; p.z += p.vz * dt;
      if (p.z > 0) { p.z = 0; p.vz *= -0.4; }
      const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
      if (!solidTile(Math.floor(nx / TS), Math.floor(ny / TS))) { p.x = nx; p.y = ny; }
      continue;
    }
    const d = dist(p.x, p.y, P.x, P.y - 6);
    const want = p.kind === 'coin' || S.hp < S.maxHp;
    if (!want) continue;
    if (d < (hasBoon('lodestone') ? 90 : 34)) { const k = Math.min(1, dt * 9); p.x += (P.x - p.x) * k; p.y += (P.y - 6 - p.y) * k; }
    if (d < 8) {
      p.gone = true;
      if (p.kind === 'coin') { const g = Math.round((ri(3, 8) + DUN.floor * 2) * (hasBoon('lodestone') ? 1.5 : 1)); addGold(g, P.x, P.y - 30); Sound.play('coin'); }
      else { const h = Math.round(S.maxHp * 0.2); S.hp = Math.min(S.maxHp, S.hp + h); Sound.play('heart'); floatText(P.x, P.y - 30, `+${h}`, '#ff9ab0'); }
    }
  }
  picks = picks.filter(p => !p.gone);
}
function collectPicks() {
  for (const p of picks) if (p.kind === 'coin') addGold(ri(3, 8) + DUN.floor * 2);
  picks = [];
}

// ---------- Bombs ----------
function lightBomb() {
  if (!inDungeon()) { Sound.play('error'); UI.toastOnce('Bombs are only safe to use in Moonfall Depths.'); return; }
  if (P.rollT > 0) return;
  const i = S.inv.findIndex((s, k) => s && s.id === 'bomb' && k < S.invSize);
  if (i < 0) { Sound.play('error'); UI.toastOnce('You have no bombs. Rooms sometimes drop them, and Grimble sells them.'); return; }
  removeAt(i, 1);
  bombs.push({ x: P.x, y: P.y - 1, t: 1.6, big: hasBoon('bombsack') });
  Sound.play('fuse');
}
function updateBombs(dt) {
  for (const b of bombs) {
    b.t -= dt;
    if (Math.random() < dt * 14) parts.push({ x: b.x + 4, y: b.y - 15, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20, g: 60, life: 0.3, t: 0, c: Math.random() < 0.5 ? '#ffd04a' : '#ff6a2a', s: 1 });
    if (b.t <= 0) explode(b);
  }
  bombs = bombs.filter(b => b.t > 0);
}
function explode(b) {
  const R = b.big ? 46 : 36;
  Sound.play('boom'); quake = Math.max(quake, 0.4); Input.rumble(0.9, 220);
  for (let k = 0; k < 26; k++) { const a = Math.random() * Math.PI * 2, s = 30 + Math.random() * 120; parts.push({ x: b.x, y: b.y - 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, g: 40, life: 0.35 + Math.random() * 0.35, t: 0, c: ['#ffd04a', '#ff8a2a', '#ffffff', '#5a5468'][k % 4], s: 2 + (k % 2) }); }
  const dmg = Math.round((30 + DUN.floor * 6) * (b.big ? 1.4 : 1));
  for (const e of enemies) if (!e.dead && dist(e.x, e.y - 6, b.x, b.y - 4) < R + (e.rad || 0)) damageEnemy(e, dmg, false, b.x, b.y, 230, { blunt: 0.5, fire: 0.5 }, 'dex');
  if (dist(P.x, P.y - 6, b.x, b.y - 4) < R && P.rollT <= 0) hurtPlayer(10 + DUN.floor, b);
  const t0x = Math.floor((b.x - R) / TS), t1x = Math.floor((b.x + R) / TS), t0y = Math.floor((b.y - R) / TS), t1y = Math.floor((b.y + R) / TS);
  for (let y = t0y; y <= t1y; y++) for (let x = t0x; x <= t1x; x++) {
    if (!inb(x, y) || dist(x * TS + 8, y * TS + 8, b.x, b.y - 4) > R + 6) continue;
    const o = oAt(x, y);
    if (o === OB.DCRACK) revealDoor(DUN.doorAt.get(idx(x, y)));
    else if (o && OBJ_INFO[o].hp && OBJ_INFO[o].tool === 'pick') breakObj(x, y);
  }
}

// ---------- Moon bolts (Starseed Wand) and wisps (Twin Wisps) ----------
function aimVec() {
  if (Input.mode === 'pad' && Math.hypot(Input.pad.rx, Input.pad.ry) > 0.4) { const m = Math.hypot(Input.pad.rx, Input.pad.ry); return [Input.pad.rx / m, Input.pad.ry / m]; }
  if (cursorAim()) {
    const rect = canvas.getBoundingClientRect(), wx = (Input.mouse.x - rect.left) / SCALE + cam.x, wy = (Input.mouse.y - rect.top) / SCALE + cam.y;
    const dx = wx - P.x, dy = wy - (P.y - 9), m = Math.hypot(dx, dy);
    if (m > 2) return [dx / m, dy / m];
  }
  return DIRV[P.dir];
}
function fireBolt() {
  const [ax, ay] = aimVec();
  bolts.push({ x: P.x + ax * 6, y: P.y - 9 + ay * 6, vx: ax * 230, vy: ay * 230, life: 0.85, dmg: Math.max(1, Math.round(ST.atk * 0.8)) });
  Sound.play('bolt');
}
function updateBolts(dt) {
  for (const b of bolts) {
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (Math.random() < dt * 30) parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, g: 0, life: 0.25, t: 0, c: '#c8a8ff', s: 1 });
    if (solidTile(Math.floor(b.x / TS), Math.floor((b.y + 6) / TS))) { b.life = 0; burst(b.x, b.y, '#c8a8ff', 4); continue; }
    for (const e of enemies) {
      if (e.dead || e.fade < 0.5 || dist(b.x, b.y, e.x, e.y - 6 * (e.scale || 1)) > 7 + (e.rad || 0)) continue;
      const crit = Math.random() < ST.crit;
      damageEnemy(e, Math.round(b.dmg * (crit ? ST.critMul : 1)), crit, b.x - b.vx, b.y - b.vy, 110, 'arcane', 'dex'); onDungeonHit(e);
      b.life = 0; break;
    }
  }
  bolts = bolts.filter(b => b.life > 0);
}
const wispPos = k => { const a = clock * 3 + k * Math.PI; return [P.x + Math.cos(a) * 20, P.y - 9 + Math.sin(a) * 14]; };
function updateWisps(dt) {
  if (!hasBoon('twinwisps')) return;
  for (let k = 0; k < 2; k++) {
    const [wx, wy] = wispPos(k);
    for (const e of enemies) {
      e.wispCD = (e.wispCD || 0) - dt / 2;
      if (e.dead || e.fade < 0.5 || e.wispCD > 0 || dist(wx, wy, e.x, e.y - 6 * (e.scale || 1)) > 8 + (e.rad || 0)) continue;
      e.wispCD = 0.35; damageEnemy(e, Math.max(1, Math.round(ST.atk * 0.4)), false, P.x, P.y, 60, 'arcane'); onDungeonHit(e);
    }
    for (const s of shots) if (dist(wx, wy, s.x, s.y) < 7) { s.life = 0; burst(s.x, s.y, '#c8a8ff', 4); }
  }
}

// ---------- Traps and dangerous ground ----------
// Spikes pop up on a cycle (with a warning flicker first); bog slows and poisons; lava burns;
// pits drop you back to where you last stood (roll over them); dart shooters fire across rooms.
const spikeState = i => { const ph = (clock + (i % 3) * 0.15) % 2.6; return ph < 1.6 ? 0 : ph < 2 ? 1 : 2; };
function trapHurt(dmg, cause) {
  if (Settings.god || hasBoon('trapsense')) return;
  dmg = Math.max(1, Math.round(dmg * (1 - ST.def / (ST.def + 60)) * (hasBoon('stoneskin') ? 0.8 : 1)));
  S.hp -= dmg; Sound.play('hurt'); Input.rumble(0.5, 90);
  floatText(P.x, P.y - 30, `-${dmg}`, '#ff6a6a');
  RUN.cause = cause;
  if (S.hp <= 0) faint();
}
function updateHazards(dt) {
  const n = DUN.floor, i = idx(Math.floor(P.x / TS), Math.floor((P.y - 2) / TS)), o = World.obj[i], safe = hasBoon('trapsense') || Settings.god;
  P.terrainMul = 1;
  if (!(o && OBJ_INFO[o] && OBJ_INFO[o].flat) && P.rollT <= 0) P.safe = [P.x, P.y];
  if (!safe && o) {
    if (o === OB.SPIKES && spikeState(i) === 2 && P.rollT <= 0 && P.hurtT <= 0) { trapHurt(Math.round(8 * dmgMul(n)), 'spikes'); P.hurtT = 0.8; burst(P.x, P.y - 4, '#c8ccd6', 6); }
    else if (o === OB.BOG) { P.terrainMul = 0.55; DUN.bogT = (DUN.bogT || 0) - dt; if (DUN.bogT <= 0) { DUN.bogT = 1; trapHurt(Math.round(2 * dmgMul(n)), 'a poison bog'); } }
    else if (o === OB.LAVA) { P.terrainMul = 0.8; DUN.lavaT = (DUN.lavaT || 0) - dt; if (DUN.lavaT <= 0) { DUN.lavaT = 0.4; trapHurt(Math.round(6 * dmgMul(n)), 'lava'); burst(P.x, P.y - 2, '#ff8a2a', 4); } }
    else if (o === OB.PIT && P.rollT <= 0) {
      burst(P.x, P.y - 2, '#1a1424', 10); Sound.play('descend');
      if (P.safe) { P.x = P.safe[0]; P.y = P.safe[1]; } P.kx = P.ky = 0;
      trapHurt(Math.round(10 * dmgMul(n)), 'a fall into a pit'); P.hurtT = 1;
    }
  }
  if (!inDungeon()) return;
  // Darts: each shooter in this room fires along its row or column
  for (const d of DUN.darts) {
    if (d.room !== DUN.cur) continue;
    d.t -= dt;
    if (d.t > 0) continue;
    d.t = Math.max(1.4, 2.6 - n * 0.01);
    const sx = (d.x + d.dx) * TS + 8, sy = (d.y + d.dy) * TS + 8 - (d.dy < 0 ? 6 : 0);
    shots.push({ x: sx, y: sy, vx: d.dx * 165, vy: d.dy * 165, dmg: Math.round(6 * dmgMul(n)), life: 2.2, rot: Math.atan2(d.dy, d.dx), c: '#c8ccd6', dart: true, by: 'a dart trap' });
    Sound.play('bone');
  }
  // Monsters: spikes hurt them too; fire and frost wear off
  for (const e of enemies) {
    if (e.dead) continue;
    if (e.slow > 0) e.slow -= dt;
    if (e.burn > 0) {
      e.burn -= dt; e.burnT = (e.burnT || 0) - dt;
      if (Math.random() < dt * 10) parts.push({ x: e.x + (Math.random() - 0.5) * 8, y: e.y - 8 - Math.random() * 6, vx: 0, vy: -20, g: 0, life: 0.3, t: 0, c: Math.random() < 0.5 ? '#ff8a2a' : '#ffd04a', s: 1 });
      if (e.burnT <= 0) { e.burnT = 0.5; const d = Math.max(1, Math.round(ST.atk * 0.15)); e.hp -= d; floatText(e.x, e.y - 18, `${d}`, '#ff8a2a'); if (e.hp <= 0) killEnemy(e); }
    }
    if (!e.fly && !e.boss) {
      const j = idx(Math.floor(e.x / TS), Math.floor((e.y - 2) / TS));
      e.spikeT = (e.spikeT || 0) - dt;
      if (World.obj[j] === OB.SPIKES && spikeState(j) === 2 && e.spikeT <= 0) { e.spikeT = 0.8; damageEnemy(e, Math.round(8 * dmgMul(n) * 1.5), false, e.x, e.y + 4, 0, 'pierce'); }
    }
    // Swiftstrike: rolling through monsters hurts them
    if (P.rollT > 0 && hasBoon('swiftstrike') && e.rollHit !== P.rollId && !e.dead && dist(e.x, e.y - 6, P.x, P.y - 8) < 14 + (e.rad || 0)) { e.rollHit = P.rollId; damageEnemy(e, ST.atk, false, P.x, P.y, 160, weaponTypes(weaponId()), 'dex'); }
  }
}
// Hits from your weapon, bolts and wisps can burn (Ember Heart) and slow (Frost Rune)
function onDungeonHit(e) {
  if (hasBoon('emberheart')) e.burn = 3;
  if (hasBoon('frostbite')) e.slow = 2;
}
function drawHazard(g, o, X, Y, i) {
  if (o === OB.SPIKES) g.drawImage(SPR.spikes[spikeState(i)], X, Y);
  else if (o === OB.BOG) g.drawImage(SPR.bog[Math.floor(clock * 2 + i) % 2], X, Y);
  else if (o === OB.LAVA) g.drawImage(SPR.lava[Math.floor(clock * 4 + i) % 3], X, Y);
  else if (o === OB.PIT) g.drawImage(SPR.pit, X, Y);
}

// ---------- Per frame ----------
function updateDungeon(dt) {
  if (DUN.transT > 0) DUN.transT -= dt;
  if (quake > 0) quake -= dt;
  if (DUN.pending.length) { enemies.push(...DUN.pending); DUN.pending = []; }
  const ri = roomAtTile(Math.floor(P.x / TS), Math.floor((P.y - 3) / TS));
  if (ri >= 0 && ri !== DUN.cur) enterRoom(ri);
  const r = curRoom();
  if (!r) return;
  if (!r.cleared && !DUN.active) {
    const lx = P.x - r.x0 * TS, ly = P.y - r.y0 * TS;
    if (lx > TS + 5 && lx < (RW - 1) * TS - 5 && ly > TS + 6 && ly < (RH - 1) * TS - 2) activateRoom(r);
  }
  updateHazards(dt);
  if (!inDungeon()) return; // you fell
  updateStrikes(dt); updateBombs(dt); updateBolts(dt); updatePicks(dt); updateWisps(dt);
  if (!inDungeon()) return;
  if (DUN.active && !DUN.pending.length && !enemies.some(e => !e.dead)) clearRoom(r);
}

// ---------- Entering and leaving ----------
const inDungeon = () => DUN.floor > 0;
function collectDrops() {
  for (const d of drops) { const left = addItem(d.id, d.n); if (d.id === 'wood') S.stats.wood += d.n - left; if (d.id === 'shard') S.stats.shards += d.n - left; }
  drops = [];
}
function enterDungeon(n) {
  n = clamp(n, 1, MAX_FLOOR);
  const fresh = !inDungeon(), first = !(S.dungeonMax > 0);
  collectDrops(); collectPicks();
  if (fresh) {
    RUN.boons = []; RUN.usedSecond = false; RUN.cause = '';
    RUN.stats = { start: performance.now(), startFloor: n, deepest: n, rooms: 0, kills: 0, bosses: 0, gold: 0, items: 0, perks: 0, uniques: 0, level0: playerLevel() };
  }
  const L = genDungeon(n);
  Object.assign(DUN, { floor: n, tier: bandOf(n), map: L.M, rooms: L.rooms, grid: L.grid, doors: L.doors, doorAt: L.doorAt, peds: L.peds, pedRoom: L.pedRoom, mimics: L.mimics, darts: L.darts, strikes: [], pools: [], cur: -1, prev: -1, transT: 0, active: false, boss: null, pending: [], mapDirty: true });
  World = L.M; W = L.M.W; H = L.M.H; lids.clear();
  const s = L.rooms[0];
  P.x = (s.x0 + 8) * TS + 8; P.y = (s.y0 + 6) * TS + 12; P.dir = 0; P.kx = P.ky = 0; P.rollT = 0; P.safe = [P.x, P.y];
  enemies = []; shots = []; bolts = []; bombs = []; picks = []; parts = []; floats = []; critters = [];
  S.dungeonMax = Math.max(S.dungeonMax || 0, n);
  RUN.stats.deepest = Math.max(RUN.stats.deepest, n);
  if (!S.bombIntro) { S.bombIntro = true; addItem('bomb', 3); }
  recalcStats();
  enterRoom(0);
  snapCamera();
  Sound.play('descend');
  const fade = document.getElementById('fade');
  fade.classList.add('on'); setTimeout(() => fade.classList.remove('on'), 250);
  const band = DEPTH_BANDS[DUN.tier].name;
  UI.banner(`Floor ${n}`, UBOSSES[n] ? `${band} · A great guardian waits here` : n % 5 === 0 ? `${band} · Grimble's shop is on this floor` : band);
  if (first) setTimeout(() => UI.toast('Doors lock until a room is clear. Beat the boss to find the stairs down. Press B to drop a bomb.'), 1200);
  if (floorPower(n) > powerLevel() + 15) setTimeout(() => UI.toast('A chill runs down your spine. The monsters here are far stronger than you.'), 2400);
}
function exitDungeon(quiet) {
  if (!inDungeon()) return;
  collectDrops(); collectPicks();
  const had = RUN.boons.length;
  Object.assign(DUN, { floor: 0, map: null, rooms: [], grid: null, doors: [], doorAt: new Map(), peds: new Map(), pedRoom: new Map(), mimics: new Set(), darts: [], strikes: [], pools: [], cur: -1, prev: -1, active: false, boss: null, pending: [] });
  RUN.boons = [];
  World = OVERWORLD; W = OW; H = OH; lids.clear();
  P.x = (CAVE.x + 1) * TS + 8; P.y = (CAVE.y + 2) * TS + 12; P.dir = 0; P.kx = P.ky = 0; P.terrainMul = 1;
  enemies = []; shots = []; bolts = []; bombs = []; parts = [];
  recalcStats();
  stampCoop(); syncTame();
  snapCamera();
  if (!quiet) { Sound.play('descend'); UI.toast(had ? 'You climb back out into the fresh air. Your perks fade away.' : 'You climb back out into the fresh air.'); }
}
// Everything about this trip down, for the run summary
function runSummary() {
  const st = RUN.stats || { start: performance.now(), startFloor: DUN.floor, deepest: DUN.floor, rooms: 0, kills: 0, bosses: 0, gold: 0, items: 0, perks: 0, uniques: 0, level0: playerLevel() };
  return { ...st, floor: DUN.floor, secs: Math.round((performance.now() - st.start) / 1000), boons: [...RUN.boons], cause: RUN.cause || 'a monster', levels: playerLevel() - st.level0, power: powerLevel() };
}
function dungeonPrompt() {
  const deepest = S.dungeonMax || 0, opts = [{ label: 'Floor 1', run: () => enterDungeon(1) }];
  for (let f = 5; f <= Math.min(deepest, MAX_FLOOR); f += 5) opts.push({ label: `Floor ${f}`, run: () => enterDungeon(f) });
  if (opts.length === 1) { enterDungeon(1); return; }
  opts.push({ label: 'Not now', cancel: true });
  UI.confirm('Moonfall Depths. Which floor do you want to start on?', opts, opts.length > 6 ? 'floors' : '');
}

// Treasure chests: gold, materials, gems, sometimes gear. Better the deeper you go.
// Some are mimics, which bite back and drop extra loot.
function openLootChest(tx, ty) {
  const i = idx(tx, ty);
  if (DUN.mimics.has(i)) {
    DUN.mimics.delete(i); World.obj[i] = 0;
    const m = spawnDungeonMob('mimic', tx, ty, DUN.floor); m.fade = 1; m.hop = 0; enemies.push(m);
    DUN.active = true; setBars(curRoom(), true);
    Sound.play('roar'); quake = Math.max(quake, 0.3); burst(tx * TS + 8, ty * TS + 4, '#c0303a', 14);
    UI.toast('It was a mimic!');
    return;
  }
  World.obj[i] = OB.LOOTOPEN;
  lids.set(i, { f: 0, target: 2, closeAt: 0 });
  chestLoot(tx * TS + 8, ty * TS + 8, false);
  Sound.play('chest');
}
function chestLoot(x, y, big) {
  const n = DUN.floor;
  addGold(Math.round((ri(15, 30) + n * 8) * (big ? 2 : 1)), x, y - 14);
  const common = ['gel', 'bone', 'batwing', 'gobtooth', 'ore', 'stone'];
  for (let k = 0; k < 2; k++) dropItem(common[Math.floor(Math.random() * common.length)], ri(1, 3), x, y);
  if (bandMat()) dropItem(bandMat(), ri(1, 3) + (big ? 2 : 0), x, y);
  if (Math.random() < 0.5) dropItem('shard', 1, x, y);
  if (Math.random() < 0.3) dropItem(Math.random() < 0.5 ? 'bomb' : 'dkey', 1, x, y);
  if (n >= 5 && Math.random() < 0.25) dropItem('ruby', 1, x, y);
  if (n >= 10 && Math.random() < 0.2) dropItem('sapphire', 1, x, y);
  if (n >= 10 && Math.random() < 0.5) dropItem('darkiron', ri(1, 3), x, y);
  if (n >= 15 && Math.random() < 0.06 + n * 0.002) dropItem('relic', 1, x, y);
  if (big || Math.random() < 0.2 + n * 0.004) dropItem(randomGear(n), 1, x, y);
  if (Math.random() < (big ? 0.12 : 0.03) * (1 + PROG.luck.loot * luckK())) dropUnique(n, x, y);
  if (!big && luckRoll('chestRoll')) { dropItem(common[Math.floor(Math.random() * common.length)], ri(1, 3), x, y); if (Math.random() < 0.5) dropItem(randomGear(n), 1, x, y); } // Luck: a bonus roll
  addLuck(PROG.luck.bump.chest);
  burst(x, y - 4, '#ffe58a', 16);
}

// ---------- Dungeon monster behaviour ----------
// Bats flutter in close, hover a moment (the wind-up), then dive at you and flutter off again
function updateBat(e, d, dt) {
  e.t += dt; e.cd = Math.max(0, (e.cd || 0) - dt);
  if (e.strike > 0) {
    const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt;
    if (enemyFree(e, nx, e.y)) e.x = nx; else e.strike = 0;
    if (enemyFree(e, e.x, ny)) e.y = ny; else e.strike = 0;
    return;
  }
  if (d < 9 * TS) {
    if (d < 3.2 * TS && e.cd <= 0) { windUp(e, 'dive'); return; }
    const away = e.cd > 0.5 && d < 2.4 * TS ? -1 : 1;
    const a = Math.atan2(P.y - 8 - e.y, P.x - e.x) + Math.sin(e.t * 5) * 0.9;
    const nx = e.x + Math.cos(a) * 58 * away * dt, ny = e.y + Math.sin(a) * 58 * away * dt;
    if (enemyFree(e, nx, e.y)) e.x = nx; if (enemyFree(e, e.x, ny)) e.y = ny;
    e.face = Math.cos(a) > 0 ? 1 : -1;
  }
}
function updateSkeleton(e, d, dt) {
  if (d > 10 * TS) return;
  const a = Math.atan2(P.y - e.y, P.x - e.x);
  let sp = 0;
  if (d < 3.5 * TS) sp = -32; else if (d > 6 * TS) sp = 34;
  const nx = e.x + Math.cos(a) * sp * dt, ny = e.y + Math.sin(a) * sp * dt;
  if (enemyFree(e, nx, e.y)) e.x = nx; if (enemyFree(e, e.x, ny)) e.y = ny;
  e.face = Math.cos(a) > 0 ? 1 : -1; e.run = sp !== 0;
  e.shootT -= dt; // (the last moments before a shot, it raises its arm: see drawEnemy)
  if (e.shootT <= 0) {
    e.shootT = Math.max(1, 2.2 - e.tier * 0.25) + Math.random() * 0.6;
    const sp2 = Math.min(190, 110 + e.tier * 10), bone = k => shots.push({ x: e.x, y: e.y - 10, vx: Math.cos(a + k) * sp2, vy: Math.sin(a + k) * sp2, dmg: e.dmg, life: 3, rot: 0, c: DPAL[e.tier].bone, by: e.name });
    if (e.powerShot) { for (let k = -2; k <= 2; k++) bone(k * 0.2); e.shootT += COMBAT.rest; } // BONE VOLLEY
    else bone(0);
    Sound.play('bone');
    e.powerShot = rollPower(e); // is the next one a volley? (it takes longer to aim, with a "!")
    if (e.powerShot) e.shootT = Math.max(e.shootT, COMBAT.powerWind + 0.4);
  }
}
function updateShots(dt) {
  for (const s of shots) {
    s.life -= dt; if (!s.dart) s.rot += dt * 14;
    if (s.home && !s.friendly) { // homing orbs turn toward you
      const want = Math.atan2(P.y - 8 - s.y, P.x - s.x), cur = Math.atan2(s.vy, s.vx), sp = Math.hypot(s.vx, s.vy);
      let da = want - cur; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      const na = cur + clamp(da, -1.8 * dt, 1.8 * dt); s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp;
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (solidTile(Math.floor(s.x / TS), Math.floor((s.y + 6) / TS))) { s.life = 0; burst(s.x, s.y, s.c, 3); continue; }
    if (s.friendly) { // bounced back by Rampart
      for (const e of enemies) if (!e.dead && dist(s.x, s.y, e.x, e.y - 6 * (e.scale || 1)) < 8 + (e.rad || 0)) { damageEnemy(e, s.dmg * 2, false, s.x - s.vx, s.y - s.vy, 120, 'arcane'); s.life = 0; break; }
      continue;
    }
    if (dist(s.x, s.y, P.x, P.y - 8) < 9 && P.rollT > 0) dodged(s, inDungeon() ? DUN.floor : 5); // rolled through it
    if (dist(s.x, s.y, P.x, P.y - 8) < 9 && P.rollT <= 0 && P.hurtT <= 0) {
      if (P.blocking && inDungeon() && hasBoon('rampart')) { s.vx *= -1.3; s.vy *= -1.3; s.friendly = true; s.home = false; s.life = 2; s.c = '#ffe58a'; Sound.play('block'); continue; }
      hurtPlayer(s.dmg, s); s.life = 0;
    }
  }
  shots = shots.filter(s => s.life > 0);
}
function drawShot(g, s) {
  if (s.dart) {
    g.save(); g.translate(Math.round(s.x), Math.round(s.y)); g.rotate(s.rot);
    g.fillStyle = '#5a4a3a'; g.fillRect(-5, 0, 7, 1); g.fillStyle = '#c8ccd6'; g.fillRect(2, -1, 3, 3); g.fillStyle = '#e0406a'; g.fillRect(-6, -1, 2, 3);
    g.restore(); return;
  }
  if (s.blob) { // gel, rubble and dark blobs
    const x = Math.round(s.x), y = Math.round(s.y);
    g.fillStyle = '#1a1020'; g.fillRect(x - 3, y - 2, 6, 4); g.fillRect(x - 2, y - 3, 4, 6);
    g.fillStyle = s.c; g.fillRect(x - 2, y - 2, 4, 4); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x - 1, y - 2, 1, 1);
    return;
  }
  g.save(); g.translate(Math.round(s.x), Math.round(s.y)); g.rotate(s.rot);
  g.fillStyle = s.c; g.fillRect(-4, -1, 8, 2); g.fillRect(-5, -2, 2, 4); g.fillRect(3, -2, 2, 4);
  g.restore();
}

// ---------- Drawing ----------
const DOOR_COL = { normal: ['#6a5e7c', '#a89cc0'], boss: ['#8a2028', '#e0505a'], treasure: ['#a87a2a', '#ffd870'], shop: ['#2f7f35', '#7ad86a'], secret: ['#4a3a5a', '#8a7aa0'] };
function drawDoorFrame(g, X, Y, d) {
  const [c, l] = DOOR_COL[d.kind] || DOOR_COL.normal;
  g.fillStyle = 'rgba(0,0,0,.35)';
  if (d.v) { g.fillRect(X, Y + 3, 16, 10); R(g, c, X, Y, 16, 3); R(g, c, X, Y + 13, 16, 3); R(g, l, X, Y, 16, 1); R(g, l, X, Y + 13, 16, 1); }
  else { g.fillRect(X + 3, Y, 10, 16); R(g, c, X, Y, 3, 16); R(g, c, X + 13, Y, 3, 16); R(g, l, X, Y, 1, 16); R(g, l, X + 13, Y, 1, 16); }
  if (d.kind === 'boss') { R(g, '#ffffff', X + 1, Y + 1); R(g, '#ffffff', X + 14, Y + 1); R(g, '#ffffff', X + 1, Y + 14); R(g, '#ffffff', X + 14, Y + 14); }
}
// Bombs and pickups join the y-sorted list; bolts and wisps are drawn on top.
function dungeonDrawables(list) {
  for (const b of bombs) list.push({ y: b.y, k: 9, fn: g => { const f = b.t < 0.6 ? Math.floor(clock * 16) % 2 : Math.floor(clock * 5) % 2; g.drawImage(SPR.shadow, Math.round(b.x) - 6, Math.round(b.y) - 2); g.drawImage(SPR.bombF[f], Math.round(b.x) - 8, Math.round(b.y) - 15 - (b.t > 1.45 ? Math.round((b.t - 1.45) * 40) : 0)); } });
  for (const p of picks) {
    if (!dunVis(Math.floor(p.x / TS), Math.floor(p.y / TS))) continue;
    list.push({ y: p.y, k: 9, fn: g => {
      const x = Math.round(p.x), y = Math.round(p.y + p.z);
      g.drawImage(SPR.shadow, x - 6, Math.round(p.y) - 2);
      if (p.kind === 'coin') g.drawImage(SPR.coin[Math.floor(clock * 8 + p.x) % 4], x - 8, y - 14);
      else g.drawImage(SPR.heartPick, x - 8, y - 14 + Math.round(Math.sin(clock * 4 + p.x) * 1.5));
    } });
  }
}
function drawDungeonTop(g) {
  for (const s of DUN.strikes) { // warning marks for falling attacks
    const k = clamp(1 - s.t / 0.9, 0, 1);
    g.globalAlpha = 0.35 + 0.35 * Math.sin(clock * 20);
    g.strokeStyle = s.c; g.lineWidth = 1; g.beginPath(); g.ellipse(Math.round(s.x), Math.round(s.y), s.r, s.r * 0.6, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = s.c; g.globalAlpha = 0.25; g.beginPath(); g.ellipse(Math.round(s.x), Math.round(s.y), s.r * k, s.r * 0.6 * k, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
  }
  for (const b of bolts) { g.fillStyle = '#c8a8ff'; g.fillRect(Math.round(b.x) - 2, Math.round(b.y) - 2, 5, 5); g.fillStyle = '#ffffff'; g.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 1, 3, 3); }
  if (hasBoon('twinwisps')) for (let k = 0; k < 2; k++) {
    const [x, y] = wispPos(k);
    g.fillStyle = k ? '#c8a8ff' : '#8ab8ff'; g.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6);
    g.fillStyle = '#ffffff'; g.fillRect(Math.round(x) - 1, Math.round(y) - 2, 2, 2);
  }
}
function dungeonLights(lights) {
  for (const b of bolts) lights.push([b.x, b.y, 22, '#c8a8ff']);
  for (const s of shots) if (s.home) lights.push([s.x, s.y, 18, s.c]);
  for (const b of bombs) if (Math.floor(clock * 10) % 2) lights.push([b.x, b.y - 12, 16, '#ff8a2a']);
  if (hasBoon('twinwisps')) for (let k = 0; k < 2; k++) { const [x, y] = wispPos(k); lights.push([x, y, 26, '#a8b8ff']); }
  for (const [i] of DUN.peds) { const x = (i % W) * TS + 8, y = Math.floor(i / W) * TS; if (dunVis(i % W, Math.floor(i / W))) lights.push([x, y - 8, 44, '#c8a8ff']); }
}

// ---------- Room map (the HUD minimap and the full map screen) ----------
function drawDungeonMap(c, cw, ch, full) {
  const rooms = DUN.rooms.filter(r => r.known);
  if (!rooms.length) { c.width = c.height = 1; return null; }
  let x0 = Math.min(...rooms.map(r => r.gx)), x1 = Math.max(...rooms.map(r => r.gx)), y0 = Math.min(...rooms.map(r => r.gy)), y1 = Math.max(...rooms.map(r => r.gy));
  if (full) { x0 = 0; y0 = 0; x1 = GW - 1; y1 = GH - 1; }
  const gap = Math.max(1, Math.round(cw / 7)), pad = gap * 2;
  c.width = (x1 - x0 + 1) * (cw + gap) - gap + pad * 2; c.height = (y1 - y0 + 1) * (ch + gap) - gap + pad * 2;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  const pos = r => [pad + (r.gx - x0) * (cw + gap), pad + (r.gy - y0) * (ch + gap)];
  for (const r of rooms) {
    const [x, y] = pos(r), cur = r.i === DUN.cur;
    g.fillStyle = cur ? '#ffffff' : r.visited ? '#9a92b6' : '#4a4262';
    g.fillRect(x, y, cw, ch);
    if (!cur) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + ch - Math.max(1, ch >> 3), cw, Math.max(1, ch >> 3)); }
    const icon = { boss: '#e0303a', treasure: '#ffd04a', shop: '#5fbf4a', secret: '#b48cff' }[r.type];
    if (icon) {
      const s = Math.max(2, Math.round(Math.min(cw, ch) * 0.45)), ix = x + (cw - s) / 2, iy = y + (ch - s) / 2;
      g.fillStyle = '#1a1020'; g.fillRect(Math.round(ix) - 1, Math.round(iy) - 1, s + 2, s + 2);
      g.fillStyle = r.type === 'boss' && r.cleared ? '#8a7a8a' : icon; g.fillRect(Math.round(ix), Math.round(iy), s, s);
    }
    if (r.type === 'start' && full) { g.fillStyle = '#6fe3c8'; g.fillRect(x + cw / 2 - 1, y + ch / 2 - 1, 3, 3); }
  }
  return { x0, y0, cw, ch, gap, pad };
}
function updateDungeonHUD() {
  const on = inDungeon();
  document.body.classList.toggle('in-dungeon', on);
  const el = UI.hud.dhud;
  if (!el) return;
  el.classList.toggle('hidden', !on);
  const bb = UI.hud.bossbar, boss = on && DUN.boss && !DUN.boss.dead ? DUN.boss : null;
  bb.classList.toggle('hidden', !boss);
  if (boss) { UI.setText('bossname', boss.name); UI.hud['boss-hp'].style.width = Math.max(0, Math.round(boss.hp / boss.max * 100)) + '%'; }
  if (!on) return;
  if (DUN.mapDirty) { DUN.mapDirty = false; drawDungeonMap(UI.hud.dmap, 12, 8, false); UI.hud.dmap.style.width = UI.hud.dmap.width * 1.5 + 'px'; }
  let keys = 0, bombsN = 0;
  for (let i = 0; i < S.invSize; i++) { const s = S.inv[i]; if (!s) continue; if (s.id === 'dkey') keys += s.n; else if (s.id === 'bomb') bombsN += s.n; }
  const html = `<span><img class="px" src="${ICON_URL.dkey}" alt="Keys">${keys}</span><span><img class="px" src="${ICON_URL.bomb}" alt="Bombs">${bombsN}</span>`
    + (RUN.boons.length ? `<span class="boons">${RUN.boons.map(b => `<img class="px" src="${ICON_URL['boon_' + b]}" alt="${esc(BOONS[b].name)}" title="${esc(BOONS[b].name)}: ${esc(BOONS[b].desc)}">`).join('')}</span>` : '');
  if (UI._hud.dcount !== html) { UI._hud.dcount = html; UI.hud.dcount.innerHTML = html; }
}
