'use strict';
// ---------- The Aether Vale ----------
// A second world through the portal on your farm: the same valley as Fernhollow, cell for cell,
// but every cell twice the size (VK), and full of wonder. The same zones are open as in the valley:
//   5 the Faewild Glade (your farm, in Fernhollow), with the portal home and the caved-in mine
//   7 Highhollow (Fernhollow's plan at double size; its houses are Fernhollow's size), with the
//     market square in the park, the harbor at the dock, guards, and townsfolk in every house
//   8 the Moonlit Meadow (the festival grounds), wild, with wisps after dark and the lost lute
// The rest wait for their zones, as in the valley: the Highlands, Moonwell Wood, Sylvaran and
// Sunfield Farms (their builders are still here: buildNorth, buildSylvaran, buildFields).
//   - A walled town of humans, elves, dwarves, halflings, half-orcs and tieflings, with guards on
//     patrol, a market square, a harbor where deck hands load and unload ships, and farmers
//     tending wide fields.
//   - Sylvaran, an elf town high in the branches of the giant trees of the eastern forest, where
//     will-o'-wisps drift between the trunks.
//   - The Highlands above the northern cliffs: climb up (with gear from Brokk the dwarf) for
//     danger and treasure.
//   - Tamsin, who lives by the water, can teach you to swim.
//   - The way into Moonfall Depths has collapsed here.
const VK = 2;
const VALE_ID = { farm: 'glade', town: 'town', festival: 'meadow' }; // the valley's cells and their twins
const VALE_CELLS = [null,
  { id: 'glade', zone: 5, name: 'The Faewild Glade', x: 2, y: 2, w: CELLS[1].w * VK, h: CELLS[1].h * VK },
  { id: 'town', zone: 7, name: 'Highhollow', x: 6 + CELLS[1].w * VK, y: 2, w: CELLS[2].w * VK, h: CELLS[2].h * VK },
  { id: 'meadow', zone: 8, name: 'The Moonlit Meadow', x: 10 + (CELLS[1].w + CELLS[2].w) * VK, y: 2, w: CELLS[3].w * VK, h: CELLS[3].h * VK },
];
const AW = VALE_CELLS[3].x + VALE_CELLS[3].w + 2, AH = Math.max(...VALE_CELLS.slice(1).map(c => c.h)) + 4;
const VALE_EXITS = EXITS.map(e => ({ from: VALE_ID[e.from], to: VALE_ID[e.to], rect: [e.rect[0] * VK, e.rect[1] * VK, e.rect[2] * VK + VK - 1, e.rect[3] * VK + VK - 1], arrive: [e.arrive[0] * VK, e.arrive[1] * VK], dir: e.dir }));
const valeAt = (id, x, y) => { const c = VALE_CELLS.find(v => v && v.id === id); return { x: c.x + x, y: c.y + y }; };
const newMap = (w, h, realm) => ({
  W: w, H: h, realm, ground: new Uint8Array(w * h), obj: new Uint8Array(w * h), wet: new Uint8Array(w * h),
  bmap: new Int16Array(w * h).fill(-1), farm: new Uint8Array(w * h), cliffD: new Uint8Array(w * h),
  crops: new Map(), hp: new Map(), buildings: [], signs: new Map(),
});
let AETHER = null, CANOPY = null;
let folk = [], motes = [], moteT = 0;
const RV = {}; // where things ended up in the Aether Vale (filled in by genAether)
const inRealm = () => !!(World && World.realm);
const folkMapNow = () => (World && (World.realm || World.fmap)) || null; // whose townsfolk are here

