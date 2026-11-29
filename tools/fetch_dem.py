#!/usr/bin/env python3
"""Pobiera NMT (GUGiK, siatka 1 m) dla otoczenia Tarnobrzega i zapisuje małą siatkę do gry.

Dlaczego nie WCS: usługa WCS Geoportalu przy zmniejszaniu rastra (SCALESIZE/SCALEFACTOR)
zwraca 0 dla większości komórek, więc nie nadaje się do pobrania zdziesiątkowanej siatki.
Używamy oficjalnego API wysokości punktu (GetHByPointList) na tej samej bazie NMT:
x = northing, y = easting w układzie PL-1992 (EPSG:2180), wysokości w PL-EVRF2007-NH.

Wynik: data/tarnobrzeg_dem.json — siatka n×n co step metrów, wysokości w metrach
względem BASE (żeby liczby były małe), rząd 0 = północ, kolumna 0 = zachód.
"""
import json
import math
import pathlib
import time
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "tarnobrzeg_dem.json"

ORIGIN_LAT, ORIGIN_LON = 50.5744, 21.6724  # ten sam origin co data/tarnobrzeg.json
N = 161              # 161 x 161 punktów
STEP = 500           # 500 m -> 80 x 80 km
BASE = 160           # metry n.p.m., wartość odniesienia dla wysokości w grze
BATCH = 400          # punktów na jedno zapytanie (krótszy URL)
API = "https://services.gugik.gov.pl/nmt/?request=GetHByPointList&list="


def to2180(lon, lat):
    """EPSG:4326 -> EPSG:2180 (PL-1992): tmerc, GRS80, lon0=19, k=0.9993."""
    a, f = 6378137.0, 1 / 298.257222101
    e2 = f * (2 - f)
    ep2 = e2 / (1 - e2)
    lon0, k0, x0, y0 = math.radians(19), 0.9993, 500000.0, -5300000.0
    p, l = math.radians(lat), math.radians(lon) - lon0
    n = a / math.sqrt(1 - e2 * math.sin(p) ** 2)
    t = math.tan(p) ** 2
    c = ep2 * math.cos(p) ** 2
    aa = math.cos(p) * l
    m = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p
             - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * p)
             + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * p)
             - (35 * e2 ** 3 / 3072) * math.sin(6 * p))
    east = x0 + k0 * n * (aa + (1 - t + c) * aa ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * ep2) * aa ** 5 / 120)
    north = y0 + k0 * (m + n * math.tan(p) * (aa * aa / 2 + (5 - t + 9 * c + 4 * c * c) * aa ** 4 / 24
                                              + (61 - 58 * t + t * t + 600 * c - 330 * ep2) * aa ** 6 / 720))
    return east, north


def fetch(points):
    """points: [(northing, easting)] -> [(northing, easting, h)] w tej samej kolejności."""
    query = ",".join(f"{n:.0f} {e:.0f}" for n, e in points)
    url = API + urllib.parse.quote(query, safe=",")
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                text = r.read().decode("utf-8", "replace")
            out = []
            for item in text.split(","):
                parts = item.split()
                if len(parts) == 3:
                    out.append((float(parts[0]), float(parts[1]), float(parts[2])))
            if len(out) == len(points):
                return out
            raise RuntimeError(f"expected {len(points)} heights, got {len(out)}")
        except Exception as exc:  # usługa czasem zwraca 502 — ponawiamy
            if attempt == 3:
                raise
            print(f"  retry ({exc})")
            time.sleep(2 + attempt * 2)
    return []


def main():
    half = (N - 1) // 2
    east0, north0 = to2180(ORIGIN_LON, ORIGIN_LAT)
    pts, keys = [], []
    for j in range(N):          # j rośnie na południe -> northing maleje
        for i in range(N):      # i rośnie na wschód
            x = (i - half) * STEP
            z = (j - half) * STEP
            pts.append((north0 - z, east0 + x))
            keys.append((j, i))
    print(f"origin 2180: E={east0:.0f} N={north0:.0f}; {N}x{N} co {STEP} m = {N*STEP/1000:.0f} km")

    heights = [None] * (N * N)
    for start in range(0, len(pts), BATCH):
        chunk = pts[start:start + BATCH]
        got = fetch(chunk)
        for k, (_, _, h) in enumerate(got):
            j, i = keys[start + k]
            # usługa zwraca 0 dla części komórek (brak danych / błąd) — w tym rejonie
            # nie ma terenu na 0 m n.p.m., więc traktujemy to jako brak i uzupełniamy
            heights[j * N + i] = None if h <= 0 else h
        print(f"  {start + len(chunk)}/{len(pts)}")
        time.sleep(0.15)

    # braki (0 z usługi) uzupełniamy średnią sąsiadów, iteracyjnie — może brakować całego rzędu
    missing = sum(1 for h in heights if h is None)
    while any(h is None for h in heights):
        filled = 0
        for j in range(N):
            for i in range(N):
                k = j * N + i
                if heights[k] is not None:
                    continue
                near = []
                for dj in (-1, 0, 1):
                    for di in (-1, 0, 1):
                        jj, ii = j + dj, i + di
                        if 0 <= jj < N and 0 <= ii < N and heights[jj * N + ii] is not None:
                            near.append(heights[jj * N + ii])
                if near:
                    heights[k] = sum(near) / len(near)
                    filled += 1
        if not filled:
            for k in range(len(heights)):
                if heights[k] is None:
                    heights[k] = BASE
            break

    rel = [int(round(h - BASE)) for h in heights]
    data = {"v": 1, "n": N, "step": STEP, "base": BASE, "h": rel}
    OUT.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    print(f"written {OUT.relative_to(ROOT)} ({OUT.stat().st_size} bytes)")
    print(f"heights {min(heights):.1f}..{max(heights):.1f} m n.p.m.; missing {missing}")
    print(f"relative to {BASE} m: {min(rel)}..{max(rel)} m")


if __name__ == "__main__":
    main()
