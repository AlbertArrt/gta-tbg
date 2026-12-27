// ======================= PACZKA J: ODCINEK RAJDOWY (inspiracja: DirtBound) =======================
// Prawdziwy odcinek rajdowy: własna trasa (spline) w terenie wschodniego brzegu Jeziora
// Tarnobrzeskiego i Zwierzyńca, niezależna od checkpointów off-road (src/04b_offroad.js).
// Widoczna szutrowa wstęga drogi ze śladami kół, taśmy i słupki na zakrętach, kibice za
// taśmami (kara +10 s za wjechanie w strefę kibiców), kara +5 s za wypadnięcie z trasy, wyzwanie dnia z seeda daty
// Europe/Warsaw. Najlepsze czasy w localStorage gtatbg_rally; format zapisu gry bez zmian.
// Geometria scalana/instancjonowana: wstęga, taśmy, strzałki = pojedyncze meshe,
// słupki i kibice = InstancedMesh. Bez świateł punktowych.
const RALLY = { running: false, mode: 'normal', route: [], i: 0, t0: 0, penalty: 0, offT: 0, coolT: 0, fanCoolT: 0, best: 0, dailyBest: 0, dailyKey: '', objs: [], gates: [], hud: null, last: 0, done: false, samples: [], corners: [], zones: [], cps: [], sIdx: 0, carS: 0, distRoute: 0 };
// Punkty kontrolne trasy (metry lokalne, z = południe). Przebieg sprawdzony względem
// wody i budynków z danych OSM: spline nie wchodzi w jezioro, stawy ani budynki.
const RALLY_PTS = [[-930, 2620], [-880, 2820], [-740, 3000], [-700, 3260], [-560, 3440], [-400, 3360], [-420, 3640], [-430, 3920], [-400, 4140], [-620, 4300], [-840, 4220], [-760, 4460], [-520, 4420], [-420, 4640], [-700, 4780], [-980, 4660], [-1040, 4900], [-760, 5000]];

