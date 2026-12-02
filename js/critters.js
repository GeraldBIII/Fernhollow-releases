'use strict';
// ---------- Critters: animals around the valley ----------
// Wild ones come and go around you: birds that fly off when you get close, rabbits that bolt,
// ducks on the water and frogs at the water's edge.
// Tame ones are always there: four strays (two cats, two dogs) you can befriend and adopt, who
// then live on your farm; Marigold's hens at her ranch; and your own hens, who wander by your
// coop, roost in their nests at night and lay an egg each morning.
let critters = [], critterT = 0;

const CRITTERS = {
  cat: { name: 'cat', zones: [], max: 2, speed: 22, pet: true, sound: 'meow', colors: [['#e8a050', '#b86a2a', '#fff0d8'], ['#8a8a98', '#5a5a68', '#e8e8f0'], ['#3a3440', '#1a1424', '#5a5468'], ['#f0ead8', '#c8b89a', '#ffffff']] },
  dog: { name: 'dog', zones: [], max: 2, speed: 36, pet: true, sound: 'bark', follow: true, colors: [['#a8743e', '#6b4429', '#e8c890'], ['#3a3440', '#1a1424', '#c8ccd6'], ['#e7b85a', '#b8862a', '#fff0c0']] },
  chicken: { name: 'chicken', zones: [], max: 4, speed: 16, pet: true, sound: 'cluck', day: true, group: [1, 3], colors: [['#f8f4ec', '#c8c0b0', '#e0302a'], ['#c0703a', '#8a4a22', '#e0302a']] },
  bird: { name: 'bird', zones: ['wild', 'meadow', 'woods', 'farm', 'village', 'hills', 'glade', 'fields', 'town', 'festival'], max: 6, speed: 20, flee: 'fly', day: true, group: [1, 3], colors: [['#8a6a4a', '#5a4030', '#e8d0a8'], ['#3a7ad8', '#2a4a8a', '#e8f0ff'], ['#c0303a', '#8a2028', '#f0c8a0'], ['#3a3440', '#1a1424', '#e7b85a']] },
  rabbit: { name: 'rabbit', zones: ['wild', 'meadow', 'woods', 'glade', 'forest', 'festival'], max: 3, speed: 22, flee: 'run', colors: [['#a89a8a', '#7a6a5a', '#f0e8e0'], ['#f0ead8', '#c8b89a', '#ffd0d8']] },
  duck: { name: 'duck', zones: ['lake'], max: 3, speed: 12, water: true, day: true, sound: 'quack', group: [1, 3], colors: [['#a8743e', '#3f8f45', '#ffffff']] },
  frog: { name: 'frog', zones: ['lake', 'woods', 'forest'], max: 2, speed: 0, flee: 'hop', shore: true, colors: [['#5fbf4a', '#3f8f45', '#e8f0a0']] },
};

