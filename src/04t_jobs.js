// ======================= GENERATOR ZLECEŃ (ulice z OSM) =======================
// Losowe kursy układane na prawdziwych, nazwanych ulicach Tarnobrzegu z danych OSM.
// Zlecenia uruchamiają zwykły silnik misji, więc mają GPS, znacznik, panel celu i zegar.
const JOBS = { offers: [], pts: null, seq: 0 };
const JOB_KINDS = [
  { id: 'paczka', ic: '📦', label: bi('Paczka', 'Package'), what: bi('paczkę', 'the package'), who: bi('Punkt odbioru', 'Pickup point'), col: '#45b65a', mul: 1, timeMul: 1, car: false,
    pick: bi('Paczka odebrana. Zawieź ją pod wskazany adres.', 'Package collected. Take it to the address.') },
  { id: 'pilne', ic: '⚡', label: bi('Ekspres', 'Express'), what: bi('przesyłkę ekspresową', 'the express parcel'), who: bi('Kurier ekspresowy', 'Express courier'), col: '#ffd21f', mul: 1.5, timeMul: 0.65, car: true,
    pick: bi('Ekspres odebrany – klient czeka, nie ma chwili do stracenia!', 'Express collected – the client is waiting, not a second to lose!') },
  { id: 'taxi', ic: '🚕', label: bi('Kurs', 'Fare'), what: bi('pasażera', 'the passenger'), who: bi('Pasażer', 'Passenger'), col: '#f6c431', mul: 1.2, timeMul: 0.9, car: true,
    pick: bi('Pasażer wsiadł. Jedź spokojnie, ale bez ociągania.', 'The passenger is in. Drive smoothly, but do not dawdle.') },
];
function jobStreet(name) {
  if (!name) return 'nieznana ulica';
  return /^(ul\.|al\.|aleja|plac|pl\.|rondo|rynek|os\.|osiedle|park)\b/i.test(name) ? name : 'ul. ' + name;
}
function jobTitle(off) { return off.kind.ic + ' ' + off.kind.label + ' · ' + visStreet(off.drop.name); }
function jobWho(off) { return off.kind.who + ' · ' + visStreet(off.pickup.name); }
function jobDesc(off) {
  return txt('Odbierz ', 'Pick up ') + off.kind.what + txt(' na ', ' on ') + visStreet(off.pickup.name) + txt(' i zawieź na ', ' and take it to ') + visStreet(off.drop.name) + '. ' +
    (off.kind.car ? txt('Potrzebujesz auta. ', 'You need a car. ') : '') + txt('Czas: ', 'Time: ') + fmtT(off.limit).slice(0, 5) + txt(', nagroda ', ', pay ') + off.pay + ' zł.';
}
function jobPoints() {
  if (JOBS.pts) return JOBS.pts;
  const out = [];
  if (typeof W === 'undefined' || !W.roads) return (JOBS.pts = out);
  for (const r of W.roads) {
    if (!r.drivable || !r.name || !r.pts || r.pts.length < 4) continue;
    const name = jobStreet(r.name);
    let acc = 999, lx = r.pts[0], lz = r.pts[1];
    out.push({ x: lx, z: lz, name });
    for (let i = 2; i < r.pts.length; i += 2) {
      const x = r.pts[i], z = r.pts[i + 1];
      acc += Math.hypot(x - lx, z - lz); lx = x; lz = z;
      if (acc >= 110) { out.push({ x, z, name }); acc = 0; }
    }
    if (out.length > 3200) break;
  }
  JOBS.pts = out;
  return out;
}
function jobPick(fx, fz, minD, maxD) {
  const pts = jobPoints(); if (!pts.length) return null;
  const fits = [];
  let far = null, farD = -1;
  for (let k = 0; k < 220; k++) {
    const p = pts[(Math.random() * pts.length) | 0];
    const d = Math.hypot(p.x - fx, p.z - fz);
    if (d < minD || d > maxD) continue;
    if (fits.length < 24) fits.push(p);
    if (d > farD) { farD = d; far = p; }
  }
  const p = fits.length ? fits[(Math.random() * fits.length) | 0] : far;
  if (!p) return null;
  const s = roadSpot(p.x, p.z, 80);
  return { x: s.x, z: s.z, name: p.name };
}
function jobNearestStreet(x, z) {
  const pts = jobPoints(); if (!pts.length) return null;
  let best = null, bd = Infinity;
  for (const p of pts) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
  if (!best) return null;
  const s = roadSpot(best.x, best.z, 80);
  return { x: s.x, z: s.z, name: best.name };
}
function makeJob() {
  const f = focusXZ();
  const pick = jobPick(f.x, f.z, 80, 520) || jobNearestStreet(f.x, f.z);
  const drop = jobPick(pick.x, pick.z, 280, 1800) || jobPick(pick.x, pick.z, 0, 4000);
  if (!pick || !drop) return null;
  const dist = Math.hypot(drop.x - pick.x, drop.z - pick.z);
  const kind = JOB_KINDS[(Math.random() * JOB_KINDS.length) | 0];
  const limit = Math.max(80, Math.round(legBudget(pick.x, pick.z, drop.x, drop.z) * kind.timeMul));
  const pay = Math.max(90, Math.round((70 + dist * 0.085) * kind.mul));
  JOBS.seq++;
  return {
    uid: 'j' + JOBS.seq, kind, pickup: pick, drop, pay, limit, car: kind.car, col: kind.col, what: kind.what,
    name: kind.ic + ' ' + kind.label + ' · ' + drop.name,
    who: kind.who + ' · ' + pick.name,
    desc: '',
  };
}
function jobOffers(reset) {
  if (reset || !JOBS.offers.length || JOBS.offers.some((o) => !o)) {
    JOBS.offers = [];
    for (let i = 0; i < 3; i++) { const o = makeJob(); if (o) JOBS.offers.push(o); }
  }
  return JOBS.offers;
}
function jobMission(off) {
  return {
    id: 'zlecenie', name: off.name, who: off.who, side: true, reward: off.pay, col: off.col, text: off.desc, giver: null,
    start(m) { m.stage = 0; m.pickup = off.pickup; m.drop = off.drop; m.limit = off.limit; },
    update(m) {
      if (m.stage === 0) {
        m.target = m.pickup;
        m.name = jobTitle(off);
        m.obj = (off.car && G.mode !== 'car' ? txt('Wsiądź do auta · ', 'Get in a car · ') : '') + txt('Odbierz ', 'Pick up ') + off.what + ' · ' + visStreet(off.pickup.name);
        if (at(m.pickup, 11, 6) && (!off.car || G.mode === 'car')) {
          m.stage = 1; m.t = m.limit;
          toast(off.kind.pick, 2400);
        }
        return;
      }
      if (m.t <= 0) return txt('Czas minął – zlecenie przepadło', 'Time is up – the job is lost');
      m.target = m.drop;
      m.name = jobTitle(off);
      m.obj = txt('Zawieź ', 'Deliver ') + off.what + ' · ' + visStreet(off.drop.name) + (G.mode === 'car' ? '' : txt(' · wsiądź do auta', ' · get in a car'));
      if (G.mode === 'car' && at(m.drop, 14, 6)) {
        SAVE.stats.jobs = (SAVE.stats.jobs | 0) + 1; saveGame();
        return 'win';
      }
    },
  };
}
function jobAccept(off) {
  if (!off || MIS.active) return false;
  const i = JOBS.offers.indexOf(off);
  if (i >= 0) JOBS.offers[i] = makeJob();
  if (off.car && G.mode !== 'car') toast(txt('To zlecenie wymaga auta – weź swoje z garażu albo porwij z ulicy', 'This job needs a car – take yours from the garage or carjack one'), 2600);
  SAVE.claimed.zlecenie = false;
  if (typeof closeJournal === 'function') closeJournal();
  missionStart(jobMission(off));
  return true;
}
function renderJobsTab(body) {
  const info = document.createElement('div'); info.className = 'jNow';
  if (MIS.active) info.textContent = txt('Najpierw dokończ aktywną misję: ', 'Finish the active mission first: ') + (MIS.active.name || MIS.active.id) + '.';
  else info.textContent = txt('Zlecenia powstają z prawdziwych ulic Tarnobrzegu (OpenStreetMap). Po przyjęciu nowe oferty pojawią się od razu.', 'Jobs are built from real Tarnobrzeg streets (OpenStreetMap). After you accept one, new offers show up right away.');
  body.appendChild(info);
  const offers = jobOffers();
  if (!offers.length) {
    const e = document.createElement('div'); e.className = 'jEmpty';
    e.textContent = txt('Brak zleceń – spróbuj ponownie po wczytaniu mapy.', 'No jobs yet – try again after the map has loaded.');
    body.appendChild(e); return;
  }
  for (const off of offers) {
    const card = document.createElement('div'); card.className = 'jCard';
    const h = document.createElement('b'); h.textContent = jobTitle(off); card.appendChild(h);
    const who = document.createElement('div'); who.className = 'jWho'; who.textContent = jobWho(off); card.appendChild(who);
    const pay = document.createElement('div'); pay.className = 'jPay'; pay.textContent = txt('Nagroda: ', 'Reward: ') + off.pay + txt(' zł · czas ', ' zł · time ') + fmtT(off.limit).slice(0, 5); card.appendChild(pay);
    const p = document.createElement('p'); p.textContent = jobDesc(off); card.appendChild(p);
    const btns = document.createElement('div'); btns.className = 'jBtns';
    const go = document.createElement('button'); go.type = 'button'; go.textContent = txt('Przyjmij zlecenie', 'Accept job');
    go.disabled = !!MIS.active;
    go.onclick = () => jobAccept(off);
    btns.appendChild(go); card.appendChild(btns);
    body.appendChild(card);
  }
  const more = document.createElement('button'); more.type = 'button'; more.textContent = txt('Nowe zlecenia', 'New jobs');
  more.onclick = () => { jobOffers(true); if (typeof renderJournal === 'function') renderJournal(); };
  body.appendChild(more);
}
