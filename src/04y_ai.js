// ======================= PACZKA B: AI PRZECHODNIÓW I RUCHU =======================
// Jeden moduł: FSM przechodniów (spacer / witryna / rozmowa / ławka / zdjęcie),
// percepcja na blackboardzie, ustępowanie pieszym na przejściach, postój autobusów
// i rytm dnia z zegara Europe/Warsaw. Pula ludzi bez zmian, bez nowych świateł
// punktowych, bez zasobów zewnętrznych, bez zmian formatu zapisu.
// Nowe stringi są scentralizowane w AI_STR (PL/EN) — gotowe do overlayu językowego;
// w bazie main nie ma globalnego txt(), więc aiTxt() zwraca polski wariant.
//
// Podpięcia w src/04c_traffic.js (minimalne):
//   initPeds() -> initAI() | updatePeds() -> aiPedTick(p, dt), aiPedCap(max)
//   updateTraffic() -> aiTrafficTick(c, a, e, dt, target)
//   pedStep() -> pauza gdy p.ai.idle / p.ai.hold
//   placeBusStop() -> TR.busStopPos
// Stan AI żyje w p.ai i NIGDY nie nadpisuje p.state ('walk'/'fall'/'flee'/'fight'
// należą do walki wręcz i potrąceń). AI działa tylko, gdy p.state === 'walk'.
function aiTxt(pl, en) { return (typeof txt === 'function') ? txt(pl, en) : pl; }
const AI_STR = {
  // Etykiety aktywności — tylko do debugowania (window.__aiB), nie są pokazywane w HUD.
  walk: { pl: 'Spacer', en: 'Stroll' },
  window: { pl: 'Witryna', en: 'Window shopping' },
  chat: { pl: 'Rozmowa', en: 'Chat' },
  sit: { pl: 'Ławka', en: 'Bench' },
  photo: { pl: 'Zdjęcie', en: 'Photo' },
};
function aiStr(key) { const s = AI_STR[key] || AI_STR.walk; return aiTxt(s.pl, s.en); }

const AI = {
  ready: false,
  anchors: [], // {x, z, kind, e, s, dir, side, act, fx, fz} — punkty aktywności na Rynku
  busStop: null, // {x, z} — przystanek z placeBusStop()
  stats: { decisions: 0, activities: 0, yields: 0, dwells: 0, rescues: 0, stuck: 0 },
};
const AI_RYNEK = { x: -7, z: 10 };       // środek Placu Bartosza Głowackiego
const AI_MONUMENT = { x: 50, z: -21 };   // pomnik Bartosza Głowackiego
const AI_PHOTO = { x: 42, z: -17 };      // punkt zdjęcia pomnika
const AI_INERTIA = 0.05;                 // bonus inercji dla trwającej aktywności
const AI_DECIDE_DT = 0.25;               // decyzje co ~0,25 s, ze staggerem

function aiHour() {
  try { if (typeof warsawClock === 'function') return warsawClock().h; } catch (e) { /* brak zegara */ }
  return 12;
}
// Rytm dnia: rano ~55% puli, południe 100%, wieczór ~85%, noc 8 osób.
// POPRAWKA (zgłoszenie gracza 23:00): nocny cap 4 -> 8, wieczór 70% -> 85%,
// bo plac ma żyć też wieczorem i nocą — to jest „Żywy Rynek".
function aiPedCap(max) {
  const h = aiHour();
  if (h < 7 || h >= 22) return 8;
  if (h < 10) return Math.max(4, Math.ceil(max * 0.55));
  if (h < 17) return max;
  return Math.max(4, Math.ceil(max * 0.85));
}

function aiInitPed(p) {
  p.ai = {
    act: 'walk', t: 0, decide: Math.random() * AI_DECIDE_DT,
    idle: false, hold: false, fails: 0, stuckT: 0, lx: p.x, lz: p.z,
    bb: { carD: 1e9, carNear: false, playerD: 1e9, seePlayer: false },
    playerHold: false, // POPRAWKA: przechodzień stoi, gdy gracz tuż przed nim
    anchor: null, partner: -1, faceX: 0, faceZ: 0,
  };
  return p.ai;
}

