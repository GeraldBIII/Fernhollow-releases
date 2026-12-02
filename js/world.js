'use strict';
// The world is built from a hand-drawn map. Every coordinate in MAP_REF is a pixel
// position on the reference photo; toTile() turns it into a tile (4 photo px = 1 tile).
// W/H and World change while you're in Moonfall Depths (a separate, smaller map).
const OW = 240, OH = 132; // the valley: its cells side by side (js/cells.js)
const REF_W = 320, REF_H = 312; // the old one-map world, which the Aether Vale is still drawn from (at double size)
let W = OW, H = OH;
const PX0 = 140, PY0 = 430, PXS = 4; // 4 photo px per tile (the world was doubled)
const GND = { GRASS: 0, PATH: 1, WATER: 2, SAND: 3, TILLED: 4, PLAZA: 5, FOREST: 6, ROCKY: 7, BRIDGE: 8, CLIFF: 9, FALLS: 10, DFLOOR: 11, DWALL: 12, HIGHLAND: 13, VOID: 14, IFLOOR: 15, IWALL: 16, IDOOR: 17 };
const OB = { NONE: 0, OAK: 1, PINE: 2, STUMP: 3, ROCK: 4, CRYSTAL: 5, ORE: 6, WEED: 7, TWIG: 8, BUSH: 9, CAP: 10, DEW: 11, GLOW: 12, FENCE: 13, SPRINKLER: 14, LANTERN: 15, BLOCK: 16, LAMP: 17, CRATE: 18, BOULDER: 19, SIGN: 20, DENSE: 21, TESTCHEST: 22, STAIRS: 23, LADDER: 24, LOOT: 25, LOOTOPEN: 26, TORCH: 27, GEMROCK: 28, DARKORE: 29, LOVESIGN: 30, DBARS: 31, DLOCK: 32, DCRACK: 33, PEDESTAL: 34, WORKBENCH: 35, FORGE: 36, ANVIL: 37, ALTAR: 38, STARFORGE: 39, SPIKES: 40, BOG: 41, LAVA: 42, PIT: 43, DART: 44, NEST: 45, NESTEGG: 46, GIANT: 47, HOMETREE: 48, MOONBLOOM: 49, CLIMB: 50, CLIMBTOP: 51, CRATES: 52, LEAVES: 53, LADDERUP: 54, BIGSHROOM: 55, BED: 56, TABLE: 57, CHAIR: 58, STOVE: 59, COUNTER: 60, SHELF: 61, BARREL: 62, RUG: 63, FIREPLACE: 64, CAULDRON: 65, PEW: 66, MALTAR: 67, BUNK: 68, HAY: 69, BOOKCASE: 70, PLANT: 71, WARDROBE: 72, IANVIL: 73, IFURNACE: 74, WINDOW: 75, SACK: 76, RACK: 77, LUTE: 78, RUNESTONE: 79, RUNEICE: 80, RUNETABLE: 81, HEATHER: 82 };

// ---------- Soft edges between kinds of ground ----------
// These grounds blend into their neighbours with soft, rounded edges instead of square tiles.
// They're drawn as layers, lowest first, on a grid shifted half a tile ("dual grid"): see
// drawEdges in js/game.js and edgeSet in js/sprites.js.
//   tex(seas)  the plain 16x16 tile(s) of that ground for a season (solid stretches are drawn from
//              these, picking variants like everywhere else)
//   plain      the sprite name of those plain tiles (tile.<plain>); wetPlain likewise for wetTex
//   wetTex     optional: the tile(s) used where the ground is watered (tilled soil)
//   grassy     grass overhangs its edges (a dark lip and the odd tuft); otherwise the edge is a
//              slightly darker rim of the ground itself
// Custom sheets: tile.<id>Edges (all seasons) or tile.<id>Edges.spring/.summer/.autumn/.winter, and
// tile.<id>WetEdges for the watered look. Templates: node tools/edge-templates.js.
// ANY NEW GROUND TYPE THAT SHOULD BLEND WITH ITS NEIGHBOURS GETS AN ENTRY HERE.
const EDGE_LAYERS = [
  { id: 'forest', gnd: GND.FOREST, name: 'forest floor', plain: 'forest', tex: seas => seas.forest },
  { id: 'sand', gnd: GND.SAND, name: 'sand', plain: 'sand', tex: () => SPR.sand },
  { id: 'path', gnd: GND.PATH, name: 'path', plain: 'path', grassy: true, tex: () => SPR.path },
  { id: 'tilled', gnd: GND.TILLED, name: 'tilled soil', plain: 'tilled', wetPlain: 'tilledWet', grassy: true, tex: () => [SPR.tilled], wetTex: () => [SPR.tilledWet] },
];
const EDGE_LEVEL = {}; EDGE_LAYERS.forEach((L, k) => { EDGE_LEVEL[L.gnd] = k + 1; });

