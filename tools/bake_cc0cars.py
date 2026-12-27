#!/usr/bin/env python3
"""Bake 7 CC0 rally/street GLBs into src/03f_cc0cars.js.

Source: https://github.com/kayquer/rally-cars-low-poly-3d-models (CC0 1.0).
The game never fetches these files at runtime. Geometry is quantized and the
small PNG atlases are embedded as base64 so index.html and gta-tbg-single.html
stay fully offline.

Wheels stay separate (Wheel_FL/FR/RL/RR). Doors, hood and tailgate are baked
closed. The blob shadow plane is dropped — the game already draws its own.
"""
from __future__ import annotations

import array
import base64
import json
import math
import pathlib
import struct
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
GLB_DIR = ROOT / "assets" / "cc0-rally"
OUT = ROOT / "src" / "03f_cc0cars.js"

MODELS = [
    ("ragata", "rally_hatchback_agata.glb", True),
    ("rturmalina", "rally_hatchback_turmalina.glb", True),
    ("rvendaval", "rally_hatchback_vendaval.glb", True),
    ("rcorisco", "rally_hatchback_corisco.glb", True),
    ("rjararaca", "rally_pickup_jararaca.glb", True),
    ("sbrigadeiro", "street_hatchback_brigadeiro.glb", False),
    ("sjujuba", "street_hatchback_jujuba.glb", False),
]

WHEEL_NODES = ("Wheel_FL", "Wheel_FR", "Wheel_RL", "Wheel_RR")
SKIP_NODES = {"Shadow"}


def load_glb(path: pathlib.Path):
    data = path.read_bytes()
    off = 12
    js = binb = None
    while off < len(data):
        ln, typ = struct.unpack_from("<II", data, off)
        off += 8
        chunk = data[off : off + ln]
        off += ln
        if typ == 0x4E4F534A:
            js = json.loads(chunk)
        elif typ == 0x004E4942:
            binb = chunk
    if js is None or binb is None:
        raise SystemExit(f"bad glb {path}")
    return js, binb


def acc_values(js, binb, index):
    a = js["accessors"][index]
    bv = js["bufferViews"][a["bufferView"]]
    start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    ctype = a["componentType"]
    fmt = {5121: "B", 5123: "H", 5125: "I", 5126: "f"}[ctype]
    n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
    arr = array.array(fmt)
    count = a["count"]
    stride = bv.get("byteStride")
    item = arr.itemsize * n
    if stride and stride != item:
        out = []
        for i in range(count):
            sl = array.array(fmt)
            sl.frombytes(binb[start + i * stride : start + i * stride + item])
            out.append(tuple(sl))
        return out
    arr.frombytes(binb[start : start + count * item])
    return [tuple(arr[i * n : (i + 1) * n]) for i in range(count)]


def image_bytes(js, binb, image_index):
    im = js["images"][image_index]
    bv = js["bufferViews"][im["bufferView"]]
    start = bv.get("byteOffset", 0)
    return binb[start : start + bv["byteLength"]], im.get("mimeType") or "image/png"


def lin_to_srgb(c):
    c = max(0.0, min(1.0, c))
    return 12.92 * c if c <= 0.0031308 else 1.055 * (c ** (1 / 2.4)) - 0.055


def mat_info(js, mat_index):
    if mat_index is None:
        return {"name": "", "color": (1, 1, 1, 1), "tex": None, "glass": False}
    m = js["materials"][mat_index]
    pbr = m.get("pbrMetallicRoughness") or {}
    base = pbr.get("baseColorFactor") or [1, 1, 1, 1]
    tex = None
    if pbr.get("baseColorTexture"):
        tex_i = pbr["baseColorTexture"]["index"]
        tex = js["textures"][tex_i]["source"]
    name = m.get("name") or ""
    glass = name.lower() == "glass" or m.get("alphaMode") == "BLEND" and "shadow" not in name.lower()
    color = tuple(lin_to_srgb(c) if i < 3 else c for i, c in enumerate(base))
    return {"name": name, "color": color, "tex": tex, "glass": glass}


def node_translation(n):
    t = n.get("translation") or [0.0, 0.0, 0.0]
    return t[0], t[1], t[2]


def walk(js, node_i, parent, out):
    n = js["nodes"][node_i]
    tx, ty, tz = node_translation(n)
    wx, wy, wz = parent[0] + tx, parent[1] + ty, parent[2] + tz
    name = n.get("name") or ""
    out.append((node_i, name, (wx, wy, wz), n))
    for ch in n.get("children") or []:
        walk(js, ch, (wx, wy, wz), out)