// ---------- Art ----------
function buildRealmStatic() {
  // The portal: a rune-stone arch around a swirling gate (4 frames)
  SPR.portalF = [0, 1, 2, 3].map(f => outlined(mk(32, 48, g => {
    R(g, '#5a5468', 2, 8, 6, 40); R(g, '#5a5468', 24, 8, 6, 40); R(g, '#6a6478', 2, 4, 28, 6); R(g, '#7a7488', 4, 2, 24, 3);
    R(g, '#8a8498', 3, 8, 2, 40); R(g, '#8a8498', 25, 8, 2, 40);
    for (let y = 12; y < 46; y += 7) { R(g, '#6fe3c8', 4, y + (f % 2), 2, 2); R(g, '#c8a8ff', 26, y + ((f + 1) % 2), 2, 2); }
    R(g, '#2a1a4a', 8, 10, 16, 38);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + f * 0.8, rr = 3 + k * 1.1;
      for (let s = 0; s < 6; s++) { const ang = a + s * 0.35; R(g, ['#6a4aa8', '#9a7ad0', '#6fe3c8', '#c8a8ff'][(k + s) % 4], Math.round(16 + Math.cos(ang) * rr * 0.9), Math.round(29 + Math.sin(ang) * rr * 1.4), 2, 2); }
    }
    R(g, '#ffffff', 15, 28, 2, 2); R(g, '#e7b85a', 14, 4, 4, 3); R(g, '#ffe58a', 15, 5, 2, 1);
  })));
  // Giant trees of the eastern forest, and the elves' home trees with houses in the branches
  const canopy = (g, cx, cy, rad, seed) => {
    const cols = ['#1f6a5a', '#2a8a6a', '#3aa87a', '#6fe3c8'];
    for (let k = 0; k < 14; k++) { const a = hash2(k, seed, 1) * Math.PI * 2, d = hash2(seed, k, 2) * rad * 0.6; disc(g, Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d * 0.7), Math.round(rad * (0.45 + hash2(k, k, seed) * 0.25)), cols[k % 2]); }
    for (let k = 0; k < 10; k++) { const a = hash2(k, seed, 3) * Math.PI * 2, d = hash2(seed, k, 4) * rad * 0.55; disc(g, Math.round(cx + Math.cos(a) * d), Math.round(cy - 4 + Math.sin(a) * d * 0.6), Math.round(rad * 0.25), cols[2]); }
    for (let k = 0; k < 16; k++) R(g, k % 3 ? '#c8f0ff' : '#ffe58a', Math.round(cx + (hash2(k, seed, 5) - 0.5) * rad * 1.6), Math.round(cy + (hash2(seed, k, 6) - 0.5) * rad), 1, 1);
  };
  const trunk = (g, x, w, top, bot) => {
    R(g, '#5a3a2a', x, top, w, bot - top); R(g, '#7a5038', x + 2, top, 3, bot - top); R(g, '#3a2418', x + w - 3, top, 3, bot - top);
    for (let y = top + 6; y < bot; y += 9) R(g, '#4a2e20', x + 4 + (y % 5), y, 3, 1);
    R(g, '#5a3a2a', x - 6, bot - 6, 6, 6); R(g, '#5a3a2a', x + w, bot - 6, 6, 6); R(g, '#5a3a2a', x - 10, bot - 3, 6, 3); R(g, '#5a3a2a', x + w + 4, bot - 3, 6, 3);
  };
  SPR.giant = outlined(mk(80, 132, g => { trunk(g, 31, 18, 50, 132); line(g, '#5a3a2a', 36, 70, 18, 52); line(g, '#5a3a2a', 44, 64, 64, 46); canopy(g, 40, 40, 38, 7); }));
  SPR.hometree = outlined(mk(112, 180, g => {
    trunk(g, 46, 22, 70, 180);
    for (let y = 92; y < 176; y += 6) { R(g, '#8a6a3a', 66, y, 6, 1); } R(g, '#8a6a3a', 66, 92, 1, 84); R(g, '#8a6a3a', 71, 92, 1, 84); // rope ladder
    canopy(g, 56, 48, 52, 11);
    R(g, '#8a5a34', 8, 76, 96, 5); R(g, '#c08a50', 8, 76, 96, 1); for (let x = 10; x < 104; x += 6) R(g, '#6b4429', x, 81, 1, 4);
    const hut = (x, y, roof) => { R(g, '#c8b08a', x, y, 18, 14); R(g, '#8a6a4a', x, y + 13, 18, 1); R(g, '#ffd870', x + 4, y + 5, 4, 4); R(g, '#3e2418', x + 11, y + 6, 5, 8); for (let k = 0; k < 9; k++) R(g, roof, x - 2 + k, y - k + 1, 22 - k * 2, 1); };
    hut(14, 62, '#3aa87a'); hut(78, 60, '#6a4aa8'); hut(46, 30, '#2a8a6a');
    for (const [x, y] of [[10, 70], [100, 70], [40, 42]]) { R(g, '#3e2418', x, y, 1, 5); R(g, '#ffd870', x - 1, y + 5, 3, 3); }
  }));
  SPR.bigshroom = outlined(mk(32, 40, g => { R(g, '#e8dcc0', 13, 18, 7, 22); R(g, '#c8bc9a', 18, 18, 2, 22); disc(g, 16, 14, 14, '#6a4aa8'); disc(g, 16, 12, 12, '#9a6aff'); for (const [x, y] of [[9, 10], [20, 7], [24, 15], [13, 16]]) disc(g, x, y, 2, '#c8f0ff'); R(g, '#3a2a5a', 3, 18, 26, 2); }));
  SPR.moonbloom = outlined(mk(16, 16, g => { R(g, '#3f8f45', 7, 8, 2, 8); R(g, '#3f8f45', 4, 12, 3, 1); for (const [x, y] of [[8, 3], [4, 6], [12, 6], [6, 9], [10, 9]]) disc(g, x, y, 2, '#c8f0ff'); disc(g, 8, 6, 2, '#ffffff'); R(g, '#6fe3c8', 8, 6); }));
  // Climbing: a rope ladder pinned up the cliff face, and its anchor at the top
  SPR.climb = outlined(mk(16, 16 * CLIFF_FACE + 4, g => {
    const h = 16 * CLIFF_FACE + 4;
    R(g, '#a8843e', 3, 0, 2, h); R(g, '#a8843e', 11, 0, 2, h);
    for (let y = 4; y < h; y += 6) R(g, '#c8a060', 3, y, 10, 2);
    for (let y = 12; y < h; y += 26) { R(g, '#9aa2b4', 1, y, 3, 2); R(g, '#9aa2b4', 12, y, 3, 2); }
  }));
  SPR.climbtop = outlined(mk(16, 16, g => { R(g, '#9aa2b4', 3, 4, 2, 9); R(g, '#9aa2b4', 11, 4, 2, 9); R(g, '#c8ccd6', 2, 3, 4, 2); R(g, '#c8ccd6', 10, 3, 4, 2); for (let k = 0; k < 3; k++) disc(g, 8, 12, 5 - k, k % 2 ? '#c8a060' : '#a8843e'); R(g, '#a8843e', 4, 14, 8, 2); }));
  SPR.crates = outlined(mk(16, 22, g => { const c = (x, y, s) => { R(g, '#a8743e', x, y, s, s); R(g, '#6b4429', x, y, s, 1); R(g, '#6b4429', x, y + s - 1, s, 1); line(g, '#6b4429', x, y, x + s - 1, y + s - 1); }; c(1, 10, 9); c(7, 12, 8); c(4, 3, 8); }));
  SPR.crate1 = outlined(mk(10, 10, g => { R(g, '#a8743e', 1, 1, 8, 8); R(g, '#6b4429', 1, 1, 8, 1); R(g, '#6b4429', 1, 8, 8, 1); line(g, '#6b4429', 1, 1, 8, 8); }));
  SPR.leaves = outlined(mk(20, 16, g => { disc(g, 6, 9, 5, '#2a8a6a'); disc(g, 13, 8, 6, '#3aa87a'); disc(g, 10, 5, 4, '#2a8a6a'); R(g, '#c8f0ff', 12, 6); R(g, '#ffe58a', 5, 9); }), '#123a2a');
  SPR.ladderup = outlined(mk(16, 24, g => { R(g, '#a8843e', 3, 0, 2, 24); R(g, '#a8843e', 11, 0, 2, 24); for (let y = 2; y < 24; y += 5) R(g, '#c8a060', 3, y, 10, 2); R(g, '#ffe58a', 7, 0, 2, 2); }));
  SPR.void = [0, 1, 2].map(v => mk(16, 16, g => {
    R(g, '#0e2a22', 0, 0, 16, 16);
    for (let k = 0; k < 6; k++) R(g, ['#14382c', '#1a4636', '#0a1e18'][k % 3], Math.floor(hash2(k, v, 91) * 14), Math.floor(hash2(v, k, 92) * 14), 3, 2);
    if (v === 2) { R(g, '#6fe3c8', 5, 6); R(g, '#c8f0ff', 11, 10); }
  }));
  // Buildings
  const B = SPR.bld;
  B.portal = SPR.portalF[0];
  const houses = [
    { w: 4, h: 3, roof: '#3f6aa8', wall: '#e8dcc0', trim: '#5a4030', door: 1, windows: [2.3] },
    { w: 5, h: 4, roof: '#3aa87a', wall: '#d8c8a8', trim: '#4a3a2a', door: 2, windows: [0.9, 3.1] },
    { w: 4, h: 3, roof: '#a84a6a', wall: '#f0e8d8', trim: '#6a4428', door: 2, windows: [0.4] },
    { w: 5, h: 4, roof: '#6a4aa8', wall: '#c8c0d8', trim: '#3a2a4a', door: 1, windows: [3], chimney: 3, stone: true },
    { w: 4, h: 3, roof: '#c8783a', wall: '#e8d8b8', trim: '#6a4428', door: 1, windows: [2.3], chimney: 3 },
    { w: 5, h: 4, roof: '#5a5a6a', wall: '#b8a088', trim: '#5a4030', door: 2, windows: [0.9, 3.1], stone: true },
  ];
  houses.forEach((h, k) => { B['rh' + k] = buildingSprite(h); });
  // Highhollow's houses: Fernhollow's plan and sizes, in the Vale's colours (see VALE_HOUSES)
  for (const t of TOWN_HOUSES) { const v = VALE_HOUSES[t.id], b = townHouseBox(t); B[v.kind] = buildingSprite(Object.assign({ w: b.w, h: b.h, ht: b.ht, door: b.door, wallH: Math.round(b.ht * 0.46), floors: 2 }, v.look)); }
  B.vobelisk = SPR.bld.obelisk;
  B.tavern = buildingSprite({ w: 6, h: 4, roof: '#8a3a2a', wall: '#e8d0a0', trim: '#5a3a22', door: 2, windows: [0.6, 4.3], chimney: 4, awning: '#c0503a' });
  B.temple = buildingSprite({ w: 6, h: 5, roof: '#6a4aa8', wall: '#f0ecf8', trim: '#9a8ab8', door: 2, windows: [0.6, 4.3], glass: '#c8a8ff', stone: true });
  B.barracks = buildingSprite({ w: 6, h: 4, roof: '#5a5a6a', wall: '#9a94a8', trim: '#3a3448', door: 2, windows: [0.6, 4.3], stone: true, awning: '#c0303a' });
  B.dwarfhouse = buildingSprite({ w: 5, h: 4, roof: '#4a4a5a', wall: '#a89a88', trim: '#3a2a1a', door: 2, windows: [0.9, 3.1], chimney: 3, stone: true, sign: 'anvil', glass: '#ffb070' });
  B.harbormaster = buildingSprite({ w: 5, h: 4, roof: '#3a6a9a', wall: '#e8e0d0', trim: '#2a4a6a', door: 2, windows: [0.9, 3.1] });
  B.elfhouse = buildingSprite({ w: 3, h: 2, roof: '#3aa87a', wall: '#d8c8a8', trim: '#8a6a3a', door: 1, windows: [], glass: '#ffd870' });
  B.elfhouse2 = buildingSprite({ w: 3, h: 2, roof: '#6a4aa8', wall: '#e0d8c8', trim: '#8a6a3a', door: 1, windows: [], glass: '#ffd870' });
  B.gtower = outlined(mk(48, 72, g => {
    R(g, '#8a8298', 4, 16, 40, 56); for (let y = 20; y < 72; y += 6) R(g, '#6a6478', 4, y, 40, 1);
    for (let x = 2; x < 46; x += 8) R(g, '#8a8298', x, 8, 6, 8); R(g, '#6a6478', 2, 14, 44, 3);
    R(g, '#1a1424', 20, 26, 8, 12); R(g, '#3e2418', 18, 54, 12, 18); R(g, '#c0303a', 32, 2, 2, 18); R(g, '#c0303a', 34, 2, 10, 6);
  }));
  B.gfountain = outlined(mk(80, 72, g => {
    disc(g, 40, 50, 36, '#8a8298'); disc(g, 40, 48, 32, '#3f7fd0'); disc(g, 40, 47, 28, '#6aa6ec');
    R(g, '#b8b0c8', 34, 14, 12, 34); R(g, '#d8d0e8', 36, 14, 3, 34); disc(g, 40, 14, 10, '#b8b0c8'); disc(g, 40, 12, 7, '#6aa6ec');
    for (let k = 0; k < 8; k++) R(g, '#e8f6ff', 30 + k * 3, 20 + (k % 3) * 6, 1, 4);
    R(g, '#e7b85a', 38, 0, 4, 6); R(g, '#ffe58a', 39, 1, 2, 2);
  }));
  const stall = (aw, goods) => outlined(mk(48, 44, g => {
    R(g, '#5a3a22', 3, 8, 3, 36); R(g, '#5a3a22', 42, 8, 3, 36);
    for (let x = 0; x < 48; x++) R(g, ((x >> 2) % 2) ? aw : '#f4ead8', x, 4, 1, 9);
    for (let x = 0; x < 48; x += 4) R(g, aw, x, 13, 2, 2);
    R(g, '#8a5a30', 0, 30, 48, 14); R(g, '#a8743e', 0, 30, 48, 3); R(g, '#6a4222', 0, 38, 48, 1);
    goods.forEach((c, k) => { disc(g, 8 + k * 8, 27, 3, c); R(g, '#ffffff', 7 + k * 8, 25); });
  }));
  B.stallR = stall('#c0403a', ['#e0302a', '#ffd04a', '#5fbf4a', '#e8a050']);
  B.stallB = stall('#3a6aa8', ['#9aa2b4', '#c8ccd6', '#6a7284', '#a8743e']);
  B.stallG = stall('#3aa87a', ['#9ae87a', '#c8f0ff', '#e0406a', '#6fe3c8']);
  B.stallY = stall('#e7b85a', ['#c08a50', '#e8c890', '#a8743e', '#f8f0e0']);
  B.stallP = stall('#6a4aa8', ['#c8a8ff', '#e0302a', '#3a7ad8', '#ffe58a']);
  B.ship = outlined(mk(112, 96, g => {
    for (let y = 60; y < 90; y++) { const t = (y - 60) / 30, inset = Math.round(t * t * 20); R(g, y < 64 ? '#c08a50' : '#8a5a34', 4 + inset, y, 104 - inset * 2, 1); }
    R(g, '#6b4429', 4, 64, 104, 2); for (let x = 12; x < 100; x += 14) disc(g, x, 72, 2, '#3e2418');
    R(g, '#a8743e', 88, 50, 18, 12); R(g, '#c08a50', 88, 50, 18, 2);
    R(g, '#5a3a22', 40, 6, 4, 56); R(g, '#5a3a22', 74, 14, 3, 48);
    for (let y = 10; y < 46; y++) { const t = (y - 10) / 36; R(g, '#f4ead8', 22 + Math.round(t * 4), y, 18 - Math.round(t * 2), 1); R(g, '#f4ead8', 45, y, 22 - Math.round(t * 6), 1); }
    R(g, '#c0303a', 44, 2, 12, 5); for (let y = 18; y < 52; y++) R(g, '#e8dcc0', 77, y, 16 - Math.round((y - 18) * 0.3), 1);
    R(g, '#d8c8a8', 26, 24, 12, 1); R(g, '#d8c8a8', 46, 28, 18, 1);
  }));
  B.rowboat = outlined(mk(32, 20, g => { for (let y = 6; y < 18; y++) { const inset = Math.round(((y - 6) / 12) ** 2 * 6) + (y < 8 ? 0 : 0); R(g, y < 8 ? '#c08a50' : '#8a5a34', 2 + inset, y, 28 - inset * 2, 1); } R(g, '#6b4429', 10, 8, 2, 6); R(g, '#6b4429', 20, 8, 2, 6); line(g, '#a8743e', 4, 4, 14, 12); }));
  B.shrine = outlined(mk(48, 56, g => {
    R(g, '#b8b0c8', 2, 44, 44, 12); R(g, '#d8d0e8', 2, 44, 44, 2);
    for (const x of [6, 36]) { R(g, '#b8b0c8', x, 12, 6, 32); R(g, '#d8d0e8', x, 12, 2, 32); }
    R(g, '#9a8ab8', 2, 6, 44, 8); R(g, '#c8a8ff', 4, 8, 40, 2);
    disc(g, 24, 30, 8, '#6fe3c8'); disc(g, 24, 30, 5, '#c8f0ff'); R(g, '#ffffff', 23, 27, 2, 2);
  }));
  B.cavecollapsed = outlined(mk(48, 40, g => {
    R(g, '#7d7064', 2, 4, 44, 36); R(g, '#968878', 2, 4, 44, 2);
    for (let y = 10; y < 40; y += 6) R(g, '#655a50', 2, y, 44, 1);
    for (let y = 8; y < 40; y++) { const t = (y - 8) / 32, hw = Math.round(Math.min(15, 6 + Math.sqrt(t) * 12)); R(g, '#1a1418', 24 - hw, y, hw * 2, 1); }
    for (const [x, y, r] of [[18, 30, 6], [28, 28, 7], [23, 22, 5], [14, 36, 4], [33, 36, 5], [24, 35, 6]]) { disc(g, x, y, r, '#8a8272'); disc(g, x - 1, y - 1, r - 2, '#a89a88'); }
    R(g, '#8c5a35', 7, 8, 4, 32); R(g, '#a8743e', 5, 6, 16, 4); line(g, '#a8743e', 21, 7, 40, 14); R(g, '#8c5a35', 37, 14, 4, 26);
  }));
  B.trunk = outlined(mk(32, 40, g => { disc(g, 16, 22, 15, '#5a3a2a'); disc(g, 16, 20, 13, '#7a5038'); for (let k = 0; k < 4; k++) { const r = 11 - k * 3; if (r > 0) { g.strokeStyle = '#5a3a2a'; g.beginPath(); g.arc(16, 20, r, 0, Math.PI * 2); g.stroke(); } } R(g, '#3a2418', 1, 22, 30, 18); R(g, '#5a3a2a', 3, 24, 26, 14); for (let x = 5; x < 28; x += 5) R(g, '#3a2418', x, 26, 1, 12); }));
  // Icons for the new items
  ICONS.climbgear = outlined(mk(16, 16, g => { for (let k = 0; k < 4; k++) disc(g, 7, 9, 6 - k, k % 2 ? '#c8a060' : '#a8843e'); R(g, '#9aa2b4', 10, 1, 2, 8); R(g, '#c8ccd6', 9, 1, 5, 2); R(g, '#e0302a', 10, 7, 2, 2); }));
  ICONS.moonpetal = SPR.moonbloom;
  for (const id of ['climbgear', 'moonpetal']) ICON_URL[id] = ICONS[id].toDataURL();
}

