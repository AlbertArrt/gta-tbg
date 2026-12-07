// MELEE-FIGHT
// MELEE-FEEL: zamach, trafienie i powrót, stopklatka przy ciosie, odrzut ofiary.
// KICK-REMOVED: bez kopniaka, bez klawisza B, bez L1 i bez przycisku KOPNIAK.
// FIGHT-CAM: w bójce ta sama kamera z tyłu podjeżdża bliżej i lekko z boku.
// Pięści i broń biała na piechotę. Własne bryły, efekty i dźwięki.
// Bez broni palnej. Pula sprite'ów, wspólne materiały, bez alokacji na klatkę.
const MELEE_KINDS = {
  bat: { name: 'kij bejsbolowy', dmg: 18, reach: 1.75, cd: 0.48, color: 0xc9843a },
  bar: { name: 'łom', dmg: 26, reach: 1.5, cd: 0.62, color: 0x8a939c },
  plank: { name: 'deska', dmg: 14, reach: 1.95, cd: 0.55, color: 0xd7a15a },
};
const MELEE_SPOTS = [
  ['bat', 18, 28], ['bar', -70, 400], ['plank', -330, 900],
  ['bat', -250, 680], ['bar', 1160, -10], ['plank', 270, -540],
  ['bat', -70, -60], ['bar', -690, 640], ['plank', 500, 190],
];
const MELEE = {
  hp: 100, combo: 0, comboT: 0, atk: '', atkT: 0, dur: 0.42, side: 0, fin: 0, hitDone: 0, stepped: 0,
  kind: '', weapon: '', slot: -1, freeze: 0,
  cdP: 0, cdD: 0, dodge: 0, block: 0, hurtT: 0, swingId: 0,
  reqPunch: 0, reqDodge: 0, holdBlock: 0, bufW: null, bufT: null, bufC: null,
  hitAge: 99, cam: 0, camSide: 0, camHas: 0, camTx: 0, camTz: 0,
};
const MELEE_FIST = { dmg: 8, reach: 1.2, cd: 0.34 };

