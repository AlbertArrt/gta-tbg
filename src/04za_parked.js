// PARKED-CARS. Zaparkowane auta przy krawężnikach, na parkingach OSM i przy blokach.
// Miejsca są stałe (hash z pozycji). Bliskie auta to zwykłe obiekty Car: kolizja,
// wsiadanie i kradzież jak przy dotychczasowych autach. Dalsze rysuje InstancedMesh.
const PARK = {
  slots: [], live: new Map(), pool: [], mesh: null, built: false, streamT: 0, ticks: 0,
  rails: [], junc: null, rnd: null, zebra: null, blockN: 0, lotN: 0, kerbN: 0,
};
const PARK_KERB = new Set(['residential', 'living_street', 'unclassified', 'tertiary', 'secondary', 'service']);
const PARK_WALK = new Set(['residential', 'living_street', 'unclassified', 'tertiary', 'secondary', 'primary', 'trunk']);
const PARK_HALF_W = 0.98;
const PARK_HALF_L = 2.25;
const PARK_PED = 1.7;

function parkHash(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function parkRand(x, z, salt) {
  let n = Math.imul((Math.floor(x * 8) | 0) ^ Math.imul(salt | 0, 668265263), 374761393);
  n = Math.imul(n ^ ((Math.floor(z * 8) | 0) + 1442695041), 1274126177);
  n ^= n >>> 13;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function parkLiveCap() { return { low: 26, med: 40, high: 54 }[settings.quality] || 40; }
function parkLiveR() { return { low: 84, med: 112, high: 136 }[settings.quality] || 112; }
function parkFarR() { return { low: 210, med: 320, high: 420 }[settings.quality] || 320; }
function parkModels() {
  const roster = typeof kitRoster === 'function' ? kitRoster() : { models: [] };
  const models = (roster.models || []).filter((m) => m !== 'kpolice' && m !== 'kambulance');
  return models.length ? models : [''];
}
function parkPalette() { return TOON ? TOON_CAR_COLORS : CAR_COLORS; }

function parkDecode(a) {
  const q = (W.data && W.data.q) || 1, out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = a[i] / q;
  return out;
}
function parkBuildRails() {
  PARK.rails = [];
  const raw = (W.data && W.data.rail) || [];
  for (const r of raw) {
    const pts = parkDecode(r);
    for (let i = 0; i < pts.length - 2; i += 2) PARK.rails.push(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]);
  }
}
function parkNearRail(x, z, r) {
  const rr = r * r, a = PARK.rails;
  for (let i = 0; i < a.length; i += 4) {
    closestOnSeg(x, z, a[i], a[i + 1], a[i + 2], a[i + 3], tmpC);
    if ((tmpC.x - x) ** 2 + (tmpC.z - z) ** 2 < rr) return true;
  }
  return false;
}
function parkBuildJunctions() {
  PARK.junc = new Map();
  if (!W.graph || !W.graph.nodes) return;
  for (const nd of W.graph.nodes) {
    if (!nd || nd.deg < 3) continue;
    const k = Math.floor(nd.x / 36) + ',' + Math.floor(nd.z / 36);
    let arr = PARK.junc.get(k); if (!arr) { arr = []; PARK.junc.set(k, arr); }
    arr.push(nd.x, nd.z, nd.maxW || 8);
  }
  PARK.rnd = [];
  if (W.roads) for (const road of W.roads) {
    if (!road.name || road.name.indexOf('Rondo') !== 0) continue;
    let sx = 0, sz = 0, n = 0;
    for (let i = 0; i < road.pts.length; i += 2) { sx += road.pts[i]; sz += road.pts[i + 1]; n++; }
    if (n) PARK.rnd.push(sx / n, sz / n, Math.max(14, road.width * 1.6));
  }
}
function parkNearJunction(x, z, extra) {
  if (!PARK.junc) return false;
  const cx = Math.floor(x / 36), cz = Math.floor(z / 36);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const arr = PARK.junc.get((cx + i) + ',' + (cz + j)); if (!arr) continue;
    for (let k = 0; k < arr.length; k += 3) {
      const rad = Math.max(9.5, arr[k + 2] * 0.5 + 5.5) + (extra || 0);
      if ((arr[k] - x) ** 2 + (arr[k + 1] - z) ** 2 < rad * rad) return true;
    }
  }
  if (PARK.rnd) for (let i = 0; i < PARK.rnd.length; i += 3) {
    const rad = PARK.rnd[i + 2] + 6;
    if ((PARK.rnd[i] - x) ** 2 + (PARK.rnd[i + 1] - z) ** 2 < rad * rad) return true;
  }
  return false;
}
function parkBuildZebras() {
  PARK.zebra = [];
  if (typeof TR === 'undefined' || !TR.nodes || !TR.edges) return;
  for (let i = 0; i < TR.nodes.length; i++) {
    const nd = TR.nodes[i]; if (!nd || nd.deg < 3 || nd.maxW < 6.5) continue;
    for (const a of TR.adj[i] || []) {
      const e = TR.edges[a.e]; if (!e || e.len < 18 || e.w < 5.5 || e.bridge) continue;
      const u = a.dir > 0 ? Math.min(e.len * 0.5, nd.maxW / 2 + 3.2) : Math.max(e.len * 0.5, e.len - nd.maxW / 2 - 3.2);
      const s = edgeSample(e, u, { x: 0, z: 0, h: 0 });
      PARK.zebra.push(s.x, s.z);
    }
  }
}
function parkNearZebra(x, z) {
  const a = PARK.zebra; if (!a) return false;
  for (let i = 0; i < a.length; i += 2) if ((a[i] - x) ** 2 + (a[i + 1] - z) ** 2 < 16) return true;
  return false;
}
function parkLane(road) { return road.oneway ? 0 : Math.min(road.width / 4, 2.6); }
// Środek auta przy krawężniku: poza pasem ruchu i poza linią pieszych (width/2+1,7).
function parkKerbOffset(road) {
  const half = road.width / 2, lane = parkLane(road);
  const laneClear = lane + 0.95 + 0.22 + PARK_HALF_W;
  if (PARK_WALK.has(road.type)) {
    const ped = half + PARK_PED;
    const pedClear = ped - 1.34;
    const kerb = half + 0.38;
    const off = Math.min(pedClear, Math.max(laneClear, kerb));
    if (off < laneClear - 0.02 || off > pedClear + 0.02) return null;
    if (off + PARK_HALF_W > ped - 0.28) return null;
    return off;
  }
  // Droga serwisowa: auto stoi poza szerokością jezdni, cały przejazd zostaje wolny.
  if (road.type === 'service') {
    const off = half + PARK_HALF_W + 0.35;
    if (off - PARK_HALF_W < half + 0.05) return null;
    return off;
  }
  return null;
}
function parkNearMarker(x, z) {
  if (Math.hypot(x + 7, z - 10) < 14) return true; // spawn przy choince na Rynku
  if (W.travel) for (const t of W.travel) if (Math.hypot(x - t[1], z - t[2]) < 9) return true;
  if (typeof MIS !== 'undefined' && MIS.list) {
    for (const m of MIS.list) {
      if (m.giver && Math.hypot(x - m.giver[0], z - m.giver[1]) < 8) return true;
      if (m.gx != null && Math.hypot(x - m.gx, z - m.gz) < 8) return true;
    }
  }
  if (typeof GAR !== 'undefined' && GAR.places) for (const g of GAR.places) if (Math.hypot(x - g.x, z - g.z) < 10) return true;
  if (typeof nearRallyRoute === 'function' && nearRallyRoute(x, z, 14)) return true;
  if (typeof EGG !== 'undefined' && EGG.mon && Math.hypot(x - EGG.mon.x, z - EGG.mon.z) < 12) return true;
  return false;
}
function parkGridKey(x, z) { return Math.floor(x / 10) + ',' + Math.floor(z / 10); }
function parkGridAdd(i, x, z) {
  if (!PARK.grid) PARK.grid = new Map();
  const k = parkGridKey(x, z);
  let arr = PARK.grid.get(k); if (!arr) { arr = []; PARK.grid.set(k, arr); }
  arr.push(i);
}
function parkOverlapsSlot(x, z, h) {
  const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
  const hit = (ox, oz) => {
    const dx = ox - x, dz = oz - z;
    const along = Math.abs(dx * fx + dz * fz), side = Math.abs(dx * rx + dz * rz);
    return (along < 5.05 && side < 2.28) || dx * dx + dz * dz < 6.4;
  };
  const cx = Math.floor(x / 10), cz = Math.floor(z / 10);
  if (PARK.grid) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const arr = PARK.grid.get((cx + i) + ',' + (cz + j)); if (!arr) continue;
    for (const idx of arr) { const s = PARK.slots[idx]; if (s && hit(s.x, s.z)) return true; }
  }
  for (const c of cars) if (c && c.g && hit(c.x, c.z)) return true;
  return false;
}
function parkFootprint(x, z, h) {
  const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
  const pts = [[x, z]];
  for (const sl of [-1, -0.5, 0, 0.5, 1]) for (const sw of [-1, 0, 1]) {
    pts.push([x + fx * PARK_HALF_L * sl + rx * PARK_HALF_W * sw, z + fz * PARK_HALF_L * sl + rz * PARK_HALF_W * sw]);
  }
  return pts;
}
function parkFootprintHitsRoad(x, z, h, types, pad) {
  if (!W.roadGrid) return false;
  const pts = parkFootprint(x, z, h);
  let hit = false;
  for (const [px, pz] of pts) {
    W.roadGrid.query(px, pz, 8, (i) => {
      if (hit) return;
      const road = W.roads[W.roadGrid.meta[i]];
      if (!road || !types.has(road.type)) return;
      const s = W.roadGrid.s;
      closestOnSeg(px, pz, s[i * 4], s[i * 4 + 1], s[i * 4 + 2], s[i * 4 + 3], tmpC);
      if (Math.hypot(tmpC.x - px, tmpC.z - pz) < road.width / 2 + pad) hit = true;
    });
    if (hit) return true;
  }
  return false;
}
const PARK_SERVICE = new Set(['service']);
const PARK_DRIVE = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service']);
function parkNearLotEntrance(x, z) {
  const a = PARK.entrances; if (!a) return false;
  for (let i = 0; i < a.length; i += 2) if ((a[i] - x) ** 2 + (a[i + 1] - z) ** 2 < 64) return true;
  return false;
}
function parkBuildEntrances() {
  PARK.entrances = [];
  if (!W.roads) return;
  for (const road of W.roads) {
    if (road.type !== 'service' || road.pts.length < 4) continue;
    const ends = [[road.pts[0], road.pts[1]], [road.pts[road.pts.length - 2], road.pts[road.pts.length - 1]]];
    for (const [x, z] of ends) {
      const rp = nearestRoadPoint(x, z, true, 16);
      if (rp && rp.road.type !== 'service' && rp.dist < rp.road.width / 2 + 6) PARK.entrances.push(x, z);
    }
  }
}
const PARK_TAXI_COLOR = 0xf6c431;
function parkPickLook(x, z) {
  const roster = parkModels();
  const ordinary = roster.filter((m) => m === 'khatch' || m === 'ksedan' || m === 'hatch' || m === 'sedan' || m === '');
  const work = roster.filter((m) => m === 'kvan' || m === 'kpickup' || m === 'ktruck' || m === 'sport' || m === 'muscle' || m === 'jeep');
  const u = parkRand(x, z, 3);
  let model;
  if (roster.includes('ktaxi') && u < 0.015) model = 'ktaxi';
  else if (work.length && u < 0.115) model = work[Math.floor(parkRand(x, z, 5) * work.length) % work.length];
  else if (ordinary.length) model = ordinary[Math.floor(parkRand(x, z, 7) * ordinary.length) % ordinary.length];
  else model = roster[Math.floor(parkRand(x, z, 7) * roster.length) % roster.length];
  const pal = parkPalette();
  let color = model === 'ktaxi' ? PARK_TAXI_COLOR : pal[Math.floor(parkRand(x, z, 9) * pal.length) % pal.length];
  const cx = Math.floor(x / 10), cz = Math.floor(z / 10);
  if (PARK.grid) for (let i = -1; i <= 1 && model !== 'ktaxi'; i++) for (let j = -1; j <= 1; j++) {
    const arr = PARK.grid.get((cx + i) + ',' + (cz + j)); if (!arr) continue;
    for (const idx of arr) {
      const s = PARK.slots[idx];
      if (!s || Math.hypot(s.x - x, s.z - z) > 9) continue;
      if (s.model === model && s.color === color) {
        color = pal[(pal.indexOf(color) + 1 + Math.floor(parkRand(x, z, 15) * 3)) % pal.length];
        if (ordinary.length > 1 && parkRand(x, z, 17) < 0.55) model = ordinary[(ordinary.indexOf(model) + 1) % ordinary.length];
      }
    }
  }
  return { model, color };
}
function parkOnParking(x, z) {
  if (!PARK.lots) return false;
  for (const ring of PARK.lots) if (pointInRing(x, z, ring)) return true;
  return false;
}
function parkBodyClear(x, z, h) {
  const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
  for (const sl of [-1, 0, 1]) for (const sw of [-1, 1]) {
    const px = x + fx * PARK_HALF_L * sl + rx * PARK_HALF_W * sw;
    const pz = z + fz * PARK_HALF_L * sl + rz * PARK_HALF_W * sw;
    if (insideBuilding(px, pz, 0.45) || inWater(px, pz)) return false;
  }
  return true;
}
function parkWhy(k) { PARK.why = PARK.why || {}; PARK.why[k] = (PARK.why[k] || 0) + 1; }
function parkSpotOk(x, z, h, kind) {
  if (insideBuilding(x, z, 2.3)) { parkWhy(kind + ':bld'); return false; }
  if (inWater(x, z)) { parkWhy(kind + ':water'); return false; }
  if (typeof waterAt === 'function' && waterAt(x, z) === 'deep') { parkWhy(kind + ':water'); return false; }
  if (parkNearRail(x, z, 5.2)) { parkWhy(kind + ':rail'); return false; }
  if (parkNearJunction(x, z, kind === 'lot' ? -1 : 1.5)) { parkWhy(kind + ':junc'); return false; }
  if (parkNearZebra(x, z)) { parkWhy(kind + ':zebra'); return false; }
  if (parkNearMarker(x, z)) { parkWhy(kind + ':marker'); return false; }
  if (typeof parkedSpotBlocked === 'function' && parkedSpotBlocked(x, z)) { parkWhy(kind + ':props'); return false; }
  if (!parkBodyClear(x, z, h)) { parkWhy(kind + ':body'); return false; }
  const fx = Math.sin(h), fz = Math.cos(h);
  for (const o of [-PARK_HALF_L, PARK_HALF_L]) {
    const px = x + fx * o, pz = z + fz * o;
    if (insideBuilding(px, pz, 1.1) || inWater(px, pz)) return false;
  }
  if (kind === 'kerb' || kind === 'service') {
    const rp = nearestRoadPoint(x, z, true, 36);
    if (!rp) { parkWhy(kind + ':noroad'); return false; }
    const want = parkKerbOffset(rp.road);
    if (want == null) { parkWhy(kind + ':offset'); return false; }
    const lat = Math.hypot(x - rp.x, z - rp.z);
    if (lat < want - 0.55) { parkWhy(kind + ':lat'); return false; }
    const lane = parkLane(rp.road);
    if (lat - PARK_HALF_W < lane + 1.05) { parkWhy(kind + ':lane'); return false; }
    if (PARK_WALK.has(rp.road.type) && lat > rp.road.width / 2 + PARK_PED - 1.28) { parkWhy(kind + ':ped'); return false; }
    if (kind === 'kerb' && parkFootprintHitsRoad(x, z, h, PARK_SERVICE, 0.25)) { parkWhy('kerb:service'); return false; }
    if (kind === 'service') {
      let nearHome = parkOnParking(x, z);
      if (!nearHome && W.buildings) for (const b of W.buildings) if (Math.hypot(b.cx - x, b.cz - z) < 18) { nearHome = true; break; }
      if (!nearHome) return false;
      if (parkFootprintHitsRoad(x, z, h, PARK_SERVICE, 0.2)) return false;
    }
  } else if (kind === 'lot') {
    if (!parkOnParking(x, z)) return false;
    if (parkFootprintHitsRoad(x, z, h, PARK_DRIVE, 0.55)) return false;
    if (parkNearLotEntrance(x, z)) return false;
    const rp = nearestRoadPoint(x, z, true, 28);
    if (rp && rp.road.type !== 'service' && rp.dist < rp.road.width / 2 + 0.6) return false;
  } else if (kind === 'block') {
    if (insideBuilding(x, z, 2.6)) return false;
    const rp = nearestRoadPoint(x, z, true, 28);
    if (rp && PARK_WALK.has(rp.road.type) && rp.dist < rp.road.width / 2 + 2.7) return false;
    if (parkFootprintHitsRoad(x, z, h, PARK_SERVICE, 0.35)) return false;
  }
  return true;
}
function parkPush(x, z, h, kind) {
  if (kind === 'block' && PARK.blockN >= 900) return false;
  if (PARK.slots.length >= 42000) return false;
  if (!parkSpotOk(x, z, h, kind)) return false;
  if (parkOverlapsSlot(x, z, h)) { parkWhy(kind + ':overlap'); return false; }
  const look = parkPickLook(x, z);
  PARK.slots.push({
    x, z, h, kind,
    model: look.model,
    color: look.color,
    taken: false, car: null,
  });
  parkGridAdd(PARK.slots.length - 1, x, z);
  if (kind === 'kerb' || kind === 'service') PARK.kerbN++;
  if (kind === 'service') PARK.svcN = (PARK.svcN || 0) + 1;
  else if (kind === 'lot') PARK.lotN++;
  else if (kind === 'block') PARK.blockN++;
  return true;
}

