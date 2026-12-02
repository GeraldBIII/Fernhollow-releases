'use strict';
// ---------- Interiors: step inside the buildings ----------
// Walk up to a building's door (or any coop) and choose Enter. Every kind of building has its own
// floor plan: homes have a bedroom and a kitchen (or one cozy room), shops have counters (buy at the
// counter), the smithy has its furnace and anvil, the tavern its bar and tables, and so on.
// Interiors are made when you first step in. Walk out through the door at the bottom.
const INTERIOR_OF = {
  farmhouse: 'home', seedshop: 'seedshop', apothecary: 'apothecary', forge: 'smithy', elderhouse: 'elder', cottage: 'cottage',
  mushhouse: 'mushroom', barn: 'barn', witchhut: 'witch', rh0: 'house', rh1: 'house', rh2: 'house', rh3: 'house', rh4: 'house', rh5: 'house',
  tavern: 'tavern', temple: 'temple', bar: 'tavern', seedstore: 'seedshop', clinic: 'apothecary', tailor: 'tailor', store: 'store', warehouse: 'warehouse',
  workshop: 'smithy', redhouse: 'cottage', tallhouse: 'house', townhall: 'elder',
  v_tavern: 'tavern', v_temple: 'temple', v_barracks: 'barracks', v_harbor: 'harbor', v_home0: 'house', v_home1: 'house', v_home2: 'house', v_home3: 'house', v_home4: 'house', v_home5: 'house', barracks: 'barracks', dwarfhouse: 'dwarf', harbormaster: 'harbor', elfhouse: 'elfhome', elfhouse2: 'elfhome', hut: 'hut',
};
const INTERIOR_NAMES = {
  home: 'Your farmhouse', seedshop: "Thistle's Seed Shop", apothecary: "Mirabel's Apothecary", smithy: "Bram's Smithy", elder: "Elder Oswin's house", cottage: 'The empty cottage',
  mushroom: "Lumi's house", barn: "Marigold's barn", witch: "Nettle's hut", house: 'A house', tavern: 'The Gilded Griffin', temple: 'Temple of the Moon', barracks: 'The barracks',
  tailor: "Ingrid's Tailor", store: "Halvard's General Store", warehouse: 'The dock warehouse',
  dwarf: "Brokk's house", harbor: "Harbormaster's office", elfhome: 'An elf home', hut: "Tamsin's hut", mycoop: 'Your coop', rcoop: "Marigold's hen house",
};
// Wall and floor styles
const ISTYLE = {
  wood: { face: '#c8a878', trim: '#8a5a34', top: '#3a2a1e', floor: '#a87a4a', board: '#8a5a34' },
  shop: { face: '#b8c8a0', trim: '#6a7a4a', top: '#2a3020', floor: '#a87a4a', board: '#8a5a34' },
  mystic: { face: '#6a5a8a', trim: '#3a2a5a', top: '#1a1428', floor: '#5a4a6a', board: '#3a2e4a' },
  stone: { face: '#8a8298', trim: '#5a5468', top: '#24202e', floor: '#7a7488', board: '#5a5468', stone: true },
  temple: { face: '#e8e4f0', trim: '#9a8ab8', top: '#3a3448', floor: '#c8c0d8', board: '#a8a0b8', stone: true },
  tavern: { face: '#a86a3a', trim: '#6b4429', top: '#2a1a12', floor: '#8a5a34', board: '#6b4429' },
  straw: { face: '#a8743e', trim: '#6b4429', top: '#2a1a12', floor: '#d8b060', board: '#b8903a', straw: true },
  barn: { face: '#b8402e', trim: '#f0ead8', top: '#2a1a12', floor: '#d8b060', board: '#b8903a', straw: true },
  moss: { face: '#4a5a3a', trim: '#2a3a2a', top: '#121a12', floor: '#5a4a3a', board: '#3a2e22' },
  elf: { face: '#3aa87a', trim: '#8a6a3a', top: '#123a2a', floor: '#c08a50', board: '#8a6a3a' },
};
const INTERIORS = new Map();
let INT_RET = null; // where you came in from

