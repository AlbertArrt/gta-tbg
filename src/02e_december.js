// ======================= PACZKA I: GRUDNIOWY RYNEK (Polyfork) =======================
// Modele Polyfork wkompilowane w grę (nie jako osobne pliki assetów).
// Źródło: polyfork.dev — Village Christmas Tree, Christmas Market Stall,
// Garland Lamp Post, Snowman, Plaza Fountain, Back-to-Back Promenade Bench.
// Widoczne tylko w grudniu (czas Europe/Warsaw); poza sezonem grupa i kolizje są wyłączone.
function pfMergeGeometries(geos) {
  const list = geos.filter(Boolean); if (!list.length) return null;
  const names = Object.keys(list[0].attributes);
  let total = 0; for (const g of list) total += g.index ? g.index.count : g.attributes.position.count;
  const merged = new THREE.BufferGeometry();
  for (const name of names) {
    const first = list[0].attributes[name], itemSize = first.itemSize;
    const arr = new first.array.constructor(total * itemSize); let off = 0;
    for (const g of list) {
      const a = g.attributes[name]; if (!a) return null;
      if (g.index) { for (let i = 0; i < g.index.count; i++) { const vi = g.index.getX(i); for (let k = 0; k < itemSize; k++) arr[off++] = a.getComponent(vi, k); } }
      else { arr.set(a.array, off); off += a.array.length; }
    }
    merged.setAttribute(name, new THREE.BufferAttribute(arr, itemSize, first.normalized));
  }
  return merged;
}
const mergeGeometries = pfMergeGeometries;

const pf_tree = (() => {

const LIT = { bulbWarm: '#ffefc2', bulbRed: '#ff3b2f', bulbGreen: '#2ee860', bulbBlue: '#2f9bff', bulbGold: '#ffb300' };

const OFF = { bulbWarm: '#dbdddb', bulbRed: '#ae5b4f', bulbGreen: '#768454', bulbBlue: '#5e6b80', bulbGold: '#a78257' };
const MULTI = ['bulbRed', 'bulbGreen', 'bulbBlue', 'bulbGold'];

const params = {
  colorway: {
    type: 'choice', default: 'classic', label: 'Colorway',
    options: ['classic', 'rustic', 'silver-frost'],
    describe: 'Curated ornament and bark sets. classic: Christmas-red and gold baubles, gold star, ' +
      'warm brown trunk. rustic: deep oxblood and antique-brass baubles and star, dark trunk. ' +
      'silver-frost: silver and pearl baubles and star, cool snow. The fir green never changes.',
  },
  height: {
    type: 'range', default: 10, min: 8.5, max: 11.5, step: 0.5, label: 'Height (m)', affects: 'geometry',
    describe: 'Tree height to the star tip in metres. Rebuilds the stack at a constant ~0.92 m tier ' +
      'pitch: 8.5 m has 5 tiers and looks squat and broad, 10 m has 6 (the reference), 11.5 m has 7 ' +
      'and reads tall and spired. Bottom width, trunk, star and ornament sizes stay the same.',
  },
  snow: {
    type: 'range', default: 0.6, min: 0, max: 1, step: 0.05, label: 'Snow', affects: 'geometry',
    describe: '0 is no snow at all; every tier is a bare green fir cone from its drooping rim to ' +
      'its top, the top cone all green. Up to 0.15 a thin snow shelf grows down from the top of each ' +
      'tier; 0.15 is a light dusting: a narrow, thin white shelf high on each skirt with a wide sloping ' +
      'green skirt below it and a mostly green top cone. 1 is deep fresh snow: a thick shelf with a ' +
      'heavy lip reaching most of the way to the drooping points and a tall snowcap. Kit-wide knob; ' +
      'never covers bulbs or baubles.',
  },
  decorations: {
    type: 'choice', default: 'full', label: 'Decorations', affects: 'geometry',
    options: ['full', 'sparse', 'none'],
    describe: 'Oversized baubles, the red ones gold-capped. full: red and gold baubles alternating on ' +
      'every tier (a mirrored pair turned tier by tier, a second pair on the two bottom tiers, plus one ' +
      'centred front or back) so they spread all the way round, plus a ring of four hanging on gold caps ' +
      'under the bottom skirt (the reference). sparse: one pair on alternate tiers and two hanging. ' +
      'none: a bare snowy fir (star and lights are separate knobs).',
  },
  lights: {
    type: 'choice', default: 'multicolour', label: 'Lights', affects: 'geometry',
    options: ['multicolour', 'warm-white', 'none'],
    describe: 'A dark cord looped round the snow lip of four tiers (1st, 2nd, 4th, 5th from the bottom), ' +
      'pinned high at every rim point and sagging in a V between them, with two chunky faceted bulbs ' +
      'hanging from every loop. multicolour cycles the kit bulb red, green, blue and gold; warm-white ' +
      'makes every bulb warm white; none removes cord and bulbs.',
  },
  lit: {
    type: 'toggle', default: true, label: 'Lights lit',
    describe: 'On: bulbs wear the exact kit lit colours and glow at night. Off: bulbs turn to dull ' +
      'unlit glass tones and nothing on the tree glows.',
  },
  needles: { type: 'color', default: '#516833', label: 'Fir needles', describe: 'Fir green of the sloping skirts, their rim bands, the cores between tiers and the top cone; the dominant colour.' },
  needlesUnder: { type: 'color', default: '#445121', label: 'Fir underside', describe: 'The darker green under every tier, seen from below.' },
  snowColor: { type: 'color', default: '#f1feff', label: 'Snow', describe: 'Snow on the tier shelves and the snowcap.' },
  trunk: { type: 'color', default: '#644024', label: 'Trunk', describe: 'Bark of the thick, root-flared trunk.' },
  baubles: { type: 'color', default: '#c2362f', label: 'Baubles', describe: 'The main bauble colour (Christmas red in classic).' },
  gold: { type: 'color', default: '#e8b85c', label: 'Gold', describe: 'The star, its spike, the hanging bauble caps and the second bauble colour.' },
  cord: { type: 'color', default: '#60513f', label: 'Light cord', describe: 'The dark cord the bulbs hang on.' },
  bulbWarm: { type: 'color', default: LIT.bulbWarm, label: 'Bulb warm white', describe: 'Lit albedo of every bulb at lights: warm-white. Kit lit colour; keep it unique.' },
  bulbRed: { type: 'color', default: LIT.bulbRed, label: 'Bulb red', describe: 'Lit albedo of the red bulbs at lights: multicolour. Kit lit colour.' },
  bulbGreen: { type: 'color', default: LIT.bulbGreen, label: 'Bulb green', describe: 'Lit albedo of the green bulbs at lights: multicolour. Kit lit colour.' },
  bulbBlue: { type: 'color', default: LIT.bulbBlue, label: 'Bulb blue', describe: 'Lit albedo of the blue bulbs at lights: multicolour. Kit lit colour.' },
  bulbGold: { type: 'color', default: LIT.bulbGold, label: 'Bulb gold', describe: 'Lit albedo of the gold bulbs at lights: multicolour. Kit lit colour.' },
};

const presets = {
  classic: { baubles: '#c2362f', gold: '#e8b85c', trunk: '#644024', snowColor: '#f1feff' },
  rustic: { baubles: '#8f2e22', gold: '#b79f70', trunk: '#4b331a', snowColor: '#f1feff' },
  'silver-frost': { baubles: '#9fa2a6', gold: '#e9edf0', trunk: '#644024', snowColor: '#e9f2fc' },
};

const rig = {
  'bauble-hang-0': { axis: 'x', range: [0, 5] },
  'bauble-hang-1': { axis: 'x', range: [0, 5] },
  'bauble-hang-2': { axis: 'x', range: [0, 5] },
  'bauble-hang-3': { axis: 'x', range: [0, 5] },
};
const detach = ['star'];
const night = {
  bulbWarm: { color: LIT.bulbWarm, intensity: 1.0, describe: 'Warm-white tree bulbs (lights: warm-white).' },
  bulbRed: { color: LIT.bulbRed, intensity: 1.0, describe: 'Red tree bulbs (lights: multicolour).' },
  bulbGreen: { color: LIT.bulbGreen, intensity: 1.0, describe: 'Green tree bulbs (lights: multicolour).' },
  bulbBlue: { color: LIT.bulbBlue, intensity: 1.0, describe: 'Blue tree bulbs (lights: multicolour).' },
  bulbGold: { color: LIT.bulbGold, intensity: 1.0, describe: 'Gold tree bulbs (lights: multicolour).' },
};
const decals = [];
const materials = {
  needles: { kind: 'foliage', finish: 'leaf' },
  needlesUnder: { kind: 'foliage', finish: 'leaf' },
  snowColor: { kind: 'snow', finish: 'powder' },
  trunk: { kind: 'wood', finish: 'raw' },
  baubles: { kind: 'plastic', finish: 'gloss' },
  gold: { kind: 'metal', finish: 'polished' },
  cord: { kind: 'plastic', finish: 'matte' },
  bulbWarm: { kind: 'emissive', finish: 'glow' },
  bulbRed: { kind: 'emissive', finish: 'glow' },
  bulbGreen: { kind: 'emissive', finish: 'glow' },
  bulbBlue: { kind: 'emissive', finish: 'glow' },
  bulbGold: { kind: 'emissive', finish: 'glow' },
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const polar = (r, a, y) => V(Math.sin(a) * r, y, Math.cos(a) * r);

function hash(n, seed) {
  let h = Math.imul((n + 1) ^ seed, 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); h ^= h >>> 16;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}

function resolve(p) {
  const out = {};
  for (const [k, s] of Object.entries(params)) out[k] = s.default;
  const cw = presets[p.colorway] ? p.colorway : params.colorway.default;
  Object.assign(out, presets[cw]);
  for (const [k, v] of Object.entries(p)) if (v !== undefined && k in params && k !== 'colorway') out[k] = v;
  out.colorway = cw;
  return out;
}

function soup() {
  const pos = [], col = [];
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3(), tc = new THREE.Color();
  function tri(a, b, c, hex, dir) {
    ab.subVectors(b, a); ac.subVectors(c, a); n.crossVectors(ab, ac);
    if (n.lengthSq() < 1e-12) return;
    if (n.dot(dir) < 0) { const t = b; b = c; c = t; }
    tc.set(hex);
    for (const v of [a, b, c]) { pos.push(v.x, v.y, v.z); col.push(tc.r, tc.g, tc.b); }
  }
  const quad = (a, b, c, d, hex, dir) => { tri(a, b, c, hex, dir); tri(a, c, d, hex, dir); };

  const triIn = (a, b, c, hex, inside) =>
    tri(a, b, c, hex, V((a.x + b.x + c.x) / 3 - inside.x, (a.y + b.y + c.y) / 3 - inside.y, (a.z + b.z + c.z) / 3 - inside.z));
  function geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  return { pos, col, tri, quad, triIn, geometry };
}

function ringAt(ring, a) {
  const N = ring.length, step = TAU / N;
  const aa = ((a % TAU) + TAU) % TAU;
  const j = Math.floor(aa / step + 1e-9) % N, u = (aa - j * step) / step;
  return ring[j].clone().lerp(ring[(j + 1) % N], u);
}

function createAsset(input = {}) {
  const P = resolve(input);
  const S = soup();
  const { tri, quad, triIn } = S;
  const snow = Math.min(1, Math.max(0, +P.snow || 0));
  const H = Math.min(11.5, Math.max(8.5, +P.height || 10));

  const RS = 0.7;
  const yStar = H - RS;
  const yApex = yStar - RS * 0.81 - 0.3;
  const coneRise = 1.25;
  const yCone = yApex - coneRise;
  const yStarFoot = yApex - 0.35;
  const yR0 = 1.95;
  const n = Math.max(4, Math.round((yCone - yR0) / 0.92));
  const pitch = (yCone - yR0) / n;
  const R0 = 2.5, RT = 0.95;

  const u = Math.max(0, (snow - 0.15) / 0.85);
  const tw = Math.min(1, snow / 0.15);
  const hasSnow = tw > 0;
  const sT = 0.07 + 0.2 * u;
  const sCh = 0.06 + 0.05 * u;
  const fSnow = 0.56 + 0.26 * u;

  const tiers = [];

  function skirt(i, R, yR, N, o) {
    const pts = [];
    for (let j = 0; j < N; j++) {
      const a = (TAU * j) / N;
      const isPt = (j + i) % 2 === 0;
      const js = Math.min(j, N - j);
      const jit = 1 + 0.03 * hash(js * 7 + i * 31, 11);
      pts.push({ a, isPt, r: R * (isPt ? 1 : o.notch) * jit, y: yR + (isPt ? -o.droop : o.lift) });
    }
    const g = (p, rr) => p.y + o.k * (p.r - rr);
    const P3 = pts.map((p) => polar(p.r, p.a, p.y));

    const P4 = pts.map((p) => polar(p.r - o.bevel, p.a, p.y - o.band * (p.isPt ? 0.4 : 1)));

    const S2 = pts.map((p) => { const rr = p.r * o.f + 0.02; return polar(rr, p.a, g(p, rr)); });
    const S1 = pts.map((p) => { const rr = p.r * o.f - sCh; return polar(rr, p.a, g(p, rr) + sT); });
    const s1y = S1.reduce((s, v) => s + v.y, 0) / N;
    const s1r = S1.reduce((s, v) => s + Math.hypot(v.x, v.z), 0) / N;
    const s2y = S2.reduce((s, v) => s + v.y, 0) / N;
    const s2r = S2.reduce((s, v) => s + Math.hypot(v.x, v.z), 0) / N;

    const apexG = V(0, o.apexY ?? s2y + s2r * 0.3, 0);

    const F = S2.map((v) => apexG.clone().lerp(v, tw));
    const L = F.map((v, j) => {
      const inset = (0.02 + sCh) * tw, rF = Math.hypot(v.x, v.z);
      return polar(Math.max(0, rF - inset), pts[j].a, v.y + o.k * inset + sT * tw);
    });
    const l1y = L.reduce((s, v) => s + v.y, 0) / N;
    const l1r = L.reduce((s, v) => s + Math.hypot(v.x, v.z), 0) / N;
    const yTop = o.apexY ?? l1y + l1r * 0.3;
    const apex = V(0, yTop, 0);
    const under = V(0, yR + o.under, 0);

    const bulge = (0.05 + 0.05 * u) * tw;
    const M = F.map((v, j) => {
      const m = v.clone().lerp(L[j], 0.55);
      const rM = Math.hypot(m.x, m.z) + bulge;
      return polar(rM, pts[j].a, m.y + 0.01 * tw);
    });
    for (let j = 0; j < N; j++) {
      const k = (j + 1) % N;
      const out = polar(1, pts[j].a + Math.PI / N, 0);
      quad(P3[j], P3[k], F[k], F[j], P.needles, V(out.x, 0.7, out.z));
      if (hasSnow) {
        quad(F[j], F[k], M[k], M[j], P.snowColor, V(out.x, 0.15, out.z));
        quad(M[j], M[k], L[k], L[j], P.snowColor, V(out.x, 1.2, out.z));
        tri(L[j], L[k], apex, P.snowColor, V(out.x * 0.3, 1, out.z * 0.3));
      }
      if (o.band > 0) quad(P3[j], P3[k], P4[k], P4[j], P.needles, V(out.x, -0.2, out.z));
      tri(P4[j], P4[k], under, P.needlesUnder, V(0, -1, 0));
    }

    const onGreen = (j, rr) => {
      const p = pts[j], rF = Math.hypot(F[j].x, F[j].z);
      const lam = Math.min(1, Math.max(0, (p.r - rr) / Math.max(1e-6, p.r - rF)));
      return P3[j].clone().lerp(F[j], lam);
    };
    const LF = S2.map((v, j) => onGreen(j, Math.hypot(v.x, v.z)));

    const LW = [];
    const LT = S1.map((v, j) => {
      const r1 = Math.hypot(v.x, v.z), r2 = Math.hypot(S2[j].x, S2[j].z), rF = Math.hypot(F[j].x, F[j].z);
      const w = Math.min(1, Math.max(0, (rF - r1) / (r2 - r1)));
      LW.push(w);
      return onGreen(j, r1).lerp(v, w);
    });

    const LM = LF.map((v, j) => {
      const m = v.clone().lerp(LT[j], 0.55);
      const w = LW[j] * LW[j];
      return polar(Math.hypot(m.x, m.z) + bulge * w, pts[j].a, m.y + 0.01 * tw * w);
    });
    const slope = ((o.apexY ?? s1y + s1r * 0.3) - s1y) / s1r;
    const T = { i, R, yR, N, pts, P3, P4, S1: LT, SM: LM, S2: LF, top: !!o.apexY, under: o.under, slope };

    const coneK = pts.reduce((s, p) => s + (apexG.y - p.y) / p.r, 0) / N;
    T.seatK = coneK + (o.k - coneK) * tw;
    T.coreR = s1r * 0.55;
    T.coreY = s1y + (s1r - T.coreR) * slope - 0.06;

    T.coreDrop = 0.3 * (1 - tw);
    tiers.push(T);
    return T;
  }

  const Ns = (R, i) => {
    let m = Math.max(5, Math.round(R * 3.6));
    if (i % 2 === 0 && m % 2 === 0) m += 1;
    return 2 * m;
  };
  for (let i = 0; i < n; i++) {
    const R = R0 + (RT - R0) * (i / (n - 1));

    skirt(i, R, yR0 + i * pitch, Ns(R, i), {
      k: 0.6, notch: 0.925, droop: Math.min(0.3, 0.12 * R), lift: 0.07, f: fSnow, under: 0.45,
      band: 0.1 + 0.04 * R, bevel: 0.07,
    });
  }

  skirt(n, 0.66, yCone, 8, {
    k: 1.25, notch: 0.86, droop: 0.14, lift: 0.04, f: 0.5 + 0.22 * u, under: 0.3, apexY: yApex,
    band: 0, bevel: 0,
  });

  for (let i = 0; i < n; i++) {
    const T = tiers[i], U = tiers[i + 1];
    const tip = V(0, U.yR + U.under + 0.3, 0);
    const ext = 1 + T.coreDrop / (tip.y - T.coreY);
    const cR = T.coreR * ext, cY = tip.y - (tip.y - T.coreY) * ext;
    for (let s = 0; s < 7; s++) {
      const a0 = (TAU * s) / 7, a1 = (TAU * (s + 1)) / 7;
      const out = polar(1, (a0 + a1) / 2, 0);
      tri(polar(cR, a0, cY), polar(cR, a1, cY), tip, P.needles, V(out.x, 0.5, out.z));
    }
  }

  {
    const rt = 0.32, yt = yR0 + 0.75, rk = 0.4, yk = 0.5;
    const rRoot = 0.66, rGap = 0.47;
    const ang = (s) => (TAU * (s + 0.5)) / 6;
    const knee = (s) => polar(rk, ang(s), yk);
    for (let s = 0; s < 6; s++) {
      const a0 = ang(s), a1 = ang(s + 1), am = (a0 + a1) / 2;
      quad(knee(s), knee(s + 1), polar(rt, a1, yt), polar(rt, a0, yt), P.trunk, polar(1, am, 0));

      const L0 = polar(rRoot, a0, 0), L1 = polar(rRoot, a1, 0), G = polar(rGap, am, 0);
      const c = V(0, yk * 0.4, 0);
      triIn(L0, G, knee(s), P.trunk, c);
      triIn(G, knee(s + 1), knee(s), P.trunk, c);
      triIn(G, L1, knee(s + 1), P.trunk, c);
    }
  }

  const starS = soup();
  {
    const { quad, triIn } = starS;
    const yb = yStarFoot, yt = yStar - 0.2;
    for (let s = 0; s < 4; s++) {
      const a0 = (TAU * (s + 0.5)) / 4, a1 = (TAU * (s + 1.5)) / 4;
      quad(polar(0.13, a0, yb), polar(0.13, a1, yb), polar(0.07, a1, yt), polar(0.07, a0, yt), P.gold, polar(1, (a0 + a1) / 2, 0));
    }
    const c = V(0, yStar, 0), depth = RS * 0.3, rin = RS * 0.45;
    const rim = [];
    for (let k = 0; k < 10; k++) {
      const a = (Math.PI * k) / 5, r = k % 2 === 0 ? RS : rin;
      rim.push(V(Math.sin(a) * r, yStar + Math.cos(a) * r, 0));
    }
    const F = V(0, yStar, depth), B = V(0, yStar, -depth);
    for (let k = 0; k < 10; k++) {
      const q = (k + 1) % 10;
      triIn(F, rim[k], rim[q], P.gold, c);
      triIn(B, rim[q], rim[k], P.gold, c);
    }
  }

  if (P.lights !== 'none') {
    for (const T of tiers) {
      if (T.top || T.i % 3 === 2 || T.i >= n - 1) continue;
      const N = T.N;

      const ring = (R, j, u) => R[j].clone().lerp(R[(j + 1) % N], u);
      const lip = (j, u, v) => (v <= 0.55
        ? ring(T.S2, j, u).lerp(ring(T.SM, j, u), v / 0.55)
        : ring(T.SM, j, u).lerp(ring(T.S1, j, u), (v - 0.55) / 0.45));
      const segN = (j) => {
        const k = (j + 1) % N;
        const t = T.S2[k].clone().sub(T.S2[j]), up = lip(j, 0.5, 1).sub(lip(j, 0.5, 0));
        const nrm = t.cross(up).normalize();
        const m = lip(j, 0.5, 0.5);
        if (nrm.dot(V(m.x, 0, m.z)) < 0) nrm.negate();
        return nrm;
      };

      const cordV = (uu) => 0.85 - 0.7 * Math.min(uu, 1 - uu);
      for (let j = 0; j < N; j++) {
        const nrm = segN(j);

        const off = 0.04;
        const A = lip(j, 0.0, cordV(0)).addScaledVector(nrm, off);
        const B = lip(j, 1.0, cordV(1)).addScaledVector(nrm, off);
        const Ct = lip(j, 0.5, cordV(0.5)).addScaledVector(nrm, off);
        const Cb = Ct.clone().add(V(0, -0.045, 0));
        tri(A, Ct, Cb, P.cord, nrm);
        tri(Ct, B, Cb, P.cord, nrm);
        for (const [b, uu] of [[0, 1 / 3], [1, 2 / 3]]) {

          const vv = cordV(uu) - 0.1;
          const base = lip(j, uu, vv).addScaledVector(nrm, -0.04);
          const axis = nrm.clone().add(V(0, -0.35, 0)).normalize();
          const tip = base.clone().addScaledVector(axis, 0.22);
          const t1 = V(0, 1, 0).cross(axis).normalize(), t2 = axis.clone().cross(t1).normalize();
          const cn = [0, 1, 2].map((q) => {
            const a = (TAU * q) / 3 + Math.PI / 2;
            return base.clone().addScaledVector(t1, Math.cos(a) * 0.14).addScaledVector(t2, Math.sin(a) * 0.14);
          });

          const s = 2 * j + b, ms = Math.min(s, 2 * N - 1 - s);
          const key = P.lights === 'warm-white' ? 'bulbWarm' : MULTI[(ms + T.i) % 4];
          const hex = P.lit ? P[key] : OFF[key];
          const inside = base.clone().addScaledVector(axis, 0.04);
          for (let q = 0; q < 3; q++) triIn(tip, cn[q], cn[(q + 1) % 3], hex, inside);
        }
      }
    }
  }

  const icoG = new THREE.IcosahedronGeometry(1, 0).rotateX(-Math.atan((1 + Math.sqrt(5)) / 2));
  const ico = (icoG.index ? icoG.toNonIndexed() : icoG).attributes.position;

  const mtx = new THREE.Matrix4(), mY = new THREE.Matrix4();
  function ball(soupT, c, r, hex, seated = false, tilt = 0, a = 0, cap = false) {
    mtx.makeRotationX(tilt); mY.makeRotationY(a); mtx.premultiply(mY);
    for (let v = 0; v < ico.count; v += 3) {
      const p = [0, 1, 2].map((q) => V(ico.getX(v + q), ico.getY(v + q), ico.getZ(v + q)));
      if (seated && Math.max(p[0].y, p[1].y, p[2].y) < -0.4) continue;
      for (const q of p) q.applyMatrix4(mtx).multiplyScalar(r).add(c);
      soupT.triIn(p[0], p[1], p[2], hex, c);
    }
    if (cap) {

      const lo = [];
      for (let q = 0; q < 3; q++) {
        const aq = (TAU * q) / 3;
        lo.push(V(Math.sin(aq) * 0.34, 0.74, Math.cos(aq) * 0.34).applyMatrix4(mtx).multiplyScalar(r).add(c));
      }
      const top = V(0, 1.12, 0).applyMatrix4(mtx).multiplyScalar(r).add(c);
      const ci = V(0, 0.85, 0).applyMatrix4(mtx).multiplyScalar(r).add(c);
      for (let q = 0; q < 3; q++) soupT.triIn(lo[q], lo[(q + 1) % 3], top, P.gold, ci);
    }
  }
  const hanging = [];
  if (P.decorations !== 'none') {
    const sparse = P.decorations === 'sparse';

    const pairAt = [[58, 128], [30, 100], [118], [74], [150], [40], [100]];
    for (let i = 0; i < n; i++) {
      const T = tiers[i], N = T.N;
      if (sparse && i % 2 === 1) continue;
      if (i === n - 1) continue;
      const notch = (j) => !T.pts[((j % N) + N) % N].isPt;
      const set = [];
      const targets = pairAt[i % pairAt.length].slice(0, sparse ? 1 : 2);
      for (const tg of targets) {
        const target = tg * DEG;
        let best = -1;
        for (let j = 1; j < N / 2; j++) {
          if (!notch(j) || set.includes(j)) continue;
          if (best < 0 || Math.abs(T.pts[j].a - target) < Math.abs(T.pts[best].a - target)) best = j;
        }
        if (best > 0) set.push(best, N - best);
      }
      {
        const pref = i % 2 === 0 ? [N / 2, 0] : [0, N / 2];
        const c = pref.find((j) => notch(j));
        if (c !== undefined && !sparse && i <= n - 3) set.push(c);
      }
      const br = 0.23 + 0.025 * T.R;
      const tilt = Math.atan(T.seatK);
      set.forEach((j, q) => {
        const a = T.pts[j].a;
        const seat = T.P3[j].clone().lerp(T.S2[j], 0.5);
        const nrm = polar(Math.sin(tilt), a, Math.cos(tilt));
        const c = seat.addScaledVector(nrm, br * 0.447 - 0.04);

        const ms = j === 0 || j === N / 2 ? 1 : q >= 2 && q < 4 ? 1 : 0;
        const red = (ms + i) % 2 === 0;

        ball(S, c, br, red ? P.baubles : P.gold, true, tilt, a, red);
      });
    }

    const T = tiers[0];
    const cnt = sparse ? 2 : 4, br = 0.28;
    for (let m = 0; m < cnt; m++) {
      const a = (TAU * (m + 0.5)) / cnt, ms = Math.min(m, cnt - 1 - m);
      const rp = ringAt(T.P4, a);
      const rr = Math.hypot(rp.x, rp.z);

      const ri = rr - 0.2;
      const yU = T.yR + T.under - (T.under - (rp.y - T.yR)) * (ri / rr);
      hanging.push({ hook: V(rp.x * ri / rr, yU, rp.z * ri / rr), br, hex: ms % 2 === 0 ? P.gold : P.baubles, name: `bauble-hang-${hanging.length}` });
    }
  }

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 });
  const bake = (g) => { const m = mergeGeometries([g]); m.computeVertexNormals(); return m; };
  const mesh = new THREE.Mesh(bake(S.geometry()), mat);
  mesh.name = 'village-christmas-tree-body';

  const g = new THREE.Group();
  g.name = 'village-christmas-tree';
  g.add(mesh);

  {
    const grp = new THREE.Group();
    grp.name = 'star';
    grp.position.set(0, yStarFoot, 0);
    const sg = bake(starS.geometry());
    sg.translate(0, -yStarFoot, 0);
    const m = new THREE.Mesh(sg, mat);
    m.name = 'star-mesh';
    grp.add(m);
    g.add(grp);
  }

  const swing = [];
  for (const h of hanging) {
    const bs = soup();

    const capTop = 0.06, capBot = -0.13, cr = 0.085;
    for (let q = 0; q < 3; q++) {
      const a0 = (TAU * q) / 3 + Math.PI / 3, a1 = (TAU * (q + 1)) / 3 + Math.PI / 3;
      bs.quad(polar(cr * 0.8, a0, capTop), polar(cr * 0.8, a1, capTop), polar(cr, a1, capBot), polar(cr, a0, capBot),
        P.gold, polar(1, (a0 + a1) / 2, 0));
    }

    ball(bs, V(0, capBot + 0.06 - h.br, 0), h.br, h.hex);
    const grp = new THREE.Group();
    grp.name = h.name;
    grp.position.copy(h.hook);
    const m = new THREE.Mesh(bake(bs.geometry()), mat);
    m.name = `${h.name}-mesh`;
    grp.add(m);
    g.add(grp);
    swing.push(grp);
  }

  if (swing.length) {
    const PERIOD = 4.5, A = THREE.MathUtils.degToRad(2.2), wp = new THREE.Vector3();
    g.userData.tickLoop = PERIOD;
    g.userData.tick = (t) => {
      const w = (TAU * t) / PERIOD;
      for (const s of swing) {
        s.getWorldPosition(wp);
        const ph = wp.x * 0.73 + wp.z * 1.31 + wp.y * 0.29;
        s.rotation.x = A * (Math.sin(w + ph) - Math.sin(ph));
        s.rotation.z = A * 0.6 * (Math.sin(w + ph * 1.7 + 1.1) - Math.sin(ph * 1.7 + 1.1));
      }
    };
  }
  return g;
}



return createAsset;
})();

