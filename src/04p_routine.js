// NPC-ROUTINE
// Własna, lokalna rutyna zleceniodawców (bez sieci, bez modelu językowego).
// Zegar: Europe/Warsaw, czyli czas lokalny urządzenia — gra dzieje się w Tarnobrzegu.
// 7:00–22:00 każdy dawca stoi na swoim posterunku i da się z nim pogadać.
// Przez 3 minuty w swojej minucie godziny robi krótki spacer (do ~3 m, wciąż w zasięgu rozmowy).
// 22:00–7:00 zostaje na miejscu, tylko kwestia jest senna. Misja nie znika.
// Nastrój (zadowolony / neutralny / zły) i kilka ostatnich spotkań siedzą w localStorage.
const NPC_MEM_KEY = 'gtatbg_npcmem';
const NPC_MEM_CAP = 10;
const NPC_BREAK = {
  taxi: 10, groom: 15, race: 20, escape: 25, steal: 30, offroad: 35, courier: 40, final: 45,
  kursy: 50, targ: 5, uliczna: 12, jezioro: 18, drift: 22, tort: 28, placki: 33, list: 38, paczka: 48,
};
const NPC_MOOD_LINE = {
  zadowolony: bi('Dobrze cię widzieć. Ostatnia robota była czysta.', 'Good to see you. The last job was clean.'),
  zły: bi('Znowu ty? Ostatnio się nie udało. Pokaż, że umiesz.', 'You again? Last time did not work out. Show me you can.'),
  neutralny: bi('Cześć. Masz chwilę na robotę?', 'Hi. Got a minute for a job?'),
};

