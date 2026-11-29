// WAKE-PARK
// Wyciąg linowy na Jeziorze Tarnobrzeskim: pętla na wodzie, rider na desce,
// skoki i triki. Własne proste bryły, kamera pościgowa, bez cudzych assetów.
const WAKE_SHORE = { x: -1160, z: 4050 };
const WAKE_LOOP = [[-1590, 4014], [-1490, 4014], [-1490, 4066], [-1590, 4066]];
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
  const yel = mkMat({ color: 0xffd23a }), red = mkMat({ color: 0xe23b2f });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 13, 6), yel);
  pole.position.y = 6.5; g.add(pole);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.1, 6), red);
  band.position.y = 9.2; g.add(band);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 1.6), red);
  cap.position.y = 13.1; g.add(cap);
  g.position.set(x, 0, z); scene.add(g);
}
function wakeRiderMesh() {
  const g = comicFig({ shirt: 0x14708a, pants: 0x243056, cap: 0xf6c431, skin: 0xf0c9a0 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 1.55), comicMat(0xffd23a));
  deck.position.y = 0.08; g.add(deck); g.userData.board = deck;
  if (TOON) { addHdir(deck.geometry); const hl = new THREE.Mesh(deck.geometry, hullMats().small); hl.castShadow = false; deck.add(hl); }
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 1.58), comicMat(0xe23b2f)); stripe.position.y = 0.12; g.add(stripe);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.06, 0.06), comicMat(0x241c16));
  handle.position.set(0, 1.02, 0.4); g.add(handle); g.userData.handle = handle;
  g.userData.head.rotation.y = 1.15;
  scene.add(g); return g;
}
function wakeRope(mesh, ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz) || 0.01;
  mesh.scale.set(1, len, 1);
  mesh.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  mesh.quaternion.setFromUnitVectors(WAKE.up, WAKE.dir.set(dx / len, dy / len, dz / len));
}
function initWake() {
  wakeBuildPath();
  WAKE.up = new THREE.Vector3(0, 1, 0); WAKE.dir = new THREE.Vector3();
  WAKE_LOOP.forEach(([x, z]) => wakeMast(x, z));
  wakeMast((WAKE_LOOP[2][0] + WAKE_LOOP[3][0]) / 2, WAKE_LOOP[2][1]);
  const curvePts = [];
  for (let s = 0; s < WAKE.path.total; s += 8) { const p = wakeAt(s); curvePts.push(new THREE.Vector3(p.x, 12.4, p.z)); }
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts, true), 64, 0.14, 5, true), mkMat({ color: 0x1c1c1c }));
  scene.add(tube); WAKE.cable = tube;
  WAKE.carrier = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 1.5), mkMat({ color: 0xe23b2f })); scene.add(WAKE.carrier);
  WAKE.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 4), mkMat({ color: 0x2a211c })); scene.add(WAKE.rope);
  WAKE.rider = wakeRiderMesh();
  const dash = new THREE.BoxGeometry(0.15, 0.04, 1.6);
  WAKE.waves = new THREE.InstancedMesh(dash, new THREE.MeshBasicMaterial({ color: 0x0c6284 }), 36);
  WAKE.waves.frustumCulled = false; scene.add(WAKE.waves); WAKE._d = new THREE.Object3D();
  const tree = mkMat({ color: 0x2f8a3a }), trunk = mkMat({ color: 0x6b4423 });
  for (let i = 0; i < 9; i++) {
    const x = -1135, z = 3988 + i * 16;
    if (typeof waterAt === 'function' && waterAt(x, z) === 'deep') continue;
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.4, 5), trunk); t.position.y = 0.7; g.add(t);
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 6), tree); c.position.y = 2.6; g.add(c);
    g.position.set(x, 0, z); scene.add(g);
  }
  const lap = WAKE.path.total;
  const obst = [
    { id: 'k1', kind: 'kicker', s: lap * 0.16, side: 0 },
    { id: 'box', kind: 'box', s: lap * 0.4, side: 2.4 },
    { id: 'k2', kind: 'kicker', s: lap * 0.62, side: -1.2 },
    { id: 'rail', kind: 'rail', s: lap * 0.82, side: -2.4 },
  ];
  const yel = mkMat({ color: 0xffd23a }), dark = mkMat({ color: 0x241c16 }), red = mkMat({ color: 0xe23b2f }), arrowM = new THREE.MeshBasicMaterial({ color: 0xfff36a });
  for (const o of obst) {
    const p = wakePos(o.s, o.side);
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = p.h;
    if (o.kind === 'kicker') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.35, 4.2), yel); m.position.y = 0.55; m.rotation.x = -0.42; g.add(m);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.2, 0.45), dark); stripe.position.set(0, 0.9, 0.4); g.add(stripe);
    } else if (o.kind === 'box') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 2.8), red); m.position.y = 0.58; g.add(m);
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 2.9), yel); top.position.y = 1.2; g.add(top);
    } else {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 7.5), dark); m.position.y = 0.7; g.add(m);
      const shine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 7.6), yel); shine.position.y = 1.02; g.add(shine);
    }
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.3, 4), arrowM); arrow.position.y = o.kind === 'rail' ? 2.6 : 3.1; g.add(arrow); o.arrow = arrow;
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
  WAKE.on = true; WAKE.s = WAKE.path.total * 0.08; WAKE.side = 0; WAKE.y = 0.45; WAKE.vy = 0; WAKE.air = false;
  WAKE.spin = 0; WAKE.pitch = 0; WAKE.grab = false; WAKE.score = 0; WAKE.combo = 1; WAKE.left = WAKE_TIME; WAKE.lock = 0; WAKE.grind = 0; WAKE.paid = false;
  for (const o of WAKE.obs) o.used = false;
  G.mode = 'wake'; player.mesh.visible = false;
  $('touch').classList.add('wake');
  WAKE.hud.classList.remove('hidden');
  if (typeof hideNewsToast === 'function') hideNewsToast();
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
    const near = Math.abs(ds) < (o.kind === 'kicker' ? 9 : 6) && Math.abs(WAKE.side - o.side) < (o.kind === 'kicker' ? 3.2 : 1.8);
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
      const wasAir = WAKE.air;
      WAKE.y = 0.45; WAKE.air = false;
      if (wasAir) WAKE.splash = 8;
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
  const cpos = wakeAt(WAKE.s + 8);
  const rp = wakePos(WAKE.s, WAKE.side);
  WAKE.x = rp.x; WAKE.z = rp.z; WAKE.h = rp.h; WAKE.yaw = rp.h;
  player.x = rp.x; player.z = rp.z;
  WAKE.carrier.position.set(cpos.x, 12.2, cpos.z);
  const rider = WAKE.rider; rider.visible = true;
  rider.position.set(rp.x, WAKE.y, rp.z);
  rider.rotation.y = rp.h + (WAKE.air ? WAKE.spin : 0);
  rider.rotation.z = WAKE.air ? Math.sin(WAKE.spin) * 0.15 : -Math.max(-0.28, Math.min(0.28, WAKE.side * 0.04));
  rider.rotation.x = WAKE.air ? WAKE.pitch : 0;
  const u = rider.userData;
  if (u.legL) {
    let crouch = false;
    if (!WAKE.air) {
      const tot = WAKE.path.total;
      for (const o of WAKE.obs) {
        if (o.kind !== 'kicker') continue;
        let ds = o.s - WAKE.s; ds = ((ds % tot) + tot) % tot;
        if (ds > 0 && ds < 16) crouch = true;
      }
    }
    const grab = WAKE.air && !!WAKE.grab;
    u.legL.rotation.x = u.legR.rotation.x = crouch ? 1.2 : (WAKE.air ? 0.25 : 0.62);
    u.body.position.y = crouch ? -0.14 : 0;
    u.body.rotation.z = WAKE.air ? 0 : Math.max(-0.35, Math.min(0.35, -WAKE.side * 0.05));
    u.armL.rotation.x = grab ? -0.35 : -1.05;
    u.armR.rotation.x = grab ? -0.1 : -1.05;
    u.armR.rotation.z = grab ? -1.2 : 0;
    u.armL.rotation.z = 0;
  }
  rider.updateMatrixWorld();
  if (rider.userData.handle && WAKE.rope) {
    if (!WAKE.hand) WAKE.hand = new THREE.Vector3();
    rider.userData.handle.getWorldPosition(WAKE.hand);
    wakeRope(WAKE.rope, WAKE.hand.x, WAKE.hand.y, WAKE.hand.z, cpos.x, 12.15, cpos.z);
  }
  if (WAKE.waves) {
    const dummy = WAKE._d, step = 6.5, ox = (WAKE.s * 2.2) % step;
    for (let i = 0; i < 36; i++) {
      const gx = (i % 6) - 2.5, gz = Math.floor(i / 6) - 1;
      const lx = gx * step, lz = gz * step + ox;
      dummy.position.set(rp.x + rp.nx * lx + rp.fx * lz, 0.07, rp.z + rp.nz * lx + rp.fz * lz);
      dummy.rotation.set(0, rp.h, 0); dummy.scale.set(1, 1, 0.7 + ((i * 3) % 5) * 0.12);
      dummy.updateMatrix(); WAKE.waves.setMatrixAt(i, dummy.matrix);
    }
    WAKE.waves.instanceMatrix.needsUpdate = true;
  }
  for (const o of WAKE.obs) if (o.arrow) o.arrow.position.y = (o.kind === 'rail' ? 2.5 : 2.9) + Math.sin(performance.now() * 0.006 + o.s) * 0.25;
  if (typeof foamPuff === 'function') {
    WAKE.foamT = (WAKE.foamT || 0) + dt;
    if (!WAKE.air && WAKE.foamT > (Math.abs(sideIn) > 0.15 ? 0.05 : 0.09)) {
      WAKE.foamT = 0;
      const wing = sideIn || 0.2;
      foamPuff(rp.x - rp.fx * 0.7 + rp.nx * wing * 0.35, rp.z - rp.fz * 0.7 + rp.nz * wing * 0.35, Math.abs(sideIn) > 0.15 ? 1.15 : 0.7, 0.7, rp.nx * wing * 0.7 - rp.fx * 0.4, rp.nz * wing * 0.7 - rp.fz * 0.4);
    }
    if (WAKE.splash > 0) {
      const w = (WAKE.splash % 2 ? 1 : -1) * (0.3 + WAKE.splash * 0.12);
      foamPuff(rp.x + rp.nx * w, rp.z + rp.nz * w, 1.1, 0.7, rp.nx * w, rp.nz * w);
      WAKE.splash--;
    }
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
