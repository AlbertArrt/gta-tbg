// ======================= PACZKA Q: RABATY I ALEJE =======================
// Inspiracja: Dreamscape (dreamscape.garden) — zamknięta aplikacja, więc
// mechanizmy odtwarzamy własną implementacją: kompozycje rabat z proporcjami
// i układem wstęg, linie drzew wzdłuż ulic/ścieżek OSM oraz sezonowa paleta
// roślinności wg prawdziwej daty (Europe/Warsaw), jak pora dnia i pogoda.
// Zabezpieczenia jak w paczkach L/O: nic na jezdni, trasie rajdu, w wodzie
// ani w budynkach.

// Pora roku z prawdziwej daty; window.__vegSeasonOverride (1–12) tylko do
// testów/zrzutów, gracz tego nie widzi.
function vegMonth() {
  if (typeof window !== 'undefined' && window.__vegSeasonOverride >= 1 && window.__vegSeasonOverride <= 12) return window.__vegSeasonOverride;
  try {
    return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', month: 'numeric' }).format(new Date()));
  } catch (e) { return new Date().getMonth() + 1; }
}
function vegSeason() {
  const m = vegMonth();
  // Palety malarskie: korony liściaste/iglaste, krzewy, żywopłot, role rabat.
  if (m >= 3 && m <= 5) return {
    name: 'wiosna', month: m, flowerScale: 1,
    dec: ['#79c94a', '#8bd654', '#6ab83e', '#9ede63', '#74c244'], con: ['#3f8f3a', '#46a043', '#37833a'],
    bush: ['#3d7d33', '#478a3a', '#357231', '#4f9440'], hedge: 0x63b03e,
    roles: { a: '#f2a7c3', b: '#ffffff', c: '#f7d154', d: '#9b7ed9', leaf: '#4f9440', grass: '#a8d86a' },
  };
  if (m >= 6 && m <= 8) return {
    name: 'lato', month: m, flowerScale: 1.1,
    dec: ['#5fb53a', '#6cc23f', '#4fa336', '#7fcf45', '#58ad3c'], con: ['#3f8f3a', '#46a043', '#37833a'],
    bush: ['#2e6b2a', '#357231', '#265e26', '#3d7d33'], hedge: 0x5aa83a,
    roles: { a: '#e64b4b', b: '#f28c28', c: '#8e5cc9', d: '#ffffff', leaf: '#357231', grass: '#8fce54' },
  };
  if (m >= 9 && m <= 11) return {
    name: 'jesień', month: m, flowerScale: 0.85,
    dec: ['#e0a83c', '#d97b2f', '#c94f30', '#e8c24a', '#b8642e'], con: ['#356b36', '#3d7a3c', '#2f5e30'],
    bush: ['#8a6b2a', '#7d5a26', '#96682e', '#6e7d2e'], hedge: 0x7d8a34,
    roles: { a: '#c94f30', b: '#e8c24a', c: '#f2e3c8', d: '#9b4a6e', leaf: '#6e7d2e', grass: '#d9b95c' },
  };
  return {
    name: 'zima', month: m, flowerScale: 0.4,
    dec: ['#8a7a52', '#7d6e4e', '#96865e', '#6e6248', '#857452'], con: ['#2f5e30', '#356b36', '#2b5530'],
    bush: ['#4a5e3a', '#42543a', '#55663e', '#3d4f36'], hedge: 0x4a6b3a,
    roles: { a: '#c23b3b', b: '#e8e0cc', c: '#d9c98a', d: '#7d8a5e', leaf: '#42543a', grass: '#c2b280' },
  };
}

// Kompozycje rabat: proporcje ról (suma ~1) i układ wstęg wzdłuż dłuższej osi.
// Jak mieszanki Dreamscape: niska wstęga, wstęga główna, akcent, trawy ozdobne.
const BED_MIXES = [
  [['leaf', 0.22], ['a', 0.34], ['b', 0.18], ['grass', 0.16], ['d', 0.10]], // parkowa wstęga
  [['grass', 0.30], ['c', 0.26], ['a', 0.22], ['leaf', 0.22]],             // preria traw
  [['b', 0.30], ['d', 0.24], ['a', 0.20], ['leaf', 0.26]],                 // chłodna rabata
  [['a', 0.40], ['c', 0.20], ['leaf', 0.24], ['grass', 0.16]],             // mocny akcent (Rynek/Jezioro)
];
function bedRoleAt(mix, u, rnd) {
  // u 0..1 wzdłuż rabaty: wstęgi wg proporcji, z 12% domieszki sąsiedniej roli,
  // żeby granice wstęg nie były linijką.
  let acc = 0;
  for (const [role, p] of mix) { acc += p; if (u <= acc) return rnd() < 0.12 ? mix[Math.floor(rnd() * mix.length)][0] : role; }
  return mix[mix.length - 1][0];
}

