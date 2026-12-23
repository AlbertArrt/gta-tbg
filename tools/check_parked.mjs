// Parked-car checks: half density, dual-carriageway clearance, and no duplicated cars.
// Usage: node tools/check_parked.mjs
// Serves the repo, or set BASE to an already running server.
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";

const pwPath = process.env.PW || "/tmp/pw/node_modules/playwright-core/index.js";
const { chromium } = (await import(pwPath)).default;
const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

let server = null;
let base = process.env.BASE || "";
if (!base) {
  server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || "/").split("?")[0]);
    const file = path.join(root, url === "/" ? "index.html" : url);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end(); return;
    }
    const ext = path.extname(file);
    const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff": "font/woff", ".png": "image/png" };
    res.writeHead(200, { "content-type": types[ext] || "application/octet-stream", "cache-control": "no-store" });
    res.end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
}

const browser = await chromium.launch({
  executablePath: chrome, headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => {
  localStorage.setItem("tb3d-settings", JSON.stringify({ quality: "med", style: "lite", time: "day", weather: "off", radioAuto: false, autoQuality: false }));
  localStorage.setItem("gtatbg_lang", "pl");
  localStorage.setItem("gtatbg_save", JSON.stringify({ v: 3, money: 1000, done: {}, tut: 1 }));
});
await page.goto(base + "/?check=parked", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => window.__tb && window.__tb.ready && window.__parked, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById("btnStart").click());
await page.waitForTimeout(700);

const summary = await page.evaluate(() => {
  const slots = window.__parked.list();
  const by = { kerb: 0, lot: 0, service: 0, block: 0 };
  let taxi = 0, lotOnService = 0;
  for (const s of slots) {
    by[s.kind] = (by[s.kind] || 0) + 1;
    if (s.model === "ktaxi") taxi++;
  }
  return {
    slots: slots.length, by, taxi, taxiShare: taxi / Math.max(1, slots.length),
    initMs: window.__parked.initMs, audit: window.__parked.audit(),
    dualNames: window.__parked.dualNames,
  };
});

const fails = [];
const half = (n, baseN, label) => {
  const ratio = n / baseN;
  if (ratio < 0.42 || ratio > 0.58) fails.push(`${label} ${n} is ${(ratio * 100).toFixed(1)}% of ${baseN}`);
};
// Baselines are the d0caa671 counts after dual-carriageway exclusion, before the half-density pass.
half(summary.slots, 31927, "total");
half(summary.by.kerb, 26387, "kerb");
half(summary.by.lot, 3734, "lot");
half(summary.by.service, 1356, "service");
half(summary.by.block, 900, "block");
if (summary.audit.wislo !== 0) fails.push(`Wisłostrada corridor kerb cars: ${summary.audit.wislo}`);
if (summary.audit.median !== 0) fails.push(`dual-carriageway median kerb cars: ${summary.audit.median}`);
if (summary.taxiShare < 0.012 || summary.taxiShare > 0.020) fails.push(`taxi share ${summary.taxiShare}`);
if (!summary.dualNames.includes("Wisłostrada")) fails.push("Wisłostrada missing from detected dual names");

async function enterNearbyParked() {
  return page.evaluate(() => {
    if (window.__tb.mode === "car") window.__mis.enterExit();
    const p = window.__mis.player;
    let best = null, bd = 46;
    for (const c of window.__mis.cars) {
      if (!c.g || !c.g.visible || !c.parked || c.ai || c.police || c.wrecked) continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) return { ok: false };
    p.x = best.x + Math.sin(best.h + Math.PI / 2) * 2.05;
    p.z = best.z + Math.cos(best.h + Math.PI / 2) * 2.05;
    const slot = best.parkSlot;
    const id = best.__id;
    const ok = window.__mis.enterExit();
    const active = window.__mis.activeCar;
    return { ok: ok && active === best, slot, id, x: best.x, z: best.z };
  });
}
async function waitForParked(ms = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const n = await page.evaluate(() => {
      const p = window.__tb.mode === "car" && window.__mis.activeCar ? window.__mis.activeCar : window.__mis.player;
      return window.__mis.cars.filter((c) => c.g && c.g.visible && c.parked && !c.ai && Math.hypot(c.x - p.x, c.z - p.z) < 48).length;
    });
    if (n > 0) return n;
    await page.waitForTimeout(250);
  }
  return 0;
}

