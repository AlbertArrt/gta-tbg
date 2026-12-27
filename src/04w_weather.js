
// ======================= PACZKA D: PRAWDZIWA POGODA + ŚLISKA JAZDA =======================
// Pogoda Tarnobrzega z Open-Meteo (darmowe API bez klucza, użytek niekomercyjny,
// dane CC BY 4.0; atrybucja „Weather data by Open-Meteo.com” w HUD/menu/licencjach).
// Pobieranie przy starcie i co 20 min, bez blokowania gry. Offline / błąd API:
// ostatnia znana pogoda z localStorage (do 3 h), inaczej gra działa jak bez pogody.
// Ustawienie settings.weather: auto (prawdziwa) / off / clear / rain / snow / fog.
// Efekty: padający śnieg i deszcz (cząsteczki skalowane jakością), leżący śnieg
// (mieszanie koloru ziemi/chodników/jezdni/dachów w shaderze materiałów), mokry
// asfalt, gęstsza mgła oraz fizyka: mokro = dłuższe hamowanie, śnieg/lód = droga
// hamowania ok. 2,5–3x, poślizg przy skręcie i przyspieszaniu, auto „pływa”.
const WX = {
  kind: 'clear', temp: null, code: null, precip: 0, rainMm: 0, snowCm: 0,
  wind: 0, windDir: 0, snowDepth: 0, intensity: 0,
  cur: { snow: 0, wet: 0, fog: 0 }, tgt: { snow: 0, wet: 0, fog: 0 },
  fogK: 1, fogGray: 0, label: '', source: 'none', fetchedAt: 0, toastDone: false, status: 'idle', failToastDone: false,
  phys: { grip: 1, brake: 1, acc: 1, steer: 1, lag: 0 },
};
G.weather = WX;
const WXU = { uSnow: { value: 0 }, uWet: { value: 0 } };
const WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=50.57&longitude=21.68'
  + '&current=temperature_2m,weather_code,precipitation,rain,snowfall,wind_speed_10m,wind_direction_10m'
  + '&hourly=snow_depth&forecast_days=1&timezone=Europe%2FWarsaw';
const WX_CACHE_KEY = 'gtatbg_weather';