const OBJ_INFO = [];
OBJ_INFO[OB.OAK] = { solid: 1, hp: 6, tool: 'axe', drops: [['wood', 5, 8]], becomes: OB.STUMP, pc: '#8c5a35' };
OBJ_INFO[OB.PINE] = { solid: 1, hp: 6, tool: 'axe', drops: [['wood', 5, 8]], becomes: OB.STUMP, pc: '#8c5a35' };
OBJ_INFO[OB.STUMP] = { solid: 1, hp: 3, tool: 'axe', drops: [['wood', 2, 3]], pc: '#c49a62' };
OBJ_INFO[OB.ROCK] = { solid: 1, hp: 2, tool: 'pick', drops: [['stone', 1, 3]], pc: '#9a96a6' };
OBJ_INFO[OB.CRYSTAL] = { solid: 1, hp: 4, tool: 'pick', drops: [['shard', 1, 2], ['stone', 1, 2]], pc: '#b48cff' };
OBJ_INFO[OB.ORE] = { solid: 1, hp: 3, tool: 'pick', drops: [['ore', 1, 3], ['stone', 1, 1]], pc: '#f0b84a' };
OBJ_INFO[OB.BOULDER] = { solid: 1, hp: 5, tool: 'pick', drops: [['stone', 4, 6], ['ore', 0, 2]], pc: '#8a8272' };
OBJ_INFO[OB.WEED] = { solid: 0, hp: 1, tool: 'any', drops: [['fiber', 0, 1]], pc: '#5a9a3a' };
OBJ_INFO[OB.TWIG] = { solid: 0, hp: 1, tool: 'axe', drops: [['wood', 1, 2]], pc: '#8c5a35' };
OBJ_INFO[OB.BUSH] = { solid: 1, hp: 3, tool: 'axe', drops: [['wood', 1, 2], ['fiber', 1, 2]], pc: '#3f8f45' };
OBJ_INFO[OB.CAP] = { solid: 0, forage: 'cap' };
OBJ_INFO[OB.DEW] = { solid: 0, forage: 'dew' };
OBJ_INFO[OB.GLOW] = { solid: 0, forage: 'glowcap' };
OBJ_INFO[OB.HEATHER] = { solid: 0, forage: 'heather' };
OBJ_INFO[OB.FENCE] = { solid: 1, hp: 1, tool: 'pick', give: 'fence', pc: '#9a6a3a' };
OBJ_INFO[OB.SPRINKLER] = { solid: 1, hp: 1, tool: 'pick', give: 'sprinkler', pc: '#9a94a8' };
OBJ_INFO[OB.LANTERN] = { solid: 1, hp: 1, tool: 'pick', give: 'lantern', pc: '#ffd86a' };
OBJ_INFO[OB.BLOCK] = { solid: 1 };
OBJ_INFO[OB.LAMP] = { solid: 1 };
OBJ_INFO[OB.CRATE] = { solid: 1 };
OBJ_INFO[OB.SIGN] = { solid: 1 };
OBJ_INFO[OB.DENSE] = { solid: 1 }; // the impassable eastern forest: can't be chopped
OBJ_INFO[OB.TESTCHEST] = { solid: 1 };
OBJ_INFO[OB.STAIRS] = { solid: 1 };
OBJ_INFO[OB.LADDER] = { solid: 1 };
OBJ_INFO[OB.LOOT] = { solid: 1 };
OBJ_INFO[OB.LOOTOPEN] = { solid: 1 };
OBJ_INFO[OB.TORCH] = { solid: 1 };
OBJ_INFO[OB.GEMROCK] = { solid: 1, hp: 5, tool: 'pick', drops: [['stone', 1, 2]], gems: true, pc: '#e0406a' };
OBJ_INFO[OB.LOVESIGN] = { solid: 1 };
OBJ_INFO[OB.DBARS] = { solid: 1 };
OBJ_INFO[OB.DLOCK] = { solid: 1 };
OBJ_INFO[OB.DCRACK] = { solid: 1 };
OBJ_INFO[OB.PEDESTAL] = { solid: 1 };
// Crafting stations (pick them up again with the pickaxe)
OBJ_INFO[OB.WORKBENCH] = { solid: 1, hp: 1, tool: 'pick', give: 'workbench', pc: '#a8743e', station: 1 };
OBJ_INFO[OB.FORGE] = { solid: 1, hp: 1, tool: 'pick', give: 'forge', pc: '#6a6478', station: 2 };
OBJ_INFO[OB.ANVIL] = { solid: 1, hp: 1, tool: 'pick', give: 'anvil', pc: '#4a4a5a', station: 3 };
OBJ_INFO[OB.ALTAR] = { solid: 1, hp: 1, tool: 'pick', give: 'altar', pc: '#7a6a9a', station: 4 };
OBJ_INFO[OB.STARFORGE] = { solid: 1, hp: 1, tool: 'pick', give: 'starforge', pc: '#5a4a7a', station: 5 };
// Dungeon traps and dangerous ground: you can walk on them, at a price
OBJ_INFO[OB.SPIKES] = { solid: 0, flat: 1 };
OBJ_INFO[OB.BOG] = { solid: 0, flat: 1 };
OBJ_INFO[OB.LAVA] = { solid: 0, flat: 1 };
OBJ_INFO[OB.PIT] = { solid: 0, flat: 1 };
OBJ_INFO[OB.DART] = { solid: 1 };
// Straw nests for chickens (one with an egg in it), picked up again with the pickaxe
OBJ_INFO[OB.NEST] = { solid: 0, hp: 1, tool: 'pick', give: 'nest', pc: '#d8b060' };
// The Aether Vale
OBJ_INFO[OB.GIANT] = { solid: 1 };
OBJ_INFO[OB.HOMETREE] = { solid: 1 };
OBJ_INFO[OB.BIGSHROOM] = { solid: 1 };
OBJ_INFO[OB.MOONBLOOM] = { solid: 0, forage: 'moonpetal' };
OBJ_INFO[OB.CLIMB] = { solid: 1 };
OBJ_INFO[OB.CLIMBTOP] = { solid: 0 };
OBJ_INFO[OB.CRATES] = { solid: 1 };
OBJ_INFO[OB.LEAVES] = { solid: 0 };
OBJ_INFO[OB.LADDERUP] = { solid: 1 };
// Furniture (indoors). msg: what you see when you look at it
const furn = (msg, extra) => Object.assign({ solid: 1, msg }, extra);
OBJ_INFO[OB.BED] = furn('A cozy bed with a patchwork quilt.');
OBJ_INFO[OB.TABLE] = furn('A sturdy wooden table.');
OBJ_INFO[OB.CHAIR] = furn('A chair. It wobbles a little.');
OBJ_INFO[OB.STOVE] = furn('An iron stove, still warm.');
OBJ_INFO[OB.COUNTER] = furn('A worn counter.');
OBJ_INFO[OB.SHELF] = furn('Shelves of jars, bottles and odds and ends.');
OBJ_INFO[OB.BARREL] = furn('A barrel. It smells of apples.');
OBJ_INFO[OB.RUG] = { solid: 0, flat: 1 };
OBJ_INFO[OB.FIREPLACE] = furn('A crackling fire.');
OBJ_INFO[OB.CAULDRON] = furn('Something green bubbles inside. It smells like trouble.');
OBJ_INFO[OB.PEW] = furn('A smooth wooden pew.');
OBJ_INFO[OB.MALTAR] = furn('A silver altar under a crescent moon.');
OBJ_INFO[OB.BUNK] = furn('A bunk bed. Someone left their boots on it.');
OBJ_INFO[OB.HAY] = furn('A pile of sweet-smelling hay.');
OBJ_INFO[OB.BOOKCASE] = furn('Books on farming, faeries and fishing.');
OBJ_INFO[OB.PLANT] = furn('A happy potted plant.');
OBJ_INFO[OB.WARDROBE] = furn('A wardrobe full of clothes.');
OBJ_INFO[OB.IANVIL] = furn('A heavy anvil, scarred by a thousand hammer blows.');
OBJ_INFO[OB.IFURNACE] = furn('A roaring furnace.');
OBJ_INFO[OB.WINDOW] = furn('Sunlight streams through the window.');
OBJ_INFO[OB.SACK] = furn('Sacks of seeds and grain.');
OBJ_INFO[OB.RACK] = furn('A rack of tools and weapons.');
OBJ_INFO[OB.LUTE] = { solid: 0 };
OBJ_INFO[OB.NESTEGG] = { solid: 0, hp: 1, tool: 'pick', give: 'nest', pc: '#d8b060' };
OBJ_INFO[OB.DARKORE] = { solid: 1, hp: 5, tool: 'pick', drops: [['darkiron', 1, 2], ['stone', 0, 1]], pc: '#6a4aa8' };
OBJ_INFO[OB.RUNESTONE] = { solid: 1 }; // magic (js/magic.js): rune stones, one sealed in ice, and the Rune Table
OBJ_INFO[OB.RUNEICE] = { solid: 1 };
OBJ_INFO[OB.RUNETABLE] = { solid: 1, hp: 1, tool: 'pick', give: 'runetable', pc: '#9a7aff' };
const PLACE_OBJ = { runetable: OB.RUNETABLE, fence: OB.FENCE, sprinkler: OB.SPRINKLER, lantern: OB.LANTERN, workbench: OB.WORKBENCH, forge: OB.FORGE, anvil: OB.ANVIL, altar: OB.ALTAR, starforge: OB.STARFORGE, nest: OB.NEST };
const TOOL_NAMES = { axe: 'an axe', pick: 'a pickaxe', any: 'a tool' };

