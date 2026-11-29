// DIVE-TREASURE
// Własne nurkowanie w Jeziorze Tarnobrzeskim: wypożyczalnia na plaży, dno z piasku,
// skał i wodorostów, skarby w localStorage. Bez sieci i bez cudzych assetów.
const DIVE_RENT = { x: -1792, z: 2348, name: 'Wypożyczalnia sprzętu nurkowego' };
const DIVE_O2 = 38;
const DIVE_FLOOR = -7.15;
const DIVE_FLOAT = 0.08;
const DIVE_LINE = -0.4;
const DIVE_WEEK_MS = 7 * 24 * 3600 * 1000;
const DIVE_LOOT = [
  { id: 'skrzynia', name: 'Skrzynia skarbów', pay: 250, dx: 6, dz: 16 },
  { id: 'moneta', name: 'Stara moneta', pay: 40, dx: -14, dz: 20 },
  { id: 'telefon', name: 'Zgubiony telefon', pay: 80, dx: 18, dz: 28 },
  { id: 'kotwica', name: 'Kotwica', pay: 60, dx: -8, dz: 34 },
  { id: 'butelka', name: 'Butelka z listą', pay: 90, dx: 22, dz: 12 },
  { id: 'zegarek', name: 'Złoty zegarek', pay: 180, dx: -20, dz: 26 },
  { id: 'perla', name: 'Perła', pay: 120, dx: 4, dz: 40 },
  { id: 'kompas', name: 'Stary kompas', pay: 70, dx: 28, dz: 36 },
  { id: 'pierscien', name: 'Złoty pierścień', pay: 150, dx: -24, dz: 14 },
  { id: 'bursztyn', name: 'Bursztyn', pay: 100, dx: 12, dz: 46 },
];
const DIVE = { on: false, x: 0, y: 0, z: 0, o2: DIVE_O2, bag: [], loot: [], world: null, rig: null, hud: null, bubbles: null, t: 0 };