function wxKindName(kind) {
  return kind === 'snow' ? txt('śnieg', 'snow')
    : kind === 'rain' ? txt('deszcz', 'rain')
    : kind === 'fog' ? txt('mgła', 'fog')
    : kind === 'storm' ? txt('burza', 'storm')
    : kind === 'cloudy' ? txt('pochmurno', 'cloudy')
    : txt('bezchmurnie', 'clear');
}
function wxKindFromCode(code) {
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([95, 96, 99].includes(code)) return 'storm';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'rain';
  if (code === 45 || code === 48) return 'fog';
  if (code === 1 || code === 2 || code === 3) return 'cloudy';
  return 'clear';
}
function wxApplyTargets() {
  const mode = settings.weather || 'auto';
  let snow = 0, wet = 0, fog = 0;
  if (mode !== 'off') {
    if (WX.snowDepth >= 0.01) snow = clamp(WX.snowDepth / 0.05, 0.4, 1);
    if (WX.kind === 'snow') { snow = Math.max(snow, WX.temp !== null && WX.temp > 1.5 ? 0.45 : 0.85); wet = Math.max(wet, 0.15); fog = Math.max(fog, 0.25 + WX.intensity * 0.35); }
    else if (WX.kind === 'rain' || WX.kind === 'storm') {
      wet = 1; fog = Math.max(fog, 0.15 + WX.intensity * 0.3);
      if (WX.temp !== null && WX.temp <= 0.5) snow = Math.max(snow, 0.8); // marznący deszcz = lód
      else if (snow > 0) snow *= 0.75; // deszcz na śniegu = breja, nadal ślisko
    } else if (WX.kind === 'fog') fog = 1;
    if (WX.temp !== null && WX.temp <= 0 && WX.snowDepth >= 0.005) snow = Math.max(snow, 0.5);
  }
  WX.tgt.snow = clamp(snow, 0, 1); WX.tgt.wet = clamp(wet, 0, 1); WX.tgt.fog = clamp(fog, 0, 1);
  const t = WX.temp === null ? '' : Math.round(WX.temp) + '°C · ';
  WX.label = mode === 'off' ? ''
    : (mode === 'auto' && WX.status === 'error' && WX.source === 'none')
      ? txt('pogoda niedostępna', 'weather unavailable')
      : t + wxKindName(WX.kind);
  if (typeof applyFog === 'function' && typeof scene !== 'undefined' && scene) applyFog();
  if (typeof applyTime === 'function' && typeof sky !== 'undefined' && sky) applyTime();
  else if (typeof updateCarLook === 'function') updateCarLook();
}
function wxSetManual(mode) {
  WX.source = 'manual'; WX.fetchedAt = Date.now();
  if (mode === 'rain') Object.assign(WX, { kind: 'rain', temp: 8, precip: 2.5, rainMm: 2.5, snowCm: 0, snowDepth: 0, wind: 14, windDir: 240, intensity: 0.65 });
  else if (mode === 'snow') Object.assign(WX, { kind: 'snow', temp: -3, precip: 1.2, rainMm: 0, snowCm: 1.2, snowDepth: 0.08, wind: 10, windDir: 300, intensity: 0.7 });
  else if (mode === 'fog') Object.assign(WX, { kind: 'fog', temp: 4, precip: 0, rainMm: 0, snowCm: 0, snowDepth: 0, wind: 3, windDir: 180, intensity: 0 });
  else Object.assign(WX, { kind: 'clear', temp: mode === 'off' ? null : 14, precip: 0, rainMm: 0, snowCm: 0, snowDepth: 0, wind: 6, windDir: 200, intensity: 0 });
  wxApplyTargets();
}
function wxFromApi(d, source) {
  const c = d && d.current; if (!c) return false;
  if (source === 'open-meteo') WX._lastApi = d;
  WX.temp = c.temperature_2m; WX.code = c.weather_code;
  WX.kind = wxKindFromCode(c.weather_code);
  WX.precip = c.precipitation || 0; WX.rainMm = c.rain || 0; WX.snowCm = c.snowfall || 0;
  WX.wind = c.wind_speed_10m || 0; WX.windDir = c.wind_direction_10m || 0;
  WX.intensity = clamp(Math.max(WX.precip / 4, WX.snowCm / 2, WX.rainMm / 4), 0.25, 1);
  if (WX.kind === 'clear' || WX.kind === 'cloudy' || WX.kind === 'fog') WX.intensity = WX.kind === 'fog' ? 0.6 : 0;
  // pokrywa śnieżna: godzina najbliższa bieżącej (hourly.snow_depth w metrach)
  WX.snowDepth = 0;
  try {
    const times = d.hourly.time, depths = d.hourly.snow_depth;
    const nowH = (c.time || '').slice(0, 13);
    let i = times.findIndex((t) => t.slice(0, 13) === nowH);
    if (i < 0) i = Math.min(times.length - 1, new Date().getHours());
    WX.snowDepth = depths[i] || 0;
  } catch (e) { /* brak hourly — sama pogoda bieżąca wystarczy */ }
  WX.source = source; WX.fetchedAt = Date.now(); WX.status = 'ok';
  wxApplyTargets();
  if (!WX.toastDone && G.started) {
    WX.toastDone = true;
    toast(txt('🌦 Pogoda w Tarnobrzegu: ', '🌦 Weather in Tarnobrzeg: ') + WX.label
      + (WX.tgt.snow > 0.4 ? txt(' · ślisko na drodze!', ' · slippery roads!') : ''), 2600);
  }
  return true;
}
function wxFetchJson(url, timeoutMs) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs || 8000) : null;
  return fetch(url, ctl ? { signal: ctl.signal, cache: 'no-store' } : undefined)
    .then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
    .finally(() => { if (timer) clearTimeout(timer); });
}
function wxXhrJson(url) {
  // zapasowy transport, gdy fetch jest blokowany w webview załącznika
  return new Promise((resolve, reject) => {
    try {
      const x = new XMLHttpRequest();
      x.open('GET', url, true); x.timeout = 9000; x.responseType = 'json';
      x.onload = () => (x.status >= 200 && x.status < 300 && x.response) ? resolve(x.response) : reject(new Error('xhr ' + x.status));
      x.onerror = () => reject(new Error('xhr error'));
      x.ontimeout = () => reject(new Error('xhr timeout'));
      x.send();
    } catch (e) { reject(e); }
  });
}
const WX_METNO_URL = 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=50.57&lon=21.68';
function wxFromMetNo(d) {
  // zapasowe źródło (MET Norway, CC BY 4.0): symbol_code + temperatura + opady
  try {
    const ts = d.properties.timeseries;
    const now = Date.now();
    let best = ts[0];
    for (const e of ts) if (Math.abs(Date.parse(e.time) - now) < Math.abs(Date.parse(best.time) - now)) best = e;
    const inst = best.data.instant.details;
    const next = best.data.next_1_hours || best.data.next_6_hours || {};
    const sym = (next.summary && next.summary.symbol_code) || '';
    WX.temp = inst.air_temperature;
    WX.wind = (inst.wind_speed || 0) * 3.6; WX.windDir = inst.wind_from_direction || 0;
    WX.precip = (next.details && next.details.precipitation_amount) || 0;
    WX.kind = /snow|sleet/.test(sym) ? 'snow' : /rain|drizzle/.test(sym) ? 'rain'
      : /fog/.test(sym) ? 'fog' : /thunder/.test(sym) ? 'storm'
      : /cloud/.test(sym) ? 'cloudy' : 'clear';
    WX.snowCm = WX.kind === 'snow' ? Math.max(WX.precip, 0.2) : 0;
    WX.rainMm = WX.kind === 'rain' ? WX.precip : 0;
    if (WX.kind === 'snow' && WX.temp !== null && WX.temp <= 1) WX.snowDepth = Math.max(WX.snowDepth, 0.05);
    WX.intensity = clamp(Math.max(WX.precip / 2, 0.35), 0.25, 1);
    WX.code = null; WX.source = 'met.no'; WX.fetchedAt = Date.now(); WX.status = 'ok';
    wxApplyTargets();
    return true;
  } catch (e) { return false; }
}
function wxLoadCache() {
  try {
    const c = JSON.parse(localStorage.getItem(WX_CACHE_KEY) || 'null');
    if (c && Date.now() - c.t < 3 * 3600e3) return wxFromApi(c.d, 'cache');
  } catch (e) { /* ignore */ }
  return false;
}
let wxFetchBusy = false;
async function wxFetch() {
  if ((settings.weather || 'auto') !== 'auto' || wxFetchBusy) return;
  wxFetchBusy = true; WX.status = WX.source === 'none' ? 'loading' : WX.status;
  const attempts = [
    () => wxFetchJson(WX_URL).then((d) => { if (d.error) throw new Error(d.reason || 'api'); return wxFromApi(d, 'open-meteo'); }),
    () => wxXhrJson(WX_URL).then((d) => { if (d.error) throw new Error(d.reason || 'api'); return wxFromApi(d, 'open-meteo'); }),
    () => wxFetchJson(WX_METNO_URL).then((d) => wxFromMetNo(d)),
    () => wxXhrJson(WX_METNO_URL).then((d) => wxFromMetNo(d)),
  ];
  let ok = false;
  for (let i = 0; i < attempts.length && !ok; i++) {
    try { ok = await attempts[i](); } catch (e) { ok = false; }
    if (!ok && i < attempts.length - 1) await new Promise((r) => setTimeout(r, 1200 * (i + 1)));
    if ((settings.weather || 'auto') !== 'auto') break;
  }
  wxFetchBusy = false;
  if (ok) {
    if (WX.source === 'open-meteo') { /* cache zapisuje wxFromApi przez wxFetch poniżej */ }
    try {
      if (WX.source === 'open-meteo' && WX._lastApi) localStorage.setItem(WX_CACHE_KEY, JSON.stringify({ t: Date.now(), d: WX._lastApi }));
    } catch (e) { /* ignore */ }
    return;
  }
  // nie udało się: cache do 3 h, inaczej WIDOCZNA informacja, nie cicha bezchmurna
  if (WX.source === 'none' && wxLoadCache()) return;
  WX.status = 'error'; wxApplyTargets();
  if (!WX.failToastDone && G.started) {
    WX.failToastDone = true;
    toast(txt('🌦 Nie udało się pobrać pogody — w ustawieniach możesz włączyć śnieg ręcznie.', '🌦 Could not load weather — you can enable snow manually in settings.'), 4200);
  }
}
function wxModeChanged() {
  const mode = settings.weather || 'auto';
  WX.toastDone = mode !== 'auto';
  if (mode === 'auto') { WX.source = 'none'; WX.status = 'loading'; wxLoadCache(); wxFetch(); }
  else wxSetManual(mode);
}

