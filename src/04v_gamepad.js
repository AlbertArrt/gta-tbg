
// ======================= PAD – Gamepad API (mapowanie „standard”) =======================
// Kontroler (np. DualShock 3 / DualSense / Xbox) jest odpytywany co klatkę z loop() przez padPoll().
//  - gałki, spusty i krzyżak: wartości analogowe w G.pad (czytają je inputAxes() i updateCar())
//  - przyciski: zamieniane na te same zdarzenia klawiatury co w grze na komputerze (Space, Shift, E, M, Esc…),
//    więc menu, garaż, dialogi, radio i mapa działają bez żadnych wyjątków
//  - dotykowe przyciski znikają, gdy pad jest podłączony (body.pad)
// Układ „standard”: 0 ✕/A, 1 ○/B, 2 □/X, 3 △/Y, 4 L1, 5 R1, 6 L2, 7 R2, 8 Select, 9 Start, 10 L3, 11 R3, 12–15 krzyżak.
const PADCFG = { dead: 0.2, trig: 0.06, lookYaw: 900, lookPitch: 560, aimSpeed: 1.5 };
const PADS = { prevBtn: [], keys: new Set(), id: '', std: false, ctx: '', mask: new Set() };
const PADLBL = { act: '△' };
function padOn() { return !!(G.pad && G.pad.on); }
// nazwa przycisku akcji w podpowiedziach: pad △, telefon AKCJA (itp.), komputer E
function actName(touchWord, kbWord) {
  const touch = !touchWord || touchWord === 'AKCJA' ? txt('AKCJA', 'ACTION') : touchWord;
  return padOn() ? '△' : (isTouch ? touch : (kbWord || 'E'));
}
function padDead(x, y) { // martwa strefa radialna z płynnym startem
  const m = Math.hypot(x, y); if (m < PADCFG.dead) return [0, 0];
  const k = Math.min(1, (m - PADCFG.dead) / (1 - PADCFG.dead)) / m; return [x * k, y * k];
}
function padPick() {
  const list = navigator.getGamepads ? navigator.getGamepads() : [];
  let best = null;
  for (const gp of list) {
    if (!gp || !gp.connected || !gp.buttons || gp.buttons.length < 12 || gp.axes.length < 2) continue;
    if (!best || (gp.mapping === 'standard' && best.mapping !== 'standard')) best = gp;
  }
  return best;
}
function padKey(code, down) {
  try { window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true, cancelable: true })); } catch (e) { /* ignore */ }
}
function padReleaseAll() { for (const c of PADS.keys) padKey(c, false); PADS.keys.clear(); }
function padSetOn(on, gp) {
  const was = G.pad.on; G.pad.on = on;
  document.body.classList.toggle('pad', on);
  if (on && !was) {
    PADS.id = gp.id; PADS.std = gp.mapping === 'standard';
    if (typeof touchReset === 'function') touchReset();
    toast(txt('🎮 Pad podłączony: ', '🎮 Controller connected: ') + String(gp.id).replace(/\(.*$/, '').trim().slice(0, 36) + (PADS.std ? '' : txt(' (układ niestandardowy)', ' (non-standard layout)')), 2600);
  } else if (!on && was) {
    padReleaseAll(); G.pad.jx = G.pad.jy = G.pad.rx = G.pad.ry = G.pad.lt = G.pad.rt = 0; PADS.prevBtn = [];
    toast(txt('🎮 Pad odłączony – wracają przyciski dotykowe', '🎮 Controller disconnected – touch buttons are back'), 2200);
  }
}
function padUiOpen() { return !!(G.dialogOpen || G.journalOpen || G.inRange || G.inGarage || G.tutor || G.mapOpen || (typeof POL !== 'undefined' && POL.shop)); }
function padMenuOpen() { const m = $('menu'); return !!(m && !m.classList.contains('hidden')); }
function padPoll(rawDt) {
  const gp = padPick();
  if (!gp) { if (G.pad.on) padSetOn(false); return; }
  if (!G.pad.on) padSetOn(true, gp);
  const dt = Math.min(0.05, rawDt || 0.016);
  const raw = (i) => { const x = gp.buttons[i]; return !!(x && (x.pressed || x.value > 0.5)); };
  const v = (i) => { const x = gp.buttons[i]; return x ? x.value : 0; };
  // zmiana kontekstu (gra ↔ okno ↔ menu): przyciski trzymane w tej chwili są ignorowane do puszczenia,
  // żeby np. △, które otworzyło dialog, od razu go nie zatwierdziło
  const ui = padUiOpen(), menu = padMenuOpen();
  const ctx = menu ? 'menu' : G.inRange ? 'range' : ui ? 'ui' + (G.inGarage ? 'g' : G.dialogOpen ? 'd' : G.tutor ? 't' : G.journalOpen ? 'j' : G.mapOpen ? 'm' : 's') : 'game';
  if (ctx !== PADS.ctx) { PADS.ctx = ctx; for (let i = 0; i < gp.buttons.length; i++) if (raw(i)) PADS.mask.add(i); }
  for (const i of [...PADS.mask]) if (!raw(i)) PADS.mask.delete(i);
  const b = (i) => raw(i) && !PADS.mask.has(i);
  const prev = PADS.prevBtn, edge = (i) => b(i) && !prev[i];
  const [lx, ly] = padDead(gp.axes[0] || 0, gp.axes[1] || 0);
  const [rx, ry] = padDead(gp.axes[2] || 0, gp.axes[3] || 0);
  const dx = (b(15) ? 1 : 0) - (b(14) ? 1 : 0), dy = (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
  let jx = lx + dx, jy = ly + dy; const jm = Math.hypot(jx, jy); if (jm > 1) { jx /= jm; jy /= jm; }
  const P = G.pad;
  P.jx = jx; P.jy = jy; P.rx = rx; P.ry = ry;
  P.lt = v(6) > PADCFG.trig ? v(6) : 0; P.rt = v(7) > PADCFG.trig ? v(7) : 0;

  const want = new Set();
  if (menu) {
    // menu główne / pauza: ✕ albo Start wznawia grę
    if (edge(0) || edge(9)) { const s = $('btnStart'); if (s) s.click(); }
  } else if (G.inRange) {
    // strzelnica: celownik gałką, strzał ✕ / R1 / R2, △ lub ○ wychodzi
    const R = typeof RANGE !== 'undefined' ? RANGE : null;
    if (R && R.phase !== 'done') {
      const ax = Math.abs(rx) > Math.abs(lx) ? rx : lx, ay = Math.abs(ry) > Math.abs(ly) ? ry : ly;
      R.ax = clamp(R.ax + ax * PADCFG.aimSpeed * dt, -0.82, 0.82); R.ay = clamp(R.ay - ay * PADCFG.aimSpeed * dt, -0.62, 0.48);
      if (typeof rangeHud === 'function') rangeHud();
      if (edge(0) || edge(5) || (P.rt > 0.5 && !prev[7] && !PADS.mask.has(7))) rangeFire();
    } else if (R) { if (edge(0) && $('rangeAgain')) $('rangeAgain').click(); if (edge(1) && $('rangeLeave')) $('rangeLeave').click(); }
    if (b(3) || b(1)) want.add(b(1) ? 'Escape' : 'KeyE');
  } else if (ui) {
    // okna: dialog, dziennik, mapa, garaż, lakiernia, samouczek
    const shop = typeof POL !== 'undefined' && POL.shop;
    if (G.inGarage) {
      if (b(3)) want.add('KeyE'); if (b(1)) want.add('Escape');
      const tabs = ['mine', 'shop', 'tune', 'paint']; const ti = Math.max(0, tabs.indexOf(typeof GAR !== 'undefined' ? GAR.tab : 'mine'));
      if (edge(4)) want.add('Digit' + (Math.max(0, ti - 1) + 1)); if (edge(5)) want.add('Digit' + (Math.min(3, ti + 1) + 1));
    } else if (shop) {
      if (b(0)) want.add('Digit1'); if (b(2)) want.add('Digit2'); if (b(1)) want.add('Escape');
    } else if (G.tutor) {
      if (b(0) || b(3)) want.add('Enter'); if (b(1) || b(9)) want.add('Escape');
    } else if (G.dialogOpen) {
      if (b(0) || b(3)) want.add('Enter'); if (b(1)) want.add('Escape');
    } else if (G.journalOpen) {
      if (b(1) || b(2) || b(3)) want.add('KeyJ');
    } else if (G.mapOpen) {
      if (b(1) || b(8) || b(9)) want.add('KeyM');
    }
    if (G.inGarage || G.tutor) { // lewo / prawo: krzyżak albo gałka
      if (dx < 0 || lx < -0.6) want.add('ArrowLeft'); if (dx > 0 || lx > 0.6) want.add('ArrowRight');
    }
  } else {
    // zwykła gra: te same klawisze co na komputerze
    if (b(0)) want.add('Space');                    // ✕ skok / hamulec ręczny (drift)
    if (b(1) || b(10)) want.add('ShiftLeft');       // ○ lub L3: bieg / nitro
    if (b(2)) want.add('KeyJ');                     // □ dziennik misji
    if (b(3)) want.add('KeyE');                     // △ wsiądź / wysiądź / akcja
    if (G.mode === 'foot' && typeof MELEE !== 'undefined') { // KICK-REMOVED: L1 z powrotem radio, R1 cios, L2 unik, R2 blok
      if (b(4)) want.add('KeyQ'); if (b(5)) MELEE.reqPunch = 1; if (b(7)) MELEE.holdBlock = 1; else MELEE.holdBlock = 0; if (b(6) && !PADS.prevBtn[6]) MELEE.reqDodge = 1;
    } else { if (b(4)) want.add('KeyQ'); if (b(5)) want.add('KeyR'); } // L1 / R1 radio
    if (b(8)) want.add('KeyM');                     // Select: mapa
    if (b(9)) want.add('Escape');                   // Start: pauza
    if (b(11)) want.add('KeyC');                    // R3: kamera (zbliżenie)
    // prawa gałka: kamera
    if (G.started && !G.paused && (rx || ry)) {
      const cx = rx * Math.abs(rx), cy = ry * Math.abs(ry);
      look(cx * PADCFG.lookYaw * dt, cy * PADCFG.lookPitch * dt);
    }
  }
  for (const c of want) if (!PADS.keys.has(c)) { PADS.keys.add(c); padKey(c, true); }
  for (const c of [...PADS.keys]) if (!want.has(c)) { PADS.keys.delete(c); padKey(c, false); }
  PADS.prevBtn = gp.buttons.map((x, i) => b(i));
}
addEventListener('gamepadconnected', () => { /* Chrome ujawnia pada dopiero po naciśnięciu przycisku – padPoll() go wtedy wykryje */ });
addEventListener('gamepaddisconnected', () => { if (G.pad.on && !padPick()) padSetOn(false); });
addEventListener('blur', () => { PADS.keys.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) PADS.keys.clear(); });
