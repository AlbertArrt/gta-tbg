// ======================= RZEŹBA TERENU (DEM GUGiK NMT) =======================
// Realne przewyższenia wokół miasta z NMT 1 m (GUGiK, PL-EVRF2007-NH), zdziesiątkowane
// do siatki 500 m na 80×80 km (data/tarnobrzeg_dem.json). Miasto, drogi, budynki i fizyka
// zostają na płaskim placu (y≈0) — to wyłącznie scenografia poza krawędzią zabudowy.
// Wysokości w pliku są względem 160 m n.p.m.; teren podnosi się od krawędzi danych
// (mask 6000→7800 m), więc w mieście siatka leży dokładnie na y=0.
// floor0/floor1: do jakiej odległości dna dolin (ujemne NMT) są podnoszone do poziomu
// płyty miasta i gdzie łagodnie wracają do prawdziwej wysokości (patrz buildReliefMesh).
// exag / exagFar: pionowe przeskalowanie rzeźby przy mieście i w oddali.
// Stałe 4.5 dla całych 80 km dawało na 30-40 km wzgórza po 1.6 km wysokości, czyli góry;
// od exagR0 do exagR1 przeskalowanie łagodnie spada do 1.8, więc dalsze pasma mają
// 450-650 m zamiast 1.6 km (nadal czytelny grzbiet, ale nie góry), a bliska i średnia
// okolica miasta zostaje bez zmian.
const RELIEF = { n: 0, step: 500, base: 160, h: null, exag: 4.5, exagFar: 1.8, exagR0: 12000, exagR1: 34000, inner: 6000, full: 7800, floor0: 9000, floor1: 16000, mesh: null };

async function initRelief() {
  let d = null;
  try {
    const el = document.getElementById('demdata');
    d = el ? JSON.parse(el.textContent) : await (await fetch('data/tarnobrzeg_dem.json')).json();
  } catch (e) { return; }
  if (!d || !Array.isArray(d.h) || !d.n) return;
  RELIEF.n = d.n; RELIEF.step = d.step || 500; RELIEF.base = d.base || 160; RELIEF.h = d.h;
  buildReliefMesh();
}

function buildReliefMesh() {
  const n = RELIEF.n, half = (n - 1) / 2, step = RELIEF.step, H = RELIEF.h, exag = RELIEF.exag;
  const pos = new Float32Array(n * n * 3), colr = new Float32Array(n * n * 3), idx = [];
  // Kolory jak w reszcie świata: łąki niżej, lasy wyżej; lekki szum, żeby nie było plamy.
  const cLow = new THREE.Color('#8aa963'), cMid = new THREE.Color('#74995a'), cHigh = new THREE.Color('#5e7f4a');
  const c = new THREE.Color();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (i - half) * step, z = (j - half) * step;
      const edge = Math.max(Math.abs(x), Math.abs(z));
      const t = clamp((edge - RELIEF.inner) / (RELIEF.full - RELIEF.inner), 0, 1);
      const mask = t * t * (3 - 2 * t);
      // Kalibracja pionowa zależna od odległości: 4.5 przy mieście, 1.8 od 34 km.
      const r = Math.hypot(x, z);
      const te = clamp((r - RELIEF.exagR0) / (RELIEF.exagR1 - RELIEF.exagR0), 0, 1);
      const exagD = RELIEF.exag + (RELIEF.exagFar - RELIEF.exag) * te * te * (3 - 2 * te);
      let rel = H[j * n + i] || 0;
      // NMT schodzi w dolinie Wisły do -27 m wzgl. 160 m. Na krawędzi płyty miasta
      // dawało to rów ~95-120 m pod miastem i widoczny klif przy krawędzi tła.
      // Podnosimy dna dolin do poziomu płyty (0) w całym widocznym z miasta zasięgu
      // (płyta tła ma 12 km, narożnik ~8,5 km), a ujemne wysokości wypuszczamy
      // dopiero dalej — łagodnym przejściem, więc bez uskoku i bez klifu.
      if (rel < 0) { const f = clamp((edge - RELIEF.floor0) / (RELIEF.floor1 - RELIEF.floor0), 0, 1); rel *= f * f * (3 - 2 * f); }
      const k = (j * n + i) * 3;
      pos[k] = x; pos[k + 1] = rel * exagD * mask; pos[k + 2] = z;
      c.copy(cLow).lerp(cMid, clamp((rel + 10) / 60, 0, 1)).lerp(cHigh, clamp((rel - 40) / 80, 0, 1));
      const nz = vnoise(x / 850 + 31.7, z / 850 - 12.1);
      c.offsetHSL(0, 0, (nz - 0.5) * 0.05);
      colr[k] = c.r; colr[k + 1] = c.g; colr[k + 2] = c.b;
    }
  }
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i, b = a + 1, c2 = a + n, d = c2 + 1;
      idx.push(a, c2, b, b, c2, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
  scene.add(mesh);
  RELIEF.mesh = mesh;
}