const pf_stall = (() => {

const WARES = ['candles', 'ornaments', 'sweets', 'toys', 'gingerbread', 'knits', 'wreaths'];
const ROOF_SHAPES = ['gable', 'swept', 'barn', 'round'];
const SIGN_KINDS = ['snowflake', 'star', 'fir', 'heart'];

const params = {
  colorway: {
    type: 'choice', default: 'stained-walnut', label: 'Colorway',
    options: ['stained-walnut', 'honey-pine', 'christmas-red', 'fir-green'],
    describe: 'Curated timber sets. stained-walnut is mid-brown boards on a dark frame; honey-pine is pale and sunny; christmas-red paints the boards deep red; fir-green paints them dark green. Wares, snow and bulbs stay the same.',
  },
  wares: {
    type: 'choice', default: 'ornaments', label: 'Wares', affects: 'geometry',
    options: WARES,
    describe: 'What the stall sells, on the counter, on the display shelf and hung from the rail. candles: pillars and lit tapers with flames. ornaments: red, green and gold baubles. sweets: jars, wrapped boxes, hanging candy canes and lollipops. toys: a wooden train, blocks, tops and hanging stars. gingerbread: iced gingerbread men on trays, little iced houses and gingerbread hearts on ribbons. knits: folded jumper stacks, a crate of yarn balls, bobble hats and striped scarves draped over the rail. wreaths: potted fir trees, a wreath on the counter and fir wreaths with red bows hung from the rail.',
  },
  roofShape: {
    type: 'choice', default: 'gable', label: 'Roof shape', affects: 'geometry',
    options: ROOF_SHAPES,
    describe: 'Cross-section of the roof, ridge and eaves held. gable: straight steep slopes, a plain pentagon gable. swept: Alpine bell-cast, steep at the ridge and flaring out flatter toward the eaves, a concave outline. barn: gambrel, a shallow cap over steep lower slopes, a broad-shouldered convex outline. round: a rounded hoop roof, almost flat at the ridge and curving down steeply to the eaves, like a gingerbread house. Bargeboards, gable boards, snow blanket and rake lights all follow the outline.',
  },
  roofPitch: {
    type: 'range', default: 1.08, min: 0.85, max: 1.4, step: 0.01, label: 'Roof pitch', affects: 'geometry',
    describe: 'Rise over run of the roof with the eaves held at 3 m. 0.85 is a lower, broader chalet with the ridge at 4.7 m; 1.08 the default steep roof, ridge 5.16 m; 1.4 a tall pointed Alpine roof, ridge 5.8 m. The footprint stays 4 x 4 m.',
  },
  sign: {
    type: 'choice', default: 'snowflake', label: 'Header sign', affects: 'geometry',
    options: SIGN_KINDS,
    describe: 'Outline of the carved header board and the motif sunk into it; the plain lettering rail below is the same in all. snowflake: scalloped crest, a sunken snowflake between sunken chevrons. star: a smooth arched crest, a big sunken five-point star with small stars and diamonds. fir: a pointed crest like a little roof, three sunken fir trees. heart: a curly folk-art crest, a sunken heart with small hearts and diamonds.',
  },
  open: {
    type: 'toggle', default: true, label: 'Shutters open', affects: 'geometry',
    describe: 'true: awning propped up and counter folded down, trading, wares on show. false: both shutters shut over the opening and the brace folded flat, a boarded-up chalet front with no snow on the shutters.',
  },
  snow: {
    type: 'range', default: 0.6, min: 0, max: 1, step: 0.05, label: 'Snow', affects: 'geometry',
    describe: '0 is no snow at all; bare roof boards, header and shutters with not one snow face. From 0 to 0.15 snow grows out of nothing into a light dusting: thin patches on the roof with boards showing at the eaves, a thin line on the header crest and small flat pads on the shutters. 0.6 is a soft lumpy blanket; 1 is a deep fresh blanket with a heavy lobed lip over the eaves and rakes and big mounds on the awning and counter. Real geometry on upward faces only, never on the side walls, the decal rail or the bulbs.',
  },
  lit: {
    type: 'toggle', default: true, label: 'Lit', affects: 'geometry',
    describe: 'true: bulbs wear the warm-white lit zone that burns at night, and counter candles carry flames. false: bulbs turn to dull frosted glass that never glows and flames are removed.',
  },
  tone: {
    type: 'range', default: 0.35, min: 0, max: 1, step: 0.05, label: 'Tone variation',
    describe: 'How far each sawn board drifts from the base colour, as separately sawn stock does. 0 is a uniform stain, 0.35 a normal batch, 1 a deliberately mixed reclaimed one. Changes no geometry at any value.',
  },
  timber: { type: 'color', default: '#946e4b', label: 'Wall boards', describe: 'The vertical boards on all walls and gables.' },
  frame: { type: 'color', default: '#644024', label: 'Frame', describe: 'Corner posts, beams, bargeboards, shelf and the sunken carving.' },
  shutter: { type: 'color', default: '#4b331a', label: 'Shutters and deck', describe: 'Awning, counter underside, brace panel, the back door leaf and the base deck, which is also the floor inside.' },
  interior: { type: 'color', default: '#b79f70', label: 'Interior', describe: 'Inside walls, ceiling and counter back of the walk-in room.' },
  counter: { type: 'color', default: '#a78257', label: 'Counter top', describe: 'Pale serving surfaces, also the raw wood of the toys.' },
  header: { type: 'color', default: '#855a38', label: 'Header board', describe: 'The carved sign board on the gable.' },
  roof: { type: 'color', default: '#72614d', label: 'Roof boards', describe: 'Roof surface, seen where the snow is thin.' },
  snowColor: { type: 'color', default: '#e9f2fc', label: 'Snow colour', describe: 'All snow geometry.' },
  fittings: { type: 'color', default: '#60513f', label: 'Wire and hinges', describe: 'Light cable, hinge straps and the hanging rail.' },
  wareRed: { type: 'color', default: '#c2362f', label: 'Wares red', describe: 'Red baubles, candles, sweets and toy paint.' },
  wareGreen: { type: 'color', default: '#516833', label: 'Wares fir', describe: 'Fir-green baubles, candles, sweets and toy paint.' },
  wareGold: { type: 'color', default: '#e8b85c', label: 'Wares gold', describe: 'Gold trim on the wares only.' },
  wareCream: { type: 'color', default: '#f1feff', label: 'Wares cream', describe: 'Candle wax, candy-cane white and gingerbread icing.' },
  wareGinger: { type: 'color', default: '#b5703a', label: 'Gingerbread', describe: 'Baked gingerbread men, houses and hearts.' },
  bulb: { type: 'color', default: '#ffefc2', label: 'Lit bulbs', describe: 'Warm-white lit surface of bulbs and flames. Glows at night.' },
  bulbOff: { type: 'color', default: '#dfe2e3', label: 'Unlit bulbs', describe: 'Bulb glass when lit is false. Never glows.' },
};

const presets = {
  'stained-walnut': {},
  'honey-pine': { timber: '#a78257', frame: '#855a38', shutter: '#644024', interior: '#b8a795', counter: '#b79f70', header: '#946e4b', roof: '#877b71' },
  'christmas-red': { timber: '#8f2e22', frame: '#4b331a', shutter: '#644024', header: '#ae5b4f' },
  'fir-green': { timber: '#445121', frame: '#4b331a', shutter: '#644024', header: '#768454' },
};

const COUNTER_PIVOT_Y = 0.995, PIVOT_Z = 1.40, AWNING_Y = 2.2;
const AWNING_CLOSE = 104, COUNTER_CLOSE = -90, BRACE_CLOSE = -37.1;

const rig = {
  'awning-shutter': { axis: 'x', range: [0, AWNING_CLOSE] },
  'counter-shutter': { axis: 'x', range: [0, COUNTER_CLOSE] },
  'counter-brace': { axis: 'x', range: [0, BRACE_CLOSE] },
  'back-door': { axis: 'y', range: [0, -90] },
};
const detach = ['wares'];
const night = {
  bulb: { color: '#FFEFC2', intensity: 0.9, describe: 'Warm-white string-light bulbs, the three pendants in the room and candle flames.' },
};
const decals = [
  {
    name: 'header-rail', size: [1.7, 0.17], at: [0, 2.8, 1.47], normal: [0, 0, 1], up: [0, 1, 0],
    describe: 'The plain lettering rail under the carving on the header board: the stall name or a logo.',
  },
];
const materials = {
  timber: { kind: 'wood', finish: 'oiled' },
  frame: { kind: 'wood', finish: 'oiled' },
  shutter: { kind: 'wood', finish: 'oiled' },
  interior: { kind: 'wood', finish: 'raw' },
  counter: { kind: 'wood', finish: 'raw' },
  header: { kind: 'wood', finish: 'oiled' },
  roof: { kind: 'wood', finish: 'raw' },
  snowColor: { kind: 'snow', finish: 'powder' },
  fittings: { kind: 'metal', finish: 'cast' },
  wareRed: { kind: 'paint', finish: 'gloss' },
  wareGreen: { kind: 'paint', finish: 'gloss' },
  wareGold: { kind: 'metal', finish: 'polished' },
  wareCream: { kind: 'paint', finish: 'matte' },
  wareGinger: { kind: 'ceramic', finish: 'matte' },
  bulb: { kind: 'emissive', finish: 'glow' },
  bulbOff: { kind: 'glass', finish: 'frosted' },
};

function prng(seed = 1) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));

class Sink {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, col) {
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < 3; i++) this.c.push(col.r, col.g, col.b);
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }

  cullUnseen() { this.cullBy((n) => n[1] < -0.8); }
  cullBy(drop) {
    const p = [], c = [], P = this.p, C = this.c;
    for (let i = 0; i < P.length; i += 9) {
      const n = norm3(cross3(
        [P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]],
        [P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]],
      ));
      if (drop(n)) continue;
      for (let k = 0; k < 9; k++) { p.push(P[i + k]); c.push(C[i + k]); }
    }
    this.p = p; this.c = c;
  }
  append(o) { for (const v of o.p) this.p.push(v); for (const v of o.c) this.c.push(v); }
}

const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

const frame = (o, u, v) => ({ o, u, v, w: cross3(u, v) });
const at = (f, a, b, c) => [
  f.o[0] + a * f.u[0] + b * f.v[0] + c * f.w[0],
  f.o[1] + a * f.u[1] + b * f.v[1] + c * f.w[1],
  f.o[2] + a * f.u[2] + b * f.v[2] + c * f.w[2],
];

const area2 = (poly) => {
  let s = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return s / 2;
};
const ccw = (poly) => (area2(poly) < 0 ? poly.slice().reverse() : poly);

function inset(poly, d) {
  const n = poly.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = poly[(i + n - 1) % n], q = poly[i], r = poly[(i + 1) % n];
    let e1 = [q[0] - p[0], q[1] - p[1]], e2 = [r[0] - q[0], r[1] - q[1]];
    const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    e1 = [e1[0] / l1, e1[1] / l1]; e2 = [e2[0] / l2, e2[1] / l2];
    const n1 = [-e1[1], e1[0]], n2 = [-e2[1], e2[0]];
    const m = [n1[0] + n2[0], n1[1] + n2[1]];
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    const s = k > 0.2 ? d / k : d * 5;
    out.push([q[0] + m[0] * s, q[1] + m[1] * s]);
  }
  return out;
}

function cap(S, f, contour, holes, c, col, flip = false) {
  const faces = THREE.ShapeUtils.triangulateShape(
    contour.map((p) => new THREE.Vector2(p[0], p[1])),
    holes.map((h) => h.map((p) => new THREE.Vector2(p[0], p[1]))),
  );
  const all = [...contour, ...holes.flat()];
  for (const t of faces) {
    let [a, b, d] = [all[t[0]], all[t[1]], all[t[2]]];
    const s = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1]);
    if ((s < 0) !== flip) [b, d] = [d, b];
    S.tri(at(f, a[0], a[1], c), at(f, b[0], b[1], c), at(f, d[0], d[1], c), col);
  }
}

function prism(S, f, polyIn, w0, w1, col, o = {}) {
  const poly = ccw(polyIn);
  const bf = o.bevel || 0, bb = o.bevelBack || 0;
  const sideCol = o.sideCol || col;
  const skip = o.skip || [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    if (skip.includes(i)) continue;
    const a = poly[i], b = poly[(i + 1) % n];
    if (o.skipEdge && o.skipEdge(a, b)) continue;
    S.quad(at(f, a[0], a[1], w0 + bb), at(f, b[0], b[1], w0 + bb), at(f, b[0], b[1], w1 - bf), at(f, a[0], a[1], w1 - bf), sideCol);
  }
  const front = bf ? inset(poly, bf) : poly;
  const back = bb ? inset(poly, bb) : poly;
  if (bf) {
    const bc = o.bevelCol || sideCol;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      S.quad(at(f, poly[i][0], poly[i][1], w1 - bf), at(f, poly[j][0], poly[j][1], w1 - bf), at(f, front[j][0], front[j][1], w1), at(f, front[i][0], front[i][1], w1), bc);
    }
  }
  if (bb) {
    const bc = o.bevelBackCol || sideCol;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      S.quad(at(f, back[j][0], back[j][1], w0), at(f, back[i][0], back[i][1], w0), at(f, poly[i][0], poly[i][1], w0 + bb), at(f, poly[j][0], poly[j][1], w0 + bb), bc);
    }
  }
  if (o.capFront !== false) {
    const rec = (o.recess || []).map((r) => ({ ...r, poly: ccw(r.poly) }));
    cap(S, f, front, rec.map((r) => r.poly), w1, o.frontCol || col);
    for (const r of rec) {
      const m = r.poly.length;
      for (let i = 0; i < m; i++) {
        const a = r.poly[i], b = r.poly[(i + 1) % m];
        S.quad(at(f, a[0], a[1], w1), at(f, b[0], b[1], w1), at(f, b[0], b[1], w1 - r.depth), at(f, a[0], a[1], w1 - r.depth), r.wallCol || r.col);
      }
      cap(S, f, r.poly, [], w1 - r.depth, r.col);
    }
  }
  if (o.capBack !== false) cap(S, f, back, [], w0, o.backCol || col, true);
}

const rectPoly = (a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const chamferRect = (a0, a1, b0, b1, c) => [
  [a0 + c, b0], [a1 - c, b0], [a1, b0 + c], [a1, b1 - c], [a1 - c, b1], [a0 + c, b1], [a0, b1 - c], [a0, b0 + c],
];

function box(S, x0, x1, y0, y1, z0, z1, col, skip = '') {
  if (!skip.includes('+x')) S.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col);
  if (!skip.includes('-x')) S.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);
  if (!skip.includes('+y')) S.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col);
  if (!skip.includes('-y')) S.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col);
  if (!skip.includes('+z')) S.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);
  if (!skip.includes('-z')) S.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);
}

function bar(S, a, b, r, col, sides = 4, ends = false) {
  const w = norm3(sub3(b, a));
  const ref = Math.abs(w[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
  const v = norm3(sub3(ref, [w[0] * (w[0] * ref[0] + w[1] * ref[1] + w[2] * ref[2]), w[1] * (w[0] * ref[0] + w[1] * ref[1] + w[2] * ref[2]), w[2] * (w[0] * ref[0] + w[1] * ref[1] + w[2] * ref[2])]));
  const u = cross3(v, w);
  const f = { o: a, u, v, w };
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const poly = [];

  const start = sides === 3 ? Math.PI / 6 : Math.PI / sides;
  for (let i = 0; i < sides; i++) {
    const t = start + i / sides * Math.PI * 2;
    poly.push([Math.cos(t) * r, Math.sin(t) * r]);
  }
  prism(S, f, poly, 0, len, col, { capFront: ends, capBack: false });
}

function cyl(S, x, y0, y1, z, r0, r1, n, col, o = {}) {
  const ring = (r, y) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n * Math.PI * 2;
      out.push([x + Math.cos(t) * r, y, z + Math.sin(t) * r]);
    }
    return out;
  };
  const lo = ring(r0, y0), hi = ring(r1, y1);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (r0 < 1e-5) S.tri(lo[i], hi[i], hi[j], col);
    else if (r1 < 1e-5) S.tri(lo[i], hi[i], lo[j], col);
    else S.quad(lo[i], hi[i], hi[j], lo[j], col);
  }
  if (o.top !== false && r1 > 1e-5) for (let i = 1; i < n - 1; i++) S.tri(hi[0], hi[i + 1], hi[i], o.topCol || col);
  if (o.bottom && r0 > 1e-5) for (let i = 1; i < n - 1; i++) S.tri(lo[0], lo[i], lo[i + 1], col);
}

const ICO = new THREE.IcosahedronGeometry(1, 0).attributes.position;
function ball(S, x, y, z, r, col, sy = 1) {
  for (let i = 0; i < ICO.count; i += 3) {
    const pt = (k) => [x + ICO.getX(k) * r, y + ICO.getY(k) * r * sy, z + ICO.getZ(k) * r];
    S.tri(pt(i), pt(i + 1), pt(i + 2), col);
  }
}

function torus(S, f, R, r, nU, nV, col) {
  const P = (i, j) => {
    const u = i / nU * Math.PI * 2, v = j / nV * Math.PI * 2 + Math.PI / nV;
    const rr = R + r * Math.cos(v);
    return at(f, Math.cos(u) * rr, Math.sin(u) * rr, r * Math.sin(v));
  };
  for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) S.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), col);
}

function bulb(S, p, col) {
  const r = 0.034, ring = [];
  for (let i = 0; i < 4; i++) {
    const t = (i + 0.5) / 4 * Math.PI * 2;
    ring.push([p[0] + Math.cos(t) * r, p[1] - 0.04, p[2] + Math.sin(t) * r]);
  }
  const bot = [p[0], p[1] - 0.112, p[2]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    S.tri(p, ring[j], ring[i], col);
    S.tri(bot, ring[i], ring[j], col);
  }
}

function lightString(S, nodes, wire, bulbCol, r = 0.011) {
  for (let i = 0; i < nodes.length - 1; i++) bar(S, nodes[i], nodes[i + 1], r, wire, 3);
  for (const n of nodes) if (n[3] !== 0) bulb(S, n, bulbCol);
}

function snowPad(S, f, cu, cv, ru, rv, h, col, seed, mx = 1) {
  const rnd = prng(seed);
  const N = 10;

  const rings = [[1, -0.06], [0.74, 0.66], [0.4, 0.95]];
  const R = rings.map(() => []);
  const sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.78);
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N * Math.PI * 2;
    const ct = sq(Math.cos(t)), st = sq(Math.sin(t));
    const wob = 0.93 + rnd() * 0.1;
    rings.forEach(([rs, hs], k) => {
      const j = k ? 0.94 + rnd() * 0.1 : wob;
      const hh = k ? h * hs * (0.9 + rnd() * 0.2) : h * hs;
      R[k].push([cu + mx * ct * ru * rs * j, cv + st * rv * rs * j, hh]);
    });
  }
  if (mx < 0) for (const r of R) r.reverse();
  const top = [cu + mx * ru * 0.06, cv, h * 1.05];
  const A = (p) => at(f, p[0], p[1], p[2]);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    for (let k = 0; k < R.length - 1; k++) S.quad(A(R[k][i]), A(R[k][j]), A(R[k + 1][j]), A(R[k + 1][i]), col);
    const c = R[R.length - 1];
    S.tri(A(c[i]), A(c[j]), A(top), col);
  }
}

function boards(S, f, a0, a1, b0, topFn, n, col, g = 0.012, d = 0.012) {
  const pitch = (a1 - a0) / n;
  for (let i = 0; i < n; i++) {
    const l = a0 + i * pitch, r = l + pitch;
    const bl = i === 0 ? l : l + g, br = i === n - 1 ? r : r - g;
    S.quad(at(f, bl, b0, 0), at(f, br, b0, 0), at(f, br, topFn(br), 0), at(f, bl, topFn(bl), 0), col);
    if (i < n - 1) {
      S.quad(at(f, r - g, b0, 0), at(f, r, b0, -d), at(f, r, topFn(r), -d), at(f, r - g, topFn(r - g), 0), col);
      S.quad(at(f, r, b0, -d), at(f, r + g, b0, 0), at(f, r + g, topFn(r + g), 0), at(f, r, topFn(r), -d), col);
    }
  }
}

function faceTone(geo, amount = 0, seed = 1, onlyColors = null) {
  if (amount <= 0) return;
  const pos = geo.attributes.position, col = geo.attributes.color;
  if (!pos || !col || geo.index) return;
  const n = pos.count / 3, Q = 1e4;
  const k3 = (i) => `${Math.round(pos.getX(i) * Q)},${Math.round(pos.getY(i) * Q)},${Math.round(pos.getZ(i) * Q)}`;
  const want = onlyColors && onlyColors.map((h) => new THREE.Color(h));
  const par = new Int32Array(n).map((_, i) => i);
  const find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  const nrm = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const e = new Map();
  for (let t = 0; t < n; t++) {
    A.fromBufferAttribute(pos, t * 3); B.fromBufferAttribute(pos, t * 3 + 1); C.fromBufferAttribute(pos, t * 3 + 2);
    nrm[t] = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
    const k = [k3(t * 3), k3(t * 3 + 1), k3(t * 3 + 2)];
    for (let i = 0; i < 3; i++) {
      const a = k[i], b = k[(i + 1) % 3], key = a < b ? a + '/' + b : b + '/' + a;
      const p = e.get(key);
      if (p === undefined) e.set(key, t);
      else if (nrm[t].dot(nrm[p]) >= 0.999) { const x = find(t), y = find(p); if (x !== y) par[y] = x; }
    }
  }
  const c = new THREE.Color(), hsl = {}, shade = new Map();

  const bb = new Map();
  for (let t = 0; t < n; t++) {
    const r = find(t);
    let s = bb.get(r);
    if (!s) { s = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]; bb.set(r, s); }
    for (let v = t * 3; v < t * 3 + 3; v++) {
      const q = [Math.abs(pos.getX(v)), pos.getY(v), pos.getZ(v)];
      for (let a = 0; a < 3; a++) { s[a * 2] = Math.min(s[a * 2], q[a]); s[a * 2 + 1] = Math.max(s[a * 2 + 1], q[a]); }
    }
  }
  for (let t = 0; t < n; t++) {
    const r = find(t);
    let k = shade.get(r);
    if (k === undefined) {
      const s = bb.get(r);
      let h = Math.imul(Math.round((s[0] + s[1]) * 100) ^ seed, 2246822519);
      h = Math.imul(h ^ Math.round((s[2] + s[3]) * 100), 3266489917);
      h = Math.imul(h ^ (h >>> 13) ^ Math.round((s[4] + s[5]) * 100), 2246822519);
      h = Math.imul(h ^ (h >>> 16), 3266489917); h ^= h >>> 13;
      k = ((h >>> 0) / 4294967295) * 2 - 1;
      shade.set(r, k);
    }
    for (let v = t * 3; v < t * 3 + 3; v++) {
      c.setRGB(col.getX(v), col.getY(v), col.getZ(v));
      if (want && !want.some((w) => Math.abs(w.r - c.r) < 2e-3 && Math.abs(w.g - c.g) < 2e-3 && Math.abs(w.b - c.b) < 2e-3)) continue;
      c.getHSL(hsl, THREE.SRGBColorSpace);
      c.setHSL(hsl.h,
        Math.min(1, Math.max(0, hsl.s * (1 + k * amount * 0.35))),
        Math.min(0.98, Math.max(0.02, hsl.l + k * amount * 0.13)), THREE.SRGBColorSpace);
      col.setXYZ(v, c.r, c.g, c.b);
    }
  }
  col.needsUpdate = true;
}

const HW = 2, HD = 2;
const DECK = 0.16;
const FRONT = 1.40, BACK = -2.0;
const BACK_BOARD = -1.97, BACK_GABLE = -1.90;
const POST_IN = 1.76;
const JAMB = POST_IN + 0.02;
const CLEAT_Y0 = 1.57, CLEAT_Y1 = 1.66;
const WALL_TOP = 2.76;
const FRIEZE = 1.86;
const FASCIA = 1.97;
const EAVE = 3.0, ROOF_T = 0.14, BARGE = 0.26;
const ROOF_FRONT = 1.60, ROOF_BACK = -1.96;
const POST_B = -1.84, INT_POST = 1.24, COUNTER_Y = 1.02;
const COUNTER_BACK = 0.98;
const CEIL = 2.56;
const DOOR_HW = 0.45, DOOR_TOP = DECK + 2.1;
const DOOR_PIVOT = [-DOOR_HW + 0.005, DECK, -1.89];
const SHUT_T = 0.025;
const AW_DROOP = THREE.MathUtils.degToRad(-14);

const ROOF_PROFILES = {
  gable: [[0, 1], [2, 0]],
  swept: [[0, 1], [0.8, 0.52], [1.5, 0.2], [2, 0]],
  barn: [[0, 1], [0.9, 0.8], [2, 0]],
  round: [[0, 1], [0.6, 0.93], [1.2, 0.72], [1.7, 0.38], [2, 0]],
};
let PROF = ROOF_PROFILES.gable, RISE = 2.16;
function fProf(x) {
  const a = Math.min(2, Math.abs(x));
  for (let i = 0; i < PROF.length - 1; i++) {
    const [x0, f0] = PROF[i], [x1, f1] = PROF[i + 1];
    if (a <= x1) return f0 + (f1 - f0) * (a - x0) / (x1 - x0);
  }
  return 0;
}
const Yroof = (x) => EAVE + RISE * fProf(x);
const Ybot = (x) => Yroof(x) - ROOF_T;
const KNEES = () => PROF.slice(1, -1).map((p) => p[0]);

const spanXs = (x0, x1) => [x0, ...KNEES().filter((k) => k > x0 + 1e-6 && k < x1 - 1e-6), x1];