// ---------- Building the Aether Vale ----------
const RTOWN = (c => ({ x0: c.x, y0: c.y, x1: c.x + c.w - 1, y1: c.y + c.h - 1 }))(VALE_CELLS[2]);
const RPLAZA = valeAt('town', 101, 46); // the fountain plaza
const RMARKET = { x0: RTOWN.x0 + 52, y0: RTOWN.y0 + 48, x1: RTOWN.x0 + 80, y1: RTOWN.y0 + 92 }; // the park, in Fernhollow
// Highhollow's buildings stand on Fernhollow's plots (TOWN_HOUSES), each at Fernhollow's size
const VALE_HOUSES = {
  bar: { id: 'tavern', kind: 'v_tavern', title: 'The Gilded Griffin', look: { roof: '#8a3a2a', wall: '#e8d0a0', trim: '#5a3a22', chimney: 12, sign: 'mug', awning: '#c0503a' } },
  seeds: { id: 'temple', kind: 'v_temple', title: 'The Temple of the Moon', action: 'temple', look: { roof: '#6a4aa8', wall: '#f0ecf8', trim: '#9a8ab8', glass: '#c8a8ff', stone: true } },
  clinic: { id: 'barracks', kind: 'v_barracks', title: 'The barracks', look: { roof: '#5a5a6a', wall: '#9a94a8', trim: '#3a3448', stone: true, awning: '#c0303a' } },
  warehouse: { id: 'harbormaster', kind: 'v_harbor', title: "The harbormaster's office", look: { roof: '#3a6a9a', wall: '#e8e0d0', trim: '#2a4a6a', sign: 'fish' } },
  tailor: { id: 'h0', kind: 'v_home0', look: { roof: '#5a3a7a', wall: '#c8b8e8', trim: '#3a2a5a' } },
  store: { id: 'h1', kind: 'v_home1', look: { roof: '#2a6a5a', wall: '#b8e8d0', trim: '#2a4a3a', chimney: 3 } },
  cottage: { id: 'h2', kind: 'v_home2', look: { roof: '#8a3a5a', wall: '#f0c0c8', trim: '#5a2a3a' } },
  workshop: { id: 'h3', kind: 'v_home3', look: { roof: '#3a5a8a', wall: '#b8d8f0', trim: '#2a3a5a', chimney: 10 } },
  tallhouse: { id: 'h4', kind: 'v_home4', look: { roof: '#7a5a2a', wall: '#f0e0a0', trim: '#5a4020' } },
  elder: { id: 'h5', kind: 'v_home5', look: { roof: '#8a4a2a', wall: '#f0c8a0', trim: '#5a3a22', chimney: 2 } },
};
function genAether() {
  const prev = { World, W, H };
  AETHER = newMap(AW, AH, 'aether'); AETHER.cells = VALE_CELLS; AETHER.exits = VALE_EXITS;
  World = AETHER; W = AW; H = AH;
  const G = World.ground, r = mulberry32(777);
  G.fill(GND.VOID);
  for (const c of VALE_CELLS) if (c) for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) G[idx(x, y)] = GND.GRASS;
  RV.carve = (pts, w = 3, kind = GND.PATH) => {
    const G = World.ground, O = World.obj;
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let s = 0; s <= n; s++) {
        const x = Math.round(x0 + (x1 - x0) * s / n), y = Math.round(y0 + (y1 - y0) * s / n);
        for (let oy = 0; oy < w; oy++) for (let ox = 0; ox < w; ox++) {
          const X = x + ox, Y = y + oy; if (!inb(X, Y)) continue;
          const i = idx(X, Y);
          if (World.bmap[i] >= 0 || G[i] === GND.CLIFF || G[i] === GND.FALLS || G[i] === GND.HIGHLAND || G[i] === GND.VOID) continue;
          if (G[i] === GND.WATER) G[i] = GND.BRIDGE; else if (G[i] !== GND.BRIDGE && G[i] !== GND.PLAZA) G[i] = kind;
          if (O[i] !== OB.LAMP && O[i] !== OB.SIGN) O[i] = 0;
        }
      }
    }
  };
  RV.clear = (x0, y0, x1, y1) => { const O = World.obj; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inb(x, y) && World.bmap[idx(x, y)] < 0) O[idx(x, y)] = 0; };
  RV.stamp = def => { RV.clear(def.x - 1, def.y - 1, def.x + def.w, def.y + def.h); return stampBuilding(def); };
  RV.near = (x0, y0, w, h, ok, R = 14) => { for (let r = 0; r <= R; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; if (RV.fits(x0 + dx, y0 + dy, w, h, ok)) return [x0 + dx, y0 + dy]; } return null; };
  RV.fits = (x0, y0, w, h, ok) => { const G = World.ground; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { if (!inb(x, y) || World.bmap[idx(x, y)] >= 0 || World.obj[idx(x, y)] === OB.LAMP || World.obj[idx(x, y)] === OB.SIGN || !ok(G[idx(x, y)], x, y)) return false; } return true; };
  folk = []; RV.syl = null; RV.shrine = null; RV.fields = []; CANOPY = null;
  // The land: the valley's own shapes, twice the size
  genFarm(painter(AETHER, 'glade', VK), true); genTown(painter(AETHER, 'town', VK), true); genFestival(painter(AETHER, 'meadow', VK), true);
  buildGlade(); buildTown(r); buildHarbor(r); buildTamsin(); buildMeadow();
  finishCells(AETHER);
  assignHomes(r);
  stampRuneStones(AETHER, 'aether'); // magic: rune stones (js/magic.js)
  World = prev.World; W = prev.W; H = prev.H;
  return AETHER;
}
// ---------- The Faewild Glade: the portal home, and the caved-in way to the Depths ----------
function buildGlade() {
  RV.arrive = valeAt('glade', 93, 19);
  RV.stamp({ id: 'rportal', kind: 'portal', x: RV.arrive.x, y: RV.arrive.y, w: 2, h: 2, label: 'Step through', action: 'realm', any: true });
  RV.clear(RV.arrive.x - 3, RV.arrive.y - 2, RV.arrive.x + 4, RV.arrive.y + 6);
  const road = valeAt('glade', 69, 0).x; // the road down to town (the valley's farm road, doubled)
  RV.carve([[RV.arrive.x, RV.arrive.y + 2], [RV.arrive.x, RV.arrive.y + 5], [road, RV.arrive.y + 5]], 2);
  const cave = valeAt('glade', 18, 24);
  RV.stamp({ id: 'rcave', kind: 'cavecollapsed', x: cave.x, y: cave.y, w: 3, h: 2, label: 'Look', action: 'msg', any: true, keepGround: true, msg: 'The way into Moonfall Depths has caved in here. Boulders and broken beams fill the tunnel. Not today...' });
  RV.cave = cave;
  const sg = valeAt('glade', RV.arrive.x - VALE_CELLS[1].x + 3, RV.arrive.y - VALE_CELLS[1].y + 3), i = idx(sg.x, sg.y);
  World.obj[i] = OB.SIGN; World.signs.set(i, 'The Faewild Glade. South: the town of Highhollow. The portal leads home.');
}
// ---------- People of the Vale ----------
const RACES = {
  human: { skins: ['#f2c49b', '#e0a07a', '#c08060', '#8a5a3a'], hairs: ['#8a4e2a', '#3a2a1a', '#e0a040', '#c0603a', '#1a1424'], acc: [] },
  elf: { skins: ['#f6dcc8', '#e8d0c0', '#d8e8d8'], hairs: ['#f0e8b0', '#c8f0ff', '#e8e8e8', '#6a3a2a', '#3aa87a'], acc: ['ears'] },
  dwarf: { skins: ['#e0a07a', '#c88060', '#f2c49b'], hairs: ['#c0603a', '#8a4e2a', '#5a3a2a', '#a8a8a8'], acc: ['beard'], short: true },
  halfling: { skins: ['#f2c49b', '#e0a07a', '#c08060'], hairs: ['#8a4e2a', '#c0703a', '#3a2a1a'], acc: [], short: true },
  halforc: { skins: ['#7a9a5a', '#6a8a6a', '#8aa070'], hairs: ['#2a2a2a', '#4a3a2a'], acc: ['tusks'] },
  tiefling: { skins: ['#c0504a', '#9a4a7a', '#7a4a9a'], hairs: ['#1a1424', '#3a2a4a', '#e8e8e8'], acc: ['horns'] },
};
const RACE_NAME = { human: 'human', elf: 'elf', dwarf: 'dwarf', halfling: 'halfling', halforc: 'half-orc', tiefling: 'tiefling' };
const NAMES = {
  human: ['Aldric', 'Bess', 'Corwin', 'Dara', 'Edwin', 'Fenna', 'Garrick', 'Hester', 'Ivo', 'Jessa', 'Lorne', 'Maeve'],
  elf: ['Aelar', 'Ilyra', 'Faelan', 'Sylwen', 'Thalion', 'Lirael', 'Caelum', 'Eryndel', 'Naeris', 'Varis'],
  dwarf: ['Durga', 'Thrain', 'Brunhild', 'Korvin', 'Helga', 'Dain', 'Orsa'],
  halfling: ['Pip', 'Rosie', 'Milo', 'Tansy', 'Bilby', 'Wendel'],
  halforc: ['Grubnak', 'Varga', 'Thokk', 'Ursk', 'Mogra'],
  tiefling: ['Vex', 'Zariel', 'Nyx', 'Kallos', 'Ember'],
};
const SURNAMES = {
  human: ['Ashford', 'Barrow', 'Coldwell', 'Dunmore', 'Fairweather', 'Greenhill', 'Hartley', 'Millbrook', 'Oakes', 'Penrose', 'Redfern', 'Thatcher', 'Wexley', 'Yarrow'],
  elf: ['Moonwhisper', 'Silverleaf', 'Dawnsong', 'Starbrook', 'Windrunner', 'Larkspur', 'Evenmist'],
  dwarf: ['Stonefist', 'Copperkettle', 'Deepdelver', 'Ironbraid', 'Goldvein', 'Anvilborn', 'Granitebrow'],
  halfling: ['Thornbury', 'Puddlefoot', 'Honeypot', 'Bramblewick', 'Goodbarrel', 'Tealeaf', 'Applebottom'],
  halforc: ['Skullsplitter', 'Bonegnaw', 'Ironhide', 'Stonejaw', 'Redtusk', 'Ashgrip'],
  tiefling: ['Emberheart', 'Nightbloom', 'Ashvale', 'Cinderwell', 'Duskmantle', 'Hollowstar'],
};
const SHIRTS = ['#4f9a5a', '#c86a3a', '#3f5f9a', '#7a5a8a', '#a8743e', '#c0503a', '#5a8a8a', '#8a8a3a', '#6a4aa8', '#e7b85a'];
const PANTS = ['#5a4a7a', '#4a4a5a', '#5a6a3a', '#3f5f8a', '#6b4429', '#3a3440'];
const LINES = {
  human: ["Fine day in Highhollow, isn't it?", 'Have you tried the honey cakes at the market? Pip makes them fresh.', 'They say a portal opened on the old Fernhollow farm. Is that how you got here?', 'My cousin sails with the harbor fleet. Brings me shells from the Sunlit Isles.'],
  elf: ['The trees of Sylvaran remember the world before the portal.', 'Walk softly in the eastern wood. The wisps are shy, not dangerous.', 'Have you seen the moonblooms? They open when the stars come out.', 'We elves live in the branches. The ground is so... crowded.'],
  dwarf: ['Hmph. Good stone in the Highlands, if you can get up there.', 'The old mine past the waterfall caved in. Deep places do that.', "Brokk taught half this town to climb. Taught me too. Never again!", 'A well-made pick is worth more than a sack of gold. Almost.'],
  halfling: ["Second breakfast is the most important meal of the day.", 'Shh. I am hiding from my aunt.', 'If you find mushrooms in the wood, I know a fine recipe!', 'Everyone in town is so tall. I like it here anyway.'],
  halforc: ["Don't let the tusks scare you. I bake bread on weekends.", 'Strongest arms at the harbor. Ask anyone.', 'Highland crag wolves are no joke. Bring a good blade.', 'Fresh fish! Well. Fish.'],
  tiefling: ['The horns? Family trait.', "I sell curiosities. The stranger the better. Bring me gems.", 'The wisps glow brighter when they like you.', 'Highhollow welcomes everyone. That is why I stayed.'],
  guard: ['Move along, citizen. Er... farmer.', "Highhollow's walls have stood three hundred years.", 'Watch yourself in the Highlands. Crag wolves up there, and worse.', 'Ships came in from the Sunlit Isles this morning. Busy day.', 'No trouble on my watch.'],
  deckhand: ['Heave! These crates will not lift themselves.', 'Silk from the east, spices from the south, and a whole lot of turnips.', 'Mind the gangplank, it bounces.', "The captain wants this hold loaded by sundown. No pressure."],
  farmer: ["Sunfield's the richest soil in the whole Vale.", 'Mind the furrows, friend!', "The fae bless these fields. Crops grow tall as a troll's knees.", 'Up before dawn, to bed after dusk. A farmer\'s life!'],
  canopy: ['Welcome to Sylvaran, ground-walker. Mind the edges.', 'The bridges sway, but they have never broken. Mostly.', 'Our great trees were saplings when the moon was young.', 'Listen. You can hear the wisps singing below.'],
};
const shortFrames = frames => frames.map(dir => dir.map(f => mk(16, 24, g => { g.drawImage(f, 0, 0, 16, 17, 0, 0, 16, 17); g.drawImage(f, 0, 21, 16, 7, 0, 17, 16, 7); })));
function addFolk(o) {
  const rng = mulberry32([...o.name + o.role].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0), pick = a => a[Math.floor(rng() * a.length)];
  const R0 = RACES[o.race];
  const L = { skin: pick(R0.skins), hair: pick(R0.hairs), shirt: pick(SHIRTS), pants: pick(PANTS), boots: '#3e2a1c', acc: [...R0.acc] };
  if (o.race === 'tiefling') L.hornc = pick(['#3a2a3a', '#e8dcc0', '#5a3a2a']);
  if (o.role === 'guard') { L.helm = { kind: 'helm', c: '#9aa2b4' }; L.armor = 'mail'; L.shirt = '#6a7284'; L.pants = '#3a3448'; L.acc.push('spear'); L.acc = L.acc.filter(a => a !== 'beard' || o.race === 'dwarf'); }
  else if (o.role === 'merchant') L.acc.push('apron');
  else if (o.role === 'farm') L.acc.push('strawhat');
  else if (o.role === 'haul') L.acc.push('bandana');
  else if (o.race === 'elf' && rng() < 0.5) L.acc.push('robe');
  Object.assign(L, o.look || {});
  let frames = makeCharFrames(L);
  if (R0.short) frames = shortFrames(frames);
  const f = Object.assign({ map: 'aether', dir: 0, frame: 0, animT: 0, pause: rng() * 3, tgt: null, wi: 0, carry: false, workT: 0, spd: 26 }, o);
  f.L = L; f.frames = frames; f.px = o.x * TS + 8; f.py = o.y * TS + 12;
  f.lines = o.lines || LINES[o.role] || LINES[o.race];
  folk.push(f);
  return f;
}
const folkPortrait = f => f.portrait || (f.portrait = mk(16, 19, g => g.drawImage(f.frames[0][0], 0, 0)).toDataURL());

