
// ======================= GAME =======================
const G = {
  mode: 'foot', started: false, paused: true, night: settings.time === 'night' || settings.time === 'dusk', phase: 0, sunT: 0.5, dayness: 1, duskness: 0, timeLabel: '', camZoom: 0, collisions: 0, fps: 0, street: '',
  yaw: 0, pitch: -0.22, keys: new Set(), pad: { on: false, jx: 0, jy: 0, rx: 0, ry: 0, lt: 0, rt: 0 }, touch: { jx: 0, jy: 0, gas: false, brake: false, hand: false, run: false, jump: false },
};
window.__tb = G;
// Paczka G: hak automatycznego playtestu (tools/playtest.mjs) — krokowa
// symulacja ruchu i przechodniów bez czekania na klatki renderowania.
try {
  window.__playtest = {
    teleport, updateTraffic, updatePeds, updateFoot,
    stepCar: (dt) => { if (activeCar) updateCar(activeCar, dt, true); },
    get player() { return player; }, get activeCar() { return activeCar; },
  };
} catch (e) { /* brak window */ }
let renderer, scene, camera, sky, hemi, sun, headlight, player, cars = [], activeCar = null;
const clock = new THREE.Clock();
const FOG_DAY = new THREE.Color(TOON ? '#cfe6f7' : '#bcd3e6'), FOG_NIGHT = new THREE.Color('#0b1424');

function sessionBusy() { return G.mode === 'boat'; }
function toast(msg, ms = 1400) { if (sessionBusy() && /Nowość/.test(msg || '')) return; const t = $('toast'); t.textContent = msg; t.style.opacity = 1; clearTimeout(toast._t); toast._t = setTimeout(() => { t.style.opacity = 0; }, ms); }
function hideNewsToast() { const t = $('toast'); if (t && /Nowość/.test(t.textContent || '')) { t.style.opacity = 0; clearTimeout(toast._t); } }
function hint(msg) { const h = $('hint'); if (msg) { h.textContent = msg; h.style.display = 'block'; } else h.style.display = 'none'; }