function initAI() {
  if (AI.ready) return;
  AI.ready = true;
  // Przystanek: pozycja zaparkowanego autobusu-przystanku (placeBusStop).
  try {
    if (typeof TR !== 'undefined' && TR.busStopPos) AI.busStop = { x: TR.busStopPos.x, z: TR.busStopPos.z };
    else if (typeof cars !== 'undefined') { const bs = cars.find((c) => c.busStop); if (bs) AI.busStop = { x: bs.x, z: bs.z }; }
  } catch (e) { /* brak przystanku */ }
  // Kotwice aktywności — deterministycznie (seed), walidowane chodnikiem/drogą.
  const rnd = (typeof mulberry32 === 'function') ? mulberry32(20261211) : Math.random;
  const add = (tx, tz, act, fx, fz) => {
    if (typeof nearestSidewalk !== 'function') return;
    const spot = nearestSidewalk(tx, tz, 8);
    if (!spot) return;
    for (const a of AI.anchors) if (Math.hypot(a.x - spot.x, a.z - spot.z) < 3) return;
    AI.anchors.push({ x: spot.x, z: spot.z, kind: spot.kind, e: spot.e, s: spot.s, dir: spot.dir, side: spot.side, act, fx, fz });
  };
  // Ławki: środek placu nie ma chodników (pierścień r=14 m nie dawał żadnej
  // kotwicy), więc ławki stają NA istniejących chodnikach wokół Rynku:
  // środki krawędzi spacerowych w promieniu 45 m od placu, deterministycznie
  // (seed), co najmniej 6 m od siebie. Siedzenie twarzą do środka placu.
  if (typeof TR !== 'undefined' && TR.walk && typeof edgeSample === 'function') {
    const cand = [];
    for (const e of TR.walk) {
      if (!e || !e.use || e.cross) continue;
      const mid = edgeSample(e, e.len * 0.5, { x: 0, z: 0, h: 0 });
      if (Math.hypot(mid.x - AI_RYNEK.x, mid.z - AI_RYNEK.z) > 45) continue;
      if (typeof pedBlocked === 'function' && pedBlocked(mid.x, mid.z)) continue;
      if (typeof carriageNear === 'function' && carriageNear(mid.x, mid.z)) continue;
      cand.push({ e: e.id, s: e.len * 0.5, x: mid.x, z: mid.z });
    }
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = cand[i]; cand[i] = cand[j]; cand[j] = t; }
    let n = 0;
    for (const c of cand) {
      if (n >= 8) break;
      let ok = true;
      for (const a of AI.anchors) if (Math.hypot(a.x - c.x, a.z - c.z) < 6) { ok = false; break; }
      if (!ok) continue;
      AI.anchors.push({ x: c.x, z: c.z, kind: 'walk', e: c.e, s: c.s, dir: 1, side: 1, act: 'sit', fx: AI_RYNEK.x, fz: AI_RYNEK.z });
      n++;
    }
  }
  // POPRAWKA (zgłoszenie gracza: „żadnych ławek"): krawędzie spacerowe w promieniu
  // 45 m dawały tylko 2 kotwice 'sit' — dogęszczamy pierścieniem r=20-26 m wokół
  // placu, dociągniętym do najbliższego chodnika (jak kotwice 'window'), z 6 m
  // odstępu między ławkami. Cel: do 8 ławek. Siedzenie twarzą do środka placu.
  const sitCount = () => AI.anchors.filter((a) => a.act === 'sit').length;
  for (let k = 0; k < 12 && sitCount() < 8; k++) {
    const a = (k / 12) * Math.PI * 2 + rnd() * 0.25;
    const r = 20 + rnd() * 6;
    const before = AI.anchors.length;
    add(AI_RYNEK.x + Math.cos(a) * r, AI_RYNEK.z + Math.sin(a) * r, 'sit', AI_RYNEK.x, AI_RYNEK.z);
    if (AI.anchors.length > before) {
      const na = AI.anchors[AI.anchors.length - 1];
      let ok = true;
      for (let i = 0; i < AI.anchors.length - 1; i++) {
        const o = AI.anchors[i];
        if (o.act === 'sit' && Math.hypot(o.x - na.x, o.z - na.z) < 6) { ok = false; break; }
      }
      if (!ok) AI.anchors.pop();
    }
  }
  // Witryny: szerszy pierścień przy pierzejach (twarzą do środka placu).
  // POPRAWKA: promień 30 m (było 22 m) — pierścień ławek (20-26 m) zajmował
  // te same chodniki i wypychał kotwice witryn (została 1 z 10).
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + rnd() * 0.3;
    add(AI_RYNEK.x + Math.cos(a) * 30, AI_RYNEK.z + Math.sin(a) * 30, 'window', AI_RYNEK.x, AI_RYNEK.z);
  }
  // Zdjęcie pomnika: punkt przed pomnikiem, twarzą do niego.
  add(AI_PHOTO.x, AI_PHOTO.z, 'photo', AI_MONUMENT.x, AI_MONUMENT.z);
  buildBenches(); // POPRAWKA: ławki jako widoczna geometria 3D (wcześniej tylko punkty)
}

