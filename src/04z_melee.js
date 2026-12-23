// MELEE-FIGHT
// MELEE-FEEL: zamach, trafienie i powrót, stopklatka przy ciosie, odrzut ofiary.
// KICK-REMOVED: bez kopniaka, bez klawisza B, bez L1 i bez przycisku KOPNIAK.
// FIGHT-CAM: w bójce ta sama kamera z tyłu podjeżdża bliżej i lekko z boku.
// FIGHT-CAM-2: kadr na obu, z boku ręki która bije, bez skakania na każdy cios.
// Pięści i broń biała na piechotę. Własne bryły, efekty i dźwięki.
// Bez broni palnej. Pula sprite'ów, wspólne materiały, bez alokacji na klatkę.
const MELEE_KINDS = {
  bat: { name: bi('kij bejsbolowy', 'baseball bat'), dmg: 18, reach: 1.75, cd: 0.48, color: 0xc9843a },
  bar: { name: bi('łom', 'crowbar'), dmg: 26, reach: 1.5, cd: 0.62, color: 0x8a939c },
  plank: { name: bi('deska', 'plank'), dmg: 14, reach: 1.95, cd: 0.55, color: 0xd7a15a },
};
const MELEE_SPOTS = [
  ['bat', 260, 120], ['bar', -70, 400], ['plank', -330, 900],
  ['bat', -250, 680], ['bar', 1160, -10], ['plank', 270, -540],
  ['bat', -70, -60], ['bar', -690, 640], ['plank', 500, 190],
];
const MELEE = {
  hp: 100, combo: 0, comboT: 0, atk: '', atkT: 0, dur: 0.42, side: 0, fin: 0, hitDone: 0, stepped: 0,
  kind: '', weapon: '', slot: -1, freeze: 0,
  cdP: 0, cdD: 0, dodge: 0, block: 0, hurtT: 0, swingId: 0,
  reqPunch: 0, reqDodge: 0, holdBlock: 0, bufW: null, bufT: null, bufC: null,
  hitAge: 99, cam: 0, camSide: 0, camHold: 0, camHas: 0, camTx: 0, camTz: 0,
  camYaw: 0, camYawIn: 0, sideWait: 0, camSep: 1.6,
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
  toast(txt('Podnosisz: ', 'You pick up the ') + MELEE_KINDS[d.kind].name + '.', 1200);
}
function meleeDrop(quiet) {
  if (!MELEE.weapon) return;
  const d = MELEE.slot >= 0 ? MELEE.drops[MELEE.slot] : null;
  if (d) { d.on = true; d.x = player.x; d.z = player.z; d.y = groundH(player.x, player.z); d.mesh.visible = true; d.mesh.position.set(d.x, d.y, d.z); }
  if (MELEE.hand[MELEE.weapon]) { const h = MELEE.hand[MELEE.weapon]; h.visible = false; if (h.parent) h.parent.remove(h); scene.add(h); }
  MELEE.weapon = ''; MELEE.slot = -1;
  if (!quiet) toast(txt('Rzuciłeś broń.', 'You dropped the weapon.'), 900);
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
  const ac = typeof audioCtx === 'function' ? audioCtx() : null; if (!ac || !buf || G.paused) return;
  const level = typeof sfxVol === 'function' ? sfxVol() : 0.7; if (level <= 0.001) return;
  const src = ac.createBufferSource(), g = ac.createGain();
  g.gain.value = vol * level;
  src.buffer = buf; src.connect(g); g.connect(ac.destination); src.start();
}
function meleeFresh(dur, fill) {
  const ac = typeof audioCtx === 'function' ? audioCtx() : null; if (!ac) return null;
  const n = Math.floor(ac.sampleRate * dur); const b = ac.createBuffer(1, n, ac.sampleRate); const d = b.getChannelData(0);
  fill(d, n, ac.sampleRate); return b;
}
function meleeWhoosh() {
  const sweep = 0.92 + Math.random() * 0.18;
  meleePlay(meleeFresh(0.18, (d, n, rate) => {
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const env = Math.sin(Math.PI * Math.min(1, k * 1.15)) * (0.25 + 0.75 * k);
      const w = Math.random() * 2 - 1;
      lp += (w - lp) * (0.08 + 0.35 * k * sweep);
      d[i] = (w * 0.35 + lp * 0.9) * env;
    }
  }), 0.28);
}
function meleeThump(weapon) {
  const body = (weapon ? 168 : 78) * (0.9 + Math.random() * 0.22);
  const slap = (weapon ? 420 : 240) * (0.88 + Math.random() * 0.28);
  const dur = weapon ? 0.22 : 0.2;
  meleePlay(meleeFresh(dur, (d, n, rate) => {
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate, k = 1 - i / n;
      const thump = Math.sin(t * body * Math.PI * 2 * (1 - t * 1.6)) * Math.exp(-t * 16);
      const crack = Math.sin(t * slap * Math.PI * 2) * Math.exp(-t * 38);
      const w = Math.random() * 2 - 1;
      lp += (w - lp) * 0.18;
      const flesh = lp * Math.exp(-t * 22);
      d[i] = thump * 0.95 + crack * 0.28 + flesh * 0.55 + w * Math.exp(-t * 70) * 0.22;
      d[i] *= k > 0 ? 1 : 0;
    }
  }), weapon ? 0.52 : 0.46);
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
    if (Math.hypot(p.x - hx, p.z - hz) > 1.15) continue;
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
  MELEE.hp = Math.max(0, MELEE.hp - hit); MELEE.hurtT = 0; MELEE.hitAge = 0;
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
  banner(txt('NOKAUT!', 'KNOCKOUT!'), 'wasted', 2800); meleeThump(true);
  const fee = Math.min(SAVE.money, 40);
  G.cut = { t: 1.8, fn: () => {
    meleeDrop(true); if (typeof setStars === 'function') setStars(0);
    if (fee) addMoney(-fee, 'szpital');
    const h = (typeof PLACES !== 'undefined' && PLACES.szpital) ? PLACES.szpital : [0, 0];
    respawnAt(h, txt('Szpital – otrząsnąłeś się po bójce', 'Hospital – you shook off the fight'));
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
function meleePose() {
  const u = player.mesh && player.mesh.userData; if (!u || !u.armR) return;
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
  if (!MELEE.stepped && k >= w0 && k < a1) {
    MELEE.stepped = 1;
    const fx = Math.sin(player.h), fz = Math.cos(player.h);
    const nx = player.x + fx * 0.42, nz = player.z + fz * 0.42;
    collideCircle(nx, nz, 0.35, col, true);
    if (!(typeof waterAt === 'function' && waterAt(col.x, col.z) === 'deep')) { player.x = col.x; player.z = col.z; }
  }
  if (!MELEE.hitDone && k >= a1 - 0.04) { MELEE.hitDone = 1; meleeConnect(); }
}
function fightCamBlocked(x, z) {
  if (typeof W !== 'undefined' && W.treeGrid) {
    let tree = false;
    W.treeGrid.query(x, z, 1.15, (i) => {
      const s = W.treeGrid.s;
      if ((s[i * 4] - x) ** 2 + (s[i * 4 + 1] - z) ** 2 < 0.5 ** 2) tree = true;
    });
    if (tree) return true;
  }
  if (typeof cars !== 'undefined') for (const c of cars) {
    if (!c.g || !c.g.visible) continue;
    if (Math.abs(c.x - x) > 6 || Math.abs(c.z - z) > 6) continue;
    if ((c.x - x) ** 2 + (c.z - z) ** 2 < 1.65 ** 2) return true;
  }
  return false;
}
function meleeCamClear(side) {
  const yaw = MELEE.camYawIn ? MELEE.camYaw : player.h;
  const back = 3.3, off = 1.7 * side;
  const x = player.x - Math.sin(yaw) * back + Math.cos(yaw) * off;
  const z = player.z - Math.cos(yaw) * back - Math.sin(yaw) * off;
  const y = player.y + 1.25;
  if (typeof camBlocked === 'function' && camBlocked(x, z, y)) return 0.12;
  if (fightCamBlocked(x, z)) return 0.22;
  if (typeof bvhCamDist === 'function') {
    const t = bvhCamDist(player.x, y, player.z, x - player.x, 0, z - player.z);
    if (t != null && t < 0.9) return t;
  }
  return 1;
}
// FIGHT-CAM-2: 0..1. Jedna strona trzymana z histerezą. Powrót około 2 s. Auto gasi od razu.
function meleeCam(dt) {
  if (G.mode !== 'foot') {
    MELEE.cam = 0; MELEE.camHas = 0; MELEE.camHold = 0; MELEE.camSide = 0; MELEE.camYawIn = 0; MELEE.sideWait = 0;
    return 0;
  }
  let on = !G.cut && MELEE.hitAge < 3;
  let best = null, bd = 8, rank = 9;
  if (!G.cut && typeof TR !== 'undefined') {
    const fx = Math.sin(player.h), fz = Math.cos(player.h);
    for (const p of TR.peds) {
      if (!p.on) continue;
      const dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz);
      if (d > 7.2 || d < 0.15) continue;
      const front = (dx * fx + dz * fz) / d > 0.15;
      const fallen = p.state === 'fall' && p.melee;
      const hostile = p.state === 'fight';
      if (!on && d <= 4 && (hostile || (MELEE.atk && front))) on = true;
      let r = 4;
      if (fallen && MELEE.hitAge < 2.4) r = 0;
      else if (hostile) r = 1;
      else if (fallen || p.flinch > 0) r = 2;
      else if (front && (MELEE.atk || MELEE.hitAge < 3)) r = 3;
      if (r > 3 || (r === 3 && d > 4)) continue;
      if (r < rank || (r === rank && d < bd)) { rank = r; bd = d; best = p; }
    }
  }
  if (!G.cut && !on && typeof POL !== 'undefined' && typeof WANT !== 'undefined' && WANT.stars > 0) {
    for (const f of POL.foot) {
      if (!f.on || f.leave) continue;
      const d = Math.hypot(f.x - player.x, f.z - player.z);
      if (d > 4 || d < 0.2) continue;
      on = true;
      if (d < bd) { bd = d; best = f; rank = 1; }
    }
  }
  if (on) MELEE.cam = Math.min(1, MELEE.cam + dt * 2.6);
  else MELEE.cam = Math.max(0, MELEE.cam - dt * 0.5);
  if (!MELEE.camYawIn) { MELEE.camYaw = player.h; MELEE.camYawIn = 1; }
  let dy = player.h - MELEE.camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  MELEE.camYaw += dy * Math.min(1, dt * 3.2);
  if (MELEE.cam > 0.04 && best) {
    const sep = Math.hypot(best.x - player.x, best.z - player.z);
    if (!MELEE.camHas) { MELEE.camTx = best.x; MELEE.camTz = best.z; MELEE.camSep = sep; }
    else {
      const k = Math.min(1, dt * 4.5);
      MELEE.camTx += (best.x - MELEE.camTx) * k; MELEE.camTz += (best.z - MELEE.camTz) * k;
      MELEE.camSep += (sep - MELEE.camSep) * k;
    }
    MELEE.camHas = 1;
    const prefer = (MELEE.weapon || !MELEE.side) ? 1 : -1;
    if (!MELEE.camHold) {
      const a = meleeCamClear(prefer), b = meleeCamClear(-prefer);
      MELEE.camHold = a + 0.08 >= b ? prefer : -prefer;
      MELEE.camSide = MELEE.camHold;
      MELEE.sideWait = 0;
    } else {
      const cur = meleeCamClear(MELEE.camHold), alt = meleeCamClear(-MELEE.camHold);
      if (cur < 0.5 && alt > cur + 0.28) MELEE.sideWait += dt; else MELEE.sideWait = Math.max(0, MELEE.sideWait - dt);
      if (MELEE.sideWait > 0.32) { MELEE.camHold = -MELEE.camHold; MELEE.sideWait = 0; }
    }
    MELEE.camSide += (MELEE.camHold - MELEE.camSide) * Math.min(1, dt * 2.4);
  } else if (MELEE.cam <= 0.04) {
    MELEE.camHas = 0; MELEE.camHold = 0; MELEE.camSide = 0; MELEE.camYawIn = 0; MELEE.sideWait = 0;
  }
  return MELEE.cam;
}
function meleeHint() {
  if (G.mode !== 'foot') return '';
  const n = meleeNear(); if (!n) return '';
  return (padOn() ? '△' : isTouch ? txt('Dotknij', 'Tap') : 'E') + txt(': podnieś – ', ': pick up – ') + MELEE_KINDS[n.kind].name;
}
function updateMelee(dt) {
  if (!MELEE.drops) return;
  if (MELEE.freeze > 0) MELEE.freeze = Math.max(0, MELEE.freeze - dt);
  const live = MELEE.freeze > 0 ? 0 : dt;
  if (MELEE.hitAge < 30) MELEE.hitAge += dt;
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
  if (hand && player.mesh && player.mesh.userData && player.mesh.userData.armR) {
    const arm = player.mesh.userData.armR;
    if (hand.parent !== arm) { if (hand.parent) hand.parent.remove(hand); arm.add(hand); hand.position.set(0.02, -0.58, 0.08); hand.rotation.set(0.15, 0, 0); hand.scale.setScalar(1); }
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