function applyQuality() {
  const q = QUALITY[settings.quality];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pr));
  renderer.shadowMap.enabled = q.shadows; sun.castShadow = q.shadows;
  scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { m.needsUpdate = true; }); } });
  camera.far = Math.max(q.dist + 600, 70000); camera.updateProjectionMatrix();
  applyFog(); if (renderer && camera) initPost();
  if (W.treeGroup && W.treeDensity !== q.trees) { W.treeDensity = q.trees; buildTrees(q.trees); }
  onResize();
}
// ======================= PORA DNIA (paczka A) =======================
// auto: prawdziwa data/godzina w Tarnobrzegu (Europe/Warsaw, ten sam zegar co rutyna NPC)
// + przybliżony wschód/zachód słońca dla 50.57N 21.68E, liczony lokalnie, bez sieci.
// Faza jest ciągła: dayness 1 = dzień, 0 = noc; duskness = siła zmierzchu/świtu.
const TBG_LAT = 50.57, TBG_LON = 21.68;
const _smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function solarTimes(y, mo, d, offset) {
  const start = Date.UTC(y, 0, 0), doy = Math.floor((Date.UTC(y, mo - 1, d) - start) / 86400000);
  const rad = Math.PI / 180;
  const decl = -23.44 * Math.cos(rad * (360 / 365) * (doy + 10));
  const cosH = clamp(-Math.tan(TBG_LAT * rad) * Math.tan(decl * rad), -1, 1);
  const halfDay = Math.acos(cosH) / rad * 4; // minuty od południa słonecznego
  const B = rad * (360 / 365) * (doy - 81);
  const eqTime = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const noon = 720 - 4 * (TBG_LON - 15 * offset) - eqTime;
  return { sunrise: noon - halfDay, sunset: noon + halfDay, noon };
}
function dayPhaseAt(y, mo, d, mins, offset) {
  const st = solarTimes(y, mo, d, offset);
  const dayness = _smooth(st.sunrise - 40, st.sunrise + 50, mins) * (1 - _smooth(st.sunset - 50, st.sunset + 40, mins));
  const g = (c) => Math.exp(-(((mins - c) / 55) ** 2));
  const duskness = clamp(Math.max(g(st.sunrise), g(st.sunset)), 0, 1);
  const sunT = clamp((mins - st.sunrise) / Math.max(1, st.sunset - st.sunrise), 0, 1);
  const code = dayness > 0.75 ? 'day' : dayness > 0.18 ? (mins < st.noon ? 'dawn' : 'dusk') : 'night';
  return { dayness, duskness, sunT, code, label: phaseLabel(code), sunrise: st.sunrise, sunset: st.sunset };
}
G.solarAt = (y, mo, d, h, m, offset) => dayPhaseAt(y, mo, d, h * 60 + m, offset === undefined ? (mo >= 4 && mo <= 10 ? 2 : 1) : offset);
function phaseLabel(code) { return code === 'day' ? txt('dzień', 'day') : code === 'dawn' ? txt('świt', 'dawn') : code === 'dusk' ? txt('zmierzch', 'dusk') : txt('noc', 'night'); }
function currentPhase() {
  const c = warsawClock();
  const mins = c.h * 60 + c.m + c.s / 60;
  let p;
  if (settings.time === 'day') p = { dayness: 1, duskness: 0, sunT: 0.5, code: 'day' };
  else if (settings.time === 'dusk') p = { dayness: 0.35, duskness: 1, sunT: 0.97, code: 'dusk' };
  else if (settings.time === 'night') p = { dayness: 0, duskness: 0, sunT: 0, code: 'night' };
  if (p && !p.label) p.label = phaseLabel(p.code);
  else p = dayPhaseAt(c.y, c.mo, c.d, mins, c.offset);
  p.clock = c; p.mins = mins;
  return p;
}
const _cA = new THREE.Color(), _cB = new THREE.Color(), _cD = new THREE.Color();
function palColor(target, day, dusk, night, dayness, duskness) {
  _cA.set(night); _cB.set(day); _cA.lerp(_cB, dayness);
  _cD.set(dusk); _cA.lerp(_cD, duskness * 0.75);
  target.copy(_cA); return target;
}
const FOG_DUSK = new THREE.Color('#24344d');
function applyFog() {
  const q = QUALITY[settings.quality];
  const fog = palColor(new THREE.Color(), TOON ? '#cfe6f7' : '#bcd3e6', '#24344d', '#0b1424', G.dayness, G.duskness);
  // paczka D: mgła/deszcz/śnieg zagęszczają mgłę i wyszarzają horyzont
  const wxFogK = typeof WX !== 'undefined' ? WX.fogK : 1;
  if (typeof WX !== 'undefined' && WX.fogGray > 0) fog.lerp(new THREE.Color(G.dayness > 0.4 ? '#aebac4' : '#232c38'), WX.fogGray);
  const nearF = lerp(0.30, TOON ? 0.36 : 0.45, G.dayness);
  scene.fog = new THREE.Fog(fog, q.dist * nearF * wxFogK, Math.max(q.dist * wxFogK, 900));
}
function updateClockLabel(p) {
  const c = p.clock;
  const hh = String(c.h).padStart(2, '0'), mm = String(c.m).padStart(2, '0');
  // etykieta pogody liczona na bieżąco, żeby przełączenie PL/EN od razu ją tłumaczyło
  const wxLbl = (typeof WX !== 'undefined' && WX.label && typeof wxKindName === 'function')
    ? (WX.status === 'error' && WX.source === 'none' ? WX.label
      : (WX.temp === null ? '' : Math.round(WX.temp) + '°C · ') + wxKindName(WX.kind)) : '';
  G.timeLabel = 'Tarnobrzeg ' + hh + ':' + mm + ' · ' + p.label + (wxLbl ? ' · ' + wxLbl : '');
  const el = $('clock'); if (el && el.textContent !== G.timeLabel) el.textContent = G.timeLabel;
}
function applyTime() {
  if (!sky || !hemi || !sun) return;
  const p = currentPhase();
  G.dayness = p.dayness; G.duskness = p.duskness; G.sunT = p.sunT;
  G.phase = 1 - p.dayness; G.night = p.dayness < 0.45;
  G.sunrise = p.sunrise; G.sunset = p.sunset;
  const dn = p.dayness, du = p.duskness, dark = 1 - dn;
  palColor(sky.material.uniforms.top.value, TOON ? '#6fb7ff' : '#3f7fc4', '#16294d', '#050b18', dn, du);
  palColor(sky.material.uniforms.bottom.value, TOON ? '#d8f0ff' : '#cfe0ee', '#e08a52', '#14223a', dn, du); // paczka K golden hour
  // ciepła poświata horyzontu o zmierzchu dokłada się do koloru słońca w shaderze nieba
  palColor(sky.material.uniforms.sunCol.value, '#fff1c8', '#ff9e57', '#9fb3d9', dn, du);
  sky.material.uniforms.night.value = dark;
  const sunDir = new THREE.Vector3(Math.cos(Math.PI * p.sunT) * 0.8, Math.sin(Math.PI * p.sunT) * 0.75 + 0.12, 0.45).normalize();
  const moonDir = new THREE.Vector3(-0.4, 0.55, 0.5).normalize();
  const sd = moonDir.lerp(sunDir, _smooth(0, 0.5, dn)).normalize();
  sky.material.uniforms.sunDir.value.copy(sd); G.sunDir = sd;
  hemi.intensity = lerp(0.32, TOON ? 0.55 : 1.6, dn) + du * 0.14; // barwione cienie, bez czystej czerni
  palColor(hemi.color, TOON ? '#d5e4f4' : '#dfefff', '#7d92b8', '#5a6f99', dn, du);
  palColor(hemi.groundColor, TOON ? '#6d8a48' : '#6f7a5a', '#6b5138', '#242b38', dn, du);
  sun.intensity = lerp(0.32, TOON ? 1.65 : 2.4, dn) * (1 + du * 0.3); // niskie ciepłe słońce o zmierzchu i świcie
  palColor(sun.color, '#fff3dd', '#ff9a4d', '#9fb6ff', dn, du);
  if (W.mats.wall) { W.mats.wall.emissiveIntensity = dark * 1.1; if (W.mats.wall.emissive) W.mats.wall.emissive.set('#ffd28a'); }
  if (W.shopGlow) { W.shopGlow.visible = dark > 0.08; if (W.shopGlow.material) W.shopGlow.material.opacity = 0.4 * _smooth(0.08, 0.7, dark); }
  if (W.mats.water) palColor(W.mats.water.color, TOON ? '#47a6e0' : '#3f7398', '#2c4a6e', '#1b3550', dn, du);
  if (W.mats.ground) palColor(W.mats.ground.color, TOON ? '#a3d65c' : '#93ad6e', '#5d7048', TOON ? '#5f7f3c' : '#5d7048', dn, du);
  G.headlightI = 140 * _smooth(0.25, 0.75, dark); // 140 = paczka C; loop przygasza w widoku do przodu
  const hl = lerp(0.12, 2.3, _smooth(0.2, 0.8, dark)), tl = lerp(0.22, 1.25, _smooth(0.2, 0.8, dark));
  const beamsOn = dn < 0.65; // reflektory od zmierzchu/świtu, nie tylko w pełnej nocy
  if (typeof headlightAssets === 'function') { const bk = _smooth(0.35, 0.85, dark), A = headlightAssets(); A.patchMat.opacity = 0.5 * bk; A.patchFarMat.opacity = 0.26 * bk; A.patchMatFp.opacity = 0.12 * bk; A.patchFarMatFp.opacity = 0.06 * bk; A.spriteMat.opacity = 0.35 * bk; }
  for (const c of cars.concat(TR.pool, POL.cars)) { if (c.beam) c.beam.visible = beamsOn; if (!c.headMat) continue; c._hl = c._tl = undefined; c.headMat.emissiveIntensity = hl; c.tailMat.emissiveIntensity = tl; }
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1;
  G.postExp = lerp(1.14, 1, dn);
  if (typeof POST !== 'undefined') {
    if (POST.exp) POST.exp.value = G.postExp;
    if (POST.uSat) POST.uSat.value = lerp(1.18, 1.12, dn) + du * 0.08;
    if (POST.uWarm) POST.uWarm.value = du * 0.95 + dark * 0.15;
    if (POST.uVig) POST.uVig.value = lerp(0.24, 0.18, dn) + du * 0.05;
    if (POST.uSplit) POST.uSplit.value = 0.35 + du * 0.45;
  }
  const btn = $('btnNight');
  if (btn) {
    btn.textContent = settings.time === 'auto' ? '🕐' : settings.time === 'day' ? '☀️' : settings.time === 'dusk' ? '🌇' : '🌙';
    btn.title = txt('Pora dnia: ', 'Time of day: ') + (settings.time === 'auto' ? txt('automatycznie (', 'automatic (') + p.label + ')' : p.label) + ' (N)';
  }
  if (sun.shadow && sun.castShadow) { const ext = 130 + du * 110; const sc2 = sun.shadow.camera; if (Math.abs(sc2.right - ext) > 4) { sc2.left = -ext; sc2.right = ext; sc2.top = ext; sc2.bottom = -ext; sc2.updateProjectionMatrix(); } }
  updateClockLabel(p);
  applyFog();
  if (typeof updateCarLook === 'function') updateCarLook();
}

async function init() {
  const canvas = $('c');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: QUALITY[settings.quality].aa, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.3, 70000);
  setLoad(0.05, txt('Wczytywanie danych OpenStreetMap…', 'Loading OpenStreetMap data…'));
  const data = await loadData();
  setLoad(0.15, txt('Teren i zieleń…', 'Ground and greenery…')); await nextFrame();
  await buildWorld(data, scene, renderer);
  if (typeof initRelief === 'function') { setLoad(0.16, txt('Rzeźba terenu (NMT)…', 'Terrain relief (DEM)…')); await initRelief(); }
  W.treeDensity = QUALITY[settings.quality].trees;
  sky = makeSky(scene);
  if (typeof initCarLook === 'function') initCarLook();
  hemi = new THREE.HemisphereLight(0xdfefff, 0x6f7a5a, 1.6); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff3dd, 2.4); scene.add(sun); scene.add(sun.target);
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -130; sc.right = 130; sc.top = 130; sc.bottom = -130; sc.near = 10; sc.far = 600; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  headlight = new THREE.SpotLight(0xfff2d0, 0, 90, 0.68, 0.9, 1.2); scene.add(headlight); scene.add(headlight.target); // wariant 3: szerszy, miękki brzeg

  player = { x: 0, z: 0, y: 0, vy: 0, h: 0, mesh: makeWalker({ comic: true, hairStyle: 'cap', shirt: 0xf6d34a, jacket: 0xe8503a, pants: 0x243056, bag: 0xf7f1e4 }), speed: 0, onGround: true };
  scene.add(player.mesh);
  spawnAtRynek();
  spawnCars(); spawnEgg(); if (typeof initRally === 'function') initRally(); initTraffic(); initPolice(); initMissions(); initGarages(); initDriveFx(); if (typeof initBoat === 'function') initBoat(); if (typeof initMelee === 'function') initMelee(); if (typeof initParked === 'function') initParked(); // DIVE-REMOVED RAMPS-REMOVED WAKE-REMOVED MELEE-FIGHT
  applyTime(); applyQuality(); if (typeof initWeather === 'function') initWeather();
  initMinimap(); initBigMap(); initInput(); initRadio(); if (typeof initAmbience === 'function') initAmbience(); initMenu(); initNav(); if (typeof initRange === 'function') initRange();
  window.addEventListener('resize', onResize); onResize();
  setLoad(1, txt('Gotowe!', 'Ready!'));
  $('loading').classList.add('hidden'); $('menu').classList.remove('hidden');
  G.ready = true;
  renderer.setAnimationLoop(loop);
}

