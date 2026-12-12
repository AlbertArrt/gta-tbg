// ======================= OSIĄGNIĘCIA I PROFIL GRACZA =======================
function achSideTotal() { return MIS.list.filter((m) => m.side).length; }
function achSideCount() { return MIS.list.filter((m) => m.side && (SAVE.claimed[m.id] || m.done)).length; }
function achTunedCars() {
  return SAVE.garage.cars.filter((r) => Object.keys(UPG).every((k) => (r.up[k] | 0) >= UPG[k].max)).length;
}
const ACH_DEFS = [
  { id: 'earn1k', ic: '💵', n: bi('Pierwsza wypłata', 'First paycheck'), d: bi('Zarób łącznie 1 000 zł', 'Earn 1,000 zł in total'), goal: 1000, fmt: 'money', v: () => SAVE.stats.earned | 0 },
  { id: 'earn10k', ic: '💰', n: bi('Gruby portfel', 'Fat wallet'), d: bi('Zarób łącznie 10 000 zł', 'Earn 10,000 zł in total'), goal: 10000, fmt: 'money', v: () => SAVE.stats.earned | 0 },
  { id: 'earn100k', ic: '🏦', n: bi('Tarnobrzeski biznesmen', 'Tarnobrzeg businessman'), d: bi('Zarób łącznie 100 000 zł', 'Earn 100,000 zł in total'), goal: 100000, fmt: 'money', v: () => SAVE.stats.earned | 0 },
  { id: 'story5', ic: '📖', n: bi('Pięć historii', 'Five stories'), d: bi('Ukończ 5 misji fabularnych', 'Finish 5 story missions'), goal: 5, v: () => storyDoneCount() },
  { id: 'final', ic: '🏆', n: bi('Legenda Tarnobrzega', 'Legend of Tarnobrzeg'), d: bi('Ukończ finałową misję', 'Finish the final mission'), goal: 1, v: () => (SAVE.done.final ? 1 : 0) },
  { id: 'side', ic: '📋', n: bi('Zleceniobiorca', 'Contractor'), d: bi('Ukończ wszystkie misje poboczne', 'Finish every side mission'), goal: () => achSideTotal(), v: () => achSideCount() },
  { id: 'jobs10', ic: '🗺️', n: bi('Kurier miasta', 'City courier'), d: bi('Wykonaj 10 zleceń z generatora', 'Complete 10 generated jobs'), goal: 10, v: () => SAVE.stats.jobs | 0 },
  { id: 'jobs50', ic: '🚚', n: bi('Firma transportowa', 'Haulage company'), d: bi('Wykonaj 50 zleceń z generatora', 'Complete 50 generated jobs'), goal: 50, v: () => SAVE.stats.jobs | 0 },
  { id: 'drift500', ic: '💨', n: bi('Bokiem przez miasto', 'Sideways through town'), d: bi('Uzbieraj 500 pkt w jednym drifcie', 'Score 500 pts in one drift'), goal: 500, fmt: 'pts', v: () => SAVE.stats.driftBest | 0 },
  { id: 'drift2000', ic: '🌀', n: bi('Drift master', 'Drift master'), d: bi('Uzbieraj 2 000 pkt w jednym drifcie', 'Score 2,000 pts in one drift'), goal: 2000, fmt: 'pts', v: () => SAVE.stats.driftBest | 0 },
  { id: 'jump10', ic: '🛫', n: bi('Skoczek', 'Jumper'), d: bi('Zalicz 10 skoków autem', 'Land 10 car jumps'), goal: 10, v: () => SAVE.stats.jumps | 0 },
  { id: 'jump2', ic: '🪂', n: bi('Lot w Tarnobrzegu', 'Flight over Tarnobrzeg'), d: bi('Skocz na 2 sekundy', 'Stay airborne for 2 seconds'), goal: 2, fmt: 's', v: () => +SAVE.stats.jumpBest || 0 },
  { id: 'pick50', ic: '💎', n: bi('Zbieracz', 'Collector'), d: bi('Zbierz 50 znajdziek', 'Pick up 50 cash drops'), goal: 50, v: () => SAVE.stats.pickups | 0 },
  { id: 'cars3', ic: '🚗', n: bi('Kolekcjoner', 'Car collector'), d: bi('Miej 3 auta w garażu', 'Keep 3 cars in the garage'), goal: 3, v: () => SAVE.garage.cars.length },
  { id: 'tuned', ic: '🔧', n: bi('Pełny tuning', 'Fully tuned'), d: bi('Wymaksuj wszystkie ulepszenia w jednym aucie', 'Max every upgrade on one car'), goal: 1, v: () => achTunedCars() },
  { id: 'stars5', ic: '🚨', n: bi('Najbardziej poszukiwany', 'Most wanted'), d: bi('Wejdź na 5 gwiazdek', 'Reach 5 stars'), goal: 5, v: () => SAVE.stats.maxStars | 0 },
  { id: 'melee1', ic: '👊', n: bi('Pierwsza bójka', 'First fight'), d: bi('Uderz kogoś na ulicy', 'Hit someone on the street'), goal: 1, v: () => SAVE.stats.meleeHits | 0 },
  { id: 'melee5', ic: '💫', n: bi('Uliczny sędzia', 'Street judge'), d: bi('Powal 5 przechodniów', 'Knock down 5 pedestrians'), goal: 5, v: () => SAVE.stats.meleeDown | 0 },
];
const ACH = { first: true, at: 0 };

