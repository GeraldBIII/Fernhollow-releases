'use strict';
// ---------- The valley, cell by cell ----------
// Fernhollow is a fjord valley in eight zones (see the world map, drawWorldMap below):
//   1 Plateau west (the Depths)   2 Plateau east (the witch)      high above the cliffs
//   3 Woods west                  4 Woods east                    below the cliffs
//   5 Your farm                   6 Livestock farms
//   7 The town, on the fjord      8 The festival grounds
// Like the maps of a farming town, each zone you can visit is a separate cell with its own size.
// The cells sit side by side on one map with empty space between them; walking off a cell's edge
// along a road (an exit) fades you into the next one. Zones that aren't built yet are closed off.
// Every coordinate below is local to its cell (0,0 = the cell's top-left tile).

const CELLS = [null, // the area numbers used by AREA_MAP (0 = between cells)
  { id: 'farm', zone: 5, name: 'Your Farm', x: 2, y: 2, w: 72, h: 56 },
  { id: 'town', zone: 7, name: 'Fernhollow', x: 78, y: 2, w: 112, h: 128 },
  { id: 'festival', zone: 8, name: 'The Festival Grounds', x: 194, y: 2, w: 44, h: 36 },
];
const CELL = { farm: 1, town: 2, festival: 3 };
const cellOf = id => CELLS[CELL[id]];
const at = (id, x, y) => { const c = cellOf(id); return { x: c.x + x, y: c.y + y }; }; // a local tile -> map tile
const rectIn = (id, x0, y0, x1, y1) => { const c = cellOf(id); return { x0: c.x + x0, y0: c.y + y0, x1: c.x + x1, y1: c.y + y1 }; };

// The town is laid out from the hand-drawn plan on graph paper: one square of the plan is 2x2 tiles
const TK = 2;

// Places other code needs (map tiles)
const SPAWN = at('farm', 34, 14); // just outside your front door
const PORTAL = at('farm', 46, 9); // the portal to the Aether Vale, beside the house
const SHIP_BIN = at('farm', 40, 13); // the shipping crate, right of the farmhouse
const TEST_CHEST = at('farm', 28, 13);
const LOVE_SIGN = Object.assign(at('farm', 32, 16), { text: 'I love you Alissa.' });
const GOOSE_SIGN = { at: [[37, 16], [38, 16], [37, 17], [38, 17], [37, 15], [38, 15]].map(([x, y]) => at('farm', x, y)), text: 'The goose is lord.' };
const VILLAGE = rectIn('town', 0, 0, 111, 127);
let FARM = rectIn('farm', 3, 3, 62, 52);
let CAVE = null; // the way into Moonfall Depths (an old mine in the rocks on your farm, for now)
const RANCH = null, PEN = null, RANCH_NESTS = []; // Marigold's ranch moves in with the livestock farms (zone 6)
// Villagers' homes are given in their cell's coordinates (js/data.js); turn them into map tiles.
// Those who are 'away' live in zones that aren't built yet, and don't appear for now.
for (const d of Object.values(NPCS)) if (d.cell) { const c = cellOf(d.cell); d.home = [c.x + d.home[0], c.y + d.home[1]]; delete d.cell; }

// The town's buildings: where each is on the plan (in squares: x, y, width, height, as drawn from
// the front, roof and all) and how it looks. Each stands on the bottom 60% of that rectangle; the
// rest of the picture rises above it. Numbers are the plan's.
const TOWN_HOUSES = [
  { id: 'bar', kind: 'bar', sq: [14, 4, 8, 6], label: 'Enter', action: 'shop', shop: 'bar', title: 'The Salt Herring', // 1
    look: { roof: '#3d4a44', wall: '#a83a2e', trim: '#f0ead8', chimney: 12, sign: 'mug', doorc: '#5a3a22' } },
  { id: 'seeds', kind: 'seedstore', sq: [24, 2, 5, 6], label: 'Shop', action: 'shop', shop: 'seeds', title: "Thistle's Seed Shop", // 2
    look: { roof: '#4f7a4a', wall: '#f0dcb0', trim: '#7a5030', sign: 'seed', awning: '#5fbf4a' } },
  { id: 'clinic', kind: 'clinic', sq: [29, 6, 5, 6], label: 'Shop', action: 'shop', shop: 'apothecary', title: "Mirabel's Clinic", // 3
    look: { roof: '#3f5a7a', wall: '#ece8dc', trim: '#8a3a3a', sign: 'cross' } },
  { id: 'tailor', kind: 'tailor', sq: [29, 17, 6, 5], label: 'Shop', action: 'shop', shop: 'tailor', title: "Ingrid's Tailor", // 4
    look: { roof: '#4a3a5a', wall: '#d8a040', trim: '#5a3a22', sign: 'needle', awning: '#c8506a' } },
  { id: 'store', kind: 'store', sq: [3, 9, 8, 6], label: 'Shop', action: 'shop', shop: 'store', title: "Halvard's General Store", // 5
    look: { roof: '#3a4a3a', wall: '#5a7aa0', trim: '#f0ead8', sign: 'crate', awning: '#e7b85a' } },
  { id: 'warehouse', kind: 'warehouse', sq: [1, 49, 8, 6], label: 'Look', action: 'msg', title: 'The dock warehouse', // 7
    msg: 'The dock warehouse. Crates of salted fish, rope and timber wait for the next boat.',
    look: { roof: '#3a3a40', wall: '#8a3028', trim: '#e8e0d0', sign: 'fish', doorc: '#e8e0d0' } },
  { id: 'cottage', kind: 'redhouse', sq: [3, 19, 4, 5], label: 'Knock', action: 'msg', title: 'The red cottage', msg: 'Nobody answers. A note on the door reads: "Gone fishing!"',
    look: { roof: '#3a4040', wall: '#a83a2e', trim: '#f0ead8' } },
  { id: 'workshop', kind: 'workshop', sq: [14, 24, 7, 5], label: 'Shop', action: 'shop', shop: 'forge', title: "Bram's Workshop", // Bram, until the blacksmith (zone 6) opens
    look: { roof: '#4a4a55', wall: '#9a8a78', trim: '#5a4030', chimney: 10, stone: true, sign: 'anvil', glass: '#ffb070' } },
  { id: 'tallhouse', kind: 'tallhouse', sq: [22, 23, 4, 6], label: 'Knock', action: 'msg', title: 'The yellow house', msg: 'A tall yellow house. Somebody inside is practising the fiddle, badly.',
    look: { roof: '#3a4a4a', wall: '#e0b040', trim: '#f0ead8' } },
  { id: 'elder', kind: 'townhall', sq: [34, 24, 6, 5], label: 'Knock', action: 'msg', title: 'The town hall', msg: "Fernhollow's town hall, where Elder Oswin lives. He's usually out by the fountain during the day.",
    look: { roof: '#2f4a6a', wall: '#ece8dc', trim: '#3a4a6a', chimney: 2 } },
];
// A town house's footprint (tiles) and picture size
function townHouseBox(t) {
  const [x, y, w, h] = t.sq.map(v => v * TK), fh = Math.round(h * 0.6);
  return { x, y: y + h - fh, w, h: fh, ht: h * 16, door: Math.floor((w - 1) / 2) };
}

