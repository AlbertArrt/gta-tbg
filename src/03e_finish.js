// ======================= CAR FINISH: clearcoat paint + procedural sky env =======================
// Lightweight cube + PMREM, rebuilt only when time of day or weather shifts.
// Body paint and glass share one vertex-coloured mesh, so both pick up the same
// sky/horizon reflection. Wheels stay rubber-dark with a weaker env.
const CARLOOK = {
  cube: null, rt: null, pmrem: null, key: '',
  paint: null, wheel: null, proxy: null,
  faces: null, size: 64,
};

function carLookClamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function carLookMix(a, b, t) { return a + (b - a) * t; }

function carLookPal(day, dusk, night) {
  const dn = typeof G !== 'undefined' && G.dayness !== undefined ? G.dayness : 1;
  const du = typeof G !== 'undefined' && G.duskness !== undefined ? G.duskness : 0;
  const c = new THREE.Color(night).lerp(new THREE.Color(day), dn);
  c.lerp(new THREE.Color(dusk), du * 0.75);
  return c;
}

function carLookWx() {
  if (typeof WX === 'undefined' || !WX.cur) return { wet: 0, snow: 0, fog: 0 };
  return { wet: WX.cur.wet || 0, snow: WX.cur.snow || 0, fog: WX.cur.fog || 0 };
}

function carLookKey() {
  const dn = typeof G !== 'undefined' && G.dayness !== undefined ? G.dayness : 1;
  const du = typeof G !== 'undefined' && G.duskness !== undefined ? G.duskness : 0;
  const wx = carLookWx();
  const sd = (typeof G !== 'undefined' && G.sunDir) ? G.sunDir : { x: 0.3, y: 0.8, z: 0.4 };
  return [dn.toFixed(2), du.toFixed(2), wx.wet.toFixed(2), wx.snow.toFixed(2), wx.fog.toFixed(2), sd.x.toFixed(2), sd.y.toFixed(2)].join('|');
}

function carLookFaceDir(face, sc, tc, out) {
  if (face === 0) { out[0] = 1; out[1] = -tc; out[2] = -sc; }
  else if (face === 1) { out[0] = -1; out[1] = -tc; out[2] = sc; }
  else if (face === 2) { out[0] = sc; out[1] = 1; out[2] = tc; }
  else if (face === 3) { out[0] = sc; out[1] = -1; out[2] = -tc; }
  else if (face === 4) { out[0] = sc; out[1] = -tc; out[2] = 1; }
  else { out[0] = -sc; out[1] = -tc; out[2] = -1; }
  const L = Math.hypot(out[0], out[1], out[2]) || 1;
  out[0] /= L; out[1] /= L; out[2] /= L;
}

function carLookSkyRGB(dx, dy, dz, skyTop, skyBot, ground, sunDir, sunCol, night, wx) {
  const t = carLookClamp(dy * 1.15 + 0.08, 0, 1);
  let r = carLookMix(skyBot.r, skyTop.r, Math.pow(t, 0.85));
  let g = carLookMix(skyBot.g, skyTop.g, Math.pow(t, 0.85));
  let b = carLookMix(skyBot.b, skyTop.b, Math.pow(t, 0.85));
  const hz = carLookClamp((0.42 - dy) / 0.44, 0, 1);
  const hzR = carLookMix(0.90, skyBot.r, night), hzG = carLookMix(0.94, skyBot.g, night), hzB = carLookMix(0.86, skyBot.b, night);
  r = carLookMix(r, hzR, hz * 0.55); g = carLookMix(g, hzG, hz * 0.55); b = carLookMix(b, hzB, hz * 0.55);
  if (dy < 0.02) {
    const gk = carLookClamp((-dy + 0.02) / 0.55, 0, 1);
    r = carLookMix(r, ground.r, gk); g = carLookMix(g, ground.g, gk); b = carLookMix(b, ground.b, gk);
  }
  const sl = Math.hypot(sunDir.x, sunDir.y, sunDir.z) || 1;
  const sx = sunDir.x / sl, sy = sunDir.y / sl, sz = sunDir.z / sl;
  const nd = carLookClamp(dx * sx + dy * sy + dz * sz, 0, 1);
  const ang = Math.acos(nd);
  const disk = carLookClamp((0.09 - ang) / 0.07, 0, 1);
  const glow = Math.pow(nd, 18) * 0.55;
  r += sunCol.r * (disk * 1.15 + glow);
  g += sunCol.g * (disk * 1.15 + glow);
  b += sunCol.b * (disk * 1.15 + glow);
  if (wx.fog > 0.02) {
    const fr = carLookMix(r, 0.62, wx.fog * 0.55), fg = carLookMix(g, 0.66, wx.fog * 0.55), fb = carLookMix(b, 0.70, wx.fog * 0.55);
    r = fr; g = fg; b = fb;
  }
  if (wx.wet > 0.02) {
    r *= 1 - wx.wet * 0.12; g *= 1 - wx.wet * 0.08; b *= 1 - wx.wet * 0.02;
  }
  if (wx.snow > 0.02 && dy < 0.15) {
    r = carLookMix(r, 0.86, wx.snow * 0.55); g = carLookMix(g, 0.89, wx.snow * 0.55); b = carLookMix(b, 0.93, wx.snow * 0.55);
  }
  return [carLookClamp(r, 0, 1.6), carLookClamp(g, 0, 1.6), carLookClamp(b, 0, 1.6)];
}