// ---------- The reference map (photo pixel coordinates) ----------
const MAP_REF = {
  // Blue: sheer cliffs along the north and west edges
  cliffTop: [[130, 700], [205, 680], [240, 640], [300, 600], [380, 580], [470, 570], [520, 560], [525, 520], [545, 495], [650, 488], [760, 483], [840, 490], [870, 540], [900, 580], [960, 615], [1010, 620], [1030, 580], [1050, 548], [1090, 550], [1160, 580], [1230, 610], [1290, 625], [1340, 628], [1430, 630]],
  cliffLeft: [[205, 600], [205, 680], [200, 760], [195, 900], [192, 1000], [190, 1036]],
  // Green: dense forest along the east edge
  forestEast: [[1320, 560], [1320, 950], [1358, 960], [1365, 1036]],
  // Yellow: where the land meets the sea (the sea is to the south)
  coasts: [
    // West coast, the town's shore, the big southern peninsula, then up to the left river mouth
    [[130, 1030], [190, 1030], [215, 1050], [245, 1080], [275, 1085], [295, 1060], [305, 1030], [335, 995], [380, 978], [430, 970], [490, 975], [530, 988], [545, 1010], [530, 1040], [490, 1065], [445, 1095], [405, 1135], [385, 1180], [378, 1240], [385, 1300], [410, 1350], [440, 1400], [470, 1450], [500, 1468], [535, 1455], [565, 1420], [580, 1370], [585, 1300], [583, 1230], [580, 1180], [585, 1140], [620, 1110], [660, 1085], [690, 1065], [705, 1040]],
    // South shore of the farm, between the two river mouths
    [[770, 1040], [775, 1100], [780, 1170], [840, 1192], [900, 1190], [970, 1182], [1005, 1168], [1022, 1130], [1025, 1090]],
    // East coast
    [[1045, 1100], [1070, 1140], [1100, 1135], [1135, 1105], [1155, 1060], [1162, 1010], [1190, 985], [1230, 985], [1280, 1005], [1330, 1020], [1365, 1025], [1430, 1030]],
  ],
  // Temporary walls across the river mouths so the sea doesn't flood inland while generating
  plugs: [[[705, 1040], [770, 1040]], [[1025, 1090], [1045, 1100]]],
  islands: [ // Fairy Isle (kept in Fernhollow), then two that only the Aether Vale has
    [[640, 1150], [670, 1145], [690, 1170], [695, 1220], [690, 1265], [660, 1292], [630, 1290], [610, 1270], [605, 1230], [612, 1185], [640, 1150]],
    [[1060, 1160], [1100, 1170], [1125, 1200], [1125, 1250], [1100, 1280], [1070, 1290], [1035, 1270], [1015, 1235], [1015, 1195], [1040, 1165], [1060, 1160]],
    [[810, 1465], [850, 1470], [878, 1500], [880, 1560], [865, 1600], [835, 1625], [805, 1620], [785, 1585], [775, 1530], [785, 1485], [810, 1465]],
  ],
  // The river: falls from the waterfall (W), splits around your farm, and runs into the sea
  rivers: [
    { pts: [[628, 470], [628, 520], [630, 590], [650, 640], [690, 680], [725, 720], [750, 770], [765, 810]], r0: 2.1, r1: 2.4 },
    { pts: [[765, 810], [752, 850], [738, 900], [730, 950], [728, 1000], [735, 1040], [740, 1090]], r0: 2.3, r1: 4.2 },
    { pts: [[765, 810], [820, 828], [900, 838], [960, 850], [990, 885], [995, 930], [1008, 990], [1030, 1060], [1035, 1110], [1040, 1160]], r0: 2.3, r1: 3.2 },
  ],
};
const toTile = ([x, y]) => [Math.floor((x - PX0) / PXS), Math.floor((y - PY0) / PXS)];
function polyAt(poly, v, axis) { // interpolate along a monotonic polyline
  const a = axis, b = 1 - axis;
  if (v <= poly[0][a]) return poly[0][b];
  for (let k = 0; k < poly.length - 1; k++) {
    const p = poly[k], q = poly[k + 1];
    if (v <= q[a]) return p[b] + (q[b] - p[b]) * ((v - p[a]) / ((q[a] - p[a]) || 1));
  }
  return poly[poly.length - 1][b];
}

