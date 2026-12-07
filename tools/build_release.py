#!/usr/bin/env python3
"""Rebuild main.js, the offline single-file build, and the GitHub Pages zip."""
import base64
import json
import pathlib
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]


def build_main():
    parts = sorted((ROOT / "src").glob("0*.js"), key=lambda p: p.name)
    text = "\n".join(p.read_text(encoding="utf-8") for p in parts)
    if not text.endswith("\n"):
        text += "\n"
    (ROOT / "main.js").write_text(text, encoding="utf-8")
    print(f"main.js  {len(text)} bytes from {len(parts)} files")
    return text


def build_single(main):
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "style.css").read_text(encoding="utf-8")
    for weight in (400, 600, 700):
        font = (ROOT / "fonts" / f"fredoka-{weight}.woff").read_bytes()
        css = css.replace(
            f'url("fonts/fredoka-{weight}.woff") format("woff")',
            'url("data:font/woff;base64,' + base64.b64encode(font).decode("ascii") + '") format("woff")',
        )
    three = (ROOT / "vendor" / "three.module.min.js").read_bytes()
    gltf = (ROOT / "vendor" / "GLTFLoader.js").read_bytes()
    libs = (ROOT / "vendor" / "game-libs.js").read_bytes()
    icon = (ROOT / "icon.svg").read_bytes()
    data = (ROOT / "data" / "tarnobrzeg.json").read_text(encoding="utf-8")
    dem = (ROOT / "data" / "tarnobrzeg_dem.json").read_text(encoding="utf-8")
    # drop external assets; the single file carries them inline
    index = index.replace('<link rel="manifest" href="manifest.webmanifest">\n', "")
    index = index.replace('<link rel="icon" href="icon.svg" type="image/svg+xml">\n', "")
    index = index.replace('<link rel="apple-touch-icon" href="./apple-touch-icon.png">\n', "")
    index = index.replace('<link rel="stylesheet" href="style.css">\n', "")
    index = index.replace('<script type="importmap">{ "imports": { "three": "./vendor/three.module.min.js", "gltfloader": "./vendor/GLTFLoader.js", "./vendor/game-libs.js": "./vendor/game-libs.js" } }</script>\n', "")
    icon_tag = '<link rel="icon" href="data:image/svg+xml;base64,' + base64.b64encode(icon).decode("ascii") + '" type="image/svg+xml">\n'
    importmap = '<script type="importmap">{"imports":{"three":"data:text/javascript;base64,' + base64.b64encode(three).decode("ascii") + '","gltfloader":"data:text/javascript;base64,' + base64.b64encode(gltf).decode("ascii") + '","' + './vendor/game-libs.js' + '":"data:text/javascript;base64,' + base64.b64encode(libs).decode("ascii") + '"}}</script>\n'
    inject = icon_tag + "<style>\n" + css + "</style>\n" + importmap
    index = index.replace("</head>", inject + "</head>", 1)
    chars = {}
    for glb in sorted((ROOT / "assets" / "chars").glob("*.glb")):
        chars[glb.name] = base64.b64encode(glb.read_bytes()).decode("ascii")
    char_tag = "<script>window.CHAR_B64=" + json.dumps(chars, separators=(",", ":")) + ";</script>\n"
    module = ('<script id="mapdata" type="application/json">' + data + "</script>\n"
              + '<script id="demdata" type="application/json">' + dem + "</script>\n"
              + char_tag
              + '<script type="module">\n' + main + "</script>\n")
    index = index.replace('<script type="module" src="./main.js"></script>\n', module)
    out = ROOT / "gta-tbg-single.html"
    out.write_text(index, encoding="utf-8")
    print(f"gta-tbg-single.html  {out.stat().st_size} bytes")


def build_zip():
    names = [
        "index.html", "main.js", "style.css", "manifest.webmanifest", "icon.svg", "sw.js",
        "icon-192.png", "icon-512.png", "icon-512-maskable.png", "apple-touch-icon.png",
        "data/tarnobrzeg.json", "data/tarnobrzeg_dem.json",
        "fonts/fredoka-400.woff", "fonts/fredoka-600.woff", "fonts/fredoka-700.woff", "fonts/OFL-Fredoka.txt",
        "vendor/three.module.min.js", "vendor/GLTFLoader.js", "vendor/game-libs.js",
        "assets/chars/male.glb", "assets/chars/female.glb", "assets/chars/anims.glb", "assets/chars/extras.glb",
        "assets/chars/CREDITS.txt", "assets/chars/LICENSE-quaternius.txt",
    ]
    dest = ROOT / "gta-tbg-web.zip"
    with zipfile.ZipFile(dest, "w", compression=zipfile.ZIP_DEFLATED) as z:
        for name in names:
            z.write(ROOT / name, name)
    print(f"gta-tbg-web.zip  {dest.stat().st_size} bytes")
    print("zip root:", ", ".join(names))


if __name__ == "__main__":
    main = build_main()
    build_single(main)
    build_zip()
