'use strict';
// ---------- Boot, resize, settings and the main loop ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  let sc = Math.max(1, Math.round(Math.sqrt((w * h) / (400 * 230))));
  sc = Math.max(1, sc + clamp(Settings.zoom | 0, ZOOM_MIN, ZOOM_MAX)); // pixels stay crisp: whole-number zoom steps
  SCALE = sc;
  VW = Math.ceil(w / sc); VH = Math.ceil(h / sc);
  canvas.width = VW; canvas.height = VH;
  canvas.style.width = VW * sc + 'px'; canvas.style.height = VH * sc + 'px';
  ctx.imageSmoothingEnabled = false;
  if (playing) snapCamera();
  UI.layout();
}
function updateTouchVisibility() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const on = Settings.touch === 'on' || (Settings.touch === 'auto' && (Input.mode === 'touch' || (coarse && Input.mode !== 'pad' && Input.mode !== 'kb')));
  const was = document.body.classList.contains('touch-on');
  document.body.classList.toggle('touch-on', on && playing);
  if (was !== (on && playing)) UI.layout();
}
// Zoom the camera in or out one step (Z / X, Ctrl + mouse wheel, the touch ＋ / － buttons, or Settings)
function zoomBy(d) {
  const z = clamp((Settings.zoom | 0) + d, ZOOM_MIN, ZOOM_MAX), was = SCALE;
  if (z === Settings.zoom) { Sound.play('error'); return; }
  Settings.zoom = z; saveSettings(); resize();
  if (SCALE === was && d < 0) { Settings.zoom -= d; saveSettings(); resize(); Sound.play('error'); UI.toastOnce("That's as far out as the camera goes on this screen."); return; }
  Sound.play('move'); UI.toast(`Zoom: ${ZOOM_NAMES[z]}`);
}
function applySettings() { resize(); updateTouchVisibility(); Sound.applyVolumes(); }
function toggleFullscreen() {
  const d = document, el = d.documentElement;
  if (!d.fullscreenElement && !d.webkitFullscreenElement) {
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) { UI.toast('Fullscreen is not supported on this device. Try "Add to Home Screen".'); return; }
    const p = req.call(el);
    if (p && p.then) p.then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => UI.toast('Fullscreen was blocked by the browser.'));
  } else {
    const ex = d.exitFullscreen || d.webkitExitFullscreen;
    if (ex) ex.call(d);
  }
}

// A mistake in one part of the game must never stop the whole thing: each part of a frame runs on
// its own, and an error is reported once (on screen and in the console) while the game keeps going.
const FAULTS = new Map();
window.FH_ERRORS = [];
function loopFault(part, e) {
  const where = ((e && e.stack) || '').split('\n').map(s => s.match(/([\w-]+\.js):(\d+)/)).find(Boolean);
  const msg = `${(e && e.message) || e}${where ? ` (${where[1]}:${where[2]})` : ''}`;
  const n = (FAULTS.get(msg) || 0) + 1;
  FAULTS.set(msg, n);
  if (n > 1) return;
  console.error(`Fernhollow: error in ${part}:`, e);
  FH_ERRORS.push(`${part}: ${msg}`);
  try { UI.toast(`Something went wrong (${part}): ${msg}. The game kept running. If things act oddly, save and reload.`); } catch (err) { /* ignore */ }
}
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop); // first, so one bad frame can't stop the next
  const dt = clamp((now - last) / 1000, 0, 0.05) || 0;
  last = now;
  clock += dt;
  try { Input.poll(dt); } catch (e) { loopFault('input', e); }
  const q = Input.q.splice(0);
  for (const e of q) { try { if (UI.stack.length) UI.handle(e); else Game.handle(e); } catch (err) { loopFault(e.a, err); } }
  try {
    if (playing && !UI.blocking()) update(dt);
    if (playing) updateLids(dt); // chest lids keep animating while a chest's menu is open
    else titleCamera();
  } catch (e) { loopFault('update', e); }
  try { render(); } catch (e) {
    loopFault('drawing', e);
    // Drawing stopped half way: undo any leftover transforms and saved states
    if (ctx.reset) ctx.reset(); else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    ctx.imageSmoothingEnabled = false;
  }
  try { UI.updateHUD(); } catch (e) { loopFault('HUD', e); }
}

function boot() {
  if (matchMedia('(pointer: coarse)').matches) Input.mode = 'touch';
  buildStatic();
  SEAS = buildSeason(0);
  // Custom PNGs from assets/ load first, then the game starts
  loadSpriteFiles().then(start);
}
function start() {
  genWorld();
  UI.init();
  Input.init();
  resize();
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 200));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (playing && !UI.stack.length) UI.openPause();
      if (Sound.ctx) Sound.ctx.suspend();
    } else if (Sound.ctx) Sound.ctx.resume();
  });
  addEventListener('pagehide', () => { if (playing) saveGame(); });
  if (window.TEST_RANGE && typeof rangeStart === 'function') rangeStart(); // testrange.html
  else UI.openTitle();
  requestAnimationFrame(loop);
}
boot();