// Where the old world had your farm and its portal (the Aether Vale is built around these)
const REF_SPAWN = { x: 182, y: 119 }, REF_PORTAL = { x: 188, y: 112 };
const CLIFF_FACE = 5; // how many tiles tall the rock face of the cliffs is

const OVERWORLD = { W: OW, H: OH,
  ground: new Uint8Array(W * H), obj: new Uint8Array(W * H), wet: new Uint8Array(W * H),
  bmap: new Int16Array(W * H), farm: new Uint8Array(W * H), cliffD: new Uint8Array(W * H),
  crops: new Map(), hp: new Map(), buildings: [], signs: new Map(),
};
let World = OVERWORLD;

const idx = (x, y) => y * W + x;
const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const gAt = (x, y) => (inb(x, y) ? World.ground[idx(x, y)] : GND.WATER);
const oAt = (x, y) => (inb(x, y) ? World.obj[idx(x, y)] : OB.BLOCK);
const inRect = (r, x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
const inFarm = (x, y) => inb(x, y) && World.farm[idx(x, y)] === 1;
const blockedGround = g => g === GND.WATER || g === GND.CLIFF || g === GND.FALLS || g === GND.DWALL || g === GND.VOID || g === GND.IWALL;
function solidTile(x, y) {
  if (!inb(x, y)) return true;
  const i = idx(x, y);
  if (blockedGround(World.ground[i])) return true;
  const o = World.obj[i];
  return !!(o && OBJ_INFO[o].solid);
}
function buildingAt(x, y) { if (!inb(x, y)) return null; const b = World.bmap[idx(x, y)]; return b >= 0 ? World.buildings[b] : null; }
function zoneAt(x, y) {
  if (World.dungeon) return 'dungeon';
  if (World.interior) return 'interior';
  if (World.realm) return realmZone(x, y);
  if (inFarm(x, y)) return 'farm';
  const g = gAt(x, y);
  if (g === GND.WATER || g === GND.SAND || g === GND.BRIDGE) return 'lake';
  const cell = CELLS[areaAt(x, y)];
  if (cell && cell.id === 'town') return 'village';
  if (cell && cell.id === 'festival') return 'festival';
  if (g === GND.ROCKY) return 'hills';
  return 'wild'; // the woods and rocks around your farm
}

// Shared by both worlds: cliffs, the forest edge, the sea, beaches, rivers and the waterfall,
// traced from MAP_REF at scale K (1 = Fernhollow, 2 = the Aether Vale, twice the size).
function terrainFromRef(K) {
  const G = World.ground, O = World.obj, N = W * H, ps = PXS / K;
  const tt = ([x, y]) => [Math.floor((x - PX0) / ps), Math.floor((y - PY0) / ps)];
  // 1. Cliffs (north + west) and the dense forest (east)
  const cliff = new Uint8Array(N), forest = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = PX0 + (x + 0.5) * ps, py = PY0 + (y + 0.5) * ps, i = idx(x, y);
    if (py < polyAt(MAP_REF.cliffTop, px, 0) || (py <= 1036 && px < polyAt(MAP_REF.cliffLeft, py, 1))) cliff[i] = 1;
    else if (py <= 1036 && px > polyAt(MAP_REF.forestEast, py, 1)) forest[i] = 1;
  }

  // 2. Coastlines and islands as walls, then flood the sea in from the south edge
  const wall = new Uint8Array(N), coastWall = new Uint8Array(N);
  const drawLine = (pts, mark) => {
    for (let k = 0; k < pts.length - 1; k++) {
      let [x0, y0] = tt(pts[k]); const [x1, y1] = tt(pts[k + 1]);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        const cx = clamp(x0, 0, W - 1), cy = clamp(y0, 0, H - 1);
        wall[idx(cx, cy)] = 1; if (mark) coastWall[idx(cx, cy)] = 1;
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    }
  };
  for (const c of MAP_REF.coasts) drawLine(c, true);
  MAP_REF.islands.forEach((c, k) => { if (k === 0 || K > 1) drawLine(c, true); });
  for (const c of MAP_REF.plugs) drawLine(c, false);
  const sea = new Uint8Array(N), q = [];
  const seed = (x, y) => { const i = idx(x, y); if (!sea[i] && !wall[i] && !cliff[i] && !forest[i]) { sea[i] = 1; q.push(i); } };
  for (let x = 0; x < W; x++) seed(x, H - 1);
  for (let y = 80 * K; y < H; y++) { seed(0, y); seed(W - 1, y); }
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi], x = i % W, y = (i / W) | 0;
    if (x > 0) seed(x - 1, y); if (x < W - 1) seed(x + 1, y); if (y > 0) seed(x, y - 1); if (y < H - 1) seed(x, y + 1);
  }

  // 3. Base ground
  for (let i = 0; i < N; i++) {
    if (cliff[i]) G[i] = GND.CLIFF;
    else if (forest[i]) { G[i] = GND.FOREST; O[i] = OB.DENSE; }
    else if (sea[i]) G[i] = GND.WATER;
    else if (wall[i]) G[i] = GND.SAND;
  }
  // Widen beaches by one tile along the sea
  const nearSea = i => { const x = i % W, y = (i / W) | 0; return (x > 0 && sea[i - 1]) || (x < W - 1 && sea[i + 1]) || (y > 0 && sea[i - W]) || (y < H - 1 && sea[i + W]); };
  const beach = [];
  for (let i = 0; i < N; i++) {
    if (G[i] !== GND.GRASS) continue;
    const x = i % W, y = (i / W) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && coastWall[j] && nearSea(j)) { beach.push(i); break; }
  }
  for (const i of beach) G[i] = GND.SAND;

  // 4. The river
  for (const rv of MAP_REF.rivers) {
    let total = 0; for (let k = 0; k < rv.pts.length - 1; k++) total += dist(...rv.pts[k], ...rv.pts[k + 1]);
    let done = 0;
    for (let k = 0; k < rv.pts.length - 1; k++) {
      const [ax, ay] = rv.pts[k], [bx, by] = rv.pts[k + 1], len = dist(ax, ay, bx, by);
      for (let s = 0; s <= len; s += 2) {
        const px = ax + (bx - ax) * s / len, py = ay + (by - ay) * s / len, rad = lerp(rv.r0, rv.r1, (done + s) / total) * K;
        const cx = (px - PX0) / ps, cy = (py - PY0) / ps;
        for (let y = Math.floor(cy - rad - 1); y <= cy + rad + 1; y++) for (let x = Math.floor(cx - rad - 1); x <= cx + rad + 1; x++) {
          if (!inb(x, y) || cliff[idx(x, y)]) continue;
          if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= rad * rad) { G[idx(x, y)] = GND.WATER; O[idx(x, y)] = 0; }
        }
      }
      done += len;
    }
  }
  // The waterfall at the river's source, spilling down the northern cliff
  for (let x = 112 * K; x <= 133 * K; x++) {
    let yb = -1; for (let y = 0; y < H && G[idx(x, y)] === GND.CLIFF; y++) yb = y;
    if (yb < 0 || G[idx(x, yb + 1)] !== GND.WATER) continue;
    for (let k = 0; k <= yb; k++) G[idx(x, yb - k)] = k < 2 ? GND.FALLS : GND.WATER;
  }
  extendFalls(K);

}