// ---------- Homes: everyone in the Vale lives somewhere ----------
// Each town house holds one person or a couple; workers (merchants, deck hands, farmers) get homes
// first, then the empty beds fill with townsfolk. Guards sleep in the barracks; Brokk, Corwin and
// Tamsin have their own places; the elves live in the treehouses of Sylvaran. At night everyone
// goes home to bed (look inside!) and comes out again in the morning.
function setHome(f, b, mapKey) {
  b.residents = b.residents || [];
  f.homeKey = `${mapKey}:${b.id}`; f.homeMap = mapKey; f.bedIdx = b.residents.length;
  f.homeDoor = b.doorTile ? [b.doorTile[0], b.doorTile[1] + 1] : [b.x + 1, b.y + b.h];
  b.residents.push(f.name.replace(/^(Guard|Ranger|Harbormaster|Captain|Sergeant|Elder) /, ''));
  if (/^(h\d+|tamsinhut|brokkhouse|harbormaster|elfhome\d)$/.test(b.id)) {
    const r = b.residents, sur = r.map(n => n.split(' ')[1]), same = r.length > 1 && sur.every(x => x && x === sur[0]);
    const names = same ? r.map(n => n.split(' ')[0]) : r, list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
    b.title = `The home of ${list}${same ? ' ' + sur[0] : ''}`;
  }
  if (!f.wake) { f.wake = 6.5 + (f.name.length % 4) * 0.4; f.sleep = 19.5 + (f.name.length % 5) * 0.4; }
}
function assignHomes(r) {
  const B = id => AETHER.buildings.find(b => b.id === id), houses = AETHER.buildings.filter(b => /^h\d+$/.test(b.id));
  const slots = [];
  for (const b of houses) { const n = r() < 0.45 ? 2 : 1; for (let k = 0; k < n; k++) slots.push(b); }
  for (const f of folk) {
    if (f.map !== 'aether' || f.homeKey) continue;
    if (f.role === 'guard' && !f.nightOwl) setHome(f, B('barracks'), 'aether');
    else if (f.quest === 'brokk') setHome(f, B('brokkhouse'), 'aether');
    else if (f.role === 'harbor' && B('harbormaster')) setHome(f, B('harbormaster'), 'aether');
    else if (f.role === 'tamsin' && B('tamsinhut')) setHome(f, B('tamsinhut'), 'aether');
    else if (['merchant', 'haul', 'farm'].includes(f.role) && slots.length) setHome(f, slots.shift(), 'aether');
  }
  // Fill the remaining beds with townsfolk (a couple shares a house)
  const races = Object.keys(RACES), used = new Set(folk.map(f => f.name));
  let k = 0, family = null;
  while (slots.length) {
    const b = slots.shift(), partner = slots.length && slots[0] === b || (family && family.b === b);
    let race = races[(k * 5 + 3) % races.length], sur;
    if (family && family.b === b) { race = r() < 0.7 ? family.race : race; sur = family.sur; family = null; }
    else { sur = SURNAMES[race][Math.floor(r() * SURNAMES[race].length)]; family = partner ? { b, race, sur } : null; }
    let name;
    for (let t = 0; t < 30; t++) { name = `${NAMES[race][Math.floor(r() * NAMES[race].length)]} ${sur}`; if (!used.has(name)) break; }
    used.add(name);
    const f = addFolk({ name, race, role: 'town', behave: 'wander', area: RTOWN, x: b.doorTile[0], y: b.doorTile[1] + 1 });
    setHome(f, b, 'aether'); k++;
  }
  // The elves of Sylvaran live in its treehouses; the rangers sleep up there too
  if (!CANOPY) return;
  const elfHomes = CANOPY.buildings.filter(b => /^elfhome/.test(b.id));
  folk.filter(f => f.map === 'canopy' || f.role === 'canopy').forEach((f, j) => {
    const b = elfHomes[j % elfHomes.length];
    setHome(f, b, 'canopy');
    if (f.map !== 'canopy') f.homeDoor = [RV.syl.x + 1, RV.syl.y + 2]; // the rangers climb the ladder home
  });
}
// Keep everyone's day and night in step, even out of sight
function folkSchedule(dt) {
  const h = S.time / 60, here = folkMapNow();
  for (const f of folk) {
    if (!f.homeKey || f.nightOwl) continue;
    const night = h < f.wake || h >= f.sleep;
    if (night && !f.hidden) {
      if (f.map !== here || dist(f.px, f.py, ...tilePx(f.homeDoor)) > 30 * TS || dist(f.px, f.py, P.x, P.y) > 40 * TS) { f.hidden = true; f.px = tilePx(f.homeDoor)[0]; f.py = tilePx(f.homeDoor)[1]; f.carry = false; continue; }
      f.goingHome = true;
    } else if (!night && f.hidden) { f.hidden = false; f.goingHome = false; [f.px, f.py] = tilePx(f.homeDoor); f.tgt = null; f.pause = Math.random() * 2; f.st = null; f.swim = false; }
    if (!night) f.goingHome = false;
  }
}

// ---------- Inside the Vale: who you meet when you go in ----------
// The Gilded Griffin's landlady and its bard (both of whom live upstairs), the temple's priestess,
// and the guards who are off duty. Each one has a favor to ask, or a word to say.
function interiorPeople(m) {
  folk = folk.filter(f => f.map !== m.fmap);
  const k = m.interior.kind, at = (o) => addFolk(Object.assign({ map: m.fmap, behave: 'stand' }, o));
  const room = { x0: 1, y0: 2, x1: m.W - 2, y1: m.H - 2 };
  if (m.key === 'aether:tavern') {
    at({ name: 'Marta Hollowbrew', race: 'halfling', role: 'town', x: 4, y: 2, quest: 'stew', look: { hair: '#8a4a2a', shirt: '#c87a4a', acc: ['apron'] } });
    at({ name: 'Lirien', race: 'elf', role: 'town', x: 8, y: 5, quest: 'lute', look: { hair: '#e8c070', shirt: '#7a3ab8', pants: '#3a2a5a' } });
    at({ name: 'Old Gorm', race: 'dwarf', role: 'town', x: 10, y: 5, lines: ['*hic* Best stew in the Vale. Best stool, too. This one. Mine.', "I've had a room upstairs for thirty years. Marta says I'm part of the furniture.", 'You want a story? I once arm-wrestled a troll. Lost. Lost my arm too, nearly.'] });
    at({ name: 'Pell', race: 'tiefling', role: 'town', behave: 'wander', area: room, x: 6, y: 8, lines: ['Shh! I am listening for the next verse.', 'I come for the music and stay for the stew.', 'Lirien has not played a note all week. Something about a lost lute.'] });
  } else if (m.key === 'aether:temple') {
    at({ name: 'Sister Aurelia', race: 'human', role: 'town', x: 7, y: 4, quest: 'moonlamp', look: { hair: '#e8e0d0', shirt: '#e8e8f8', pants: '#c8c8e8', acc: ['robe'] } });
    at({ name: 'Brother Oswin', race: 'halfling', role: 'town', behave: 'wander', area: room, x: 6, y: 8, look: { shirt: '#c8c8e8', acc: ['robe'] }, lines: ['Kneel at the altar for the blessing of the Moon. Once a day, mind.', 'The Temple has stood since before Highhollow had a wall.', 'I sweep these floors every morning. They are very clean floors.'] });
  } else if (m.key === 'aether:barracks') {
    at({ name: 'Guard Merrit', race: 'human', role: 'guard', x: 9, y: 6, lines: ["Off duty. Don't tell the Captain you saw me with my boots off.", 'Captain Rhea wants the Highland wolves thinned. Brave souls only.', 'Night watch tonight. I am napping in advance.'] });
    at({ name: 'Guard Brannoc', race: 'halforc', role: 'guard', behave: 'wander', area: room, x: 5, y: 6, lines: ['I polish my spear every day. It is a very shiny spear.', 'Sergeant Ursk snores like a landslide.', 'If you are here to sign up, bring your own boots.'] });
  }
}

// ---------- Highhollow: the town ----------
function buildTown(r) {
  const G = World.ground, O = World.obj, T = RTOWN, rnd = () => r();
  // The houses on Fernhollow's plots: same size, twice as far apart
  for (const t of TOWN_HOUSES) {
    const v = VALE_HOUSES[t.id], b = townHouseBox(t), x = T.x0 + 2 * b.x + Math.floor(b.w / 2), y = T.y0 + 2 * (b.y + b.h) - b.h;
    RV.stamp({ id: v.id, kind: v.kind, x, y, w: b.w, h: b.h, door: b.door, label: 'Knock', action: v.action || 'msg', title: v.title,
      msg: ['Nobody home.', 'Someone inside is singing.', 'A cat watches you from the window.', '"Go away, I\'m napping!"', 'Smells like fresh bread.'][x % 5] });
  }
  RV.stamp({ id: 'gfountain', kind: 'gfountain', x: RPLAZA.x - 2, y: RPLAZA.y - 2, w: 5, h: 4, label: 'Toss a coin', action: 'fountain', any: true });
  // The market square (Fernhollow's park)
  const MK = RMARKET;
  const stalls = [
    [0, 4, 'stallB', { name: 'Durga', race: 'dwarf', shop: 'iron' }], [8, 4, 'stallG', { name: 'Sylwen', race: 'elf', shop: 'herbs' }],
    [16, 4, 'stallP', { name: 'Vex', race: 'tiefling', shop: 'curios' }], [24, 4, 'stallY', { name: 'Pip', race: 'halfling', lines: ['Honey cakes! Sweet rolls! Only for locals, sorry. The oven is tiny.', "Second breakfast is the most important meal of the day."] }],
    [2, 20, 'stallR', { name: 'Grubnak', race: 'halforc', lines: ['Fresh fish! Well. Fish.', 'Caught them myself, off the harbor wall.'] }],
    [11, 20, 'stallR', { name: 'Hester', race: 'human', lines: ['Apples, plums, starfruit from the Sunlit Isles!', 'The fae fruit glows at night. Very good for the complexion.'] }],
    [20, 20, 'stallB', { name: 'Oren', race: 'human', lines: ['Fine cloth! Elven silk, dwarven wool.', 'That farm hat has character. Keep it.'] }],
  ];
  for (const [dx, dy, kind, who] of stalls) {
    const x = MK.x0 + 1 + dx, y = MK.y0 + 1 + dy;
    RV.stamp({ id: 'stall' + x + y, kind, x, y, w: 3, h: 2, label: who.shop ? 'Shop' : 'Browse', action: who.shop ? 'rshop' : 'msg', shop: who.shop, msg: `${who.name}'s stall.`, any: true, keepGround: true });
    addFolk(Object.assign({ role: 'merchant', x: x + 1, y: y + 3, behave: 'stand' }, who));
  }
  for (let k = 0; k < 6; k++) { const x = MK.x0 + 2 + k * 5, y = MK.y0 + 34; if (!O[idx(x, y)]) O[idx(x, y)] = OB.LAMP; }
  // Guard towers at the ways into town
  for (const [x, y] of [[84, 6], [99, 6], [212, 50]]) { const X = T.x0 + x, Y = T.y0 + y; if (RV.fits(X, Y, 3, 2, g => g === GND.GRASS || g === GND.FOREST || g === GND.SAND)) RV.stamp({ id: 'tower' + x, kind: 'gtower', x: X, y: Y, w: 3, h: 2, label: 'Guard tower', action: 'msg', any: true, msg: 'A guard tower. Someone up top waves at you.' }); }
  // More homes wherever there's room: Highhollow is twice the town Fernhollow is
  let n = 6;
  for (let y = T.y0 + 8; y < T.y1 - 8; y += 7) for (let x = T.x0 + 10; x < T.x1 - 10; x += 8) {
    if (n >= 40) break;
    const k = Math.floor(rnd() * 6), w = [4, 5, 4, 5, 4, 5][k], h = [3, 4, 3, 4, 3, 4][k], jx = x + Math.floor(rnd() * 3), jy = y + Math.floor(rnd() * 2);
    if (rnd() < 0.1) continue;
    if (!RV.fits(jx - 1, jy - 2, w + 2, h + 4, (g, X, Y) => g === GND.GRASS && !inRect(MK, X, Y) && dist(X, Y, RPLAZA.x, RPLAZA.y) > 14)) continue;
    let road = false; for (let yy = jy + h; yy < jy + h + 12 && !road; yy++) if (G[idx(jx + 1, yy)] === GND.PATH) road = true;
    if (!road) continue; // (only beside a street)
    RV.stamp({ id: 'h' + n++, kind: 'rh' + k, x: jx, y: jy, w, h, door: Math.floor(w / 2) - (k === 2 ? 1 : 0), label: 'Knock', action: 'msg', msg: ['Nobody home.', 'Someone inside is singing.', 'A cat watches you from the window.', '"Go away, I\'m napping!"', 'Smells like fresh bread.'][n % 5] });
  }
  // Guards (townsfolk are added later, one or two per house: see assignHomes)
  const sq = [[MK.x0 - 2, MK.y0 - 2], [MK.x1 + 2, MK.y0 - 2], [MK.x1 + 2, MK.y1 + 2], [MK.x0 - 2, MK.y1 + 2]];
  addFolk({ name: 'Captain Rhea', race: 'human', role: 'guard', behave: 'patrol', route: sq, x: sq[0][0], y: sq[0][1], spd: 20, nightOwl: true, lines: ['The Highlands are closed: rockfalls on every cliff path. The guard holds the line here.', 'Highhollow sleeps safe. That is my whole job, and I do it well.', 'If you see wisps on the meadow, keep your blade handy.'] });
  addFolk({ name: 'Sergeant Ursk', race: 'halforc', role: 'guard', behave: 'patrol', route: [...sq].reverse(), x: sq[2][0], y: sq[2][1], spd: 20, nightOwl: true });
  addFolk({ name: 'Guard Dain', race: 'dwarf', role: 'guard', behave: 'stand', x: T.x0 + 206, y: T.y0 + 60 });
  addFolk({ name: 'Guard Lirael', race: 'elf', role: 'guard', behave: 'patrol', route: [[T.x0 + 110, T.y0 + 66], [T.x0 + 110, T.y0 + 124]], x: T.x0 + 110, y: T.y0 + 66, spd: 20 });
  addFolk({ name: 'Guard Thokk', race: 'halforc', role: 'guard', behave: 'stand', x: T.x0 + 96, y: T.y0 + 10 });
}