function carLookBuildCube() {
  const N = CARLOOK.size;
  if (!CARLOOK.faces) {
    CARLOOK.faces = [];
    for (let i = 0; i < 6; i++) {
      const cv = document.createElement('canvas'); cv.width = N; cv.height = N;
      CARLOOK.faces.push(cv);
    }
  }
  const skyTop = carLookPal(TOON ? '#6fb7ff' : '#3f7fc4', '#16294d', '#050b18');
  const skyBot = carLookPal(TOON ? '#d8f0ff' : '#cfe0ee', '#e08a52', '#14223a');
  const ground = carLookPal(TOON ? '#6d8a48' : '#6f7a5a', '#6b5138', '#242b38');
  const sunCol = carLookPal('#fff1c8', '#ff9e57', '#9fb3d9');
  const night = typeof G !== 'undefined' && G.dayness !== undefined ? 1 - G.dayness : 0;
  const sunDir = (typeof G !== 'undefined' && G.sunDir) ? G.sunDir : { x: 0.35, y: 0.78, z: 0.42 };
  const wx = carLookWx();
  const dir = [0, 0, 0];
  for (let f = 0; f < 6; f++) {
    const ctx = CARLOOK.faces[f].getContext('2d');
    const img = ctx.createImageData(N, N);
    const d = img.data;
    for (let y = 0; y < N; y++) {
      const tc = (y + 0.5) / N * 2 - 1;
      for (let x = 0; x < N; x++) {
        const sc = (x + 0.5) / N * 2 - 1;
        carLookFaceDir(f, sc, tc, dir);
        const rgb = carLookSkyRGB(dir[0], dir[1], dir[2], skyTop, skyBot, ground, sunDir, sunCol, night, wx);
        const i = (y * N + x) * 4;
        d[i] = Math.round(Math.min(1, rgb[0]) * 255);
        d[i + 1] = Math.round(Math.min(1, rgb[1]) * 255);
        d[i + 2] = Math.round(Math.min(1, rgb[2]) * 255);
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  if (!CARLOOK.cube) {
    CARLOOK.cube = new THREE.CubeTexture(CARLOOK.faces);
    CARLOOK.cube.colorSpace = THREE.SRGBColorSpace;
    CARLOOK.cube.minFilter = THREE.LinearFilter;
    CARLOOK.cube.magFilter = THREE.LinearFilter;
  }
  CARLOOK.cube.needsUpdate = true;
  return CARLOOK.cube;
}

function carLookBindEnv(tex) {
  const apply = (m, reflectivity) => {
    if (!m) return;
    m.envMap = tex;
    m.reflectivity = reflectivity;
    m.needsUpdate = true;
  };
  apply(CARLOOK.paint, TOON ? 0.46 : 0.42);
  apply(CARLOOK.wheel, 0.14);
  apply(CARLOOK.proxy, TOON ? 0.34 : 0.30);
}

function initCarLook() {
  if (!renderer) return;
  updateCarLook(true);
}

function updateCarLook(force) {
  if (!renderer) return;
  const key = carLookKey();
  if (!force && key === CARLOOK.key && CARLOOK.cube) return;
  CARLOOK.key = key;
  // Phong samples a cube map directly. A 64px procedural sky is cheap to rebuild
  // when dayness, dusk, sun or weather changes, and needs no PMREM pass.
  const cube = carLookBuildCube();
  carLookBindEnv(cube);
}

function carMarkGlass(geo) {
  if (!geo || !geo.attributes || !geo.attributes.color) return geo;
  const col = geo.attributes.color;
  const tags = geo.userData && geo.userData.tags;
  const mark = new Float32Array(col.count);
  for (let i = 0; i < col.count; i++) {
    const tag = tags ? tags[i] : 0;
    if (tag === 1 || tag === 2) continue;
    const r = col.getX(i), g = col.getY(i), b = col.getZ(i);
    // Szyba jest niebieskawa i nie jest lakierem (tag 1) ani pasem (tag 2).
    if (b > r + 0.04 && b >= g * 0.9 && b - Math.min(r, g) > 0.05) mark[i] = 1;
  }
  geo.setAttribute('aGlass', new THREE.BufferAttribute(mark, 1));
  return geo;
}

function carLookClearcoat(mat, tight) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlass;\nvarying float vGlass;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlass = aGlass;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlass;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {
        float ccNdv = saturate(dot(geometryNormal, geometryViewDir));
        float ccFres = 0.04 + 0.96 * pow(1.0 - ccNdv, 3.6);
        float ccSpec = pow(ccNdv, ${tight ? '42.0' : '16.0'});
        float coat = mix(1.0, 0.35, vGlass);
        reflectedLight.directSpecular += vec3(0.16, 0.18, 0.22) * ccFres * coat;
        reflectedLight.directSpecular += vec3(0.62, 0.64, 0.66) * ccSpec * 0.22 * coat;
      }`)
      .replace('#include <envmap_fragment>', `#ifdef USE_ENVMAP
        vec3 carCam = normalize(vWorldPosition - cameraPosition);
        vec3 carN = inverseTransformDirection(normal, viewMatrix);
        vec3 carR = reflect(carCam, carN);
        vec4 carEnv = textureCube(envMap, vec3(flipEnvMap * carR.x, carR.yz));
        float carFres = pow(1.0 - saturate(dot(normal, geometryViewDir)), 2.4);
        float carRefl = mix(reflectivity * (0.72 + 0.55 * carFres), 0.58, vGlass);
        outgoingLight = mix(outgoingLight, carEnv.xyz, clamp(specularStrength * carRefl, 0.0, 0.78));
        if (vGlass > 0.5) {
          vec3 glassKeep = diffuseColor.rgb * 1.35 + carEnv.xyz * 0.22;
          outgoingLight = mix(outgoingLight, glassKeep, 0.42);
        }
      #endif`);
  };
  mat.customProgramCacheKey = () => 'carCoatGlass' + (tight ? 'T' : 'S');
  mat.userData.clearcoat = 1;
}

function carPaintMat() {
  if (CARLOOK.paint) return CARLOOK.paint;
  // Phong keeps the game's existing light intensities; Physical/Standard would
  // go dark because the rest of the scene is tuned for toon/Lambert lighting.
  CARLOOK.paint = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    vertexColors: true,
    shininess: 128,
    specular: 0xa8b4c4,
    reflectivity: TOON ? 0.46 : 0.42,
    combine: THREE.MixOperation,
  });
  carLookClearcoat(CARLOOK.paint, true);
  if (CARLOOK.rt) carLookBindEnv(CARLOOK.rt.texture);
  return CARLOOK.paint;
}