// Big trees need room: keep about a third of them, at least three tiles apart. The same tiles are
// always chosen, so running this again (on older saves too) changes nothing more.
function thinTrees(m) {
  const w = m.W, h = m.H, O = m.obj, tree = o => o === OB.OAK || o === OB.PINE;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!tree(O[i])) continue;
    let near = hash2(x, y, 77) < (m.ground[i] === GND.FOREST ? 0.3 : 0.55); // forests stay thicker
    for (let dy = -2; dy <= 0 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
      if ((dy === 0 && dx >= 0) || x + dx < 0 || x + dx >= w || y + dy < 0) continue;
      if (tree(O[(y + dy) * w + x + dx])) { near = true; break; }
    }
    if (near) { O[i] = 0; if (m.hp) m.hp.delete(i); }
  }
}
// Roads (and bridges, where they cross water)
function carvePath(pts, w = 2) {
  const G = World.ground, O = World.obj;
  for (let k = 0; k < pts.length - 1; k++) {
    const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let s = 0; s <= n; s++) {
      const x = Math.round(x0 + (x1 - x0) * s / n), y = Math.round(y0 + (y1 - y0) * s / n);
      for (let oy = 0; oy < w; oy++) for (let ox = 0; ox < w; ox++) {
        const X = x + ox, Y = y + oy;
        if (!inb(X, Y)) continue;
        const i = idx(X, Y);
        if (World.bmap[i] >= 0 || G[i] === GND.CLIFF || G[i] === GND.FALLS) continue;
        if (G[i] === GND.WATER) G[i] = GND.BRIDGE;
        else if (G[i] !== GND.BRIDGE && G[i] !== GND.PLAZA) G[i] = GND.PATH;
        O[i] = 0;
      }
    }
  }
}

