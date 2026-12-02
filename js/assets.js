'use strict';
// ---------- Custom sprites ----------
// Loads the PNGs listed in assets/sprites.js (SPRITE_FILES) and swaps them in for the
// built-in art. Anything not listed keeps its built-in look. See assets/README.md.
const OVR = {};
const spriteURL = (c, fallback = '') => { try { return c.src || c.toDataURL(); } catch (e) { return fallback; } };

// Cut a sheet into frames of w x h, reading `n` frames across from row `row`.
function cutSheet(img, w, h, n, row = 0) {
  return Array.from({ length: n }, (_, i) => mk(w, h, g => g.drawImage(img, i * w, row * h, w, h, 0, 0, w, h)));
}
// A strip of tile variants, 16px tall: every 16px across is one variant, up to 8
const MAX_VARIANTS = 8;
function tileVariants(img) { return cutSheet(img, 16, 16, Math.max(1, Math.min(MAX_VARIANTS, Math.floor(img.width / 16)))); }
// Animation frames (water, falls): a strip, repeated to fill `n` frames
function tileFrames(img, n) {
  const cut = cutSheet(img, 16, 16, Math.max(1, Math.floor(img.width / 16)));
  return Array.from({ length: n }, (_, i) => cut[i % cut.length]);
}

function loadSpriteFiles() {
  const files = typeof SPRITE_FILES === 'object' && SPRITE_FILES ? SPRITE_FILES : {};
  const failed = [];
  const jobs = Object.entries(files).map(([key, file]) => new Promise(done => {
    const img = new Image();
    img.onload = () => { OVR[key] = img; done(); };
    img.onerror = () => { failed.push(file); console.warn(`Fernhollow: could not load assets/${file} for "${key}"`); done(); };
    img.src = 'assets/' + file;
  }));
  return Promise.all(jobs).then(() => {
    applySpriteFiles();
    if (failed.length) setTimeout(() => UI.toast(`Couldn't load ${failed.length} sprite file${failed.length > 1 ? 's' : ''}: ${failed.slice(0, 3).join(', ')}`), 800);
  });
}

function applySpriteFiles() {
  for (const [key, img] of Object.entries(OVR)) {
    const dot = key.indexOf('.'), kind = key.slice(0, dot), name = key.slice(dot + 1);
    switch (kind) {
      case 'item': ICONS[name] = img; ICON_URL[name] = img.src; break;
      case 'obj':
        if (name.includes('.') || /\D[2-8]$/.test(name) && OBJ_VARIANT_NAMES.includes(name.slice(0, -1))) break; // (seasonal files and variants are gathered below)
        if (name === 'fence') SPR.fence = Array(16).fill(img); else SPR[name] = img;
        break;
      case 'tile':
        if (name === 'water' || name === 'waterDeep' || name === 'falls') SPR[name] = tileFrames(img, 3);
        else if (name === 'path' || name === 'rocky' || name === 'sand') SPR[name] = tileVariants(img);
        else if (!['grass', 'forest', 'plateau', 'cliffTop', 'cliffBottom', 'cliffSide'].includes(name) && !name.includes('.') && !/Edges$/.test(name)) SPR[name] = img; // seasonal ones (and tile.grass.spring etc.) are applied in buildSeason
        break;
      case 'building': SPR.bld[name] = img; break;
      case 'critter': break; // cut when first drawn (critterFrames)
      case 'char': CHAR[name] = [0, 1, 2, 3].map(r => cutSheet(img, 16, 28, 4, r)); PORTRAIT_URL[name] = spriteURL(mk(16, 19, g => g.drawImage(CHAR[name][0][0], 0, 0)), PORTRAIT_URL[name]); break;
      case 'crop': SPR.crop[name] = cutSheet(img, 16, 20, 5); break;
      case 'enemy': {
        const fr = cutSheet(img, Math.floor(img.width / 2), img.height, 2);
        if (['dslime', 'bat', 'skeleton', 'goblin'].includes(name)) {
          for (let t = 0; t < 5; t++) enemyCache[name + t] = { L: fr, R: fr.map(mirrorC), LW: fr.map(whiteC), RW: fr.map(mirrorC).map(whiteC) };
        } else {
          SPR[name] = fr; SPR[name + 'W'] = fr.map(whiteC);
          if (name === 'wolf') { SPR.wolfR = fr.map(mirrorC); SPR.wolfRW = SPR.wolfR.map(whiteC); }
        }
        break;
      }
    }
  }
  // Variants of world objects: obj.rock is the first, obj.rock2 ... obj.rock8 more of them
  SPR.vars = {};
  for (const name of OBJ_VARIANT_NAMES) {
    const more = [2, 3, 4, 5, 6, 7, 8].map(n => OVR[`obj.${name}${n}`]).filter(Boolean);
    if (more.length) SPR.vars[name] = [SPR[name], ...more];
  }
  for (const k in seasonCache) delete seasonCache[k];
  for (const k in critterCache) delete critterCache[k];
  for (const k in petIcons) delete petIcons[k];
  SEAS = buildSeason(S ? S.season : 0);
}

