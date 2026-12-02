'use strict';
// ---------- Clutter art (not in the game yet) ----------
// Pots, barrels, crates and other odds and ends for the town, houses and dungeons. Nothing in the
// game uses them yet: the test range shows them for size checks, and tools/clutter-art.js saves
// them as PNG templates to paint over. Each will become 'clutter.<name>'.
// clutterArt() returns [set, name, width, height, where it goes, draw(g)] for each one.
function clutterArt() {
const W1 = '#8a5a34', W2 = '#a8743e', W3 = '#6b4429', WD = '#4b2e1c', IRON = '#5a5468', IRONL = '#8a8298';
const CLAY = '#c0703a', CLAYD = '#8a4a2a', CLAYL = '#e0904a', STONE = '#8a8298', STONED = '#5a5468', STONEL = '#b8b0c8';
const plank = (g, x, y, w, h, c = W1) => { R(g, c, x, y, w, h); R(g, shade(c, 0.15), x, y, w, 1); R(g, shade(c, -0.25), x, y + h - 1, w, 1); };
const barrel = (g, ox, oy, open) => {
  R(g, W1, ox + 3, oy + 3, 10, 15); R(g, W2, ox + 4, oy + 3, 3, 15); R(g, W3, ox + 11, oy + 3, 2, 15);
  R(g, W1, ox + 2, oy + 6, 12, 9); R(g, W2, ox + 3, oy + 6, 2, 9); R(g, W3, ox + 12, oy + 6, 2, 9);
  for (const y of [5, 10, 15]) { R(g, IRON, ox + (y === 10 ? 2 : 3), oy + y, y === 10 ? 12 : 10, 1); R(g, IRONL, ox + (y === 10 ? 3 : 4), oy + y, 2, 1); }
  if (open) { R(g, WD, ox + 3, oy + 1, 10, 3); R(g, '#3a78c8', ox + 4, oy + 2, 8, 1); R(g, '#a8d4f5', ox + 5, oy + 2, 2, 1); }
  else { R(g, W2, ox + 3, oy + 1, 10, 3); R(g, W3, ox + 3, oy + 3, 10, 1); R(g, WD, ox + 7, oy + 1, 1, 2); }
};
const crate = (g, ox, oy, w = 14, h = 13) => {
  R(g, W1, ox, oy, w, h); R(g, W2, ox, oy, w, 2); R(g, W3, ox, oy + h - 2, w, 2);
  R(g, W3, ox, oy, 2, h); R(g, W3, ox + w - 2, oy, 2, h);
  line(g, W3, ox + 2, oy + 2, ox + w - 3, oy + h - 3); line(g, W2, ox + 2, oy + 3, ox + w - 4, oy + h - 3);
  R(g, IRONL, ox + 1, oy + 1, 1, 1); R(g, IRONL, ox + w - 2, oy + 1, 1, 1); R(g, IRONL, ox + 1, oy + h - 2, 1, 1); R(g, IRONL, ox + w - 2, oy + h - 2, 1, 1);
};
const pot = (g, cx, by, r, c = CLAY) => {
  disc(g, cx, by - r, r, shade(c, -0.25)); disc(g, cx, by - r - 1, r - 1, c); disc(g, cx - 2, by - r - 2, Math.max(1, r - 4), shade(c, 0.2));
  R(g, shade(c, -0.35), cx - 3, by - 2 * r, 7, 2); R(g, shade(c, 0.1), cx - 3, by - 2 * r - 1, 7, 1); R(g, '#2a1a12', cx - 2, by - 2 * r, 5, 1);
};
const sack = (g, cx, by, c = '#c8a878') => {
  disc(g, cx, by - 6, 6, shade(c, -0.2)); disc(g, cx, by - 7, 5, c); R(g, c, cx - 3, by - 14, 6, 4); R(g, shade(c, -0.3), cx - 3, by - 11, 6, 1); R(g, '#6b4429', cx - 2, by - 12, 4, 1); disc(g, cx - 2, by - 8, 2, shade(c, 0.15));
};
return [
  // ---------- Town ----------
  ['Town', 'barrel', 16, 20, 'beside shops, docks and the market', g => barrel(g, 0, 1)],
  ['Town', 'barrelWater', 16, 20, 'rain barrels by houses', g => barrel(g, 0, 1, true)],
  ['Town', 'barrelStack', 32, 20, 'two barrels side by side, outside the tavern or the forge', g => { barrel(g, 0, 1); barrel(g, 14, 1); }],
  ['Town', 'crate', 16, 16, 'market stalls, the dock, shop doors', g => crate(g, 1, 2)],
  ['Town', 'crateStack', 16, 28, 'two crates stacked, by warehouses and stalls', g => { crate(g, 1, 14); crate(g, 2, 2, 12, 12); }],
  ['Town', 'crateApples', 16, 16, 'an open crate of apples at the market', g => { crate(g, 1, 4, 14, 11); R(g, WD, 3, 4, 10, 3); for (const [x, y] of [[4, 3], [7, 2], [10, 3], [5, 5], [9, 5]]) { disc(g, x, y + 1, 2, '#c0303a'); R(g, '#ff8a8a', x - 1, y, 1, 1); } }],
  ['Town', 'sack', 16, 16, 'grain sacks by the mill, shops and farms', g => sack(g, 8, 15)],
  ['Town', 'sackPile', 32, 16, 'a heap of sacks', g => { sack(g, 8, 15); sack(g, 22, 15, '#b89868'); sack(g, 15, 12, '#d8b888'); }],
  ['Town', 'potClay', 16, 16, 'by doorsteps and walls', g => pot(g, 8, 15, 6)],
  ['Town', 'potTall', 16, 20, 'a tall amphora by the plaza and temple', g => { disc(g, 8, 12, 6, CLAYD); disc(g, 8, 11, 5, CLAY); R(g, CLAY, 6, 2, 5, 6); R(g, CLAYD, 5, 1, 7, 2); R(g, CLAYL, 6, 4, 1, 3); disc(g, 6, 9, 2, CLAYL); R(g, CLAYD, 7, 17, 3, 2); for (let x = 3; x < 13; x += 2) R(g, '#f0d27a', x, 11, 1, 1); }],
  ['Town', 'potFlowers', 16, 20, 'flower pots on steps and window sills', g => { pot(g, 8, 19, 5); for (const [x, y, c] of [[5, 7, '#e05a6a'], [8, 5, '#ffd85a'], [11, 7, '#ff8fb8'], [7, 9, '#ffffff'], [10, 9, '#e05a6a']]) { R(g, '#4f9a3a', x, y + 2, 1, 4); disc(g, x, y, 1, c); } }],
  ['Town', 'planter', 32, 16, 'a long planter box along a wall', g => { plank(g, 1, 8, 30, 7); R(g, '#5a3a22', 2, 7, 28, 2); for (let x = 3; x < 29; x += 3) { R(g, '#4f9a3a', x, 3, 1, 5); disc(g, x, 3, 1, ['#e05a6a', '#ffd85a', '#ffffff', '#9a6aff'][x % 4]); } }],
  ['Town', 'bench', 32, 16, 'benches around the plaza and parks', g => { plank(g, 1, 3, 30, 3); plank(g, 1, 8, 30, 3); R(g, WD, 3, 6, 2, 8); R(g, WD, 27, 6, 2, 8); R(g, WD, 3, 11, 2, 4); R(g, WD, 27, 11, 2, 4); }],
  ['Town', 'cart', 32, 24, 'a handcart at the market or farm', g => { plank(g, 4, 6, 24, 9); R(g, W3, 4, 6, 24, 2); for (let x = 6; x < 28; x += 5) R(g, W3, x, 8, 1, 7); line(g, W3, 28, 12, 31, 16); disc(g, 10, 18, 5, WD); disc(g, 10, 18, 3, W2); R(g, WD, 10, 18, 1, 1); disc(g, 22, 18, 5, WD); disc(g, 22, 18, 3, W2); R(g, WD, 22, 18, 1, 1); sack(g, 13, 7, '#d8b888'); }],
  ['Town', 'wheelbarrow', 32, 16, 'gardens and building sites', g => { R(g, IRON, 6, 4, 16, 6); R(g, IRONL, 6, 4, 16, 1); R(g, STONED, 8, 3, 12, 2); line(g, W3, 22, 8, 31, 4); line(g, W3, 22, 9, 31, 5); disc(g, 8, 12, 3, WD); disc(g, 8, 12, 1, W2); R(g, W3, 18, 10, 1, 5); }],
  ['Town', 'hayBale', 16, 16, 'farms, stables and the ranch', g => { R(g, '#d8b060', 1, 4, 14, 11); R(g, '#e8c870', 1, 4, 14, 2); R(g, '#b8903a', 1, 13, 14, 2); for (let x = 2; x < 15; x += 3) R(g, '#b8903a', x, 6, 1, 6); R(g, '#8a5a34', 5, 4, 1, 11); R(g, '#8a5a34', 10, 4, 1, 11); }],
  ['Town', 'firewood', 32, 16, 'a log pile against a house', g => { for (const [x, y] of [[4, 11], [11, 11], [18, 11], [25, 11], [8, 6], [15, 6], [22, 6], [12, 1]]) { disc(g, x, y, 3, W3); disc(g, x, y, 2, '#d8a868'); R(g, '#a8743e', x, y, 1, 1); } }],
  ['Town', 'trough', 32, 16, 'a water trough by stables and the ranch', g => { R(g, W3, 2, 4, 28, 9); R(g, W2, 2, 4, 28, 1); R(g, '#3a78c8', 4, 5, 24, 3); R(g, '#a8d4f5', 6, 5, 6, 1); R(g, WD, 4, 12, 2, 3); R(g, WD, 26, 12, 2, 3); }],
  ['Town', 'milkCans', 16, 20, 'two milk cans at the ranch or tavern', g => { for (const x of [1, 8]) { R(g, IRONL, x, 6, 7, 12); R(g, STONEL, x + 1, 6, 2, 12); R(g, IRON, x + 5, 6, 2, 12); R(g, IRON, x + 2, 3, 3, 4); R(g, IRONL, x + 1, 2, 5, 1); R(g, IRON, x, 10, 7, 1); } }],
  ['Town', 'basketFish', 16, 16, 'baskets of fish on the dock', g => { R(g, '#a8743e', 2, 7, 12, 8); for (let y = 8; y < 15; y += 2) R(g, '#8a5a34', 2, y, 12, 1); for (const [x, y] of [[4, 5], [9, 4], [7, 7]]) { R(g, '#8aa0b8', x, y, 5, 2); R(g, '#c8d8e8', x, y, 2, 1); R(g, '#5a6a8a', x + 5, y, 1, 2); } }],
  ['Town', 'noticeBoard', 32, 24, 'a notice board in the plaza', g => { R(g, WD, 4, 10, 2, 14); R(g, WD, 26, 10, 2, 14); plank(g, 2, 2, 28, 14, W2); R(g, W3, 2, 2, 28, 1); for (const [x, y, w, h, c] of [[5, 4, 6, 7, '#f0ead8'], [13, 5, 7, 5, '#e8d8a8'], [22, 4, 5, 8, '#f0ead8'], [14, 11, 5, 3, '#ffd0d8']]) { R(g, c, x, y, w, h); for (let k = 1; k < h - 1; k += 2) R(g, '#8a8298', x + 1, y + k, w - 2, 1); R(g, '#c0303a', x + (w >> 1), y, 1, 1); } }],
  ['Town', 'laundry', 32, 24, 'a washing line between two posts', g => { R(g, WD, 1, 2, 2, 22); R(g, WD, 29, 2, 2, 22); line(g, '#e8e8e8', 3, 4, 28, 5); for (const [x, w, h, c] of [[6, 6, 9, '#e05a6a'], [14, 5, 7, '#f0ead8'], [21, 6, 10, '#3f6aa8']]) { R(g, c, x, 5, w, h); R(g, shade(c, -0.2), x, 5 + h - 1, w, 1); R(g, '#c8a878', x + 1, 4, 1, 2); R(g, '#c8a878', x + w - 2, 4, 1, 2); } }],
  ['Town', 'bucket', 16, 16, 'by wells, troughs and gardens', g => { R(g, W1, 4, 7, 9, 8); R(g, W2, 5, 7, 2, 8); R(g, IRON, 4, 9, 9, 1); R(g, IRON, 4, 13, 9, 1); R(g, WD, 4, 6, 9, 2); R(g, '#3a78c8', 5, 6, 7, 1); line(g, IRONL, 4, 6, 8, 2); line(g, IRONL, 8, 2, 12, 6); }],
  // ---------- Houses ----------
  ['Houses', 'stool', 16, 16, 'by tables, hearths and counters', g => { disc(g, 8, 6, 5, W3); disc(g, 8, 5, 5, W2); R(g, shade(W2, 0.2), 5, 3, 4, 1); R(g, WD, 4, 8, 2, 7); R(g, WD, 10, 8, 2, 7); R(g, W3, 6, 11, 4, 1); }],
  ['Houses', 'candleStand', 16, 24, 'a tall candle stand in corners', g => { R(g, IRON, 7, 6, 2, 16); R(g, IRON, 4, 21, 8, 2); R(g, IRONL, 7, 6, 1, 16); R(g, IRON, 5, 6, 6, 1); R(g, '#f0ead8', 6, 2, 4, 4); R(g, '#ffd04a', 7, 0, 2, 2); R(g, '#ff8a2a', 7, 1, 1, 1); }],
  ['Houses', 'books', 16, 16, 'a stack of books on floors and tables', g => { for (const [y, w, x, c] of [[12, 12, 2, '#c0503a'], [9, 10, 3, '#3f6aa8'], [6, 11, 2, '#5fbf4a'], [3, 8, 4, '#9a6aff']]) { R(g, c, x, y, w, 3); R(g, '#f0ead8', x + w - 1, y + 1, 1, 1); R(g, shade(c, -0.3), x, y + 2, w, 1); R(g, '#e7b85a', x + 2, y + 1, 2, 1); } }],
  ['Houses', 'teaTray', 16, 16, 'a teapot and cups on a table or tray', g => { R(g, W2, 1, 11, 14, 3); R(g, W3, 1, 13, 14, 1); disc(g, 6, 8, 3, '#e8e4f0'); R(g, '#c8c0d8', 4, 4, 4, 2); line(g, '#e8e4f0', 9, 7, 11, 5); R(g, '#3f6aa8', 4, 8, 4, 1); for (const x of [11, 13]) { R(g, '#e8e4f0', x - 1, 9, 3, 2); R(g, '#8a5a34', x, 9, 1, 1); } }],
  ['Houses', 'fern', 16, 20, 'a potted fern in corners and by windows', g => { pot(g, 8, 19, 4, '#8a5a34'); for (let k = 0; k < 7; k++) { const a = Math.PI * (1.1 + k * 0.13); line(g, k % 2 ? '#3f8f45' : '#5fbf4a', 8, 12, Math.round(8 + Math.cos(a) * 7), Math.round(12 + Math.sin(a) * 9)); } }],
  ['Houses', 'laundryBasket', 16, 16, 'a basket of washing', g => { R(g, '#c8a060', 2, 7, 12, 8); for (let y = 8; y < 15; y += 2) R(g, '#a8743e', 2, y, 12, 1); for (let x = 3; x < 14; x += 3) R(g, '#a8743e', x, 7, 1, 8); disc(g, 5, 6, 2, '#f0ead8'); disc(g, 9, 5, 2, '#e05a6a'); disc(g, 12, 6, 2, '#3f6aa8'); }],
  ['Houses', 'washTub', 16, 16, 'a wooden wash tub', g => { R(g, W1, 1, 6, 14, 9); R(g, W2, 2, 6, 3, 9); R(g, IRON, 1, 8, 14, 1); R(g, IRON, 1, 13, 14, 1); R(g, WD, 1, 5, 14, 2); R(g, '#a8d4f5', 2, 5, 12, 1); disc(g, 6, 4, 1, '#ffffff'); disc(g, 10, 3, 1, '#ffffff'); }],
  ['Houses', 'broom', 16, 24, 'a broom leaning on a wall', g => { line(g, W2, 10, 1, 7, 15); line(g, W3, 11, 1, 8, 15); for (let k = 0; k < 7; k++) line(g, '#d8b060', 7, 15, 3 + k, 23); R(g, '#8a5a34', 5, 15, 5, 2); }],
  ['Houses', 'chest', 16, 16, 'a storage chest at the foot of a bed', g => { R(g, W1, 1, 5, 14, 10); R(g, W2, 1, 3, 14, 4); R(g, W3, 1, 7, 14, 1); R(g, IRON, 1, 3, 2, 12); R(g, IRON, 13, 3, 2, 12); R(g, '#e7b85a', 7, 7, 2, 3); R(g, shade(W2, 0.2), 3, 3, 9, 1); }],
  ['Houses', 'clock', 16, 32, 'a grandfather clock against a wall', g => { R(g, W3, 3, 2, 10, 29); R(g, W1, 4, 3, 8, 27); R(g, W3, 2, 1, 12, 3); disc(g, 8, 9, 4, '#e7b85a'); disc(g, 8, 9, 3, '#f0ead8'); R(g, '#2a1a12', 8, 7, 1, 3); R(g, '#2a1a12', 8, 9, 2, 1); R(g, '#2a1a12', 6, 15, 4, 12); line(g, '#e7b85a', 8, 15, 8, 23); disc(g, 8, 24, 2, '#e7b85a'); }],
  ['Houses', 'painting', 16, 16, 'a painting for an inside wall', g => { R(g, '#e7b85a', 1, 2, 14, 12); R(g, '#a87a2a', 1, 13, 14, 1); R(g, '#9fd4ff', 2, 3, 12, 10); R(g, '#5fbf4a', 2, 9, 12, 4); disc(g, 6, 9, 3, '#3f8f45'); R(g, '#ffd85a', 11, 4, 2, 2); }],
  ['Houses', 'cookPot', 16, 16, 'a cooking pot by the hearth or stove', g => { disc(g, 8, 10, 6, '#2a2834'); R(g, '#3a3848', 2, 5, 12, 2); disc(g, 8, 5, 5, '#c86a3a'); R(g, '#e8a060', 6, 4, 2, 1); R(g, '#3a3848', 1, 6, 2, 1); R(g, '#3a3848', 13, 6, 2, 1); R(g, '#e8e8f0', 5, 1, 1, 2); R(g, '#e8e8f0', 9, 0, 1, 2); }],
  ['Houses', 'spinningWheel', 32, 24, 'a spinning wheel by a window', g => { disc(g, 12, 9, 8, WD); disc(g, 12, 9, 6, '#00000000'); g.clearRect(6, 4, 12, 11); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; line(g, W2, 12, 9, Math.round(12 + Math.cos(a) * 7), Math.round(9 + Math.sin(a) * 7)); } disc(g, 12, 9, 1, IRON); plank(g, 6, 18, 22, 3, W1); R(g, WD, 7, 20, 2, 4); R(g, WD, 25, 20, 2, 4); R(g, W3, 22, 9, 2, 10); disc(g, 23, 8, 2, '#f0ead8'); }],
  ['Houses', 'jars', 16, 16, 'jars of preserves on shelves or counters', g => { for (const [x, c, h] of [[1, '#e05a6a', 9], [6, '#ffd85a', 11], [11, '#7ae87a', 8]]) { R(g, '#c8e0f0', x, 15 - h, 4, h); R(g, c, x, 17 - h, 4, h - 3); R(g, '#ffffff', x, 16 - h, 1, h - 3); R(g, '#c8a060', x, 14 - h, 4, 2); } }],
  // ---------- Dungeons ----------
  ['Dungeons', 'bones', 16, 16, 'old bones on dungeon floors', g => { for (const [x0, y0, x1, y1] of [[2, 12, 12, 8], [4, 6, 13, 13], [3, 10, 9, 14]]) { line(g, '#e8e0c8', x0, y0, x1, y1); disc(g, x0, y0, 1, '#f0ead8'); disc(g, x1, y1, 1, '#f0ead8'); } }],
  ['Dungeons', 'skull', 16, 16, 'a skull in a corner', g => { disc(g, 8, 8, 5, '#d8d0b8'); disc(g, 7, 7, 4, '#f0ead8'); R(g, '#d8d0b8', 5, 11, 6, 3); R(g, '#2a1a12', 5, 8, 2, 2); R(g, '#2a1a12', 9, 8, 2, 2); R(g, '#2a1a12', 8, 10, 1, 1); for (let x = 6; x < 11; x += 2) R(g, '#8a8070', x, 13, 1, 1); }],
  ['Dungeons', 'boneHeap', 32, 16, 'a heap of bones and skulls', g => { disc(g, 16, 14, 9, '#b8b098'); disc(g, 16, 13, 8, '#d8d0b8'); for (const [x0, y0, x1, y1] of [[8, 10, 20, 6], [12, 12, 26, 9], [18, 4, 22, 13]]) line(g, '#f0ead8', x0, y0, x1, y1); disc(g, 11, 7, 3, '#f0ead8'); R(g, '#2a1a12', 10, 7, 1, 1); R(g, '#2a1a12', 12, 7, 1, 1); disc(g, 23, 10, 3, '#e8e0c8'); R(g, '#2a1a12', 22, 10, 1, 1); R(g, '#2a1a12', 24, 10, 1, 1); }],
  ['Dungeons', 'cobweb', 16, 16, 'a cobweb for a room corner (top-left; mirror it for the others)', g => { for (let k = 0; k < 4; k++) line(g, 'rgba(230,230,240,.85)', 0, 0, [15, 14, 9, 4][k], [4, 9, 14, 15][k]); for (const r of [4, 8, 12]) for (let a = 0; a <= 10; a++) { const t = a / 10 * Math.PI / 2; R(g, 'rgba(230,230,240,.7)', Math.round(Math.cos(t) * r), Math.round(Math.sin(t) * r), 1, 1); } }],
  ['Dungeons', 'rubble', 16, 16, 'broken stone and rubble', g => { for (const [x, y, r] of [[4, 11, 3], [10, 12, 3], [7, 8, 2], [13, 9, 2], [3, 6, 1]]) { disc(g, x, y, r, STONED); disc(g, x - 1, y - 1, Math.max(1, r - 1), STONE); R(g, STONEL, x - 1, y - r, 1, 1); } }],
  ['Dungeons', 'chains', 16, 16, 'chains hanging on a wall', g => { for (const x of [4, 11]) for (let y = 0; y < 14; y += 3) { R(g, IRON, x, y, 2, 3); R(g, IRONL, x, y, 1, 1); } R(g, IRON, 2, 13, 5, 2); R(g, IRON, 9, 13, 5, 2); }],
  ['Dungeons', 'cage', 16, 24, 'an empty hanging cage', g => { line(g, IRON, 8, 0, 8, 4); R(g, IRON, 2, 4, 12, 2); R(g, IRON, 2, 21, 12, 2); for (let x = 2; x < 15; x += 3) R(g, IRON, x, 5, 1, 17); R(g, IRONL, 2, 4, 12, 1); }],
  ['Dungeons', 'coffin', 16, 32, 'a coffin in crypts', g => { for (let y = 1; y < 31; y++) { const w = y < 9 ? 8 + Math.round(y * 0.5) : 12 - Math.round((y - 9) * 0.18); R(g, y % 6 === 0 ? W3 : '#5a3a26', 8 - (w >> 1), y, w, 1); } R(g, '#8a8298', 7, 6, 2, 12); R(g, '#8a8298', 5, 9, 6, 2); }],
  ['Dungeons', 'candelabra', 16, 24, 'a candelabra with dripping candles', g => { R(g, IRON, 7, 9, 2, 13); R(g, IRON, 4, 21, 8, 2); R(g, IRON, 2, 9, 12, 1); R(g, IRON, 2, 6, 1, 3); R(g, IRON, 13, 6, 1, 3); for (const x of [1, 7, 12]) { R(g, '#f0ead8', x, 3, 3, 4); R(g, '#ffd04a', x + 1, 1, 1, 2); R(g, '#d8d0b8', x, 6, 1, 2); } }],
  ['Dungeons', 'urn', 16, 20, 'a burial urn', g => { disc(g, 8, 12, 6, STONED); disc(g, 8, 11, 5, STONE); R(g, STONE, 5, 3, 7, 4); R(g, STONED, 4, 2, 9, 2); R(g, STONEL, 6, 7, 1, 6); R(g, '#9a6aff', 4, 12, 9, 1); R(g, STONED, 6, 17, 5, 2); }],
  ['Dungeons', 'brokenPot', 16, 16, 'smashed pots and shards', g => { disc(g, 7, 12, 4, CLAYD); disc(g, 7, 11, 3, CLAY); g.clearRect(7, 6, 6, 5); for (const [x, y] of [[12, 13], [13, 10], [3, 14], [11, 6]]) { R(g, CLAY, x, y, 2, 1); R(g, CLAYD, x, y + 1, 2, 1); } }],
  ['Dungeons', 'brokenBarrel', 16, 16, 'a smashed barrel', g => { for (const [x, y, x2, y2] of [[2, 14, 6, 5], [6, 14, 8, 6], [10, 14, 13, 7], [12, 14, 15, 10]]) { line(g, W1, x, y, x2, y2); line(g, W3, x + 1, y, x2 + 1, y2); } R(g, IRON, 1, 12, 14, 1); disc(g, 8, 14, 1, IRONL); }],
  ['Dungeons', 'moss', 16, 16, 'damp moss and puddles on old stone', g => { disc(g, 5, 10, 3, '#3f6a3a'); disc(g, 10, 11, 3, '#4f7a3a'); disc(g, 8, 8, 2, '#5f8a4a'); R(g, '#7aa05a', 7, 7, 1, 1); R(g, '#2a3a4a', 11, 4, 4, 2); R(g, '#5a7a9a', 12, 4, 2, 1); }],
  ['Dungeons', 'mushrooms', 16, 16, 'pale cave mushrooms', g => { for (const [x, h, c] of [[4, 7, '#c8b8e8'], [9, 10, '#e8d8f8'], [12, 5, '#a898c8']]) { R(g, '#e8e0d8', x, 15 - h, 1, h); disc(g, x, 15 - h, 2, c); R(g, '#ffffff', x - 1, 14 - h, 1, 1); } }],
  ['Dungeons', 'brokenRack', 16, 24, 'a toppled weapon rack', g => { R(g, W3, 1, 18, 14, 2); R(g, W3, 2, 8, 2, 12); line(g, W3, 13, 19, 10, 9); line(g, '#c8ccd6', 4, 10, 14, 4); line(g, '#c8ccd6', 3, 14, 11, 16); R(g, '#8a5a34', 3, 13, 2, 3); }],
];
}
