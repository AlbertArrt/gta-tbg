// ======================= OSIĄGNIĘCIA I PROFIL GRACZA =======================
function achSideTotal() { return MIS.list.filter((m) => m.side).length; }
function achSideCount() { return MIS.list.filter((m) => m.side && (SAVE.claimed[m.id] || m.done)).length; }
function achTunedCars() {
  return SAVE.garage.cars.filter((r) => Object.keys(UPG).every((k) => (r.up[k] | 0) >= UPG[k].max)).length;
}
const ACH_DEFS = [
  { id: 'earn1k', ic: '💵', n: 'Pierwsza wypłata', d: 'Zarób łącznie 1 000 zł', goal: 1000, fmt: 'money', v: () => SAVE.stats.earned | 0 },
  { id: 'earn10k', ic: '💰', n: 'Gruby portfel', d: 'Zarób łącznie 10 000 zł', goal: 10000, fmt: 'money', v: () => SAVE.stats.earned | 0 },
  { id: 'earn100k', ic: '🏦', n: 'Tarnobrzeski biznesmen', d: 'Zarób łącznie 100 000 zł', goal: 100000, fmt: 'money', v: () => SAVE.stats.earned | 0 },
  { id: 'story5', ic: '📖', n: 'Pięć historii', d: 'Ukończ 5 misji fabularnych', goal: 5, v: () => storyDoneCount() },
  { id: 'final', ic: '🏆', n: 'Legenda Tarnobrzega', d: 'Ukończ finałową misję', goal: 1, v: () => (SAVE.done.final ? 1 : 0) },
  { id: 'side', ic: '📋', n: 'Zleceniobiorca', d: 'Ukończ wszystkie misje poboczne', goal: () => achSideTotal(), v: () => achSideCount() },
  { id: 'jobs10', ic: '🗺️', n: 'Kurier miasta', d: 'Wykonaj 10 zleceń z generatora', goal: 10, v: () => SAVE.stats.jobs | 0 },
  { id: 'jobs50', ic: '🚚', n: 'Firma transportowa', d: 'Wykonaj 50 zleceń z generatora', goal: 50, v: () => SAVE.stats.jobs | 0 },
  { id: 'drift500', ic: '💨', n: 'Bokiem przez miasto', d: 'Uzbieraj 500 pkt w jednym drifcie', goal: 500, fmt: 'pts', v: () => SAVE.stats.driftBest | 0 },
  { id: 'drift2000', ic: '🌀', n: 'Drift master', d: 'Uzbieraj 2 000 pkt w jednym drifcie', goal: 2000, fmt: 'pts', v: () => SAVE.stats.driftBest | 0 },
  { id: 'jump10', ic: '🛫', n: 'Skoczek', d: 'Zalicz 10 skoków autem', goal: 10, v: () => SAVE.stats.jumps | 0 },
  { id: 'jump2', ic: '🪂', n: 'Lot w Tarnobrzegu', d: 'Skocz na 2 sekundy', goal: 2, fmt: 's', v: () => +SAVE.stats.jumpBest || 0 },
  { id: 'pick50', ic: '💎', n: 'Zbieracz', d: 'Zbierz 50 znajdziek', goal: 50, v: () => SAVE.stats.pickups | 0 },
  { id: 'cars3', ic: '🚗', n: 'Kolekcjoner', d: 'Miej 3 auta w garażu', goal: 3, v: () => SAVE.garage.cars.length },
  { id: 'tuned', ic: '🔧', n: 'Pełny tuning', d: 'Wymaksuj wszystkie ulepszenia w jednym aucie', goal: 1, v: () => achTunedCars() },
  { id: 'stars5', ic: '🚨', n: 'Najbardziej poszukiwany', d: 'Wejdź na 5 gwiazdek', goal: 5, v: () => SAVE.stats.maxStars | 0 },
  { id: 'stunt1', ic: '🛫', n: 'Pierwszy skok', d: 'Skocz z rampy kaskaderskiej', goal: 1, v: () => SAVE.stats.stuntJumps | 0 },
  { id: 'stunt50', ic: '🪂', n: 'Pół setki', d: 'Skocz co najmniej 50 m z rampy', goal: 50, v: () => SAVE.stats.stuntFar | 0 },
  { id: 'stuntAll', ic: '🎪', n: 'Kaskader', d: 'Zalicz każdą rampę', goal: () => (typeof stuntCount === 'function' ? stuntCount() : 1), v: () => SAVE.stats.stuntPads | 0 },
  { id: 'wake1', ic: '🏄', n: 'Pierwszy trik', d: 'Zrób trik w Wake Parku', goal: 1, v: () => SAVE.stats.wakeTricks | 0 },
  { id: 'wake360', ic: '🔄', n: 'Pełny obrót', d: 'Wyląduj obrót 360 na wyciągu', goal: 1, v: () => SAVE.stats.wake360 | 0 },
  { id: 'wakeRail', ic: '🛹', n: 'Szlif', d: 'Przejedź się po szynie', goal: 1, v: () => SAVE.stats.wakeRail | 0 },
  { id: 'wake10k', ic: '⭐', n: 'Dziesięć tysięcy', d: 'Zdobądź 10 000 pkt w jednej sesji', goal: 10000, v: () => SAVE.stats.wakeBest | 0 },
];
const ACH = { first: true, at: 0 };