const BUILDING_DEFS = [
  // Your farm
  { cell: 'farm', id: 'house', kind: 'farmhouse', x: 30, y: 8, w: 9, h: 6, door: 4, label: 'Sleep', action: 'sleep' },
  { cell: 'farm', id: 'portal', kind: 'portal', x: 46, y: 9, w: 2, h: 2, label: 'Step through', action: 'realm', any: true },
  { cell: 'farm', id: 'cave', kind: 'cave', x: 8, y: 11, w: 3, h: 2, door: 1, label: 'Enter the Depths', action: 'dungeon' },
  // The town
  ...TOWN_HOUSES.map(t => { const b = townHouseBox(t); return { cell: 'town', id: t.id, kind: t.kind, x: b.x, y: b.y, w: b.w, h: b.h, door: b.door, label: t.label, action: t.action, shop: t.shop, title: t.title, msg: t.msg }; }),
  { cell: 'town', id: 'fountain', kind: 'fountain', x: 49, y: 21, w: 3, h: 3, label: 'Wish', action: 'fountain', any: true }, // on the plaza (the plan's little square)
  // The festival grounds
  { cell: 'festival', id: 'obelisk', kind: 'obelisk', x: 23, y: 15, w: 2, h: 2, label: 'Look', action: 'msg', any: true, msg: 'The Obelisk. Older than the town, carved with runes nobody can read. Every festival in Fernhollow gathers around it.' },
  { cell: 'festival', id: 'moonwell', kind: 'moonwell', x: 33, y: 6, w: 3, h: 3, label: 'Drink', action: 'moonwell', any: true },
].map(d => { const c = cellOf(d.cell); return Object.assign({}, d, { x: c.x + d.x, y: c.y + d.y }); });

// Roads off the edge of a cell: step onto one and you arrive in the next cell
const EXITS = [
  { from: 'farm', rect: [34, 55, 35, 55], to: 'town', arrive: [46, 3], dir: 0 },
  { from: 'town', rect: [45, 0, 47, 0], to: 'farm', arrive: [34, 53], dir: 1 },
  { from: 'town', rect: [111, 29, 111, 31], to: 'festival', arrive: [2, 16], dir: 3 },
  { from: 'festival', rect: [0, 16, 0, 17], to: 'town', arrive: [108, 30], dir: 2 },
];

OVERWORLD.cells = CELLS; OVERWORLD.exits = EXITS;
const cellIn = (m, id) => m.cells.find(c => c && c.id === id);