// POPRAWKA (zgłoszenie gracza: „żadnych ławek na placu") — kotwice 'sit' były
// tylko punktami na chodniku, więc siedzący przechodzień siedział w powietrzu.
// Teraz każda kotwica 'sit' dostaje fizyczną ławkę: ten sam model co meble
// miejskie (furnSpec('bench'): siedzisko + oparcie + nogi, drewno), jeden
// InstancedMesh (+ kontur toon), twarzą do środka placu. Ławki trafiają też
// do W.props (r 0,7), więc gracz nie przechodzi przez nie jak duch.
function buildBenches() {
  const sits = AI.anchors.filter((a) => a.act === 'sit');
  if (!sits.length) return;
  for (const a of sits) a.benchH = Math.atan2(AI_RYNEK.x - a.x, AI_RYNEK.z - a.z);
  AI.benches = sits;
  if (typeof scene === 'undefined' || typeof THREE === 'undefined') return;
  if (typeof mergeBoxes !== 'function' || typeof furnSpec !== 'function' || typeof mkMat !== 'function') return;
  try {
    const geo = mergeBoxes(furnSpec('bench'));
    const mesh = new THREE.InstancedMesh(geo, mkMat({ vertexColors: true }), sits.length);
    const up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3(1, 1, 1);
    sits.forEach((a, i) => {
      const gy = (typeof groundH === 'function') ? groundH(a.x, a.z) : 0;
      pv.set(a.x, gy, a.z); qq.setFromAxisAngle(up, a.benchH || 0); m4.compose(pv, qq, sv);
      mesh.setMatrixAt(i, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = false; mesh.frustumCulled = false;
    scene.add(mesh);
    if (typeof TOON !== 'undefined' && TOON && typeof hullMats === 'function') {
      const hull = new THREE.InstancedMesh(geo, hullMats().box, sits.length);
      hull.instanceMatrix = mesh.instanceMatrix; hull.frustumCulled = false; scene.add(hull);
    }
    AI.benchMesh = mesh; AI.benchCount = sits.length;
    if (typeof W !== 'undefined') {
      if (!W.props) W.props = [];
      for (const a of sits) W.props.push({ x: a.x, z: a.z, r: 0.7 });
    }
  } catch (e) { /* ławki to dodatek wizualny — błąd nie może zatrzymać gry */ }
}

// POPRAWKA (zgłoszenie gracza: „bardzo mało przechodniów") — spawn preferujący
// Rynek: gdy gracz jest w promieniu ~60 m od placu, co drugi spawn bierze
// krawędź spacerową w promieniu 45 m od Rynku zamiast losowej z całego miasta.
// Zwraca {x, z, e, s} albo null (wtedy spawnPedWalker losuje jak dawniej).
function aiRynekSpawn(f) {
  if (Math.hypot(f.x - AI_RYNEK.x, f.z - AI_RYNEK.z) >= 60) return null;
  AI.rynekFlip = !AI.rynekFlip;
  if (!AI.rynekFlip) return null;
  if (typeof TR === 'undefined' || !TR.walk || typeof edgeSample !== 'function') return null;
  const cands = [];
  for (const e of TR.walk) {
    if (!e || !e.use || e.cross || e.len < 8) continue;
    const mid = edgeSample(e, e.len * 0.5, { x: 0, z: 0, h: 0 });
    if (Math.hypot(mid.x - AI_RYNEK.x, mid.z - AI_RYNEK.z) < 45) cands.push(e);
  }
  if (!cands.length) return null;
  const e = cands[Math.floor(Math.random() * cands.length)];
  // POPRAWKA: punkt spawnu blisko środka krawędzi (który jest w promieniu 45 m
  // od Rynku), nie losowy wzdłuż całej krawędzi — długa krawędź wyrzucała
  // przechodnia nawet 80+ m od placu. Do 6 prób, każda weryfikowana odległością.
  for (let t = 0; t < 6; t++) {
    const s = Math.min(e.len - 1, Math.max(1, e.len * 0.5 + (Math.random() * 2 - 1) * 15));
    const smp = edgeSample(e, s, { x: 0, z: 0, h: 0 });
    if (Math.hypot(smp.x - AI_RYNEK.x, smp.z - AI_RYNEK.z) > 45) continue;
    if (typeof pedBlocked === 'function' && pedBlocked(smp.x, smp.z)) continue;
    if (typeof carriageNear === 'function' && carriageNear(smp.x, smp.z)) continue;
    if (typeof waterSpawnBlocked === 'function' && waterSpawnBlocked(smp.x, smp.z)) continue;
    return { x: smp.x, z: smp.z, e: e.id, s };
  }
  return null;
}

// Percepcja: jeden sensor na decyzję zapisuje fakty na blackboardzie p.ai.bb.
// Kolejność wg skillu game-ai: tania odległość -> kąt widzenia -> reakcja.
function aiPerceive(p) {
  const bb = p.ai.bb;
  bb.carD = 1e9; bb.carNear = false; bb.playerD = 1e9; bb.seePlayer = false;
  if (typeof cars === 'undefined') return bb;
  const fx = Math.sin(p.h), fz = Math.cos(p.h);
  for (const c of cars) {
    if (!c.g || !c.g.visible) continue;
    const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
    if (d > 15) continue;
    const sp = (typeof c.speed === 'number') ? c.speed : Math.hypot(c.vx || 0, c.vz || 0);
    if (sp < 1) continue;
    if (d < bb.carD) bb.carD = d;
    // Auto jedzie w stronę przechodnia?
    const closing = ((c.vx || 0) * (p.x - c.x) + (c.vz || 0) * (p.z - c.z)) > 0;
    if (d < 10 && closing) bb.carNear = true;
  }
  if (typeof player !== 'undefined' && player) {
    const dx = player.x - p.x, dz = player.z - p.z, d = Math.hypot(dx, dz);
    bb.playerD = d;
    if (d < 12 && d > 0.01) bb.seePlayer = (dx * fx + dz * fz) / d > 0.5;
  }
  return bb;
}

function aiFace(p, x, z) {
  const dx = x - p.x, dz = z - p.z;
  if (Math.hypot(dx, dz) > 0.1) p.h = Math.atan2(dx, dz);
}

// Pozy dla renderingu w updatePeds (updatePeds czyta aiPedPose()).
function aiPedPose(p) {
  if (!p.ai || p.state !== 'walk') return null;
  if (p.ai.act === 'sit' && p.ai.idle) return { sit: true };
  if (p.ai.act === 'photo' && p.ai.idle) return { photo: true };
  return null;
}

function aiEndActivity(p) {
  p.ai.act = 'walk'; p.ai.t = 0; p.ai.idle = false; p.ai.anchor = null; p.ai.partner = -1;
}

function aiStartWindow(p) {
  p.ai.act = 'window'; p.ai.t = 5 + Math.random() * 5; p.ai.idle = true;
  p.ai.faceX = AI_RYNEK.x; p.ai.faceZ = AI_RYNEK.z; AI.stats.activities++;
}
function aiStartChat(p, q) {
  const t = 6 + Math.random() * 6;
  for (const o of [p, q]) {
    o.ai.act = 'chat'; o.ai.t = t; o.ai.idle = true; o.ai.partner = (o === p ? q.i : p.i);
  }
  AI.stats.activities++;
}
function aiStartAnchor(p, anchor) {
  // Dojście do kotwicy istniejącym mechanizmem pedCrossTo (ruch w linii prostej,
  // po dotarciu pedAdopt ustawia kind/e/s kotwicy — bez teleportu).
  const d = Math.hypot(anchor.x - p.x, anchor.z - p.z);
  if (d > 14) return false; // pedCrossTo nie rusza powyżej 14 m; decyzja wróci później
  if (typeof pedCrossTo !== 'function') return false;
  p.ai.act = anchor.act; p.ai.t = anchor.act === 'sit' ? 12 + Math.random() * 18 : 4 + Math.random() * 3;
  p.ai.anchor = anchor; p.ai.idle = false;
  p.ai.faceX = anchor.fx; p.ai.faceZ = anchor.fz;
  pedCrossTo(p, anchor.x, anchor.z, { kind: anchor.kind, e: anchor.e, s: anchor.s, dir: anchor.dir, side: anchor.side, x: anchor.x, z: anchor.z });
  AI.stats.activities++;
  return true;
}

// Scoring użyteczności (skill ai-behavior-trees-utility-ai): każda opcja 0..1,
// bonus inercji 0,05 dla trwającej aktywności, wybór argmax.
function aiDecide(p) {
  AI.stats.decisions++;
  const h = aiHour();
  const dR = Math.hypot(p.x - AI_RYNEK.x, p.z - AI_RYNEK.z);
  const nearRynek = dR < 45;
  let best = 'walk', bestScore = 0.35;
  const consider = (act, score) => {
    if (p.ai.act === act) score += AI_INERTIA;
    if (score > bestScore) { bestScore = score; best = act; }
  };
  // Witryna: tylko przy Rynku, w dzień.
  if (nearRynek && h >= 9 && h < 19) consider('window', 0.45 + Math.random() * 0.2);
  // Rozmowa: potrzebny partner w pobliżu.
  if (nearRynek) {
    let partner = null;
    for (const q of TR.peds) {
      if (!q.on || q === p || q.state !== 'walk' || !q.ai || q.ai.act !== 'walk' || q.ai.idle) continue;
      if (Math.hypot(q.x - p.x, q.z - p.z) < 6) { partner = q; break; }
    }
    if (partner) consider('chat', 0.5 + Math.random() * 0.2);
    if (best === 'chat' && partner) { aiStartChat(p, partner); return; }
  }
  // Ławka: wieczorem chętniej; zdjęcie: przy punkcie foto.
  if (h >= 16 || h < 10) {
    const a = AI.anchors.find((x) => x.act === 'sit' && Math.hypot(x.x - p.x, x.z - p.z) < 14);
    if (a) consider('sit', 0.55 + Math.random() * 0.15);
    if (best === 'sit' && a) { aiStartAnchor(p, a); return; }
  }
  const ph = AI.anchors.find((x) => x.act === 'photo' && Math.hypot(x.x - p.x, x.z - p.z) < 14);
  if (ph) consider('photo', 0.6 + Math.random() * 0.15);
  if (best === 'photo' && ph) { aiStartAnchor(p, ph); return; }
  if (best === 'window') { aiStartWindow(p); return; }
  // 'walk' — bez zmian, spacer trwa dalej.
}

function aiPedTick(p, dt) {
  if (!p.ai) aiInitPed(p);
  const ai = p.ai;
  // AI działa tylko, gdy przechodzień normalnie spaceruje. Walka, upadek i ucieczka
  // należą do walki wręcz / potrąceń i kończą każdą aktywność AI.
  if (p.state !== 'walk' || (p.freeze || 0) > 0) {
    if (ai.act !== 'walk') aiEndActivity(p);
    ai.hold = false;
    return;
  }
  // Percepcja przy przechodzeniu przez jezdnię: czekaj na krawężniku, gdy auto blisko.
  if (p.kind === 'cross') {
    aiPerceive(p);
    ai.hold = ai.bb.carNear;
    return;
  }
  ai.hold = false;
  // POPRAWKA (zgłoszenie gracza: przechodnie przechodzą przez gracza jak duchy):
  // przechodzień spacerujący widzi gracza przed sobą (percepcja co klatkę) i
  // zatrzymuje się, gdy gracz jest tuż przed nim (< 2 m, w polu widzenia).
  // pedStep() respektuje playerHold (pauza), a updatePeds dodatkowo odsuwa
  // przechodnia na 0,9 m — miękka kolizja w obie strony, jak auta przy małej
  // prędkości. Nie dotyczy walki/upadku/ucieczki (aiPedTick tam nie dociera).
  aiPerceive(p);
  ai.playerHold = (ai.act === 'walk' && !ai.idle && p.ai.bb.playerD < 2 && p.ai.bb.seePlayer);
  // Zabezpieczenie przed utknięciem: brak postępu ~2 s -> nowa trasa;
  // po 2 nieudanych próbach przechodzień znika (spawner tworzy nowego).
  // (Czekanie na gracza to nie utknięcie — playerHold wyklucza z licznika.)
  if (ai.act === 'walk' && !ai.idle && !ai.playerHold) {
    ai.stuckT += dt;
    if (ai.stuckT >= 2) {
      const moved = Math.hypot(p.x - ai.lx, p.z - ai.lz);
      ai.stuckT = 0; ai.lx = p.x; ai.lz = p.z;
      if (moved < 0.2) {
        ai.fails++; AI.stats.stuck++;
        if (ai.fails >= 2) { AI.stats.rescues++; if (typeof pedHide === 'function') pedHide(p); return; }
        if (typeof pedRescue === 'function') { AI.stats.rescues++; pedRescue(p); }
      } else ai.fails = 0;
    }
  } else { ai.stuckT = 0; ai.lx = p.x; ai.lz = p.z; }
  // Trwająca aktywność: odliczanie, twarz w stronę celu, koniec -> powrót do spaceru.
  if (ai.act !== 'walk') {
    // Dotarcie do kotwicy: dopiero wtedy poza siedzącą / z telefonem.
    if (ai.anchor && !ai.idle) {
      const a = ai.anchor;
      if (p.kind === a.kind && p.e === a.e && Math.abs((p.s || 0) - a.s) < 1.5) ai.idle = true;
      else if (p.kind !== 'cross') { aiEndActivity(p); return; } // dojście przerwane
    }
    if (ai.act === 'chat') {
      const q = (ai.partner >= 0) ? TR.peds[ai.partner] : null;
      if (!q || !q.on || q.state !== 'walk' || q.ai.act !== 'chat') { aiEndActivity(p); return; }
      aiFace(p, q.x, q.z);
    } else if (ai.faceX || ai.faceZ) aiFace(p, ai.faceX, ai.faceZ);
    ai.t -= dt;
    if (ai.t <= 0) { aiEndActivity(p); return; }
    return;
  }
  // Spacer: decyzja co ~0,25 s (stagger z aiInitPed), z histerezą czasu w stanie.
  ai.decide -= dt;
  if (ai.decide > 0) return;
  ai.decide = AI_DECIDE_DT;
  aiPerceive(p);
  aiDecide(p);
}

// Ruch: ustępowanie pieszym + postój autobusu. Zwraca docelową prędkość (<= target).
function aiTrafficTick(c, a, e, dt, target) {
  if (typeof TR === 'undefined' || !TR.peds) return target;
  // Pieszy na przejściu / czekający przed autem (do 12 m, pas +/-3,5 m) -> stop.
  const fx = Math.sin(c.h), fz = Math.cos(c.h);
  for (const p of TR.peds) {
    if (!p.on || p.state === 'fall') continue;
    if (p.kind !== 'cross' && !(p.ai && p.ai.hold)) continue;
    const dx = p.x - c.x, dz = p.z - c.z;
    const fw = dx * fx + dz * fz;
    if (fw <= 0 || fw > 12) continue;
    const lat = Math.abs(dx * fz - dz * fx);
    if (lat < 3.5) { AI.stats.yields++; return 0; }
  }
  // Autobus: postój 2,5-4,5 s przy przystanku.
  if (c.bus && AI.busStop) {
    const d = Math.hypot(c.x - AI.busStop.x, c.z - AI.busStop.z);
    if (d > 60) { a.dwelled = false; a.dwell = null; }
    else if (d < 14 && !a.dwelled) {
      if (a.dwell == null) { a.dwell = 2.5 + Math.random() * 2; AI.stats.dwells++; }
      if (a.dwell > 0) { a.dwell -= dt; return 0; }
      a.dwelled = true;
    }
  }
  return target;
}

// Debug / testy headless: window.__aiB (gettery sięgają do zakresu modułu gry)
try {
  window.__aiB = {
    AI, aiPedCap, aiStr, aiDecide, aiPedTick, aiTrafficTick, aiHour, aiPerceive, aiRynekSpawn, aiInitPed,
    updatePeds, // wystawione do testów headless (miękka kolizja gracz–przechodzień)
    get benches() { return AI.benches || []; },
    get benchCount() { return AI.benchCount || 0 },
    get peds() { return (typeof TR !== 'undefined') ? TR.peds : []; },
    get agents() { return (typeof TR !== 'undefined') ? TR.agents : []; },
    get stats() { return (typeof TR !== 'undefined') ? TR.stats : null; },
    get player() { return (typeof player !== 'undefined') ? player : null; },
    get game() { return (typeof G !== 'undefined') ? G : null; },
    get renderer() { return (typeof renderer !== 'undefined') ? renderer : null; },
    version: 'B',
  };
} catch (e) { /* brak window */ }