function buildShell(S, Z, snow, grow, sign) {

  {
    const f = frame([HW, 0, 0], [0, 1, 0], [0, 0, 1]);
    const c = 0.025;
    const poly = [[0, -HD], [DECK - c, -HD], [DECK, -HD + c], [DECK, HD - c], [DECK - c, HD], [0, HD]];
    prism(S, f, poly, -2 * HW, 0, Z.shutter);
  }

  for (const s of [1, -1]) {

    const postF = frame([0, 0, 0], [0, 0, 1], [1, 0, 0]);
    const post = (zIn, zOut) => [
      [zIn, s * POST_IN], [zOut - Math.sign(zOut - zIn) * 0.02, s * POST_IN], [zOut, s * (POST_IN + 0.02)],
      [zOut, s * (HW - 0.03)], [zOut - Math.sign(zOut - zIn) * 0.03, s * HW], [zIn, s * HW],
    ];
    prism(S, postF, post(INT_POST, FRONT), DECK, WALL_TOP, Z.frame, { capBack: false });
    prism(S, postF, post(POST_B, BACK), DECK, WALL_TOP, Z.frame, { capBack: false });

    const cleatF = frame([0, 0, 0], [0, 0, s], [0, 1, 0]);
    const cu = s > 0 ? [1.25, 1.37] : [-1.37, -1.25];
    prism(S, cleatF, rectPoly(cu[0], cu[1], CLEAT_Y0, CLEAT_Y1), -POST_IN, -POST_IN + 0.07, Z.frame, { bevel: 0.012, capBack: false });

    const wallF = frame([s * HW, 0, 0], [0, 0, -s], [0, 1, 0]);
    const u0 = Math.min(-s * POST_B, -s * INT_POST), u1 = Math.max(-s * POST_B, -s * INT_POST);
    boards(S, wallF, u0, u1, DECK, () => WALL_TOP, 8, Z.timber);

    const zA = POST_B, zB = INT_POST;
    if (s > 0) {
      S.quad([FRIEZE, WALL_TOP, zB], [HW, WALL_TOP, zB], [HW, WALL_TOP, zA], [FRIEZE, WALL_TOP, zA], Z.timber);
      S.quad([FRIEZE, WALL_TOP, FRONT], [FRIEZE, WALL_TOP, BACK_GABLE], [FRIEZE, Ybot(FRIEZE), BACK_GABLE], [FRIEZE, Ybot(FRIEZE), FRONT], Z.frame);
    } else {
      S.quad([-HW, WALL_TOP, zB], [-FRIEZE, WALL_TOP, zB], [-FRIEZE, WALL_TOP, zA], [-HW, WALL_TOP, zA], Z.timber);
      S.quad([-FRIEZE, WALL_TOP, BACK_GABLE], [-FRIEZE, WALL_TOP, FRONT], [-FRIEZE, Ybot(FRIEZE), FRONT], [-FRIEZE, Ybot(FRIEZE), BACK_GABLE], Z.frame);
    }

    const A = (x, y, z) => [s * x, y, z];
    const q = (a, b, c, d, col) => (s > 0 ? S.quad(a, b, c, d, col) : S.quad(a, d, c, b, col));

    const rx = spanXs(0, FASCIA);
    for (let k = 0; k < rx.length - 1; k++) {
      const x0 = rx[k], x1 = rx[k + 1];
      q(A(x0, Yroof(x0), ROOF_FRONT), A(x1, Yroof(x1), ROOF_FRONT), A(x1, Yroof(x1), ROOF_BACK), A(x0, Yroof(x0), ROOF_BACK), Z.roof);
      q(A(x0, Ybot(x0), ROOF_BACK), A(x1, Ybot(x1), ROOF_BACK), A(x1, Ybot(x1), ROOF_FRONT), A(x0, Ybot(x0), ROOF_FRONT), Z.frame);
    }
    q(A(FASCIA, Ybot(FASCIA), ROOF_FRONT), A(FASCIA, Ybot(FASCIA), ROOF_BACK), A(FASCIA, Yroof(FASCIA), ROOF_BACK), A(FASCIA, Yroof(FASCIA), ROOF_FRONT), Z.frame);

    const bx = spanXs(0, 1.99);
    const bargePoly = [
      ...bx.map((x) => [s * x, Yroof(x) - 0.006]),
      [s * 1.99, 2.8],
      ...bx.slice(0, -1).reverse().map((x) => [s * x, Yroof(x) - BARGE]),
    ];
    prism(S, frame([0, 0, 0], [1, 0, 0], [0, 1, 0]), bargePoly, 1.50, 1.62, Z.frame, { bevel: 0.025, capBack: false });
    prism(S, frame([0, 0, 0], [-1, 0, 0], [0, 1, 0]), bargePoly.map((p) => [-p[0], p[1]]), 1.90, 1.985, Z.frame, { bevel: 0.025, capBack: false });

    const bBotY = crestY(sign.half, 0.92) + 0.02;
    let bx1 = 0;
    for (let x = 1.5; x >= 1.12; x -= 0.02) if (Ybot(x) - bBotY >= 0.36) { bx1 = x; break; }
    if (bx1) {
      const braceF = frame([0, 0, 0], [1, 0, 0], [0, 1, 0]);
      const bTop = [s * bx1, Ybot(bx1)], bBot = [s * 0.92, bBotY];
      const dir = norm3([bTop[0] - bBot[0], bTop[1] - bBot[1], 0]);
      const n = [-dir[1] * 0.055, dir[0] * 0.055];
      prism(S, braceF, [
        [bBot[0] + n[0], bBot[1] + n[1]], [bBot[0] - n[0], bBot[1] - n[1]],
        [bTop[0] - n[0], bTop[1] - n[1]], [bTop[0] + n[0], bTop[1] + n[1]],
      ], FRONT, FRONT + 0.04, Z.frame, { bevel: 0.012, capBack: false });
    }
  }

  const fF = frame([0, 0, FRONT], [1, 0, 0], [0, 1, 0]);
  boards(S, fF, -JAMB, JAMB, DECK, () => COUNTER_Y, 5, Z.timber);
  boards(S, fF, -JAMB, JAMB, 2.36, Ybot, 8, Z.timber);

  const bF = frame([0, 0, BACK_BOARD], [-1, 0, 0], [0, 1, 0]);
  const bG = frame([0, 0, BACK_GABLE], [-1, 0, 0], [0, 1, 0]);

  boards(S, bF, -POST_IN, -DOOR_HW, DECK, () => 2.74, 2, Z.timber);
  boards(S, bF, -DOOR_HW, DOOR_HW, DOOR_TOP, () => 2.74, 2, Z.timber);
  boards(S, bF, DOOR_HW, POST_IN, DECK, () => 2.74, 2, Z.timber);
  boards(S, bG, -POST_IN, POST_IN, 2.8, Ybot, 6, Z.timber);

  S.quad([DOOR_HW, DECK, BACK_BOARD], [DOOR_HW, DECK, POST_B], [DOOR_HW, DOOR_TOP, POST_B], [DOOR_HW, DOOR_TOP, BACK_BOARD], Z.frame);
  S.quad([-DOOR_HW, DECK, POST_B], [-DOOR_HW, DECK, BACK_BOARD], [-DOOR_HW, DOOR_TOP, BACK_BOARD], [-DOOR_HW, DOOR_TOP, POST_B], Z.frame);
  S.quad([-DOOR_HW, DOOR_TOP, BACK_BOARD], [DOOR_HW, DOOR_TOP, BACK_BOARD], [DOOR_HW, DOOR_TOP, POST_B], [-DOOR_HW, DOOR_TOP, POST_B], Z.frame);

  {
    const T = 0.1, o = DOOR_HW + T;
    const poly = [[-o, DECK], [-DOOR_HW, DECK], [-DOOR_HW, DOOR_TOP], [DOOR_HW, DOOR_TOP], [DOOR_HW, DECK], [o, DECK], [o, DOOR_TOP + T], [-o, DOOR_TOP + T]];
    prism(S, frame([0, 0, 0], [-1, 0, 0], [0, 1, 0]), poly, -BACK_BOARD, 1.995, Z.frame, {
      bevel: 0.012, capBack: false, skipEdge: (a, b) => Math.abs(a[1] - DECK) < 1e-6 && Math.abs(b[1] - DECK) < 1e-6,
    });
  }
  for (const f of [fF, bG]) {
    for (const s of [1, -1]) {
      const a = s * (f === fF ? JAMB : POST_IN), b = s * FRIEZE;
      const poly = ccw([[a, WALL_TOP], [b, WALL_TOP], [b, Ybot(b)], [a, Ybot(a)]]);
      cap(S, f, poly, [], 0, Z.timber);

      const e = s * 1.99;
      cap(S, f, ccw([[b, WALL_TOP], [e, WALL_TOP], [e, Ybot(e)], [b, Ybot(b)]]), [], 0, Z.frame);
    }
  }
  const beamF = frame([0, 0, 0], [1, 0, 0], [0, 1, 0]);
  prism(S, beamF, rectPoly(-JAMB, JAMB, AWNING_Y, 2.36), INT_POST, FRONT, Z.frame, { bevel: 0.015, capBack: false, skip: [1, 2, 3] });
  prism(S, beamF, rectPoly(-POST_IN, POST_IN, 2.5, 2.62), FRONT, FRONT + 0.045, Z.frame, { bevel: 0.014, capBack: false, skip: [1, 3] });
  prism(S, beamF, rectPoly(-0.075, 0.075, 3.4, Ybot(0)), FRONT, FRONT + 0.04, Z.frame, { bevel: 0.012, capBack: false, skip: [0, 2] });

  const backBeamF = frame([0, 0, 0], [-1, 0, 0], [0, 1, 0]);
  prism(S, backBeamF, rectPoly(-POST_IN, POST_IN, 2.74, 2.88), -BACK_GABLE, -BACK, Z.frame, { bevel: 0.014, capBack: false, skip: [1, 3] });
  prism(S, backBeamF, rectPoly(-0.075, 0.075, 2.88, Ybot(0)), -BACK_GABLE, -BACK_GABLE + 0.04, Z.frame, { bevel: 0.012, capBack: false, skip: [0, 2] });

  buildRoom(S, Z);

  for (const x of [-1.2, 1.2]) box(S, x - 0.07, x + 0.07, 0.26, 0.34, FRONT, FRONT + 0.03, Z.fittings, '-z-y');

  const half = sign.half;
  const headerPoly = [...half, ...half.slice(0, -1).reverse().map((p) => [-p[0], p[1]])];
  const recess = sign.motif().map((poly) => ({ poly, depth: 0.016, col: Z.shutter, wallCol: Z.frame }));
  const NH = headerPoly.length;

  const crestSides = [];
  if (grow > 0) for (let i = 2; i < NH - 3; i++) crestSides.push(i);
  prism(S, frame([0, 0, 0], [1, 0, 0], [0, 1, 0]), headerPoly, FRONT, FRONT + 0.07, Z.header, { bevel: 0.018, capBack: false, recess, skip: crestSides });

  if (grow <= 0) return;
  const hs = lerp(0.012, 0.075, snow) * grow;

  const crest = half.slice(2), top = [];
  for (let i = 0; i < crest.length - 1; i++) {
    const a = crest[i], b = crest[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.26));
    for (let k = 0; k < n; k++) top.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]);
  }
  top.push(crest[crest.length - 1]);
  top[0] = [top[0][0] + 0.02, top[0][1]];
  const lr = prng(613);
  const lumps = top.map((_, i) => (i === 0 ? 0.08 : i === top.length - 1 ? 1.15 : 0.88 + lr() * 0.2));
  const strip = top.map((p, i) => [p[0], p[1] + hs * lumps[i]]);
  const stripAll = [
    ...top.map((p) => [p[0], p[1] - 0.002]),
    ...top.slice(0, -1).reverse().map((p) => [-p[0], p[1] - 0.002]),
    ...strip.slice(0, -1).map((p) => [-p[0], p[1]]),
    ...strip.slice().reverse(),
  ];
  prism(S, frame([0, 0, 0], [1, 0, 0], [0, 1, 0]), stripAll, FRONT + 0.005, FRONT + 0.084, Z.snow, { capBack: false });
}

const RAIL_Y = 2.06, RAIL_Z = 1.05;
const SHELVES = [1.2, 1.52, 1.84];
const SZ = 0.785;

function sym(half, cx, cy, k = 1) {
  const full = [...half, ...half.slice(1, -1).reverse().map((p) => [-p[0], p[1]])];
  return full.map((p) => [cx + p[0] * k, cy + p[1] * k]);
}
function starPoly(cx, cy, R, r) {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const t = Math.PI / 2 + i / 10 * Math.PI * 2, q = i % 2 ? r : R;
    p.push([cx + Math.cos(t) * q, cy + Math.sin(t) * q]);
  }
  return p;
}
const diamond = (cx, cy, w, h) => [[cx, cy - h], [cx + w, cy], [cx, cy + h], [cx - w, cy]];
function heartPoly(cx, cy, s, n = 14) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const t = i / n * Math.PI * 2;
    p.push([cx + s * Math.pow(Math.sin(t), 3), cy + s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]);
  }
  return p;
}
const FIR_HALF = [[0, 0], [0.035, 0], [0.035, 0.06], [0.2, 0.06], [0.09, 0.19], [0.15, 0.19], [0.06, 0.31], [0.1, 0.31], [0, 0.45]];

const SIGNS = {
  snowflake: {
    half: [[1.2, 2.68], [1.2, 3.18], [1.12, 3.26], [0.62, 3.26], [0.46, 3.31], [0.3, 3.41], [0, 3.45]],
    motif() {
      const flakeC = [0, 3.13], R0 = 0.036, RS = 0.105, RF = 0.098, WF = 0.043, RT = 0.178, WS = 0.019;
      const flake = [];
      for (let k = 0; k < 6; k++) {
        const t = Math.PI / 2 + k * Math.PI / 3;
        const dx = Math.cos(t), dy = Math.sin(t), px = -dy, py = dx;
        const P = (r, w) => [flakeC[0] + dx * r + px * w, flakeC[1] + dy * r + py * w];
        const tj = t - Math.PI / 6;
        flake.push([flakeC[0] + Math.cos(tj) * R0, flakeC[1] + Math.sin(tj) * R0]);
        flake.push(P(RS, -WS), P(RF, -WF), P(RT, 0), P(RF, WF), P(RS, WS));
      }
      const out = [flake];
      for (const s of [1, -1]) {
        for (const x of [0.36, 0.56, 0.76]) {
          const hh = 0.1, th = 0.05, sw = 0.075, y = 3.08;
          out.push([
            [s * x, y], [s * (x + sw), y + hh], [s * (x + sw + th), y + hh],
            [s * (x + th), y], [s * (x + sw + th), y - hh], [s * (x + sw), y - hh],
          ]);
        }
      }
      return out;
    },
  },
  star: {
    half: [[1.2, 2.68], [1.2, 3.16], [1.12, 3.24], [0.92, 3.3], [0.68, 3.37], [0.44, 3.43], [0.2, 3.47], [0, 3.48]],
    motif: () => [
      starPoly(0, 3.1, 0.185, 0.078),
      ...[1, -1].flatMap((s) => [starPoly(s * 0.5, 3.08, 0.095, 0.042), diamond(s * 0.84, 3.07, 0.045, 0.075)]),
    ],
  },
  fir: {
    half: [[1.2, 2.68], [1.2, 3.2], [1.1, 3.26], [0.12, 3.54], [0, 3.56]],
    motif: () => [
      sym(FIR_HALF, 0, 2.92, 1),
      ...[1, -1].flatMap((s) => [sym(FIR_HALF, s * 0.5, 2.95, 0.62), sym(FIR_HALF, s * 0.86, 2.97, 0.46)]),
    ],
  },
  heart: {
    half: [[1.2, 2.68], [1.2, 3.14], [1.12, 3.22], [0.94, 3.22], [0.8, 3.3], [0.62, 3.33], [0.47, 3.28], [0.32, 3.3], [0.16, 3.38], [0, 3.42]],
    motif: () => [
      heartPoly(0, 3.13, 0.135),
      ...[1, -1].flatMap((s) => [diamond(s * 0.33, 3.09, 0.04, 0.07), heartPoly(s * 0.58, 3.1, 0.07, 12), diamond(s * 0.86, 3.08, 0.04, 0.07)]),
    ],
  },
};

function crestY(half, x) {
  const c = half.slice(1);
  for (let i = 0; i < c.length - 1; i++) {
    const a = c[i], b = c[i + 1];
    if (x <= a[0] && x >= b[0]) return a[1] + (b[1] - a[1]) * (a[0] - x) / (a[0] - b[0] || 1);
  }
  return c[c.length - 1][1];
}

function buildRoom(S, Z) {
  const I = Z.interior, X = POST_IN;
  S.quad([X, DECK, POST_B], [X, DECK, INT_POST], [X, CEIL, INT_POST], [X, CEIL, POST_B], I);
  S.quad([-X, DECK, INT_POST], [-X, DECK, POST_B], [-X, CEIL, POST_B], [-X, CEIL, INT_POST], I);
  S.quad([-X, CEIL, POST_B], [X, CEIL, POST_B], [X, CEIL, INT_POST], [-X, CEIL, INT_POST], I);

  S.quad([X, AWNING_Y, INT_POST], [-X, AWNING_Y, INT_POST], [-X, CEIL, INT_POST], [X, CEIL, INT_POST], I);

  cap(S, frame([0, 0, POST_B], [1, 0, 0], [0, 1, 0]), [
    [-X, DECK], [-DOOR_HW, DECK], [-DOOR_HW, DOOR_TOP], [DOOR_HW, DOOR_TOP], [DOOR_HW, DECK], [X, DECK], [X, CEIL], [-X, CEIL],
  ], [], 0, I);

  S.quad([-JAMB, COUNTER_Y, PIVOT_Z], [JAMB, COUNTER_Y, PIVOT_Z], [JAMB, COUNTER_Y, COUNTER_BACK], [-JAMB, COUNTER_Y, COUNTER_BACK], Z.counter);
  S.quad([X, DECK, COUNTER_BACK], [-X, DECK, COUNTER_BACK], [-X, COUNTER_Y, COUNTER_BACK], [X, COUNTER_Y, COUNTER_BACK], I);
  box(S, -X, X, COUNTER_Y - 0.07, COUNTER_Y - 0.004, COUNTER_BACK - 0.035, COUNTER_BACK, Z.frame, '+x-x+z+y');

  for (const z of [0.42, -0.72]) box(S, -X, X, CEIL - 0.13, CEIL, z - 0.065, z + 0.065, Z.frame, '+x-x+y');

  const sx0 = -1.46, sx1 = -0.56, sz0 = 0.66, sz1 = 0.91;
  for (const x of [sx0, sx1]) box(S, x - 0.03, x + 0.03, DECK, 2.06, sz0, sz1, Z.frame, '-y');
  for (const y of [0.5, ...SHELVES]) box(S, sx0 + 0.03, sx1 - 0.03, y - 0.035, y, sz0, sz1, Z.frame, '+x-x');

  bar(S, [0.02, RAIL_Y, RAIL_Z], [1.66, RAIL_Y, RAIL_Z], 0.016, Z.fittings, 4, true);
  for (const x of [0.12, 1.54]) bar(S, [x, RAIL_Y, RAIL_Z], [x, CEIL, RAIL_Z], 0.012, Z.fittings, 3);

  const kz0 = POST_B, kz1 = POST_B + 0.34;
  const rows = [0.5, 1.02, 1.54, 2.02];
  const stockCols = [Z.wareRed, Z.counter, Z.wareGreen, Z.wareGold, Z.counter, Z.wareRed];
  for (const s of [1, -1]) {
    const X0 = 0.66, X1 = 1.72;
    const bx = (a, b, y0, y1, z0, z1, col, skip) => box(S, s > 0 ? a : -b, s > 0 ? b : -a, y0, y1, z0, z1, col, skip);
    for (const x of [X0 + 0.03, X1 - 0.03]) bx(x - 0.03, x + 0.03, DECK, rows[3], kz0, kz1, Z.frame, '-y-z');
    for (const y of rows) bx(X0 + 0.06, X1 - 0.06, y - 0.035, y, kz0, kz1, Z.frame, '+x-x-z');
    const rnd = prng(907);
    let ci = 0;
    [DECK, ...rows.slice(0, 3)].forEach((y, r) => {
      const gap = rows[r] - 0.035 - y - 0.04;
      let x = X0 + 0.1;
      while (x < X1 - 0.3) {
        const w = 0.2 + rnd() * 0.12, h = 0.16 + rnd() * 0.2, d = 0.2 + rnd() * 0.08;
        bx(x, x + w, y, y + Math.min(h, gap), kz0 + 0.03, kz0 + 0.03 + d, stockCols[ci++ % stockCols.length], '-y-z');
        x += w + 0.04 + rnd() * 0.05;
      }
    });
  }
}

function buildDoor(S, Z) {
  const W = 2 * DOOR_HW - 0.01, y0 = 0.004, y1 = DOOR_TOP - DECK - 0.006, T = 0.05;
  boards(S, frame([0, 0, -T], [-1, 0, 0], [0, 1, 0]), -W, 0, y0, () => y1, 3, Z.shutter);
  S.quad([0, y0, 0], [W, y0, 0], [W, y1, 0], [0, y1, 0], Z.shutter);
  S.quad([0, y0, -T], [0, y0, 0], [0, y1, 0], [0, y1, -T], Z.shutter);
  S.quad([W, y0, 0], [W, y0, -T], [W, y1, -T], [W, y1, 0], Z.shutter);
  S.quad([0, y1, 0], [W, y1, 0], [W, y1, -T], [0, y1, -T], Z.shutter);
  S.quad([0, y0, -T], [W, y0, -T], [W, y0, 0], [0, y0, 0], Z.shutter);

  for (const y of [0.32, 1.72]) box(S, 0, 0.52, y, y + 0.06, -T - 0.008, -T, Z.fittings, '+z');
  box(S, W - 0.13, W - 0.09, 0.96, 1.16, -T - 0.035, -T, Z.fittings, '+z');

  const L = [0.22, 1.0, 1.78], LH = 0.12;
  for (const y of L) box(S, 0.04, W - 0.04, y, y + LH, 0, 0.024, Z.frame, '-z');
  const f = frame([0, 0, 0], [1, 0, 0], [0, 1, 0]);
  for (let i = 0; i < 2; i++) {
    const ya = L[i] + LH - 0.012, yb = L[i + 1] + 0.012;
    prism(S, f, [[0.07, ya], [0.2, ya], [W - 0.07, yb], [W - 0.2, yb]], 0, 0.018, Z.frame, { capBack: false });
  }
}

function buildPendants(S, Z, bulbCol) {
  for (const [x, z] of [[0.58, 1.2], [-0.58, 1.2], [0, -0.15]]) {
    bar(S, [x, CEIL, z], [x, 2.1, z], 0.01, Z.fittings, 3);
    bulb(S, [x, 2.1, z], bulbCol);
  }
}

function buildRoofSnow(S, Z, snow, grow) {
  const T = lerp(0.016, 0.26, snow);
  const lip = lerp(0.0, 0.2, snow);
  const rake = lerp(0.0, 0.19, snow);
  const k = clamp01(snow / 0.45);
  const margin = lerp(0.16, 0, k);
  const thin = clamp01(1 - snow / 0.3);

  const zs = [-1.998, -1.985 + margin, -1.35, -0.7, -0.05, 0.6, 1.2, 1.625 - margin,
    lerp(1.6, 1.705, k), lerp(1.585, 1.68, k), lerp(1.58, 1.627, k)];
  const J_TOP = 7, J_NOSE = 8, J_DROOP = 9, J_TUCK = 10;
  const rows = [0, 0.28, 0.56, 0.84, 1.12, 1.4, 1.68, 1.965 - margin];
  const RL = rows.length;

  const kneeRow = new Set();
  for (const kx of KNEES()) {
    let best = 1;
    for (let i = 1; i < RL - 1; i++) if (!kneeRow.has(i) && Math.abs(rows[i] - kx) < Math.abs(rows[best] - kx)) best = i;
    rows[best] = kx; kneeRow.add(best);
  }
  for (const s of [1, -1]) {
    const rnd = prng(4721);

    const rowJit = rows.map((_, i) => (i > 0 && i < RL - 1 ? (rnd() - 0.5) * 0.12 : 0));
    for (const i of kneeRow) rowJit[i] = 0;
    const lobe = rows.map((_, i) => (i % 2 === 0 ? 0.72 + rnd() * 0.4 : 0.04 + rnd() * 0.12));
    const pts = [];
    for (let i = 0; i < RL + 2; i++) {
      pts.push([]);
      for (let j = 0; j < zs.length; j++) {
        const r = rnd(), r2 = rnd();
        const edgeX = 1.965 - margin - thin * 0.34 * ((j * 7 + 3) % 5) / 4;
        const front = j >= J_TOP;
        const z = zs[j] + (j > 1 && j < J_TOP ? (r2 - 0.5) * 0.26 : 0);
        const droop = rake * lobe[Math.min(i, RL - 1)];
        let x, y;
        if (i < RL) {
          x = i === RL - 1 ? edgeX : rows[i];
          if (i > 0 && i < RL - 1) {
            const jit = front ? rowJit[i] : (rnd() - 0.5) * 0.2;
            if (!kneeRow.has(i)) x += jit;
          }
          let h = T * (0.38 + r * 1.3);
          if (i === 0) h = T * (1.0 + r * 0.4);
          if (i === RL - 1) h = T * (0.7 + r * 0.6);
          if (j === 1 || j === J_TOP) h *= lerp(0.6, 0.9, snow);

          if (j === 0) h = -0.03 - lip * (0.05 + r2 * 0.6);
          if (j === J_NOSE) h = T * (0.12 + r * 0.14) - 0.004;
          if (j === J_DROOP) h = -0.03 - droop;
          if (j === J_TUCK) h = -0.024 - droop * 0.3;
          y = Yroof(x) + h;
        } else if (i === RL) {

          x = Math.min(1.996, edgeX + lerp(0.008, 0.028, snow));
          y = Yroof(edgeX) - 0.012 - lip * (0.75 + r * 0.5);
          if (j === J_DROOP) y -= 0.03;
        } else {

          x = edgeX - 0.005;
          y = Yroof(edgeX) - 0.012 - lip * (0.7 + r * 0.3);
          if (j >= J_DROOP) y -= 0.015;
        }

        if (grow < 1) {
          const base = Yroof(i < RL ? x : edgeX);
          y = base + lerp(-0.02, y - base, grow);
        }
        pts[i].push([s * x, y, j === 0 ? lerp(-1.95, z, grow) : z]);
      }
    }
    for (let i = 0; i < pts.length - 1; i++) {
      for (let j = 0; j < zs.length - 1; j++) {
        const a = pts[i][j], b = pts[i][j + 1], c = pts[i + 1][j + 1], d = pts[i + 1][j];

        const diag = (i + j) % 2 === 0;
        if (s > 0) {
          if (diag) { S.tri(a, b, c, Z.snow); S.tri(a, c, d, Z.snow); } else { S.tri(a, b, d, Z.snow); S.tri(b, c, d, Z.snow); }
        } else if (diag) { S.tri(a, c, b, Z.snow); S.tri(a, d, c, Z.snow); } else { S.tri(a, d, b, Z.snow); S.tri(b, d, c, Z.snow); }
      }
    }
  }
}

const keepFront = (n) => n[2] < -0.4 || n[1] > 0.6;
function buildGableLights(Out, Z, bulbCol) {
  const S = new Sink();
  for (const s of [1, -1]) {
    const E = new Sink();

    const nodes = [];
    const N = 9, x0 = 0.14, x1 = 1.84;
    for (let i = 0; i < N; i++) {
      const x = lerp(x0, x1, i / (N - 1));
      const sag = i % 2 ? 0.024 : 0.006;
      nodes.push([s * x, Yroof(x) - BARGE - 0.008 - sag, 1.535]);
    }
    lightString(S, nodes, Z.fittings, bulbCol);

    const eave = [];
    const M = 8, z0 = -1.8, z1 = 1.26, xe = 1.925;
    for (let i = 0; i < M; i++) {
      eave.push([s * xe, Ybot(xe) - (i % 2 ? 0.02 : 0.006), lerp(z0, z1, i / (M - 1))]);
    }
    lightString(E, eave, Z.fittings, bulbCol);
    E.cullBy((n) => n[0] * s < -0.2 || n[1] > 0.6);
    Out.append(E);
  }
  S.cullBy(keepFront);
  Out.append(S);
  buildPendants(Out, Z, bulbCol);
}

function panelFields(hw, a0, a1, m, stile) {
  return [
    rectPoly(-hw + m, -stile, a0 + m, a1 - m),
    rectPoly(stile, hw - m, a0 + m, a1 - m),
  ];
}

function buildAwning(S, L, Z, bulbCol, snow, showSnow, grow) {
  const d = [0, -Math.sin(AW_DROOP), Math.cos(AW_DROOP)];
  const n = [0, Math.cos(AW_DROOP), Math.sin(AW_DROOP)];
  const f = frame([0, 0, 0], [1, 0, 0], [-d[0], -d[1], -d[2]]);
  const HWP = 1.752, LEN = 0.6;
  const fields = panelFields(HWP, -LEN, -0.01, 0.07, 0.05);
  prism(S, f, rectPoly(-HWP, HWP, -LEN, -0.01), -SHUT_T, SHUT_T, Z.shutter, {
    bevel: 0.012,
    recess: fields.map((p) => ({ poly: p, depth: 0.014, col: Z.shutter })),
  });

  for (const x of [-1.15, 1.15]) {
    prism(S, f, rectPoly(x - 0.035, x + 0.035, -0.17, -0.012), SHUT_T, SHUT_T + 0.007, Z.fittings, { capBack: false });
  }

  const P = (a, w) => add3(add3([0, 0, 0], d, a), n, w);
  for (const s of [1, -1]) {
    const x = s * 1.72;
    const tip = P(0.5, -SHUT_T);
    const a = [x, tip[1], tip[2]], b = [x, CLEAT_Y1 - 0.025 - AWNING_Y, 1.315 - PIVOT_Z];
    bar(S, a, b, 0.03, Z.frame, 4, true);
  }
  if (showSnow && grow > 0) {

    const ru = lerp(0.3, 0.66, snow) * grow, rv = lerp(0.12, 0.19, snow) * grow, h = lerp(0.022, 0.12, snow) * grow;
    for (const s of [1, -1]) {
      snowPad(S, frame(P(0, SHUT_T), [1, 0, 0], [-d[0], -d[1], -d[2]]), s * (HWP - ru - 0.03), -(0.565 - rv), ru, rv, h, Z.snow, 771, s);
    }
  }

  const tip = P(0.565, -SHUT_T);
  const nodes = [];
  const N = 11;
  for (let i = 0; i < N; i++) {
    const x = lerp(-1.66, 1.66, i / (N - 1));
    const t = (i % 5) / 5;
    const sag = i === N - 1 ? 0 : (Math.sin(Math.PI * t)) * 0.1;
    nodes.push([x, -sag - 0.004, 0]);
  }
  lightString(L, nodes, Z.fittings, bulbCol);
  L.cullBy(keepFront);
  return tip;
}

function buildCounter(S, Z, snow, showSnow, grow) {
  const HWP = 1.752, LEN = 0.585;

  const f = frame([0, 0, 0], [1, 0, 0], [0, 0, 1]);

  const fields = showSnow ? [] : panelFields(HWP, 0.005, LEN, 0.07, 0.05);
  prism(S, f, rectPoly(-HWP, HWP, 0.005, LEN), -SHUT_T, SHUT_T, Z.shutter, {
    bevel: 0.01, bevelBack: 0.01, backCol: Z.counter,
    recess: fields.map((p) => ({ poly: p, depth: 0.012, col: Z.shutter })),
  });
  if (showSnow && grow > 0) {

    const ru = lerp(0.3, 0.68, snow) * grow, rv = lerp(0.12, 0.23, snow) * grow, h = lerp(0.022, 0.11, snow) * grow;
    const up = frame([0, SHUT_T, 0], [1, 0, 0], [0, 0, -1]);
    for (const s of [1, -1]) snowPad(S, up, s * (HWP - ru - 0.03), -(LEN - 0.03 - rv), ru, rv, h, Z.snow, 239, s);
  }
}

function buildBrace(S, Z) {
  const dy = 0.66, dz = 0.5, l = Math.hypot(dy, dz);
  const f = frame([0, 0, 0], [1, 0, 0], [0, dy / l, dz / l]);
  const HWP = 1.7, t = 0.022;
  const fields = panelFields(HWP, 0, l, 0.08, 0.05);
  prism(S, f, rectPoly(-HWP, HWP, 0, l), -t, t, Z.shutter, {
    bevel: 0.012, recess: fields.map((p) => ({ poly: p, depth: 0.014, col: Z.shutter })),
  });
}

const HUNG_SHIFT = 1.5;
const SX = -2.18;