// The waterfall spills down the whole cliff face
function extendFalls(K = 1) {
  const G = World.ground;
  for (let x = 100 * K; x < 145 * K; x++) {
    let yb = -1; for (let y = 0; y < 60 * K; y++) if (G[idx(x, y)] === GND.FALLS) yb = y;
    if (yb < 0) continue;
    for (let k = 0; k < CLIFF_FACE; k++) if (G[idx(x, yb - k)] === GND.WATER) G[idx(x, yb - k)] = GND.FALLS;
  }
}
// Respawns forage, debris and minerals each morning, up to a cap per type.
function dailyRespawn() {
  const O = World.obj, G = World.ground, counts = {};
  for (let i = 0; i < O.length; i++) counts[O[i]] = (counts[O[i]] || 0) + 1;
  let farmDebris = 0;
  for (let y = FARM.y0; y <= FARM.y1; y++) for (let x = FARM.x0; x <= FARM.x1; x++) { if (!inFarm(x, y)) continue; const o = O[idx(x, y)]; if (o === OB.WEED || o === OB.TWIG || o === OB.ROCK) farmDebris++; }
  const tryPut = (x, y, o) => {
    if (!inb(x, y)) return false;
    const i = idx(x, y);
    if (O[i] || World.bmap[i] >= 0 || World.crops.has(i)) return false;
    const g = G[i];
    if (blockedGround(g) || g === GND.TILLED || g === GND.PATH || g === GND.BRIDGE || g === GND.PLAZA) return false;
    if (Math.abs(x - SPAWN.x) < 3 && Math.abs(y - SPAWN.y) < 3) return false;
    O[i] = o; return true;
  };
  const rx = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  for (let k = 0; k < 40 && farmDebris < 150; k++) {
    const x = rx(FARM.x0, FARM.x1), y = rx(FARM.y0, FARM.y1);
    if (!inFarm(x, y) || inRect(HOUSE_CLEAR, x, y) || G[idx(x, y)] !== GND.GRASS) continue;
    const h = Math.random();
    if (tryPut(x, y, h < 0.6 ? OB.WEED : h < 0.85 ? OB.TWIG : OB.ROCK)) farmDebris++;
  }
  for (let k = 0; k < 600; k++) {
    const x = rx(4, W - 5), y = rx(4, H - 5), g = G[idx(x, y)], z = zoneAt(x, y);
    if (g === GND.FOREST && (z === 'woods' || z === 'wolfwood')) {
      const h = Math.random();
      if (h < 0.55) { if ((counts[OB.CAP] || 0) < 300 && tryPut(x, y, OB.CAP)) counts[OB.CAP] = (counts[OB.CAP] || 0) + 1; }
      else if (h < 0.7) { if ((counts[OB.GLOW] || 0) < 100 && tryPut(x, y, OB.GLOW)) counts[OB.GLOW] = (counts[OB.GLOW] || 0) + 1; }
      else {
        const o = h < 0.82 ? OB.ROCK : h < 0.94 ? OB.ORE : OB.CRYSTAL, cap = { [OB.ROCK]: 300, [OB.ORE]: 140, [OB.CRYSTAL]: 70 }[o];
        if ((counts[o] || 0) < cap && tryPut(x, y, o)) counts[o] = (counts[o] || 0) + 1;
      }
    } else if (g === GND.GRASS && (z === 'wild' || z === 'festival')) {
      const o = Math.random() < 0.35 ? OB.HEATHER : OB.DEW, cap = o === OB.HEATHER ? 150 : 250;
      if ((counts[o] || 0) < cap && tryPut(x, y, o)) counts[o] = (counts[o] || 0) + 1;
    }
  }
}

