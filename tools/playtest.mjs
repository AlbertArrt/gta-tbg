// Automatyczny playtest objazdowy TGA-TGB (paczka G).
// Uruchamia grę headless w widoku telefonu, odwiedza dzielnice, chodzi i jeździ,
// obserwuje przechodniów i ruch AI, raportuje zablokowanych aktorów, błędy i FPS.
// Użycie: node tools/playtest.mjs [plik.html] [raport.json]
// Wymaga playwright-core (domyślnie /tmp/pw/node_modules) i chromium headless shell.
import fs from "fs";
import http from "http";
import path from "path";

const pwPath = process.env.PW || "/tmp/pw/node_modules/playwright-core/index.js";
const { chromium } = (await import(pwPath)).default;
const file = path.resolve(process.argv[2] || "gta-tbg-single.html");
const outJson = process.argv[3] || "/tmp/playtest-report.json";
const chrome = process.env.CHROME ||
  `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell`;

const html = fs.readFileSync(file);
const swPath = [path.join(path.dirname(file), "sw.js"), path.resolve("sw.js")].find((f) => fs.existsSync(f));
const server = http.createServer((req, res) => {
  if (req.url === "/sw.js" && swPath) {
    res.writeHead(200, { "content-type": "text/javascript" });
    res.end(fs.readFileSync(swPath)); return;
  }
  if (req.url !== "/") { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(html);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;

const errors = [];
const browser = await chromium.launch({
  executablePath: chrome, headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl",
         "--ignore-gpu-blocklist", "--disable-dev-shm-usage", "--no-sandbox"],
});
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 1,
  isMobile: true, hasTouch: true, locale: "pl-PL",
});
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
await page.addInitScript(() => {
  localStorage.setItem("tb3d-settings", JSON.stringify({
    quality: "low", style: "lite", time: "day", weather: "off",
    radioAuto: false, autoQuality: false,
  }));
  localStorage.setItem("gtatbg_lang", "pl");
  localStorage.setItem("gtatbg_save", JSON.stringify({ v: 3, money: 1000, done: {}, tut: 1 }));
});
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => window.__tb && window.__tb.ready, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById("btnStart").click());
await page.waitForTimeout(1500);
// Krokowa symulacja czasu gry (renderowanie SwiftShadera jest za wolne,
// żeby czas gry płynął w czasie rzeczywistym).
async function stepSim(seconds) {
  await page.evaluate((sec) => {
    const dt = 0.05, n = Math.round(sec / dt);
    for (let i = 0; i < n; i++) {
      if (window.__tb.mode === "car") window.__playtest.stepCar(dt);
      else window.__playtest.updateFoot(dt);
      window.__playtest.updateTraffic(dt);
      window.__playtest.updatePeds(dt);
      window.__tb.gameT = (window.__tb.gameT || 0) + dt;
    }
  }, seconds);
}

// Miejsca objazdu: [nazwa, x, z] — współrzędne gry (travel z danych mapy).
const PLACES = [
  ["Rynek (Plac Bartosza Głowackiego)", -7, 10],
  ["Zamek Tarnowskich w Dzikowie", 300, -575],
  ["Osiedle Serbinów", 1216, -49],
  ["Stacja kolejowa Tarnobrzeg", 478, 162],
  ["Dworzec PKS", -365, 933],
  ["Jezioro Tarnobrzeskie – plaża", -1798, 2363],
];
const OBSERVE_S = Number(process.env.OBSERVE_S || 30); // sekundy czasu gry
const report = { file, startedAt: new Date().toISOString(), places: [], errors };

