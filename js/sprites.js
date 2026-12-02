'use strict';
// All art is generated in code at startup. To use your own PNGs later, replace
// entries in SPR / SEAS / ICONS / CHAR with loaded images of the same size.
const SPR = {}, ICONS = {}, ICON_URL = {}, CHAR = {}, PORTRAIT_URL = {};
let SEAS = null;
const seasonCache = {};

const SEASON_PAL = [
  { grass: '#68b84a', forest: '#3f8a45', leaf: '#3c9a46', leaf2: '#62c05a', pine: '#2f6e45', weed: '#4f9a3a', bush: '#3f8f45', blossom: '#ffb8d8', flowers: ['#ffd85a', '#ff8fb8', '#ffffff'] },
  { grass: '#58a83c', forest: '#357a3a', leaf: '#2f8a3c', leaf2: '#4eae46', pine: '#2a6440', weed: '#468f34', bush: '#357f3d', berries: '#e0405a', flowers: ['#ff6a5a', '#ffd85a', '#7ab8ff'] },
  { grass: '#a9a04a', forest: '#7a7a3a', leaf: '#d0762c', leaf2: '#eaa83c', pine: '#3a6440', weed: '#9a8a3a', bush: '#b8702c', flowers: ['#e8a23c', '#c8503a', '#f0d27a'] },
  { grass: '#e6eef5', forest: '#d2dde8', leaf: null, leaf2: null, pine: '#3a5a50', weed: '#a8b0b8', bush: '#8aa0a0', snow: true, flowers: [] },
];

function speckle(g, base, seed, dkAmt, ltAmt, pd, pl) {
  const dk = shade(base, -dkAmt), lt = shade(base, ltAmt);
  R(g, base, 0, 0, 16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const h = hash2(x, y, seed);
    if (h < pd) R(g, dk, x, y); else if (h > 1 - pl) R(g, lt, x, y);
  }
  return [dk, lt];
}

// ---------- Seasonal sprites ----------
function buildSeason(si) {
  if (seasonCache[si]) return seasonCache[si];
  const p = SEASON_PAL[si], out = {};
  out.grass = [0, 1, 2, 3].map(v => mk(16, 16, g => {
    const [dk, lt] = speckle(g, p.grass, 11 + v * 7, 0.12, 0.12, 0.06, 0.04);
    if (!p.snow) {
      for (let i = 0; i < 5; i++) {
        const x = 1 + Math.floor(hash2(i, v, 3) * 14), y = 2 + Math.floor(hash2(v, i, 4) * 12);
        R(g, dk, x, y, 1, 2); R(g, lt, x + 1, y - 1, 1, 1);
      }
    } else {
      for (let i = 0; i < 4; i++) R(g, '#ffffff', Math.floor(hash2(i, v, 5) * 16), Math.floor(hash2(v, i, 6) * 16));
      R(g, '#c8d6e4', Math.floor(hash2(9, v, 5) * 14), Math.floor(hash2(v, 9, 6) * 14), 2, 1);
    }
    if (v === 3 && p.flowers.length) {
      for (let i = 0; i < 3; i++) {
        const x = 2 + Math.floor(hash2(i, 7, 8) * 11), y = 2 + Math.floor(hash2(7, i, 8) * 11), c = p.flowers[i % p.flowers.length];
        R(g, c, x - 1, y); R(g, c, x + 1, y); R(g, c, x, y - 1); R(g, c, x, y + 1); R(g, '#fff2a0', x, y);
      }
    }
  }));
  out.forest = [0, 1, 2].map(v => mk(16, 16, g => {
    speckle(g, p.forest, 21 + v, 0.15, 0.1, 0.08, 0.04);
    for (let i = 0; i < 3; i++) {
      const x = Math.floor(hash2(i, v, 22) * 14), y = Math.floor(hash2(v, i, 23) * 15);
      R(g, p.snow ? '#ffffff' : shade(p.forest, -0.3), x, y, 2, 1);
    }
  }));
  // Highland plateau above the cliffs, and the cliff face itself (0 = top lip, 1 = bottom)
  const hi = p.snow ? '#e4ecf3' : '#8a7f72', lip = p.snow ? '#ffffff' : p.grass;
  out.plateau = [0, 1].map(v => mk(16, 16, g => {
    speckle(g, hi, 80 + v, 0.14, 0.1, 0.1, 0.05);
    R(g, shade(hi, -0.2), Math.floor(hash2(v, 1, 84) * 10), 3 + v * 6, 5, 1);
    for (let k = 0; k < 3; k++) { const x = Math.floor(hash2(k, v, 81) * 14), y = Math.floor(hash2(v, k, 82) * 14); R(g, p.snow ? '#ffffff' : p.weed, x, y, 2, 1); R(g, p.snow ? '#ffffff' : p.weed, x, y - 1); }
  }));
  // kind: 'top' (grassy lip), 'bottom' (shadow at the foot), or 'mid' (two variants with cracks and ledges)
  const face = (g, kind, v = 0) => {
    R(g, '#7d7064', 0, 0, 16, 16);
    for (const y of [4, 9, 14]) { R(g, '#655a50', 0, y, 16, 1); R(g, '#968878', 0, y - 1, 16, 1); }
    for (let k = 0; k < 4; k++) { const x = Math.floor(hash2(k, kind.length + v * 7, 83) * 15); R(g, '#5a5048', x, 1 + k * 4, 1, 3); }
    if (kind === 'top') { R(g, lip, 0, 0, 16, 3); R(g, shade(lip, -0.3), 0, 3, 16, 1); for (let x = 1; x < 16; x += 4) R(g, lip, x, 3, 2, 1); }
    else if (kind === 'bottom') R(g, 'rgba(30,20,30,.35)', 0, 13, 16, 3);
    else {
      const cx = Math.floor(hash2(v, 5, 86) * 10) + 2;
      line(g, '#4a4038', cx, 0, cx + 2, 7); line(g, '#4a4038', cx + 2, 7, cx + 1, 15); R(g, '#a89a88', cx + 3, 6, 4, 1);
      if (v) { R(g, '#6a6058', 2, 10, 5, 2); R(g, '#a89a88', 2, 10, 5, 1); if (!p.snow) { R(g, p.weed, 3, 9, 1, 1); R(g, p.weed, 5, 9, 1, 1); } else R(g, '#ffffff', 2, 9, 5, 1); }
    }
  };
  out.cliff = [mk(16, 16, g => face(g, 'top')), mk(16, 16, g => face(g, 'bottom')), mk(16, 16, g => face(g, 'mid', 0)), mk(16, 16, g => face(g, 'mid', 1))];
  // East-facing wall for the western cliff
  out.cliffSide = mk(16, 16, g => {
    R(g, '#7d7064', 0, 0, 16, 16);
    for (const x of [4, 9, 13]) { R(g, '#655a50', x, 0, 1, 16); R(g, '#968878', x - 1, 0, 1, 16); }
    for (let k = 0; k < 4; k++) R(g, '#5a5048', 1 + k * 4, Math.floor(hash2(k, 3, 83) * 13), 3, 1);
    R(g, lip, 0, 0, 3, 16); R(g, shade(lip, -0.3), 3, 0, 1, 16);
    R(g, 'rgba(30,20,30,.3)', 14, 0, 2, 16);
  });
  out.edges = buildEdges(p, out);
  out.oaks = [0, 1, 2].map(v => oakSprite(p, si, v)); out.oak = out.oaks[0];
  out.pines = [0, 1].map(v => pineSprite(p, v)); out.pine = out.pines[0];
  out.bush = outlined(mk(16, 16, g => {
    const B = p.bush;
    disc(g, 8, 10, 6, shade(B, -0.25)); disc(g, 8, 9, 5, B); disc(g, 6, 7, 2, shade(B, 0.2));
    if (p.berries) { R(g, p.berries, 4, 10, 2, 2); R(g, p.berries, 10, 8, 2, 2); R(g, p.berries, 8, 12, 2, 2); R(g, '#ffd0d8', 4, 10); R(g, '#ffd0d8', 10, 8); }
    if (p.snow) { R(g, '#ffffff', 4, 4, 8, 2); R(g, '#ffffff', 3, 6, 2, 1); R(g, '#ffffff', 11, 6, 2, 1); }
  }));
  out.weed = outlined(mk(16, 16, g => {
    const c = p.weed, d = shade(c, -0.25);
    line(g, c, 4, 14, 3, 8); line(g, c, 6, 14, 7, 6); line(g, d, 8, 14, 10, 8); line(g, c, 10, 14, 12, 9); line(g, d, 6, 14, 5, 10);
    R(g, shade(c, 0.25), 7, 6); R(g, shade(c, 0.25), 3, 8);
  }));
  seasonCache[si] = applySeasonOverrides(out, si);
  return seasonCache[si];
}

// ---------- Soft edges between kinds of ground ----------
// Each ground in EDGE_LAYERS (js/world.js) gets 16 pieces of 16x16. A piece sits where four map
// tiles meet (the grid is offset half a tile) and is chosen by which of those four are that ground:
//   index = TL + 2*TR + 4*BL + 8*BR   (1 = that ground), laid out 8 across and 2 down in a sheet.
// A lone corner is a rounded quarter-circle, two side by side make a straight edge, three leave a
// rounded bite. The edge wobbles a little, with noise that repeats every 16 pixels so the pieces
// join without seams. Grassy grounds get a dark lip of grass, the odd tuft poking over them and a
// soft shadow just below the grass; the others get a slightly darker rim of their own.
function edgeSet(texImg, p, grassy) {
  const tex = texImg.getContext('2d').getImageData(0, 0, 16, 16).data;
  const lat = (x, y) => hash2(((x % 4) + 4) % 4, ((y % 4) + 4) % 4, 57);
  const noise = (x, y) => { const fx = x / 4, fy = y / 4, x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0; return lerp(lerp(lat(x0, y0), lat(x0 + 1, y0), u), lerp(lat(x0, y0 + 1), lat(x0 + 1, y0 + 1), u), v); };
  const CORNERS = [[0, 0], [16, 0], [0, 16], [16, 16]];
  const lip = shade(p.grass, -0.28), tuft = shade(p.grass, 0.12);
  const hex = i => '#' + [tex[i], tex[i + 1], tex[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('');
  return Array.from({ length: 16 }, (_, m) => mk(16, 16, g => {
    if (!m) return;
    const on = k => (m >> k) & 1, n = on(0) + on(1) + on(2) + on(3), D = new Uint8Array(256);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const px = x + 0.5, py = y + 0.5, R0 = 8 + (noise(x, y) - 0.5) * 3.5;
      let inside;
      if (n === 4) inside = true;
      else if (n === 3) { const [cx, cy] = CORNERS[[0, 1, 2, 3].find(k => !on(k))]; inside = Math.hypot(px - cx, py - cy) > R0; }
      else {
        inside = false;
        for (let k = 0; k < 4; k++) if (on(k) && Math.hypot(px - CORNERS[k][0], py - CORNERS[k][1]) < R0) inside = true;
        if (on(0) && on(1) && py < R0) inside = true; if (on(2) && on(3) && py > 16 - R0) inside = true;
        if (on(0) && on(2) && px < R0) inside = true; if (on(1) && on(3) && px > 16 - R0) inside = true;
      }
      D[y * 16 + x] = inside ? 1 : 0;
    }
    const at = (x, y) => (x < 0 || y < 0 || x > 15 || y > 15 ? -1 : D[y * 16 + x]);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const i = (y * 16 + x) * 4, d = D[y * 16 + x], h = hash2(x, y, 58 + m);
      const edge = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(v => v === 1 - d);
      if (d) {
        if (grassy && edge && h < 0.16) R(g, tuft, x, y); // a blade of grass poking over the edge
        else if (grassy) R(g, at(x, y - 1) === 0 || at(x, y - 2) === 0 ? shade(hex(i), -0.18) : hex(i), x, y); // shadow just below the grass
        else R(g, edge ? shade(hex(i), -0.14) : hex(i), x, y); // a slightly darker rim
      } else if (grassy && edge) R(g, lip, x, y); // the lip of the grass
    }
  }));
}
// All the edge pieces for one season (custom sheets are swapped in by applySeasonOverrides)
function buildEdges(p, seas) {
  const out = {};
  for (const L of EDGE_LAYERS) {
    const full = L.tex(seas), wetFull = L.wetTex ? L.wetTex(seas) : null;
    out[L.id] = { full, wetFull, plainKey: 'tile.' + L.plain, pieces: edgeSet(full[0], p, L.grassy), wetPieces: wetFull ? edgeSet(wetFull[0], p, L.grassy) : null, sheetMiddle: false, sheetWetMiddle: false };
  }
  return out;
}

// Trees are drawn big, about four times the hero's height: 96x104 oaks and 64x100 pines, rooted
// in a single tile. Their canopies are built from lumpy clumps of leaves, each lit from the upper
// left, over a thick trunk with flared roots. There are a few shapes of each, picked per tile.
const OAK_W = 96, OAK_H = 104, PINE_W = 64, PINE_H = 100;
function oakSprite(p, si, v = 0) {
  return outlined(mk(OAK_W, OAK_H, g => {
    const rnd = (i, k) => hash2(i + v * 31, k, 70 + v), cx = 48, base = 101;
    // Trunk and roots
    const T = '#5a3a26', T2 = '#7a5034', T3 = '#3a2418', TL = '#946240';
    const tw = 14 + v * 2, top = 58;
    for (let y = top; y <= base; y++) {
      const flare = y > base - 12 ? Math.round((y - (base - 12)) ** 1.6 / 3) : 0, w = tw + flare, x0 = cx - (w >> 1);
      R(g, T, x0, y, w, 1); R(g, T2, x0 + 2, y, Math.max(2, w >> 2), 1); R(g, T3, x0 + w - 3, y, 3, 1);
    }
    for (let k = 0; k < 7; k++) { const x = cx - (tw >> 1) + 3 + Math.floor(rnd(k, 1) * (tw - 5)), y0 = top + 4 + Math.floor(rnd(k, 2) * 26); R(g, T3, x, y0, 1, 4 + Math.floor(rnd(k, 3) * 6)); }
    R(g, TL, cx - (tw >> 1) + 2, top + 6, 1, 30);
    for (const [dx, len] of [[-1, 13], [1, 12], [-0.35, 7], [0.4, 8]]) for (let s = 0; s < len; s++) { const x = Math.round(cx + dx * ((tw >> 1) + s)), y = base - 3 + Math.round(s * 0.25); R(g, T, x - 2, y, 5, 3); R(g, T2, x - 2, y, 2, 1); }
    if (!p.leaf) { // winter: bare branches dusted with snow
      const br = [[0, 62, -30, 30], [0, 60, 28, 26], [-12, 42, -36, 16], [12, 40, 34, 14], [0, 50, -6, 10], [2, 46, 14, 8], [-20, 34, -26, 22], [18, 30, 24, 20]];
      for (const [x0, y0, x1, y1] of br) for (let t = -1; t <= 1; t++) line(g, T, cx + x0 + t, y0, cx + x1 + t, y1);
      for (const [x0, y0, x1, y1] of br) line(g, T2, cx + x0 - 1, y0, cx + x1 - 1, y1);
      for (const [x0, y0, x1, y1] of br) { const dx = x1 - x0, dy = y1 - y0; for (const sgn of [-1, 1]) { const ex = cx + x1 + Math.round(dx * 0.35 + sgn * dy * 0.3), ey = y1 + Math.round(dy * 0.35 - sgn * Math.abs(dx) * 0.15) - 4; line(g, T, cx + x1, y1, ex, ey); R(g, '#ffffff', ex - 1, ey - 1, 3, 1); } }
      for (const [, , x1, y1] of br) R(g, '#ffffff', cx + x1 - 2, y1 - 1, 5, 2);
      return;
    }
    const L = p.leaf, L2 = p.leaf2, LD = shade(L, -0.34), LDD = shade(L, -0.55);
    // Shadow the trunk under the canopy
    R(g, 'rgba(20,30,30,.45)', cx - (tw >> 1), top, tw, 8);
    // Clumps of leaves: a ring around the edge, then the heart, top to bottom so lower ones overlap
    const clumps = [];
    const n = 11 + v;
    for (let k = 0; k < n; k++) {
      const a = Math.PI * 2 * k / n + rnd(k, 4) * 0.4, rx = 34 - v * 2, ry = 26;
      clumps.push([cx + Math.cos(a) * rx * (0.75 + rnd(k, 5) * 0.25), 40 + Math.sin(a) * ry * (0.75 + rnd(k, 6) * 0.25), 11 + Math.floor(rnd(k, 7) * 5)]);
    }
    for (let k = 0; k < 5; k++) clumps.push([cx - 16 + k * 8 + (rnd(k, 8) - 0.5) * 6, 32 + (rnd(k, 9) - 0.5) * 14, 13 + Math.floor(rnd(k, 10) * 4)]);
    clumps.push([cx, 18 + v * 2, 14]);
    clumps.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of clumps) disc(g, Math.round(x), Math.round(y) + 3, 16, LDD); // a dark mass behind everything
    for (const [x0, y0, r] of clumps) {
      const x = Math.round(x0), y = Math.round(y0);
      disc(g, x + 1, y + 2, r, LD);
      disc(g, x, y, r - 1, L);
      for (let j = 0; j < 6; j++) { const a = Math.PI * (0.9 + j * 0.25), bx = Math.round(x + Math.cos(a) * (r - 3)), by = Math.round(y + Math.sin(a) * (r - 3)); disc(g, bx, by, 3, L); } // lumpy edge
      disc(g, x - Math.round(r * 0.3), y - Math.round(r * 0.35), Math.round(r * 0.5), L2);
      R(g, shade(L2, 0.25), x - Math.round(r * 0.45), y - Math.round(r * 0.55), 3, 1);
      R(g, LD, x + Math.round(r * 0.2), y + Math.round(r * 0.55), Math.round(r * 0.5), 1);
    }
    for (let i = 0; i < 260; i++) { // leaf speckle
      const x = 8 + Math.floor(rnd(i, 11) * 80), y = 6 + Math.floor(rnd(i, 12) * 64);
      if (((x - cx) / 40) ** 2 + ((y - 40) / 32) ** 2 > 1) continue;
      R(g, rnd(i, 13) < 0.55 ? LD : L2, x, y, rnd(i, 14) < 0.3 ? 2 : 1, 1);
    }
    if (p.blossom) for (let i = 0; i < 34; i++) { const x = 14 + Math.floor(rnd(i, 15) * 68), y = 12 + Math.floor(rnd(i, 16) * 52); if (((x - cx) / 38) ** 2 + ((y - 40) / 30) ** 2 < 1) { R(g, p.blossom, x, y, 2, 2); R(g, '#ffffff', x, y); } }
    if (p.berries) for (let i = 0; i < 14; i++) { const x = 16 + Math.floor(rnd(i, 17) * 64), y = 16 + Math.floor(rnd(i, 18) * 46); if (((x - cx) / 38) ** 2 + ((y - 40) / 30) ** 2 < 1) { R(g, p.berries, x, y, 2, 2); R(g, '#ffd0d8', x, y); } }
  }));
}
function pineSprite(p, v = 0) {
  return outlined(mk(PINE_W, PINE_H, g => {
    const cx = 32, base = 97;
    R(g, '#4a2e1e', cx - 4, base - 16, 8, 16); R(g, '#6a4429', cx - 3, base - 16, 2, 16); R(g, '#2e1c14', cx + 2, base - 16, 2, 16);
    R(g, '#4a2e1e', cx - 7, base - 2, 14, 3);
    const C = p.pine, CL = shade(C, 0.2), CLL = shade(C, 0.38), CD = shade(C, -0.32), CDD = shade(C, -0.5);
    const tiers = v ? [[2, 26, 11], [16, 44, 18], [32, 62, 24], [48, 84, 30]] : [[4, 28, 10], [18, 46, 17], [34, 64, 23], [50, 84, 29]];
    for (const [t, b, mw] of tiers) {
      for (let y = t; y <= b; y++) {
        const f = (y - t + 1) / (b - t + 1), hw = Math.max(1, Math.round(mw * f ** 0.85));
        R(g, C, cx - hw, y, hw * 2, 1);
        R(g, CL, cx - hw, y, Math.max(1, Math.floor(hw * 0.55)), 1);
        R(g, CD, cx + Math.floor(hw * 0.35), y, hw - Math.floor(hw * 0.35), 1);
      }
      // jagged, drooping lower edge
      for (let x = -mw; x <= mw; x += 4) { const d = 2 + ((x / 4) & 1) * 2; R(g, CDD, cx + x, b - 1, 3, d); R(g, x < 0 ? C : CD, cx + x, b - 2, 3, 1); }
      for (let k = 0; k < 5; k++) { const yy = t + Math.round((b - t) * (0.3 + k * 0.14)), ww = Math.round(mw * (0.3 + k * 0.14) * 0.6); R(g, CLL, cx - ww, yy, 2, 1); R(g, CD, cx + ww - 2, yy + 1, 3, 1); }
      if (p.snow) for (let y = t; y < t + 4; y++) { const hw = Math.max(1, Math.round(mw * ((y - t + 1) / (b - t + 1)) ** 0.85)); R(g, '#ffffff', cx - hw, y, hw * 2, 1); }
      if (p.snow) for (let x = -mw + 2; x < mw - 2; x += 5) R(g, '#ffffff', cx + x, b - 3, 3, 1);
    }
  }));
}