// BUGFIX-DIVE-PERF: jeden formatter i wynik ważny przez sekundę (dawniej nowy Intl na każde wywołanie, 2–3× na dawcę na klatkę).
let WARSAW_FMT = null;
let WARSAW_CACHE = { t: 0, y: 2026, mo: 1, d: 1, h: 0, m: 0, s: 0, offset: 1 };
function warsawClock() {
  const now = Date.now();
  if (now - WARSAW_CACHE.t < 1000) return WARSAW_CACHE;
  try {
    if (!WARSAW_FMT) WARSAW_FMT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZoneName: 'shortOffset' });
    const parts = WARSAW_FMT.formatToParts(new Date(now));
    const v = {};
    for (const p of parts) v[p.type] = p.value;
    const off = /GMT([+-]\d+(?::\d+)?)?/.exec(v.timeZoneName || '');
    let offset = 1;
    if (off && off[1]) { const [oh, om] = off[1].split(':'); offset = parseInt(oh, 10) + (om ? parseInt(om, 10) / 60 : 0) * Math.sign(parseInt(oh, 10) || 1); }
    WARSAW_CACHE = {
      t: now, y: parseInt(v.year, 10) || 2026, mo: parseInt(v.month, 10) || 1, d: parseInt(v.day, 10) || 1,
      h: ((parseInt(v.hour, 10) || 0) % 24 + 24) % 24, m: Math.max(0, Math.min(59, parseInt(v.minute, 10) || 0)),
      s: Math.max(0, Math.min(59, parseInt(v.second, 10) || 0)), offset,
    };
  } catch (e) {
    const d = new Date(now);
    WARSAW_CACHE = { t: now, y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), m: d.getMinutes(), s: d.getSeconds(), offset: -d.getTimezoneOffset() / 60 };
  }
  return WARSAW_CACHE;
}
function npcPhase(m) {
  const c = warsawClock();
  const mins = c.h * 60 + c.m;
  if (mins < 7 * 60 || mins >= 22 * 60) return 'sleepy';
  const br0 = NPC_BREAK[(m && m.id) || ''];
  const br = br0 == null ? 10 : br0;
  const slot = c.m;
  if (slot >= br && slot < br + 3) return 'wander';
  return 'work';
}
function npcPin(m) {
  const ph = npcPhase(m);
  if (ph === 'wander') return txt('spacer, wraca za chwilę', 'out for a minute');
  if (ph === 'sleepy') return txt('senny, od 7:00', 'drowsy, back at 7:00');
  return txt('na miejscu do 22:00', 'here until 22:00');
}
function npcLoad() {
  try { const o = JSON.parse(localStorage.getItem(NPC_MEM_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
}
function npcSave(all) {
  try { localStorage.setItem(NPC_MEM_KEY, JSON.stringify(all)); } catch (e) { /* prywatny tryb */ }
}
function npcBag(id) {
  const all = npcLoad();
  const b = all[id];
  if (!b || typeof b !== 'object') return { log: [], mood: '', moodAt: 0 };
  if (!Array.isArray(b.log)) b.log = [];
  return b;
}
function npcMood(id) {
  const b = npcBag(id);
  if (b.mood !== 'zadowolony' && b.mood !== 'zły') return 'neutralny';
  if (!b.moodAt || Date.now() - b.moodAt > 20 * 3600000) return 'neutralny';
  return b.mood;
}
function npcPush(id, entry, mood) {
  if (!id) return;
  const all = npcLoad();
  const b = all[id] && typeof all[id] === 'object' ? all[id] : { log: [] };
  if (!Array.isArray(b.log)) b.log = [];
  b.log.push(entry);
  if (b.log.length > NPC_MEM_CAP) b.log = b.log.slice(-NPC_MEM_CAP);
  if (mood) { b.mood = mood; b.moodAt = entry.t; }
  all[id] = b;
  npcSave(all);
}
function npcRemember(id, kind, name) {
  const mood = kind === 'done' ? 'zadowolony' : (kind === 'fail' ? 'zły' : '');
  npcPush(id, { t: Date.now(), kind, name: name || '' }, mood);
}
function npcVisit(m) {
  if (!m || !m.id) return;
  const b = npcBag(m.id);
  const last = b.log[b.log.length - 1];
  if (last && last.kind === 'visit' && Date.now() - last.t < 120000) return;
  npcPush(m.id, { t: Date.now(), kind: 'visit', name: m.name || '' }, '');
}
function npcWhen(t) {
  const h = (Date.now() - t) / 3600000;
  if (h < 2) return txt('przed chwilą', 'just now');
  if (h < 16) return txt('dziś', 'today');
  if (h < 40) return txt('wczoraj', 'yesterday');
  return txt('ostatnio', 'recently');
}
function npcCap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function npcMemoryLine(m) {
  const ev = [...(npcBag(m.id).log || [])].reverse().find((e) => e && (e.kind === 'done' || e.kind === 'fail'));
  if (!ev) return '';
  const w = npcWhen(ev.t);
  if (ev.kind === 'fail') {
    if (m.id === 'placki') return txt(npcCap(w) + ' placki nie dojechały.', npcCap(w) + ' the potato pancakes never arrived.');
    return txt(npcCap(w) + ' „' + (ev.name || m.name) + '” się nie udało.', npcCap(w) + ' “' + (ev.name || m.name) + '” did not work out.');
  }
  if (m.id === 'placki') return txt('O, to ty! ' + npcCap(w) + ' placki dowiozłeś na czas!', 'Oh, it is you! ' + npcCap(w) + ' you got the pancakes there on time!');
  return txt('O, to ty! ' + npcCap(w) + ' „' + (ev.name || m.name) + '” poszło gładko.', 'Oh, it is you! ' + npcCap(w) + ' “' + (ev.name || m.name) + '” went smoothly.');
}
function npcGreet(m) {
  if (!m) return '';
  const ph = npcPhase(m);
  const mood = npcMood(m.id);
  const mem = npcMemoryLine(m);
  const base = mem || NPC_MOOD_LINE[mood] || NPC_MOOD_LINE.neutralny;
  if (ph === 'sleepy') return (mem ? mem + ' ' : '') + txt('Jestem senny, ale pogadam. Pełna para od siódmej.', 'I’m drowsy, but I’ll talk. Full steam from seven.');
  if (ph === 'wander') return base + txt(' Krótka przerwa, ale jestem.', ' Short break, but I’m here.');
  return base;
}
function paintNpcLabel(sprite, text, color) {
  let cv = sprite.userData.cv;
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = 640; cv.height = 96; sprite.userData.cv = cv;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    sprite.material.map = tex; sprite.material.needsUpdate = true;
  }
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 640, 96);
  g.fillStyle = 'rgba(8,16,30,0.78)';
  g.beginPath();
  if (g.roundRect) g.roundRect(4, 4, 632, 88, 26); else g.rect(4, 4, 632, 88);
  g.fill();
  g.strokeStyle = color || '#ffd21f'; g.lineWidth = 5; g.stroke();
  g.fillStyle = '#fff';
  g.font = (text.length > 36 ? 'bold 26px ' : 'bold 34px ') + 'system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 320, 50);
  sprite.material.map.needsUpdate = true;
  // na wąskim (pionowym) ekranie tabliczka musi się zmieścić w kadrze
  const fit = innerWidth < 760 ? 0.72 : 1;
  const w = Math.min(9.2, 4.4 + text.length * 0.11) * fit;
  sprite.scale.set(w, w * 96 / 640, 1);
}
function npcStep(m) {
  if (!m || !m.obj3) return;
  if (m.hx == null) { m.hx = m.gx; m.hz = m.gz; }
  let x = m.hx, z = m.hz;
  if (npcPhase(m) === 'wander') {
    const h = m.face != null ? m.face : 0;
    const along = Math.sin(performance.now() * 0.0012) * 3;
    const tx = m.hx + Math.cos(h) * along, tz = m.hz - Math.sin(h) * along;
    if (!insideBuilding(tx, tz, 0.55)) { x = tx; z = tz; }
  }
  if (m._npcX === x && m._npcZ === z) return;
  m._npcX = x; m._npcZ = z; m.gx = x; m.gz = z;
  m.obj3.g.position.set(x, groundH(x, z), z);
}
