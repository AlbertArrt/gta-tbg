
// ======================= HUD =======================
function setTouchEnter(lbl) {
  const el = $('tEnter'); if (!el) return;
  const door = lbl === 'Wsiądź' || lbl === 'Get in' || lbl === 'Wysiądź' || lbl === 'Get out' || lbl === 'Wyjdź' || lbl === 'Exit';
  el.classList.toggle('action', !door);
  el.setAttribute('aria-label', lbl);
  const tx = el.querySelector('.doorTxt');
  if (tx) tx.textContent = door ? '' : lbl;
  else if (!el.querySelector('svg')) el.textContent = lbl;
}
function updateStreet() {
  const x = G.mode === 'boat' && typeof BOAT !== 'undefined' ? BOAT.x : G.mode === 'car' ? activeCar.x : player.x, z = G.mode === 'boat' && typeof BOAT !== 'undefined' ? BOAT.z : G.mode === 'car' ? activeCar.z : player.z;
  let best = null, bd = 40; const s = W.roadGrid.s;
  W.roadGrid.query(x, z, 40, (i) => {
    const r = W.roads[W.roadGrid.meta[i]]; if (!r.name) return;
    closestOnSeg(x, z, s[i * 4], s[i * 4 + 1], s[i * 4 + 2], s[i * 4 + 3], tmpC);
    const d = Math.hypot(tmpC.x - x, tmpC.z - z) - r.width / 2; if (d < bd) { bd = d; best = r.name; }
  });
  if (W.off && inOffRect(x, z) && offMask(x, z) > 0.25 && (!best || bd > 3)) best = txt('Trasy off-road · Jezioro Tarnobrzeskie', 'Off-road trails · Tarnobrzeg Lake');
  if (!best || bd > 6) { for (const t of W.travel) if (t[3] !== 'rally' && Math.hypot(t[1] - x, t[2] - z) < 55) { best = t[0]; break; } }
  if (!best) {
    let ln = null, ld = 1e18;
    for (const l of W.landmarks) { if (l[3] !== 'suburb' && l[3] !== 'quarter' && l[3] !== 'neighbourhood' && l[3] !== 'village' && l[3] !== 'hamlet') continue; const d = (l[1] - x) ** 2 + (l[2] - z) ** 2; if (d < ld) { ld = d; ln = l[0]; } }
    best = ln ? txt('okolice: ', 'near ') + ln : 'Tarnobrzeg';
  }
  if (typeof best === 'string') best = visPlace(best);
  if (best !== G.street) { G.street = best; $('street').textContent = best; }
}

