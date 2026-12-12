// ======================= ADAPTACYJNA JAKOŚĆ GRAFIKI =======================
// Automatycznie przełącza niską / średnią / wysoką jakość na podstawie realnego FPS.
// Wyłączenie: odznacz „Automatyczna jakość” w Ustawieniach (menu Esc).
const AUTOQ_ORDER = ['low', 'med', 'high'];
const AUTOQ_NAME = { low: bi('niska', 'low'), med: bi('średnia', 'medium'), high: bi('wysoka', 'high') };
const AUTOQ = { level: null, t: 0, uiT: 0, lowN: 0, highN: 0, cool: 0, block: {}, changes: 0 };
function autoqName(q) { return AUTOQ_NAME[q] || q; }
function autoqSync() {
  const sel = $('selQuality'), chk = $('chkAutoQ'), note = $('autoQNote');
  if (!sel || !chk) return;
  chk.checked = !!settings.autoQuality;
  sel.disabled = !!settings.autoQuality;
  sel.value = settings.quality;
  if (note) {
    if (settings.autoQuality) {
      note.textContent = txt('Auto: jakość ', 'Auto: quality ') + autoqName(settings.quality) + (G.fps ? ' · ' + G.fps + ' FPS' : '') +
        txt(' – poziom zmienia się sam, gdy FPS spada poniżej 45 lub utrzymuje się powyżej 57.', ' – the level changes on its own when FPS drops under 45 or stays above 57.');
    } else note.textContent = txt('Auto wyłączone – jakość wybierasz ręcznie powyżej.', 'Auto is off – you pick the quality above.');
  }
}
function autoqApply(dir) {
  let i = AUTOQ_ORDER.indexOf(AUTOQ.level);
  if (i < 0) i = AUTOQ_ORDER.indexOf(settings.quality);
  const next = AUTOQ_ORDER[Math.max(0, Math.min(AUTOQ_ORDER.length - 1, i + dir))];
  if (!next || next === AUTOQ.level) return false;
  const now = performance.now();
  if (dir > 0 && (AUTOQ.block[next] || 0) > now) return false;
  if (dir < 0) AUTOQ.block[AUTOQ.level] = now + 60000; // nie wracaj od razu na poziom, który nie wyrabiał
  AUTOQ.level = next; settings.quality = next; AUTOQ.changes++;
  AUTOQ.cool = dir < 0 ? 6 : 14; AUTOQ.lowN = AUTOQ.highN = 0;
  saveSettings(); applyQuality(); updateVisibility(true); autoqSync();
  if (G.started && !G.paused) toast(txt('Jakość grafiki: ', 'Graphics quality: ') + autoqName(next) + ' (auto, ' + (G.fps || 0) + ' FPS)', 1800);
  return true;
}
function autoQualityTick(dt) {
  if (settings.autoQuality === false || !G.started || G.paused || document.hidden) return;
  if (!AUTOQ.level) AUTOQ.level = settings.quality;
  AUTOQ.t += Math.min(dt, 1);
  AUTOQ.uiT += Math.min(dt, 1);
  if (AUTOQ.uiT > 1) {
    AUTOQ.uiT = 0;
    const menu = $('menu');
    if (menu && !menu.classList.contains('hidden')) autoqSync();
  }
  if (AUTOQ.cool > 0) { AUTOQ.cool -= Math.min(dt, 1); return; }
  if (AUTOQ.t < 2.5) return;
  AUTOQ.t = 0;
  const fps = G.fps | 0;
  if (fps <= 0) return;
  if (fps < 45) { AUTOQ.lowN++; AUTOQ.highN = 0; }
  else if (fps > 57) { AUTOQ.highN++; AUTOQ.lowN = 0; }
  else { AUTOQ.lowN = 0; AUTOQ.highN = 0; }
  if (AUTOQ.lowN >= 2 && AUTOQ.level !== 'low') { AUTOQ.lowN = 0; autoqApply(-1); }
  else if (AUTOQ.highN >= 4 && AUTOQ.level !== 'high') { AUTOQ.highN = 0; autoqApply(1); }
}
function initAutoQuality() {
  if (settings.autoQuality === undefined) settings.autoQuality = true;
  AUTOQ.level = AUTOQ_ORDER.includes(settings.quality) ? settings.quality : 'med';
  AUTOQ.cool = 8; // rozgrzewka: shadery i pierwsze klatki nie liczą się do decyzji
  const chk = $('chkAutoQ');
  if (chk) chk.onchange = (e) => {
    settings.autoQuality = !!e.target.checked; saveSettings();
    AUTOQ.level = settings.quality; AUTOQ.cool = 6; AUTOQ.lowN = AUTOQ.highN = 0;
    autoqSync();
    toast(settings.autoQuality ? txt('Auto jakość włączona – poziom dobiera się do FPS', 'Auto quality on – the level follows FPS') : txt('Auto jakość wyłączona – jakość ustawiasz ręcznie', 'Auto quality off – you set the quality yourself'), 2400);
  };
  autoqSync();
}
