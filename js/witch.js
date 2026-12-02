'use strict';
// ---------- Nettle, the witch of the Whispering Woods ----------
// Each morning she leaves her hut in the woods and wanders into Fernhollow to pester the
// villagers: a quick hex turns someone into a frog for a little while, zaps them with a harmless
// bolt of lightning, or gives them their very own rain cloud. Nobody gets hurt, but they do get
// puzzled. Speech bubbles show what they say. In the evening she goes home.
const WITCH_ROUTE = [[51, 89], [60, 91], [70, 91], [70, 100], [70, 108]];
const HEX_LINES = {
  frog: ['Ribbit! ...Ahem. Pardon me. I feel awfully hoppy today.', 'Why is everything so big all of a sudden? Ribbit!', 'I have a sudden craving for flies. That cannot be good.', 'Croak! Lovely weather for frogs, isn\'t it?'],
  zap: ["Ow! Lightning? Out of a clear blue sky? Strange weather we're having.", 'My hair is standing on end. Is a storm coming?', '*cough* Bit of a spark in the air today, eh?', "That's the third bolt this week. Funny weather."],
  cloud: ["Funny, it's only raining on ME.", 'I could have sworn it was sunny a minute ago.', 'Did anyone else just get rained on? Just me? Hmm.', 'A little cloud, all of my own. How... refreshing.'],
};
const HEX_TALK = { // if you talk to someone while they're hexed
  frog: ["Ribbit. (They look very embarrassed.)", 'Croak... (They seem to be asking you to look away.)'],
  zap: ['*cough* Did you see that? Lightning, right on top of me! Strange weather...', 'My ears are still ringing. Is it going to storm?'],
  cloud: ["Don't mind the drizzle. It seems to be following me.", "It's raining on me and nobody else. I'm starting to take it personally."],
};
// ...and now and then she picks on the hero
const HERO_HEX = {
  frog: { t: 10, lines: ['Ribbit?! ...I feel awfully hoppy all of a sudden.', 'Croak! Oh no. Oh NO.'], toast: 'Nettle turned you into a frog! It wears off soon. Frogs can\'t use tools.' },
  zap: { t: 5, lines: ["Yow! Lightning, out of a clear blue sky?", 'My hair is standing on end. Strange weather...'], toast: 'Zapped by a harmless bolt of lightning! You\'re dazed for a moment.' },
  cloud: { t: 20, lines: ["It's raining... only on me?", 'A little cloud, all of my own. How thoughtful.'], toast: 'Nettle gave you your own rain cloud. At least it waters crops.' },
};
const WITCH_CACKLES = ['Hee hee hee!', 'Hee hee! Ribbit!', 'Oh, that never gets old!', 'Hee hee! Lovely weather!'];
let bubbles = [], witchFx = [];

