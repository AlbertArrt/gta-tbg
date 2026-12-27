# TGA-TGB – Tarnobrzeg – open world

Przeglądarkowa gra 3D z otwartym światem, której mapą jest **Tarnobrzeg**. Można chodzić pieszo albo jeździć samochodem po prawdziwym układzie ulic. Ulice, budynki, rzeki, jeziora, parki i lasy pochodzą z **OpenStreetMap**.

> Dane mapy © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licencja **ODbL**.
> Silnik grafiki: [three.js](https://threejs.org) r160, licencja MIT (dołączony w `vendor/`).
> Czcionka: [Fredoka](https://fonts.google.com/specimen/Fredoka) (OFL 1.1, podzbiór z polskimi literami). Dodatkowe auta: [Kenney Car Kit](https://kenney.nl/assets/car-kit) (CC0). Auta rajdowe i dwa hatchbacki uliczne: [kayquer/rally-cars-low-poly-3d-models](https://github.com/kayquer/rally-cars-low-poly-3d-models) (CC0 1.0). Autobus jest modelem własnym. Trzy sklepy przy Rynku: [KayKit City Builder Bits](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0) (CC0, Kay Lousberg).
> „TGA-TGB” (wcześniej GTA TBG) to fanowski projekt hobbystyczny. Logo jest własnym projektem i nie korzysta z materiałów Rockstar Games.
> Szum miasta, kroki, ciosy, syrena policji i silniki są syntetyzowane w przeglądarce (WebAudio). Nie ma zewnętrznych próbek dźwięku ani nagrań z obcych projektów. Licencja: własna synteza w tym repozytorium, bez ograniczeń użycia komercyjnego. Szum miasta milknie, gdy gra radio. Suwak „Głośność silnika i efektów” ścisza też te odgłosy; zero to cisza. Syrena milknie po zakończeniu pościgu.
> Biblioteki (MIT): [Yuka](https://github.com/Mugen87/yuka) © Mugen87 — sterowanie pieszych i ruchu (`YUKA-STEER`). [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) © Garrett Johnson — BVH przy kamerze i kolizjach (`MESH-BVH`). [nipplejs](https://github.com/yoannmoinet/nipplejs) © Yoann Moinet — joystick na telefonie (`NIPPLEJS`).
> Zleceniodawcy misji mają prostą rutynę według czasu lokalnego (Europe/Warsaw): 7:00–22:00 stoją na posterunku, na chwilę odchodzą kilka metrów, w nocy są senni, ale nadal da się z nimi pogadać. Pamiętają kilka ostatnich spotkań w tej przeglądarce i witają inaczej, gdy są zadowoleni albo źli (`NPC-ROUTINE`).
> Nie ma sygnalizacji świetlnej: skrzyżowania są niesygnalizowane, a auta z ruchu przejeżdżają je bez zatrzymywania. Słupy (`TRAFFIC-LIGHTS`) zostały usunięte, bo nie stały na swoich miejscach.
> Drzewa mają pnie, o które można stuknąć (`TREE-COLLIDE`). Głęboka woda zatrzymuje auto („Auto nie pływa!”) i pieszych. Wąski ciek i brzeg jeziora to płycizna: jedzie się wolno, z pluskiem (`WATER-BLOCK`, `SHALLOWS`). Mosty z OSM mają pomost i poręcze (`BRIDGES`).

## Jak uruchomić

### 1. Jeden plik, offline (także na Androidzie)
Otwórz plik **`gta-tbg-single.html`**. Ma ok. 3,7 MB i zawiera całą grę: silnik, dane mapy i grafikę.
- **Komputer:** kliknij plik dwa razy. Otworzy się Chrome, Edge albo Firefox.
- **Android:** skopiuj plik do telefonu, na przykład do folderu *Pobrane*. Następnie otwórz go w Chrome (Menedżer plików → Otwórz za pomocą → Chrome) albo wpisz w pasku adresu `file:///sdcard/Download/gta-tbg-single.html`.
- Do gry nie jest potrzebny internet. Wyjątkiem jest radio, które działa tylko online.

### 2. Folder na serwerze statycznym
W katalogu z plikiem `index.html` (korzeń tego repozytorium):
```bash
python3 -m http.server 8000
# otwórz http://localhost:8000
```
Wersja z folderu nie zadziała po dwukrotnym kliknięciu `index.html`, bo przeglądarka blokuje wtedy wczytywanie modułów ES i pliku JSON. Do tego służy plik `gta-tbg-single.html`.

### 3. GitHub Pages
Rozpakuj **`gta-tbg-web.zip`** tak, aby w katalogu głównym repozytorium leżały pliki, a nie dodatkowy folder:

```
index.html
main.js
style.css
manifest.webmanifest
icon.svg
sw.js
icon-192.png
icon-512.png
icon-512-maskable.png
apple-touch-icon.png
data/tarnobrzeg.json
data/tarnobrzeg_dem.json
fonts/fredoka-400.woff
fonts/fredoka-600.woff
fonts/fredoka-700.woff
fonts/OFL-Fredoka.txt
vendor/three.module.min.js
vendor/game-libs.js
```

1. `git add . && git commit -m "TGA-TGB" && git push`
2. **Settings → Pages → Source: Deploy from a branch**, gałąź `main`, katalog `/ (root)`.
3. Po chwili gra jest pod `https://<login>.github.io/<repo>/`.

Plik `gta-tbg-single.html` nie jest potrzebny na Pages. Wystarczy do gry offline.

## Sterowanie

| Komputer | Działanie |
|---|---|
| W A S D / strzałki | chodzenie / jazda |
| Mysz (kliknij ekran) | rozglądanie się |
| Shift | bieg (pieszo) / **nitro** (w aucie, po kupieniu w garażu) |
| Spacja | skok (pieszo) / hamulec ręczny i **drift → kasa** (w aucie) |
| E (lub F) | Wsiądź / Wysiądź, **porwij auto z ruchu** (kierowca ucieka), rozmowa ze zleceniodawcą misji, przyjęcie misji, **wejście do garażu**, **wyścig motorówek** przy pomoście. Na telefonie ten sam przycisk nazywa się Wsiądź, Wysiądź albo AKCJA. |
| Esc | zamknięcie okna misji / lakierni, pauza / menu |
| 1 / 2 | w lakierni: przemaluj (100 zł) / napraw (50 zł) |
| 1 – 4, ← → | w garażu: zakładki (Moje auta / Salon / Tuning / Lakier) i wybór auta |
| M albo klik w minimapę | duża mapa: przeciągnij, kółko albo uszczypnięcie. Dotknięcie punktu ustawia GPS. Lista miejsc nadal teleportuje. |
| J | dziennik misji |
| G | wyłącz własny punkt GPS |
| H | schowaj / pokaż panel celu (nie pauzuje misji ani GPS) |
| R lub `.` / Q lub `,` | radio: następna / poprzednia stacja |
| T | radio: włącz / wyłącz |
| N | dzień / noc |
| C | zbliżenie kamery |

### Pad (Gamepad API, układ „standard”)
DualShock 3/4, DualSense, Xbox i inne. Pad wykrywa się po naciśnięciu dowolnego przycisku. Gdy jest aktywny, przyciski dotykowe znikają. Martwa strefa gałek 20%.

| Pad | Działanie |
|---|---|
| Lewa gałka / krzyżak | chodzenie · skręt w aucie (analogowy) |
| Prawa gałka | kamera · na strzelnicy celownik |
| R2 / L2 | auto: gaz / hamulec i wsteczny |
| ✕ | skok · hamulec ręczny (drift) · strzał na strzelnicy · w menu START |
| ○ lub L3 | bieg / nitro · zamyka okna |
| △ | Wsiądź / Wysiądź, akcja (misja, teleport, garaż, lakiernia, wyścig motorówek) |
| □ | dziennik misji |
| L1 / R1 | radio poprzednia / następna · w garażu zakładki |
| Select / Start | mapa / pauza |
| R3 | zbliżenie kamery |

Kod: `src/04v_gamepad.js` (odpytywanie co klatkę, przyciski → te same zdarzenia klawiatury co na komputerze, gałki → `G.pad`).

### Telefon (dotyk)
- **Prawdziwy wielodotyk:** joystick, gaz/hamulec i obracanie kamery działają jednocześnie – każdy palec jest śledzony osobno (Pointer Events, `pointerId`).
- **Pływający joystick:** dotknij gdziekolwiek w lewej części ekranu – środek joysticka pojawia się pod kciukiem i podąża za nim, gdy palec wyjedzie poza zasięg. Mała martwa strefa i płynna (analogowa) krzywa odpowiedzi.
- **W aucie:** joystick = analogowy skręt (słabszy przy dużej prędkości, wygładzany), **GAZ / HAM. / RĘCZNY** to przyciski „trzymaj”; można przesuwać palec między GAZ i HAM. bez odrywania. **RĘCZNY + skręt = drift.** Przycisk **🔥NITRO** pojawia się, gdy auto ma nitro.
- Przyciski reagują już przy dotknięciu (bez 300 ms opóźnienia), mają strefę trafienia większą od rysunku (min. ~64 px, rośnie z ekranem), widoczny stan wciśnięcia i opcjonalną krótką wibrację.
- Strona nie przewija się, nie powiększa, nie zaznacza tekstu i nie pokazuje menu długiego przytrzymania. Gdy palec zjedzie z ekranu, przyjdzie `pointercancel`, okno straci fokus albo karta zostanie ukryta – wszystkie wejścia są zerowane (nic się nie „zacina”).
- **Ustawienia (zapisywane w przeglądarce):** *Czułość kamery*, *Czułość sterowania*, *Rozmiar przycisków* (80–150%), *Układ dla leworęcznych* (joystick po prawej, przyciski po lewej), *Wibracje*, *Głośność silnika i efektów*.
- Na górze: 📻 radio, 📒 dziennik, 🗺️ mapa, 🌙 dzień/noc, ⏸ pauza. Testowane w poziomie 844×390 i 1280×720.

## Co jest w grze
- **Miasto z OSM:**
  - ok. 10 000 budynków z wysokością z OSM albo z oszacowaną wysokością;
  - ok. 5 500 odcinków dróg, chodniki z krawężnikami, przejścia dla pieszych (zebry), Wisła, jeziora, parki, lasy i ok. 45 000 drzew.
  - Obszar to ok. 9,2 × 9,2 km (50.522–50.605 N, 21.605–21.735 E): centrum, Dzików, Serbinów, Mokrzyszów, Siarkowiec oraz Jezioro Tarnobrzeskie.
- **Rzeźba terenu z NMT:** za krawędzią miasta widać przewyższenia z NMT 1 m GUGiK (PL-EVRF2007-NH). `tools/fetch_dem.py` pobiera punkty co 500 m i zapisuje siatkę 161×161 (80×80 km, wysokości względem 160 m n.p.m.) do `data/tarnobrzeg_dem.json`. Rysuje ją `src/02d_relief.js`. To tylko scenografia: dopóki od środka mapy nie odejdzie się o więcej niż 6 km na osi wschód–zachód albo północ–południe, siatka leży na płycie miasta (y = 0). Miasto, drogi, budynki i kolizje zostają płaskie. Strefa off-road nad jeziorem ma osobny, proceduralny teren (`src/04b_offroad.js`) i nie korzysta z tej siatki.
- **Styl komiksowy** (Ustawienia → *Styl*): kontury, ciepłe cieniowanie „cel”, jasnoniebieskie niebo, kolorowe elewacje, czerwone dachówki, płaskie dachy z nadbudówkami, limonkowa trawa, ciemny asfalt z białymi pasami, puszyste drzewa i żywopłoty, czcionka Fredoka.
- **Elewacje (komiks):** jeden atlas na wszystkie ściany (FASADA-ATLAS), bez nowych plików z sieci. Każde piętro ma okna i gzyms, narożniki mają boniowanie, a parter przy ulicy głównej (albo sklep z OSM) dostaje witrynę z czerwonym pasem. W centrum nad ścianą jest też cienka krawędź dachu. Bloki dostają kilka płyt balkonów. Domy ze stromym dachem mają komin.
- **Kościół Wniebowzięcia NMP:** przy Placu Bartosza Głowackiego, na śladzie kościoła dominikanów z OSM (ok. 84 m na zachód i 70 m na południe od środka Rynku). Nawa, wieża z otworami dzwonnicy, tarcze zegara, iglica i krzyż. Obrys budynku zostaje kolizją. To własny model komiksowy, nie siatka z zewnątrz.
  - **Niska:** atlas, kominy i nadbudówki dachów. Balkony są w pamięci, ale się nie rysują.
  - **Średnia:** balkony do około 130 m.
  - **Wysoka:** balkony do około 170 m.
- **Pierzeje:** wąskie szczeliny między sąsiednimi elewacjami (do 2 m na niskiej jakości, do 3 m na średniej i wysokiej) dostają ścianę w tym samym stylu. W Rynku i na Serbinowie cofnięte budynki dosuwają się do chodnika, a dziura w pierzei do około 18 m (24 m na wysokiej) dostaje niską zabudowę z tyłu. Kod wysokiej jakości umie też postawić jeden prosty dom albo pawilon na małej pustej działce w tych rejonach; na obecnej mapie takie działki są już zabudowane, więc ta przebudowa ich nie dodała. To nie są budynki z OSM. Niska jakość zostawia tylko krótkie wstawki.
  - **Klasyczny:** poprzednie gładkie ściany, bez tego atlasu.
  - *Komiks (pełny)* – z konturami (domyślnie na komputerze), *Komiks (lekki)* – bez kosztownego przejścia konturów (domyślnie na telefonie), *Klasyczny* – wcześniejszy wygląd.
- **Ruch uliczny:** auta AI jeżdżą po grafie ulic z OSM prawym pasem, skręcają na skrzyżowaniach, zatrzymują się za innymi autami i przed graczem (15 / 22 / 30 aut zależnie od jakości), przechodnie idą po chodniku (albo po ciągu pieszym z mapy), a jezdnię przecinają tylko na skrzyżowaniu. W ruchu jeżdżą też hatchbacki Brigadeiro 1.8 i Jujuba 1.0 (CC0) — można je ukraść jak zwykłe auta z ulicy.
- **Rajd nad jeziorem:** przy starcie odcinka stoją Ágata 16 (auto na linii), Turmalina 16, Vendaval B i Corisco 20. Pickup Jararaca 30 stoi przy szutrze nad jeziorem. Teleport z dziennika albo z mapy. Modele są w paczce gry, bez pobierania z sieci.
- **Zaparkowane auta:** stoją przy krawężnikach szerszych ulic, na parkingach z OSM i przy blokach. Miejsca są stałe. Blisko gracza to zwykłe auta (kolizja, można wsiąść i ukraść); dalej rysuje je jedna instancja, żeby nie obciążać klatki. Nie stają w pasie ruchu, na skrzyżowaniach, rondach, zebrach, torach, wodzie, w budynkach ani na znacznikach misji i trasie rajdu.
- **Ludzie:** gracz, zleceniodawcy i policjanci pieszo mają ten sam komiksowy model: oczy, fryzura (krótka, długa, kok, kucyk albo czapka), czasem kurtka, spódnica albo plecak. Przechodnie z ruchu dzielą jedną siatkę instancji. Kolory koszul, spodni, skóry i włosów są losowe; sylwetkę dopina czapka, długie włosy, kok, kucyk, kurtka, spódnica albo plecak. W marszu nogi i ręce idą naprzemiennie, tułów lekko podskakuje; z bliska (poza niską jakością) noga zgina się w kolanie. Daleko zostaje głowa i tułów. Niska jakość: do 12 osób, szczegóły do ~36 m, proste nogi, znikają po ~150 m. Średnia: 20 osób, szczegóły ~70 m, znikają ~210 m. Wysoka: 30 osób, szczegóły ~110 m, znikają ~260 m. Stojący zleceniodawca lekko się kołysze.
  Kolizje z autami i budynkami uszkadzają auto (pasek HP). Przy 0 HP auto dymi, płonie i wybucha.
- **Policja i gwiazdki ★1–5:** potrącenie przechodnia (przewraca się i wstaje), taranowanie radiowozu, kradzież auta, zbyt szybka jazda obok policji. Radiowozy mają kontury, migające koguty i syrenę (Web Audio), ścigają cię i taranują, przy 4–5 ★ stawiają blokady, wysiadają też policjanci pieszo.
  - **Ucieczka:** zgub radiowozy (gwiazdki migają, gdy policja cię nie widzi – policja przeszukuje miejsce, gdzie cię ostatnio widziała) albo wjedź do **lakierni** (Warsztat, DULUX, przy myjni) – przemalowanie za 50 zł kasuje gwiazdki.
  - **ZATRZYMANY** – złapany przez policję: odrodzenie przed Komendą Policji (mandat 50 zł + 10% gotówki).
  - **ROZBITY** – tylko po wybuchu twojego auta: odrodzenie przed Szpitalem (75 zł + 5% gotówki).
- **Misje w prawdziwych miejscach:** świecące postacie z „!”, okienka dialogowe po polsku, znaczniki na minimapie i mapie M, nagrody w złotówkach. Postęp i gotówka zapisują się w przeglądarce (`localStorage`, klucz `gtatbg_save`).
- **Strzelnica Zwierzyniec:** w Lesie Zwierzyniec, przy ulicy Borów (znacznik na mapie). Zadaszona budka, lada, numery torów i parawan z belami – w mieście nie ma broni i nie strzela się do ludzi ani zwierząt. Na czas rundy zwykły HUD miasta znika. Zostaje fala, czas, punkty i magazynek (5 kropek, łącznie 15 nabojów). Trzy tory, za parawanem drzewa. Cele to tylko owoce: dynia (duża, wolna), melon, arbuz (najszybszy i najcenniejszy). Ruszają się po szynie, część się buja, część wyskakuje i chowa. Trafienie rozpryskuje owoc, pudło zostawia dziurę w parawanie. Minuta: rozgrzewka, tory i wahadła, wyskakujące, na końcu złote owoce. 15 nabojów, magazynek po 5, krótkie przeładowanie między falami. Komputer: mysz i klik. Telefon: palec celuje, przycisk STRZAŁ. Wynik z celności, serii i pozostałego czasu. Przyzwoity przebieg płaci około 150–250 zł (górka 280 zł). Rekord punktowy jest w dzienniku, wyzwanie można powtarzać. Wyjście: przycisk albo E, wracasz w to samo miejsce. Niska jakość: najwyżej dwa cele naraz i prostsze owoce.
- **Dziennik (J albo 📒):** zakładki Aktywna / Dostępne / Ukończone, kroki, nagroda, rekord. Przyciski Przyjmij, GPS, Od nowa i Anuluj. Otwarty dziennik i mapa zatrzymują zegar misji.
- **Panel celu:** na krótkim ekranie (telefon w poziomie) po około 4 s zjeżdża w lewo. Zostaje zakładka pod minimapą, co najmniej 44 px, z czasem i krótkim kierunkiem. Dotknięcie albo klawisz **H** rozwija i chowa panel. Ręczny wybór zostaje na czas misji – kolejny etap sam go nie otwiera. Na wyższym ekranie panel startuje rozwinięty. Zwijanie nie pauzuje gry i nie zeruje GPS. Długi opis przewija się w wąskiej karcie, żeby nie zasłaniać jezdni.
- **GPS:** niebieska linia na minimapie i kilka strzałek na jezdni. Liczona jest po grafie ulic (tym samym, co ruch), a nad jeziorem po ścieżkach OSM. Nie idzie skrótem przez budynek ani wodę. Gdy sieć się urywa, linia staje, a napis podaje odległość w linii prostej albo „dalej pieszo”. Cel misji podmienia się sam przy kolejnym etapie. Własny cel: przycisk GPS na mapie albo tryb „Klik: GPS”. **G** albo „Anuluj GPS” kasuje własny cel.
- **Samouczek:** cztery krótkie karty przy pierwszym uruchomieniu (Pomiń / Dalej). Ponownie z menu: **Samouczek**.

| Misja | Gdzie | Zadanie | Nagroda |
|---|---|---|---|
| Taryfa do Dzikowa | Rynek | zawieź pasażera taksówką do Zamku w Dzikowie w 2,5 min | 150 zł + premia za czas |
| Pizza z Harendy | Harenda | 3 dostawy w 4 min (skuter) | 120 zł + napiwki |
| Wyścig uliczny | Urząd Miasta | wyścig z 2 rywalami przez Stację i Serbinów | 250 zł |
| Ucieczka spod PKS | Dworzec PKS | dostajesz 3 ★ – zgub policję w 3 minuty (lakiernia też się liczy) | 300 zł |
| Zgarnij auto prezesa | Serbinów | ukradnij złote auto i dowieź do Warsztatu w jak najlepszym stanie | do 350 zł |
| Rajd Głowackiego | pomnik Głowackiego | przejazd off-road w < 4 min | 400 zł |
| Kurier z leków | Stacja paliw | leki do apteki przy szpitalu w 2,5 min, max 2 stłuczki | 200 zł |
| Legenda Tarnobrzega (finał) | Muzeum Siarki | po 5 misjach fabularnych: 4 ★ → Dzików, potem zgub policję | 1000 zł |

Powyższe misje fabularne nadal płacą pełną nagrodę przy każdym zaliczeniu.

### Wyzwania (nowe, powtarzalne)
Pełna kwota tylko za pierwszym razem. Kolejny przejazd zapisuje rekord i daje **40 zł**, jeśli rekord jest lepszy. Nie da się odebrać nagrody drugi raz przez powtórkę.

| Wyzwanie | Gdzie | Zadanie | Nagroda |
|---|---|---|---|
| Kursy po mieście | postój przy Banku Pekao | 3 losowe kursy pod prawdziwe adresy (zamek, szpital, PKS, stacja, Serbinów, Barbara, targ, stadion, urząd). Limit kursu z długości ulic | 180 zł + premia za zapas czasu |
| Dostawa z targowiska | Plac Targowy | jabłka i ziemniaki, 2 losowe adresy | 150 zł + mała premia |
| Próba uliczna | Plac Tysiąclecia | solo, checkpointy: stadion → szpital → urząd → Rynek. Limit ≈ długość / 8 m/s + zapas (min. 3 min) | 230 zł |
| Próba nad jeziorem | plaża Jeziora Tarnobrzeskiego | 4 checkpointy off-road w odwrotnej kolejności niż rajd Głowackiego. Trzeba wjechać na ścieżkę (albo teleport przy pomniku) | 260 zł |
| Drift pod Lidlem | parking przy Lidlu | 800 pkt driftu w 75 s wewnątrz żółtego kółka | 210 zł (rekord = punkty) |
| Tort do Dzikowa | piekarnia Skalski | zamek bez utraty HP. Otarcie poniżej progu obrażeń się nie liczy. Kilka sekund na wyjechanie | 240 zł |

### Dłuższe misje
Kilka etapów na jedną robotę: odbiór, dojazd, dostawa, czasem pościg. Dziennik pokazuje kroki. GPS przelicza się sam przy zmianie etapu. Pełna nagroda raz, potem premia za rekord czasu.

| Misja | Gdzie | Etapy | Nagroda |
|---|---|---|---|
| Dostawa placków ziemniaczanych | The Italiana, ul. Kościuszki 7 | odbiór placków, skuter, dom przy ul. Chłopskiej w Mokrzyszowie. Pasek stanu: uderzenie osypuje placki | 280 zł + premia za zapas czasu |
| List z Dzikowa | brama Zamku w Dzikowie | auto, list przy bramie (do parku nie wchodzi ulica), Urząd Miasta, odpowiedź na stację kolejową | 260 zł |
| Paczka na Siarkowiec | Dworzec PKS | furgonetka, odbiór na stacji, 2 ★ i dojazd do kościoła św. Barbary | 290 zł |

- **📻 Radio (jak w GTA):** 17 stacji w 8 gatunkach. W aucie włącza się samo i pokazuje nazwę stacji, pieszo – ikoną 📻 w HUD. Tytuł utworu pobierany na żywo (SomaFM, Jazz Kultura, Radio Leliwa). Gdy strumień nie wstanie, radio pisze „Stacja nie działa – następna.” i przełącza się dalej. Bez internetu pokazuje krótki komunikat, a gra działa dalej. Lista stacji jest w jednej tablicy `RADIO_STATIONS` w `src/01_head.js`.

| # | Gatunek | Stacja | Strumień | Źródło |
|---|---|---|---|---|
| 1 | Rock | Antyradio | `https://r.dcs.redcdn.pl/sc/o2/Eurozet/live/antyradio.livx?audio=5` | antyradio.pl |
| 2 | Rock | Antyradio Classic Rock | `https://an.cdn.eurozet.pl/ANTCLA.mp3` | antyradio.pl |
| 3 | Rock | Antyradio Hard | `https://an.cdn.eurozet.pl/ANTHAR.mp3` | antyradio.pl |
| 4 | Rock | Radio Paradise – Rock Mix | `https://stream.radioparadise.com/rock-128` | radioparadise.com |
| 5 | Rock | SomaFM Left Coast 70s | `https://ice2.somafm.com/seventies-128-mp3` | somafm.com |
| 6 | Metal | SomaFM Metal Detector | `https://ice2.somafm.com/metal-128-mp3` | somafm.com |
| 7 | Jazz | Jazz Kultura | `https://stream.radio.co/s1136b59f3/listen` | jazzkultura.pl |
| 8 | Jazz | SomaFM Sonic Universe | `https://ice2.somafm.com/sonicuniverse-128-mp3` | somafm.com |
| 9 | Jazz | SmoothJazz.com | `https://smoothjazz.cdnstream1.com/2585_128.mp3` | smoothjazz.com |
| 10 | Chillout | SomaFM Groove Salad | `https://ice2.somafm.com/groovesalad-128-mp3` | somafm.com |
| 11 | Chillout | Radio Paradise – Mellow Mix | `https://stream.radioparadise.com/mellow-128` | radioparadise.com |
| 12 | Pop | SomaFM PopTron | `https://ice2.somafm.com/poptron-128-mp3` | somafm.com |
| 13 | Pop | SomaFM Indie Pop Rocks! | `https://ice2.somafm.com/indiepop-128-mp3` | somafm.com |
| 14 | House | SomaFM Beat Blender | `https://ice2.somafm.com/beatblender-128-mp3` | somafm.com |
| 15 | House | Technolovers Deep House | `https://stream.technolovers.fm/deep-house` | technolovers.fm |
| 16 | Opera | Opera | `https://stream.klassikradio.de/opera/mp3-128/radiobrowser` | klassikradio.de |
| 17 | Lokalne | Radio Leliwa (Tarnobrzeg) | `https://streaming.g-news.pl/radio/8050/leliwa` | leliwa.pl |

  Tytuły utworów: `https://somafm.com/songs/<kanał>.json` (SomaFM), `https://public.radio.co/stations/s1136b59f3/status` (Jazz Kultura) i `https://streaming.g-news.pl/api/nowplaying/leliwa` (Leliwa). Radio Paradise i Antyradio nie podają tytułu przeglądarce. Wszystkie strumienie należą do ich nadawców – gra tylko je odtwarza.
- **HUD:** prędkościomierz, minimapa z obrotem, gwiazdki, gotówka, pasek HP auta, nazwa ulicy, mapa M z szybką podróżą (niedostępna przy gwiazdkach).
- **Grafika:** cykl dnia i nocy, chunki z ukrywaniem niewidocznych, jakość Niska / Średnia / Wysoka (z cieniami). Komiks ma twardsze pasy cienia, wcześniejszą mgłę i lekką korekcję koloru (cieplej, winieta) także na niskiej jakości. Pełny styl powyżej niskiej jakości dokłada kontury z głębi. Chmury i drobne meble uliczne są instancjami (bez latarni ulicznych); w nocy przy elewacjach zwróconych do jezdni leżą ciepłe plamy światła z witryn (jeden instancjonowany mesh, bez słupów i świateł punktowych); pod autami i ludźmi leży płaska plama cienia, bez map cieni.
  Kontury budynków w stylu komiksowym rysują się tylko w pobliżu kamery (Niska 200 m, Średnia 320 m, Wysoka 500 m; w trybie lekkim 75% tego). Dalej i tak zasłania je mgła, a to mocno odciąża słabsze telefony.

## 💰 Kasa, garaże i tuning (v3)
- **Zarabiasz:** misje, taksówka/napiwki, **drift** (punkty ÷ 7 = zł), **skoki** w terenie (> 0,7 s w powietrzu = 40 zł/s), **16 paczek z kasą** przy drogach (20–50 zł, odnawiają się po 4 min, widać je na minimapie z bliska).
- **Tracisz:** ZATRZYMANY = mandat 50 zł + 10% gotówki, ROZBITY = szpital 75 zł + 5% gotówki, naprawa 50 zł, lakier 100 zł.
- **Garaże (2, niebieski znacznik „G” na minimapie i mapie M):** „Garaże” i „Garaż przy Orlenie”. Podjedź / podejdź i naciśnij **E**. Komiksowe menu z dużymi przyciskami (dotyk), zakładki:
  - **Moje auta** – do 6 aut, wyjazd wybranym, naprawa, sprzedaż (50% ceny + 30% tuningu), schowanie skradzionego auta (staje się twoje).
  - **Salon** – 5 klas aut:

| Auto | Klasa | Cena | V maks. | Przysp. | Pancerz* |
|---|---|---|---|---|---|
| Kropka | hatchback (na start) | 800 zł | 42 m/s | 12 | 1,00 |
| Leliwa | sedan | 2 500 zł | 48 | 13,5 | 0,85 |
| Kosynier 4×4 | terenówka | 4 500 zł | 43 | 14,5 | 0,70 |
| Siarka GT | sportowe | 8 000 zł | 60 | 19 | 1,00 |
| Interceptor | muscle à la radiowóz | 12 000 zł | 56 | 17,5 | 0,62 |

  \* mnożnik obrażeń – mniej = twardsze auto.
  - **Tuning** (działa na fizykę):

| Część | Poziomy i ceny | Efekt na poziom |
|---|---|---|
| ⚙️ Silnik | 600 / 1 400 / 2 800 zł | +6% V maks., +12% przyspieszenia |
| 🛑 Hamulce | 300 / 700 / 1 500 zł | +15% siły hamowania |
| 🛞 Opony i zawieszenie | 400 / 900 / 1 900 zł | +10% przyczepności, +4% skrętu |
| 🛡️ Pancerz | 500 / 1 200 / 2 500 zł | −15% obrażeń |
| 🔥 Nitro | 1 500 / 3 000 zł | zastrzyk mocy (Shift / przycisk NITRO), zbiornik odnawia się powoli |

  - **Lakier** – 12 kolorów po 100 zł.
- Zapis w `localStorage` (`gtatbg_save`, wersja 3). Zapis v1/v2 (gotówka, ukończone misje, garaż, tuning, statystyki, rekordy) jest przenoszony. Dochodzą `claimed` (jednorazowe nagrody wyzwań) i `tut` (samouczek). Stary zapis dostaje Kropkę, jeśli garaż był pusty.

## 🏁 Jazda (v3)
- **Nadwozia (komiks):** Każde auto dostaje lusterka. Dodatkowo Kropka ma spojler na dachu, Leliwa krawędź klapy, Siarka GT progi i wydechy, a Interceptor szerszą atrapę nad chromem. To dodatkowe pudełka w tej samej siatce co karoseria — bez nowego światła na auto. Koła (styl komiks) mają oponę, jasną felgę i pięć ramion na boku; kręcą się jak dotąd, przednie skręcają. Nocą reflektory i tylne lampy świecą emisją. Hamulec i ręczny rozjaśniają tył; auta z ruchu robią to samo, gdy zwalniają, i tylko póki widać nadwozie (niska jakość ~85 m, średnia ~115 m, wysoka ~145 m). Koła znikają wcześniej (niska 60 m, średnia 90 m, wysoka 120 m). Lakier w garażu maluje karoserię i krawędź klapy Leliwy, nie atrapę, lusterka ani felgi.
- **Drift:** ręczny (Spacja / RĘCZNY) + skręt – tył ucieka, licznik DRIFT z mnożnikiem do ×2. Po wyjściu z driftu punkty zamieniają się w złotówki; uderzenie przerywa drift.
- **Lakier i odbicia:** karoseria ma błyszczący lakier z bezbarwną warstwą (clearcoat) i odbija proceduralne niebo oraz horyzont. Mapa środowiska jest lekka, bez pobierania tekstur, i zmienia się z porą dnia oraz pogodą. Szyby też łapią to odbicie.
- **Ślady opon i dym** (pula obiektów, 1 wywołanie rysowania na typ; liczba zależna od jakości: 200 / 420 / 800 śladów). Przy drifcie, poślizgu i mocnym hamowaniu spod kół idą miękkie kłęby dymu, barwione porą dnia; na szutrze i trawie zamiast dymu – cieplejszy kurz.
- **Poczucie prędkości:** przy szybkiej jeździe pole widzenia lekko się poszerza, a brzegi kadru dostają subtelne rozmycie. Środek drogi, auto gracza i HUD zostają ostre.
- **Kolizje:** iskry, dźwięk zgniatania blachy, wstrząs kamery, wibracja.
- **Poprawka grafiki:** podłoże to teraz podzielona płaszczyzna podążająca za kamerą – wcześniej (także w v2) na długich prostych za miastem trawa potrafiła „przykryć” asfalt tuż przed autem.
- **Uszkodzenia:** < 60 HP – jasny dym, < 35 HP – ciemny dym, < 15 HP – ogień spod maski, 0 HP – pożar i wybuch po 5 s.

## ⚖️ Balans (v3)
| | Przed (v2) | Teraz (v3) |
|---|---|---|
| Obrażenia z uderzenia | 4 HP za każdy m/s powyżej 3 m/s | 1,5 HP/m/s powyżej 6 m/s (+0,8 powyżej 20 m/s), × pancerz |
| Uderzenie 10 / 15 / 20 m/s | 28 / 48 / 68 HP | 6 / 13,5 / 21 HP |
| Pożar przed wybuchem | 3,2 s | 5 s |
| Gwiazdki za przestępstwo (ped / taran / kradzież / prędkość), przerwa | 1,2 / 2 / 0,5 / 6 s | 2,5 / 6 / 8 / 15 s |
| Radiowozy przy ★1 / ★2 | do 1 / 2 | do 1 / 1 (wolniejsze: 80% / 87% prędkości) |
| Pojawianie się radiowozów | co 2,2 s, 110 m | ★1 co 6 s / 150 m, ★2 co 5 s / 140 m |
| Zasięg wzroku policji ★1 / ★2 | 125 m | 90 / 100 m |
| Zgubienie pościgu | 8 + 3×★ s poza wzrokiem | 5 + 2×★ s (★1 = 7 s) |
| Eskalacja w trakcie pościgu | +1★ co 50 s (do ★3) | +1★ co 90 s (do ★2) |
| Aresztowanie | < 8 m, < 2 m/s przez 3 s | < 5 m, < 1 m/s przez 5 s |
| Policjanci pieszo | od ★2, co 9 s, 7,3 m/s | od ★3, co 12 s, 6–7,3 m/s |
| Fotoradar „za szybko” | > 19,5 m/s w 38 m od policji | > 24 m/s w 28 m |
| Taranowanie radiowozu | każde zderzenie z radiowozem przy > 6 m/s | tylko gdy **ty** wjeżdżasz w radiowóz (radiowóz uderzający w ciebie nie daje gwiazdki) |
| Kary | ZATRZYMANY: 10% gotówki · ROZBITY: 50 zł + 5% | ZATRZYMANY: 50 zł + 10% · ROZBITY: 75 zł + 5% (nigdy poniżej 0 zł) |

Poprawka AI: radiowóz po przeliczeniu trasy nie zawraca już do skrzyżowania, które właśnie minął.

## 🚤 Wyścig motorówek
Przy plaży Jeziora Tarnobrzeskiego, na pomoście obok ratownika, jest wyścig motorówek (`src/04x_boat.js`).
- **Start:** podejdź pieszo do pomostu i naciśnij **E** albo **F**. Na padzie **△**. Na telefonie ten sam przycisk akcji na dole ekranu (Wsiądź albo AKCJA; podpowiedź mówi „Dotknij”).
- **Trasa:** 2 okrążenia wokół 4 boi. Płyną z tobą 2 rywale. Łódź zostaje na wodzie.
- **Nagroda za metę:** 400 zł za 1. miejsce, 180 zł za 2., 60 zł za 3. Najlepszy czas zostaje w przeglądarce (`localStorage`, klucz `gtatbg_save`, pole `best.boat`) i widać go w dzienniku.
- Gaz i skręt są jak w aucie. Na padzie R2 daje gaz, a L2 hamuje. Łódź nie cofa. Zejście tym samym przyciskiem (na telefonie napis zmienia się na Wyjdź) albo zbyt długie wyjście na brzeg wraca na pomost.
- Na liście szybkiej podróży (mapa M) i w dzienniku jest punkt „Wyścig motorówek” (zakładka Dostępne, a bez trwającej misji także Aktywna). Z dziennika da się włączyć GPS na pomost.

## 🤫 Sekret: trasy off-road
Na placu w centrum stoi **pomnik Bartosza Głowackiego**. Jego pozycja pochodzi z OSM (`historic=memorial`, „Pomnik Bartosza Głowackiego”). Obok pomnika świeci niebieski przycisk.
- **Aktywacja:** podejdź pieszo do przycisku i naciśnij **E** albo dotknij **TELEPORT**. Gra przeniesie cię razem z **terenówką 4×4** na **trasy off-road nad Jeziorem Tarnobrzeskim**, które leży ok. 3–5 km na południowy zachód od centrum.
- **Trasy:** to prawdziwe drogi gruntowe i ścieżki z OSM (`highway=track/path`), czyli 48 odcinków. Leżą na pagórkowatym terenie, który gra generuje proceduralnie.
- **Wyścig:** na trasie są 4 rampy do skoków i 7 punktów kontrolnych. Czas jest mierzony, a najlepszy wynik zapisuje się w przeglądarce.
- **Terenówka:** ma zawieszenie, które buja na nierównościach. Na ziemi jedzie szybciej niż na trawie. Zwykłe auta radzą sobie w terenie dużo gorzej.
- **Powrót:** pomarańczowy przycisk **„POWRÓT DO MIASTA”** na początku trasy przenosi cię z powrotem pod pomnik.
- **Szybka podróż:** po odkryciu oba miejsca pojawiają się na liście w mapie pod klawiszem M, oznaczone ★.

## Struktura plików
```
index.html, style.css, main.js     – gra (main.js = połączone pliki src/0*.js)
sw.js                              – service worker (PWA, gra z serwera działa offline)
manifest.webmanifest, icon.svg     – PWA
icon-192.png, icon-512.png, icon-512-maskable.png, apple-touch-icon.png – ikony PWA
vendor/three.module.min.js         – three.js r160
vendor/game-libs.js                – nipplejs, Yuka, three-mesh-bvh
data/tarnobrzeg.json               – przetworzone dane OSM (ok. 1,7 MB)
data/tarnobrzeg_dem.json           – siatka NMT co 500 m
gta-tbg-single.html                – wersja w jednym pliku, offline (ok. 3,7 MB)
src/                               – kod źródłowy w częściach
tools/                             – fetch_dem.py, build_release.py i testy dymne
screenshots/                       – zrzuty ekranu z testów
```

### Odtworzenie danych
Pliki `.osm.pbf` województw podkarpackiego i świętokrzyskiego, z których powstało `data/tarnobrzeg.json`, pochodzą z [Geofabrik](https://download.geofabrik.de/europe/poland.html). Skryptów `tools/extract_bbox.py` i `tools/process_osm.py` nie ma w repozytorium, więc mapy OSM nie da się tu złożyć od zera. Gotowy `data/tarnobrzeg.json` jest już w środku.

Siatkę wysokości i paczkę wydania buduje się tak:
```bash
python3 tools/fetch_dem.py
# NMT 1 m z API GUGiK (GetHByPointList) -> data/tarnobrzeg_dem.json, siatka co 500 m; potrzebuje sieci
python3 tools/bake_cc0cars.py
# CC0 GLB z assets/cc0-rally -> src/03f_cc0cars.js (meshopt + osadzone tekstury); potrzebuje node i pakietu meshoptimizer
python3 tools/build_release.py
# składa src/0*.js -> main.js, gta-tbg-single.html i gta-tbg-web.zip
```

### Testy dymne
W `tools/` są trzy skrypty Playwright (`playwright-core`). Serwer gry ma słuchać na `http://127.0.0.1:8765`. `smoke_game.mjs` bierze ten adres domyślnie (nadpisuje go zmienna `BASE`). `smoke_panel.mjs` i `smoke_buildings.mjs` mają go wpisany na sztywno. Wszystkie trzy importują Playwright z zaszytej ścieżki `/tmp/pw/node_modules/playwright-core/index.js`.
```bash
node tools/smoke_game.mjs
node tools/smoke_panel.mjs
node tools/smoke_buildings.mjs
```

## Ograniczenia
- Miasto, drogi, budynki i kolizje są płaskie. Rzeźba z NMT za krawędzią zabudowy to tylko obraz: nie da się po niej jechać ani na nią wejść. Pagórki, po których da się jeździć, zostają w proceduralnej strefie off-road nad jeziorem.
- Wysokość części budynków jest oszacowana na podstawie liczby pięter, typu budynku albo jego powierzchni. Budynki są uproszczonymi bryłami. Wstawki pierzei i dodatkowe bryły na pustych działkach są umowne: zamykają dziury w widoku, nie odtwarzają prawdziwej zabudowy.

- Ruch uliczny i policja to uproszczone AI (bez świateł drogowych); auta AI korzystają z uproszczonego grafu skrzyżowań.
- Dokładność mapy zależy od kompletności danych OSM. Nazwy ulic pochodzą z OSM.
- Radio wymaga internetu; dostępność stacji zależy od nadawców. Przeglądarka może wymagać dotknięcia ekranu, zanim odtworzy dźwięk.
- Styl komiksowy (pełny) jest cięższy dla słabych telefonów – na telefonach domyślnie włącza się wariant lekki.
- Drzwi, balkony i kominy są umownym rysunkiem dopasowanym do typu budynku z OSM (albo do powierzchni, gdy typ to `yes`). Nie odwzorowują konkretnej kamienicy ani sklepu.
- Dźwięk silnika i efektów startuje dopiero po pierwszym dotknięciu/kliknięciu (zasada przeglądarek). Fizyka driftu jest zręcznościowa (uproszczona), auta AI z niej nie korzystają.
- Felgi i lampy są komiksowe, nie odwzorowują konkretnych felg z Tarnobrzega. Ruch uliczny nie dostaje osobnych reflektorów-spotów — tylko jaśniejszy materiał lamp.
- Przechodnie to pudełkowe postacie z komiksu, nie portrety mieszkańców. Na niskiej jakości z daleka widać samą głowę i tułów, bez kolan i dodatków.
- Strzelnica jest tylko w Zwierzyńcu. W mieście nie da się strzelać do ludzi, aut ani zwierząt. Owoce są umownym rysunkiem, nie prawdziwym torem.
- Ślady opon to pula (200–800 odcinków) – najstarsze znikają. Na bardzo niskim ekranie (< 500 px wysokości) karty w Salonie chowają paski statystyk, żeby zmieścić przyciski.
- GPS nie zgaduje drogi przez wodę ani przez bryłę budynku. Środek jeziora nie dostaje trasy. Punkt w środku zabudowy (np. zamek, część placów) prowadzi ulicami do ostatniego czystego miejsca, a resztę opisuje tekst („ulica się kończy”).
- Z tras off-road nie ma przejazdu ulicami do miasta: powrót to przycisk przy starcie ścieżki. Z miasta linia urywa się przed strefą jeziora; dalej jest teleport przy pomniku Głowackiego albo wjazd od plaży.
- Dziennik i mapa pauzują grę, więc stoper misji wtedy stoi.
- Teleport przy pomniku nadal uruchamia dawny przejazd z checkpointami. „Próba nad jeziorem” liczy własne cztery punkty i nie kasuje tamtego rekordu (`gtatbg_egg`).
- Graf ulic OSM bywa porozrywany (osobne komponenty). GPS dojeżdża najbliższą połączoną ulicą i nie domalowuje brakującego odcinka, chyba że krótki mostek leży już na narysowanej drodze.