function carWheelMat() {
  if (CARLOOK.wheel) return CARLOOK.wheel;
  CARLOOK.wheel = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    vertexColors: true,
    shininess: 28,
    specular: 0x2a2a2a,
    reflectivity: 0.18,
    combine: THREE.MixOperation,
  });
  if (CARLOOK.rt) carLookBindEnv(CARLOOK.rt.texture);
  return CARLOOK.wheel;
}

function carProxyMat() {
  if (CARLOOK.proxy) return CARLOOK.proxy;
  CARLOOK.proxy = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    shininess: 96,
    specular: 0x8a96a6,
    reflectivity: TOON ? 0.34 : 0.30,
    combine: THREE.MixOperation,
  });
  carLookClearcoat(CARLOOK.proxy, false);
  if (CARLOOK.rt) carLookBindEnv(CARLOOK.rt.texture);
  return CARLOOK.proxy;
}

function carMat() { return carPaintMat(); }

try {
  window.__carLook = {
    get key() { return CARLOOK.key; },
    get hasEnv() { return !!(CARLOOK.cube); },
    get paint() {
      const m = CARLOOK.paint;
      return m ? { type: m.type, clearcoat: m.userData.clearcoat || 0, shininess: m.shininess, reflectivity: m.reflectivity, env: !!m.envMap } : null;
    },
  };
} catch (e) { /* brak window */ }