function meleeTex(draw) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d'); draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function meleeWord(word, fill) {
  return meleeTex((g) => {
    g.font = '800 78px sans-serif'; g.lineWidth = 12; g.strokeStyle = '#2a211c'; g.fillStyle = fill;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(word, 128, 68); g.fillText(word, 128, 68);
  });
}
function meleeStarTex() {
  return meleeTex((g) => {
    g.translate(128, 64); g.fillStyle = '#ffe14a'; g.strokeStyle = '#2a211c'; g.lineWidth = 6;
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 18 : 42; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.closePath(); g.fill(); g.stroke();
  });
}
function meleeProp(kind) {
  const g = new THREE.Group(); const spec = MELEE_KINDS[kind]; const mat = mkMat({ color: spec.color }); const dark = mkMat({ color: 0x2a211c });
  if (kind === 'bat') {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.7, 6), dark); h.position.y = 0.35; g.add(h);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.45, 6), mat); b.position.y = 0.85; g.add(b);
  } else if (kind === 'bar') {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 5), mat); h.position.y = 0.48; g.add(h);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.08), dark); tip.position.set(0.06, 0.95, 0); g.add(tip);
  } else {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.04), mat); b.position.y = 0.5; g.add(b);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.05), dark); s.position.y = 0.2; g.add(s);
  }
  g.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  return g;
}
function meleeSpot(x, z) {
  let px = x, pz = z;
  const wet = typeof waterAt === 'function' && waterAt(px, pz) !== 'dry';
  const inB = typeof insideBuilding === 'function' && insideBuilding(px, pz, 1.2);
  if ((wet || inB) && typeof nearestRoadPoint === 'function') {
    const rp = nearestRoadPoint(px, pz, true, 90);
    if (rp) { px = rp.x + 3; pz = rp.z; }
  }
  return { x: px, z: pz, y: groundH(px, pz) };
}
function initMelee() {
  MELEE.powMap = meleeWord('POW!', '#ffe14a');
  MELEE.bamMap = meleeWord('BAM!', '#ff7a5a');
  MELEE.starMap = meleeStarTex();
  MELEE.pow = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: MELEE.powMap, transparent: true, depthWrite: false }));
    s.visible = false; s.scale.set(0.85, 0.42, 1); scene.add(s); MELEE.pow.push({ s, t: 1, life: 0.36 });
  }
  MELEE.stars = [];
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: MELEE.starMap, transparent: true, depthWrite: false }));
    s.visible = false; s.scale.set(0.55, 0.28, 1); scene.add(s); MELEE.stars.push({ s, ped: -1 });
  }
  MELEE.hand = {};
  MELEE.drops = MELEE_SPOTS.map(([kind, x, z]) => {
    const p = meleeSpot(x, z); const mesh = meleeProp(kind); mesh.position.set(p.x, p.y, p.z); scene.add(mesh);
    if (!MELEE.hand[kind]) { const h = meleeProp(kind); h.visible = false; scene.add(h); MELEE.hand[kind] = h; }
    return { kind, x: p.x, z: p.z, y: p.y, mesh, on: true, wet: typeof waterAt === 'function' ? waterAt(p.x, p.z) : 'dry' };
  });
  const bad = MELEE.drops.filter((d) => d.wet === 'deep');
  if (bad.length) console.warn('MELEE-FIGHT', bad.map((d) => [d.kind, Math.round(d.x), Math.round(d.z)]));
  else console.log('MELEE-FIGHT ok', MELEE.drops.length);
  window.__melee = MELEE;
}
function meleeNear() {
  let best = null, bd = 1.7;
  for (const d of MELEE.drops) {
    if (!d.on) continue; const dist = Math.hypot(d.x - player.x, d.z - player.z); if (dist < bd) { bd = dist; best = d; }
  }
  return best;
}
function meleeTake(d) {
  if (MELEE.slot >= 0) meleeDrop(true);
  d.on = false; d.mesh.visible = false; MELEE.weapon = d.kind; MELEE.slot = MELEE.drops.indexOf(d);
  toast('Podnosisz: ' + MELEE_KINDS[d.kind].name + '.', 1200);
}
function meleeDrop(quiet) {
  if (!MELEE.weapon) return;
  const d = MELEE.slot >= 0 ? MELEE.drops[MELEE.slot] : null;
  if (d) { d.on = true; d.x = player.x; d.z = player.z; d.y = groundH(player.x, player.z); d.mesh.visible = true; d.mesh.position.set(d.x, d.y, d.z); }
  if (MELEE.hand[MELEE.weapon]) { const h = MELEE.hand[MELEE.weapon]; h.visible = false; if (h.parent) h.parent.remove(h); scene.add(h); }
  MELEE.weapon = ''; MELEE.slot = -1;
  if (!quiet) toast('Rzuciłeś broń.', 900);
}
function meleeAction() {
  if (G.mode !== 'foot' || G.cut) return false;
  const near = meleeNear();
  if (near) { meleeTake(near); return true; }
  if (MELEE.weapon) {
    const nearCar = cars.some((c) => c.g.visible && Math.hypot(c.x - player.x, c.z - player.z) < 3.8);
    if (!nearCar) { meleeDrop(false); return true; }
  }
  return false;
}
function meleeStow() { if (typeof MELEE !== 'undefined' && MELEE.weapon) meleeDrop(true); }
function meleeBuf(key, dur, fill) {
  const ac = typeof audioCtx === 'function' ? audioCtx() : null; if (!ac) return null;
  if (MELEE[key] && MELEE[key].sampleRate === ac.sampleRate) return MELEE[key];
  const n = Math.floor(ac.sampleRate * dur); const b = ac.createBuffer(1, n, ac.sampleRate); const d = b.getChannelData(0);
  fill(d, n, ac.sampleRate); MELEE[key] = b; return b;
}
function meleePlay(buf, vol) {
  const ac = typeof audioCtx === 'function' ? audioCtx() : null; if (!ac || !buf) return;
  const src = ac.createBufferSource(), g = ac.createGain();
  g.gain.value = vol * (typeof sfxVol === 'function' ? sfxVol() : 0.7);
  src.buffer = buf; src.connect(g); g.connect(ac.destination); src.start();
}
function meleeWhoosh() {
  meleePlay(meleeBuf('bufW', 0.12, (d, n) => { for (let i = 0; i < n; i++) { const k = i / n; d[i] = (Math.random() * 2 - 1) * Math.sin(k * Math.PI) * (0.3 + k); } }), 0.16);
}
function meleeThump(weapon) {
  meleePlay(meleeBuf(weapon ? 'bufC' : 'bufT', 0.14, (d, n, rate) => {
    const f = weapon ? 180 : 90;
    for (let i = 0; i < n; i++) { const k = 1 - i / n; d[i] = Math.sin(i / rate * f * Math.PI * 2) * k * k + (Math.random() * 2 - 1) * k * 0.25; }
  }), weapon ? 0.34 : 0.28);
}
function meleeBurst(word, x, y, z, hx, hz) {
  const p = MELEE.pow.find((q) => q.t >= q.life); if (!p) return;
  const rx = hz, rz = -hx;
  p.t = 0; p.s.material.map = word === 'BAM' ? MELEE.bamMap : MELEE.powMap; p.s.material.opacity = 1;
  p.x = x + rx * 0.55; p.y = y + 0.35; p.z = z + rz * 0.55; p.s.position.set(p.x, p.y, p.z); p.s.visible = true;
}
function meleeAim() {
  if (typeof TR === 'undefined') return;
  const fx = Math.sin(player.h), fz = Math.cos(player.h);
  let best = null, bd = 2.35;
  for (const p of TR.peds) {
    if (!p.on || p.state === 'fall') continue;
    const dx = p.x - player.x, dz = p.z - player.z, dist = Math.hypot(dx, dz);
    if (dist < 0.2 || dist > bd) continue;
    if ((dx * fx + dz * fz) / dist < 0.15) continue;
    bd = dist; best = p;
  }
  if (!best) return;
  const want = Math.atan2(best.x - player.x, best.z - player.z);
  let dh = want - player.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  player.h += dh * 0.72; G.yaw = player.h;
}
function meleeBegin() {
  const spec = MELEE.weapon ? MELEE_KINDS[MELEE.weapon] : MELEE_FIST;
  if (MELEE.atk || MELEE.cdP > 0) return;
  MELEE.cdP = spec.cd;
  MELEE.fin = MELEE.combo >= 2 ? 1 : 0;
  MELEE.atk = MELEE.weapon ? 'weapon' : 'punch';
  MELEE.kind = MELEE.atk; MELEE.atkT = 0; MELEE.hitDone = 0; MELEE.stepped = 0; MELEE.swingId++;
  MELEE.dur = MELEE.atk === 'weapon' ? 0.58 : 0.4;
  MELEE.side = MELEE.side ? 0 : 1;
  meleeAim(); meleeWhoosh();
}
function meleeConnect() {
  const spec = MELEE.weapon ? MELEE_KINDS[MELEE.weapon] : MELEE_FIST;
  const fx = Math.sin(player.h), fz = Math.cos(player.h);
  const hx = player.x + fx * spec.reach * 0.72, hz = player.z + fz * spec.reach * 0.72;
  let hit = 0;
  const mul = 1 + Math.min(2, MELEE.combo) * 0.22;
  const word = MELEE.fin || MELEE.weapon ? 'BAM' : 'POW';
  if (typeof TR !== 'undefined') for (const p of TR.peds) {
    if (!p.on || p.state === 'fall' || p.hitId === MELEE.swingId) continue;
    const dx = p.x - player.x, dz = p.z - player.z;
    if (dx * fx + dz * fz < 0.05) continue;
    if (Math.hypot(p.x - hx, p.z - hz) > 1.45) continue;
    p.hitId = MELEE.swingId; meleeHitPed(p, spec.dmg * mul, fx, fz, !!MELEE.fin); hit++;
    meleeBurst(word, p.x, groundH(p.x, p.z) + (p.hop || 0) + 1.55, p.z, fx, fz);
  }
  if (hit) {
    MELEE.combo = Math.min(3, MELEE.combo + 1); MELEE.comboT = 1.2;
    MELEE.hitAge = 0; MELEE.freeze = MELEE.fin ? 0.08 : 0.055;
    if (!SAVE.stats) SAVE.stats = {}; SAVE.stats.meleeHits = (SAVE.stats.meleeHits | 0) + 1;
    if (typeof checkAchievements === 'function') checkAchievements();
    meleeThump(!!MELEE.weapon); G.shake = Math.min(0.7, (G.shake || 0) + (MELEE.fin ? 0.42 : 0.22));
  }
}
function meleeHitPed(p, dmg, fx, fz, fin) {
  if (p.hp == null) p.hp = 40;
  if (!p.role) p.role = p.i % 5 === 0 ? 'tough' : 'calm';
  p.hp -= dmg;
  const down = p.hp <= 0 || dmg >= 12;
  p.fh = Math.atan2(fx, fz);
  p.fvx = fx * (down ? 5.2 : 1.4); p.fvz = fz * (down ? 5.2 : 1.4);
  p.x += fx * (down ? 0.7 : 0.15); p.z += fz * (down ? 0.7 : 0.15);
  p.freeze = fin ? 0.08 : 0.05;
  if (down) {
    p.state = 'fall'; p.t = 0; p.melee = 1; p.hop = 0.05; p.vy = fin ? 4.2 : 3.1; p.spin = 0; p.dust = 0;
    if (p.hp <= 0 && !p.counted) { p.counted = 1; if (!SAVE.stats) SAVE.stats = {}; SAVE.stats.meleeDown = (SAVE.stats.meleeDown | 0) + 1; if (typeof checkAchievements === 'function') checkAchievements(); }
  } else {
    p.flinch = 0.22;
    if (p.role === 'tough') { p.state = 'fight'; p.t = 0.35; }
    else { p.state = 'flee'; p.t = 3.2; p.fx = player.x; p.fz = player.z; }
  }
  if (!p.crimeAt || performance.now() - p.crimeAt > 2600) { p.crimeAt = performance.now(); if (typeof crime === 'function') crime('brawl'); }
}
function meleeDust(x, z) {
  if (typeof emitPart !== 'function' || typeof DRV === 'undefined' || !DRV.smoke) return;
  const y = groundH(x, z) + 0.15;
  emitPart(DRV.smoke, x, y, z, 0.6, 0.8, 0.2, 0.35, 0.25, 0.7, '#d9d0c4', 0.7, 0, 2);
  emitPart(DRV.smoke, x, y, z, -0.5, 0.6, -0.3, 0.35, 0.2, 0.6, '#efe8dc', 0.65, 0, 2);
}
function meleeHurtPlayer(n, x, z) {
  if (G.cut || G.mode !== 'foot' || MELEE.dodge > 0) return;
  const hit = MELEE.block > 0 ? Math.max(1, n * 0.25) : n;
  MELEE.hp = Math.max(0, MELEE.hp - hit); MELEE.hurtT = 0; MELEE.hitAge = 0; MELEE.react = 0.45;
  if (MELEE.block <= 0) {
    const dx = player.x - x, dz = player.z - z, L = Math.hypot(dx, dz) || 1;
    player.x += dx / L * 0.35; player.z += dz / L * 0.35;
    meleeBurst('POW', player.x, player.y + 1.5, player.z); G.shake = Math.min(0.4, (G.shake || 0) + 0.12);
  }
  meleeThump(false); if (typeof hpHud === 'function') hpHud();
  if (MELEE.hp <= 0) meleeKo();
}
function meleeKo() {
  if (G.cut) return; MELEE.hp = 100;
  banner('NOKAUT!', 'wasted', 2800); meleeThump(true);
  const fee = Math.min(SAVE.money, 40);
  G.cut = { t: 1.8, fn: () => {
    meleeDrop(true); if (typeof setStars === 'function') setStars(0);
    if (fee) addMoney(-fee, 'szpital');
    const h = (typeof PLACES !== 'undefined' && PLACES.szpital) ? PLACES.szpital : [0, 0];
    respawnAt(h, 'Szpital – otrząsnąłeś się po bójce');
    if (typeof hpHud === 'function') hpHud();
  } };
}
function meleePedPose(p) {
  if (!(p.wind > 0)) return 0;
  const u = 1 - p.wind / (p.wind0 || 0.5);
  if (u < 0.5) return 0.95 * (u / 0.5);
  if (u < 0.72) return 0.95 - ((u - 0.5) / 0.22) * 2.7;
  return -1.75 * Math.max(0, 1 - (u - 0.72) / 0.28);
}
// KICK-REMOVED: przechodzień oddaje tylko ciosem, z krótkim zamachem.
function meleePedFight(p, dt, f) {
  if (p.freeze > 0) return;
  const dx = f.x - p.x, dz = f.z - p.z, L = Math.hypot(dx, dz) || 1;
  p.h = Math.atan2(dx, dz);
  if (p.wind > 0) {
    p.wind -= dt;
    const u = 1 - p.wind / (p.wind0 || 0.5);
    if (!p.swung && u >= 0.62) { p.swung = 1; if (L < 1.65 && G.mode === 'foot') meleeHurtPlayer(7, p.x, p.z); }
    if (p.wind <= 0) { p.wind = 0; p.swung = 0; p.t = 0.65; }
    return;
  }
  p.t -= dt;
  if (L > 1.4) {
    const nx = p.x + dx / L * 2.1 * dt, nz = p.z + dz / L * 2.1 * dt;
    collideCircle(nx, nz, 0.35, col, true); p.x = col.x; p.z = col.z;
  } else if (p.t <= 0 && G.mode === 'foot') { p.wind0 = 0.5; p.wind = 0.5; p.swung = 0; p.t = 0.4; }
}
function meleeMix(rest, wind, hit, k, w0, a1) {
  if (k < w0) return rest + (wind - rest) * (k / (w0 || 1));
  if (k < a1) return wind + (hit - wind) * ((k - w0) / ((a1 - w0) || 1));
  return hit + (rest - hit) * ((k - a1) / ((1 - a1) || 1));
}
function meleeStrike() {
  if (!MELEE.atk) return;
  const k = Math.min(1, MELEE.atkT / (MELEE.dur || 0.4));
  const w0 = MELEE.atk === 'weapon' ? 0.34 : 0.28;
  const a1 = MELEE.atk === 'weapon' ? 0.52 : 0.46;
  if (!MELEE.stepped && k >= w0 && k < a1) {
    MELEE.stepped = 1;
    const fx = Math.sin(player.h), fz = Math.cos(player.h);
    const nx = player.x + fx * 0.42, nz = player.z + fz * 0.42;
    collideCircle(nx, nz, 0.35, col, true);
    if (!(typeof waterAt === 'function' && waterAt(col.x, col.z) === 'deep')) { player.x = col.x; player.z = col.z; }
  }
  if (!MELEE.hitDone && k >= a1 - 0.04) { MELEE.hitDone = 1; meleeConnect(); }
}
function meleePose() {
  const u = player.mesh && player.mesh.userData; if (!u) return;
  if (u.actor) { actorMelee(u.actor); meleeStrike(); return; }
  if (!u.armR) return;
  u.body.rotation.x = 0; u.body.rotation.y = 0; u.body.rotation.z = 0;
  u.armL.rotation.z = 0; u.armR.rotation.z = 0; u.legL.rotation.z = 0; u.legR.rotation.z = 0;
  if (MELEE.block > 0 && !MELEE.atk) {
    u.armL.rotation.x = u.armR.rotation.x = -2.15; u.armL.rotation.z = 0.45; u.armR.rotation.z = -0.45; return;
  }
  if (MELEE.dodge > 0 && !MELEE.atk) {
    const s = Math.sin((0.32 - MELEE.dodge) / 0.32 * Math.PI);
    u.body.rotation.z = s * 0.75; u.body.rotation.x = s * 0.35; return;
  }
  if (!MELEE.atk) {
    if (MELEE.weapon) { u.armR.rotation.x = -1.05; u.armR.rotation.z = -0.45; }
    return;
  }
  const k = Math.min(1, MELEE.atkT / (MELEE.dur || 0.4));
  const w0 = MELEE.atk === 'weapon' ? 0.34 : 0.28;
  const a1 = MELEE.atk === 'weapon' ? 0.52 : 0.46;
  const side = MELEE.side ? -1 : 1;
  const arm = side > 0 ? u.armR : u.armL;
  const other = side > 0 ? u.armL : u.armR;
  if (MELEE.atk === 'punch') {
    if (MELEE.fin) {
      arm.rotation.x = meleeMix(0.15, 0.7, -2.45, k, w0, a1);
      arm.rotation.z = side * meleeMix(0, 0.2, 0.55, k, w0, a1);
      u.body.rotation.x = meleeMix(0, 0.28, -0.4, k, w0, a1);
    } else {
      arm.rotation.x = meleeMix(0, 0.85, -2.15, k, w0, a1);
      arm.rotation.z = side * meleeMix(0, 0.2, 0.85, k, w0, a1);
      u.body.rotation.y = side * meleeMix(0, -0.45, 0.7, k, w0, a1);
    }
    other.rotation.x = meleeMix(0, -0.3, -0.2, k, w0, a1);
  } else {
    u.armR.rotation.x = meleeMix(-1, -2.55, -0.25, k, w0, a1);
    u.armR.rotation.z = meleeMix(-0.4, 0.7, -1.45, k, w0, a1);
    u.body.rotation.y = meleeMix(0, -0.35, 0.85, k, w0, a1);
  }
  meleeStrike();
}
function meleeCamSide() {
  const yaw = G.yaw, y = player.y + 1.15;
  const bx = -Math.sin(yaw) * 2.2, bz = -Math.cos(yaw) * 2.2;
  const rx = Math.cos(yaw) * 1.7, rz = -Math.sin(yaw) * 1.7;
  const right = typeof camBlocked !== 'function' || !camBlocked(player.x + bx + rx, player.z + bz + rz, y);
  const left = typeof camBlocked !== 'function' || !camBlocked(player.x + bx - rx, player.z + bz - rz, y);
  return right || !left ? 1 : -1;
}
// FIGHT-CAM: 0..1. Wejście szybkie, powrót około 2 s po końcu bójki. Jedno przejście po przechodniach.
function meleeCam(dt) {
  let on = G.mode === 'foot' && !G.cut && MELEE.hitAge < 3;
  let best = null, bd = 6, rank = 9;
  if (G.mode === 'foot' && !G.cut && typeof TR !== 'undefined') {
    const fx = Math.sin(player.h), fz = Math.cos(player.h);
    for (const p of TR.peds) {
      if (!p.on) continue;
      const dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz);
      if (d > 5.5 || d < 0.15) continue;
      const front = (dx * fx + dz * fz) / d > 0.2;
      if (!on && d <= 4 && p.state !== 'fall' && (p.state === 'fight' || (MELEE.atk && front))) on = true;
      const r = p.state === 'fight' ? 0 : (p.state === 'fall' && p.melee) || p.flinch > 0 ? 1 : (front ? 2 : 3);
      if (r > 2 || (r === 2 && d > 4)) continue;
      if (r < rank || (r === rank && d < bd)) { rank = r; bd = d; best = p; }
    }
  }
  if (on) MELEE.cam = Math.min(1, MELEE.cam + dt * 3.2);
  else MELEE.cam = Math.max(0, MELEE.cam - dt * 0.5);
  if (MELEE.cam > 0.02 && best) {
    if (!MELEE.camHas) { MELEE.camTx = best.x; MELEE.camTz = best.z; }
    else { const k = Math.min(1, dt * 8); MELEE.camTx += (best.x - MELEE.camTx) * k; MELEE.camTz += (best.z - MELEE.camTz) * k; }
    MELEE.camHas = 1;
  } else if (MELEE.cam <= 0.02) MELEE.camHas = 0;
  if (MELEE.cam < 0.04) MELEE.camSide = 0;
  else if (!MELEE.camSide) MELEE.camSide = meleeCamSide();
  return G.mode === 'foot' ? MELEE.cam : 0;
}
function meleeHint() {
  if (G.mode !== 'foot') return '';
  const n = meleeNear(); if (!n) return '';
  return (padOn() ? '△' : isTouch ? 'Dotknij' : 'E') + ': podnieś – ' + MELEE_KINDS[n.kind].name;
}
function updateMelee(dt) {
  if (!MELEE.drops) return;
  if (MELEE.freeze > 0) MELEE.freeze = Math.max(0, MELEE.freeze - dt);
  const live = MELEE.freeze > 0 ? 0 : dt;
  if (MELEE.hitAge < 30) MELEE.hitAge += dt;
  if (MELEE.react > 0) MELEE.react -= dt;
  MELEE.cdP = Math.max(0, MELEE.cdP - dt); MELEE.cdD = Math.max(0, MELEE.cdD - dt);
  MELEE.dodge = Math.max(0, MELEE.dodge - live);
  if (MELEE.atk) { MELEE.atkT += live; if (MELEE.atkT >= MELEE.dur) MELEE.atk = ''; }
  if (MELEE.comboT > 0) { MELEE.comboT -= dt; if (MELEE.comboT <= 0) MELEE.combo = 0; }
  const foot = G.mode === 'foot' && !G.cut && player.onGround;
  const hold = !!(G.touch.unik || G.keys.has('KeyN') || MELEE.holdBlock);
  MELEE.block = foot && hold && MELEE.dodge <= 0 ? 1 : 0;
  if (foot && MELEE.hurtT < 8) MELEE.hurtT += dt;
  if (foot && MELEE.hurtT > 8 && MELEE.hp < 100) { MELEE.hp = Math.min(100, MELEE.hp + dt * 8); if (typeof hpHud === 'function' && (MELEE.hp % 4) < dt * 8) hpHud(); }
  if (foot) {
    const nDown = G.keys.has('KeyN'); if (nDown && !MELEE.nWas) MELEE.reqDodge = 1; MELEE.nWas = nDown ? 1 : 0;
    const punch = MELEE.reqPunch || G.keys.has('KeyV');
    const dodge = MELEE.reqDodge;
    if (dodge && MELEE.cdD <= 0 && !MELEE.atk) {
      MELEE.cdD = 0.85; MELEE.dodge = 0.28;
      const { f, s } = inputAxes();
      let mx = -Math.sin(player.h), mz = -Math.cos(player.h);
      if (Math.hypot(f, s) > 0.25) {
        const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), rx = -Math.cos(G.yaw), rz = Math.sin(G.yaw);
        mx = fx * f + rx * s; mz = fz * f + rz * s; const L = Math.hypot(mx, mz) || 1; mx /= L; mz /= L;
      }
      const nx = player.x + mx * 1.6, nz = player.z + mz * 1.6;
      collideCircle(nx, nz, 0.35, col, true);
      if (!(typeof waterAt === 'function' && waterAt(col.x, col.z) === 'deep')) { player.x = col.x; player.z = col.z; }
    } else if (punch && MELEE.block <= 0) meleeBegin();
  }
  MELEE.reqPunch = MELEE.reqDodge = 0;
  const hand = MELEE.weapon ? MELEE.hand[MELEE.weapon] : null;
  for (const k in MELEE.hand) if (MELEE.hand[k] !== hand) { MELEE.hand[k].visible = false; if (MELEE.hand[k].parent) MELEE.hand[k].parent.remove(MELEE.hand[k]); }
  const grip = player.mesh && player.mesh.userData && (player.mesh.userData.hand || player.mesh.userData.armR);
  if (hand && grip) {
    if (hand.parent !== grip) {
      if (hand.parent) hand.parent.remove(hand); grip.add(hand);
      if (player.mesh.userData.hand) {
        const fit = (player.mesh.userData.actor && player.mesh.userData.actor.fit) || 1;
        hand.position.set(0, 0.1, 0); hand.rotation.set(0.15, 0, 0.2); hand.scale.setScalar(1 / fit);
      } else { hand.position.set(0.02, -0.58, 0.08); hand.rotation.set(0.15, 0, 0); hand.scale.setScalar(1); }
    }
    hand.visible = foot;
  }
  if (foot) meleePose();
  const bob = Math.sin(performance.now() * 0.003);
  for (const d of MELEE.drops) if (d.on) d.mesh.position.y = d.y + 0.15 + bob * 0.06;
  for (const p of MELEE.pow) {
    if (p.t >= p.life) { if (p.s.visible) p.s.visible = false; continue; }
    p.t += dt; const k = p.t / p.life; p.s.position.set(p.x, p.y + k * 0.6, p.z); p.s.material.opacity = 1 - k;
  }
  let si = 0;
  if (typeof TR !== 'undefined') for (const ped of TR.peds) {
    if (!ped.on || ped.state !== 'fall' || !ped.melee || si >= MELEE.stars.length) continue;
    const st = MELEE.stars[si++]; st.ped = ped.i; st.s.visible = true;
    st.s.position.set(ped.x, groundH(ped.x, ped.z) + (ped.hop || 0) + 1.15 + bob * 0.08, ped.z);
  }
  for (; si < MELEE.stars.length; si++) if (MELEE.stars[si].s.visible) MELEE.stars[si].s.visible = false;
  const near = foot ? meleeNear() : null;
  if (near && MELEE.slot < 0 && Math.hypot(near.x - player.x, near.z - player.z) < 1.05) meleeTake(near);
}