def scene_nodes(js):
    found = []
    roots = js["scenes"][js.get("scene", 0)]["nodes"]
    for r in roots:
        walk(js, r, (0.0, 0.0, 0.0), found)
    return found


def xform_pos(p, origin):
    return (p[0] + origin[0], p[1] + origin[1], p[2] + origin[2])


def collect_prim(js, binb, mesh_i, origin, local=False):
    mesh = js["meshes"][mesh_i]
    prims = []
    for pr in mesh["primitives"]:
        pos = acc_values(js, binb, pr["attributes"]["POSITION"])
        nrm = acc_values(js, binb, pr["attributes"]["NORMAL"]) if "NORMAL" in pr["attributes"] else [(0, 1, 0)] * len(pos)
        uv = acc_values(js, binb, pr["attributes"]["TEXCOORD_0"]) if "TEXCOORD_0" in pr["attributes"] else [(0, 0)] * len(pos)
        idx = [i[0] for i in acc_values(js, binb, pr["indices"])] if "indices" in pr else list(range(len(pos)))
        if not local:
            pos = [xform_pos(p, origin) for p in pos]
        prims.append({"pos": pos, "nrm": nrm, "uv": uv, "idx": idx, "mat": pr.get("material")})
    return prims


def merge_bucket(bucket):
    pos, nrm, uv, col, idx = [], [], [], [], []
    for part in bucket:
        base = len(pos)
        pos.extend(part["pos"])
        nrm.extend(part["nrm"])
        uv.extend(part["uv"])
        col.extend(part["col"])
        idx.extend(i + base for i in part["idx"])
    return pos, nrm, uv, col, idx


STRIDE = 20  # pos u16x3, nrm i8x3, pad, uv u16x2, col u8x3, pad3


def quantize(pos, nrm, uv, col, idx):
    xs = [p[0] for p in pos]
    ys = [p[1] for p in pos]
    zs = [p[2] for p in pos]
    minx, maxx = min(xs), max(xs)
    miny, maxy = min(ys), max(ys)
    minz, maxz = min(zs), max(zs)
    span = max(maxx - minx, maxy - miny, maxz - minz, 1e-4)
    qs = span / 65534
    vb = bytearray(len(pos) * STRIDE)
    for i, ((x, y, z), (nx, ny, nz), (u, v), (r, g, b)) in enumerate(zip(pos, nrm, uv, col)):
        ln = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
        o = i * STRIDE
        struct.pack_into("<HHH", vb, o, int(round((x - minx) / qs)), int(round((y - miny) / qs)), int(round((z - minz) / qs)))
        struct.pack_into("<bbb", vb, o + 6,
                         int(max(-127, min(127, round(nx / ln * 127)))),
                         int(max(-127, min(127, round(ny / ln * 127)))),
                         int(max(-127, min(127, round(nz / ln * 127)))))
        struct.pack_into("<HH", vb, o + 10, int(max(0, min(65535, round(u * 65535)))), int(max(0, min(65535, round(v * 65535)))))
        vb[o + 14] = int(max(0, min(255, round(r * 255))))
        vb[o + 15] = int(max(0, min(255, round(g * 255))))
        vb[o + 16] = int(max(0, min(255, round(b * 255))))
    if max(idx) > 65535:
        raise SystemExit("index overflow")
    ib = array.array("H", idx).tobytes()
    return {
        "n": len(pos),
        "ni": len(idx),
        "min": [round(minx, 5), round(miny, 5), round(minz, 5)],
        "qs": round(qs, 8),
        "vb": bytes(vb),
        "ib": ib,
    }