function buildWares(kind, W, H, Z, flame, lit) {
  const cy = COUNTER_Y, cz = 1.18;
  const R = Z.wareRed, G = Z.wareGreen, A = Z.wareGold, C = Z.wareCream, T = Z.counter;
  const hung = (x, y, col = Z.fittings) => bar(H, [x, 0, 0], [x, y, 0], 0.007, col, 3);

  if (kind === 'ornaments') {
    const cols = [[A, R, G], [G, R, A], [R, G, A]];
    SHELVES.forEach((y, r) => {
      [0.91, 1.17, 1.43].forEach((x, c) => { if (r < 2 || c !== 1) ball(W, x + SX, y + 0.1, SZ, 0.1, cols[r][c]); });
    });
    for (const s of [1, -1]) {
      box(W, s > 0 ? 0.24 : -1.0, s > 0 ? 1.0 : -0.24, cy, cy + 0.05, cz - 0.17, cz + 0.17, T, '-y');
      ball(W, s * 0.86, cy + 0.15, cz, 0.105, R);
      ball(W, s * 0.62, cy + 0.15, cz, 0.105, G);
      ball(W, s * 0.38, cy + 0.15, cz, 0.105, A);
    }
    [[-1.3, -0.24, R], [-0.75, -0.42, A], [-0.2, -0.28, G]].forEach(([x, y, col]) => {
      hung(x, y);
      cyl(H, x, y - 0.025, y, 0, 0.032, 0.022, 4, A, { top: false });
      ball(H, x, y - 0.12, 0, 0.105, col);
    });
  } else if (kind === 'candles') {
    SHELVES.forEach((y, r) => {
      [0.92, 1.2, 1.46].forEach((x, c) => {
        const col = [C, R, G][(r + c) % 3];
        cyl(W, x + SX, y, y + 0.16 + c * 0.03, SZ, 0.07, 0.07, 5, col);
      });
    });
    [[-1.05, 0.34, R], [-0.68, 0.24, C], [-0.31, 0.4, G], [0.35, 0.26, C], [0.75, 0.34, R]].forEach(([x, h, col]) => {
      cyl(W, x, cy, cy + 0.035, cz, 0.13, 0.11, 5, A);
      cyl(W, x, cy + 0.035, cy + 0.035 + h, cz, 0.058, 0.052, 5, col);
      if (lit) {
        const y = cy + 0.035 + h;
        cyl(W, x, y, y + 0.05, cz, 0, 0.034, 3, flame, { top: false });
        cyl(W, x, y + 0.05, y + 0.15, cz, 0.034, 0, 3, flame, { top: false });
      }
    });
    [[-1.3, R], [-0.8, C], [-0.3, G]].forEach(([x, col]) => {
      for (const dx of [-0.045, 0.045]) {
        const top = -0.14;
        bar(H, [x + dx, top, 0], [x, 0, 0], 0.006, Z.fittings, 3);
        cyl(H, x + dx, top - 0.42, top, 0, 0.012, 0.024, 4, col);
      }
    });
  } else if (kind === 'sweets') {
    SHELVES.forEach((y, r) => {
      [0.95, 1.38].forEach((x, c) => {
        const col = [R, G, A][(r + c) % 3];
        cyl(W, x + SX, y, y + 0.2, SZ, 0.1, 0.1, 6, col, { top: false });
        cyl(W, x + SX, y + 0.2, y + 0.25, SZ, 0.075, 0.075, 6, C);
      });
    });
    [[-1.0, R, 0.2], [-0.72, A, 0.14], [-0.44, G, 0.18], [0.42, C, 0.15], [0.7, R, 0.22]].forEach(([x, col, h]) => {
      box(W, x - 0.11, x + 0.11, cy, cy + h, cz - 0.11, cz + 0.11, col, '-y');
    });
    const cane = (x, y0, len) => {
      const r = 0.024, pts = [[x, y0, 0], [x, y0 - len * 0.33, 0], [x, y0 - len * 0.66, 0], [x, y0 - len, 0]];
      const hook = [[x + 0.05, y0 + 0.055, 0], [x + 0.11, y0 + 0.01, 0], [x + 0.115, y0 - 0.05, 0]];
      const all = [hook[2], hook[1], hook[0], ...pts];
      for (let i = 0; i < all.length - 1; i++) bar(H, all[i], all[i + 1], r, i % 2 ? C : R, 4, i === all.length - 2);
    };
    [-1.35, -0.6].forEach((x) => { hung(x, -0.1); cane(x, -0.14, 0.42); });
    [[-0.98, R], [-0.2, G]].forEach(([x, col]) => {
      hung(x, -0.14);
      const f = frame([x, -0.24, 0], [1, 0, 0], [0, 1, 0]);
      const disc = [];
      for (let i = 0; i < 7; i++) { const t = i / 7 * Math.PI * 2; disc.push([Math.cos(t) * 0.11, Math.sin(t) * 0.11]); }
      prism(H, f, disc, -0.02, 0.02, col, { sideCol: C });
      bar(H, [x, -0.34, 0], [x, -0.54, 0], 0.011, C, 3, true);
    });
  } else if (kind === 'gingerbread') {
    const K = Z.wareGinger;

    SHELVES.forEach((y) => {
      [0.97, 1.33].forEach((x0, c) => {
        const x = x0 + SX, w = c ? 0.1 : 0.12;
        box(W, x - w, x + w, y, y + 0.13, SZ - 0.08, SZ + 0.08, K, '-y');
        prism(W, frame([x, y + 0.13, 0], [1, 0, 0], [0, 1, 0]), [[-w - 0.03, -0.012], [w + 0.03, -0.012], [0, 0.13]], SZ - 0.1, SZ + 0.1, K, { sideCol: C });
        box(W, x - 0.03, x + 0.03, y, y + 0.08, SZ + 0.08, SZ + 0.083, C, '-y-z');
      });
    });

    const manHalf = [[0, 0.22], [0.06, 0.24], [0.18, 0], [0.28, 0.04], [0.18, 0.32], [0.16, 0.56], [0.34, 0.6], [0.32, 0.7], [0.12, 0.76], [0.15, 0.88], [0.1, 0.97], [0, 1.0]];
    const man = (x, s) => prism(W, frame([x, cy + 0.05, cz], [1, 0, 0], [0, 1, 0]), sym(manHalf, 0, 0, s), -0.014, 0.014, K, { bevel: 0.007, bevelCol: C });
    for (const s of [1, -1]) {
      box(W, s > 0 ? 0.24 : -1.0, s > 0 ? 1.0 : -0.24, cy, cy + 0.05, cz - 0.17, cz + 0.17, T, '-y');
      man(s * 0.38, 0.27); man(s * 0.62, 0.33); man(s * 0.86, 0.27);
    }

    [[-1.3, -0.26, 0.15], [-0.75, -0.36, 0.12], [-0.2, -0.24, 0.14]].forEach(([x, y, s]) => {
      bar(H, [x, 0, 0], [x, y + s * 0.3, 0], 0.008, R, 3);
      prism(H, frame([x, y, 0], [1, 0, 0], [0, 1, 0]), heartPoly(0, 0, s), -0.014, 0.014, K, { bevel: 0.008, bevelBack: 0.008, bevelCol: C, bevelBackCol: C });
    });
  } else if (kind === 'knits') {

    SHELVES.forEach((y, r) => {
      [0.97, 1.33].forEach((x0, c) => {
        const x = x0 + SX, col = [R, G, R][(r + c) % 3];
        cyl(W, x, y, y + 0.045, SZ, 0.1, 0.1, 6, C, { top: false });
        cyl(W, x, y + 0.045, y + 0.17, SZ, 0.095, 0.055, 6, col);
        ball(W, x, y + 0.205, SZ, 0.048, c ? C : A);
      });
    });

    [[-0.94, [R, C, G]], [-0.55, [G, R, C]]].forEach(([x, cols]) => {
      cols.forEach((col, k) => box(W, x - 0.16 + k * 0.01, x + 0.16 - k * 0.01, cy + k * 0.065, cy + (k + 1) * 0.065, cz - 0.13, cz + 0.13, col, '-y'));
    });
    box(W, 0.3, 0.98, cy, cy + 0.12, cz - 0.16, cz + 0.16, T, '-y');
    [[0.4, R], [0.56, C], [0.72, G], [0.88, A], [0.48, G], [0.8, R]].forEach(([x, col], i) => {
      ball(W, x, cy + (i < 4 ? 0.16 : 0.25), cz + (i < 4 ? (i % 2 ? 0.05 : -0.05) : 0), 0.075, col);
    });

    [[-1.3, R, C], [-0.75, G, R], [-0.2, C, G]].forEach(([x, c1, c2]) => {
      const w = 0.085;
      box(H, x - w, x + w, -0.005, 0.03, -0.035, 0.035, c1, '-y');

      const strip = (n, z0, z1) => {
        for (let k = 0; k < n; k++) box(H, x - w, x + w, -0.12 * (k + 1), k ? -0.12 * k : -0.005, z0, z1, k % 2 ? c2 : c1, k === n - 1 ? '+y' : '+y-y');
      };
      strip(5, 0.015, 0.035);
      strip(3, -0.035, -0.015);
    });
  } else if (kind === 'wreaths') {
    const potFir = (x, y, z, k) => {
      cyl(W, x, y, y + 0.1 * k, z, 0.07 * k, 0.09 * k, 6, R);
      cyl(W, x, y + 0.08 * k, y + 0.3 * k, z, 0.15 * k, 0, 6, G);
      cyl(W, x, y + 0.2 * k, y + 0.4 * k, z, 0.11 * k, 0, 6, G);
      ball(W, x, y + 0.41 * k, z, 0.025 * k, A);
    };
    SHELVES.forEach((y) => [0.98, 1.32].forEach((x) => potFir(x + SX, y, SZ, 0.62)));
    potFir(-0.95, cy, cz, 1); potFir(-0.6, cy, cz, 0.85); potFir(0.85, cy, cz, 1);

    torus(W, frame([0.42, cy + 0.035, cz], [1, 0, 0], [0, 0, -1]), 0.15, 0.04, 9, 4, G);
    ball(W, 0.42, cy + 0.06, cz + 0.155, 0.035, R);

    [[-1.3, -0.3, 0.15], [-0.75, -0.38, 0.13], [-0.2, -0.3, 0.15]].forEach(([x, y, r]) => {
      bar(H, [x, 0, 0], [x, y + r, 0], 0.008, R, 3);
      torus(H, frame([x, y, 0], [1, 0, 0], [0, 1, 0]), r, 0.042, 9, 4, G);
      prism(H, frame([x, y + r, 0.05], [1, 0, 0], [0, 1, 0]), [[0, 0], [0.07, 0.04], [0.07, -0.04]], -0.012, 0.012, R);
      prism(H, frame([x, y + r, 0.05], [1, 0, 0], [0, 1, 0]), [[0, 0], [-0.07, -0.04], [-0.07, 0.04]], -0.012, 0.012, R);
      ball(H, x - r * 0.7, y - r * 0.7, 0.035, 0.026, A);
      ball(H, x + r * 0.75, y - r * 0.6, 0.035, 0.026, R);
    });
  } else {

    SHELVES.forEach((y, r) => {
      box(W, 0.84 + SX, 1.02 + SX, y, y + 0.14, SZ - 0.09, SZ + 0.09, [R, A, G][r], '-y');
      box(W, 0.88 + SX, 0.99 + SX, y + 0.14, y + 0.24, SZ - 0.055, SZ + 0.055, T, '-y');
      const x = 1.32 + SX;
      cyl(W, x, y, y + 0.1, SZ, 0, 0.1, 6, [G, R, A][r], { top: false });
      cyl(W, x, y + 0.1, y + 0.18, SZ, 0.1, 0.02, 6, T);
    });

    const tx = -0.5, tz = cz;
    box(W, tx - 0.28, tx + 0.28, cy + 0.07, cy + 0.14, tz - 0.1, tz + 0.1, T, '-y');
    box(W, tx - 0.28, tx - 0.04, cy + 0.14, cy + 0.36, tz - 0.1, tz + 0.1, R, '-y');
    box(W, tx - 0.32, tx, cy + 0.36, cy + 0.39, tz - 0.13, tz + 0.13, G, '-y');
    const boiler = frame([tx - 0.04, cy + 0.235, tz], [0, 1, 0], [0, 0, 1]);
    const hex = [];
    for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 * Math.PI * 2; hex.push([Math.cos(t) * 0.09, Math.sin(t) * 0.09]); }
    prism(W, boiler, hex, 0, 0.3, G, { capBack: false, frontCol: A });
    cyl(W, tx + 0.18, cy + 0.32, cy + 0.42, tz, 0.035, 0.045, 5, R);
    for (const x of [-0.17, 0.17]) {
      for (const zs of [1, -1]) {
        const wf = frame([tx + x, cy + 0.07, tz + zs * 0.1], [zs, 0, 0], [0, 1, 0]);
        const w6 = [];
        for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 * Math.PI * 2; w6.push([Math.cos(t) * 0.07, Math.sin(t) * 0.07]); }
        prism(W, wf, w6, 0, 0.03, A, { capBack: false });
      }
    }

    box(W, 0.3, 0.48, cy, cy + 0.18, cz - 0.09, cz + 0.09, G, '-y');
    box(W, 0.5, 0.68, cy, cy + 0.18, cz - 0.09, cz + 0.09, R, '-y');
    box(W, 0.4, 0.58, cy + 0.18, cy + 0.36, cz - 0.09, cz + 0.09, A, '-y');

    const star = (x, y, r, col) => {
      const f = frame([x, y, 0], [1, 0, 0], [0, 1, 0]);
      const p = [];
      for (let i = 0; i < 10; i++) {
        const t = Math.PI / 2 + i / 10 * Math.PI * 2, q = i % 2 ? r * 0.45 : r;
        p.push([Math.cos(t) * q, Math.sin(t) * q]);
      }
      prism(H, f, p, -0.02, 0.02, col);
    };
    [[-1.3, -0.22, T], [-0.3, -0.3, R]].forEach(([x, y, col]) => { hung(x, y + 0.13); star(x, y, 0.13, col); });
    hung(-0.8, -0.14);
    box(H, -0.88, -0.72, -0.4, -0.2, -0.05, 0.05, G);
    ball(H, -0.8, -0.14, 0, 0.065, T);
    box(H, -0.86, -0.82, -0.56, -0.4, -0.025, 0.025, T);
    box(H, -0.78, -0.74, -0.56, -0.4, -0.025, 0.025, T);
  }
}

function resolve(p) {
  const out = {};
  for (const k of Object.keys(params)) out[k] = params[k].default;
  const cw = p.colorway ?? params.colorway.default;
  Object.assign(out, presets[cw] || {});
  for (const k of Object.keys(params)) if (p[k] !== undefined) out[k] = p[k];
  out.colorway = cw;
  return out;
}

function createAsset(input = {}) {
  const P = resolve(input);

  const knob = clamp01(Number(P.snow) || 0);
  const snow = clamp01((knob - 0.15) / 0.85);
  const grow = clamp01(knob / 0.15);
  const showWares = WARES.includes(P.wares) ? P.wares : params.wares.default;
  PROF = ROOF_PROFILES[P.roofShape] || ROOF_PROFILES.gable;
  const pitch = Number(P.roofPitch);
  RISE = 2 * Math.min(params.roofPitch.max, Math.max(params.roofPitch.min, Number.isFinite(pitch) ? pitch : params.roofPitch.default));
  const sign = SIGNS[P.sign] || SIGNS.snowflake;
  const col = (h) => new THREE.Color(h);
  const Z = {
    timber: col(P.timber), frame: col(P.frame), shutter: col(P.shutter), interior: col(P.interior),
    counter: col(P.counter), header: col(P.header), roof: col(P.roof), snow: col(P.snowColor),
    fittings: col(P.fittings), wareRed: col(P.wareRed), wareGreen: col(P.wareGreen),
    wareGold: col(P.wareGold), wareCream: col(P.wareCream), wareGinger: col(P.wareGinger),
  };
  const bulbCol = col(P.lit ? P.bulb : P.bulbOff);
  const flame = col(P.bulb);

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 });
  const toneZones = [P.timber, P.frame, P.shutter];
  const mesh = (S, name, interiorOnly = false) => {
    if (interiorOnly) S.cullUnseen();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(S.c, 3));
    geo.computeVertexNormals();
    faceTone(geo, Number(P.tone), 11, toneZones);
    const m = new THREE.Mesh(geo, material);
    m.name = name;
    return m;
  };

  const g = new THREE.Group();
  g.name = 'christmas-market-stall';

  const base = new Sink();
  buildShell(base, Z, snow, grow, sign);
  if (grow > 0) buildRoofSnow(base, Z, snow, grow);
  buildGableLights(base, Z, bulbCol);
  g.add(mesh(base, 'stall-body'));

  const isOpen = P.open !== false;

  const awning = new THREE.Group();
  awning.name = 'awning-shutter';
  awning.position.set(0, AWNING_Y, PIVOT_Z);
  const aw = new Sink(), awL = new Sink();
  const swagAt = buildAwning(aw, awL, Z, bulbCol, snow, isOpen, grow);
  awning.add(mesh(aw, 'awning-panel'));
  const swag = new THREE.Group();
  swag.name = 'sway-awning-lights';
  swag.position.set(0, swagAt[1], swagAt[2]);
  swag.add(mesh(awL, 'awning-lights'));
  awning.add(swag);
  g.add(awning);

  const counter = new THREE.Group();
  counter.name = 'counter-shutter';
  counter.position.set(0, COUNTER_PIVOT_Y, PIVOT_Z);
  const cs = new Sink();
  buildCounter(cs, Z, snow, isOpen, grow);
  counter.add(mesh(cs, 'counter-panel'));
  g.add(counter);

  const brace = new THREE.Group();
  brace.name = 'counter-brace';
  brace.position.set(0, 0.30, PIVOT_Z + 0.055);
  const br = new Sink();
  buildBrace(br, Z);
  brace.add(mesh(br, 'brace-panel'));
  g.add(brace);

  const door = new THREE.Group();
  door.name = 'back-door';
  door.position.set(...DOOR_PIVOT);
  const dr = new Sink();
  buildDoor(dr, Z);
  door.add(mesh(dr, 'door-leaf'));
  g.add(door);

  if (!isOpen) {
    const d = THREE.MathUtils.degToRad;
    awning.rotation.x = d(AWNING_CLOSE);
    counter.rotation.x = d(COUNTER_CLOSE);
    brace.rotation.x = d(BRACE_CLOSE);
  }

  const wares = new THREE.Group();
  wares.name = 'wares';
  const ws = new Sink(), hs = new Sink();
  buildWares(showWares, ws, hs, Z, flame, P.lit !== false);
  wares.add(mesh(ws, 'wares-display', true));
  const hungGroup = new THREE.Group();
  hungGroup.name = 'sway-hung-wares';
  hungGroup.position.set(HUNG_SHIFT, RAIL_Y, RAIL_Z);
  hungGroup.add(mesh(hs, 'wares-hung', true));
  wares.add(hungGroup);
  g.add(wares);

  const swayers = [swag, hungGroup];
  const P1 = 4.5, P2 = 166.5 / 27, A1 = THREE.MathUtils.degToRad(1.5), A2 = THREE.MathUtils.degToRad(1.0);
  const v = new THREE.Vector3();
  g.userData.tick = (t) => {
    for (const s of swayers) {
      s.getWorldPosition(v);
      const ph = v.x * 0.61 + v.z * 0.43, ph2 = v.x * 0.37 - v.z * 0.29;
      s.rotation.x = A1 * (Math.sin(2 * Math.PI * t / P1 + ph) - Math.sin(ph))
        + A2 * (Math.sin(2 * Math.PI * t / P2 + ph2) - Math.sin(ph2));
    }
  };
  g.userData.tickLoop = 166.5;

  return g;
}



return createAsset;
})();

const pf_lamp = (() => {

const LAMP = '#FFEFC2';
const GLASS_OFF = '#9fa2a6';

const params = {
  colorway: {
    type: 'choice', default: 'village-black', label: 'Colorway',
    options: ['village-black', 'slate-blue', 'bronze-gold'],
    describe: 'Curated sets for iron, garland, ribbon and snow. village-black: charcoal iron, deep fir garland, Christmas-red bow. ' +
      'slate-blue: blue-grey painted iron, a lighter fir and a deep wine bow. bronze-gold: dark bronze iron, deep fir and a gold bow.',
  },
  iron: { type: 'color', default: '#2E3338', label: 'Iron', describe: 'Painted cast iron of the column, plinth, lantern frame, roof and finial.' },
  garland: { type: 'color', default: '#516833', label: 'Garland', describe: 'Fir needles of the spiral garland.' },
  ribbon: { type: 'color', default: '#c2362f', label: 'Ribbon', describe: 'The bow under the lantern: knot, loops and tails.' },
  snowColor: { type: 'color', default: '#e9f2fc', label: 'Snow colour', describe: 'Fresh snow on the roof, finial, garland and plinth.' },
  lamp: {
    type: 'color', default: LAMP, label: 'Lamp glass',
    describe: 'The four lit lantern panes (the night zone). Kit warm white #FFEFC2 by default; no colorway changes it. Ignored while `lit` is off.',
  },
  snow: {
    type: 'range', default: 0.6, min: 0, max: 1, step: 0.05, label: 'Snow', affects: 'geometry',
    describe: '0 is no snow at all; the bare iron roof, finial, plinth ledge and fir garland show as they are and no snow geometry is built. ' +
      'Kit-wide snow depth as real geometry on upward faces, growing continuously from nothing. 0.15 is a light dusting: a thin roof cap and eave rim, a small finial tuft, a few flecks on the garland and a thin pad on the plinth. ' +
      '1 is deep fresh snow: a thick rounded roof cap with a fat overhanging lip, snow heaped round the finial, and a continuous white ridge along the garland.',
  },
  lit: {
    type: 'toggle', default: true, label: 'Lit',
    describe: 'On: the four lantern panes are warm-white glowing glass, which is the night zone. Off: the panes are plain unlit grey glass and nothing glows.',
  },
  turns: {
    type: 'range', default: 2, min: 1, max: 3, step: 0.5, label: 'Garland turns', affects: 'geometry',
    describe: 'How many times the garland spirals round the column between the pedestal collar and the bow. 1 is a single lazy wrap with a long pitch. 3 is a tight coil.',
  },
  height: {
    type: 'range', default: 3.6, min: 3.0, max: 4.2, step: 0.1, label: 'Height', affects: 'geometry',
    describe: 'Overall height to the finial in metres. Rebuilds the shaft longer or shorter: the plinth, pedestal, lantern and bow keep their size and the garland stretches over the new shaft. ' +
      '3.0 is a stubby lane lamp, 4.2 a tall square lamp.',
  },
};

const presets = {
  'village-black': { iron: '#2E3338', garland: '#516833', ribbon: '#c2362f', snowColor: '#e9f2fc' },
  'slate-blue': { iron: '#5e6b80', garland: '#445121', ribbon: '#8f2e22', snowColor: '#f1feff' },
  'bronze-gold': { iron: '#4b331a', garland: '#516833', ribbon: '#b79f70', snowColor: '#e9f2fc' },
};

const rig = {};
const detach = [];
const night = {
  lamp: { color: LAMP, intensity: 0.9, describe: 'The four recessed lantern panes glow warm white after dark (present only while `lit` is on).' },
};
const decals = [];
const materials = {
  iron: { kind: 'metal', finish: 'cast' },
  garland: { kind: 'foliage', finish: 'leaf' },
  ribbon: { kind: 'fabric', finish: 'velvet' },
  snowColor: { kind: 'snow', finish: 'powder' },
  lamp: { kind: 'glass', finish: 'frosted' },
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function prng(seed = 1) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

function posGeo(pos) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

class Builder {
  constructor() { this.byColor = new Map(); }
  arr(c) { if (!this.byColor.has(c)) this.byColor.set(c, []); return this.byColor.get(c); }

  tri(c, a, b, d, out) {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a));
    if (n.lengthSq() < 1e-12) return;
    const p = this.arr(c);
    if (out && n.dot(out) < 0) p.push(a.x, a.y, a.z, d.x, d.y, d.z, b.x, b.y, b.z);
    else p.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
  }

  triAway(c, a, b, d, ref) {
    const m = new THREE.Vector3().add(a).add(b).add(d).multiplyScalar(1 / 3);
    this.tri(c, a, b, d, m.sub(ref));
  }
  geos() {
    const list = [];
    for (const [c, pos] of this.byColor) if (pos.length) list.push({ g: posGeo(pos), c });
    return list;
  }
}

function ring(kind, r) {
  const pts = [];
  if (kind === 'oct') {
    for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  } else if (kind === 'flute') {

    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8;
      const rr = k % 2 === 1 ? r : r * 0.8;
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
  } else if (kind === 'csq') {
    const c = r * 0.2;
    pts.push([r, -r + c], [r, r - c], [r - c, r], [-r + c, r], [-r, r - c], [-r, -r + c], [-r + c, -r], [r - c, -r]);
  } else if (kind === 'hex') {
    for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  }
  return pts;
}

function lathe(B, profile, kind, colorFn) {
  const rings = profile.map(([r, y]) => ring(kind, r).map(([x, z]) => V(x, y, z)));
  const n = rings[0].length;
  for (let i = 0; i < profile.length - 1; i++) {
    const dr = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1];
    const A = rings[i], Bn = rings[i + 1];
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      const mx = (A[k].x + A[k1].x + Bn[k].x + Bn[k1].x) / 4, mz = (A[k].z + A[k1].z + Bn[k].z + Bn[k1].z) / 4;
      const len = Math.hypot(mx, mz) || 1;
      const out = V(mx / len * dy, -dr, mz / len * dy);
      const c = colorFn(i, k);
      B.tri(c, A[k], A[k1], Bn[k1], out);
      B.tri(c, A[k], Bn[k1], Bn[k], out);
    }
  }
}

function tube(B, c, rings, capStart, capEnd, skip = null) {
  const cen = rings.map((R) => R.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(1 / R.length));
  const n = rings[0].length;
  for (let i = 0; i < rings.length - 1; i++) {
    const ref = cen[i].clone().add(cen[i + 1]).multiplyScalar(0.5);
    const A = rings[i], Bn = rings[i + 1];
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      if (!(skip && skip(A[k], A[k1], Bn[k1]))) B.triAway(c, A[k], A[k1], Bn[k1], ref);
      if (!(skip && skip(A[k], Bn[k1], Bn[k]))) B.triAway(c, A[k], Bn[k1], Bn[k], ref);
    }
  }
  const cap = (i, j) => {
    const R = rings[i], out = cen[i].clone().sub(cen[j]);
    for (let k = 0; k < n; k++) B.tri(c, cen[i], R[k], R[(k + 1) % n], out);
  };
  if (capStart) cap(0, 1);
  if (capEnd) cap(rings.length - 1, rings.length - 2);
}

function resolve(args = {}) {
  const P = {};
  for (const k in params) P[k] = params[k].default;
  const cw = presets[args.colorway] ? args.colorway : P.colorway;
  P.colorway = cw;
  Object.assign(P, presets[cw]);
  for (const k in args) {
    if (args[k] === undefined || k === 'colorway') continue;

    if (params[k] && params[k].type === 'color' && args[k] === params[k].default && presets[cw][k] !== undefined) continue;
    P[k] = args[k];
  }
  P.snow = Math.min(1, Math.max(0, +P.snow));
  P.turns = Math.min(3, Math.max(1, +P.turns));
  P.height = Math.min(4.2, Math.max(3.0, +P.height));
  return P;
}

