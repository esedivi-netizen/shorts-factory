"""Download the CC0 Poly Haven assets listed in process3d/assets.json into process3d/ph/ (git-ignored).

usage: python3 process3d/tools/fetch_assets.py [--res 1k]
HDRIs at 2k (.hdr); textures: diffuse, OpenGL normal and roughness (.jpg); models: glTF with its .bin and textures.
Already-downloaded files are skipped. Poly Haven assets are CC0 (no attribution required).
"""
import json, os, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "ph")
RES = sys.argv[sys.argv.index("--res") + 1] if "--res" in sys.argv else "1k"
UA = {"User-Agent": "process3d-asset-fetch"}


def get(url, dest):
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        return
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA)) as r, open(dest + ".part", "wb") as f:
        f.write(r.read())
    os.replace(dest + ".part", dest)


def files(aid):
    with urllib.request.urlopen(urllib.request.Request(f"https://api.polyhaven.com/files/{aid}", headers=UA)) as r:
        return json.load(r)


man = json.load(open(os.path.join(ROOT, "assets.json")))
for h in man.get("hdris", []):
    get(files(h)["hdri"]["2k"]["hdr"]["url"], os.path.join(OUT, "hdri", f"{h}.hdr")); print("hdri", h)
for t in man.get("textures", []):
    f = files(t)
    for key, short in [("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough")]:
        if key in f:
            get(f[key][RES]["jpg"]["url"], os.path.join(OUT, "tex", t, f"{short}.jpg"))
    print("texture", t)
for m in man.get("models", []):
    g = files(m)["gltf"][RES]["gltf"]
    d = os.path.join(OUT, "models", m)
    get(g["url"], os.path.join(d, os.path.basename(g["url"]).replace(f"_{RES}", "")))
    for rel, inc in g.get("include", {}).items():
        get(inc["url"], os.path.join(d, rel))
    print("model", m)
for n, url in man.get("people", {}).items():   # Mixamo-rigged characters from the three.js examples (MIT repo)
    if url == "local": continue   # built by tools/make_people.py
    get(url, os.path.join(OUT, "people", f"{n}.glb")); print("person", n)
total = sum(os.path.getsize(os.path.join(a, b)) for a, _, bs in os.walk(OUT) for b in bs)
print(f"ph/: {total / 1e6:.0f} MB")
