#!/usr/bin/env python3
"""Paczka O: kolory dachów i tony zieleni z ortofoto GUGiK 2025.

Ortofoto pobrane usługą WMS HighResolution (kafle 2x2 km, 1 m/px)
do tools/lidar-data/orto/orto_{ix}_{iz}.jpg; ix: x od -4800 co 2000,
iz: z od -3400 co 2000 (współrzędne gry). Przesunięcie (+13, +4) w
próbkowaniu jak w tools/lidar_roofs.py (dopasowanie obrysów OSM).
Dla budynku: mediana koloru wewnątrz obrysu (bufor -1,2 m), odrzucane
piksele roślinności, wody i głębokiego cienia; kolor przygaszony/
podbity pod styl malarski. Dla obszarów zieleni: mediana tonu.
Wynik: src/01f_roofcolors.js — palety + indeksy base64 (255 = brak).
Źródło danych: GUGiK.
"""
import base64
import colorsys
import json
import pathlib

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
ORTO = ROOT / "tools/lidar-data/orto"
DX, DZ = 13, 4  # przesunięcie próbkowania (m), jak lidar paczki G

_tiles = {}


def pixel(x, z):
    """Kolor ortofoto w punkcie gry (x, z) albo None poza kaflem."""
    sx, sz = x + DX, z + DZ
    ix = int((sx + 4800) // 2000)
    iz = int((sz + 3400) // 2000)
    if not (0 <= ix < 5 and 0 <= iz < 5):
        return None
    if (ix, iz) not in _tiles:
        p = ORTO / f"orto_{ix}_{iz}.jpg"
        _tiles[(ix, iz)] = np.asarray(Image.open(p).convert("RGB"))
    img = _tiles[(ix, iz)]
    px = int(sx - (-4800 + ix * 2000))
    py = int(sz - (-3400 + iz * 2000))
    if 0 <= px < 2000 and 0 <= py < 2000:
        return img[py, px].astype(float)
    return None


def _inside(x, z, ring):
    inside = False
    n = len(ring) // 2
    j = n - 1
    for i in range(n):
        xi, zi = ring[i * 2], ring[i * 2 + 1]
        xj, zj = ring[j * 2], ring[j * 2 + 1]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi:
            inside = not inside
        j = i
    return inside


def _edge_dist(x, z, ring):
    best = 1e18
    n = len(ring) // 2
    for i in range(n):
        x1, z1 = ring[i * 2], ring[i * 2 + 1]
        x2, z2 = ring[(i + 1) % n * 2], ring[(i + 1) % n * 2 + 1]
        dx, dz = x2 - x1, z2 - z1
        L2 = dx * dx + dz * dz or 1e-9
        t = max(0.0, min(1.0, ((x - x1) * dx + (z - z1) * dz) / L2))
        d = (x - x1 - t * dx) ** 2 + (z - z1 - t * dz) ** 2
        if d < best:
            best = d
    return best ** 0.5


def sample_poly(ring, step=1.0, shrink=1.2, max_pts=900):
    xs, zs = ring[0::2], ring[1::2]
    minx, maxx, minz, maxz = min(xs), max(xs), min(zs), max(zs)
    # powierzchnia przybliżona wzorem sznurowadła
    area = abs(sum(ring[i * 2] * ring[(i + 1) % (len(ring) // 2) * 2 + 1]
                   - ring[(i + 1) % (len(ring) // 2) * 2] * ring[i * 2 + 1]
                   for i in range(len(ring) // 2))) / 2
    if area < 8:
        return None, 0
    step = max(step, (area / max_pts) ** 0.5)
    for margin in (shrink, shrink / 2, 0.0):
        pts = []
        x = minx + step / 2
        while x < maxx:
            z = minz + step / 2
            while z < maxz:
                if _inside(x, z, ring) and (margin == 0 or _edge_dist(x, z, ring) >= margin):
                    c = pixel(x, z)
                    if c is not None:
                        pts.append(c)
                z += step
            x += step
        if len(pts) >= 4:
            return np.array(pts), len(pts)
    return None, 0


def roof_color(pts):
    r, g, b = pts[:, 0], pts[:, 1], pts[:, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    veg = (g > r + 6) & (g > b + 6)
    water = (b > r + 18) & (b > g + 8)
    shadow = lum < 38
    keep = ~(veg | water | shadow)
    if keep.sum() < max(4, 0.25 * len(pts)):
        return None
    kept = pts[keep]
    # dominujący klaster koloru (koszyk 32) zamiast mediany całości:
    # dziedziniec z trawą w obrysie nie miesza się z kolorem dachu
    bins = (kept // 32).astype(int)
    keys = bins[:, 0] * 64 + bins[:, 1] * 8 + bins[:, 2]
    vals, counts = np.unique(keys, return_counts=True)
    kept = kept[keys == vals[counts.argmax()]]
    med = np.median(kept, axis=0) / 255.0
    h, s, v = colorsys.rgb_to_hsv(*med)
    # styl malarski: nasycenie w górę, jasność w bezpieczny zakres;
    # szare dachy lekko rozjaśnione, by nie ginęły w cieniu gry
    if s < 0.22:
        # ciepły szary/brązowy dach z ortofoto: nie robić z niego oliwki
        v = min(0.86, max(0.42, v * 1.12))
        s = s * 0.55
    else:
        s = min(0.68, s * 1.02)
        v = min(0.84, max(0.30, v * 1.06))
    rgb = colorsys.hsv_to_rgb(h, s, v)
    return tuple(int(round(c * 255)) for c in rgb)


def grass_color(pts):
    r, g, b = pts[:, 0], pts[:, 1], pts[:, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    keep = (lum > 45) & (lum < 225)
    if keep.sum() < max(4, 0.3 * len(pts)):
        return None
    med = np.median(pts[keep], axis=0) / 255.0
    h, s, v = colorsys.rgb_to_hsv(*med)
    # ton z ortofoto przygaszony ku palecie gry: jaśniej i czyściej
    s = min(0.72, max(0.28, s * 1.15))
    v = min(0.92, max(0.52, v * 1.35))
    rgb = colorsys.hsv_to_rgb(h, s, v)
    return tuple(int(round(c * 255)) for c in rgb)


def quantize(colors, n=220):
    """colors: lista RGB lub None -> (paleta hex, indeksy bytes, 255=brak)."""
    present = [c for c in colors if c is not None]
    img = Image.new("RGB", (len(present), 1))
    img.putdata(present)
    q = img.quantize(colors=n, method=Image.MEDIANCUT)
    pal = q.getpalette()[: n * 3]
    palette = [pal[i * 3] << 16 | pal[i * 3 + 1] << 8 | pal[i * 3 + 2]
               for i in range(n)]
    qidx = list(q.getdata())
    out = bytearray()
    it = iter(qidx)
    for c in colors:
        out.append(next(it) if c is not None else 255)
    return palette, bytes(out)


def main():
    data = json.loads((ROOT / "data/tarnobrzeg.json").read_text())
    kinds = data["bKinds"]
    roofs = []
    stats = {"ok": 0, "skip": 0}
    for b in data["buildings"]:
        ring = [v / 2 for v in b[3]]
        if kinds[b[1]] in ("church", "chapel", "castle"):
            roofs.append(None)
            stats["skip"] += 1
            continue
        pts, _ = sample_poly(ring)
        c = roof_color(pts) if pts is not None else None
        roofs.append(c)
        stats["ok" if c else "skip"] += 1
    print("dachy:", stats, "z", len(roofs))
    rpal, ridx = quantize(roofs, 220)

    green = {"grass", "park", "forest", "farmland", "cemetery", "pitch",
             "wetland", "scrub", "garden", "allotments", "orchard",
             "residential"}
    areas = []
    astats = {"ok": 0, "skip": 0}
    for a in data["areas"]:
        kind = data["areaKinds"][a[0]]
        if kind not in green:
            areas.append(None)
            astats["skip"] += 1
            continue
        ring = [v / 2 for v in a[1]]
        pts, _ = sample_poly(ring, step=2.0, shrink=2.0, max_pts=500)
        c = grass_color(pts) if pts is not None else None
        areas.append(c)
        astats["ok" if c else "skip"] += 1
    print("zielenie:", astats, "z", len(areas))
    apal, aidx = quantize(areas, 96)

    def b64(b):
        return base64.b64encode(b).decode()

    js = (
        "// Paczka O: prawdziwe kolory dachów i tony zieleni z ortofoto.\n"
        "// Źródło danych: GUGiK (ortofotomapa 2025, WMS HighResolution).\n"
        "// Indeksy base64 per budynek/obszar w data; 255 = brak danych.\n"
        "// Generowane: tools/roof_colors.py\n"
        f"const ROOF_PAL = [{','.join(str(c) for c in rpal)}];\n"
        f"const ROOF_IDX = '{b64(ridx)}';\n"
        f"const GRASS_PAL = [{','.join(str(c) for c in apal)}];\n"
        f"const GRASS_IDX = '{b64(aidx)}';\n"
        "const _b64idx = (s) => { const bin = atob(s); const a = new Uint8Array(bin.length);"
        " for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };\n"
        "const ROOF_COLOR_IDX = _b64idx(ROOF_IDX);\n"
        "const GRASS_COLOR_IDX = _b64idx(GRASS_IDX);\n"
    )
    (ROOT / "src/01f_roofcolors.js").write_text(js)
    print("plik src/01f_roofcolors.js:", len(js), "bajtów")
    # przykładowe kolory centrum
    shown = 0
    for i, c in enumerate(roofs):
        if c and shown < 12:
            ring = [v / 2 for v in data["buildings"][i][3]]
            cx = sum(ring[0::2]) / (len(ring) / 2)
            cz = sum(ring[1::2]) / (len(ring) / 2)
            if abs(cx) < 250 and abs(cz) < 250:
                print(i, kinds[data["buildings"][i][1]], round(cx), round(cz),
                      "#%02x%02x%02x" % c)
                shown += 1


if __name__ == "__main__":
    main()