// ---------- Sprites (drawn facing left; mirrored for right) ----------
// Custom sheets (assets/): one row of poses per animal, each pose in a cell of w x h, facing left.
// critter.cat is every cat's coat; critter.cat1, critter.cat2 ... give one coat its own look.
const CRITTER_SHEET = {
  cat: { w: 16, h: 12, cells: ['walk', 'walk', 'sit', 'sleep'] },
  dog: { w: 16, h: 14, cells: ['walk', 'walk', 'sit', 'sleep'] },
  chicken: { w: 12, h: 12, cells: ['walk', 'walk', 'peck'] },
  bird: { w: 12, h: 10, cells: ['stand', 'peck', 'fly', 'fly'] },
  rabbit: { w: 12, h: 12, cells: ['sit', 'hop'] },
  duck: { w: 14, h: 10, cells: ['swim', 'swim'] },
  frog: { w: 10, h: 8, cells: ['sit', 'hop'] },
};
const critterCache = {};
const critterOwn = (kind, ci) => OVR[`critter.${kind}${ci + 1}`] || OVR[`critter.${kind}`];
function critterFrames(kind, ci) {
  const key = kind + ci;
  if (critterCache[key]) return critterCache[key];
  const own = critterOwn(kind, ci);
  if (own) return (critterCache[key] = critterFromSheet(kind, own));
  const [a, d, l] = CRITTERS[kind].colors[ci], E = '#1a1020';
  const F = {}; // name -> canvas
  const make = (w, h, fn) => outlined(mk(w, h, fn));
  if (kind === 'cat') {
    const walk = f => make(16, 12, g => {
      R(g, a, 5, 4, 8, 4); R(g, l, 6, 7, 6, 1); R(g, d, 7, 4, 1, 2); R(g, d, 9, 4, 1, 2); R(g, d, 11, 4, 1, 2);
      R(g, a, 1, 2, 5, 4); R(g, a, 1, 0, 1, 2); R(g, a, 4, 0, 1, 2); R(g, E, 2, 3); R(g, '#e0809a', 1, 4); R(g, l, 2, 5, 3, 1);
      R(g, a, 13, 2, 1, 3); R(g, a, 14, 0, 1, 3);
      const k = f ? 1 : 0; R(g, d, 5 + k, 8, 1, 3); R(g, a, 7 - k, 8, 1, 3); R(g, d, 10 + k, 8, 1, 3); R(g, a, 12 - k, 8, 1, 3);
    });
    F.walk = [walk(0), walk(1)];
    F.sit = make(16, 12, g => { disc(g, 9, 8, 3, a); R(g, l, 8, 8, 3, 3); R(g, a, 5, 2, 5, 4); R(g, a, 5, 0, 1, 2); R(g, a, 9, 0, 1, 2); R(g, E, 6, 3); R(g, '#e0809a', 5, 4); R(g, a, 12, 10, 3, 1); R(g, a, 14, 8, 1, 2); });
    F.sleep = make(16, 12, g => { disc(g, 8, 8, 4, a); R(g, d, 6, 6, 1, 2); R(g, d, 9, 6, 1, 2); R(g, a, 3, 6, 4, 3); R(g, a, 3, 5, 1, 1); R(g, E, 4, 7, 2, 1); R(g, a, 4, 11, 8, 1); });
  } else if (kind === 'dog') {
    const walk = f => make(16, 14, g => {
      R(g, a, 5, 5, 9, 4); R(g, l, 6, 8, 7, 1);
      R(g, a, 1, 2, 6, 5); R(g, l, 0, 5, 3, 2); R(g, E, 0, 5); R(g, E, 3, 3); R(g, d, 4, 2, 2, 4);
      R(g, d, 14, f ? 3 : 4, 1, 2); R(g, d, 15, f ? 2 : 4, 1, 2);
      const k = f ? 1 : 0; R(g, d, 5 + k, 9, 2, 4); R(g, a, 8 - k, 9, 1, 4); R(g, d, 11 + k, 9, 2, 4); R(g, a, 13 - k, 9, 1, 4);
      R(g, '#c0303a', 5, 7, 2, 1);
    });
    F.walk = [walk(0), walk(1)];
    F.sit = make(16, 14, g => { disc(g, 9, 9, 4, a); R(g, l, 7, 9, 3, 4); R(g, a, 4, 2, 6, 5); R(g, l, 3, 5, 3, 2); R(g, E, 3, 5); R(g, E, 6, 3); R(g, d, 8, 2, 2, 4); R(g, d, 13, 11, 3, 1); R(g, '#c0303a', 5, 7, 3, 1); R(g, '#e0809a', 4, 7, 1, 2); });
    F.sleep = make(16, 14, g => { disc(g, 9, 10, 4, a); R(g, a, 3, 8, 5, 4); R(g, l, 2, 10, 3, 2); R(g, E, 4, 9, 2, 1); R(g, d, 6, 8, 2, 3); R(g, d, 12, 12, 3, 1); });
  } else if (kind === 'chicken') {
    const body = (g, peck) => {
      disc(g, 7, 7, 4, a); R(g, d, 8, 6, 3, 2); R(g, a, 10, 3, 2, 3); R(g, a, 11, 2, 1, 1);
      const hx = peck ? 2 : 3, hy = peck ? 5 : 1;
      R(g, a, hx, hy, 3, 3); R(g, l, hx + 1, hy - 1, 1, 1); R(g, '#e7b85a', hx - 1, hy + 1, 1, 1); R(g, E, hx + 1, hy + 1); R(g, l, hx + 1, hy + 3, 1, 1);
    };
    F.walk = [0, 1].map(f => make(12, 12, g => { body(g, false); R(g, '#e7b85a', f ? 5 : 6, 11, 1, 1); R(g, '#e7b85a', f ? 8 : 7, 11, 1, 1); R(g, '#e7b85a', 6, 10, 1, 1); R(g, '#e7b85a', 7, 10, 1, 1); }));
    F.peck = make(12, 12, g => { body(g, true); R(g, '#e7b85a', 6, 10, 1, 2); R(g, '#e7b85a', 8, 10, 1, 2); });
  } else if (kind === 'bird') {
    const ground = peck => make(10, 8, g => { disc(g, 5, 4, 2, a); R(g, a, 3, 3, 5, 3); R(g, l, 4, 5, 3, 1); R(g, d, 6, 3, 3, 1); R(g, d, 8, 4, 2, 1); R(g, a, peck ? 1 : 2, peck ? 3 : 1, 2, 2); R(g, E, peck ? 1 : 2, peck ? 3 : 1); R(g, '#e7b85a', peck ? 0 : 1, peck ? 4 : 2); R(g, '#c0703a', 4, 6, 1, 2); R(g, '#c0703a', 6, 6, 1, 2); });
    F.walk = [ground(false), ground(false)]; F.peck = ground(true);
    F.fly = [0, 1].map(f => make(12, 10, g => { R(g, a, 4, 4, 5, 2); R(g, a, 2, 3, 2, 2); R(g, '#e7b85a', 1, 4); R(g, E, 2, 3); R(g, d, 9, 4, 2, 1); if (f) { R(g, d, 4, 0, 2, 4); R(g, d, 7, 1, 2, 3); } else { R(g, d, 4, 6, 2, 3); R(g, d, 7, 6, 2, 3); } }));
  } else if (kind === 'rabbit') {
    F.walk = [make(12, 12, g => { disc(g, 7, 8, 3, a); R(g, l, 9, 7, 2, 2); R(g, a, 2, 5, 4, 3); R(g, a, 3, 1, 1, 4); R(g, a, 5, 1, 1, 4); R(g, l, 3, 2, 1, 2); R(g, E, 3, 6); R(g, '#e0809a', 2, 7); R(g, d, 5, 11, 4, 1); }),
      make(12, 12, g => { R(g, a, 4, 5, 6, 3); R(g, l, 9, 5, 2, 2); R(g, a, 1, 4, 4, 3); R(g, a, 1, 1, 1, 3); R(g, a, 3, 1, 1, 3); R(g, E, 2, 5); R(g, d, 8, 8, 3, 2); R(g, d, 2, 7, 2, 2); })];
    F.sit = F.walk[0];
  } else if (kind === 'duck') {
    F.walk = [0, 1].map(f => make(14, 10, g => { R(g, a, 3, 5 + f, 9, 3); R(g, '#e8e0d0', 5, 6 + f, 6, 1); R(g, d, 1, 1 + f, 4, 4); R(g, '#ffffff', 2, 4 + f, 3, 1); R(g, E, 2, 2 + f); R(g, '#e7b85a', 0, 3 + f, 2, 1); R(g, '#3a3440', 11, 4 + f, 2, 2); R(g, '#4a86cc', 7, 5 + f, 2, 1); }));
    F.sit = F.walk[0];
  } else { // frog
    F.walk = [make(10, 8, g => { R(g, a, 2, 3, 6, 4); R(g, l, 3, 5, 4, 2); R(g, a, 1, 2, 2, 2); R(g, a, 5, 2, 2, 2); R(g, E, 1, 2); R(g, E, 6, 2); R(g, d, 0, 6, 2, 2); R(g, d, 8, 6, 2, 2); }),
      make(10, 8, g => { R(g, a, 2, 1, 6, 4); R(g, l, 3, 3, 4, 1); R(g, E, 2, 1); R(g, E, 6, 1); R(g, d, 0, 4, 2, 3); R(g, d, 8, 4, 2, 3); R(g, a, 1, 6, 2, 2); R(g, a, 7, 6, 2, 2); })];
    F.sit = F.walk[0];
  }
  return (critterCache[key] = critterMirror(F));
}
function critterMirror(F) {
  const out = { L: F, R: {} };
  for (const [k, v] of Object.entries(F)) out.R[k] = Array.isArray(v) ? v.map(mirrorC) : mirrorC(v);
  return out;
}
// Your sheet, cut into poses (the cells follow CRITTER_SHEET; cats and dogs: walk, walk, sit, sleep...)
function critterFromSheet(kind, img) {
  const S0 = CRITTER_SHEET[kind], c = cutSheet(img, S0.w, S0.h, S0.cells.length), F = {};
  if (kind === 'bird') { F.walk = [c[0], c[0]]; F.peck = c[1]; F.fly = [c[2], c[3]]; }
  else if (kind === 'chicken') { F.walk = [c[0], c[1]]; F.peck = c[2]; }
  else { F.walk = [c[0], c[1]]; F.sit = c[2] || c[0]; if (c[3]) F.sleep = c[3]; }
  return critterMirror(F);
}
// The built-in look as a sheet in that layout (for templates): each pose stands bottom-centre in its cell
function critterSheet(kind, ci) {
  const S0 = CRITTER_SHEET[kind], L = critterFrames(kind, ci).L;
  const cells = kind === 'bird' ? [L.walk[0], L.peck, L.fly[0], L.fly[1]] : kind === 'chicken' ? [L.walk[0], L.walk[1], L.peck] : [L.walk[0], L.walk[1], L.sit, L.sleep].slice(0, S0.cells.length);
  return mk(S0.w * cells.length, S0.h, g => cells.forEach((f, k) => g.drawImage(f, k * S0.w + ((S0.w - f.width) >> 1), S0.h - f.height)));
}

