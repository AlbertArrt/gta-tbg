// MELEE-FIGHT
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
  hp: 100, combo: 0, comboT: 0, swing: 0, kind: '', weapon: '', slot: -1,
  cdP: 0, cdK: 0, cdD: 0, dodge: 0, block: 0, hurtT: 0, swingId: 0,
  reqPunch: 0, reqKick: 0, reqDodge: 0, holdBlock: 0, buf: null,
};
const MELEE_FIST = { dmg: 8, reach: 1.2, cd: 0.34 };
const MELEE_KICK = { dmg: 12, reach: 1.4, cd: 0.52 };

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
    s.visible = false; s.scale.set(1.6, 0.8, 1); scene.add(s); MELEE.pow.push({ s, t: 1, life: 0.7 });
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
  if (MELEE.hand[MELEE.weapon]) MELEE.hand[MELEE.weapon].visible = false;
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
function meleeSfx(hard) {
  const ac = typeof audioCtx === 'function' ? audioCtx() : null; if (!ac) return;
  if (!MELEE.buf || MELEE.buf.sampleRate !== ac.sampleRate) {
    const n = Math.floor(ac.sampleRate * 0.09); const b = ac.createBuffer(1, n, ac.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const k = 1 - i / n; d[i] = Math.sin(i * (hard ? 0.08 : 0.18)) * k * k; }
    MELEE.buf = b;
  }
  const src = ac.createBufferSource(), g = ac.createGain();
  g.gain.value = (hard ? 0.22 : 0.14) * (typeof sfxVol === 'function' ? sfxVol() : 0.7);
  src.buffer = MELEE.buf; src.connect(g); g.connect(ac.destination); src.start();
}
function meleeBurst(word, x, y, z) {
  const p = MELEE.pow.find((q) => q.t >= q.life); if (!p) return;
  p.t = 0; p.s.material.map = word === 'BAM' ? MELEE.bamMap : MELEE.powMap; p.s.material.opacity = 1;
  p.s.position.set(x, y, z); p.s.visible = true; p.x = x; p.y = y; p.z = z;
}
function meleeSwing(kind) {
  const spec = kind === 'kick' ? MELEE_KICK : (MELEE.weapon ? MELEE_KINDS[MELEE.weapon] : MELEE_FIST);
  if (kind === 'kick' ? MELEE.cdK > 0 : MELEE.cdP > 0) return;
  if (kind === 'kick') MELEE.cdK = spec.cd; else MELEE.cdP = spec.cd;
  MELEE.swing = 0.28; MELEE.kind = kind; MELEE.swingId++;
  const fx = Math.sin(player.h), fz = Math.cos(player.h);
  const hx = player.x + fx * spec.reach * 0.7, hz = player.z + fz * spec.reach * 0.7;
  let hit = 0, word = MELEE.combo >= 2 || kind === 'kick' || MELEE.weapon ? 'BAM' : 'POW';
  const mul = 1 + Math.min(2, MELEE.combo) * 0.2;
  if (typeof TR !== 'undefined') for (const p of TR.peds) {
    if (!p.on || p.state === 'fall' || p.hitId === MELEE.swingId) continue;
    const dx = p.x - player.x, dz = p.z - player.z;
    if (dx * fx + dz * fz < 0.15) continue;
    if (Math.hypot(p.x - hx, p.z - hz) > 0.95) continue;
    p.hitId = MELEE.swingId; meleeHitPed(p, spec.dmg * mul, fx, fz); hit++;
  }
  if (hit) {
    MELEE.combo = Math.min(3, MELEE.combo + 1); MELEE.comboT = 1.15;
    if (!SAVE.stats) SAVE.stats = {}; SAVE.stats.meleeHits = (SAVE.stats.meleeHits | 0) + 1;
    if (typeof checkAchievements === 'function') checkAchievements();
    meleeBurst(word, hx, player.y + 1.45, hz); meleeSfx(kind !== 'punch' || !!MELEE.weapon); G.shake = Math.min(0.45, (G.shake || 0) + 0.18);
  } else meleeSfx(false);
}
function meleeHitPed(p, dmg, fx, fz) {
  if (p.hp == null) p.hp = 40;
  if (!p.role) p.role = p.i % 5 === 0 ? 'tough' : 'calm';
  p.hp -= dmg;
  p.fvx = fx * (1.6 + dmg * 0.06); p.fvz = fz * (1.6 + dmg * 0.06); p.fh = Math.atan2(fx, fz);
  const down = p.hp <= 0 || dmg >= 12;
  if (down) {
    p.state = 'fall'; p.t = 0; p.melee = 1;
    if (p.hp <= 0 && !p.counted) { p.counted = 1; if (!SAVE.stats) SAVE.stats = {}; SAVE.stats.meleeDown = (SAVE.stats.meleeDown | 0) + 1; if (typeof checkAchievements === 'function') checkAchievements(); }
  } else if (p.role === 'tough') { p.state = 'fight'; p.t = 0.45; }
  else { p.state = 'flee'; p.t = 3.2; p.fx = player.x; p.fz = player.z; }
  if (!p.crimeAt || performance.now() - p.crimeAt > 2600) { p.crimeAt = performance.now(); if (typeof crime === 'function') crime('ped'); }
}
function meleeHurtPlayer(n, x, z) {
  if (G.cut || G.mode !== 'foot' || MELEE.dodge > 0) return;
  const hit = MELEE.block > 0 ? Math.max(1, n * 0.25) : n;
  MELEE.hp = Math.max(0, MELEE.hp - hit); MELEE.hurtT = 0;
  if (MELEE.block <= 0) {
    const dx = player.x - x, dz = player.z - z, L = Math.hypot(dx, dz) || 1;
    player.x += dx / L * 0.35; player.z += dz / L * 0.35;
    meleeBurst('POW', player.x, player.y + 1.5, player.z); G.shake = Math.min(0.4, (G.shake || 0) + 0.12);
  }
  meleeSfx(false); if (typeof hpHud === 'function') hpHud();
  if (MELEE.hp <= 0) meleeKo();
}
function meleeKo() {
  if (G.cut) return; MELEE.hp = 100;
  banner('NOKAUT!', 'wasted', 2800); meleeSfx(true);
  const fee = Math.min(SAVE.money, 40);
  G.cut = { t: 1.8, fn: () => {
    meleeDrop(true); if (typeof setStars === 'function') setStars(0);
    if (fee) addMoney(-fee, 'szpital');
    const h = (typeof PLACES !== 'undefined' && PLACES.szpital) ? PLACES.szpital : [0, 0];
    respawnAt(h, 'Szpital – otrząsnąłeś się po bójce');
    if (typeof hpHud === 'function') hpHud();
  } };
}
function meleePedFight(p, dt, f) {
  const dx = f.x - p.x, dz = f.z - p.z, L = Math.hypot(dx, dz) || 1;
  p.h = Math.atan2(dx, dz); p.t -= dt;
  if (L > 1.35) {
    const nx = p.x + dx / L * 2.3 * dt, nz = p.z + dz / L * 2.3 * dt;
    collideCircle(nx, nz, 0.35, col, true); p.x = col.x; p.z = col.z;
  } else if (p.t <= 0 && G.mode === 'foot') { p.t = 0.95; meleeHurtPlayer(7, p.x, p.z); }
}
function meleeHint() {
  if (G.mode !== 'foot') return '';
  const n = meleeNear(); if (!n) return '';
  return (padOn() ? '△' : isTouch ? 'Dotknij' : 'E') + ': podnieś – ' + MELEE_KINDS[n.kind].name;
}
function updateMelee(dt) {
  if (!MELEE.drops) return;
  MELEE.cdP = Math.max(0, MELEE.cdP - dt); MELEE.cdK = Math.max(0, MELEE.cdK - dt); MELEE.cdD = Math.max(0, MELEE.cdD - dt);
  MELEE.dodge = Math.max(0, MELEE.dodge - dt); MELEE.swing = Math.max(0, MELEE.swing - dt);
  if (MELEE.comboT > 0) { MELEE.comboT -= dt; if (MELEE.comboT <= 0) MELEE.combo = 0; }
  const foot = G.mode === 'foot' && !G.cut && player.onGround;
  const hold = !!(G.touch.unik || G.keys.has('KeyN') || MELEE.holdBlock);
  MELEE.block = foot && hold && MELEE.dodge <= 0 ? 1 : 0;
  if (foot && MELEE.hurtT < 8) MELEE.hurtT += dt;
  if (foot && MELEE.hurtT > 8 && MELEE.hp < 100) { MELEE.hp = Math.min(100, MELEE.hp + dt * 8); if (typeof hpHud === 'function' && (MELEE.hp % 4) < dt * 8) hpHud(); }
  if (foot) {
    const nDown = G.keys.has('KeyN'); if (nDown && !MELEE.nWas) MELEE.reqDodge = 1; MELEE.nWas = nDown ? 1 : 0;
    const punch = MELEE.reqPunch || G.keys.has('KeyV');
    const kick = MELEE.reqKick || G.keys.has('KeyB');
    const dodge = MELEE.reqDodge;
    if (dodge && MELEE.cdD <= 0 && MELEE.swing <= 0) {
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
    } else if (kick && MELEE.block <= 0) meleeSwing('kick');
    else if (punch && MELEE.block <= 0) meleeSwing('punch');
  }
  MELEE.reqPunch = MELEE.reqKick = MELEE.reqDodge = 0;
  const hand = MELEE.weapon ? MELEE.hand[MELEE.weapon] : null;
  for (const k in MELEE.hand) if (MELEE.hand[k] !== hand) MELEE.hand[k].visible = false;
  if (hand) {
    hand.visible = foot;
    const fx = Math.sin(player.h), fz = Math.cos(player.h), rx = Math.cos(player.h), rz = -Math.sin(player.h);
    hand.position.set(player.x + rx * 0.38 + fx * 0.25, player.y + 0.85, player.z + rz * 0.38 + fz * 0.25);
    hand.rotation.set(MELEE.swing > 0 ? -1.1 : -0.35, player.h, 0.4);
  }
  if (foot && player.mesh && player.mesh.userData) {
    const u = player.mesh.userData;
    if (MELEE.block > 0) { u.armL.rotation.x = u.armR.rotation.x = -1.55; }
    else if (MELEE.swing > 0 && MELEE.kind === 'kick') u.legR.rotation.x = 1.15;
    else if (MELEE.swing > 0) u.armR.rotation.x = -1.7;
  }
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
    st.s.position.set(ped.x, groundH(ped.x, ped.z) + 1.85 + bob * 0.08, ped.z);
  }
  for (; si < MELEE.stars.length; si++) if (MELEE.stars[si].s.visible) MELEE.stars[si].s.visible = false;
  const near = foot ? meleeNear() : null;
  if (near && MELEE.slot < 0 && Math.hypot(near.x - player.x, near.z - player.z) < 1.05) meleeTake(near);
}