async function drive(keys, ms) {
  await page.evaluate((keys) => { for (const k of keys) window.__tb.keys.add(k); }, keys);
  const steps = Math.round(ms / 50);
  await page.evaluate((steps) => {
    for (let i = 0; i < steps; i++) {
      if (window.__tb.mode === "car") window.__playtest.stepCar(0.05);
      window.__playtest.updateTraffic(0.05);
    }
  }, steps);
  await page.evaluate((keys) => { for (const k of keys) window.__tb.keys.delete(k); }, keys);
  await page.waitForTimeout(350);
}

const spots = [[818.5, 257.5], [488, 317], [795.8, 256.6], [831.9, 205.9]];
const runs = [];
for (let n = 0; n < 20; n++) {
  const [x, z] = spots[n % spots.length];
  await page.evaluate(([x, z]) => {
    if (window.__tb.mode === "car") {
      window.__playtest.teleport(x, z);
    } else {
      const p = window.__mis.player;
      let best = null, bd = 1e9;
      for (const c of window.__mis.cars) {
        if (!c.g.visible || c.ai || c.police) continue;
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d < bd) { bd = d; best = c; }
      }
      if (best) { p.x = best.x + 2.1; p.z = best.z; window.__mis.enterExit(); }
      window.__playtest.teleport(x, z);
    }
  }, [x, z]);
  await waitForParked(7000);
  await page.evaluate(() => {
    let seq = window.__seq || 1;
    for (const c of window.__mis.cars) if (c.__id == null) c.__id = seq++;
    window.__seq = seq;
  });
  const entered = await enterNearbyParked();
  if (!entered.ok) {
    const near = await page.evaluate(() => {
      const p = window.__tb.mode === "car" && window.__mis.activeCar ? window.__mis.activeCar : window.__mis.player;
      return { mode: window.__tb.mode, x: +p.x.toFixed(1), z: +p.z.toFixed(1), parked: window.__mis.cars.filter((c) => c.parked && c.g.visible).length };
    });
    fails.push(`run ${n}: no parked car ${JSON.stringify(near)}`);
    runs.push({ n, entered, near });
    continue;
  }
  await page.waitForTimeout(400);
  await drive(["KeyS"], 900);
  await drive(["KeyW"], 1400);
  const tTaken = Date.now();
  while (Date.now() - tTaken < 4000) {
    const taken = await page.evaluate((slot) => !!(window.__parked.list()[slot] && window.__parked.list()[slot].taken), entered.slot);
    if (taken) break;
    await page.waitForTimeout(200);
  }
  const result = await page.evaluate((entered) => {
    const active = window.__mis.activeCar;
    const sameId = window.__mis.cars.filter((c) => c.__id === entered.id);
    const slotCars = window.__mis.cars.filter((c) => c.parkSlot === entered.slot);
    let stacked = 0;
    if (active) for (const c of window.__mis.cars) {
      if (c === active || !c.g.visible) continue;
      if (Math.hypot(c.x - active.x, c.z - active.z) < 1.6) stacked++;
    }
    const slot = window.__parked.list()[entered.slot];
    const respawned = window.__mis.cars.some((c) => c !== active && c.parked && Math.hypot(c.x - entered.x, c.z - entered.z) < 2.2);
    return {
      activeId: active && active.__id,
      sameId: sameId.length,
      slotCars: slotCars.length,
      stacked,
      taken: !!(slot && slot.taken),
      respawned,
      moved: active ? Math.hypot(active.x - entered.x, active.z - entered.z) : 0,
      cars: window.__mis.cars.length,
    };
  }, entered);
  runs.push({ n, entered, result });
  if (result.sameId !== 1) fails.push(`run ${n}: driven car count ${result.sameId}`);
  if (result.stacked) fails.push(`run ${n}: ${result.stacked} cars stacked on the driven car`);
  if (!result.taken) fails.push(`run ${n}: vacated slot ${entered.slot} was not left empty`);
  if (result.respawned) fails.push(`run ${n}: vacated slot ${entered.slot} respawned`);
  if (result.moved < 1.2) fails.push(`run ${n}: car moved only ${result.moved.toFixed(2)} m`);
}

const report = { summary, runs: runs.map((r) => ({ n: r.n, slot: r.entered && r.entered.slot, result: r.result })), fails, errors };
console.log(JSON.stringify(report, null, 2));
await browser.close();
if (server) server.close();
if (fails.length || errors.length) process.exit(1);
