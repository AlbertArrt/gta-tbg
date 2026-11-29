// WAKE-PARK
// Wyciąg linowy na Jeziorze Tarnobrzeskim: pętla na wodzie, rider na desce,
// skoki i triki. Własne proste bryły, kamera pościgowa, bez cudzych assetów.
const WAKE_SHORE = { x: -1160, z: 4050 };
const WAKE_LOOP = [[-1750, 3900], [-1380, 3900], [-1380, 4250], [-1750, 4250]];
const WAKE_TIME = 120;
const WAKE = { on: false, s: 0, side: 0, y: 0.45, vy: 0, air: false, spin: 0, pitch: 0, grab: false, score: 0, combo: 1, left: WAKE_TIME, lock: 0, grind: 0, paid: false, path: null, obs: [] };

function wakeBuildPath() {
  const seg = []; let total = 0;
  for (let i = 0; i < WAKE_LOOP.length; i++) {
    const a = WAKE_LOOP[i], b = WAKE_LOOP[(i + 1) % WAKE_LOOP.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    seg.push({ a, b, L, s0: total }); total += L;
  }
  WAKE.path = { seg, total };
}
function wakeAt(dist) {
  const P = WAKE.path; let s = ((dist % P.total) + P.total) % P.total;
  for (let i = 0; i < P.seg.length; i++) {
    const g = P.seg[i];
    if (s <= g.s0 + g.L || i === P.seg.length - 1) {
      const t = Math.min(1, (s - g.s0) / g.L);
      const x = g.a[0] + (g.b[0] - g.a[0]) * t, z = g.a[1] + (g.b[1] - g.a[1]) * t;
      const fx = (g.b[0] - g.a[0]) / g.L, fz = (g.b[1] - g.a[1]) / g.L;
      return { x, z, fx, fz, nx: -fz, nz: fx };
    }
  }
  return { x: WAKE_LOOP[0][0], z: WAKE_LOOP[0][1], fx: 1, fz: 0, nx: 0, nz: 1 };
}
function wakePos(dist, side) {
  const p = wakeAt(dist);
  return { x: p.x + p.nx * side, z: p.z + p.nz * side, h: Math.atan2(p.fx, p.fz), nx: p.nx, nz: p.nz, fx: p.fx, fz: p.fz };
}
function wakeAudit() {
  const bad = [];
  const P = WAKE.path;
  for (let s = 0; s < P.total; s += 20) {
    for (const side of [0, -7.5, 7.5]) {
      const p = wakePos(s, side);
      if (typeof waterAt !== 'function' || (waterAt(p.x, p.z) !== 'deep' && waterAt(p.x, p.z) !== 'shallow')) { bad.push({ s: Math.round(s), side, x: Math.round(p.x), z: Math.round(p.z) }); break; }
    }
  }
  if (typeof waterAt === 'function' && waterAt(WAKE_SHORE.x, WAKE_SHORE.z) === 'deep') bad.push({ why: 'brzeg', x: WAKE_SHORE.x, z: WAKE_SHORE.z });
  const jet = Math.hypot(WAKE_SHORE.x + 1792, WAKE_SHORE.z - 2364);
  WAKE.audit = { ok: bad.length === 0, bad: bad.slice(0, 6), n: bad.length, shore: jet };
  if (bad.length) console.warn('WAKE-PARK', WAKE.audit); else console.log('WAKE-PARK ok', Math.round(P.total), 'm');
  return WAKE.audit;
}
function wakeMast(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 8, 6), mkMat({ color: 0x2a211c }));
  pole.position.y = 4; g.add(pole);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 0.8), mkMat({ color: 0xf0c431 }));
  cap.position.y = 8; g.add(cap);
  g.position.set(x, 0, z); scene.add(g);
}
function wakeRiderMesh() {
  const g = new THREE.Group();
  const suit = mkMat({ color: 0x17657c }), skin = mkMat({ color: 0xf0c9a0 }), board = mkMat({ color: 0xf0c431 }), dark = mkMat({ color: 0x2a211c });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 1.25), board); deck.position.y = 0.08; g.add(deck); g.userData.board = deck;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.28), suit); body.position.y = 0.55; g.add(body); g.userData.body = body;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), skin); head.position.y = 0.98; g.add(head);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.08), suit); arm.position.set(0.16, 0.85, 0.05); g.add(arm);
  g.userData.handle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.06), dark);
  g.add(g.userData.handle);
  scene.add(g); return g;
}
function initWake() {
  wakeBuildPath();
  WAKE_LOOP.forEach(([x, z]) => wakeMast(x, z));
  wakeMast(-1565, 4075);
  const pts = [];
  for (let s = 0; s <= WAKE.path.total; s += 14) { const p = wakeAt(s); pts.push(p.x, 7.2, p.z); }
  const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: 0x2a211c }));
  scene.add(line); WAKE.cable = line;
  WAKE.carrier = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.7), mkMat({ color: 0xe8503a })); scene.add(WAKE.carrier);
  WAKE.rider = wakeRiderMesh();
  const obst = [
    { id: 'k1', kind: 'kicker', s: 160, side: 0 },
    { id: 'box', kind: 'box', s: 420, side: 4.2 },
    { id: 'k2', kind: 'kicker', s: 700, side: -2 },
    { id: 'rail', kind: 'rail', s: 980, side: -4.2 },
  ];
  const yel = mkMat({ color: 0xf0c431 }), dark = mkMat({ color: 0x2a211c });
  for (const o of obst) {
    const p = wakePos(o.s, o.side);
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = p.h;
    if (o.kind === 'kicker') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 2.4), yel); m.position.y = 0.35; m.rotation.x = -0.35; g.add(m);
    } else if (o.kind === 'box') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 1.6), dark); m.position.y = 0.28; g.add(m);
    } else {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 3.2), dark); m.position.y = 0.4; g.add(m);
    }
    scene.add(g); o.mesh = g; o.used = false; WAKE.obs.push(o);
  }
  const hud = document.createElement('div'); hud.id = 'wakeHud'; hud.className = 'hidden'; document.body.appendChild(hud); WAKE.hud = hud;
  if (W.travel && !W.travel.some((t) => String(t[0]).includes('Wake Park'))) W.travel.splice(3, 0, ['Wake Park TBG', WAKE_SHORE.x, WAKE_SHORE.z]);
  wakeAudit();
  window.__wake = WAKE;
}
function wakeNear() { return G.mode === 'foot' && Math.hypot(player.x - WAKE_SHORE.x, player.z - WAKE_SHORE.z) < 6; }
function wakeHint() {
  if (G.mode === 'wake') return '';
  if (!wakeNear()) return '';
  return (padOn() ? '△' : isTouch ? 'Dotknij' : 'E') + ': Wake Park TBG';
}
function wakeAction() {
  if (G.mode !== 'foot' || !wakeNear()) return false;
  wakeStart(); return true;
}
function wakeStart() {
  WAKE.on = true; WAKE.s = 0; WAKE.side = 0; WAKE.y = 0.45; WAKE.vy = 0; WAKE.air = false;
  WAKE.spin = 0; WAKE.pitch = 0; WAKE.grab = false; WAKE.score = 0; WAKE.combo = 1; WAKE.left = WAKE_TIME; WAKE.lock = 0; WAKE.grind = 0; WAKE.paid = false;
  for (const o of WAKE.obs) o.used = false;
  G.mode = 'wake'; player.mesh.visible = false;
  $('touch').classList.add('wake');
  WAKE.hud.classList.remove('hidden');
  toast('Wyciąg rusza. Lewo/prawo, SKOK, w powietrzu CHWYT. 2 minuty.', 2400);
}
function wakeExit() {
  if (!WAKE.paid && WAKE.score > 0) wakeBank();
  WAKE.on = false;
  const x = WAKE_SHORE.x, z = WAKE_SHORE.z;
  player.x = x; player.z = z; player.y = groundH(x, z); player.h = Math.PI / 2; player.vy = 0; player.onGround = true;
  player.mesh.visible = true; player.mesh.position.set(x, player.y, z); player.mesh.rotation.set(0, player.h, 0);
  G.mode = 'foot'; G.yaw = player.h; G.pitch = -0.22;
  $('touch').classList.remove('wake');
  WAKE.hud.classList.add('hidden');
  if (WAKE.rider) WAKE.rider.visible = false;
  toast('Jesteś na brzegu Wake Parku.', 1400);
  return true;
}
function wakeBank() {
  WAKE.paid = true;
  const cash = Math.max(0, Math.round(WAKE.score / 25));
  if (!SAVE.stats) SAVE.stats = {};
  if (!SAVE.best) SAVE.best = {};
  SAVE.stats.wakeBest = Math.max(SAVE.stats.wakeBest | 0, Math.round(WAKE.score));
  SAVE.best.wake = SAVE.stats.wakeBest;
  if (cash) addMoney(cash, 'wake park'); else saveGame();
  banner('KONIEC SESJI\n' + Math.round(WAKE.score) + ' pkt  +' + cash + ' zł', 'pass', 2800);
  if (typeof checkAchievements === 'function') checkAchievements();
}
function wakePop(text) {
  let el = $('wakePop');
  if (!el) { el = document.createElement('div'); el.id = 'wakePop'; document.body.appendChild(el); }
  el.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
function wakeAward(name, pts) {
  const gain = Math.round(pts * WAKE.combo);
  WAKE.score += gain; WAKE.combo = Math.min(8, WAKE.combo + 1);
  if (!SAVE.stats) SAVE.stats = {};
  SAVE.stats.wakeTricks = (SAVE.stats.wakeTricks | 0) + 1;
  wakePop(name + '  +' + gain);
  if (typeof checkAchievements === 'function') checkAchievements();
}
function wakeFall() {
  WAKE.air = false; WAKE.y = 0.45; WAKE.vy = 0; WAKE.spin = 0; WAKE.pitch = 0; WAKE.grab = false; WAKE.combo = 1; WAKE.lock = 0.7; WAKE.grind = 0;
  wakePop('UPADEK');
}
function wakeHud() {
  if (!WAKE.hud) return;
  const t = Math.max(0, WAKE.left);
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  WAKE.hud.textContent = 'Czas ' + m + ':' + String(s).padStart(2, '0') + ' · ' + Math.round(WAKE.score) + ' pkt · x' + WAKE.combo;
}
function updateWake(dt) {
  if (!WAKE.on) return;
  if (!WAKE.paid) {
    WAKE.left -= dt;
    if (WAKE.left <= 0) { WAKE.left = 0; wakeBank(); }
  }
  if (WAKE.lock > 0) WAKE.lock -= dt;
  const speed = WAKE.paid ? 0 : 13.5;
  WAKE.s += speed * dt;
  const { f, s } = inputAxes();
  let sideIn = s;
  if (G.touch.jon) sideIn = G.touch.jx;
  if (G.pad && G.pad.on && G.pad.jx) sideIn = G.pad.jx;
  if (!WAKE.air && WAKE.lock <= 0) WAKE.side = Math.max(-7.5, Math.min(7.5, WAKE.side + sideIn * dt * 7));
  const jump = G.keys.has('Space') || G.touch.wakeJump || G.touch.jump;
  G.touch.wakeJump = false; G.touch.jump = false;
  const p = wakePos(WAKE.s, WAKE.side);
  let kicked = false;
  for (const o of WAKE.obs) {
    let ds = WAKE.s - o.s; ds = ((ds % WAKE.path.total) + WAKE.path.total) % WAKE.path.total; if (ds > WAKE.path.total / 2) ds -= WAKE.path.total;
    const near = Math.abs(ds) < 7 && Math.abs(WAKE.side - o.side) < (o.kind === 'kicker' ? 3 : 1.5);
    if (o.kind === 'kicker' && near && !WAKE.air && jump) { WAKE.air = true; WAKE.vy = 8.5; kicked = true; }
    if (o.kind === 'box' && near && !o.used && !WAKE.air) { o.used = true; wakeAward('SKRZYNKA', 150); }
    if (o.kind === 'rail') {
      if (near && !WAKE.air) { WAKE.grind += dt; if (WAKE.grind > 0.55 && !o.used) { o.used = true; if (!SAVE.stats) SAVE.stats = {}; SAVE.stats.wakeRail = 1; wakeAward('SZYNA', 400); } }
      else { WAKE.grind = 0; if (Math.abs(ds) > 12) o.used = false; }
    } else if (!near && Math.abs(ds) > 14) o.used = false;
  }
  if (!kicked && jump && !WAKE.air && WAKE.lock <= 0 && !WAKE.paid) { WAKE.air = true; WAKE.vy = 6.2; WAKE.spin = 0; WAKE.pitch = 0; WAKE.grab = false; }
  if (WAKE.air) {
    WAKE.vy -= 13 * dt; WAKE.y += WAKE.vy * dt;
    WAKE.spin += -sideIn * dt * 4.2;
    WAKE.pitch += -f * dt * 3.4;
    if (G.touch.wakeGrab || G.keys.has('KeyF')) WAKE.grab = true;
    if (WAKE.y <= 0.45) {
      WAKE.y = 0.45; WAKE.air = false;
      const spinDeg = Math.abs(WAKE.spin) * 180 / Math.PI;
      const flat = Math.abs(Math.atan2(Math.sin(WAKE.pitch), Math.cos(WAKE.pitch))) < 0.7;
      if (!flat) wakeFall();
      else if (WAKE.lock <= 0) {
        let name = '', pts = 40;
        if (spinDeg >= 500) { name = '540'; pts = 450; if (!SAVE.stats) SAVE.stats = {}; SAVE.stats.wake360 = 1; }
        else if (spinDeg >= 300) { name = '360'; pts = 250; if (!SAVE.stats) SAVE.stats = {}; SAVE.stats.wake360 = 1; }
        else if (spinDeg >= 140) { name = '180'; pts = 100; }
        if (Math.abs(WAKE.pitch) > 2.2) { name = (name ? name + ' ' : '') + 'SALTO'; pts += 300; }
        if (WAKE.grab) { name = (name ? name + ' ' : '') + 'CHWYT'; pts += 80; }
        if (name) wakeAward(name, pts);
      }
      WAKE.spin = 0; WAKE.pitch = 0; WAKE.grab = false;
    }
  }
  const cpos = wakeAt(WAKE.s);
  const rp = wakePos(WAKE.s, WAKE.side);
  WAKE.x = rp.x; WAKE.z = rp.z; WAKE.h = rp.h; WAKE.yaw = rp.h;
  player.x = rp.x; player.z = rp.z;
  WAKE.carrier.position.set(cpos.x, 7.1, cpos.z);
  const rider = WAKE.rider; rider.visible = true;
  rider.position.set(rp.x, WAKE.y, rp.z);
  rider.rotation.y = rp.h + (WAKE.air ? WAKE.spin : 0);
  rider.rotation.z = WAKE.air ? 0 : -WAKE.side * 0.06;
  rider.rotation.x = WAKE.air ? WAKE.pitch : 0;
  if (rider.userData.body) rider.userData.body.position.y = WAKE.air ? 0.62 : 0.5;
  if (Math.abs(sideIn) > 0.35 && !WAKE.air && typeof emitPart === 'function' && typeof DRV !== 'undefined' && DRV.sparks && Math.random() < dt * 8) {
    emitPart(DRV.sparks, rp.x, 0.3, rp.z, rp.nx * sideIn * 2, 0.8, rp.nz * sideIn * 2, 0.16, 0.15, 0.04, '#e7fbff', 0.65, 5, 0.5);
  }
  wakeHud();
}
function wakeJournalCard() {
  const card = document.createElement('div'); card.className = 'jCard';
  const h = document.createElement('b'); h.textContent = 'Wake Park TBG'; card.appendChild(h);
  const who = document.createElement('div'); who.className = 'jWho'; who.textContent = 'Wyciąg na Jeziorze Tarnobrzeskim'; card.appendChild(who);
  const best = SAVE.stats && SAVE.stats.wakeBest;
  const rec = document.createElement('div'); rec.className = 'jPay'; rec.textContent = best ? 'Rekord ' + best + ' pkt' : 'Sesja 2:00'; card.appendChild(rec);
  const p = document.createElement('p'); p.textContent = 'Lina ciągnie deskę. Lewo i prawo, SKOK z progu, w powietrzu obrót, salto i CHWYT. Szyna daje szlif.'; card.appendChild(p);
  const btns = document.createElement('div'); btns.className = 'jBtns';
  const gps = document.createElement('button'); gps.type = 'button'; gps.textContent = 'GPS';
  gps.onclick = () => { navSet(WAKE_SHORE.x, WAKE_SHORE.z, 'Wake Park TBG', { src: 'place' }); closeJournal(); toast('GPS: Wake Park TBG', 1400); };
  btns.appendChild(gps); card.appendChild(btns);
  return card;
}
function drawWakeMinimap(g, sc) {
  g.save(); g.translate(WAKE_SHORE.x, WAKE_SHORE.z);
  g.fillStyle = '#e8503a'; g.strokeStyle = '#2a211c'; g.lineWidth = 2 / sc;
  g.beginPath(); g.arc(0, 0, 7 / sc, 0, 7); g.fill(); g.stroke();
  g.restore();
}