// ---------- Static sprites ----------
function buildStatic() {
  // Ground
  SPR.path = [0, 1, 2].map(v => mk(16, 16, g => {
    speckle(g, '#b38e5c', 40 + v, 0.14, 0.1, 0.08, 0.05);
    for (let k = 0; k < 3; k++) {
      const x = 1 + Math.floor(hash2(k, v, 41) * 13), y = 1 + Math.floor(hash2(v, k, 42) * 13);
      R(g, '#8f6d45', x, y + 1, 2, 1); R(g, '#d2b07c', x, y, 2, 1);
    }
  }));
  SPR.sand = [0, 1].map(v => mk(16, 16, g => { speckle(g, '#e2cb90', 50 + v, 0.08, 0.08, 0.08, 0.06); }));
  SPR.rocky = [0, 1, 2].map(v => mk(16, 16, g => {
    speckle(g, '#8c8579', 60 + v, 0.12, 0.1, 0.08, 0.05);
    if (v === 1) { line(g, '#6e685e', 3, 4, 7, 8); line(g, '#6e685e', 7, 8, 6, 12); }
    if (v === 2) { R(g, '#a59e92', 9, 5, 3, 2); R(g, '#6e685e', 9, 7, 3, 1); }
  }));
  SPR.plaza = mk(16, 16, g => {
    R(g, '#aba3b6', 0, 0, 16, 16);
    for (let row = 0; row < 4; row++) {
      const y = row * 4, off = row % 2 ? 4 : 0;
      R(g, '#8b8398', 0, y + 3, 16, 1);
      for (let x = off; x < 16; x += 8) R(g, '#8b8398', x, y, 1, 3);
      R(g, '#c3bccd', off + 1, y, 3, 1);
    }
  });
  const tilled = (b, d, l) => mk(16, 16, g => {
    R(g, b, 0, 0, 16, 16);
    for (let y = 0; y < 16; y++) { if (y % 4 === 3) R(g, d, 0, y, 16, 1); else if (y % 4 === 0) R(g, l, 0, y, 16, 1); }
    for (let i = 0; i < 10; i++) R(g, d, Math.floor(hash2(i, 1, 70) * 16), Math.floor(hash2(i, 2, 70) * 16));
  });
  SPR.tilled = tilled('#76502f', '#5a3b22', '#8a6240');
  SPR.tilledWet = tilled('#4f3624', '#3b2819', '#5f4330');
  SPR.water = [0, 1, 2].map(f => mk(16, 16, g => {
    R(g, '#3a78c8', 0, 0, 16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (hash2(x, y, 77) < 0.06) R(g, '#336cb8', x, y);
    for (let i = 0; i < 3; i++) {
      const y = (i * 5 + f * 2) % 15 + 1, x = Math.floor(hash2(i, f, 5) * 10);
      R(g, '#79b4ee', x, y, 4, 1); R(g, '#5a98dc', x + 4, y, 2, 1);
    }
  }));
  SPR.waterDeep = [0, 1, 2].map(f => mk(16, 16, g => {
    R(g, '#2c62b0', 0, 0, 16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (hash2(x, y, 78) < 0.05) R(g, '#27579e', x, y);
    for (let i = 0; i < 2; i++) { const y = (i * 7 + f * 2) % 15 + 1, x = Math.floor(hash2(i, f, 6) * 10); R(g, '#4f8ad4', x, y, 5, 1); }
  }));
  SPR.falls = [0, 1, 2].map(f => mk(16, 16, g => {
    R(g, '#8cc4f4', 0, 0, 16, 16);
    for (let x = 0; x < 16; x++) {
      const off = Math.floor(hash2(x, 0, 90) * 16);
      for (let y = 0; y < 16; y++) {
        const v = (y + off - f * 5 + 48) % 16;
        if (v < 5) R(g, '#ffffff', x, y); else if (v < 8) R(g, '#c8e6ff', x, y); else if (v > 13) R(g, '#5fa0e0', x, y);
      }
    }
  }));
  SPR.bridge = mk(16, 16, g => {
    R(g, '#a36f3c', 0, 0, 16, 16);
    for (let x = 0; x < 16; x += 4) { R(g, '#7a4f2a', x, 0, 1, 16); R(g, '#bd8650', x + 1, 0, 1, 16); }
    R(g, '#5e3a20', 0, 0, 16, 2); R(g, '#5e3a20', 0, 14, 16, 2);
    R(g, '#3e2614', 3, 6); R(g, '#3e2614', 11, 9);
  });

  // World objects
  const rockBase = (g, c) => { disc(g, 8, 10, 5, shade(c, -0.25)); disc(g, 7, 9, 5, c); disc(g, 6, 8, 2, shade(c, 0.2)); R(g, shade(c, -0.35), 3, 14, 10, 1); };
  SPR.rock = outlined(mk(16, 16, g => rockBase(g, '#8e8a99')));
  SPR.boulder = outlined(mk(16, 16, g => {
    disc(g, 8, 9, 7, '#6c6658'); disc(g, 7, 8, 6, '#8a8272'); disc(g, 5, 6, 2, '#a8a090');
    R(g, '#5a5448', 9, 9, 3, 1); R(g, '#5a5448', 10, 10, 1, 2);
  }));
  SPR.crystal = outlined(mk(16, 16, g => {
    rockBase(g, '#6f6a80');
    R(g, '#9a6aff', 6, 2, 3, 9); R(g, '#c8a8ff', 6, 2, 1, 8); R(g, '#9a6aff', 7, 1);
    R(g, '#62d8ff', 9, 5, 3, 6); R(g, '#b8f2ff', 9, 5, 1, 5); R(g, '#62d8ff', 10, 4);
    R(g, '#b48cff', 3, 6, 2, 5); R(g, '#ffffff', 7, 3, 1, 2);
  }));
  SPR.ore = outlined(mk(16, 16, g => {
    rockBase(g, '#7a7068');
    R(g, '#f0b84a', 5, 7, 2, 2); R(g, '#ffe08a', 5, 7); R(g, '#f0b84a', 9, 10, 2, 1); R(g, '#f0b84a', 8, 6); R(g, '#ffe08a', 10, 8);
  }));
  SPR.stump = outlined(mk(16, 16, g => {
    R(g, '#6b4429', 3, 7, 10, 7); R(g, '#8c5a35', 4, 7, 2, 7); R(g, '#c49a62', 3, 5, 10, 3); R(g, '#a87c48', 5, 6, 6, 1);
    R(g, '#4b2e1c', 3, 13, 10, 1); R(g, '#6b4429', 2, 12, 2, 2); R(g, '#6b4429', 12, 12, 2, 2);
  }));
  SPR.twig = outlined(mk(16, 16, g => {
    line(g, '#7a5030', 3, 12, 12, 8); line(g, '#9a6a40', 3, 11, 12, 7); line(g, '#7a5030', 7, 10, 9, 13); R(g, '#5a9a3a', 12, 6, 2, 1);
  }));
  SPR.cap = outlined(mk(16, 16, g => {
    R(g, '#efe2c8', 7, 9, 3, 5); R(g, '#cfc0a0', 9, 9, 1, 5);
    const c = '#c0405a';
    R(g, c, 4, 6, 9, 3); R(g, c, 5, 5, 7, 1); R(g, c, 6, 4, 5, 1); R(g, shade(c, -0.3), 4, 9, 9, 1);
    R(g, '#ffffff', 6, 5); R(g, '#ffffff', 9, 6, 2, 1); R(g, '#ffffff', 5, 7);
  }));
  SPR.dew = outlined(mk(16, 16, g => {
    R(g, '#4a8a3a', 7, 8, 1, 6); R(g, '#5aa04a', 5, 11, 2, 1); R(g, '#5aa04a', 8, 10, 2, 1);
    R(g, '#7ab8ff', 6, 3, 3, 5); R(g, '#7ab8ff', 5, 4, 5, 3); R(g, '#a8d4ff', 6, 4, 1, 1); R(g, '#fff2a0', 7, 5); R(g, '#e8f6ff', 10, 3);
  }));
  // Heather: painted by hand (16x16, one letter per pixel, '.' is clear)
  const HEATHER_PAL = '#f9d1b4 #eeaca6 #ffe3bb #f4bfad #e99fa4 #de91b0 #e398aa #d88bb7 #8eb4bd #84adb0 #7ca5a3 #cd7fc5 #d285be #c279c7 #79a29f #80abab #6e938a #9c6dbc #af73c2 #8a67b7 #65877b #6f958c #5c7a70 #618176 #7762b1 #6a8d83 #779f9b #4f685f #567168 #5a776e'.split(' ');
  const HEATHER_PX = ['................', '................', '.......a........', '..b...aca.......', '.bdb..ba....d...', '..be.bdb...dad..', '..ebe.bf...gd...', '..he.ifgf.geg...', '.hfhjklfi.mg....', '.jhnolmljmhm.ii.', 'ipnlnqlroomsjo.i', '..ontursrvsns...', '..vtrtwrxuysv...', '..uwtwzwAytyu...', '...xBuxCxzyx....', '....uwBDCwu.....'];
  SPR.heather = mk(16, 16, g => HEATHER_PX.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') R(g, HEATHER_PAL['abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.indexOf(c)], x, y); })));
  SPR.glow = outlined(mk(16, 16, g => {
    R(g, '#d8f0e8', 4, 10, 1, 4); R(g, '#d8f0e8', 10, 9, 1, 5); R(g, '#d8f0e8', 7, 11, 1, 3);
    R(g, '#5ff0d8', 3, 8, 3, 2); R(g, '#5ff0d8', 9, 7, 3, 2); R(g, '#5ff0d8', 6, 9, 3, 2);
    R(g, '#c8fff4', 3, 8); R(g, '#c8fff4', 9, 7); R(g, '#c8fff4', 6, 9);
  }), '#16303a');
  SPR.fence = [];
  for (let m = 0; m < 16; m++) {
    SPR.fence[m] = outlined(mk(16, 20, g => {
      const W1 = '#9a6a3a', W2 = '#c08a50', W3 = '#6a4424';
      if (m & 1) { R(g, W1, 0, 7, 7, 2); R(g, W2, 0, 7, 7, 1); R(g, W1, 0, 12, 7, 2); }
      if (m & 2) { R(g, W1, 9, 7, 7, 2); R(g, W2, 9, 7, 7, 1); R(g, W1, 9, 12, 7, 2); }
      if (m & 4) R(g, W1, 7, 0, 2, 5);
      if (m & 8) R(g, W1, 7, 17, 2, 3);
      R(g, W1, 6, 3, 4, 15); R(g, W2, 6, 3, 1, 15); R(g, W3, 9, 3, 1, 15); R(g, W2, 6, 3, 4, 1);
    }));
  }
  SPR.sprinkler = outlined(mk(16, 16, g => {
    disc(g, 8, 10, 5, '#6a6478'); disc(g, 8, 9, 4, '#9a94a8');
    R(g, '#6fe3c8', 7, 6, 2, 6); R(g, '#6fe3c8', 5, 8, 6, 2); R(g, '#d8fff6', 7, 8, 2, 2);
  }));
  SPR.lantern = outlined(mk(16, 24, g => {
    R(g, '#3a2a2a', 7, 10, 2, 13); R(g, '#3a2a2a', 5, 22, 6, 2);
    R(g, '#2a1f2f', 4, 3, 8, 8); R(g, '#ffd86a', 5, 4, 6, 6); R(g, '#fff2c0', 6, 5, 2, 3);
    R(g, '#2a1f2f', 3, 2, 10, 1); R(g, '#2a1f2f', 5, 1, 6, 1);
  }));
  SPR.lamp = outlined(mk(16, 32, g => {
    R(g, '#2f2a3a', 7, 9, 2, 21); R(g, '#2f2a3a', 5, 29, 6, 3); R(g, '#4a4258', 7, 9, 1, 21);
    R(g, '#2f2a3a', 4, 1, 8, 9); R(g, '#ffe9a0', 5, 2, 6, 7); R(g, '#fffbe0', 6, 3, 2, 3);
    R(g, '#2f2a3a', 3, 0, 10, 1); R(g, '#2f2a3a', 7, 5, 2, 1);
  }));
  SPR.crateF = chestFrames({ body: '#8a5a30', bodyL: '#a8743e', lid: '#c08a50', lidL: '#e0a860', band: '#5a3a22', inner: '#3a2414', glow: '#6fe3c8' });
  SPR.crate = SPR.crateF[0];
  // A sign with a heart on top, by the farmhouse path
  SPR.lovesign = outlined(mk(16, 20, g => {
    R(g, '#6b4429', 7, 13, 2, 7); R(g, '#8c5a35', 1, 7, 14, 7); R(g, '#b07a45', 1, 7, 14, 1);
    R(g, '#e0406a', 4, 9, 8, 1); R(g, '#e0406a', 5, 11, 6, 1);
    R(g, '#ff5a8a', 4, 1, 3, 3); R(g, '#ff5a8a', 9, 1, 3, 3); R(g, '#ff5a8a', 4, 3, 8, 2); R(g, '#ff5a8a', 5, 5, 6, 1); R(g, '#ff5a8a', 6, 6, 4, 1); R(g, '#ff5a8a', 7, 7, 2, 1);
    R(g, '#ffc0d4', 5, 2, 1, 1);
  }));
  SPR.sign = outlined(mk(16, 16, g => {
    R(g, '#6b4429', 7, 9, 2, 6); R(g, '#8c5a35', 2, 3, 12, 7); R(g, '#b07a45', 2, 3, 12, 1);
    R(g, '#5a3a22', 4, 5, 8, 1); R(g, '#5a3a22', 4, 7, 6, 1);
  }));
  SPR.shadow = mk(12, 4, g => { g.fillStyle = 'rgba(20,10,30,.32)'; g.fillRect(2, 0, 8, 4); g.fillRect(0, 1, 12, 2); });

  // Buildings
  SPR.bld = {
    farmhouse: farmhouseSprite(),
    seedshop: buildingSprite({ w: 5, h: 4, roof: '#4f9a5a', wall: '#f0dcb0', trim: '#7a5030', door: 2, windows: [0.9, 3.1], awning: '#5fbf4a', sign: 'seed' }),
    apothecary: buildingSprite({ w: 5, h: 4, roof: '#6a4aa8', wall: '#cfc4dc', trim: '#4a3060', door: 2, windows: [0.9, 3.1], glass: '#9ff0c0', stone: true, sign: 'potion' }),
    forge: buildingSprite({ w: 5, h: 4, roof: '#5a5a6a', wall: '#b8a088', trim: '#5a4030', door: 1, windows: [3], chimney: 3, stone: true, sign: 'anvil', glass: '#ffb070' }),
    elderhouse: buildingSprite({ w: 5, h: 4, roof: '#3f6aa8', wall: '#e8dcc0', trim: '#5a4030', door: 2, windows: [0.9, 3.1] }),
    cottage: buildingSprite({ w: 4, h: 3, roof: '#c8783a', wall: '#e8d8b8', trim: '#6a4428', door: 1, windows: [2.3] }),
    mushhouse: mushHouseSprite(),
    moonwell: moonwellSprite(),
    fountain: fountainSprite(),
    cave: caveSprite(),
    barn: buildingSprite({ w: 5, h: 4, roof: '#7a3a2a', wall: '#b8402e', trim: '#f0ead8', door: 2, windows: [0.9, 3.1], doorc: '#f0ead8' }),
    coop: coopSprite(),
    obelisk: obeliskSprite(),
  };
  // Fernhollow on the fjord: wooden houses in falu red, ochre, white and blue under dark turf roofs (js/cells.js)
  for (const t of TOWN_HOUSES) { const b = townHouseBox(t); SPR.bld[t.kind] = buildingSprite(Object.assign({ w: b.w, h: b.h, ht: b.ht, door: b.door, wallH: Math.round(b.ht * 0.46), floors: 2 }, t.look)); }
  // Chicken nests (empty, and with an egg)
  const nest = egg => outlined(mk(16, 16, g => {
    disc(g, 8, 11, 6, '#a8843e'); disc(g, 8, 10, 4, '#d8b060'); disc(g, 8, 10, 3, '#8a6a32');
    for (const [x, y] of [[2, 10], [13, 11], [4, 14], [11, 14], [7, 6]]) R(g, '#e8c870', x, y, 2, 1);
    if (egg) { disc(g, 8, 9, 2, '#f8f0e0'); R(g, '#ffffff', 7, 8); R(g, '#d8ccb8', 9, 11, 1, 1); }
  }));
  SPR.nest = nest(false); SPR.nestEgg = nest(true);
  buildDungeonStatic();

  // Characters
  for (const [k, L] of Object.entries(LOOKS)) {
    CHAR[k] = makeCharFrames(L);
    PORTRAIT_URL[k] = mk(16, 19, g => g.drawImage(CHAR[k][0][0], 0, 0)).toDataURL();
  }
  SPR.bld.dstall = stallSprite();

  // Enemies
  SPR.slime = slimeFrames('#6ac24a');
  SPR.rockslime = slimeFrames('#7aa0d8');
  SPR.wisp = [0, 1].map(f => outlined(mk(16, 16, g => {
    disc(g, 8, 7, 4, '#8a6aff'); disc(g, 8, 7, 3, '#b8a4ff'); disc(g, 7, 6, 1, '#f0ecff');
    R(g, '#8a6aff', f ? 6 : 8, 11, 2, 2); R(g, '#8a6aff', f ? 8 : 6, 13, 1, 2);
    R(g, '#2a1050', 6, 7, 1, 2); R(g, '#2a1050', 9, 7, 1, 2);
  }), '#2a1050'));
  // Wolf: side view, facing left (mirrored for right), two running frames
  const wolf = f => outlined(mk(24, 16, g => {
    const c = '#8a8f9e', d = '#5c6070', l = '#c8ccd6';
    R(g, c, 6, 6, 13, 6); R(g, d, 7, 6, 11, 1); R(g, l, 8, 10, 9, 2);
    R(g, c, 2, 4, 6, 5); R(g, c, 0, 6, 3, 2); R(g, '#1a1020', 0, 6); R(g, l, 1, 7, 3, 1);
    R(g, c, 4, 2, 2, 2); R(g, d, 5, 2); R(g, '#ffcc40', 3, 5);
    R(g, c, 19, 5, 3, 2); R(g, c, 21, 3, 2, 2); R(g, l, 22, 3);
    const legs = f ? [6, 10, 14, 18] : [7, 9, 15, 17];
    for (const x of legs) { R(g, d, x, 12, 1, 3); R(g, '#3a3a48', x, 14); }
  }));
  SPR.wolf = [wolf(0), wolf(1)];
  SPR.wolfR = SPR.wolf.map(mirrorC);
  for (const k of ['slime', 'rockslime', 'wisp', 'wolf', 'wolfR']) SPR[k + 'W'] = SPR[k].map(whiteC);

  // Crops in the field
  SPR.crop = {};
  for (const [k, c] of Object.entries(CROPS)) SPR.crop[k] = cropFrames(c);

  // Item icons
  buildIcons();
  buildRealmStatic();
  buildInteriorStatic();
  buildMagicStatic();
}

