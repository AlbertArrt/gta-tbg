#!/usr/bin/env python3
"""Paczka G: wysokości i typy dachów centrum Tarnobrzega z lidaru GUGiK.

Źródła (pobrane 2026-12-14 z opendata.geoportal.gov.pl, arkusz M-34-56-A-d-1-2):
- NMPT 2025, skaning laserowy, siatka 0,5 m (tools/lidar-data/nmpt_2025.asc)
- NMT 2023, skaning laserowy, siatka 1 m (tools/lidar-data/nmt_2023.asc)
Wysokość budynku = NMPT - NMT w obrysie z OSM (data/tarnobrzeg.json).
Odwzorowanie gry: x = wschód, z = południe względem origin 50.5744, 21.6724;
przesunięcie (+13, -4) m dopasowane maksymalizacją NMPT-NMT wewnątrz obrysów.
Wynik: src/01c_lidar.js — LIDAR_ROOFS[indeks budynku] = [wysokość*10, typ, wysokość dachu*10]
typ: 0 płaski, 1 dwuspadowy (kalenica), 2 wielospadowy (piramida).
Źródło danych: GUGiK.
"""
import json
import pathlib

import numpy as np
from shapely.geometry import Polygon, Point

ROOT = pathlib.Path(__file__).resolve().parents[1]
E0, N0 = 689161.54, 304225.62  # origin gry w EPSG:2180
DX, DZ = 13, -4                # dopasowane przesunięcie (m)
XLL, YLL = 687983.0, 302862.0  # lewy dolny środek komórki arkusza
TOP = YLL + 4790 * 0.5         # 305257
RADIUS = 500                   # centrum: 1x1 km wokół Rynku (-7, 10)


def load(p):
    with open(p) as f:
        for _ in range(6):
            next(f)
        return np.loadtxt(f, dtype=np.float32)


def main():
    nmpt = load(ROOT / "tools/lidar-data/nmpt_2025.asc")
    nmt = load(ROOT / "tools/lidar-data/nmt_2023.asc")
    data = json.loads((ROOT / "data/tarnobrzeg.json").read_text())
    kinds = data["bKinds"]
    out = {}
    stats = {"center": 0, "kept": 0, "flat": 0, "gabled": 0, "hip": 0, "skipped": 0}
    examples = []
    for bi, b in enumerate(data["buildings"]):
        ring = [v / 2 for v in b[3]]
        xs, zs = ring[0::2], ring[1::2]
        cx, cz = sum(xs) / len(xs), sum(zs) / len(zs)
        if abs(cx + 7) > RADIUS or abs(cz - 10) > RADIUS:
            continue
        stats["center"] += 1
        poly = Polygon(zip(xs, zs))
        if not poly.is_valid or poly.area < 12:
            stats["skipped"] += 1
            continue
        inner = poly.buffer(-1.0)
        if inner.is_empty:
            inner = poly.buffer(-0.4)
        if inner.is_empty:
            stats["skipped"] += 1
            continue
        minx, minz, maxx, maxz = inner.bounds
        vals = []
        for x in np.arange(minx, maxx, 1.0):
            for z in np.arange(minz, maxz, 1.0):
                if not inner.contains(Point(x, z)):
                    continue
                E, N = E0 + DX + x, N0 + DZ - z
                c = int(round((E - XLL) / 0.5)); r = int(round((TOP - N) / 0.5))
                c2 = int(round(E - XLL)); r2 = int(round(TOP - N))
                if 0 <= r < nmpt.shape[0] and 0 <= c < nmpt.shape[1] and \
                   0 <= r2 < nmt.shape[0] and 0 <= c2 < nmt.shape[1]:
                    a, g = nmpt[r, c], nmt[r2, c2]
                    if a > -100 and g > -100:
                        vals.append(float(a - g))
        if len(vals) < 8:
            stats["skipped"] += 1
            continue
        v = np.array(vals)
        cover = float((v > 2).mean())
        roof = v[v > 1.5]
        if cover < 0.35 or len(roof) < 6:
            stats["skipped"] += 1
            continue
        h98, h90, h50, h35 = (float(np.percentile(roof, q)) for q in (98, 90, 50, 35))
        if h98 < 2.2 or h98 > 60:
            stats["skipped"] += 1
            continue
        if h90 - h50 < 0.8 and h98 - h90 < 1.1:
            typ, roof_h = 0, 0.0
            height = h90 + 0.3
        elif h98 - h50 > 1.4:
            # dwuspadowy, gdy większość połaci jest wyraźnie poniżej kalenicy
            typ = 1 if h50 < h98 - 1.6 else 2
            roof_h = min(6.0, 0.45 * h98, max(0.8, h98 - h35))
            height = h98
        else:
            typ, roof_h, height = 2, min(6.0, 0.45 * h98, max(0.6, h98 - h35)), h98
        out[bi] = [int(round(height * 10)), typ, int(round(roof_h * 10))]
        stats["kept"] += 1
        stats[["flat", "gabled", "hip"][typ]] += 1
        if abs(cx + 7) < 130 and abs(cz - 10) < 130 and len(examples) < 14:
            examples.append((bi, kinds[b[1]], round(cx), round(cz), "gra", b[0] / 10,
                             "lidar", round(height, 1), "typ", typ, "dach", round(roof_h, 1)))
    body = ",".join(f"{k}:[{v[0]},{v[1]},{v[2]}]" for k, v in sorted(out.items()))
    js = ("// Paczka G: prawdziwe wysokości i typy dachów centrum z lidaru.\n"
          "// Źródło danych: GUGiK (NMPT 2025 + NMT 2023, skaning laserowy, arkusz M-34-56-A-d-1-2).\n"
          "// LIDAR_ROOFS[indeks budynku w data.buildings] = [wysokość*10, typ, wysokość dachu*10]\n"
          "// typ: 0 płaski, 1 dwuspadowy, 2 wielospadowy. Generowane: tools/lidar_roofs.py\n"
          f"const LIDAR_ROOFS = {{{body}}};\n")
    (ROOT / "src/01c_lidar.js").write_text(js)
    print(stats)
    print("plik src/01c_lidar.js:", len(js), "bajtów")
    for e in examples:
        print(e)


if __name__ == "__main__":
    main()