function createAsset(args = {}) {
  const P = resolve(args);
  const IRON = P.iron, FIR = P.garland, RED = P.ribbon, SNOW = P.snowColor;
  const PANE = P.lit ? P.lamp : GLASS_OFF;

  const hasSnow = P.snow > 0;
  const f = Math.min(1, P.snow / 0.15);
  const s = Math.max(0, (P.snow - 0.15) / 0.85);
  const thin = P.snow < 0.15;

  const sprof = (buried, at) => {
    if (!thin) return at(s);
    const o = at(0);
    return buried.map(([r, y], i) => [r + (o[i][0] - r) * f, y + (o[i][1] - y) * f]);
  };
  const B = new Builder();

  const g = new THREE.Group();
  g.name = 'garland-lamp-post';

  const yL = P.height - 1.0;
  const shaftY0 = 0.90, shaftY1 = yL - 0.14;
  const shaftR0 = 0.09, shaftR1 = 0.075;
  const shaftR = (y) => shaftR0 + (shaftR1 - shaftR0) * Math.min(1, Math.max(0, (y - shaftY0) / (shaftY1 - shaftY0)));
  const iron = () => IRON;

  lathe(B, thin ? [[0, 0], [0.24, 0], [0.24, 0.13], [0.205, 0.18], [0.13, 0.18]]
    : [[0, 0], [0.24, 0], [0.24, 0.13], [0.205, 0.18]], 'oct', iron);

  if (hasSnow) {
    lathe(B, sprof([[0.200, 0.172], [0.204, 0.1775], [0.13, 0.1775]], (d) => {
      const t = 0.008 + 0.05 * d;
      return [[0.200, 0.172], [0.214 + 0.022 * d, 0.18 + 0.7 * t], [0.13, 0.186 + t]];
    }), 'oct', () => SNOW);
  }

  lathe(B, [[0.175, 0.17], [0.15, 0.76]], 'flute', iron);

  lathe(B, [
    [0, 0.75], [0.18, 0.75], [0.18, 0.84], [0.09, shaftY0],
    [shaftR1, shaftY1], [0.11, yL - 0.10], [0.16, yL + 0.01],
  ], 'oct', iron);

  lathe(B, [[0, yL], [0.25, yL], [0.25, yL + 0.045], [0.20, yL + 0.05]], 'csq', iron);

  {
    const p = 0.05, d = 0.025;
    const lvl = (h, y) => {
      const pts = [];
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2;
        const n = [Math.cos(a), Math.sin(a)], t = [-Math.sin(a), Math.cos(a)];
        const P2 = (u, v) => V(n[0] * u + t[0] * v, y, n[1] * u + t[1] * v);
        pts.push(P2(h - d, -(h - p)), P2(h - d, h - p), P2(h, h - p), P2(h - p, h));
      }
      return pts;
    };
    const A = lvl(0.215, yL + 0.035), Bn = lvl(0.31, yL + 0.53);
    const dr = 0.095, dy = 0.495;
    for (let k = 0; k < 16; k++) {
      const k1 = (k + 1) % 16;
      const mx = (A[k].x + A[k1].x + Bn[k].x + Bn[k1].x) / 4, mz = (A[k].z + A[k1].z + Bn[k].z + Bn[k1].z) / 4;
      const len = Math.hypot(mx, mz);

      let out = V(mx / len * dy, -dr, mz / len * dy);
      const seg = k % 4;
      if (seg === 1 || seg === 3) {
        const e = new THREE.Vector3().subVectors(A[k1], A[k]);
        const up = new THREE.Vector3().subVectors(Bn[k], A[k]);
        const nn = e.clone().cross(up);

        const face = Math.floor(k / 4) + (seg === 3 ? 1 : 0);
        const a = face * Math.PI / 2;
        const paneC = V(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2);
        const wallC = V(mx, 0, mz);
        out = paneC.sub(wallC); out.y = 0;
        if (nn.dot(out) < 0) nn.negate();
        out = nn;
      }
      const c = seg === 0 ? PANE : IRON;
      B.tri(c, A[k], A[k1], Bn[k1], out);
      B.tri(c, A[k], Bn[k1], Bn[k], out);
    }
  }

  lathe(B, [
    [0.28, yL + 0.515], [0.34, yL + 0.515], [0.34, yL + 0.565], [0.40, yL + 0.605],
    [0.40, yL + 0.635], [0.06, yL + 0.874],
    ...(thin ? [[0, yL + 0.88]] : []),
  ], 'csq', iron);

  lathe(B, [[0, yL + 0.86], [0.068, yL + 0.915], [0.068, yL + 0.95], [0, yL + 1.0]], 'hex', iron);

  if (hasSnow) {
    const roofY = (h) => yL + 0.635 + (0.40 - h) / 0.32 * 0.225;

    lathe(B, sprof([[0.392, yL + 0.618], [0.398, yL + 0.630], [0.33, roofY(0.33) - 0.006]], (d) => {
      const t = 0.015 + 0.07 * d, rimIn = 0.33 - 0.035 * d;
      return [[0.392, yL + 0.618], [0.416 + 0.016 * d, yL + 0.635 + t * 0.7], [rimIn, roofY(rimIn) - 0.006]];
    }), 'csq', () => SNOW);

    lathe(B, sprof([[0.18, roofY(0.18) - 0.012], [0.20, roofY(0.20) - 0.004], [0.10, roofY(0.10) - 0.004], [0, yL + 0.87]], (d) => {
      const t = 0.015 + 0.07 * d, capOut = 0.20 + 0.10 * d;
      return [
        [capOut - 0.02, roofY(capOut - 0.02) - 0.012], [capOut, roofY(capOut) + 0.6 * t],
        [0.10, roofY(0.10) + t], [0, yL + 0.87 + t],
      ];
    }), 'csq', () => SNOW);

    lathe(B, sprof([[0.05, yL + 0.958], [0.064, yL + 0.950], [0, yL + 0.995]], (d) => {
      const tf = 0.01 + 0.03 * d;
      return [[0.05, yL + 0.958], [0.073 + 0.006 * d, yL + 0.97], [0, yL + 1.0 + tf]];
    }), 'hex', () => SNOW);
  }

  {
    const rnd = prng(7);
    const rg = 0.097, sides = 6;
    const turns = P.turns;
    const nseg = Math.max(6, Math.round(turns * 7));
    const yTop = yL - 0.29, yBot = shaftY0 + 0.1;
    const thTop = 0;
    const dTh = turns * Math.PI * 2;
    const frames = [];
    for (let i = 0; i <= nseg; i++) {
      const u = i / nseg;
      const th = thTop - (1 - u) * dTh;
      const y = yBot + u * (yTop - yBot);
      const R = shaftR(y) * Math.cos(Math.PI / 8) + rg * 0.45;
      const rad = V(Math.cos(th), 0, Math.sin(th));
      const C = V(rad.x * R, y, rad.z * R);
      const U = V((yTop - yBot) * Math.sin(th), R * dTh, -(yTop - yBot) * Math.cos(th)).normalize();
      const end = i === 0 || i === nseg;
      const ringPts = [];
      const off = (i % 2) * 0.5;
      for (let k = 0; k < sides; k++) {
        const ph = (k + off + (end ? 0 : (rnd() - 0.5) * 0.4)) / sides * Math.PI * 2 + 0.3;

        const rr = rg * (end ? 0.55 : (i % 2 ? 1.1 : 0.84) * (0.88 + rnd() * 0.24));
        ringPts.push(C.clone().addScaledVector(rad, Math.cos(ph) * rr).addScaledVector(U, Math.sin(ph) * rr));
      }
      frames.push({ C, rad, U, ring: ringPts, u });
    }

    const inShaft = (p) => {
      const ap = shaftR(p.y) * Math.cos(Math.PI / 8) - 0.002;
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (p.x * Math.cos(a) + p.z * Math.sin(a) > ap) return false; }
      return true;
    };
    tube(B, FIR, frames.map((f) => f.ring), true, true, (a, b, c) => inShaft(a) && inShaft(b) && inShaft(c));

    const tBase = 0.014 + 0.05 * s;
    const angs = [12, 60, 120, 168].map((a) => a * Math.PI / 180);
    const thr = 0.5 - 0.75 * s;
    const lying = frames.map((fr, i) => hasSnow && i > 0 && i < nseg && 0.5 + 0.5 * Math.sin(i * 1.25 + 0.4) > thr);
    const grow = (r) => rg * 0.5 + (r - rg * 0.5) * f;
    const strips = frames.map((fr, i) => angs.map((a, j) => {
      const near = lying[i - 1] || lying[i + 1];
      const top = lying[i] ? grow(rg * 1.08 + tBase) : (near && i > 0 && i < nseg ? grow(rg * 0.8) : rg * 0.5);
      const rr = (j === 0 || j === 3) ? rg * 0.5 : top;
      return fr.C.clone().addScaledVector(fr.rad, Math.cos(a) * rr).addScaledVector(fr.U, Math.sin(a) * rr);
    }));
    for (let i = 0; hasSnow && i < nseg; i++) {
      if (!lying[i] && !lying[i + 1]) continue;
      const ref = frames[i].C.clone().add(frames[i + 1].C).multiplyScalar(0.5);
      const A = strips[i], Bn = strips[i + 1];
      for (let j = 0; j < 3; j++) {
        B.triAway(SNOW, A[j], A[j + 1], Bn[j + 1], ref);
        B.triAway(SNOW, A[j], Bn[j + 1], Bn[j], ref);
      }
    }
  }

  const K = V(0, yL - 0.20, 0.10);
  {

    const kr = ring('hex', 0.048);
    const back = kr.map(([x, y]) => V(x, K.y + y, 0.045));
    const front = kr.map(([x, y]) => V(x * 0.9, K.y + y * 0.9, 0.145));
    tube(B, RED, [back, front], false, true);

    const loop = (side) => {
      const X = (v) => v * side;
      const dia = (x, cy, cz, top, frt, bot, bck, dx = [0, 0, 0, 0]) => [
        V(X(x + dx[0]), cy + top, cz), V(X(x + dx[1]), cy, cz + frt),
        V(X(x + dx[2]), cy - bot, cz), V(X(x + dx[3]), cy, cz - bck),
      ];
      const r0 = dia(0.02, K.y, K.z, 0.03, 0.03, 0.03, 0.03);
      const r1 = dia(0.13, K.y + 0.01, K.z, 0.065, 0.05, 0.06, 0.045);
      const r2 = dia(0.27, K.y + 0.035, K.z + 0.005, 0.12, 0.055, 0.11, 0.045, [0, 0.02, -0.012, 0.015]);
      tube(B, RED, [r0, r1, r2], false, true);
    };
    loop(1); loop(-1);
  }

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 });
  g.add(finish(B.geos(), mat, 'lamp-post'));

  const tails = new THREE.Group();
  tails.name = 'bow-tails';
  tails.position.copy(K);
  {
    const T = new Builder();
    const tail = (side) => {
      const X = (v) => v * side;
      const cs = [V(X(0.012), K.y - 0.01, K.z + 0.005), V(X(0.07), K.y - 0.17, K.z + 0.03), V(X(0.135), K.y - 0.34, K.z + 0.018)];
      const ws = [0.055, 0.075, 0.085], th = 0.022;
      const rings = cs.map((c, i) => {
        const a = cs[Math.max(0, i - 1)], b = cs[Math.min(2, i + 1)];
        const dir = new THREE.Vector3().subVectors(b, a).normalize();
        const w = V(-dir.y, dir.x, 0).normalize().multiplyScalar(ws[i] / 2);
        const z = V(0, 0, th / 2);
        return [c.clone().add(w).add(z), c.clone().sub(w).add(z), c.clone().sub(w).sub(z), c.clone().add(w).sub(z)];
      });

      const ref0 = cs[0].clone().add(cs[1]).multiplyScalar(0.5);
      const A = rings[0], Bn = rings[1], E = rings[2];
      for (let k = 0; k < 4; k++) {
        const k1 = (k + 1) % 4;
        T.triAway(RED, A[k], A[k1], Bn[k1], ref0);
        T.triAway(RED, A[k], Bn[k1], Bn[k], ref0);
      }

      const dir = new THREE.Vector3().subVectors(cs[1], cs[2]).normalize();
      const nF = cs[2].clone().addScaledVector(dir, 0.04).add(V(0, 0, th / 2));
      const nB = cs[2].clone().addScaledVector(dir, 0.04).sub(V(0, 0, th / 2));
      const ref1 = cs[1].clone().add(cs[2]).multiplyScalar(0.5);
      const fz = V(0, 0, 1), bz = V(0, 0, -1);

      T.tri(RED, Bn[0], Bn[1], E[1], fz); T.tri(RED, Bn[0], E[1], nF, fz); T.tri(RED, Bn[0], nF, E[0], fz);
      T.tri(RED, Bn[3], Bn[2], E[2], bz); T.tri(RED, Bn[3], E[2], nB, bz); T.tri(RED, Bn[3], nB, E[3], bz);

      T.triAway(RED, Bn[0], E[0], E[3], ref1); T.triAway(RED, Bn[0], E[3], Bn[3], ref1);
      T.triAway(RED, Bn[1], E[1], E[2], ref1); T.triAway(RED, Bn[1], E[2], Bn[2], ref1);

      const down = dir.clone().negate();
      T.tri(RED, E[0], nF, nB, down); T.tri(RED, E[0], nB, E[3], down);
      T.tri(RED, E[1], nB, nF, down); T.tri(RED, E[1], E[2], nB, down);
    };
    tail(1); tail(-1);
    const list = T.geos();
    for (const p of list) p.g.translate(-K.x, -K.y, -K.z);
    tails.add(finish(list, mat, 'bow-tails-mesh'));
  }
  g.add(tails);

  const wp = new THREE.Vector3();
  g.userData.tickLoop = 4.5;
  g.userData.tick = (sec) => {
    tails.getWorldPosition(wp);
    const ph = wp.x * 0.83 + wp.z * 1.37;
    const w = (Math.PI * 2) / 4.5;
    tails.rotation.z = THREE.MathUtils.degToRad(5) * 0.5 * (Math.sin(w * sec + ph) - Math.sin(ph));
  };

  return g;
}

function finish(list, mat, name) {
  const geos = list.map(({ g, c }) => {
    const geo = g.index ? g.toNonIndexed() : g;
    const col = new THREE.Color(c);
    const n = geo.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return geo;
  });
  const merged = mergeGeometries(geos);
  merged.computeVertexNormals();
  const m = new THREE.Mesh(merged, mat);
  m.name = name;
  return m;
}



return createAsset;
})();

const pf_snowman = (() => {

const params = {
  colorway: {
    type: 'choice', default: 'classic-red', label: 'Colorway',
    options: ['classic-red', 'fir-green', 'slate-blue', 'cranberry'],
    describe: 'Curated scarf/stick colour sets. classic-red is the Christmas-red scarf; fir-green a deep ' +
      'fir scarf; slate-blue a cool slate scarf with lighter sticks; cranberry a dark berry-red scarf.',
  },
  build: {
    type: 'choice', default: 'three', label: 'Build', affects: 'geometry',
    options: ['one', 'two', 'three'],
    describe: 'How many snowballs are stacked. three: base, body and head, 1.45 m, shoulder height of an ' +
      'adult. two: a base and a head, about 1.0 m. one: a single ball about 0.6 m with the face on it. ' +
      'Face, scarf, buttons and arms re-seat on the balls that exist.',
  },
  arms: {
    type: 'choice', default: 'raised', label: 'Arms', affects: 'geometry',
    options: ['raised', 'level', 'lowered'],
    describe: 'Pose of the two stick arms. raised: a cheerful V about 38 degrees up. level: straight out ' +
      'sideways. lowered: drooping about 30 degrees down along the body.',
  },
  scarf: {
    type: 'toggle', default: true, label: 'Scarf', affects: 'geometry',
    describe: 'The knitted scarf roll round the neck with its knot and fringed hanging tail. Off leaves a bare neck.',
  },
  snow: {
    type: 'range', default: 0.6, min: 0, max: 1, step: 0.05, label: 'Snow', affects: 'geometry',
    describe: '0 is no snow at all; the packed-snow balls stay but no fresh powder lies on them or on the arms. ' +
      'Kit-wide fresh snow. From 0 to 0.15 a small cap grows out of the crown of the head and the neck crevices ' +
      'and a thin line out of the middle of each arm. At 0.15 it is a light dusting: a thin cap on each ball and a ' +
      'thin line on the arms. 1: deep thick powder caps reaching further down each ball with a fat overhanging lip, ' +
      'and thick ridges on the arms.',
  },
  bodyColor: { type: 'color', default: '#e9edf0', label: 'Packed snow', describe: 'The rolled snowballs.' },
  snowColor: { type: 'color', default: '#f1feff', label: 'Fresh powder', describe: 'Fresh snow caps on the balls and ridges on the arms.' },
  coalColor: { type: 'color', default: '#4b331a', label: 'Coal', describe: 'Coal eyes, smile and buttons.' },
  carrotColor: { type: 'color', default: '#f0a03c', label: 'Carrot', describe: 'The carrot nose.' },
  stickColor: { type: 'color', default: '#644024', label: 'Sticks', describe: 'The two bare stick arms.' },
  scarfColor: { type: 'color', default: '#c2362f', label: 'Scarf', describe: 'The knitted wool scarf, knot, tail and fringe.' },
};

const presets = {
  'classic-red': { scarfColor: '#c2362f', stickColor: '#644024' },
  'fir-green': { scarfColor: '#516833', stickColor: '#644024' },
  'slate-blue': { scarfColor: '#5e6b80', stickColor: '#855a38' },
  'cranberry': { scarfColor: '#8f2e22', stickColor: '#644024' },
};

const rig = { 'scarf-tail': { axis: 'z', range: [0, 5] } };
const detach = [];
const night = {};
const decals = [];
const materials = {
  bodyColor: { kind: 'snow', finish: 'powder' },
  snowColor: { kind: 'snow', finish: 'powder' },
  coalColor: { kind: 'stone', finish: 'rough' },
  carrotColor: { kind: 'skin', finish: 'natural' },
  stickColor: { kind: 'wood', finish: 'raw' },
  scarfColor: { kind: 'fabric', finish: 'knit' },
};

const D = Math.PI / 180;
const N = 10;
const lerp = (a, b, t) => a + (b - a) * t;
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function prng(seed = 1) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

function makeSink() {
  const zones = new Map();
  const sink = { zones, cull: null };
  sink.tri = (zone, a, b, c, ref, dir) => {
    if (sink.cull && sink.cull(a, b, c)) return;
    const n = cross3(sub3(b, a), sub3(c, a));
    const s = dir ? dot3(n, dir) : dot3(n, sub3(mul3(add3(add3(a, b), c), 1 / 3), ref));
    const arr = zones.get(zone) || (zones.set(zone, []), zones.get(zone));
    if (s >= 0) arr.push(...a, ...b, ...c); else arr.push(...a, ...c, ...b);
  };
  return sink;
}

const ellP = (b, th, ph, off = 0) => {
  const s = Math.sin(th);
  return [(b.rx + off) * s * Math.sin(ph), b.cy + (b.ry + off) * Math.cos(th), (b.rx + off) * s * Math.cos(ph)];
};
const ellN = (b, th, ph) => {
  const p = ellP(b, th, ph);
  return norm3([p[0] / (b.rx * b.rx), (p[1] - b.cy) / (b.ry * b.ry), p[2] / (b.rx * b.rx)]);
};
const ellDth = (b, th, ph) => norm3([b.rx * Math.cos(th) * Math.sin(ph), -b.ry * Math.sin(th), b.rx * Math.cos(th) * Math.cos(ph)]);
const ellR = (b, y) => { const u = (y - b.cy) / b.ry; return Math.abs(u) >= 1 ? 0 : b.rx * Math.sqrt(1 - u * u); };
const ellF = (b, p) => (p[0] * p[0] + p[2] * p[2]) / (b.rx * b.rx) + ((p[1] - b.cy) / b.ry) ** 2;

const ringOff = (j) => (j % 2) * Math.PI / N;
const phiK = (k, off) => (2 * Math.PI * k) / N + off;

const symIdx = (k, off) => (off === 0 ? Math.min(k, (N - k) % N) : Math.min(k, N - 1 - k));

function strip(tri, zone, A, oa, B, ob, ref) {
  if (A.length === 1) { for (let k = 0; k < N; k++) tri(zone, A[0], B[k], B[(k + 1) % N], ref); return; }
  if (B.length === 1) { for (let k = 0; k < N; k++) tri(zone, B[0], A[k], A[(k + 1) % N], ref); return; }
  for (let k = 0; k < N; k++) {
    const k1 = (k + 1) % N;
    if (Math.abs(ob - oa) < 1e-9) { tri(zone, A[k], B[k], B[k1], ref); tri(zone, A[k], B[k1], A[k1], ref); }
    else if (ob > oa) { tri(zone, A[k], B[k], A[k1], ref); tri(zone, A[k1], B[k], B[k1], ref); }
    else { tri(zone, B[k], A[k], B[k1], ref); tri(zone, B[k1], A[k], A[k1], ref); }
  }
}

function ballThetas(th0, th1) {
  const n = Math.max(2, Math.round((th1 - th0) / (30 * D)));
  return Array.from({ length: n + 1 }, (_, i) => lerp(th0, th1, i / n));
}

function ballMesh(tri, zone, b, thetas, base, skip = 0) {
  const ref = [0, b.cy, 0];
  const rings = thetas.map((th, j) => (th < 1e-6 ? [ellP(b, 0, 0)] : Array.from({ length: N }, (_, k) => ellP(b, th, phiK(k, ringOff(j))))));
  for (let j = skip; j < rings.length - 1; j++) strip(tri, zone, rings[j], ringOff(j), rings[j + 1], ringOff(j + 1), ref);
  if (base) { const R = rings[rings.length - 1]; for (let k = 0; k < N; k++) tri(zone, [0, 0, 0], R[k], R[(k + 1) % N], null, [0, -1, 0]); }
}

function capMesh(tri, zone, b, thetas, edgeBase, tTop, tEdge, rand, grow = 1) {
  const jit = Array.from({ length: N }, () => rand() * 2 - 1);
  const jitT = Array.from({ length: N }, () => 0.75 + rand() * 0.6);
  const mt = (th) => thetas[0] + grow * (th - thetas[0]);
  tTop *= grow; tEdge *= grow;

  const drip = (s) => (s % 2 === 0 ? 0.15 : -0.08) + jit[s] * 0.04;
  let m = 0;
  while (m + 2 < thetas.length && thetas[m + 1] < edgeBase - 0.09) m++;
  const lo = thetas[m] + 0.05, hi = thetas[m + 1] - 0.02;
  const offE = ringOff(m + 1);
  const edgeTh = Array.from({ length: N }, (_, k) => Math.min(hi, Math.max(lo, edgeBase + drip(symIdx(k, offE)))));
  const th0 = thetas[0], span = Math.max(1e-3, edgeBase - th0);
  const ref = [0, b.cy, 0];
  const rings = [];
  for (let j = 0; j <= m; j++) {
    const th = thetas[j], t = lerp(tTop, tEdge, Math.min(1, (th - th0) / span));
    rings.push(th < 1e-6 ? [ellP(b, 0, 0, t)] : Array.from({ length: N }, (_, k) => ellP(b, mt(th), phiK(k, ringOff(j)), t)));
  }
  const E = edgeTh.map((th, k) => ellP(b, mt(th), phiK(k, offE), tEdge * jitT[symIdx(k, offE)]));
  const I = edgeTh.map((th, k) => ellP(b, mt(th + 0.035), phiK(k, offE), -0.12 * b.rx * grow));
  for (let j = 0; j < m; j++) strip(tri, zone, rings[j], ringOff(j), rings[j + 1], ringOff(j + 1), ref);
  strip(tri, zone, rings[m], ringOff(m), E, offE, ref);
  for (let k = 0; k < N; k++) {
    const k1 = (k + 1) % N;
    const dir = ellDth(b, mt(edgeTh[k]), phiK(k + 0.5, offE));
    tri(zone, E[k], I[k], I[k1], null, dir);
    tri(zone, E[k], I[k1], E[k1], null, dir);
  }

  let skip = 0;
  while (skip < m && thetas[skip + 1] <= mt(thetas[m]) + 1e-9) skip++;
  return { edgeTh, m, skip, edge: mt(edgeBase) };
}

function tubeMesh(tri, zone, pts, radii, sides, phase) {
  const frames = pts.map((p, i) => {
    const t = norm3(i === 0 ? sub3(pts[1], pts[0]) : i === pts.length - 1 ? sub3(pts[i], pts[i - 1])
      : add3(norm3(sub3(pts[i], pts[i - 1])), norm3(sub3(pts[i + 1], pts[i]))));
    let u = cross3(t, [0, 1, 0]);
    if (Math.hypot(...u) < 1e-4) u = [0, 0, 1];
    u = norm3(u);
    const v = norm3(cross3(u, t));
    return { t, u, v };
  });
  const ring = (i) => {
    if (radii[i] <= 0) return [pts[i]];
    const { u, v } = frames[i];
    return Array.from({ length: sides }, (_, k) => {
      const a = (2 * Math.PI * k) / sides + phase;
      return add3(pts[i], add3(mul3(v, Math.cos(a) * radii[i]), mul3(u, Math.sin(a) * radii[i])));
    });
  };
  const R = pts.map((_, i) => ring(i));
  for (let i = 0; i < pts.length - 1; i++) {
    const A = R[i], B = R[i + 1], ref = mul3(add3(pts[i], pts[i + 1]), 0.5);
    if (B.length === 1) { for (let k = 0; k < sides; k++) tri(zone, A[k], A[(k + 1) % sides], B[0], ref); continue; }
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides;
      tri(zone, A[k], B[k], B[k1], ref); tri(zone, A[k], B[k1], A[k1], ref);
    }
  }
  return frames;
}

function lump(tri, zone, p, n, r, sides = 5) {
  let u = cross3([0, 1, 0], n);
  u = Math.hypot(...u) < 1e-4 ? [1, 0, 0] : norm3(u);
  const v = cross3(n, u);
  const base = add3(p, mul3(n, -0.024)), top = add3(p, mul3(n, r * 0.62));
  const ring = (c, rr) => Array.from({ length: sides }, (_, k) => {
    const a = (2 * Math.PI * k) / sides;
    return add3(c, add3(mul3(v, Math.cos(a) * rr), mul3(u, Math.sin(a) * rr)));
  });
  const A = ring(base, r), B = ring(top, r * 0.6), ref = add3(p, mul3(n, -0.01));
  for (let k = 0; k < sides; k++) {
    const k1 = (k + 1) % sides;
    tri(zone, A[k], B[k], B[k1], ref); tri(zone, A[k], B[k1], A[k1], ref);
  }
  for (let k = 1; k < sides - 1; k++) tri(zone, B[0], B[k], B[k + 1], null, n);
}

function toGeo(zones, colors) {
  const list = [];
  for (const [zone, arr] of zones) {
    if (!arr.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    const c = new THREE.Color(colors[zone]);
    const col = new Float32Array(arr.length);
    for (let i = 0; i < arr.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    list.push(g);
  }
  const merged = mergeGeometries(list);
  merged.computeVertexNormals();
  return merged;
}

const BUILDS = {
  three: {
    balls: [{ rx: 0.35, ry: 0.30 }, { rx: 0.28, ry: 0.25 }, { rx: 0.21, ry: 0.22 }],
    sink: [0.06, 0.05],
    face: { eye: 68, nose: 86, mouth: [101, 108, 111], eyePh: 22, mouthPh: 14, eyeR: 0.031, mouthR: 0.018, noseLen: 0.15 },
    buttons: [[1, 82], [1, 114], [0, 80]],
    arm: { ball: 1, th: 58, len: 1 },
    tail: 0.34,
  },
  two: {
    balls: [{ rx: 0.34, ry: 0.29 }, { rx: 0.23, ry: 0.235 }],
    sink: [0.055],
    face: { eye: 68, nose: 86, mouth: [101, 108, 111], eyePh: 21, mouthPh: 14, eyeR: 0.033, mouthR: 0.019, noseLen: 0.16 },
    buttons: [[0, 74], [0, 103]],
    arm: { ball: 0, th: 60, len: 1 },
    tail: 0.3,
  },
  one: {
    balls: [{ rx: 0.32, ry: 0.30 }],
    sink: [],
    face: { eye: 56, nose: 70, mouth: [83, 89, 91], eyePh: 18, mouthPh: 12, eyeR: 0.034, mouthR: 0.02, noseLen: 0.16 },
    buttons: [],
    arm: { ball: 0, th: 84, len: 0.85 },
    tail: 0.12,
  },
};

function resolve(p) {
  const P = {};
  for (const [k, d] of Object.entries(params)) P[k] = d.default;
  const cw = p.colorway ?? P.colorway;
  Object.assign(P, presets[cw] || {});
  for (const [k, v] of Object.entries(p)) if (v !== undefined) P[k] = v;
  P.colorway = cw;
  return P;
}

function createAsset(input = {}) {
  const P = resolve(input);
  const B = BUILDS[P.build] || BUILDS.three;

  const S_DUST = 0.15;
  const knob = Math.min(1, Math.max(0, Number(P.snow) || 0));
  const hasSnow = knob > 1e-6;
  const grow = Math.min(1, knob / S_DUST);
  const snow = Math.max(0, (knob - S_DUST) / (1 - S_DUST));
  const rand = prng(1847);
  const sink = makeSink();
  const { zones, tri } = sink;
  const colors = { body: P.bodyColor, snow: P.snowColor, coal: P.coalColor, carrot: P.carrotColor, stick: P.stickColor, scarf: P.scarfColor };

  const balls = B.balls.map((b) => ({ ...b }));
  balls[0].cy = balls[0].ry * 0.9;
  for (let i = 1; i < balls.length; i++) balls[i].cy = balls[i - 1].cy + balls[i - 1].ry + balls[i].ry - B.sink[i - 1];
  const nb = balls.length, head = balls[nb - 1];

  const T_LOW_MAX = 0.07;
  const tLowTop = lerp(0.022, T_LOW_MAX, snow);
  const tEdge = lerp(0.014, 0.026, snow);
  const tHeadTop = lerp(0.012, 0.042, snow);

  let SC = null;
  if (P.scarf) {
    const kH = head.ry / 0.22;
    let yj, RL, RH;
    if (nb >= 2) {
      const L = balls[nb - 2];
      let lo = head.cy - head.ry, hi = L.cy + L.ry;
      for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (ellR(L, m) > ellR(head, m)) lo = m; else hi = m; }
      yj = (lo + hi) / 2;
      RL = (y) => ellR(L, y); RH = (y) => ellR(head, y);
    } else {
      yj = head.cy + head.ry * Math.cos(106 * D);
      RL = RH = (y) => ellR(head, y);
    }
    const y0 = yj - 0.058 * kH, y1 = yj + 0.072 * kH, ym = (y0 + y1) / 2;
    const Ro = Math.max(RL(y0), RH(y1)) + 0.036;

    const prof = [[RL(y0) * 0.86, y0 + 0.004], [Ro - 0.04, y0 - 0.004], [Ro - 0.006, lerp(y0, y1, 0.28)],
      [Ro, lerp(y0, y1, 0.62)], [Ro - 0.04, y1], [RH(y1) * 0.86, y1 - 0.004]];
    const outerR = (y) => {
      for (let j = 1; j < 4; j++) {
        const [ra, ya] = prof[j], [rb, yb] = prof[j + 1];
        if (y >= ya && y <= yb) return lerp(ra, rb, (y - ya) / (yb - ya));
      }
      return 0;
    };
    SC = { kH, y0, y1, ym, Ro, prof, outerR };
  }
  const inScarf = (p) => SC && p[1] > SC.y0 + 0.006 && p[1] < SC.y1 - 0.006 && Math.hypot(p[0], p[2]) < SC.outerR(p[1]) - 0.006;
  sink.cull = (a, b, c) => {
    const m = mul3(add3(add3(a, b), c), 1 / 3);
    if (inScarf(a) && inScarf(b) && inScarf(c) && inScarf(m)) return true;
    return balls.some((bl) => ellF(bl, a) < 0.8 && ellF(bl, b) < 0.8 && ellF(bl, c) < 0.8 && ellF(bl, m) < 0.8);
  };

  const cutTop = new Array(nb).fill(0), cutBot = new Array(nb).fill(0);
  cutBot[0] = Math.acos(-balls[0].cy / balls[0].ry);
  for (let i = 1; i < nb; i++) {
    const L = balls[i - 1], U = balls[i];
    let th = 0;
    for (let a = 0; a < Math.PI / 2; a += 0.004) { if (ellF(U, ellP(L, a, 0, T_LOW_MAX)) < 0.8) th = a; else break; }
    cutTop[i - 1] = th;
    let tb = Math.PI;
    for (let a = Math.PI; a > Math.PI / 2; a -= 0.004) { if (ellF(L, ellP(U, a, 0)) < 0.8) tb = a; else break; }
    cutBot[i] = tb;
  }

  const capT = [];
  for (let i = 0; i < nb; i++) {
    const b = balls[i];
    const thetas = ballThetas(cutTop[i], cutBot[i]);
    const isHead = i === nb - 1;
    const edge = isHead ? (nb === 1 ? lerp(30, 40, snow) : lerp(40, 54, snow)) * D : lerp(48, 64, snow) * D;
    const tTop = isHead ? tHeadTop : tLowTop;
    if (!hasSnow) {
      ballMesh(tri, 'body', b, thetas, i === 0, 0);
      capT.push(() => 0);
      continue;
    }
    const cap = capMesh(tri, 'snow', b, thetas, edge, tTop, tEdge, rand, grow);
    ballMesh(tri, 'body', b, thetas, i === 0, cap.skip);
    const e = cap.edge, gT = tTop * grow, gE = tEdge * grow;
    capT.push((th) => (th > e - 0.09 * grow ? 0 : lerp(gT, gE, Math.min(1, (th - thetas[0]) / Math.max(1e-3, e - thetas[0])))));
  }

  const F = B.face;
  for (const s of [1, -1]) {
    const ph = s * F.eyePh * D, th = F.eye * D;
    lump(tri, 'coal', ellP(head, th, ph), ellN(head, th, ph), F.eyeR);
  }
  const mph = [-2, -1, 0, 1, 2], mth = [F.mouth[0], F.mouth[1], F.mouth[2], F.mouth[1], F.mouth[0]];
  mph.forEach((m, i) => {
    const ph = m * F.mouthPh * D, th = mth[i] * D;
    lump(tri, 'coal', ellP(head, th, ph), ellN(head, th, ph), F.mouthR, 4);
  });
  {
    const th = F.nose * D, p = ellP(head, th, 0);
    const dir = norm3(add3(ellN(head, th, 0), [0, -0.13, 0]));
    const r = 0.03;
    tubeMesh(tri, 'carrot', [add3(p, mul3(dir, -0.03)), add3(p, mul3(dir, F.noseLen * 0.42)), add3(p, mul3(dir, F.noseLen))],
      [r, r * 0.62, 0], 6, 0);
  }
  for (const [bi, thd] of B.buttons) {
    const b = balls[bi], th = thd * D;
    lump(tri, 'coal', ellP(b, th, 0), ellN(b, th, 0), 0.036);
  }

  const elev = { raised: 38, level: 6, lowered: -30 }[P.arms] ?? 38;
  const armB = balls[B.arm.ball];
  const sThick = lerp(0.006, 0.026, snow);
  const arm = (side) => {
    const k = B.arm.len;
    const th = B.arm.th * D, ph = side * 90 * D;
    const S = ellP(armB, th, ph);
    const e = elev * D, sw = 8 * D;
    const d = norm3([side * Math.cos(e) * Math.cos(sw), Math.sin(e), Math.cos(e) * Math.sin(sw)]);
    const up = [0, 1, 0];
    const d2 = norm3(add3(d, mul3(up, 0.22)));
    const P0 = add3(S, mul3(d, -0.07));
    const P1 = add3(S, mul3(d, 0.27 * k));
    const P2 = add3(P1, mul3(d2, 0.21 * k));
    const r0 = 0.022, r1 = 0.016;
    const fr = tubeMesh(tri, 'stick', [P0, P1, P2], [r0, r1, 0], 5, 36 * D);

    const tA = norm3(add3(mul3(d, 0.55), [0, 1, 0.12]));
    const A0 = add3(P1, mul3(d, -0.02));
    tubeMesh(tri, 'stick', [A0, add3(A0, mul3(tA, 0.13 * k))], [0.011, 0], 4, 45 * D);
    const F0 = add3(P1, mul3(sub3(P2, P1), 0.55));
    const tB = norm3(add3(d, [0, -0.25, 0.35]));
    tubeMesh(tri, 'stick', [F0, add3(F0, mul3(tB, 0.10 * k))], [0.009, 0], 4, 45 * D);
    if (!hasSnow) return;

    const sm = (0.05 + 0.24 * k) / 2, sh = (0.24 * k - 0.05) / 2 * grow;
    const s0 = sm - sh, s1 = sm + sh;
    const ends = [s0, s1].map((s) => {
      const c = add3(S, mul3(d, s));
      const t = (s + 0.07) / (0.27 * k + 0.07), r = lerp(r0, r1, t);
      const { u, v } = fr[0];
      const lift = r * Math.cos(36 * D) + 0.003;
      const hw = r * Math.sin(36 * D) * grow;
      const L = add3(c, add3(mul3(v, lift), mul3(u, -hw)));
      const R = add3(c, add3(mul3(v, lift), mul3(u, hw)));
      const top = add3(mul3(add3(L, R), 0.5), [0, sThick * grow, 0]);
      return [L, R, top];
    });
    const [a, b] = ends;
    const ref = mul3(add3(add3(a[0], a[1]), add3(add3(a[2], b[0]), add3(b[1], b[2]))), 1 / 6);
    tri('snow', a[0], a[2], b[2], ref); tri('snow', a[0], b[2], b[0], ref);
    tri('snow', a[2], a[1], b[1], ref); tri('snow', a[2], b[1], b[2], ref);
    tri('snow', a[0], b[0], b[1], ref); tri('snow', a[0], b[1], a[1], ref);
    tri('snow', a[0], a[1], a[2], ref); tri('snow', b[0], b[2], b[1], ref);
  };
  arm(1); arm(-1);

  const g = new THREE.Group();
  g.name = 'snowman';
  let tailGroup = null;
  const tailZones = makeSink();
  if (SC) {
    const { kH, ym, Ro, prof } = SC;
    const refR = (prof[0][0] + Ro) * 0.5;
    const offS = Math.PI / N;
    const rings = prof.map(([r, y]) => Array.from({ length: N }, (_, k) => {
      const ph = phiK(k, offS); return [r * Math.sin(ph), y, r * Math.cos(ph)];
    }));

    let j0 = 0;
    if (nb >= 2) {
      const L = balls[nb - 2], [rB, yB] = prof[1];
      const th = Math.acos(Math.max(-1, Math.min(1, (yB - L.cy) / L.ry)));
      const t = capT[nb - 2](th);
      if (t > 0 && rB < ellR({ rx: L.rx + t, ry: L.ry + t, cy: L.cy }, yB) * 0.9) j0 = 1;
    }
    for (let j = j0; j < rings.length - 1; j++) {
      for (let k = 0; k < N; k++) {
        const k1 = (k + 1) % N, ph = phiK(k + 0.5, offS);
        const ref = [refR * Math.sin(ph), ym, refR * Math.cos(ph)];
        tri('scarf', rings[j][k], rings[j + 1][k], rings[j + 1][k1], ref);
        tri('scarf', rings[j][k], rings[j + 1][k1], rings[j][k1], ref);
      }
    }

    const phT = 26 * D;
    const out = [Math.sin(phT), 0, Math.cos(phT)], tan = [Math.cos(phT), 0, -Math.sin(phT)];
    const kc = add3([Ro * out[0], ym, Ro * out[2]], mul3(out, 0.004));
    const kr = 0.05 * kH;
    const kp = [add3(kc, mul3(out, kr * 0.75)), add3(kc, mul3(out, -kr * 0.6)), add3(kc, mul3(tan, kr)),
      add3(kc, mul3(tan, -kr)), add3(kc, [0, kr * 0.8, 0]), add3(kc, [0, -kr * 0.9, 0])];
    for (const [a, b, c] of [[0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2], [1, 4, 2], [1, 3, 4], [1, 5, 3], [1, 2, 5]]) tri('scarf', kp[a], kp[b], kp[c], kc);

    const L = B.tail * kH;

    const surf = (y) => Math.max(...balls.map((b, i) => {
      const th = Math.acos(Math.max(-1, Math.min(1, (y - b.cy) / b.ry)));
      const t = th < (i === nb - 1 ? 66 : 76) * D ? T_LOW_MAX + 0.012 : 0;
      return ellR({ rx: b.rx + t, ry: b.ry + t, cy: b.cy }, y);
    }));
    const ys = [ym - 0.01, ym - 0.07 * kH, ym - L * 0.45, ym - L * 0.75, ym - L];
    const rad = [];
    ys.forEach((y, i) => { rad.push(i === 0 ? Ro - 0.004 : Math.max(rad[i - 1], surf(y) + 0.03)); });
    const th = 0.022;
    const sec = ys.map((y, i) => {
      const w = lerp(0.075, 0.092, i / (ys.length - 1)) * kH * 0.5;
      const c = [rad[i] * out[0], y, rad[i] * out[2]];
      return { c, pts: [add3(add3(c, mul3(tan, -w)), mul3(out, th / 2)), add3(add3(c, mul3(tan, w)), mul3(out, th / 2)),
        add3(add3(c, mul3(tan, w)), mul3(out, -th / 2)), add3(add3(c, mul3(tan, -w)), mul3(out, -th / 2))] };
    });
    const tt = tailZones.tri;
    for (let i = 0; i < sec.length - 1; i++) {
      const A = sec[i].pts, Bq = sec[i + 1].pts, ref = mul3(add3(sec[i].c, sec[i + 1].c), 0.5);
      for (let q = 0; q < 4; q++) {
        const q1 = (q + 1) % 4; tt('scarf', A[q], Bq[q], Bq[q1], ref); tt('scarf', A[q], Bq[q1], A[q1], ref);
      }
    }
    const last = sec[sec.length - 1];
    tt('scarf', last.pts[0], last.pts[1], last.pts[2], null, [0, -1, 0]);
    tt('scarf', last.pts[0], last.pts[2], last.pts[3], null, [0, -1, 0]);

    const wEnd = 0.092 * kH * 0.5, yE = ys[ys.length - 1];
    for (const f of [-0.62, 0, 0.62]) {
      const c = add3(last.c, mul3(tan, f * wEnd));
      const hw = wEnd * 0.2, hd = th * 0.38, len = 0.05 * kH;
      const top = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => add3(add3(add3(c, mul3(tan, a * hw)), mul3(out, b * hd)), [0, 0.006, 0]));
      const bot = top.map((p) => [p[0], yE - len, p[2]]);
      const ref = add3(c, [0, -len / 2, 0]);
      for (let q = 0; q < 4; q++) { const q1 = (q + 1) % 4; tt('scarf', top[q], bot[q], bot[q1], ref); tt('scarf', top[q], bot[q1], top[q1], ref); }
      tt('scarf', bot[0], bot[1], bot[2], null, [0, -1, 0]); tt('scarf', bot[0], bot[2], bot[3], null, [0, -1, 0]);
    }

    tailGroup = new THREE.Group();
    tailGroup.name = 'scarf-tail';
    tailGroup.position.set(sec[0].c[0], ym - 0.01, sec[0].c[2]);
    tailGroup.rotation.y = phT;
  }

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 });
  const body = new THREE.Mesh(toGeo(zones, colors), mat);
  body.name = 'snowman-body';
  g.add(body);

  if (tailGroup) {
    const geo = toGeo(tailZones.zones, colors);
    tailGroup.updateMatrix();
    geo.applyMatrix4(tailGroup.matrix.clone().invert());
    const tail = new THREE.Mesh(geo, mat);
    tail.name = 'scarf-tail-mesh';
    tailGroup.add(tail);
    g.add(tailGroup);

    const AMP = 5 * D, W = (2 * Math.PI) / 4.5, wp = new THREE.Vector3();
    g.userData.tick = (t) => {
      tailGroup.getWorldPosition(wp);
      const ph = wp.x * 1.7 + wp.z * 2.3;
      tailGroup.rotation.z = AMP * 0.5 * (Math.sin(W * t + ph) - Math.sin(ph));
    };
    g.userData.tickLoop = 4.5;
  }
  return g;
}