function parkPlaceKerbs() {
  if (!W.roads) return;
  const order = W.roads.filter((r) => r.type !== 'service').concat(W.roads.filter((r) => r.type === 'service'));
  for (const road of order) {
    if (!PARK_KERB.has(road.type) || road.bridge) continue;
    if (road.name && road.name.indexOf('Rondo') === 0) continue;
    if (typeof trailInZone === 'function' && trailInZone(road.type, road.pts)) continue;
    const off = parkKerbOffset(road);
    if (off == null) { parkWhy('skip:' + road.type); continue; }
    parkWhy('road:' + road.type);
    const pts = road.pts;
    const step = road.type === 'service' ? 8.6 : (road.type === 'residential' || road.type === 'living_street' ? 7.2 : 8.0);
    for (let i = 0; i < pts.length - 2; i += 2) {
      const x1 = pts[i], z1 = pts[i + 1], x2 = pts[i + 2], z2 = pts[i + 3];
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      if (len < 8) continue;
      const ux = dx / len, uz = dz / len;
      const nx = Math.cos(Math.atan2(ux, uz)), nz = -Math.sin(Math.atan2(ux, uz));
      const hRoad = Math.atan2(ux, uz);
      const n = Math.max(1, Math.floor((len - 8) / step));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.55) / n;
        const cx = x1 + dx * t, cz = z1 + dz * t;
        if (parkNearJunction(cx, cz, 0)) continue;
        const sides = road.oneway ? [1] : [1, -1];
        for (const sg of sides) {
          const hx = cx + nx * off * sg, hz = cz + nz * off * sg;
          const centre = Math.hypot(cx + 7, cz - 10) < 420;
          const dens = road.type === 'service' ? 0.72 : (centre ? 0.12 : (road.type === 'residential' ? 0.22 : 0.34));
          if (parkRand(hx, hz, 21) < dens) continue;
          const face = sg > 0 ? hRoad : hRoad + Math.PI;
          parkPush(hx, hz, face, road.type === 'service' ? 'service' : 'kerb');
        }
      }
    }
  }
}