// ---------- Furniture art ----------
function buildInteriorStatic() {
  const F = SPR.furn = {};
  F[OB.BED] = outlined(mk(16, 26, g => { R(g, '#6b4429', 1, 0, 14, 4); R(g, '#8a5a34', 1, 0, 14, 1); R(g, '#f0ead8', 2, 4, 12, 6); R(g, '#ffffff', 3, 5, 5, 3); R(g, '#c0503a', 2, 10, 12, 14); for (let y = 12; y < 24; y += 4) for (let x = 2; x < 14; x += 4) R(g, '#e8a050', x + ((y >> 2) % 2) * 2, y, 2, 2); R(g, '#6b4429', 1, 24, 14, 2); }));
  F[OB.TABLE] = outlined(mk(16, 18, g => { R(g, '#a8743e', 1, 2, 14, 9); R(g, '#c08a50', 1, 2, 14, 2); R(g, '#6b4429', 2, 11, 2, 7); R(g, '#6b4429', 12, 11, 2, 7); R(g, '#f0ead8', 5, 3, 6, 4); R(g, '#e0302a', 6, 4, 2, 2); }));
  F[OB.CHAIR] = outlined(mk(16, 16, g => { R(g, '#8a5a34', 4, 1, 8, 7); R(g, '#a8743e', 5, 2, 6, 5); R(g, '#8a5a34', 3, 8, 10, 3); R(g, '#6b4429', 4, 11, 2, 5); R(g, '#6b4429', 10, 11, 2, 5); }));
  F[OB.STOVE] = outlined(mk(16, 22, g => { R(g, '#3a3448', 1, 4, 14, 18); R(g, '#5a5468', 1, 4, 14, 2); R(g, '#1a1424', 4, 12, 8, 6); R(g, '#ff8a2a', 5, 14, 6, 3); R(g, '#3a3448', 10, 0, 3, 5); R(g, '#9aa2b4', 3, 6, 4, 2); }));
  F[OB.COUNTER] = outlined(mk(16, 18, g => { R(g, '#8a5a30', 0, 4, 16, 14); R(g, '#a8743e', 0, 4, 16, 3); R(g, '#6a4222', 0, 12, 16, 1); R(g, '#e7b85a', 6, 1, 4, 3); }));
  F[OB.SHELF] = mk(16, 16, g => { for (const y of [4, 10]) { R(g, '#6b4429', 1, y + 4, 14, 2); for (let x = 2; x < 14; x += 3) R(g, ['#e0406a', '#6fe3c8', '#e7b85a', '#9a6aff'][(x + y) % 4], x, y, 2, 4); } });
  F[OB.BARREL] = outlined(mk(16, 18, g => { R(g, '#8a5a34', 3, 2, 10, 16); R(g, '#a8743e', 4, 2, 3, 16); R(g, '#5a5468', 3, 5, 10, 1); R(g, '#5a5468', 3, 14, 10, 1); R(g, '#6b4429', 4, 2, 8, 2); }));
  F[OB.RUG] = mk(16, 16, g => { R(g, '#8a3a4a', 1, 2, 14, 12); R(g, '#c0503a', 2, 3, 12, 10); R(g, '#e7b85a', 4, 5, 8, 6); R(g, '#8a3a4a', 6, 7, 4, 2); });
  F[OB.FIREPLACE] = outlined(mk(16, 24, g => { R(g, '#8a8298', 0, 2, 16, 22); R(g, '#6a6478', 0, 2, 16, 3); R(g, '#1a1424', 3, 10, 10, 14); R(g, '#ff8a2a', 4, 16, 8, 8); R(g, '#ffd04a', 6, 18, 4, 6); R(g, '#6b4429', 4, 22, 8, 2); }));
  F[OB.CAULDRON] = outlined(mk(16, 16, g => { disc(g, 8, 10, 6, '#2a2834'); R(g, '#3a3848', 2, 6, 12, 2); disc(g, 8, 6, 5, '#5fbf4a'); R(g, '#9ae87a', 6, 5, 2, 1); R(g, '#9ae87a', 10, 4, 1, 1); R(g, '#3a3848', 3, 14, 2, 2); R(g, '#3a3848', 11, 14, 2, 2); }));
  F[OB.PEW] = outlined(mk(16, 14, g => { R(g, '#8a5a34', 0, 2, 16, 5); R(g, '#a8743e', 0, 2, 16, 1); R(g, '#a8743e', 0, 7, 16, 3); R(g, '#6b4429', 1, 10, 2, 4); R(g, '#6b4429', 13, 10, 2, 4); }));
  F[OB.MALTAR] = outlined(mk(16, 22, g => { R(g, '#d8d0e8', 1, 8, 14, 14); R(g, '#b8b0c8', 1, 8, 14, 2); R(g, '#9a6aff', 3, 12, 10, 2); disc(g, 8, 4, 4, '#e7b85a'); disc(g, 10, 3, 3, '#d8d0e8'); }));
  F[OB.BUNK] = outlined(mk(16, 28, g => { R(g, '#6b4429', 1, 0, 2, 28); R(g, '#6b4429', 13, 0, 2, 28); for (const y of [2, 15]) { R(g, '#f0ead8', 3, y, 10, 3); R(g, '#3f5f9a', 3, y + 3, 10, 7); R(g, '#6b4429', 1, y + 10, 14, 2); } }));
  F[OB.HAY] = outlined(mk(16, 16, g => { disc(g, 8, 10, 6, '#d8b060'); disc(g, 8, 8, 5, '#e8c870'); for (let k = 0; k < 6; k++) line(g, '#b8903a', 3 + k * 2, 6 + (k % 3), 4 + k * 2, 13); }));
  F[OB.BOOKCASE] = mk(16, 16, g => { R(g, '#6b4429', 0, 0, 16, 16); for (const y of [2, 8]) for (let x = 1; x < 15; x += 2) R(g, ['#c0503a', '#3f6aa8', '#5fbf4a', '#e7b85a', '#9a6aff'][(x * 3 + y) % 5], x, y, 2, 5); R(g, '#4a2e1c', 0, 7, 16, 1); R(g, '#4a2e1c', 0, 13, 16, 3); });
  F[OB.PLANT] = outlined(mk(16, 18, g => { R(g, '#c0703a', 4, 11, 8, 7); R(g, '#a8582a', 4, 11, 8, 2); disc(g, 8, 6, 5, '#3f8f45'); disc(g, 6, 5, 3, '#5fbf4a'); disc(g, 11, 7, 2, '#5fbf4a'); }));
  F[OB.WARDROBE] = outlined(mk(16, 26, g => { R(g, '#8a5a34', 1, 0, 14, 26); R(g, '#a8743e', 2, 2, 5, 22); R(g, '#a8743e', 9, 2, 5, 22); R(g, '#e7b85a', 7, 12, 1, 2); R(g, '#e7b85a', 8, 12, 1, 2); }));
  F[OB.IANVIL] = SPR.st_anvil; F[OB.IFURNACE] = outlined(mk(16, 24, g => { R(g, '#5a5468', 0, 4, 16, 20); R(g, '#6a6478', 0, 4, 16, 3); R(g, '#1a1424', 3, 10, 10, 10); R(g, '#ff8a2a', 4, 12, 8, 8); R(g, '#ffd04a', 6, 15, 4, 5); R(g, '#4a4458', 5, 0, 6, 5); }));
  F[OB.WINDOW] = mk(16, 16, g => { R(g, '#6b4429', 2, 2, 12, 11); R(g, '#9fd4ff', 3, 3, 10, 9); R(g, '#e8f6ff', 4, 4, 3, 3); R(g, '#6b4429', 7, 3, 2, 9); R(g, '#6b4429', 3, 7, 10, 1); R(g, '#c0503a', 1, 2, 2, 12); R(g, '#c0503a', 13, 2, 2, 12); });
  F[OB.SACK] = outlined(mk(16, 16, g => { disc(g, 8, 10, 5, '#c8a878'); R(g, '#a88a5a', 5, 3, 6, 4); R(g, '#6b4429', 5, 6, 6, 1); R(g, '#5fbf4a', 7, 9, 2, 2); }));
  F[OB.RACK] = mk(16, 16, g => { R(g, '#6b4429', 1, 3, 14, 2); line(g, '#c8ccd6', 4, 5, 4, 15); line(g, '#c8ccd6', 8, 5, 8, 13); R(g, '#8a5a34', 11, 5, 2, 10); R(g, '#9aa2b4', 10, 5, 4, 3); });
  F[OB.LUTE] = outlined(mk(16, 16, g => { disc(g, 6, 10, 4, '#c08a50'); disc(g, 6, 10, 1, '#3a2418'); line(g, '#8a5a34', 8, 8, 14, 2); R(g, '#e7b85a', 13, 1, 3, 2); }));
  // Nettle's crooked hut, and a little hut for Tamsin by the water
  SPR.bld.witchhut = outlined(mk(64, 72, g => {
    R(g, '#4a5a3a', 6, 34, 52, 38); for (let y = 38; y < 72; y += 5) R(g, '#3a4a2a', 6, y, 52, 1);
    for (let y = 6; y < 38; y++) { const t = (y - 6) / 32, inset = Math.round((1 - t) * 22) + (y < 14 ? 4 : 0); R(g, ((y >> 2) % 2) ? '#4a2a5a' : '#5a3a6a', inset + 4, y, 64 - inset * 2 - 6, 1); }
    R(g, '#6a4a7a', 30, 0, 8, 10); R(g, '#3a2a4a', 34, 0, 6, 4); R(g, '#3a2a4a', 44, 14, 6, 14); R(g, '#7ae87a', 45, 9, 3, 3);
    R(g, '#2a1a12', 20, 50, 12, 22); R(g, '#5a3a22', 21, 51, 10, 21); R(g, '#e7b85a', 28, 61, 2, 2);
    R(g, '#1a1424', 40, 44, 10, 9); R(g, '#9ae87a', 41, 45, 8, 7); R(g, '#3a2a4a', 44, 45, 1, 7);
    disc(g, 12, 66, 5, '#2a2834'); disc(g, 12, 63, 4, '#5fbf4a');
  }));
  SPR.bld.hut = buildingSprite({ w: 3, h: 3, roof: '#3a7ad8', wall: '#e8d8b8', trim: '#6a4428', door: 1, windows: [] });
  ICONS.lute = F[OB.LUTE]; ICON_URL.lute = F[OB.LUTE].toDataURL();
}
const ifloorCache = {};
function interiorTiles(st) {
  if (ifloorCache[st]) return ifloorCache[st];
  const c = ISTYLE[st], out = {};
  out.top = mk(16, 16, g => { R(g, c.top, 0, 0, 16, 16); R(g, shade(c.top, 0.15), 0, 14, 16, 2); });
  out.face = mk(16, 16, g => {
    R(g, c.face, 0, 0, 16, 16);
    if (c.stone) for (let y = 0; y < 12; y += 4) { R(g, shade(c.face, -0.12), 0, y + 3, 16, 1); R(g, shade(c.face, -0.12), (y % 8) ? 4 : 10, y, 1, 3); }
    else for (let x = 2; x < 16; x += 5) R(g, shade(c.face, 0.08), x, 0, 2, 11);
    R(g, c.trim, 0, 11, 16, 5); R(g, shade(c.trim, 0.2), 0, 11, 16, 1); R(g, shade(c.trim, -0.3), 0, 15, 16, 1);
  });
  out.floor = [0, 1].map(v => mk(16, 16, g => {
    R(g, c.floor, 0, 0, 16, 16);
    if (c.straw) { for (let k = 0; k < 10; k++) { const x = Math.floor(hash2(k, v, 41) * 14), y = Math.floor(hash2(v, k, 42) * 14); line(g, c.board, x, y, x + 2, y + 1); } }
    else if (c.stone) { R(g, c.board, 0, 0, 16, 1); R(g, c.board, 0, 0, 1, 16); R(g, c.board, 8, 8, 8, 1); R(g, c.board, 8, 8, 1, 8); }
    else { for (const y of [3, 7, 11, 15]) R(g, c.board, 0, y, 16, 1); R(g, c.board, (v ? 5 : 11), 0, 1, 3); R(g, c.board, (v ? 12 : 3), 8, 1, 3); }
  }));
  out.door = mk(16, 16, g => { g.drawImage(out.floor[0], 0, 0); R(g, '#6b4429', 1, 4, 14, 12); R(g, '#8a5a34', 2, 5, 12, 11); R(g, '#c0503a', 3, 8, 10, 6); });
  return (ifloorCache[st] = out);
}