// ---------- The harbor: Fernhollow's dock, twice the size, with ships and deck hands ----------
function buildHarbor(r) {
  const G = World.ground, O = World.obj, T = RTOWN;
  const sx = T.x0 + 64, sy = T.y0 + 224; // where the dock's long arm meets its stem
  RV.harbor = { x: sx, y: sy };
  const water = g => g === GND.WATER;
  const ship = (x, y) => RV.fits(x, y, 7, 3, water) && RV.stamp({ id: 'ship' + x, kind: 'ship', x, y, w: 7, h: 3, label: 'Ship', action: 'msg', any: true, keepGround: true, msg: 'A trading ship from the Sunlit Isles, riding low with cargo.' });
  ship(sx + 5, sy + 12) || ship(sx + 6, sy + 14);
  ship(sx - 12, sy + 12) || ship(sx - 13, sy + 14);
  for (const [x, y] of [[sx + 5, sy + 25], [sx - 8, sy + 26], [sx + 18, sy + 2]]) if (RV.fits(x, y, 2, 1, water)) RV.stamp({ id: 'row' + x, kind: 'rowboat', x, y, w: 2, h: 1, label: 'Rowboat', action: 'msg', any: true, keepGround: true, msg: 'A little rowboat, tied to the pier.' });
  // Crates stacked on the dock by the shore
  const stack = [sx - 22, sy];
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [8, 0], [9, 0], [8, 1]]) { const i = idx(stack[0] + dx, stack[1] + dy); if (G[i] === GND.BRIDGE || G[i] === GND.PATH) O[i] = OB.CRATES; }
  // Deck hands carry crates between the ships and the stacks
  const hands = [['Thokk', 'halforc', [sx + 2, sy + 12], [sx - 18, sy + 2]], ['Bess', 'human', [sx - 2, sy + 14], [sx - 18, sy + 3]], ['Korvin', 'dwarf', [sx + 2, sy + 16], [sx - 10, sy + 2]], ['Milo', 'halfling', [sx - 2, sy + 18], [sx - 10, sy + 3]]];
  hands.forEach(([name, race, a, b], k) => addFolk({ name, race, role: 'haul', behave: 'haul', route: [a, b], x: a[0], y: a[1], wi: k % 2, spd: 30 }));
  addFolk({ name: 'Harbormaster Corwin', race: 'human', role: 'harbor', behave: 'stand', x: sx - 4, y: sy + 1, quest: 'pier', lines: ['Two ships in today, three out tomorrow. The harbor never sleeps.', 'If you see Tamsin out in the water, tell her the tide is turning.'] });
}
// ---------- Tamsin's spot on the lake shore, south of town ----------
function buildTamsin() {
  const G = World.ground, T = RTOWN;
  let ts = null;
  const cx = T.x0 + 150, cy = T.y0 + 186;
  for (let rad = 0; rad < 60 && !ts; rad++) for (let y = cy - rad; y <= cy + rad && !ts; y++) for (let x = cx - rad; x <= cx + rad; x++) {
    if (!inb(x, y) || blockedGround(G[idx(x, y)]) || World.bmap[idx(x, y)] >= 0 || !inRect(T, x, y)) continue;
    let wat = 0; for (let yy = y - 4; yy <= y + 4; yy++) for (let xx = x - 4; xx <= x + 4; xx++) if (G[idx(xx, yy)] === GND.WATER) wat++;
    if (wat >= 24 && G[idx(x, y + 1)] === GND.WATER) { ts = { x, y }; break; }
  }
  if (!ts) return;
  const hut = RV.near(ts.x - 7, ts.y - 7, 5, 5, g => g === GND.GRASS || g === GND.SAND, 16);
  if (hut) RV.stamp({ id: 'tamsinhut', kind: 'hut', x: hut[0] + 1, y: hut[1] + 1, w: 3, h: 3, door: 1, label: 'Knock', action: 'msg', msg: "Tamsin's hut." });
  RV.clear(ts.x - 2, ts.y - 2, ts.x, ts.y + 2); RV.tamsin = ts;
  addFolk({ name: 'Tamsin Reedfoot', race: 'halfling', role: 'tamsin', behave: 'swimmer', x: ts.x, y: ts.y, quest: 'tamsin', look: { hair: '#c0703a', shirt: '#3a7ad8', pants: '#3f5f8a', acc: ['strawhat'] } });
}
// ---------- The Moonlit Meadow: the Obelisk blazes here, and the wisps are wild ----------
function buildMeadow() {
  const ob = valeAt('meadow', 47, 31), pool = valeAt('meadow', 68, 14);
  RV.stamp({ id: 'vobelisk', kind: 'vobelisk', x: ob.x, y: ob.y, w: 2, h: 2, label: 'Look', action: 'msg', any: true, msg: "The Obelisk. In the Vale its runes blaze with light, and the air around it hums. Whatever it is for, it's awake here." });
  RV.stamp({ id: 'moonpool', kind: 'moonwell', x: pool.x, y: pool.y, w: 3, h: 3, label: 'Look', action: 'msg', any: true, msg: 'A still pool that mirrors the Moonwell back home. Its water shows the sky of the other world.' });
  RV.meadow = VALE_CELLS[3];
}

// ---------- Sunfield Farms: wide fields with farmers tending them ----------
function buildFields(r) {
  const G = World.ground, O = World.obj, crops = Object.keys(CROPS);
  RV.fields = [];
  const cands = [];
  for (let y = 150; y < 250; y += 3) for (let x = 205; x < 340; x += 3) {
    let grass = 0, bad = 0;
    for (let yy = y; yy < y + 10; yy++) for (let xx = x; xx < x + 16; xx++) { const i = idx(xx, yy), g = G[i]; if (g === GND.GRASS) grass++; else if (g !== GND.FOREST) bad++; if (World.bmap[i] >= 0 || World.farm[i]) bad += 5; }
    if (!bad && grass > 140) cands.push({ x, y, d: dist(x, y, 250, 200) });
  }
  cands.sort((a, b) => a.d - b.d);
  for (const c of cands) {
    if (RV.fields.length >= 4) break;
    if (RV.fields.some(f => Math.abs(f.x - c.x) < 20 && Math.abs(f.y - c.y) < 14)) continue;
    RV.fields.push({ x0: c.x, y0: c.y, x1: c.x + 15, y1: c.y + 9 });
  }
  RV.fields.forEach((f, k) => {
    const crop = crops[(k * 2 + 1) % crops.length];
    for (let y = f.y0 - 1; y <= f.y1 + 1; y++) for (let x = f.x0 - 1; x <= f.x1 + 1; x++) {
      const i = idx(x, y), edge = y === f.y0 - 1 || y === f.y1 + 1 || x === f.x0 - 1 || x === f.x1 + 1;
      O[i] = 0;
      if (edge) { G[i] = GND.GRASS; if (!(x === f.x0 + 7 || x === f.x0 + 8)) O[i] = OB.FENCE; continue; }
      G[i] = GND.TILLED;
      if ((y - f.y0) % 2 === 0) World.crops.set(i, { id: crop, age: 1 + Math.floor(r() * CROPS[crop].days), ready: r() < 0.35 });
    }
    RV.carve([[f.x0 + 7, f.y1 + 1], [f.x0 + 7, f.y1 + 4]], 2);
    const farmers = [['human', 'Garrick'], ['halfling', 'Rosie'], ['dwarf', 'Orsa'], ['human', 'Jessa'], ['halforc', 'Varga'], ['elf', 'Faelan']];
    for (let j = 0; j < 2; j++) { const [race, name] = farmers[(k * 2 + j) % farmers.length]; addFolk({ name, race, role: 'farm', behave: 'farm', area: f, x: f.x0 + 3 + j * 8, y: f.y0 + 1 + j * 4, spd: 18 }); }
  });
}

// ---------- Sylvaran: the elf town in the giant trees ----------
const SYL_TREES = [[0, 0], [-13, -6], [13, -7], [15, 8], [-12, 9]];
function buildSylvaran(r) {
  const G = World.ground, O = World.obj;
  let cx = 528, cy = 196;
  for (let k = 0; k < 40 && G[idx(cx, cy)] !== GND.FOREST; k++) { cx -= 2; }
  RV.syl = { x: cx, y: cy };
  for (let y = cy - 20; y <= cy + 20; y++) for (let x = cx - 24; x <= cx + 24; x++) {
    if (!inb(x, y)) continue; const i = idx(x, y);
    if ((x - cx) ** 2 / 576 + (y - cy) ** 2 / 400 > 1 || blockedGround(G[i])) continue;
    if (O[i] === OB.GIANT || O[i] === OB.BUSH || O[i] === OB.BIGSHROOM || O[i] === OB.WEED) O[i] = 0;
  }
  for (const [dx, dy] of SYL_TREES) { RV.clear(cx + dx - 3, cy + dy - 2, cx + dx + 3, cy + dy + 2); const i = idx(cx + dx, cy + dy); G[i] = GND.FOREST; O[i] = OB.HOMETREE; }
  for (const [dx, dy] of SYL_TREES.slice(1)) RV.carve([[cx, cy + 2], [cx + dx, cy + dy + 2]], 2);
  O[idx(cx + 1, cy)] = 0; O[idx(cx + 1, cy + 1)] = OB.LADDERUP; // the rope ladder up the great tree
  addFolk({ name: 'Ranger Naeris', race: 'elf', role: 'canopy', behave: 'wander', area: { x0: cx - 18, y0: cy - 14, x1: cx + 18, y1: cy + 14 }, x: cx - 4, y: cy + 4 });
  addFolk({ name: 'Ranger Varis', race: 'elf', role: 'canopy', behave: 'wander', area: { x0: cx - 18, y0: cy - 14, x1: cx + 18, y1: cy + 14 }, x: cx + 6, y: cy + 3 });
  genCanopy();
}
// Up in the branches: wooden platforms around the trunks, rope bridges, and a long drop
function genCanopy() {
  const prev = { World, W, H };
  const CWd = 64, CHt = 46;
  CANOPY = newMap(CWd, CHt, 'canopy'); World = CANOPY; W = CWd; H = CHt;
  const G = World.ground, O = World.obj, cx = 32, cy = 23;
  G.fill(GND.VOID);
  const plats = SYL_TREES.map(([dx, dy]) => [cx + dx, cy + dy]);
  const bridge = (a, b) => { const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); for (let s = 0; s <= n; s++) { const x = Math.round(a[0] + (b[0] - a[0]) * s / n), y = Math.round(a[1] + (b[1] - a[1]) * s / n); for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) G[idx(x + ox, y + oy)] = GND.BRIDGE; } };
  for (const p of plats.slice(1)) bridge(plats[0], p);
  bridge(plats[1], plats[4]); bridge(plats[2], plats[3]);
  plats.forEach(([px, py], k) => {
    const rad = k === 0 ? 6.5 : 5.2;
    for (let y = py - 7; y <= py + 7; y++) for (let x = px - 8; x <= px + 8; x++) if (inb(x, y) && (x - px) ** 2 + ((y - py) * 1.15) ** 2 <= rad * rad) G[idx(x, y)] = GND.BRIDGE;
  });
  plats.forEach(([px, py], k) => {
    RV.stamp({ id: 'trunk' + k, kind: 'trunk', x: px - 1, y: py - 1, w: 2, h: 2, label: 'Great tree', action: 'msg', any: true, keepGround: true, msg: 'The trunk of a great tree, older than any kingdom.' });
    if (k > 0) RV.stamp({ id: 'elfhome' + k, kind: k % 2 ? 'elfhouse' : 'elfhouse2', x: px - 1, y: py - 5, w: 3, h: 2, door: 1, label: 'Knock', action: 'msg', keepGround: true, msg: ['An elf family\'s home. Wind chimes tinkle.', 'A treehouse full of books.', 'Herbs dry over the doorway.', 'Someone inside is playing a harp.'][k % 4] });
    for (const [ox, oy] of [[-4, 2], [4, 2]]) if (G[idx(px + ox, py + oy)] === GND.BRIDGE) O[idx(px + ox, py + oy)] = OB.LANTERN;
  });
  // Leafy clumps hang around the edges of the platforms
  for (let y = 1; y < CHt - 1; y++) for (let x = 1; x < CWd - 1; x++) {
    const i = idx(x, y);
    if (G[i] !== GND.VOID) continue;
    const nearPlat = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => G[idx(x + dx, y + dy)] === GND.BRIDGE);
    if (nearPlat && hash2(x, y, 77) < 0.45) O[i] = OB.LEAVES;
  }
  O[idx(cx + 2, cy + 3)] = OB.LADDERUP; // the way back down
  RV.canopyArrive = { x: cx + 2, y: cy + 4 };
  // The elves of Sylvaran
  const area = { x0: 0, y0: 0, x1: CWd - 1, y1: CHt - 1 };
  addFolk({ map: 'canopy', name: 'Elder Thalion', race: 'elf', role: 'canopy', behave: 'stand', x: cx - 2, y: cy + 3, quest: 'festival', look: { acc: ['ears', 'robe', 'beard'], hair: '#e8e8e8', beard: '#e8e8e8', shirt: '#3aa87a' }, lines: ['Welcome to Sylvaran, child of Fernhollow. Few ground-walkers climb so high.', 'The portal on your farm is old elf-work. It woke when you came. Interesting...', 'Moonfall sleeps beneath a mountain of rubble here. Perhaps that is for the best. For now.'] });
  addFolk({ map: 'canopy', name: 'Ilyra', race: 'elf', role: 'merchant', behave: 'stand', x: plats[1][0] + 2, y: plats[1][1] + 1, shop: 'elven' });
  for (const [k, name] of ['Aelar', 'Lirael', 'Caelum', 'Eryndel', 'Faelan'].entries()) addFolk({ map: 'canopy', name, race: 'elf', role: 'canopy', behave: 'wander', area, x: plats[(k + 1) % 5][0] + 1, y: plats[(k + 1) % 5][1] + 2 });
  World = prev.World; W = prev.W; H = prev.H;
}