function parkRingBounds(ring) {
  let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9, sx = 0, sz = 0, n = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const x = ring[i], z = ring[i + 1];
    if (x < minx) minx = x; if (x > maxx) maxx = x;
    if (z < minz) minz = z; if (z > maxz) maxz = z;
    sx += x; sz += z; n++;
  }
  return { minx, maxx, minz, maxz, cx: sx / n, cz: sz / n };
}
function parkLongAxis(ring) {
  let best = 0, ang = 0;
  for (let i = 0; i < ring.length - 2; i += 2) {
    const dx = ring[i + 2] - ring[i], dz = ring[i + 3] - ring[i + 1];
    const L = Math.hypot(dx, dz);
    if (L > best) { best = L; ang = Math.atan2(dx, dz); }
  }
  return ang;
}
function parkLotServiceSegs(ring, b) {
  const segs = [];
  if (!W.roadGrid) return segs;
  const rad = Math.hypot(b.maxx - b.minx, b.maxz - b.minz) / 2 + 10;
  const seen = new Set();
  W.roadGrid.query(b.cx, b.cz, rad, (i) => {
    if (seen.has(i)) return;
    seen.add(i);
    const road = W.roads[W.roadGrid.meta[i]];
    if (!road || road.type !== 'service') return;
    const s = W.roadGrid.s;
    const x1 = s[i * 4], z1 = s[i * 4 + 1], x2 = s[i * 4 + 2], z2 = s[i * 4 + 3];
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    const near = pointInRing(mx, mz, ring) || pointInRing(x1, z1, ring) || pointInRing(x2, z2, ring)
      || (mx > b.minx - 3 && mx < b.maxx + 3 && mz > b.minz - 3 && mz < b.maxz + 3);
    if (near) segs.push({ x1, z1, x2, z2, width: road.width });
  });
  return segs;
}
function parkLotBayOk(x, z, h, ring) {
  if (!pointInRing(x, z, ring)) return false;
  if (parkRand(x, z, 31) < 0.12) return false;
  return parkPush(x, z, h, 'lot');
}
function parkPlaceLots() {
  const data = W.data; if (!data || !data.areas) return;
  data.areas.forEach((a) => {
    if (data.areaKinds[a[0]] !== 'parking') return;
    const ring = parkDecode(a[1]);
    if (ring.length < 6) return;
    const b = parkRingBounds(ring);
    const area = Math.abs(typeof ringArea === 'function' ? ringArea(ring) : (b.maxx - b.minx) * (b.maxz - b.minz));
    if (area < 70) return;
    const cap = area > 1800 ? 48 : area > 700 ? 28 : 12;
    let placed = 0;
    // Rzędy prostopadłe do prawdziwych alejek serwisowych, nie na ich jezdni.
    const segs = parkLotServiceSegs(ring, b);
    for (const seg of segs) {
      const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1, len = Math.hypot(dx, dz);
      if (len < 7) continue;
      const ux = dx / len, uz = dz / len;
      const nx = Math.cos(Math.atan2(ux, uz)), nz = -Math.sin(Math.atan2(ux, uz));
      const hRoad = Math.atan2(ux, uz);
      const off = seg.width / 2 + PARK_HALF_L + 0.9;
      const n = Math.max(1, Math.floor((len - 5) / 2.9));
      for (let k = 0; k < n && placed < cap; k++) {
        const t = (k + 0.5) / n;
        const cx = seg.x1 + dx * t, cz = seg.z1 + dz * t;
        for (const sg of [1, -1]) {
          if (placed >= cap) break;
          const x = cx + nx * off * sg, z = cz + nz * off * sg;
          const h = hRoad + (sg > 0 ? Math.PI / 2 : -Math.PI / 2);
          if (parkLotBayOk(x, z, h, ring)) placed++;
        }
      }
    }
    if (placed >= Math.min(cap, Math.max(4, Math.floor(area / 220)))) return;
    // Parking bez alejki w obrysie: rzędy wzdłuż dłuższej osi, z pominięciem jezdni.
    const ang = parkLongAxis(ring);
    const fx = Math.sin(ang), fz = Math.cos(ang);
    const rx = Math.cos(ang), rz = -Math.sin(ang);
    let minA = 1e9, maxA = -1e9, minS = 1e9, maxS = -1e9;
    for (let i = 0; i < ring.length; i += 2) {
      const dx = ring[i] - b.cx, dz = ring[i + 1] - b.cz;
      const along = dx * fx + dz * fz, side = dx * rx + dz * rz;
      if (along < minA) minA = along; if (along > maxA) maxA = along;
      if (side < minS) minS = side; if (side > maxS) maxS = side;
    }
    const spanA = maxA - minA, spanS = maxS - minS;
    const bayW = 2.95, bayD = 5.45, aisle = 6.6;
    const wide = Math.min(spanA, spanS);
    const alongIsLong = spanA >= spanS;
    const cols = Math.max(1, Math.min(18, Math.floor((alongIsLong ? spanA : spanS) / bayW) - 1));
    const rows = wide >= bayD * 2 + aisle ? 2 : 1;
    for (let r = 0; r < rows && placed < cap; r++) {
      for (let c = 0; c < cols && placed < cap; c++) {
        const slot = (c - (cols - 1) / 2) * bayW;
        let x, z, h;
        if (rows === 2) {
          const side = (r === 0 ? -1 : 1) * (aisle / 2 + bayD / 2);
          if (alongIsLong) {
            x = b.cx + fx * slot + rx * side;
            z = b.cz + fz * slot + rz * side;
            h = ang + (r === 0 ? Math.PI / 2 : -Math.PI / 2);
          } else {
            x = b.cx + rx * slot + fx * side;
            z = b.cz + rz * slot + fz * side;
            h = ang + (r === 0 ? 0 : Math.PI);
          }
        } else if (alongIsLong) {
          x = b.cx + fx * slot;
          z = b.cz + fz * slot;
          h = ang;
        } else {
          x = b.cx + rx * slot;
          z = b.cz + rz * slot;
          h = ang + Math.PI / 2;
        }
        if (parkLotBayOk(x, z, h, ring)) placed++;
      }
    }
  });
}