// ---------- Building the valley ----------
function genWorld() {
  World = OVERWORLD; W = OW; H = OH;
  const G = World.ground, O = World.obj;
  G.fill(GND.VOID); O.fill(0); World.wet.fill(0); World.bmap.fill(-1); World.farm.fill(0); World.cliffD.fill(0);
  World.crops.clear(); World.hp.clear(); World.buildings = []; World.signs.clear();
  for (const c of CELLS) if (c) for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) G[idx(x, y)] = GND.GRASS;
  genFarm(painter(OVERWORLD, 'farm', 1)); genTown(painter(OVERWORLD, 'town', 1)); genFestival(painter(OVERWORLD, 'festival', 1));
  for (const def of BUILDING_DEFS) stampBuilding(def);
  CAVE = World.buildings.find(b => b.id === 'cave');
  finishCells(OVERWORLD);
  stampGooseSign();
  stampRuneStones(OVERWORLD, 'w1');
}
// A building: its tiles become solid, and it remembers its door
function stampBuilding(def) {
  const b = Object.assign({}, def), bi = World.buildings.length;
  b.doorTile = def.door != null ? [b.x + def.door, b.y + b.h - 1] : null;
  World.buildings.push(b);
  for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { const i = idx(x, y); World.obj[i] = OB.BLOCK; World.bmap[i] = bi; if (World.ground[i] === GND.PATH && !def.keepGround) World.ground[i] = GND.GRASS; }
  return b;
}
// After the buildings: a short path from every door down to the nearest street, the cliff faces,
// room between the trees, and the areas
function finishCells(m) {
  const G = m.ground, O = m.obj;
  for (const b of m.buildings) if (b.doorTile && !b.any) for (let y = b.doorTile[1] + 1, n = 0; n < 14; y++, n++) {
    const i = idx(b.doorTile[0], y), g = G[i];
    if (g === GND.PATH || g === GND.PLAZA || g === GND.BRIDGE || m.bmap[i] >= 0 || blockedGround(g)) break;
    if (g === GND.GRASS || g === GND.SAND || g === GND.ROCKY) { G[i] = GND.PATH; O[i] = 0; if (G[i + 1] === GND.GRASS) { G[i + 1] = GND.PATH; O[i + 1] = 0; } }
  }
  cliffDepth();
  thinTrees(m);
  stampAreas(m);
}
// Painting a cell. Shapes are given in the valley's own units (a valley cell's tiles); K scales
// them up, so the Aether Vale (K = 2) gets the same land at twice the size. g/tset/free/scatter
// work on single tiles (the cell's own tile coordinates); rect/road/woods/put/sign take units.
function painter(m, id, K) {
  const c = cellIn(m, id), G = m.ground, O = m.obj;
  const ok = (x, y) => x >= 0 && y >= 0 && x < c.w && y < c.h;
  const I = (x, y) => (c.y + y) * m.W + c.x + x;
  const S = v => Math.round(v * K), T = v => Math.floor(v * K + (K - 1) / 2); // units -> tiles (an edge; a single tile's middle)
  const p = {
    c, K, ok, I, S, vw: c.w / K, vh: c.h / K, m,
    g: (x, y) => (ok(x, y) ? G[I(x, y)] : GND.VOID),
    o: (x, y) => (ok(x, y) ? O[I(x, y)] : OB.BLOCK),
    tset: (x, y, g, o) => { if (!ok(x, y)) return; const i = I(x, y); if (g != null) G[i] = g; if (o != null) O[i] = o; },
    free: (x, y) => ok(x, y) && !O[I(x, y)] && !blockedGround(G[I(x, y)]) && G[I(x, y)] !== GND.PATH && G[I(x, y)] !== GND.BRIDGE && G[I(x, y)] !== GND.PLAZA,
    // every tile, with its position in units too
    each: fn => { for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) fn(x, y, (x + 0.5) / K, (y + 0.5) / K); },
    rect: (x0, y0, x1, y1, g, o) => { for (let y = S(y0); y < S(y1 + 1); y++) for (let x = S(x0); x < S(x1 + 1); x++) p.tset(x, y, g, o); },
    road: (pts, w = 2) => carvePath(pts.map(([x, y]) => [c.x + S(x), c.y + S(y)]), Math.round(w * K)),
    put: (x, y, o) => p.tset(T(x), T(y), null, o),
    sign: (x, y, text) => { const X = T(x), Y = T(y); if (!ok(X, Y)) return; const i = I(X, Y); O[i] = OB.SIGN; m.signs.set(i, text); },
    // A thick edge of pines (with the odd oak): nobody walks through these
    woods: (x0, y0, x1, y1) => { for (let y = S(y0); y < S(y1 + 1); y++) for (let x = S(x0); x < S(x1 + 1); x++) if (ok(x, y) && G[I(x, y)] === GND.GRASS) { G[I(x, y)] = GND.FOREST; O[I(x, y)] = OB.DENSE; } },
    // scatter on open grass over an area given in units: [chance, object] pairs, tried in order
    scatter: (x0, y0, x1, y1, table, seed, skip) => scatter(p, S(x0), S(y0), S(x1 + 1) - 1, S(y1 + 1) - 1, table, seed, skip && ((x, y) => skip((x + 0.5) / K, (y + 0.5) / K))),
  };
  return p;
}
// Water and the sand along it (anything land-side within a tile of open water becomes beach)
function beaches(p) {
  const { c, g, tset } = p, add = [];
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    if (g(x, y) !== GND.GRASS) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (g(x + dx, y + dy) === GND.WATER) { add.push([x, y]); break; }
  }
  for (const [x, y] of add) tset(x, y, GND.SAND, 0);
}
// Scatter things on open grass (tile coordinates): [chance, object] pairs, tried in order
function scatter(p, x0, y0, x1, y1, table, seed, skip) {
  const r = mulberry32(seed);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const h = r();
    if (!p.free(x, y) || p.g(x, y) !== GND.GRASS || (skip && skip(x, y))) continue;
    let acc = 0;
    for (const [ch, o] of table) { acc += ch; if (h < acc) { p.tset(x, y, null, o); break; } }
  }
}
// How far down each cliff tile is (for drawing the rock face)
function cliffDepth() {
  const G = World.ground;
  for (let x = 0; x < W; x++) for (let y = H - 1; y >= 0; y--) {
    const i = idx(x, y);
    if (G[i] !== GND.CLIFF) continue;
    World.cliffD[i] = Math.min(9, (y < H - 1 && G[i + W] === GND.CLIFF ? World.cliffD[i + W] : 0) + 1);
  }
}

