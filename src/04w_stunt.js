// STUNT-RAMPS
// Własne rampy kaskaderskie: klin z pasami, wybicia z terenu, punkty w powietrzu.
// Bez cudzych modeli. Kamera zostaje pościgowa.
const STUNT_CANDIDATES = [
  [-900, 2700], [-700, 3100], [-480, 3520], [-980, 3900], [-1280, 4300], [-1500, 4680],
  [-620, 4520], [2100, 420], [2680, 860], [3120, 240], [1760, 1480], [-360, 1880],
  [720, 3180], [360, -1280], [980, -1560], [2480, 1280],
];
const STUNT = { ramps: [], lip: null, air: null, just: false };

function stuntSpotOk(x, z) {
  if (typeof waterAt === 'function') { const w = waterAt(x, z); if (w === 'deep' || w === 'shallow') return false; }
  if (typeof insideBuilding === 'function' && insideBuilding(x, z, 5)) return false;
  if (typeof onPaved === 'function' && onPaved(x, z)) return false;
  return true;
}
function stuntFace(x, z) {
  for (const h of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.6, -0.8]) {
    const fx = Math.sin(h), fz = Math.cos(h); let good = true;
    for (let u = 6; u <= 26; u += 5) if (!stuntSpotOk(x + fx * u, z + fz * u)) good = false;
    if (good) return h;
  }
  return 0;
}
function stuntCount() { return STUNT.ramps.length; }
function stuntH(x, z) {
  let best = 0;
  for (const r of STUNT.ramps) {
    if (Math.abs(x - r.x) > 16 || Math.abs(z - r.z) > 16) continue;
    const dx = x - r.x, dz = z - r.z;
    const u = dx * Math.sin(r.h) + dz * Math.cos(r.h);
    const v = dx * Math.cos(r.h) - dz * Math.sin(r.h);
    if (u > -0.15 && u < r.L && Math.abs(v) < r.w / 2) { const y = Math.max(0, u) / r.L * r.H; if (y > best) best = y; }
  }
  return best;
}
function stuntRampAt(x, z) {
  for (const r of STUNT.ramps) {
    if (Math.abs(x - r.x) > 16 || Math.abs(z - r.z) > 16) continue;
    const dx = x - r.x, dz = z - r.z;
    const u = dx * Math.sin(r.h) + dz * Math.cos(r.h);
    const v = dx * Math.cos(r.h) - dz * Math.sin(r.h);
    if (u > 0.4 && u < r.L + 1.2 && Math.abs(v) < r.w / 2) return r.id;
  }
  return null;
}
function stuntMesh(r) {
  const g = new THREE.Group();
  const body = mkMat({ color: 0x2a211c });
  const yel = new THREE.MeshBasicMaterial({ color: 0xf0c431 });
  const hw = r.w / 2, H = r.H, L = r.L;
  const v = [[-hw, 0, 0], [hw, 0, 0], [-hw, 0, L], [hw, 0, L], [-hw, H, L], [hw, H, L]];
  const f = [[0, 2, 1], [1, 2, 3], [2, 4, 3], [3, 4, 5], [0, 4, 2], [1, 3, 5], [0, 1, 4], [1, 5, 4]];
  const arr = []; for (const t of f) for (const k of t) arr.push(v[k][0], v[k][1], v[k][2]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, body); mesh.castShadow = false; mesh.receiveShadow = true; g.add(mesh);
  for (let i = 0; i < 4; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(r.w * 0.92, 0.08, 0.55), i % 2 ? yel : body);
    const u = 1.2 + i * (L / 4.2); st.position.set(0, (u / L) * H + 0.05, u); g.add(st);
  }
  g.position.set(r.x, r.base || 0, r.z);
  g.rotation.y = r.h;
  scene.add(g); r.mesh = g;
}
function initStunts() {
  let n = 0;
  for (const [x, z] of STUNT_CANDIDATES) {
    if (!stuntSpotOk(x, z)) continue;
    if (STUNT.ramps.some((r) => Math.hypot(r.x - x, r.z - z) < 180)) continue;
    const h = stuntFace(x, z);
    const ramp = { id: 'r' + n, x, z, h, L: 11, w: 5.4, H: 3.15, base: groundH(x, z) };
    STUNT.ramps.push(ramp); stuntMesh(ramp); n++;
    if (n >= 15) break;
  }
  if (W.travel && STUNT.ramps[0] && !W.travel.some((t) => String(t[0]).includes('Kaskaderka'))) {
    const a = STUNT.ramps[0]; W.travel.splice(2, 0, ['Kaskaderka – rampy', a.x, a.z]);
  }
  window.__stunt = STUNT;
}
function stuntJournalCard() {
  const card = document.createElement('div'); card.className = 'jCard';
  const h = document.createElement('b'); h.textContent = 'Kaskaderka'; card.appendChild(h);
  const who = document.createElement('div'); who.className = 'jWho'; who.textContent = 'Rampy na łąkach i ścieżkach'; card.appendChild(who);
  const n = STUNT.ramps.length; const got = (SAVE.best && SAVE.best.stunt) ? Object.keys(SAVE.best.stunt).length : 0;
  const rec = document.createElement('div'); rec.className = 'jPay'; rec.textContent = 'Rampy: ' + got + '/' + n + (SAVE.stats && SAVE.stats.stuntFar ? ' · rekord ' + SAVE.stats.stuntFar + ' m' : ''); card.appendChild(rec);
  const p = document.createElement('p'); p.textContent = 'Rozpędź się na żółto-czarnej rampie. W powietrzu skręcaj i dodawaj gazu, żeby kręcić salto albo beczkę. Czyste lądowanie daje premię.'; card.appendChild(p);
  if (STUNT.ramps[0]) {
    const btns = document.createElement('div'); btns.className = 'jBtns';
    const gps = document.createElement('button'); gps.type = 'button'; gps.textContent = 'GPS';
    gps.onclick = () => { const a = STUNT.ramps[0]; navSet(a.x, a.z, 'Kaskaderka', { src: 'place' }); closeJournal(); toast('GPS: Kaskaderka', 1400); };
    btns.appendChild(gps); card.appendChild(btns);
  }
  return card;
}
function drawStuntMinimap(g, sc) {
  if (!STUNT.ramps.length) return;
  g.fillStyle = '#f0c431'; g.strokeStyle = '#2a211c'; g.lineWidth = 2 / sc;
  for (const r of STUNT.ramps) {
    g.save(); g.translate(r.x, r.z); g.rotate(-r.h);
    g.beginPath(); g.moveTo(0, -7 / sc); g.lineTo(5 / sc, 6 / sc); g.lineTo(-5 / sc, 6 / sc); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
}
function stuntPop(text) {
  let el = $('stuntPop');
  if (!el) { el = document.createElement('div'); el.id = 'stuntPop'; document.body.appendChild(el); }
  el.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
function stuntAir(c, dt) {
  if (!STUNT.air) {
    const ramp = STUNT.lip;
    STUNT.air = { t: 0, x: c.x, z: c.z, y0: c.y || 0, maxY: c.y || 0, pitch: 0, roll: 0, ramp };
    if (typeof hideNewsToast === 'function') hideNewsToast();
    if (ramp) { const spd = Math.hypot(c.vx, c.vz); if (spd > 8) c.vy = Math.max(c.vy || 0, Math.min(16, spd * 0.38 + 4)); }
  }
  const A = STUNT.air; A.t += dt; A.maxY = Math.max(A.maxY, c.y || 0);
  const { f, s } = inputAxes();
  const dp = -f * dt * 2.6, dr = -s * dt * 2.6;
  c.pitch += dp; c.roll += dr; A.pitch += dp; A.roll += dr;
}
function stuntLand(c, fall) {
  const A = STUNT.air; STUNT.air = null; STUNT.just = false;
  if (!A || !A.ramp || A.t < 0.35) { STUNT.lip = null; return; }
  const dist = Math.hypot(c.x - A.x, c.z - A.z);
  const flips = Math.round(A.pitch / (Math.PI * 2));
  const rolls = Math.round(A.roll / (Math.PI * 2));
  const crash = !!c.wrecked || fall < -9;
  let cash = Math.round(dist * 1.6 + A.t * 18 + Math.abs(flips) * 50 + Math.abs(rolls) * 40);
  if (!crash) cash += 30; else cash = Math.round(cash * 0.35);
  if (!SAVE.stats) SAVE.stats = {};
  if (!SAVE.best) SAVE.best = {};
  if (!SAVE.best.stunt) SAVE.best.stunt = {};
  const prev = SAVE.best.stunt[A.ramp] || 0;
  if (dist > prev) SAVE.best.stunt[A.ramp] = +dist.toFixed(1);
  SAVE.stats.stuntJumps = (SAVE.stats.stuntJumps | 0) + 1;
  SAVE.stats.stuntFar = Math.max(SAVE.stats.stuntFar | 0, Math.round(dist));
  SAVE.stats.stuntPads = Object.keys(SAVE.best.stunt).length;
  SAVE.stats.jumps = (SAVE.stats.jumps | 0) + 1;
  SAVE.stats.jumpBest = Math.max(SAVE.stats.jumpBest || 0, +A.t.toFixed(2));
  if (cash > 0) addMoney(cash, 'skok');
  else saveGame();
  let trick = '';
  if (Math.abs(flips) >= 1 && Math.abs(rolls) >= 1) trick = ' • SALTO I BECZKA';
  else if (Math.abs(flips) >= 1) trick = ' • SALTO';
  else if (Math.abs(rolls) >= 1) trick = ' • BECZKA';
  stuntPop((crash ? 'TWARDE! ' : 'SKOK! ') + Math.round(dist) + ' m • ' + A.t.toFixed(1).replace('.', ',') + ' s' + trick + (cash ? '  +' + cash + ' zł' : ''));
  if (typeof checkAchievements === 'function') checkAchievements();
  STUNT.just = true; STUNT.lip = null;
}
function stuntLanded() { const j = STUNT.just; STUNT.just = false; return j; }
function stuntHint() {
  const c = G.mode === 'car' ? activeCar : null;
  if (!c || c.air || c.scooter) return '';
  if (stuntRampAt(c.x, c.z) && Math.hypot(c.vx, c.vz) < 8) return 'Rozpędź się na rampie. W powietrzu skręcaj i gazuj.';
  return '';
}
function updateStunts() {
  const c = G.mode === 'car' ? activeCar : null;
  if (!c || c.scooter || c.air) return;
  const id = stuntRampAt(c.x, c.z); if (id) STUNT.lip = id;
}