function parkPlaceBlocks() {
  if (!W.buildings) return;
  for (const b of W.buildings) {
    const block = b.kind === 'apartments' || b.kind === 'residential' || (b.kind === 'yes' && b.ring && Math.abs(ringArea(b.ring)) > 520);
    if (!block || !b.ring) continue;
    const area = Math.abs(ringArea(b.ring));
    if (area < 280) continue;
    const ang = parkLongAxis(b.ring);
    const fx = Math.sin(ang), fz = Math.cos(ang);
    const rx = Math.cos(ang), rz = -Math.sin(ang);
    const n = area > 900 ? 5 : 3;
    // Odsunięcie od obrysu: dłuższy bok bloku plus miejsce na auto.
    let ext = 4.2;
    for (let i = 0; i < b.ring.length; i += 2) {
      const dx = b.ring[i] - b.cx, dz = b.ring[i + 1] - b.cz;
      ext = Math.max(ext, Math.abs(dx * rx + dz * rz));
    }
    for (let k = 0; k < n; k++) {
      const along = (k - (n - 1) / 2) * 6.4;
      for (const side of [1, -1]) {
        const x = b.cx + fx * along + rx * side * (ext + 3.4);
        const z = b.cz + fz * along + rz * side * (ext + 3.4);
        if (insideBuilding(x, z, 2.4)) continue;
        if (parkHash(x + side * 3, z) < 0.22) continue;
        parkPush(x, z, ang, 'block');
      }
    }
  }
}