function spawnAtRynek() {
  const r = W.travel[0];
  // Start o kawałek na południe od środka placu: w grudniu stoi tam choinka
  // (dokładnie w punkcie Rynku), więc postać startowała w jej gałęziach.
  // Stąd widać cały Rynek z choinką przed sobą, poza dekoracjami.
  const [x, z] = findFree(r[1], r[2] - 18, 0.8);
  player.x = x; player.z = z; player.h = 0; G.yaw = player.h;
}
// Auto parkowane przy krawężniku musi mieć wolne miejsce: drzewa i meble ulicy
// stoją właśnie na chodniku, więc sprawdzamy ich siatki zanim wstawimy bryłę.
function parkedSpotBlocked(x, z) {
  const R = 2.2;
  if (W.props) for (const p of W.props) if (Math.hypot(p.x - x, p.z - z) < R + p.r) return true;
  let hit = false;
  if (W.treeGrid) W.treeGrid.query(x, z, R + 0.6, (i) => {
    const s = W.treeGrid.s;
    if ((s[i * 4] - x) ** 2 + (s[i * 4 + 1] - z) ** 2 < (R + 0.45) ** 2) hit = true;
  });
  return hit;
}
function spawnCars() {
  const rnd = mulberry32(42);
  const spots = [];
  const r0 = W.travel[0];
  // first car right next to the spawn
  const pre = [[r0[1], r0[2]], [r0[1] + 120, r0[2] + 40], [r0[1] - 150, r0[2] - 80]];
  for (const t of W.travel) pre.push([t[1], t[2]]);
  for (const [x, z] of pre) {
    const rp = nearestRoadPoint(x, z, true, 480); if (!rp) continue;
    // PARK-EDGE: auto stało 1,2 m od krawężnika, czyli w pasie ruchu — jadące auta
    // (offset do 2,6 m + pół szerokości) przechodziły przez zaparkowane. Na ulicach
    // z chodnikiem parkujemy na krawężniku, poza pasem; na drogach bez chodnika
    // (service) zostaje stary offset, bo ruch tam nie jeździ.
    const walkable = ['residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'trunk', 'living_street'].includes(rp.road.type);
    const off = walkable ? rp.road.width / 2 + 0.5 : rp.road.width / 2 - 1.2;
    const nx = Math.cos(rp.h), nz = -Math.sin(rp.h);
    let cx = rp.x + nx * off, cz = rp.z + nz * off;
    // Na chodniku musimy ominąć drzewa i meble uliczne — auto nie może w nie wjechać.
    if (walkable && parkedSpotBlocked(cx, cz)) continue;
    if (insideBuilding(cx, cz, 2.2) || spots.some((s) => Math.hypot(s[0] - cx, s[1] - cz) < 8)) {
      if (walkable) continue; // nie wracamy do środka jezdni — tam stoi ruch
      cx = rp.x; cz = rp.z;
      if (insideBuilding(cx, cz, 2.2) || spots.some((s) => Math.hypot(s[0] - cx, s[1] - cz) < 8)) continue;
    }
    spots.push([cx, cz, rp.h]);
  }
  const roster = kitRoster(); const pal = TOON ? TOON_CAR_COLORS : CAR_COLORS;
  spots.slice(0, 14).forEach((s, i) => {
    const model = i < roster.parked ? roster.models[i % roster.models.length] : '';
    cars.push(new Car(scene, pal[i % pal.length], s[0], s[1], s[2] + (rnd() < 0.5 ? 0 : Math.PI), model ? { model } : {}));
  });
}

// ---------------- teleport / enter-exit
function teleport(x, z) {
  if (G.mode === 'car' && activeCar) {
    const rp = nearestRoadPoint(x, z, true, 600);
    if (rp) { x = rp.x; z = rp.z; activeCar.h = rp.h; }
    const [fx, fz] = findFree(x, z, 2.2); activeCar.x = fx; activeCar.z = fz; activeCar.vx = activeCar.vz = 0; activeCar.y = groundH(fx, fz); activeCar.vy = 0; activeCar.sync(); G.yaw = activeCar.h;
  } else {
    if (insideBuilding(x, z, 0)) { const rp = nearestRoadPoint(x, z, false, 240); if (rp) { x = rp.x; z = rp.z; } }
    const [fx, fz] = findFree(x, z, 0.8); player.x = fx; player.z = fz; player.y = groundH(fx, fz); player.vy = 0; player.onGround = true;
  }
  updateVisibility(true);
}
function enterExit() {
  if (G.mode === 'foot') {
    let best = null, bd = 3.8;
    for (const c of cars) { if (!c.g.visible) continue; const d = Math.hypot(c.x - player.x, c.z - player.z); if (d < bd) { bd = d; best = c; } }
    if (!best) { toast(txt('Podejdź bliżej do samochodu', 'Get closer to the car')); return false; }
    if (best.wrecked) { toast(txt('Ten wrak już nie pojedzie', 'That wreck is not going anywhere')); return false; }
    if (best.ai) carjack(best); else if (best.police) { if (best.pai) policeLeave(best); crime('carjack'); toast(txt('Kradniesz radiowóz!', 'You steal a police cruiser!'), 1600); }
    if (typeof meleeStow === 'function') meleeStow();
    if (best.rider) best.rider.visible = true;
    activeCar = best; G.mode = 'car'; player.mesh.visible = false; G.yaw = best.h;
    $('speedo').classList.remove('hidden'); $('touch').classList.add('incar'); if (typeof setTouchEnter === 'function') setTouchEnter(txt('Wysiądź', 'Get out')); else $('tEnter').textContent = txt('Wysiądź', 'Get out');
    return true;
  }
  const c = activeCar; if (c.speed > 4) { toast(txt('Zwolnij, aby wysiąść', 'Slow down to get out')); return false; }
  const fx = Math.sin(c.h), fz = Math.cos(c.h); const rx = Math.cos(c.h), rz = -Math.sin(c.h);
  let px = c.x - rx * 2.0, pz = c.z - rz * 2.0;
  if (insideBuilding(px, pz, 0.5)) { px = c.x + rx * 2.0; pz = c.z + rz * 2.0; }
  if (insideBuilding(px, pz, 0.5)) { [px, pz] = findFree(c.x - fx * 3.5, c.z - fz * 3.5, 0.6); }
  player.x = px; player.z = pz; player.y = groundH(px, pz); player.h = c.h; player.mesh.visible = true;
  c.vx = c.vz = 0; activeCar = null; G.mode = 'foot'; if (c.rider) c.rider.visible = false;
  $('speedo').classList.add('hidden'); $('touch').classList.remove('incar'); if (typeof setTouchEnter === 'function') setTouchEnter(txt('Wsiądź', 'Get in')); else $('tEnter').textContent = txt('Wsiądź', 'Get in');
  return true;
}

// ---------------- update
const col = { x: 0, z: 0, hit: false, nx: 0, nz: 0 };
function inputAxes() {
  const k = G.keys;
  let f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
  let s = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
  if (G.pad.jx || G.pad.jy) { f = -G.pad.jy; s = G.pad.jx; }
  if (G.touch.jx || G.touch.jy) { f = -G.touch.jy; s = G.touch.jx; }
  return { f, s };
}
function updateFoot(dt) {
  if (typeof MELEE !== 'undefined' && MELEE.freeze > 0) { player.speed = 0; player.mesh.position.set(player.x, player.y, player.z); player.mesh.rotation.y = player.h; return; }
  const { f, s } = inputAxes();
  const run = G.keys.has('ShiftLeft') || G.keys.has('ShiftRight') || G.touch.run;
  const spd = run ? 8.5 : 4.2;
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw); const rx = -Math.cos(G.yaw), rz = Math.sin(G.yaw);
  let mx = fx * f + rx * s, mz = fz * f + rz * s; const ml = Math.hypot(mx, mz);
  let speed = 0;
  // paczka D: pieszo lekko ślisko — prędkość dogania kierunek wolniej na mokrym/śniegu
  const wxGrip = typeof WX !== 'undefined' ? WX.phys.grip : 1;
  let dvx = 0, dvz = 0;
  if (ml > 0.05) {
    const k = Math.min(1, ml); mx /= ml; mz /= ml; speed = spd * k;
    if (typeof waterAt === 'function' && waterAt(player.x, player.z) === 'shallow') speed *= 0.5;
    dvx = mx * speed; dvz = mz * speed;
  }
  const footRate = wxGrip > 0.9 ? 40 : wxGrip > 0.55 ? 11 : 4.5;
  G.footVx = lerp(G.footVx || 0, dvx, Math.min(1, dt * footRate));
  G.footVz = lerp(G.footVz || 0, dvz, Math.min(1, dt * footRate));
  const footSpd = Math.hypot(G.footVx, G.footVz);
  if (footSpd > 0.08) {
    speed = Math.max(speed, footSpd);
    const nx = player.x + G.footVx * dt, nz = player.z + G.footVz * dt;
    const hop = typeof bvhMove === 'function' ? bvhMove(player.x, player.z, nx, nz, 0.35, 0.9) : null;
    collideCircle(hop ? hop.x : nx, hop ? hop.z : nz, 0.35, col, true, !(hop && hop.used));
    if (hop && hop.hit) { col.hit = true; col.nx = hop.nx; col.nz = hop.nz; }
    let px = col.x, pz = col.z;
    if (insideBuilding(px, pz, 0) && !insideBuilding(player.x, player.z, 0)) { px = player.x; pz = player.z; }
    if (typeof waterAt === 'function' && waterAt(px, pz) === 'deep') {
      px = player.x; pz = player.z;
      const now = performance.now();
      if (now - (G.wetFoot || 0) > 1600) { G.wetFoot = now; toast(txt('Za głęboko! Tu się nie przejdzie.', 'Too deep! You cannot walk here.')); }
    }
    for (const c of cars) for (const [cx, cz] of c.circles()) { const dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz); if (d < 1.3 && d > 1e-4) { px = cx + dx / d * 1.3; pz = cz + dz / d * 1.3; } }
    player.x = px; player.z = pz;
    const th = Math.atan2(G.footVx, G.footVz); let dh = th - player.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); player.h += dh * Math.min(1, dt * 12);
  }
  if ((G.keys.has('Space') || G.touch.jump || G.jumpReq) && player.onGround) { player.vy = 6.2; player.onGround = false; }
  G.touch.jump = false; G.jumpReq = false;
  const gh = groundH(player.x, player.z);
  if (player.onGround) { if (player.y > gh + 0.45) { player.onGround = false; player.vy = 0; } else player.y = gh; }
  if (!player.onGround) { player.vy -= 18 * dt; player.y += player.vy * dt; if (player.y <= gh) { player.y = gh; player.vy = 0; player.onGround = true; } }
  player.speed = speed;
  player.mesh.position.set(player.x, player.y, player.z); player.mesh.rotation.y = player.h;
  animateWalker(player.mesh, speed, dt, !player.onGround);
}
function updateCar(c, dt, drive) {
  let thr = 0, brk = 0, steerIn = 0, hand = false; const isPlayer = drive === true;
  if (drive && typeof drive === 'object') { thr = drive.thr; steerIn = drive.steer; hand = !!drive.hand; drive = false; }
  else if (drive) {
    const { f, s } = inputAxes(); thr = f; steerIn = -s;
    if (G.pad.on && (G.pad.jx || G.pad.jy || G.pad.rt || G.pad.lt)) { // pad: analogowy skręt, R2 gaz, L2 hamulec / wsteczny
      steerIn = -steerCurve(G.pad.jx) / (1 + Math.max(0, Math.abs(c.speed || 0) - 8) * 0.012);
      thr = G.pad.rt > 0 ? G.pad.rt : G.pad.lt > 0 ? -G.pad.lt : (G.pad.jy < -0.12 ? Math.min(1, (-G.pad.jy - 0.12) * 1.5) : G.pad.jy > 0.55 ? -1 : 0);
    }
    if (G.touch.jon) { // analogowy joystick: krzywa + czułość, mniej skrętu przy dużej prędkości
      steerIn = -steerCurve(G.touch.jx) / (1 + Math.max(0, Math.abs(c.speed || 0) - 8) * 0.012);
      thr = G.touch.jy < -0.12 ? Math.min(1, (-G.touch.jy - 0.12) * 1.5) : G.touch.jy > 0.55 ? -1 : 0;
    }
    if (G.touch.gas) thr = 1; if (G.touch.brake) thr = -1;
    hand = G.keys.has('Space') || G.touch.hand;
  }
  const fx = Math.sin(c.h), fz = Math.cos(c.h); const rx = Math.cos(c.h), rz = -Math.sin(c.h);
  let vF = c.vx * fx + c.vz * fz, vR = c.vx * rx + c.vz * rz;
  const OR = c.offroad, st = c.st || (typeof cc0DriveStats === 'function' ? cc0DriveStats(c) : null); let MAXV = st ? st.maxv : (OR ? 41 : 48); let ACC = st ? st.acc : (OR ? 14 : 13); let BRK = st ? st.brk : 28;
  const GRIP = st ? st.grip : 9, STEER = st ? st.steer : 0.55;
  // paczka D: przyczepność wg pogody (suchy 1 / mokry ~0,65 / śnieg-lód ~0,35)
  const wxp = typeof WX !== 'undefined' ? WX.phys : { grip: 1, brake: 1, acc: 1, steer: 1, lag: 0 };
  BRK *= wxp.brake;
  if (c.bus) { MAXV = Math.min(MAXV, 30); ACC = Math.min(ACC, 7); }
  if (c.pmul && c !== activeCar) { MAXV *= c.pmul; ACC *= c.pmul; } // police slowed down at low wanted levels
  if (c.hp < 25 && !c.wrecked && !c.police) MAXV *= 0.85; // badly damaged engine
  c.nitroOn = false;
  if (isPlayer && st && st.nitro && typeof nitroTick === 'function') { const want = G.keys.has('ShiftLeft') || G.keys.has('ShiftRight') || G.keys.has('KeyX') || G.touch.nitro; if (nitroTick(c, want && thr > 0 && !c.air, dt)) { c.nitroOn = true; MAXV *= st.nboost; ACC *= st.nboost * 1.5; } }
  // surface (only in the off-road zone): dirt trails and grass slow normal cars much more than the 4x4
  let surfGrip = 1; c.surf = 'road';
  if (W.off && inOffRect(c.x, c.z)) {
    const onWay = nearRoad(c.x, c.z, 0.8); const f = onWay ? (OR ? 0.72 : 0.5) : (OR ? 0.55 : 0.28);
    c.surf = onWay ? 'dirt' : 'grass'; MAXV *= f; surfGrip = onWay ? (OR ? 0.85 : 0.6) : (OR ? 0.7 : 0.35);
    if (vF > MAXV) vF -= (vF - MAXV) * Math.min(1, dt * 1.6);
  }
  if (c.wrecked) { thr = 0; hand = true; } if (c.scooter) MAXV = 22;
  if (typeof waterAt === 'function' && waterAt(c.x, c.z) !== 'deep') c.dry = { x: c.x, z: c.z };
  // SHALLOWS: bród przez rów albo brzeg jeziora, wolno i z pluskiem.
  if (typeof waterAt === 'function' && waterAt(c.x, c.z) === 'shallow') {
    MAXV = Math.min(MAXV, 6.2); ACC = Math.min(ACC, 4);
    if (vF > MAXV) vF -= (vF - MAXV) * Math.min(1, dt * 3.2);
    if (c === activeCar && Math.abs(vF) > 1.5 && performance.now() - (c.splashT || 0) > 180) { c.splashT = performance.now(); splashAt(c.x, c.y || 0, c.z, 4); }
  }
  if (c.air) { thr *= 0.15; hand = false; }
  brk = thr < 0 && vF > 0.5 ? 1 : 0;
  if (thr > 0) {
    if (vF < -0.5) vF += BRK * dt;
    else {
      // na śniegu koła buksują: mocny gaz z miejsca daje mniej ciągu i lekki uślizg boczny
      const spin = wxp.acc < 0.75 && thr > 0.7 && Math.abs(vF) < 9 ? 0.55 : 1;
      vF += ACC * wxp.acc * spin * thr * dt * (1 - Math.max(0, vF) / MAXV);
      if (spin < 1 && Math.abs(steerIn) > 0.15) vR += steerIn * dt * 2.2 * (1 - wxp.grip);
    }
  }
  else if (thr < 0) { if (vF > 0.5) vF -= BRK * dt; else vF = Math.max(-12, vF - 7 * wxp.acc * dt); }
  else { vF -= Math.sign(vF) * Math.min(Math.abs(vF), (2.2 + Math.abs(vF) * 0.04) * (0.45 + 0.55 * wxp.brake) * dt); }
  if (hand) { vF -= Math.sign(vF) * Math.min(Math.abs(vF), (thr > 0 ? 5 : 9) * (0.5 + 0.5 * wxp.brake) * dt); }
  const maxSteer = (c.bus ? STEER * 0.62 : STEER) / (1 + Math.abs(vF) * 0.035);
  c.steer = lerp(c.steer, steerIn * maxSteer, Math.min(1, dt * (drive && G.touch.jon ? 7 : 6) * (0.45 + 0.55 * wxp.steer)));
  c.gripK = hand ? 0 : Math.min(1, (c.gripK === undefined ? 1 : c.gripK) + dt * (thr > 0 ? 1.5 : 3) * (0.35 + 0.65 * wxp.grip)); // grip comes back gradually after the handbrake → longer, controllable drifts; na śniegu wraca wolniej
  const gFull = GRIP * surfGrip * wxp.grip, gLo = Math.min(1.8, gFull);
  const grip = c.air ? 0.2 : (hand ? 1.3 * (0.4 + 0.6 * wxp.grip) : gLo + (gFull - gLo) * c.gripK * c.gripK);
  vR -= vR * Math.min(1, grip * dt);
  const yawRate = vF / 2.6 * Math.tan(c.steer) * (hand ? 1.35 : 1) * (c.air ? 0.15 : 1) * (0.62 + 0.38 * wxp.steer);
  c.h += yawRate * dt; c.yawRate = yawRate;
  // inertia: with the handbrake (and while grip recovers) the velocity lags behind the body → real slip angle / drift
  // paczka D: na mokrym/śniegu prędkość „pływa” za nadwoziem także bez ręcznego
  const lag = c.air ? 1 : clamp((hand ? 0.85 : (1 - c.gripK) * 0.75) + wxp.lag, 0, 0.92), vh = c.h - yawRate * dt * lag;
  const nfx = Math.sin(vh), nfz = Math.cos(vh), nrx = Math.cos(vh), nrz = -Math.sin(vh);
  c.vx = nfx * vF + nrx * vR; c.vz = nfz * vF + nrz * vR;
  // move with substeps and collide with buildings
  const dist = Math.hypot(c.vx, c.vz) * dt; const steps = Math.max(1, Math.ceil(dist / 0.3));
  let impact = 0;
  for (let i = 0; i < steps; i++) {
    const ox = c.x, oz = c.z;
    c.x += c.vx * dt / steps; c.z += c.vz * dt / steps;
    const hop = typeof bvhMove === 'function' ? bvhMove(ox, oz, c.x, c.z, c.rad, 0.7) : null;
    if (hop && hop.used) {
      c.x = hop.x; c.z = hop.z;
      if (hop.hit) {
        const vn = c.vx * hop.nx + c.vz * hop.nz;
        if (vn < 0) { impact = Math.max(impact, -vn); c.vx -= vn * hop.nx * 1.35; c.vz -= vn * hop.nz * 1.35; c.vx *= 0.8; c.vz *= 0.8; }
      }
    }
    for (const off of c.offs) {
      const cx = c.x + Math.sin(c.h) * off, cz = c.z + Math.cos(c.h) * off;
      collideCircle(cx, cz, c.rad, col, true, !(hop && hop.used)); // TREE-COLLIDE
      if (col.hit) {
        c.x += col.x - cx; c.z += col.z - cz;
        const vn = c.vx * col.nx + c.vz * col.nz;
        if (vn < 0) { impact = Math.max(impact, -vn); c.vx -= vn * col.nx * 1.35; c.vz -= vn * col.nz * 1.35; c.vx *= 0.8; c.vz *= 0.8; }
      }
    }
    // safety: never let any part of the car end up inside a building footprint
    let bad = false; for (const off of c.offs) if (insideBuilding(c.x + Math.sin(c.h) * off, c.z + Math.cos(c.h) * off, 0)) { bad = true; break; }
    if (bad) { impact = Math.max(impact, Math.hypot(c.vx, c.vz)); c.x = ox; c.z = oz; c.vx *= -0.25; c.vz *= -0.25; break; }
    // WATER-BLOCK: głęboka woda odrzuca auto na ostatni suchy punkt.
    if (typeof waterAt === 'function' && waterAt(c.x, c.z) === 'deep') {
      splashAt(c.x, c.y || 0, c.z, 8);
      const back = c.dry || (typeof dryNear === 'function' ? dryNear(ox, oz) : null);
      if (back) { c.x = back.x; c.z = back.z; c.dry = { x: back.x, z: back.z }; }
      else { c.x = ox; c.z = oz; }
      c.vx = 0; c.vz = 0;
      if (isPlayer && performance.now() - (G.wetCar || 0) > 1600) { G.wetCar = performance.now(); toast(txt('Auto nie pływa!', 'The car cannot swim!')); }
      break;
    }
  }
  for (const o of cars) {
    if (o === c || !o.g.visible) continue; const d = Math.hypot(o.x - c.x, o.z - c.z); if (d > 6) continue;
    const RR = c.rad + o.rad;
    for (const [ax, az] of c.circles()) for (const [bx, bz] of o.circles()) {
      const dx = ax - bx, dz = az - bz, dd = Math.hypot(dx, dz);
      if (dd < RR && dd > 1e-4) {
        const nx = dx / dd, nz = dz / dd, p = (RR - dd) / 2; c.x += nx * p; c.z += nz * p; o.x -= nx * p; o.z -= nz * p;
        const vn = (c.vx - o.vx) * nx + (c.vz - o.vz) * nz;
        if (vn < 0) {
          if (-vn > 2.5 && (o === activeCar || c === activeCar)) carHitEvent(c === activeCar ? o : c, -vn); // judged on pre-impact velocities
          impact = Math.max(impact, -vn); c.vx -= vn * nx * 0.6; c.vz -= vn * nz * 0.6; o.vx += vn * nx * 0.6; o.vz += vn * nz * 0.6;
          if (-vn > 2.5) { trafficHit(o, c, -vn); damageCar(o, impactDamage(-vn)); if (o === activeCar && -vn > 4) collisionFx(o, -vn, (c.x + o.x) / 2, (c.z + o.z) / 2); }
        }
        o.sync();
      }
    }
  }
  const now = performance.now();
  if (impact > 4) collisionFx(c, impact);
  if (impact > 3) { damageCar(c, impactDamage(impact)); if (c === activeCar && now - (G.lastHit || 0) > 700) { G.lastHit = now; G.collisions++; if (typeof missionImpact === 'function') missionImpact(impact); toast(txt('Bum! Kolizja', 'Boom! Collision')); } }
  updateCarVertical(c, dt);
  c.sync();
  { const hs = Math.sin(c.h), hc = Math.cos(c.h); c.vFl = c.vx * hs + c.vz * hc; c.vRl = c.vx * hc - c.vz * hs; } c.thrl = thr; c.handl = hand; c.brkl = brk;
  c.spin += vF * dt / (c.wr || 0.36);
  for (const w of c.wheels) { w.w.rotation.x = c.spin; if (w.front) w.pv.rotation.y = c.steer; }
  carLights(c, thr < -0.12 || !!hand);
  c.g.rotation.x = c.pitch; c.g.rotation.z = c.roll + clamp(-c.yawRate * vF * 0.004, -0.06, 0.06);
}
// vertical physics: gravity, terrain following, natural jumps over crests/ramps, spring suspension
function updateCarVertical(c, dt) {
  const zone = W.off && inOffRect(c.x, c.z);
  if (!zone && !c.y && !c.vy && !c.air && !c.sus && !c.susV && !c.pitch && !c.roll) {
    const deck = typeof bridgeDeckH === 'function' ? bridgeDeckH(c.x, c.z) : 0;
    if (deck < 0.25) { c.pgh = 0; return; }
  }
  const gh = groundH(c.x, c.z, true);
  const gv = (gh - (c.pgh === undefined ? gh : c.pgh)) / Math.max(dt, 1e-3);
  c.vy -= 24 * dt; c.y += c.vy * dt;
  if (c.y <= gh) {
    if (c.air && c.vy < -3) { c.susV -= Math.min(6, -c.vy * 0.45); if (c === activeCar && -c.vy > 9) toast(txt('Twarde lądowanie!', 'Hard landing!'), 900); }
    else c.susV -= clamp(gv - (c.pgv || 0), -40, 40) * 0.03;
    c.y = gh; c.vy = clamp(gv, -12, 14); c.air = false;
  } else c.air = c.y > gh + 0.3;
  c.pgh = gh; c.pgv = gv;
  // body spring (visual suspension bounce)
  const k = c.offroad ? 90 : 160, d = c.offroad ? 7 : 12;
  c.susV += (-k * c.sus - d * c.susV) * dt; c.sus = clamp(c.sus + c.susV * dt, -0.28, 0.22);
  if (c.body) c.body.position.y = c.sus;
  // pitch / roll from terrain samples (kept while airborne, slowly levelling)
  let tp = 0, tr = 0;
  if (zone && !c.air) {
    const fx = Math.sin(c.h), fz = Math.cos(c.h), rx = Math.cos(c.h), rz = -Math.sin(c.h);
    const hf = groundH(c.x + fx * 1.4, c.z + fz * 1.4), hb = groundH(c.x - fx * 1.4, c.z - fz * 1.4);
    const hr = groundH(c.x + rx * 0.9, c.z + rz * 0.9), hl = groundH(c.x - rx * 0.9, c.z - rz * 0.9);
    tp = Math.atan2(hb - hf, 2.8); tr = Math.atan2(hr - hl, 1.8);
  } else if (c.air) { tp = c.pitch * 0.98; tr = c.roll * 0.98; }
  c.pitch = lerp(c.pitch, tp, Math.min(1, dt * (c.air ? 2 : 12))); c.roll = lerp(c.roll, tr, Math.min(1, dt * 12));
}
function updateParked(dt) {
  for (const c of cars) {
    if (c === activeCar || c.raceRival || (c.ai && c.ai.mode === 'drive') || c.pai || (c.ai && c.ai.mode !== 'drive')) continue;
    if (c.speed > 0.05 || c.wrecked) updateCar(c, dt, false);
  }
}

