#!/usr/bin/env python3
"""Paczka O: rozszerzenie lidaru poza centrum + prawdziwe korony drzew.

Arkusze GUGiK 2025 (NMPT 0,5 m + NMT 1 m, PL-EVRF2007-NH) w
tools/lidar-data/: A-d-1-2 (centrum), A-d-2-1 (wschód/Serbinów),
A-d-1-4 (południe/osiedla), A-d-1-3 (Jezioro i Zwierzyniec).
Wysokość/typ dachu jak paczka G (tools/lidar_roofs.py), ale dla całego
obszaru arkuszy; wynik kodowany zwarcie w src/01c_lidar.js
(delta indeksu varint + wysokość*2 + typ/roofH w 2 bajtach, base64).
Korony: lokalne maksima NMPT-NMT 5-28 m, zieleń na ortofoto, poza
obrysami budynków; wynik src/01g_crowns.js (x,z int16 + skala, base64).
Źródło danych: GUGiK.
"""
import base64
import glob
import json
import pathlib
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from roof_colors import _inside, _edge_dist, pixel  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
E0, N0 = 689161.54, 304225.62
DX, DZ = 13, -4
SHEETS = ["M-34-56-A-d-1-2", "M-34-56-A-d-2-1",
          "M-34-56-A-d-1-4", "M-34-56-A-d-1-3"]


def load_asc(pattern):
    p = glob.glob(str(ROOT / "tools/lidar-data" / pattern))[0]
    hdr = {}
    with open(p) as f:
        for _ in range(6):
            k, v = f.readline().split()
            hdr[k.lower()] = float(v)
    arr = np.loadtxt(p, skiprows=6, dtype=np.float32)
    return hdr, arr


def sheet_grids(godlo):
    nh, nmpt = load_asc(f"nmpt_*{godlo}.asc")
    th, nmt = load_asc(f"nmt_*{godlo}.asc")
    return nh, nmpt, th, nmt


def height_at(x, z, nh, nmpt, th, nmt):
    """NMPT-NMT w punkcie gry (x, z) albo None."""
    E, N = E0 + DX + x, N0 + DZ - z
    c = int(round((E - nh["xllcenter"]) / nh["cellsize"]))
    r = int(round((nh["yllcenter"] + (nh["nrows"] - 1) * nh["cellsize"] - N)
                  / nh["cellsize"]))
    c2 = int(round((E - th["xllcenter"]) / th["cellsize"]))
    r2 = int(round((th["yllcenter"] + (th["nrows"] - 1) * th["cellsize"] - N)
                   / th["cellsize"]))
    if (0 <= r < nmpt.shape[0] and 0 <= c < nmpt.shape[1]
            and 0 <= r2 < nmt.shape[0] and 0 <= c2 < nmt.shape[1]):
        a, g = float(nmpt[r, c]), float(nmt[r2, c2])
        if a > -100 and g > -100:
            return a - g
    return None


def building_lidar(ring, grids):
    xs, zs = ring[0::2], ring[1::2]
    minx, maxx, minz, maxz = min(xs), max(xs), min(zs), max(zs)
    vals = []
    for margin in (1.0, 0.4, 0.0):
        vals = []
        x = minx + 0.5
        while x < maxx:
            z = minz + 0.5
            while z < maxz:
                if _inside(x, z, ring) and (margin == 0
                                            or _edge_dist(x, z, ring) >= margin):
                    h = height_at(x, z, *grids)
                    if h is not None:
                        vals.append(h)
                z += 1.0
            x += 1.0
        if len(vals) >= 8:
            break
    if len(vals) < 8:
        return None
    v = np.array(vals)
    cover = float((v > 2).mean())
    roof = v[v > 1.5]
    if cover < 0.35 or len(roof) < 6:
        return None
    h98, h90, h50, h35 = (float(np.percentile(roof, q))
                          for q in (98, 90, 50, 35))
    if h98 < 2.2 or h98 > 60:
        return None
    if h90 - h50 < 0.8 and h98 - h90 < 1.1:
        typ, roof_h, height = 0, 0.0, h90 + 0.3
    elif h98 - h50 > 1.4:
        typ = 1 if h50 < h98 - 1.6 else 2
        roof_h = min(6.0, 0.45 * h98, max(0.8, h98 - h35))
        height = h98
    else:
        typ = 2
        roof_h = min(6.0, 0.45 * h98, max(0.6, h98 - h35))
        height = h98
    return [int(round(height * 10)), typ, int(round(roof_h * 10))]