function diveLoad() {
  let o = {};
  try { o = JSON.parse(localStorage.getItem('gtatbg_dive') || '{}') || {}; } catch (e) { o = {}; }
  if (!o.seed) o.seed = 7;
  if (!Array.isArray(o.found)) o.found = [];
  const now = Date.now();
  if (!o.week || now - o.week > DIVE_WEEK_MS) { o.found = []; o.week = now; o.seed = (o.seed + 3) % 997 || 3; diveSave(o); }
  return o;
}
function diveSave(o) {
  try { localStorage.setItem('gtatbg_dive', JSON.stringify(o)); } catch (e) { /* prywatny tryb */ }
}
function diveRnd(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function initDive() {
  const g = new THREE.Group();
  g.position.set(DIVE_RENT.x, groundH(DIVE_RENT.x, DIVE_RENT.z), DIVE_RENT.z);
  const wood = mkMat({ color: 0xc9843a }), wall = mkMat({ color: 0xf4e2b0 }), roof = mkMat({ color: 0xd2553f }), post = mkMat({ color: 0x2a211c });
  const add = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = false; g.add(m); };
  add(2.2, 2.2, 1.6, 0, 1.2, 0, wall);
  add(2.5, 0.28, 2, 0, 2.4, 0, roof);
  add(0.18, 2.4, 0.18, -1.05, 1.2, 0.75, post);
  add(0.18, 2.4, 0.18, 1.05, 1.2, 0.75, post);
  for (let i = 0; i < 5; i++) add(1.1, 0.12, 0.7, 0, 0.2, 1.3 + i * 0.85, wood);
  scene.add(g);
  DIVE.booth = g;
  const hud = document.createElement('div');
  hud.id = 'diveHud'; hud.className = 'hidden';
  hud.innerHTML = '<b>Powietrze</b><div class="bar"><i id="diveAir"></i></div><span id="diveLoot">Skarby: 0/10</span><em id="diveHintLine"><i id="diveArrow">➤</i> <b id="diveDist"></b></em>';
  document.body.appendChild(hud);
  DIVE.hud = hud;
  diveHoldButton('tDiveUp', 'diveUp');
  diveHoldButton('tDiveDown', 'diveDown');
  if (W.travel && !W.travel.some((t) => String(t[0]).includes('Nurkowanie'))) W.travel.splice(1, 0, ['🤿 Nurkowanie – zatopione skarby', DIVE_RENT.x, DIVE_RENT.z]);
}
function diveFoundCount() { return diveLoad().found.length; }
function diveJournalCard() {
  const n = diveFoundCount();
  const card = document.createElement('div'); card.className = 'jCard';
  const h = document.createElement('b'); h.textContent = 'Nurkowanie – zatopione skarby'; card.appendChild(h);
  const who = document.createElement('div'); who.className = 'jWho'; who.textContent = 'Wypożyczalnia · plaża Jeziora Tarnobrzeskiego'; card.appendChild(who);
  const rec = document.createElement('div'); rec.className = 'jPay'; rec.textContent = 'Skarby: ' + n + '/10'; card.appendChild(rec);
  const p = document.createElement('p'); p.textContent = 'Zejdź pod wodę przy budce na plaży. Wynurz się tam, żeby schować łup do kasy.'; card.appendChild(p);
  const btns = document.createElement('div'); btns.className = 'jBtns';
  const gps = document.createElement('button'); gps.type = 'button'; gps.textContent = 'GPS';
  gps.onclick = () => {
    navSet(DIVE_RENT.x, DIVE_RENT.z, 'Nurkowanie – zatopione skarby', { src: 'place' });
    closeJournal(); toast('GPS: Nurkowanie', 1400);
  };
  btns.appendChild(gps); card.appendChild(btns);
  return card;
}
function drawDiveIcon(g, r) {
  g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = '#1a8a9a'; g.fill();
  g.lineWidth = Math.max(2, r * 0.16); g.strokeStyle = '#2a211c'; g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.6, r * 0.14); g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.arc(0, -r * 0.22, r * 0.2, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(0, -r * 0.02); g.lineTo(0, r * 0.46); g.stroke();
  g.beginPath(); g.moveTo(-r * 0.4, r * 0.16); g.lineTo(0, r * 0.46); g.lineTo(r * 0.4, r * 0.16); g.stroke();
}
function diveHint() {
  if (G.diving || G.mode !== 'foot') return '';
  if (Math.hypot(player.x - DIVE_RENT.x, player.z - DIVE_RENT.z) > 4.6) return '';
  return (padOn() ? '△' : isTouch ? 'Dotknij NURKUJ' : 'E') + ': nurkowanie w jeziorze';
}
function diveNearRent() { return Math.hypot(DIVE.x - DIVE_RENT.x, DIVE.z - DIVE_RENT.z) < 14 && DIVE.y > DIVE_LINE; }
function diveHoldButton(id, key) {
  const el = $(id); if (!el || el.dataset.diveBound) return;
  el.dataset.diveBound = '1';
  const down = (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    G.touch[key] = true; el.classList.add('active');
    if (e.pointerId != null) { try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
  };
  const up = (e) => {
    G.touch[key] = false; el.classList.remove('active');
    if (e && e.pointerId != null) { try { el.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', (e) => { if (!el.hasPointerCapture(e.pointerId)) up(e); });
  el.addEventListener('touchstart', down, { passive: false });
  el.addEventListener('touchend', up, { passive: false });
  el.addEventListener('touchcancel', up, { passive: false });
}
function diveAction() {
  if (G.diving) return diveTryExit();
  if (G.mode !== 'foot' || Math.hypot(player.x - DIVE_RENT.x, player.z - DIVE_RENT.z) > 4.6) return false;
  // BUGFIX-DIVE-PERF
  if (typeof WANT !== 'undefined' && WANT.stars > 0) { toast('Nie możesz nurkować, gdy ściga cię policja!'); return true; }
  if (typeof MIS !== 'undefined' && MIS.active) { toast('Najpierw skończ misję.'); return true; }
  diveStart();
  return true;
}
function diveSandY(x, z) {
  return -7.6 + Math.sin(x * 0.16) * Math.cos(z * 0.13) * 0.45 + Math.sin(x * 0.05 + z * 0.04) * 0.28;
}
function makeDiver() {
  const g = new THREE.Group();
  const suit = mkMat({ color: 0x17657c }), dark = mkMat({ color: 0x142028 }), skin = mkMat({ color: 0xf0c9a0 }), yel = mkMat({ color: 0xf0c431 }), finC = mkMat({ color: 0x2a211c });
  const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const body = box(0.46, 0.34, 0.9, suit); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), skin); head.position.set(0, 0.02, 0.58); g.add(head);
  const mask = box(0.3, 0.14, 0.08, dark); mask.position.set(0, 0.04, 0.74); g.add(mask);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 8), yel); tank.rotation.x = Math.PI / 2; tank.position.set(0, 0.24, -0.02); g.add(tank);
  const armL = new THREE.Group(); armL.position.set(-0.3, 0, 0.18);
  const armR = new THREE.Group(); armR.position.set(0.3, 0, 0.18);
  const arm = box(0.12, 0.12, 0.48, suit); arm.position.z = 0.2; armL.add(arm); armR.add(arm.clone());
  g.add(armL); g.add(armR);
  const legL = new THREE.Group(); legL.position.set(-0.12, 0, -0.42);
  const legR = new THREE.Group(); legR.position.set(0.12, 0, -0.42);
  const thigh = box(0.14, 0.14, 0.42, suit); thigh.position.z = -0.18;
  legL.add(thigh); legR.add(thigh.clone());
  const finL = box(0.26, 0.05, 0.32, finC); finL.position.set(0, 0, -0.46); legL.add(finL);
  const finR = finL.clone(); legR.add(finR);
  g.add(legL); g.add(legR);
  return { g, armL, armR, legL, legR };
}
function diveEnsureWorld() {
  if (DIVE.world) return;
  const root = new THREE.Group(); root.visible = false; root.frustumCulled = false;
  const rnd = diveRnd(11);
  const geo = new THREE.PlaneGeometry(86, 86, 16, 16); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, diveSandY(pos.getX(i), pos.getZ(i)) + 7.6);
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  const sand = new THREE.Mesh(geo, mkMat({ color: 0xe4c98a })); sand.position.y = -7.6; sand.frustumCulled = false; root.add(sand);
  const rim = new THREE.Mesh(new THREE.RingGeometry(40, 43, 28).rotateX(-Math.PI / 2), mkMat({ color: 0x2a211c })); rim.position.y = -7.35; root.add(rim);
  const rockG = new THREE.DodecahedronGeometry(0.7, 0);
  const nRock = settings.quality === 'low' ? 22 : 34;
  const rocks = new THREE.InstancedMesh(rockG, mkMat({ color: 0x8a7360 }), nRock); rocks.frustumCulled = false;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < nRock; i++) {
    const a = rnd() * 6.28, r = i < 6 ? 4 + rnd() * 10 : 8 + rnd() * 32;
    const x = Math.cos(a) * r, z = Math.sin(a) * r + 8;
    dummy.position.set(x, diveSandY(x, z) + 0.35, z);
    dummy.scale.set(0.7 + rnd() * 1.3, 0.45 + rnd() * 0.7, 0.7 + rnd() * 1.2);
    dummy.rotation.set(0, rnd() * 6, rnd() * 0.4);
    dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix);
  }
  root.add(rocks);
  DIVE.weeds = [];
  const nWeed = settings.quality === 'low' ? 16 : 24;
  for (let i = 0; i < nWeed; i++) {
    const a = rnd() * 6.28, r = 3 + rnd() * 34, x = Math.cos(a) * r, z = Math.sin(a) * r + 6;
    const w = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.6 + rnd() * 1.1, 5), mkMat({ color: i % 2 ? 0x2f8f48 : 0x3aaa55 }));
    w.position.set(x, diveSandY(x, z) + 0.7, z); w.userData.base = w.rotation.z; root.add(w); DIVE.weeds.push(w);
  }
  DIVE.fish = [];
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.55), mkMat({ color: i % 2 ? 0xf0a24a : 0xf4f1ea }));
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.18), mkMat({ color: 0x2a211c })); tail.position.z = -0.34;
    f.add(body); f.add(tail); root.add(f);
    DIVE.fish.push({ g: f, tail, a: rnd() * 6, r: 6 + rnd() * 18, y: -3.2 - rnd() * 2.4, sp: 0.35 + rnd() * 0.4 });
  }
  const nCaust = settings.quality === 'low' ? 5 : 8;
  DIVE.caust = [];
  for (let i = 0; i < nCaust; i++) {
    const a = rnd() * 6.28, r = 4 + rnd() * 28, x = Math.cos(a) * r, z = Math.sin(a) * r + 10;
    const c = new THREE.Mesh(new THREE.CircleGeometry(1.4 + rnd(), 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xd8fff2, transparent: true, opacity: 0.22, depthWrite: false }));
    c.position.set(x, diveSandY(x, z) + 0.2, z); root.add(c); DIVE.caust.push(c);
  }
  const surf = new THREE.Mesh(new THREE.CircleGeometry(72, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7ec8ea, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  surf.position.y = 0; root.add(surf);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.7, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  ring.visible = false; ring.frustumCulled = false; root.add(ring); DIVE.splash = ring;
  const bubG = new THREE.SphereGeometry(0.07, 5, 4);
  const bubbles = new THREE.InstancedMesh(bubG, new THREE.MeshBasicMaterial({ color: 0xe8fff8, transparent: true, opacity: 0.4, depthWrite: false }), 6);
  bubbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage); bubbles.frustumCulled = false; root.add(bubbles);
  const diver = makeDiver();
  root.add(diver.g);
  scene.add(root);
  DIVE.world = root; DIVE.rig = diver.g; DIVE.diver = diver; DIVE.bubbles = bubbles; DIVE.bub = [];
  for (let i = 0; i < 6; i++) DIVE.bub.push({ a: rnd() * 6, r: 0.2 + rnd() * 0.45, y: rnd() * 2.4 });
  DIVE.loot = [];
  DIVE.fogA = new THREE.Color(0x1f8f90); DIVE.fogB = new THREE.Color(0x06343c);
}
function divePlaceLoot() {
  const save = diveLoad();
  if (save.found.length >= DIVE_LOOT.length) { save.found = []; save.seed = (save.seed + 5) % 997 || 5; save.week = Date.now(); diveSave(save); toast('Dno znowu kryje skarby.', 2200); }
  const rnd = diveRnd(save.seed);
  const found = new Set(save.found);
  for (const old of DIVE.loot) diveDropLoot(old.mesh);
  DIVE.loot = [];
  for (const def of DIVE_LOOT) {
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(def.id === 'skrzynia' || def.id === 'kotwica' ? new THREE.BoxGeometry(0.7, 0.45, 0.5) : new THREE.SphereGeometry(0.28, 8, 6), mkMat({ color: def.pay > 140 ? 0xe2a122 : 0xf4f1ea, emissive: 0xf6c431, emissiveIntensity: 0.35 }));
    mesh.add(body);
    const x = def.dx + (rnd() - 0.5) * 5, z = def.dz + (rnd() - 0.5) * 5;
    mesh.position.set(x, diveSandY(x, z) + 0.35, z);
    mesh.visible = !found.has(def.id);
    DIVE.world.add(mesh);
    DIVE.loot.push({ ...def, x, z, mesh, got: found.has(def.id) });
  }
}
function diveStart() {
  diveEnsureWorld();
  divePlaceLoot();
  DIVE.on = true; G.diving = true; DIVE.bag = []; DIVE.o2 = DIVE_O2; DIVE.t = 0; DIVE.pitch = -0.2; DIVE.vy = 0; DIVE.surf = false;
  DIVE.x = DIVE_RENT.x; DIVE.y = -4.2; DIVE.z = DIVE_RENT.z + 8;
  DIVE.world.position.set(DIVE_RENT.x, 0, DIVE_RENT.z);
  DIVE.world.visible = true;
  player.mesh.visible = false;
  DIVE.hid = cars.filter((c) => c.g.visible).map((c) => c);
  if (W.chunkGroup) W.chunkGroup.visible = false;
  if (W.treeGroup) W.treeGroup.visible = false;
  if (W.ground) W.ground.visible = false;
  if (DIVE.booth) DIVE.booth.visible = false;
  if (typeof sky !== 'undefined' && sky) sky.visible = false;
  for (const c of cars) c.g.visible = false;
  if (TR && TR.pedMesh) TR.pedMesh.visible = false;
  scene.fog = new THREE.Fog(0x14686c, 5, settings.quality === 'low' ? 28 : 42);
  DIVE.bg = scene.background; scene.background = scene.fog.color;
  $('touch').classList.add('dive');
  document.body.classList.add('diving');
  const ban = $('banner'); if (ban) { ban.classList.add('hidden'); if (typeof banner === 'function') clearTimeout(banner._t); }
  DIVE.savedN = diveLoad().found.length;
  $('street').style.visibility = 'hidden';
  const mh = $('mhud'); DIVE.mhudOn = mh && !mh.classList.contains('hidden'); if (mh) mh.classList.add('hidden');
  DIVE.hud.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  toast('Na powierzchni łapiesz oddech. Skarby oddajesz przy budce.', 2600);
  diveHud();
}
function diveDropLoot(mesh) {
  if (!mesh) return;
  mesh.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mat = o.material;
    if (Array.isArray(mat)) mat.forEach((m) => m && m.dispose && m.dispose());
    else if (mat && mat.dispose) mat.dispose();
  });
  if (mesh.parent) mesh.parent.remove(mesh);
}
function diveHud() {
  const air = $('diveAir'); if (air) air.style.width = Math.max(0, DIVE.o2 / DIVE_O2 * 100) + '%';
  const n = (DIVE.savedN || 0) + DIVE.bag.length;
  const el = $('diveLoot'); if (el) el.textContent = 'Skarby: ' + n + '/' + DIVE_LOOT.length;
}
function diveTryExit() {
  if (!diveNearRent()) { toast('Wypłyń przy wypożyczalni, żeby oddać skarby.', 1800); return true; }
  diveBank();
  diveStop();
  return true;
}
function diveBank() {
  if (!DIVE.bag.length) { toast('Nic nie wyłowiłeś.', 1400); return; }
  const save = diveLoad();
  let pay = 0;
  for (const id of DIVE.bag) {
    if (!save.found.includes(id)) save.found.push(id);
    const def = DIVE_LOOT.find((q) => q.id === id);
    if (def) pay += def.pay;
  }
  save.week = save.week || Date.now();
  diveSave(save);
  DIVE.savedN = save.found.length;
  DIVE.bag = [];
  if (pay) addMoney(pay, 'skarby z jeziora');
  toast('Kasa za skarby: +' + pay + ' zł', 2200);
}
function diveFail() {
  if (DIVE.fading) return;
  DIVE.fading = true; DIVE.bag = [];
  let el = $('diveFade');
  if (!el) { el = document.createElement('div'); el.id = 'diveFade'; document.body.appendChild(el); }
  el.textContent = 'Zabrakło powietrza! Skarby zostały na dnie.';
  el.classList.add('on');
  setTimeout(() => { diveStop(); el.classList.remove('on'); DIVE.fading = false; }, 700);
}
function diveStop() {
  DIVE.on = false; G.diving = false;
  if (DIVE.world) DIVE.world.visible = false;
  const x = DIVE_RENT.x + 2.4, z = DIVE_RENT.z - 2.6;
  player.x = x; player.z = z; player.y = groundH(x, z); player.vy = 0; player.onGround = true; player.h = Math.PI; player.speed = 0;
  player.mesh.visible = true; player.mesh.rotation.set(0, player.h, 0); player.mesh.position.set(x, player.y, z);
  G.mode = 'foot'; G.yaw = player.h; G.pitch = -0.22;
  if (W.chunkGroup) W.chunkGroup.visible = true;
  if (W.treeGroup) W.treeGroup.visible = true;
  if (W.ground) W.ground.visible = true;
  if (DIVE.booth) DIVE.booth.visible = true;
  if (typeof sky !== 'undefined' && sky) sky.visible = true;
  $('street').style.visibility = '';
  const mh = $('mhud'); if (mh && DIVE.mhudOn) mh.classList.remove('hidden');
  if (TR && TR.pedMesh) TR.pedMesh.visible = true;
  for (const c of cars) if (c.g && !c.pooled) c.g.visible = true;
  DIVE.hid = [];
  document.body.classList.remove('diving');
  scene.background = DIVE.bg || null;
  if (typeof applyFog === 'function') applyFog();
  $('touch').classList.remove('dive');
  DIVE.hud.classList.add('hidden');
  updateVisibility(true);
}
function updateDive(dt) {
  if (!DIVE.on || G.paused) return;
  const { f, s } = inputAxes();
  const run = G.keys.has('ShiftLeft') || G.keys.has('ShiftRight') || G.touch.run;
  const spd = (run ? 6.2 : 4.2) * Math.min(1, Math.hypot(f, s) || (f || s ? 1 : 0));
  let mx = 0, mz = 0;
  if (Math.abs(f) + Math.abs(s) > 0.08) {
    const yaw = G.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw);
    mx = fx * f + rx * s; mz = fz * f + rz * s;
    const ml = Math.hypot(mx, mz) || 1; mx = mx / ml * spd; mz = mz / ml * spd;
    const th = Math.atan2(mx, mz); let dh = th - player.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); player.h += dh * Math.min(1, dt * 8);
  }
  const up = G.keys.has('Space') || G.touch.diveUp;
  const down = G.keys.has('KeyC') || G.touch.diveDown;
  let vy = 0;
  if (up && !down) vy = 3;
  else if (down && !up) vy = -3;
  DIVE.vy = vy;
  DIVE.x += mx * dt; DIVE.z += mz * dt; DIVE.y += vy * dt;
  const rr = Math.hypot(DIVE.x - DIVE_RENT.x, DIVE.z - DIVE_RENT.z);
  if (rr > 70) { const k = 70 / rr; DIVE.x = DIVE_RENT.x + (DIVE.x - DIVE_RENT.x) * k; DIVE.z = DIVE_RENT.z + (DIVE.z - DIVE_RENT.z) * k; }
  DIVE.y = Math.max(DIVE_FLOOR, Math.min(DIVE_FLOAT, DIVE.y));
  const surf = DIVE.y > DIVE_LINE;
  if (surf && !down) DIVE.y += (DIVE_FLOAT - DIVE.y) * Math.min(1, dt * 6);
  player.x = DIVE.x; player.z = DIVE.z;
  if (surf) DIVE.o2 = Math.min(DIVE_O2, DIVE.o2 + dt * (DIVE_O2 / 2.5));
  else DIVE.o2 -= dt * (run && spd > 1 ? 1.35 : 1);
  if (DIVE.o2 <= 0) { diveFail(); return; }
  if (surf !== DIVE.surf) {
    DIVE.surf = surf;
    if (surf) diveBreakSurface();
    else diveSubmerge();
  }
  if (DIVE.splash && DIVE.splash.visible) {
    DIVE.splashT = (DIVE.splashT || 0) + dt;
    const k = DIVE.splashT / 0.55;
    DIVE.splash.scale.setScalar(1 + k * 4);
    DIVE.splash.material.opacity = Math.max(0, 0.85 * (1 - k));
    if (k >= 1) DIVE.splash.visible = false;
  }
  const bob = (spd < 0.4 ? Math.sin(DIVE.t * 1.6) * 0.08 : 0);
  DIVE.rig.position.set(DIVE.x - DIVE_RENT.x, DIVE.y + bob, DIVE.z - DIVE_RENT.z);
  DIVE.rig.rotation.y = player.h;
  const kick = Math.sin(DIVE.t * (spd > 0.4 || surf ? 8 : 2.2)) * ((spd > 0.4 || surf) ? 0.7 : 0.18);
  const dv = DIVE.diver;
  if (dv) { dv.legL.rotation.x = kick; dv.legR.rotation.x = -kick; dv.armL.rotation.x = -kick * 0.6; dv.armR.rotation.x = kick * 0.6; dv.g.rotation.x = surf ? -1.15 : -DIVE.vy * 0.08; }
  DIVE.t += dt;
  if (DIVE.weeds) for (let i = 0; i < DIVE.weeds.length; i++) DIVE.weeds[i].rotation.z = Math.sin(DIVE.t * 1.4 + i) * 0.28;
  if (DIVE.fish) for (const f of DIVE.fish) {
    f.a += dt * f.sp; f.g.position.set(Math.cos(f.a) * f.r, f.y, Math.sin(f.a) * f.r + 12); f.g.rotation.y = -f.a + Math.PI / 2;
    if (f.tail) f.tail.rotation.y = Math.sin(DIVE.t * 8 + f.a) * 0.5;
  }
  if (DIVE.caust) for (let i = 0; i < DIVE.caust.length; i++) DIVE.caust[i].material.opacity = 0.12 + Math.abs(Math.sin(DIVE.t * 1.3 + i)) * 0.2;
  if (!surf) {
    const depth = Math.min(1, Math.max(0, (-DIVE.y) / 7));
    if (scene.fog && DIVE.fogA) { scene.fog.color.copy(DIVE.fogA).lerp(DIVE.fogB, depth); if (scene.background && scene.background.isColor) scene.background.copy(scene.fog.color); }
  }
  $('touch').classList.toggle('dive-exit', diveNearRent());
  let near = null, nd = 1e9;
  for (const item of DIVE.loot) {
    if (item.got) continue;
    item.mesh.rotation.y += dt;
    const gy = diveSandY(item.x, item.z) + 0.35 + Math.sin(DIVE.t * 2 + item.x) * 0.12;
    item.mesh.position.y = gy;
    if (item.mesh.children[0] && item.mesh.children[0].material) item.mesh.children[0].material.emissiveIntensity = 0.45 + Math.sin(DIVE.t * 5 + item.z) * 0.35;
    const d = Math.hypot(DIVE.x - (DIVE_RENT.x + item.x), DIVE.z - (DIVE_RENT.z + item.z));
    if (d < nd) { nd = d; near = item; }
    if (d < 2.4 && Math.abs(DIVE.y - gy) < 2.2) {
      item.got = true; item.mesh.visible = false; DIVE.bag.push(item.id);
      divePop('+' + item.pay + ' zł');
      if (typeof sfxCoin === 'function') sfxCoin();
      if (typeof emitPart === 'function' && typeof DRV !== 'undefined' && DRV.sparks) {
        for (let k = 0; k < 8; k++) { const a = Math.random() * 6.28; emitPart(DRV.sparks, DIVE.x, DIVE.y, DIVE.z, Math.cos(a) * 2, 1.5, Math.sin(a) * 2, 0.35, 0.2, 0.05, '#ffe14a', 1, 4, 1); }
      }
      toast(item.name, 1200);
    }
  }
  const arrow = $('diveArrow'), dist = $('diveDist');
  if (arrow && surf && DIVE.bag.length) {
    const ang = Math.atan2(DIVE_RENT.x - DIVE.x, DIVE_RENT.z - DIVE.z) - player.h;
    arrow.style.transform = 'rotate(' + ang + 'rad)';
    if (dist) dist.textContent = 'Płyń do budki po kasę';
  } else if (arrow && near) {
    const ang = Math.atan2((DIVE_RENT.x + near.x) - DIVE.x, (DIVE_RENT.z + near.z) - DIVE.z) - player.h;
    arrow.style.transform = 'rotate(' + ang + 'rad)';
    if (dist) dist.textContent = Math.round(nd) + ' m';
  }
  const dummy = DIVE._d || (DIVE._d = new THREE.Object3D());
  for (let i = 0; i < DIVE.bub.length; i++) {
    const b = DIVE.bub[i]; b.y += dt * (0.7 + (i % 3) * 0.2); if (b.y > 3.2) b.y = 0;
    const lx = DIVE.x - DIVE_RENT.x, lz = DIVE.z - DIVE_RENT.z;
    dummy.position.set(lx + Math.cos(b.a) * b.r, Math.min(-0.2, DIVE.y + 0.3 + b.y), lz + Math.sin(b.a) * b.r);
    dummy.scale.setScalar(0.28 + b.y * 0.04);
    dummy.updateMatrix(); DIVE.bubbles.setMatrixAt(i, dummy.matrix);
  }
  DIVE.bubbles.instanceMatrix.needsUpdate = true;
  diveHud();
}
function diveBreakSurface() {
  if (typeof sky !== 'undefined' && sky) sky.visible = true;
  scene.fog = new THREE.Fog(0xb7e4f2, 14, 78);
  scene.background = DIVE.bg || new THREE.Color(0x8ec8ee);
  if (DIVE.splash) {
    DIVE.splash.visible = true; DIVE.splashT = 0; DIVE.splash.material.opacity = 0.85; DIVE.splash.scale.setScalar(1);
    DIVE.splash.position.set(DIVE.x - DIVE_RENT.x, 0.04, DIVE.z - DIVE_RENT.z);
  }
  divePop('Wdech!');
  sfxBreath();
}
function diveSubmerge() {
  if (typeof sky !== 'undefined' && sky) sky.visible = false;
  scene.fog = new THREE.Fog(0x14686c, 5, settings.quality === 'low' ? 28 : 42);
  scene.background = scene.fog.color;
}
function sfxBreath() {
  const ac = typeof audioCtx === 'function' ? audioCtx() : null; if (!ac) return;
  const t = ac.currentTime, vol = typeof sfxVol === 'function' ? sfxVol() : 0.7;
  const n = ac.createBufferSource(); n.buffer = noiseBuf(ac, 0.45);
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.7;
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 * vol, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
  n.connect(bp); bp.connect(g); g.connect(ac.destination); n.start(t); n.stop(t + 0.45);
}
function divePop(text) {
  const el = document.createElement('div'); el.className = 'divePop'; el.textContent = text; document.body.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 900);
}
function diveCamera() {
  const dist = 4.8;
  const px = DIVE.x - Math.sin(G.yaw) * dist, pz = DIVE.z - Math.cos(G.yaw) * dist;
  if (DIVE.surf) {
    camera.position.set(px, 1.85, pz);
    camera.lookAt(DIVE.x + Math.sin(G.yaw) * 7, 0.45, DIVE.z + Math.cos(G.yaw) * 7);
    return;
  }
  const aim = (DIVE.vy || 0) * 0.35;
  DIVE.pitch = (DIVE.pitch || 0) + (aim - (DIVE.pitch || 0)) * 0.12;
  camera.position.set(px, DIVE.y + 1.35, pz);
  camera.lookAt(DIVE.x + Math.sin(G.yaw) * 3, DIVE.y + 0.2 + DIVE.pitch * 3, DIVE.z + Math.cos(G.yaw) * 3);
}