// A speech bubble above a villager (or Nettle)
function say(n, text, t = 4) { bubbles = bubbles.filter(b => b.n !== n); bubbles.push({ n, text, t }); }
function moveNpcTo(n, x, y, sp, dt) {
  const dx = x - n.x, dy = y - n.y, m = Math.hypot(dx, dy);
  if (m < 2) { n.frame = 0; return true; }
  const mx = dx / m * Math.min(sp * dt, m), my = dy / m * Math.min(sp * dt, m), ox = n.x, oy = n.y;
  if (npcBoxFree(n.x + mx, n.y)) n.x += mx;
  if (npcBoxFree(n.x, n.y + my)) n.y += my;
  if (n.x === ox && n.y === oy) { n.stuck = (n.stuck || 0) + dt; if (n.stuck > 1.2) { n.x = x; n.y = y; n.stuck = 0; } }
  else n.stuck = 0;
  n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0);
  n.animT += dt * 6; n.frame = Math.floor(n.animT) % 4;
  return false;
}
function updateWitch(n, dt) {
  const h = S.time / 60;
  if (n.pause > 0) { n.pause -= dt; n.frame = 0; return; }
  if (!n.wst) { n.wst = 'home'; n.wi = 0; }
  const goTown = h >= 9.5 && h < 17.5;
  if (n.wst === 'home') { n.frame = 0; if (goTown) { n.wst = 'go'; n.wi = 0; } return; }
  if (n.wst === 'go' || n.wst === 'back') {
    const route = n.wst === 'go' ? WITCH_ROUTE : [...WITCH_ROUTE].reverse(), [tx, ty] = route[n.wi];
    if (moveNpcTo(n, tx * TS + 8, ty * TS + 12, 30, dt)) {
      n.wi++;
      if (n.wi >= route.length) { n.wst = n.wst === 'go' ? 'prowl' : 'home'; n.cd = 4; n.tgt = null; }
    }
    return;
  }
  // Prowling around town
  if (!goTown) { n.wst = 'back'; n.wi = 0; n.victim = null; return; }
  n.cd = (n.cd || 0) - dt;
  if (n.cast > 0) {
    n.cast -= dt; n.frame = 0;
    if (Math.random() < dt * 30) parts.push({ x: n.x + (n.dir === 2 ? -6 : 6), y: n.y - 16, vx: (Math.random() - 0.5) * 30, vy: -20, g: 0, life: 0.5, t: 0, c: Math.random() < 0.5 ? '#9a6aff' : '#7ae87a', s: 1 });
    if (n.cast <= 0 && n.victim) hex(n, n.victim);
    return;
  }
  const v = n.victim;
  if (v && (v === P ? World === OVERWORLD && !P.hex && !UI.stack.length && dist(n.x, n.y, P.x, P.y) < 12 * TS : v.visible && !v.hex)) {
    if (dist(n.x, n.y, v.x, v.y) > 2.5 * TS) moveNpcTo(n, v.x, v.y, 34, dt);
    else { n.cast = 1.1; n.dir = Math.abs(v.x - n.x) > Math.abs(v.y - n.y) ? (v.x < n.x ? 2 : 3) : (v.y < n.y ? 1 : 0); Sound.play('magic'); say(n, 'Eye of newt and toe of frog...', 2); }
    return;
  }
  n.victim = null;
  if (n.cd <= 0) { // pick someone in town to pester
    if (World === OVERWORLD && !P.hex && dist(n.x, n.y, P.x, P.y) < 9 * TS && Math.random() < 0.3) { n.victim = P; return; } // you're next!
    const pool = npcs.filter(o => o.visible && o.id !== 'nettle' && !o.hex && inRect(VILLAGE, Math.floor(o.x / TS), Math.floor(o.y / TS)));
    if (pool.length) { n.victim = pool[Math.floor(Math.random() * pool.length)]; return; }
    n.cd = 5;
  }
  // Otherwise wander around the square
  const sq = at('town', 25, 14); // around the fountain
  if (!n.tgt) n.tgt = [sq.x * TS + ri(-6, 6) * TS, sq.y * TS + ri(-5, 5) * TS];
  if (moveNpcTo(n, n.tgt[0], n.tgt[1], 24, dt)) { n.tgt = null; n.pause = 1 + Math.random() * 3; }
}
function hex(witch, v) {
  const kind = ['frog', 'zap', 'cloud'][Math.floor(Math.random() * 3)];
  if (v === P) { hexHero(witch, kind); return; }
  v.hex = { kind, t: kind === 'cloud' ? 12 : 9 }; v.pause = 0;
  witch.cd = 18 + Math.random() * 14; witch.victim = null;
  if (kind === 'zap') { witchFx.push({ x: v.x, y: v.y - 10, t: 0.35 }); Sound.play('zap'); burst(v.x, v.y - 12, '#ffe58a', 14); }
  else if (kind === 'frog') { Sound.play('ribbit'); burst(v.x, v.y - 10, '#7ae87a', 16); }
  else Sound.play('water');
  setTimeout(() => { if (v.hex) say(v, HEX_LINES[kind][Math.floor(Math.random() * HEX_LINES[kind].length)], 5); }, 700);
  setTimeout(() => say(witch, WITCH_CACKLES[Math.floor(Math.random() * WITCH_CACKLES.length)], 2.5), 1500);
}
function hexHero(witch, kind) {
  const h = HERO_HEX[kind];
  P.hex = { kind, t: h.t * (1 - ST.resist) }; // Constitution: hexes wear off sooner P.toolT = P.swingT = 0; P.blocking = false;
  witch.cd = 25 + Math.random() * 20; witch.victim = null;
  if (kind === 'zap') { witchFx.push({ x: P.x, y: P.y - 10, t: 0.35 }); Sound.play('zap'); burst(P.x, P.y - 12, '#ffe58a', 14); Input.rumble(0.5, 200); }
  else if (kind === 'frog') { Sound.play('ribbit'); burst(P.x, P.y - 10, '#7ae87a', 16); }
  else Sound.play('water');
  UI.toast(h.toast);
  setTimeout(() => { if (P.hex) say(P, h.lines[Math.floor(Math.random() * h.lines.length)], 4); }, 600);
  setTimeout(() => say(witch, WITCH_CACKLES[Math.floor(Math.random() * WITCH_CACKLES.length)], 2.5), 1400);
}
// The hero under a hex: frogs hop (and can't hold tools), the zapped are dazed, clouds rain
function updateHeroHex(dt) {
  const h = P.hex;
  if (!h) return;
  h.t -= dt;
  if (h.kind === 'cloud' && Math.random() < dt * 20) parts.push({ x: P.x + (Math.random() - 0.5) * 12, y: P.y - 34, vx: 0, vy: 90, g: 0, life: 0.3, t: 0, c: 'rgba(170,200,255,.8)', s: 1 });
  if (h.kind === 'cloud' && World === OVERWORLD) { const i = idx(Math.floor(P.x / TS), Math.floor((P.y - 3) / TS)); if (World.ground[i] === GND.TILLED) World.wet[i] = 1; }
  if (h.kind === 'zap' && Math.random() < dt * 4) parts.push({ x: P.x + (Math.random() - 0.5) * 8, y: P.y - 26, vx: 0, vy: -12, g: 0, life: 0.8, t: 0, c: 'rgba(90,90,100,.7)', s: 2 });
  if (h.t <= 0) { P.hex = null; if (h.kind === 'frog') { burst(P.x, P.y - 10, '#7ae87a', 10); UI.toast("You're yourself again. Phew!"); } }
}
const heroDazed = () => P.hex && P.hex.kind === 'zap' && P.hex.t > HERO_HEX.zap.t - 1.2;
const heroFrog = () => P.hex && P.hex.kind === 'frog';
// Drawing the hero as a frog (or under a cloud)
function drawHeroHex(g, before) {
  const h = P.hex, x = Math.round(P.x), y = Math.round(P.y);
  if (!h) return false;
  if (before && h.kind === 'frog') {
    const f = critterFrames('frog', 0), set = P.dir === 3 ? f.R : f.L, hop = P.moving && Math.floor(clock * 6) % 2, img = set.walk[hop ? 1 : 0];
    g.drawImage(SPR.shadow, x - 6, y - 2);
    g.drawImage(img, x - (img.width >> 1), y - img.height + 1 - (hop ? 3 : 0));
    return true;
  }
  if (!before && h.kind === 'cloud') { const cy = y - 38 + Math.round(Math.sin(clock * 2) * 1); g.fillStyle = '#9aa2b4'; g.beginPath(); g.arc(x - 4, cy, 5, 0, Math.PI * 2); g.arc(x + 3, cy - 2, 6, 0, Math.PI * 2); g.arc(x + 8, cy + 1, 4, 0, Math.PI * 2); g.fill(); g.fillStyle = '#c8ccd6'; g.fillRect(x - 6, cy - 4, 8, 2); }
  return false;
}
// A hexed villager: frogs hop about, the zapped stand dazed, the rained-on sulk
function updateHex(n, dt) {
  n.hex.t -= dt;
  if (n.hex.kind === 'frog') {
    n.hopT = (n.hopT || 0) - dt;
    if (n.hopT <= 0) { n.hopT = 0.8 + Math.random(); const a = Math.random() * Math.PI * 2; n.hopV = [Math.cos(a) * 30, Math.sin(a) * 30]; n.hopping = 0.3; }
    if (n.hopping > 0) { n.hopping -= dt; const nx = n.x + n.hopV[0] * dt, ny = n.y + n.hopV[1] * dt; if (npcBoxFree(nx, n.y)) n.x = nx; if (npcBoxFree(n.x, ny)) n.y = ny; }
  } else if (n.hex.kind === 'cloud' && Math.random() < dt * 20) parts.push({ x: n.x + (Math.random() - 0.5) * 12, y: n.y - 34, vx: 0, vy: 90, g: 0, life: 0.3, t: 0, c: 'rgba(170,200,255,.8)', s: 1 });
  else if (n.hex.kind === 'zap' && Math.random() < dt * 4) parts.push({ x: n.x + (Math.random() - 0.5) * 8, y: n.y - 26, vx: 0, vy: -12, g: 0, life: 0.8, t: 0, c: 'rgba(90,90,100,.7)', s: 2 });
  n.frame = 0;
  if (n.hex.t <= 0) { const k = n.hex.kind; n.hex = null; if (k === 'frog') burst(n.x, n.y - 10, '#7ae87a', 10); }
}
// Drawing villagers (with any hex they're under)
function drawVillager(g, n) {
  const x = Math.round(n.x), y = Math.round(n.y);
  g.drawImage(SPR.shadow, x - 6, y - 2);
  if (n.hex && n.hex.kind === 'frog') {
    const f = critterFrames('frog', 0), set = n.dir === 3 ? f.R : f.L, img = n.hopping > 0 ? set.walk[1] : set.walk[0];
    g.drawImage(img, x - (img.width >> 1), y - img.height + 1 - (n.hopping > 0 ? 3 : 0));
    return;
  }
  const img = CHAR[n.id][n.dir][n.frame];
  if (n.hex && n.hex.kind === 'zap') { g.filter = 'brightness(0.45)'; g.drawImage(img, x - 8, y - 27); g.filter = 'none'; R(g, '#ffffff', x - 2, y - 18, 1, 1); R(g, '#ffffff', x + 2, y - 18, 1, 1); }
  else g.drawImage(img, x - 8, y - 27);
  if (n.hex && n.hex.kind === 'cloud') { const cy = y - 38 + Math.round(Math.sin(clock * 2) * 1); g.fillStyle = '#9aa2b4'; g.beginPath(); g.arc(x - 4, cy, 5, 0, Math.PI * 2); g.arc(x + 3, cy - 2, 6, 0, Math.PI * 2); g.arc(x + 8, cy + 1, 4, 0, Math.PI * 2); g.fill(); g.fillStyle = '#c8ccd6'; g.fillRect(x - 6, cy - 4, 8, 2); }
}
function updateWitchFx(dt) {
  for (const b of bubbles) b.t -= dt;
  bubbles = bubbles.filter(b => b.t > 0 && b.n.visible !== false);
  for (const f of witchFx) f.t -= dt;
  witchFx = witchFx.filter(f => f.t > 0);
}
// Lightning bolts and speech bubbles, drawn on top of everything
function drawWitchTop(g, cx, cy) {
  for (const f of witchFx) {
    g.strokeStyle = '#fff8c0'; g.lineWidth = 2; g.beginPath();
    let x = f.x + 10, y = cy - 4; g.moveTo(x, y);
    while (y < f.y) { y = Math.min(f.y, y + 10 + Math.random() * 8); x = f.x + (Math.random() - 0.5) * 14 * (1 - (y - cy) / (f.y - cy + 1)); g.lineTo(x, y); }
    g.stroke(); g.lineWidth = 1;
    g.fillStyle = `rgba(255,255,230,${f.t * 0.6})`; g.fillRect(cx, cy, VW, VH);
  }
  g.font = '7px "Pixelify Sans", monospace'; g.textAlign = 'center';
  for (const b of bubbles) {
    if (World !== OVERWORLD) break;
    const words = b.text.split(' '), lines = []; let cur = '';
    for (const w of words) { if ((cur + ' ' + w).trim().length > 26) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
    if (cur) lines.push(cur);
    const wpx = Math.max(...lines.map(l => g.measureText(l).width)) + 8, hpx = lines.length * 8 + 5, x = Math.round(b.n.x), y = Math.round(b.n.y) - 36 - hpx - (b.n.hex && b.n.hex.kind === 'cloud' ? 12 : 0); // (above any rain cloud)
    g.globalAlpha = Math.min(1, b.t * 2);
    g.fillStyle = 'rgba(255,250,240,.95)'; g.fillRect(x - wpx / 2, y, wpx, hpx); g.fillRect(x - 2, y + hpx, 4, 3);
    g.strokeStyle = '#3a2a4a'; g.strokeRect(x - wpx / 2 + 0.5, y + 0.5, wpx - 1, hpx - 1);
    g.fillStyle = '#2a1a3a'; lines.forEach((l, k) => g.fillText(l, x, y + 8 + k * 8));
    g.globalAlpha = 1;
  }
  g.textAlign = 'left';
}
