
// ======================= MISSIONS =======================
const MIS = { list: [], active: null, dlg: null, tgt: null, events: [], started: 0 };
function misPlace(x, z, r = 1.2) { const [fx, fz] = findFree(x, z, r); return { x: fx, z: fz }; }
function roadSpot(x, z, maxR = 200) { const rp = nearestRoadPoint(x, z, true, maxR); if (!rp) return { x, z, h: 0 }; const nx = -Math.cos(rp.h), nz = Math.sin(rp.h), off = Math.max(0, rp.road.width / 2 - 1.3); return { x: rp.x + nx * off, z: rp.z + nz * off, h: rp.h }; }
function misCar(color, spot, opts) {
  const [x, z] = findFree(spot.x, spot.z, 2.2); const c = new Car(scene, color, x, z, spot.h || 0, opts || {}); c.mission = true; cars.push(c);
  c.headMat.emissiveIntensity = G.night ? 2.5 : 0.2; c.tailMat.emissiveIntensity = G.night ? 1.5 : 0.3; return c;
}
function misDropCar(c) { if (!c || c === activeCar) { if (c) c.mission = false; return; } const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); scene.remove(c.g); }
function inCar(c) { return G.mode === 'car' && activeCar === c; }
function at(t, r, maxV = 99) { const f = focusXZ(); return Math.hypot(f.x - t.x, f.z - t.z) < r && (G.mode === 'foot' || activeCar.speed < maxV); }
function randomAddress(cx, cz, rMin, rMax) {
  for (let k = 0; k < 40; k++) { const b = W.buildings[Math.floor(Math.random() * W.buildings.length)]; const x = b.cx, z = b.cz; const d = Math.hypot(x - cx, z - cz); if (d < rMin || d > rMax) continue; const s = roadSpot(x, z, 60); if (Math.hypot(s.x - x, s.z - z) > 45) continue; return { x: s.x, z: s.z }; }
  return roadSpot(cx + rMin, cz);
}
const TAXI_STOPS = [
  { name: bi('Zamek w Dzikowie', 'Dzików Castle'), x: 300, z: -575 }, { name: bi('Szpital Wojewódzki', 'Provincial Hospital'), x: -68, z: 776 },
  { name: bi('Dworzec PKS', 'Bus station'), x: -365, z: 933 }, { name: bi('Stacja kolejowa', 'Railway station'), x: 478, z: 162 },
  { name: bi('Osiedle Serbinów', 'Serbinów estate'), x: 1216, z: -49 }, { name: bi('Kościół św. Barbary', 'St. Barbara’s Church'), x: 973, z: 880 },
  { name: bi('Plac Targowy', 'Market Square'), x: 1439, z: 240 }, { name: bi('Stadion Miejski', 'City Stadium'), x: -290, z: 700 },
  { name: bi('Urząd Miasta', 'City Hall'), x: -87, z: 370 },
];
const DROP_STOPS = [
  { name: bi('Muzeum Siarki', 'Sulphur Museum'), x: 789, z: -1258 }, { name: 'Serbinów', x: 1216, z: -49 },
  { name: bi('Kościół św. Barbary', 'St. Barbara’s Church'), x: 973, z: 880 }, { name: bi('Stacja kolejowa', 'Railway station'), x: 478, z: 162 },
  { name: bi('Rynek', 'Market Square'), x: -7, z: 10 }, { name: bi('Szpital Wojewódzki', 'Provincial Hospital'), x: -68, z: 776 },
  { name: bi('Urząd Miasta', 'City Hall'), x: -87, z: 370 },
];
function pickNamed(list, n, ax, az) {
  const pool = list.filter((s) => Math.hypot(s.x - ax, s.z - az) > 160);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  return pool.slice(0, n);
}
function legBudget(x1, z1, x2, z2) {
  let len = Math.hypot(x2 - x1, z2 - z1) * 1.5;
  const a = nearestNode(x1, z1, 280), b = nearestNode(x2, z2, 280);
  if (a >= 0 && b >= 0) {
    const path = astar(a, b, 12000);
    if (path) {
      const pts = pathPoints(path); let L = 0, lx = TR.nodes[a].x, lz = TR.nodes[a].z;
      for (let i = 0; i < pts.length; i += 2) { L += Math.hypot(pts[i] - lx, pts[i + 1] - lz); lx = pts[i]; lz = pts[i + 1]; }
      if (L > 30) len = L;
    }
  }
  return Math.round(Math.min(340, Math.max(120, len / 8 + 50)));
}
function haulBudget(x1, z1, x2, z2) {
  let len = Math.hypot(x2 - x1, z2 - z1) * 1.55;
  const a = nearestNode(x1, z1, 320), b = nearestNode(x2, z2, 320);
  if (a >= 0 && b >= 0) {
    const path = astar(a, b, 16000);
    if (path) {
      const pts = pathPoints(path); let L = 0, lx = TR.nodes[a].x, lz = TR.nodes[a].z;
      for (let i = 0; i < pts.length; i += 2) { L += Math.hypot(pts[i] - lx, pts[i + 1] - lz); lx = pts[i]; lz = pts[i + 1]; }
      if (L > 40) len = L;
    }
  }
  return Math.round(Math.min(720, Math.max(200, len / 11 + 90)));
}
function misSay(line) { toast(line, 2400); }
function chainCheckpoints(anchors, spacing) {
  const cps = []; let prev = null;
  for (const a of anchors) {
    const n = nearestNode(a[0], a[1], 380); if (n < 0) continue;
    if (prev == null) { prev = n; cps.push({ x: TR.nodes[n].x, z: TR.nodes[n].z, name: a[2] || '' }); continue; }
    const path = astar(prev, n, 12000);
    if (path) {
      const pts = pathPoints(path); let acc = 999, lx = TR.nodes[prev].x, lz = TR.nodes[prev].z;
      for (let i = 0; i < pts.length; i += 2) {
        acc += Math.hypot(pts[i] - lx, pts[i + 1] - lz); lx = pts[i]; lz = pts[i + 1];
        if (acc >= spacing) { cps.push({ x: lx, z: lz }); acc = 0; }
      }
    }
    cps.push({ x: TR.nodes[n].x, z: TR.nodes[n].z, name: a[2] || '' }); prev = n;
  }
  const out = [];
  for (const c of cps) { if (out.length && Math.hypot(out[out.length - 1].x - c.x, out[out.length - 1].z - c.z) < 28) { if (c.name) out[out.length - 1].name = c.name; continue; } out.push(c); }
  return out;
}
function beginNamedLeg(m) {
  const d = m.stops[m.leg]; m.dest = roadSpot(d.x, d.z, 120);
  const from = m.car || focusXZ(); m.t = legBudget(from.x, from.z, m.dest.x, m.dest.z);
}
const MDEF = [
  { id: 'taxi', name: bi('Taryfa do Dzikowa', 'Fare to Dzików'), giver: [-7, 10], who: bi('Pan Zdzisiek, taksówkarz', 'Mr. Zdzisiek, cabbie'), reward: 150, col: '#ffd21f',
    text: bi('Siemano! Mój kumpel spóźni się na wesele na zamku w Dzikowie. Weź moją taryfę i zawieź go tam w 2,5 minuty. Tylko nie porysuj lakieru!', 'Hey! My buddy is going to be late for a wedding at Dzików Castle. Take my cab and get him there in two and a half minutes. And do not scratch the paint!'),
    start(m) { m.car = misCar(0xffd21f, roadSpot(m.gx + 8, m.gz + 4), { kind: 'taxi' }); m.stage = 0; m.dest = roadSpot(300, -575); },
    update(m) {
      if (m.car.wrecked) return bi('Taksówka rozbita', 'The taxi is wrecked');
      if (m.stage === 0) { m.target = m.car; m.obj = bi('Wsiądź do taksówki', 'Get in the taxi'); if (inCar(m.car)) { m.stage = 1; m.t = 150; toast(bi('Pasażer: „Na zamek, szefie, i to migiem!”', 'Passenger: “The castle, chief, and step on it!”'), 2600); } return; }
      m.target = m.dest; m.obj = bi('Zawieź pasażera do Zamku w Dzikowie', 'Drive the passenger to Dzików Castle'); if (m.t <= 0) return bi('Za wolno – pasażer spóźnił się na wesele', 'Too slow – the passenger missed the wedding');
      if (!inCar(m.car)) m.obj = bi('Wróć do taksówki!', 'Get back in the taxi!');
      else if (at(m.dest, 12, 4)) return 'win';
    }, bonus: (m) => Math.round(Math.max(0, m.t)) },
  { id: 'groom', name: bi('Pan młody na czas', 'Groom on Time'), giver: [-5, 92], face: 3.14, who: bi('Barber z IdeCut', 'Barber from IdeCut'), where: bi('IdeCut Barber Shop, pl. Głowackiego 30', 'IdeCut Barber Shop, 30 Głowacki Square'), reward: 300, col: '#2fd0ff',
    steps: [bi('Podejdź do barbera przed salonem IdeCut przy Rynku.', 'Talk to the barber outside the IdeCut salon by the Market Square.'), bi('Wsiądź do białego auta ślubnego przy salonie (albo podjedź własnym) – pan młody wsiądzie sam.', 'Get into the white wedding car by the salon (or bring your own) – the groom will get in himself.'), bi('Zawieź go nad Jezioro Tarnobrzeskie na sesję zdjęciową, zanim fotograf straci cierpliwość.', 'Drive him to Tarnobrzeg Lake for the photo shoot before the photographer loses patience.'), bi('Na śniegu hamuj wcześniej – garnitur ma dojechać czysty.', 'On snow, brake earlier – the suit has to arrive clean.')],
    text: bi('Cześć! Pan młody właśnie wyszedł z fotela, fryzura jak z okładki, a fotograf czeka nad jeziorem. Białe auto ślubne czeka przy salonie – wsiądź, zgarnij go i zawieź na sesję. Tylko ostrożnie na zakrętach – lakier do włosów to nie pas bezpieczeństwa!', 'Hi! The groom just got out of the chair, hair like a magazine cover, and the photographer is waiting at the lake. The white wedding car is waiting by the salon – get in, pick him up and drive him to the shoot. Easy on the corners – hairspray is not a seatbelt!'),
    start(m) {
      m.dest = roadSpot(-1798, 2363, 160);
      m.limit = Math.round(Math.min(720, Math.max(300, haulBudget(m.gx, m.gz, m.dest.x, m.dest.z) * 1.15)));
      m.stage = 0; m.aboard = false; m.photoT = 0;
      m.wedCar = misCar(0xf4f1ea, { x: m.gx - 11, z: m.gz + 4, h: 1.57 }, { model: 'sedan' });
      const rib1 = box(0.5, 0.06, 1.6, 0xd2452f, 0, 0.95, 1.5); rib1.rotation.x = 0.5; m.wedCar.g.add(rib1);
      const rib2 = box(0.5, 0.06, 1.6, 0xd2452f, 0, 0.95, 1.5); rib2.rotation.x = -0.5; rib2.rotation.y = 0.6; m.wedCar.g.add(rib2);
      const gp = misPlace(m.gx + 2.2, m.gz - 1.5, 0.8);
      m.groom = makeWalker({ shirt: 0x1c2433, pants: 0x1c2433, jacket: 0x232c40, hairStyle: 'short', hair: 0x241a12, accent: 0xf4f1ea });
      m.groom.position.set(gp.x, groundH(gp.x, gp.z), gp.z); m.groom.rotation.y = 3.14;
      const bow = box(0.22, 0.09, 0.05, 0xb02040, 0, 1.52, 0.19); m.groom.userData.body.add(bow);
      const lab = labelSprite(txt('Pan młody', 'Groom'), '#2fd0ff', 3.4); lab.position.y = 2.6; m.groom.add(lab);
      scene.add(m.groom);
      const pp = misPlace(m.dest.x + 6, m.dest.z + 4, 0.8);
      m.photo = makeWalker({ shirt: 0xe86fa0, pants: 0x2c3e66, hairStyle: 'pony', bag: 0x2a211c });
      m.photo.position.set(pp.x, groundH(pp.x, pp.z), pp.z); m.photo.visible = false;
      const plab = labelSprite(txt('Fotograf', 'Photographer'), '#e86fa0', 3.6); plab.position.y = 2.6; m.photo.add(plab);
      scene.add(m.photo);
    },
    update(m, dt) {
      const f = focusXZ();
      if (m.stage === 0) {
        const inAnyCar = G.mode === 'car' && activeCar && !activeCar.wrecked && !activeCar.scooter;
        m.target = inAnyCar ? { x: m.groom.position.x, z: m.groom.position.z } : m.wedCar;
        if (!inAnyCar) { m.obj = bi('Wsiądź do białego auta ślubnego przy IdeCut – pan młody czeka', 'Get into the white wedding car by IdeCut – the groom is waiting'); animateWalker(m.groom, 0, dt, false); return; }
        const d = Math.hypot(f.x - m.groom.position.x, f.z - m.groom.position.z);
        if (d > 32 || Math.abs(activeCar.speed) > 3) { m.obj = bi('Zatrzymaj się przy panu młodym pod salonem', 'Stop next to the groom outside the salon'); animateWalker(m.groom, 0, dt, false); return; }
        m.obj = bi('Pan młody wsiada…', 'The groom is getting in…');
        const tx = activeCar.x + Math.cos(activeCar.h) * 1.1, tz = activeCar.z - Math.sin(activeCar.h) * 1.1;
        const gd = Math.hypot(tx - m.groom.position.x, tz - m.groom.position.z);
        if (gd > 0.7) {
          const sp = 4.6 * dt; m.groom.position.x += (tx - m.groom.position.x) / gd * Math.min(sp, gd); m.groom.position.z += (tz - m.groom.position.z) / gd * Math.min(sp, gd);
          m.groom.position.y = groundH(m.groom.position.x, m.groom.position.z);
          m.groom.rotation.y = Math.atan2(tx - m.groom.position.x, tz - m.groom.position.z);
          animateWalker(m.groom, 4.6, dt, false); return;
        }
        m.car = activeCar; m.keepCar = true; if (m.wedCar && m.wedCar !== activeCar) m.wedCar.mission = false; m.aboard = true; m.stage = 1; m.t = m.limit;
        activeCar.g.add(m.groom); m.groom.position.set(0.42, 0.18, 0.1); m.groom.rotation.set(0, 0, 0);
        const u = m.groom.userData; u.legL.rotation.x = -1.35; u.legR.rotation.x = -1.35; u.armL.rotation.x = -0.4; u.armR.rotation.x = -0.4; u.body.position.y = 0;
        toast(bi('Pan młody: „Tylko nie zepsuj mi fryzury. Jezioro, proszę!”', 'Groom: “Just don’t ruin the hair. The lake, please!”'), 2600);
        return;
      }
      if (m.stage === 1) {
        if (m.t <= 0) return bi('Fotograf zwinął statyw – sesja przepadła', 'The photographer packed up – the shoot is off');
        m.target = m.dest;
        const driving = G.mode === 'car' && activeCar === m.car;
        m.obj = driving ? bi('Zawieź pana młodego nad Jezioro Tarnobrzeskie', 'Drive the groom to Tarnobrzeg Lake') : bi('Wróć do auta z panem młodym!', 'Get back to the car with the groom!');
        if (driving && at(m.dest, 14, 4)) {
          m.stage = 2; m.photoT = 3.2; m.photo.visible = true;
          scene.add(m.groom);
          const gp = misPlace(m.dest.x + 3, m.dest.z + 2, 0.8);
          m.groom.position.set(gp.x, groundH(gp.x, gp.z), gp.z); m.groom.rotation.y = Math.atan2(m.photo.position.x - gp.x, m.photo.position.z - gp.z);
          const u = m.groom.userData; u.legL.rotation.x = 0; u.legR.rotation.x = 0; u.armL.rotation.x = 0; u.armR.rotation.x = -0.9;
          m.photo.rotation.y = Math.atan2(gp.x - m.photo.position.x, gp.z - m.photo.position.z);
          toast(bi('Fotograf: „Jest pan młody! Uśmiech, światło jest idealne!”', 'Photographer: “The groom is here! Smile, the light is perfect!”'), 2600);
        }
        return;
      }
      m.target = null; m.obj = bi('Sesja zdjęciowa nad jeziorem…', 'Photo shoot at the lake…');
      m.photoT -= dt; animateWalker(m.groom, 0, dt, false); animateWalker(m.photo, 0, dt, false);
      if (m.photoT <= 0) { toast(bi('Pan młody: „Fryzura przetrwała. Barber będzie dumny!”', 'Groom: “The hair survived. The barber will be proud!”'), 2400); return 'win'; }
    },
    cleanup(m) {
      for (const w of [m.groom, m.photo]) if (w) { if (w.parent) w.parent.remove(w); }
      m.groom = null; m.photo = null;
    }, bonus: (m) => Math.round(Math.min(90, Math.max(0, m.t || 0) / 5)) },
  { id: 'race', name: bi('Wyścig uliczny', 'Street race'), giver: [-87, 370], who: bi('Kuba „Turbo”', 'Kuba “Turbo”'), reward: 250, col: '#ff3b3b',
    text: bi('Ej, ty! Wyścig uliczny: spod Urzędu, przez dworzec kolejowy, aż na Serbinów. Kto przyjedzie ostatni, ten stawia kebaba!', 'Hey, you! Street race: from City Hall, through the railway station, out to Serbinów. Last one there buys the kebab!'),
    start(m) {
      const s = roadSpot(m.gx, m.gz); m.car = misCar(0xe8503a, s);
      const n0 = nearestNode(s.x, s.z), n1 = nearestNode(478, 162), n2 = nearestNode(1216, -49);
      const p1 = astar(n0, n1) || [n0, n1], p2 = astar(n1, n2) || [n1, n2]; const pts = pathPoints(p1.concat(p2.slice(1)));
      m.cps = []; let acc = 0; let lx = s.x, lz = s.z;
      for (let i = 0; i < pts.length; i += 2) { acc += Math.hypot(pts[i] - lx, pts[i + 1] - lz); lx = pts[i]; lz = pts[i + 1]; if (acc > 140 || i >= pts.length - 2) { m.cps.push({ x: pts[i], z: pts[i + 1] }); acc = 0; } }
      m.path = pts; m.i = 0; m.stage = 0; m.rivals = [];
      const fwd = Math.atan2(pts[2] - s.x, pts[3] - s.z) || s.h;
      for (const [k, c] of [[1, 0x3d8fe0], [2, 0x45b65a]]) { const r = misCar(c, { x: s.x - Math.sin(fwd) * 7 * k, z: s.z - Math.cos(fwd) * 7 * k, h: fwd }); r.rv = { pi: 0, cp: 0, stuck: 0, rev: 0, skill: 0.86 + k * 0.03 }; m.rivals.push(r); }
      m.car.h = fwd; m.car.sync();
    },
    update(m, dt) {
      if (m.stage === 0) { m.target = m.car; m.obj = bi('Wsiądź do czerwonego auta na starcie', 'Get in the red car at the start'); if (inCar(m.car)) { m.stage = 1; m.count = 3.5; } return; }
      if (m.stage === 1) { m.count -= dt; m.obj = bi('Start za ', 'Starts in ') + Math.max(1, Math.ceil(m.count - 0.5)); m.target = m.cps[0]; if (m.count <= 0.5) { m.stage = 2; banner('START!', 'go', 900); m.t0 = performance.now(); } return; }
      for (const r of m.rivals) rivalDrive(r, m, dt);
      const c = m.cps[m.i]; m.target = c; let pos = 1; for (const r of m.rivals) if (r.rv.cp > m.i || (r.rv.cp === m.i && Math.hypot(r.x - c.x, r.z - c.z) < Math.hypot(focusXZ().x - c.x, focusXZ().z - c.z))) pos++;
      m.obj = 'Checkpoint ' + (m.i + 1) + '/' + m.cps.length + bi(' · miejsce ', ' · place ') + pos + '/3';
      if (at(c, 11)) { m.i++; if (m.i >= m.cps.length) { const first = m.rivals.every((r) => r.rv.cp < m.cps.length); return first ? 'win' : bi('Kuba: „Kebab na ciebie!” – przegrałeś wyścig', 'Kuba: “Kebab’s on you!” – you lost the race'); } }
      if (m.rivals.some((r) => r.rv.cp >= m.cps.length) && m.i < m.cps.length - 1 && !m.warned) { m.warned = true; toast(bi('Rywal już na mecie!', 'A rival is already at the finish!'), 1500); }
      if ((performance.now() - m.t0) / 1000 > 300) return bi('Za długo!', 'Too long!');
    }, cleanup(m) { for (const r of m.rivals || []) misDropCar(r); } },
  { id: 'escape', name: bi('Ucieczka spod PKS', 'Escape from the bus station'), giver: [-365, 933], who: bi('Tajemniczy Gość', 'Mysterious Stranger'), reward: 300, col: '#a66bd0',
    text: bi('Psst… Gliny szukają kogoś w twojej kurtce. Wsiadaj w co chcesz i zgub ich w trzy minuty, a odpalę ci 300 zł. Lakiernia też się liczy!', 'Psst… The cops are looking for someone in a jacket like yours. Get in whatever you want, lose them in three minutes, and I’ll pay you 300 zł. A paint shop counts too!'),
    start(m) { m.t = 180; setStars(3, bi('misja', 'a mission')); },
    update(m) { m.target = null; m.obj = bi('Zgub pościg (★★★)', 'Lose the chase (★★★)'); if (WANT.stars === 0 && m.t < 179) return 'win'; if (m.t <= 0) return bi('Nie zdążyłeś zgubić policji', 'You did not lose the police in time'); } },
  { id: 'steal', name: bi('Zgarnij auto prezesa', 'Snatch the boss’s car'), giver: [1216, -49], who: bi('Mietek z Serbinowa', 'Mietek from Serbinów'), reward: 350, col: '#e6b422',
    text: bi('Na osiedlu stoi złote auto prezesa. Zgarnij je i dowieź do Warsztatu. Policja się kapnie – a każda rysa to mniej kasy!', 'The boss’s gold car is sitting on the estate. Snatch it and deliver it to the Workshop. The police will notice – and every scratch means less cash!'),
    start(m) { const a = randomAddress(m.gx, m.gz, 160, 320); m.car = misCar(0xe6b422, roadSpot(a.x, a.z)); m.stage = 0; m.dest = roadSpot(1081 + 28, 471 - 10, 80); },
    update(m) {
      if (m.car.wrecked) return bi('Złote auto spłonęło', 'The gold car burned');
      if (m.stage === 0) { m.target = m.car; m.obj = bi('Ukradnij złote auto', 'Steal the gold car'); if (inCar(m.car)) { m.stage = 1; setStars(Math.max(2, WANT.stars), bi('kradzież auta prezesa', 'stealing the boss’s car')); } return; }
      m.target = m.dest; m.obj = inCar(m.car) ? bi('Dowieź auto do Warsztatu (stan ', 'Deliver the car to the Workshop (condition ') + Math.round(m.car.hp) + '%)' : bi('Wróć do złotego auta!', 'Get back to the gold car!');
      if (inCar(m.car) && at(m.dest, 9, 4)) return 'win';
    }, pay: (m) => Math.round(350 * Math.max(0.2, m.car.hp / 100)) },
  { id: 'offroad', name: bi('Rajd Głowackiego', 'Głowacki rally'), giver: null, who: bi('Duch Bartosza Głowackiego', 'Ghost of Bartosz Głowacki'), reward: 400, col: '#22e6ff',
    text: bi('Hej, śmiałku! Kosynierzy biegali szybciej niż ty jeździsz! Przejedź trasę off-road nad Jeziorem Tarnobrzeskim w mniej niż 4 minuty!', 'Hey, bold one! The scythemen ran faster than you drive! Finish the off-road trail above Tarnobrzeg Lake in under 4 minutes!'),
    start(m) { m.t0 = performance.now(); m.t = 300; eggGo(); },
    update(m) {
      const r = EGG.race; const cps = W.off && W.off.cpObjs;
      m.target = r.running && cps && cps[r.i] ? cps[r.i] : null;
      m.obj = bi('Rajd nad jeziorem – limit 4:00', 'Lakeside rally – limit 4:00') + (r.running ? bi(' · punkt ', ' · point ') + (r.i + 1) + '/' + (cps ? cps.length : 7) : '');
      if (r.done && r.lastAt > m.t0) return r.last < 240 ? 'win' : bi('Czas ', 'Time ') + fmtT(r.last) + bi(' – za wolno!', ' – too slow!');
      if (!r.running && !r.done) return bi('Zjechałeś z trasy', 'You left the route'); if (m.t <= 0) return bi('Koniec czasu', 'Time’s up'); } },
  { id: 'courier', name: bi('Kurier z leków', 'Medicine courier'), giver: [478, 162], who: bi('Pani Halinka ze stacji', 'Mrs. Halinka from the station'), reward: 200, col: '#45b65a',
    text: bi('Paczka z lekami dla apteki przy szpitalu! Ostrożnie, to szkło – trzy stłuczki i po lekach. Masz 2,5 minuty, kochaneczku.', 'A parcel of medicine for the pharmacy by the hospital! Careful, it’s glass – three crashes and the medicine is gone. You have two and a half minutes, dear.'),
    start(m) { m.car = misCar(0xf4f1ea, roadSpot(m.gx + 6, m.gz + 3)); m.stage = 0; m.hits = 0; m.dest = roadSpot(-165, 788); },
    update(m) {
      if (m.car.wrecked) return bi('Paczka spłonęła', 'The parcel burned');
      if (m.stage === 0) { m.target = m.car; m.obj = bi('Wsiądź do białego dostawczaka', 'Get in the white van'); if (inCar(m.car)) { m.stage = 1; m.t = 150; } return; }
      if (m.hits >= 3) return bi('Leki potłuczone!', 'The medicine is smashed!'); if (m.t <= 0) return bi('Apteka już zamknięta', 'The pharmacy is already closed');
      m.target = m.dest; m.obj = bi('Dowieź leki do apteki · stłuczki ', 'Deliver the medicine to the pharmacy · crashes ') + m.hits + '/3'; if (inCar(m.car) && at(m.dest, 10, 4)) return 'win';
    }, impact(m) { if (m.stage === 1 && inCar(m.car)) { m.hits++; toast(bi('Brzdęk! Uważaj na paczkę (', 'Clink! Watch the parcel (') + m.hits + '/3)', 1300); } } },
  { id: 'final', name: bi('Legenda Tarnobrzega', 'Legend of Tarnobrzeg'), giver: [789, -1258], who: bi('Wielki Szef z Muzeum Siarki', 'Big Boss from the Sulphur Museum'), reward: 1000, col: '#ffffff', needs: 5,
    text: bi('Ostatnia robota, młody. Cała policja w mieście będzie cię szukać. Dojedź do Zamku w Dzikowie i zgub ogon. Wtedy zostaniesz legendą Tarnobrzega!', 'Last job, kid. Every cop in town will be looking for you. Reach Dzików Castle and lose the tail. Then you become the legend of Tarnobrzeg!'),
    start(m) { m.stage = 0; m.dest = roadSpot(300, -575); setStars(4, bi('wielki skok', 'the big job')); m.t = 360; },
    update(m) {
      if (m.t <= 0) return bi('Koniec czasu', 'Time’s up');
      if (m.stage === 0) { m.target = m.dest; m.obj = bi('Dojedź do Dzikowa (★★★★)', 'Reach Dzików (★★★★)'); if (at(m.dest, 14)) { m.stage = 1; toast(bi('Teraz zgub policję!', 'Now lose the police!'), 2000); } if (WANT.stars === 0) setStars(3, bi('pościg wraca', 'the chase is back')); return; }
      m.target = null; m.obj = bi('Zgub pościg!', 'Lose the chase!'); if (WANT.stars === 0) return 'win';
    } },
  { id: 'kursy', name: bi('Kursy po mieście', 'Fares around town'), giver: [186, 154], who: bi('Pan Rysiek z postoju', 'Mr. Rysiek from the rank'), where: bi('postój przy Banku Pekao', 'rank by Bank Pekao'), reward: 180, recordPay: 40, side: true, bestKey: 'kursy', bestLow: true, col: '#f6c431',
    steps: [bi('Wsiądź do żółtej taksówki.', 'Get in the yellow taxi.'), bi('Zawieź trzech pasażerów pod prawdziwe adresy w Tarnobrzegu.', 'Drive three passengers to real addresses in Tarnobrzeg.'), bi('Każdy kurs ma własny, spokojny limit czasu.', 'Each fare has its own easy time limit.'), bi('Pełna nagroda tylko za pierwszym razem. Nowy rekord czasu daje małą premię.', 'The full reward is only the first time. A new time record pays a small bonus.')],
    text: bi('Trzy kursy, trzy adresy z miasta. Nie ścigaj się z czasem jak w Dzikowie – tu liczy się, że dowieziesz ludzi. Pierwszy raz płacę normalnie, potem tylko za pobicie rekordu.', 'Three fares, three addresses in town. Don’t race the clock like the Dzików run – here it matters that you get people there. The first time I pay in full, after that only for beating your record.'),
    start(m) { m.car = misCar(0xf6c431, roadSpot(m.gx + 6, m.gz + 3), { kind: 'taxi' }); m.stops = pickNamed(TAXI_STOPS, 3, m.gx, m.gz); m.leg = 0; m.stage = 0; m.bank = 0; m.t0 = performance.now(); },
    update(m) {
      if (!m.stops || m.stops.length < 3) return bi('Nie ma wolnych kursów', 'No fares available');
      if (m.car.wrecked) return bi('Taksówka rozbita', 'The taxi is wrecked');
      if (m.stage === 0) { m.target = m.car; m.obj = bi('Wsiądź do żółtej taksówki (kursy po mieście)', 'Get in the yellow taxi (fares around town)'); if (inCar(m.car)) { m.stage = 1; beginNamedLeg(m); toast(bi('Pasażer: „Poproszę ', 'Passenger: “') + m.stops[0].name + '”', 2200); } return; }
      const d = m.stops[m.leg]; m.target = m.dest;
      m.obj = bi('Kurs ', 'Fare ') + (m.leg + 1) + '/3 → ' + d.name + (inCar(m.car) ? '' : bi(' · wróć do taksówki', ' · back to the taxi'));
      if (m.t <= 0) return bi('Pasażer wysiadł – za długo na kurs', 'The passenger got out – too long on the fare');
      if (inCar(m.car) && at(m.dest, 12, 5)) {
        m.bank += Math.max(0, m.t); m.leg++;
        if (m.leg >= 3) { m.bestNow = (performance.now() - m.t0) / 1000; return 'win'; }
        toast(d.name + bi(' ✓  Następny: ', ' ✓  Next: ') + m.stops[m.leg].name, 2000); beginNamedLeg(m);
      }
    }, bonus: (m) => Math.round(Math.min(90, (m.bank || 0) / 3)) },
  { id: 'targ', name: bi('Dostawa z targowiska', 'Market delivery'), giver: [1439, 240], who: bi('Halina z targowiska', 'Halina from the market'), where: bi('Plac Targowy', 'Market Square'), reward: 150, recordPay: 40, side: true, bestKey: 'targ', bestLow: true, col: '#45b65a',
    steps: [bi('Wsiądź do białego auta przy targowisku.', 'Get in the white car at the market.'), bi('Zawieź dwie skrzynki pod wylosowane, prawdziwe adresy.', 'Take two crates to random, real addresses.'), bi('Można delikatnie trącić – to nie jest dostawa szkła.', 'A light bump is fine – this is not a glass delivery.'), bi('Nagroda za pierwszym razem, potem premia za szybszy rekord.', 'Reward the first time, then a bonus for a faster record.')],
    text: bi('Jabłka i ziemniaki same się nie zawiozą. Dwa adresy, spokojny czas na każdy. Pierwszy raz jest wypłata, kolejne jazdy – tylko gdy pobijesz swój czas.', 'The apples and potatoes will not drive themselves. Two addresses, a relaxed timer on each. The first run pays; later runs pay only if you beat your time.'),
    start(m) {
      m.car = misCar(0xf4f1ea, roadSpot(m.gx + 8, m.gz + 4)); m.stops = pickNamed(DROP_STOPS, 2, m.gx, m.gz);
      m.goods = [bi('skrzynka jabłek', 'crate of apples'), bi('worek ziemniaków', 'sack of potatoes')]; m.leg = 0; m.stage = 0; m.bank = 0; m.t0 = performance.now();
    },
    update(m) {
      if (!m.stops || m.stops.length < 2) return bi('Targ już zamknięty', 'The market is already closed');
      if (m.car.wrecked) return bi('Dostawa się rozsypała', 'The delivery spilled');
      if (m.stage === 0) { m.target = m.car; m.obj = bi('Wsiądź do auta z towarem', 'Get in the car with the goods'); if (inCar(m.car)) { m.stage = 1; beginNamedLeg(m); } return; }
      const d = m.stops[m.leg]; m.target = m.dest;
      m.obj = (m.goods[m.leg] || bi('paczka', 'parcel')) + ' → ' + d.name + ' (' + (m.leg + 1) + '/2)' + (inCar(m.car) ? '' : bi(' · wróć do auta', ' · back to the car'));
      if (m.t <= 0) return bi('Towar się zepsuł – za późno', 'The goods spoiled – too late');
      if (inCar(m.car) && at(m.dest, 12, 5)) {
        m.bank += Math.max(0, m.t); m.leg++;
        if (m.leg >= 2) { m.bestNow = (performance.now() - m.t0) / 1000; return 'win'; }
        toast(bi('Zostawione. Teraz: ', 'Dropped off. Next: ') + m.stops[m.leg].name, 1800); beginNamedLeg(m);
      }
    }, bonus: (m) => Math.round(Math.min(70, (m.bank || 0) / 4)) },
  { id: 'uliczna', name: bi('Próba uliczna', 'Street time trial'), giver: [-733, 661], who: bi('Kasia z klubu', 'Kasia from the club'), where: bi('Plac Tysiąclecia', 'Millennium Square'), reward: 230, recordPay: 40, side: true, bestKey: 'uliczna', bestLow: true, col: '#ff3b3b',
    steps: [bi('Wsiądź do sportowego auta na starcie.', 'Get in the sports car at the start.'), bi('Po odliczeniu jedź przez checkpointy: stadion, szpital, urząd, Rynek.', 'After the countdown, drive the checkpoints: stadium, hospital, city hall, Market Square.'), bi('To jazda na czas, bez rywali. Limit jest liczony z długości trasy, z zapasem.', 'This is a time trial, no rivals. The limit comes from the route length, with slack.'), bi('Pełna nagroda raz. Szybszy przejazd zapisuje rekord i małą premię.', 'Full reward once. A faster run saves the record and a small bonus.')],
    text: bi('Pętla zachodnia: z Placu Tysiąclecia przez stadion i szpital, potem urząd i Rynek. Samochód dam. Bez rywali – liczy się twój czas. Pierwszy ukończony przejazd jest płatny.', 'West loop: from Millennium Square through the stadium and the hospital, then city hall and Market Square. I’ll give you the car. No rivals – your time is what counts. The first finished run pays.'),
    start(m) {
      const s = roadSpot(m.gx, m.gz, 80); m.car = misCar(0xe8503a, s, { model: 'sport' });
      m.cps = chainCheckpoints([[-733, 661, 'start'], [-290, 700, bi('Stadion', 'Stadium')], [-68, 776, bi('Szpital', 'Hospital')], [-87, 370, bi('Urząd', 'City Hall')], [-7, 10, bi('Rynek', 'Market Square')]], 170);
      m.cps = m.cps.filter((c) => Math.hypot(c.x - s.x, c.z - s.z) > 36);
      if (m.cps.length < 3) { m.failFast = bi('Nie udało się ułożyć trasy po ulicach', 'Could not lay the route along the streets'); return; }
      let len = 0, lx = s.x, lz = s.z; for (const c of m.cps) { len += Math.hypot(c.x - lx, c.z - lz); lx = c.x; lz = c.z; }
      m.limit = Math.round(Math.min(420, Math.max(180, len / 8 + 55))); m.i = 0; m.stage = 0;
    },
    update(m, dt) {
      if (m.failFast) return m.failFast;
      if (m.car.wrecked) return bi('Auto próby rozbite', 'The trial car is wrecked');
      if (m.stage === 0) { m.target = m.car; m.obj = bi('Wsiądź do czerwonego auta na starcie próby', 'Get in the red car at the trial start'); if (inCar(m.car)) { m.stage = 1; m.count = 3.4; } return; }
      if (m.stage === 1) { m.count -= dt; m.obj = bi('Start za ', 'Starts in ') + Math.max(1, Math.ceil(m.count - 0.4)); m.target = m.cps[0]; if (m.count <= 0.4) { m.stage = 2; m.t = m.limit; m.t0 = performance.now(); banner('START!', 'go', 900); } return; }
      const c = m.cps[m.i]; m.target = c; m.obj = 'Checkpoint ' + (m.i + 1) + '/' + m.cps.length + (c.name ? ' · ' + c.name : '');
      if (m.t <= 0) return bi('Za wolno – limit ', 'Too slow – limit ') + fmtT(m.limit).slice(0, 5);
      if (inCar(m.car) && at(c, 12, 30)) { m.i++; if (m.i >= m.cps.length) { m.bestNow = (performance.now() - m.t0) / 1000; return 'win'; } }
    } },
  { id: 'jezioro', name: bi('Próba nad jeziorem', 'Lakeside time trial'), giver: [-1798, 2363], who: bi('Marek, ratownik', 'Marek, the lifeguard'), where: bi('plaża Jeziora Tarnobrzeskiego', 'Tarnobrzeg Lake beach'), reward: 260, recordPay: 40, side: true, bestKey: 'jezioro', bestLow: true, col: '#22e6ff',
    steps: [bi('Dostań się na ścieżki off-road nad jeziorem (wjazd albo teleport przy pomniku Głowackiego).', 'Get onto the off-road paths above the lake (drive in, or teleport by the Głowacki monument).'), bi('Musisz być autem na ścieżce – terenówka trzyma się lepiej.', 'You need to be in a car on the path – an off-roader holds the line better.'), bi('Potem 4 checkpointy w odwrotnej kolejności niż tajny rajd.', 'Then 4 checkpoints in the opposite order from the secret rally.'), bi('Limit jest luźniejszy niż w misji fabularnej. Nagroda raz, rekord zostaje.', 'The limit is looser than the story mission. Reward once, the record stays.')],
    text: bi('Inna pętla niż rajd Głowackiego: cztery punkty pod prąd, bez obowiązku zejść poniżej 4 minut. Z miasta nie ma ulicy przez jezioro – albo dojedź na plażę i na ścieżkę, albo użyj teleportu przy pomniku. Teleport przy pomniku włącza też stary przejazd z checkpointami; ta próba liczy własne punkty.', 'A different loop from the Głowacki rally: four points against the flow, with no need to beat 4 minutes. No street from town crosses the lake – either drive to the beach and onto a path, or use the teleport by the monument. That teleport also starts the old checkpoint run; this trial scores its own points.'),
    start(m) {
      const cps = (W.off && W.off.cps) || []; const idx = [6, 4, 2, 0].filter((i) => cps[i]);
      m.cps = idx.map((i) => ({ x: cps[i][0], z: cps[i][1] }));
      if (m.cps.length < 3) { m.failFast = bi('Brak ścieżek off-road', 'No off-road paths'); return; }
      let len = 0; for (let i = 1; i < m.cps.length; i++) len += Math.hypot(m.cps[i].x - m.cps[i - 1].x, m.cps[i].z - m.cps[i - 1].z);
      m.limit = Math.round(Math.min(420, Math.max(240, len * 1.35 / 6 + 70))); m.stage = 0; m.i = 0; m.outT = 0;
    },
    update(m, dt) {
      if (m.failFast) return m.failFast;
      const f = focusXZ();
      if (m.stage === 0) {
        const th = W.off && W.off.th ? W.off.th : { x: -1000, z: 2650 };
        m.target = { x: th.x, z: th.z }; m.obj = bi('Wjedź na ścieżkę off-road (plaża albo teleport przy pomniku Głowackiego)', 'Drive onto an off-road path (the beach, or the teleport by the Głowacki monument)');
        const onTrail = typeof nearestTrailPoint === 'function' && nearestTrailPoint(f.x, f.z, 18);
        if (inOffRect(f.x, f.z) && onTrail && G.mode === 'car' && !activeCar.wrecked) { m.stage = 1; m.count = 3.2; m.target = m.cps[0]; toast(bi('Ścieżka złapana. Szykuj się.', 'Path caught. Get ready.'), 1600); }
        return;
      }
      if (m.stage === 1) { m.count -= dt; m.target = m.cps[0]; m.obj = bi('Start za ', 'Starts in ') + Math.max(1, Math.ceil(m.count)); if (m.count <= 0) { m.stage = 2; m.t = m.limit; m.t0 = performance.now(); banner('START!', 'go', 900); } return; }
      m.target = m.cps[m.i]; m.obj = 'Off-road ' + (m.i + 1) + '/' + m.cps.length;
      if (m.t <= 0) return bi('Koniec czasu próby nad jeziorem', 'Lakeside trial time is up');
      if (!inOffRect(f.x, f.z)) m.outT += dt; else m.outT = 0;
      if (m.outT > 12) return bi('Wyjechałeś ze strefy off-road', 'You left the off-road zone');
      if (G.mode === 'car' && at(m.target, 14, 40)) { m.i++; if (m.i >= m.cps.length) { m.bestNow = (performance.now() - m.t0) / 1000; return 'win'; } toast('Checkpoint ' + m.i + '/' + m.cps.length, 1000); }
    } },
  { id: 'drift', name: bi('Drift pod Lidlem', 'Drift by the Lidl'), giver: [514, 320], who: bi('Darek od opon', 'Darek the tire guy'), where: bi('parking przy Lidlu', 'parking lot by the Lidl'), reward: 210, recordPay: 40, side: true, bestKey: 'drift', bestLow: false, col: '#ffd21f',
    steps: [bi('Wjedź w żółte kółko (swoim autem albo czerwonym sportowym).', 'Drive into the yellow circle (your car, or the red sports car).'), bi('W 75 sekund uzbieraj 800 punktów driftu wewnątrz strefy.', 'Score 800 drift points inside the zone in 75 seconds.'), bi('Ręczny (spacja / RĘCZNY) i skręt. Poza kółkiem punkty stoją, nie kasują się.', 'Handbrake (space / HAND) and a turn. Outside the circle the points pause, they do not reset.'), bi('Pierwsze zaliczenie płaci. Lepszy wynik daje premię za rekord.', 'The first clear pays. A better score pays a record bonus.')],
    text: bi('Pokaż, że umiesz bokiem. Osiemset punktów w półtorej minuty, w żółtym kółku przy Lidlu. Jak rozbijesz serię, punkty z tamtego ślizgu przepadają – jak zwykle – ale to, co już wpadło do licznika misji, zostaje.', 'Show you can go sideways. Eight hundred points in a minute and a half, inside the yellow circle by the Lidl. If you crash a slide, the points from that slide vanish – as usual – but whatever already hit the mission counter stays.'),
    start(m) {
      const s = roadSpot(514, 320, 80); m.zone = { x: s.x, z: s.z, r: 100 }; m.goal = 800; m.stage = 0; m.score = 0; m._lastSc = null;
      if (G.mode === 'car' && activeCar && !activeCar.wrecked && !activeCar.scooter) { m.keepCar = true; m.car = activeCar; }
      else m.car = misCar(0xe8503a, s, { model: 'sport' });
      if (typeof navZone === 'function') navZone(m.zone.x, m.zone.z, m.zone.r, true);
    },
    update(m) {
      if (typeof navZone === 'function') navZone(m.zone.x, m.zone.z, m.zone.r, true);
      const f = focusXZ(); const inside = Math.hypot(f.x - m.zone.x, f.z - m.zone.z) < m.zone.r && G.mode === 'car' && !activeCar.wrecked;
      if (m.stage === 0) { m.target = m.zone; m.obj = bi('Wjedź do żółtej strefy driftu', 'Drive into the yellow drift zone'); if (inside) { m.stage = 1; m.t = 75; m._lastSc = DRV.drift.score || 0; toast(bi('Drift! Cel: 800 pkt', 'Drift! Goal: 800 pts'), 1600); } return; }
      const sc = DRV.drift.score || 0; if (m._lastSc == null) m._lastSc = sc;
      const dlt = sc - m._lastSc; m._lastSc = sc; if (dlt > 0 && inside) m.score += dlt;
      m.target = m.zone; m.obj = 'Drift ' + Math.round(m.score) + ' / ' + m.goal + (inside ? '' : bi(' · wróć do kółka', ' · back in the circle'));
      if (m.score >= m.goal) { m.bestNow = Math.round(m.score); return 'win'; }
      if (m.t <= 0) {
        const scn = Math.round(m.score); if (scn > (SAVE.best.drift || 0)) { SAVE.best.drift = scn; saveGame(); }
        return bi('Za mało punktów (', 'Not enough points (') + scn + '/' + m.goal + ')';
      }
    }, cleanup() { if (typeof navZone === 'function') navZone(0, 0, 0, false); } },
  { id: 'tort', name: bi('Tort do Dzikowa', 'Cake to Dzików'), giver: [-237, 770], who: bi('Cukiernia Skalski', 'Skalski bakery'), where: bi('piekarnia Skalski', 'Skalski bakery'), reward: 240, recordPay: 40, side: true, bestKey: 'tort', bestLow: true, col: '#e86fa0',
    steps: [bi('Wsiądź do auta pod piekarnią.', 'Get in the car outside the bakery.'), bi('Zawieź tort do Zamku w Dzikowie.', 'Drive the cake to Dzików Castle.'), bi('Każde prawdziwe uszkodzenie (spadek HP) psuje tort. Lekkie otarcie poniżej progu gry się nie liczy.', 'Any real damage (an HP drop) ruins the cake. A light scrape under the game’s threshold does not count.'), bi('Masz kilka sekund spokoju na wyjechanie ze stanowiska. Nagroda raz, rekord czasu zostaje.', 'You get a few calm seconds to pull away from the spot. Reward once, the time record stays.')],
    text: bi('Wesele na zamku, tort w aucie. Jedno mocniejsze uderzenie i krem jest na szybie. Czas jest liczony z długości ulic, z zapasem – jedź spokojnie, nie na złamanie karku.', 'A wedding at the castle, the cake in the car. One hard hit and the cream is on the windshield. The time comes from the street length, with slack – drive smoothly, not like you want to break your neck.'),
    start(m) { m.car = misCar(0xfff1f6, roadSpot(m.gx + 6, m.gz + 3), { model: 'hatch' }); m.dest = roadSpot(300, -575, 140); m.stage = 0; m.grace = 0; },
    update(m, dt) {
      if (m.car.wrecked) return bi('Tort spłonął razem z autem', 'The cake burned with the car');
      if (m.stage === 0) { m.target = m.car; m.obj = bi('Wsiądź do auta z tortem', 'Get in the car with the cake'); if (inCar(m.car)) { m.stage = 1; m.t = Math.max(220, legBudget(m.car.x, m.car.z, m.dest.x, m.dest.z)); m.grace = 4; m.t0 = performance.now(); toast(bi('Tort na siedzeniu. Bez stłuczek.', 'Cake on the seat. No crashes.'), 2000); } return; }
      if (m.grace > 0) { m.grace -= dt; if (m.grace <= 0) { m.car.hp = 100; m.car.burn = 0; } }
      else if (m.car.hp < 99.5) return bi('Tort się rozmazał – auto uszkodzone', 'The cake smeared – the car is damaged');
      m.target = m.dest; m.obj = (inCar(m.car) ? bi('Dowieź tort do Zamku w Dzikowie', 'Deliver the cake to Dzików Castle') : bi('Wróć do auta z tortem!', 'Get back to the cake car!')) + bi(' · karoseria ', ' · body ') + Math.round(m.car.hp) + '%';
      if (m.t <= 0) return bi('Wesele zaczęło się bez tortu', 'The wedding started without the cake');
      if (inCar(m.car) && at(m.dest, 12, 4)) { m.bestNow = (performance.now() - m.t0) / 1000; return 'win'; }
    } },
  // ITALIANA-BOSS-FRONT: chodnik przed zachodnią ścianą restauracji, twarzą do ul. Tadeusza Kościuszki (nie za budynkiem).
  { id: 'placki', name: bi('Dostawa placków ziemniaczanych', 'Potato pancake delivery'), giver: [-128.29, 156.05], face: -1.7, who: bi('Szef The Italiana', 'Boss of The Italiana'), where: bi('ul. Kościuszki 7', '7 Kościuszki St.'), reward: 280, recordPay: 40, side: true, bestKey: 'placki', bestLow: true, col: '#e2a122',
    steps: [bi('Podejdź pod restaurację The Italiana, ul. Kościuszki 7.', 'Walk up to The Italiana, 7 Kościuszki St.'), bi('Odbierz placki ziemniaczane przy drzwiach.', 'Pick up the potato pancakes at the door.'), bi('Wsiądź na skuter.', 'Get on the scooter.'), bi('Zawieź je do domu przy ul. Chłopskiej w Mokrzyszowie.', 'Take them to the house on Chłopska Street in Mokrzyszów.'), bi('Nie walnij – placki się rozsypią. Stan widać na pasku.', 'Don’t crash – the pancakes will scatter. The condition shows on the bar.')],
    text: bi('Placki ziemniaczane na stół w Mokrzyszowie! Odbierz je u mnie, na Kościuszki 7, i leć skuterem. Jedno mocne uderzenie i placki się rozsypią.', 'Potato pancakes for a table in Mokrzyszów! Pick them up from me, on 7 Kościuszki, and fly on the scooter. One hard hit and the pancakes scatter.'),
    start(m) {
      m.pickup = roadSpot(-119.1, 158.1, 40);
      m.drop = roadSpot(3477.9, 692.2, 90);
      m.car = misCar(0xe2a122, roadSpot(m.pickup.x + 7, m.pickup.z + 5, 36), { scooter: true });
      m.limit = haulBudget(m.pickup.x, m.pickup.z, m.drop.x, m.drop.z);
      m.stage = 0; m.cargo = 100; m.t0 = performance.now();
    },
    update(m) {
      if (m.car.wrecked) return bi('Skuter rozbity, placki na asfalcie', 'Scooter wrecked, pancakes on the asphalt');
      if (m.stage === 0) {
        m.target = m.pickup; m.obj = bi('Odbierz placki · The Italiana, Kościuszki 7', 'Pick up the pancakes · The Italiana, 7 Kościuszki');
        if (at(m.pickup, 8, 4)) { m.stage = 1; misSay(bi('Kucharz: „Ciepłe. Trzymaj równo!”', 'Cook: “They’re hot. Keep it steady!”')); }
        return;
      }
      if (m.stage === 1) {
        m.target = m.car; m.obj = bi('Wsiądź na skuter z plackami', 'Get on the scooter with the pancakes');
        if (inCar(m.car)) { m.stage = 2; m.t = m.limit; misSay(bi('Szef: „Mokrzyszów, i bez dziur w jezdni!”', 'Boss: “Mokrzyszów, and no pothole hunting!”')); }
        return;
      }
      if (m.cargo <= 0) return bi('Placki się rozsypały', 'The pancakes scattered');
      if (m.t <= 0) return bi('Placki wystygły', 'The pancakes went cold');
      m.target = m.drop;
      m.obj = (inCar(m.car) ? bi('Dowieź placki do Mokrzyszowa', 'Deliver the pancakes to Mokrzyszów') : bi('Wróć na skuter!', 'Get back on the scooter!')) + bi(' · placki ', ' · pancakes ') + Math.round(m.cargo) + '%';
      if (inCar(m.car) && at(m.drop, 12, 5)) { m.bestNow = (performance.now() - m.t0) / 1000; misSay(bi('Gospodyni: „Pachną jak u mamy.”', 'The host: “They smell like my mother’s.”')); return 'win'; }
    },
    impact(m, v) {
      if (m.stage < 2 || !inCar(m.car)) return;
      m.cargo = Math.max(0, m.cargo - Math.min(30, 8 + v * 2));
      misSay(bi('Placki się trzęsą! Zostało ', 'The pancakes are shaking! ') + Math.round(m.cargo) + '%');
    },
    bonus: (m) => Math.round(Math.min(70, Math.max(0, m.t) / 6)) },
  { id: 'list', name: bi('List z Dzikowa', 'Letter from Dzików'), giver: [250, -450], who: bi('Kustosz z Dzikowa', 'Curator from Dzików'), where: bi('brama Zamku w Dzikowie', 'Dzików Castle gate'), reward: 260, recordPay: 40, side: true, bestKey: 'list', bestLow: true, col: '#7fa8d8',
    steps: [bi('Wsiądź do auta przy bramie Dzikowa.', 'Get in the car at the Dzików gate.'), bi('Odbierz list przy bramie zamku.', 'Pick up the letter at the castle gate.'), bi('Zawieź go do Urzędu Miasta.', 'Take it to City Hall.'), bi('Odpowiedź odwieź na stację kolejową, zanim odjedzie pociąg.', 'Take the reply to the railway station before the train leaves.')],
    text: bi('Do parku za zamkiem nie wchodzi ulica. List czeka przy bramie Dzikowa. Potem urząd, a odpowiedź ma złapać pociąg na stacji. Dwa kursy, dwa zegary.', 'No street enters the park behind the castle. The letter waits at the Dzików gate. Then city hall, and the reply has to catch a train at the station. Two runs, two clocks.'),
    start(m) {
      const s = roadSpot(225, -470, 80); m.car = misCar(0x7fa8d8, s, { model: 'hatch' });
      m.pickup = roadSpot(384, -514, 80); m.drop = roadSpot(-87, 370, 80); m.train = roadSpot(478, 162, 80);
      m.limitA = haulBudget(m.pickup.x, m.pickup.z, m.drop.x, m.drop.z);
      m.limitB = haulBudget(m.drop.x, m.drop.z, m.train.x, m.train.z);
      m.stage = 0; m.t0 = performance.now();
    },
    update(m) {
      if (m.car.wrecked) return bi('Auto z listem rozbite', 'The letter car is wrecked');
      if (m.stage === 0) { m.target = m.car; m.obj = bi('Wsiądź do niebieskiego auta przy bramie Dzikowa', 'Get in the blue car at the Dzików gate'); if (inCar(m.car)) { m.stage = 1; misSay(bi('Kustosz: „List leży przy drugiej bramie.”', 'Curator: “The letter is at the other gate.”')); } return; }
      if (m.stage === 1) {
        m.target = m.pickup; m.obj = bi('Odbierz list przy bramie zamku', 'Pick up the letter at the castle gate') + (inCar(m.car) ? '' : bi(' · wróć do auta', ' · back to the car'));
        if (inCar(m.car) && at(m.pickup, 12, 5)) { m.stage = 2; m.t = m.limitA; misSay(bi('Kustosz: „Teraz urząd. Nie gub koperty.”', 'Curator: “Now city hall. Don’t lose the envelope.”')); }
        return;
      }
      if (m.stage === 2) {
        if (m.t <= 0) return bi('Urząd już zamknięty', 'City hall is already closed');
        m.target = m.drop; m.obj = (inCar(m.car) ? bi('Dowieź list do Urzędu Miasta', 'Deliver the letter to City Hall') : bi('Wróć do auta z listem!', 'Get back to the letter car!'));
        if (inCar(m.car) && at(m.drop, 12, 5)) { m.stage = 3; m.t = m.limitB; misSay(bi('Urzędniczka: „Odpowiedź na pociąg. Zdążysz.”', 'Clerk: “The reply is for the train. You’ll make it.”')); }
        return;
      }
      if (m.t <= 0) return bi('Pociąg odjechał bez odpowiedzi', 'The train left without the reply');
      m.target = m.train; m.obj = (inCar(m.car) ? bi('Odwiedź odpowiedź na stację kolejową', 'Take the reply to the railway station') : bi('Wróć do auta!', 'Get back to the car!'));
      if (inCar(m.car) && at(m.train, 12, 5)) { m.bestNow = (performance.now() - m.t0) / 1000; misSay(bi('Konduktor: „Koperta jest. Jedziemy.”', 'Conductor: “The envelope’s here. We’re off.”')); return 'win'; }
    },
    bonus: (m) => Math.round(Math.min(60, Math.max(0, m.t) / 6)) },
  { id: 'paczka', name: bi('Paczka na Siarkowiec', 'Package to Siarkowiec'), giver: [-330, 900], who: bi('Heniek z PKS', 'Heniek from the bus station'), where: bi('Dworzec PKS', 'Bus station'), reward: 290, recordPay: 40, side: true, bestKey: 'paczka', bestLow: true, col: '#a66bd0',
    steps: [bi('Wsiądź do furgonetki przy PKS.', 'Get in the van at the bus station.'), bi('Odbierz skrzynkę na stacji kolejowej.', 'Pick up the crate at the railway station.'), bi('Gliny wchodzą na ogon – jedź do kościoła św. Barbary na Siarkowcu.', 'The cops get on your tail – drive to St. Barbara’s Church in Siarkowiec.'), bi('Liczy się czas. Rozbity wóz kończy robotę.', 'Time matters. A wrecked van ends the job.')],
    text: bi('Skrzynka czeka na stacji. Jak ją weźmiesz, ktoś puści za tobą radiowozy. Dowieź ją pod kościół św. Barbary, zanim skończy się czas.', 'The crate is waiting at the station. Once you take it, someone sends cruisers after you. Deliver it to St. Barbara’s Church before the time runs out.'),
    start(m) {
      m.car = misCar(0xc8b4e0, roadSpot(-330, 900, 70));
      m.pickup = roadSpot(478, 162, 80); m.drop = roadSpot(973, 880, 90);
      m.limit = haulBudget(m.pickup.x, m.pickup.z, m.drop.x, m.drop.z);
      m.stage = 0; m.t0 = performance.now();
    },
    update(m) {
      if (m.car.wrecked) return bi('Furgonetka rozbita, paczka przepadła', 'Van wrecked, the package is gone');
      if (m.stage === 0) { m.target = m.car; m.obj = bi('Wsiądź do furgonetki Heńka', 'Get in Heniek’s van'); if (inCar(m.car)) { m.stage = 1; misSay(bi('Heniek: „Stacja. Skrzynka pod wiatą.”', 'Heniek: “The station. Crate under the shelter.”')); } return; }
      if (m.stage === 1) {
        m.target = m.pickup; m.obj = bi('Odbierz paczkę na stacji kolejowej', 'Pick up the package at the railway station') + (inCar(m.car) ? '' : bi(' · wróć do furgonetki', ' · back to the van'));
        if (inCar(m.car) && at(m.pickup, 12, 5)) { m.stage = 2; m.t = m.limit; setStars(Math.max(2, WANT.stars), bi('paczka z dworca', 'the station package')); misSay(bi('Heniek: „Gaz! Gliny na ogonie!”', 'Heniek: “Go! Cops on your tail!”')); }
        return;
      }
      if (m.t <= 0) return bi('Za późno – paczkę przejęli', 'Too late – they took the package');
      m.target = m.drop; m.obj = (inCar(m.car) ? bi('Dowieź paczkę do św. Barbary', 'Deliver the package to St. Barbara’s') : bi('Wróć do furgonetki!', 'Get back to the van!')) + bi(' · pościg', ' · chase');
      if (inCar(m.car) && at(m.drop, 14, 6)) { m.bestNow = (performance.now() - m.t0) / 1000; misSay(bi('Ksiądz: „Zostaw pod furtką. I znikaj.”', 'Priest: “Leave it by the gate. And vanish.”')); return 'win'; }
    },
    bonus: (m) => Math.round(Math.min(60, Math.max(0, m.t) / 6)) },
];
function rivalDrive(r, m, dt) {
  const v = r.rv; if (v.cp >= m.cps.length || r.wrecked) { updateCar(r, dt, { thr: 0, steer: 0, hand: true }); return; }
  const P = m.path; while (v.pi < P.length / 2 - 1 && Math.hypot(P[v.pi * 2] - r.x, P[v.pi * 2 + 1] - r.z) < 10) v.pi++;
  const c = m.cps[v.cp]; if (Math.hypot(c.x - r.x, c.z - r.z) < 13) v.cp++;
  const k = Math.min(P.length / 2 - 1, v.pi + 1); const tx = P[v.pi * 2] * 0.6 + P[k * 2] * 0.4, tz = P[v.pi * 2 + 1] * 0.6 + P[k * 2 + 1] * 0.4;
  let ang = Math.atan2(tx - r.x, tz - r.z) - r.h; ang = Math.atan2(Math.sin(ang), Math.cos(ang));
  let thr = v.skill, steer = clamp(ang * 2.5, -1, 1), hand = false; if (Math.abs(ang) > 0.9 && r.speed > 10) thr = 0; if (Math.abs(ang) > 1.5 && r.speed > 14) hand = true;
  if (v.rev > 0) { v.rev -= dt; thr = -1; steer = -Math.sign(ang); } else { v.stuck = r.speed < 1 ? v.stuck + dt : 0; if (v.stuck > 1.5) { v.rev = 1; v.stuck = 0; } }
  if (Math.hypot(r.x - focusXZ().x, r.z - focusXZ().z) > 350) { // far away: just glide along the path so they stay competitive
    const tx2 = P[v.pi * 2], tz2 = P[v.pi * 2 + 1]; const d = Math.hypot(tx2 - r.x, tz2 - r.z) || 1; const s = 17 * dt; r.x += (tx2 - r.x) / d * Math.min(s, d); r.z += (tz2 - r.z) / d * Math.min(s, d); r.h = Math.atan2(tx2 - r.x, tz2 - r.z) || r.h; r.sync(); return;
  }
  updateCar(r, dt, { thr, steer, hand });
}
function initMissions() {
  MIS.list = MDEF.map((d) => ({ ...d, done: !!SAVE.done[d.id] }));
  for (const m of MIS.list) {
    let gx, gz; if (m.id === 'offroad') { gx = EGG.mon.x + 5; gz = EGG.mon.z + 5; } else { gx = m.giver[0]; gz = m.giver[1]; }
    const p = misPlace(gx + (m.id === 'taxi' ? 12 : 0), gz + (m.id === 'taxi' ? 9 : 0), 1.2); m.gx = p.x; m.gz = p.z; m.cool = Math.hypot(player.x - p.x, player.z - p.z) < 12; m.obj3 = makeGiver(p.x, p.z, m.col, m.who, m.id);
  }
  buildIdeCutSign();
  MIS.tgt = makeTarget();
  const hud = $('hud'); const mh = document.createElement('div'); mh.id = 'mhud'; mh.className = 'hidden';
  mh.innerHTML = '<button type="button" id="objTab" aria-expanded="true" title="' + txt('Pokaż lub schowaj cel (H)', 'Show or hide the objective (H)') + '"><b id="objTabKey">H</b><em id="objTabTime"></em><small id="objTabDir"></small></button><div id="objSlide"><div id="objCard"><b id="objTitle"></b><span id="objText"></span><i id="objCargo" class="hidden"><b></b></i><em id="objTime"></em><small id="objGps"></small><button type="button" id="gpsX" class="hidden">' + txt('Anuluj GPS', 'Cancel GPS') + '</button></div></div>';
  hud.appendChild(mh);
  const dl = document.createElement('div'); dl.id = 'dialog'; dl.className = 'cdialog hidden';
  dl.innerHTML = '<div class="who" id="dlgWho"></div><h3 id="dlgTitle"></h3><p id="dlgText"></p><div class="reward" id="dlgReward"></div><div class="btns"><button id="dlgYes">' + txt('Przyjmij (E)', 'Accept (E)') + '</button><button id="dlgNo" class="sec">' + txt('Nie teraz (Esc)', 'Not now (Esc)') + '</button></div>';
  document.body.appendChild(dl);
  $('dlgYes').onclick = () => dialogAction(); $('dlgNo').onclick = () => dialogClose();
  for (const id of ['dialog', 'shopMenu']) { $(id).addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true }); $(id).addEventListener('mousedown', (e) => e.stopPropagation()); }
}
const GIVER_LOOK = {
  taxi: { hairStyle: 'cap', cap: 0x2a211c, jacket: 0xf6c431 },
  groom: { hairStyle: 'short', jacket: 0x2a2f3a, bag: 0xf4f1ea },
  race: { hairStyle: 'pony', bag: 0x2a211c },
  escape: { hairStyle: 'bun', jacket: 0x5a3d80 },
  steal: { hairStyle: 'cap', cap: 0x6b4a32 },
  offroad: { hairStyle: 'long' },
  courier: { hairStyle: 'bun', skirt: true, bag: 0xf4f1ea },
  final: { hairStyle: 'short', jacket: 0x3a3a3a },
  kursy: { hairStyle: 'cap', cap: 0x2a211c, jacket: 0xf6c431 },
  targ: { hairStyle: 'long', skirt: true },
  uliczna: { hairStyle: 'pony', jacket: 0xff3b3b },
  jezioro: { hairStyle: 'short', bag: 0x1a6a8a },
  drift: { hairStyle: 'cap', cap: 0x222222, jacket: 0x2a211c },
  tort: { hairStyle: 'bun', skirt: true, jacket: 0xffd0e0 },
  placki: { hairStyle: 'short', jacket: 0xf4f1ea },
  list: { hairStyle: 'bun', jacket: 0x7fa8d8 },
  paczka: { hairStyle: 'cap', cap: 0x2a211c, jacket: 0xc8b4e0 },
};