function rallyDateKey() {
  const c = (typeof warsawClock === 'function') ? warsawClock() : null;
  if (c) return c.y + '-' + String(c.mo).padStart(2, '0') + '-' + String(c.d).padStart(2, '0');
  const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function rallySeed(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rallyRng(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Spline Catmull-Rom przez RALLY_PTS, próbki co ~6 m z odległością wzdłuż trasy.
function rallyKey(x, z) { return Math.round(x * 2) / 2 + ',' + Math.round(z * 2) / 2; }
function rallyStitchWislo() {
  if (typeof W === 'undefined' || !W.roads) return null;
  const segs = W.roads.filter((r) => r.name === 'Wisłostrada' && r.pts && r.pts.length >= 4);
  if (segs.length < 4) return null;
  const adj = new Map();
  const add = (k, v) => { if (!adj.has(k)) adj.set(k, []); adj.get(k).push(v); };
  segs.forEach((r, i) => {
    add(rallyKey(r.pts[0], r.pts[1]), { i, rev: false });
    add(rallyKey(r.pts[r.pts.length - 2], r.pts[r.pts.length - 1]), { i, rev: true });
  });
  const walk = (start) => {
    const path = [], used = new Set();
    let cur = start;
    while (true) {
      const opts = (adj.get(cur) || []).filter((o) => !used.has(o.i));
      if (!opts.length) break;
      const o = opts[0]; used.add(o.i);
      const pts = segs[o.i].pts;
      const coords = [];
      for (let k = 0; k < pts.length; k += 2) coords.push([pts[k], pts[k + 1]]);
      if (o.rev) coords.reverse();
      if (path.length && Math.hypot(path[path.length - 1][0] - coords[0][0], path[path.length - 1][1] - coords[0][1]) < 1.2) path.push(...coords.slice(1));
      else path.push(...coords);
      const end = path[path.length - 1];
      cur = rallyKey(end[0], end[1]);
    }
    let len = 0;
    for (let i = 1; i < path.length; i++) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    return { path, len, n: used.size };
  };
  let best = null;
  for (const [k, list] of adj) {
    if (list.length !== 1) continue;
    const got = walk(k);
    if (!best || got.len > best.len) best = got;
  }
  if (!best || best.path.length < 8 || best.len < 2000) return null;
  // Start at the city end of Wisłostrada and run southwest along the bypass.
  const a = best.path[0], b = best.path[best.path.length - 1];
  if (a[0] < b[0]) best.path.reverse();
  return best.path;
}
function rallySamplesFromPath(path) {
  const raw = [];
  let carry = 0;
  raw.push([path[0][0], path[0][1], 0]);
  for (let i = 0; i < path.length - 1; i++) {
    const ax = path[i][0], az = path[i][1], bx = path[i + 1][0], bz = path[i + 1][1];
    const seg = Math.hypot(bx - ax, bz - az) || 1e-4;
    let d = 6 - carry;
    while (d < seg) {
      const t = d / seg;
      raw.push([ax + (bx - ax) * t, az + (bz - az) * t, i]);
      d += 6;
    }
    carry = (carry + seg) % 6;
  }
  const last = path[path.length - 1];
  raw.push([last[0], last[1], path.length - 2]);
  return raw;
}
function rallyBuildSamples() {
  const ring = rallyStitchWislo();
  RALLY.asphalt = !!ring;
  if (ring) {
    const raw = rallySamplesFromPath(ring);
    let s = 0;
    RALLY.samples = raw.map((p, i) => {
      if (i > 0) s += Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]);
      const a = raw[Math.max(0, i - 1)], b = raw[Math.min(raw.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      return { x: p[0], z: p[1], s, dx, dz, seg: p[2] };
    });
    RALLY.length = s;
    RALLY.corners = [];
    RALLY.cps = [];
    for (let d = 700; d < RALLY.length - 280; d += 700) {
      const smp = RALLY.samples.reduce((best, q) => (Math.abs(q.s - d) < Math.abs(best.s - d) ? q : best), RALLY.samples[0]);
      RALLY.cps.push([smp.x, smp.z]);
    }
    const end = RALLY.samples[RALLY.samples.length - 1];
    RALLY.cps.push([end.x, end.z]);
    return;
  }
  const pts = RALLY_PTS, ext = [pts[0]].concat(pts, [pts[pts.length - 1]]);
  const raw = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = ext[i], p1 = ext[i + 1], p2 = ext[i + 2], p3 = ext[i + 3];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(4, Math.round(segLen / 6));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      raw.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        i,
      ]);
    }
  }
  raw.push([pts[pts.length - 1][0], pts[pts.length - 1][1], pts.length - 2]);
  let s = 0;
  RALLY.samples = raw.map((p, i) => {
    if (i > 0) s += Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]);
    const a = raw[Math.max(0, i - 1)], b = raw[Math.min(raw.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    return { x: p[0], z: p[1], s, dx, dz, seg: p[2] };
  });
  RALLY.length = s;
  // Zakręty na punktach kontrolnych: kąt skrętu -> skala 1 (nawrót) .. 6 (szybki łuk).
  RALLY.corners = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const v1 = [b[0] - a[0], b[1] - a[1]], v2 = [c[0] - b[0], c[1] - b[1]];
    const ang = Math.atan2(v1[0] * v2[1] - v1[1] * v2[0], v1[0] * v2[0] + v1[1] * v2[1]) * 180 / Math.PI;
    if (Math.abs(ang) < 14) continue;
    const smp = RALLY.samples.reduce((best, q) => (Math.hypot(q.x - b[0], q.z - b[1]) < Math.hypot(best.x - b[0], best.z - b[1]) ? q : best), RALLY.samples[0]);
    const grade = Math.abs(ang) > 105 ? 1 : Math.abs(ang) > 82 ? 2 : Math.abs(ang) > 62 ? 3 : Math.abs(ang) > 45 ? 4 : Math.abs(ang) > 28 ? 5 : 6;
    RALLY.corners.push({ x: b[0], z: b[1], s: smp.s, ang, grade, dir: ang > 0 ? 'R' : 'L', idx: i, dx: smp.dx, dz: smp.dz });
  }
  // Checkpointy co ~550 m + meta na końcu trasy.
  RALLY.cps = [];
  for (let d = 550; d < RALLY.length - 250; d += 550) {
    const smp = RALLY.samples.reduce((best, q) => (Math.abs(q.s - d) < Math.abs(best.s - d) ? q : best), RALLY.samples[0]);
    RALLY.cps.push([smp.x, smp.z]);
  }
  const end = RALLY.samples[RALLY.samples.length - 1];
  RALLY.cps.push([end.x, end.z]);
}
// Wyzwanie dnia: seedowany podzbiór checkpointów nowej trasy, stabilny dla danej daty.
function rallyDailyRoute(key) {
  const cps = RALLY.cps; const rnd = rallyRng(rallySeed('tga-tgb-rally-' + key));
  const skip = new Set();
  const nSkip = 1 + Math.floor(rnd() * 2);
  while (skip.size < nSkip && skip.size < cps.length - 4) skip.add(Math.floor(rnd() * (cps.length - 1)));
  return cps.filter((_, i) => !skip.has(i));
}
function rallyLoad() {
  try {
    const d = JSON.parse(localStorage.getItem('gtatbg_rally') || '{}') || {};
    RALLY.best = d.best || 0;
    RALLY.dailyKey = rallyDateKey();
    RALLY.dailyBest = (d.daily && d.daily.key === RALLY.dailyKey) ? (d.daily.best || 0) : 0;
  } catch (e) { RALLY.best = 0; RALLY.dailyBest = 0; RALLY.dailyKey = rallyDateKey(); }
}
function rallySave() {
  try { localStorage.setItem('gtatbg_rally', JSON.stringify({ best: RALLY.best, daily: { key: RALLY.dailyKey, best: RALLY.dailyBest } })); } catch (e) { /* file:// */ }
}
function rallyGate(x, z, h, color, labelPl, labelEn) {
  const g = new THREE.Group(); const y = groundH(x, z);
  const postMat = new THREE.MeshLambertMaterial({ color: 0x2b2f36 });
  const glowMat = new THREE.MeshBasicMaterial({ color });
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.4, 8), postMat);
    post.position.set(s * 4.6, 1.7, 0); post.castShadow = true; g.add(post);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), glowMat); ball.position.set(s * 4.6, 3.5, 0); g.add(ball);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.28, 0.28), glowMat); bar.position.y = 3.5; g.add(bar);
  g.position.set(x, y, z); g.rotation.y = h; scene.add(g);
  return { g, x, z };
}
// Szutrowa wstęga: jeden mesh, kolory wierzchołków (jasny szuter, ciemne ślady kół,
// jasne krawędzie), leży na terenie (groundH + 0,18 m).
function rallyBuildRoad() {
  const offs = [-3.8, -2.7, -1.25, 0, 1.25, 2.7, 3.8];
  const cols = [0xd8c49a, 0xcbb27f, 0x8a6f4d, 0xc9ae7c, 0x8a6f4d, 0xcbb27f, 0xd8c49a].map((c) => new THREE.Color(c));
  const pos = [], col = [], idx = [];
  const rnd = rallyRng(12345);
  RALLY.samples.forEach((p, i) => {
    const px = p.dz, pz = -p.dx; // prostopadle do kierunku jazdy
    const jitter = 0.92 + rnd() * 0.16;
    offs.forEach((o, j) => {
      const x = p.x + px * o, z = p.z + pz * o;
      pos.push(x, groundH(x, z) + 0.18, z);
      const c = cols[j]; col.push(c.r * jitter, c.g * jitter, c.b * jitter);
    });
    if (i > 0) for (let j = 0; j < offs.length - 1; j++) {
      const a = (i - 1) * offs.length + j, b = a + offs.length;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  mesh.receiveShadow = true; scene.add(mesh);
  return mesh;
}
// Taśmy zabezpieczające (czerwono-białe) przy zakrętach i starcie/mecie + słupki co ~24 m.
function rallyBuildTapes() {
  const pos = [], col = [], idx = [];
  const red = new THREE.Color(0xe33b2e), white = new THREE.Color(0xf5f5f5);
  const nearCorner = (s) => RALLY.corners.some((c) => Math.abs(c.s - s) < 95) || s < 70 || s > RALLY.length - 70;
  let vi = 0;
  for (const side of [-1, 1]) {
    let prev = null;
    RALLY.samples.forEach((p, i) => {
      if (!nearCorner(p.s)) { prev = null; return; }
      const x = p.x + p.dz * side * 5.4, z = p.z - p.dx * side * 5.4;
      const y = groundH(x, z);
      pos.push(x, y + 0.85, z, x, y + 1.12, z);
      const c = Math.floor(p.s / 6) % 2 ? red : white;
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      if (prev !== null) idx.push(prev, vi, prev + 1, prev + 1, vi, vi + 1);
      prev = vi; vi += 2;
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const tape = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  scene.add(tape);
  // słupki
  const posts = [];
  RALLY.samples.forEach((p) => { if (Math.round(p.s) % 24 < 6) for (const side of [-1, 1]) posts.push([p.x + p.dz * side * 5.4, p.z - p.dx * side * 5.4]); });
  const inst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 6), new THREE.MeshLambertMaterial({ color: 0xeeeeee }), posts.length);
  const m = new THREE.Matrix4();
  posts.forEach(([x, z], i) => { m.makeTranslation(x, groundH(x, z) + 0.57, z); inst.setMatrixAt(i, m); });
  scene.add(inst);
  // strzałki kierunku na szutrze przed zakrętami (jeden mesh, trójkąty)
  const apos = [], aidx = []; let ai = 0;
  for (const c of RALLY.corners) {
    const smp = RALLY.samples.reduce((best, q) => (Math.abs(q.s - (c.s - 45)) < Math.abs(best.s - (c.s - 45)) ? q : best), RALLY.samples[0]);
    const px = smp.dz, pz = -smp.dx, y = groundH(smp.x, smp.z) + 0.3;
    const tip = [smp.x + smp.dx * 4.5, y, smp.z + smp.dz * 4.5];
    const l = [smp.x - smp.dx * 2.5 + px * 2.6, y, smp.z - smp.dz * 2.5 + pz * 2.6];
    const r = [smp.x - smp.dx * 2.5 - px * 2.6, y, smp.z - smp.dz * 2.5 - pz * 2.6];
    apos.push(...tip, ...l, ...r); aidx.push(ai, ai + 1, ai + 2); ai += 3;
  }
  const ageo = new THREE.BufferGeometry();
  ageo.setAttribute('position', new THREE.Float32BufferAttribute(apos, 3));
  ageo.setIndex(aidx); ageo.computeVertexNormals();
  scene.add(new THREE.Mesh(ageo, new THREE.MeshBasicMaterial({ color: 0xffd23e, side: THREE.DoubleSide })));
}
// Kibice za taśmami: grupy na zewnętrznej zakrętów + start/meta. InstancedMesh:
// tułowia, głowy i machające ramiona (animowane macierze), kolory per instancja.
function rallyBuildFans() {
  const rnd = rallyRng(777);
  const spots = [];
  RALLY.zones = [];
  const addGroup = (cx, cz, dx, dz, side, n) => {
    const gx = cx + dz * side * 17, gz = cz - dx * side * 17;
    RALLY.zones.push({ x: gx, z: gz, r: 10 });
    for (let i = 0; i < n; i++) {
      const along = (rnd() - 0.5) * 22, out = 14 + rnd() * 6;
      spots.push({ x: cx + dx * along + dz * side * out, z: cz + dz * along - dx * side * out, face: Math.atan2(cx - (cx + dz * side * out), cz - (cz - dx * side * out)), ph: rnd() * 6.28 });
    }
  };
  for (const c of RALLY.corners) {
    if (c.grade > 4 && c.idx % 2) continue; // kibice głównie na ciasnych zakrętach
    addGroup(c.x, c.z, c.dx, c.dz, c.dir === 'R' ? -1 : 1, 12);
  }
  const s0 = RALLY.samples[2], s1 = RALLY.samples[RALLY.samples.length - 3];
  addGroup(s0.x, s0.z, s0.dx, s0.dz, 1, 14);
  addGroup(s1.x, s1.z, s1.dx, s1.dz, -1, 14);
  const palette = [0xe33b2e, 0x2470c8, 0xf2b01e, 0x2ea84f, 0xf5f5f5, 0x8a4fd0, 0xff7ab0, 0x22303c];
  const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.32, 0.85, 3, 8), new THREE.MeshLambertMaterial({}), spots.length);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshLambertMaterial({ color: 0xe8b48c }), spots.length);
  const armGeo = new THREE.CapsuleGeometry(0.09, 0.55, 2, 6); armGeo.translate(0, 0.36, 0);
  const arms = new THREE.InstancedMesh(armGeo, new THREE.MeshLambertMaterial({}), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  spots.forEach((p, i) => {
    p.y = groundH(p.x, p.z);
    e.set(0, p.face, 0); q.setFromEuler(e);
    m.compose(v.set(p.x, p.y + 0.95, p.z), q, sc); body.setMatrixAt(i, m);
    body.setColorAt(i, new THREE.Color(palette[i % palette.length]));
    m.compose(v.set(p.x, p.y + 1.78, p.z), q, sc); head.setMatrixAt(i, m);
    arms.setColorAt(i, new THREE.Color(palette[(i + 3) % palette.length]));
  });
  body.castShadow = true;
  scene.add(body); scene.add(head); scene.add(arms);
  RALLY.fans = { spots, arms, body, head };
}
function rallyAnimateFans(t) {
  if (!RALLY.fans) return;
  const { spots, arms } = RALLY.fans;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < spots.length; i++) {
    const p = spots[i];
    const wave = Math.sin(t * 5 + p.ph) * 0.55;
    e.set(0, p.face, 2.5 + wave); q.setFromEuler(e);
    m.compose(v.set(p.x + Math.sin(p.face + 1.57) * 0.38, p.y + 1.45 + Math.abs(Math.sin(t * 5 + p.ph)) * 0.06, p.z + Math.cos(p.face + 1.57) * 0.38), q, sc);
    arms.setMatrixAt(i, m);
  }
  arms.instanceMatrix.needsUpdate = true;
}
function initRally() {
  rallyBuildSamples();
  rallyLoad();
  if (!RALLY.asphalt) {
    rallyBuildRoad();
    rallyBuildTapes();
    rallyBuildFans();
  } else {
    RALLY.zones = [];
  }
  const s0 = RALLY.asphalt ? (RALLY.samples.find((q) => q.s >= 220) || RALLY.samples[0]) : RALLY.samples[0];
  const h = Math.atan2(s0.dx, s0.dz);
  const px = s0.dz, pz = -s0.dx;
  const gateSide = RALLY.asphalt ? 5.4 : 9;
  RALLY.gates = [
    rallyGate(s0.x + px * gateSide, s0.z + pz * gateSide, h, 0xff8a1e, '🏁 RAJD', '🏁 RALLY'),
    rallyGate(s0.x - px * gateSide, s0.z - pz * gateSide, h, 0x22e6ff, '📅 WYZWANIE DNIA', '📅 DAILY CHALLENGE'),
  ];
  RALLY.gates[0].mode = 'normal'; RALLY.gates[1].mode = 'daily';
  // Widoczna linia startu w poprzek szutrowej wstęgi, dokładnie na początku trasy.
  const startLine = new THREE.Group();
  for (let row = 0; row < 2; row++) for (let col = 0; col < 8; col++) {
    const tile = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.55), new THREE.MeshBasicMaterial({ color: (row + col) % 2 ? 0x17191d : 0xffffff }));
    tile.position.set(-3.325 + col * 0.95, 0, -0.28 + row * 0.56);
    startLine.add(tile);
  }
  startLine.position.set(s0.x, groundH(s0.x, s0.z) + 0.27, s0.z);
  startLine.rotation.y = h;
  scene.add(startLine);
  RALLY.startLine = startLine;
  // Start rajdu: auto stoi na osi drogi, 8 m przed linią startu i bramami,
  // dokładnie wzdłuż kierunku trasy. Wcześniej dziedziczyło boczne przesunięcie
  // bramy RAJD i stało po lewej stronie szutrowej wstęgi.
  const lead = RALLY.asphalt ? (RALLY.samples.find((q) => q.s >= 220) || s0) : s0;
  const hx = Math.atan2(lead.dx, lead.dz);
  RALLY.start = { x: lead.x - lead.dx * 8, z: lead.z - lead.dz * 8, h: hx, dx: lead.dx, dz: lead.dz, px: lead.dz, pz: -lead.dx, gx: lead.x, gz: lead.z };
  if (typeof spawnCc0RallyCars === 'function') spawnCc0RallyCars();
  rallyResetGrid();
  if (!RALLY.car) {
    RALLY.car = new Car(scene, 0xff6a1e, RALLY.start.x, RALLY.start.z, h, { offroad: true });
    cars.push(RALLY.car);
  }
  if (W.travel && !W.travel.some((t) => t[3] === 'rally')) W.travel.splice(3, 0, [bi('🏁 Rajd po obwodnicy', '🏁 Ring road rally'), RALLY.start.x, RALLY.start.z, 'rally']);
  const end = RALLY.samples[RALLY.samples.length - 1];
  RALLY.finishGate = rallyGate(end.x, end.z, Math.atan2(end.dx, end.dz), 0x44ff66, '🏁 META', '🏁 FINISH');
  // pierścienie checkpointów nowej trasy
  const ringGeo = new THREE.TorusGeometry(3.6, 0.3, 8, 26);
  const beamGeo = new THREE.CylinderGeometry(0.55, 0.55, 60, 10, 1, true); beamGeo.translate(0, 30, 0);
  RALLY.objs = RALLY.cps.map(([x, z], i) => {
    const g = new THREE.Group(); const y = groundH(x, z);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffa020, transparent: true, opacity: 0.35 }));
    ring.position.y = y + 3.9; g.add(ring);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    beam.position.y = y; g.add(beam);
    for (const s of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.0, 12), new THREE.MeshLambertMaterial({ color: 0xff6a1e }));
      cone.position.set(s * 3.2, y + 0.5, 0); cone.castShadow = true; g.add(cone);
    }
    g.position.set(x, 0, z); scene.add(g);
    return { g, ring, beam, x, z, i };
  });
  const hud = document.createElement('div'); hud.id = 'rally'; hud.className = 'hidden'; $('hud').appendChild(hud); RALLY.hud = hud;
  window.__rally = RALLY; RALLY.update = updateRally; RALLY.dailyRoute = rallyDailyRoute; RALLY.dateKey = rallyDateKey; RALLY.startStage = rallyStart; RALLY.teleport = rallyTeleport;
}
// Teleport na start rajdu: w aucie przenosi auto przed bramy, pieszo postać
// i gotowe auto rajdowe czekające przy bramach. Bez dojazdu nad Jezioro.
function rallyPlaceCar(c, x, z, h) {
  c.x = x; c.z = z; c.h = h; c.vx = c.vz = 0; c.y = groundH(x, z); c.vy = 0;
  if (c.sync) c.sync(); else { c.g.position.set(x, c.y, z); c.g.rotation.y = h; }
}
function rallyTeleport() {
  if (!RALLY.start) return false;
  if (typeof WANT !== 'undefined' && WANT.stars > 0) { toast(txt('🚨 Teleport niedostępny – najpierw zgub policję!', '🚨 Teleport is unavailable – lose the police first!'), 2000); return false; }
  if (G.mode === 'boat' && typeof boatExit === 'function') boatExit();
  const s = RALLY.start;
  RALLY.running = false; RALLY.done = false; rallyHud();
  rallyResetGrid();
  if (G.mode === 'car' && activeCar) {
    const slot = RALLY_GRID[activeCar.model] ? rallyGridPose(activeCar.model) : { x: s.x, z: s.z, h: s.h };
    rallyPlaceCar(activeCar, slot.x, slot.z, slot.h);
    player.x = slot.x; player.z = slot.z;
    G.yaw = slot.h;
  } else {
    const px = s.x + s.dz * 2.8, pz = s.z - s.dx * 2.8;
    player.x = px; player.z = pz; player.y = groundH(px, pz); player.vy = 0; player.onGround = true;
    player.h = s.h; player.mesh.visible = true;
    player.mesh.position.set(px, player.y, pz); player.mesh.rotation.y = s.h;
    G.mode = 'foot'; G.yaw = s.h;
  }
  updateVisibility(true);
  toast(txt('Obwodnica', 'Ring road'), 1200);
  return true;
}
// Znacznik startu rajdu na minimapie (światowe współrzędne, jak motorówki).
function drawRallyMinimap(g, sc) {
  if (!RALLY.start) return;
  g.save(); g.translate(RALLY.start.gx, RALLY.start.gz);
  g.fillStyle = '#ff6a1e'; g.strokeStyle = '#fff'; g.lineWidth = 2 / sc;
  g.beginPath(); g.arc(0, 0, 11 / sc, 0, 7); g.fill(); g.stroke();
  g.font = Math.round(13 / sc) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('🏁', 0, 1 / sc);
  g.font = 'bold ' + Math.round(11 / sc) + 'px system-ui, sans-serif';
  g.lineWidth = 3 / sc; g.strokeStyle = 'rgba(255,255,255,.9)';
  const lab = txt('Obwodnica', 'Ring road');
  g.strokeText(lab, 0, 22 / sc); g.fillStyle = '#1b140f'; g.fillText(lab, 0, 22 / sc);
  g.restore();
}
// Znacznik startu rajdu na dużej mapie (piksele canvasu mapy).
function drawRallyBigMap(g, MINX, MINZ, S) {
  if (!RALLY.start) return;
  const x = (RALLY.start.gx - MINX) * S, y = (RALLY.start.gz - MINZ) * S;
  g.save();
  g.fillStyle = '#ff6a1e'; g.strokeStyle = '#fff'; g.lineWidth = 3;
  g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); g.stroke();
  g.font = '17px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('🏁', x, y + 1);
  g.font = 'bold 14px Fredoka, system-ui, sans-serif';
  const lab = txt('Obwodnica', 'Ring road');
  g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.92)'; g.strokeText(lab, x, y + 28);
  g.fillStyle = '#1b140f'; g.fillText(lab, x, y + 28);
  g.restore();
}
// Karta rajdu w dzienniku: rekordy, teleport na start i GPS.
function rallyJournalCard() {
  const card = document.createElement('div'); card.className = 'jCard';
  const h = document.createElement('b'); h.textContent = txt('🏁 Rajd po obwodnicy', '🏁 Ring road rally'); card.appendChild(h);
  const who = document.createElement('div'); who.className = 'jWho'; who.textContent = txt('Wisłostrada – szybki asfalt dookoła Tarnobrzega', 'Wisłostrada – fast asphalt around Tarnobrzeg'); card.appendChild(who);
  const rec = document.createElement('div'); rec.className = 'jPay';
  rec.textContent = (RALLY.best ? txt('Rekord ', 'Record ') + fmtT(RALLY.best) : txt('Jeszcze bez rekordu', 'No record yet'))
    + ' · ' + (RALLY.dailyBest ? txt('wyzwanie dnia ', 'daily challenge ') + fmtT(RALLY.dailyBest) : txt('wyzwanie dnia bez czasu', 'daily challenge not run yet'));
  card.appendChild(rec);
  const p = document.createElement('p'); p.textContent = txt('Asfaltowa Wisłostrada, ok. 6,5 km. Na starcie: Ágata 16, Turmalina 16, Vendaval B i Corisco 20. Pickup Jararaca 30 zostaje przy szutrze nad jeziorem.', 'Asphalt Wisłostrada, about 6.5 km. At the start: Ágata 16, Turmalina 16, Vendaval B and Corisco 20. The Jararaca 30 pickup stays on the lakeside gravel.'); card.appendChild(p);
  const btns = document.createElement('div'); btns.className = 'jBtns';
  const tp = document.createElement('button'); tp.type = 'button'; tp.textContent = txt('Teleport na start', 'Teleport to start');
  tp.onclick = () => { closeJournal(); rallyTeleport(); };
  const gps = document.createElement('button'); gps.type = 'button'; gps.textContent = 'GPS';
  gps.onclick = () => { navSet(RALLY.start.gx, RALLY.start.gz, txt('Obwodnica', 'Ring road'), { src: 'place' }); closeJournal(); };
  btns.appendChild(tp); btns.appendChild(gps); card.appendChild(btns);
  return card;
}
function rallyRouteFor(mode) { return mode === 'daily' ? rallyDailyRoute(rallyDateKey()) : RALLY.cps.slice(); }
const RALLY_GRID = {
  ragata: { along: 0, side: -2.15, lane: -2.05 },
  rturmalina: { along: 0, side: 2.15, lane: 2.05 },
  rvendaval: { along: -6.4, side: -2.15, lane: -2.05 },
  rcorisco: { along: -6.4, side: 2.15, lane: 2.05 },
};
const RALLY_PACE = { rvendaval: 1.04, ragata: 1, rturmalina: 0.985, rcorisco: 0.94 };
function rallyGridPose(model) {
  const s = RALLY.start, g = RALLY_GRID[model] || { along: 0, side: 0 };
  return { x: s.x + s.dx * g.along + s.px * g.side, z: s.z + s.dz * g.along + s.pz * g.side, h: s.h };
}
function rallyResetGrid() {
  if (!RALLY.start || !RALLY.cc0) return;
  for (const c of RALLY.cc0) {
    if (c === activeCar) continue;
    const p = rallyGridPose(c.model);
    if (c.wrecked) { c.hp = 100; c.wrecked = false; }
    rallyPlaceCar(c, p.x, p.z, p.h);
    c.raceIdx = 0; c.raceS = 0; c.raceDone = false; c.raceRival = false; c.raceLane = (RALLY_GRID[c.model] || {}).lane || 0;
  }
  RALLY.rivals = [];
}
function rallyIndexAt(s, hint) {
  const S = RALLY.samples;
  let i = Math.max(0, Math.min(S.length - 1, hint || 0));
  while (i < S.length - 1 && S[i].s < s) i++;
  while (i > 0 && S[i - 1].s > s) i--;
  return i;
}
function rallyLaunchRivals() {
  const field = (RALLY.cc0 || []).filter((c) => c !== activeCar);
  RALLY.rivals = field.slice(0, 3);
  if (field.length > 3) {
    // Player is not in a rally car: the three quickest hatchbacks race, Corisco stays on the grid.
    RALLY.rivals = field.filter((c) => c.model !== 'rcorisco').slice(0, 3);
  }
  for (const c of RALLY.rivals) {
    c.raceIdx = 0; c.raceS = 0; c.raceDone = false; c.raceRival = true;
    c.raceLane = (RALLY_GRID[c.model] || {}).lane || 0;
  }
}
function rallyProgress(c) {
  if (!c) return 0;
  if (c === activeCar) return RALLY.carS || 0;
  return c.raceS || 0;
}
function rallyRank() {
  const mine = rallyProgress(activeCar);
  let rank = 1;
  for (const c of RALLY.rivals || []) if (rallyProgress(c) > mine + 1.5) rank++;
  return rank;
}
function rallyRivalDrive(c, dt) {
  const S = RALLY.samples;
  if (!S.length || typeof updateCar !== 'function') return;
  let best = c.raceIdx || 0, bd = 1e18;
  const from = Math.max(0, best - 10), to = Math.min(S.length - 1, best + 48);
  for (let i = from; i <= to; i++) {
    const d = (S[i].x - c.x) ** 2 + (S[i].z - c.z) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  if (bd > 80 * 80) {
    for (let i = 0; i < S.length; i++) {
      const d = (S[i].x - c.x) ** 2 + (S[i].z - c.z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
  }
  c.raceIdx = best; c.raceS = S[best].s;
  if (c.raceDone || c.raceS >= (RALLY.length || 0) - 10) {
    c.raceDone = true;
    updateCar(c, dt, { thr: -0.8, steer: 0, hand: true });
    return;
  }
  const spd = Math.abs(c.speed || 0);
  const look = 16 + Math.min(28, spd * 0.7);
  const li = rallyIndexAt(c.raceS + look, best);
  let lane = c.raceLane || 0;
  let blocked = false;
  const pack = (RALLY.rivals || []).concat(activeCar && activeCar !== c ? [activeCar] : []);
  for (const o of pack) {
    if (!o || o === c) continue;
    const dx = o.x - c.x, dz = o.z - c.z;
    const along = dx * S[best].dx + dz * S[best].dz;
    const lat = dx * S[best].dz - dz * S[best].dx;
    if (along > -1.2 && along < 11 && Math.abs(lat) < 2.45) {
      blocked = along > 0.2;
      const side = lat >= 0 ? -1 : 1;
      lane += side * (blocked ? 1.35 : 0.55);
    }
  }
  lane = Math.max(-3.15, Math.min(3.15, lane));
  const tgt = S[li];
  const tx = tgt.x + tgt.dz * lane, tz = tgt.z - tgt.dx * lane;
  let err = Math.atan2(tx - c.x, tz - c.z) - c.h;
  while (err > Math.PI) err -= Math.PI * 2;
  while (err < -Math.PI) err += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, err * 1.85));
  const far = S[Math.min(S.length - 1, li + 14)];
  let bend = Math.atan2(far.dx, far.dz) - Math.atan2(S[best].dx, S[best].dz);
  while (bend > Math.PI) bend -= Math.PI * 2;
  while (bend < -Math.PI) bend += Math.PI * 2;
  const curve = Math.min(1, Math.abs(bend) / 0.48);
  const st = c.st || {};
  const top = (st.maxv || 52) * (RALLY_PACE[c.model] || 1);
  const gap = (RALLY.carS || 0) - c.raceS;
  const band = 1 + Math.max(-0.05, Math.min(0.07, gap / 220));
  let want = top * band * (1 - curve * 0.46);
  if (blocked) want = Math.min(want, Math.max(14, spd - 3.5));
  let thr = 1;
  if (spd > want + 1.1 || (curve > 0.32 && spd > want)) thr = -0.85;
  else if (spd > want - 1) thr = 0.28;
  updateCar(c, dt, { thr, steer, hand: false });
}
function rallyUpdateRivals(dt) {
  if (!RALLY.running || !RALLY.rivals) return;
  for (const c of RALLY.rivals) rallyRivalDrive(c, dt);
}
function rallyStart(mode) {
  RALLY.mode = mode; RALLY.route = rallyRouteFor(mode); RALLY.i = 0;
  RALLY.t0 = performance.now(); RALLY.penalty = 0; RALLY.offT = 0; RALLY.coolT = 0; RALLY.fanCoolT = 0;
  RALLY.running = true; RALLY.done = false; RALLY.sIdx = 0; RALLY.carS = 0; RALLY.rank = 1;
  if (mode === 'daily') { const k = rallyDateKey(); if (k !== RALLY.dailyKey) { RALLY.dailyKey = k; RALLY.dailyBest = 0; } }
  rallyLaunchRivals();
  rallyHud();
}
function rallyFinish() {
  const t = (performance.now() - RALLY.t0) / 1000 + RALLY.penalty;
  RALLY.running = false; RALLY.done = true; RALLY.last = t;
  RALLY.rank = rallyRank();
  let rec = false;
  if (RALLY.mode === 'daily') { if (!RALLY.dailyBest || t < RALLY.dailyBest) { RALLY.dailyBest = t; rec = true; } }
  else if (!RALLY.best || t < RALLY.best) { RALLY.best = t; rec = true; }
  rallySave();
  rallyResetGrid();
  rallyHud();
}
function rallyHud() {
  const el = RALLY.hud; if (!el) return;
  if (!RALLY.running && !RALLY.done) { el.classList.add('hidden'); return; }
  const t = RALLY.running ? (performance.now() - RALLY.t0) / 1000 + RALLY.penalty : (RALLY.last || 0);
  const rank = RALLY.running ? rallyRank() : (RALLY.rank || 1);
  const n = 1 + ((RALLY.rivals && RALLY.rivals.length) || 3);
  el.classList.remove('hidden');
  el.textContent = rank + '/' + n + ' · ' + fmtT(t);
}
// Postęp auta wzdłuż trasy: najbliższa próbka w oknie wokół ostatniej pozycji.
function rallyTrack(px, pz) {
  const S = RALLY.samples;
  let best = RALLY.sIdx, bd = 1e18;
  const from = Math.max(0, RALLY.sIdx - 40), to = Math.min(S.length - 1, RALLY.sIdx + 160);
  for (let i = from; i <= to; i++) {
    const d = (S[i].x - px) ** 2 + (S[i].z - pz) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  if (bd > 120 * 120) { // teleport / duży skok: szukaj globalnie
    for (let i = 0; i < S.length; i++) {
      const d = (S[i].x - px) ** 2 + (S[i].z - pz) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
  }
  RALLY.sIdx = best; RALLY.carS = S[best].s; RALLY.distRoute = Math.sqrt(bd);
}
function updateRally(dt) {
  if (!RALLY.gates.length) return;
  rallyAnimateFans(performance.now() / 1000);
  rallyUpdateRivals(dt);
  const inCar = G.mode === 'car' && activeCar;
  const px = inCar ? activeCar.x : player.x, pz = inCar ? activeCar.z : player.z;
  const next = RALLY.running ? RALLY.route[RALLY.i] : null;
  for (const o of RALLY.objs) {
    const isNext = next && o.x === next[0] && o.z === next[1];
    o.ring.material.opacity = isNext ? 1 : 0.3;
    o.ring.material.color.setHex(isNext ? 0x44ff66 : 0xffa020);
    o.beam.material.opacity = isNext ? 0.28 : 0;
    if (isNext) o.ring.rotation.z += dt * 0.8;
  }
  if (!inCar) return;
  if (!RALLY.running) {
    for (const gate of RALLY.gates) {
      if (Math.hypot(px - gate.x, pz - gate.z) < 5.5) { rallyStart(gate.mode); break; }
    }
    // Jazda prosto z osi drogi przez linię startu też rozpoczyna zwykły rajd;
    // brama WYZWANIE DNIA pozostaje wyborem po skręcie w bok.
    if (!RALLY.running && RALLY.start && activeCar) {
      const s = RALLY.start;
      const rx = px - s.gx, rz = pz - s.gz;
      const along = rx * s.dx + rz * s.dz;
      const lateral = rx * s.px + rz * s.pz;
      const headingDot = Math.sin(activeCar.h) * s.dx + Math.cos(activeCar.h) * s.dz;
      if (along >= -0.5 && along <= 7 && Math.abs(lateral) <= 5.6 && headingDot > 0.35) rallyStart('normal');
    }
    return;
  }
  rallyTrack(px, pz);
  if (next && Math.hypot(px - next[0], pz - next[1]) < 9) {
    RALLY.i++; RALLY.offT = 0;
    if (RALLY.i >= RALLY.route.length) { rallyFinish(); return; }
    /* checkpoint passed */
  }
  const cur = RALLY.route[Math.min(RALLY.i, RALLY.route.length - 1)];
  RALLY.coolT = Math.max(0, RALLY.coolT - dt);
  RALLY.fanCoolT = Math.max(0, RALLY.fanCoolT - dt);
  // kara +10 s za strefę kibiców
  if (RALLY.fanCoolT <= 0 && RALLY.zones.some((z) => Math.hypot(px - z.x, pz - z.z) < z.r)) {
    RALLY.penalty += 10; RALLY.fanCoolT = 10;
    /* spectator penalty stays silent on the clean HUD */
  }
  // kara +5 s za wypadnięcie z trasy: >38 m od szutrowej wstęgi przez 3 s
  if (RALLY.distRoute > 38) {
    RALLY.offT += dt;
    if (RALLY.offT > 3 && RALLY.coolT <= 0) {
      RALLY.penalty += 5; RALLY.offT = 0; RALLY.coolT = 8;
      /* off-route penalty stays silent on the clean HUD */
    }
  } else RALLY.offT = 0;
  rallyHud();
  void cur;
}