def crowns_for_sheet(grids, buildings_by_cell):
    """Lokalne maksima roślinności NMPT-NMT na siatce 2 m."""
    nh, nmpt, th, nmt = grids
    # NMPT 0,5 m -> 1 m (max 2x2), przycięte do rozmiaru NMT
    rows = min(nmt.shape[0], nmpt.shape[0] // 2)
    cols = min(nmt.shape[1], nmpt.shape[1] // 2)
    h1 = nmpt[: rows * 2, : cols * 2]
    h1 = h1.reshape(rows, 2, cols, 2).max(axis=(1, 3))
    ground = nmt[:rows, :cols]
    diff = h1 - ground
    diff[(h1 < -100) | (ground < -100)] = 0
    # siatka 2 m: max 2x2
    d2 = diff[: diff.shape[0] // 2 * 2, : diff.shape[1] // 2 * 2]
    d2 = d2.reshape(d2.shape[0] // 2, 2, d2.shape[1] // 2, 2).max(axis=(1, 3))
    cand = []
    R = 4  # okno 9x9 komórek 2 m = 18 m
    padded = np.pad(d2, R, mode="constant")
    for r in range(d2.shape[0]):
        row = d2[r]
        for c in range(d2.shape[1]):
            h = row[c]
            if h < 5 or h > 28:
                continue
            if padded[r:r + 2 * R + 1, c:c + 2 * R + 1].max() > h:
                continue
            # współrzędne gry środka komórki
            E = th["xllcenter"] + (c * 2 + 0.5)
            N = th["yllcenter"] + (th["nrows"] - 1) - (r * 2 + 0.5)
            x = E - E0 - DX
            z = N0 + DZ - N
            cand.append((float(h), x, z))
    # poza budynkami i tylko zieleń na ortofoto
    out = []
    for h, x, z in cand:
        cell = (int(x // 64), int(z // 64))
        inside = False
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                for ring in buildings_by_cell.get((cell[0] + dx,
                                                   cell[1] + dz), ()):
                    if _inside(x, z, ring):
                        inside = True
                        break
                if inside:
                    break
            if inside:
                break
        if inside:
            continue
        col = pixel(x, z)
        if col is None:
            continue
        r_, g_, b_ = col
        if not (g_ > r_ + 8 and g_ > b_ + 8):
            continue
        out.append((h, x, z))
    return out


def main():
    data = json.loads((ROOT / "data/tarnobrzeg.json").read_text())
    kinds = data["bKinds"]
    # obrysy budynków w komórkach 64 m (do odrzucania koron na dachach)
    by_cell = {}
    cents = []
    for b in data["buildings"]:
        ring = [v / 2 for v in b[3]]
        xs, zs = ring[0::2], ring[1::2]
        cx, cz = sum(xs) / len(xs), sum(zs) / len(zs)
        cents.append((cx, cz))
        by_cell.setdefault((int(cx // 64), int(cz // 64)), []).append(ring)

    lidar = {}
    crowns = []
    for godlo in SHEETS:
        grids = sheet_grids(godlo)
        nh = grids[0]
        # zasięg arkusza we współrzędnych gry
        x_min = nh["xllcenter"] - E0 - DX
        x_max = x_min + nh["ncols"] * nh["cellsize"]
        z_max = N0 + DZ - nh["yllcenter"]
        z_min = z_max - nh["nrows"] * nh["cellsize"]
        n0 = len(lidar)
        for bi, b in enumerate(data["buildings"]):
            if bi in lidar or kinds[b[1]] in ("church", "chapel"):
                continue
            cx, cz = cents[bi]
            if not (x_min <= cx <= x_max and z_min <= cz <= z_max):
                continue
            ring = [v / 2 for v in b[3]]
            if abs(sum(ring[0::2]) / (len(ring) / 2)) > 1e9:
                continue
            res = building_lidar(ring, grids)
            if res:
                lidar[bi] = res
        c = crowns_for_sheet(grids, by_cell)
        crowns.extend(c)
        print(godlo, "budynki +", len(lidar) - n0, "razem", len(lidar),
              "korony kandydaci", len(c), flush=True)
        del grids

    # korony: min. odstęp 14 m, najwyższe najpierw, limit 2400
    crowns.sort(reverse=True)
    kept = []
    grid = {}
    for h, x, z in crowns:
        cell = (int(x // 14), int(z // 14))
        ok = True
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                for kx, kz in grid.get((cell[0] + dx, cell[1] + dz), ()):
                    if (x - kx) ** 2 + (z - kz) ** 2 < 14 ** 2:
                        ok = False
        if not ok:
            continue
        kept.append((h, x, z))
        grid.setdefault(cell, []).append((x, z))
        if len(kept) >= 2400:
            break
    print("korony zachowane:", len(kept))

    # kodowanie lidaru: delta indeksu (varint) + [wysokość*2, typ<<6|dach*2]
    buf = bytearray()
    prev = 0
    for bi in sorted(lidar):
        h10, typ, r10 = lidar[bi]
        delta = bi - prev
        prev = bi
        while delta >= 128:
            buf.append((delta & 127) | 128)
            delta >>= 7
        buf.append(delta)
        buf.append(min(255, round(h10 / 5)))          # wysokość co 0,5 m
        buf.append((typ << 6) | min(63, round(r10 / 5)))  # dach co 0,5 m
    js = (
        "// Paczki G+O: prawdziwe wysokości i typy dachów z lidaru GUGiK 2025\n"
        "// (NMPT 0,5 m + NMT 1 m; centrum, wschód, południe i Jezioro).\n"
        "// Źródło danych: GUGiK. Generowane: tools/lidar_extend.py\n"
        "// Kodowanie: delta indeksu budynku (varint), wysokość*2, typ<<6|dach*2.\n"
        f"const LIDAR_B64 = '{base64.b64encode(bytes(buf)).decode()}';\n"
        "const LIDAR_ROOFS = (() => {\n"
        "  const bin = atob(LIDAR_B64); const out = {}; let i = 0, bi = 0;\n"
        "  while (i < bin.length) {\n"
        "    let d = 0, sh = 0, b;\n"
        "    do { b = bin.charCodeAt(i++); d |= (b & 127) << sh; sh += 7; } while (b & 128);\n"
        "    bi += d;\n"
        "    out[bi] = [bin.charCodeAt(i) * 5, bin.charCodeAt(i + 1) >> 6,\n"
        "               (bin.charCodeAt(i + 1) & 63) * 5];\n"
        "    i += 2;\n"
        "  }\n"
        "  return out;\n"
        "})();\n"
    )
    (ROOT / "src/01c_lidar.js").write_text(js)
    print("lidar budynków:", len(lidar), "plik:", len(js), "bajtów")

    cbuf = bytearray()
    for h, x, z in kept:
        scale = max(6, min(20, round(h / 9 * 10)))  # skala korony *10
        cbuf += int(round(x)).to_bytes(2, "little", signed=True)
        cbuf += int(round(z)).to_bytes(2, "little", signed=True)
        cbuf.append(scale)
    js = (
        "// Paczka O: prawdziwe korony drzew z lidaru GUGiK 2025 (NMPT-NMT),\n"
        "// centrum, osiedla i Jezioro. Źródło danych: GUGiK.\n"
        "// Kodowanie base64: x,z int16 LE + skala korony*10. Generowane:\n"
        "// tools/lidar_extend.py\n"
        f"const CROWN_B64 = '{base64.b64encode(bytes(cbuf)).decode()}';\n"
        "const LIDAR_CROWNS = (() => {\n"
        "  const bin = atob(CROWN_B64); const out = [];\n"
        "  for (let i = 0; i + 4 < bin.length; i += 5) {\n"
        "    const x = bin.charCodeAt(i) | (bin.charCodeAt(i + 1) << 8);\n"
        "    const z = bin.charCodeAt(i + 2) | (bin.charCodeAt(i + 3) << 8);\n"
        "    out.push([x > 32767 ? x - 65536 : x, z > 32767 ? z - 65536 : z,\n"
        "              bin.charCodeAt(i + 4) / 10]);\n"
        "  }\n"
        "  return out;\n"
        "})();\n"
    )
    (ROOT / "src/01g_crowns.js").write_text(js)
    print("korony:", len(kept), "plik:", len(js), "bajtów")


if __name__ == "__main__":
    main()
