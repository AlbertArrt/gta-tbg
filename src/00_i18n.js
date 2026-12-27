// ======================= PACZKA C: TGA-TGB · PL/EN · OSM =======================
// Przełącznik PL/EN przeniesiony z pliku użytkownika TGA-TGB-EN-OSM na
// aktualny main (paczka B + walka wręcz). Język: zapis gtatbg_lang,
// inaczej navigator.language. Klucze zapisów gry (gtatbg_*) bez zmian.
// txt(pl,en) ocenia od razu, bi(pl,en) odkłada wybór do wyświetlenia
// (dane definiowane raz przy starcie). applyDom() tłumaczy statyczny DOM
// po atrybutach data-i18n*. Podpis: © OpenStreetMap contributors (ODbL).
// TGA-TGB-EN-OSM
// Live PL/EN copy. Save keys stay on the existing gtatbg_* / tb3d-settings names.
const BUILD_MARK = 'TGA-TGB-EN-OSM';
const LANG_KEY = 'gtatbg_lang';

function detectLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'pl') return saved;
  } catch (e) { /* private mode */ }
  const nav = (navigator.language || 'en').toLowerCase();
  return nav.startsWith('pl') ? 'pl' : 'en';
}
let LANG = detectLang();

function txt(pl, en) { return LANG === 'en' ? en : pl; }
function bi(pl, en) {
  return {
    pl: pl,
    en: en,
    toString() { return LANG === 'en' ? en : pl; },
    valueOf() { return LANG === 'en' ? en : pl; },
  };
}
function q(s) { return (LANG === 'en' ? '\u201c' : '\u201e') + s + '\u201d'; }
function dec(n, digits) {
  const s = Number(n).toFixed(digits == null ? 1 : digits);
  return LANG === 'pl' ? s.replace('.', ',') : s;
}

function visStreet(name) {
  const s = name == null ? '' : String(name);
  if (LANG !== 'en' || !s) return s;
  return s
    .replace(/^ul\.\s*/i, 'St. ')
    .replace(/^ulica\s+/i, 'St. ')
    .replace(/^al\.\s*/i, 'Ave. ')
    .replace(/^aleja\s+/i, 'Avenue ')
    .replace(/^plac\s+/i, 'Square ')
    .replace(/^pl\.\s*/i, 'Sq. ')
    .replace(/^rondo\s+/i, 'Roundabout ')
    .replace(/^osiedle\s+/i, 'Estate ')
    .replace(/^os\.\s*/i, 'Est. ');
}
function visPlace(name) {
  let s = name == null ? '' : String(name);
  if (LANG !== 'en') return s;
  s = s.replace(/Garaż przy Orlenie/g, 'Garage by the Orlen');
  s = s.replace(/Garaże/g, 'Garages');
  s = s.replace(/Strzelnica Zwierzyniec/g, 'Zwierzyniec shooting range');
  s = s.replace(/Pomnik B\. Głowackiego – tajny teleport/g, 'B. Głowacki monument – secret teleport');
  s = s.replace(/Trasy off-road – Jezioro Tarnobrzeskie/g, 'Off-road trails – Tarnobrzeg Lake');
  s = s.replace(/Trasy off-road · Jezioro Tarnobrzeskie/g, 'Off-road trails · Tarnobrzeg Lake');
  s = s.replace(/^okolice:\s*/i, 'near ');
  s = s.replace(/^Rynek\b/, 'Market Square');
  if (s === 'Kościół Wniebowzięcia NMP') return 'Church of the Assumption';
  if (s === 'Pomnik Głowackiego') return 'Głowacki monument';
  return visStreet(s);
}
function visPin(name) {
  if (LANG !== 'en') return name;
  if (name === 'Pomnik Głowackiego') return 'Głowacki monument';
  if (name === 'Kościół Wniebowzięcia NMP') return 'Church of the Assumption';
  if (name === 'Mokrzyszów') return 'Mokrzyszów';
  return name;
}