// Your farmhouse: a two-story home, 144x192 (9 tiles wide; it stands on a 9x6-tile footprint and
// its upper floor and roof rise above that). The front door is in the middle, on tile 4.
function farmhouseSprite() {
  const W0 = 144, H0 = 192;
  return outlined(mk(W0, H0, g => {
    const wall = '#e8d2a8', wallD = shade(wall, -0.12), wallS = shade(wall, -0.25), trim = '#7a4a2a', trimL = '#9a6a3a';
    const roof = '#b8483a', roof2 = shade(roof, -0.12), roofS = shade(roof, -0.3), roofL = shade(roof, 0.22), roofD = shade(roof, -0.45);
    const glass = '#9fd4ff', glassL = '#e8f6ff';
    const win = (x, y, w = 14, h = 16) => { // a window with shutters and a flower box
      R(g, trim, x - 1, y - 1, w + 2, h + 2); R(g, glass, x, y, w, h); R(g, glassL, x + 1, y + 1, 4, 4); R(g, glassL, x + 1, y + 6, 2, 2);
      R(g, trim, x + (w >> 1) - 1, y, 2, h); R(g, trim, x, y + (h >> 1) - 1, w, 2);
      R(g, '#4f7a3a', x - 6, y - 1, 4, h + 2); R(g, '#3f6a2e', x - 3, y - 1, 1, h + 2); R(g, '#4f7a3a', x + w + 2, y - 1, 4, h + 2); R(g, '#3f6a2e', x + w + 2, y - 1, 1, h + 2);
      R(g, '#5a3a22', x - 2, y + h + 1, w + 4, 3);
      for (let k = 0; k < w + 2; k += 3) R(g, ['#e05a6a', '#ffd85a', '#ff8fb8', '#ffffff'][(k / 3) % 4], x - 1 + k, y + h, 2, 1);
      R(g, '#5fbf4a', x - 1, y + h + 1, w + 2, 1);
    };
    // Chimney (behind the roof)
    R(g, '#8a7a76', 104, 2, 16, 44); R(g, '#6a5a56', 114, 2, 6, 44); R(g, '#5a4a4a', 102, 0, 20, 5); R(g, '#9a8a86', 104, 5, 16, 1);
    for (let y = 9; y < 44; y += 6) R(g, '#6a5a56', 104, y, 16, 1);
    // Main roof: a wide sloped roof seen from the front
    const rt = 14, rb = 86;
    for (let y = rt; y < rb; y++) {
      const t = (y - rt) / (rb - rt), inset = Math.round((1 - t) * 18);
      R(g, ((y - rt) >> 2) % 2 ? roof2 : roof, inset, y, W0 - inset * 2, 1);
      if (((y - rt) & 3) === 3) for (let x = inset + (((y - rt) >> 2) % 2) * 4; x < W0 - inset; x += 8) R(g, roofS, x, y, 1, 1);
    }
    R(g, roofL, 18, rt, W0 - 36, 3); R(g, roofD, 0, rb - 2, W0, 3);
    // Front gable over the middle, with a round attic window
    for (let y = 20; y < 84; y++) { const hw = Math.round((y - 20) * 0.62); R(g, ((y >> 2) % 2) ? roof2 : roof, 72 - hw - 4, y, (hw + 4) * 2, 1); }
    for (let y = 30; y < 84; y++) { const hw = Math.round((y - 30) * 0.55); if (hw > 0) R(g, wall, 72 - hw, y, hw * 2, 1); }
    for (let y = 34; y < 84; y += 4) R(g, wallD, 72 - Math.round((y - 30) * 0.55) + 1, y, Math.max(0, Math.round((y - 30) * 0.55) * 2 - 2), 1);
    disc(g, 72, 62, 7, trim); disc(g, 72, 62, 5, glass); R(g, trim, 71, 57, 2, 11); R(g, trim, 67, 61, 11, 2); R(g, glassL, 69, 59, 2, 2);
    for (let y = 20; y < 84; y++) { const hw = Math.round((y - 20) * 0.62); R(g, roofD, 72 - hw - 5, y, 2, 1); R(g, roofD, 72 + hw + 3, y, 2, 1); }
    // Upper floor
    R(g, wall, 4, 86, W0 - 8, 44);
    for (let y = 90; y < 130; y += 4) R(g, wallD, 4, y, W0 - 8, 1);
    R(g, trim, 4, 86, 3, 44); R(g, trim, W0 - 7, 86, 3, 44);
    win(22, 96); win(108, 96); win(65, 96);
    // Balcony rail and the line between the floors
    R(g, trimL, 2, 128, W0 - 4, 3); R(g, trim, 2, 131, W0 - 4, 2);
    // Ground floor
    R(g, wall, 4, 133, W0 - 8, 52);
    for (let y = 137; y < 185; y += 4) R(g, wallD, 4, y, W0 - 8, 1);
    R(g, trim, 4, 133, 3, 52); R(g, trim, W0 - 7, 133, 3, 52);
    R(g, wallS, 7, 133, W0 - 14, 3); // shadow under the balcony
    win(18, 150); win(42, 150); win(88, 150); win(112, 150);
    // Porch roof over the door, on posts
    for (let y = 136; y < 146; y++) { const inset = Math.round((146 - y) * 0.6); R(g, ((y >> 1) % 2) ? roof2 : roof, 54 + inset, y, 36 - inset * 2, 1); }
    R(g, roofD, 52, 145, 40, 2); R(g, trim, 54, 147, 3, 39); R(g, trim, 87, 147, 3, 39); R(g, trimL, 55, 147, 1, 39);
    // Door (tile 4: x 64-79), with a step and a lantern
    R(g, '#3e2418', 64, 154, 16, 32); R(g, '#8a5530', 65, 155, 14, 31); R(g, '#7a4a28', 71, 155, 2, 31);
    R(g, '#6a3e22', 66, 158, 4, 10); R(g, '#6a3e22', 74, 158, 4, 10); R(g, '#6a3e22', 66, 172, 4, 10); R(g, '#6a3e22', 74, 172, 4, 10);
    R(g, '#f0c860', 76, 170, 2, 2); R(g, glass, 67, 157, 10, 4); R(g, trim, 71, 157, 2, 4);
    R(g, '#3a3448', 92, 154, 4, 6); R(g, '#ffd04a', 93, 156, 2, 3);
    // Foundation stones
    R(g, '#8a8298', 2, 185, W0 - 4, 7);
    for (let x = 4; x < W0 - 4; x += 9) { R(g, '#6a6478', x, 185, 1, 7); R(g, '#a8a0b8', x + 1, 186, 6, 1); }
    R(g, '#9a8a7a', 60, 186, 24, 6); R(g, '#b8a898', 60, 186, 24, 1);
    // Ivy climbing the left corner
    for (let k = 0; k < 26; k++) { const y = 120 + k * 2.5, x = 6 + Math.round(Math.sin(k * 0.9) * 3); R(g, k % 3 ? '#4f9a3a' : '#3f7a2e', x, Math.round(y), 3, 2); }
  }));
}
// ht: the picture's height in px (default: the footprint plus 20 for the roof); wallH: how tall the
// walls are; floors: rows of windows; with no windows given they're spaced along the wall.
function buildingSprite(sp) {
  const w = sp.w * 16, h = sp.ht || sp.h * 16 + 20;
  if (!sp.windows) { sp.windows = []; for (let c = 0.6; c < sp.w - 1; c += 2.4) if (Math.abs(c - sp.door) > 1.4) sp.windows.push(c); }
  return outlined(mk(w, h, g => {
    const wallH = sp.wallH || Math.min(36, sp.h * 16 - 10), wt = h - wallH;
    if (sp.chimney != null) { const cx = sp.chimney * 16 + 4; R(g, '#7a6a6a', cx, 4, 8, 24); R(g, '#5a4a4a', cx + 6, 4, 2, 24); R(g, '#4a3a3a', cx - 1, 3, 10, 3); }
    R(g, sp.wall, 1, wt, w - 2, wallH);
    const wd = shade(sp.wall, -0.12);
    if (sp.stone) {
      for (let y = wt + 4, row = 0; y < h; y += 5, row++) {
        R(g, wd, 1, y, w - 2, 1);
        for (let x = 1 + (row % 2) * 4; x < w - 1; x += 8) R(g, wd, x, y - 4, 1, 4);
      }
    } else for (let y = wt + 4; y < h; y += 4) R(g, wd, 1, y, w - 2, 1);
    R(g, sp.trim, 1, wt, 3, wallH); R(g, sp.trim, w - 4, wt, 3, wallH); R(g, sp.trim, 1, h - 2, w - 2, 2);
    // roof
    const rt = 4, rb = wt + 4, r1 = sp.roof, r2 = shade(sp.roof, -0.12), rs = shade(sp.roof, -0.3);
    for (let y = rt; y < rb; y++) {
      const t = (y - rt) / (rb - rt), inset = Math.round((1 - t) * w * 0.2);
      R(g, ((y - rt) >> 2) % 2 ? r2 : r1, inset, y, w - inset * 2, 1);
      if (((y - rt) & 3) === 3) for (let x = inset + (((y - rt) >> 2) % 2) * 3; x < w - inset; x += 6) R(g, rs, x, y);
    }
    R(g, shade(sp.roof, 0.22), Math.round(w * 0.2), rt, w - Math.round(w * 0.4), 2);
    R(g, shade(sp.roof, -0.4), 0, rb - 1, w, 2);
    // door
    const dx = sp.door * 16 + 3, dc = sp.doorc || '#8a5530';
    R(g, '#3e2418', dx, h - 21, 10, 19); R(g, dc, dx + 1, h - 20, 8, 18); R(g, shade(dc, -0.2), dx + 4, h - 20, 1, 18); R(g, '#f0c860', dx + 7, h - 11, 1, 2);
    // windows
    for (let f = 1; f < (sp.floors || 1); f++) for (const c of [...sp.windows, sp.door]) { // upper storeys
      const wx = Math.round(c * 16) + 2, wy = h - 27 - f * 36;
      if (wy < wt + 4) continue;
      R(g, sp.trim, wx, wy, 12, 12); R(g, sp.glass || '#9fd4ff', wx + 1, wy + 1, 10, 10); R(g, '#e8f6ff', wx + 2, wy + 2, 3, 3); R(g, sp.trim, wx + 5, wy + 1, 2, 10); R(g, sp.trim, wx + 1, wy + 5, 10, 1); R(g, '#5a3a22', wx - 1, wy + 12, 14, 2);
    }
    for (const c of sp.windows || []) {
      const wx = Math.round(c * 16) + 2;
      R(g, sp.trim, wx, h - 27, 12, 12); R(g, sp.glass || '#9fd4ff', wx + 1, h - 26, 10, 10); R(g, '#e8f6ff', wx + 2, h - 25, 3, 3);
      R(g, sp.trim, wx + 5, h - 26, 2, 10); R(g, sp.trim, wx + 1, h - 22, 10, 1); R(g, '#5a3a22', wx - 1, h - 15, 14, 2);
      R(g, '#e05a6a', wx, h - 16, 2, 1); R(g, '#ffd85a', wx + 5, h - 16, 2, 1); R(g, '#e05a6a', wx + 10, h - 16, 2, 1);
    }
    if (sp.awning) {
      const ay = sp.wallH ? h - 40 : wt + 1; // (over the ground floor)
      for (let x = 2; x < w - 2; x++) R(g, ((x >> 2) % 2) ? sp.awning : '#f4ead8', x, ay, 1, 6);
      for (let x = 2; x < w - 2; x += 4) R(g, sp.awning, x, ay + 6, 2, 1);
    }
    if (sp.sign) {
      const sx = sp.door * 16 + 1, sy = sp.wallH ? h - 33 : wt - 1; // (above the door)
      R(g, '#5a3a22', sx, sy, 14, 9); R(g, '#e8d2a8', sx + 1, sy + 1, 12, 7);
      if (sp.sign === 'seed') { R(g, '#5fbf4a', sx + 6, sy + 2, 2, 5); R(g, '#5fbf4a', sx + 4, sy + 3, 2, 1); R(g, '#5fbf4a', sx + 8, sy + 2, 2, 1); }
      if (sp.sign === 'potion') { R(g, '#9a6aff', sx + 5, sy + 4, 4, 3); R(g, '#c8c8d8', sx + 6, sy + 2, 2, 2); }
      if (sp.sign === 'anvil') { R(g, '#4a4a5a', sx + 3, sy + 3, 8, 2); R(g, '#4a4a5a', sx + 6, sy + 5, 2, 2); R(g, '#4a4a5a', sx + 4, sy + 7, 6, 1); }
      if (sp.sign === 'mug') { R(g, '#c88a3a', sx + 4, sy + 3, 5, 5); R(g, '#f8f4e8', sx + 4, sy + 2, 5, 2); R(g, '#c88a3a', sx + 9, sy + 4, 1, 3); }
      if (sp.sign === 'cross') { R(g, '#d8303a', sx + 6, sy + 2, 2, 6); R(g, '#d8303a', sx + 4, sy + 4, 6, 2); }
      if (sp.sign === 'needle') { line(g, '#6a6a7a', sx + 3, sy + 7, sx + 10, sy + 2); R(g, '#c8506a', sx + 5, sy + 3, 2, 1); R(g, '#c8506a', sx + 8, sy + 6, 2, 1); }
      if (sp.sign === 'crate') { R(g, '#a8743e', sx + 4, sy + 2, 6, 6); R(g, '#6b4429', sx + 4, sy + 4, 6, 1); R(g, '#6b4429', sx + 6, sy + 2, 1, 6); }
      if (sp.sign === 'fish') { R(g, '#5a8ab0', sx + 3, sy + 4, 6, 2); R(g, '#5a8ab0', sx + 9, sy + 3, 2, 4); R(g, '#1a1020', sx + 4, sy + 4); }
    }
  }));
}