// ---------- Floor plans ----------
// Each returns the room size, its style, and furniture as [x, y, object] (x/y inside the room,
// 0,0 = top-left corner of the wall). Row 1 is the back wall's face: shelves, windows and the
// fireplace hang there. inner = partition walls [x, y0, y1, doorY].
function floorPlan(kind, b) {
  const P_ = (W_, H_, style, furn, extra) => Object.assign({ w: W_, h: H_, style, furn }, extra || {});
  switch (kind) {
    case 'home': return P_(14, 10, 'wood', [[2, 2, OB.BED], [4, 2, OB.WARDROBE], [3, 1, OB.WINDOW], [5, 1, OB.FIREPLACE], [2, 6, OB.RUG], [3, 6, OB.RUG], [1, 8, OB.PLANT],
      [9, 2, OB.COUNTER], [10, 2, OB.COUNTER], [12, 2, OB.STOVE], [11, 1, OB.SHELF], [9, 1, OB.WINDOW], [10, 5, OB.TABLE], [9, 5, OB.CHAIR], [11, 5, OB.CHAIR], [12, 8, OB.BARREL]], { inner: [[7, 2, 5, -5]], bed: true });
    case 'house': return b.w >= 5
      ? P_(12, 9, 'wood', [[2, 2, OB.BED], [3, 2, OB.BED], [1, 1, OB.WINDOW], [4, 1, OB.SHELF], [2, 6, OB.RUG], [1, 7, OB.WARDROBE], [8, 2, OB.STOVE], [9, 2, OB.COUNTER], [10, 1, OB.WINDOW], [8, 5, OB.TABLE], [9, 5, OB.CHAIR], [7, 5, OB.CHAIR], [10, 7, OB.BARREL]], { inner: [[6, 2, 4, -5]] })
      : P_(10, 8, 'wood', [[1, 2, OB.BED], [2, 2, OB.BED], [4, 1, OB.FIREPLACE], [7, 1, OB.WINDOW], [7, 2, OB.STOVE], [6, 4, OB.TABLE], [7, 4, OB.CHAIR], [4, 5, OB.RUG], [1, 6, OB.PLANT], [8, 6, OB.BARREL]]);
    case 'seedshop': return P_(12, 9, 'shop', [[1, 2, OB.SACK], [2, 2, OB.SACK], [9, 2, OB.SACK], [10, 2, OB.SACK], [4, 1, OB.SHELF], [7, 1, OB.SHELF], [3, 5, OB.COUNTER], [4, 5, OB.COUNTER], [5, 5, OB.COUNTER], [6, 5, OB.COUNTER], [7, 5, OB.COUNTER], [8, 5, OB.COUNTER], [1, 7, OB.PLANT], [10, 7, OB.PLANT]], { keeperAt: [5, 3] });
    case 'apothecary': return P_(12, 9, 'mystic', [[2, 1, OB.SHELF], [3, 1, OB.SHELF], [5, 1, OB.SHELF], [8, 1, OB.BOOKCASE], [9, 2, OB.CAULDRON], [2, 5, OB.COUNTER], [3, 5, OB.COUNTER], [4, 5, OB.COUNTER], [5, 5, OB.COUNTER], [6, 5, OB.COUNTER], [10, 7, OB.PLANT], [8, 6, OB.RUG]], { keeperAt: [4, 3] });
    case 'smithy': return P_(12, 9, 'stone', [[2, 2, OB.IFURNACE], [4, 3, OB.IANVIL], [7, 1, OB.RACK], [8, 1, OB.RACK], [10, 2, OB.BARREL], [6, 5, OB.COUNTER], [7, 5, OB.COUNTER], [8, 5, OB.COUNTER], [9, 5, OB.COUNTER], [10, 5, OB.COUNTER], [1, 7, OB.BARREL]], { keeperAt: [8, 3] });
    case 'elder': return P_(12, 9, 'wood', [[2, 1, OB.BOOKCASE], [3, 1, OB.BOOKCASE], [4, 1, OB.BOOKCASE], [7, 1, OB.FIREPLACE], [10, 2, OB.BED], [5, 5, OB.TABLE], [4, 5, OB.CHAIR], [6, 4, OB.RUG], [7, 4, OB.RUG], [1, 7, OB.PLANT], [10, 7, OB.PLANT]]);
    case 'cottage': return P_(10, 8, 'wood', [[1, 2, OB.BED], [4, 1, OB.WINDOW], [6, 4, OB.TABLE], [5, 4, OB.CHAIR], [8, 2, OB.BARREL], [8, 6, OB.RACK], [2, 6, OB.SACK]]);
    case 'mushroom': return P_(10, 8, 'elf', [[1, 2, OB.BED], [3, 1, OB.BOOKCASE], [6, 1, OB.WINDOW], [7, 2, OB.PLANT], [8, 2, OB.PLANT], [5, 4, OB.TABLE], [4, 4, OB.CHAIR], [1, 6, OB.PLANT], [8, 6, OB.PLANT], [5, 6, OB.RUG]]);
    case 'barn': return P_(14, 10, 'barn', [[1, 2, OB.HAY], [2, 2, OB.HAY], [1, 3, OB.HAY], [11, 2, OB.HAY], [12, 2, OB.HAY], [12, 3, OB.HAY], [5, 1, OB.WINDOW], [8, 1, OB.WINDOW], [4, 5, OB.COUNTER], [5, 5, OB.COUNTER], [6, 5, OB.COUNTER], [7, 5, OB.COUNTER], [8, 5, OB.COUNTER], [1, 8, OB.BARREL], [12, 8, OB.SACK], [11, 8, OB.SACK]], { keeperAt: [6, 3] });
    case 'witch': return P_(10, 8, 'moss', [[2, 1, OB.SHELF], [3, 1, OB.SHELF], [6, 1, OB.BOOKCASE], [5, 4, OB.CAULDRON], [8, 2, OB.BED], [1, 6, OB.PLANT], [8, 6, OB.BARREL], [4, 6, OB.RUG]]);
    case 'tavern': return P_(16, 11, 'tavern', [[1, 2, OB.BARREL], [2, 3, OB.COUNTER], [3, 3, OB.COUNTER], [4, 3, OB.COUNTER], [5, 3, OB.COUNTER], [6, 3, OB.COUNTER], [7, 2, OB.BARREL], [3, 1, OB.SHELF], [5, 1, OB.SHELF], [12, 1, OB.FIREPLACE],
      [10, 4, OB.TABLE], [9, 4, OB.CHAIR], [11, 4, OB.CHAIR], [4, 7, OB.TABLE], [3, 7, OB.CHAIR], [5, 7, OB.CHAIR], [11, 7, OB.TABLE], [10, 7, OB.CHAIR], [12, 7, OB.CHAIR], [7, 6, OB.RUG], [8, 6, OB.RUG], [14, 9, OB.BARREL], [1, 9, OB.PLANT]], { keeperAt: [4, 2] });
    case 'tailor': return P_(12, 9, 'shop', [[1, 1, OB.RACK], [2, 1, OB.RACK], [3, 1, OB.RACK], [9, 1, OB.WINDOW], [10, 2, OB.WARDROBE], [3, 5, OB.COUNTER], [4, 5, OB.COUNTER], [5, 5, OB.COUNTER], [6, 5, OB.COUNTER], [7, 5, OB.COUNTER], [8, 6, OB.RUG], [9, 6, OB.RUG], [1, 7, OB.PLANT], [10, 7, OB.SACK]], { keeperAt: [5, 3] });
    case 'store': return P_(14, 9, 'shop', [[1, 1, OB.SHELF], [2, 1, OB.SHELF], [3, 1, OB.SHELF], [10, 1, OB.SHELF], [11, 1, OB.SHELF], [1, 3, OB.BARREL], [12, 3, OB.SACK], [12, 4, OB.SACK], [4, 5, OB.COUNTER], [5, 5, OB.COUNTER], [6, 5, OB.COUNTER], [7, 5, OB.COUNTER], [8, 5, OB.COUNTER], [9, 5, OB.COUNTER], [1, 7, OB.BARREL], [2, 7, OB.SACK], [12, 7, OB.PLANT]], { keeperAt: [6, 3] });
    case 'warehouse': return P_(14, 10, 'barn', [[1, 2, OB.BARREL], [2, 2, OB.BARREL], [1, 3, OB.BARREL], [4, 2, OB.SACK], [5, 2, OB.SACK], [9, 2, OB.HAY], [10, 2, OB.HAY], [12, 2, OB.BARREL], [12, 3, OB.BARREL], [7, 1, OB.WINDOW], [2, 6, OB.SACK], [3, 6, OB.SACK], [11, 6, OB.BARREL], [12, 7, OB.SACK], [1, 8, OB.RACK]]);
    case 'temple': return P_(14, 12, 'temple', [[6, 2, OB.MALTAR], [7, 2, OB.MALTAR], [3, 1, OB.WINDOW], [10, 1, OB.WINDOW], [1, 2, OB.PLANT], [12, 2, OB.PLANT],
      ...[5, 7, 9].flatMap(y => [[2, y, OB.PEW], [3, y, OB.PEW], [4, y, OB.PEW], [9, y, OB.PEW], [10, y, OB.PEW], [11, y, OB.PEW]])]);
    case 'barracks': return P_(14, 9, 'stone', [[1, 2, OB.BUNK], [3, 2, OB.BUNK], [5, 2, OB.BUNK], [7, 2, OB.BUNK], [10, 1, OB.RACK], [11, 1, OB.RACK], [12, 1, OB.RACK], [10, 5, OB.TABLE], [9, 5, OB.CHAIR], [11, 5, OB.CHAIR], [12, 7, OB.BARREL], [1, 7, OB.BARREL]]);
    case 'dwarf': return P_(12, 9, 'stone', [[1, 2, OB.IFURNACE], [3, 3, OB.IANVIL], [5, 1, OB.RACK], [6, 1, OB.RACK], [10, 2, OB.BED], [8, 5, OB.TABLE], [7, 5, OB.CHAIR], [10, 7, OB.BARREL], [1, 7, OB.SACK]]);
    case 'harbor': return P_(12, 9, 'wood', [[2, 1, OB.BOOKCASE], [5, 1, OB.WINDOW], [3, 4, OB.TABLE], [4, 4, OB.TABLE], [3, 5, OB.CHAIR], [10, 2, OB.BED], [10, 7, OB.BARREL], [9, 7, OB.BARREL], [7, 6, OB.RUG]]);
    case 'elfhome': return P_(8, 6, 'elf', [[1, 2, OB.BED], [2, 2, OB.BED], [3, 2, OB.BED], [4, 1, OB.WINDOW], [6, 2, OB.PLANT], [5, 3, OB.TABLE], [1, 4, OB.BOOKCASE], [3, 4, OB.RUG]]);
    case 'hut': return P_(8, 6, 'wood', [[1, 2, OB.BED], [4, 1, OB.WINDOW], [6, 2, OB.BARREL], [6, 4, OB.RACK], [3, 4, OB.TABLE]]);
    case 'mycoop': return P_(10, 7, 'straw', [[2, 1, OB.WINDOW], [7, 1, OB.WINDOW], [8, 5, OB.HAY]], { coop: true });
    case 'rcoop': return P_(10, 7, 'straw', [[2, 2, OB.NEST], [3, 2, OB.NEST], [4, 2, OB.NEST], [6, 2, OB.NEST], [7, 2, OB.NEST], [5, 1, OB.WINDOW], [8, 5, OB.HAY], [1, 5, OB.HAY]], { coop: true });
  }
  return null;
}
function interiorKind(b) {
  if (b.id === 'mycoop') return 'mycoop';
  if (b.id === 'rcoop') return 'rcoop';
  if (b.id === 'house') return 'home';
  return INTERIOR_OF[b.kind] || null;
}
function genInterior(b, kind, key) {
  const fp = floorPlan(kind, b), m = newMap(fp.w, fp.h);
  m.interior = { b, kind, style: fp.style, name: b.title || INTERIOR_NAMES[kind] || 'Inside', shop: b.shop, keeperAt: fp.keeperAt, coop: !!fp.coop };
  m.key = key; m.fmap = 'int:' + key;
  const G = m.ground, O = m.obj, I = (x, y) => y * fp.w + x;
  for (let y = 0; y < fp.h; y++) for (let x = 0; x < fp.w; x++) G[I(x, y)] = (x === 0 || x === fp.w - 1 || y <= 1 || y === fp.h - 1) ? GND.IWALL : GND.IFLOOR;
  for (const [x, y0, y1, dy] of fp.inner || []) for (let y = y0; y <= y1; y++) if (y !== dy && y !== dy + 1) G[I(x, y)] = GND.IWALL;
  const dx = Math.floor(fp.w / 2);
  G[I(dx, fp.h - 1)] = GND.IDOOR;
  m.door = { x: dx, y: fp.h - 1 };
  m.beds = [];
  for (const [x, y, o] of fp.furn) { O[I(x, y)] = o; if (o === OB.BED || o === OB.BUNK) m.beds.push([x, y]); }
  return m;
}