// Aleje: drzewa w regularnym rytmie wzdłuż ulic i ścieżek OSM, gatunki
// mieszane (co piąte iglaste na ścieżkach), tam gdzie nie ma już drzew.
// Zwraca wpisy w formacie listy drzew [x, z, iglaste, skala].
function avenueTrees(rnd, density, existing) {
  const out = [];
  const taken = new Set();
  for (const tr of existing) taken.add(Math.round(tr[0] / 6) + ',' + Math.round(tr[1] / 6));
  const MAXA = Math.round(2400 * density);
  const CAND = 14000; // kandydaci z całego miasta, potem próbkowanie do MAXA
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };
  for (const r of W.roads) {
    if (out.length >= CAND) break;
    if (r.bridge) continue;
    const street = r.type === 'primary' || r.type === 'secondary' || r.type === 'tertiary';
    const path = r.type === 'footway' || r.type === 'path' || r.type === 'cycleway' || r.type === 'pedestrian';
    if (!street && !path) continue;
    if (trailInZone(r.type, r.pts)) continue;
    // Nie każda ulica dostaje aleję: wybór stabilny per nazwa/typ, gęściej na
    // większych ulicach i ścieżkach nad Jeziorem/w parkach.
    const lakeSide = r.pts[0] < -850 && r.pts[1] > 1450;
    const chance = r.type === 'primary' || r.type === 'secondary' ? 0.75 : r.type === 'tertiary' ? 0.5 : lakeSide ? 0.8 : 0.45;
    if (hash((r.name || '') + r.type + Math.round(r.pts[0]) + ':' + Math.round(r.pts[1])) > chance) continue;
    const spacing = street ? 19 : 15;
    const off = r.width / 2 + (street ? 3.5 : 2.4); // za chodnikiem (kończy się +2,65)
    let dist = spacing * 0.5, idx = 0;
    const pts = r.pts;
    for (let i = 0; i < pts.length - 2 && out.length < CAND; i += 2) {
      const x1 = pts[i], z1 = pts[i + 1], x2 = pts[i + 2], z2 = pts[i + 3];
      const len = Math.hypot(x2 - x1, z2 - z1); if (len < 1) continue;
      const dx = (x2 - x1) / len, dz = (z2 - z1) / len, nx = -dz, nz = dx;
      while (dist < len && out.length < CAND) {
        const cx = x1 + dx * dist, cz = z1 + dz * dist;
        // Ulice: obie strony; ścieżki: naprzemiennie, żeby nie robić tunelu.
        const sides = street ? [1, -1] : [idx % 2 ? 1 : -1];
        for (const sg of sides) {
          if (out.length >= CAND) break;
          const x = cx + nx * off * sg, z = cz + nz * off * sg;
          if (Math.hypot(x + 7, z - 10) < 50) continue; // plac Rynku zostaje otwarty
          const key = Math.round(x / 6) + ',' + Math.round(z / 6);
          if (taken.has(key)) continue;
          if (nearRoad(x, z, 1.6) || insideBuilding(x, z, 2) || inWater(x, z) || nearRallyRoute(x, z, 10)) continue;
          taken.add(key);
          const con = path && idx % 5 === 4 ? 1 : 0;
          out.push([x, z, con, 0.88 + rnd() * 0.28]);
        }
        dist += spacing; idx++;
      }
      dist -= len;
    }
  }
  if (out.length > MAXA) {
    // Równe próbkowanie co n-ty: aleje w całym mieście, nie tylko tam,
    // gdzie kolejność dróg OSM doszła do limitu.
    const stride = out.length / MAXA, sampled = [];
    for (let i = 0; i < MAXA; i++) sampled.push(out[Math.floor(i * stride)]);
    return sampled;
  }
  return out;
}