function achGoal(def) { return typeof def.goal === 'function' ? Math.max(1, def.goal()) : def.goal; }
function achValue(def) { try { return Math.max(0, def.v() | 0); } catch (e) { return 0; } }
function achFmt(def, v) {
  if (def.fmt === 'money') return Math.round(v) + ' zł';
  if (def.fmt === 's') return v.toFixed(1) + ' s';
  if (def.fmt === 'pts') return Math.round(v) + txt(' pkt', ' pts');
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
    const show = () => {
      if (typeof G !== 'undefined' && G.started && !G.paused) {
        banner(txt('OSIĄGNIĘCIE', 'ACHIEVEMENT') + '\n' + names, 'pass', 2400);
        const b = $('banner'); if (b && typeof MELEE !== 'undefined' && (MELEE.atk || MELEE.comboT > 0)) b.classList.add('aside');
      } else toast(txt('🏆 Osiągnięcie: ', '🏆 Achievement: ') + names, 2400);
    };
    if (typeof MELEE !== 'undefined' && (MELEE.atk || MELEE.freeze > 0)) setTimeout(show, 700);
    else show();
  }
}
function renderAch() {
  const list = $('achList'), stats = $('achStats'), prog = $('achProg');
  if (!list || !stats) return;
  if (prog) prog.textContent = txt('Odblokowane: ', 'Unlocked: ') + achUnlocked() + ' / ' + ACH_DEFS.length;
  list.innerHTML = '';
  for (const def of ACH_DEFS) {
    const goal = achGoal(def), val = achValue(def), on = !!(SAVE.ach && SAVE.ach[def.id]);
    const item = document.createElement('div'); item.className = 'achItem' + (on ? ' on' : '');
    const ic = document.createElement('div'); ic.className = 'ic'; ic.textContent = on ? def.ic : '🔒'; item.appendChild(ic);
    const txt = document.createElement('div');
    const b = document.createElement('b'); b.textContent = def.n; txt.appendChild(b);
    const small = document.createElement('small'); small.textContent = def.d; txt.appendChild(small);
    const pr = document.createElement('div'); pr.className = 'prog';
    pr.textContent = on ? txt('✓ zdobyte', '✓ earned') : achFmt(def, Math.min(val, goal)) + ' / ' + achFmt(def, goal);
    txt.appendChild(pr); item.appendChild(txt);
    list.appendChild(item);
  }
  const best = SAVE.best || {};
  const rows = [
    [txt('Portfel', 'Wallet'), SAVE.money + ' zł'],
    [txt('Zarobione łącznie', 'Earned in total'), (SAVE.stats.earned | 0) + ' zł'],
    [txt('Misje fabularne', 'Story missions'), storyDoneCount() + ' / 5'],
    [txt('Misje poboczne', 'Side missions'), achSideCount() + ' / ' + achSideTotal()],
    [txt('Zlecenia z generatora', 'Generated jobs'), (SAVE.stats.jobs | 0) + ''],
    [txt('Najlepszy drift', 'Best drift'), (SAVE.stats.driftBest | 0) + txt(' pkt', ' pts')],
    [txt('Skoki / najlepszy', 'Jumps / best'), (SAVE.stats.jumps | 0) + ' · ' + (+SAVE.stats.jumpBest || 0).toFixed(1) + ' s'],
    [txt('Znajdźki', 'Pickups'), (SAVE.stats.pickups | 0) + ''],
    [txt('Auta w garażu', 'Cars in the garage'), SAVE.garage.cars.length + ' / ' + GAR_CAP],
    [txt('Najwyższe poszukiwanie', 'Highest wanted level'), (SAVE.stats.maxStars | 0) + ' ★'],
    [txt('Rekordy zleceń', 'Job records'), Object.keys(best).length ? Object.keys(best).length + txt(' zapisanych czasów', ' saved times') : txt('brak', 'none')],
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