const COPY = {
  en: {
    docTitle: 'TGA-TGB – Tarnobrzeg – open world',
    metaDesc: 'TGA-TGB – an open-world 3D game: the real Tarnobrzeg from OpenStreetMap. Drive or walk.',
    ogTitle: 'TGA-TGB – Tarnobrzeg – open world',
    ogDesc: 'A 3D browser game: the real Tarnobrzeg from OpenStreetMap. Drive, walk, take missions. No install – just the link.',
    twDesc: 'A 3D browser game: the real Tarnobrzeg from OpenStreetMap. No install – just the link.',
    ogAlt: 'TGA-TGB screenshot: the hero on the Market Square in Tarnobrzeg',
    ogLocale: 'en_US',
    loadtxt: 'Loading the map…',
    subtitle: 'Tarnobrzeg – open world · the city’s real street layout',
    langGroup: 'Language',
    langLabel: 'Language',
    btnHelp: 'Controls',
    btnTutor: 'Tutorial',
    btnSettings: 'Settings',
    btnAch: 'Achievements',
    setTitle: 'Settings',
    qLabel: 'Graphics quality',
    qLow: 'Low (phones)',
    qMed: 'Medium',
    qHigh: 'High (shadows)',
    autoQ: 'Automatic quality (follows FPS)',
    styleLabel: 'Graphics style',
    styleFull: 'Comic (full)',
    styleLite: 'Comic (light – phones)',
    styleClassic: 'Classic',
    timeLabel: 'Time of day',
    timeAuto: 'Automatic (real time)',
    timeDay: 'Day',
    timeDusk: 'Dusk',
    timeNight: 'Night',
    wxLabel: 'Weather',
    wxAuto: 'Automatic (real Tarnobrzeg weather)',
    wxOff: 'Off',
    wxClear: 'Clear',
    wxRain: 'Rain (wet, slippery)',
    wxSnow: 'Snow (very slippery)',
    wxFog: 'Fog',
    sens: 'Camera sensitivity (mouse / touch)',
    steer: 'Steering sensitivity (joystick)',
    btnSize: 'Button size',
    sfx: 'Engine and effects volume',
    leftHand: 'Left-handed layout (joystick on the right)',
    vibe: 'Vibrate on touch',
    radioAuto: 'Radio turns on in a car',
    saveTitle: 'Save backup',
    saveBlurb: 'Progress stays in this browser. Export it to a JSON file so it survives clearing site data or moving to another device. Import replaces the current save.',
    saveExport: 'Export save',
    saveImport: 'Import save',
    achTitle: 'Achievements',
    profileTitle: 'Player profile',
    creditsSum: 'Sources and licenses',
    creditsHtml: 'Fredoka font © The Fredoka Project Authors, OFL 1.1 — includes the Polish letters ą ć ę ł ń ó ś ź ż and Ą Ć Ę Ł Ń Ó Ś Ź Ż. Traffic cars from the Kenney Car Kit (CC0). Rally and street hatchbacks: kayquer/rally-cars-low-poly-3d-models (CC0). The city bus is an original model. Market Square shops: KayKit City Builder Bits, Kay Lousberg (CC0). City noise, footsteps, punches, police siren and engines: WebAudio synthesis in the game (AMBIENCE-CITY, FOOTSTEP), no external samples. Yuka © Mugen87, MIT (YUKA-STEER). three-mesh-bvh © Garrett Johnson, MIT (MESH-BVH). nipplejs © Yoann Moinet, MIT (NIPPLEJS). Map data <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a> (ODbL). <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Weather data by Open-Meteo.com</a> (CC BY 4.0). Building heights, roofs and roof colours: Źródło danych: GUGiK (lidar NMPT/NMT 2025, orthophotomap 2025). December Market Square models: Polyfork (polyfork.dev). Snow, cobblestone and asphalt textures: Poly Haven (polyhaven.com, CC0). Model compression: meshoptimizer © Arseny Kapoulkine, MIT. Terrain noise: FastNoise Lite © Jordan Peck, MIT.',
    mapTitle: 'TGA-TGB – map of Tarnobrzeg',
    mapHint: 'tap = GPS · two fingers = zoom',
    mapCancel: 'Cancel GPS',
    journalTitle: 'Mission journal',
    tutSkip: 'Skip',
    tutNext: 'Next',
    radioTitle: '📻 RADIO TGB',
    tipRadio: 'Radio (Q/R – stations, T – on/off)',
    tipJournal: 'Mission journal (J)',
    tipMap: 'Map (M)',
    tipNight: 'Time of day (N)',
    tipCam: 'Camera: chase / close / forward (C)',
    tipPause: 'Menu (Esc)',
    tipRadioPrev: 'Previous (Q)',
    tipRadioNext: 'Next (R)',
    tJump: 'JUMP',
    tCios: 'PUNCH',
    tUnik: 'DODGE',
    tRun: 'SPRINT',
    tHand: 'HAND',
    tBrake: 'BRAKE',
    tGas: 'GAS',
    helpHtml: '<h3>Controls – computer</h3><table>'
      + '<tr><td>W A S D / arrows</td><td>walk / drive</td></tr>'
      + '<tr><td>Mouse</td><td>look around (click to capture the cursor)</td></tr>'
      + '<tr><td>Shift</td><td>sprint · in a car: nitro (after the upgrade, also X)</td></tr>'
      + '<tr><td>Space</td><td>jump / handbrake – drift (drift points pay cash)</td></tr>'
      + '<tr><td>E or F</td><td>Get in / Get out · action (mission, teleport, paint shop, garage) · carjack a traffic car</td></tr>'
      + '<tr><td>M or the minimap</td><td>big map: drag, wheel or pinch, a tap sets GPS</td></tr>'
      + '<tr><td>J</td><td>mission journal (active / available / done)</td></tr>'
      + '<tr><td>G</td><td>clear your own GPS (the mission route comes back on the next step)</td></tr>'
      + '<tr><td>H</td><td>hide / show the objective panel (the mission and GPS keep going)</td></tr>'
      + '<tr><td>Q / R (or , .)</td><td>radio – previous / next station</td></tr>'
      + '<tr><td>T</td><td>radio – on / off (mute)</td></tr>'
      + '<tr><td>1 / 2</td><td>at the paint shop: paint 100 zł / repair 50 zł</td></tr>'
      + '<tr><td>1 – 4, ← →</td><td>in the garage: tabs (cars, showroom, tuning, paint) / pick a car</td></tr>'
      + '<tr><td>N</td><td>day / night</td></tr>'
      + '<tr><td>C</td><td>change camera (zoom)</td></tr>'
      + '<tr><td>Esc</td><td>pause / menu</td></tr></table>'
      + '<h3>Controls – phone</h3>'
      + '<p>Left stick – move. Drag the right side of the screen – camera behind you. Buttons: JUMP, SPRINT, GAS, BRAKE, HAND, Get in/Get out, MAP. Tap the minimap to open the big map (drag and pinch). Radio: 📻 and 📻▶.</p>'
      + '<p><b>Objective panel:</b> on a short screen it slides off to the left after a few seconds. A tab stays under the minimap (time and the next turn). Tap it to open the panel. On a computer, H does the same.</p>'
      + '<h3>Controls – gamepad (DualShock / DualSense / Xbox)</h3><table>'
      + '<tr><td>Left stick / d-pad</td><td>walk / steer in a car</td></tr>'
      + '<tr><td>Right stick</td><td>camera · aim at the shooting range</td></tr>'
      + '<tr><td>R2 / L2</td><td>car: gas / brake and reverse (analog) · underwater: up / down</td></tr>'
      + '<tr><td>✕</td><td>jump · handbrake (drift) · shoot at the range · START in the menu</td></tr>'
      + '<tr><td>○ or L3</td><td>sprint / nitro · closes windows (map, journal, dialog, garage)</td></tr>'
      + '<tr><td>△</td><td>Get in / Get out · action (mission, teleport, garage, paint shop)</td></tr>'
      + '<tr><td>□</td><td>mission journal</td></tr>'
      + '<tr><td>L1 / R1</td><td>radio: previous / next station · in the garage: tabs</td></tr>'
      + '<tr><td>Select</td><td>big map</td></tr>'
      + '<tr><td>Start</td><td>pause / menu</td></tr>'
      + '<tr><td>R3</td><td>change camera (zoom)</td></tr></table>'
      + '<p>The pad is detected after you press any button (the browser requires that). When it is connected, the touch buttons hide.</p>'
      + '<h3>How to play</h3>'
      + '<p><b>Achievements and jobs:</b> the menu (Esc) has an Achievements panel with a stats profile – 16 goals to earn. In the journal (J) the Jobs tab builds runs on real Tarnobrzeg streets from OSM data; every finished job pays on the spot.</p>'
      + '<p><b>Missions:</b> look for glowing posts with “!” or open the journal (J / 📒). After 5 story missions you unlock the finale at the Sulphur Museum. Challenges and longer jobs (potato pancakes from The Italiana on Kościuszki 7 out to Mokrzyszów, a letter from Dzików, a package to Siarkowiec) pay the full reward once – after that, only a record bonus.</p>'
      + '<p><b>GPS:</b> the blue line on the minimap follows streets or off-road paths. It does not cut through buildings or water. When the network cannot reach the goal, you get a straight-line distance and a message, with no fake line.</p>'
      + '<p><b>Police:</b> hitting a pedestrian, ramming a cruiser, stealing a car, or speeding past the police gives stars ★ (1–5). Lose the chase – stay out of sight until the stars stop flashing – or pull into a paint shop (pink marker, 50 zł). If they catch you: <b>BUSTED</b> (a fine, the police station). A wrecked car catches fire and explodes: <b>WASTED</b> (the hospital).</p>'
      + '<p><b>Radio:</b> 17 stations (Rock, Metal, Jazz, Chillout, Pop, House, Opera, Local – Radio Leliwa). Antyradio, Antyradio Classic Rock, Antyradio Hard, and Jazz Kultura are in the list. If a station fails, the radio skips to the next one. It starts on its own in a car.</p>'
      + '<p class="muted">Terrain around the city: <b>1 m DEM, GUGiK</b> (geoportal.gov.pl), 500 m grid; map and buildings: OpenStreetMap (ODbL).</p>',
  },
  pl: {
    docTitle: 'TGA-TGB – Tarnobrzeg – otwarty świat',
    metaDesc: 'TGA-TGB – gra 3D w otwartym świecie: prawdziwy Tarnobrzeg z danych OpenStreetMap. Jeździj autem i chodź pieszo.',
    ogTitle: 'TGA-TGB – Tarnobrzeg – otwarty świat',
    ogDesc: 'Gra 3D w przeglądarce: prawdziwy Tarnobrzeg z danych OpenStreetMap. Jeździj autem, chodź pieszo, bierz misje. Bez instalacji – wystarczy link.',
    twDesc: 'Gra 3D w przeglądarce: prawdziwy Tarnobrzeg z danych OpenStreetMap. Bez instalacji – wystarczy link.',
    ogAlt: 'Zrzut ekranu z gry TGA-TGB: bohater na Rynku w Tarnobrzegu',
    ogLocale: 'pl_PL',
    loadtxt: 'Wczytywanie mapy…',
    subtitle: 'Tarnobrzeg – open world · prawdziwy układ ulic miasta',
    langGroup: 'Język',
    langLabel: 'Język',
    btnHelp: 'Sterowanie',
    btnTutor: 'Samouczek',
    btnSettings: 'Ustawienia',
    btnAch: 'Osiągnięcia',
    setTitle: 'Ustawienia',
    qLabel: 'Jakość grafiki',
    qLow: 'Niska (telefony)',
    qMed: 'Średnia',
    qHigh: 'Wysoka (cienie)',
    autoQ: 'Automatyczna jakość (dobiera do FPS)',
    styleLabel: 'Styl grafiki',
    styleFull: 'Komiks (pełny)',
    styleLite: 'Komiks (lekki – telefony)',
    styleClassic: 'Klasyczny',
    timeLabel: 'Pora dnia',
    timeAuto: 'Automatycznie (prawdziwa godzina)',
    timeDay: 'Dzień',
    timeDusk: 'Zmierzch',
    timeNight: 'Noc',
    wxLabel: 'Pogoda',
    wxAuto: 'Automatycznie (prawdziwa pogoda Tarnobrzega)',
    wxOff: 'Wyłączona',
    wxClear: 'Bezchmurnie',
    wxRain: 'Deszcz (mokro, ślisko)',
    wxSnow: 'Śnieg (bardzo ślisko)',
    wxFog: 'Mgła',
    sens: 'Czułość kamery (mysz / dotyk)',
    steer: 'Czułość sterowania (joystick)',
    btnSize: 'Rozmiar przycisków',
    sfx: 'Głośność silnika i efektów',
    leftHand: 'Układ dla leworęcznych (joystick po prawej)',
    vibe: 'Wibracja przy dotyku',
    radioAuto: 'Radio włącza się w aucie',
    saveTitle: 'Kopia zapisu',
    saveBlurb: 'Postęp trzyma przeglądarka. Wyeksportuj go do pliku JSON, żeby przetrwał czyszczenie danych albo przejście na inne urządzenie. Import zastępuje obecny zapis.',
    saveExport: 'Eksportuj zapis',
    saveImport: 'Importuj zapis',
    achTitle: 'Osiągnięcia',
    profileTitle: 'Profil gracza',
    creditsSum: 'Źródła i licencje',
    creditsHtml: 'Czcionka Fredoka © The Fredoka Project Authors, licencja OFL 1.1 — polskie litery ą ć ę ł ń ó ś ź ż oraz wielkie Ą Ć Ę Ł Ń Ó Ś Ź Ż. Auta w ruchu z Kenney Car Kit (CC0). Auta rajdowe i hatchbacki uliczne: kayquer/rally-cars-low-poly-3d-models (CC0). Autobus miejski to własny model gry. Sklepy przy Rynku: KayKit City Builder Bits, Kay Lousberg (CC0). Szum miasta, kroki, ciosy, syrena policji i silniki: synteza WebAudio w grze (AMBIENCE-CITY, FOOTSTEP), bez zewnętrznych próbek. Yuka © Mugen87, MIT (YUKA-STEER). three-mesh-bvh © Garrett Johnson, MIT (MESH-BVH). nipplejs © Yoann Moinet, MIT (NIPPLEJS). Dane mapy <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a> (ODbL). <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Weather data by Open-Meteo.com</a> (CC BY 4.0). Wysokości, dachy i kolory dachów budynków: Źródło danych: GUGiK (lidar NMPT/NMT 2025, ortofotomapa 2025). Modele grudniowego Rynku: Polyfork (polyfork.dev). Tekstury śniegu, kostki i asfaltu: Poly Haven (polyhaven.com, CC0). Kompresja modeli: meshoptimizer © Arseny Kapoulkine, MIT. Szum terenu: FastNoise Lite © Jordan Peck, MIT. Na piątej ćwiartce stoi żółty wóz, ciężki i śliski, a za nim gęsty tłum: koń i źrebak.',
    mapTitle: 'TGA-TGB – mapa Tarnobrzega',
    mapHint: 'dotknięcie = GPS · dwa palce = zoom',
    mapCancel: 'Anuluj GPS',
    journalTitle: 'Dziennik misji',
    tutSkip: 'Pomiń',
    tutNext: 'Dalej',
    radioTitle: '📻 RADIO TGB',
    tipRadio: 'Radio (Q/R – stacje, T – wł./wył.)',
    tipJournal: 'Dziennik misji (J)',
    tipMap: 'Mapa (M)',
    tipNight: 'Pora dnia (N)',
    tipCam: 'Kamera: pogon / zbliżenie / do przodu (C)',
    tipPause: 'Menu (Esc)',
    tipRadioPrev: 'Poprzednia (Q)',
    tipRadioNext: 'Następna (R)',
    tJump: 'SKOK',
    tCios: 'CIOS',
    tUnik: 'UNIK',
    tRun: 'BIEG',
    tHand: 'RĘCZNY',
    tBrake: 'HAM.',
    tGas: 'GAZ',
    helpHtml: '<h3>Sterowanie – komputer</h3><table>'
      + '<tr><td>W A S D / strzałki</td><td>chodzenie / jazda</td></tr>'
      + '<tr><td>Mysz</td><td>rozglądanie się (kliknij, aby przechwycić kursor)</td></tr>'
      + '<tr><td>Shift</td><td>bieg · w aucie: nitro (po tuningu, też X)</td></tr>'
      + '<tr><td>Spacja</td><td>skok / hamulec ręczny – drift (punkty driftu = kasa)</td></tr>'
      + '<tr><td>E albo F</td><td>Wsiądź / Wysiądź · akcja (misja, teleport, lakiernia, garaż) · porwij auto z ruchu</td></tr>'
      + '<tr><td>M albo minimapa</td><td>duża mapa: przesuń, kółko albo uszczypnięcie, dotknięcie = GPS</td></tr>'
      + '<tr><td>J</td><td>dziennik misji (aktywna / dostępne / ukończone)</td></tr>'
      + '<tr><td>G</td><td>wyłącz własny GPS (trasa misji wraca przy kolejnym etapie)</td></tr>'
      + '<tr><td>H</td><td>schowaj / pokaż panel celu (misja i GPS lecą dalej)</td></tr>'
      + '<tr><td>Q / R  (lub , .)</td><td>radio – poprzednia / następna stacja</td></tr>'
      + '<tr><td>T</td><td>radio – włącz / wyłącz (wycisz)</td></tr>'
      + '<tr><td>1 / 2</td><td>w Lakierni: malowanie 100 zł / naprawa 50 zł</td></tr>'
      + '<tr><td>1 – 4, ← →</td><td>w Garażu: zakładki (auta, salon, tuning, lakier) / wybór auta</td></tr>'
      + '<tr><td>N</td><td>dzień / noc</td></tr>'
      + '<tr><td>C</td><td>zmiana kamery (zbliżenie)</td></tr>'
      + '<tr><td>Esc</td><td>pauza / menu</td></tr></table>'
      + '<h3>Sterowanie – telefon</h3>'
      + '<p>Lewy joystick – ruch. Przeciągnij prawą stronę ekranu – kamera zza pleców. Przyciski: SKOK, BIEG, GAZ, HAMULEC, RĘCZNY, Wsiądź/Wysiądź, MAPA. Dotknięcie minimapy otwiera dużą mapę (przesuwanie i uszczypnięcie). Radio: 📻 i 📻▶.</p>'
      + '<p><b>Panel celu:</b> na krótkim ekranie po kilku sekundach zjeżdża w lewo. Zostaje zakładka pod minimapą (czas i skręt). Dotknij jej, żeby rozwinąć. Na komputerze to samo robi klawisz H.</p>'
      + '<h3>Sterowanie – pad (DualShock / DualSense / Xbox)</h3><table>'
      + '<tr><td>Lewa gałka / krzyżak</td><td>chodzenie / skręt w aucie</td></tr>'
      + '<tr><td>Prawa gałka</td><td>kamera · na strzelnicy celownik</td></tr>'
      + '<tr><td>R2 / L2</td><td>auto: gaz / hamulec i wsteczny (analogowo) · pod wodą: w górę / w dół</td></tr>'
      + '<tr><td>✕</td><td>skok · hamulec ręczny (drift) · na strzelnicy strzał · w menu START</td></tr>'
      + '<tr><td>○ albo L3</td><td>bieg / nitro · zamyka okna (mapa, dziennik, dialog, garaż)</td></tr>'
      + '<tr><td>△</td><td>Wsiądź / Wysiądź · akcja (misja, teleport, garaż, lakiernia)</td></tr>'
      + '<tr><td>□</td><td>dziennik misji</td></tr>'
      + '<tr><td>L1 / R1</td><td>radio: poprzednia / następna stacja · w garażu: zakładki</td></tr>'
      + '<tr><td>Select</td><td>duża mapa</td></tr>'
      + '<tr><td>Start</td><td>pauza / menu</td></tr>'
      + '<tr><td>R3</td><td>zmiana kamery (zbliżenie)</td></tr></table>'
      + '<p>Pad wykrywa się po naciśnięciu dowolnego przycisku (przeglądarka tak wymaga). Gdy jest podłączony, przyciski dotykowe znikają.</p>'
      + '<h3>Jak grać</h3>'
      + '<p><b>Osiągnięcia i zlecenia:</b> w menu (Esc) jest panel Osiągnięcia z profilem statystyk – 16 celów do zdobycia. W dzienniku (J) zakładka Zlecenia generuje kursy na prawdziwe ulice Tarnobrzegu z danych OSM; każde ukończone zlecenie płaci od razu.</p>'
      + '<p><b>Misje:</b> szukaj świecących słupów z „!” albo otwórz dziennik (J / 📒). Po 5 misjach fabularnych odblokujesz finał przy Muzeum Siarki. Wyzwania i dłuższe roboty (placki z The Italiana na Kościuszki 7 do Mokrzyszowa, list z Dzikowa, paczka na Siarkowiec) płacą pełną nagrodę raz – potem tylko za rekord.</p>'
      + '<p><b>GPS:</b> niebieska linia na minimapie idzie po ulicach albo ścieżkach off-road. Nie przecina budynków ani wody. Gdy sieci nie łączy celu, zostaje odległość w linii prostej i komunikat, bez fałszywej kreski.</p>'
      + '<p><b>Policja:</b> potrącenie pieszego, staranowanie radiowozu, kradzież auta czy pędzenie obok policji dają gwiazdki ★ (1–5). Zgub pościg – zniknij policji z oczu, aż gwiazdki przestaną migać, albo wjedź do Lakierni (różowy znacznik, 50 zł). Gdy cię złapią: <b>ZATRZYMANY</b> (mandat, Komenda). Rozbite auto zapala się i wybucha: <b>ROZBITY</b> (Szpital).</p>'
      + '<p><b>Radio:</b> 17 stacji (Rock, Metal, Jazz, Chillout, Pop, House, Opera, Lokalne – Radio Leliwa). Jest Antyradio, Antyradio Classic Rock, Antyradio Hard i Jazz Kultura. Gdy stacja nie działa, radio samo włącza następną. W aucie startuje samo.</p>'
      + '<p class="muted">Rzeźba terenu wokół miasta: <b>NMT 1 m, GUGiK</b> (geoportal.gov.pl), siatka 500 m; mapa i budynki: OpenStreetMap (ODbL).</p>',
  },
};