// Zone 5: your farm (the Faewild Glade in the Vale). The river runs down its east side; the woods
// (zone 3) are up the hill to the north, past a rockslide; the road south goes down into town. An
// old mine in the rocks of the north-west corner leads to Moonfall Depths (caved in, in the Vale).
function genFarm(p, vale) {
  const { c, K, rect, road, sign, tset } = p;
  // The river, along the east edge (the livestock farms are on the far bank)
  p.each((x, y, ux, uy) => { if (ux >= 66 + Math.sin(uy / 7) * 1.5 - 3) tset(x, y, GND.WATER, 0); });
  // Woods all round: up the hill (north), the west edge, and the slope down to town (south)
  p.woods(0, 0, 63, 2); p.woods(0, 0, 2, p.vh - 1); p.woods(0, p.vh - 3, 63, p.vh - 1);
  // The rocky knoll in the north-west, with the old mine in its face, and stony ground below it
  p.each((x, y, ux, uy) => {
    const X = Math.floor(ux), Y = Math.floor(uy);
    if (X >= 3 && X <= 17 && Y >= 3 && Y <= 12 && !((X < 5 || X > 15) && Y < 5)) tset(x, y, GND.CLIFF, 0);
    else if (Y >= 13 && (ux - 10.5) ** 2 / 90 + (uy - 13.5) ** 2 / 25 <= 1) tset(x, y, GND.ROCKY, 0);
  });
  beaches(p);
  // Paths: your door down to the road south, and up to the rockslide on the trail to the woods
  road([[34, 14], [34, 55.5]]);
  road([[34, 7], [34, 3]]);
  road([[33, 17], [20, 17], [9, 15], [9, 13]], 1); // to the mine
  // Everything you can till: grass inside the woods and the river
  p.each((x, y, ux, uy) => { if (ux >= 3 && ux < 63 && uy >= 3 && uy < p.vh - 3 && p.g(x, y) === GND.GRASS) p.m.farm[p.I(x, y)] = 1; });
  const yard = (ux, uy) => ux >= 26 && ux <= 50 && uy >= 6 && uy <= 19;
  if (vale) { // the glade: fae flowers and old oaks, nobody's ever farmed it
    p.scatter(3, 3, 62, p.vh - 4, [[0.05, OB.DEW], [0.02, OB.MOONBLOOM], [0.03, OB.HEATHER], [0.01, OB.OAK], [0.02, OB.WEED], [0.003, OB.BIGSHROOM]], 5250, yard);
    p.scatter(3, 13, 20, 18, [[0.12, OB.ROCK], [0.05, OB.CRYSTAL], [0.04, OB.GEMROCK], [0.04, OB.BOULDER], [0.02, OB.GLOW]], 5251);
  } else { // weeds, twigs, stones and the odd tree, like a farm nobody's worked for years
    p.scatter(3, 3, 62, p.vh - 4, [[0.09, OB.WEED], [0.04, OB.TWIG], [0.04, OB.ROCK], [0.015, OB.OAK], [0.005, OB.BOULDER], [0.006, OB.STUMP]], 5150, yard);
    p.scatter(3, 13, 20, 18, [[0.18, OB.ROCK], [0.06, OB.ORE], [0.05, OB.CRYSTAL], [0.04, OB.BOULDER]], 5151);
  }
  // The rockslide on the trail north, and signs
  rect(33, 2, 36, 2, GND.FOREST, OB.DENSE);
  sign(36, 4, vale ? 'Fallen stones glimmer across the trail north to Moonwell Wood. The way is closed... for now.' : 'A rockslide blocks the trail up into the woods. The way north is closed... for now.');
  sign(36, 52, vale ? 'South: the road down to Highhollow and the harbor.' : 'South: the road down to Fernhollow and the fjord.');
  if (vale) return;
  sign(12, 15, 'An old mine. The miners say it goes down and down: Moonfall Depths.');
  const put = ({ x, y }, o) => p.tset(x - c.x, y - c.y, null, o);
  put(SHIP_BIN, OB.CRATE); put(TEST_CHEST, OB.TESTCHEST);
  put(LOVE_SIGN, OB.LOVESIGN); p.m.signs.set(idx(LOVE_SIGN.x, LOVE_SIGN.y), LOVE_SIGN.text);
}