// ---------- Spawning ----------
function critterGround(c, x, y) {
  const tx = Math.floor(x / TS), ty = Math.floor((y - 2) / TS);
  if (!inb(tx, ty)) return false;
  const g = gAt(tx, ty), o = oAt(tx, ty);
  if (CRITTERS[c.kind].water) return g === GND.WATER && !o;
  if (c.farmOnly && !inFarm(tx, ty)) return false;
  if (o === OB.FENCE && c.keep) return false;
  if (g === GND.WATER || g === GND.FALLS || g === GND.CLIFF || World.bmap[idx(tx, ty)] >= 0) return false;
  return !(o && OBJ_INFO[o] && OBJ_INFO[o].solid);
}
function nearWater(tx, ty) { for (let y = ty - 2; y <= ty + 2; y++) for (let x = tx - 2; x <= tx + 2; x++) if (gAt(x, y) === GND.WATER) return true; return false; }
function trySpawnCritter() {
  if (critters.length >= 14) return;
  const night = isNight();
  for (let k = 0; k < 6; k++) {
    const a = Math.random() * Math.PI * 2, r = (10 + Math.random() * 6) * TS;
    const x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r, tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    if (!inb(tx, ty) || (World.areaMap && areaAt(tx, ty) !== curArea())) continue; // (only in the cell you're in)
    const z = zoneAt(tx, ty);
    const kinds = Object.entries(CRITTERS).filter(([id, d]) => d.zones.includes(z) && !(d.day && night) && critters.filter(c => c.kind === id).length < d.max
      && (!d.shore || nearWater(tx, ty)) && (d.water ? gAt(tx, ty) === GND.WATER : gAt(tx, ty) !== GND.WATER));
    if (!kinds.length) continue;
    const [kind, d] = kinds[Math.floor(Math.random() * kinds.length)];
    const ci = Math.floor(Math.random() * d.colors.length), n = d.group ? ri(...d.group) : 1;
    for (let j = 0; j < n; j++) {
      const c = { kind, ci, x: x + (Math.random() - 0.5) * 24, y: y + (Math.random() - 0.5) * 16, z: 0, vx: 0, vy: 0, vz: 0, face: Math.random() < 0.5 ? -1 : 1, st: 'idle', t: Math.random() * 2, anim: 0, fade: 0 };
      if (critterGround(c, c.x, c.y)) critters.push(c);
    }
    return;
  }
}