// ---------- The north: climbing ropes up to the Highlands, a shrine, the collapsed cave ----------
function buildNorth(r) {
  const G = World.ground, O = World.obj;
  // The collapsed way into Moonfall Depths, beside the waterfall like in Fernhollow
  let fx = W;
  for (let x = 200; x < 290; x++) for (let y = 0; y < 100; y++) if (G[idx(x, y)] === GND.FALLS) fx = Math.min(fx, x);
  let cx = fx - 10, cy = 0;
  for (; cx > fx - 40; cx--) { cy = 0; while (cy < H - 1 && (G[idx(cx + 1, cy)] === GND.CLIFF || G[idx(cx + 1, cy)] === GND.HIGHLAND)) cy++; if ([0, 1, 2].every(k => G[idx(cx + k, cy)] !== GND.WATER && G[idx(cx + k, cy - 1)] === GND.CLIFF)) break; }
  RV.stamp({ id: 'rcave', kind: 'cavecollapsed', x: cx, y: cy - 2, w: 3, h: 2, label: 'Look', action: 'msg', any: true, keepGround: true, msg: 'The way into Moonfall Depths has caved in here. Boulders and broken beams fill the tunnel. Not today...' });
  RV.cave = { x: cx, y: cy };
  RV.carve([[cx + 1, cy + 1], [cx + 1, cy + 6], [140, 160]], 2);
  // Rope ladders up the cliff face
  RV.climbs = [];
  for (let x = 16; x < W - 16; x += 2) {
    if (RV.climbs.some(c => Math.abs(c.x - x) < 44) || Math.abs(x - fx) < 20 || Math.abs(x - cx) < 10) continue;
    for (let y = 2; y < H / 2; y++) {
      const i = idx(x, y);
      if (G[i] !== GND.CLIFF || World.cliffD[i] !== 1) continue;
      const below = G[idx(x, y + 1)], top = G[idx(x, y - CLIFF_FACE)];
      if (top !== GND.HIGHLAND || G[idx(x, y - CLIFF_FACE - 1)] !== GND.HIGHLAND || blockedGround(below) || World.bmap[idx(x, y + 1)] >= 0) break;
      if (G[idx(x - 1, y)] !== GND.CLIFF || G[idx(x + 1, y)] !== GND.CLIFF) break;
      O[i] = OB.CLIMB; O[idx(x, y - CLIFF_FACE)] = OB.CLIMBTOP;
      RV.clear(x - 1, y + 1, x + 1, y + 3); RV.clear(x - 1, y - CLIFF_FACE - 2, x + 1, y - CLIFF_FACE - 1);
      RV.climbs.push({ x, y });
      break;
    }
  }
  // A shrine at the heart of the Highlands
  let sb = null;
  for (let y = 4; y < H / 2; y++) for (let x = 180; x < 460; x++) { const i = idx(x, y); if (G[i] === GND.HIGHLAND && (!sb || World.cliffD[i] > sb.d) && RV.fits(x - 1, y - 1, 5, 5, g => g === GND.HIGHLAND)) sb = { x, y, d: World.cliffD[i] }; }
  if (sb) { RV.stamp({ id: 'shrine', kind: 'shrine', x: sb.x, y: sb.y, w: 3, h: 2, label: 'Pray', action: 'shrine', any: true, keepGround: true }); RV.shrine = sb; }
  // Tamsin's spot by the water, just east of town
  let ts = null;
  for (let rad = 0; rad < 60 && !ts; rad++) for (let y = 232 - rad; y <= 232 + rad && !ts; y++) for (let x = 212 - rad; x <= 212 + rad; x++) {
    if (!inb(x, y) || blockedGround(G[idx(x, y)]) || World.bmap[idx(x, y)] >= 0) continue;
    let wat = 0; for (let yy = y - 4; yy <= y + 4; yy++) for (let xx = x - 4; xx <= x + 4; xx++) if (G[idx(xx, yy)] === GND.WATER) wat++;
    if (wat >= 24 && G[idx(x + 1, y)] === GND.WATER) { ts = { x, y }; break; }
  }
  if (ts) {
    const at = RV.near(ts.x - 7, ts.y - 3, 5, 5, g => !blockedGround(g) && g !== GND.BRIDGE, 16);
    if (at) RV.stamp({ id: 'tamsinhut', kind: 'hut', x: at[0] + 1, y: at[1] + 1, w: 3, h: 3, door: 1, label: 'Knock', action: 'msg', msg: "Tamsin's hut." });
  }
  if (ts) { RV.clear(ts.x - 2, ts.y - 2, ts.x, ts.y + 2); RV.tamsin = ts; addFolk({ name: 'Tamsin Reedfoot', race: 'halfling', role: 'tamsin', behave: 'swimmer', x: ts.x, y: ts.y, quest: 'tamsin', look: { hair: '#c0703a', shirt: '#3a7ad8', pants: '#3f5f8a', acc: ['strawhat'] } }); }
}

// ---------- Shops of the Vale ----------
SHOPS.iron = {
  name: "Durga's Ironmongery", owner: 'folk_iron', greet: 'Planks, nails, ore. Honest goods at honest prices.',
  buys: id => ['ore', 'stone', 'darkiron', 'nails', 'plank', 'thatch', 'wood'].includes(id) || ITEMS[id].cat === 'mat', buysText: 'ore, stone and building materials',
  stock: () => [{ id: 'plank', price: 24 }, { id: 'nails', price: 10 }, { id: 'thatch', price: 20 }, { id: 'ore', price: 40 }, { id: 'stone', price: 8 }, { id: 'bomb', price: 70 }, { id: 'rope', price: 260 }],
};
SHOPS.herbs = {
  name: "Sylwen's Herbs", owner: 'folk_herbs', greet: 'Leaf, root and petal. The Vale provides.',
  buys: id => ['forage', 'crop'].includes(ITEMS[id].cat), buysText: 'forage and crops',
  stock: () => [{ id: 'salve', price: 120 }, { id: 'tonic', price: 160 }, { id: 'gsalve', price: 420 }, { id: 'glowcap', price: 90 }, { id: 'dew', price: 60 }, { id: 'dust', price: 70 }],
};
SHOPS.curios = {
  name: "Vex's Curiosities", owner: 'folk_curios', greet: 'Strange things for strange folk. I pay well for gems.', sellMul: 1.25,
  buys: id => ITEMS[id].cat === 'loot' || ['shard', 'moonpetal', 'gloom', 'pelt'].includes(id), buysText: 'gems, relics, monster loot and odd things (25% extra!)',
  stock: () => [{ id: 'shard', price: 200 }, { id: 'ruby', price: 450 }, { id: 'sapphire', price: 620 }, { id: 'charm', price: 600 }],
};
SHOPS.elven = {
  name: "Ilyra's Canopy Wares", owner: 'folk_elven', greet: 'Elven things for careful hands.',
  buys: id => ['forage'].includes(ITEMS[id].cat) || id === 'moonpetal', buysText: 'forage and moonpetals',
  stock: () => [{ id: 'elixir', price: 900 }, { id: 'gsalve', price: 380 }, { id: 'swiftboots', price: 1100 }, { id: 'amulet', price: 800 }, { id: 'glowcap', price: 80 }],
};

