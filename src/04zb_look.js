// ======================= LEAN BLOOM + COLOR GRADE =======================
// Scene renders to a low-bandwidth target. Bloom is quarter-res with one
// horizontal and one vertical blur. Composite, tone curve, grade, vignette,
// grain, comic edges, and the existing speed blur share one final pass.
const LOOKFX = {
  BLOOM_THRESHOLD: 0.84,
  BLOOM_KNEE: 0.18,
  BLOOM_STRENGTH: 0.24,
  BLOOM_RADIUS: 1.05,
  BLOOM_SCALE: 0.25,
  TONEMAP_EXPOSURE: 1.12,
  GRADE_CONTRAST: 0.12,
  GRADE_SHADOW_NIGHT: 0.085,
  GRADE_HIGH_NIGHT: 0.07,
  VIGNETTE: 0.20,
  GRAIN: 0.008,
  WINDOW_EMI_NIGHT: 0.62,
  WINDOW_EMI_DUSK: 0.48,
};

const VIS = {
  on: false, hdr: null, depth: null, ping: null, pong: null, bright: null,
  blurMat: null, brightMat: null, outMat: null,
  scene: null, cam: null, quad: null, w: 0, h: 0, bw: 0, bh: 0, edge: false,
};

function visSize() {
  const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
  return { w: Math.max(2, sz.x | 0), h: Math.max(2, sz.y | 0) };
}

