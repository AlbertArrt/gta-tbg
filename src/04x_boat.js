// BOAT-RACE
// Wyścig motorówek po jeziorze: łódź tylko na wodzie, boje, dwaj rywale.
// Bez świata pod wodą. Kamera pościgowa. Własne proste bryły.
const BOAT_JETTY = { x: -1792, z: 2364 };
const BOAT_START = { x: -1792, z: 2488, h: 0 };
const BOAT_BUOYS = [[-1860, 2700], [-2200, 3080], [-1860, 3460], [-1520, 3080]];
const BOAT_LAPS = 2;
const BOAT = { on: false, x: BOAT_START.x, z: BOAT_START.z, h: 0, v: 0, y: 0.35, lap: 0, i: 0, t0: 0, done: false, beach: 0, mesh: null, rivals: [], buoys: [], hud: null, audit: null };

function boatWet(x, z) {
  if (typeof waterAt !== 'function') return false;
  const w = waterAt(x, z);
  return w === 'deep' || w === 'shallow';
}
function boatAudit() {
  const bad = [];
  for (let i = 0; i < BOAT_BUOYS.length; i++) {
    const [x, z] = BOAT_BUOYS[i];
    if (!boatWet(x, z)) bad.push({ i, x, z, why: 'sucha' });
    const n = BOAT_BUOYS[(i + 1) % BOAT_BUOYS.length];
    const L = Math.hypot(n[0] - x, n[1] - z), steps = Math.max(1, Math.ceil(L / 24));
    for (let s = 1; s < steps; s++) {
      const px = x + (n[0] - x) * (s / steps), pz = z + (n[1] - z) * (s / steps);
      if (!boatWet(px, pz)) { bad.push({ i, x: Math.round(px), z: Math.round(pz), why: 'przerwa' }); break; }
    }
  }
  if (!boatWet(BOAT_START.x, BOAT_START.z)) bad.push({ i: 'start', x: BOAT_START.x, z: BOAT_START.z, why: 'start' });
  BOAT.audit = { ok: bad.length === 0, bad, n: BOAT_BUOYS.length };
  if (bad.length) console.warn('BOAT-RACE', bad); else console.log('BOAT-RACE ok', BOAT_BUOYS.length);
  return BOAT.audit;
}
// COMIC-RIDERS: miękka piana (wspólna tekstura, pula bez alokacji na klatkę).
const FOAM_N = 120;
const FOAM = { i: 0, parts: null, mesh: null, dummy: null, last: null };
function initFoam() {
  const c = document.createElement('canvas'); c.width = c.height = 48;
  const ctx = c.getContext('2d');
  const grd = ctx.createRadialGradient(24, 24, 1, 24, 24, 23);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, 48, 48);
  const tex = new THREE.CanvasTexture(c); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85 });
  FOAM.mesh = new THREE.InstancedMesh(geo, mat, FOAM_N);
  FOAM.mesh.frustumCulled = false; FOAM.mesh.castShadow = false; scene.add(FOAM.mesh);
  FOAM.dummy = new THREE.Object3D();
  FOAM.parts = [];
  for (let i = 0; i < FOAM_N; i++) FOAM.parts.push({ x: 0, z: 0, s0: 0.4, life: 0, max: 1, vx: 0, vz: 0, on: 0 });
  FOAM.last = [{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }];
  const z = new THREE.Matrix4().makeScale(0.001, 0.001, 0.001);
  for (let i = 0; i < FOAM_N; i++) FOAM.mesh.setMatrixAt(i, z);
}
function foamPuff(x, z, size, life, vx, vz) {
  if (!FOAM.parts) return;
  const p = FOAM.parts[FOAM.i]; FOAM.i = (FOAM.i + 1) % FOAM_N;
  p.x = x; p.z = z; p.s0 = size; p.life = life; p.max = life; p.vx = vx || 0; p.vz = vz || 0; p.on = 1;
}
function foamTick(dt) {
  if (!FOAM.mesh) return;
  const d = FOAM.dummy;
  for (let i = 0; i < FOAM_N; i++) {
    const p = FOAM.parts[i];
    if (p.on) { p.life -= dt; p.x += p.vx * dt; p.z += p.vz * dt; if (p.life <= 0) p.on = 0; }
    const k = p.on ? p.life / p.max : 0;
    const sc = p.on ? p.s0 * (0.4 + (1 - k) * 1.15) * Math.max(k, 0.02) : 0.001;
    d.position.set(p.x, 0.14, p.z); d.scale.set(sc, 1, sc * 0.7); d.rotation.set(0, 0, 0); d.updateMatrix();
    FOAM.mesh.setMatrixAt(i, d.matrix);
  }
  FOAM.mesh.instanceMatrix.needsUpdate = true;
}
function boatFoam(slot, x, z, h, v) {
  if (v < 3.5 || !FOAM.last) return;
  const L = FOAM.last[slot];
  if (Math.hypot(x - L.x, z - L.z) < 1.25) return;
  L.x = x; L.z = z;
  const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
  const bx = x - fx * 2.1, bz = z - fz * 2.1;
  foamPuff(bx, bz, 1.15, 1.25, -fx * 0.3, -fz * 0.3);
  foamPuff(bx + rx * 0.55, bz + rz * 0.55, 1.45, 1.35, rx * 1.05, rz * 1.05);
  foamPuff(bx - rx * 0.55, bz - rz * 0.55, 1.45, 1.35, -rx * 1.05, -rz * 1.05);
  if (v > 9 && slot === 0) foamPuff(x + fx * 2.5, z + fz * 2.5, 0.7, 0.45, fx * 1.2, fz * 1.2);
}
function boatHull(color, shirt) {
  const g = new THREE.Group();
  const hull = mkMat({ color }); const dark = mkMat({ color: 0x241c16 }); const glass = mkMat({ color: 0xd7f4ff }); const stripe = mkMat({ color: 0xfff4d2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 4.2), hull); body.position.y = 0.38; g.add(body);
  const bow = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.38, 1.35), hull); bow.position.set(0, 0.52, 2.45); g.add(bow);
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.7), hull); tip.position.set(0, 0.62, 3.2); g.add(tip);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.12, 4.3), stripe); band.position.y = 0.62; g.add(band);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 1.25), glass); cab.position.set(0, 0.95, 0.15); g.add(cab);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 1.3), dark); frame.position.set(0, 0.68, 0.15); g.add(frame);
  const motor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.55), dark); motor.position.set(0, 0.55, -2.25); g.add(motor);
  const prop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.32), stripe); prop.position.set(0, 0.28, -2.55); g.add(prop);
  const pilot = comicFig({ shirt: shirt || 0xe8503a, pants: 0x243056, cap: shirt || 0xf6c431 });
  const pu = pilot.userData;
  pu.legL.rotation.x = pu.legR.rotation.x = -1.15;
  pu.armL.rotation.x = pu.armR.rotation.x = -0.85;
  pu.armL.rotation.z = 0.4; pu.armR.rotation.z = -0.4;
  pu.head.rotation.y = 0.4;
  pilot.scale.setScalar(0.5); pilot.position.set(0, 0.78, 0.05); g.add(pilot); g.userData.pilot = pilot;
  g.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  return g;
}
function boatBuoy(n, last) {
  const g = new THREE.Group();
  const col = last ? 0x3ddc6a : 0xff9a1f;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5.2, 5), mkMat({ color: 0xf7f7f2 })); pole.position.y = 2.6; g.add(pole);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(2.1, 8, 6), mkMat({ color: col })); ball.position.y = 4.2; g.add(ball);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.28, 6, 16), new THREE.MeshBasicMaterial({ color: col })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.4; g.add(ring);
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#241c16'; ctx.fillRect(8, 8, 112, 112); ctx.fillStyle = '#fff'; ctx.font = '800 84px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), 64, 70);
  const num = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  num.position.y = 7.4; g.add(num); g.userData.num = num;
  return g;
}
function initBoat() {
  const jet = new THREE.Group();
  const wood = mkMat({ color: 0xc9843a }), post = mkMat({ color: 0x2a211c });
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 1.3), wood);
    p.position.set(0, 0.35, i * 1.15); jet.add(p);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.7, 0.16), post);
    c.position.set(s * 1.05, 0.15, 0.4 + i * 1.7); jet.add(c);
  }
  jet.position.set(BOAT_JETTY.x, 0, BOAT_JETTY.z); scene.add(jet); BOAT.jetty = jet;
  BOAT.mesh = boatHull(0xf0c431, 0xe8503a); scene.add(BOAT.mesh);
  const cols = [0x3d8fe0, 0x45b65a];
  const shirts = [0x3d8fe0, 0xf08a2c];
  BOAT.rivals = [0, 1].map((k) => {
    const mesh = boatHull(cols[k], shirts[k]); scene.add(mesh);
    return { mesh, x: BOAT_START.x, z: BOAT_START.z, h: 0, v: 0, i: 0, lap: 0, done: false, time: 0, side: k ? 4 : -4, rate: k ? 1.12 : 0.94 };
  });
  BOAT.buoys = BOAT_BUOYS.map(([x, z], i) => {
    const m = boatBuoy(i + 1, i === BOAT_BUOYS.length - 1);
    m.position.set(x, 0, z); scene.add(m); return { m, x, z };
  });
  const hud = document.createElement('div'); hud.id = 'boatHud'; hud.className = 'hidden'; document.body.appendChild(hud); BOAT.hud = hud;
  initFoam();
  if (W.travel && !W.travel.some((t) => String(t[0]).includes('motorówek'))) W.travel.splice(2, 0, ['Wyścig motorówek', BOAT_JETTY.x, BOAT_JETTY.z]);
  boatPark();
  boatAudit();
  window.__boat = BOAT;
}
function boatPark() {
  BOAT.x = BOAT_START.x; BOAT.z = BOAT_START.z; BOAT.h = BOAT_START.h; BOAT.v = 0; BOAT.y = 0.32;
  BOAT.mesh.position.set(BOAT.x, BOAT.y, BOAT.z); BOAT.mesh.rotation.y = BOAT.h;
  BOAT.rivals.forEach((r, k) => {
    r.x = BOAT_START.x + (k ? 4 : -4); r.z = BOAT_START.z + (k ? 3 : -2); r.h = 0; r.v = 0; r.i = 0; r.lap = 0; r.done = false; r.time = 0;
    r.mesh.position.set(r.x, 0.3, r.z); r.mesh.rotation.y = r.h;
  });
}
function boatNear() { return G.mode === 'foot' && Math.hypot(player.x - BOAT_JETTY.x, player.z - BOAT_JETTY.z) < 6; }
function boatHint() {
  if (G.mode === 'boat') return (padOn() ? '△' : isTouch ? 'Wyjdź' : 'E') + ': zejdź na pomost';
  if (!boatNear()) return '';
  return (padOn() ? '△' : isTouch ? 'Dotknij' : 'E') + ': wyścig motorówek';
}
function boatAction() {
  if (G.mode !== 'foot' || !boatNear()) return false;
  boatStart();
  return true;
}
function boatStart() {
  BOAT.on = true; BOAT.done = false; BOAT.lap = 0; BOAT.i = 0; BOAT.t0 = performance.now(); BOAT.beach = 0;
  boatPark();
  G.mode = 'boat'; player.mesh.visible = false;
  $('touch').classList.add('incar'); $('speedo').classList.add('hidden');
  BOAT.hud.classList.remove('hidden');
  if (typeof hideNewsToast === 'function') hideNewsToast();
  toast('Wyścig motorówek. Dwa okrążenia. △ albo Wyjdź wraca na pomost.', 2400);
}
function boatExit() {
  BOAT.on = false;
  const x = BOAT_JETTY.x + 3, z = BOAT_JETTY.z - 2;
  player.x = x; player.z = z; player.y = groundH(x, z); player.h = 0; player.vy = 0; player.onGround = true;
  player.mesh.visible = true; player.mesh.position.set(x, player.y, z); player.mesh.rotation.set(0, 0, 0);
  G.mode = 'foot'; G.yaw = 0; G.pitch = -0.22;
  $('touch').classList.remove('incar');
  BOAT.hud.classList.add('hidden');
  boatPark();
  toast('Jesteś na pomoście.', 1400);
  return true;
}
function boatHud() {
  if (!BOAT.hud) return;
  if (!BOAT.on) { BOAT.hud.classList.add('hidden'); return; }
  const t = BOAT.t0 ? (performance.now() - BOAT.t0) / 1000 : 0;
  const m = Math.floor(t / 60), s = (t - m * 60).toFixed(1).padStart(4, '0');
  const prog = (lap, i, x, z) => { const b = BOAT_BUOYS[i], p = BOAT_BUOYS[(i + BOAT_BUOYS.length - 1) % BOAT_BUOYS.length]; const seg = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1; return lap * BOAT_BUOYS.length + i + (1 - Math.min(1, Math.hypot(x - b[0], z - b[1]) / seg)); };
  const mine = prog(BOAT.lap, BOAT.i, BOAT.x, BOAT.z);
  const place = 1 + BOAT.rivals.filter((r) => prog(r.lap, r.i, r.x, r.z) > mine).length;
  BOAT.hud.textContent = 'Miejsce ' + place + '/3 · okrążenie ' + Math.min(BOAT_LAPS, BOAT.lap + 1) + '/' + BOAT_LAPS + ' · ' + m + ':' + s;
}
function boatFinish() {
  if (BOAT.done) return;
  BOAT.done = true;
  const my = (performance.now() - BOAT.t0) / 1000;
  const ahead = BOAT.rivals.filter((r) => r.done && r.time < my).length;
  const place = ahead + 1;
  const pay = place === 1 ? 400 : place === 2 ? 180 : 60;
  if (!SAVE.best) SAVE.best = {};
  const prev = SAVE.best.boat;
  if (prev == null || my < prev) SAVE.best.boat = +my.toFixed(2);
  addMoney(pay, 'motorówki');
  const label = place === 1 ? '1. MIEJSCE' : place === 2 ? '2. MIEJSCE' : '3. MIEJSCE';
  banner(label + '\n' + my.toFixed(1).replace('.', ',') + ' s  +' + pay + ' zł', place === 1 ? 'pass' : 'go', 3200);
  if (typeof checkAchievements === 'function') checkAchievements();
}
function boatSteer(me, tx, tz, dt, turn) {
  const want = Math.atan2(tx - me.x, tz - me.z);
  let dh = want - me.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  me.h += clamp(dh, -turn, turn);
}
function boatMove(me, dt, accel) {
  me.v = Math.max(0, Math.min(16, me.v + accel));
  const nx = me.x + Math.sin(me.h) * me.v * dt, nz = me.z + Math.cos(me.h) * me.v * dt;
  if (boatWet(nx, nz)) { me.x = nx; me.z = nz; return true; }
  me.v *= 0.4; return false;
}
function updateBoat(dt) {
  if (!BOAT.on) return;
  const { f, s } = inputAxes();
  let thr = f;
  if (G.pad && G.pad.on) thr = G.pad.rt > 0 ? G.pad.rt : G.pad.lt > 0 ? -0.4 : thr;
  if (G.touch.gas) thr = 1; if (G.touch.brake) thr = -0.6;
  let steer = s;
  if (G.pad && G.pad.on && G.pad.jx) steer = G.pad.jx;
  if (G.touch.jon) steer = G.touch.jx;
  BOAT.h += -steer * dt * 1.5;
  const acc = (thr > 0 ? 10 * thr : -7) * dt - BOAT.v * 0.35 * dt;
  const wet = boatMove(BOAT, dt, acc);
  if (!wet) { BOAT.beach += dt; if (BOAT.beach > 1.1) { toast('Za blisko brzegu. Wracasz na pomost.', 1800); boatExit(); return; } }
  else BOAT.beach = 0;
  BOAT.y = 0.34 + Math.sin(performance.now() * 0.004) * 0.06;
  BOAT.mesh.position.set(BOAT.x, BOAT.y, BOAT.z); BOAT.mesh.rotation.y = BOAT.h; BOAT.mesh.rotation.z = -steer * 0.12;
  if (BOAT.mesh.userData.pilot) BOAT.mesh.userData.pilot.userData.body.rotation.z = -steer * 0.45;
  player.x = BOAT.x; player.z = BOAT.z;
  boatFoam(0, BOAT.x, BOAT.z, BOAT.h, BOAT.v);
  BOAT.rivals.forEach((r, k) => boatFoam(k + 1, r.x, r.z, r.h, r.v));
  if (!BOAT.done) {
    const b = BOAT_BUOYS[BOAT.i];
    if (Math.hypot(BOAT.x - b[0], BOAT.z - b[1]) < 16) {
      BOAT.i++;
      if (BOAT.i >= BOAT_BUOYS.length) { BOAT.i = 0; BOAT.lap++; toast('Okrążenie ' + BOAT.lap + '/' + BOAT_LAPS, 1000); if (BOAT.lap >= BOAT_LAPS) boatFinish(); }
    }
  }
  for (const r of BOAT.rivals) {
    if (r.done) continue;
    const b = BOAT_BUOYS[r.i];
    const side = r.side;
    boatSteer(r, b[0] + Math.cos(r.h) * side * 0.15, b[1], dt, 1.15 * dt);
    boatMove(r, dt, ((r.rate > 1 ? 17.2 : 13.5) - r.v) * dt);
    r.mesh.position.set(r.x, 0.32 + Math.sin(performance.now() * 0.003 + r.side) * 0.05, r.z);
    r.mesh.rotation.y = r.h;
    const lean = (r.h - (r.ph == null ? r.h : r.ph)) / Math.max(dt, 0.016);
    r.ph = r.h;
    if (r.mesh.userData.pilot) r.mesh.userData.pilot.userData.body.rotation.z = Math.max(-0.4, Math.min(0.4, -lean * 0.12));
    if (Math.hypot(r.x - b[0], r.z - b[1]) < 18) {
      r.i++; if (r.i >= BOAT_BUOYS.length) { r.i = 0; r.lap++; if (r.lap >= BOAT_LAPS) { r.done = true; r.time = (performance.now() - BOAT.t0) / 1000; } }
    }
  }
  for (const b of BOAT.buoys) { if (b.m.userData.num) b.m.userData.num.lookAt(camera.position); }
  boatHud();
}
function boatJournalCard() {
  const card = document.createElement('div'); card.className = 'jCard';
  const h = document.createElement('b'); h.textContent = 'Wyścig motorówek'; card.appendChild(h);
  const who = document.createElement('div'); who.className = 'jWho'; who.textContent = 'Pomost na Jeziorze Tarnobrzeskim'; card.appendChild(who);
  const best = SAVE.best && SAVE.best.boat;
  const rec = document.createElement('div'); rec.className = 'jPay'; rec.textContent = best ? 'Rekord ' + best.toFixed(1).replace('.', ',') + ' s' : 'Jeszcze bez rekordu'; card.appendChild(rec);
  const p = document.createElement('p'); p.textContent = 'Dwa okrążenia wokół boi. Łódź zostaje na wodzie. Zejście albo wyjazd na brzeg wraca na pomost.'; card.appendChild(p);
  const btns = document.createElement('div'); btns.className = 'jBtns';
  const gps = document.createElement('button'); gps.type = 'button'; gps.textContent = 'GPS';
  gps.onclick = () => { navSet(BOAT_JETTY.x, BOAT_JETTY.z, 'Wyścig motorówek', { src: 'place' }); closeJournal(); toast('GPS: Wyścig motorówek', 1400); };
  btns.appendChild(gps); card.appendChild(btns);
  return card;
}
function drawBoatMinimap(g, sc) {
  g.save(); g.translate(BOAT_JETTY.x, BOAT_JETTY.z);
  g.fillStyle = '#1a8a9a'; g.strokeStyle = '#2a211c'; g.lineWidth = 2 / sc;
  g.beginPath(); g.moveTo(0, -8 / sc); g.lineTo(6 / sc, 6 / sc); g.lineTo(-6 / sc, 6 / sc); g.closePath(); g.fill(); g.stroke();
  g.restore();
  if (!BOAT.buoys) return;
  g.strokeStyle = '#ffb020'; g.lineWidth = 2 / sc;
  for (const b of BOAT.buoys) { g.beginPath(); g.arc(b.x, b.z, 6 / sc, 0, 7); g.stroke(); }
}