// ---- leżący śnieg / mokry asfalt: mieszanie koloru w shaderze materiałów podłoża
function wxPatchMat(mat, snowK, wetK) {
  if (!mat || mat.userData.wxPatched) return;
  mat.userData.wxPatched = true;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, renderer) => {
    if (prev) prev(sh, renderer);
    sh.uniforms.uSnow = WXU.uSnow; sh.uniforms.uWet = WXU.uWet;
    sh.uniforms.uSnowK = { value: snowK }; sh.uniforms.uWetK = { value: wetK };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSnow; uniform float uWet; uniform float uSnowK; uniform float uWetK;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= 1.0 - uWet * uWetK;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.91, 0.96), clamp(uSnow * uSnowK, 0.0, 1.0));`);
  };
  const prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.customProgramCacheKey = () => prevKey + '|wx';
  mat.needsUpdate = true;
}

// ---- cząsteczki: śnieg (punkty) i deszcz (kreski), jeden draw call każde
const WX_PARTS = { low: { snow: 550, rain: 320 }, med: { snow: 1100, rain: 650 }, high: { snow: 1900, rain: 1050 } };
function wxPartsCap() { return WX_PARTS[settings.quality] || WX_PARTS.med; }
function wxMakeSnow() {
  const N = WX_PARTS.high.snow, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = Math.random() * 96; pos[i * 3 + 1] = Math.random() * 46; pos[i * 3 + 2] = Math.random() * 96; seed[i] = Math.random() * 100; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(0, 0) }, uAlpha: { value: 0 } },
    vertexShader: `attribute float aSeed; uniform float uTime; uniform vec3 uCam; uniform vec2 uWind; varying float vA;
      void main(){
        vec3 p = position;
        p.y = mod(p.y - uTime * (2.2 + fract(aSeed * 0.37) * 1.8), 46.0);
        p.x = mod(p.x + uTime * uWind.x + sin(uTime * 0.9 + aSeed) * 1.6, 96.0);
        p.z = mod(p.z + uTime * uWind.y + cos(uTime * 0.7 + aSeed * 1.3) * 1.6, 96.0);
        vec3 w = uCam + p - vec3(48.0, 4.0, 48.0);
        w.y = uCam.y - 4.0 + p.y;
        vec4 mv = modelViewMatrix * vec4(w, 1.0);
        gl_PointSize = clamp((2.2 + fract(aSeed * 0.61) * 2.6) * 60.0 / max(1.0, -mv.z), 1.0, 7.0);
        vA = smoothstep(0.0, 3.0, p.y) * (1.0 - smoothstep(38.0, 46.0, p.y));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uAlpha; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
        gl_FragColor = vec4(vec3(0.96, 0.98, 1.0), uAlpha * vA * (1.0 - d * d));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; pts.visible = false;
  scene.add(pts);
  return pts;
}
function wxMakeRain() {
  const N = WX_PARTS.high.rain, pos = new Float32Array(N * 2 * 3), seed = new Float32Array(N * 2), end = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const x = Math.random() * 80, y = Math.random() * 42, z = Math.random() * 80, s = Math.random() * 100;
    for (let k = 0; k < 2; k++) { const j = i * 2 + k; pos[j * 3] = x; pos[j * 3 + 1] = y; pos[j * 3 + 2] = z; seed[j] = s; end[j] = k; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(0, 0) }, uAlpha: { value: 0 } },
    vertexShader: `attribute float aSeed; attribute float aEnd; uniform float uTime; uniform vec3 uCam; uniform vec2 uWind; varying float vA;
      void main(){
        vec3 p = position;
        float fall = 26.0 + fract(aSeed * 0.43) * 10.0;
        p.y = mod(p.y - uTime * fall, 42.0);
        p.x = mod(p.x + uTime * uWind.x * 2.2, 80.0);
        p.z = mod(p.z + uTime * uWind.y * 2.2, 80.0);
        vec3 w = uCam + p - vec3(40.0, 3.0, 40.0);
        w.y = uCam.y - 3.0 + p.y;
        w += vec3(uWind.x * 0.06, 0.85, uWind.y * 0.06) * aEnd;
        vA = smoothstep(0.0, 2.0, p.y) * (1.0 - smoothstep(34.0, 42.0, p.y));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `uniform float uAlpha; varying float vA;
      void main(){
        gl_FragColor = vec4(vec3(0.72, 0.82, 0.95), uAlpha * vA);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const lines = new THREE.LineSegments(g, m); lines.frustumCulled = false; lines.renderOrder = 5; lines.visible = false;
  scene.add(lines);
  return lines;
}