const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmpV = new THREE.Vector3();
// Czysty widok do przodu (poprawka paczki L): geometria własnego auta znika
// z kadru (bez maski i pulpitu), zostaje tylko plama świateł na jezdni.
let fpHiddenCar = null;
function setFpHidden(c, hidden) {
  if (!c) return;
  if (c.body) c.body.visible = !hidden;
  for (const w of c.wheels || []) if (w.pv) w.pv.visible = !hidden;
  if (c.rider) c.rider.visible = !hidden && c === activeCar;
  // Poświata kloszy zasłaniałaby kadr od środka; plamy na jezdni zostają,
  // ale przygaszone (wariant Fp), żeby nie wypełniały dołu kadru.
  if (c.beam) for (const ch of c.beam.children) {
    ch.visible = !hidden || ch.renderOrder === 4;
    if (ch.userData.fpMat) ch.material = hidden ? ch.userData.fpMat : ch.userData.mat;
  }
}
function syncFpHidden() {
  const want = (G.started && !G.camOverride && G.mode === 'car' && G.hood && activeCar) ? activeCar : null;
  if (fpHiddenCar === want) return;
  setFpHidden(fpHiddenCar, false);
  fpHiddenCar = want;
  setFpHidden(fpHiddenCar, true);
}
function driveSpeedT() {
  if (G.mode !== 'car' || !activeCar) return 0;
  return clamp((activeCar.speed - 11) / 24, 0, 1);
}
function tickSpeedFeel(dt) {
  const want = driveSpeedT();
  G.speedFx = (G.speedFx || 0) + (want - (G.speedFx || 0)) * Math.min(1, dt * 3.2);
}
function updateCamera(dt) {
  tickSpeedFeel(dt);
  syncFpHidden();
  if (G.camOverride) { const o = G.camOverride; if (scene.fog.far < 2500) { scene.fog.near = 1200; scene.fog.far = 3200; } camera.position.set(o[0], o[1], o[2]); camera.lookAt(o[3], o[4], o[5]); return; }
  if (!G.started) {
    const t = performance.now() * 0.00005; const r0 = W.travel[0];
    camera.position.set(r0[1] + Math.cos(t) * 420, 230, r0[2] + Math.sin(t) * 420); camera.lookAt(r0[1], 0, r0[2]); return;
  }
  if (G.mode === 'boat' && typeof BOAT !== 'undefined' && BOAT.on) {
    const h = BOAT.h;
    const x = BOAT.x, z = BOAT.z, y = BOAT.y || 0.4;
    const fx = Math.sin(h), fz = Math.cos(h);
    const back = 11, up = 3.2, ahead = 18, side = 1.5;
    if (!G.mouseLooking) { let d = h - G.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); G.yaw += d * Math.min(1, dt * 4); }
    const yaw = G.mouseLooking ? G.yaw : h;
    const bx = Math.sin(yaw), bz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    camera.position.set(x - bx * back + rx * side, y + up, z - bz * back + rz * side);
    camera.lookAt(x + fx * ahead, y + 1.15, z + fz * ahead);
    const fov = 68; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
    return;
  }
  if (G.mode === 'car' && G.hood && activeCar) {
    // Wysokość oczu kierowcy, czysty widok do przodu: auto ukryte przez syncFpHidden.
    const c = activeCar, fx = Math.sin(c.h), fz = Math.cos(c.h);
    const eye = c.bus ? 2.0 : c.offroad ? 1.55 : c.scooter ? 1.35 : 1.28;
    const fwd = c.bus ? 3.2 : 0.2;
    camera.position.set(c.x + fx * fwd, (c.y || 0) + eye, c.z + fz * fwd);
    camera.lookAt(c.x + fx * 32, (c.y || 0) + eye - 0.12, c.z + fz * 32);
    const fovH = 70 + (G.speedFx || 0) * 8 + (activeCar.nitroOn ? 4 : 0); if (Math.abs(camera.fov - fovH) > 0.05) { camera.fov += (fovH - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
    return;
  }
  let tx, tz, ty, dist, height, fight = 0, fightSide = 0;
  if (typeof meleeCam === 'function') fight = meleeCam(dt);
  if (G.mode === 'boat' && typeof BOAT !== 'undefined') {
    tx = BOAT.x; tz = BOAT.z; ty = (BOAT.y || 0.4) + 1.1;
    dist = 8.6; height = 3.1;
    if (!G.mouseLooking) { let d = BOAT.h - G.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); G.yaw += d * Math.min(1, dt * 3); }
  } else if (G.mode === 'car') {
    const c = activeCar; tx = c.x; tz = c.z; ty = (c.y || 0) + 1.3;
    dist = G.camZoom ? 6 : 9.5 + c.speed * 0.06; height = G.camZoom ? 2.4 : 3.4;
    if (!G.mouseLooking) { let d = c.h - G.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); G.yaw += d * Math.min(1, dt * 3.2); }
  } else {
    tx = player.x; tz = player.z; ty = player.y + 1.6; dist = G.camZoom ? 3.6 : 5.6; height = 0.35;
    // FIGHT-CAM-2: środek między walczącymi, klatka z boku ręki, ta sama kamera z tyłu.
    if (fight > 0.001) {
      fightSide = MELEE.camSide || 1;
      const sep = MELEE.camSep || 1.5;
      const wantDist = Math.min(4.8, Math.max(3.15, 2.55 + sep * 0.55));
      MELEE.camReach = Math.min(3.05, Math.max(2.15, 1.85 + sep * 0.22));
      dist = lerp(dist, wantDist, fight);
      height = lerp(height, -0.22, fight);
      if (MELEE.camHas) {
        const mx = (player.x + MELEE.camTx) * 0.5, mz = (player.z + MELEE.camTz) * 0.5;
        tx = lerp(player.x, mx, fight); tz = lerp(player.z, mz, fight);
        ty = lerp(ty, player.y + 1.15, fight);
      }
    }
  }
  const cp = Math.cos(G.pitch), sp = Math.sin(G.pitch);
  const orbit = fight > 0.02 && MELEE.camYawIn ? MELEE.camYaw : G.yaw;
  let px = tx - Math.sin(orbit) * dist * cp, pz = tz - Math.cos(orbit) * dist * cp, py = ty + height - sp * dist;
  if (fight > 0.001) { const s = (MELEE.camReach || 1.9) * fight * fightSide; px += Math.cos(orbit) * s; pz -= Math.sin(orbit) * s; }
  if (G.mode === 'car') py = ty + height - sp * dist * 0.5;
  // camPull: chase camera only (no first person). Pull in when a building sits between the lens and the player.
  const steps = 16; let lastOk = 1;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps; const sx = lerp(tx, px, t), sz = lerp(tz, pz, t), sy = lerp(ty + 0.3, py, t);
    if (camBlocked(sx, sz, sy) || (fight > 0.15 && typeof fightCamBlocked === 'function' && fightCamBlocked(sx, sz))) { lastOk = Math.max(0.08, (i - 1) / steps * 0.92); break; }
  }
  if (typeof bvhCamDist === 'function') {
    const tB = bvhCamDist(tx, ty + 0.3, tz, px - tx, py - (ty + 0.3), pz - tz);
    if (tB != null) lastOk = Math.min(lastOk, tB);
  }
  if (fight > 0.45 && lastOk < 0.5) {
    const sx = lerp(tx, px, 0.5), sz = lerp(tz, pz, 0.5), sy = lerp(ty + 0.3, py, 0.5);
    if (!camBlocked(sx, sz, sy) && !(typeof fightCamBlocked === 'function' && fightCamBlocked(sx, sz))) lastOk = 0.5;
  }
  px = lerp(tx, px, lastOk); pz = lerp(tz, pz, lastOk); py = Math.max(groundH(px, pz) + 0.45, lerp(ty, py, lastOk));
  camPos.set(px, py, pz);
  if (G.mode === 'car') camera.position.lerp(camPos, Math.min(1, dt * 10)); else camera.position.copy(camPos);
  camLook.set(tx, ty + (G.mode === 'car' ? 0.4 : 0.1), tz);
  camera.lookAt(camLook);
  if (G.shake > 0.001) { const k = G.shake * G.shake * 0.35; camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k; camera.position.z += (Math.random() - 0.5) * k; camera.rotation.z += (Math.random() - 0.5) * k * 0.06; G.shake = Math.max(0, G.shake - dt * 2.2); }
  const fov = 65 + fight * 6 + (G.mode === 'car' ? (G.speedFx || 0) * 9 : 0) + (G.mode === 'car' && activeCar && activeCar.nitroOn ? 5 : 0); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
}
function camBlocked(x, z, y) {
  if (insideBuildingH(x, z, y)) return true;
  const o = 0.42;
  return insideBuildingH(x + o, z, y) || insideBuildingH(x - o, z, y) || insideBuildingH(x, z + o, y) || insideBuildingH(x, z - o, y);
}
function insideBuildingH(x, z, y) {
  const a = W.bCells.get(Math.floor(x / 32) * 100000 + Math.floor(z / 32)); if (!a) return false;
  for (const i of a) { const b = W.buildings[i]; if (y < b.h && pointInRing(x, z, b.ring)) return true; }
  return false;
}