// Zone 7: the town (Fernhollow; Highhollow in the Vale), on the fjord. The river comes down the
// east side (a bridge crosses to zone 8) and empties into the big lake along the south shore, where
// the dock is. Placed in squares of the plan (TK units each). The Vale's houses go in separately.
function genTown(p, vale) {
  const { c, tset } = p, K = TK * p.K;
  const S = v => Math.round(v * K); // squares -> tiles
  const rectS = (x0, y0, x1, y1, g, o) => { for (let y = S(y0); y < S(y1 + 1); y++) for (let x = S(x0); x < S(x1 + 1); x++) tset(x, y, g, o); };
  const street = (pts, w = 3) => carvePath(pts.map(([x, y]) => [c.x + S(x) + p.K, c.y + S(y) + p.K]), w * p.K);
  const sign = (x, y, text) => { const X = S(x) + p.K, Y = S(y) + p.K; if (!p.ok(X, Y)) return; const i = p.I(X, Y); p.m.obj[i] = OB.SIGN; p.m.signs.set(i, text); };
  // The water's edge from the plan, as a ring around the land
  const shore = [[0, 0], [27, 0], [40, 1.5], [45.5, 4], [47, 9], [47.3, 20], [47, 36], [45, 45], [40, 47.5], [28, 48], [19, 48.2], [13, 50.5], [9.5, 55], [9, 64], [0, 64]];
  const inside = (px, py) => { let inn = false; for (let a = 0, b = shore.length - 1; a < shore.length; b = a++) { const [xa, ya] = shore[a], [xb, yb] = shore[b]; if ((ya > py) !== (yb > py) && px < (xb - xa) * (py - ya) / (yb - ya) + xa) inn = !inn; } return inn; };
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (!inside((x + 0.5) / K, (y + 0.5) / K)) tset(x, y, GND.WATER, 0);
  beaches(p);
  // The edge of town on the land side: woods to the west and along the top
  const wood = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (p.g(x, y) === GND.GRASS) tset(x, y, GND.FOREST, OB.DENSE); };
  wood(0, 0, 4 * p.K - 1, S(49)); wood(0, 0, S(22) - 1, 2 * p.K - 1); wood(S(24), 0, S(28) - 1, 2 * p.K - 1);
  // Streets (from the plan)
  street([[22, 0], [22, 15]]);                    // north: the road up to the farm
  street([[20, 14], [56, 14]]);                   // main street, east over the bridge
  street([[11, 10], [23, 10]]);                   // past the bar and the park
  street([[11, 10], [11, 27]]);                   // the west street
  street([[2, 15], [12, 15]]);                    // in front of the general store
  street([[2, 24], [12, 24]]);                    // the red cottage
  street([[27, 15], [27, 31]]);                   // the south street
  street([[11, 27], [14, 30], [37, 30]]);         // the lower lane
  street([[13, 32], [10, 40], [9, 46], [9, 54]], 2); // down the hill, past the warehouse, to the dock
  rectS(2, 55, 8, 56, GND.PATH, 0);
  // The dock: planks out over the water (a T)
  for (let y = S(56); y < S(58); y++) for (let x = S(9); x < S(20); x++) tset(x, y, GND.BRIDGE, 0);
  for (let y = S(58); y < S(63); y++) for (let x = S(15); x < S(17); x++) tset(x, y, GND.BRIDGE, 0);
  // The plaza round the fountain (the plan's little square), and the park (6), which is
  // Highhollow's market square in the Vale
  for (let y = S(9); y < S(14); y++) for (let x = S(23.5); x < S(27); x++) if (p.g(x, y) === GND.GRASS) tset(x, y, GND.PLAZA);
  if (vale) rectS(13, 12, 19.5, 22.5, GND.PLAZA, 0);
  else {
    for (const [x, y] of [[14, 13], [18.5, 16.5], [14, 21]]) tset(S(x), S(y), null, OB.OAK);
    carvePath([[c.x + S(13), c.y + S(17.5)], [c.x + S(20), c.y + S(17.5)]], 1); // a little path through the park
    scatter(p, S(13), S(12), S(20) - 1, S(23) - 1, [[0.1, OB.HEATHER], [0.05, OB.DEW], [0.02, OB.BUSH]], 7106);
    sign(19, 12, 'Fernhollow Park. Please keep off the heather. (Nobody does.)');
  }
  // Lamps along the streets
  for (const [x, y] of [[21, 3], [21, 9], [24, 16], [33, 13], [40, 16], [45, 13], [10, 13], [13, 17], [10, 22], [26, 20], [29, 28], [20, 32], [33, 32], [11, 44], [26, 13], [38, 13]]) {
    const X = S(x) + p.K, Y = S(y) + p.K;
    if (p.free(X, Y)) tset(X, Y, null, OB.LAMP);
  }
  sign(24, 0.6, vale ? 'Highhollow, on the Shimmering Sea. North: the road up to the Faewild Glade.' : 'Fernhollow, on the fjord. North: up the hill to your farm.');
  sign(45, 16, vale ? 'East over the bridge: the Moonlit Meadow. Mind the wisps after dark.' : 'East over the bridge: the festival grounds.');
  sign(10.5, 47, vale ? 'Down to the harbor. Ships from three kingdoms dock here.' : 'Down to the dock. Boats come and go with the tide.');
  // Open meadow down to the shore, with a few trees and flowers
  scatter(p, 4 * p.K, S(33), S(46), S(48), vale
    ? [[0.012, OB.OAK], [0.004, OB.PINE], [0.04, OB.DEW], [0.02, OB.MOONBLOOM], [0.03, OB.HEATHER], [0.008, OB.BUSH]]
    : [[0.012, OB.OAK], [0.006, OB.PINE], [0.04, OB.HEATHER], [0.03, OB.DEW], [0.006, OB.WEED], [0.008, OB.BUSH]], vale ? 7207 : 7107);
}