// pobieranie od razu przy ładowaniu modułu (nie dopiero po zbudowaniu świata):
// w webview załącznika budowa trwa długo i fetch ma czas się rozwiązać
if ((settings.weather || 'auto') === 'auto') { wxLoadCache(); wxFetch(); }
window.addEventListener('online', () => wxFetch());
document.addEventListener('visibilitychange', () => { if (!document.hidden && WX.status === 'error') wxFetch(); });
function initWeather() {
  if (W.mats) {
    wxPatchMat(W.mats.ground, 0.92, 0.18);
    wxPatchMat(W.mats.area, 0.9, 0.15);
    wxPatchMat(W.mats.pave, 0.92, 0.3);
    wxPatchMat(W.mats.walk, 0.9, 0.3);
    wxPatchMat(W.mats.road, 0.68, 0.42);
    wxPatchMat(W.mats.roof, 0.8, 0.1);
  }
  WX.snowPts = wxMakeSnow();
  WX.rainLines = wxMakeRain();
  if ((settings.weather || 'auto') !== 'auto') wxModeChanged();
  else if (WX.status === 'error') wxFetch();
  const clockEl = document.getElementById('clock');
  if (clockEl) { clockEl.style.pointerEvents = 'auto'; clockEl.title = txt('Stuknij, aby odświeżyć pogodę', 'Tap to refresh weather'); clockEl.onclick = () => { WX.failToastDone = false; wxFetch(); }; }
  setInterval(wxFetch, 20 * 60 * 1000);
}
function weatherTick(dt) {
  if (typeof winterTick === 'function') winterTick();
  if (!WX.snowPts) return;
  const k = Math.min(1, dt * 0.45); // płynne przejścia ok. 2–3 s
  for (const key of ['snow', 'wet', 'fog']) WX.cur[key] += (WX.tgt[key] - WX.cur[key]) * k;
  WXU.uSnow.value = WX.cur.snow;
  WXU.uWet.value = WX.cur.wet;
  WX.fogK = 1 - WX.cur.fog * 0.85;
  WX.fogGray = WX.cur.fog * 0.55 + WX.cur.wet * 0.12;
  const s = WX.cur.snow, w = WX.cur.wet;
  WX.phys.grip = Math.max(0.26, 1 - 0.34 * w - 0.68 * s);
  WX.phys.brake = Math.max(0.32, 1 - 0.38 * w - 0.62 * s);
  WX.phys.acc = Math.max(0.5, 1 - 0.15 * w - 0.38 * s);
  WX.phys.steer = Math.max(0.45, 1 - 0.18 * w - 0.38 * s);
  WX.phys.lag = Math.min(0.55, 0.18 * w + 0.45 * s);
  // cząsteczki
  const t = performance.now() / 1000;
  const windRad = (WX.windDir || 0) * Math.PI / 180;
  const windK = clamp((WX.wind || 0) / 36, 0, 1.4); // km/h -> dryf
  const wx2 = -Math.sin(windRad) * windK * 3, wz2 = Math.cos(windRad) * windK * 3;
  const cap = wxPartsCap();
  const snowing = WX.kind === 'snow' && (settings.weather || 'auto') !== 'off';
  const raining = (WX.kind === 'rain' || WX.kind === 'storm') && (settings.weather || 'auto') !== 'off';
  const sp = WX.snowPts;
  sp.visible = snowing;
  if (snowing) {
    sp.material.uniforms.uTime.value = t;
    sp.material.uniforms.uCam.value.copy(camera.position);
    sp.material.uniforms.uWind.value.set(wx2, wz2);
    sp.material.uniforms.uAlpha.value = 0.55 + WX.intensity * 0.4;
    sp.geometry.setDrawRange(0, Math.floor(cap.snow * (0.35 + WX.intensity * 0.65)));
  }
  const rl = WX.rainLines;
  rl.visible = raining;
  if (raining) {
    rl.material.uniforms.uTime.value = t;
    rl.material.uniforms.uCam.value.copy(camera.position);
    rl.material.uniforms.uWind.value.set(wx2, wz2);
    rl.material.uniforms.uAlpha.value = 0.28 + WX.intensity * 0.3;
    rl.geometry.setDrawRange(0, Math.floor(cap.rain * (0.35 + WX.intensity * 0.65)) * 2);
  }
  // rozprysk spod kół na mokrym/śniegu (tanie, istniejący system cząsteczek)
  if (G.mode === 'car' && activeCar && !G.paused && (w > 0.4 || s > 0.4) && typeof emitPart === 'function' && typeof DRV !== 'undefined' && DRV.smoke) {
    const c = activeCar, spd = Math.abs(c.vFl || 0);
    if (spd > 6 && Math.random() < dt * spd * 0.55) {
      const fx = Math.sin(c.h), fz = Math.cos(c.h), rx = Math.cos(c.h), rz = -Math.sin(c.h);
      const side = Math.random() < 0.5 ? 1 : -1, back = (c.offs && c.offs[0]) || -1.3;
      emitPart(DRV.smoke, c.x + fx * back + rx * 0.9 * side, (c.y || 0) + 0.3, c.z + fz * back + rz * 0.9 * side,
        -fx * spd * 0.22 + (Math.random() - 0.5) * 1.5, 1.2 + Math.random() * 1.6, -fz * spd * 0.22 + (Math.random() - 0.5) * 1.5,
        0.85, 0.7, 2.4, s > w ? '#eef3f9' : '#aebfd2', 0.5, 2.4, 1.05);
    }
  }
}