return createAsset;
})();

const pf_fountain = (() => {

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const COS8 = Math.cos(Math.PI / 8);

const PH_F = -Math.PI / 8;
const PH_V = 0;

const FIXED = {
  glass: '#f8f5ed', wax: '#f7e7c3', wick: '#2a2a30', flame: '#ffc23d',
  petal: '#e3760f', petalDry: '#8c4529', leaf: '#6f9a52',
};
const COLORWAYS = {
  'cantera-rosa':   { stone: '#eee9e0', stain: '#b5613c', water: '#2f5fa8', ...FIXED },
  'cantera-dorada': { stone: '#cf9f6a', stain: '#7a5335', water: '#2f5fa8', ...FIXED },
  'recinto':        { stone: '#9b9383', stain: '#56504a', water: '#1f3f74', ...FIXED },
  'tezontle':       { stone: '#b5613c', stain: '#8f2233', water: '#2f5fa8', ...FIXED },
};
const ZONES = Object.keys(COLORWAYS['cantera-rosa']);
for (const [name, cw] of Object.entries(COLORWAYS)) {
  const seen = new Map();
  for (const k of ZONES) {
    const hex = cw[k].toLowerCase();
    if (seen.has(hex)) throw new Error(`colorway ${name}: ${seen.get(hex)} and ${k} share ${hex}`);
    seen.set(hex, k);
  }
}
const DEF = COLORWAYS['cantera-rosa'];

const params = {
  colorway: {
    type: 'choice', default: 'cantera-rosa', label: 'Colorway',
    options: Object.keys(COLORWAYS),
    describe: 'Curated stone for the whole fountain, from the kit palette; the water tint ' +
      'follows the stone and the vigil dressing (glass, wax, flame, petals, leaves) never ' +
      'changes. cantera-rosa (default): pale weathered pink-grey cantera with rose-brown ' +
      'joints and water stains. cantera-dorada: the warm tan cantera of the church portal ' +
      'with dark brown stains. recinto: grey basalt with charcoal stains over deep blue ' +
      'water, the coolest scheme. tezontle: the red volcanic stone of colonial Mexico with ' +
      'deep red stains, the strongest value step against the white veladoras.',
  },
  vigil: {
    type: 'choice', default: 'ofrenda', affects: 'geometry',
    options: ['before', 'ofrenda', 'dawn'], label: 'Vigil',
    describe: 'The kit-wide stage knob; the stone never moves, the dressing is rebuilt. ' +
      'before: any other day — clear water in all three bowls with three fallen leaves ' +
      'floating on the basin, no petals (zero petal triangles), no candles. ofrenda ' +
      '(default): the night itself — a heaped crescent raft of cempasúchil petals and two ' +
      'floating heads against the right-hand wall, loose petals on the water and the kerb, ' +
      'a ring of petals round the post in the upper bowl, and a glass veladora on each of ' +
      'the eight corners of the coping, burning while `lit` is on. dawn: the morning after ' +
      '— the raft browned and sunk into a drift on the basin floor (seen through the water) ' +
      'with a few petals still floating, browned petals (one in three still orange) on the ' +
      'water, kerb, coping and upper bowl, ' +
      'every veladora burned down inside its glass (the glass open and sooted black inside, ' +
      'a low wax level and a charred wick), and wax pooled on the stone round each one.',
  },
  lit: {
    type: 'toggle', default: true, affects: 'geometry', label: 'Lit',
    describe: 'Whether the eight veladoras are burning at the ofrenda stage. On (default), ' +
      'each carries a modelled flame on its wax that leans in the night breeze; off, the ' +
      'flames are gone and a cold black wick stands in each glass. Only ofrenda burns: ' +
      'before has no candles and dawn has burned-out stubs, whatever this is set to.',
  },
  tiers: {
    type: 'range', default: 2, min: 1, max: 2, step: 1, affects: 'geometry', label: 'Tiers',
    describe: 'How many bowls the pillar carries. 2 (default): the wide scalloped bowl, then ' +
      'a short post to a small octagonal top bowl with water in it and a tapered spout ' +
      'crowning it, a stepped three-level wedding-cake profile about 1.57 m tall. 1: the ' +
      'scalloped bowl alone, crowned by a taller tapering spout rising straight out of its ' +
      'water, a lower and simpler profile about 1.35 m tall. The basin, pillar and scalloped ' +
      'bowl are identical at both values.',
  },
  rimHeight: {
    type: 'range', default: 0.6, min: 0.5, max: 0.75, step: 0.05, affects: 'geometry',
    label: 'Basin height',
    describe: 'Height of the coping top above the ground, in metres. Only the plain basin wall ' +
      'between the base course and the coping is rebuilt: the kerb, the base course, the ' +
      'moulded coping, the floor, the veladoras and every stone section keep their size, the ' +
      'water stays 80 mm under the coping and the whole pillar-and-bowls stack rides up or ' +
      'down with the water line. 0.5 is a low reflecting-pool basin with a squat wall band; ' +
      '0.6 the default sitting-height basin; 0.75 a deep, tall-walled basin that lifts the ' +
      'bowls well above the plaza.',
  },
  tone: {
    type: 'range', default: 0.45, min: 0, max: 1, step: 0.05, label: 'Tone variation',
    describe: 'How far each petal, marigold head and leaf drifts from its base colour, as a ' +
      'hundred picked flowers never match (kit contract, tone on marigold heads). 0 paints ' +
      'every petal one flat orange; 0.45 (default) a natural spread of lighter and darker ' +
      'oranges through the raft; 1 a deliberately mixed heap. Touches the petal, browned ' +
      'petal and leaf zones only; the carved stone, glass, wax and water never vary. ' +
      'Changes no geometry at any value.',
  },
  stone: {
    type: 'color', default: DEF.stone, label: 'Cantera',
    describe: 'Albedo of all the carved stone: kerb, base course, basin wall, coping, the ' +
      'basin floor, the pillar, both bowls, the posts and the spout. The colour the ' +
      'fountain is read by.',
  },
  stain: {
    type: 'color', default: DEF.stain, label: 'Rose joints & stains',
    describe: 'Albedo of the rose weathering: the two faces of every notched joint between ' +
      'the upper bowl\'s eight lobes, and the six tapering streaks running down the basin ' +
      'wall from under the coping. A clear step darker than the cantera.',
  },
  water: {
    type: 'color', default: DEF.water, label: 'Water',
    describe: 'Tint of the water in the basin and both bowls, and its own translucent ' +
      'material: the floor, the pillar\'s foot and the sunk dawn petals show through it.',
  },
  glass: {
    type: 'color', default: DEF.glass, label: 'Veladora glass',
    describe: 'Albedo of the eight votive glasses on the coping corners. Also a night zone: ' +
      'after dark it holds candle amber and reads as glass lit from inside.',
  },
  wax: {
    type: 'color', default: DEF.wax, label: 'Wax',
    describe: 'Albedo of the wax filling each veladora, and of the wax pooled on the coping ' +
      'round each glass at dawn.',
  },
  wick: {
    type: 'color', default: DEF.wick, label: 'Wick & soot',
    describe: 'Albedo of the charred carbon: the cold wicks, seen when the veladoras are not ' +
      'burning (ofrenda with Lit off, or dawn), and the soot blackening the inside of each ' +
      'burned-down glass at dawn.',
  },
  flame: {
    type: 'color', default: DEF.flame, label: 'Flame',
    describe: 'Daytime albedo of the modelled candle flames on the veladoras; the `night` ' +
      'block lights this zone with the kit\'s one candle amber.',
  },
  petal: {
    type: 'color', default: DEF.petal, label: 'Cempasúchil petal',
    describe: 'Albedo of the fresh marigold dressing: the floating raft, the two heads, the ' +
      'loose petals on the water and the kerb and the ring in the upper bowl, and at dawn the ' +
      'few strays not yet browned. The kit-wide `petal` zone; no triangles at all when Vigil ' +
      'is `before`.',
  },
  petalDry: {
    type: 'color', default: DEF.petalDry, label: 'Browned petal',
    describe: 'Albedo of the petals that browned overnight, at the dawn stage only: sunk on ' +
      'the basin floor, floating, and lying on the kerb and coping. A dead warm brown a clear ' +
      'step darker than Cempasúchil petal.',
  },
  leaf: {
    type: 'color', default: DEF.leaf, label: 'Fallen leaf',
    describe: 'Albedo of the three plaza-tree leaves floating on the basin on an ordinary ' +
      'day, at the before stage only.',
  },
};

params.scale = { type: 'range', default: 1, min: 1, max: 3.55, step: 0.05, label: 'Scale', affects: 'geometry',
  describe: "Scales the whole model; 1 is as built. Real-world size is in this range (real length is 3-8 m, as built 2.5 m)." };

const presets = COLORWAYS;

const rig = {};
const detach = [];

const night = {
  flame: {
    color: '#ffc23d', intensity: 1,
    describe: 'the flame volumes on the eight veladoras, the only emitters on the part',
  },
  glass: {
    color: '#f59a1e', intensity: 0.6,
    describe: 'the votive glasses on the coping corners, each lit from inside by its flame',
  },
};

const decals = [
  {
    name: 'inscription', size: [0.50, 0.10], at: [0, 0.33, 0.96], normal: [0, 0, 1], up: [0, 1, 0],
    describe: 'a carved dedication across the plain front face of the basin wall, under the ' +
      'coping: the fountain\'s name or its year',
  },
];

const view = { heroEl: 26 };

const KERB_A = 1.250;
const KERB_H = 0.100, KERB_CH = 0.025;
const BASE_A = 1.010, BASE_Y = 0.190;
const WALL_A = 0.960, WASH_Y = 0.225;
const RIM_A = 1.010;
const IN_A = 0.830;
const FLOOR_Y = 0.250;
const WATER_DROP = 0.080;

const STAINS = {
  1: { t: 0.30, wt: 0.15, wb: 0.07 }, 7: { t: 0.70, wt: 0.15, wb: 0.07 },
  2: { t: 0.44, wt: 0.12, wb: 0.05 }, 6: { t: 0.56, wt: 0.12, wb: 0.05 },
  3: { t: 0.66, wt: 0.13, wb: 0.06 }, 5: { t: 0.34, wt: 0.13, wb: 0.06 },
};

const LOBE_PHI = 13 * DEG, KAPPA = 0.85;

const VEL_R = 0.038, VEL_H = 0.160, VEL_BED = 0.004;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp3 = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const P3 = (r, a, y) => [r * Math.sin(a), y, r * Math.cos(a)];

function triN(out, a, b, c, n) {
  const f = cross3(sub3(b, a), sub3(c, a));
  if (Math.hypot(f[0], f[1], f[2]) < 1e-12) return;
  if (dot3(f, n) < 0) out.push(...a, ...c, ...b); else out.push(...a, ...b, ...c);
}
function triO(out, a, b, c, inside) {
  const m = [(a[0] + b[0] + c[0]) / 3 - inside[0], (a[1] + b[1] + c[1]) / 3 - inside[1],
    (a[2] + b[2] + c[2]) / 3 - inside[2]];
  triN(out, a, b, c, m);
}
const quadN = (out, a, b, c, d, n) => { triN(out, a, b, c, n); triN(out, a, c, d, n); };

function sink() {
  const m = new Map();
  return {
    get(hex) { let a = m.get(hex); if (!a) m.set(hex, a = []); return a; },
    parts() { return [...m.entries()].filter(([, a]) => a.length); },
  };
}
function bake(S, mat, name, origin) {
  const list = [];
  for (const [hex, pos] of S.parts()) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const c = new THREE.Color(hex);
    const col = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    list.push(geo);
  }
  if (!list.length) return null;
  const merged = mergeGeometries(list);
  if (!merged) throw new Error('plaza-fountain: mergeGeometries returned null');

  if (origin) merged.translate(-origin[0], -origin[1], -origin[2]);
  merged.computeVertexNormals();
  const mesh = new THREE.Mesh(merged, mat);
  mesh.name = name;
  return mesh;
}

const TONE_RUNGS = [0, 0.6, -0.7, 0.3, 1, -0.35, -1, 0.8, -0.5];
function toneShift(hex, k, amount) {
  if (amount <= 0 || k === 0) return hex;
  const c = new THREE.Color(hex), hsl = {};
  c.getHSL(hsl, THREE.SRGBColorSpace);
  c.setHSL(hsl.h,
    clamp(hsl.s * (1 + k * amount * 0.30), 0, 1),
    clamp(hsl.l + k * amount * 0.15, 0.02, 0.98), THREE.SRGBColorSpace);
  return '#' + c.getHexString(THREE.SRGBColorSpace);
}

function ring(ap, y, ph, n = 8) {
  const R = ap / Math.cos(Math.PI / n);
  const out = [];
  for (let k = 0; k < n; k++) out.push(P3(R, ph + (k * TAU) / n, y));
  return out;
}
function cap(out, rg, up) {
  const n = up ? [0, 1, 0] : [0, -1, 0];
  for (let i = 1; i < rg.length - 1; i++) triN(out, rg[0], rg[i], rg[i + 1], n);
}

function facetNormal(a, b, c, d) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, mz = (a[2] + b[2]) / 2;
  let px = b[2] - a[2], pz = -(b[0] - a[0]);
  if (px * mx + pz * mz < 0) { px = -px; pz = -pz; }
  const pl = Math.hypot(px, pz) || 1;
  px /= pl; pz /= pl;
  const ux = (c[0] + d[0]) / 2 - mx, uy = (c[1] + d[1]) / 2 - my, uz = (c[2] + d[2]) / 2 - mz;
  const dr = ux * px + uz * pz;
  return [uy * px, -dr, uy * pz];
}
function band(S, lo, hi, hexAt) {
  const n = lo.length;
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    quadN(S.get(hexAt(j)), lo[j], lo[k], hi[k], hi[j], facetNormal(lo[j], lo[k], hi[k], hi[j]));
  }
}

function stainedBand(S, lo, hi, stoneHex, stainHex) {
  for (let j = 0; j < 8; j++) {
    const k = (j + 1) % 8;
    const a = lo[j], b = lo[k], c = hi[k], d = hi[j];
    const n = facetNormal(a, b, c, d);
    const st = STAINS[j];
    if (!st) { quadN(S.get(stoneHex), a, b, c, d, n); continue; }
    const l1 = lerp3(a, b, st.t - st.wb / 2), l2 = lerp3(a, b, st.t + st.wb / 2);
    const u1 = lerp3(d, c, st.t - st.wt / 2), u2 = lerp3(d, c, st.t + st.wt / 2);
    quadN(S.get(stoneHex), a, l1, u1, d, n);
    quadN(S.get(stainHex), l1, l2, u2, u1, n);
    quadN(S.get(stoneHex), l2, b, c, u2, n);
  }
}

function scallop(R, y) {
  const out = [];
  for (let k = 0; k < 8; k++) {
    const c = (k * TAU) / 8;
    out.push(P3(R, c - LOBE_PHI, y), P3(R, c + LOBE_PHI, y), P3(R * KAPPA, c + TAU / 16, y));
  }
  return out;
}

function petal(out, x, y, z, yaw, s = 1) {
  const L = 0.056 * s, W = 0.036 * s, lift = 0.008 * s;
  const sy = Math.sin(yaw), cy = Math.cos(yaw);
  const put = (u, v, h) => [x + u * sy + v * cy, y + h, z + u * cy - v * sy];
  triN(out, put(0.55 * L, 0, -0.001), put(-0.45 * L, 0.5 * W, lift), put(-0.45 * L, -0.5 * W, lift), [0, 1, 0]);
}

function leaf(out, x, y, z, yaw, s = 1) {
  const L = 0.150 * s, W = 0.070 * s;
  const sy = Math.sin(yaw), cy = Math.cos(yaw);
  const put = (u, v, h) => [x + u * sy + v * cy, y + h, z + u * cy - v * sy];
  const tip = put(0.55 * L, 0, 0.003), back = put(-0.45 * L, 0, 0.003);
  const l = put(0, 0.5 * W, 0.010), r = put(0, -0.5 * W, 0.010);
  triN(out, tip, l, back, [0, 1, 0]);
  triN(out, tip, back, r, [0, 1, 0]);
}

function head(out, x, y, z, r, yaw) {
  const lo = [], hi = [];
  for (let j = 0; j < 5; j++) {
    const a = yaw + (j * TAU) / 5;
    lo.push([x + r * Math.sin(a), y, z + r * Math.cos(a)]);
    const b = a + TAU / 10;
    hi.push([x + 0.62 * r * Math.sin(b), y + 0.70 * r, z + 0.62 * r * Math.cos(b)]);
  }
  const inside = [x, y + 0.2 * r, z];
  for (let j = 0; j < 5; j++) {
    const k = (j + 1) % 5;
    triO(out, lo[j], lo[k], hi[j], inside);
    triO(out, lo[k], hi[k], hi[j], inside);
  }
  cap(out, hi, true);
}

const RAFT = [
  { az: 48, ri: 0.632, ro: 0.690, hi: 0.004, hm: 0.012, ho: 0.004, dm: 2 },
  { az: 62, ri: 0.585, ro: 0.740, hi: 0.005, hm: 0.038, ho: 0.004, dm: 3 },
  { az: 76, ri: 0.572, ro: 0.753, hi: 0.009, hm: 0.012, ho: 0.008, dm: -3 },
  { az: 90, ri: 0.525, ro: 0.805, hi: 0.004, hm: 0.042, ho: 0.005, dm: 2 },
  { az: 104, ri: 0.540, ro: 0.788, hi: 0.010, hm: 0.014, ho: 0.009, dm: -3 },
  { az: 118, ri: 0.520, ro: 0.805, hi: 0.005, hm: 0.040, ho: 0.004, dm: 3 },
  { az: 132, ri: 0.560, ro: 0.763, hi: 0.009, hm: 0.012, ho: 0.008, dm: -2 },
  { az: 146, ri: 0.555, ro: 0.760, hi: 0.004, hm: 0.036, ho: 0.005, dm: 3 },
  { az: 158, ri: 0.605, ro: 0.712, hi: 0.008, hm: 0.014, ho: 0.007, dm: -2 },
  { az: 168, ri: 0.628, ro: 0.680, hi: 0.004, hm: 0.010, ho: 0.004, dm: 0 },
];

const RAFT_HEADS = [{ az: 83, r: 0.668, rr: 0.072, yaw: 0.3 }, { az: 128, r: 0.655, rr: 0.066, yaw: 1.1 }];

const WATER_PETALS = [[322, 0.58, 1.6], [338, 0.72, 5.0], [356, 0.64, 0.4], [14, 0.54, 3.9], [182, 0.66, 2.2]];
const KERB_PETALS = [[20, 1.12, 0.9], [145, 1.10, 2.6], [250, 1.13, 4.4]];
const DAWN_KERB = [[70, 1.15, 1.3], [200, 1.09, 3.1], [320, 1.12, 5.6]];
const DAWN_RIM = [[5, 0.905, 0.7], [190, 0.910, 2.8]];
const DAWN_FLOAT = [[40, 0.62, 0.5], [95, 0.70, 1.9], [120, 0.58, 3.3], [150, 0.72, 4.6],
  [230, 0.60, 0.2], [300, 0.66, 2.7], [345, 0.55, 5.2]];

const DAWN_DRIFT = [
  { az: 78, r: 0.600 },
  { az: 90, ri: 0.540, ro: 0.705, hi: 0.004, ho: 0.009 },
  { az: 104, ri: 0.515, ro: 0.745, hi: 0.010, ho: 0.004 },
  { az: 118, ri: 0.530, ro: 0.725, hi: 0.004, ho: 0.010 },
  { az: 132, ri: 0.560, ro: 0.685, hi: 0.009, ho: 0.004 },
  { az: 144, r: 0.620 },
];
const DAWN_SUNK = [[20, 0.48, 2.0], [160, 0.70, 0.9], [200, 0.56, 4.9], [310, 0.58, 0.6]];
const LEAVES = [[70, 0.60, 0.4], [205, 0.56, 2.1], [318, 0.66, 4.0]];