function applyDom() {
  const pack = COPY[LANG] || COPY.en;
  document.documentElement.lang = LANG;
  document.documentElement.dataset.lang = LANG;
  document.title = pack.docTitle;
  const setMeta = (sel, attr, val) => { const el = document.querySelector(sel); if (el && val != null) el.setAttribute(attr, val); };
  setMeta('meta[name="description"]', 'content', pack.metaDesc);
  setMeta('meta[property="og:title"]', 'content', pack.ogTitle);
  setMeta('meta[property="og:description"]', 'content', pack.ogDesc);
  setMeta('meta[property="og:locale"]', 'content', pack.ogLocale);
  setMeta('meta[property="og:image:alt"]', 'content', pack.ogAlt);
  setMeta('meta[name="twitter:title"]', 'content', pack.ogTitle);
  setMeta('meta[name="twitter:description"]', 'content', pack.twDesc);
  setMeta('meta[name="twitter:image:alt"]', 'content', pack.ogAlt);
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const v = pack[el.getAttribute('data-i18n')];
    if (v != null) el.textContent = v;
  });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    const v = pack[el.getAttribute('data-i18n-html')];
    if (v != null) el.innerHTML = v;
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const v = pack[el.getAttribute('data-i18n-title')];
    if (v != null) el.title = v;
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    const v = pack[el.getAttribute('data-i18n-aria')];
    if (v != null) el.setAttribute('aria-label', v);
  });
}
function paintLangBtns() {
  document.querySelectorAll('[data-set-lang]').forEach((b) => {
    const on = b.getAttribute('data-set-lang') === LANG;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}
function setLang(lang) {
  if (lang !== 'en' && lang !== 'pl') return;
  LANG = lang;
  try { localStorage.setItem(LANG_KEY, LANG); } catch (e) { /* ignore */ }
  applyDom();
  paintLangBtns();
  if (typeof i18nAfter === 'function') i18nAfter();
}
document.addEventListener('click', (e) => {
  const b = e.target && e.target.closest ? e.target.closest('[data-set-lang]') : null;
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
  setLang(b.getAttribute('data-set-lang'));
});
applyDom();
paintLangBtns();

const I18N_SPRITES = [];
function watchLabel(sprite, pl, en) { I18N_SPRITES.push({ sprite: sprite, pl: pl, en: en }); }
function refreshLabels() {
  if (typeof setLabelText !== 'function') return;
  for (const it of I18N_SPRITES) setLabelText(it.sprite, txt(it.pl, it.en));
}

function i18nAfter() {
  applyDom();
  paintLangBtns();
  if (typeof refreshLabels === 'function') refreshLabels();
  if (typeof paintRangeSign === 'function') paintRangeSign();
  if (typeof rangeChrome === 'function') rangeChrome();
  if (typeof missionChrome === 'function') missionChrome();
  if (typeof garageChrome === 'function' && $('gFoot')) garageChrome();
  if (typeof autoqSync === 'function') autoqSync();
  if (typeof radioUI === 'function') radioUI();
  if (typeof renderAch === 'function' && $('achBox') && !$('achBox').classList.contains('hidden')) renderAch();
  if (typeof G !== 'undefined' && G.journalOpen && typeof renderJournal === 'function') renderJournal();
  if (typeof GAR !== 'undefined' && GAR.open && typeof garageRender === 'function') garageRender();
  if (typeof POL !== 'undefined' && POL.shop && typeof shopOpen === 'function') shopOpen(POL.shop);
  if (typeof MIS !== 'undefined' && MIS.dlg && typeof dialogOpen === 'function') dialogOpen(MIS.dlg, true);
  if (typeof G !== 'undefined' && G.tutor && typeof tutorShow === 'function') tutorShow();
  if (typeof buildTravelList === 'function' && $('travelList')) buildTravelList();
  if (typeof G !== 'undefined') {
    G.street = ''; G.tLbl = '';
    if (G.started && typeof updateStreet === 'function') updateStreet();
  }
  if (typeof NAV !== 'undefined' && NAV.on) NAV.dirty = true;
  const mode = $('mapGpsMode');
  if (mode && typeof BM !== 'undefined') mode.textContent = BM.gpsClick ? txt('Klik: GPS', 'Click: GPS') : txt('Klik: teleport', 'Click: teleport');
  const start = $('btnStart');
  const menu = $('menu');
  if (start && typeof G !== 'undefined' && G.started && menu && !menu.classList.contains('hidden')) start.textContent = txt('WZNÓW', 'RESUME');
  else if (start && (!G || !G.started)) start.textContent = 'START';
}