// The Obelisk on the festival grounds: a tall carved stone on a stepped base, its runes faintly glowing
function obeliskSprite() {
  return outlined(mk(32, 84, g => {
    R(g, '#6a6478', 0, 74, 32, 10); R(g, '#7a7488', 1, 74, 30, 2); R(g, '#5a5468', 3, 68, 26, 7); R(g, '#7a7488', 4, 68, 24, 2);
    for (let y = 6; y < 68; y++) { const hw = Math.round(5 + (y - 6) * 4 / 62); R(g, '#8a8498', 16 - hw, y, hw * 2, 1); R(g, '#a8a2b4', 16 - hw, y, 2, 1); R(g, '#6a6478', 16 + hw - 2, y, 2, 1); }
    for (let k = 0; k < 6; k++) { const hw = 5 - k; R(g, k < 2 ? '#c8c2d4' : '#9a94a8', 16 - hw, k, hw * 2, 1); }
    for (const [x, y] of [[14, 14], [17, 20], [13, 27], [16, 34], [18, 41], [14, 48], [16, 56], [13, 62]]) { R(g, '#6fe3c8', x, y, 2, 3); R(g, '#c8f0ff', x, y, 1, 1); }
    R(g, '#5a5468', 9, 70, 2, 2); R(g, '#5a5468', 21, 71, 3, 2);
  }));
}

// A little wooden hen house with a straw roof and a ramp
function coopSprite() {
  return outlined(mk(48, 44, g => {
    R(g, '#a8743e', 2, 18, 44, 24); for (let y = 22; y < 42; y += 4) R(g, '#8a5a34', 2, y, 44, 1);
    R(g, '#6b4429', 2, 18, 2, 24); R(g, '#6b4429', 44, 18, 2, 24);
    for (let y = 4; y < 20; y++) { const t = (y - 4) / 16, inset = Math.round((1 - t) * 14); R(g, ((y >> 1) % 2) ? '#e8c870' : '#d8b060', inset, y, 48 - inset * 2, 1); }
    for (let x = 4; x < 44; x += 3) R(g, '#b8903a', x, 18, 1, 2);
    R(g, '#3e2418', 20, 28, 9, 14); R(g, '#1a1010', 21, 29, 7, 13); disc(g, 24, 31, 1, '#f8f0e0');
    R(g, '#8a5a34', 18, 40, 13, 2); for (let x = 19; x < 30; x += 3) R(g, '#6b4429', x, 40, 1, 2);
    R(g, '#3e2418', 7, 24, 8, 7); R(g, '#e8c870', 8, 25, 6, 5); R(g, '#3e2418', 33, 24, 8, 7); R(g, '#e8c870', 34, 25, 6, 5);
    R(g, '#f8f4ec', 9, 27, 3, 3); R(g, '#e0302a', 10, 26, 1, 1);
  }));
}
function mushHouseSprite() {
  return outlined(mk(64, 84, g => {
    R(g, '#efe2c8', 12, 44, 40, 40); R(g, '#d8c8a8', 44, 44, 8, 40); R(g, '#cbb894', 12, 82, 40, 2);
    const C = '#d0504a';
    for (let y = 8; y < 50; y++) { const t = (y - 8) / 42, hw = Math.round(Math.sqrt(Math.max(0, t * (2 - t))) * 32); R(g, C, 32 - hw, y, hw * 2, 1); }
    R(g, shade(C, -0.3), 2, 48, 60, 2); R(g, shade(C, 0.2), 20, 12, 12, 3);
    for (const [x, y, r] of [[18, 22, 4], [36, 16, 3], [46, 32, 4], [26, 38, 3], [10, 38, 2], [52, 42, 2]]) disc(g, x, y, r, '#fff4e8');
    R(g, '#5a3a22', 26, 64, 12, 20); R(g, '#8a5530', 27, 65, 10, 19); R(g, '#3e2418', 26, 63, 12, 2); R(g, '#f0c860', 34, 74, 1, 2);
    disc(g, 19, 60, 4, '#5a3a22'); disc(g, 19, 60, 3, '#ffe9a0');
    disc(g, 45, 60, 4, '#5a3a22'); disc(g, 45, 60, 3, '#ffe9a0');
    R(g, '#6fe3c8', 14, 80, 4, 2); R(g, '#6fe3c8', 48, 79, 3, 3);
  }));
}
function moonwellSprite() {
  return outlined(mk(48, 48, g => {
    disc(g, 24, 26, 20, '#6a6478'); disc(g, 24, 25, 19, '#8e889c');
    for (let a = 0; a < 16; a++) { const x = 24 + Math.round(Math.cos(a / 16 * Math.PI * 2) * 17), y = 25 + Math.round(Math.sin(a / 16 * Math.PI * 2) * 17); R(g, '#6a6478', x, y, 2, 2); }
    disc(g, 24, 25, 14, '#2f5fa8'); disc(g, 24, 25, 11, '#5fb8ff'); disc(g, 22, 23, 6, '#a8e0ff'); disc(g, 21, 22, 2, '#ffffff');
    R(g, '#6fe3c8', 6, 24, 2, 2); R(g, '#6fe3c8', 40, 24, 2, 2); R(g, '#6fe3c8', 23, 6, 2, 2); R(g, '#6fe3c8', 23, 43, 2, 2);
  }));
}
function fountainSprite() {
  return outlined(mk(48, 48, g => {
    disc(g, 24, 28, 20, '#7a748a'); disc(g, 24, 27, 19, '#a9a1b8'); disc(g, 24, 27, 15, '#3f7fd0'); disc(g, 22, 25, 8, '#6aaaf0');
    R(g, '#8e889c', 20, 10, 8, 18); R(g, '#a9a1b8', 21, 10, 3, 18);
    R(g, '#9a6aff', 21, 2, 6, 9); R(g, '#c8a8ff', 21, 2, 2, 8); R(g, '#62d8ff', 25, 4, 2, 6); R(g, '#ffffff', 22, 3, 1, 2);
    R(g, '#a8e0ff', 18, 28, 1, 3); R(g, '#a8e0ff', 29, 27, 1, 3);
  }));
}

// ---------- Characters ----------
// [down, up, left, right] x 4 walk frames
// Frames per facing direction (down, up, left, right) × 4 walk steps. run: longer, sprinting strides.
function makeCharFrames(L, run) {
  const left = [0, 1, 2, 3].map(f => humanFrame(L, 2, f, run));
  return [[0, 1, 2, 3].map(f => humanFrame(L, 0, f, run)), [0, 1, 2, 3].map(f => humanFrame(L, 1, f, run)), left, left.map(mirrorC)];
}

function humanFrame(L, dir, f, run) {
  return outlined(mk(16, 28, g => {
    const A = L.acc || [], has = a => A.includes(a);
    const sk = L.skin, skD = shade(sk, -0.15), hr = L.hair, hrD = shade(hr, -0.22);
    const sh = L.shirt, shD = shade(sh, -0.22), shL = shade(sh, 0.15), pt = L.pants, ptD = shade(pt, -0.22), bt = L.boots || '#3e2a1c';
    const side = dir >= 2, sA = f === 1, sB = f === 3, robe = has('robe'), lift = run ? 2 : 1;
    if (has('wings')) {
      const wc = '#bff4ff';
      if (!side) { R(g, wc, 0, 13, 3, 7); R(g, wc, 13, 13, 3, 7); R(g, '#e8fcff', 0, 13, 1, 4); R(g, '#e8fcff', 15, 13, 1, 4); }
      else { R(g, wc, 10, 12, 5, 8); R(g, '#e8fcff', 14, 12, 1, 5); }
    }
    // legs
    if (!side) {
      if (robe) { R(g, sh, 4, 21, 8, 5); R(g, shD, 10, 21, 2, 5); R(g, bt, 5, sA ? 25 : 26, 2, 2); R(g, bt, 9, sB ? 25 : 26, 2, 2); }
      else {
        const la = sA ? lift : 0, lb = sB ? lift : 0;
        R(g, pt, 5, 21, 2, 5 - la); R(g, ptD, 6, 21, 1, 5 - la); R(g, bt, 5, 26 - la, 2, 2);
        R(g, pt, 9, 21, 2, 5 - lb); R(g, ptD, 10, 21, 1, 5 - lb); R(g, bt, 9, 26 - lb, 2, 2);
      }
    } else {
      const stride = sA || sB;
      if (robe) { R(g, sh, 5, 21, 6, 5); R(g, shD, 9, 21, 2, 5); R(g, bt, stride ? 4 : 6, 26, 3, 2); R(g, bt, stride ? 9 : 8, 26, 2, 2); }
      else if (stride && run) { R(g, ptD, 10, 21, 2, 3); R(g, bt, 10, 24, 3, 2); R(g, pt, 4, 21, 2, 5); R(g, bt, 3, 26, 3, 2); }
      else if (stride) { R(g, ptD, 9, 21, 2, 5); R(g, bt, 9, 26, 3, 2); R(g, pt, 5, 21, 2, 5); R(g, bt, 4, 26, 3, 2); }
      else { R(g, ptD, 8, 21, 2, 5); R(g, bt, 8, 26, 2, 2); R(g, pt, 6, 21, 2, 5); R(g, bt, 5, 26, 3, 2); }
    }
    if (L.tallBoots) {
      const bl = shade(bt, 0.25);
      if (!side) { R(g, bt, 5, sA ? 23 : 24, 2, 2); R(g, bt, 9, sB ? 23 : 24, 2, 2); R(g, bl, 5, sA ? 23 : 24, 2, 1); R(g, bl, 9, sB ? 23 : 24, 2, 1); }
      else if (sA || sB) { R(g, bt, 9, 24, 2, 2); R(g, bt, 5, 24, 2, 2); R(g, bl, 5, 24, 2, 1); }
      else { R(g, bt, 8, 24, 2, 2); R(g, bt, 6, 24, 2, 2); R(g, bl, 6, 24, 2, 1); }
    }
    // torso + arms
    if (!side) {
      R(g, sh, 4, 15, 8, 7); R(g, shD, 11, 15, 1, 7); R(g, shL, 4, 15, 1, 7);
      if (has('apron')) R(g, '#efe2c8', 5, 17, 6, 6);
      if (!robe) { R(g, '#4a3020', 4, 20, 8, 1); R(g, '#e7b85a', 7, 20, 2, 1); }
      const aa = sA ? lift : sB ? -lift : 0;
      R(g, sh, 3, 15 + aa, 1, 5); R(g, sk, 3, 20 + aa, 1, 1);
      R(g, shD, 12, 15 - aa, 1, 5); R(g, sk, 12, 20 - aa, 1, 1);
    } else {
      R(g, sh, 5, 15, 6, 7); R(g, shD, 10, 15, 1, 7);
      if (has('apron')) R(g, '#efe2c8', 5, 17, 2, 6);
      if (!robe) R(g, '#4a3020', 5, 20, 6, 1);
      const ax = sA ? (run ? 5 : 6) : sB ? (run ? 10 : 9) : 7;
      R(g, shD, ax, 15, 2, 5); R(g, sk, ax, 20, 2, 1);
    }
    if (L.armor) {
      const k = L.armor;
      if (k === 'mail') {
        if (!side) { for (let y = 16; y <= 19; y++) for (let x = 5 + (y % 2); x <= 10; x += 2) R(g, shD, x, y); R(g, shL, 3, 15, 2, 2); R(g, shL, 11, 15, 2, 2); R(g, '#e8f0ff', 3, 15); }
        else { for (let y = 16; y <= 19; y++) for (let x = 5 + (y % 2); x <= 9; x += 2) R(g, shD, x, y); R(g, shL, 6, 15, 3, 2); }
      } else if (k === 'coat') {
        const fur = '#c8ccd6';
        if (!side) { R(g, fur, 4, 15, 8, 1); R(g, fur, 3, 15, 1, 1); R(g, fur, 12, 15, 1, 1); R(g, sh, 4, 21, 8, 1); R(g, fur, 4, 22, 8, 1); }
        else { R(g, fur, 5, 15, 6, 1); R(g, sh, 5, 21, 6, 1); R(g, fur, 5, 22, 6, 1); }
      } else if (k === 'tunic') {
        if (!side) { R(g, shL, 6, 15, 4, 1); R(g, shD, 4, 18, 8, 1); R(g, shD, 7, 16, 1, 4); }
        else { R(g, shL, 6, 15, 3, 1); R(g, shD, 5, 18, 6, 1); }
      }
    }
    if (L.amulet && dir === 0) { R(g, '#e7b85a', 6, 15, 4, 1); R(g, L.amulet, 7, 16, 2, 2); }
    if (L.shield) {
      const c = L.shield.c, rim = L.shield.rim;
      if (dir === 0) { R(g, rim, 1, 15, 4, 7); R(g, c, 2, 16, 2, 5); }
      else if (dir === 1) { R(g, rim, 5, 15, 6, 6); R(g, c, 6, 16, 4, 4); }
      else { R(g, rim, 2, 15, 4, 7); R(g, c, 3, 16, 2, 5); }
    }
    // head
    if (dir === 0) {
      R(g, sk, 4, 8, 8, 7); R(g, skD, 11, 8, 1, 7); R(g, skD, 4, 14, 8, 1);
      R(g, hr, 4, 6, 8, 3); R(g, hr, 5, 5, 6, 1); R(g, hr, 3, 7, 1, 5); R(g, hr, 12, 7, 1, 5); R(g, hrD, 11, 7, 1, 2); R(g, hr, 4, 9, 1, 1); R(g, hr, 11, 9, 1, 1);
      R(g, '#2a1a2a', 6, 11, 1, 2); R(g, '#2a1a2a', 9, 11, 1, 2); R(g, '#f3a0a0', 5, 13); R(g, '#f3a0a0', 10, 13);
    } else if (dir === 1) {
      R(g, sk, 4, 8, 8, 7); R(g, hr, 4, 6, 8, 8); R(g, hr, 5, 5, 6, 1); R(g, hr, 3, 7, 1, 6); R(g, hr, 12, 7, 1, 6); R(g, hrD, 4, 13, 8, 1); R(g, skD, 6, 14, 4, 1);
    } else {
      R(g, sk, 4, 8, 7, 7); R(g, skD, 4, 14, 7, 1);
      R(g, hr, 5, 6, 7, 3); R(g, hr, 6, 5, 5, 1); R(g, hr, 9, 8, 3, 5); R(g, hrD, 11, 8, 1, 5); R(g, hr, 4, 7, 2, 1);
      R(g, '#2a1a2a', 5, 11, 1, 2); R(g, sk, 3, 11); R(g, '#f3a0a0', 6, 13);
    }
    if (has('beard')) {
      const bd = L.beard || hr;
      if (dir === 0) { R(g, bd, 4, 12, 8, 3); R(g, bd, 5, 15, 6, 2); R(g, bd, 6, 17, 4, 1); R(g, '#2a1a2a', 7, 13, 2, 1); }
      else if (side) { R(g, bd, 3, 12, 5, 3); R(g, bd, 4, 15, 3, 2); }
    }
    if (has('tusks') && dir !== 1) { if (dir === 0) { R(g, '#f0ead8', 5, 13, 1, 2); R(g, '#f0ead8', 10, 13, 1, 2); } else R(g, '#f0ead8', 4, 13, 1, 2); }
    if (has('horns')) { const hc = L.hornc || '#3a2a3a'; if (dir === 0 || dir === 1) { R(g, hc, 3, 3, 2, 3); R(g, hc, 11, 3, 2, 3); R(g, hc, 2, 2, 1, 2); R(g, hc, 13, 2, 1, 2); } else { R(g, hc, 8, 2, 3, 3); R(g, hc, 10, 1, 1, 2); } }
    if (has('ears')) {
      if (!side) { R(g, sk, 2, 10, 1, 2); R(g, sk, 1, 9); R(g, sk, 13, 10, 1, 2); R(g, sk, 14, 9); }
      else { R(g, sk, 10, 10, 2, 1); R(g, sk, 12, 9); }
    }
    if (has('strawhat')) {
      const bw = side ? 11 : 12;
      R(g, '#e2bd62', 2, 6, bw, 2); R(g, '#c9a24a', 2, 7, bw, 1); R(g, '#e8c870', 5, 3, 6, 3); R(g, '#c0503a', 5, 5, 6, 1);
    }
    if (has('witch')) {
      const hc = '#3a2458';
      R(g, hc, 1, 6, 14, 2); R(g, hc, 4, 4, 8, 2); R(g, hc, 5, 3, 6, 1); R(g, hc, 6, 2, 4, 1); R(g, hc, 7, 1, 3, 1); R(g, hc, 9, 0, 3, 1);
      R(g, '#e7b85a', 4, 5, 8, 1); R(g, '#5a3a88', 5, 3, 2, 1);
    }
    if (has('bandana')) {
      R(g, '#c04848', 4, 6, 8, 2); R(g, '#e06060', 4, 6, 8, 1);
      if (dir === 0) R(g, '#c04848', 12, 8, 2, 2); else if (side) R(g, '#c04848', 12, 7, 2, 3);
    }
    if (has('spear')) { // guards carry a spear in their right hand
      const sx = dir === 2 ? 2 : dir === 3 ? 13 : 13;
      if (dir !== 1) { R(g, '#6b4429', sx, 3, 1, 24); R(g, '#c8ccd6', sx - 1, 0, 3, 3); R(g, '#ffffff', sx, 0, 1, 1); R(g, '#c0303a', sx - 1, 4, 3, 1); }
    }
    if (L.helm) {
      const c = L.helm.c, d = shade(c, -0.3), l = shade(c, 0.3), k = L.helm.kind;
      if (k === 'cap') {
        if (dir === 0) { R(g, c, 4, 5, 8, 3); R(g, d, 3, 7, 10, 1); R(g, l, 5, 5, 3, 1); }
        else if (dir === 1) { R(g, c, 4, 5, 8, 4); R(g, d, 3, 8, 10, 1); }
        else { R(g, c, 5, 5, 7, 3); R(g, d, 2, 7, 10, 1); R(g, l, 6, 5, 2, 1); }
      } else if (k === 'helm') {
        if (dir === 0) { R(g, c, 4, 4, 8, 5); R(g, c, 3, 6, 1, 6); R(g, c, 12, 6, 1, 6); R(g, d, 4, 8, 8, 1); R(g, d, 7, 9, 2, 2); R(g, l, 5, 4, 2, 1); }
        else if (dir === 1) { R(g, c, 4, 4, 8, 9); R(g, c, 3, 6, 1, 6); R(g, c, 12, 6, 1, 6); R(g, d, 4, 12, 8, 1); R(g, l, 5, 4, 2, 1); }
        else { R(g, c, 4, 4, 8, 5); R(g, c, 8, 8, 4, 5); R(g, d, 4, 8, 4, 1); R(g, d, 3, 8, 2, 3); R(g, l, 5, 4, 2, 1); }
      } else if (k === 'hood') {
        const inner = '#e0a0a8', dk = '#5c6070';
        if (dir === 0) { R(g, c, 3, 4, 10, 5); R(g, c, 3, 8, 1, 7); R(g, c, 12, 8, 1, 7); R(g, c, 4, 2, 2, 2); R(g, c, 10, 2, 2, 2); R(g, dk, 4, 8, 8, 1); R(g, inner, 5, 3); R(g, inner, 10, 3); }
        else if (dir === 1) { R(g, c, 3, 4, 10, 11); R(g, c, 4, 2, 2, 2); R(g, c, 10, 2, 2, 2); R(g, '#c8ccd6', 6, 13, 4, 2); }
        else { R(g, c, 4, 4, 8, 5); R(g, c, 8, 8, 4, 7); R(g, c, 7, 2, 2, 2); R(g, inner, 7, 3); R(g, dk, 4, 8, 4, 1); }
      }
    }
  }));
}