def meshopt_encode(records):
    """Compress quantized buffers with the same meshoptimizer codec Pack L already decodes."""
    helper = r"""
const { MeshoptEncoder } = require(process.argv[2]);
const fs = require('fs');
(async () => {
  await MeshoptEncoder.ready;
  const inp = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  const out = [];
  for (const rec of inp) {
    const vb = Buffer.from(rec.vb, 'base64');
    const ib = Buffer.from(rec.ib, 'base64');
    const ev = MeshoptEncoder.encodeVertexBuffer(vb, rec.n, 20);
    const idx = new Uint16Array(ib.buffer, ib.byteOffset, rec.ni);
    const ei = MeshoptEncoder.encodeIndexBuffer(idx, rec.ni, 2);
    out.push({ v: Buffer.from(ev).toString('base64'), i: Buffer.from(ei).toString('base64') });
  }
  fs.writeFileSync(process.argv[4], JSON.stringify(out));
})().catch((e) => { console.error(e); process.exit(1); });
"""
    enc_path = pathlib.Path("/tmp/meshopt-enc/node_modules/meshoptimizer")
    if not enc_path.exists():
        subprocess.check_call(["npm", "install", "meshoptimizer", "--silent"], cwd="/tmp/meshopt-enc")
    with tempfile.TemporaryDirectory() as td:
        td = pathlib.Path(td)
        (td / "enc.js").write_text(helper, encoding="utf-8")
        payload = [{"n": r["n"], "ni": r["ni"], "vb": base64.b64encode(r["vb"]).decode(), "ib": base64.b64encode(r["ib"]).decode()} for r in records]
        (td / "in.json").write_text(json.dumps(payload), encoding="utf-8")
        subprocess.check_call(["node", str(td / "enc.js"), str(enc_path), str(td / "in.json"), str(td / "out.json")])
        encoded = json.loads((td / "out.json").read_text(encoding="utf-8"))
    for rec, enc in zip(records, encoded):
        rec["v"] = enc["v"]
        rec["i"] = enc["i"]
        del rec["vb"]
        del rec["ib"]
    return records


def part_record(kind, tex, glass, packed):
    rec = {"k": kind, "g": 1 if glass else 0, "t": tex if tex is not None else -1}
    rec.update(packed)
    return rec


