// ======================= HDR BLOOM, VOLUMETRIC LAMPS, COLOR GRADE =======================
// Scene renders into a half-float target with depth. Volumetric lamp haze uses
// the closed-form arctangent integral (no raymarch). Bloom is selective and
// mild. Tone mapping happens once, then grading, vignette, grain, and the
// existing high-speed edge blur.
const LOOKFX = {
  BLOOM_THRESHOLD: 1.02,
  BLOOM_KNEE: 0.42,
  BLOOM_STRENGTH: 0.26,
  BLOOM_RADIUS: 1.15,
  BLOOM_SCALE: 0.5,
  VOL_DENSITY: 0.018,
  VOL_NIGHT: 0.042,
  VOL_FOG: 0.046,
  VOL_GAIN: 0.72,
  VOL_MAX: 0.42,
  VOL_FADE_NEAR: 2.4,
  VOL_FADE_FAR: 78,
  TONEMAP_EXPOSURE: 1.28,
  GRADE_CONTRAST: 0.14,
  GRADE_SHADOW_NIGHT: 0.085,
  GRADE_HIGH_NIGHT: 0.07,
  GRADE_DAY_SAT: 1.06,
  VIGNETTE: 0.22,
  GRAIN: 0.010,
  WINDOW_EMI_NIGHT: 0.62,
  WINDOW_EMI_DUSK: 0.48,
};

const VIS = {
  on: false, hdr: null, depth: null, vol: null, ping: null, pong: null,
  bright: null, blurMat: null, brightMat: null, volMat: null, outMat: null,
  scene: null, cam: null, quad: null, w: 0, h: 0, bw: 0, bh: 0,
};

function visSize() {
  const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
  return { w: Math.max(2, sz.x | 0), h: Math.max(2, sz.y | 0) };
}

function visMakeRT(w, h, depth) {
  const opt = { type: THREE.HalfFloatType, samples: 0, depthBuffer: true };
  if (depth) {
    const dt = new THREE.DepthTexture(w, h);
    dt.type = THREE.UnsignedIntType;
    opt.depthTexture = dt;
  }
  const rt = new THREE.WebGLRenderTarget(w, h, opt);
  rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
  return rt;
}