function slimeFrames(c) {
  const cd = shade(c, -0.3), cl = shade(c, 0.3), e = '#1a1020';
  return [0, 1].map(f => outlined(mk(16, 16, g => {
    if (f === 0) { R(g, c, 3, 8, 10, 7); R(g, c, 4, 6, 8, 2); R(g, c, 6, 5, 4, 1); R(g, cd, 3, 13, 10, 2); R(g, cl, 5, 7, 2, 2); R(g, '#ffffff', 5, 7); R(g, e, 6, 10, 1, 2); R(g, e, 9, 10, 1, 2); }
    else { R(g, c, 2, 10, 12, 5); R(g, c, 3, 8, 10, 2); R(g, c, 5, 7, 6, 1); R(g, cd, 2, 13, 12, 2); R(g, cl, 4, 8, 2, 2); R(g, e, 6, 11, 1, 2); R(g, e, 9, 11, 1, 2); }
  })));
}

function shirtIcon(g, c, kind) {
  const d = shade(c, -0.25), l = shade(c, 0.2);
  R(g, c, 4, 3, 8, 11); R(g, c, 1, 3, 3, 6); R(g, c, 12, 3, 3, 6); R(g, d, 4, 13, 8, 1); R(g, l, 4, 3, 1, 10);
  if (kind === 'coat') { R(g, '#c8ccd6', 4, 3, 8, 2); R(g, '#c8ccd6', 4, 12, 8, 2); }
  if (kind === 'mail') for (let y = 5; y <= 12; y++) for (let x = 5 + (y % 2); x <= 11; x += 2) R(g, d, x, y);
  if (kind === 'tunic') { R(g, d, 4, 8, 8, 1); R(g, l, 6, 3, 4, 1); }
}
// Deep gear icons: weapons by style, armor by slot, all from the item's colors
function gearIcon(g, gd) {
  const sl = gd.slot, v = gd.vis || {}, [k, a, b] = gd.ic || ['sword', '#c8ccd6', '#6b4429'];
  if (sl === 'weapon') {
    const al = shade(a, 0.35), ad = shade(a, -0.3);
    if (k === 'axe') { line(g, b, 3, 14, 11, 4); line(g, shade(b, 0.2), 4, 14, 12, 4); R(g, a, 9, 1, 6, 7); R(g, al, 14, 1, 1, 7); R(g, ad, 9, 7, 6, 1); }
    else if (k === 'hammer') { line(g, b, 2, 14, 10, 6); line(g, shade(b, 0.2), 3, 14, 11, 6); R(g, a, 7, 1, 8, 7); R(g, al, 7, 1, 8, 2); R(g, ad, 7, 7, 8, 1); R(g, '#ffffff', 10, 3, 2, 2); }
    else if (k === 'dagger') { line(g, a, 7, 9, 13, 3); line(g, ad, 8, 9, 13, 4); R(g, al, 12, 3, 2, 1); line(g, b, 4, 9, 9, 12); line(g, b, 3, 13, 6, 10); }
    else { line(g, a, 4, 11, 14, 1); line(g, ad, 5, 11, 14, 2); line(g, al, 4, 10, 13, 1); line(g, b, 2, 9, 6, 13); line(g, b, 1, 14, 3, 12); R(g, shade(b, 0.3), 3, 10, 2, 2); }
  } else if (sl === 'head') {
    const c = v.c || '#9aa2b4', d = shade(c, -0.3);
    if (v.kind === 'hood') { disc(g, 8, 9, 6, c); R(g, '#1a1020', 5, 9, 6, 5); R(g, c, 3, 3, 3, 3); R(g, c, 10, 3, 3, 3); }
    else if (v.kind === 'cap') { R(g, c, 3, 7, 10, 3); R(g, d, 3, 10, 10, 1); R(g, '#ffffff', 7, 5, 2, 2); R(g, c, 5, 5, 2, 2); R(g, c, 9, 5, 2, 2); }
    else { disc(g, 8, 8, 6, c); R(g, d, 2, 9, 12, 1); R(g, '#2a2030', 4, 10, 8, 4); R(g, d, 7, 9, 2, 5); R(g, shade(c, 0.35), 5, 4, 2, 1); }
  } else if (sl === 'body') shirtIcon(g, v.c || '#9aa2b4', v.kind || 'tunic');
  else if (sl === 'feet') bootIcon(g, v.c || '#6b4429');
  else if (sl === 'shield') { disc(g, 8, 8, 7, v.rim || '#6a7284'); disc(g, 8, 8, 5, v.c || '#9aa2b4'); disc(g, 9, 7, 2, shade(v.c || '#9aa2b4', 0.3)); }
  else { line(g, '#e7b85a', 3, 1, 8, 6); line(g, '#e7b85a', 13, 1, 8, 6); disc(g, 8, 10, 4, '#e7b85a'); disc(g, 8, 10, 2, v.c || '#6fe3c8'); R(g, '#ffffff', 7, 9); }
  if (gd.unique) { R(g, '#ffe58a', 0, 0, 2, 1); R(g, '#ffe58a', 0, 0, 1, 2); R(g, '#ffe58a', 14, 15, 2, 1); R(g, '#ffe58a', 15, 14, 1, 2); }
}
function matIcon(g, k, c) {
  const l = shade(c, 0.35), d = shade(c, -0.3);
  if (k === 'spore') { disc(g, 8, 7, 5, c); R(g, '#efe2c8', 7, 11, 2, 4); R(g, l, 5, 5, 2, 2); R(g, '#ffffff', 9, 4); R(g, '#ffffff', 11, 7); }
  else if (k === 'pearl') { disc(g, 8, 9, 5, c); disc(g, 7, 8, 2, '#ffffff'); R(g, d, 10, 12, 2, 1); }
  else if (k === 'ore') { disc(g, 8, 9, 5, '#4a4458'); R(g, c, 5, 7, 3, 2); R(g, c, 9, 10, 3, 2); R(g, l, 8, 5, 2, 1); R(g, c, 11, 6); }
  else if (k === 'bone') { line(g, c, 3, 12, 12, 3); line(g, d, 4, 13, 13, 4); disc(g, 3, 12, 2, c); disc(g, 12, 3, 2, c); R(g, '#ff7a2a', 7, 7); }
  else if (k === 'gem') { R(g, c, 6, 2, 4, 12); R(g, c, 4, 5, 8, 6); R(g, l, 6, 3, 2, 4); R(g, '#ff9ad8', 9, 9, 2, 3); R(g, '#ffffff', 6, 3); }
  else if (k === 'orb') { disc(g, 8, 8, 5, c); disc(g, 7, 7, 3, l); R(g, '#ffffff', 6, 5); R(g, d, 10, 11, 2, 1); }
  else { for (let y = 3; y < 14; y += 3) line(g, c, 2, y, 13, y + 1); R(g, l, 4, 3, 3, 1); R(g, d, 2, 12, 11, 1); }
}
function shardIcon(g, c, heart) {
  const l = shade(c, 0.4), d = shade(c, -0.3);
  if (heart) { R(g, c, 3, 4, 4, 4); R(g, c, 9, 4, 4, 4); R(g, c, 3, 7, 10, 2); R(g, c, 4, 9, 8, 2); R(g, c, 6, 11, 4, 2); R(g, l, 4, 5, 2, 1); R(g, '#ffffff', 8, 7); return; }
  R(g, c, 7, 1, 2, 2); R(g, c, 6, 3, 4, 3); R(g, c, 5, 6, 6, 4); R(g, c, 6, 10, 4, 3); R(g, c, 7, 13, 2, 2); R(g, l, 6, 4, 1, 6); R(g, d, 9, 7, 1, 5); R(g, '#ffffff', 7, 3);
}
function gemIcon(g, c) {
  const l = shade(c, 0.4), d = shade(c, -0.3);
  R(g, c, 4, 5, 8, 6); R(g, c, 5, 4, 6, 1); R(g, c, 6, 11, 4, 2); R(g, c, 7, 13, 2, 1);
  R(g, l, 5, 5, 3, 2); R(g, '#ffffff', 5, 5); R(g, d, 9, 8, 3, 3);
}
function bootIcon(g, c) {
  const d = shade(c, -0.3), l = shade(c, 0.25);
  R(g, c, 2, 3, 4, 8); R(g, c, 2, 9, 6, 4); R(g, d, 2, 13, 6, 1); R(g, l, 2, 3, 4, 1);
  R(g, c, 9, 3, 4, 8); R(g, c, 9, 9, 6, 4); R(g, d, 9, 13, 6, 1); R(g, l, 9, 3, 4, 1);
}

// ---------- Crops ----------
function cropFrames(c) {
  const L = c.leaf, LD = shade(L, -0.28), LL = shade(L, 0.2), F = c.fruit, FD = shade(F, -0.25), FL = shade(F, 0.35);
  const st = [];
  st[0] = mk(16, 20, g => { R(g, '#3e2a1a', 5, 15, 2, 1); R(g, '#3e2a1a', 9, 16, 2, 1); R(g, '#3e2a1a', 7, 13); R(g, '#c8b080', 5, 14); });
  st[1] = outlined(mk(16, 20, g => { R(g, L, 7, 13, 2, 4); R(g, L, 5, 12, 2, 2); R(g, LL, 9, 11, 2, 2); }));
  st[2] = outlined(mk(16, 20, g => { R(g, LD, 7, 9, 2, 8); R(g, L, 4, 11, 3, 2); R(g, L, 9, 9, 3, 2); R(g, LL, 5, 8, 2, 2); R(g, L, 10, 12, 2, 2); }));
  const mature = (g, ready) => {
    if (c.shape === 'root') {
      R(g, L, 5, 7, 2, 8); R(g, L, 8, 5, 2, 10); R(g, L, 11, 8, 2, 7); R(g, LL, 8, 5, 1, 4); R(g, LD, 6, 10, 1, 5); R(g, LD, 10, 9, 1, 6);
      if (ready) { R(g, F, 6, 15, 5, 3); R(g, FL, 6, 15, 2, 1); R(g, FD, 10, 16, 1, 2); }
    } else if (c.shape === 'flower') {
      R(g, LD, 7, 6, 2, 11); R(g, L, 4, 11, 3, 2); R(g, L, 9, 9, 3, 2); R(g, LL, 4, 11, 1, 1);
      if (ready) { disc(g, 8, 5, 4, F); disc(g, 8, 5, 2, FD); R(g, '#ffe58a', 7, 4, 2, 2); R(g, FL, 6, 2, 2, 1); }
      else { R(g, LL, 7, 2, 2, 4); R(g, shade(F, -0.1), 7, 2, 2, 1); }
    } else if (c.shape === 'bush') {
      disc(g, 8, 11, 6, L); disc(g, 6, 9, 3, LL); R(g, LD, 3, 15, 10, 2);
      if (ready) for (const [x, y] of [[5, 9], [10, 8], [8, 13], [11, 12], [4, 13], [7, 6]]) { R(g, F, x, y, 2, 2); R(g, FL, x, y); }
    } else {
      R(g, L, 2, 13, 12, 3); disc(g, 5, 12, 3, L); disc(g, 11, 11, 3, LL); R(g, LD, 2, 16, 12, 1);
      if (ready) {
        disc(g, 8, 12, 6, F); R(g, FD, 8, 7, 1, 11); R(g, FD, 5, 8, 1, 9); R(g, FD, 11, 8, 1, 9);
        R(g, FL, 4, 9, 2, 3); R(g, '#6a4a2a', 7, 4, 2, 3); R(g, L, 9, 4, 3, 1);
      } else { R(g, F, 7, 13, 3, 3); R(g, FL, 7, 13); }
    }
  };
  st[3] = outlined(mk(16, 20, g => mature(g, false)));
  st[4] = outlined(mk(16, 20, g => mature(g, true)));
  return st;
}

