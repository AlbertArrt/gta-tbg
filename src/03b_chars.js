// NEW-CHARACTERS
// Postacie z rigiem (Quaternius, CC0): gracz, przechodnie, zleceniodawcy i policja pieszo.
// Animacje ze wspólnej biblioteki, z krótkim przejściem między stanami. Bez kopniaków.
const CHARS = { clips: {}, tpl: {}, yaw: 0, ready: false, cloth: {} };
const CHAR_OUTFITS = [
  [0xe8503a, 0x2c3e66], [0x3d8fe0, 0x2a211c], [0xf6c431, 0x3a3a3a], [0x45b65a, 0x24508a],
  [0xa66bd0, 0x3a3a3a], [0xf08a2c, 0x6b4a32], [0xf4f1ea, 0x2c3e66], [0xe86fa0, 0x5a3a4a],
];

function charParallel(a, b, fn) {
  fn(a, b);
  const n = Math.min(a.children.length, b.children.length);
  for (let i = 0; i < n; i++) charParallel(a.children[i], b.children[i], fn);
}
function cloneSkinned(source) {
  const sourceLookup = new Map();
  const cloneLookup = new Map();
  const clone = source.clone(true);
  charParallel(source, clone, (s, d) => { sourceLookup.set(d, s); cloneLookup.set(s, d); });
  clone.traverse((node) => {
    if (!node.isSkinnedMesh) return;
    const src = sourceLookup.get(node);
    const bones = src.skeleton.bones.map((bone) => cloneLookup.get(bone));
    node.skeleton = src.skeleton.clone();
    node.bindMatrix.copy(src.bindMatrix);
    node.skeleton.bones = bones;
    node.bind(node.skeleton, node.bindMatrix);
    node.frustumCulled = false;
  });
  return clone;
}
function charBytes(name) {
  const bag = window.CHAR_B64;
  if (!bag || !bag[name]) return null;
  const b = atob(bag[name]);
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u.buffer;
}
function charParse(loader, name) {
  const inline = charBytes(name);
  const data = inline ? Promise.resolve(inline) : fetch('assets/chars/' + name).then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); });
  return data.then((buf) => new Promise((res, rej) => loader.parse(buf, '', res, rej)));
}
function charFit(scene) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const h = Math.max(0.2, box.max.y - box.min.y);
  return { fit: 1.75 / h, drop: -box.min.y * (1.75 / h), h: +h.toFixed(2), y0: +box.min.y.toFixed(2), y1: +box.max.y.toFixed(2) };
}
function charRgb(hex) { return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]; }
function charCloth(src, shirt, pants) {
  const key = (src.uuid || src.id) + ':' + shirt + ':' + pants;
  if (CHARS.cloth[key]) return CHARS.cloth[key];
  const img = src.image;
  const c = document.createElement('canvas');
  c.width = img.width || 512; c.height = img.height || 512;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, c.width, c.height);
  const image = g.getImageData(0, 0, c.width, c.height);
  const d = image.data;
  const S = charRgb(shirt), P = charRgb(pants);
  const faceW = c.width * 0.46, faceH = c.height * 0.42;
  for (let y = 0; y < c.height; y++) {
    const legs = y > c.height * 0.46;
    for (let x = 0; x < c.width; x++) {
      if (x < faceW && y < faceH) continue;
      const i = (y * c.width + x) * 4;
      const r = d[i], gc = d[i + 1], b = d[i + 2];
      const dark = r < 96 && gc < 96 && b < 96;
      const skin = r > 105 && r > gc + 8 && gc + 6 > b;
      if (!dark && !skin) continue;
      const col = legs || dark ? P : S;
      const lum = (0.3 * r + 0.59 * gc + 0.11 * b) / 255;
      const k = 0.62 + lum * 0.7;
      d[i] = Math.min(255, col[0] * k);
      d[i + 1] = Math.min(255, col[1] * k);
      d[i + 2] = Math.min(255, col[2] * k);
    }
  }
  g.putImageData(image, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.needsUpdate = true;
  CHARS.cloth[key] = tex;
  return tex;
}
function charToon(root, outfit) {
  const shirt = outfit ? outfit[0] : 0xf6d34a, pants = outfit ? outfit[1] : 0x243056;
  root.traverse((o) => {
    if (!o.isMesh) return;
    const src = o.material;
    const list = Array.isArray(src) ? src : [src];
    const next = list.map((m) => {
      const body = /superhero|male|female/i.test(m.name || '');
      const map = body && m.map ? charCloth(m.map, shirt, pants) : (m.map || null);
      const mat = new THREE.MeshToonMaterial({ map, color: 0xffffff, gradientMap: typeof toonGrad === 'function' ? toonGrad() : null });
      mat.name = m.name || '';
      mat.skinning = true;
      return mat;
    });
    o.material = Array.isArray(src) ? next : next[0];
    o.castShadow = false;
    o.frustumCulled = false;
  });
}
function makeActor(kind, outfit) {
  const tpl = CHARS.tpl[kind] || CHARS.tpl.male;
  const model = cloneSkinned(tpl.scene);
  model.scale.setScalar(tpl.fit);
  model.position.y = tpl.drop;
  const root = new THREE.Group();
  root.add(model);
  charToon(model, outfit);
  const mixer = new THREE.AnimationMixer(model);
  const hand = model.getObjectByName('hand_r');
  const actor = { root, model, mixer, hand, action: null, token: '', lock: '', fit: tpl.fit, kind };
  root.userData.actor = actor;
  return actor;
}
function actorPlay(a, name, token, once) {
  if (!a || a.token === token) return;
  const clip = CHARS.clips[name]; if (!clip) return;
  const next = a.mixer.clipAction(clip);
  next.enabled = true;
  next.reset();
  next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
  next.clampWhenFinished = !!once;
  if (a.action && a.action !== next) a.action.fadeOut(0.12);
  next.fadeIn(0.12).play();
  a.action = next;
  a.token = token;
}
function actorLoco(a, speed, air) {
  a.lock = '';
  if (air) actorPlay(a, 'Jump_Loop', 'air', false);
  else if (speed > 4.2) actorPlay(a, 'Sprint_Loop', 'sprint', false);
  else if (speed > 2.2) actorPlay(a, 'Jog_Fwd_Loop', 'jog', false);
  else if (speed > 0.25) actorPlay(a, 'Walk_Loop', 'walk', false);
  else actorPlay(a, 'Idle_Loop', 'idle', false);
}
function actorMelee(a) {
  let name = '', token = '', once = false;
  if (typeof MELEE === 'undefined') { a.lock = ''; return; }
  if (MELEE.dodge > 0) { name = 'Roll'; token = 'dodge'; once = true; }
  else if (MELEE.atk === 'weapon') { name = 'Sword_Attack'; token = 'w' + MELEE.swingId; once = true; }
  else if (MELEE.atk === 'punch') { name = MELEE.fin && CHARS.clips.Melee_Hook ? 'Melee_Hook' : (MELEE.side ? 'Punch_Jab' : 'Punch_Cross'); token = 'p' + MELEE.swingId; once = true; }
  else if (MELEE.block > 0) { name = CHARS.clips.Sword_Block ? 'Sword_Block' : 'Sword_Idle'; token = 'block'; once = false; }
  else if (MELEE.react > 0) { name = 'Hit_Chest'; token = 'hurt'; once = true; }
  if (!name) { a.lock = ''; return; }
  a.lock = name;
  actorPlay(a, name, token, once);
}
function dressGroup(g, kind, outfit) {
  if (!g || g.userData.actor) return g.userData.actor;
  for (const c of [...g.children]) c.visible = false;
  const a = makeActor(kind, outfit);
  g.add(a.root);
  g.scale.setScalar(1);
  g.userData.actor = a;
  g.userData.hand = a.hand;
  return a;
}
function pedActorSync(p, dt) {
  const a = p.actor; if (!a) return;
  a.root.visible = !!p.on;
  if (!p.on) return;
  const y = groundH(p.x, p.z) + (p.state === 'fall' ? (p.hop || 0) : 0);
  a.root.position.set(p.x, y, p.z);
  a.root.rotation.set(0, p.h + CHARS.yaw, 0);
  let name = 'Walk_Loop', token = 'walk', once = false;
  if (p.state === 'fall') {
    if (p.t > 3.1 && CHARS.clips.LayToIdle) { name = 'LayToIdle'; token = 'up' + (p.hitId || 0); once = true; }
    else { name = 'Death01'; token = 'fall' + (p.hitId || 0); once = true; }
  }
  else if (p.wind > 0) { name = 'Punch_Jab'; token = 'wind' + (p.hitId || 0); once = true; }
  else if (p.flinch > 0.04) { name = 'Hit_Chest'; token = 'flinch' + (p.hitId || 0); once = true; }
  else if (p.state === 'flee' || p.state === 'fight') { name = 'Jog_Fwd_Loop'; token = 'jog'; }
  actorPlay(a, name, token, once);
  a.mixer.update(p.freeze > 0 ? 0 : dt);
}
async function initChars() {
  const loader = new GLTFLoader();
  const male = await charParse(loader, 'male.glb');
  const female = await charParse(loader, 'female.glb');
  const anim = await charParse(loader, 'anims.glb');
  const extra = await charParse(loader, 'extras.glb');
  for (const clip of anim.animations.concat(extra.animations)) {
    clip.tracks = clip.tracks.filter((t) => t.name.indexOf('root.') !== 0 && t.name.indexOf('root/') !== 0);
    CHARS.clips[clip.name] = clip;
  }
  CHARS.tpl.male = { scene: male.scene, ...charFit(male.scene) };
  CHARS.tpl.female = { scene: female.scene, ...charFit(female.scene) };
  if (player && player.mesh) dressGroup(player.mesh, 'male', [0xf6d34a, 0x243056]);
  if (typeof POL !== 'undefined') for (const p of POL.foot) dressGroup(p.w, 'male', [0x1c3f8a, 0x12182e]);
  if (typeof MIS !== 'undefined' && MIS.list) MIS.list.forEach((m, i) => { if (m.obj3 && m.obj3.w) dressGroup(m.obj3.w, i % 2 ? 'female' : 'male', [m.col || 0xf6c431, 0x2a211c]); });
  if (typeof TR !== 'undefined') for (const p of TR.peds) {
    const kind = p.i % 2 ? 'female' : 'male';
    const a = makeActor(kind, CHAR_OUTFITS[p.i % CHAR_OUTFITS.length]);
    a.root.visible = false;
    scene.add(a.root);
    p.actor = a;
  }
  CHARS.ready = true;
  const sample = CHARS.clips.Punch_Jab && CHARS.clips.Punch_Jab.tracks[0] ? CHARS.clips.Punch_Jab.tracks[0].name : '';
  console.log('NEW-CHARACTERS', CHARS.tpl.male.h, CHARS.tpl.female.h, 'track', sample, 'yaw', CHARS.yaw);
}