let visT = 0;
function updateVisibility(force) {
  const q = QUALITY[settings.quality]; const cx = camera.position.x, cz = camera.position.z;
  if (W.ground) { W.ground.position.x = Math.round(cx / 125) * 125; W.ground.position.z = Math.round(cz / 125) * 125; }
  // kontury budynków (linie ekranowe) tylko w pobliżu – daleko i tak giną we mgle, a kosztują dużo wierzchołków
  const EDGE_D = (q.edge || 400) * (STYLE === 'lite' ? 0.75 : 1);
  const D = G.camOverride ? 2600 : (G.started ? q.dist : Math.max(q.dist, 900));
  for (const v of W.visObjects) {
    const d = Math.hypot(v.x - cx, v.z - cz) - v.r;
    if (v.near) v.obj.visible = d < TREE_NEAR && d < D + v.bias;
    else if (v.detail) { const lim = settings.quality === 'high' ? 170 : (settings.quality === 'med' ? 130 : 0); v.obj.visible = lim > 0 && d < lim; }
    else if (v.far) v.obj.visible = d >= TREE_NEAR - 10 && d < D + v.bias;
    else if (v.edge) v.obj.visible = d < Math.min(D + v.bias, EDGE_D);
    else v.obj.visible = d < D + v.bias;
  }
}