// ---------- Going in and out ----------
function enterInterior(b) {
  const kind = interiorKind(b);
  if (!kind) return false;
  const key = (World.realm || 'w1') + ':' + b.id;
  let m = INTERIORS.get(key);
  if (!m) { m = genInterior(b, kind, key); INTERIORS.set(key, m); }
  if (kind === 'mycoop') refreshCoopInterior(m);
  collectDrops();
  INT_RET = { map: World, x: P.x, y: P.y };
  enemies = []; shots = []; parts = [];
  setMap(m);
  P.x = m.door.x * TS + 8; P.y = (m.door.y - 1) * TS + 12; P.dir = 1; P.kx = P.ky = 0;
  snapCamera(); Sound.play('lid');
  if (m.fmap) spawnInteriorFolk(m);
  return true;
}
function leaveInterior(quiet) {
  if (!World.interior || !INT_RET) return;
  if (World.interior.kind === 'mycoop') syncCoopFromInterior(World);
  const r = INT_RET; INT_RET = null;
  setMap(r.map);
  P.x = r.x; P.y = r.y + 2; P.dir = 0; P.kx = P.ky = 0;
  if (!boxFree(P.x, P.y)) { // never leave the hero inside a wall: find the nearest clear spot
    let best = null;
    for (let d = 1; d < 40 && !best; d++) for (let k = 0; k < 16 && !best; k++) { const a = k * Math.PI / 8, x = r.x + Math.cos(a) * d * 2, y = r.y + Math.sin(a) * d * 2; if (boxFree(x, y)) best = [x, y]; }
    if (best) [P.x, P.y] = best;
  }
  if (World === OVERWORLD) syncTame();
  snapCamera();
  if (!quiet) Sound.play('lidclose');
}
function updateInterior(dt) {
  const tx = Math.floor(P.x / TS), ty = Math.floor((P.y - 2) / TS);
  if (gAt(tx, ty) === GND.IDOOR) { leaveInterior(); return; }
  if (World.interior.kind === 'mycoop') syncCoopFromInterior(World);
  if (World.fmap) updateFolk(dt);
}
// Interacting with things indoors
function interiorInteract(tx, ty) {
  if (!World.interior) return null;
  const i = idx(tx, ty), o = World.obj[i], X = tx * TS + 8, Y = ty * TS - 2, int = World.interior;
  if (o === OB.BED && int.kind === 'home') return { label: 'Sleep', x: X, y: Y, run: () => UI.confirm(S.time < 18 * 60 ? "It's still early. Go to bed and end the day?" : 'Go to bed and end the day?', [{ label: 'Sleep', run: () => { leaveInterior(true); newDay(true); } }, { label: 'Not yet', cancel: true }]) };
  if (o === OB.COUNTER && int.shop) return { label: 'Shop', x: X, y: Y, run: () => buildingAction({ action: 'shop', shop: int.shop }) };
  if (o === OB.NESTEGG) return { label: 'Collect egg', x: X, y: Y, run: () => collectEgg(i) };
  if (o === OB.NEST && int.kind === 'rcoop') return { label: 'Look', x: X, y: Y, run: () => UI.toast("One of Marigold's nests.") };
  if (o === OB.MALTAR && int.kind === 'temple') return { label: 'Pray', x: X, y: Y, run: templeBlessing };
  if (o && OBJ_INFO[o] && OBJ_INFO[o].msg) return { label: 'Look', x: X, y: Y, run: () => UI.toast(OBJ_INFO[o].msg) };
  return null;
}
function interiorCam() {
  const rw = W * TS, rh = H * TS;
  return [rw <= VW ? (rw - VW) / 2 : clamp(P.x - VW / 2, 0, rw - VW), rh <= VH ? (rh - VH) / 2 - 6 : clamp(P.y - 10 - VH / 2, 0, rh - VH)];
}
function drawInteriorGround(g, tx, ty, gt, X, Y, h) {
  const t = interiorTiles(World.interior.style);
  if (gt === GND.IWALL) g.drawImage(gAt(tx, ty + 1) === GND.IFLOOR || gAt(tx, ty + 1) === GND.IDOOR ? t.face : t.top, X, Y);
  else if (gt === GND.IDOOR) g.drawImage(t.door, X, Y);
  else g.drawImage(t.floor[h < 0.5 ? 0 : 1], X, Y);
}
function drawFurniture(g, o, X, Y) {
  const img = SPR.furn[o];
  if (!img) return;
  if (o === OB.SHELF || o === OB.WINDOW || o === OB.BOOKCASE || o === OB.RACK) g.drawImage(img, X, Y);
  else g.drawImage(img, X + 8 - (img.width >> 1), Y + 16 - img.height);
}
// Who's home: shopkeepers behind their counters in opening hours, your hens on their nests at
// night, and Vale townsfolk asleep in their beds
const isNightNow = () => S.time >= 19 * 60 || S.time < DAWN[S.season];
function interiorDrawables(list) {
  const int = World.interior;
  if (int.keeperAt && int.shop) {
    const sh = SHOPS[int.shop], npc = sh && NPCS[sh.owner];
    if (npc && CHAR[sh.owner] && S.time >= npc.hours[0] * 60 && S.time < npc.hours[1] * 60) {
      const [kx, ky] = int.keeperAt; list.push({ y: ky * TS + 12, k: 9, fn: g => { g.drawImage(SPR.shadow, kx * TS + 2, ky * TS + 10); g.drawImage(CHAR[sh.owner][0][0], kx * TS, ky * TS - 15); } });
    }
  }
  if (int.coop && isNightNow()) {
    const nests = [];
    for (let i = 0; i < W * H; i++) if (World.obj[i] === OB.NEST || World.obj[i] === OB.NESTEGG) nests.push(i);
    const n = int.kind === 'mycoop' ? (S.chickens || []).filter(h => (S.coopNests || []).some(c => c.k === h.nest)).length : 5;
    nests.slice(0, n).forEach((i, k) => {
      const f = critterFrames('chicken', k % 2).L.walk[0], x = (i % W) * TS + 8, y = Math.floor(i / W) * TS + 10;
      list.push({ y: y + 1, k: 9, fn: g => { g.drawImage(f, x - 6, y - 11); if (Math.floor(clock * 1.5 + k) % 3 === 0) { g.fillStyle = '#e8e8ff'; g.font = '6px "Pixelify Sans", monospace'; g.fillText('z', x + 5, y - 13); } } });
    });
  }
  // Townsfolk of the Vale at home for the night
  for (const f of folk) {
    if (!f.hidden || f.homeKey !== World.key) continue;
    const bed = World.beds[f.bedIdx % Math.max(1, World.beds.length)];
    if (!bed) continue;
    const [bx, by] = bed, img = f.frames[0][0], bunk = World.obj[idx(bx, by)] === OB.BUNK, spr = SPR.furn[bunk ? OB.BUNK : OB.BED];
    const top = by * TS + 16 - spr.height, py = top + (bunk ? 15 : 4); // the pillow
    list.push({ y: by * TS + 15, k: 9, fn: g => {
      g.drawImage(img, 0, 0, 16, 11, bx * TS, py - 4, 16, 11); // a sleepy head on the pillow...
      g.drawImage(spr, 0, py - top + 6, 16, bunk ? 4 : 14, bx * TS, py + 6, 16, bunk ? 4 : 14); // ...tucked under the blanket
      if (Math.floor(clock * 1.5 + bx) % 3 === 0) { g.fillStyle = '#e8e8ff'; g.font = '6px "Pixelify Sans", monospace'; g.fillText('z', bx * TS + 12, by * TS - 4); }
    } });
  }
}
function interiorLights(lights) {
  if (isNightNow()) lights.push([P.x, P.y - 12, 80, '#ffd98a']); // a candle to see by
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const o = World.obj[idx(tx, ty)], X = tx * TS + 8, Y = ty * TS + 8;
    if (o === OB.FIREPLACE || o === OB.IFURNACE) lights.push([X, Y + 4, 60, '#ffa040']);
    else if (o === OB.STOVE) lights.push([X, Y, 30, '#ff8a2a']);
    else if (o === OB.CAULDRON) lights.push([X, Y, 40, '#7ae87a']);
    else if (o === OB.MALTAR) lights.push([X, Y - 6, 50, '#c8a8ff']);
    else if (o === OB.WINDOW && !isNightNow()) lights.push([X, Y + 10, 44, '#fff0c0']);
  }
}
// Interior occupants (tavern regulars, the priestess, off-duty guards) live in the folk list
function spawnInteriorFolk(m) {
  if (m.peopled) return;
  m.peopled = true;
  if (typeof interiorPeople === 'function') interiorPeople(m);
}