function visMakeRT(w, h, depth, samples) {
  const opt = { type: THREE.UnsignedByteType, samples: samples || 0, depthBuffer: true };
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
  const edge = typeof POST !== 'undefined' && POST.edge;
  if (VIS.hdr && VIS.w === w && VIS.h === h && VIS.edge === edge) return true;
  ['hdr', 'ping', 'pong', 'bright'].forEach((k) => { if (VIS[k]) { VIS[k].dispose(); VIS[k] = null; } });
  VIS.w = w; VIS.h = h; VIS.bw = bw; VIS.bh = bh; VIS.edge = edge;
  const aa = edge && typeof QUALITY !== 'undefined' && QUALITY[settings.quality] && QUALITY[settings.quality].aa;
  VIS.hdr = visMakeRT(w, h, edge, aa ? 4 : 0);
  VIS.depth = edge ? VIS.hdr.depthTexture : null;
  VIS.bright = visMakeRT(bw, bh, false, 0);
  VIS.ping = visMakeRT(bw, bh, false, 0);
  VIS.pong = visMakeRT(bw, bh, false, 0);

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

  VIS.outMat = new THREE.ShaderMaterial({
    uniforms: {
      tCol: { value: VIS.hdr.texture },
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
    fragmentShader: `uniform sampler2D tCol; uniform sampler2D tBloom; ${edge ? 'uniform sampler2D tDep;' : ''}
      uniform float uBloom; uniform float uExp; uniform float uDay; uniform float uDusk;
      uniform float uContrast; uniform float uVig; uniform float uGrain; uniform float uSpeed; uniform float uTime;
      uniform float uNear; uniform float uFar; uniform vec2 uPx; uniform float uK; uniform vec3 uCol; uniform float uEdge;
      varying vec2 vUv;
      ${edge ? 'float linZ(float d){ return uNear * uFar / (uFar - d * (uFar - uNear)); }' : ''}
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
        c = c / (1.0 + max(c - 1.0, 0.0) * 0.45);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float night = 1.0 - uDay;
        float mood = clamp(night * 0.85 + uDusk * 0.7, 0.0, 1.0);
        vec3 curved = c * c * (3.0 - 2.0 * c);
        c = mix(c, curved, uContrast);
        float l2 = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
        c += (vec3(-0.02, 0.01, 0.07) * (1.0 - l2) + vec3(0.08, 0.03, -0.04) * l2) * mood;
        float redKeep = smoothstep(0.18, 0.55, c.r - max(c.g, c.b));
        c = mix(c, vec3(c.r, c.g * 0.98, c.b * 0.98), redKeep * mood * 0.35);
        c = max(c, 0.0);
        float vig = smoothstep(0.42, 1.08, length((uv - 0.5) * vec2(1.18, 1.0)));
        c *= mix(1.0, 1.0 - uVig, vig);
        ${edge ? `
        if (uEdge > 0.5) {
          float zc = linZ(texture2D(tDep, uv).x);
          vec2 o = uPx * uK;
          float z1 = linZ(texture2D(tDep, uv + vec2(o.x, 0.0)).x), z2 = linZ(texture2D(tDep, uv - vec2(o.x, 0.0)).x);
          float z3 = linZ(texture2D(tDep, uv + vec2(0.0, o.y)).x), z4 = linZ(texture2D(tDep, uv - vec2(0.0, o.y)).x);
          float dz = max(max(z1, z2), max(z3, z4)) - zc;
          float e = smoothstep(0.05, 0.12, dz / max(zc, 0.001)) * (1.0 - smoothstep(180.0, 420.0, zc));
          // Thin translucent beams sit in front of far depth; skip outline ink on cyan/gold marker pixels.
          float marker = smoothstep(0.08, 0.28, c.b - c.r) * smoothstep(0.05, 0.22, c.g);
          c = mix(c, uCol, e * 0.9 * (1.0 - marker));
        }` : ''}
        float g = fract(sin(dot(uv * vec2(1247.2, 973.1) + uTime, vec2(12.9898, 78.233))) * 43758.5453);
        c += (g - 0.5) * uGrain;
        gl_FragColor = vec4(srgb(clamp(c, 0.0, 1.0)), 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  VIS.on = true;
  return true;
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

  VIS.brightMat.uniforms.tCol.value = VIS.hdr.texture;
  visBlit(VIS.brightMat, VIS.bright);
  VIS.blurMat.uniforms.tCol.value = VIS.bright.texture;
  VIS.blurMat.uniforms.uDir.value.set(1, 0);
  VIS.blurMat.uniforms.uPx.value.set(1 / VIS.bw, 1 / VIS.bh);
  visBlit(VIS.blurMat, VIS.ping);
  VIS.blurMat.uniforms.tCol.value = VIS.ping.texture;
  VIS.blurMat.uniforms.uDir.value.set(0, 1);
  visBlit(VIS.blurMat, VIS.pong);

  const day = typeof G !== 'undefined' && G.dayness !== undefined ? G.dayness : 1;
  const dusk = typeof G !== 'undefined' && G.duskness !== undefined ? G.duskness : 0;
  VIS.outMat.uniforms.tCol.value = VIS.hdr.texture;
  VIS.outMat.uniforms.tBloom.value = VIS.pong.texture;
  if (VIS.outMat.uniforms.tDep) VIS.outMat.uniforms.tDep.value = VIS.depth;
  VIS.outMat.uniforms.uSpeed.value = spd;
  VIS.outMat.uniforms.uDay.value = day;
  VIS.outMat.uniforms.uDusk.value = dusk;
  VIS.outMat.uniforms.uTime.value = performance.now() * 0.001;
  VIS.outMat.uniforms.uNear.value = camera.near;
  VIS.outMat.uniforms.uFar.value = camera.far;
  VIS.outMat.uniforms.uK.value = Math.max(1, renderer.getPixelRatio());
  VIS.outMat.uniforms.uEdge.value = (typeof POST !== 'undefined' && POST.edge) ? 1 : 0;
  VIS.outMat.uniforms.uExp.value = LOOKFX.TONEMAP_EXPOSURE * (1.0 + (1.0 - day) * 0.16 + dusk * 0.06);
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

function excludeMarkerDepth(obj) {
  if (!obj || !obj.material) return;
  const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
  for (const m of mats) {
    if (!m) continue;
    if (m.transparent || m.depthWrite === false || (m.blending && m.blending !== THREE.NormalBlending)) {
      m.depthWrite = false;
      if (!obj.customDepthMaterial) {
        obj.customDepthMaterial = new THREE.MeshDepthMaterial({ depthWrite: false, colorWrite: false });
      }
      obj.userData.noOutline = true;
    }
  }
}

function excludeTranslucentMarkers() {
  if (typeof scene === 'undefined' || !scene) return;
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const m = obj.material;
    if (!m || Array.isArray(m)) return;
    const cyl = obj.geometry && obj.geometry.type === 'CylinderGeometry';
    if (cyl && m.transparent && m.depthWrite === false) excludeMarkerDepth(obj);
    if (m.transparent && m.blending === THREE.AdditiveBlending) excludeMarkerDepth(obj);
  });
}

function initVisual() {
  if (typeof initPbr === 'function') initPbr();
  visEnsure();
  applyWindowEmissive();
  excludeTranslucentMarkers();
}

function visualTick(dt) {
  if (typeof pbrTick === 'function') pbrTick(dt);
  applyWindowEmissive();
  if (!VIS.marked) { excludeTranslucentMarkers(); VIS.marked = true; }
}

try {
  window.__lookfx = {
    get on() { return VIS.on; },
    get bloom() { return LOOKFX.BLOOM_STRENGTH; },
  };
} catch (e) { /* brak window */ }