// ---------- Item icons ----------
function buildIcons() {
  const fn = {
    hoe: g => { line(g, '#8a5a34', 2, 14, 10, 6); line(g, '#a8743e', 3, 14, 11, 6); R(g, '#a0a8b8', 9, 2, 4, 3); R(g, '#a0a8b8', 12, 2, 2, 6); R(g, '#e0e4f0', 9, 2, 4, 1); R(g, '#6a7284', 12, 7, 2, 1); },
    can: g => {
      R(g, '#4a86cc', 2, 7, 9, 7); R(g, '#6aa6ec', 2, 7, 9, 2); R(g, '#33669e', 2, 13, 9, 1); line(g, '#4a86cc', 11, 10, 14, 6); line(g, '#4a86cc', 11, 11, 14, 7);
      R(g, '#6aa6ec', 13, 4, 2, 2); R(g, '#33669e', 4, 4, 5, 1); R(g, '#33669e', 3, 5, 1, 2); R(g, '#33669e', 9, 5, 1, 2);
    },
    axe: g => { line(g, '#8a5a34', 4, 14, 11, 4); line(g, '#a8743e', 5, 14, 12, 4); R(g, '#9aa2b4', 9, 2, 5, 6); R(g, '#e0e4f0', 13, 2, 1, 6); R(g, '#6a7284', 9, 7, 5, 1); },
    pick: g => { R(g, '#8a5a34', 7, 4, 2, 11); R(g, '#a8743e', 7, 4, 1, 11); R(g, '#9aa2b4', 2, 3, 12, 2); R(g, '#9aa2b4', 1, 5, 2, 2); R(g, '#9aa2b4', 13, 5, 2, 2); R(g, '#e0e4f0', 3, 3, 10, 1); },
    sword: g => {
      line(g, '#e0e8f4', 4, 11, 13, 2); line(g, '#9aa6b8', 5, 11, 14, 2); line(g, '#9aa6b8', 5, 12, 13, 4);
      line(g, '#e7b85a', 2, 9, 6, 13); line(g, '#6a3a8a', 2, 13, 3, 14); R(g, '#e7b85a', 1, 14, 2, 2); R(g, '#6fe3c8', 4, 11);
    },
    wood: g => { R(g, '#8c5a35', 2, 6, 11, 7); R(g, '#a8743e', 2, 6, 11, 2); R(g, '#6b4429', 2, 12, 11, 1); disc(g, 13, 9, 3, '#d8b07a'); R(g, '#a87c48', 13, 9); R(g, '#a87c48', 12, 8, 3, 1); },
    stone: g => { disc(g, 8, 9, 5, '#7e7a88'); disc(g, 7, 8, 4, '#9a96a6'); R(g, '#c0bccb', 5, 6, 2, 1); },
    fiber: g => { for (let i = 0; i < 4; i++) line(g, i % 2 ? '#5a9a3a' : '#7ab85a', 4 + i * 2, 14, 6 + i, 2); R(g, '#c8a060', 4, 9, 9, 2); },
    shard: g => {
      for (let y = 2; y <= 14; y++) { const w = y <= 7 ? y - 1 : 15 - y, hw = Math.max(1, Math.floor(w / 2) + 1); R(g, '#9a6aff', 8 - hw, y, hw * 2, 1); R(g, '#c8a8ff', 8 - hw, y); R(g, '#62d8ff', 8 + hw - 2, y, 1, 1); }
      R(g, '#ffffff', 6, 5, 1, 2);
    },
    ore: g => { disc(g, 8, 9, 5, '#5f5650'); disc(g, 7, 8, 4, '#7a7068'); R(g, '#f0b84a', 5, 7, 2, 2); R(g, '#ffe08a', 5, 7); R(g, '#f0b84a', 9, 10, 2, 1); R(g, '#ffe08a', 10, 6); },
    gloom: g => { disc(g, 8, 8, 5, '#3a2458'); disc(g, 7, 7, 3, '#6a4aa8'); R(g, '#c8b8ff', 6, 6); R(g, '#6a4aa8', 13, 3); R(g, '#6a4aa8', 2, 12); },
    gel: g => { R(g, '#6ac24a', 3, 8, 10, 6); R(g, '#6ac24a', 4, 7, 8, 1); R(g, '#6ac24a', 6, 6, 4, 1); R(g, '#9ae87a', 4, 8, 3, 2); R(g, '#4a9a3a', 3, 13, 10, 1); },
    fence: g => { R(g, '#9a6a3a', 3, 3, 3, 11); R(g, '#9a6a3a', 10, 3, 3, 11); R(g, '#c08a50', 1, 6, 14, 2); R(g, '#c08a50', 1, 10, 14, 2); R(g, '#c08a50', 3, 3, 1, 11); R(g, '#c08a50', 10, 3, 1, 11); },
    lantern: g => { R(g, '#2a1f2f', 4, 4, 8, 10); R(g, '#ffd86a', 5, 5, 6, 8); R(g, '#fff2c0', 6, 6, 2, 4); R(g, '#2a1f2f', 3, 3, 10, 1); R(g, '#2a1f2f', 7, 1, 2, 2); },
    stew: g => {
      R(g, '#8c5a35', 2, 8, 12, 5); R(g, '#6b4429', 3, 13, 10, 1); R(g, '#a8743e', 2, 8, 12, 1); R(g, '#d8742a', 3, 7, 10, 2);
      R(g, '#f0c050', 5, 7); R(g, '#6ac24a', 9, 7); R(g, '#c0405a', 11, 7); R(g, '#e8e8f0', 5, 2, 1, 3); R(g, '#e8e8f0', 9, 1, 1, 3);
    },
    ale: g => { R(g, '#c88a3a', 4, 5, 7, 9); R(g, '#a86a2a', 4, 12, 7, 2); R(g, '#f8f4e8', 3, 3, 9, 3); R(g, '#ffffff', 5, 2, 4, 1); R(g, '#c88a3a', 11, 7, 2, 1); R(g, '#c88a3a', 12, 7, 1, 4); R(g, '#c88a3a', 11, 10, 2, 1); R(g, '#e8b060', 5, 7, 1, 5); },
    soup: g => { R(g, '#6a4a8a', 2, 8, 12, 5); R(g, '#8a6aa8', 3, 8, 10, 1); R(g, '#e8d8a8', 3, 7, 10, 2); R(g, '#f0e8c8', 4, 7, 4, 1); R(g, '#e07a3a', 6, 7, 2, 1); R(g, '#5aa04a', 9, 7, 2, 1); R(g, '#4a3a6a', 4, 13, 8, 1); R(g, '#ffffff', 5, 4, 1, 2); R(g, '#ffffff', 9, 3, 1, 3); },
    tonic: g => { R(g, '#d6e8f0', 6, 3, 4, 2); R(g, '#d6e8f0', 4, 5, 8, 9); R(g, '#e0406a', 5, 8, 6, 5); R(g, '#ff8aa8', 5, 8, 6, 1); R(g, '#ffffff', 5, 6, 1, 2); R(g, '#8c5a35', 6, 1, 4, 2); },
    dust: g => { R(g, '#a8743e', 4, 6, 8, 8); R(g, '#8c5a35', 4, 13, 8, 1); R(g, '#6b4429', 5, 5, 6, 1); R(g, '#a8743e', 6, 3, 4, 2); R(g, '#ffe58a', 2, 3); R(g, '#ffe58a', 13, 4); R(g, '#ffe58a', 12, 1); R(g, '#6fe3c8', 8, 9, 2, 2); },
    pelt: g => { R(g, '#8a8f9e', 3, 4, 10, 9); R(g, '#8a8f9e', 1, 6, 14, 5); R(g, '#c8ccd6', 4, 6, 8, 4); R(g, '#5c6070', 3, 4, 10, 1); R(g, '#8a8f9e', 2, 12, 2, 2); R(g, '#8a8f9e', 12, 12, 2, 2); R(g, '#8a8f9e', 6, 2, 4, 2); },
    dagger: g => { line(g, '#e0e8f4', 7, 9, 13, 3); line(g, '#9aa6b8', 8, 9, 13, 4); line(g, '#c0503a', 5, 8, 8, 11); line(g, '#6b4429', 3, 13, 6, 10); R(g, '#c8ccd6', 2, 13, 2, 2); },
    ironsword: g => { line(g, '#e8f0ff', 3, 12, 14, 1); line(g, '#8ea0c8', 4, 12, 14, 2); line(g, '#9aa2b4', 1, 9, 6, 14); line(g, '#3a5a9a', 1, 14, 3, 12); R(g, '#e7b85a', 0, 14, 2, 2); },
    hammer: g => { line(g, '#8c5a35', 2, 14, 10, 6); line(g, '#a8743e', 3, 14, 11, 6); R(g, '#7a7468', 8, 1, 7, 7); R(g, '#a8a090', 8, 1, 7, 2); R(g, '#5a5448', 8, 7, 7, 1); R(g, '#c0b8a8', 9, 3, 2, 2); },
    moonblade: g => { line(g, '#e8fcff', 3, 12, 14, 1); line(g, '#6fe3c8', 4, 12, 14, 2); line(g, '#bff4ff', 4, 11, 13, 2); line(g, '#b48cff', 1, 9, 6, 14); line(g, '#3a2458', 1, 14, 3, 12); R(g, '#ffffff', 11, 3); R(g, '#ffffff', 7, 7); },
    buckler: g => { disc(g, 8, 8, 6, '#6b4429'); disc(g, 8, 8, 5, '#a8743e'); R(g, '#8a5a34', 5, 3, 1, 11); R(g, '#8a5a34', 10, 3, 1, 11); R(g, '#9aa2b4', 7, 7, 3, 3); R(g, '#e0e4f0', 7, 7); },
    kite: g => { for (let y = 1; y <= 14; y++) { const hw = y < 8 ? 6 : Math.max(1, 6 - (y - 7)); R(g, '#9aa2b4', 8 - hw, y, hw * 2, 1); if (hw > 1 && y > 1 && y < 14) R(g, '#c0404a', 9 - hw, y, hw * 2 - 2, 1); } R(g, '#e7b85a', 7, 3, 2, 8); R(g, '#e7b85a', 5, 5, 6, 2); },
    aegis: g => { disc(g, 8, 8, 6, '#6a4aa8'); disc(g, 8, 8, 5, '#cfe0ff'); disc(g, 9, 7, 3, '#e7b85a'); disc(g, 10, 6, 2, '#cfe0ff'); R(g, '#ffffff', 5, 5); },
    leathercap: g => { disc(g, 8, 9, 5, '#8a5a34'); R(g, '#8a5a34', 3, 9, 10, 1); g.clearRect(0, 10, 16, 6); R(g, '#6b4429', 2, 10, 12, 2); R(g, '#b07a45', 6, 5, 3, 1); },
    wolfhood: g => { disc(g, 8, 9, 5, '#8a8f9e'); R(g, '#8a8f9e', 3, 2, 3, 4); R(g, '#8a8f9e', 10, 2, 3, 4); R(g, '#e0a0a8', 4, 3); R(g, '#e0a0a8', 11, 3); R(g, '#2a2030', 5, 9, 6, 5); R(g, '#c8ccd6', 4, 13, 8, 2); },
    ironhelm: g => { disc(g, 8, 8, 6, '#9aa2b4'); R(g, '#6a7284', 2, 9, 12, 1); R(g, '#2a2030', 4, 10, 8, 4); R(g, '#6a7284', 7, 9, 2, 5); R(g, '#e0e4f0', 5, 4, 2, 1); },
    tunic: g => shirtIcon(g, '#7a5a8a', 'tunic'), wolfcoat: g => shirtIcon(g, '#6e7383', 'coat'), mail: g => shirtIcon(g, '#a8b0c0', 'mail'),
    boots: g => bootIcon(g, '#6b4429'), swiftboots: g => bootIcon(g, '#3fae9a'), greaves: g => bootIcon(g, '#9aa2b4'),
    charm: g => { line(g, '#e7b85a', 4, 1, 8, 5); line(g, '#e7b85a', 12, 1, 8, 5); disc(g, 8, 10, 4, '#e8a23c'); R(g, '#5fbf4a', 7, 8, 3, 1); R(g, '#5fbf4a', 8, 7, 1, 4); R(g, '#5fbf4a', 6, 9); R(g, '#5fbf4a', 10, 9); },
    amulet: g => { line(g, '#e7b85a', 3, 1, 8, 7); line(g, '#e7b85a', 13, 1, 8, 7); disc(g, 8, 10, 4, '#e7b85a'); disc(g, 8, 10, 2, '#6fe3c8'); R(g, '#ffffff', 7, 9); },
    pendant: g => { line(g, '#c8ccd6', 3, 1, 8, 6); line(g, '#c8ccd6', 13, 1, 8, 6); R(g, '#e0406a', 5, 7, 3, 3); R(g, '#e0406a', 9, 7, 3, 3); R(g, '#e0406a', 6, 10, 5, 2); R(g, '#e0406a', 7, 12, 3, 1); R(g, '#e0406a', 8, 13); R(g, '#ff9ab0', 6, 8); },
    rope: g => { for (let k = 0; k < 4; k++) { disc(g, 8, 8, 6 - k, k % 2 ? '#c8a060' : '#a8843e'); } disc(g, 8, 8, 1, '#5a3a22'); R(g, '#c8a060', 12, 11, 3, 4); },
    salve: g => { R(g, '#c8ccd6', 4, 5, 8, 9); R(g, '#6ac24a', 5, 8, 6, 5); R(g, '#9ae87a', 5, 8, 6, 1); R(g, '#8c5a35', 3, 3, 10, 2); R(g, '#ffffff', 5, 6, 1, 2); },
    bone: g => { line(g, '#e8e4d8', 4, 12, 12, 4); line(g, '#c8c4b8', 4, 13, 12, 5); disc(g, 4, 12, 2, '#e8e4d8'); disc(g, 12, 4, 2, '#e8e4d8'); R(g, '#e8e4d8', 2, 13); R(g, '#e8e4d8', 13, 2); },
    batwing: g => { for (let x = 1; x < 15; x++) { const h = 3 + Math.abs(Math.sin(x * 0.9)) * 5; R(g, '#5a4a6a', x, 5, 1, h | 0); } R(g, '#3a2a4a', 1, 4, 14, 1); R(g, '#8a7a9a', 3, 6, 2, 2); },
    gobtooth: g => { R(g, '#f0ead8', 6, 2, 5, 6); R(g, '#f0ead8', 7, 8, 3, 3); R(g, '#f0ead8', 8, 11, 1, 3); R(g, '#c8c0a8', 9, 2, 2, 8); R(g, '#e8a0a0', 6, 2, 5, 1); },
    darkiron: g => { disc(g, 8, 9, 5, '#2a2834'); disc(g, 7, 8, 4, '#3a3848'); R(g, '#9a6aff', 5, 7, 2, 1); R(g, '#9a6aff', 9, 10, 2, 1); R(g, '#c8a8ff', 8, 6); },
    ruby: g => gemIcon(g, '#e0302a'), sapphire: g => gemIcon(g, '#3a7ad8'),
    relic: g => { R(g, '#c8a060', 5, 3, 6, 10); R(g, '#e8c870', 6, 2, 4, 1); R(g, '#a8843e', 5, 12, 6, 2); R(g, '#3a2a1a', 6, 5, 1, 2); R(g, '#3a2a1a', 9, 5, 1, 2); R(g, '#3a2a1a', 7, 9, 2, 1); R(g, '#6fe3c8', 7, 3, 2, 1); R(g, '#e8c870', 3, 6, 2, 3); R(g, '#e8c870', 11, 6, 2, 3); },
    gobshiv: g => { line(g, '#b8b0a0', 7, 9, 13, 3); line(g, '#8a8070', 8, 9, 13, 4); R(g, '#b8b0a0', 12, 4, 2, 1); line(g, '#5a3a22', 5, 8, 8, 11); line(g, '#6b4429', 3, 13, 6, 10); R(g, '#7ac85a', 2, 13, 2, 2); },
    dgreatsword: g => { line(g, '#4a4a5a', 3, 12, 14, 1); line(g, '#2a2834', 4, 12, 14, 2); line(g, '#6a6a7a', 4, 11, 13, 2); line(g, '#9a6aff', 1, 9, 6, 14); line(g, '#1a1820', 1, 14, 3, 12); R(g, '#e0302a', 0, 14, 2, 2); R(g, '#c8a8ff', 10, 4); },
    bonehelm: g => { disc(g, 8, 8, 6, '#e8e4d8'); R(g, '#b8b4a8', 2, 9, 12, 1); R(g, '#2a2030', 4, 10, 8, 4); R(g, '#b8b4a8', 7, 9, 2, 5); R(g, '#e8e4d8', 2, 3, 2, 3); R(g, '#e8e4d8', 12, 3, 2, 3); },
    batcloak: g => shirtIcon(g, '#4a3a5a', 'tunic'), dplate: g => shirtIcon(g, '#4a4a5a', 'mail'),
    sward: g => { for (let y = 1; y <= 14; y++) { const hw = y < 8 ? 6 : Math.max(1, 6 - (y - 7)); R(g, '#3a3a4a', 8 - hw, y, hw * 2, 1); if (hw > 1 && y > 1 && y < 14) R(g, '#5a5a6a', 9 - hw, y, hw * 2 - 2, 1); } disc(g, 8, 6, 2, '#3a7ad8'); R(g, '#bfe0ff', 7, 5); },
    rubyring: g => { disc(g, 8, 9, 5, '#e7b85a'); disc(g, 8, 9, 3, '#00000000'); g.clearRect(6, 8, 5, 4); disc(g, 8, 4, 2, '#e0302a'); R(g, '#ff9a8a', 7, 3); },
    heart: g => { R(g, '#e0406a', 2, 3, 5, 5); R(g, '#e0406a', 9, 3, 5, 5); R(g, '#e0406a', 2, 6, 12, 3); R(g, '#e0406a', 3, 9, 10, 2); R(g, '#e0406a', 5, 11, 6, 2); R(g, '#e0406a', 7, 13, 2, 1); R(g, '#ff9ab0', 3, 4, 2, 2); },
    scroll: g => { R(g, '#efe2c8', 3, 3, 10, 10); R(g, '#cdbd9c', 2, 2, 12, 2); R(g, '#cdbd9c', 2, 12, 12, 2); R(g, '#8c5a35', 5, 6, 6, 1); R(g, '#8c5a35', 5, 8, 6, 1); R(g, '#8c5a35', 5, 10, 4, 1); R(g, '#c0404a', 11, 9, 2, 3); },
    mapicon: g => { R(g, '#e9dcc0', 1, 3, 14, 10); R(g, '#5fbf4a', 2, 4, 5, 4); R(g, '#3f7fd0', 8, 8, 6, 4); R(g, '#b38e5c', 6, 4, 1, 8); R(g, '#b38e5c', 6, 8, 3, 1); R(g, '#e0406a', 10, 5, 2, 2); R(g, '#cdbd9c', 5, 3, 1, 10); R(g, '#cdbd9c', 10, 3, 1, 10); },
    cog: g => { disc(g, 8, 8, 6, '#9aa2b4'); for (const [x, y] of [[7, 0], [7, 13], [0, 7], [13, 7], [2, 2], [12, 2], [2, 12], [12, 12]]) R(g, '#9aa2b4', x, y, 3, 3); disc(g, 8, 8, 2, '#3a2e52'); R(g, '#d6dceb', 5, 4, 2, 1); },
    trashico: g => { R(g, '#9aa2b4', 3, 4, 10, 11); R(g, '#6a7284', 5, 6, 1, 8); R(g, '#6a7284', 8, 6, 1, 8); R(g, '#6a7284', 11, 6, 1, 7); R(g, '#c8ccd6', 2, 2, 12, 2); R(g, '#c8ccd6', 6, 0, 4, 2); },
    sortico: g => { R(g, '#a8743e', 2, 2, 12, 12); R(g, '#8c5a35', 2, 7, 12, 1); R(g, '#6fe3c8', 4, 4, 2, 2); R(g, '#ffd04a', 7, 4, 2, 2); R(g, '#e0406a', 10, 4, 2, 2); R(g, '#5fbf4a', 4, 9, 2, 2); R(g, '#9a6aff', 7, 9, 2, 2); },
    bomb: g => { disc(g, 8, 10, 5, '#2a2834'); disc(g, 7, 9, 3, '#4a4858'); R(g, '#8a8a9a', 5, 7, 2, 1); R(g, '#6a6478', 7, 3, 3, 3); line(g, '#c8a060', 9, 3, 12, 1); R(g, '#ffd04a', 12, 0, 2, 2); R(g, '#ff6a2a', 13, 1); },
    dkey: g => { disc(g, 5, 5, 3, '#c8a8ff'); disc(g, 5, 5, 1, '#3a2a5a'); R(g, '#c8a8ff', 7, 7, 2, 2); line(g, '#c8a8ff', 8, 8, 13, 13); line(g, '#9a7ad0', 8, 9, 13, 14); R(g, '#c8a8ff', 11, 13, 1, 2); R(g, '#c8a8ff', 13, 11, 2, 1); R(g, '#ffffff', 4, 3); },
    bag: g => { R(g, '#8a5a30', 3, 5, 10, 9); R(g, '#a8743e', 3, 5, 10, 2); R(g, '#6a4222', 3, 13, 10, 1); R(g, '#5a3a22', 6, 2, 4, 1); R(g, '#5a3a22', 5, 3, 1, 2); R(g, '#5a3a22', 10, 3, 1, 2); R(g, '#f0c050', 7, 8, 2, 2); },
  };
  for (const [id, f] of Object.entries(fn)) ICONS[id] = outlined(mk(16, 16, f));
  ICONS.cap = SPR.cap; ICONS.dew = SPR.dew; ICONS.heather = SPR.heather; ICONS.glowcap = SPR.glow; ICONS.sprinkler = SPR.sprinkler;
  // Deep gear without hand-drawn icons: drawn from its slot and colors
  for (const [id, gd] of Object.entries(GEAR)) if (!ICONS[id]) ICONS[id] = outlined(mk(16, 16, g => gearIcon(g, gd)));
  const MATS = { sporecap: ['spore', '#c86ad8'], tidepearl: ['pearl', '#d8e8f0'], emberite: ['ore', '#ff7a2a'], gravebone: ['bone', '#e8dcc0'], prism: ['gem', '#c8f0ff'], frostcore: ['orb', '#8ad8ff'], voidsilk: ['silk', '#6a4aa8'], starmetal: ['ore', '#ffe58a'], mooncore: ['orb', '#c8a8ff'] };
  for (const [id, [k, c]] of Object.entries(MATS)) ICONS[id] = outlined(mk(16, 16, g => matIcon(g, k, c)));
  const SHARDS = ['#5fbf4a', '#c86ad8', '#3a7ad8', '#ff7a2a', '#e8dcc0', '#c8f0ff', '#8ad8ff', '#6a4aa8', '#ffe58a', '#ff4a8a'];
  SHARDS.forEach((c, k) => { ICONS['ms' + (k + 1)] = outlined(mk(16, 16, g => shardIcon(g, c, k === 9))); });
  for (const id of ['workbench', 'forge', 'anvil', 'altar', 'starforge']) ICONS[id] = SPR['st_' + id];
  ICONS.mystery = SPR.mystery;
  ICONS.nest = SPR.nest; ICONS.coop = mk(16, 16, g => g.drawImage(SPR.bld.coop, 0, 0, 48, 44, 0, 1, 16, 15));
  ICONS.plank = outlined(mk(16, 16, g => { for (const y of [3, 7, 11]) { R(g, '#c08a50', 2, y, 12, 3); R(g, '#e0a868', 2, y, 12, 1); R(g, '#8a5a34', 2, y + 2, 12, 1); R(g, '#8a5a34', 5 + (y % 3), y + 1, 1, 1); } }));
  ICONS.thatch = outlined(mk(16, 16, g => { for (let x = 3; x < 13; x++) line(g, x % 2 ? '#e8c870' : '#d8b060', x, 2, x + (x % 3) - 1, 14); R(g, '#8a5a34', 3, 8, 10, 2); }));
  ICONS.nails = outlined(mk(16, 16, g => { for (const [x, y] of [[3, 3], [8, 2], [11, 6]]) { R(g, '#9aa2b4', x, y, 3, 1); R(g, '#c8ccd6', x + 1, y + 1, 1, 8); R(g, '#6a7284', x + 1, y + 9, 1, 1); } }));
  ICONS.egg = outlined(mk(16, 16, g => { disc(g, 8, 9, 4, '#f8f0e0'); R(g, '#f8f0e0', 6, 4, 4, 2); R(g, '#ffffff', 6, 6, 2, 2); R(g, '#d8ccb8', 9, 11, 2, 1); }));
  ICONS.chickenico = outlined(mk(16, 16, g => { disc(g, 8, 10, 4, '#f8f4ec'); R(g, '#c8c0b0', 9, 9, 3, 2); R(g, '#f8f4ec', 4, 4, 4, 4); R(g, '#e0302a', 5, 3, 2, 1); R(g, '#e7b85a', 3, 6, 1, 1); R(g, '#1a1020', 5, 5); R(g, '#e7b85a', 7, 14, 1, 2); R(g, '#e7b85a', 9, 14, 1, 2); }));
  ICONS.gsalve = outlined(mk(16, 16, g => { R(g, '#c8ccd6', 4, 5, 8, 9); R(g, '#e0406a', 5, 8, 6, 5); R(g, '#ff9ab0', 5, 8, 6, 1); R(g, '#a8d0e0', 3, 3, 10, 2); R(g, '#ffffff', 5, 6, 1, 2); }));
  ICONS.elixir = outlined(mk(16, 16, g => { R(g, '#c8ccd6', 6, 2, 4, 3); R(g, '#c8ccd6', 4, 5, 8, 9); R(g, '#c8a8ff', 5, 7, 6, 6); R(g, '#ffffff', 6, 8, 1, 2); R(g, '#8c5a35', 6, 1, 4, 1); R(g, '#ffe58a', 9, 10); }));
  for (const [k, c] of Object.entries(CROPS)) {
    const L = c.leaf, F = c.fruit, FD = shade(F, -0.25), FL = shade(F, 0.35);
    ICONS['seed_' + k] = outlined(mk(16, 16, g => {
      R(g, '#e9dcc0', 3, 2, 10, 12); R(g, '#cdbd9c', 3, 2, 10, 2); R(g, '#cdbd9c', 12, 2, 1, 12);
      disc(g, 8, 9, 3, F); R(g, FL, 7, 8); R(g, L, 8, 5, 2, 1); R(g, L, 7, 4, 1, 2);
    }));
    ICONS[k] = outlined(mk(16, 16, g => {
      if (c.shape === 'root') {
        R(g, F, 5, 5, 6, 2); R(g, F, 6, 7, 5, 2); R(g, F, 7, 9, 3, 2); R(g, F, 7, 11, 2, 2); R(g, F, 8, 13);
        R(g, FL, 6, 5, 1, 4); R(g, FD, 8, 8, 2, 1); R(g, FD, 7, 11, 1, 1);
        R(g, L, 6, 1, 1, 4); R(g, L, 8, 1, 1, 4); R(g, L, 10, 2, 1, 3);
      } else if (c.shape === 'flower') {
        R(g, L, 7, 9, 2, 6); R(g, L, 4, 11, 3, 2); disc(g, 8, 6, 4, F); disc(g, 8, 6, 2, FD); R(g, '#ffe58a', 7, 5, 2, 2);
      } else if (c.shape === 'bush') {
        disc(g, 6, 9, 3, F); disc(g, 10, 9, 3, F); disc(g, 8, 12, 3, FD); R(g, FL, 5, 8); R(g, FL, 9, 8); R(g, L, 6, 3, 5, 2); R(g, L, 8, 5, 1, 2);
      } else {
        disc(g, 8, 10, 6, F); R(g, FD, 8, 5, 1, 11); R(g, FD, 5, 6, 1, 9); R(g, FD, 11, 6, 1, 9); R(g, FL, 4, 7, 2, 3);
        R(g, '#6a4a2a', 7, 2, 2, 3); R(g, L, 9, 3, 3, 1);
      }
    }));
  }
  for (const [id, c] of Object.entries(ICONS)) ICON_URL[id] = c.toDataURL();
}