// One pixel per tile, used by the map screen.
function mapImage() {
  const pal = SEASON_PAL[S ? S.season : 0];
  const col = { [GND.GRASS]: pal.grass, [GND.PATH]: '#c8a070', [GND.WATER]: '#3f7fd0', [GND.SAND]: '#e3cc92', [GND.TILLED]: '#6b4a2e', [GND.PLAZA]: '#b8b0c8', [GND.FOREST]: pal.forest, [GND.ROCKY]: '#8d867a', [GND.BRIDGE]: '#a36f3c', [GND.CLIFF]: '#5a5048', [GND.FALLS]: '#d8f0ff', [GND.DFLOOR]: '#6a6478', [GND.DWALL]: '#1a1622', [GND.HIGHLAND]: '#9a8f80', [GND.VOID]: '#0e2a22' };
  return mk(W, H, g => {
    const id = g.createImageData(W, H), d = id.data;
    for (let i = 0; i < W * H; i++) {
      let c = col[World.ground[i]];
      const o = World.obj[i];
      if (World.ground[i] === GND.CLIFF && World.cliffD[i] <= CLIFF_FACE) c = World.cliffD[i] === CLIFF_FACE ? '#968878' : '#7d7064';
      if (World.bmap[i] >= 0) c = '#c0503a';
      else if (o === OB.OAK || o === OB.PINE || o === OB.DENSE) c = shade(pal.forest, -0.4);
      else if (o === OB.ROCK || o === OB.BOULDER || o === OB.ORE) c = '#6e6a76';
      else if (o === OB.CRYSTAL) c = '#b48cff';
      else if (World.crops.has(i)) c = '#7ac85a';
      const [r, gg, b] = hexRgb(c);
      d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
    }
    g.putImageData(id, 0, 0);
  });
}