// ---------- Behaviour ----------
function moveCritter(c, vx, vy, dt) {
  const nx = c.x + vx * dt, ny = c.y + vy * dt;
  let moved = false;
  if (critterGround(c, nx, c.y)) { c.x = nx; moved = true; }
  if (critterGround(c, c.x, ny)) { c.y = ny; moved = true; }
  if (Math.abs(vx) > 1) c.face = vx > 0 ? 1 : -1;
  return moved;
}
function updateCritters(dt) {
  critterT -= dt;
  if (critterT <= 0) { critterT = 1.2; trySpawnCritter(); }
  const near = P.sprinting ? 5.5 * TS : 3.5 * TS;
  for (const c of critters) {
    const d = CRITTERS[c.kind], pd = dist(c.x, c.y, P.x, P.y);
    c.t -= dt; c.anim += dt; c.fade = Math.min(1, c.fade + dt * 2);
    if (pd > 30 * TS && !c.keep) { c.gone = true; continue; }
    if (c.st === 'inside' && c.keep) { updateTame(c, d, pd, dt); continue; }
    if (c.keep && updateTame(c, d, pd, dt)) continue;
    if (c.happy > 0) { c.happy -= dt; if (Math.random() < dt * 3) parts.push({ x: c.x + (Math.random() - 0.5) * 8, y: c.y - 16, vx: 0, vy: -16, g: 0, life: 0.7, t: 0, c: '#ff6a9a', s: 2 }); continue; }
    // Birds take off, rabbits bolt and frogs hop away when you come close
    if (d.flee && !c.keep && c.st !== 'flee' && pd < near) {
      c.st = 'flee'; c.t = d.flee === 'fly' ? 3 : d.flee === 'run' ? 1.2 : 0.5;
      const a = Math.atan2(c.y - P.y, c.x - P.x) + (Math.random() - 0.5) * 0.8, sp = d.flee === 'fly' ? 70 : d.flee === 'run' ? 95 : 60;
      c.vx = Math.cos(a) * sp; c.vy = Math.sin(a) * sp; c.face = c.vx > 0 ? 1 : -1;
      if (d.flee === 'fly') { c.vz = 50; Sound.play('flap'); } else if (d.flee === 'hop') Sound.play('ribbit');
      continue;
    }
    if (c.st === 'flee') {
      if (d.flee === 'fly') { c.z += c.vz * dt; c.vz = Math.min(60, c.vz + 20 * dt); c.x += c.vx * dt; c.y += c.vy * dt; if (c.t <= 0) c.gone = true; continue; }
      if (d.flee === 'hop') { c.z = Math.sin(Math.max(0, c.t) / 0.5 * Math.PI) * 6; } else c.z = Math.abs(Math.sin(c.anim * 14)) * 3;
      moveCritter(c, c.vx, c.vy, dt);
      if (c.t <= 0) { c.st = 'idle'; c.t = 1 + Math.random() * 2; c.z = 0; c.vx = c.vy = 0; }
      continue;
    }
    // Dogs come over to say hello
    if (d.follow && pd < 6 * TS && pd > 1.6 * TS && !isNight() && (!c.area || dist(c.x, c.y, c.area.x, c.area.y) < c.area.r * 1.8)) {
      const a = Math.atan2(P.y - c.y, P.x - c.x);
      if (!moveCritter(c, Math.cos(a) * 48, Math.sin(a) * 48, dt)) c.st = 'idle';
      else c.st = 'walk';
      continue;
    }
    if (c.t <= 0) { // pick something new to do
      const r = Math.random();
      if (r < 0.45) { const a = Math.random() * Math.PI * 2; c.st = 'walk'; c.vx = Math.cos(a) * d.speed; c.vy = Math.sin(a) * d.speed; c.t = 1 + Math.random() * 2; }
      else if (r < 0.75 && (c.kind === 'chicken' || c.kind === 'bird')) { c.st = 'peck'; c.t = 0.8 + Math.random(); }
      else if (c.kind === 'cat' || c.kind === 'dog') { c.st = isNight() || Math.random() < 0.3 ? 'sleep' : 'sit'; c.t = 3 + Math.random() * 5; }
      else { c.st = 'idle'; c.t = 1 + Math.random() * 2; }
      if (d.sound && Math.random() < 0.25 && pd < 9 * TS) Sound.play(d.sound);
    }
    if (c.st === 'walk' && d.speed && !moveCritter(c, c.vx, c.vy, dt)) c.t = 0;
    if (c.kind === 'frog' && c.st === 'walk') c.st = 'idle';
  }
  critters = critters.filter(c => !c.gone);
}