const MM = {};
function initMinimap() {
  MM.c = $('minimap'); MM.g = MM.c.getContext('2d');
  const wrap = $('minimapWrap');
  if (wrap) wrap.addEventListener('click', (e) => { e.stopPropagation(); openMap(); });
  // spatial grid of features for fast minimap drawing
  MM.cell = 120; MM.grid = new Map();
  const add = (x0, z0, x1, z1, item) => {
    for (let ix = Math.floor(x0 / MM.cell); ix <= Math.floor(x1 / MM.cell); ix++) for (let iz = Math.floor(z0 / MM.cell); iz <= Math.floor(z1 / MM.cell); iz++) {
      const k = ix * 100000 + iz; let a = MM.grid.get(k); if (!a) { a = []; MM.grid.set(k, a); } a.push(item);
    }
  };
  const bb = (p) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); } return [x0, z0, x1, z1]; };
  for (const w of W.water) { const b = bb(w.ring); add(...b, { t: 0, p: w.ring }); }
  for (const w of W.waterways) { const b = bb(w.pts); add(...b, { t: 1, p: w.pts, w: w.width }); }
  for (const f of W.forests) { const b = bb(f.ring); add(...b, { t: 5, p: f.ring }); }
  for (const r of W.roads) { if (r.type === 'footway' || r.type === 'path' || r.type === 'steps' || r.type === 'track') continue; const b = bb(r.pts); add(...b, { t: 2, p: r.pts, w: r.width, major: r.type === 'secondary' || r.type === 'tertiary' || r.type === 'primary' }); }
  for (const b of W.buildings) { const x = bb(b.ring); add(...x, { t: 3, p: b.ring }); }
}
function drawMinimap() {
  const g = MM.g, S = MM.c.width; const x = G.mode === 'boat' && typeof BOAT !== 'undefined' ? BOAT.x : G.mode === 'car' ? activeCar.x : player.x, z = G.mode === 'boat' && typeof BOAT !== 'undefined' ? BOAT.z : G.mode === 'car' ? activeCar.z : player.z;
  const R = G.mode === 'car' ? 320 : 170; const sc = S / 2 / R;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#a9bf8d'; g.fillRect(0, 0, S, S);
  const rot = G.yaw + Math.PI; // heading-up
  g.setTransform(1, 0, 0, 1, S / 2, S / 2); g.rotate(rot); g.scale(sc, sc); g.translate(-x, -z);
  // three.js z = south; canvas y = down = south. heading-up: rotate so forward points up.
  const seen = new Set(); const items = [[], [], [], [], [], []];
  for (let ix = Math.floor((x - R * 1.42) / MM.cell); ix <= Math.floor((x + R * 1.42) / MM.cell); ix++) for (let iz = Math.floor((z - R * 1.42) / MM.cell); iz <= Math.floor((z + R * 1.42) / MM.cell); iz++) {
    const a = MM.grid.get(ix * 100000 + iz); if (!a) continue; for (const it of a) { if (seen.has(it)) continue; seen.add(it); items[it.t].push(it); }
  }
  const poly = (p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
  g.fillStyle = '#6d9a55'; for (const it of items[5]) { poly(it.p); g.closePath(); g.fill(); }
  g.fillStyle = '#5d8fc0'; for (const it of items[0]) { poly(it.p); g.closePath(); g.fill(); }
  g.strokeStyle = '#5d8fc0'; g.lineCap = 'round'; g.lineJoin = 'round'; for (const it of items[1]) { g.lineWidth = Math.max(it.w, 2 / sc); poly(it.p); g.stroke(); }
  g.fillStyle = '#c6b8a6'; for (const it of items[3]) { poly(it.p); g.closePath(); g.fill(); }
  for (const it of items[2]) { g.strokeStyle = it.major ? '#ffd76a' : '#ffffff'; g.lineWidth = Math.max(it.w * 1.2, 3 / sc); poly(it.p); g.stroke(); }
  drawEggMinimap(g, sc);
  if (typeof drawBoatMinimap === 'function') drawBoatMinimap(g, sc);
  if (typeof drawRallyMinimap === 'function') drawRallyMinimap(g, sc);
  g.fillStyle = '#e8503a';
  for (const p of MAP_PINS) {
    if (Math.hypot(p[1] - x, p[2] - z) > R * 0.92) continue;
    g.beginPath(); g.arc(p[1], p[2], 6 / sc, 0, 7); g.fill();
  }
  if (typeof drawNavOverlay === 'function') drawNavOverlay(g, sc);
  // cars
  for (const c of cars) { if (c === activeCar || !c.g.visible || c.police) continue; g.fillStyle = c.mission ? '#ffd21f' : c.ai ? '#6c6c74' : '#d33'; g.save(); g.translate(c.x, c.z); g.rotate(-c.h); g.fillRect(-1.2, -2.3, 2.4, 4.6); g.restore(); }
  drawMissionMinimap(g, sc);
  g.setTransform(1, 0, 0, 1, 0, 0);
  // player arrow (always up), heading relative to camera yaw
  const ph = G.mode === 'car' ? activeCar.h : player.h; const rel = -(ph - G.yaw);
  g.save(); g.translate(S / 2, S / 2); g.rotate(rel); g.fillStyle = '#ff3b30'; g.strokeStyle = '#fff'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
  $('compass').style.transform = `rotate(${rot}rad) translateY(-88px) rotate(${-rot}rad)`;
}

const SP = {};
function drawSpeedo() {
  if (!SP.g) SP.g = $('speedGauge').getContext('2d');
  const v = Math.round(Math.abs(activeCar.forwardSpeed) * 3.6);
  if (v === SP.last) return; SP.last = v; $('speedVal').textContent = v;
  const g = SP.g; g.clearRect(0, 0, 140, 140);
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  g.lineWidth = 9; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(70, 70, 58, a0, a1); g.stroke();
  const t = Math.min(1, v / 180); g.strokeStyle = v > 120 ? '#ff5a3c' : (v > 60 ? '#ffc23c' : '#59d36a');
  g.beginPath(); g.arc(70, 70, 58, a0, a0 + (a1 - a0) * t); g.stroke();
}

// ---------- big map
const BM = { gpsClick: true };
const MAP_PINS = [
  ['Pomnik Głowackiego', 50, -21, '#e8503a'],
  ['The Italiana', -119.1, 158.1, '#e2a122'],
  ['Mokrzyszów', 3419, 750, '#45b65a'],
  ['Kościół Wniebowzięcia NMP', -84.2, -69.6, '#f4efe4'],
];
function initBigMap() {
  const [MINX, MINZ, MAXX, MAXZ] = W.rect; const w = MAXX - MINX, h = MAXZ - MINZ;
  const S = 1400 / Math.max(w, h); BM.s = S; BM.W = Math.round(w * S); BM.H = Math.round(h * S);
  const base = document.createElement('canvas'); base.width = BM.W; base.height = BM.H; const g = base.getContext('2d');
  g.fillStyle = '#b9cc9c'; g.fillRect(0, 0, BM.W, BM.H);
  g.setTransform(S, 0, 0, S, -MINX * S, -MINZ * S);
  const poly = (p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
  g.fillStyle = '#7aa762'; for (const f of W.forests) { poly(f.ring); g.closePath(); g.fill(); }
  g.fillStyle = '#5d8fc0'; for (const w2 of W.water) { poly(w2.ring); g.closePath(); g.fill(); }
  g.strokeStyle = '#5d8fc0'; g.lineCap = 'round'; g.lineJoin = 'round'; for (const w2 of W.waterways) { g.lineWidth = Math.max(w2.width, 1.5 / S); poly(w2.pts); g.stroke(); }
  g.fillStyle = '#b5a693'; for (const b of W.buildings) { poly(b.ring); g.closePath(); g.fill(); }
  const order = ['service', 'living_street', 'unclassified', 'residential', 'tertiary', 'secondary', 'primary', 'trunk'];
  for (const t of order) for (const r of W.roads) { if (r.type !== t) continue; g.strokeStyle = (t === 'secondary' || t === 'primary' || t === 'trunk') ? '#f7c04a' : (t === 'tertiary' ? '#fde08a' : '#ffffff'); g.lineWidth = Math.max(r.width, (t === 'secondary' ? 3.2 : 1.6) / S); poly(r.pts); g.stroke(); }
  BM.base = base;
  const c = $('bigmap'); c.width = BM.W; c.height = BM.H; BM.c = c; BM.g = c.getContext('2d');
  BM.view = { x: 0, y: 0, s: 1 };
  buildTravelList();
  const box = $('mapCanvasWrap');
  const ptrs = new Map();
  let drag = null, pinch = null;
  const applyView = () => { c.style.transform = `translate(${BM.view.x}px,${BM.view.y}px) scale(${BM.view.s})`; };
  const clampView = () => {
    const pw = box.clientWidth || 300, ph = box.clientHeight || 300;
    const w = BM.W * BM.view.s, h = BM.H * BM.view.s, m = 70;
    BM.view.x = clamp(BM.view.x, m - w, pw - m);
    BM.view.y = clamp(BM.view.y, m - h, ph - m);
    applyView();
  };
  BM.fit = () => {
    const pw = box.clientWidth || 300, ph = box.clientHeight || 300;
    const px = G.mode === 'car' && activeCar ? activeCar.x : player.x;
    const pz = G.mode === 'car' && activeCar ? activeCar.z : player.z;
    const mx = (px - MINX) * BM.s, my = (pz - MINZ) * BM.s;
    const fit = Math.min(pw / BM.W, ph / BM.H);
    BM.view.s = clamp(Math.min(pw, ph) / (2400 * BM.s), fit, 3.2);
    BM.view.x = pw / 2 - mx * BM.view.s;
    BM.view.y = ph / 2 - my * BM.view.s;
    clampView();
  };
  const worldAt = (clientX, clientY) => {
    const r = box.getBoundingClientRect();
    const lx = clientX - r.left, ly = clientY - r.top;
    return { x: (lx - BM.view.x) / BM.view.s / BM.s + MINX, z: (ly - BM.view.y) / BM.view.s / BM.s + MINZ };
  };
  const pick = (x, z) => {
    // stuknięcie znacznika rajdu teleportuje na start odcinka
    if (typeof RALLY !== 'undefined' && RALLY.start && Math.hypot(x - RALLY.start.gx, z - RALLY.start.gz) < Math.max(70, 30 / (BM.view.s * BM.s))) {
      closeMap(); if (typeof rallyTeleport === 'function') rallyTeleport(); return;
    }
    if (BM.gpsClick) {
      if (inWater(x, z)) { toast(txt('To jest woda – GPS nie prowadzi przez jezioro', 'That’s water – GPS will not route across the lake'), 2000); return; }
      navSet(x, z, bi('punkt na mapie', 'point on the map'), { src: 'place' }); closeMap(); toast(txt('GPS ustawiony', 'GPS set'), 1400); return;
    }
    teleport(x, z); closeMap(); toast(txt('Teleport', 'Teleport'), 1200);
  };
  box.addEventListener('pointerdown', (e) => {
    if (e.target.closest && e.target.closest('#travelList')) return;
    box.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, ox: BM.view.x, oy: BM.view.y, moved: false };
    if (ptrs.size === 2) {
      const a = [...ptrs.values()];
      pinch = { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, s: BM.view.s, cx: (a[0].x + a[1].x) / 2, cy: (a[0].y + a[1].y) / 2 };
      drag = null;
    }
  });
  box.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size >= 2 && pinch) {
      const a = [...ptrs.values()];
      const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
      const rect = box.getBoundingClientRect();
      const sx = pinch.cx - rect.left, sy = pinch.cy - rect.top;
      const next = clamp(pinch.s * d / pinch.d, Math.min(rect.width / BM.W, rect.height / BM.H), 4);
      const k = next / BM.view.s;
      BM.view.x = sx - (sx - BM.view.x) * k; BM.view.y = sy - (sy - BM.view.y) * k; BM.view.s = next;
      clampView(); return;
    }
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
    BM.view.x = drag.ox + (e.clientX - drag.x); BM.view.y = drag.oy + (e.clientY - drag.y); clampView();
  });
  const endPtr = (e) => {
    const was = drag && !drag.moved && ptrs.size === 1;
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (was) { const w = worldAt(e.clientX, e.clientY); pick(w.x, w.z); }
    if (!ptrs.size) drag = null;
  };
  box.addEventListener('pointerup', endPtr);
  box.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); pinch = null; drag = null; });
  box.addEventListener('wheel', (e) => {
    if ($('mapScreen').classList.contains('hidden')) return;
    e.preventDefault();
    const rect = box.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    const next = clamp(BM.view.s * (e.deltaY > 0 ? 0.9 : 1.1), Math.min(rect.width / BM.W, rect.height / BM.H), 4);
    const k = next / BM.view.s;
    BM.view.x = sx - (sx - BM.view.x) * k; BM.view.y = sy - (sy - BM.view.y) * k; BM.view.s = next;
    clampView();
  }, { passive: false });
  applyView();
}
function buildTravelList() {
  const list = $('travelList'); list.innerHTML = '';
  W.travel.forEach((t, i) => {
    const row = document.createElement('div'); row.className = 'trow';
    const b = document.createElement('button'); b.type = 'button'; b.textContent = (i + 1) + '. ' + visPlace(t[0]); if (t[0][0] === '★') b.className = 'egg';
    b.onclick = () => { if (WANT.stars > 0) { toast(txt('🚨 Szybka podróż niedostępna – najpierw zgub policję!', '🚨 Fast travel is unavailable – lose the police first!'), 2000); return; } if (t[3] === 'rally' && typeof rallyTeleport === 'function') { closeMap(); rallyTeleport(); return; } teleport(t[1], t[2]); closeMap(); toast(txt('Teleport: ', 'Teleport: ') + visPlace(t[0]), 1800); };
    const g = document.createElement('button'); g.type = 'button'; g.className = 'gps'; g.textContent = 'GPS';
    g.onclick = () => { navSet(t[1], t[2], t[0], { src: 'place' }); closeMap(); toast('GPS: ' + visPlace(t[0]), 1600); };
    row.appendChild(b); row.appendChild(g); list.appendChild(row);
  });
}
function drawBigMap() {
  const g = BM.g; const [MINX, MINZ] = W.rect; const S = BM.s;
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(BM.base, 0, 0);
  g.font = 'bold 15px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  W.travel.forEach((t, i) => { const x = (t[1] - MINX) * S, y = (t[2] - MINZ) * S; g.fillStyle = t[0][0] === '★' ? '#0a8fa8' : '#123'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillText(String(i + 1), x, y + 1); });
  g.font = 'bold 11px Fredoka, system-ui, sans-serif';
  for (const p of MAP_PINS) {
    const x = (p[1] - MINX) * S, y = (p[2] - MINZ) * S;
    g.fillStyle = p[3] || '#e8503a'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
    g.lineWidth = 2; g.strokeStyle = '#2a211c'; g.stroke();
    g.fillStyle = '#1b140f'; g.fillText(p[0], x, y - 10);
  }
  if (typeof MIS !== 'undefined') {
    g.fillStyle = '#ffd21f';
    g.font = 'bold 11px Fredoka, system-ui, sans-serif'; g.fillStyle = '#1b140f';
    for (const m of MIS.list) if (m.giver) {
      const x = (m.giver[0] - MINX) * S, y = (m.giver[1] - MINZ) * S; g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
      if (typeof npcPin === 'function' && giverOpen(m)) { g.fillStyle = '#1b140f'; g.fillText(npcPin(m), x, y + 16); }
    }
  }
  g.fillStyle = '#2b4a6b'; g.font = 'bold 22px system-ui, sans-serif';
  for (const w of W.water) if (w.name && Math.abs(ringArea(w.ring)) > 200000) { let cx = 0, cz = 0; const n = w.ring.length / 2; for (let i = 0; i < w.ring.length; i += 2) { cx += w.ring[i]; cz += w.ring[i + 1]; } g.fillText(w.name, (cx / n - MINX) * S, (cz / n - MINZ) * S); }
  g.save(); g.setTransform(S, 0, 0, S, -MINX * S, -MINZ * S); drawMissionMinimap(g, S * 1.6); if (typeof drawBoatMinimap === 'function') drawBoatMinimap(g, S); if (typeof drawNavOverlay === 'function') drawNavOverlay(g, S); g.restore();
  if (typeof drawRallyBigMap === 'function') drawRallyBigMap(g, MINX, MINZ, S);
  const px = G.mode === 'car' ? activeCar.x : player.x, pz = G.mode === 'car' ? activeCar.z : player.z; const ph = G.mode === 'car' ? activeCar.h : player.h;
  g.save(); g.translate((px - MINX) * S, (pz - MINZ) * S); g.rotate(Math.PI - ph); g.fillStyle = '#ff3b30'; g.strokeStyle = '#fff'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, -16); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath(); g.fill(); g.stroke(); g.restore();
}
function openMap() {
  if (!G.started) return;
  drawBigMap(); $('mapScreen').classList.remove('hidden'); G.paused = true; G.mapOpen = true;
  if (document.pointerLockElement) document.exitPointerLock();
  const fitNow = () => { if (BM.fit) BM.fit(); };
  requestAnimationFrame(() => requestAnimationFrame(fitNow));
}
function closeMap() { $('mapScreen').classList.add('hidden'); G.mapOpen = false; G.paused = false; clock.getDelta(); }