function visQuadScene(mat) {
  if (!VIS.scene) {
    VIS.scene = new THREE.Scene();
    VIS.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  if (VIS.quad) VIS.scene.remove(VIS.quad);
  VIS.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  VIS.quad.frustumCulled = false;
  VIS.scene.add(VIS.quad);
}

function visBlit(mat, target) {
  visQuadScene(mat);
  renderer.setRenderTarget(target || null);
  renderer.render(VIS.scene, VIS.cam);
}

const VIS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

function visEnsure() {
  if (!renderer || !camera) return false;
  const { w, h } = visSize();
  const bw = Math.max(2, Math.round(w * LOOKFX.BLOOM_SCALE));
  const bh = Math.max(2, Math.round(h * LOOKFX.BLOOM_SCALE));
  if (VIS.hdr && VIS.w === w && VIS.h === h) return true;
  ['hdr', 'vol', 'ping', 'pong', 'bright'].forEach((k) => { if (VIS[k]) { VIS[k].dispose(); VIS[k] = null; } });
  VIS.w = w; VIS.h = h; VIS.bw = bw; VIS.bh = bh;
  VIS.hdr = visMakeRT(w, h, true);
  VIS.depth = VIS.hdr.depthTexture;
  VIS.vol = visMakeRT(w, h, false);
  VIS.bright = visMakeRT(bw, bh, false);
  VIS.ping = visMakeRT(bw, bh, false);
  VIS.pong = visMakeRT(bw, bh, false);

  VIS.brightMat = new THREE.ShaderMaterial({
    uniforms: {
      tCol: { value: VIS.hdr.texture },
      uThr: { value: LOOKFX.BLOOM_THRESHOLD },
      uKnee: { value: LOOKFX.BLOOM_KNEE },
    },
    vertexShader: VIS_VERT,
    fragmentShader: `uniform sampler2D tCol; uniform float uThr; uniform float uKnee; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tCol, vUv).rgb;
        float l = max(c.r, max(c.g, c.b));
        float soft = clamp(l - uThr + uKnee, 0.0, 2.0 * uKnee);
        soft = soft * soft / (4.0 * uKnee + 1e-4);
        float w = max(soft, l - uThr) / max(l, 1e-4);
        gl_FragColor = vec4(c * w, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });

  VIS.blurMat = new THREE.ShaderMaterial({
    uniforms: { tCol: { value: VIS.bright.texture }, uDir: { value: new THREE.Vector2(1, 0) }, uPx: { value: new THREE.Vector2(1 / bw, 1 / bh) }, uRad: { value: LOOKFX.BLOOM_RADIUS } },
    vertexShader: VIS_VERT,
    fragmentShader: `uniform sampler2D tCol; uniform vec2 uDir; uniform vec2 uPx; uniform float uRad; varying vec2 vUv;
      void main(){
        vec2 o = uDir * uPx * uRad;
        vec3 c = texture2D(tCol, vUv).rgb * 0.227027;
        c += texture2D(tCol, vUv + o * 1.384615).rgb * 0.316216;
        c += texture2D(tCol, vUv - o * 1.384615).rgb * 0.316216;
        c += texture2D(tCol, vUv + o * 3.230769).rgb * 0.070270;
        c += texture2D(tCol, vUv - o * 3.230769).rgb * 0.070270;
        gl_FragColor = vec4(c, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });

  const lampPos = [];
  const lampCol = [];
  for (let i = 0; i < 14; i++) { lampPos.push(new THREE.Vector3()); lampCol.push(new THREE.Color(0, 0, 0)); }
  VIS.volMat = new THREE.ShaderMaterial({
    uniforms: {
      tCol: { value: VIS.hdr.texture },
      tDep: { value: VIS.depth },
      uNear: { value: camera.near },
      uFar: { value: camera.far },
      uInvProj: { value: new THREE.Matrix4() },
      uInvView: { value: new THREE.Matrix4() },
      uCam: { value: new THREE.Vector3() },
      uDens: { value: LOOKFX.VOL_DENSITY },
      uGain: { value: LOOKFX.VOL_GAIN },
      uMax: { value: LOOKFX.VOL_MAX },
      uLampPos: { value: lampPos },
      uLampCol: { value: lampCol },
      uLampN: { value: 0 },
    },
    vertexShader: VIS_VERT,
    fragmentShader: `uniform sampler2D tCol; uniform sampler2D tDep;
      uniform float uNear; uniform float uFar; uniform mat4 uInvProj; uniform mat4 uInvView;
      uniform vec3 uCam; uniform float uDens; uniform float uGain; uniform float uMax;
      uniform vec3 uLampPos[14]; uniform vec3 uLampCol[14]; uniform int uLampN;
      varying vec2 vUv;
      float linZ(float d){ return uNear * uFar / (uFar - d * (uFar - uNear)); }
      vec3 worldFromDepth(vec2 uv, float depth){
        vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
        vec4 view = uInvProj * clip; view /= max(view.w, 1e-5);
        vec4 world = uInvView * view; return world.xyz;
      }
      float scatterSeg(vec3 ro, vec3 rd, float tMax, vec3 lp){
        vec3 L = lp - ro;
        float tca = dot(L, rd);
        float d2 = max(dot(L, L) - tca * tca, 0.012);
        float invD = inversesqrt(d2);
        float a0 = atan((0.0 - tca) * invD);
        float a1 = atan((tMax - tca) * invD);
        return max(a1 - a0, 0.0) * invD;
      }
      void main(){
        vec3 col = texture2D(tCol, vUv).rgb;
        float depth = texture2D(tDep, vUv).x;
        vec3 wpos = worldFromDepth(vUv, depth);
        vec3 rd = wpos - uCam; float tMax = length(rd); rd /= max(tMax, 1e-4);
        tMax = min(tMax, 140.0);
        vec3 haze = vec3(0.0);
        for (int i = 0; i < 14; i++) {
          if (i >= uLampN) break;
          vec3 lp = uLampPos[i];
          float distL = length(lp - uCam);
          float fade = smoothstep(${LOOKFX.VOL_FADE_FAR.toFixed(1)}, 18.0, distL) * smoothstep(0.35, ${LOOKFX.VOL_FADE_NEAR.toFixed(1)}, distL);
          float integ = scatterSeg(uCam, rd, tMax, lp);
          haze += uLampCol[i] * integ * fade;
        }
        haze *= uDens * uGain;
        haze = min(haze, vec3(uMax));
        gl_FragColor = vec4(col + haze, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });

  const edge = typeof POST !== 'undefined' && POST.edge;
  VIS.outMat = new THREE.ShaderMaterial({
    uniforms: {
      tCol: { value: VIS.vol.texture },
      tBloom: { value: VIS.pong.texture },
      tDep: { value: VIS.depth },
      uBloom: { value: LOOKFX.BLOOM_STRENGTH },
      uExp: { value: LOOKFX.TONEMAP_EXPOSURE },
      uDay: { value: 1 },
      uDusk: { value: 0 },
      uContrast: { value: LOOKFX.GRADE_CONTRAST },
      uVig: { value: LOOKFX.VIGNETTE },
      uGrain: { value: LOOKFX.GRAIN },
      uSpeed: { value: 0 },
      uTime: { value: 0 },
      uNear: { value: camera.near },
      uFar: { value: camera.far },
      uPx: { value: new THREE.Vector2(1 / w, 1 / h) },
      uK: { value: 1 },
      uCol: { value: typeof OUTLINE_COL !== 'undefined' ? OUTLINE_COL.clone() : new THREE.Color('#2a211c') },
      uEdge: { value: edge ? 1 : 0 },
    },
    vertexShader: VIS_VERT,
    fragmentShader: `uniform sampler2D tCol; uniform sampler2D tBloom; uniform sampler2D tDep;
      uniform float uBloom; uniform float uExp; uniform float uDay; uniform float uDusk;
      uniform float uContrast; uniform float uVig; uniform float uGrain; uniform float uSpeed; uniform float uTime;
      uniform float uNear; uniform float uFar; uniform vec2 uPx; uniform float uK; uniform vec3 uCol; uniform float uEdge;
      varying vec2 vUv;
      float linZ(float d){ return uNear * uFar / (uFar - d * (uFar - uNear)); }
      vec3 aces(vec3 x){
        const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }
      vec3 srgb(vec3 c){
        return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
      }
      void main(){
        vec2 uv = vUv;
        vec3 c = texture2D(tCol, uv).rgb;
        if (uSpeed > 0.012) {
          vec2 fc = uv - 0.5;
          float rad = length(fc * vec2(1.18, 1.0));
          float edgeK = smoothstep(0.30, 0.82, rad);
          float k = uSpeed * edgeK;
          vec3 blur = c;
          blur += texture2D(tCol, uv - fc * (0.014 * k)).rgb;
          blur += texture2D(tCol, uv - fc * (0.030 * k)).rgb;
          blur += texture2D(tCol, uv - fc * (0.048 * k)).rgb;
          c = mix(c, blur * 0.25, k * 0.78);
          c *= mix(1.0, 0.80, k * 0.48);
        }
        c += texture2D(tBloom, uv).rgb * uBloom;
        c *= uExp;
        c = aces(c);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float night = 1.0 - uDay;
        float mood = clamp(night * 0.85 + uDusk * 0.7, 0.0, 1.0);
        vec3 curved = c * c * (3.0 - 2.0 * c);
        c = mix(c, curved, uContrast);
        c = mix(c, c + (c - vec3(l)) * 0.08, 1.0 - mood * 0.35);
        float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
        vec3 shadowTint = vec3(-0.02, 0.01, 0.07) * ${LOOKFX.GRADE_SHADOW_NIGHT.toFixed(3)} / 0.085;
        vec3 highTint = vec3(0.08, 0.03, -0.04) * ${LOOKFX.GRADE_HIGH_NIGHT.toFixed(3)} / 0.07;
        c += (shadowTint * (1.0 - l2) + highTint * l2) * mood;
        float redKeep = smoothstep(0.18, 0.55, c.r - max(c.g, c.b));
        c = mix(c, vec3(c.r, c.g * 0.98, c.b * 0.98), redKeep * mood * 0.35);
        c = max(c, 0.0);
        float vig = smoothstep(0.42, 1.08, length((uv - 0.5) * vec2(1.18, 1.0)));
        c *= mix(1.0, 1.0 - uVig, vig);
        if (uEdge > 0.5) {
          float zc = linZ(texture2D(tDep, uv).x);
          vec2 o = uPx * uK;
          float z1 = linZ(texture2D(tDep, uv + vec2(o.x, 0.0)).x), z2 = linZ(texture2D(tDep, uv - vec2(o.x, 0.0)).x);
          float z3 = linZ(texture2D(tDep, uv + vec2(0.0, o.y)).x), z4 = linZ(texture2D(tDep, uv - vec2(0.0, o.y)).x);
          float dz = max(max(z1, z2), max(z3, z4)) - zc;
          float e = smoothstep(0.05, 0.12, dz / max(zc, 0.001)) * (1.0 - smoothstep(180.0, 420.0, zc));
          c = mix(c, uCol, e * 0.9);
        }
        float g = fract(sin(dot(uv * vec2(1247.2, 973.1) + uTime, vec2(12.9898, 78.233))) * 43758.5453);
        c += (g - 0.5) * uGrain;
        gl_FragColor = vec4(srgb(clamp(c, 0.0, 1.0)), 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  VIS.on = true;
  return true;
}

function visFillLamps() {
  const u = VIS.volMat.uniforms;
  let n = 0;
  const night = typeof lampNightK === 'function' ? lampNightK() : 0;
  const fog = typeof WX !== 'undefined' && WX.cur ? (WX.cur.fog || 0) : 0;
  const dens = LOOKFX.VOL_DENSITY + night * LOOKFX.VOL_NIGHT + fog * LOOKFX.VOL_FOG;
  u.uDens.value = dens;
  if (night < 0.05 && fog < 0.12) { u.uLampN.value = 0; return; }
  if (typeof LAMPS !== 'undefined' && LAMPS.near) {
    for (let i = 0; i < LAMPS.near.length && n < 12; i++) {
      const L = LAMPS.list[LAMPS.near[i]];
      u.uLampPos.value[n].set(L.x, L.y, L.z);
      u.uLampCol.value[n].setRGB(1.0, 0.76, 0.48).multiplyScalar(0.55 + night * 0.9 + fog * 0.25);
      n++;
    }
  }
  if (typeof activeCar !== 'undefined' && activeCar && n < 14 && night > 0.2) {
    const c = activeCar;
    const fx = Math.sin(c.h), fz = Math.cos(c.h);
    u.uLampPos.value[n].set(c.x + fx * 2.1, (c.y || 0) + 0.85, c.z + fz * 2.1);
    u.uLampCol.value[n].setRGB(1.0, 0.94, 0.78).multiplyScalar(0.7);
    n++;
  }
  if (typeof cars !== 'undefined' && cars && n < 14 && night > 0.25) {
    let best = null, bd = 1e9;
    const px = camera.position.x, pz = camera.position.z;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]; if (!c || c === activeCar) continue;
      const d = (c.x - px) * (c.x - px) + (c.z - pz) * (c.z - pz);
      if (d < bd && d < 1600) { bd = d; best = c; }
    }
    if (best) {
      const fx = Math.sin(best.h), fz = Math.cos(best.h);
      u.uLampPos.value[n].set(best.x + fx * 2.0, (best.y || 0) + 0.8, best.z + fz * 2.0);
      u.uLampCol.value[n].setRGB(1.0, 0.93, 0.76).multiplyScalar(0.45);
      n++;
    }
  }
  u.uLampN.value = n;
}

function visualRender() {
  if (!visEnsure()) return false;
  const spd = (typeof G !== 'undefined' && G.speedFx) || 0;
  if (typeof POST !== 'undefined') {
    POST.on = true;
    if (POST.uSpeed) POST.uSpeed.value = spd;
  }
  renderer.setRenderTarget(VIS.hdr);
  renderer.render(scene, camera);
  if (typeof G !== 'undefined') {
    G.sceneCalls = renderer.info.render.calls;
    G.sceneTris = renderer.info.render.triangles;
  }

  const night = typeof lampNightK === 'function' ? lampNightK() : 0;
  const fog = typeof WX !== 'undefined' && WX.cur ? (WX.cur.fog || 0) : 0;
  const useVol = night > 0.05 || fog > 0.12;
  if (useVol) {
    camera.updateMatrixWorld();
    VIS.volMat.uniforms.tCol.value = VIS.hdr.texture;
    VIS.volMat.uniforms.tDep.value = VIS.depth;
    VIS.volMat.uniforms.uNear.value = camera.near;
    VIS.volMat.uniforms.uFar.value = camera.far;
    VIS.volMat.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
    VIS.volMat.uniforms.uInvView.value.copy(camera.matrixWorld);
    VIS.volMat.uniforms.uCam.value.copy(camera.position);
    visFillLamps();
    visBlit(VIS.volMat, VIS.vol);
    VIS.outMat.uniforms.tCol.value = VIS.vol.texture;
    VIS.brightMat.uniforms.tCol.value = VIS.vol.texture;
  } else {
    VIS.outMat.uniforms.tCol.value = VIS.hdr.texture;
    VIS.brightMat.uniforms.tCol.value = VIS.hdr.texture;
  }

  visBlit(VIS.brightMat, VIS.bright);
  VIS.blurMat.uniforms.tCol.value = VIS.bright.texture;
  VIS.blurMat.uniforms.uDir.value.set(1, 0);
  VIS.blurMat.uniforms.uPx.value.set(1 / VIS.bw, 1 / VIS.bh);
  visBlit(VIS.blurMat, VIS.ping);
  VIS.blurMat.uniforms.tCol.value = VIS.ping.texture;
  VIS.blurMat.uniforms.uDir.value.set(0, 1);
  visBlit(VIS.blurMat, VIS.pong);
  VIS.blurMat.uniforms.tCol.value = VIS.pong.texture;
  VIS.blurMat.uniforms.uDir.value.set(1, 0);
  visBlit(VIS.blurMat, VIS.ping);
  VIS.blurMat.uniforms.tCol.value = VIS.ping.texture;
  VIS.blurMat.uniforms.uDir.value.set(0, 1);
  visBlit(VIS.blurMat, VIS.pong);

  const day = typeof G !== 'undefined' && G.dayness !== undefined ? G.dayness : 1;
  const dusk = typeof G !== 'undefined' && G.duskness !== undefined ? G.duskness : 0;
  VIS.outMat.uniforms.tBloom.value = VIS.pong.texture;
  VIS.outMat.uniforms.tDep.value = VIS.depth;
  VIS.outMat.uniforms.uSpeed.value = spd;
  VIS.outMat.uniforms.uDay.value = day;
  VIS.outMat.uniforms.uDusk.value = dusk;
  VIS.outMat.uniforms.uTime.value = performance.now() * 0.001;
  VIS.outMat.uniforms.uNear.value = camera.near;
  VIS.outMat.uniforms.uFar.value = camera.far;
  VIS.outMat.uniforms.uK.value = Math.max(1, renderer.getPixelRatio());
  VIS.outMat.uniforms.uEdge.value = (typeof POST !== 'undefined' && POST.edge) ? 1 : 0;
  VIS.outMat.uniforms.uExp.value = LOOKFX.TONEMAP_EXPOSURE * (1.0 + (1.0 - day) * 0.22 + dusk * 0.08);
  VIS.outMat.uniforms.uBloom.value = LOOKFX.BLOOM_STRENGTH * (0.82 + (1 - day) * 0.28);
  visBlit(VIS.outMat, null);
  return true;
}

function visualResize() {
  if (!renderer) return;
  visEnsure();
}

function applyWindowEmissive() {
  if (!W.mats || !W.mats.wall) return;
  const dn = typeof G !== 'undefined' && G.dayness !== undefined ? G.dayness : 1;
  const du = typeof G !== 'undefined' && G.duskness !== undefined ? G.duskness : 0;
  const dark = 1 - dn;
  const emi = dark * LOOKFX.WINDOW_EMI_NIGHT + du * 0.08;
  W.mats.wall.emissiveIntensity = Math.min(LOOKFX.WINDOW_EMI_NIGHT, Math.max(0, emi));
  if (W.mats.wall.emissive) W.mats.wall.emissive.set('#ffd28a');
}

function initVisual() {
  if (typeof initPbr === 'function') initPbr();
  visEnsure();
  applyWindowEmissive();
}

function visualTick(dt) {
  if (typeof pbrTick === 'function') pbrTick(dt);
  applyWindowEmissive();
}

try {
  window.__lookfx = {
    get on() { return VIS.on; },
    get bloom() { return LOOKFX.BLOOM_STRENGTH; },
  };
} catch (e) { /* brak window */ }