function buildIdeCutSign() {
  const m = MIS.list.find((q) => q.id === 'groom'); if (!m) return;
  const g = new THREE.Group(); const x = m.gx + 3.9, z = m.gz + 0.6;
  g.position.set(x, groundH(x, z), z); g.rotation.y = 3.14;
  const pole = box(0.14, 4.6, 0.14, 0x2a211c, 0, 2.3, 0); g.add(pole);
  const board = box(3.6, 0.85, 0.16, 0x14202e, 0, 4.35, 0); g.add(board);
  const lab = labelSprite('✂ IdeCut Barber Shop', '#2fd0ff', 5.2); lab.position.set(0, 4.35, 0.4); lab.material.depthTest = false; lab.renderOrder = 6; g.add(lab);
  // klasyczny słupek barbera: biały walec z czerwono-niebieskimi paskami
  const bp = new THREE.Group(); bp.position.set(2.1, 0, 0.3);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 1.15, 14), mkMat({ color: 0xf4f1ea })); tube.position.y = 1.55; tube.castShadow = true; bp.add(tube);
  for (let i = 0; i < 5; i++) {
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.045, 6, 18).rotateX(Math.PI / 2), mkMat({ color: i % 2 ? 0x2a5cff : 0xd2452f }));
    stripe.position.y = 1.12 + i * 0.22; stripe.rotation.z = 0.35; bp.add(stripe);
  }
  const capT = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), mkMat({ color: 0x2a211c })); capT.position.y = 2.18; bp.add(capT);
  const capB = capT.clone(); capB.position.y = 0.92; bp.add(capB);
  const post = box(0.1, 0.95, 0.1, 0x2a211c, 0, 0.47, 0); bp.add(post);
  g.add(bp);
  scene.add(g);
}
function makeGiver(x, z, col, who, id) {
  const g = new THREE.Group(); g.position.set(x, groundH(x, z), z);
  const c = new THREE.Color(col);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 26, 16, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.22, depthWrite: false, depthTest: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); beam.position.y = 13; beam.customDepthMaterial = new THREE.MeshDepthMaterial({ depthWrite: false, colorWrite: false }); beam.userData.noOutline = true; beam.renderOrder = 4; g.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.9, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false })); ring.position.y = 0.22; ring.customDepthMaterial = new THREE.MeshDepthMaterial({ depthWrite: false, colorWrite: false }); g.add(ring);
  const look = GIVER_LOOK[id] || { hairStyle: 'short' };
  const w = makeWalker({ shirt: c.getHex(), ...look }); g.add(w);
  const ex = labelSprite('!', col, 1.6); ex.position.y = 3.2; g.add(ex);
  const lab = labelSprite(who, col, 6); lab.position.y = 4.9; lab.visible = false;
  lab.material.depthTest = false; lab.renderOrder = 6; g.add(lab);
  scene.add(g); return { g, beam, ring, w, ex, lab };
}
function makeTarget() {
  const g = new THREE.Group(); const col = new THREE.Color('#ffd21f');
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 34, 16, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, depthWrite: false, depthTest: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); beam.position.y = 17; beam.customDepthMaterial = new THREE.MeshDepthMaterial({ depthWrite: false, colorWrite: false }); beam.userData.noOutline = true; beam.renderOrder = 4; g.add(beam);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.28, 8, 40).rotateX(Math.PI / 2), mkMat({ color: col, emissive: col, emissiveIntensity: 0.6 })); ring.position.y = 0.5; g.add(ring);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.6, 4).rotateX(Math.PI), mkMat({ color: col, emissive: col, emissiveIntensity: 0.6 })); arrow.position.y = 6; g.add(arrow);
  g.visible = false; scene.add(g); return { g, beam, ring, arrow };
}
function storyDoneCount() { return MIS.list.filter((q) => q.done && !q.side && q.id !== 'final').length; }
function giverOpen(m) { return !MIS.active && !m.busy && (!m.needs || storyDoneCount() >= m.needs); }
function nearGiver() {
  const f = focusXZ(); for (const m of MIS.list) if (!m.range && giverOpen(m) && Math.hypot(f.x - m.gx, f.z - m.gz) < (G.mode === 'car' ? 7 : 3.6)) return m; return null;
}
function missionHint() {
  if (MIS.active) return null; const m = nearGiver(); if (!m) return null;
  return (padOn() ? '△' : isTouch ? txt('Dotknij AKCJA', 'Tap ACTION') : 'E') + txt(': porozmawiaj – ', ': talk – ') + m.who + ' (' + m.name + ')';
}
function rideHint() {
  const m = MIS.active;
  if (!m || G.mode !== 'foot' || !m.car) return '';
  const o = m.obj || '';
  if (!/Wsiądź|Wróć/.test(o)) return '';
  return txt('Wsiądź do pojazdu, żeby jechać dalej.', 'Get in the vehicle to keep going.');
}
function missionAction() { const m = nearGiver(); if (!m) return false; dialogOpen(m); return true; }
function dialogOpen(m) {
  MIS.dlg = m; G.paused = true; G.dialogOpen = true; if (document.pointerLockElement) document.exitPointerLock();
  if (typeof npcVisit === 'function') npcVisit(m);
  const greet = typeof npcGreet === 'function' ? npcGreet(m) : '';
  $('dlgWho').textContent = m.who; $('dlgTitle').textContent = (m.done ? '✔ ' : '') + m.name; $('dlgText').textContent = q((greet ? greet + ' ' : '') + m.text);
  const rep = m.side ? (SAVE.claimed[m.id] ? txt(' · nagroda już odebrana – liczy się rekord', ' · reward already collected – only the record counts') : txt(' · pełna nagroda tylko za pierwszym razem', ' · full reward only the first time')) : (m.done ? txt(' · już zaliczona – możesz powtórzyć', ' · already done – you can run it again') : '');
  $('dlgReward').textContent = txt('Nagroda: ', 'Reward: ') + m.reward + ' zł' + rep;
  $('dialog').classList.remove('hidden');
}
function dialogClose() { if (!MIS.dlg) return; const m = MIS.dlg; m.cool = true; MIS.dlg = null; G.dialogOpen = false; G.paused = false; clock.getDelta(); $('dialog').classList.add('hidden'); }
function dialogAction() { if (!MIS.dlg) return false; const m = MIS.dlg; dialogClose(); missionStart(m); return true; }
function missionStart(m) {
  if (!m || MIS.active) return; MIS.active = m; m.t = undefined; m.target = null; m.obj = ''; m.stage = 0; m.car = null; m.keepCar = false; m.failFast = null; m.bestNow = null; m.startAt = performance.now();
  if (typeof NAV !== 'undefined') NAV.msig = '';
  m.start(m); MIS.events.push({ id: m.id, ev: 'start', t: performance.now() });
  banner(m.name, 'mstart', 2000); $('mhud').classList.remove('hidden');
}
function settleSide(m) {
  const first = !SAVE.claimed[m.id]; let improved = false;
  if (m.bestKey && typeof m.bestNow === 'number' && isFinite(m.bestNow)) {
    const prev = SAVE.best[m.bestKey]; const now = m.bestLow ? m.bestNow : Math.round(m.bestNow);
    improved = prev == null || (m.bestLow ? now < prev - 0.05 : now > prev + 0.5);
    if (improved) SAVE.best[m.bestKey] = m.bestLow ? +now.toFixed(2) : now;
  }
  let pay = 0;
  if (first) { pay = (m.pay ? m.pay(m) : m.reward) + (m.bonus ? (m.bonus(m) || 0) : 0); SAVE.claimed[m.id] = true; }
  else if (improved) pay = m.recordPay || 40;
  return { pay: Math.max(0, Math.round(pay) || 0), first, improved };
}
function missionEnd(ok, why) {
  const m = MIS.active; if (!m) return; MIS.active = null; MIS.tgt.g.visible = false;
  if (m.cleanup) m.cleanup(m);
  if (m.car && !m.keepCar) misDropCarLater(m.car); else if (m.car) m.car.mission = false;
  m.car = null;
  if (typeof navClear === 'function') { NAV.msig = ''; navClear(); }
  if (typeof navZone === 'function') navZone(0, 0, 0, false);
  MIS.events.push({ id: m.id, ev: ok ? 'pass' : 'fail', why, t: performance.now() });
  if (ok) {
    let pay, note = '';
    if (m.side) {
      const s = settleSide(m); pay = s.pay;
      if (!s.first && s.improved) note = 'NOWY REKORD!\n+' + pay + ' zł';
      else if (!s.first) note = txt('UKOŃCZONE PONOWNIE\nbez premii – rekord bez zmian', 'DONE AGAIN\nno bonus – record unchanged');
    } else pay = m.pay ? m.pay(m) : m.reward + (m.bonus ? (m.bonus(m) || 0) : 0);
    m.done = true; SAVE.done[m.id] = true;
    if (pay) addMoney(pay); else saveGame();
    banner(note || ('MISJA ZALICZONA!\n+' + pay + ' zł'), 'pass', 3600); MIS.lastPay = pay;
    if (!m.side && m.id !== 'final' && storyDoneCount() === 5 && !SAVE.finalHint) { SAVE.finalHint = true; saveGame(); setTimeout(() => toast(txt('Odblokowano finał! Wielki Szef czeka przy Muzeum Siarki', 'Finale unlocked! The Big Boss is waiting at the Sulphur Museum'), 4000), 3800); }
    if (m.id === 'final') setTimeout(() => banner(txt('LEGENDA TARNOBRZEGA! 🏆', 'LEGEND OF TARNOBRZEG! 🏆'), 'pass', 5000), 3800);
  } else { banner('MISJA NIEUDANA\n' + (why || ''), 'fail', 3200); }
  if (typeof npcRemember === 'function') npcRemember(m.id, ok ? 'done' : 'fail', m.name);
  m.cool = true;
  if ($('mhud') && !(typeof NAV !== 'undefined' && NAV.on)) $('mhud').classList.add('hidden');
}
function missionCancel() {
  const m = MIS.active; if (!m) return;
  MIS.active = null; if (MIS.tgt) MIS.tgt.g.visible = false;
  if (m.cleanup) m.cleanup(m);
  if (m.car && !m.keepCar) misDropCarLater(m.car); else if (m.car) m.car.mission = false;
  m.car = null; m.cool = true;
  if (typeof navClear === 'function') { NAV.msig = ''; navClear(); }
  if (typeof navZone === 'function') navZone(0, 0, 0, false);
  MIS.events.push({ id: m.id, ev: 'cancel', t: performance.now() });
  banner(txt('MISJA ANULOWANA', 'MISSION CANCELLED'), 'fail', 1400);
  if ($('mhud') && !(typeof NAV !== 'undefined' && NAV.on)) $('mhud').classList.add('hidden');
}
function misDropCarLater(c) { if (c === activeCar) { c.mission = false; return; } c.dropAt = performance.now(); MIS.drop = MIS.drop || []; MIS.drop.push(c); }
function missionFail(why) { if (MIS.active) missionEnd(false, why); }
function missionImpact(v) { const m = MIS.active; if (m && m.impact) m.impact(m, v); }
function missionEvent(ev) { /* hook: 'lost' when police chase ends */ MIS.lastEvent = ev; }
function updateMissions(dt) {
  const f = focusXZ(); const tt = performance.now() * 0.003;
  for (const m of MIS.list) {
    const o = m.obj3; if (!o) continue;
    if (typeof npcStep === 'function') npcStep(m);
    const show = giverOpen(m); o.g.visible = show; if (!show) continue;
    const d = Math.hypot(f.x - m.gx, f.z - m.gz); o.beam.material.opacity = 0.16 + 0.1 * Math.sin(tt + m.gx); o.ex.position.y = 3.2 + Math.sin(tt * 1.5) * 0.25; o.lab.visible = d < 40;
    o.w.rotation.y = m.face != null ? m.face : Math.atan2(f.x - m.gx, f.z - m.gz);
    if (o.lab && typeof npcPin === 'function') {
      const pin = m.who + ' · ' + npcPin(m);
      if (o.lab.userData.txt !== pin) { paintNpcLabel(o.lab, pin, m.col); o.lab.userData.txt = pin; }
    }
    if (d < 80) animateWalker(o.w, (typeof npcPhase === 'function' && npcPhase(m) === 'wander') ? 1.25 : 0, dt, false);
    if (m.cool && d > 9) m.cool = false;
    if (!m.cool && !MIS.dlg && d < (G.mode === 'car' ? 6 : 3) && (G.mode === 'foot' || activeCar.speed < 3) && !G.cut) dialogOpen(m);
  }
  if (MIS.drop) for (const c of MIS.drop.slice()) if (c !== activeCar && Math.hypot(c.x - f.x, c.z - f.z) > 200) { misDropCar(c); MIS.drop.splice(MIS.drop.indexOf(c), 1); }
  const m = MIS.active; if (!m) return;
  if (m.t !== undefined) m.t -= dt;
  const r = m.update(m, dt);
  if (r === 'win') return missionEnd(true); if (r) return missionEnd(false, r);
  const T = m.target; MIS.tgt.g.visible = !!T && !(T === activeCar);
  if (T) { MIS.tgt.g.position.set(T.x, groundH(T.x, T.z), T.z); MIS.tgt.arrow.position.y = (T instanceof Car ? 4.5 : 6) + Math.sin(tt * 2) * 0.5; MIS.tgt.ring.visible = !(T instanceof Car); MIS.tgt.arrow.rotation.y += dt * 2; }
  if (typeof navOnMission === 'function') navOnMission(m);
}
function drawMissionMinimap(g, sc) {
  g.lineWidth = 2 / sc; g.strokeStyle = '#2a211c';
  for (const m of MIS.list) { if (m.range || !giverOpen(m)) continue; g.fillStyle = m.col; g.beginPath(); g.arc(m.gx, m.gz, 8 / sc, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#2a211c'; g.font = 'bold ' + (11 / sc) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', m.gx, m.gz + 0.5 / sc); }
  if (typeof drawRangeMinimap === 'function') drawRangeMinimap(g, sc);
  const T = MIS.active && MIS.active.target; if (T && T !== activeCar) { g.fillStyle = '#ffd21f'; g.beginPath(); g.moveTo(T.x, T.z - 11 / sc); g.lineTo(T.x + 8 / sc, T.z); g.lineTo(T.x, T.z + 11 / sc); g.lineTo(T.x - 8 / sc, T.z); g.closePath(); g.fill(); g.stroke(); }
  if (MIS.active && MIS.active.cps) { g.fillStyle = '#ff3b3b'; for (const r of MIS.active.rivals || []) { g.beginPath(); g.arc(r.x, r.z, 5 / sc, 0, 7); g.fill(); } }
  for (const c of POL.cars) if (c.g.visible && c !== activeCar && (c.pai || c.block || c.patrol)) { const b = Math.floor(performance.now() / 250) % 2; g.fillStyle = c.patrol ? '#3d6fe0' : (b ? '#ff2a2a' : '#2a5cff'); g.beginPath(); g.arc(c.x, c.z, 6 / sc, 0, 7); g.fill(); g.stroke(); }
  for (const p of POL.foot) if (p.on) { g.fillStyle = '#2a5cff'; g.beginPath(); g.arc(p.x, p.z, 4 / sc, 0, 7); g.fill(); }
  g.fillStyle = '#ff3fa4'; for (const s of PLACES.shops) { g.beginPath(); g.arc(s.x, s.z, 6 / sc, 0, 7); g.fill(); g.stroke(); }
  if (typeof drawGarageMinimap === 'function') { drawGarageMinimap(g, sc); drawPickupMinimap(g, sc); }
}

function missionChrome() {
  const tab = $('objTab'); if (tab) tab.title = txt('Pokaż lub schowaj cel (H)', 'Show or hide the objective (H)');
  const gps = $('gpsX'); if (gps) gps.textContent = txt('Anuluj GPS', 'Cancel GPS');
  const yes = $('dlgYes'); if (yes) yes.textContent = txt('Przyjmij (E)', 'Accept (E)');
  const no = $('dlgNo'); if (no) no.textContent = txt('Nie teraz (Esc)', 'Not now (Esc)');
  const bust = $('bustLbl'); if (bust) bust.textContent = txt('ZATRZYMANIE – ruszaj się!', 'BUSTED – move!');
  const st = $('shopTitle'); if (st) st.textContent = txt('🎨 Lakiernia', '🎨 Paint shop');
  const sp = $('shopPaint'); if (sp) sp.textContent = txt('1 · Przemaluj – 100 zł', '1 · Repaint – 100 zł');
  const sf = $('shopFix'); if (sf) sf.textContent = txt('2 · Napraw – 50 zł', '2 · Repair – 50 zł');
  const sx = $('shopExit'); if (sx) sx.textContent = txt('Esc · Wyjdź', 'Esc · Leave');
}
// Debug / testy headless: window.__mis (jak __aiB i __headlights)
try {
  window.__mis = {
    missionStart, enterExit,
    get list() { return MIS.list; }, get active() { return MIS.active; },
    get player() { return player; }, get cars() { return cars; },
    get save() { return SAVE; }, get activeCar() { return activeCar; }, get game() { return G; },
  };
} catch (e) { /* brak window */ }
