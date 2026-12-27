// ======================= PBR ROADS, WETNESS, STREET LAMPS =======================
// Original procedural maps: one height field per surface, then colour (sRGB),
// world-up normals, and roughness. Macro noise breaks tiling. Rain uses the
// existing WX wetness: damp asphalt stays bumpy, puddles flatten to a mirror.
const PBR = {
  ASPHALT_SCALE: 5.4,
  WALK_SCALE: 2.6,
  PAVE_SCALE: 2.4,
  MACRO_SCALE: 42.0,
  MACRO_AMT: 0.16,
  WET_DARKEN: 0.46,
  WALK_WET_DARKEN: 0.28,
  PUDDLE_SCALE: 13.5,
  PUDDLE_CUT: 0.58,
  PUDDLE_SOFT: 0.16,
  PUDDLE_ROUGH: 0.038,
  DAMP_ROUGH: 0.42,
  DRY_ROUGH_ASPHALT: 0.86,
  DRY_ROUGH_WALK: 0.78,
  SPEC_DRY: 0.018,
  SPEC_DAMP: 0.12,
  SPEC_PUDDLE: 0.92,
  ENV_PUDDLE: 0.78,
  TEX: 256,
  LAMP_H: 5.35,
  LAMP_STEP: { low: 36, med: 30, high: 24 },
  LAMP_DRAW: { low: 36, med: 64, high: 96 },
  LAMP_CAP: 20000,
  POINT_N: 8,
  POINT_RANGE: 72,
  POINT_KEEP: 88,
  POINT_I: 22,
  HEAD_EMI: 2.55,
  VOL_N: 14,
};

const PBRU = {
  uWet: { value: 0 },
  uSnow: { value: 0 },
  uDay: { value: 1 },
  uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.4) },
  uSunCol: { value: new THREE.Color(1, 0.96, 0.88) },
  uEnv: { value: null },
  uLampPos: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  uLampCol: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()] },
  uLampN: { value: 0 },
};

const LAMPS = { list: [], poles: null, heads: null, lights: [], slot: [], fade: [], built: false };

function pbrClamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function pbrMix(a, b, t) { return a + (b - a) * t; }
function pbrHash(ix, iy, seed) {
  let n = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function pbrFade(t) { return t * t * (3 - 2 * t); }
function pbrNoise(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = pbrFade(x - x0), fy = pbrFade(y - y0);
  const v00 = pbrHash(x0, y0, seed), v10 = pbrHash(x0 + 1, y0, seed);
  const v01 = pbrHash(x0, y0 + 1, seed), v11 = pbrHash(x0 + 1, y0 + 1, seed);
  return pbrMix(pbrMix(v00, v10, fx), pbrMix(v01, v11, fx), fy);
}
function pbrFbm(x, y, seed, oct) {
  let a = 0, w = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { a += w * pbrNoise(x * f, y * f, seed + i * 19); n += w; w *= 0.5; f *= 2.03; }
  return a / n;
}
function pbrWrap(i, s) { return (i % s + s) % s; }
function pbrWorley(x, y, cells, seed) {
  const gx = x * cells, gy = y * cells;
  const ix = Math.floor(gx), iy = Math.floor(gy);
  let best = 9;
  for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
    const cx = ix + ox, cy = iy + oy;
    const wx = pbrWrap(cx, cells), wy = pbrWrap(cy, cells);
    const px = cx + pbrHash(wx, wy, seed), py = cy + pbrHash(wx, wy, seed + 7);
    const dx = gx - px, dy = gy - py;
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function pbrMakeMaps(kind) {
  const S = PBR.TEX;
  const h = new Float32Array(S * S);
  const seed = kind === 'asphalt' ? 91 : kind === 'pave' ? 44 : 17;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    let ht;
    if (kind === 'asphalt') {
      const agg = 1 - pbrClamp(pbrWorley(u, v, 18, seed) * 1.55, 0, 1);
      const grit = pbrFbm(u * 22, v * 22, seed + 3, 4);
      const crackN = pbrFbm(u * 3.4, v * 3.4, seed + 11, 4);
      const crack = pbrClamp((0.46 - Math.abs(crackN - 0.5) * 2.1) * 3.2, 0, 1);
      ht = 0.46 + agg * 0.28 + grit * 0.16 - crack * 0.34;
    } else if (kind === 'pave') {
      const tiles = 8;
      const tx = u * tiles, ty = v * tiles;
      const fx = tx - Math.floor(tx), fy = ty - Math.floor(ty);
      const seam = Math.min(fx, 1 - fx, fy, 1 - fy);
      const grout = 1 - pbrClamp(seam / 0.07, 0, 1);
      const chip = pbrFbm(u * 16, v * 16, seed, 3);
      ht = 0.62 + chip * 0.12 - grout * 0.42;
    } else {
      const slabs = 4;
      const sx = u * slabs, sy = v * slabs;
      const fx = sx - Math.floor(sx), fy = sy - Math.floor(sy);
      const seam = Math.min(fx, 1 - fx, fy, 1 - fy);
      const joint = 1 - pbrClamp(seam / 0.045, 0, 1);
      const wear = pbrFbm(u * 9, v * 9, seed + 5, 4);
      const grit = pbrFbm(u * 28, v * 28, seed + 8, 3);
      ht = 0.58 + wear * 0.1 + grit * 0.08 - joint * 0.38;
    }
    h[y * S + x] = pbrClamp(ht, 0, 1);
  }
  const col = new Uint8Array(S * S * 4);
  const nrm = new Uint8Array(S * S * 4);
  const rgh = new Uint8Array(S * S * 4);
  const at = (x, y) => h[pbrWrap(y, S) * S + pbrWrap(x, S)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, ht = h[i];
    const dx = at(x + 1, y) - at(x - 1, y);
    const dz = at(x, y + 1) - at(x, y - 1);
    let nx = -dx * (kind === 'asphalt' ? 1.55 : 2.4);
    let nz = -dz * (kind === 'asphalt' ? 1.55 : 2.4);
    let ny = 1;
    const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      let r, g, b, rough;
    if (kind === 'asphalt') {
      const shade = 0.78 + ht * 0.22;
      r = shade * 0.98; g = shade * 0.99; b = shade * 1.02;
      rough = pbrClamp(0.94 - ht * 0.12, 0.72, 0.97);
    } else if (kind === 'pave') {
      const shade = 0.82 + ht * 0.18;
      r = shade * 1.01; g = shade * 0.995; b = shade * 0.96;
      rough = pbrClamp(0.86 - ht * 0.12, 0.62, 0.94);
    } else {
      const shade = 0.84 + ht * 0.16;
      r = shade * 1.005; g = shade * 0.998; b = shade * 0.98;
      rough = pbrClamp(0.84 - ht * 0.10, 0.60, 0.92);
    }
    col[i * 4] = Math.round(pbrClamp(r, 0, 1) * 255);
    col[i * 4 + 1] = Math.round(pbrClamp(g, 0, 1) * 255);
    col[i * 4 + 2] = Math.round(pbrClamp(b, 0, 1) * 255);
    col[i * 4 + 3] = 255;
    nrm[i * 4] = Math.round((nx * 0.5 + 0.5) * 255);
    nrm[i * 4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
    nrm[i * 4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    nrm[i * 4 + 3] = 255;
    const rq = Math.round(rough * 255);
    rgh[i * 4] = rq; rgh[i * 4 + 1] = rq; rgh[i * 4 + 2] = rq; rgh[i * 4 + 3] = 255;
  }
  const mk = (data, srgb) => {
    const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = srgb ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.generateMipmaps = !!srgb;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    t.anisotropy = 4;
    return t;
  };
  return { color: mk(col, true), normal: mk(nrm, false), rough: mk(rgh, false) };
}

function pbrEnsureMaps() {
  if (PBR.asphalt) return;
  PBR.asphalt = pbrMakeMaps('asphalt');
  PBR.walk = pbrMakeMaps('walk');
  PBR.pave = pbrMakeMaps('pave');
}

const PBR_PARS = `
uniform sampler2D uPbrCol; uniform sampler2D uPbrNrm; uniform sampler2D uPbrRgh;
uniform float uPbrScale; uniform float uPbrMacro; uniform float uPbrMacroAmt;
uniform float uDay;
uniform float uWetDark; uniform float uPuddleScale; uniform float uPuddleCut; uniform float uPuddleSoft;
uniform float uPuddleRough; uniform float uDampRough; uniform float uDryRough;
uniform float uSpecDry; uniform float uSpecDamp; uniform float uSpecPuddle; uniform float uEnvPuddle;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform samplerCube uEnv;
uniform vec3 uLampPos[8]; uniform vec3 uLampCol[8]; uniform int uLampN;
float pbrHash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pbrNoise2(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = pbrHash21(i), b = pbrHash21(i + vec2(1.0, 0.0)), c = pbrHash21(i + vec2(0.0, 1.0)), d = pbrHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float pbrFbm2(vec2 p){
  float a = 0.0, w = 0.5;
  for (int i = 0; i < 4; i++) { a += w * pbrNoise2(p); p = p * 2.07 + 13.1; w *= 0.5; }
  return a;
}
`;

function pbrPatchMat(mat, maps, scale, wetDark, dryRough) {
  if (!mat || mat.userData.pbrPatched) return;
  mat.userData.pbrPatched = true;
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
  mat.onBeforeCompile = (sh, renderer) => {
    if (prev) prev(sh, renderer);
    sh.uniforms.uPbrCol = { value: maps.color };
    sh.uniforms.uPbrNrm = { value: maps.normal };
    sh.uniforms.uPbrRgh = { value: maps.rough };
    sh.uniforms.uPbrScale = { value: scale };
    sh.uniforms.uPbrMacro = { value: PBR.MACRO_SCALE };
    sh.uniforms.uPbrMacroAmt = { value: PBR.MACRO_AMT };
    sh.uniforms.uPbrWet = PBRU.uWet;
    sh.uniforms.uPbrSnow = PBRU.uSnow;
    sh.uniforms.uDay = PBRU.uDay;
    sh.uniforms.uWetDark = { value: wetDark };
    sh.uniforms.uPuddleScale = { value: PBR.PUDDLE_SCALE };
    sh.uniforms.uPuddleCut = { value: PBR.PUDDLE_CUT };
    sh.uniforms.uPuddleSoft = { value: PBR.PUDDLE_SOFT };
    sh.uniforms.uPuddleRough = { value: PBR.PUDDLE_ROUGH };
    sh.uniforms.uDampRough = { value: PBR.DAMP_ROUGH };
    sh.uniforms.uDryRough = { value: dryRough };
    sh.uniforms.uSpecDry = { value: PBR.SPEC_DRY };
    sh.uniforms.uSpecDamp = { value: PBR.SPEC_DAMP };
    sh.uniforms.uSpecPuddle = { value: PBR.SPEC_PUDDLE };
    sh.uniforms.uEnvPuddle = { value: PBR.ENV_PUDDLE };
    sh.uniforms.uSunDir = PBRU.uSunDir;
    sh.uniforms.uSunCol = PBRU.uSunCol;
    sh.uniforms.uEnv = PBRU.uEnv;
    sh.uniforms.uLampPos = PBRU.uLampPos;
    sh.uniforms.uLampCol = PBRU.uLampCol;
    sh.uniforms.uLampN = PBRU.uLampN;
    if (!sh.vertexShader.includes('vPbrW')) {
      sh.vertexShader = 'varying vec3 vPbrW;\n' + sh.vertexShader;
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbrW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    }
    if (!sh.fragmentShader.includes('uPbrCol')) {
      sh.fragmentShader = 'varying vec3 vPbrW;\nuniform float uPbrWet;\nuniform float uPbrSnow;\n' + PBR_PARS + sh.fragmentShader;
    }
    const pbrBody = `
      vec2 pbrUv = vPbrW.xz / uPbrScale;
      vec3 pbrAlb = texture2D(uPbrCol, pbrUv).rgb;
      pbrNw = texture2D(uPbrNrm, pbrUv).xyz * 2.0 - 1.0;
      pbrR = texture2D(uPbrRgh, pbrUv).r;
      float macro = pbrFbm2(vPbrW.xz / uPbrMacro);
      pbrAlb *= mix(1.0 - uPbrMacroAmt, 1.0 + uPbrMacroAmt, macro);
      float puddleN = pbrFbm2(vPbrW.xz / uPuddleScale + vec2(macro * 1.7, macro * 0.9));
      puddle = smoothstep(uPuddleCut, uPuddleCut + uPuddleSoft, puddleN) * uPbrWet * (1.0 - uPbrSnow);
      damp = uPbrWet * (1.0 - puddle) * (1.0 - uPbrSnow);
      pbrAlb *= 1.0 - uWetDark * (damp * 0.72 + puddle);
      pbrAlb = mix(pbrAlb, pbrAlb * vec3(0.78, 0.82, 0.88), puddle * 0.55);
      pbrAlb = mix(pbrAlb, vec3(0.86, 0.89, 0.94), clamp(uPbrSnow, 0.0, 1.0) * 0.72);
      diffuseColor.rgb *= mix(vec3(1.0), pbrAlb, 0.72);
      pbrR = mix(pbrR, uDryRough, 0.35);
      pbrR = mix(pbrR, uDampRough, damp);
      pbrR = mix(pbrR, uPuddleRough, puddle);
      pbrNw = mix(pbrNw, vec3(0.0, 1.0, 0.0), puddle);
      pbrNw = mix(pbrNw, normalize(mix(pbrNw, vec3(0.0, 1.0, 0.0), 0.35)), damp * 0.45);
    `;
    if (sh.fragmentShader.includes('#include <color_fragment>')) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + pbrBody);
    } else if (sh.fragmentShader.includes('#include <map_fragment>')) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + pbrBody);
    }
    if (!sh.fragmentShader.includes('vec3 pbrNw')) {
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'void main() {\nvec3 pbrNw = vec3(0.0, 1.0, 0.0); float pbrR = 0.86; float puddle = 0.0; float damp = 0.0;');
    }
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', `
      #include <normal_fragment_begin>
      {
        vec3 pbrNv = normalize((viewMatrix * vec4(normalize(pbrNw), 0.0)).xyz);
        normal = normalize(mix(normal, pbrNv, 0.92));
      }
    `);
    const spec = `
      {
        vec3 Vw = normalize(cameraPosition - vPbrW);
        vec3 Nw = normalize(pbrNw);
        vec3 specAcc = vec3(0.0);
        float specK = mix(uSpecDry, uSpecDamp, damp);
        specK = mix(specK, uSpecPuddle, puddle);
        float shin = mix(18.0, 220.0, 1.0 - pbrR);
        vec3 Ls = normalize(uSunDir);
        vec3 Hs = normalize(Vw + Ls);
        float ndh = max(dot(Nw, Hs), 0.0);
        specAcc += uSunCol * pow(ndh, shin) * specK * (0.35 + 0.65 * uDay);
        vec3 Rw = reflect(-Vw, Nw);
        vec3 env = textureCube(uEnv, Rw).rgb;
        env = mix(env / 12.92, pow((env + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), env));
        specAcc += env * uEnvPuddle * puddle * (0.55 + 0.45 * (1.0 - uDay));
        specAcc += env * 0.08 * damp;
        for (int i = 0; i < 8; i++) {
          if (i >= uLampN) break;
          vec3 toL = uLampPos[i] - vPbrW;
          float dist = length(toL);
          vec3 Ll = toL / max(dist, 0.001);
          vec3 Hl = normalize(Vw + Ll);
          float att = 1.0 / (1.0 + dist * dist * 0.045);
          float ndhL = max(dot(Nw, Hl), 0.0);
          specAcc += uLampCol[i] * pow(ndhL, mix(24.0, 280.0, puddle)) * specK * att * 1.35;
        }
        gl_FragColor.rgb += specAcc * (1.0 - uPbrSnow * 0.85);
      }
    `;
    if (sh.fragmentShader.includes('#include <dithering_fragment>')) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', spec + '\n#include <dithering_fragment>');
    } else {
      sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', spec + '\n#include <fog_fragment>');
    }
  };
  mat.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|pbrRoad4';
  mat.needsUpdate = true;
}

function pbrPatchGround() {
  if (!W.mats) return;
  pbrEnsureMaps();
  if (W.mats.road) pbrPatchMat(W.mats.road, PBR.asphalt, PBR.ASPHALT_SCALE, PBR.WET_DARKEN, PBR.DRY_ROUGH_ASPHALT);
  if (W.mats.walk) pbrPatchMat(W.mats.walk, PBR.walk, PBR.WALK_SCALE, PBR.WALK_WET_DARKEN, PBR.DRY_ROUGH_WALK);
  if (W.mats.pave) pbrPatchMat(W.mats.pave, PBR.pave, PBR.PAVE_SCALE, PBR.WALK_WET_DARKEN, PBR.DRY_ROUGH_WALK);
}

function lampBlocked(x, z) {
  if (typeof insideBuilding === 'function' && insideBuilding(x, z, 0.28)) return true;
  if (typeof inWater === 'function' && inWater(x, z)) return true;
  if (typeof nearRoad === 'function' && nearRoad(x, z, -0.35)) return true;
  return false;
}

function buildStreetLamps(scene) {
  if (LAMPS.built || !W.roads || !scene) return;
  LAMPS.built = true;
  const q = (typeof settings !== 'undefined' && settings.quality) || 'med';
  const step = PBR.LAMP_STEP[q] || 34;
  const cap = PBR.LAMP_CAP;
  const keep = new Set(['residential', 'tertiary', 'secondary', 'primary', 'trunk', 'living_street', 'unclassified']);
  const spots = [];
  for (const r of W.roads) {
    if (spots.length >= cap) break;
    if (!keep.has(r.type) || r.bridge) continue;
    const pts = r.pts;
    for (let i = 0; i < pts.length - 2 && spots.length < cap; i += 2) {
      const x1 = pts[i], z1 = pts[i + 1], x2 = pts[i + 2], z2 = pts[i + 3];
      const len = Math.hypot(x2 - x1, z2 - z1); if (len < 10) continue;
      const dx = (x2 - x1) / len, dz = (z2 - z1) / len, nx = -dz, nz = dx;
      for (let t = 8; t < len - 6 && spots.length < cap; t += step) {
        for (const sg of [1, -1]) {
          if (spots.length >= cap) break;
          const o = sg * (r.width / 2 + 1.15);
          const x = x1 + dx * t + nx * o, z = z1 + dz * t + nz * o;
          if (lampBlocked(x, z)) continue;
          spots.push([x, z, Math.atan2(dx, dz), sg]);
        }
      }
    }
  }
  if (!spots.length) return;
  LAMPS.spots = spots;
  LAMPS.drawN = PBR.LAMP_DRAW[q] || 64;
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, PBR.LAMP_H, 6);
  poleGeo.translate(0, PBR.LAMP_H * 0.5, 0);
  const armGeo = new THREE.BoxGeometry(0.08, 0.08, 1.15);
  armGeo.translate(0, PBR.LAMP_H - 0.08, 0.48);
  const poleMerged = mergeLampParts(poleGeo, armGeo);
  const headGeo = new THREE.SphereGeometry(0.18, 8, 6);
  headGeo.scale(1.15, 0.72, 1.35);
  headGeo.translate(0, PBR.LAMP_H - 0.22, 0.98);
  const poleMat = typeof mkMat === 'function' ? mkMat({ color: 0x3a342c }) : new THREE.MeshLambertMaterial({ color: 0x3a342c });
  const headMat = typeof mkMat === 'function'
    ? mkMat({ color: 0xffe2b0, emissive: 0xffc888, emissiveIntensity: 0.15 })
    : new THREE.MeshLambertMaterial({ color: 0xffe2b0, emissive: 0xffc888, emissiveIntensity: 0.15 });
  const poles = new THREE.InstancedMesh(poleMerged, poleMat, LAMPS.drawN);
  const heads = new THREE.InstancedMesh(headGeo, headMat, LAMPS.drawN);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  spots.forEach((it) => {
    const yaw = it[2] + (it[3] < 0 ? Math.PI : 0);
    const hx = it[0] + Math.sin(yaw) * 0.98;
    const hz = it[1] + Math.cos(yaw) * 0.98;
    LAMPS.list.push({ x: hx, y: PBR.LAMP_H - 0.22, z: hz, px: it[0], pz: it[1], yaw });
  });
  for (let i = 0; i < LAMPS.drawN; i++) { poles.setMatrixAt(i, zero); heads.setMatrixAt(i, zero); }
  poles.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
  poles.count = 0; heads.count = 0;
  poles.frustumCulled = false; heads.frustumCulled = false;
  poles.castShadow = false; heads.castShadow = false;
  scene.add(poles); scene.add(heads);
  LAMPS.poles = poles; LAMPS.heads = heads; LAMPS.headMat = headMat;
  for (let i = 0; i < PBR.POINT_N; i++) {
    const lite = new THREE.PointLight(0xffc48a, 0, PBR.POINT_RANGE, 2);
    lite.castShadow = false; scene.add(lite);
    LAMPS.lights.push(lite); LAMPS.slot.push(-1); LAMPS.fade.push(0);
  }
}

function mergeLampParts(a, b) {
  const ga = a.toNonIndexed(), gb = b.toNonIndexed();
  const pa = ga.attributes.position, pb = gb.attributes.position;
  const na = ga.attributes.normal, nb = gb.attributes.normal;
  const P = new Float32Array((pa.count + pb.count) * 3);
  const N = new Float32Array((na.count + nb.count) * 3);
  P.set(pa.array, 0); P.set(pb.array, pa.array.length);
  N.set(na.array, 0); N.set(nb.array, na.array.length);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.computeBoundingSphere();
  return g;
}

function refreshLampMeshes(ranked) {
  if (!LAMPS.poles || !LAMPS.heads) return;
  const m4 = LAMPS._m4 || (LAMPS._m4 = new THREE.Matrix4());
  const qn = LAMPS._q || (LAMPS._q = new THREE.Quaternion());
  const p = LAMPS._p || (LAMPS._p = new THREE.Vector3());
  const s = LAMPS._s || (LAMPS._s = new THREE.Vector3(1, 1, 1));
  const up = LAMPS._up || (LAMPS._up = new THREE.Vector3(0, 1, 0));
  const n = Math.min(LAMPS.drawN, ranked.length);
  for (let i = 0; i < n; i++) {
    const L = LAMPS.list[ranked[i][1]];
    p.set(L.px, 0, L.pz); qn.setFromAxisAngle(up, L.yaw);
    m4.compose(p, qn, s);
    LAMPS.poles.setMatrixAt(i, m4); LAMPS.heads.setMatrixAt(i, m4);
  }
  LAMPS.poles.count = n; LAMPS.heads.count = n;
  LAMPS.poles.instanceMatrix.needsUpdate = true;
  LAMPS.heads.instanceMatrix.needsUpdate = true;
}

function lampNightK() {
  const dn = typeof G !== 'undefined' && G.dayness !== undefined ? G.dayness : 1;
  const du = typeof G !== 'undefined' && G.duskness !== undefined ? G.duskness : 0;
  return pbrClamp((1 - dn) * 0.92 + du * 0.35, 0, 1);
}

function updateStreetLamps(dt) {
  if (!LAMPS.built) return;
  const night = lampNightK();
  if (LAMPS.headMat) LAMPS.headMat.emissiveIntensity = 0.12 + night * PBR.HEAD_EMI;
  const cx = typeof camera !== 'undefined' && camera ? camera.position.x : 0;
  const cz = typeof camera !== 'undefined' && camera ? camera.position.z : 0;
  const ranked = [];
  for (let i = 0; i < LAMPS.list.length; i++) {
    const L = LAMPS.list[i];
    const d = Math.hypot(L.x - cx, L.z - cz);
    if (d < 170) ranked.push([d, i]);
  }
  ranked.sort((a, b) => a[0] - b[0]);
  LAMPS.near = ranked.slice(0, PBR.VOL_N).map((r) => r[1]);
  refreshLampMeshes(ranked);
  const used = new Set();
  for (let s = 0; s < LAMPS.lights.length; s++) {
    const id = LAMPS.slot[s];
    if (id >= 0) {
      const L = LAMPS.list[id];
      const d = Math.hypot(L.x - cx, L.z - cz);
      if (d < PBR.POINT_KEEP && night > 0.04) used.add(id);
      else LAMPS.slot[s] = -1;
    }
  }
  for (let s = 0; s < LAMPS.lights.length; s++) {
    if (LAMPS.slot[s] >= 0) continue;
    for (let k = 0; k < ranked.length; k++) {
      const id = ranked[k][1];
      if (used.has(id) || ranked[k][0] > PBR.POINT_RANGE) continue;
      LAMPS.slot[s] = id; used.add(id); break;
    }
  }
  const kFade = Math.min(1, (dt || 0.016) * 3.4);
  PBRU.uLampN.value = 0;
  for (let s = 0; s < LAMPS.lights.length; s++) {
    const lite = LAMPS.lights[s];
    const id = LAMPS.slot[s];
    let target = 0;
    if (id >= 0 && night > 0.04) {
      const L = LAMPS.list[id];
      const d = Math.hypot(L.x - cx, L.z - cz);
      const distFade = pbrClamp(1 - (d - 8) / (PBR.POINT_RANGE - 8), 0, 1);
      target = PBR.POINT_I * night * distFade * distFade;
      lite.position.set(L.x, L.y, L.z);
      if (s < 8) {
        PBRU.uLampPos.value[s].set(L.x, L.y, L.z);
        PBRU.uLampCol.value[s].setRGB(1.0, 0.78, 0.52).multiplyScalar(0.55 + night * 0.7);
        PBRU.uLampN.value = s + 1;
      }
    }
    LAMPS.fade[s] += (target - LAMPS.fade[s]) * kFade;
    lite.intensity = LAMPS.fade[s];
    lite.visible = LAMPS.fade[s] > 0.04;
  }
}

function pbrTick(dt) {
  if (typeof WX !== 'undefined' && WX.cur) {
    PBRU.uWet.value = WX.cur.wet || 0;
    PBRU.uSnow.value = WX.cur.snow || 0;
  }
  if (typeof G !== 'undefined') {
    PBRU.uDay.value = G.dayness === undefined ? 1 : G.dayness;
    if (G.sunDir) PBRU.uSunDir.value.copy(G.sunDir);
  }
  if (typeof CARLOOK !== 'undefined' && CARLOOK.cube) PBRU.uEnv.value = CARLOOK.cube;
  else if (!PBRU.uEnv.value) {
    PBRU.uEnv.value = pbrFallbackCube();
  }
  if (!PBR.patched && W.mats) {
    if (typeof WINTER !== 'undefined' && !WINTER.texPatched && typeof winterPatchGround === 'function') winterPatchGround();
    pbrPatchGround();
    PBR.patched = true;
  }
  if (!LAMPS.built && typeof scene !== 'undefined' && scene && W.roads) buildStreetLamps(scene);
  updateStreetLamps(dt);
}

function pbrFallbackCube() {
  const cols = [];
  for (let i = 0; i < 6; i++) {
    const c = document.createElement('canvas'); c.width = c.height = 4;
    const g = c.getContext('2d'); g.fillStyle = i === 2 ? '#9ec8f0' : i === 3 ? '#3a4038' : '#7aa0c4'; g.fillRect(0, 0, 4, 4);
    cols.push(c);
  }
  const cube = new THREE.CubeTexture(cols); cube.needsUpdate = true; cube.colorSpace = THREE.SRGBColorSpace;
  return cube;
}

function initPbr() {
  pbrEnsureMaps();
  pbrTick(0.016);
}

try {
  window.__pbr = {
    get lamps() { return LAMPS.list.length; },
    get lights() { return LAMPS.lights.filter((l) => l.visible).length; },
    get lightI() { return LAMPS.lights.map((l) => +l.intensity.toFixed(2)); },
    get headEmi() { return LAMPS.headMat ? LAMPS.headMat.emissiveIntensity : 0; },
    get sample() { return LAMPS.list[0] || null; },
    get nearN() { return LAMPS.near ? LAMPS.near.length : 0; },
    get draw() { return LAMPS.heads ? LAMPS.heads.count : 0; },
    get slots() { return LAMPS.slot.slice(); },
    get nearestD() {
      if (!LAMPS.near || !LAMPS.near.length || typeof camera === 'undefined' || !camera) return null;
      const L = LAMPS.list[LAMPS.near[0]];
      return +Math.hypot(L.x - camera.position.x, L.z - camera.position.z).toFixed(2);
    },
    get cam() { return typeof camera !== 'undefined' && camera ? [+camera.position.x.toFixed(1), +camera.position.y.toFixed(1), +camera.position.z.toFixed(1)] : null; },
    get wet() { return PBRU.uWet.value; },
  };
} catch (e) { /* brak window */ }