// Rabaty: parki i ogrody z OSM, trawy nad Jeziorem oraz cztery donice na
// Rynku. Rośliny jednym InstancedMesh na komórkę 500 m jak krzewy paczki L,
// podłoże (ziemia) osobnym instancjonowaniem elips.
function buildFlowerBeds(rnd, density) {
  const season = vegSeason();
  const beds = []; // [cx, cz, rx, rz, kąt, indeks kompozycji]
  // Rynek: cztery donice przy krawędziach placu, poza choinką (-7,10),
  // straganami, latarniami i startem gracza. Pierwsze w kolejce, żeby
  // limit roślin ich nie ominął.
  for (const [bx, bz] of [[-16, -14], [2, -14], [-16, 36], [2, 36]]) {
    beds.push([bx, bz, 6.5, 2.1, 0, 3]);
  }
  const inLake = (x, z) => x < -850 && z > 1450 && z < 5350;
  for (const p of W.parks) {
    const lakeGrass = p.kind === 'grass' && p.ring.length >= 2 && inLake(p.ring[0], p.ring[1]);
    if (p.kind !== 'park' && p.kind !== 'garden' && !lakeGrass) continue;
    if (p.area < 700) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const r = p.ring;
    for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
    const want = Math.max(1, Math.min(6, Math.round(p.area / 7000 * density)));
    for (let b = 0, tries = 0; b < want && tries < 40; tries++) {
      const cx = x0 + rnd() * (x1 - x0), cz = z0 + rnd() * (z1 - z0);
      if (!pointInRing(cx, cz, r) || p.holes.some((h) => pointInRing(cx, cz, h))) continue;
      if (nearRoad(cx, cz, 3) || insideBuilding(cx, cz, 3) || inWater(cx, cz) || nearRallyRoute(cx, cz, 12)) continue;
      beds.push([cx, cz, 4 + rnd() * 5, 2.2 + rnd() * 2.4, rnd() * Math.PI, Math.floor(rnd() * 3)]);
      b++;
    }
  }
  // Mieszamy rabaty parkowe (poza Rynkiem), żeby limit roślin rozłożył się
  // na całe miasto, a nie na pierwsze parki z kolejności OSM.
  for (let i = beds.length - 1; i > 4; i--) { const j = 4 + Math.floor(rnd() * (i - 3)); const t = beds[i]; beds[i] = beds[j]; beds[j] = t; }
  const plants = []; // [x, z, skala, rola]
  const bedPlants = new Array(beds.length).fill(0);
  const MAXP = Math.round(11000 * density);
  beds.forEach(([cx, cz, rx, rz, ang, mixIdx], bedIdx) => {
    if (plants.length >= MAXP) return;
    const mix = BED_MIXES[mixIdx];
    const cos = Math.cos(ang), sin = Math.sin(ang);
    // Budżet roślin równy na rabatę: krok sadzenia rośnie przy niskiej
    // jakości, a rośliny są wtedy większe, żeby rabata dalej czytała się
    // jako kompozycja, a nie kilka kropek.
    const budget = Math.max(18, Math.floor(MAXP / beds.length));
    const step = Math.min(2.2, Math.max(0.8, Math.sqrt(Math.PI * rx * rz / budget)));
    const sizeK = Math.min(1.7, step / 0.85);
    for (let lx = -rx; lx <= rx && plants.length < MAXP; lx += step) {
      for (let lz = -rz; lz <= rz && plants.length < MAXP; lz += step) {
        const ex = lx / rx, ez = lz / rz;
        if (ex * ex + ez * ez > 1) continue;
        const jx = lx + (rnd() - 0.5) * 0.5, jz = lz + (rnd() - 0.5) * 0.5;
        const x = cx + jx * cos - jz * sin, z = cz + jx * sin + jz * cos;
        if (nearRoad(x, z, 0.7) || insideBuilding(x, z, 0.7) || inWater(x, z) || nearRallyRoute(x, z, 7)) continue;
        const role = bedRoleAt(mix, (lx / rx) * 0.5 + 0.5, rnd);
        const tall = role === 'grass' || role === 'd';
        plants.push([x, z, (tall ? 0.75 : 0.55) * (0.8 + rnd() * 0.5) * season.flowerScale * sizeK, role]);
        bedPlants[bedIdx]++;
      }
    }
  });
  const stats = { season: season.name, month: season.month, beds: beds.length, plants: plants.length, plantsOnRoad: 0, plantsInWater: 0 };
  for (const p of plants) { if (nearRoad(p[0], p[1], 0)) stats.plantsOnRoad++; if (inWater(p[0], p[1])) stats.plantsInWater++; }
  window.__vegQ = Object.assign(window.__vegQ || {}, stats);
  if (!plants.length) return stats;
  // Podłoże: elipsy ziemi pod rabatami, jeden draw call na całe miasto.
  const soilBeds = beds.filter((b, i) => bedPlants[i] >= 10);
  stats.bedsDrawn = soilBeds.length;
  const soilGeo = new THREE.CylinderGeometry(1, 1, 0.16, 20);
  const soil = new THREE.InstancedMesh(soilGeo, mkMat({ color: 0x5a4230 }), soilBeds.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  soilBeds.forEach((b, i) => {
    pv.set(b[0], terrainH(b[0], b[1]) + 0.1, b[1]); q.setFromAxisAngle(up, -b[4]); s.set(b[2] + 0.3, 1, b[3] + 0.3);
    m4.compose(pv, q, s); soil.setMatrixAt(i, m4);
  });
  soil.frustumCulled = false; soil.receiveShadow = true; soil.computeBoundingSphere();
  W.treeGroup.add(soil);
  W.visObjects.push({ obj: soil, x: 0, z: 0, r: 1e9, bias: -250, tree: true });
  // Roślina: niska kępa z główkami kwiatów; kolor instancji = rola kompozycji,
  // cieniowanie dwutonowe z geometrii (jak korony toon).
  // Detal 0 (20 trójkątów na kulę): rośliny jest tysiące, a hull podwaja koszt.
  const pGeo = mergeTree([
    [smoothIco(0.55, 0), 0, 0.34, 0, 1, 0.72, 1, null],
    [smoothIco(0.3, 0), 0.34, 0.62, 0.14, 1, 1, 1, null],
    [smoothIco(0.26, 0), -0.3, 0.58, -0.16, 1, 1, 1, null],
    [smoothIco(0.22, 0), 0.02, 0.78, -0.05, 1, 1, 1, null],
  ]);
  const pMat = TOON ? mkMat({ vertexColors: true }) : new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, vertexColors: true });
  const roleCol = {}; for (const k in season.roles) roleCol[k] = new THREE.Color(season.roles[k]);
  const cells = new Map();
  for (const p of plants) {
    const k = Math.floor(p[0] / 500) + ',' + Math.floor(p[1] / 500);
    let a = cells.get(k); if (!a) { a = []; cells.set(k, a); } a.push(p);
  }
  for (const [, arr] of cells) {
    const bm = new THREE.InstancedMesh(pGeo, pMat, arr.length);
    arr.forEach((p, i) => {
      pv.set(p[0], terrainH(p[0], p[1]) + 0.12, p[1]); q.setFromAxisAngle(up, rnd() * 6.28);
      s.set(p[2] * (0.95 + rnd() * 0.3), p[2], p[2] * (0.95 + rnd() * 0.3));
      m4.compose(pv, q, s); bm.setMatrixAt(i, m4); bm.setColorAt(i, roleCol[p[3]]);
    });
    bm.frustumCulled = false; bm.castShadow = true; bm.receiveShadow = true; bm.computeBoundingSphere();
    W.treeGroup.add(bm);
    const bs = bm.boundingSphere;
    W.visObjects.push({ obj: bm, x: bs.center.x, z: bs.center.z, r: bs.radius, bias: -250, tree: true });
    if (TOON) {
      const hull = new THREE.InstancedMesh(pGeo, hullMats().norm, arr.length);
      hull.instanceMatrix = bm.instanceMatrix; hull.frustumCulled = false; hull.computeBoundingSphere();
      W.treeGroup.add(hull);
      W.visObjects.push({ obj: hull, x: bs.center.x, z: bs.center.z, r: bs.radius, bias: -250, tree: true });
    }
  }
  // Pozycja rabaty parkowej do weryfikacji zrzutem z bliska (największa poza Rynkiem).
  try {
    const byPlants = beds.map((b, i) => [b, bedPlants[i]]).sort((a, b) => b[1] - a[1]);
    const parkBed = (byPlants.find(([b]) => Math.hypot(b[0] + 7, b[1] - 10) > 80 && !inLake(b[0], b[1])) || [])[0];
    window.__bedSpot = parkBed ? [Math.round(parkBed[0]), Math.round(parkBed[1])] : null;
    const lakeBed = (byPlants.find(([b]) => inLake(b[0], b[1])) || [])[0];
    window.__lakeBedSpot = lakeBed ? [Math.round(lakeBed[0]), Math.round(lakeBed[1])] : null;
  } catch (e) {}
  return stats;
}