function achGoal(def) { return typeof def.goal === 'function' ? Math.max(1, def.goal()) : def.goal; }
function achValue(def) { try { return Math.max(0, def.v() | 0); } catch (e) { return 0; } }
function achFmt(def, v) {
  if (def.fmt === 'money') return Math.round(v) + ' zł';
  if (def.fmt === 's') return v.toFixed(1) + ' s';
  if (def.fmt === 'pts') return Math.round(v) + ' pkt';
  return String(Math.round(v));
}
function achUnlocked() { return ACH_DEFS.filter((d) => SAVE.ach && SAVE.ach[d.id]).length; }
function checkAchievements() {
  if (!SAVE.ach || typeof SAVE.ach !== 'object') SAVE.ach = {};
  const now = Date.now();
  if (now - ACH.at < 400) return;
  ACH.at = now;
  const quiet = ACH.first; ACH.first = false;
  const fresh = [];
  for (const def of ACH_DEFS) {
    if (SAVE.ach[def.id]) continue;
    const goal = achGoal(def);
    if (achValue(def) >= goal) { SAVE.ach[def.id] = now; fresh.push(def); }
  }
  if (!fresh.length) return;
  saveGame();
  if (typeof renderAch === 'function' && $('achBox') && !$('achBox').classList.contains('hidden')) renderAch();
    if (!quiet) {
    const names = fresh.map((d) => d.ic + ' ' + d.n).join(', ');
    const show = () => { if (typeof G !== 'undefined' && G.started && !G.paused) banner('OSIĄGNIĘCIE\n' + names, 'pass', 2800); else toast('🏆 Osiągnięcie: ' + names, 2800); };
    const pop = $('stuntPop'), wp = $('wakePop');
    const busy = (pop && pop.classList.contains('on')) || (wp && wp.classList.contains('on'));
    if (busy) setTimeout(show, 1800);
    else show();
  }
}
function renderAch() {
  const list = $('achList'), stats = $('achStats'), prog = $('achProg');
  if (!list || !stats) return;
  if (prog) prog.textContent = 'Odblokowane: ' + achUnlocked() + ' / ' + ACH_DEFS.length;
  list.innerHTML = '';
  for (const def of ACH_DEFS) {
    const goal = achGoal(def), val = achValue(def), on = !!(SAVE.ach && SAVE.ach[def.id]);
    const item = document.createElement('div'); item.className = 'achItem' + (on ? ' on' : '');
    const ic = document.createElement('div'); ic.className = 'ic'; ic.textContent = on ? def.ic : '🔒'; item.appendChild(ic);
    const txt = document.createElement('div');
    const b = document.createElement('b'); b.textContent = def.n; txt.appendChild(b);
    const small = document.createElement('small'); small.textContent = def.d; txt.appendChild(small);
    const pr = document.createElement('div'); pr.className = 'prog';
    pr.textContent = on ? '✓ zdobyte' : achFmt(def, Math.min(val, goal)) + ' / ' + achFmt(def, goal);
    txt.appendChild(pr); item.appendChild(txt);
    list.appendChild(item);
  }
  const best = SAVE.best || {};
  const rows = [
    ['Portfel', SAVE.money + ' zł'],
    ['Zarobione łącznie', (SAVE.stats.earned | 0) + ' zł'],
    ['Misje fabularne', storyDoneCount() + ' / 5'],
    ['Misje poboczne', achSideCount() + ' / ' + achSideTotal()],
    ['Zlecenia z generatora', (SAVE.stats.jobs | 0) + ''],
    ['Najlepszy drift', (SAVE.stats.driftBest | 0) + ' pkt'],
    ['Skoki / najlepszy', (SAVE.stats.jumps | 0) + ' · ' + (+SAVE.stats.jumpBest || 0).toFixed(1) + ' s'],
    ['Znajdźki', (SAVE.stats.pickups | 0) + ''],
    ['Auta w garażu', SAVE.garage.cars.length + ' / ' + GAR_CAP],
    ['Najwyższe poszukiwanie', (SAVE.stats.maxStars | 0) + ' ★'],
    ['Rekordy zleceń', Object.keys(best).length ? Object.keys(best).length + ' zapisanych czasów' : 'brak'],
  ];
  stats.innerHTML = '';
  const table = document.createElement('table');
  for (const [k, v] of rows) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td'); td1.textContent = k;
    const td2 = document.createElement('td'); td2.textContent = v;
    tr.appendChild(td1); tr.appendChild(td2); table.appendChild(tr);
  }
  stats.appendChild(table);
}
function initAch() {
  const b = $('btnAch');
  if (b) b.onclick = () => {
    const box = $('achBox'); if (!box) return;
    box.classList.toggle('hidden'); $('helpBox').classList.add('hidden'); $('settingsBox').classList.add('hidden');
    if (!box.classList.contains('hidden')) renderAch();
  };
  checkAchievements();
  setInterval(checkAchievements, 1500);
}