def bake_one(key, filename, offroad):
    js, binb = load_glb(GLB_DIR / filename)
    nodes = scene_nodes(js)
    images = []
    for i, _im in enumerate(js.get("images") or []):
        blob, mime = image_bytes(js, binb, i)
        images.append({"mime": mime, "b64": base64.b64encode(blob).decode()})

    buckets = {}
    wheels = {}
    body_pts = []

    for _i, name, origin, node in nodes:
        if name in SKIP_NODES or "mesh" not in node:
            continue
        local_wheel = name in WHEEL_NODES
        prims = collect_prim(js, binb, node["mesh"], origin, local=local_wheel)
        if local_wheel:
            wheels[name] = {"origin": origin, "prims": prims}
            continue
        kind = "body"
        if name == "Headlights":
            kind = "head"
        elif name == "Taillights":
            kind = "tail"
        for pr in prims:
            info = mat_info(js, pr["mat"])
            glass = info["glass"] and kind == "body"
            tex = info["tex"]
            color = (1, 1, 1) if tex is not None else info["color"][:3]
            cols = [color] * len(pr["pos"])
            # Merge by role so each car stays at a handful of draw calls:
            # textured body / solid body / glass / lamps.
            if kind == "body" and not glass:
                bucket_key = ("body", tex if tex is not None else -1, 0)
            else:
                bucket_key = (kind, tex if tex is not None else -1, 1 if glass else 0)
            buckets.setdefault(bucket_key, []).append({
                "pos": pr["pos"], "nrm": pr["nrm"], "uv": pr["uv"], "col": cols, "idx": pr["idx"],
            })
            if kind == "body":
                body_pts.extend(pr["pos"])

    packed_parts = []
    part_meta = []
    raw_geos = []
    for (kind, tex, glass), bucket in buckets.items():
        pos, nrm, uv, col, idx = merge_bucket(bucket)
        packed = quantize(pos, nrm, uv, col, idx)
        raw_geos.append(packed)
        part_meta.append((kind, tex, glass, packed))

    wr = 0.3
    ww = 0.22
    places = []
    wheel_geos = {}
    for wname in WHEEL_NODES:
        w = wheels[wname]
        pr = w["prims"][0]
        info = mat_info(js, pr["mat"])
        side = "L" if wname.endswith("L") else "R"
        if side not in wheel_geos:
            color = (1, 1, 1) if info["tex"] is not None else info["color"][:3]
            cols = [color] * len(pr["pos"])
            packed = quantize(pr["pos"], pr["nrm"], pr["uv"], cols, pr["idx"])
            raw_geos.append(packed)
            wheel_geos[side] = {"geo": packed, "tex": info["tex"] if info["tex"] is not None else -1}
            ys = [p[1] for p in pr["pos"]]
            xs = [p[0] for p in pr["pos"]]
            wr = max(wr, max(abs(min(ys)), abs(max(ys))))
            ww = max(ww, max(abs(min(xs)), abs(max(xs))) * 2)
        ox, oy, oz = w["origin"]
        places.append({
            "n": wname,
            "side": side,
            "x": round(ox, 4),
            "y": round(oy, 4),
            "z": round(oz, 4),
            "front": 1 if oz > 0 else 0,
        })
    meshopt_encode(raw_geos)
    packed_parts = [part_record(kind, None if tex < 0 else tex, glass, packed) for kind, tex, glass, packed in part_meta]

    xs = [p[0] for p in body_pts]
    ys = [p[1] for p in body_pts]
    zs = [p[2] for p in body_pts]
    # include wheel outer faces in width
    for pl in places:
        xs.extend((pl["x"] - ww * 0.5, pl["x"] + ww * 0.5))
        zs.extend((pl["z"] - wr, pl["z"] + wr))
        ys.append(pl["y"] + wr)
    minx, maxx = min(xs), max(xs)
    minz, maxz = min(zs), max(zs)
    maxy = max(ys)
    length = maxz - minz
    width = maxx - minx
    rad = round(max(0.92, width * 0.50), 3)
    half = round(length * 0.32, 3)
    offs = [-half, 0.0, half] if length < 5.2 else [-half, -half * 0.38, half * 0.38, half]
    spec = {
        "name": key,
        "offroad": 1 if offroad else 0,
        "wr": round(wr, 4),
        "ww": round(ww, 4),
        "len": round(length, 3),
        "wid": round(width, 3),
        "h": round(maxy, 3),
        "rad": rad,
        "offs": [round(o, 3) for o in offs],
        "img": images,
        "parts": packed_parts,
        "wheelGeo": wheel_geos,
        "wheels": places,
    }
    tris = sum(p["ni"] // 3 for p in packed_parts) + sum(wheel_geos[s]["geo"]["ni"] // 3 for s in wheel_geos)
    print(f"{key:12} {length:.2f} x {width:.2f} x {maxy:.2f} m  tris {tris:4}  parts {len(packed_parts)}  wr {wr:.3f}")
    return spec


def js_literal(spec):
    return "CC0K(" + json.dumps(spec, separators=(",", ":")) + ");"


def main():
    missing = [fn for _k, fn, _o in MODELS if not (GLB_DIR / fn).exists()]
    if missing:
        raise SystemExit("missing GLBs: " + ", ".join(missing))
    specs = [bake_one(k, fn, off) for k, fn, off in MODELS]
    body = "\n".join(js_literal(s) for s in specs)
    text = f"""// CC0 rally and street cars from kayquer/rally-cars-low-poly-3d-models.
// Baked by tools/bake_cc0cars.py. Do not edit the packed records by hand.
// Runtime is fully offline: quantized meshes + embedded PNG atlases, no GLTFLoader.
const CC0 = {{}};
const CC0_TEX = {{}};
function cc0B64(s) {{
  const bin = atob(s), n = bin.length, a = new Uint8Array(n);
  for (let i = 0; i < n; i++) a[i] = bin.charCodeAt(i);
  return a;
}}
function cc0Tex(key, mime, b64) {{
  if (CC0_TEX[key]) return CC0_TEX[key];
  const img = new Image();
  const tex = new THREE.Texture(img);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  img.onload = () => {{ tex.needsUpdate = true; }};
  img.src = 'data:' + mime + ';base64,' + b64;
  CC0_TEX[key] = tex;
  return tex;
}}
function cc0Geo(rec) {{
  const n = rec.n, ni = rec.ni;
  const vb = meshoptB64(rec.v, n, 20, false), ib = meshoptB64(rec.i, ni, 2, true);
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  const dv = new DataView(vb.buffer, vb.byteOffset, vb.byteLength);
  for (let i = 0; i < n; i++) {{
    const o = i * 20;
    pos[i * 3] = rec.min[0] + dv.getUint16(o, true) * rec.qs;
    pos[i * 3 + 1] = rec.min[1] + dv.getUint16(o + 2, true) * rec.qs;
    pos[i * 3 + 2] = rec.min[2] + dv.getUint16(o + 4, true) * rec.qs;
    nrm[i * 3] = dv.getInt8(o + 6) / 127;
    nrm[i * 3 + 1] = dv.getInt8(o + 7) / 127;
    nrm[i * 3 + 2] = dv.getInt8(o + 8) / 127;
    uv[i * 2] = dv.getUint16(o + 10, true) / 65535;
    uv[i * 2 + 1] = dv.getUint16(o + 12, true) / 65535;
    col[i * 3] = vb[o + 14] / 255;
    col[i * 3 + 1] = vb[o + 15] / 255;
    col[i * 3 + 2] = vb[o + 16] / 255;
  }}
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(ib.buffer, ib.byteOffset, ni), 1));
  g.computeBoundingSphere();
  return g;
}}
function cc0BodyMat(tex) {{
  const p = {{ vertexColors: true, color: 0xffffff }};
  if (tex) p.map = tex;
  const m = mkMat(p);
  m.userData.cc0 = 1;
  if (typeof carLookClearcoat === 'function') {{
    // Subtle coat only: keep rally liveries readable instead of washing them out.
    carLookClearcoat(m, false);
    m.reflectivity = TOON ? 0.16 : 0.14;
    m.userData.carReflect = m.reflectivity;
    if (CARLOOK && CARLOOK.cube && typeof carLookBindEnv === 'function') {{
      m.envMap = TOON ? null : CARLOOK.cube;
      if (m.userData.carShader && m.userData.carShader.uniforms.carReflect) m.userData.carShader.uniforms.carReflect.value = m.reflectivity;
    }}
  }}
  return m;
}}
function cc0GlassMat() {{
  return mkMat({{ color: 0x3d6f96, transparent: true, opacity: 0.48, depthWrite: false, vertexColors: false }});
}}
function cc0LampMat(tex, head) {{
  const p = {{
    vertexColors: true, color: 0xffffff,
    emissive: head ? 0xfff2c0 : 0xff1010,
    emissiveIntensity: head ? 0.2 : 0.3,
  }};
  if (tex) p.map = tex;
  return mkMat(p);
}}
function CC0K(spec) {{
  const texs = spec.img.map((im, i) => cc0Tex(spec.name + '_' + i, im.mime, im.b64));
  const parts = spec.parts.map((p) => ({{
    k: p.k, g: p.g, t: p.t, geo: cc0Geo(p),
  }}));
  const wheelGeo = {{
    L: {{ geo: cc0Geo(spec.wheelGeo.L.geo), tex: spec.wheelGeo.L.tex }},
    R: {{ geo: cc0Geo(spec.wheelGeo.R.geo), tex: spec.wheelGeo.R.tex }},
  }};
  const wheels = spec.wheels.map((w) => ({{
    n: w.n, side: w.side, x: w.x, y: w.y, z: w.z, front: !!w.front,
  }}));
  CC0[spec.name] = {{
    name: spec.name, offroad: !!spec.offroad, wr: spec.wr, ww: spec.ww,
    len: spec.len, wid: spec.wid, h: spec.h, rad: spec.rad, offs: spec.offs,
    texs, parts, wheels, wheelGeo,
  }};
}}
(function () {{
  {body}
}})();
function buildCc0Body(c, color) {{
  const K = CC0[c.model];
  const B = c.body;
  c.offs = K.offs.slice(); c.rad = K.rad; c.bus = false;
  c.color = color; c.cc0 = true;
  if (K.offroad) c.offroad = true;
  else if (c.model !== 'rjararaca') c.offroad = false;
  c.wr = K.wr;
  lampMats(c);
  c.geo = null;
  for (const p of K.parts) {{
    const tex = p.t >= 0 ? K.texs[p.t] : null;
    let mat;
    if (p.k === 'head') {{
      mat = cc0LampMat(tex, true); c.headMat = mat;
    }} else if (p.k === 'tail') {{
      mat = cc0LampMat(tex, false); c.tailMat = mat;
    }} else if (p.g) {{
      mat = cc0GlassMat();
    }} else {{
      mat = cc0BodyMat(tex);
    }}
    const mesh = new THREE.Mesh(p.geo, mat);
    mesh.castShadow = !p.g;
    if (p.g) mesh.renderOrder = 2;
    B.add(mesh);
    if (p.k === 'body' && !p.g && !c.bodyMesh) c.bodyMesh = mesh;
    if (TOON && !p.g && p.k === 'body') B.add(new THREE.Mesh(p.geo, hullMats().norm));
  }}
  c.wheels = [];
  const wheelMats = {{}};
  for (const side of ['L', 'R']) {{
    const tkey = K.wheelGeo[side].tex;
    const tex = tkey >= 0 ? K.texs[tkey] : null;
    wheelMats[side] = cc0BodyMat(tex);
  }}
  for (const w of K.wheels) {{
    const pv = new THREE.Group();
    pv.position.set(w.x, w.y, w.z);
    c.g.add(pv);
    const mesh = new THREE.Mesh(K.wheelGeo[w.side].geo, wheelMats[w.side]);
    mesh.castShadow = true;
    pv.add(mesh);
    c.wheels.push({{ pv, w: mesh, front: w.front }});
  }}
}}
const CC0_RALLY = [
  {{ model: 'ragata', pl: 'Ágata 16', en: 'Ágata 16', rolePl: 'rajd C5 Elite', roleEn: 'C5 Elite rally' }},
  {{ model: 'rturmalina', pl: 'Turmalina 16', en: 'Turmalina 16', rolePl: 'rajd C5', roleEn: 'C5 rally' }},
  {{ model: 'rvendaval', pl: 'Vendaval B', en: 'Vendaval B', rolePl: 'rajd C6 Grupa B', roleEn: 'C6 Group B rally' }},
  {{ model: 'rcorisco', pl: 'Corisco 20', en: 'Corisco 20', rolePl: 'rajd C4', roleEn: 'C4 rally' }},
  {{ model: 'rjararaca', pl: 'Jararaca 30', en: 'Jararaca 30', rolePl: 'teren C7', roleEn: 'C7 off-road' }},
];
function cc0StreetModel(i) {{
  if (typeof CC0 === 'undefined' || !CC0.sbrigadeiro) return '';
  if (i % 4 === 0) return 'sbrigadeiro';
  if (i % 4 === 1) return 'sjujuba';
  return '';
}}
const CC0_DRIVE = {{
  ragata: {{ maxv: 58, acc: 18.5, brk: 32, grip: 11.4, steer: 0.64, gears: 5 }},
  rturmalina: {{ maxv: 56, acc: 18, brk: 31, grip: 11.2, steer: 0.63, gears: 5 }},
  rvendaval: {{ maxv: 66, acc: 21, brk: 34, grip: 11.8, steer: 0.62, gears: 5 }},
  rcorisco: {{ maxv: 52, acc: 16.5, brk: 30, grip: 10.8, steer: 0.64, gears: 5 }},
}};
function cc0DriveStats(c) {{
  if (!c || !c.model) return null;
  return CC0_DRIVE[c.model] || null;
}}
function spawnCc0RallyCars() {{
  if (!RALLY.start || typeof CC0 === 'undefined' || !CC0.ragata) return;
  const s = RALLY.start;
  const h = s.h;
  const spots = [
    {{ model: 'ragata', along: 0, side: -2.15 }},
    {{ model: 'rturmalina', along: 0, side: 2.15 }},
    {{ model: 'rvendaval', along: -6.4, side: -2.15 }},
    {{ model: 'rcorisco', along: -6.4, side: 2.15 }},
  ];
  RALLY.cc0 = [];
  for (const sp of spots) {{
    const x = s.x + s.dx * sp.along + s.px * sp.side;
    const z = s.z + s.dz * sp.along + s.pz * sp.side;
    const c = new Car(scene, 0xffffff, x, z, h, {{ model: sp.model }});
    c.offroad = false;
    c.cc0Rally = true;
    c.st = cc0DriveStats(c);
    cars.push(c);
    RALLY.cc0.push(c);
  }}
  const agata = RALLY.cc0.find((c) => c.model === 'ragata');
  if (agata) RALLY.car = agata;
  const [jx, jz] = typeof findFree === 'function' ? findFree(-980, 2680, 2.6) : [-980, 2680];
  const pickup = new Car(scene, 0xffffff, jx, jz, 0.4, {{ model: 'rjararaca', offroad: true }});
  pickup.cc0Rally = true;
  pickup.offroad = true;
  cars.push(pickup);
  RALLY.jararaca = pickup;
  try {{
    window.__cc0 = {{
      models: Object.keys(CC0),
      rally: () => (RALLY.cc0 || []).map((c) => ({{ model: c.model, x: c.x, z: c.z, y: c.y, wr: c.wr, wheels: c.wheels.length, h: c.h }})),
      traffic: () => (typeof TR !== 'undefined' ? TR.pool.concat(TR.agents) : []).filter((c) => c.cc0).map((c) => c.model),
    }};
  }} catch (e) {{ /* no window */ }}
}}
"""
    OUT.write_text(text, encoding="utf-8")
    print(f"wrote {OUT}  {OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