function parkMakeProxy() {
  const body = new THREE.BoxGeometry(1.82, 0.62, 4.15);
  body.translate(0, 0.52, 0);
  const cab = new THREE.BoxGeometry(1.62, 0.52, 2.05);
  cab.translate(0, 1.05, -0.15);
  const geo = typeof mergeGeometries === 'function' ? mergeGeometries([body, cab]) : body;
  const mat = mkMat({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, PARK.slots.length));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.count = 0;
  mesh.name = 'parked-proxy';
  scene.add(mesh);
  PARK.mesh = mesh;
}
function parkProxyHide(i) {
  if (!PARK.mesh) return;
  const m = new THREE.Matrix4(); m.makeScale(0, 0, 0);
  PARK.mesh.setMatrixAt(i, m);
}

function parkSpawnLive(slot, idx) {
  const wantModel = slot.model || 'sedan';
  let c = null, pi = -1;
  for (let i = 0; i < PARK.pool.length; i++) if (PARK.pool[i].model === wantModel) { pi = i; break; }
  if (pi >= 0) c = PARK.pool.splice(pi, 1)[0];
  const opts = slot.model ? { model: slot.model } : {};
  const paint = slot.model === 'ktaxi' ? PARK_TAXI_COLOR : slot.color;
  if (!c) {
    c = new Car(scene, paint, slot.x, slot.z, slot.h, opts);
  } else {
    c.setPaint(paint);
    c.x = slot.x; c.z = slot.z; c.h = slot.h; c.vx = 0; c.vz = 0; c.hp = 100; c.wrecked = false;
    c.y = groundH(slot.x, slot.z); c.sync();
  }
  c.parked = true; c.parkSlot = idx; c.g.visible = true; c.pooled = false;
  if (!cars.includes(c)) cars.push(c);
  slot.car = c; slot.taken = false;
  PARK.live.set(idx, c);
  return c;
}
function parkReleaseLive(idx, keepCar) {
  const slot = PARK.slots[idx]; if (!slot) return;
  const c = slot.car;
  PARK.live.delete(idx);
  slot.car = null;
  if (!c) return;
  if (keepCar) { c.parked = false; return; }
  const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1);
  c.g.visible = false; c.parked = false; c.parkSlot = -1;
  PARK.pool.push(c);
}
function parkCarMoved(slot, c) {
  if (!c) return true;
  if (c === activeCar || c.wrecked) return true;
  return Math.hypot(c.x - slot.x, c.z - slot.z) > 1.4 || c.speed > 0.4;
}