function veladora(S, Soot, C, cx, cz, yaw, H, stage, lit) {
  const N = 5;
  const P = (r, y, j) => {
    const a = yaw + Math.PI / N + (j * TAU) / N;
    return [cx + r * Math.sin(a), y, cz + r * Math.cos(a)];
  };
  const y0 = H - VEL_BED, y1 = H + VEL_H;
  const glass = S.get(C.glass), wax = S.get(C.wax);
  const axis = [cx, (y0 + y1) / 2, cz];
  for (let j = 0; j < N; j++) {
    const a = P(VEL_R, y0, j), b = P(VEL_R, y0, j + 1), c = P(VEL_R, y1, j + 1), d = P(VEL_R, y1, j);
    triO(glass, a, b, c, axis); triO(glass, a, c, d, axis);
  }
  const top = [];
  for (let j = 0; j < N; j++) top.push(P(VEL_R, y1, j));
  const ox = Math.sin(yaw), oz = Math.cos(yaw);
  if (stage === 'dawn') {

    const yw = H + 0.050, rw = VEL_R * 0.72, soot = Soot.get(C.wick);
    for (let j = 0; j < N; j++) {
      const a = P(VEL_R, y1, j), b = P(VEL_R, y1, j + 1), c = P(rw, yw, j + 1), d = P(rw, yw, j);
      const m = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2];
      quadN(soot, a, b, c, d, [cx - m[0], 0.35 * VEL_R, cz - m[2]]);
    }
    const low = [];
    for (let j = 0; j < N; j++) low.push(P(rw, yw, j));
    cap(wax, low, true);
    wick(S.get(C.wick), cx, yw, cz, [ox * 0.007, 0.012, oz * 0.007]);

    const pc = [cx + ox * 0.010, H + 0.005, cz + oz * 0.010], pool = [];
    for (let j = 0; j < 5; j++) {
      const a = yaw + (j * TAU) / 5, rr = 0.070 * (j % 2 ? 0.84 : 1);
      pool.push([pc[0] + rr * Math.sin(a), pc[1], pc[2] + rr * Math.cos(a)]);
    }
    cap(wax, pool, true);
    return null;
  }
  cap(wax, top, true);
  if (!lit) { wick(S.get(C.wick), cx, y1, cz, [0, 0.016, 0]); return null; }
  return [cx, y1, cz];
}

function wick(out, x, y, z, tipOff) {
  const base = [];
  for (let j = 0; j < 3; j++) {
    const a = (j * TAU) / 3;
    base.push([x + 0.0045 * Math.sin(a), y - 0.001, z + 0.0045 * Math.cos(a)]);
  }
  const tip = [x + tipOff[0], y + tipOff[1], z + tipOff[2]];
  const inside = [x, y + 0.003, z];
  for (let j = 0; j < 3; j++) triO(out, base[j], base[(j + 1) % 3], tip, inside);
}

function flameSink(hex, yaw) {
  const F = sink(), out = F.get(hex);
  const foot = [0, -0.003, 0], tip = [0, 0.078, 0], inside = [0, 0.022, 0];
  const belly = [];
  for (let j = 0; j < 4; j++) belly.push(P3(0.0165, yaw + (j * TAU) / 4, 0.022));
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4;
    triO(out, belly[j], belly[k], tip, inside);
    triO(out, belly[k], belly[j], foot, inside);
  }
  return F;
}

function createAsset__asBuilt(userParams = {}) {
  const U = userParams || {};
  const P = {};
  for (const [k, s] of Object.entries(params)) P[k] = U[k] !== undefined ? U[k] : s.default;
  const way = COLORWAYS[P.colorway] || DEF;
  const C = {};
  for (const k of ZONES) C[k] = U[k] !== undefined ? U[k] : way[k];

  const stage = ['before', 'ofrenda', 'dawn'].includes(P.vigil) ? P.vigil : 'ofrenda';
  const lit = stage === 'ofrenda' && P.lit !== false && P.lit !== 'false';
  const tiers = clamp(Math.round(num(P.tiers, 2)), 1, 2);
  const H = clamp(num(P.rimHeight, 0.6), 0.5, 0.75);
  const tone = clamp(num(P.tone, 0.45), 0, 1);

  const W = H - WATER_DROP;
  const NECK_Y = W + 0.330;
  const LIP_Y = NECK_Y + 0.255, LIP_LO_Y = NECK_Y + 0.200, BELLY_Y = NECK_Y + 0.110;
  const BOWL_FLOOR_Y = NECK_Y + 0.205, BOWL_W = NECK_Y + 0.235;
  const TB_Y = BOWL_W + 0.190;

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0,
  });

  const waterMat = new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.55, metalness: 0,
    transparent: true, opacity: 0.68,
  });

  const S = sink();
  const Wt = sink();
  const Soot = sink();

  const FLOAT_AT = [[60, 0.62], [180, 0.62], [300, 0.62]];
  const FL = [sink(), sink(), sink()];
  const sector = (azDeg) => Math.floor((((azDeg % 360) + 360) % 360) / 120);
  const F = (azDeg) => FL[sector(azDeg)];
  const RAFT_AZ = 108;
  let pieceN = 0;
  const toned = (hex) => toneShift(hex, TONE_RUNGS[(pieceN++ * 4 + 1) % TONE_RUNGS.length], tone);
  const stone = () => C.stone;

  const prof = [
    [KERB_A, 0], [KERB_A, KERB_H], [KERB_A - KERB_CH, KERB_H + KERB_CH],
    [BASE_A, KERB_H + KERB_CH], [BASE_A, BASE_Y], [WALL_A, WASH_Y],
    [WALL_A, H - 0.100],
    [RIM_A, H - 0.070], [RIM_A, H - 0.020], [RIM_A - 0.020, H],
    [IN_A, H], [IN_A, FLOOR_Y],
  ];
  const rings = prof.map(([a, y]) => ring(a, y, PH_F));
  for (let i = 0; i < rings.length - 1; i++) {
    if (i === 5) stainedBand(S, rings[i], rings[i + 1], C.stone, C.stain);
    else band(S, rings[i], rings[i + 1], stone);
  }

  cap(S.get(C.stone), rings[rings.length - 1], true);
  cap(S.get(C.stone), rings[0], false);

  const pil0 = ring(0.235, FLOOR_Y, PH_F), pil1 = ring(0.205, W + 0.270, PH_F);
  const neck = ring(0.120, NECK_Y, PH_F);
  band(S, pil0, pil1, stone);
  band(S, pil1, neck, stone);
  const mid = ring(0.270, BELLY_Y, PH_F);
  band(S, neck, mid, stone);
  const lipLo = scallop(0.430, LIP_LO_Y), lipHi = scallop(0.455, LIP_Y);
  {

    const out = S.get(C.stone), inside = [0, (BELLY_Y + LIP_LO_Y) / 2, 0];
    for (let k = 0; k < 8; k++) {
      const M0 = mid[k], M1 = mid[(k + 1) % 8];
      const Cp = lipLo[(3 * k + 23) % 24], A = lipLo[3 * k], B = lipLo[3 * k + 1], Cn = lipLo[3 * k + 2];
      triO(out, M0, Cp, A, inside);
      triO(out, M0, A, B, inside);
      triO(out, M0, B, M1, inside);
      triO(out, M1, B, Cn, inside);
    }
  }

  band(S, lipLo, lipHi, (j) => (j % 3 === 0 ? C.stone : C.stain));
  const inRim = ring(0.345, LIP_Y, PH_V), bFloor = ring(0.300, BOWL_FLOOR_Y, PH_V);
  {
    const out = S.get(C.stone), up = [0, 1, 0];
    for (let k = 0; k < 8; k++) {
      const A = lipHi[3 * k], B = lipHi[3 * k + 1], Cn = lipHi[3 * k + 2], An = lipHi[(3 * k + 3) % 24];
      const I0 = inRim[k], I1 = inRim[(k + 1) % 8];
      triN(out, A, B, I0, up); triN(out, B, Cn, I0, up);
      triN(out, Cn, I1, I0, up); triN(out, Cn, An, I1, up);
    }
  }
  band(S, inRim, bFloor, stone);
  cap(S.get(C.stone), bFloor, true);

  const col0 = ring(0.090, BOWL_FLOOR_Y, PH_F);
  let tbWater = null;
  if (tiers === 2) {
    const t0 = ring(0.068, TB_Y, PH_F);
    band(S, col0, t0, stone);
    const TB = [[0.205, TB_Y + 0.085], [0.215, TB_Y + 0.125], [0.160, TB_Y + 0.125], [0.130, TB_Y + 0.095]];
    let prev = t0;
    for (const [a, y] of TB) { const r = ring(a, y, PH_F); band(S, prev, r, stone); prev = r; }
    cap(S.get(C.stone), prev, true);

    const f0 = ring(0.048, TB_Y + 0.095, PH_F), tip = [0, TB_Y + 0.300, 0];
    for (let j = 0; j < 8; j++) triO(S.get(C.stone), f0[j], f0[(j + 1) % 8], tip, [0, TB_Y + 0.15, 0]);
    tbWater = { a: 0.160 - 0.030 * (0.017 / 0.030) + 0.004, y: TB_Y + 0.108 };
  } else {
    const c1 = ring(0.040, BOWL_W + 0.260, PH_F);
    band(S, col0, c1, stone);
    cap(S.get(C.stone), c1, true);
  }

  cap(Wt.get(C.water), ring(IN_A + 0.010, W, PH_F), true);
  cap(Wt.get(C.water), ring(0.345 - 0.045 * (0.020 / 0.050) + 0.004, BOWL_W, PH_V), true);
  if (tbWater) cap(Wt.get(C.water), ring(tbWater.a, tbWater.y, PH_F), true);

  const flames = [];
  const at = (azDeg, r) => [r * Math.sin(azDeg * DEG), r * Math.cos(azDeg * DEG)];
  if (stage === 'before') {
    for (const [az, r, yaw] of LEAVES) {
      const [x, z] = at(az, r);
      leaf(F(az).get(toned(C.leaf)), x, W, z, yaw);
    }
  } else {

    const vr = ((IN_A + RIM_A - 0.020) / 2) / COS8;
    for (let j = 0; j < 8; j++) {
      const a = PH_F + (j * TAU) / 8;
      const foot = veladora(S, Soot, C, vr * Math.sin(a), vr * Math.cos(a), a, H, stage, lit);
      if (foot) flames.push({ foot, yaw: a });
    }
    if (stage === 'ofrenda') {

      const row = (s, key) => {
        const st = RAFT[s];
        if (key === 'i') { const [x, z] = at(st.az, st.ri); return [x, W + st.hi, z]; }
        if (key === 'o') { const [x, z] = at(st.az, st.ro); return [x, W + st.ho, z]; }
        const [x, z] = at(st.az + st.dm, (st.ri + st.ro) / 2);
        return [x, W + st.hm, z];
      };

      const Raft = F(RAFT_AZ);
      const up = [0, 1, 0];
      for (const edge of ['i', 'o']) {
        for (let s = 0; s < RAFT.length - 1; s++) {
          const a0 = row(s, edge), a1 = row(s + 1, edge), m0 = row(s, 'm'), m1 = row(s + 1, 'm');
          triN(Raft.get(toned(C.petal)), a0, a1, m1, up);
          triN(Raft.get(toned(C.petal)), a0, m1, m0, up);
        }
      }
      for (const h of RAFT_HEADS) {
        const [x, z] = at(h.az, h.r);
        head(Raft.get(toneShift(C.petal, 1, tone)), x, W + 0.018, z, h.rr, h.yaw);
      }
      for (const [az, r, yaw] of WATER_PETALS) {
        const [x, z] = at(az, r);
        petal(F(az).get(toned(C.petal)), x, W + 0.003, z, yaw);
      }
      for (const [az, r, yaw] of KERB_PETALS) {
        const [x, z] = at(az, r);
        petal(S.get(toned(C.petal)), x, KERB_H + KERB_CH, z, yaw, 0.95);
      }

      const up2 = [0, 1, 0], iR = [], oR = [];
      const OUT_R = [0.300, 0.262, 0.300, 0.262, 0.262, 0.300, 0.262, 0.300];
      const OUT_H = [0.004, 0.009, 0.004, 0.009, 0.009, 0.004, 0.009, 0.004];
      for (let k = 0; k < 8; k++) {
        iR.push(P3(0.090, (k * TAU) / 8, BOWL_W + (k % 2 ? 0.026 : 0.015)));
        oR.push(P3(OUT_R[k], (k * TAU) / 8 + TAU / 16, BOWL_W + OUT_H[k]));
      }
      const ringTone = (key) => S.get(toneShift(C.petal, TONE_RUNGS[(key * 4 + 3) % TONE_RUNGS.length], tone));
      for (let k = 0; k < 8; k++) {
        const k1 = (k + 1) % 8;
        triN(ringTone(Math.min(k, 7 - k)), iR[k], oR[k], iR[k1], up2);
        triN(ringTone(4 + Math.min(k, (14 - k) % 8)), oR[k], oR[k1], iR[k1], up2);
      }
    } else {

      const row = (s, key) => {
        const st = DAWN_DRIFT[s];
        if (st.r !== undefined) { const [x, z] = at(st.az, st.r); return [x, FLOOR_Y + 0.003, z]; }
        const [x, z] = at(st.az, key === 'i' ? st.ri : st.ro);
        return [x, FLOOR_Y + (key === 'i' ? st.hi : st.ho), z];
      };
      for (let s = 0; s < DAWN_DRIFT.length - 1; s++) {
        const i0 = row(s, 'i'), i1 = row(s + 1, 'i'), o0 = row(s, 'o'), o1 = row(s + 1, 'o');
        if (s === 0) { triN(S.get(toned(C.petalDry)), i0, i1, o1, [0, 1, 0]); continue; }
        if (s === DAWN_DRIFT.length - 2) { triN(S.get(toned(C.petalDry)), i0, i1, o0, [0, 1, 0]); continue; }
        triN(S.get(toned(C.petalDry)), i0, i1, o1, [0, 1, 0]);
        triN(S.get(toned(C.petalDry)), i0, o1, o0, [0, 1, 0]);
      }
      for (const [az, r, yaw] of DAWN_SUNK) {
        const [x, z] = at(az, r);
        petal(S.get(toned(C.petalDry)), x, FLOOR_Y + 0.002, z, yaw, 1.2);
      }

      DAWN_FLOAT.forEach(([az, r, yaw], i) => {
        const [x, z] = at(az, r);
        petal(F(az).get(toned(i % 3 === 1 ? C.petal : C.petalDry)), x, W + 0.003, z, yaw, 1.35);
      });
      [...KERB_PETALS, ...DAWN_KERB].forEach(([az, r, yaw], i) => {
        const [x, z] = at(az, r);
        petal(S.get(toned(i % 3 === 1 ? C.petal : C.petalDry)), x, KERB_H + KERB_CH, z, yaw, 1.25);
      });
      for (const [az, r, yaw] of DAWN_RIM) {
        const [x, z] = at(az, r);
        petal(S.get(toned(C.petalDry)), x, H, z, yaw, 1.15);
      }
      for (const [az, r, yaw] of [[30, 0.20, 0.8], [160, 0.22, 2.9], [280, 0.19, 4.7]]) {
        const [x, z] = at(az, r);
        petal(S.get(toned(C.petalDry)), x, BOWL_W + 0.003, z, yaw, 0.85);
      }
      for (const [az, r, yaw] of [[70, 0.20, 1.4], [200, 0.18, 3.6], [330, 0.21, 5.4]]) {
        const [x, z] = at(az, r);
        petal(S.get(toned(C.petalDry)), x, BOWL_FLOOR_Y + 0.002, z, yaw, 0.85);
      }
    }
  }

  const g = new THREE.Group();
  g.name = 'plaza-fountain';
  g.add(bake(S, mat, 'fountain'));
  const water = bake(Wt, waterMat, 'water');

  water.customDepthMaterial = new THREE.MeshDepthMaterial({ colorWrite: false, depthWrite: false });
  g.add(water);
  const soot = bake(Soot, mat, 'soot');
  if (soot) {
    soot.customDepthMaterial = new THREE.MeshDepthMaterial({ colorWrite: false, depthWrite: false });
    g.add(soot);
  }

  const floats = [];
  for (let k = 0; k < FL.length; k++) {
    const [x, z] = at(FLOAT_AT[k][0], FLOAT_AT[k][1]);
    const mesh = bake(FL[k], mat, `floaters-${k}`, [x, W, z]);
    if (!mesh) continue;
    const node = new THREE.Group();
    node.name = `float-${k}`;
    node.position.set(x, W, z);
    node.add(mesh);
    g.add(node);
    const heaped = stage === 'ofrenda' && k === sector(RAFT_AZ);
    floats.push({ node, x, z, amp: heaped ? 0.5 : 1, p: null });
  }

  const flameNodes = [];
  for (let i = 0; i < flames.length; i++) {
    const f = flames[i];
    const node = new THREE.Group();
    node.name = `flame-${i}`;
    node.position.set(f.foot[0], f.foot[1], f.foot[2]);
    node.add(bake(flameSink(C.flame, f.yaw), mat, `flame-${i}-mesh`));
    g.add(node);
    flameNodes.push(node);
  }

  const LOOP = 44;
  const W1 = TAU / 4, W2 = TAU / 5.5, A1 = 2.4 * DEG, A2 = 1.1 * DEG;
  const R1 = 0.011, R2 = 0.007;
  const SH1 = 0.0006, SH2 = 0.0004;
  const wp = new THREE.Vector3();

  const sw = (w, t, p) => Math.sin(w * t + p) - Math.sin(p);
  let ph0 = null;
  g.userData.tickLoop = LOOP;
  g.userData.tick = (t) => {
    if (ph0 === null) { g.getWorldPosition(wp); ph0 = (wp.x + wp.z) * 0.35; }
    for (const f of floats) {

      if (f.p === null) { f.node.getWorldPosition(wp); f.p = (wp.x + wp.z) * 0.35; }
      const p = f.p;
      f.node.position.x = f.x + f.amp * (R1 * sw(W1, t, p) + R2 * sw(W2, t, 1.3 * p));
      f.node.position.z = f.z + f.amp * (R1 * sw(W1, t, p + 2.1) + R2 * sw(W2, t, 1.3 * p + 0.7));
    }
    water.position.x = SH1 * sw(W1, t, ph0 + 0.4) + SH2 * sw(W2, t, 1.3 * ph0 + 1.9);
    water.position.z = SH1 * sw(W1, t, ph0 + 2.5) + SH2 * sw(W2, t, 1.3 * ph0 + 0.8);
    for (const node of flameNodes) {
      node.getWorldPosition(wp);
      const p = (wp.x + wp.z) * 0.35;
      node.rotation.z = A1 * sw(W1, t, p) + A2 * sw(W2, t, 1.7 * p);
      node.rotation.x = 0.4 * A1 * sw(W1, t, p + 1.9);
    }
  };
  return g;
}



function createAsset(o = {}) {
  const g = createAsset__asBuilt(o);
  const s = Number(o.scale ?? 1);
  if (Number.isFinite(s) && s > 0 && s !== 1) g.scale.multiplyScalar(s);
  return g;
}

return createAsset;
})();

const pf_bench = (() => {

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const ZONES = ['slat', 'iron', 'paint', 'sand', 'paper', 'wrack', 'concrete'];

const COLORWAYS = {
  'salt-silver': {
    slat: '#B3ABA0', iron: '#8A4B32', paint: '#474540', sand: '#E8D9B5',
    paper: '#F8F6F0', wrack: '#4E6B45', concrete: '#E4E2DE',
  },
  'bottle-green': {
    slat: '#A28E74', iron: '#8A4B32', paint: '#35472F', sand: '#D6C49C',
    paper: '#F5F2EB', wrack: '#6B7F6A', concrete: '#B3ABA0',
  },
  'promenade-blue': {
    slat: '#E4E2DE', iron: '#8A4B32', paint: '#A6B7D6', sand: '#E8D9B5',
    paper: '#F8F6F0', wrack: '#4E6B45', concrete: '#A19D93',
  },
  'sun-bleached': {
    slat: '#ECE7DE', iron: '#8A4B32', paint: '#7C7871', sand: '#E8D9B5',
    paper: '#F8F6F0', wrack: '#8FA37E', concrete: '#B3ABA0',
  },
};
const presets = COLORWAYS;

for (const [name, cw] of Object.entries(COLORWAYS)) {
  const seen = new Map();
  for (const k of ZONES) {
    const hex = cw[k].toLowerCase();
    if (seen.has(hex)) throw new Error(`colorway ${name}: ${seen.get(hex)} and ${k} share ${hex}`);
    seen.set(hex, k);
  }
}
const DEF = COLORWAYS['salt-silver'];

const params = {
  colorway: {
    type: 'choice', default: 'salt-silver', label: 'Colourway', options: Object.keys(COLORWAYS),
    describe: 'Curated kit scheme; sets all seven zone albedos at once. Every scheme keeps the '
      + 'rust on the castings and changes the timber and the old paint under the rust. '
      + 'salt-silver is the approved default: silvered grey boards on rust-brown ends over '
      + 'charcoal paint. bottle-green is the classic municipal bench, warm oiled boards on '
      + 'ends painted dark green. promenade-blue is a pale grey bench whose ends were painted '
      + 'seaside pale blue, the strongest paint-versus-rust contrast. sun-bleached is the '
      + 'palest, chalky boards over grey primer with dried pale weed. Any colour knob set '
      + 'explicitly overrides the scheme.',
  },
  length: {
    type: 'range', default: 2.0, min: 1.5, max: 3.0, step: 0.5, affects: 'geometry',
    label: 'Length',
    describe: 'Overall length in metres along X, REBUILT and not scaled: the two iron ends '
      + 'move apart and the ten boards get longer, while every section stays exactly the '
      + 'size it is (60 mm castings, 110 mm seat boards, 75 mm back boards, the shell crest, '
      + 'the pads) and the depth, heights and seat rake never move. Centre standards are '
      + 'added as the span grows: none on the 1.5 m two-seater, one under the middle at '
      + '2.0 (default) and 2.5, two at 3.0. Always a clean 0.5 m multiple so the footprint '
      + 'stays on the kit grid.',
  },
  backSlats: {
    type: 'choice', default: '4', options: ['3', '4', '5'], affects: 'geometry',
    label: 'Back boards',
    describe: 'How many boards the SHARED back carries, added at the fixed 0.107 m pitch with '
      + 'the board section unchanged, so the back genuinely grows rather than stretching and '
      + 'the scallop crest on each end rides up with the top board. 3 is a low 0.80 m back '
      + '(0.89 m to the crest), 4 is the shipped 0.91 m back (0.95 m to the crest), 5 a tall '
      + '1.02 m back (1.06 m to the crest). Seats, arms, legs and footprint never move.',
  },
  plinth: {
    type: 'toggle', default: false, affects: 'geometry', label: 'Plinth',
    describe: 'Stands the bench on a 0.10 m chamfered concrete plinth 0.5 m longer and wider '
      + 'than the bench (2.5 x 1.5 m at the default length), the way seafront benches are '
      + 'bolted down, and lifts the whole bench and its dressing 0.10 m onto it. Off '
      + '(default), the iron feet stand straight on the buyer\'s own ground at y = 0.',
  },
  tide: {
    type: 'range', default: 0.4, min: 0, max: 1, step: 0.1, affects: 'geometry', label: 'Tide',
    describe: 'What the wind and the water left against this bench, from low water on a still '
      + 'morning (0) to high water in a blow (1). The bench itself (castings, boards, pads) is '
      + 'the same build vertex for vertex at every value, as a built thing should be; only '
      + 'the dressing changes, as real geometry, all inside the 2.0 x 1.0 m footprint. At 0 a '
      + 'broad dry sand fan lies under both seats and a folded paper has been left on the '
      + 'landward (-Z) seat. The fan shrinks as the value rises (a smaller low fan at the 0.4 '
      + 'default) and the paper is gone above 0.2. From 0.6 a sand bank climbs along the '
      + 'seaward (+Z) side and heaps over the seaward feet, deepest at 1 where it buries the '
      + 'foot pads; from 0.7 a wrack strand is lodged over the seaward arm of the +X end, '
      + 'hanging down both faces of the casting and swaying in the kit breeze.',
  },
  weather: {
    type: 'range', default: 0.5, min: 0, max: 1, step: 0.05, affects: 'geometry',
    label: 'Weather',
    describe: 'Salt and sea air. It silvers the boards BOARD by board, each drifting its own '
      + 'way paler or greyer (never a per-triangle wobble), and it rusts the castings FROM '
      + 'BOTH ENDS, as two real rust/paint boundaries cut into the mesh: one rust front bleeds '
      + 'down from the shell crest and a second climbs from the feet, with the old paint '
      + 'surviving in the band between them. At 0 the ends are freshly painted and every '
      + 'board matches. By 0.1 the crest and the arm tops have rusted; by 0.3 everything '
      + 'above the seat line is rust and the foot pads have gone too. From there the top '
      + 'front rests on the seat line while the bottom front climbs the legs: at 0.5 '
      + '(default) the legs are rust for most of their height and the paint survives only '
      + 'tucked up under the seats (the tops of the legs, the arches and the hanging centre '
      + 'drops). The band thins until, from 0.9, the castings are rust from crest to pad and '
      + 'the boards are at their most scattered. The dedication board (the decal area) is '
      + 'never shaded.',
  },
  slat: {
    type: 'color', default: DEF.slat, label: 'Boards',
    describe: 'Albedo of all ten timber boards: three seat boards each way and the four shared '
      + 'back boards. The largest area on the part; weather shades each board around it.',
  },
  iron: {
    type: 'color', default: DEF.iron, label: 'Rust',
    describe: 'Albedo of the rusted cast iron outside the paint band: at the default weather '
      + 'everything above the seat line (shell crests, posts, arms and scrolls) and, from the '
      + 'ground up, the foot pads and most of every leg, on both ends and the centre '
      + 'standard. Keep it a clear value step from Old paint so both rust lines read.',
  },
  paint: {
    type: 'color', default: DEF.paint, label: 'Old paint',
    describe: 'Albedo of the old enamel still on the castings in the band between the two '
      + 'rust fronts: at the default weather a band tucked under the seats (the tops of the '
      + 'legs, the arches under the seats and the hanging centre drops). Weather moves the '
      + 'two lines, not this colour: at weather 0 the whole casting wears it, at 0.9 and '
      + 'above none is left.',
  },
  sand: {
    type: 'color', default: DEF.sand, label: 'Sand',
    describe: 'Albedo of the dry sand fan under the seats (tide 0 to 0.6) and of the bank '
      + 'drifted over the seaward feet (tide 0.6 to 1).',
  },
  paper: {
    type: 'color', default: DEF.paper, label: 'Paper',
    describe: 'Albedo of the folded paper left on the landward seat at tide 0 to 0.2. The '
      + 'lightest thing on the part.',
  },
  wrack: {
    type: 'color', default: DEF.wrack, label: 'Wrack',
    describe: 'Albedo of the seaweed strand lodged over the +X end at tide 0.7 to 1.',
  },
  concrete: {
    type: 'color', default: DEF.concrete, label: 'Plinth concrete',
    describe: 'Albedo of the concrete plinth, present only with the Plinth toggle on.',
  },
};

const materials = {
  slat: { kind: 'wood', finish: 'raw' },
  iron: { kind: 'metal', finish: 'rusted' },
  paint: { kind: 'paint', finish: 'eggshell' },
  sand: { kind: 'soil', finish: 'sand' },
  paper: { kind: 'paper', finish: 'plain' },
  wrack: { kind: 'foliage', finish: 'leaf' },
  concrete: { kind: 'stone', finish: 'concrete' },
};

const rig = {};
const detach = [];

const night = {};

const PLATE_T = 0.060;
const PAD_W = 0.100, PAD_D = 0.120, PAD_H = 0.040, PAD_IN = 0.012, PAD_Z = 0.440;
const SLAT_IN = 0.035;

const SEAT_Z0 = 0.055, SLAT_W = 0.106, SLAT_GAP = 0.028, SLAT_T = 0.036, SLAT_CH = 0.010;
const SEAT_Y_BACK = 0.425, SEAT_RAKE = 0.025 / 0.374;
const seatTop = (az) => SEAT_Y_BACK + (az - SEAT_Z0) * SEAT_RAKE;

const BACK_Y0 = 0.515, BACK_H = 0.075, BACK_PITCH = 0.107, BACK_T = 0.040, BACK_CH = 0.012;
const DEDICATION = 2;

const SHELL_Y = 0.760, SHELL_R = 0.190, SHELL_RV = 0.181;

const K = [0.432, 0.662], KR = 0.064;
const P = (c, r, a) => [c[0] + r * Math.cos(a * DEG), c[1] + r * Math.sin(a * DEG)];
const ARM_A = [0.230, 0.628], ARM_B = P(K, KR, 150);
const armTop = (z) => ARM_A[1] + (ARM_B[1] - ARM_A[1]) * (z - ARM_A[0]) / (ARM_B[0] - ARM_A[0]);

const RUST_SEAT = 0.425, RUST_PAD = 0.0235;
const rustTop = (w, crest) => (w >= 0.9 ? -1 : RUST_SEAT + (crest + 0.0003 - RUST_SEAT) * Math.pow(1 - w / 0.9, 9));
const rustBottom = (w) => (w >= 0.9 ? -2
  : w <= 0.25 ? -0.010 + (RUST_PAD + 0.010) * (w / 0.25)
  : RUST_PAD + (RUST_SEAT - RUST_PAD) * Math.pow((w - 0.25) / 0.65, 0.5));

const DED_Y = BACK_Y0 + DEDICATION * BACK_PITCH + (BACK_H - BACK_CH) / 2;
const decals = [
  { name: 'dedication-sea', size: [0.40, 0.045], at: [0, DED_Y, BACK_T / 2],
    normal: [0, 0, 1], up: [0, 1, 0],
    describe: 'memorial dedication on the seaward face of the third back board, centred' },
  { name: 'dedication-land', size: [0.40, 0.045], at: [0, DED_Y, -BACK_T / 2],
    normal: [0, 0, -1], up: [0, 1, 0],
    describe: 'memorial dedication on the promenade face of the third back board, centred' },
];

function makeBuf() { return { pos: [], col: [], yT: -1, yB: -2, cIron: null, cPaint: null }; }
function tri(B, a, b, c, rgb) {
  B.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (let i = 0; i < 3; i++) B.col.push(rgb.r, rgb.g, rgb.b);
}
function quad(B, a, b, c, d, rgb) { tri(B, a, b, c, rgb); tri(B, a, c, d, rgb); }

function cutPoly(v, y) {
  const d = v.map((p) => (Math.abs(p[1] - y) < 1e-6 ? 1e-6 : p[1] - y));
  if (d.every((k) => k > 0)) return [v, []];
  if (d.every((k) => k < 0)) return [[], v];
  const up = [], dn = [], n = v.length;
  for (let i = 0; i < n; i++) {
    const p = v[i], q = v[(i + 1) % n], dp = d[i], dq = d[(i + 1) % n];
    (dp > 0 ? up : dn).push(p);
    if (dp * dq < 0) {
      const t = dp / (dp - dq);
      const x = [p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t];
      up.push(x); dn.push(x);
    }
  }
  return [up, dn];
}

function ironPoly(B, v) {
  const fan = (poly, rgb) => { for (let i = 1; i < poly.length - 1; i++) tri(B, poly[0], poly[i], poly[i + 1], rgb); };
  const [top, rest] = cutPoly(v, B.yT);
  fan(top, B.cIron);
  if (rest.length < 3) return;
  const [band, foot] = cutPoly(rest, B.yB);
  fan(band, B.cPaint);
  fan(foot, B.cIron);
}
function ironTri(B, a, b, c) { ironPoly(B, [a, b, c]); }
function ironQuad(B, a, b, c, d) { ironPoly(B, [a, b, c, d]); }

function triAway(B, a, b, c, rgb, o) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0];
  const m = [(a[0] + b[0] + c[0]) / 3 - o[0], (a[1] + b[1] + c[1]) / 3 - o[1], (a[2] + b[2] + c[2]) / 3 - o[2]];
  if (nx * m[0] + ny * m[1] + nz * m[2] >= 0) tri(B, a, b, c, rgb);
  else tri(B, a, c, b, rgb);
}