// ======================= INPUT =======================
function initInput() {
  addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) return;
    G.keys.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (!G.started) return;
    if (G.tutor) { tutorKey(e.code); return; }
    if (G.journalOpen) { if (e.code === 'Escape' || e.code === 'KeyJ') closeJournal(); return; }
    if (G.dialogOpen) { if (e.code === 'KeyE' || e.code === 'Enter') dialogAction(); else if (e.code === 'Escape') dialogClose(); return; }
    if (G.inRange) { if (e.code === 'Escape' || e.code === 'KeyE') { if (typeof rangeExit === 'function') rangeExit(); } return; }
    if (G.inGarage) { garageKey(e.code); return; }
    if (POL.shop) { if (e.code === 'Digit1') { shopBuy('paint'); return; } if (e.code === 'Digit2') { shopBuy('fix'); return; } if (e.code === 'Escape' || e.code === 'Digit3') { shopClose(); return; } }
    if (e.code === 'Space' && G.mode === 'foot') G.jumpReq = true;
    if (e.code === 'KeyE' || e.code === 'KeyF') actionE();
    else if (e.code === 'KeyM') { G.mapOpen ? closeMap() : openMap(); }
    else if (e.code === 'KeyJ') { if (!G.mapOpen && !G.inGarage && !POL.shop) openJournal(); }
    else if (e.code === 'KeyG') {
      if (!NAV.on) return;
      if (NAV.src === 'mission') toast(txt('To trasa misji. Inne miejsce: mapa M → GPS. Misję anulujesz w dzienniku (J).', 'That’s the mission route. Another place: map M → GPS. Cancel the mission in the journal (J).'), 2600);
      else { navClear(); toast(txt('GPS wyłączony', 'GPS off'), 1200); }
    }
    else if (e.code === 'KeyH') {
      if (G.mapOpen || G.journalOpen || G.dialogOpen || G.inGarage || G.inRange || G.tutor || (POL && POL.shop)) return;
      e.preventDefault(); objToggle();
    }
    else if (e.code === 'KeyR' || e.code === 'Period') radioStep(1);
    else if (e.code === 'KeyQ' || e.code === 'Comma') radioStep(-1);
    else if (e.code === 'KeyT') radioPower();
    else if (e.code === 'KeyN') toggleNight();
    else if (e.code === 'KeyC') { if (typeof camCycle === 'function') camCycle(); else G.camZoom = G.camZoom ? 0 : 1; }
    else if (e.code === 'Escape') { if (G.mapOpen) closeMap(); else pauseGame(); }
  });
  addEventListener('keyup', (e) => G.keys.delete(e.code));
  addEventListener('blur', () => G.keys.clear());
  const canvas = $('c');
  canvas.addEventListener('click', () => { if (G.inRange) return; if (G.started && !G.paused && !isTouch && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* unsupported */ } } });
  let drag = null;
  canvas.addEventListener('mousedown', (e) => { drag = { x: e.clientX, y: e.clientY }; });
  addEventListener('mouseup', () => { drag = null; G.mouseLooking = false; });
  addEventListener('mousemove', (e) => {
    if (!G.started || G.paused || G.inRange) return;
    let dx = 0, dy = 0;
    if (document.pointerLockElement === canvas) { dx = e.movementX; dy = e.movementY; }
    else if (drag) { dx = e.clientX - drag.x; dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; }
    if (dx || dy) look(dx, dy);
  });
  initTouch();
  $('btnMap').onclick = () => openMap(); $('mapClose').onclick = () => closeMap();
  $('btnNight').onclick = () => toggleNight();
  const bc = $('btnCam'); if (bc) bc.onclick = () => { if (typeof camCycle === 'function') camCycle(); }; $('btnPause').onclick = () => pauseGame();
  $('btnRadio').onclick = () => toggleRadio();
  const stop = (e) => e.stopPropagation();
  for (const id of ['topbtns', 'radioPanel']) { $(id).addEventListener('touchstart', stop, { passive: true }); $(id).addEventListener('mousedown', stop); }
}
function look(dx, dy) {
  const s = 0.0026 * settings.sens;
  G.yaw -= dx * s; G.pitch = clamp(G.pitch - dy * s, -1.25, 0.45);
  if (G.mode === 'car') { G.mouseLooking = true; clearTimeout(look._t); look._t = setTimeout(() => { G.mouseLooking = false; }, 900); }
}
function toggleNight() {
  const order = ['auto', 'day', 'dusk', 'night'];
  settings.time = order[(order.indexOf(settings.time) + 1) % order.length] || 'auto';
  $('selTime').value = settings.time; saveSettings(); applyTime();
  toast(settings.time === 'auto' ? txt('🕐 Pora dnia: automatycznie', '🕐 Time of day: automatic') : settings.time === 'day' ? txt('☀️ Dzień', '☀️ Day') : settings.time === 'dusk' ? txt('🌇 Zmierzch', '🌇 Dusk') : txt('🌙 Noc', '🌙 Night'));
}
function pauseGame() {
  G.paused = true; if (document.pointerLockElement) document.exitPointerLock();
  $('menu').classList.remove('hidden'); $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); $('btnStart').textContent = txt('WZNÓW', 'RESUME');
}
function startGame() {
  G.started = true; G.paused = false; clock.getDelta();
  $('menu').classList.add('hidden'); $('hud').classList.remove('hidden');
  if (isTouch) $('touch').classList.remove('hidden');
  updateVisibility(true); updateStreet();
  if (!startGame._once) {
    startGame._once = true;
    if (!SAVE.tut) openTutor();
    else toast(padOn() ? txt('Pad: □ dziennik · Select mapa · △ akcja · ✕ skok', 'Pad: □ journal · Select map · △ action · ✕ jump') : isTouch ? txt('Dziennik: 📒. Mapa: GPS przy miejscu. Świecące „!” to misje.', 'Journal: 📒. Map: GPS at a place. A glowing “!” is a mission.') : txt('J – dziennik, M – mapa i GPS, G – wyłącz GPS. Świecące „!” to misje.', 'J – journal, M – map and GPS, G – clear GPS. A glowing “!” is a mission.'), 4200);
  }
}
// ---------- kopia zapisu (plik JSON ze wszystkich kluczy gry)
const SAVE_KEYS = ['gtatbg_save', 'gtatbg_egg', 'gtatbg_npcmem']; // BUGFIX-DIVE-PERF · DIVE-REMOVED
const SAVE_FORMAT = 1;
function saveMsg(text) { const el = $('saveMsg'); if (el) el.textContent = text || ''; }
function exportSave() {
  const data = {};
  for (const k of SAVE_KEYS) {
    try { const raw = localStorage.getItem(k); if (raw !== null) data[k] = JSON.parse(raw); } catch (e) { /* pomiń uszkodzony klucz */ }
  }
  const now = new Date();
  const out = { app: 'gta-tbg', format: 'gta-tbg-save', formatVersion: SAVE_FORMAT, saveVersion: SAVE.v || 3, exportedAt: now.toISOString(), data };
  const name = 'tga-tgb-zapis-' + now.toISOString().slice(0, 10) + '.json';
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  saveMsg(txt('Zapis wyeksportowany do pliku ', 'Save exported to ') + name);
}
function importSaveText(text) {
  let o = null;
  try { o = JSON.parse(text); } catch (e) { saveMsg(txt('Import nieudany: plik nie jest poprawnym JSON-em.', 'Import failed: the file is not valid JSON.')); return; }
  if (!o || o.app !== 'gta-tbg' || !o.data || typeof o.data !== 'object') { saveMsg(txt('Import nieudany: to nie jest plik zapisu TGA-TGB.', 'Import failed: this is not a TGA-TGB save file.')); return; }
  const fv = Number(o.formatVersion) || 0;
  if (fv > SAVE_FORMAT) { saveMsg(txt('Import nieudany: zapis z nowszej wersji gry (format ', 'Import failed: save from a newer version of the game (format ') + fv + txt('). Zaktualizuj grę i spróbuj ponownie.', '). Update the game and try again.')); return; }
  const keys = SAVE_KEYS.filter((k) => o.data[k] && typeof o.data[k] === 'object');
  if (!keys.length) { saveMsg(txt('Import nieudany: plik nie zawiera zapisu gry.', 'Import failed: the file has no game save.')); return; }
  const when = o.exportedAt ? new Date(o.exportedAt).toLocaleString(LANG === 'en' ? 'en-GB' : 'pl-PL') : txt('nieznana data', 'an unknown date');
  if (!confirm(txt('Import zastąpi obecny postęp zapisem z ', 'Import will replace your current progress with the save from ') + when + txt('. Kontynuować?', '. Continue?'))) { saveMsg(txt('Import anulowany – obecny zapis bez zmian.', 'Import cancelled – the current save is unchanged.')); return; }
  try {
    for (const k of keys) localStorage.setItem(k, JSON.stringify(o.data[k]));
  } catch (e) { saveMsg(txt('Import nieudany: przeglądarka nie pozwoliła zapisać danych.', 'Import failed: the browser would not store the data.')); return; }
  saveMsg(txt('Zaimportowano zapis z ', 'Imported the save from ') + when + txt('. Przeładowuję grę…', '. Reloading the game…'));
  setTimeout(() => location.reload(), 700);
}
function initSaveBackup() {
  const exp = $('btnSaveExport'), imp = $('btnSaveImport'), file = $('saveFile');
  if (!exp || !imp || !file) return;
  exp.onclick = () => exportSave();
  imp.onclick = () => { saveMsg(''); file.value = ''; file.click(); };
  file.onchange = () => {
    const f = file.files && file.files[0]; if (!f) return;
    const fr = new FileReader();
    fr.onload = () => importSaveText(String(fr.result));
    fr.onerror = () => saveMsg(txt('Import nieudany: nie udało się odczytać pliku.', 'Import failed: the file could not be read.'));
    fr.readAsText(f);
  };
}
function initMenu() {
  $('btnStart').onclick = () => startGame();
  initSaveBackup();
  if (typeof initAch === 'function') initAch();
  if (typeof initAutoQuality === 'function') initAutoQuality();
  $('btnHelp').onclick = () => { $('helpBox').classList.toggle('hidden'); $('settingsBox').classList.add('hidden'); if ($('achBox')) $('achBox').classList.add('hidden'); };
  $('btnSettings').onclick = () => { $('settingsBox').classList.toggle('hidden'); $('helpBox').classList.add('hidden'); if ($('achBox')) $('achBox').classList.add('hidden'); };
  $('selQuality').value = settings.quality; $('selTime').value = settings.time; $('rngSens').value = settings.sens;  $('selQuality').onchange = (e) => { settings.quality = e.target.value; if (typeof AUTOQ !== 'undefined') AUTOQ.level = settings.quality; saveSettings(); applyQuality(); updateVisibility(true); if (typeof autoqSync === 'function') autoqSync(); };
  $('selTime').onchange = (e) => { settings.time = ['auto', 'day', 'dusk', 'night'].includes(e.target.value) ? e.target.value : 'day'; e.target.value = settings.time; saveSettings(); applyTime(); };
  if ($('selWeather')) { $('selWeather').value = settings.weather || 'auto'; $('selWeather').onchange = (e) => { settings.weather = ['auto', 'off', 'clear', 'rain', 'snow', 'fog'].includes(e.target.value) ? e.target.value : 'auto'; e.target.value = settings.weather; saveSettings(); if (typeof wxModeChanged === 'function') wxModeChanged(); }; }
  $('rngSens').oninput = (e) => { settings.sens = parseFloat(e.target.value); saveSettings(); };
  $('rngSteer').value = settings.steerSens; $('rngBtn').value = settings.btnScale; $('chkLeft').checked = !!settings.leftHanded; $('chkVibe').checked = !!settings.vibrate;
  $('rngSteer').oninput = (e) => { settings.steerSens = parseFloat(e.target.value); saveSettings(); };
  $('rngSfx').value = settings.sfxVol === undefined ? 0.7 : settings.sfxVol; $('rngSfx').oninput = (e) => { settings.sfxVol = parseFloat(e.target.value); saveSettings(); };
  $('rngBtn').oninput = (e) => { settings.btnScale = parseFloat(e.target.value); saveSettings(); applyTouchLayout(); };
  $('chkLeft').onchange = (e) => { settings.leftHanded = e.target.checked; saveSettings(); applyTouchLayout(); };
  $('chkVibe').onchange = (e) => { settings.vibrate = e.target.checked; saveSettings(); if (e.target.checked) buzz(20); };
  $('selStyle').value = settings.style; $('chkRadioAuto').checked = !!settings.radioAuto;
  $('selStyle').onchange = (e) => { settings.style = e.target.value; saveSettings(); $('styleNote').textContent = txt('Przeładowuję grę z nowym stylem…', 'Reloading the game with the new style…'); setTimeout(() => location.reload(), 300); };
  $('chkRadioAuto').onchange = (e) => { settings.radioAuto = e.target.checked; saveSettings(); };
}