// World objects that can have variants (obj.<name>2 ... obj.<name>8), mixed across the map
const OBJ_VARIANT_NAMES = ['rock', 'boulder', 'stump', 'twig', 'crystal', 'ore', 'cap', 'dew', 'glow', 'heather'];

// Called at the end of buildSeason: seasonal tiles and trees (the same file is used in every season).
function applySeasonOverrides(out, si = 0) {
  const season = SEASONS[si].toLowerCase(), sheet = key => OVR[`${key}.${season}`] || OVR[key];
  // Grass, forest floor and plateau: a season's own strip (tile.grass.spring) if there is one, else the all-season one
  for (const k of ['grass', 'forest', 'plateau']) if (sheet(`tile.${k}`)) {
    out[k] = tileVariants(sheet(`tile.${k}`));
    if (OVR[`tile.${k}.${season}`]) out[k].wkey = `tile.${k}.${season}`; // so TILE_WEIGHTS['tile.grass.spring'] applies to it
  }
  if (OVR['tile.cliffTop']) out.cliff[0] = OVR['tile.cliffTop'];
  if (OVR['tile.cliffBottom']) out.cliff[1] = OVR['tile.cliffBottom'];
  if (OVR['tile.cliffSide']) out.cliffSide = OVR['tile.cliffSide'];
  // Soft-edge sheets (16 pieces, 128x32): a season's own sheet if there is one, else the all-season one
  const cut = img => [0, 1].flatMap(r => cutSheet(img, 16, 16, 8, r));
  for (const L of EDGE_LAYERS) {
    const E = out.edges[L.id], dry = sheet(`tile.${L.id}Edges`), wet = L.wetTex && sheet(`tile.${L.id}WetEdges`);
    // Solid stretches use your plain tiles (and all their variants) if you've drawn them; with an
    // edge sheet but no plain tiles, they use the sheet's own piece 15 so the texture matches
    if (dry) { E.pieces = cut(dry); E.sheetMiddle = !OVR[`tile.${L.plain}`]; }
    if (wet) { E.wetPieces = cut(wet); E.sheetWetMiddle = !OVR[`tile.${L.wetPlain}`]; }
    else if (dry && L.wetTex) E.sheetWetMiddle = E.sheetMiddle;
    else if (dry && L.wetTex) E.wetPieces = E.pieces.map(c => mk(16, 16, g => { g.filter = 'brightness(0.68) saturate(0.9)'; g.drawImage(c, 0, 0); })); // watered: your dry sheet, darker
  }
  // Trees: up to 3 shapes of each (tree.oak, tree.oak2, tree.oak3; tree.pine ...), each optionally per
  // season (tree.oak.winter). Any shapes you draw replace the built-in set; the map mixes them.
  const seasonal = key => OVR[`${key}.${season}`] || OVR[key];
  for (const [kind, list] of [['oak', 'oaks'], ['pine', 'pines']]) {
    const own = ['', '2', '3'].map(n => seasonal(`tree.${kind}${n}`)).filter(Boolean);
    if (own.length) { out[list] = own; out[kind] = own[0]; }
  }
  if (seasonal('obj.bush')) out.bush = seasonal('obj.bush');
  if (seasonal('obj.weed')) out.weed = seasonal('obj.weed');
  return out;
}

// Every soft-edge sheet as the game draws it, for making templates (tools/edge-templates.js)
function edgeTemplateSheets() {
  const out = {};
  for (let si = 0; si < 4; si++) {
    const E = buildSeason(si).edges, season = SEASONS[si].toLowerCase();
    for (const L of EDGE_LAYERS) for (const [suffix, pieces] of [['Edges', E[L.id].pieces], ['WetEdges', E[L.id].wetPieces]]) {
      if (!pieces) continue;
      out[`tile.${L.id}${suffix}.${season}`] = mk(128, 32, g => pieces.forEach((c, k) => g.drawImage(c, (k % 8) * 16, Math.floor(k / 8) * 16))).toDataURL();
    }
  }
  return out;
}