// ---------- Petting ----------
function critterInteract(fx, fy) {
  let best = null, bd = 16;
  for (const c of critters) { if (!CRITTERS[c.kind].pet || c.st === 'flee' || c.st === 'inside') continue; const d = dist(fx, fy, c.x, c.y - 6); if (d < bd) { bd = d; best = c; } }
  if (!best) return null;
  const c = best, d = CRITTERS[c.kind], rec = c.pet, name = c.name || `the ${d.name}`;
  const adopt = rec && !rec.adopted && rec.f >= PET_HEARTS;
  return { label: adopt ? `Adopt ${name}` : `Pet ${name}`, x: c.x, y: c.y - 20, run: () => {
    c.happy = 1.6; c.st = c.kind === 'chicken' ? 'idle' : 'sit'; c.t = 3; c.face = P.x > c.x ? 1 : -1;
    if (d.sound) Sound.play(d.sound);
    burst(c.x, c.y - 12, '#ff6a9a', 6);
    S.stats.pets = (S.stats.pets || 0) + 1;
    const pk = rec || c; if (pk.petDay !== dayKey()) { pk.petDay = dayKey(); attrXP('cha', XP_SOURCES.pet[1]); } // once per animal a day: Charisma
    if (!rec) return;
    rec.seen = true;
    if (adopt) { adoptPet(c); return; }
    if (rec.adopted) return;
    if (rec.petDay === dayKey()) { UI.toastOnce(`${rec.name} has had plenty of fuss today. Come back tomorrow!`); return; }
    rec.petDay = dayKey(); rec.f++;
    floatText(c.x, c.y - 24, `♥ ${rec.f}/${PET_HEARTS}`, '#ff6a9a');
    if (rec.f >= PET_HEARTS) UI.toast(`${rec.name} trusts you now! Pet ${rec.kind === 'cat' ? 'her' : 'him'} again to adopt.`);
  } };
}

// ---------- Tame animals: strays, pets and hens ----------
const PET_HEARTS = 3; // days of petting before a stray will come home with you
const PET_LIST = [
  { id: 'smudge', kind: 'cat', name: 'Smudge', ci: 0 }, { id: 'juniper', kind: 'cat', name: 'Juniper', ci: 1 },
  { id: 'biscuit', kind: 'dog', name: 'Biscuit', ci: 2 }, { id: 'rook', kind: 'dog', name: 'Rook', ci: 1 },
];
const PET_HOMES = {
  smudge: Object.assign(at('town', 50, 17), { where: "by Thistle's seed shop in town" }),
  juniper: Object.assign(at('town', 32, 34), { where: 'in the park in town' }),
  biscuit: Object.assign(at('town', 22, 104), { where: 'down by the dock' }),
  rook: Object.assign(at('festival', 14, 22), { where: 'on the festival grounds, across the bridge' }),
};
const FARM_PET_HOME = at('farm', 41, 18);
const HEN_NAMES = ['Nugget', 'Clover', 'Pecks', 'Dot', 'Maple', 'Waffles', 'Pip', 'Sunny', 'Henny', 'Butterbean', 'Marmalade', 'Biscotti'];
const MAX_HENS = 8;