function parkEachNear(x, z, r, fn) {
  if (!PARK.grid) return;
  const c = 10, r2 = r * r;
  const ix0 = Math.floor((x - r) / c), ix1 = Math.floor((x + r) / c);
  const iz0 = Math.floor((z - r) / c), iz1 = Math.floor((z + r) / c);
  for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
    const arr = PARK.grid.get(ix + ',' + iz); if (!arr) continue;
    for (const i of arr) {
      const s = PARK.slots[i]; if (!s) continue;
      const dx = s.x - x, dz = s.z - z;
      if (dx * dx + dz * dz <= r2) fn(i, s);
    }
  }
}
function updateParkedStream() {
  if (!PARK.built) return;
  const tStream = performance.now();
  const f = typeof focusPos === 'function' ? focusPos() : (G.mode === 'car' && activeCar ? activeCar : player);
  const liveR = parkLiveR(), farR = parkFarR(), cap = parkLiveCap();
  const cand = [];
  parkEachNear(f.x, f.z, liveR, (i, s) => {
    if (s.taken) return;
    cand.push([Math.hypot(s.x - f.x, s.z - f.z), i]);
  });
  cand.sort((a, b) => a[0] - b[0]);
  const want = new Set();
  for (let k = 0; k < cand.length && want.size < cap; k++) want.add(cand[k][1]);

  for (const [idx, c] of [...PARK.live.entries()]) {
    const slot = PARK.slots[idx];
    if (!slot) { PARK.live.delete(idx); continue; }
    if (parkCarMoved(slot, c)) {
      slot.taken = true;
      parkReleaseLive(idx, true);
      continue;
    }
    if (!want.has(idx)) parkReleaseLive(idx, false);
  }
  let spawned = 0;
  for (const idx of want) {
    if (PARK.live.has(idx)) continue;
    if (spawned >= 8) break;
    parkSpawnLive(PARK.slots[idx], idx);
    spawned++;
  }

  if (PARK.mesh) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
    let n = 0;
    parkEachNear(f.x, f.z, farR, (i, s) => {
      if (n >= PARK.mesh.instanceMatrix.count) return;
      if (s.taken || PARK.live.has(i)) return;
      const d = Math.hypot(s.x - f.x, s.z - f.z);
      if (d < liveR * 0.92) return;
      e.set(0, s.h, 0); q.setFromEuler(e);
      v.set(s.x, groundH(s.x, s.z), s.z);
      m4.compose(v, q, sc);
      PARK.mesh.setMatrixAt(n, m4);
      col.setHex(s.model === 'ktaxi' ? PARK_TAXI_COLOR : s.color); PARK.mesh.setColorAt(n, col);
      n++;
    });
    PARK.mesh.count = n;
    PARK.mesh.instanceMatrix.needsUpdate = true;
    if (PARK.mesh.instanceColor) PARK.mesh.instanceColor.needsUpdate = true;
  }
  PARK.streamMs = performance.now() - tStream;
}