Object.assign(G, {
  teleport, enterExit, openMap, closeMap, toggleRadio, toggleNight, startGame, pauseGame, actionE,
  libs: () => ({
    kits: Object.keys(KIT),
    kay: Object.keys(KAY),
    bvh: typeof BVH !== 'undefined' ? { built: BVH.built, chunks: BVH.list.length, dropped: BVH.dropped } : null,
    yuka: typeof Vehicle === 'function',
    yukaPeds: typeof TR !== 'undefined' ? TR.peds.filter((p) => p._yv).length : 0,
    yukaCars: typeof TR !== 'undefined' ? TR.agents.filter((c) => c._yv).length : 0,
    nipple: typeof nipplejs !== 'undefined' && !!nipplejs.create,
    trees: typeof W !== 'undefined' ? W.treeColliders || 0 : 0,
    spans: typeof W !== 'undefined' && W.spans ? W.spans.length : 0,
  }),
  cam: () => {
    let best = null;
    const px = G.mode === 'car' && activeCar ? activeCar.x : player.x;
    const pz = G.mode === 'car' && activeCar ? activeCar.z : player.z;
    for (const c of cars) { if (!c.g.visible) continue; const d = Math.hypot(c.x - px, c.z - pz); if (!best || d < best.d) best = { x: c.x, z: c.z, d }; }
    return { x: camera.position.x, y: camera.position.y, z: camera.position.z, inB: insideBuildingH(camera.position.x, camera.position.z, camera.position.y), px, pz, near: best };
  },
  radioStep, radioPower, radioPlay, radioStop, setStars, crime, busted, wasted, damageCar, missionStart: (id) => missionStart(MIS.list.find((m) => m.id === id)), missionEnd, addMoney,
  traffic: () => ({ agents: TR.agents.length, desired: TR.desired, zone: TR.zone, hour: +TR.hour.toFixed(2), hourFactor: +TR.hourFactor.toFixed(2), roadKm: +(TR.roadKm || 0).toFixed(2), proxies: TR.agents.filter((c) => c.proxyOn).length, stopped: TR.agents.filter((c) => c.ai && c.ai.v < .3).length, avgKmh: TR.agents.length ? +(TR.agents.reduce((n, c) => n + (c.ai ? c.ai.v : 0), 0) / TR.agents.length * 3.6).toFixed(1) : 0, pool: TR.pool.length, peds: TR.peds.filter((p) => p.on).length, pedList: TR.peds.filter((p) => p.on).map((p) => ({ x: p.x, z: p.z, h: p.h, look: p.look, fit: p.fit })), nodes: TR.nodes.length, edges: TR.edges.length, zebras: W.zebras || 0, moved: TR.stats.moved, spawned: TR.stats.spawned, cars: cars.length, hidden: cars.filter((c) => c.g && !c.pooled && !c.g.visible).length,
    list: TR.agents.map((c) => ({ x: c.x, z: c.z, h: c.h, v: c.ai ? c.ai.v : 0, kmh: c.ai ? +(c.ai.v * 3.6).toFixed(1) : 0, e: c.ai ? c.ai.e : -1, type: c.ai && TR.edges[c.ai.e] ? TR.edges[c.ai.e].type : '', zone: c.ai && TR.edges[c.ai.e] ? TR.edges[c.ai.e].zone : '', limitKmh: c.ai && TR.edges[c.ai.e] ? TR.edges[c.ai.e].limitKmh : 0, name: c.ai && TR.edges[c.ai.e] ? TR.edges[c.ai.e].name : '', proxy: !!c.proxyOn, mode: c.ai ? c.ai.mode : '' })) }),
  police: () => ({ stars: WANT.stars, seen: WANT.seen, evade: WANT.evade, chasers: chasers().length, blocks: POL.blocks.length, foot: POL.foot.filter((p) => p.on).length, bustT: POL.bustT, busted: G.bustedN || 0, footList: POL.foot.filter((p) => p.on).map((p) => Math.round(Math.hypot(p.x - focusXZ().x, p.z - focusXZ().z))), wasted: G.wastedN || 0, cut: !!G.cut, events: POL.events.slice(-10), siren: G.sirenVol || 0,
    list: POL.cars.filter((c) => c.g.visible).map((c) => ({ x: c.x, z: c.z, sp: c.speed, chase: !!c.pai, block: !!c.block, patrol: !!c.patrol, wrecked: !!c.wrecked, hp: Math.round(c.hp || 0), h: c.h, pi: c.pai ? c.pai.pi : -1, pl: c.pai && c.pai.path ? c.pai.path.length / 2 : 0, rev: c.pai ? +(c.pai.rev || 0).toFixed(1) : 0, srch: !!(c.pai && c.pai.search) })) }),
  mission: () => ({ active: MIS.active ? MIS.active.id : null, stage: MIS.active ? MIS.active.stage : null, obj: MIS.active ? MIS.active.obj : '', t: MIS.active ? MIS.active.t : null, target: MIS.active && MIS.active.target ? { x: MIS.active.target.x, z: MIS.active.target.z } : null, events: MIS.events.slice(-10), done: { ...SAVE.done }, money: SAVE.money, dialog: MIS.dlg ? MIS.dlg.id : null,
    givers: MIS.list.map((m) => ({ id: m.id, x: m.gx, z: m.gz, hx: m.hx, hz: m.hz, open: giverOpen(m), phase: typeof npcPhase === 'function' ? npcPhase(m) : '' })), car: MIS.active && MIS.active.car ? { x: MIS.active.car.x, z: MIS.active.car.z } : null, cps: MIS.active && MIS.active.cps ? MIS.active.cps.length : 0, i: MIS.active ? MIS.active.i : 0 }),
  path: (ax, az, bx, bz) => { const p = astar(nearestNode(ax, az), nearestNode(bx, bz)); return p ? pathPoints(p) : null; },
  touchStats: () => ({ ...TP.stats, ptrs: TP.ptrs.size, joy: !!TP.joy, look: !!TP.look, jx: G.touch.jx, jy: G.touch.jy, gas: !!G.touch.gas, brake: !!G.touch.brake, hand: !!G.touch.hand, steer: activeCar ? activeCar.steer : 0 }), touchReset,
  dialogAction, dialogClose, shopBuy, shopClose, places: PLACES, money: () => SAVE.money,
  npcGreet: (id) => npcGreet(MIS.list.find((m) => m.id === id)), npcPhase: (id) => npcPhase(MIS.list.find((m) => m.id === id)), npcMood: (id) => npcMood(id), npcRemember, npcBag,
  surface: () => ({
    trees: W.treeColliders || 0,
    at: (x, z) => waterAt(x, z),
    deck: (x, z) => bridgeDeckH(x, z),
    spans: (W.spans || []).map((s) => ({ name: s.name, type: s.type, len: s.len, x: +s.x.toFixed(0), z: +s.z.toFixed(0), deck: +s.deck.toFixed(2) })),
    tree: () => {
      const s = W.treeGrid && W.treeGrid.s; if (!s || !s.length) return null;
      const x = s[0] + 0.01, z = s[1]; const o = { x: 0, z: 0, hit: false };
      collideCircle(x + 0.25, z, 0.95, o, true, false);
      return { x: +x.toFixed(1), z: +z.toFixed(1), hit: !!o.hit };
    },
  }),
  rings: () => (typeof auditVehicleRings === 'function' ? auditVehicleRings() : null),
  navState: () => ({ on: NAV.on, status: NAV.status, note: NAV.note, instr: NAV.instr, dist: NAV.dist, src: NAV.src, n: NAV.pts ? NAV.pts.length / 2 : 0, plans: NAV.plans, tail: !!NAV.tail, cls: NAV.cls, name: NAV.name, dx: NAV.dx, dz: NAV.dz, sig: NAV.sig, bridges: NAV.bridges || 0, comps: NAV.comps || 0 }),
  navSet: (x, z, name, opt) => navSet(x, z, name, opt || { src: 'place' }), navClear, navAudit, openJournal, closeJournal, openTutor, closeTutor, missionCancel,
  storyDone: () => storyDoneCount(), save: () => SAVE,
  stats: () => ({ buildings: W.buildings.length, roads: W.roads.length, trees: W.treeCount, chunks: W.chunkCount, calls: G.sceneCalls || renderer.info.render.calls, tris: G.sceneTris || renderer.info.render.triangles, seal: W.sealStats || null, clouds: W.cloudCount || 0, furn: W.furnCount || 0 }),
  garage: () => ({ open: GAR.open ? GAR.open.n : null, tab: GAR.tab, sel: GAR.sel, places: GAR.places.map((p) => ({ n: p.n, x: p.x, z: p.z, h: p.h })), cars: SAVE.garage.cars.map((r) => ({ uid: r.uid, model: r.model, color: r.color, up: { ...r.up }, st: carStats(r) })),
    own: GAR.own ? { uid: GAR.own.own.uid, model: GAR.own.model, x: GAR.own.x, z: GAR.own.z, hp: GAR.own.hp, st: GAR.own.st, nf: GAR.own.nf, inside: GAR.own === activeCar } : null, save: SAVE }),
  garageOpen: (i) => garageOpen(GAR.places[i || 0]), garageClose, garageTab: (t) => { GAR.tab = t; garageRender(); }, buyModel, upgradeCar, paintCar, spawnOwn: (uid, i) => spawnOwn(ownRec(uid), GAR.places[i || 0]), keepStolen, sellCar, storeCurrent, repairActive,
  carStats, impactDamage, carHitEvent, BAL, BAL_OLD, MODELS, UPG, migrateSave, nitroTick, collisionFx, fxq,
  driveFx: (dt) => updateDriveFx(dt),
  drive: () => ({ drift: { ...DRV.drift }, drifts: DRV.drifts || 0, driftT: DRV.driftT || 0, air: DRV.air, skids: DRV.stats.skids, smoke: DRV.stats.smoke, sparks: DRV.stats.sparks, crunch: DRV.stats.crunch, maxShake: DRV.stats.maxShake, shake: G.shake || 0, slip: DRV.slip || 0, smokeAlive: DRV.smoke.alive, sparkAlive: DRV.sparks.alive,
    eng: { built: !!ENG.built, on: ENG.on, gear: ENG.gear, rpm: ENG.rpm }, pickups: DRV.pick ? DRV.pick.L.map((p) => ({ x: p.x, z: p.z, on: p.on, v: p.v })) : [], car: activeCar ? { vF: activeCar.vFl, vR: activeCar.vRl, hp: activeCar.hp, model: activeCar.model, nitroOn: !!activeCar.nitroOn, nf: activeCar.nf, st: activeCar.st || null, burn: activeCar.burn || 0 } : null, stats: { ...SAVE.stats } }),
  setYaw: (y) => { G.yaw = y; }, setQuality: (q) => { settings.quality = q; applyQuality(); updateVisibility(true); },
});

Object.defineProperties(G, { renderer: { get: () => renderer }, cars: { get: () => cars }, mis: { get: () => MIS }, car: { get: () => activeCar }, player: { get: () => player }, camera: { get: () => camera }, world: { get: () => W }, scene: { get: () => scene }, THREE: { get: () => THREE } });

init().catch((e) => { console.error(e); $('loadtxt').textContent = txt('Błąd: ', 'Error: ') + e.message; });