// ---------- Moonfall Depths (dungeon) ----------
// Ten bands of ten floors, each with its own stone and monster colors
const DTILE = [
  { floor: '#5a5468', wall: '#241e2e', face: '#4a4258' },
  { floor: '#4a5a4a', wall: '#1a241a', face: '#3a4a3a' },
  { floor: '#4a5868', wall: '#18222e', face: '#3a4a5a' },
  { floor: '#684a4a', wall: '#2a1414', face: '#5a3a3a' },
  { floor: '#6a6458', wall: '#2a261e', face: '#5a5448' },
  { floor: '#5a6078', wall: '#1e2034', face: '#4a5070' },
  { floor: '#7a8898', wall: '#2a3444', face: '#6a7a90' },
  { floor: '#3a3444', wall: '#0e0a14', face: '#2a2434' },
  { floor: '#4a4060', wall: '#1a1028', face: '#3a3050' },
  { floor: '#5a3a5a', wall: '#1a0a1a', face: '#4a2a4a' },
];
const DPAL = [
  { slime: '#6ac24a', bone: '#e8e4d8', eye: '#2a1a2a', gob: '#7ac85a', cloth: '#8a5a34', bat: '#5a4a6a', wing: '#7a6a8a' },
  { slime: '#c86ad8', bone: '#d8e8c8', eye: '#8a3aa8', gob: '#6a9a4a', cloth: '#5a3a6a', bat: '#4a6a3a', wing: '#8a5aa8' },
  { slime: '#4aa0d8', bone: '#c8d4e8', eye: '#3a7ad8', gob: '#5aa86a', cloth: '#4a5a8a', bat: '#3a5a8a', wing: '#5a7aaa' },
  { slime: '#d84a4a', bone: '#e8d8a0', eye: '#ff6a2a', gob: '#c86a4a', cloth: '#6a2a2a', bat: '#8a2a2a', wing: '#b84a3a' },
  { slime: '#a8a88a', bone: '#f0ead0', eye: '#e0302a', gob: '#8a8a9a', cloth: '#3a3a4a', bat: '#5a5048', wing: '#8a7a6a' },
  { slime: '#c8f0ff', bone: '#d8c8f8', eye: '#ff6ad8', gob: '#8ad8c8', cloth: '#5a4a8a', bat: '#6a7ab8', wing: '#c8a8ff' },
  { slime: '#8ad8ff', bone: '#e8f8ff', eye: '#3a7ad8', gob: '#a8c8d8', cloth: '#3a5a7a', bat: '#5a8ab8', wing: '#a8d8f0' },
  { slime: '#6a4aa8', bone: '#3a3440', eye: '#b04ad8', gob: '#5a3a7a', cloth: '#1a1a22', bat: '#2a1a3a', wing: '#4a2a6a' },
  { slime: '#ffd04a', bone: '#fff0c0', eye: '#ffffff', gob: '#c8a84a', cloth: '#3a2a5a', bat: '#5a4a7a', wing: '#ffe58a' },
  { slime: '#ff4a8a', bone: '#2a1a2a', eye: '#ff2a2a', gob: '#8a2a5a', cloth: '#1a0a1a', bat: '#1a1a2a', wing: '#c8306a' },
];
const TIER_NAMES = ['', 'Spore ', 'Drowned ', 'Ember ', 'Grave ', 'Crystal ', 'Frost ', 'Shadow ', 'Star ', 'Moonfall '];
const dtileCache = {};
function dungeonTiles(t) {
  if (dtileCache[t]) return dtileCache[t];
  const c = DTILE[t], out = {};
  out.floor = [0, 1, 2].map(v => mk(16, 16, g => {
    speckle(g, c.floor, 90 + v + t * 3, 0.15, 0.1, 0.08, 0.04);
    R(g, shade(c.floor, -0.2), 0, 15, 16, 1); R(g, shade(c.floor, -0.2), 15, 0, 1, 16);
    if (v === 1) { line(g, shade(c.floor, -0.3), 3, 4, 7, 7); line(g, shade(c.floor, -0.3), 7, 7, 6, 11); }
    if (v === 2) { R(g, shade(c.floor, 0.15), 9, 4, 3, 2); R(g, '#e8e4d8', 4, 11, 2, 1); }
  }));
  out.top = mk(16, 16, g => { speckle(g, c.wall, 95 + t, 0.2, 0.15, 0.06, 0.03); });
  out.face = mk(16, 16, g => {
    R(g, c.face, 0, 0, 16, 16);
    const m = shade(c.face, -0.35), l = shade(c.face, 0.18);
    for (let row = 0; row < 4; row++) { const y = row * 4, off = row % 2 ? 4 : 0; R(g, m, 0, y + 3, 16, 1); R(g, l, 0, y, 16, 1); for (let x = off; x < 16; x += 8) R(g, m, x, y, 1, 3); }
    R(g, c.wall, 0, 0, 16, 2); R(g, 'rgba(0,0,0,.35)', 0, 13, 16, 3);
  });
  return (dtileCache[t] = out);
}
function buildDungeonStatic() {
  SPR.stairs = mk(16, 16, g => {
    R(g, '#1a1424', 1, 1, 14, 14); R(g, '#6a4aa8', 0, 0, 16, 1); R(g, '#6a4aa8', 0, 15, 16, 1); R(g, '#6a4aa8', 0, 0, 1, 16); R(g, '#6a4aa8', 15, 0, 1, 16);
    for (let k = 0; k < 4; k++) { R(g, shade('#5a5468', -k * 0.18), 2 + k, 3 + k * 3, 12 - k * 2, 2); }
    R(g, '#b48cff', 2, 1, 12, 1);
  });
  SPR.ladder = outlined(mk(16, 32, g => {
    R(g, '#8c5a35', 3, 0, 2, 32); R(g, '#8c5a35', 11, 0, 2, 32); R(g, '#a8743e', 3, 0, 1, 32);
    for (let y = 2; y < 32; y += 5) R(g, '#b07a45', 3, y, 10, 2);
    R(g, 'rgba(255,240,180,.5)', 4, 0, 8, 3);
  }));
  SPR.lootF = chestFrames({ body: '#7a4a22', bodyL: '#9a6a3a', lid: '#9a6a3a', lidL: '#c08a50', band: '#e7b85a', inner: '#3a2414', glow: '#ffe58a' });
  SPR.testF = chestFrames({ body: '#5a3a8a', bodyL: '#7a5ab0', lid: '#6a4aa8', lidL: '#9a7ad0', band: '#e7b85a', inner: '#2a1a3a', glow: '#6fe3c8' });
  SPR.loot = SPR.lootF[0]; SPR.lootOpen = SPR.lootF[2]; SPR.testchest = SPR.testF[0];
  SPR.torch = outlined(mk(16, 24, g => {
    R(g, '#4a3a2a', 7, 10, 2, 13); R(g, '#3a2a2a', 5, 21, 6, 3); R(g, '#6a5040', 5, 8, 6, 3);
    disc(g, 8, 5, 3, '#ff8a2a'); disc(g, 8, 6, 2, '#ffd04a'); R(g, '#fff8c0', 8, 6);
  }), '#1a1010');
  const rockB = (g, c) => { disc(g, 8, 10, 5, shade(c, -0.25)); disc(g, 7, 9, 5, c); disc(g, 6, 8, 2, shade(c, 0.2)); };
  SPR.gemrock = outlined(mk(16, 16, g => { rockB(g, '#6a6478'); R(g, '#e0302a', 5, 6, 2, 3); R(g, '#ff9a8a', 5, 6); R(g, '#3a7ad8', 9, 9, 2, 3); R(g, '#bfe0ff', 9, 9); R(g, '#e0302a', 10, 5, 1, 2); }));
  // Rooms: doors, bars, locks, cracked walls, the boon pedestal, pickups
  SPR.bars = mk(16, 16, g => { for (let x = 2; x < 16; x += 4) { R(g, '#3a3848', x, 0, 2, 16); R(g, '#8a8a9a', x, 0, 1, 16); } R(g, '#5a5868', 0, 3, 16, 2); R(g, '#5a5868', 0, 11, 16, 2); R(g, '#a8a8b8', 0, 3, 16, 1); R(g, '#a8a8b8', 0, 11, 16, 1); });
  SPR.lockdoor = mk(16, 16, g => {
    R(g, '#6b4429', 0, 0, 16, 16); for (let x = 0; x < 16; x += 4) R(g, '#5a3a22', x, 0, 1, 16); R(g, '#8a5a34', 0, 0, 16, 1);
    R(g, '#9aa2b4', 0, 3, 16, 2); R(g, '#9aa2b4', 0, 11, 16, 2);
    R(g, '#e7b85a', 5, 6, 6, 5); R(g, '#c8963a', 5, 10, 6, 1); R(g, '#e7b85a', 6, 4, 1, 2); R(g, '#e7b85a', 9, 4, 1, 2); R(g, '#e7b85a', 6, 4, 4, 1); R(g, '#3a2414', 7, 7, 2, 2); R(g, '#3a2414', 8, 9);
  });
  SPR.crack = mk(16, 16, g => {
    const c = 'rgba(10,6,14,.85)';
    line(g, c, 8, 1, 6, 5); line(g, c, 6, 5, 9, 8); line(g, c, 9, 8, 7, 12); line(g, c, 7, 12, 9, 15); line(g, c, 6, 5, 3, 7); line(g, c, 9, 8, 13, 9);
    R(g, 'rgba(255,255,255,.18)', 9, 2); R(g, 'rgba(255,255,255,.18)', 10, 8);
  });
  SPR.pedestal = outlined(mk(16, 16, g => {
    R(g, '#8a8298', 3, 4, 10, 3); R(g, '#b0a8c0', 3, 4, 10, 1); R(g, '#6a6478', 5, 7, 6, 6); R(g, '#8a8298', 5, 7, 1, 6); R(g, '#8a8298', 2, 13, 12, 3); R(g, '#b0a8c0', 2, 13, 12, 1);
    R(g, '#9a6aff', 7, 9, 2, 2);
  }));
  SPR.bombF = [0, 1].map(f => outlined(mk(16, 16, g => {
    disc(g, 8, 10, 5, f ? '#c0303a' : '#2a2834'); disc(g, 7, 9, 3, f ? '#ff6a6a' : '#4a4858'); R(g, '#ffffff', 5, 7, 2, 1);
    R(g, '#6a6478', 7, 3, 3, 3); line(g, '#c8a060', 9, 3, 11, 1); R(g, '#ffd04a', 11, 0, 2, 2); R(g, '#ffffff', 12, 0);
  })));
  SPR.coin = [0, 1, 2, 1].map(f => outlined(mk(16, 16, g => {
    const w = [4, 3, 1][f];
    for (let y = 5; y < 13; y++) { const hw = Math.round(Math.sqrt(16 - (y - 9) ** 2) * w / 4); R(g, '#e7b85a', 8 - hw, y, hw * 2 || 1, 1); }
    if (f < 2) { R(g, '#fff0a0', 8 - w + 1, 6, 1, 3); R(g, '#a87a2a', 7, 8, 2, 2); }
  })));
  SPR.heartPick = outlined(mk(16, 16, g => {
    R(g, '#e0406a', 3, 5, 4, 3); R(g, '#e0406a', 9, 5, 4, 3); R(g, '#e0406a', 3, 7, 10, 2); R(g, '#e0406a', 4, 9, 8, 2); R(g, '#e0406a', 6, 11, 4, 1); R(g, '#e0406a', 7, 12, 2, 1); R(g, '#ffb0c0', 4, 6, 2, 1);
  }));
  // Crafting stations (also their icons)
  SPR.st_workbench = outlined(mk(16, 16, g => { R(g, '#a8743e', 1, 4, 14, 3); R(g, '#c08a50', 1, 4, 14, 1); R(g, '#6b4429', 2, 7, 2, 8); R(g, '#6b4429', 12, 7, 2, 8); R(g, '#8a5a34', 2, 11, 12, 1); R(g, '#9aa2b4', 4, 2, 4, 2); R(g, '#8a5a34', 9, 1, 1, 3); R(g, '#c8ccd6', 9, 1, 3, 1); }));
  SPR.st_forge = outlined(mk(16, 16, g => { R(g, '#6a6478', 1, 5, 14, 10); R(g, '#8a8298', 1, 5, 14, 2); R(g, '#3a3448', 4, 8, 8, 5); R(g, '#ff8a2a', 5, 9, 6, 4); R(g, '#ffd04a', 6, 10, 4, 2); R(g, '#4a4458', 6, 0, 4, 5); R(g, '#6a6478', 6, 0, 1, 5); }));
  SPR.st_anvil = outlined(mk(16, 16, g => { R(g, '#4a4a5a', 1, 5, 14, 3); R(g, '#7a7a8a', 1, 5, 14, 1); R(g, '#4a4a5a', 0, 6, 2, 2); R(g, '#3a3a4a', 5, 8, 6, 4); R(g, '#4a4a5a', 3, 12, 10, 3); R(g, '#6fe3c8', 6, 6, 1, 1); R(g, '#6fe3c8', 9, 6, 1, 1); R(g, '#6fe3c8', 7, 13, 2, 1); }));
  SPR.st_altar = outlined(mk(16, 16, g => { R(g, '#5a4a7a', 2, 8, 12, 7); R(g, '#7a6a9a', 2, 8, 12, 2); R(g, '#3a2a5a', 4, 11, 8, 1); disc(g, 8, 4, 3, '#b48cff'); R(g, '#ffffff', 7, 3); R(g, '#e7b85a', 1, 7, 2, 2); R(g, '#e7b85a', 13, 7, 2, 2); }));
  SPR.st_starforge = outlined(mk(16, 16, g => { R(g, '#2a2040', 1, 6, 14, 9); R(g, '#5a4a7a', 1, 6, 14, 2); R(g, '#1a1020', 4, 9, 8, 5); R(g, '#c8a8ff', 5, 10, 6, 3); R(g, '#ffffff', 7, 11, 2, 1); R(g, '#ffe58a', 7, 0, 2, 6); R(g, '#ffe58a', 5, 2, 6, 2); R(g, '#ffffff', 7, 2, 2, 2); }));
  // Traps and dangerous ground
  SPR.spikes = [0, 1, 2].map(f => mk(16, 16, g => { // 0 down, 1 warning, 2 up
    R(g, 'rgba(0,0,0,.35)', 1, 1, 14, 14); R(g, '#3a3448', 2, 2, 12, 12);
    for (const [x, y] of [[4, 4], [10, 4], [4, 10], [10, 10], [7, 7]]) {
      if (f === 0) R(g, '#1a1424', x, y, 2, 2);
      else if (f === 1) { R(g, '#8a8a9a', x, y, 2, 2); }
      else { R(g, '#c8ccd6', x, y - 3, 2, 5); R(g, '#ffffff', x, y - 4, 1, 2); R(g, '#6a6478', x + 1, y - 1, 1, 3); }
    }
  }));
  SPR.bog = [0, 1].map(f => mk(16, 16, g => { R(g, '#3a5a2a', 0, 0, 16, 16); R(g, '#4a7a2a', 1, 1, 14, 14); R(g, '#6a9a3a', 3 + f * 3, 4, 3, 2); R(g, '#8ac84a', 9 - f * 2, 10, 2, 2); R(g, '#2a4a1a', 6, 12, 4, 1); }));
  SPR.lava = [0, 1, 2].map(f => mk(16, 16, g => { R(g, '#c0302a', 0, 0, 16, 16); R(g, '#ff6a2a', 1, 1, 14, 14); for (let k = 0; k < 4; k++) R(g, '#ffd04a', (k * 5 + f * 3) % 13 + 1, (k * 7 + f * 2) % 12 + 2, 3, 2); R(g, '#fff0a0', (f * 5 + 4) % 12 + 2, 7, 1, 1); }));
  SPR.pit = mk(16, 16, g => { R(g, '#05030a', 0, 0, 16, 16); R(g, '#1a1424', 0, 0, 16, 3); R(g, '#2a2434', 0, 0, 16, 1); R(g, '#0d0a14', 0, 3, 16, 2); });
  SPR.dart = ['d', 'u', 'l', 'r'].map(d => mk(16, 16, g => { R(g, '#5a5468', 4, 4, 8, 8); R(g, '#3a3448', 5, 5, 6, 6); R(g, '#1a1020', 7, 7, 2, 2); R(g, '#c0303a', 7, 4, 2, 1); }));
  // Mimics: a treasure chest with teeth
  const mimicF = f => outlined(mk(16, 16, g => {
    R(g, '#7a4a22', 1, 7, 14, 8); R(g, '#9a6a3a', 1, 8, 14, 1); R(g, '#e7b85a', 1, 11, 14, 1);
    R(g, '#3a0a14', 2, 4 - f * 2, 12, 4 + f * 2); R(g, '#c0303a', 5, 6, 6, 2);
    for (let x = 2; x < 14; x += 2) { R(g, '#f0ead8', x, 4 - f * 2, 1, 2); R(g, '#f0ead8', x + 1, 6, 1, 2); }
    R(g, '#9a6a3a', 0, 1 - f * 2, 16, 4); R(g, '#c08a50', 0, 1 - f * 2, 16, 1); R(g, '#ffe040', 4, 2 - f * 2, 2, 1); R(g, '#ffe040', 10, 2 - f * 2, 2, 1);
  }));
  SPR.mimicL = [mimicF(0), mimicF(1)];
  SPR.mystery = outlined(mk(16, 16, g => { disc(g, 8, 8, 5, '#6a4aa8'); disc(g, 7, 7, 3, '#9a7ad0'); R(g, '#ffffff', 7, 5, 3, 1); R(g, '#ffffff', 9, 6, 1, 2); R(g, '#ffffff', 8, 8, 1, 1); R(g, '#ffffff', 8, 10, 1, 1); }));
  for (const [id, b] of Object.entries(BOONS)) { ICONS['boon_' + id] = outlined(mk(16, 16, b.icon)); ICON_URL['boon_' + id] = ICONS['boon_' + id].toDataURL(); }
  SPR.darkore = outlined(mk(16, 16, g => { rockB(g, '#3a3848'); R(g, '#9a6aff', 4, 7, 3, 1); R(g, '#9a6aff', 6, 8, 1, 2); R(g, '#c8a8ff', 9, 10, 2, 1); R(g, '#9a6aff', 10, 6, 1, 3); }));
}
// Chests: [closed, half open, open] for the lid animation
function chestFrames(c) {
  return [0, 1, 2].map(f => outlined(mk(16, 16, g => {
    R(g, c.body, 1, 6, 14, 9); R(g, c.bodyL, 1, 7, 14, 1); R(g, c.band, 1, 10, 14, 1); R(g, c.band, 7, 7, 2, 8);
    if (f === 0) { R(g, c.lid, 0, 3, 16, 4); R(g, c.lidL, 0, 3, 16, 1); R(g, c.band, 7, 3, 2, 4); R(g, c.glow, 7, 6, 2, 1); }
    else if (f === 1) { R(g, c.inner, 1, 5, 14, 2); R(g, c.glow, 3, 6, 10, 1); R(g, c.lid, 0, 2, 16, 3); R(g, c.lidL, 0, 2, 16, 1); R(g, c.band, 7, 2, 2, 3); }
    else { R(g, c.inner, 1, 3, 14, 4); R(g, c.glow, 3, 5, 3, 1); R(g, c.glow, 9, 4, 2, 1); R(g, c.lid, 1, 0, 14, 3); R(g, c.lidL, 1, 2, 14, 1); R(g, c.band, 7, 0, 2, 3); }
  })));
}
function caveSprite() {
  return outlined(mk(48, 40, g => {
    R(g, '#7d7064', 2, 4, 44, 36); R(g, '#968878', 2, 4, 44, 2);
    for (let y = 10; y < 40; y += 6) R(g, '#655a50', 2, y, 44, 1);
    for (let y = 8; y < 40; y++) { const t = (y - 8) / 32, hw = Math.round(Math.min(15, 6 + Math.sqrt(t) * 12)); R(g, '#0c0a12', 24 - hw, y, hw * 2, 1); }
    R(g, '#8c5a35', 7, 8, 4, 32); R(g, '#8c5a35', 37, 8, 4, 32); R(g, '#a8743e', 5, 6, 38, 4); R(g, '#6b4429', 5, 9, 38, 1);
    R(g, '#9a6aff', 22, 0, 4, 6); R(g, '#c8a8ff', 22, 0, 2, 5); R(g, '#62d8ff', 26, 2, 2, 4);
    R(g, '#ffd04a', 12, 14, 2, 3); R(g, '#ffd04a', 34, 14, 2, 3);
  }));
}
function stallSprite() {
  return outlined(mk(48, 52, g => {
    R(g, '#5a3a22', 3, 10, 3, 42); R(g, '#5a3a22', 42, 10, 3, 42);
    for (let x = 0; x < 48; x++) R(g, ((x >> 2) % 2) ? '#c0404a' : '#5fbf4a', x, 6, 1, 8);
    for (let x = 0; x < 48; x += 4) R(g, '#c0404a', x, 14, 2, 1);
    if (CHAR.grimble) g.drawImage(CHAR.grimble[0][0], 16, 14, 16, 28);
    R(g, '#8a5a30', 0, 36, 48, 16); R(g, '#a8743e', 0, 36, 48, 3); R(g, '#6a4222', 0, 44, 48, 1);
    R(g, '#e7b85a', 8, 32, 4, 4); R(g, '#e0302a', 36, 33, 3, 3); R(g, '#3a7ad8', 30, 33, 3, 3); R(g, '#c8ccd6', 14, 33, 6, 3);
  }));
}
// Dungeon monsters: drawn per depth tier, so they look a little different every 5 floors.
const enemyCache = {};
function enemySet(kind, t, pal, tag) { // pal/tag: a custom palette (used by the unique guardians)
  const key = kind + t + (tag || '');
  if (enemyCache[key]) return enemyCache[key];
  const p = pal || DPAL[t];
  let frames;
  if (kind === 'dslime') frames = slimeFrames(p.slime);
  else if (kind === 'bat') frames = [0, 1].map(f => outlined(mk(16, 12, g => {
    disc(g, 8, 6, 3, p.bat); R(g, p.bat, 6, 2, 1, 2); R(g, p.bat, 9, 2, 1, 2); R(g, '#ff4040', 7, 5); R(g, '#ff4040', 9, 5);
    if (t >= 2) { R(g, '#ffffff', 7, 8); R(g, '#ffffff', 9, 8); }
    if (t >= 6) { R(g, p.wing, 7, 0, 2, 2); }
    if (f === 0) { R(g, p.wing, 1, 2, 5, 3); R(g, p.wing, 10, 2, 5, 3); R(g, p.wing, 0, 1, 2, 2); R(g, p.wing, 14, 1, 2, 2); }
    else { R(g, p.wing, 1, 6, 5, 3); R(g, p.wing, 10, 6, 5, 3); R(g, p.wing, 0, 8, 2, 2); R(g, p.wing, 14, 8, 2, 2); }
  })));
  else if (kind === 'skeleton') frames = [0, 1].map(f => outlined(mk(16, 24, g => {
    const b = p.bone, d = shade(b, -0.3);
    R(g, b, 5, 2, 6, 6); R(g, d, 5, 7, 6, 1); R(g, p.eye, 6, 4, 1, 2); R(g, p.eye, 9, 4, 1, 2); R(g, b, 6, 8, 4, 1); R(g, d, 7, 8);
    R(g, b, 7, 9, 2, 7); R(g, b, 5, 10, 6, 1); R(g, b, 5, 12, 6, 1); R(g, b, 6, 14, 4, 1);
    R(g, b, 4, 10 + f, 1, 5); R(g, b, 11, 10 - f + 1, 1, 5); R(g, b, 6, 16, 4, 1);
    if (f === 0) { R(g, b, 6, 17, 1, 6); R(g, b, 9, 17, 1, 6); } else { R(g, b, 5, 17, 1, 6); R(g, b, 10, 17, 1, 5); }
    R(g, b, 5, 23, 2, 1); R(g, b, 9, 23, 2, 1);
    if (t >= 2) { R(g, '#8a6a4a', 4, 1, 8, 3); R(g, '#a8845a', 5, 1, 3, 1); }
    if (t >= 3) { R(g, '#6a2a2a', 4, 10, 1, 7); R(g, '#6a2a2a', 11, 10, 1, 7); }
  })));
  else frames = [0, 1].map(f => outlined(mk(16, 20, g => { // goblin
    const s = p.gob, sd = shade(s, -0.25);
    R(g, s, 4, 3, 8, 6); R(g, s, 1, 4, 3, 2); R(g, s, 12, 4, 3, 2); R(g, sd, 4, 8, 8, 1);
    R(g, '#ffe040', 5, 5, 2, 1); R(g, '#ffe040', 9, 5, 2, 1); R(g, '#1a1020', 6, 5); R(g, '#1a1020', 9, 5); R(g, '#3a1a1a', 6, 7, 4, 1); R(g, '#ffffff', 7, 7);
    R(g, p.cloth, 4, 9, 8, 6); R(g, '#3a2a1a', 4, 13, 8, 1);
    R(g, s, 3, 9 + f, 1, 4); R(g, s, 12, 9, 1, 4); R(g, '#c8ccd6', 13, 7, 1, 5); R(g, '#6b4429', 13, 12, 1, 1);
    if (f === 0) { R(g, sd, 5, 15, 2, 4); R(g, sd, 9, 15, 2, 4); } else { R(g, sd, 4, 15, 2, 4); R(g, sd, 10, 15, 2, 3); }
    if (t >= 2) { R(g, '#8a8a9a', 3, 9, 3, 2); R(g, '#8a8a9a', 10, 9, 3, 2); }
    if (t >= 3) { R(g, '#6a6a7a', 4, 2, 8, 2); R(g, '#9a9aaa', 5, 2, 3, 1); }
  })));
  const L = frames, Rt = frames.map(mirrorC);
  return (enemyCache[key] = { L, R: Rt, LW: L.map(whiteC), RW: Rt.map(whiteC) });
}