// Zone 8: the festival grounds (the Moonlit Meadow in the Vale), across the river from town. A ring
// of flagstones round the old Obelisk; the lake along the south.
function genFestival(p, vale) {
  const { rect, road, sign, tset } = p;
  p.each((x, y, ux, uy) => { if (ux <= 4.5 + Math.sin(uy / 5)) tset(x, y, GND.WATER, 0); }); // the river (west)
  p.each((x, y, ux, uy) => { if (uy >= 31 + Math.sin(ux / 6) * 1.2) tset(x, y, GND.WATER, 0); }); // the lake (south)
  beaches(p);
  p.woods(5, 0, p.vw - 1, 2); p.woods(p.vw - 3, 0, p.vw - 1, 29);
  // The bridge from town, and the path to the Obelisk
  rect(0, 16, 7, 17, GND.BRIDGE, 0);
  road([[8, 16], [16, 16]]);
  p.each((x, y, ux, uy) => { if ((ux - 24) ** 2 + (uy - 16.5) ** 2 <= 52 && p.g(x, y) === GND.GRASS) tset(x, y, GND.PLAZA, 0); });
  road([[24, 9], [24, 3]]); road([[30, 12], [34, 12], [34, 9]]);
  // The way north to zone 6 is fenced off for now
  rect(22, 2, 26, 2, GND.GRASS, 0); for (let x = p.S(22); x < p.S(27); x++) tset(x, p.S(3) - 1, null, OB.FENCE);
  sign(27, 3, vale ? 'North: Sunfield Farms. The road is closed until the harvest.' : 'North: the livestock farms. The gate is shut until the herders arrive.');
  sign(8, 14, vale ? 'The Moonlit Meadow. Wild and lovely, and the wisps are not always friendly.' : 'The Festival Grounds. Every festival in Fernhollow gathers around the Obelisk.');
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, X = p.S(23.5 + Math.cos(a) * 8.5), Y = p.S(16 + Math.sin(a) * 8.5); if (p.free(X, Y) || p.g(X, Y) === GND.PLAZA) tset(X, Y, null, vale ? OB.GLOW : OB.LAMP); }
  const room = (ux, uy) => (ux - 23.5) ** 2 + (uy - 16) ** 2 < 100 || (ux >= 29 && ux <= 41 && uy >= 3 && uy <= 14); // (round the plaza and the Moonwell)
  p.scatter(5, 3, 40, 30, vale
    ? [[0.025, OB.OAK], [0.01, OB.PINE], [0.05, OB.MOONBLOOM], [0.04, OB.DEW], [0.03, OB.GLOW], [0.006, OB.BIGSHROOM], [0.01, OB.BUSH], [0.004, OB.CRYSTAL]]
    : [[0.03, OB.OAK], [0.015, OB.PINE], [0.07, OB.HEATHER], [0.05, OB.DEW], [0.03, OB.WEED], [0.01, OB.BUSH]], vale ? 8208 : 8108, room);
}

// ---------- Cells as areas (each map with cells: the valley and the Aether Vale) ----------
const areaAt = (x, y) => (World.areaMap && inb(x, y) ? World.areaMap[idx(x, y)] : 0);
function stampAreas(m = World) {
  m.areaMap = new Uint8Array(m.W * m.H);
  m.areaBox = m.cells.map(c => (c ? { x0: c.x, y0: c.y, x1: c.x + c.w - 1, y1: c.y + c.h - 1 } : null));
  m.cells.forEach((c, k) => { if (c) for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) m.areaMap[y * m.W + x] = k; });
}
// Walking onto an exit takes you to the next cell
function checkExits() {
  if (!World.exits || P.rollT > 0) return false;
  const tx = Math.floor(P.x / TS), ty = Math.floor((P.y - 3) / TS);
  for (const e of World.exits) {
    const a = cellIn(World, e.from), [x0, y0, x1, y1] = e.rect;
    if (!inRect({ x0: a.x + x0, y0: a.y + y0, x1: a.x + x1, y1: a.y + y1 }, tx, ty)) continue;
    const b = cellIn(World, e.to);
    P.x = (b.x + e.arrive[0]) * TS + 8; P.y = (b.y + e.arrive[1]) * TS + 12; P.dir = e.dir; P.kx = P.ky = 0;
    return true;
  }
  return false;
}
// After loading a save: put back what the save doesn't keep (which tiles are buildings, the signs)
function restampStatic() {
  World.buildings.forEach((b, bi) => { for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { World.obj[idx(x, y)] = OB.BLOCK; World.bmap[idx(x, y)] = bi; } });
  World.obj[idx(LOVE_SIGN.x, LOVE_SIGN.y)] = OB.LOVESIGN;
  stampGooseSign();
  stampAreas(OVERWORLD);
}
// A sign across the path from the love sign. If something of yours is in the way, it stands on
// the nearest free spot of these instead.
function stampGooseSign() {
  const spots = GOOSE_SIGN.at.map(({ x, y }) => idx(x, y)), wild = o => !o || o === OB.WEED || o === OB.TWIG;
  let i = spots.find(k => World.obj[k] === OB.SIGN);
  if (i == null) i = spots.find(k => wild(World.obj[k]) && World.bmap[k] < 0 && !blockedGround(World.ground[k]) && World.ground[k] !== GND.TILLED && !World.crops.has(k));
  if (i == null) return;
  World.obj[i] = OB.SIGN; World.signs.set(i, GOOSE_SIGN.text);
}

// ---------- The world map ----------
// A drawn map of the whole valley, after the hand-drawn reference: the plateau and its lake (1, 2)
// above the cliffs, the woods (3, 4), your farm and the livestock farms (5, 6), the town and the
// festival grounds (7, 8) on the fjord. Zones that aren't open yet are shaded. Coordinates are in
// the reference drawing's pixels (1360 x 1800).
const MAP_ZONES = {
  1: { name: 'The Plateau (west)', r: [15, 25, 700, 320], note: 'the Depths' },
  2: { name: 'The Plateau (east)', r: [700, 25, 1356, 330], note: 'the witch' },
  3: { name: 'The Woods (west)', r: [15, 320, 700, 690] },
  4: { name: 'The Woods (east)', r: [700, 330, 1356, 810] },
  5: { name: 'Your Farm', r: [15, 690, 690, 1240], cell: 'farm' },
  6: { name: 'The Livestock Farms', r: [700, 810, 1356, 1240], note: 'ranch, smithy' },
  7: { name: 'Fernhollow', r: [15, 1240, 900, 1796], cell: 'town' },
  8: { name: 'The Festival Grounds', r: [900, 1240, 1356, 1796], cell: 'festival' },
};
// The Aether Vale's names for the same eight zones
const VALE_ZONE_NAMES = { 1: ['The Highlands (west)', 'the collapsed Depths'], 2: ['The Highlands (east)', 'the shrine'], 3: ['Moonwell Wood', 'the wisps'], 4: ['Sylvaran', 'the elves'],
  5: ['The Faewild Glade'], 6: ['Sunfield Farms', 'the farmers'], 7: ['Highhollow'], 8: ['The Moonlit Meadow'] };