// ---------- Favors: Brokk's climbing kit, and Tamsin's swimming lessons ----------
const RQUESTS = {
  brokk: {
    title: "Brokk's Climbing Kit", giver: 'Brokk Ironbraid', need: { rope: 3, nails: 10, pelt: 2 },
    offer: ["Hrm? A farmer, eh? You've got the look of someone who wants to go UP.", 'The cliffs north of town lead to the Highlands: rich stone, old treasure, and things that bite.', "Nobody climbs those without proper gear. I'll make you a kit: bring me 3 Escape Ropes, 10 Iron Nails and 2 Wolf Pelts."],
    done: ['Ha! Good materials. Give me a moment...', 'There! Rope, pitons and a harness. Your very own Climbing Gear.', 'Look for the rope ladders on the cliffs north of town. Mind the crag wolves up top!'],
    after: ["How's the climbing? Don't look down. Actually, do. It's lovely.", 'The shrine at the heart of the Highlands blesses those who reach it.', 'Crag wolves hunt in packs up there. Bring salves.'],
    reward: () => { S.climbGear = true; addItem('climbgear', 1); UI.banner('Climbing Gear', 'You can now climb the rope ladders up the northern cliffs.'); },
  },
  tamsin: {
    title: "Tamsin's Swimming Lessons", giver: 'Tamsin Reedfoot', need: { fiber: 15, cap: 4 },
    offer: ["Oh, hello! Lovely day for a swim. You can't swim? At all? We'll fix that!", "Tell you what: I need fiber for a new fishing net, and Fairy Caps for lunch. Bring me 15 Fiber and 4 Fairy Caps and I'll teach you to swim."],
    done: ['Lovely! Now: kick your feet, cup your hands, and don\'t panic. There you go!', 'You can swim now! Rivers, ponds and the sea. Just stay off the waterfalls.'],
    after: ["The water's lovely today!", 'Swimming is quicker than walking the long way round. Sometimes.', 'I saw a pearl down there once. Big as an egg. Probably a rock.'],
    reward: () => { S.canSwim = true; UI.banner('You can swim!', "Walk into rivers, ponds and the sea. You can't attack or use tools while swimming."); },
  },
  pier: {
    title: 'Mending the Pier', giver: 'Harbormaster Corwin', need: { plank: 20, nails: 15 },
    offer: ["You there! Mind the third board, it's rotten. So's the fourth. And most of the rest.", "A storm chewed up the east pier and the carpenters are all off at sea. Bring me 20 Planks and 15 Iron Nails and I'll pay you handsomely."],
    done: ['Good timber, good nails. The lads will have her patched by the evening tide.', "Here's your pay, and a few Greater Salves from the ship's stores. Sailors swear by them."],
    after: ['The pier holds! Not a single sailor in the drink this week.', 'Ships from three kingdoms dock here now. All thanks to some planks.', "If you ever tire of farming, there's always work on the docks."],
    reward: () => { addGold(1500, P.x, P.y - 30); addItem('gsalve', 3); },
  },
  festival: {
    title: 'The Moonlight Festival', giver: 'Elder Thalion', need: { moonpetal: 6, glowcap: 3 },
    offer: ['Ah, a ground-walker who climbs. Welcome to Sylvaran.', 'When the moon is full we hold the Moonlight Festival, and the bridges are strung with lanterns of Moonpetal and Glowcap.', 'This year the forest has been stingy. Would you gather 6 Moonpetals and 3 Glowcaps for our lanterns?'],
    done: ['They shine like little moons. The festival will be the brightest in a hundred years.', 'Take this amulet, blessed by the Elders, and some coin for your trouble. You are welcome here always.'],
    after: ['The lanterns still glow from the festival. Look down from the bridges at night.', 'The wisps came to dance with us this year. A good omen.', 'You are a friend of Sylvaran now, ground-walker.'],
    reward: () => { addItem('amulet', 1); addGold(800, P.x, P.y - 30); },
  },
  wolves: {
    title: 'Wolves of the Highlands', giver: 'Captain Rhea', kills: { wolf: 8 }, killWhere: 'highlands',
    offer: ["Halt. Ah, you're the farmer who comes through the portal. Good arm on you?", "The crag wolves of the Highlands have grown bold. They've been coming down the cliff paths at night.", 'Thin the packs up there: 8 crag wolves. Do that and the guard will see you properly armed.'],
    done: ['Eight? You have my respect, and the thanks of Highhollow.', 'This kite shield was forged for a guard captain. You have earned it. Gold, too.'],
    after: ['Not a wolf on the cliff paths since. The night watch sleeps easy.', 'If you ever want to join the guard, there is a spear with your name on it.', 'Walk tall, friend of the guard.'],
    reward: () => { addItem('kite', 1); addGold(1200, P.x, P.y - 30); },
  },
  stew: {
    title: 'Stew for the Griffin', giver: 'Marta Hollowbrew', need: { egg: 6, carrot: 4 },
    offer: ["Welcome to the Gilded Griffin! Sit anywhere that isn't sticky.", "Bad news, love: the supply cart broke an axle and I've a tavern full of hungry sailors.", 'Bring me 6 Eggs and 4 Glimmer Carrots and I can keep the stew pot going. I pay well, and I feed better.'],
    done: ['Oh, bless you! Into the pot they go.', "There's coin for you, and a bowl of Forest Stew for the road. Several bowls. You look like you need them."],
    after: ['The stew is famous now. People come from the harbor just for a bowl.', "Lirien has been playing all night again. Tips are up!", 'Your eggs are the best in the Vale. Where do you keep those hens?'],
    reward: () => { addGold(700, P.x, P.y - 30); addItem('stew', 5); },
  },
  lute: {
    title: "Lirien's Lost Lute", giver: 'Lirien', need: { lute: 1 },
    offer: ['*sigh* A bard without a lute is just a person who hums.', 'I was playing for the wisps on the Moonlit Meadow, over the bridge east of town, when a storm rolled in and I ran for it. I left my lute behind!', 'Would you find it? It should be lying somewhere in the meadow. Mind the wisps.'],
    done: ['My lute! Not a scratch. You wonderful, wonderful person.', "Here, take my traveling boots. A bard's feet are swift, but I think I'll stay put a while now. And some coin, from my tips."],
    after: ['♪ Oh the farmer came through the portal glow... ♪ It is a work in progress.', 'Requests? I know three songs. Four if you count the sad version of the first one.', 'Marta lets me sleep upstairs if I play every night. Best deal in the Vale.'],
    onAccept: () => placeLute(),
    reward: () => { addItem('swiftboots', 1); addGold(900, P.x, P.y - 30); },
  },
  moonlamp: {
    title: 'The Moon Lamp', giver: 'Sister Aurelia', need: { shard: 3, moonpetal: 2 },
    offer: ['Peace be with you, traveler. Welcome to the Temple of the Moon.', "The great lamp above our altar has gone dark. It needs Aether Shards for its heart and Moonpetals for its glow.", 'Bring me 3 Aether Shards and 2 Moonpetals, and the Moon will remember your kindness.'],
    done: ['The lamp burns again. Do you feel it? The Moon has blessed you.', 'Your heart is stronger now: 15 more health, for as long as you live.'],
    after: ['The Moon Lamp has not flickered since. Come and pray whenever you like.', 'May your harvests be heavy and your roads short.', 'Even the guards come to sit in its light.'],
    reward: () => { S.bonusHp = (S.bonusHp || 0) + 15; recalcStats(); S.hp = S.maxHp; UI.banner('Blessing of the Moon', '+15 max health, for good.'); },
  },
};
// Kill favors: crag wolves slain in the Highlands count towards Captain Rhea's
function onRealmKill(e) {
  if (!S.rq) return;
  for (const [id, q] of Object.entries(RQUESTS)) {
    if (S.rq[id] !== 'active' || !q.kills || !(e.kind in q.kills) || (q.killWhere && !e.high)) continue;
    S.rqKills = S.rqKills || {}; S.rqKills[id] = (S.rqKills[id] || 0) + 1;
    const n = S.rqKills[id], need = q.kills[e.kind];
    if (n <= need) floatText(e.x, e.y - 22, `${Math.min(n, need)}/${need}`, '#ffe58a');
    if (n === need) UI.toast(`${q.title}: done! Go back to ${q.giver}.`, 'scroll');
  }
}
// Lirien's lute lies somewhere on the Moonlit Meadow once you agree to look for it
function placeLute() {
  if (countItem('lute') || !AETHER) return;
  for (let i = 0; i < AETHER.obj.length; i++) if (AETHER.obj[i] === OB.LUTE) return;
  const r = mulberry32(S.day * 7 + 3);
  for (let k = 0; k < 400; k++) {
    const c = VALE_CELLS[3], x = c.x + 12 + Math.floor(r() * (c.w - 24)), y = c.y + 8 + Math.floor(r() * (c.h - 24)), i = x + y * AETHER.W;
    if (blockedGround(AETHER.ground[i]) || AETHER.obj[i]) continue;
    AETHER.obj[i] = OB.LUTE; RV.lute = [x, y]; return;
  }
}
function pickUpLute(i) { World.obj[i] = 0; addItem('lute', 1); Sound.play('quest'); UI.toast("Lirien's lute! A little damp, but it still plays. Take it back to the Gilded Griffin."); }
const questReady = (id) => { const q = RQUESTS[id]; return Object.entries(q.need || {}).every(([k, n]) => countItem(k) >= n) && Object.entries(q.kills || {}).every(([, n]) => ((S.rqKills || {})[id] || 0) >= n); };
const needText = (q, id) => [...Object.entries(q.need || {}).map(([k, n]) => `${n} ${ITEMS[k].name} (you have ${countItem(k)})`),
  ...Object.entries(q.kills || {}).map(([k, n]) => `${n} ${k === 'wolf' ? 'crag wolves' : k} slain in the ${q.killWhere || 'wild'} (so far ${Math.min(n, ((S.rqKills || {})[id || Object.keys(RQUESTS).find(j => RQUESTS[j] === q)] || 0))})`)].join(', ');
const giveText = q => Object.entries(q.need || {}).map(([id, n]) => `${n} ${ITEMS[id].name}`).join(', ');
function questLabel(id) {
  const st = (S.rq || {})[id], q = RQUESTS[id];
  if (!st) return 'Talk (!)';
  if (st === 'active' && questReady(id)) return q.need ? 'Give items' : 'Report back';
  return 'Talk';
}
function runQuest(f) {
  S.rq = S.rq || {};
  const q = RQUESTS[f.quest], st = S.rq[f.quest], who = { name: q.giver, portrait: folkPortrait(f) };
  if (st === 'done') { UI.say(who, [q.after[(dayKey() + (f.talkN = (f.talkN || 0) + 1)) % q.after.length]]); return; }
  if (!st) { UI.say(who, q.offer, () => UI.confirm(`Help ${q.giver.split(' ')[0]}? (${q.title})`, [{ label: 'Accept', run: () => { S.rq[f.quest] = 'active'; if (q.onAccept) q.onAccept(); Sound.play('quest'); UI.toast(`New favor: ${q.title}. It's in Bag → Journal.`, 'scroll'); } }, { label: 'Not now', cancel: true }])); return; }
  if (q.onAccept) q.onAccept(); // (puts back anything a favor needs, e.g. after loading an old save)
  if (!questReady(f.quest)) { UI.say(who, [`Still need: ${needText(q, f.quest)}.`]); return; }
  const finish = () => { for (const [id, n] of Object.entries(q.need || {})) removeItem(id, n); S.rq[f.quest] = 'done'; Sound.play('quest'); attrXP('cha', XP_SOURCES.quest[1]); UI.say(who, q.done, () => q.reward()); };
  if (!q.need) { finish(); return; }
  UI.confirm(`Give ${q.giver.split(' ')[0]} ${giveText(q)}?`, [
    { label: 'Give', run: finish },
    { label: 'Not yet', cancel: true },
  ]);
}

// ---------- Travelling: through the portal, and up into the trees ----------
function setMap(m) { World = m; W = m.W; H = m.H; P.area = 0; } // (the cell you're in is worked out again)
function flashFade() { const fade = document.getElementById('fade'); fade.classList.add('on'); setTimeout(() => fade.classList.remove('on'), 300); }
function enterRealm() {
  if (inDungeon() || inRealm()) return;
  const first = !AETHER;
  if (first) genAether();
  collectDrops(); enemies = []; shots = []; parts = []; critters = []; motes = [];
  setMap(AETHER);
  P.x = (RV.arrive.x + 1) * TS; P.y = (RV.arrive.y + 3) * TS + 12; P.dir = 0; P.kx = P.ky = 0;
  snapCamera(); flashFade(); Sound.play('magic');
  UI.banner('The Aether Vale', S.realmSeen ? '' : 'Beyond the portal, the land you know... and yet not.');
  S.realmSeen = true;
}
function leaveRealm(quiet) {
  if (!inRealm()) return;
  collectDrops(); enemies = []; shots = []; parts = []; critters = []; motes = [];
  setMap(OVERWORLD);
  P.x = (PORTAL.x + 1) * TS; P.y = (PORTAL.y + 3) * TS + 12; P.dir = 0; P.kx = P.ky = 0;
  syncTame(); snapCamera();
  if (!quiet) { flashFade(); Sound.play('magic'); UI.toast('You step back onto your farm.'); }
}
function enterCanopy() {
  setMap(CANOPY); enemies = []; shots = []; critters = []; motes = [];
  P.x = RV.canopyArrive.x * TS + 8; P.y = RV.canopyArrive.y * TS + 12; P.dir = 0;
  snapCamera(); flashFade(); Sound.play('roll'); UI.banner('Sylvaran', 'The elf town in the branches');
}
function leaveCanopy() {
  setMap(AETHER); enemies = []; critters = []; motes = [];
  P.x = (RV.syl.x + 1) * TS + 8; P.y = (RV.syl.y + 2) * TS + 12; P.dir = 0;
  snapCamera(); flashFade(); Sound.play('roll');
}
// Loading a save made in the Vale
function restoreRealm(at, p) {
  if (!AETHER) genAether();
  setMap(at === 'canopy' && CANOPY ? CANOPY : AETHER);
  critters = []; enemies = [];
  P.x = p.x; P.y = p.y; P.dir = p.dir || 0;
  if (!boxFree(P.x, P.y)) { P.x = (RV.arrive.x + 1) * TS; P.y = (RV.arrive.y + 3) * TS + 12; }
  snapCamera();
}
function climbUp(x, y) {
  if (!S.climbGear) { Sound.play('error'); UI.toast('The cliff is too sheer to climb bare-handed. Brokk Ironbraid in Highhollow makes climbing gear.'); return; }
  P.x = x * TS + 8; P.y = (y - CLIFF_FACE - 1) * TS + 12; P.dir = 0; P.kx = P.ky = 0;
  snapCamera(); flashFade(); Sound.play('roll');
  if (!S.seenHighlands) { S.seenHighlands = true; UI.banner('The Highlands', 'Fierce beasts, rich stone and old treasure. Climb down by the rope anchors.'); }
}
function climbDown(x, y) {
  P.x = x * TS + 8; P.y = (y + CLIFF_FACE + 1) * TS + 12; P.dir = 1; P.kx = P.ky = 0;
  snapCamera(); flashFade(); Sound.play('roll');
}
function shrineBlessing() {
  if (!S.shrineFirst) {
    S.shrineFirst = true; S.gold += 2500; addItem('shard', 5); addLuck(PROG.luck.bump.shrine); // a shrine's blessing: a little Luck, for good
    Sound.play('fanfare'); UI.banner('Blessing of the Highlands', 'The shrine grants you 2,500g, 5 Aether Shards, and its light each day.');
  }
  if (S.shrineDay === dayKey()) { UI.toast('The shrine glows softly. Come back tomorrow for its blessing.'); return; }
  S.shrineDay = dayKey(); S.hp = S.maxHp; S.energy = S.maxEnergy; S.sta = S.maxSta;
  Sound.play('magic'); burst(P.x, P.y - 12, '#6fe3c8', 20); UI.toast('The shrine\'s light restores your health and energy.');
}
function templeBlessing() {
  if (S.templeDay === dayKey()) { UI.toast('The priests smile. "One blessing a day, friend."'); return; }
  S.templeDay = dayKey(); S.hp = S.maxHp;
  Sound.play('magic'); burst(P.x, P.y - 12, '#c8a8ff', 16); UI.toast('The Temple of the Moon blesses you. Health restored.');
}

// ---------- Zones ----------
function realmZone(x, y) {
  if (World === CANOPY) return 'canopy';
  const g = gAt(x, y);
  if (g === GND.WATER || g === GND.SAND || g === GND.BRIDGE) return 'lake';
  const c = World.cells && World.cells[areaAt(x, y)];
  if (!c) return 'wild';
  if (c.id === 'town') return 'town';
  if (c.id === 'glade') return 'glade';
  return 'meadow'; // the Moonlit Meadow: wild, with wisps after dark
}