let fpsAcc = 0, fpsN = 0, hudT = 0, timeT = 0;
function loop() {
  const rawDt = clock.getDelta(); if (typeof padPoll === 'function') padPoll(rawDt); let dt = Math.min(0.05, rawDt); const tU = performance.now();
  // Pora dnia płynie z prawdziwym zegarem: odśwież co 5 s (tanio, bez skoków kolorów).
  timeT -= rawDt; if (timeT <= 0) { timeT = 5; applyTime(); }
  if (G.started && !G.paused) {
    G.gameT = (G.gameT || 0) + dt;
    if (G.inRange) { /* stanowisko trzyma kamerę; miasto dalej żyje */ }
    else if (G.cut) { G.cut.t -= dt; if (G.mode === 'car') updateCar(activeCar, dt, { thr: 0, steer: 0, hand: true }); if (G.cut.t <= 0) { const f = G.cut.fn; G.cut = null; f(); } }
    else if (G.mode === 'boat' && typeof updateBoat === 'function') updateBoat(dt);
    else if (G.mode === 'foot') updateFoot(dt); else updateCar(activeCar, dt, true);
    updateParked(dt); if (typeof tickParked === 'function') tickParked(dt);
    updateTraffic(dt); updatePolice(dt); updateDamage(dt); updateShops(dt);
    updateEgg(dt); if (typeof updateRally === 'function') updateRally(dt); updateMissions(dt); updateNav(dt); updateGarages(dt); updateDriveFx(dt); if (typeof foamTick === 'function') foamTick(dt); if (typeof updateMelee === 'function') updateMelee(dt); if (typeof updateRange === 'function') updateRange(dt);
    const eh = G.inRange ? null : (eggHint() || missionHint() || (typeof rangeHint === 'function' ? rangeHint() : null) || garageHint() || shopHint());
    const near = G.mode === 'foot' && cars.some((c) => c.g.visible && !c.wrecked && Math.hypot(c.x - player.x, c.z - player.z) < 3.8);
    const ride = (!eh && !near && typeof rideHint === 'function') ? rideHint() : '';
    const bh = typeof boatHint === 'function' ? boatHint() : '';
    const mh = typeof meleeHint === 'function' ? meleeHint() : '';
    hint(bh || mh || eh || (near ? (padOn() ? txt('Naciśnij △, aby wsiąść', 'Press △ to get in') : isTouch ? txt('Naciśnij Wsiądź', 'Press Get in') : txt('Naciśnij E albo F, aby wsiąść', 'Press E or F to get in')) : '') || ride);
    const lbl = G.mode === 'boat' ? txt('Wyjdź', 'Exit') : (G.mode === 'foot' ? (eh ? (nearEggButton() ? 'TELEPORT' : txt('AKCJA', 'ACTION')) : txt('Wsiądź', 'Get in')) : txt('Wysiądź', 'Get out'));
    if (G.tLbl !== lbl) { G.tLbl = lbl; if (typeof setTouchEnter === 'function') setTouchEnter(lbl); else $('tEnter').textContent = lbl; }
    const tShow = G.mode !== 'foot' || !!eh || near;
    if (G.tShow !== tShow) { G.tShow = tShow; $('tEnter').style.visibility = tShow ? '' : 'hidden'; }
  }
  if (typeof weatherTick === 'function') weatherTick(rawDt);
  engineTick(rawDt);
  G.updMs = (G.updMs || 0) * 0.95 + (performance.now() - tU) * 0.05;
  updateCamera(dt);
  const focusX = () => G.mode === 'boat' && typeof BOAT !== 'undefined' ? BOAT.x : G.mode === 'car' ? activeCar.x : player.x;
  const focusZ = () => G.mode === 'boat' && typeof BOAT !== 'undefined' ? BOAT.z : G.mode === 'car' ? activeCar.z : player.z;
  const fx = G.started ? focusX() : camera.position.x;
  const fz = G.started ? focusZ() : camera.position.z;
  sky.position.copy(camera.position);
  sun.position.set(fx + G.sunDir.x * 250, G.sunDir.y * 250, fz + G.sunDir.z * 250); sun.target.position.set(fx, 0, fz); sun.target.updateMatrixWorld();
  if (activeCar) {
    const c = activeCar; headlight.position.set(c.x + Math.sin(c.h) * 2.2, (c.y || 0) + 1.0, c.z + Math.cos(c.h) * 2.2);
    headlight.target.position.set(c.x + Math.sin(c.h) * 25, c.y || 0, c.z + Math.cos(c.h) * 25); headlight.target.updateMatrixWorld(); headlight.visible = G.dayness < 0.75; headlight.intensity = (G.headlightI || 0) * (G.hood ? 0.3 : 1);
  } else headlight.visible = false;
  visT -= dt; if (visT <= 0) { visT = 0.25; updateVisibility(); }
  if (typeof updateBlobs === 'function') updateBlobs();
  updateRadio(dt);
  if (typeof updateAmbience === 'function') updateAmbience(dt);
  renderFrame();
  fpsAcc += Math.min(rawDt, 1); fpsN++; if (fpsAcc > 0.5) { G.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  if (typeof autoQualityTick === 'function') autoQualityTick(rawDt);
  if (G.started) { hudT -= dt; if (hudT <= 0) { hudT = 0.25; updateStreet(); } drawMinimap(); if (G.mode === 'car') drawSpeedo(); }
}
function onResize() {
  if (!renderer) return;
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); resizePost();
  if (typeof SPEEDP !== 'undefined' && SPEEDP.rt && renderer) { const sz = renderer.getDrawingBufferSize(new THREE.Vector2()); SPEEDP.rt.setSize(sz.x, sz.y); }
}