for (const [name, x, z] of PLACES) {
  // teleport gracza (pieszo) i obserwacja aktorów w promieniu 220 m
  await page.evaluate(([x, z]) => {
    if (window.__tb.mode === "car") window.__mis.enterExit();
    window.__playtest.teleport(x, z);
  }, [x, z]);
  await stepSim(6); // spawn ruchu/przechodniów
  // chodzenie: klawisz W przez 4 s czasu gry
  await page.evaluate(() => window.__tb.keys.add("KeyW"));
  await stepSim(4);
  await page.evaluate(() => window.__tb.keys.delete("KeyW"));
  const walk = await page.evaluate(() => {
    const p = window.__mis.player;
    return { x: Math.round(p.x), z: Math.round(p.z), street: window.__tb.street || "" };
  });

  // migawki aktorów co 2 s przez OBSERVE_MS
  const snaps = [];
  for (let t = 0; t <= OBSERVE_S; t += 5) {
    snaps.push(await page.evaluate(() => ({
      t: performance.now(), gameT: window.__tb.gameT || 0,
      fps: window.__tb.fps, calls: window.__tb.sceneCalls, tris: window.__tb.sceneTris,
      peds: window.__aiB.peds.filter((p) => p.on).map((p) => [p.i, +p.x.toFixed(1), +p.z.toFixed(1), (p.state || "") + "/" + ((p.ai && p.ai.act) || "-")]),
      agents: window.__aiB.agents.map((c) => [Math.round(c.x), Math.round(c.z), +(c.speed || 0).toFixed(1), c.bus ? "bus" : "car"]),
    })));
    if (t < OBSERVE_S) await stepSim(5);
  }
  // analiza: przechodzień zablokowany = aktywny, w stanie chodzenia, przemieszczenie < 1 m
  // między pierwszą i ostatnią migawką, w której występuje (min. 3 migawki)
  const pedTrack = new Map();
  for (const s of snaps) for (const [i, px, pz, st] of s.peds) {
    if (!pedTrack.has(i)) pedTrack.set(i, []);
    pedTrack.get(i).push([px, pz, st]);
  }
  const stuckPeds = [];
  for (const [i, tr] of pedTrack) {
    if (tr.length < 3) continue;
    const [x0, z0] = tr[0], [x1, z1, st] = tr[tr.length - 1];
    const moved = Math.hypot(x1 - x0, z1 - z0);
    const walking = tr.every(([, , s]) => s === "walk/walk" || s === "walk/-");
    if (moved < 1 && walking) stuckPeds.push({ i, x: x1, z: z1, state: st, snaps: tr.length });
  }
  // auta utknięte: agent obecny w >=4 migawkach w tym samym miejscu (±2 m) i speed ~0
  const carTrack = new Map();
  for (const s of snaps) for (const [cx, cz, sp, kind] of s.agents) {
    const k = `${Math.round(cx / 4)},${Math.round(cz / 4)}`;
    if (!carTrack.has(k)) carTrack.set(k, { n: 0, x: cx, z: cz, kind, maxSp: 0 });
    const e = carTrack.get(k); e.n++; e.maxSp = Math.max(e.maxSp, sp);
  }
  const stuckCars = [...carTrack.values()].filter((e) => e.n >= 4 && e.maxSp < 0.5);
  const fpsVals = snaps.map((s) => s.fps).filter((v) => v > 0);
  report.places.push({
    name, x, z, walkTo: walk,
    pedsSeen: pedTrack.size,
    pedsActiveLast: snaps[snaps.length - 1].peds.length,
    agentsLast: snaps[snaps.length - 1].agents.length,
    stuckPeds, stuckCars,
    gameSeconds: +(snaps[snaps.length - 1].gameT - snaps[0].gameT).toFixed(1),
    fpsMin: Math.min(...fpsVals), fpsAvg: Math.round(fpsVals.reduce((a, b) => a + b, 0) / fpsVals.length),
    drawCalls: snaps[snaps.length - 1].calls, tris: snaps[snaps.length - 1].tris,
  });
  console.log(name, JSON.stringify(report.places[report.places.length - 1]));
}

// jazda: wsiądź do najbliższego auta przy Rynku i jedź 8 s
await page.evaluate(() => { const p = window.__mis.player; p.x = -7; p.z = 10; });
await page.waitForTimeout(1500);
const drive = await page.evaluate(async () => {
  const p = window.__mis.player;
  let best = null, bd = 1e9;
  for (const c of window.__mis.cars) {
    if (!c.g.visible || c.ai || c.police) continue;
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (d < bd) { bd = d; best = c; }
  }
  if (!best) return { ok: false, why: "brak zaparkowanego auta" };
  p.x = best.x + 2; p.z = best.z;
  const entered = window.__mis.enterExit();
  return { ok: entered, dist: Math.round(bd), mode: window.__tb.mode };
});
if (drive.ok) {
  const before = await page.evaluate(() => { const c = window.__mis.activeCar; return [c.x, c.z]; });
  await page.evaluate(() => window.__tb.keys.add("KeyW"));
  await stepSim(10);
  await page.evaluate(() => window.__tb.keys.delete("KeyW"));
  const after = await page.evaluate(() => {
    const c = window.__mis.activeCar;
    return { x: Math.round(c.x), z: Math.round(c.z), speed: +(c.speed || 0).toFixed(1),
             collisions: window.__tb.collisions, street: window.__tb.street || "" };
  });
  drive.movedM = Math.round(Math.hypot(after.x - before[0], after.z - before[1]));
  drive.after = after;
}
report.drive = drive;
console.log("DRIVE", JSON.stringify(drive));
console.log("ERRORS", JSON.stringify(errors));
fs.writeFileSync(outJson, JSON.stringify(report, null, 2));
await browser.close();
server.close();
