// ======================= PACZKA K: ZIMOWY TARNOBRZEG (inspiracja: Jeep Pass) =======================
// Zaspy śnieżne: wały śniegu przy krawężnikach głównych ulic, wokół Rynku i przy
// trasie rajdu. Widoczne tylko przy leżącym śniegu (prawdziwa pogoda albo ręczny
// śnieg, WX.cur.snow z paczki D). Jeden InstancedMesh, bez kolizji — nie blokują
// chodników, misji ani jazdy. Kamera do przodu: klawisz C / przycisk 🎥 w aucie
// przełącza pogon -> zbliżenie -> czysty widok do przodu -> pogon.
const WINTER = { group: null, mesh: null, count: 0, built: false };
function winterHash(x, z) { let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); }
function buildSnowbanks() {
  if (WINTER.built || !scene || !W.roads) return;
  WINTER.built = true;
  const spots = []; // [x, z, rotY, len, h, w]
  const push = (x, z, ang, big) => {
    if (spots.length >= 6000) return;
    if (typeof insideBuildingH === 'function' && insideBuildingH(x, z, 0.6)) return;
    const r = winterHash(x, z);
    // Paczka L (FastNoise Lite): zaspy układają się w skupiska o zmiennej
    // wysokości zamiast równych wałów co kawałek.
    const cl = typeof NOISE !== 'undefined' ? NOISE.cluster(x * 2.2, z * 2.2) : 0;
    const dt = typeof NOISE !== 'undefined' ? NOISE.detail(x, z) : 0;
    const grow = 0.75 + Math.max(0, cl) * 0.7 + dt * 0.12;
    spots.push([x, z, ang, ((big ? 3.6 : 2.6) + r * 2.0) * grow, ((big ? 0.42 : 0.3) + r * 0.2) * grow, ((big ? 0.85 : 0.65) + r * 0.3) * (0.85 + Math.max(0, cl) * 0.4)]);
  };
  // Główne ulice i ulice przy Rynku: wały po obu stronach jezdni przy krawężniku.
  for (const road of W.roads) {
    if (!road.drivable || road.bridge) continue;
    const pts = road.pts;
    for (let i = 0; i < pts.length - 2; i += 2) {
      const x1 = pts[i], z1 = pts[i + 1], x2 = pts[i + 2], z2 = pts[i + 3];
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      if (len < 6) continue;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      const dRynek = Math.hypot(mx, mz - 10);
      const main = road.rank >= 6;
      if (main ? dRynek > 2800 : (road.rank < 5 || dRynek > 950)) continue;
      const ux = dx / len, uz = dz / len, px = -uz, pz = ux;
      const off = road.width / 2 + 0.85;
      const n = Math.max(1, Math.floor(len / 15));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, cx = x1 + dx * t, cz = z1 + dz * t;
        for (const sg of [1, -1]) {
          if (winterHash(cx * sg, cz) < 0.22) continue; // przerwy na wjazdy i przejścia
          if (typeof NOISE !== 'undefined' && NOISE.cluster(cx * 2.2, cz * 2.2) < -0.55) continue; // dłuższe przerwy między skupiskami (paczka L)
          push(cx + px * off * sg, cz + pz * off * sg, Math.atan2(ux, uz), main);
        }
      }
    }
  }
  // Wokół Placu Bartosza Głowackiego: pierścień zasp przy pierzejach.
  const rx1 = -40, rx2 = 30, rz1 = -20, rz2 = 44;
  for (let x = rx1; x <= rx2; x += 7) {
    if (winterHash(x, rz1) > 0.15) push(x, rz1 - 1.2, Math.PI / 2, true);
    if (winterHash(x, rz2) > 0.15) push(x, rz2 + 1.2, Math.PI / 2, true);
  }
  for (let z = rz1; z <= rz2; z += 7) {
    if (winterHash(rx1, z) > 0.15) push(rx1 - 1.2, z, 0, true);
    if (winterHash(rx2, z) > 0.15) push(rx2 + 1.2, z, 0, true);
  }
  // Przy trasie rajdu (paczka J): większe zaspy na poboczu, naprzemiennie.
  if (typeof RALLY !== 'undefined' && RALLY.samples && RALLY.samples.length) {
    let lastS = -1e9, side = 1;
    for (const s of RALLY.samples) {
      if (s.s - lastS < 38) continue;
      lastS = s.s; side = -side;
      push(s.x - s.dz * 5.4 * side, s.z + s.dx * 5.4 * side, Math.atan2(s.dx, s.dz), true);
    }
  }
  const geo = new THREE.SphereGeometry(1, 10, 6);
  const mat = mkMat({ color: 0xffffff, map: phTexture(PH_TEX.snow) });
  const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  spots.forEach((s, i) => {
    e.set(0, s[2], 0); q.setFromEuler(e);
    const gy = typeof groundH === 'function' ? groundH(s[0], s[1]) : 0;
    v.set(s[0], gy + s[4] * 0.32, s[1]);
    sc.set(s[5], s[4], s[3] / 2);
    m4.compose(v, q, sc);
    mesh.setMatrixAt(i, m4);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.receiveShadow = true; mesh.castShadow = false;
  mesh.frustumCulled = false;
  const group = new THREE.Group(); group.name = 'paczka-k-zaspy';
  group.add(mesh); group.visible = false;
  scene.add(group);
  WINTER.group = group; WINTER.mesh = mesh; WINTER.count = spots.length;
  try { window.__winter = WINTER; } catch (err) {}
}
function winterTick() {
  winterPatchGround();
  if (!WINTER.built) buildSnowbanks();
  if (!WINTER.group) return;
  const s = (typeof WX !== 'undefined' && WX.cur) ? WX.cur.snow : 0;
  WINTER.group.visible = s > 0.03;
  if (WINTER.group.visible) WINTER.group.scale.y = 0.35 + 0.65 * Math.min(1, s);
}
// Kamera do przodu (paczka K, poprawka L): C / 🎥 w aucie: pogon -> zbliżenie -> do przodu -> pogon.
function camCycle() {
  if (G.mode === 'car') {
    if (G.hood) { G.hood = false; G.camZoom = 0; toast(txt('🎥 Kamera pogoni', '🎥 Chase camera'), 1100); }
    else if (G.camZoom) { G.hood = true; G.camZoom = 0; toast(txt('🎥 Kamera do przodu', '🎥 Forward camera'), 1100); }
    else { G.camZoom = 1; toast(txt('🎥 Kamera zbliżenia', '🎥 Close camera'), 1100); }
  } else {
    G.hood = false;
    G.camZoom = G.camZoom ? 0 : 1;
  }
}

// Tekstury Poly Haven (CC0, polyhaven.com): snow_01, cobblestone_floor_01, asphalt_01.
// Pobrane 1k przez API, zmniejszone do 256 px, przygaszone pod styl malarski (~17 KB razem).
const PH_TEX = {
  snow: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAwICQsJCAwLCgsODQwOEh4UEhEREiUbHBYeLCcuLisnKyoxN0Y7MTRCNCorPVM+QkhKTk9OLztWXFVMW0ZNTkv/2wBDAQ0ODhIQEiQUFCRLMisyS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0v/wAARCAEAAQADASIAAhEBAxEB/8QAGgABAQEBAQEBAAAAAAAAAAAAAAIBAwQFB//EAC4QAAICAgIBAwQABgIDAAAAAAABAhEDIRIxQQRRYRMiMnEFI0KBkaEUsTNS0f/EABUBAQEAAAAAAAAAAAAAAAAAAAAB/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8A/Tss6uKT5NaPJP0zUuadWe7iovl3L3ZCak2r2AwpwhtaOnL2NdJbOW70rIOrVr9Hnf3ZoxvrZ6FtI5SjU+aXwUdX0efLkxJThNceX+zq566Ibjq1ZB5cM584Q7gnts9+uXezhgkuUk6Tvao4+ozT9PCcsChkySkqTemvb4KPRlhctMuMaireznjUtt+V17HWCdK+yCczSwy/RPpl/Ig+9FZbmmk1Xkn06ahxl2gOq37o5Tvg927LnKUYutszFFuLta8AdI/ijR4BQAAA5ylxywvp6Lk+MW/YmWPnj4ye/f5AsEwviuTtmu/AGhuk2Dl6htQSXl0BUHaT9ypK4tGRSUVx0l4N6a+QCVKhVvYV7s0DlkTeSNeFaKx7ba0umvk2auOnRGBViTTsC5y4xbOWKDklkur2jc0bg4u9oqElCEYy1rQGyvjsmLSS6/ZTmnpPs59UumQdYOx5aomD2/YuwIk7i7VHLF9zdeDfUylGDca68nLB6ZYouUpSbdXbAn1vo5ZbnhyOMvKR5/4X/C/oZsmfLknPJNU03qv0fSl+P2uiYP7XdbA6RS5aK8WTHTozMn9OoptgZClJtbrydTnifaaqS7LvdFGZPxZqqkc8mWMItslRlyjJNqPswO4JT+2zUBoAAfAAAGN0ZCXJP3TooAcvUT4KPW35OlnP1EPqY6Xa2BcFUVe2a+0jIXxVhbm37AUAAMfTojHHhFKv2JykpVGv15Lq0rA0iNdPdOiyYrV+4GONva/RFbfJuzsc8rcWnVx8gVFJKkzHpmQpr7dpmtPog453eL22jct0kqSl4MzU8bt60ROp4qT6e97oDcMnTTTTTJc+EqrXktQp8krT6s5SVtrff9wPZjlcExttNE4Y1BeV4OpRijW/LIzNxxtrbR0Jm4pJSdW6A8mLHlhljOUefL5/FHsZpidya9gMcftpdlAAc5OSklVouLuKZoAAADEqd+5oAAmTq18FEz/BgZjlcP0Ultv3Ixqoxp1aOgGaoyPLzTXua7rRkeXmgH9d1tas1ug0m9hq+9gaAAByzLkqOoAjHDgtPTK9rNMfgDK7TWjzYsahmnBq09o9VbsmUXzUl/cCq1Xg88cTU6b+UekyvusDIaVDl91fGzaQSp2BpPc38Ioz+pgaStTfyUAAAAAAAAGAAAGPo5zk9xfk6t12cZS/mpPQF4o8YpFgAAABklaNAAHOOTlNxUZa8+C5Oot9UicSrGvNqwLAAAAAAAABzxTlO24NLw77OgAAADL3RplbsDQAAAAEZEptQa12ykklSVImLbyz9lSRYAmV66q92UOwMi01rxo05ylwldVHydE7VgHtHmi5fWum/B6SeK5WBQAAAAAAAOXqXWCb314OidpUTlh9TFOD/qTRHo8jyeni5KpLUl8oDsAAAAAEZq+m786LOXqHSg9/mgOiVJJeDQAAAAAAAAY3SbA0GLaRoHOKrNP5SZ0bSq/IrdmNX+wNBClxk1KS30WBkoqSH4qr/wAmmNX2AV0aAAAAEZEtN3plkzXKLRkG+KsCwY1fmg+v/gGnPHxWTIorymy26qzjhlefOr8r/oDuATOah2BVgxtJWzVtaAEZYc4Nee1+ywBKmn3oo45oyf4vd6N+o4Rjytt60gOpid3ro0AAYnatGgDllb+rBeO2dSa++/FAUAAAAA8vqsWRxbx6a3adN/B29O5PFFzjKLrqTtlt7WjQDHYAAAADG0u2aGk+0BzyTfFuPjydDnmX2nRdAAA+tOgMvdHmn6aXN5cU3DJfnpm4pTnJeY+56QIxuTj99cvNGuNzUiiOaWTh5asBli5Qkk6bWiPSRzRwpZ3FzX/qjsAAAAlxuSddG1uwr8mgDGrTRoAjC/sS9tFnLEnyk9nUATKLfTa/RQAjJNY1Hl5dL9lk5PxKAAADnkyrHJcun5LTTVp6JyxU4NNWef00pQxvE2lOL8+wHrBzbm4Xxp+VZa62BoAAAACMkOaXwyld/CMS+6zV2/kDSXJKVMo4ZajbT2BXplWP2s6nPAqxrZ0AGV91/FGgDJOot+xoJgqjT8AUAAAAfQGSkoq5OkZCayR5RuvlEZsSyygpN8VujqlSpAKDdIGSVgaZu/g0ATkSap+5tUtaRGWKklfaeip/g/0BqpppMN8Vv/JzxaW3s6d+NAE76OOb0/OanF8ZpFxnylJLtf7LT5Rta/YHGPNfk4pr2XZ2XWyXHpt2ywBnmjTF22BoAAiDTv5ZTSfZx9Nh4XJtu/dncDOkRkUeB0OOaox90+gOmOPGNVRQAAAAY3SMk+O6Nf5I0CJ5YY65Sq3SLOX/AB8fLlVu7OoAxXezSVJNtAavyZpjaUv2aAIyXprwyzHv9AYr5N3ooIy1dATk2qp/s2dODvqhJXq+zZK4tPyqAmEVwjx6osmEeEFFbpUUBwyVC0rtvVHW6jZOf8U13aLW68MCccZdy/sWAAMj5fuJPjG0rfhGrpaoADG/uSNAyK4qrs0AARlgposAAAgAAAAAAAABMVUn8lEunJIBJJ0ijJK2rNAGWk68mnOms1rprYHRdEuuStb8FC9gY/yRpyhJvLNNVXXydQAMlLjVjtAY+Mn3dDpkwh9zbVNdHQCJNuSS99ligBMr5R9vJRju1RoEyTtNeCgAAAAAAAAYgNAAAAxulYCUlFfc6vRpiS79w2k0vLA05OLjl5X9rOpw9XNRgl5fQHcmUlGm+maukawIeWCdclZWnTMUYv8ApX+CkqQB6OKy3NLg3fn2OmV1BnHDDfx7AdqXO9XRkIcZSfJu/D8Fa5fJoEZKIxtStROut2jlhp5JNIDrFUaAAAAGN7RoAAAAAAAAAAAAAAAOTbeZQ/pqzqccr+nlhNv7X9rA7B9AMDFtdNfs4esxSyY1wrnF2rPQAPJi9fim+E24ZVpxa8nfFkc48pKt6OLxqXqHJJX7np4qkvABNO6NMSSWjQOeXaq/kYo6utluKkEqVASv/LL9FnLE28uS15OoETVJyOXp2nJvy+jvJWmiMeNQb0B0AAAAAAAAMjKMumn+mTlbUHXb0bjhHHGopICgDJXTrugCdmkRkrSbt12WACAAAACZW4vj5DhFw4NXGqoodATBcYpexQAAPrYMk+Kum/0BzxQpyk1SbtIr6sd76I9TOeOFxTknp/BUKyRUmk7QHQl7dJ9diMePT0UAMT3VGgCIQqcpe5Zi8kRcvqNNqgOgAAAACfu5XrjXXkoAAAAOeX8sa95HQ8/rZcFjyP8AGE1f66PQAAAHPNLjG1Wt7M9Pm+rC+MlWraqzo0pLav8AZzx+nx4pynCNSk7YHVukc1mi51/s36kXC07XwfNzZlLJLk5cknXyB9Tktb7NPlegWR5Vxy3BLpn08duCvsCgA+gJxt00+06KAAHPLNxi+Kt9JHQ5wSlklK+tAVSnGpJbW0R6eH04cfKYy8lJOEbfkuF8U32wKMSaNMl0BpLTUk110I8q+5K/goCZTUb7fvRqp06EXyin7iKqKTA0AAZW7NAAAEZZOMHx3J6X7A2LbctaTpFGRXGKXsJNqtXbr9AZlxxy45QkrUlRmFNYopu2lTLv/Rx9I7wRfvf/AGB2AAGSpqn0zSckecHFOm/Jx9Pll9WeLJtxVp+6AhZcbUpUrqpKz5vqVhyy+yT4tb+GfVz8e4q5Rft2fMy4vqSk3KpP2A9/oMcYwTXsew8/ok44VF+D0ADJfiyZSadVr3EZd2wKvSbOc8yUlT1dMt7jrdnkyQh9T+ZOk/AHrnJLHKSa0rs5YPt9PBy8rk2T6hLHhk91VJI6QV4YRe9bTAjnOcITjJcvKXR1U0+mjzZ1KHJY5L7vD9i8cOLST8Aei3dCS5Jo5ZG4KL8e5uFua5XdgUuamlrj5Kkm1S8+QlQbSARSSpdGhbQAAADPJr6Bl7oDTgnPLl1ShB/5Z2bpN+xOFVij8qwLAAEzX2t+UmePDlyelShlg5Y3+Mo+D2unp+TJL7Gq1QGp8kmrCd3p6Jx3S9qLAHm9TjcKy4lbXa90d1aW3ZXaA//Z',
  cobble: 'data:image/jpeg;base64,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',
  asphalt: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAwICQsJCAwLCgsODQwOEh4UEhEREiUbHBYeLCcuLisnKyoxN0Y7MTRCNCorPVM+QkhKTk9OLztWXFVMW0ZNTkv/2wBDAQ0ODhIQEiQUFCRLMisyS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0v/wAARCAEAAQADASIAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAECBv/EAB8QAQEBAQEBAAMBAQEAAAAAAAABETFBIWFxgVECsf/EABQBAQAAAAAAAAAAAAAAAAAAAAD/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwDsyhaABgAcAGa0mAkqmYcADqgguAKgeAqABgAAAJerb8EwD1UkxfATDFAAAFQBP6pQAOAL1CAAigGGqCYACwTz4oHz/EUAwwAQUBCBIChZ8KCCs0DVQvAVDSgvUWfOfTt0BGqgIt6vhgJIVUoBUAVWV/IAGgKmqAABUWpgKABDwAVABPpT0ARUoGH8PADV1FgKIApAAT/pUA4KgIHoBOKAAGgohABU0BU1QBF8BFRQEVAE+6oAUPgJ+FRQQ3ABRIoAAAgBTS8IBoAB6qAumoAuooCKAAdUEOACpQoAQoICguJVSgBSACqCeooDNPVtT0DdJ8WGAlJDFAAARQEFpPyCKigqFQDVSdXQPSkAAwAAAMAAVMAn3dUAEWJQTCTFICoFAAA6ESgoAFugAgVYAimAhBYAsRf0AIoIpABFQF4EQFPEigI0x6CkCAuJigIFACgCLDNAMFQAxcOAIAICwBSACL1PQAOAB4vAIhwAXwigmJY0zQFRNBVjKwAAAADSABv+qlXQASgGm/0AABQQDbAQF8EOAonVABQUKAMt+MUBFSgRrxlQVCoDWgAAAhxagBQBCC/sBdRQDwv6N8BKmr6gBAAXUUBAgNRUWAM1rEwGc+ljTNAi6kigi34igqc4QAipigJ1QGVVAEWwBFMIBfhKlIAC8gGAAlUvU0FgsAO8VIoL4zSlvtBCqlBFQsAvVhAAFBFABLFAQKAUAAFBMIu+p6BeL4hoCoUBFMBfEPVAhaQAS/VQDMn0E3AKuIeAt+CdUAAAFAKAIAAAABADipegX6igEVDwADoGniYsBQhQQADxmtf0wEn0FAgiwAABUAUAEAARUBRF8A4ouwGVlS/tKClTVBOrEUCh0wFggC8QtToLomgLDDAE9ABQABFgCooMigJ/AAUkT1QAATnBQEws+r++FBFCgiooGggF/AsQAABUAVIHoKi2/UBeFAEX7gAigAKgBv0AQ4em7AXok+L/AOgongBoHgP/2Q==',
};
function phTexture(uri) {
  const img = new Image(); const t = new THREE.Texture(img);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  img.onload = () => { t.needsUpdate = true; };
  img.src = uri;
  return t;
}
// Mapa w przestrzeni świata (UV dróg i placu są zerowe): asfalt na drogi,
// kostka na nawierzchnie utwardzone, faktura śniegu na leżącym śniegu (uSnow).
function winterPatchGround() {
  if (WINTER.texPatched || !W.mats) return;
  WINTER.texPatched = true;
  const snowTex = phTexture(PH_TEX.snow);
  WINTER.snowTex = snowTex;
  const patch = (mat, tex, scale, strength) => {
    if (!mat || mat.userData.phPatched) return;
    mat.userData.phPatched = true;
    mat.map = tex; mat.needsUpdate = true;
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, renderer) => {
      if (prev) prev(sh, renderer);
      sh.uniforms.uSnowTex = { value: snowTex };
      if (typeof WXU !== 'undefined') sh.uniforms.uSnowK2 = WXU.uSnow;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vPhXZ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPhXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vPhXZ; uniform sampler2D uSnowTex; uniform float uSnowK2;')
        .replace('#include <map_fragment>', `#ifdef USE_MAP
          diffuseColor.rgb *= mix(vec3(1.0), texture2D(map, vPhXZ / ${scale.toFixed(1)}).rgb, ${strength.toFixed(2)});
          diffuseColor.rgb *= mix(vec3(1.0), texture2D(uSnowTex, vPhXZ / 4.0).rgb * 1.12, clamp(uSnowK2, 0.0, 1.0) * 0.55);
        #endif`);
    };
    const prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
    mat.customProgramCacheKey = () => prevKey + '|ph' + scale;
  };
  // Road, sidewalk, and plaza maps come from the procedural PBR module.
  if (typeof PBR === 'undefined') {
    patch(W.mats.road, phTexture(PH_TEX.asphalt), 7.0, 0.5);
    patch(W.mats.pave, phTexture(PH_TEX.cobble), 3.2, 0.55);
    patch(W.mats.walk, phTexture(PH_TEX.cobble), 3.2, 0.35);
  }
  patch(W.mats.ground, W.mats.ground.map || snowTex, 60.0, 0.35);
  patch(W.mats.area, W.mats.area.map || snowTex, 60.0, 0.35);
}