// ---------- Townsfolk at work ----------
function folkFree(f, x, y) {
  for (const [px, py] of [[x - 4, y - 4], [x + 3, y - 4], [x - 4, y - 1], [x + 3, y - 1]]) {
    const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
    if (!inb(tx, ty)) return false;
    const g = gAt(tx, ty);
    if (f.swim && g === GND.WATER) continue;
    if (blockedGround(g)) return false;
    const o = oAt(tx, ty);
    if (o && OBJ_INFO[o].solid) return false;
  }
  return true;
}
function folkMove(f, tx, ty, dt) {
  const dx = tx - f.px, dy = ty - f.py, m = Math.hypot(dx, dy);
  if (m < 1.5) { f.moving = false; return 'arrived'; }
  const sp = f.spd * dt, mx = dx / m * Math.min(sp, m), my = dy / m * Math.min(sp, m), ox = f.px, oy = f.py;
  if (folkFree(f, f.px + mx, f.py)) f.px += mx;
  if (folkFree(f, f.px, f.py + my)) f.py += my;
  f.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
  f.moving = true; f.animT += dt * 6; f.frame = Math.floor(f.animT) % 4;
  if (f.px === ox && f.py === oy) { f.moving = false; f.stuck = (f.stuck || 0) + dt; return 'blocked'; }
  f.stuck = 0;
  return 'moving';
}
const tilePx = ([x, y]) => [x * TS + 8, y * TS + 12];
function randomTileIn(f, a, ok) {
  for (let k = 0; k < 12; k++) {
    const x = Math.floor(f.px / TS) + ri(-8, 8), y = Math.floor(f.py / TS) + ri(-6, 6);
    if (x < a.x0 || y < a.y0 || x > a.x1 || y > a.y1 || !inb(x, y)) continue;
    const g = gAt(x, y), o = oAt(x, y);
    if (blockedGround(g) || (o && OBJ_INFO[o].solid) || (ok && !ok(g))) continue;
    return [x, y];
  }
  return null;
}
function updateFolk(dt) {
  folkSchedule(dt);
  for (const f of folk) {
    if (f.hidden || f.map !== folkMapNow() || dist(f.px, f.py, P.x, P.y) > 44 * TS) continue;
    if (f.goingHome) { // walking home for the night
      const t = tilePx(f.homeDoor), res = folkMove(f, ...t, dt);
      if (res === 'arrived' || (f.stuck || 0) > 2) { f.hidden = true; f.goingHome = false; f.carry = false; f.swim = false; }
      continue;
    }
    if (f.pause > 0) { f.pause -= dt; f.moving = false; f.frame = 0; continue; }
    switch (f.behave) {
      case 'stand': f.pause = 3 + Math.random() * 4; f.dir = [0, 0, 2, 3][Math.floor(Math.random() * 4)]; break;
      case 'wander':
        if (!f.tgt) { const t = randomTileIn(f, f.area); if (t) f.tgt = tilePx(t); else { f.tgt = tilePx([(f.area.x0 + f.area.x1) >> 1, (f.area.y0 + f.area.y1) >> 1]); } break; }
        if (folkMove(f, ...f.tgt, dt) !== 'moving') { f.tgt = null; f.pause = 1 + Math.random() * 4; }
        break;
      case 'patrol': case 'haul': {
        const t = tilePx(f.route[f.wi]), res = folkMove(f, ...t, dt);
        if (res === 'arrived' || (f.stuck || 0) > 1.5) {
          if (res !== 'arrived') { f.px = t[0]; f.py = t[1]; f.stuck = 0; }
          if (f.behave === 'haul') { f.carry = f.wi === 0; f.pause = 1.2; } else f.pause = 1.5 + Math.random();
          f.wi = (f.wi + 1) % f.route.length;
        }
        break;
      }
      case 'farm':
        if (f.workT > 0) { f.workT -= dt; f.moving = false; f.frame = 0; break; }
        if (!f.tgt) { const t = randomTileIn(f, f.area, g => g === GND.TILLED); f.tgt = t ? tilePx(t) : tilePx([(f.area.x0 + f.area.x1) >> 1, f.area.y0 + 1]); break; }
        if (folkMove(f, ...f.tgt, dt) !== 'moving') { f.tgt = null; f.workT = 2.5; f.tool = Math.random() < 0.5 ? 'hoe' : 'can'; f.dir = Math.random() < 0.5 ? 0 : 3; }
        break;
      case 'swimmer': updateTamsin(f, dt); break;
    }
  }
}
// Tamsin fishes from the bank, wades in for a swim, dives, and comes back
function updateTamsin(f, dt) {
  f.t = (f.t || 0) - dt;
  const home = tilePx([RV.tamsin.x, RV.tamsin.y]);
  if (!f.st) { f.st = 'fish'; f.t = 10; }
  if (f.st === 'fish') { f.dir = 3; f.moving = false; f.frame = 0; if (f.t <= 0) { f.st = 'swim'; f.swim = true; f.t = 14; f.tgt = null; } return; }
  if (f.st === 'swim') {
    if (Math.random() < dt * 0.15) { f.st = 'dive'; f.t = 1.6; burst(f.px, f.py - 4, '#a8d4f5', 10); Sound.play('water'); return; }
    if (!f.tgt) { const t = randomTileIn(f, { x0: RV.tamsin.x - 1, y0: RV.tamsin.y - 6, x1: RV.tamsin.x + 9, y1: RV.tamsin.y + 6 }, g => g === GND.WATER); f.tgt = t ? tilePx(t) : home; }
    if (folkMove(f, ...f.tgt, dt) !== 'moving') f.tgt = null;
    if (f.t <= 0) { f.st = 'return'; f.tgt = home; }
    return;
  }
  if (f.st === 'dive') { f.moving = false; if (f.t <= 0) { f.st = 'swim'; burst(f.px, f.py - 4, '#a8d4f5', 10); } return; }
  if (f.st === 'return') { if (folkMove(f, ...home, dt) !== 'moving' || f.t < -8) { f.px = home[0]; f.py = home[1]; f.st = 'fish'; f.swim = false; f.t = 12; } }
}
const inWaterAt = (x, y) => gAt(Math.floor(x / TS), Math.floor((y - 2) / TS)) === GND.WATER;
function drawFolk(g, f) {
  if (f.st === 'dive') { g.strokeStyle = 'rgba(220,240,255,.7)'; g.beginPath(); g.ellipse(Math.round(f.px), Math.round(f.py) - 2, 5 + Math.sin(clock * 8) * 2, 2, 0, 0, Math.PI * 2); g.stroke(); return; }
  const img = f.frames[f.dir][f.moving ? f.frame : 0], x = Math.round(f.px), y = Math.round(f.py), h = img.height;
  if (f.swim && inWaterAt(f.px, f.py)) {
    const bob = Math.round(Math.sin(clock * 3 + f.px) * 1);
    g.drawImage(img, 0, 0, 16, h - 12, x - 8, y - h + 13 + bob, 16, h - 12);
    g.strokeStyle = 'rgba(220,240,255,.75)'; g.beginPath(); g.ellipse(x, y - 1 + bob, 7, 2, 0, 0, Math.PI * 2); g.stroke();
    return;
  }
  g.drawImage(SPR.shadow, x - 6, y - 2);
  g.drawImage(img, x - 8, y - h + 1);
  if (f.carry) g.drawImage(SPR.crate1, x - 5, y - h - 7);
  if (f.workT > 0 && ICONS[f.tool]) { g.save(); g.translate(x + 4, y - 12); g.rotate(Math.sin(clock * 7) * 0.7 - 0.4); g.drawImage(ICONS[f.tool], -2, -13); g.restore(); }
  if (f.st === 'fish') { // rod, line and bobber
    const bx = x + 26, by = y - 3 + Math.round(Math.sin(clock * 2) * 1);
    g.strokeStyle = '#8a5a34'; g.beginPath(); g.moveTo(x + 4, y - 12); g.lineTo(x + 16, y - 26); g.stroke();
    g.strokeStyle = 'rgba(240,240,240,.7)'; g.beginPath(); g.moveTo(x + 16, y - 26); g.lineTo(bx, by); g.stroke();
    g.fillStyle = '#e0302a'; g.fillRect(bx - 1, by - 1, 3, 3); g.fillStyle = '#ffffff'; g.fillRect(bx - 1, by - 2, 3, 1);
  }
}
function folkInteract(fx, fy) {
  if (!folkMapNow()) return null;
  let best = null, bd = 18;
  for (const f of folk) { if (f.map !== folkMapNow() || f.st === 'dive' || f.hidden) continue; const d = dist(fx, fy, f.px, f.py - 8); if (d < bd) { bd = d; best = f; } }
  if (!best) return null;
  const f = best;
  return { label: f.shop ? `Shop (${f.name})` : f.quest ? questLabel(f.quest) : `Talk to ${f.name}`, x: f.px, y: f.py - 30, run: () => {
    const dx = P.x - f.px, dy = P.y - f.py;
    f.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0); f.pause = 4; f.moving = false;
    if (f.shop) { SHOPS[f.shop].owner = 'folk_' + f.shop; PORTRAIT_URL['folk_' + f.shop] = folkPortrait(f); Sound.play('ok'); UI.openShop(f.shop); return; }
    if (f.quest) { runQuest(f); return; }
    f.talkN = (f.talkN || 0) + 1;
    UI.say({ name: `${f.name} · ${RACE_NAME[f.race]}`, portrait: folkPortrait(f) }, [f.lines[(dayKey() * 3 + f.talkN) % f.lines.length]]);
  } };
}

// ---------- Will-o'-wisps and magic in the air ----------
const MOTE_COLS = ['#8ab8ff', '#c8a8ff', '#6fe3c8', '#ffe58a'];
function updateRealm(dt) {
  updateFolk(dt);
  // Wisps drift among the trees of the forests (and around the canopy), shy of people
  moteT -= dt;
  const z = zoneAt(Math.floor(P.x / TS), Math.floor(P.y / TS)), magic = ['forest', 'woods', 'sylvaran', 'canopy', 'glade', 'meadow'].includes(z);
  if (moteT <= 0) {
    moteT = 0.5;
    if (magic && motes.length < (z === 'glade' ? 6 : 16)) {
      const a = Math.random() * Math.PI * 2, rr = (4 + Math.random() * 10) * TS;
      motes.push({ x: P.x + Math.cos(a) * rr, y: P.y + Math.sin(a) * rr - 10, vx: 0, vy: 0, t: 0, life: 15 + Math.random() * 20, c: MOTE_COLS[Math.floor(Math.random() * 4)], ph: Math.random() * 6 });
    }
  }
  for (const m of motes) {
    m.t += dt;
    m.vx += (Math.random() - 0.5) * 40 * dt + Math.cos(clock * 0.7 + m.ph) * 6 * dt; m.vy += (Math.random() - 0.5) * 40 * dt + Math.sin(clock * 0.9 + m.ph) * 6 * dt;
    const d = dist(m.x, m.y, P.x, P.y - 10);
    if (d < 30) { m.vx += (m.x - P.x) / d * 120 * dt; m.vy += (m.y - P.y + 10) / d * 120 * dt; }
    const sp = Math.hypot(m.vx, m.vy), max = d < 30 ? 60 : 16; if (sp > max) { m.vx *= max / sp; m.vy *= max / sp; }
    m.x += m.vx * dt; m.y += m.vy * dt;
    if (Math.random() < dt * 2) parts.push({ x: m.x, y: m.y, vx: 0, vy: 6, g: 0, life: 0.6, t: 0, c: m.c, s: 1 });
  }
  motes = motes.filter(m => m.t < m.life && dist(m.x, m.y, P.x, P.y) < 22 * TS);
  // Sparkles drift up from the magical forests
  if (magic && Math.random() < dt * 6) parts.push({ x: cam.x + Math.random() * VW, y: cam.y + VH * (0.3 + Math.random() * 0.7), vx: (Math.random() - 0.5) * 6, vy: -8 - Math.random() * 8, g: 0, life: 2.5, t: 0, c: MOTE_COLS[Math.floor(Math.random() * 4)], s: 1 });
}
function drawRealmTop(g) {
  for (const m of motes) {
    const a = Math.min(1, m.t, m.life - m.t) * (0.75 + 0.25 * Math.sin(clock * 4 + m.ph)), x = Math.round(m.x), y = Math.round(m.y + Math.sin(clock * 2 + m.ph) * 3);
    g.globalAlpha = a * 0.3; g.fillStyle = m.c; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
    g.globalAlpha = a * 0.8; g.fillRect(x - 1, y - 1, 3, 3); g.globalAlpha = a; g.fillStyle = '#ffffff'; g.fillRect(x, y, 1, 1);
  }
  g.globalAlpha = 1;
}
function realmLights(lights) {
  for (const m of motes) lights.push([m.x, m.y, 30, m.c]);
}
function realmDrawables(list) {
  for (const f of folk) if (f.map === folkMapNow() && !f.hidden && Math.abs(f.px - P.x) < VW && Math.abs(f.py - P.y) < VH) list.push({ y: f.py, k: 9, fn: g => drawFolk(g, f) });
}