function migrateAnimals() {
  if (!S.pets) S.pets = PET_LIST.map(p => ({ ...p, f: 0, petDay: 0, adopted: false, seen: false }));
  if (!S.chickens) S.chickens = [];
  if (!S.bp) S.bp = {};
  if (!S.coopNests) { // nests now live inside the coop: move any from the farm indoors
    S.coopNests = [];
    if (World === OVERWORLD) for (let i = 0; i < OVERWORLD.obj.length; i++) {
      const o = OVERWORLD.obj[i];
      if ((o === OB.NEST || o === OB.NESTEGG) && OVERWORLD.farm[i]) { OVERWORLD.obj[i] = 0; const [x, y] = COOP_SPOTS[S.coopNests.length % COOP_SPOTS.length]; S.coopNests.push({ k: `${x},${y}`, egg: o === OB.NESTEGG }); }
    }
    S.chickens.forEach((h, n) => { h.nest = S.coopNests[n] ? S.coopNests[n].k : null; });
  }
}
// Where moved nests go inside the coop
const COOP_SPOTS = [[2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [2, 4], [3, 4]];
const tileArea = (x, y, r) => ({ x: x * TS + 8, y: y * TS + 12, r: r * TS });
function petArea(p) { const h = p.adopted ? FARM_PET_HOME : PET_HOMES[p.id]; return tileArea(h.x, h.y, p.adopted ? 5 : 6); }
const penArea = () => tileArea((PEN.x0 + PEN.x1) / 2, (PEN.y0 + PEN.y1) / 2 + 1, 3);
const coopArea = () => tileArea(S.coop.x + 1, S.coop.y + 4, 4);
// A spot near the middle of an area where this animal can stand
function placeIn(c, a) {
  for (let k = 0; k < 60; k++) {
    const r = k < 10 ? k * 4 : Math.random() * a.r, ang = Math.random() * Math.PI * 2;
    const x = a.x + Math.cos(ang) * r, y = a.y + Math.sin(ang) * r;
    if (critterGround(c, x, y)) { c.x = x; c.y = y; return; }
  }
  c.x = a.x; c.y = a.y;
}
function makeTame(kind, ci, area, extra) {
  const c = Object.assign({ kind, ci, x: area.x, y: area.y, z: 0, vx: 0, vy: 0, vz: 0, face: 1, st: 'idle', t: Math.random() * 2, anim: Math.random(), fade: 1, keep: true, area }, extra);
  placeIn(c, area);
  return c;
}
// Rebuild the tame animals (on starting, after the dungeon, and when something changes)
function syncTame() {
  if (!S) return;
  migrateAnimals();
  critters = critters.filter(c => !c.keep);
  if (World !== OVERWORLD) return; // your animals live in Fernhollow
  const here = a => areaAt(Math.floor(a.x / TS), Math.floor(a.y / TS)) === curArea(); // (only the ones in this cell)
  for (const p of S.pets) if (here(petArea(p))) critters.push(makeTame(p.kind, p.ci, petArea(p), { pet: p, name: p.name }));
  const rc = OVERWORLD.buildings.find(b => b.id === 'rcoop');
  RANCH_NESTS.forEach((_, k) => critters.push(makeTame('chicken', k % 2, penArea(), { hen: true, ranch: true, door: rc && [rc.x + 1, rc.y + 2] })));
  if (S.coop && here(coopArea())) for (const h of S.chickens) critters.push(makeTame('chicken', h.ci, coopArea(), { hen: true, own: h, name: h.name, farmOnly: true, door: [S.coop.x + 1, S.coop.y + 2] }));
}
// Tame animals stay near home; at night pets curl up there and hens roost in their nests
function updateTame(c, d, pd, dt) {
  const night = S.time >= 19 * 60 || S.time < DAWN[S.season];
  if (c.happy > 0) return false;
  if (c.st === 'inside') { if (night) return true; c.st = 'idle'; c.t = 0.5; placeIn(c, c.area); c.fade = 0; return true; } // morning: out of the coop
  if (night) {
    let tx = c.area.x, ty = c.area.y;
    if (c.hen && c.door) { tx = c.door[0] * TS + 8; ty = c.door[1] * TS + 12; } // hens go inside their coop to roost
    const dd = dist(c.x, c.y, tx, ty);
    if (dd > 3) {
      if (dd > 14 * TS) { c.x = tx; c.y = ty; return true; }
      const a = Math.atan2(ty - c.y, tx - c.x);
      c.st = 'walk';
      if (!moveCritter(c, Math.cos(a) * 30, Math.sin(a) * 30, dt)) { c.x += Math.cos(a) * 30 * dt; c.y += Math.sin(a) * 30 * dt; } // squeeze past
      return true;
    }
    c.st = c.hen && c.door ? 'inside' : c.hen ? 'roost' : 'sleep';
    return true;
  }
  if (c.st === 'roost' || (c.st === 'sleep' && c.t > 6)) { c.st = 'idle'; c.t = 0.5; }
  // Wandered too far from home: head back
  if (dist(c.x, c.y, c.area.x, c.area.y) > c.area.r && !(d.follow && pd < 6 * TS)) {
    const a = Math.atan2(c.area.y - c.y, c.area.x - c.x);
    c.vx = Math.cos(a) * d.speed; c.vy = Math.sin(a) * d.speed; c.st = 'walk'; c.t = 1;
  }
  return false;
}
function adoptPet(c) {
  const p = c.pet;
  UI.confirm(`Adopt ${p.name}? ${p.kind === 'cat' ? 'She' : 'He'} will come and live on your farm.`, [
    { label: `Adopt ${p.name}`, run: () => {
      p.adopted = true; c.area = petArea(p);
      burst(c.x, c.y - 10, '#ff6a9a', 16); placeIn(c, c.area); c.fade = 0;
      Sound.play('fanfare'); UI.banner(`${p.name} is part of the family!`, `${p.name} now lives on your farm.`);
    } },
    { label: 'Not yet', cancel: true },
  ]);
}
const petIcons = {};
function petIconURL(p) {
  const k = p.kind + p.ci;
  if (!petIcons[k]) { const f = critterFrames(p.kind, p.ci).L.sit; petIcons[k] = mk(16, 16, g => g.drawImage(f, 0, 16 - f.height)).toDataURL(); }
  return petIcons[k];
}

// ---------- Your coop, nests, hens and eggs ----------
function stampCoop() {
  if (!S.coop || World !== OVERWORLD || World.buildings.some(b => b.id === 'mycoop')) return;
  const b = { id: 'mycoop', kind: 'coop', x: S.coop.x, y: S.coop.y, w: 3, h: 2, label: 'Coop', action: 'coop', any: true }, bi = World.buildings.length;
  World.buildings.push(b);
  for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { World.obj[idx(x, y)] = OB.BLOCK; World.bmap[idx(x, y)] = bi; }
}
function placeCoop(tx, ty) {
  if (S.coop) { Sound.play('error'); UI.toastOnce('You already have a coop. Add more Nests for more hens.'); return; }
  const x0 = tx - 1, y0 = ty - 1;
  for (let y = y0; y < y0 + 2; y++) for (let x = x0; x < x0 + 3; x++) {
    const i = idx(x, y), g = World.ground[i];
    if (!inFarm(x, y) || World.obj[i] || World.bmap[i] >= 0 || World.crops.has(i) || g === GND.TILLED || blockedGround(g)) { Sound.play('error'); UI.toastOnce('A coop needs a clear 3×2 spot on your farm.'); return; }
    if (Math.abs(P.x - (x * TS + 8)) < 12 && Math.abs(P.y - 4 - (y * TS + 8)) < 12) { Sound.play('error'); UI.toastOnce("You're standing there!"); return; }
  }
  S.coop = { x: x0, y: y0 };
  stampCoop();
  removeAt(S.sel, 1);
  Sound.play('hoe'); burst(tx * TS + 8, ty * TS, '#d8b060', 16);
  UI.toast('Your coop is built! Go inside and place a Nest for each hen, then buy hens from Marigold.', 'coop');
}
// Nests inside your coop that no hen has claimed yet
function freeNest() {
  const taken = new Set(S.chickens.map(h => h.nest)), n = (S.coopNests || []).find(c => !taken.has(c.k));
  return n ? n.k : null;
}
function chickenBlocker() {
  migrateAnimals();
  if (!S.coop) return S.bp.coop ? 'Build your Chicken Coop on your farm first (craft it at a Workbench).' : 'You need a coop first. Buy the Coop Blueprint from Marigold.';
  if (S.chickens.length >= MAX_HENS) return `Your coop is full (${MAX_HENS} hens).`;
  if (freeNest() == null) return 'Every hen needs her own nest. Go inside your coop and place another Nest there.';
  return '';
}
function buyChicken() {
  const used = new Set(S.chickens.map(h => h.name)), free = HEN_NAMES.filter(n => !used.has(n));
  const hen = { name: free.length ? free[Math.floor(Math.random() * free.length)] : `Hen ${S.chickens.length + 1}`, ci: Math.floor(Math.random() * CRITTERS.chicken.colors.length), nest: freeNest() };
  S.chickens.push(hen);
  syncTame();
  return hen;
}
// Each morning, every hen with a nest lays an egg in it
function layEggs() {
  migrateAnimals();
  let n = 0;
  for (const h of S.chickens) {
    let c = S.coopNests.find(c => c.k === h.nest);
    if (!c) { h.nest = freeNest(); c = S.coopNests.find(c => c.k === h.nest); if (!c) continue; }
    if (!c.egg) { c.egg = true; n++; }
  }
  for (const [key, m] of INTERIORS) if (m.interior.kind === 'mycoop') refreshCoopInterior(m);
  return n;
}
// The coop's floor holds the nests: build it from S.coopNests, and keep S.coopNests up to date
function refreshCoopInterior(m) {
  for (let i = 0; i < m.obj.length; i++) if (m.obj[i] === OB.NEST || m.obj[i] === OB.NESTEGG) m.obj[i] = 0;
  for (const c of S.coopNests || []) { const [x, y] = c.k.split(',').map(Number); if (x > 0 && y > 1 && x < m.W - 1 && y < m.H - 1) m.obj[y * m.W + x] = c.egg ? OB.NESTEGG : OB.NEST; }
}
function syncCoopFromInterior(m) {
  const now = [];
  for (let i = 0; i < m.obj.length; i++) { const o = m.obj[i]; if (o === OB.NEST || o === OB.NESTEGG) now.push({ k: `${i % m.W},${Math.floor(i / m.W)}`, egg: o === OB.NESTEGG }); }
  const same = now.length === S.coopNests.length && now.every((c, j) => c.k === S.coopNests[j].k && c.egg === S.coopNests[j].egg);
  if (same) return;
  S.coopNests = now;
  const keys = new Set(now.map(c => c.k));
  for (const h of S.chickens) if (!keys.has(h.nest)) h.nest = null;
  for (const h of S.chickens) if (h.nest == null) h.nest = freeNest();
}
function collectEgg(i) {
  if (!canAdd('egg', 1)) { Sound.play('error'); UI.toastOnce('Your bag is full.'); return; }
  World.obj[i] = OB.NEST; addItem('egg', 1); Sound.play('pickup'); attrXP('cha', XP_SOURCES.egg[1]);
  floatText((i % W) * TS + 8, Math.floor(i / W) * TS, '+1 Egg', '#fff3d0');
  if (World.interior && World.interior.kind === 'mycoop') syncCoopFromInterior(World);
}
function coopInfo() {
  migrateAnimals();
  UI.toast(`Your coop: ${S.chickens.length} hen${S.chickens.length === 1 ? '' : 's'}, ${S.coopNests.length} nest${S.coopNests.length === 1 ? '' : 's'}. Go inside to place nests and collect eggs.`, 'coop');
}

// ---------- Drawing ----------
function drawCritter(g, c) {
  const f = critterFrames(c.kind, c.ci), set = c.face > 0 ? f.R : f.L;
  let img;
  if (c.st === 'flee' && c.kind === 'bird') img = set.fly[Math.floor(c.anim * 12) % 2];
  else if (c.st === 'peck' && set.peck) img = Math.floor(c.anim * 4) % 2 ? set.peck : set.walk[0];
  else if ((c.st === 'sit' || c.happy > 0) && set.sit) img = set.sit;
  else if (c.st === 'sleep' && set.sleep) img = set.sleep;
  else if (c.st === 'roost') img = set.walk[0];
  else if (c.st === 'walk' || c.st === 'flee') img = set.walk[Math.floor(c.anim * (c.st === 'flee' ? 12 : 7)) % 2];
  else img = c.kind === 'duck' ? set.walk[Math.floor(c.anim * 2) % 2] : set.walk[0];
  const x = Math.round(c.x), y = Math.round(c.y);
  g.globalAlpha = c.fade;
  if (c.st === 'inside') return;
  if (c.kind !== 'duck' && c.st !== 'roost') { const s = c.z > 8 ? 0.5 : 1; g.drawImage(SPR.shadow, x - 6 * s, y - 2, 12 * s, 4 * s); }
  g.drawImage(img, x - (img.width >> 1), y - img.height + 1 - Math.round(c.z));
  if ((c.st === 'sleep' || c.st === 'roost') && Math.floor(clock * 1.5) % 3 === 0) { g.fillStyle = '#e8e8ff'; g.font = '6px "Pixelify Sans", monospace'; g.fillText('z', x + 5, y - img.height - 2); }
  g.globalAlpha = 1;
}