function drawWorldMap(c, onTeleport) {
  const MW = 1360, MH = 1800, K = 0.5; // drawn at half size
  const vale = World === AETHER, M = World, zoneName = n => (vale ? VALE_ZONE_NAMES[n][0] : MAP_ZONES[n].name), zoneNote = n => (vale ? VALE_ZONE_NAMES[n][1] : MAP_ZONES[n].note);
  c.width = MW * K; c.height = MH * K;
  const g = c.getContext('2d');
  g.setTransform(K, 0, 0, K, 0, 0); g.imageSmoothingEnabled = true;
  const r = mulberry32(8282), path = (pts, close) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
  // Mountains all round, then the valley (an egg shape, narrower at the top)
  g.fillStyle = '#4a5468'; g.fillRect(0, 0, MW, MH);
  for (let k = 0; k < 260; k++) { const x = r() * MW, y = r() * MH, s = 18 + r() * 40; g.fillStyle = r() < 0.5 ? '#5a6478' : '#3e475a'; path([[x - s, y + s * 0.6], [x, y - s * 0.6], [x + s, y + s * 0.6]], true); g.fill(); g.fillStyle = '#e8eef4'; path([[x - s * 0.25, y - s * 0.3], [x, y - s * 0.6], [x + s * 0.25, y - s * 0.3]], true); g.fill(); }
  const valley = []; for (let k = 0; k <= 64; k++) { const a = k / 64 * Math.PI * 2, sx = Math.cos(a), sy = Math.sin(a); valley.push([700 + sx * (sy < 0 ? 560 : 640), 930 + sy * 920]); }
  g.fillStyle = '#7fb069'; path(valley, true); g.fill();
  g.save(); path(valley, true); g.clip();
  // The plateau (zones 1-2), a little paler and higher, and the cliffs below it
  g.fillStyle = '#9cc27e'; g.fillRect(0, 0, MW, 330);
  g.fillStyle = '#8a7a68'; g.fillRect(0, 305, MW, 50); g.fillStyle = '#6e604f'; for (let x = 0; x < MW; x += 26) g.fillRect(x, 330 + (x % 52 ? 6 : 0), 16, 18);
  // Woods (zones 3-4): dots of trees
  for (let k = 0; k < 900; k++) { const x = r() * MW, y = 360 + r() * 440; if (y > 690 && x < 700) continue; g.fillStyle = r() < 0.5 ? '#3f7a45' : '#2f6a3a'; g.beginPath(); g.arc(x, y, 9 + r() * 7, 0, Math.PI * 2); g.fill(); }
  // Your farm (5): fields; the livestock farms (6): fenced pastures and three houses
  g.fillStyle = '#a8c47a'; g.fillRect(160, 760, 470, 430);
  for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#8a6a3a' : '#9a7a44'; g.fillRect(230 + k * 60, 960, 40, 160); }
  g.fillStyle = '#c0503a'; g.fillRect(360, 830, 70, 44); g.fillStyle = '#3d4a44'; path([[352, 830], [395, 800], [438, 830]], true); g.fill();
  g.strokeStyle = '#e8dcc0'; g.lineWidth = 4; g.strokeRect(1040, 900, 200, 260); g.strokeRect(760, 960, 230, 200);
  for (const [x, y] of [[790, 860], [960, 860], [860, 1040]]) { g.fillStyle = '#d8a040'; g.fillRect(x, y, 50, 36); g.fillStyle = '#4a3a3a'; path([[x - 6, y], [x + 25, y - 24], [x + 56, y]], true); g.fill(); }
  // The big lake (south), the plateau lake, the river and the waterfalls
  g.fillStyle = '#3f7fd0';
  path([[0, 1500], [260, 1530], [470, 1610], [700, 1590], [960, 1560], [1180, 1540], [MW, 1500], [MW, MH], [0, MH]], true); g.fill();
  g.beginPath(); g.ellipse(760, 190, 230, 105, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#3f7fd0'; g.lineCap = 'round'; g.lineWidth = 30;
  path([[700, 300], [700, 360], [660, 450], [720, 560], [680, 680], [700, 820], [690, 1000], [700, 1180], [760, 1270], [900, 1290], [900, 1400], [880, 1560]]); g.stroke();
  g.lineWidth = 8; g.strokeStyle = '#c8a070'; g.setLineDash([14, 12]); path([[420, 340], [470, 420], [380, 480], [520, 560], [430, 640], [560, 700]]); g.stroke(); g.setLineDash([]); // the old trail up through the woods
  g.fillStyle = '#e8f6ff'; g.fillRect(740, 30, 40, 70); g.fillRect(690, 300, 22, 60); // the big falls, and the small one down the cliff
  // Town (7): houses round the park, the dock; the bridge over the river; the Obelisk (8)
  g.fillStyle = '#5a9a4a'; g.fillRect(310, 1330, 70, 110);
  const house = (x, y, wall, roof, w = 52) => { g.fillStyle = wall; g.fillRect(x, y, w, 34); g.fillStyle = roof; path([[x - 6, y], [x + w / 2, y - 24], [x + w + 6, y]], true); g.fill(); };
  house(300, 1290, '#a83a2e', '#3d4a44', 70); house(400, 1270, '#f0dcb0', '#4f7a4a', 40); house(450, 1300, '#ece8dc', '#3f5a7a', 44); house(160, 1320, '#5a7aa0', '#3a4a3a', 70);
  house(460, 1400, '#d8a040', '#4a3a5a'); house(170, 1420, '#a83a2e', '#3a4040', 40); house(300, 1470, '#9a8a78', '#4a4a55', 60); house(390, 1470, '#e0b040', '#3a4a4a', 36); house(520, 1470, '#ece8dc', '#2f4a6a');
  house(120, 1640, '#8a3028', '#3a3a40', 70);
  g.fillStyle = '#a36f3c'; g.fillRect(200, 1690, 130, 18); g.fillRect(256, 1690, 18, 70); g.fillRect(860, 1335, 80, 20);
  g.fillStyle = '#b8b0c8'; g.beginPath(); g.arc(1120, 1400, 80, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#8a8498'; path([[1108, 1430], [1114, 1330], [1126, 1330], [1132, 1430]], true); g.fill(); g.fillStyle = '#6fe3c8'; g.fillRect(1117, 1350, 6, 6); g.fillRect(1117, 1380, 6, 6);
  g.fillStyle = '#9fd4ff'; g.beginPath(); g.arc(1220, 1300, 22, 0, Math.PI * 2); g.fill(); // the Moonwell
  if (vale) { g.fillStyle = 'rgba(120,80,200,.18)'; g.fillRect(0, 0, MW, MH); for (let k = 0; k < 120; k++) { g.fillStyle = MOTE_COLS[k % 4]; g.fillRect(r() * MW, r() * MH, 5, 5); } } // the Vale shimmers
  g.restore();
  // Zones: closed ones shaded, the one you're in outlined; names
  const here = M.cells[curArea() || heroArea()] || null;
  g.lineWidth = 3; g.font = 'bold 34px "Pixelify Sans", monospace'; g.textAlign = 'center';
  for (const [n, z] of Object.entries(MAP_ZONES)) {
    const [x0, y0, x1, y1] = z.r, open = M.cells.some(cl => cl && cl.zone === +n), cur = here && here.zone === +n, name = zoneName(n), note = zoneNote(n);
    if (!open) { g.fillStyle = 'rgba(20,16,32,.45)'; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    g.strokeStyle = cur ? '#ffe58a' : 'rgba(255,255,255,.35)'; g.lineWidth = cur ? 8 : 3; g.strokeRect(x0 + 4, y0 + 4, x1 - x0 - 8, y1 - y0 - 8);
    const cx = (x0 + x1) / 2, cy = y0 + 54;
    g.lineWidth = 7; g.strokeStyle = 'rgba(20,12,30,.85)'; g.strokeText(name, cx, cy); g.fillStyle = open ? '#fff3d0' : '#c8c0d8'; g.fillText(name, cx, cy);
    if (!open) { g.font = '26px "Pixelify Sans", monospace'; const t = 'Not open yet' + (note ? ` (${note})` : ''); g.strokeText(t, cx, cy + 36); g.fillStyle = '#c8c0d8'; g.fillText(t, cx, cy + 36); g.font = 'bold 34px "Pixelify Sans", monospace'; }
  }
  // You: where you are inside your cell, placed in its zone
  if (here) {
    const z = MAP_ZONES[here.zone], [x0, y0, x1, y1] = z.r;
    const fx = clamp((P.x / TS - here.x) / here.w, 0, 1), fy = clamp((P.y / TS - here.y) / here.h, 0, 1);
    const px = x0 + 60 + fx * (x1 - x0 - 120), py = y0 + 110 + fy * (y1 - y0 - 150);
    g.fillStyle = '#ff4060'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(px, py, 18, 0, Math.PI * 2); g.fill(); g.stroke();
    g.font = 'bold 30px "Pixelify Sans", monospace'; g.lineWidth = 7; g.strokeStyle = 'rgba(20,12,30,.85)'; g.strokeText('You', px, py - 28); g.fillStyle = '#fff'; g.fillText('You', px, py - 28);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  // God mode: click a zone you can visit to go there
  c.classList.toggle('tp', !!Settings.god);
  c.onclick = e => {
    if (!Settings.god) return;
    const b = c.getBoundingClientRect(), mx = (e.clientX - b.left) / b.width * MW, my = (e.clientY - b.top) / b.height * MH;
    const n = Object.keys(MAP_ZONES).find(k => { const v = MAP_ZONES[k].r; return mx >= v[0] && mx < v[2] && my >= v[1] && my < v[3]; });
    const cl = n && M.cells.find(x => x && x.zone === +n);
    if (!cl) { Sound.play('error'); UI.toast('That zone is not open yet.'); return; }
    const spot = cl.id === 'farm' ? SPAWN : { x: cl.x + Math.floor(cl.w / 2), y: cl.y + Math.floor(cl.h / 2) };
    if (teleportTo(spot.x, spot.y)) { P.area = M.cells.indexOf(cl); snapCamera(); Sound.play('magic'); onTeleport && onTeleport(); UI.toast('Teleported.'); }
  };
}