const signedArea = (l) => {
  let a = 0;
  for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
};
function inPoly(pt, l) {
  let inside = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const a = l[i], b = l[j];
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function splitByLine(outer, holes, c) {
  const orient = (l, ccw) => ((signedArea(l) > 0) === ccw ? l : l.slice().reverse());
  const loops = [orient(outer, true), ...holes.map((h) => orient(h, false))];
  const cuts = [];
  const cut = loops.map((loop) => {
    const out = [];
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i], b = loop[(i + 1) % loop.length];
      out.push({ p: a, cut: -1 });
      if ((a[1] - c) * (b[1] - c) < 0) {
        const t = (c - a[1]) / (b[1] - a[1]);
        const id = cuts.length;
        cuts.push([a[0] + (b[0] - a[0]) * t, c]);
        out.push({ p: cuts[id], cut: id });
      }
    }
    return out;
  });
  const order = cuts.map((_, i) => i).sort((i, j) => cuts[i][0] - cuts[j][0]);
  const partner = new Map();
  for (let k = 0; k + 1 < order.length; k += 2) { partner.set(order[k], order[k + 1]); partner.set(order[k + 1], order[k]); }

  const res = { above: [], below: [], loops: cut.map((l) => l.map((e) => e.p)) };
  for (const side of ['above', 'below']) {
    const on = (p) => (side === 'above' ? p[1] > c : p[1] < c);
    const chains = new Map();
    const whole = [];
    cut.forEach((loop, li) => {
      if (!loop.some((e) => e.cut >= 0)) { if (on(loop[0].p)) whole.push({ l: loop.map((e) => e.p), hole: li > 0 }); return; }
      const n = loop.length;
      for (let i = 0; i < n; i++) {
        if (loop[i].cut < 0 || !on(loop[(i + 1) % n].p)) continue;
        const pts = [loop[i].p];
        let k = (i + 1) % n;
        while (loop[k].cut < 0) { pts.push(loop[k].p); k = (k + 1) % n; }
        pts.push(loop[k].p);
        chains.set(loop[i].cut, { pts, end: loop[k].cut });
      }
    });
    const regions = [];
    const used = new Set();
    for (const [start] of chains) {
      if (used.has(start)) continue;
      const ring = [];
      let s = start;
      while (!used.has(s)) {
        used.add(s);
        const ch = chains.get(s);
        ring.push(...ch.pts);
        s = partner.get(ch.end);
      }
      regions.push({ outer: ring, holes: [] });
    }
    for (const w of whole) if (!w.hole) regions.push({ outer: w.l, holes: [] });
    for (const w of whole) {
      if (!w.hole) continue;
      const r = regions.find((q) => inPoly(w.l[0], q.outer));
      if (r) r.holes.push(w.l);
    }
    res[side] = regions;
  }
  return res;
}

function plate(B, outline, holes, x0, x1, skip) {
  const vs = [outline, ...holes].flat();
  const clear = (c) => { while (vs.some((p) => Math.abs(p[1] - c) < 1e-5)) c += 3e-5; return c; };
  const cT = clear(B.yT), cB = clear(B.yB);
  const pieces = [];
  const S = splitByLine(outline, holes, cT);
  for (const r of S.above) pieces.push({ r, rgb: B.cIron });
  for (const r of S.below) {
    const S2 = splitByLine(r.outer, r.holes, cB);
    for (const q of S2.above) pieces.push({ r: q, rgb: B.cPaint });
    for (const q of S2.below) pieces.push({ r: q, rgb: B.cIron });
  }
  const V = (x, p) => [x, p[1], p[0]];
  for (const { r, rgb } of pieces) {
    const ct = r.outer.map(([u, v]) => new THREE.Vector2(u, v));
    const hs = r.holes.map((h) => h.map(([u, v]) => new THREE.Vector2(u, v)));
    const faces = THREE.ShapeUtils.triangulateShape(ct, hs);
    const all = [r.outer, ...r.holes].flat();
    for (const f of faces) {
      tri(B, V(x0, all[f[0]]), V(x0, all[f[1]]), V(x0, all[f[2]]), rgb);
      tri(B, V(x1, all[f[0]]), V(x1, all[f[2]]), V(x1, all[f[1]]), rgb);
    }
  }
  const seam = (a, b) => a[1] === b[1] && (a[1] === cT || a[1] === cB);
  for (const { r, rgb } of pieces) {
    for (const loop of [r.outer, ...r.holes]) {
      for (let i = 0; i < loop.length; i++) {
        const a = loop[i], b = loop[(i + 1) % loop.length];
        if (seam(a, b)) continue;
        if (skip && skip({ x: a[0], y: a[1] }, { x: b[0], y: b[1] })) continue;
        quad(B, V(x0, a), V(x1, a), V(x1, b), V(x0, b), rgb);
      }
    }
  }
}

function sweepX(B, prof, x0, x1, rgb) {
  let p = prof.map(([u, v]) => new THREE.Vector2(u, v));
  if (THREE.ShapeUtils.isClockWise(p)) p = p.slice().reverse();
  const V = (x, q) => [x, q.y, q.x];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    quad(B, V(x0, a), V(x1, a), V(x1, b), V(x0, b), rgb);
  }
}

function pad(B, cx, cz, withBottom) {
  const w = PAD_W / 2, d = PAD_D / 2, i = PAD_IN;
  const ring = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const top = ring.map(([sx, sz]) => [cx + sx * (w - i), PAD_H, cz + sz * (d - i)]);
  const bot = ring.map(([sx, sz]) => [cx + sx * w, 0, cz + sz * d]);
  const mid = PAD_H / 2, rgb = (mid > B.yT || mid < B.yB) ? B.cIron : B.cPaint;
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    quad(B, bot[k], bot[j], top[j], top[k], rgb);
  }
  quad(B, top[0], top[1], top[2], top[3], rgb);
  if (withBottom) quad(B, bot[0], bot[3], bot[2], bot[1], rgb);
}

function frameShape(yPostTop) {
  const half = [
    [0.050, yPostTop],
    [0.050, 0.645],
    ARM_A,
    ARM_B, P(K, KR, 95), P(K, KR, 40), P(K, KR, -15), P(K, KR, -70),
    [0.425, 0.628],
    [0.447, 0.560],
    [0.440, 0.380],
    [0.494, 0.058],
    [0.488, 0.024],
    [0.392, 0.024],
    [0.370, 0.270],
    [0.290, 0.372],
    [0.120, 0.372],
    [0.040, 0.305],
  ];
  const outline = half.concat([[0, 0.290]], half.slice().reverse().map(([z, y]) => [-z, y]));

  const win = [[0.050, 0.447], [0.395, 0.476], [0.398, 0.535], [0.330, 0.575], [0.050, 0.580]];
  return { outline, holes: [win, win.map(([z, y]) => [-z, y])] };
}

function shellShape(yH) {
  const pts = [], off = [];
  pts.push([0, yH - 0.045]); off.push(0.006);
  pts.push([0.100, yH - 0.005]); off.push(0.008);
  for (let i = 0; i < 9; i++) {
    const ridge = i % 2 === 0;
    pts.push(P([0, yH], ridge ? SHELL_R : SHELL_RV, 25 + i * 16.25));
    off.push(ridge ? 0.019 : 0.004);
  }
  pts.push([-0.100, yH - 0.005]); off.push(0.008);
  return { pts, off, c: [0, yH - 0.010], cOff: 0.013 };
}
function shell(B, S, xi, xo) {
  const V = (x, p) => [x, p[1], p[0]];
  const cLo = V(xi - S.cOff, S.c), cHi = V(xo + S.cOff, S.c);
  const n = S.pts.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const aLo = V(xi - S.off[i], S.pts[i]), bLo = V(xi - S.off[j], S.pts[j]);
    const aHi = V(xo + S.off[i], S.pts[i]), bHi = V(xo + S.off[j], S.pts[j]);
    ironTri(B, cLo, aLo, bLo);
    ironTri(B, cHi, bHi, aHi);
    ironQuad(B, aLo, aHi, bHi, bLo);
  }
}

function standardShape(postTop) {
  const half = [
    [0.035, postTop],
    [0.035, seatTop(0.035) - 0.030],
    [0.430, seatTop(0.430) - 0.030],
    [0.470, 0.000],
    [0.385, 0.000],
    [0.300, 0.290],
  ];
  return half.concat([[0, 0.325]], half.slice().reverse().map(([z, y]) => [-z, y]));
}

function boardHash(id) {
  let h = Math.imul(id ^ 0x5bd1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917); h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function boardColor(base, id, w) {
  const c = base.clone();
  if (w <= 0) return c;
  const k = boardHash(id * 2 + 1) * 2 - 1, u = boardHash(id * 2 + 2);
  const hsl = {};
  c.getHSL(hsl, THREE.SRGBColorSpace);
  c.setHSL(hsl.h,
    clamp(hsl.s * (1 - w * (0.25 + 0.40 * u)), 0, 1),
    clamp(hsl.l + w * (k * 0.085 + 0.015), 0.02, 0.97), THREE.SRGBColorSpace);
  return c;
}

function seatBoard(i, s) {
  const a = SEAT_Z0 + i * (SLAT_W + SLAT_GAP);
  const m = Math.hypot(1, SEAT_RAKE);
  const t = [1 / m, SEAT_RAKE / m], n = [-SEAT_RAKE / m, 1 / m];
  const o = [a, seatTop(a)];
  const pt = (u, w) => [s * (o[0] + t[0] * u + n[0] * w), o[1] + t[1] * u + n[1] * w];
  const c = SLAT_CH;
  return [pt(0, -SLAT_T), pt(SLAT_W, -SLAT_T), pt(SLAT_W, -c), pt(SLAT_W - c, 0), pt(c, 0), pt(0, -c)];
}
function backBoard(j) {
  const yb = BACK_Y0 + j * BACK_PITCH, h = BACK_T / 2, c = BACK_CH;
  return [[-h, yb], [h, yb], [h, yb + BACK_H - c], [h - c, yb + BACK_H],
    [-(h - c), yb + BACK_H], [-h, yb + BACK_H - c]];
}

const FAN_IRR = [1.00, 0.90, 0.90, 1.00, 0.95, 1.06, 1.06, 0.95];
const FAN_LIFT = [0.06, 0.10, 0.06, -0.04, -0.08, 0.02, -0.08, -0.04];
function sandFan(B, rx, rz, h, y0, bottom, rgb) {
  const N = 8, outer = [], mid = [];
  for (let k = 0; k < N; k++) {
    const a = (22.5 + 45 * k) * DEG, f = FAN_IRR[k];
    outer.push([Math.cos(a) * rx * f, y0, Math.sin(a) * rz * f]);
    const b = (45 + 45 * k) * DEG;
    mid.push([Math.cos(b) * rx * 0.56, y0 + h * (0.80 + FAN_LIFT[k]), Math.sin(b) * rz * 0.56]);
  }
  const top = [0, y0 + h, 0.02 * rz];
  const o = [0, y0 + h * 0.25, 0];
  for (let k = 0; k < N; k++) {
    const j = (k + 1) % N;
    triAway(B, outer[k], outer[j], mid[k], rgb, o);
    triAway(B, mid[k], outer[j], mid[j], rgb, o);
    triAway(B, top, mid[k], mid[j], rgb, o);
  }
  if (bottom) for (let k = 1; k < N - 1; k++) triAway(B, outer[0], outer[k], outer[k + 1], rgb, [0, y0 + 0.01, 0]);
}

function sandBank(B, stations, y0, bottom, rgb) {
  const sec = (x, h, zi) => [[x, y0, zi], [x, y0 + h, 0.420], [x, y0 + 0.55 * h, 0.478], [x, y0, 0.499]];
  const S = stations.map(([x, h, zi]) => sec(x, h, zi));
  for (let i = 0; i < S.length - 1; i++) {
    const a = S[i], b = S[i + 1];
    const o = [(a[0][0] + b[0][0]) / 2, y0 + 0.2 * Math.min(stations[i][1], stations[i + 1][1]), 0.40];
    for (let k = 0; k < 3; k++) {
      triAway(B, a[k], a[k + 1], b[k + 1], rgb, o);
      triAway(B, a[k], b[k + 1], b[k], rgb, o);
    }
    if (bottom) { triAway(B, a[0], a[3], b[3], rgb, o); triAway(B, a[0], b[3], b[0], rgb, o); }
  }
  for (const [end, dir] of [[S[0], -1], [S[S.length - 1], 1]]) {
    const o = [end[0][0] - dir * 0.05, y0 + 0.005, 0.40];
    triAway(B, end[0], end[1], end[2], rgb, o);
    triAway(B, end[0], end[2], end[3], rgb, o);
  }
}

function paperOnSeat(B, cx, cz, yaw, rgb) {
  const hx = 0.130, hz = 0.095, cs = Math.cos(yaw), sn = Math.sin(yaw);
  const corners = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, v]) =>
    [cx + u * cs - v * sn, cz + u * sn + v * cs]);
  const thick = [0.010, 0.017, 0.017, 0.010];
  const lo = corners.map(([x, z], i) => [x, seatTop(Math.abs(z)) + 0.0015, z]);
  const hi = corners.map(([x, z], i) => [x, seatTop(Math.abs(z)) + 0.0015 + thick[i], z]);
  const o = [cx, seatTop(Math.abs(cz)) + 0.008, cz];
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    triAway(B, lo[k], lo[j], hi[j], rgb, o);
    triAway(B, lo[k], hi[j], hi[k], rgb, o);
  }
  triAway(B, hi[0], hi[1], hi[2], rgb, o); triAway(B, hi[0], hi[2], hi[3], rgb, o);
  triAway(B, lo[0], lo[1], lo[2], rgb, o); triAway(B, lo[0], lo[2], lo[3], rgb, o);
}

function strap(B, stations, width, th, rgb) {
  const S = stations.map(([x, y, z, nx, ny]) => {
    const m = Math.hypot(nx, ny);
    return {
      l: [x, y, z - width / 2], r: [x, y, z + width / 2],
      m: [x + nx / m * th, y + ny / m * th, z],
    };
  });
  const cen = (s) => [(s.l[0] + s.r[0] + s.m[0]) / 3, (s.l[1] + s.r[1] + s.m[1]) / 3, (s.l[2] + s.r[2] + s.m[2]) / 3];
  for (let i = 0; i < S.length - 1; i++) {
    const a = S[i], b = S[i + 1];
    const ca = cen(a), cb = cen(b), o = [(ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2, (ca[2] + cb[2]) / 2];
    for (const [p, q] of [['l', 'r'], ['r', 'm'], ['m', 'l']]) {
      triAway(B, a[p], a[q], b[q], rgb, o);
      triAway(B, a[p], b[q], b[p], rgb, o);
    }
  }
  const e0 = S[0], e1 = S[S.length - 1];
  triAway(B, e0.l, e0.r, e0.m, rgb, (() => { const c = cen(S[1]); return c; })());
  triAway(B, e1.l, e1.r, e1.m, rgb, cen(S[S.length - 2]));
}

function plinthSlab(B, lx, lz, rgb) {
  const H = 0.100, HC = 0.075, C = 0.025;
  const rect = (hx, hz, y) => [[-hx, y, -hz], [hx, y, -hz], [hx, y, hz], [-hx, y, hz]];
  const bot = rect(lx / 2, lz / 2, 0), mid = rect(lx / 2, lz / 2, HC), top = rect(lx / 2 - C, lz / 2 - C, H);
  const o = [0, H / 2, 0];
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    triAway(B, bot[k], bot[j], mid[j], rgb, o); triAway(B, bot[k], mid[j], mid[k], rgb, o);
    triAway(B, mid[k], mid[j], top[j], rgb, o); triAway(B, mid[k], top[j], top[k], rgb, o);
  }
  triAway(B, top[0], top[1], top[2], rgb, o); triAway(B, top[0], top[2], top[3], rgb, o);
  triAway(B, bot[0], bot[1], bot[2], rgb, o); triAway(B, bot[0], bot[2], bot[3], rgb, o);
}

function geometryOf(B) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(B.col, 3));
  g.computeVertexNormals();
  return g;
}

function resolveColors(user) {
  const cw = COLORWAYS[user.colorway] || COLORWAYS[params.colorway.default];
  const out = {};
  for (const k of ZONES) out[k] = new THREE.Color(user[k] !== undefined ? user[k] : cw[k]);
  return out;
}

function createAsset(userParams) {
  const user = userParams || {};
  const C = resolveColors(user);
  const num = (k) => { const v = Number(user[k]); return Number.isFinite(v) ? v : params[k].default; };
  const L = clamp(Math.round(num('length') * 2) / 2, 1.5, 3.0);
  const nBack = [3, 4, 5].includes(parseInt(user.backSlats, 10)) ? parseInt(user.backSlats, 10) : 4;
  const onPlinth = user.plinth === true || user.plinth === 'true';
  const tide = clamp(num('tide'), 0, 1);
  const weather = clamp(num('weather'), 0, 1);
  const Y0 = onPlinth ? 0.100 : 0;

  const X_MID = L / 2 - PAD_W / 2;
  const X_OUT = X_MID + PLATE_T / 2, X_IN = X_MID - PLATE_T / 2;
  const X_SL = X_IN + SLAT_IN;

  const lift = (nBack - 4) * BACK_PITCH;
  const yH = Math.max(0.700, SHELL_Y + lift);

  const g = new THREE.Group();
  g.name = 'back-to-back-promenade-bench';
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0,
  });

  const B = makeBuf();

  B.yT = rustTop(weather, yH + SHELL_R); B.yB = rustBottom(weather);
  if (B.yT - B.yB < 1e-3) { B.yT = -1; B.yB = -2; }
  B.cIron = C.iron; B.cPaint = C.paint;

  {
    const T = makeBuf();
    T.yT = B.yT; T.yB = B.yB; T.cIron = C.iron; T.cPaint = C.paint;
    const F = frameShape(yH + 0.020);
    const topY = yH + 0.020;
    plate(T, F.outline, F.holes, X_IN, X_OUT, (a, b) =>
      (a.y > topY - 1e-6 && b.y > topY - 1e-6) ||
      (a.y < 0.0241 && b.y < 0.0241));
    shell(T, shellShape(yH), X_IN, X_OUT);
    for (const s of [1, -1]) pad(T, X_MID, s * PAD_Z, !onPlinth);
    B.pos.push(...T.pos); B.col.push(...T.col);
    for (let i = 0; i < T.pos.length; i += 9) {
      const p = T.pos;
      B.pos.push(-p[i], p[i + 1], p[i + 2], -p[i + 6], p[i + 7], p[i + 8], -p[i + 3], p[i + 4], p[i + 5]);
      B.col.push(...T.col.slice(i, i + 9));
    }
  }

  {
    const n = L <= 1.5 ? 0 : L <= 2.5 ? 1 : 2;
    const postTop = BACK_Y0 + BACK_H + 0.016;
    const out = standardShape(postTop);
    for (let k = 0; k < n; k++) {
      const x = -X_MID + (k + 1) * (2 * X_MID) / (n + 1);
      plate(B, out, [], x - 0.025, x + 0.025, onPlinth ? (a, b) => a.y < 1e-6 && b.y < 1e-6 : null);
    }
  }

  {
    const dedBoard = onPlinth ? DEDICATION - 1 : DEDICATION;
    for (const s of [1, -1]) {
      for (let i = 0; i < 3; i++) {
        const id = (s > 0 ? 0 : 3) + i;
        sweepX(B, seatBoard(i, s), -X_SL, X_SL, boardColor(C.slat, id, weather));
      }
    }
    for (let j = 0; j < nBack; j++) {
      const rgb = j === dedBoard ? C.slat : boardColor(C.slat, 10 + j, weather);
      sweepX(B, backBoard(j), -X_SL, X_SL, rgb);
    }
  }

  const sFan = clamp(1 - tide / 0.7, 0, 1);
  if (sFan > 0.02) {
    const rx = (L / 2 - 0.28) * (0.62 + 0.38 * sFan);
    const rz = 0.33 * (0.68 + 0.32 * sFan);
    const h = 0.018 + 0.070 * sFan;
    sandFan(B, rx, rz, h, 0.002, !onPlinth, C.sand);
  }
  const sBank = clamp((tide - 0.5) / 0.5, 0, 1);
  if (sBank > 0.02) {
    const n = L <= 1.5 ? 0 : L <= 2.5 ? 1 : 2;
    const F = [0.020 + 0.125 * sBank, 0.200];
    const S = [0.015 + 0.085 * sBank, 0.250];
    const T = [0.006 + 0.018 * sBank, 0.340];
    const E = [0.012 + 0.050 * sBank, 0.300];
    const feat = [];
    const std = [];
    for (let k = 0; k < n; k++) std.push(-X_MID + (k + 1) * (2 * X_MID) / (n + 1));
    const posStd = std.filter((x) => x >= -1e-6);
    const zeroTrough = !posStd.some((x) => Math.abs(x) < 1e-6);
    if (zeroTrough) feat.push([0, ...T]);
    let prev = 0;
    for (const x of posStd) {

      if (x > 1e-6 && !(zeroTrough && prev === 0)) feat.push([(prev + x) / 2, ...T]);
      feat.push([x, ...S]); prev = x;
    }
    feat.push([(prev + X_MID) / 2, ...T]);
    feat.push([X_MID - 0.02, ...F]);
    feat.push([L / 2 - 0.003, ...E]);
    const st = feat.filter(([x]) => x > 1e-6).reverse().map(([x, h, zi]) => [-x, h, zi])
      .concat(feat.filter(([x]) => x > -1e-6 && x < 1e-6), feat.filter(([x]) => x > 1e-6));
    sandBank(B, st, 0.002, !onPlinth, C.sand);
  }
  if (tide <= 0.2 + 1e-9) paperOnSeat(B, 0.420, -0.262, 9 * DEG, C.paper);

  if (Y0) for (let i = 1; i < B.pos.length; i += 3) B.pos[i] += Y0;
  if (onPlinth) plinthSlab(B, L + 0.5, 1.5, C.concrete);

  const body = new THREE.Mesh(geometryOf(B), mat);
  body.name = 'bench';
  g.add(body);

  if (tide >= 0.7 - 1e-9) {
    const W = makeBuf();

    const z0 = 0.305, pivot = [X_MID, armTop(z0) + 0.006, z0];
    const fronds = [
      { z: 0.255, w: 0.034, inner: 0.120, outer: 0.230, drift: -0.030 },
      { z: 0.300, w: 0.050, inner: 0.100, outer: 0.380, drift: 0.028 },
      { z: 0.352, w: 0.040, inner: 0.070, outer: 0.280, drift: 0.050 },
    ];
    for (const f of fronds) {

      const yt = armTop(f.z + f.w / 2) + 0.003;
      const xi = X_IN - 0.004, xo = X_OUT + 0.004;
      strap(W, [
        [xi - 0.002, yt - f.inner, f.z, -1, 0],
        [xi, yt, f.z, -1, 1],
        [xo, yt, f.z, 1, 1],
        [xo + 0.005, yt - f.outer, f.z + f.drift, 1, 0],
      ].map(([x, y, z, nx, ny]) => [x - pivot[0], y - pivot[1], z - pivot[2], nx, ny]), f.w, 0.006, C.wrack);
    }
    const wrack = new THREE.Mesh(geometryOf(W), mat);
    wrack.name = 'wrack-strand';
    const grp = new THREE.Group();
    grp.name = 'wrack';
    grp.position.set(pivot[0], pivot[1] + Y0, pivot[2]);
    grp.add(wrack);
    g.add(grp);

    const v = new THREE.Vector3(), w = TAU / 3.2;
    g.userData.tickLoop = 3.2;
    g.userData.tick = (t) => {
      grp.getWorldPosition(v);
      const ph = (v.x + v.z) * 0.35;
      const s = (k, o) => Math.sin(k * w * t + ph + o) - Math.sin(ph + o);
      grp.rotation.x = 3.4 * DEG * s(1, 0) + 1.0 * DEG * s(2, 0.9);
    };
  }

  return g;
}


return createAsset;
})();


function decemberInWarsaw() {
  try {
    const m = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', month: 'numeric' }).format(new Date());
    return parseInt(m, 10) === 12;
  } catch (e) { return new Date().getMonth() === 11; }
}

function mergeDecemberGroup(group) {
  group.updateMatrixWorld(true);
  const buckets = new Map(); const others = [];
  group.traverse((o) => {
    if (!o.isMesh) { if (o !== group && o.isPoints) others.push(o); return; }
    const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
    const sig = Object.keys(geo.attributes).sort().join(',');
    const key = (Array.isArray(o.material) ? o.material.map((m) => m.uuid).join('+') : o.material.uuid) + '|' + sig;
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, geos: [] });
    buckets.get(key).geos.push(geo);
  });
  const mergedGroup = new THREE.Group(); mergedGroup.name = group.name; mergedGroup.visible = group.visible;
  for (const b of buckets.values()) {
    const geo = pfMergeGeometries(b.geos);
    if (!geo) { for (const g of b.geos) mergedGroup.add(new THREE.Mesh(g, b.mat)); continue; }
    const mesh = new THREE.Mesh(geo, b.mat); mesh.receiveShadow = true; mergedGroup.add(mesh);
  }
  for (const o of others) mergedGroup.add(o);
  return mergedGroup;
}
function buildDecemberRynek(scene) {
  const visible = decemberInWarsaw();
  W.decemberVisible = visible;
  const group = new THREE.Group(); group.name = 'december-rynek-polyfork'; group.visible = visible;
  if (!W.props) W.props = [];
  const colliders = [];
  const add = (obj, x, z, rot, scale, r, circles) => {
    obj.position.set(x, 0, z); obj.rotation.y = rot || 0;
    if (scale) obj.scale.setScalar(scale);
    obj.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    group.add(obj);
    const cs = circles || [[0, 0, r]];
    for (const c of cs) {
      const ca = Math.cos(rot || 0), sa = Math.sin(rot || 0);
      const p = { x: x + c[0] * ca + c[1] * sa, z: z - c[0] * sa + c[1] * ca, r: c[2], december: true };
      W.props.push(p); colliders.push(p);
    }
    return obj;
  };
  // Wysoka choinka w centrum placu, ciepłe światełka jako miękkie poświaty (bez świateł punktowych).
  add(pf_tree({ colorway: 'classic', height: 11.5, snow: 0.45 }), -7, 10, 0.4, 1, 2.7);
  const glowPos = [];
  const rnd = mulberry32(20261215);
  for (let i = 0; i < 90; i++) {
    const h = 1.2 + rnd() * 8.8, rad = Math.max(0.35, 2.35 * (1 - h / 12.5)), a = rnd() * Math.PI * 2;
    glowPos.push(-7 + Math.cos(a) * rad, h, 10 + Math.sin(a) * rad);
  }
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
  const glow = new THREE.Points(glowGeo, new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.32, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  group.add(glow);
  // Skromne stragany po bokach placu, frontem do choinki — nie zabudowują Rynku.
  const stallCircles = [[-1.5, 0, 1.55], [0, 0, 1.7], [1.5, 0, 1.55]];
  add(pf_stall({ colorway: 'christmas-red', wares: 'ornaments' }), -27, 30, Math.atan2(20, -20), 0.92, 0, stallCircles);
  add(pf_stall({ colorway: 'fir-green', wares: 'candles' }), 13, 32, Math.atan2(-20, -22), 0.92, 0, stallCircles);
  add(pf_stall({ colorway: 'honey-pine', wares: 'sweets' }), -30, -10, Math.atan2(23, 20), 0.92, 0, stallCircles);
  // Latarnie z girlandami, bałwan, mała fontanna i ławki.
  for (const [x, z] of [[-23, -5], [9, -5], [-23, 25], [9, 25]]) add(pf_lamp({ colorway: 'village-black' }), x, z, 0, 1.08, 0.45);
  add(pf_snowman({ colorway: 'classic-red' }), 4, 19, -0.7, 1.05, 0.8);
  add(pf_fountain({ colorway: 'cantera-rosa', lit: true }), 20, 7, 0.2, 1.15, 1.75);
  add(pf_bench({ colorway: 'bottle-green', length: 2.4 }), -19, 13, Math.PI / 2, 1, 1.15);
  add(pf_bench({ colorway: 'promenade-blue', length: 2.4 }), 3, -3, 0, 1, 1.15);
  const merged = mergeDecemberGroup(group);
  scene.add(merged);
  W.december = { group: merged, visible, colliders, models: 12, tree: { x: -7, z: 10 } };
  try { window.__december = W.december; } catch (e) {}
  return group;
}
