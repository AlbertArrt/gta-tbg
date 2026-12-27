// ======================= Kenney bodies + city bus =======================
function lampMats(c) {
  c.headMat = mkMat({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.2 });
  c.tailMat = mkMat({ color: 0x990000, emissive: 0xff1010, emissiveIntensity: 0.3 });
}
function addLamps(c, heads, tails) {
  const B = c.body;
  B.add(new THREE.Mesh(mergeBoxes(heads.map((h) => [...h, '#ffffff'])), c.headMat));
  B.add(new THREE.Mesh(mergeBoxes(tails.map((h) => [...h, '#ffffff'])), c.tailMat));
}
function addWheels(c, wr, pairs, ww) {
  c.wr = wr;
  const WW = ww || Math.max(0.18, wr * 0.62);
  const key = wr + '_' + WW + '_' + TOON + '_0';
  Car.wheelGeo = Car.wheelGeo || {};
  if (!Car.wheelGeo[key]) Car.wheelGeo[key] = wheelGeometry(wr, WW, false);
  c.wheels = [];
  for (const [wx, wz] of pairs) {
    const pv = new THREE.Group(); pv.position.set(wx, wr, wz); c.g.add(pv);
    const w = new THREE.Mesh(Car.wheelGeo[key], carWheelMat()); w.castShadow = true; pv.add(w);
    c.wheels.push({ pv, w, front: wz > 0 });
  }
}
// Baked KIT wheel nodes sit at x = ±0.384, while the fenders are ~0.83 m out,
// so the tires hid under the floor. Track, radius, and width below come from
// each body's wheel-arch lip: outer fender X, arch crown Y, and axle Z.
const KIT_TRACK = {
  khatch:     { outer: 0.832, ww: 0.24, wr: 0.372 },
  ksedan:     { outer: 0.828, ww: 0.25, wr: 0.372 },
  kvan:       { outer: 0.832, ww: 0.26, wr: 0.372 },
  kpickup:    { outer: 0.834, ww: 0.26, wr: 0.372 },
  ktruck:     { outer: 0.834, ww: 0.26, wr: 0.372 },
  ktaxi:      { outer: 0.832, ww: 0.26, wr: 0.372 },
  kpolice:    { outer: 0.832, ww: 0.25, wr: 0.372 },
  kambulance: { outer: 0.812, ww: 0.25, wr: 0.368 },
};
function kitWheelFit(model) {
  const K = KIT[model];
  if (!K) return null;
  if (K.wheelFit) return K.wheelFit;
  const spec = KIT_TRACK[model];
  if (!spec) return { wr: K.wr, ww: Math.max(0.18, K.wr * 0.62), wp: K.wp };
  const zf = Math.max(...K.wp.map((p) => p[1]));
  const zr = Math.min(...K.wp.map((p) => p[1]));
  // Outer face sits just inside the fender lip so the tire fills the arch
  // and the front wheel can steer without cutting through the body.
  const wx = +(spec.outer - spec.ww * 0.5 - 0.016).toFixed(3);
  K.wr = spec.wr;
  K.wp = [[-wx, zf], [wx, zf], [-wx, zr], [wx, zr]];
  K.wheelFit = { wr: spec.wr, ww: spec.ww, wp: K.wp };
  return K.wheelFit;
}
function buildKitBody(c, color) {
  const K = KIT[c.model];
  const B = c.body;
  c.offs = K.offs.slice(); c.rad = K.rad; c.bus = false;
  if (c.model === 'ktaxi') color = 0xf6c431;
  else if (c.model === 'kpolice') color = 0xf4f6fa;
  else if (c.model === 'kambulance') color = 0xf4f1ea;
  c.color = color;
  c.geo = kitMesh(c.model, color);
  if (typeof carMarkGlass === 'function') carMarkGlass(c.geo);
  const bm = new THREE.Mesh(c.geo, carMat()); bm.castShadow = true; B.add(bm); c.bodyMesh = bm;
  if (TOON) { c.hull = new THREE.Mesh(c.geo, hullMats().norm); B.add(c.hull); }
  lampMats(c);
  const hy = Math.min(K.h * 0.45, 0.9), hz = K.len * 0.47, wx = K.wid * 0.28;
  addLamps(c,
    [[0.22, 0.12, 0.05, -wx, hy, hz], [0.22, 0.12, 0.05, wx, hy, hz]],
    [[0.24, 0.14, 0.05, -wx, hy, -hz], [0.24, 0.14, 0.05, wx, hy, -hz]]);
  if (c.model === 'kpolice') {
    c.lbR = new THREE.MeshBasicMaterial({ color: 0x661111 }); c.lbB = new THREE.MeshBasicMaterial({ color: 0x112266 });
    const y = K.h + 0.04;
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.26), c.lbR); r.position.set(-0.18, y, 0); B.add(r);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.26), c.lbB); b2.position.set(0.18, y, 0); B.add(b2);
  } else if (c.model === 'ktaxi') {
    const signGeo = mergeBoxes([[0.42, 0.14, 0.16, 0, K.h + 0.06, 0, '#f6c431', 2]]);
    if (typeof carMarkGlass === 'function') carMarkGlass(signGeo);
    const sign = new THREE.Mesh(signGeo, carMat());
    if (TOON) sign.add(new THREE.Mesh(sign.geometry, hullMats().small));
    B.add(sign);
  } else if (c.model === 'kambulance') {
    const crossGeo = mergeBoxes([[0.46, 0.08, 0.14, 0, K.h + 0.02, 0, '#e8503a', 2], [0.14, 0.08, 0.46, 0, K.h + 0.02, 0, '#e8503a', 2]]);
    if (typeof carMarkGlass === 'function') carMarkGlass(crossGeo);
    B.add(new THREE.Mesh(crossGeo, carMat()));
  }
  const fit = kitWheelFit(c.model);
  addWheels(c, fit.wr, fit.wp, fit.ww);
}
function buildBusBody(c, color) {
  c.bus = true; c.offs = [-3.3, -1.15, 1.15, 3.3]; c.rad = 1.22;
  const B = c.body, DK = '#2a211c', GL = TOON ? '#41678c' : '#223344';
  const specs = [
    [2.35, 1.05, 8.2, 0, 1.02, 0, color, 1],
    [2.22, 0.85, 7.15, 0, 1.88, -0.2, GL],
    [2.4, 0.26, 8.28, 0, 2.42, -0.05, color, 1],
    [1.7, 0.2, 0.08, 0, 2.54, 3.9, '#f6c431', 2],
    [0.06, 1.45, 0.95, 1.18, 1.14, 1.45, '#3a322c'],
    [0.06, 1.45, 0.95, 1.18, 1.14, 2.55, '#3a322c'],
    [2.42, 0.2, 0.16, 0, 0.42, 4.14, DK],
    [2.42, 0.2, 0.16, 0, 0.42, -4.14, DK],
    [2.38, 0.12, 8.22, 0, 0.82, 0, '#f4f1ea', 2],
  ];
  c.geo = mergeBoxes(specs);
  if (typeof carMarkGlass === 'function') carMarkGlass(c.geo);
  const bm = new THREE.Mesh(c.geo, carMat()); bm.castShadow = true; B.add(bm); c.bodyMesh = bm;
  if (TOON) { c.hull = new THREE.Mesh(c.geo, hullMats().box); B.add(c.hull); }
  lampMats(c);
  addLamps(c,
    [[0.28, 0.16, 0.06, -0.7, 0.7, 4.18], [0.28, 0.16, 0.06, 0.7, 0.7, 4.18]],
    [[0.32, 0.18, 0.06, -0.72, 0.82, -4.18], [0.32, 0.18, 0.06, 0.72, 0.82, -4.18]]);
  addWheels(c, 0.46, [[-1.02, 2.65], [1.02, 2.65], [-1.02, -2.5], [1.02, -2.5]]);
}