function initParked() {
  if (PARK.built || !scene || !W.roads) return;
  const tInit = performance.now();
  parkBuildRails();
  parkBuildJunctions();
  parkBuildZebras();
  parkBuildEntrances();
  PARK.grid = new Map();
  PARK.lots = [];
  if (W.data && W.data.areas) for (const a of W.data.areas) {
    if (W.data.areaKinds[a[0]] === 'parking') PARK.lots.push(parkDecode(a[1]));
  }
  parkPlaceLots();
  parkPlaceBlocks();
  parkPlaceKerbs();
  parkMakeProxy();
  PARK.built = true;
  PARK.initMs = performance.now() - tInit;
  updateParkedStream();
  try {
    window.__parked = {
      get slots() { return PARK.slots.length; },
      get live() { return PARK.live.size; },
      get kerb() { return PARK.kerbN; },
      get lot() { return PARK.lotN; },
      get block() { return PARK.blockN; },
      get why() { return PARK.why || {}; },
      get svc() { return PARK.svcN || 0; },
      get ticks() { return PARK.ticks; },
      get initMs() { return PARK.initMs || 0; },
      get streamMs() { return PARK.streamMs || 0; },
      list: () => PARK.slots.map((s) => ({ x: +s.x.toFixed(1), z: +s.z.toFixed(1), h: +s.h.toFixed(2), kind: s.kind, model: s.model, color: s.color, taken: s.taken })),
    };
  } catch (e) { /* brak window */ }
}

function tickParked(dt) {
  if (!PARK.built) { if (G.started) initParked(); return; }
  PARK.streamT -= dt;
  if (PARK.streamT > 0) return;
  PARK.streamT = 0.28;
  PARK.ticks++;
  updateParkedStream();
}
