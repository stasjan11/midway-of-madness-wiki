# -*- coding: utf-8 -*-
"""Extract item icons from the local Dota 2 VPK into assets/items and write icons.json.

Requires Source2Viewer-CLI (ValveResourceFormat). Set VRF below or pass as argv[1].
"""
import os, json, shutil, subprocess, sys
import vpk

ROOT = os.path.dirname(os.path.abspath(__file__))
ITEMS = os.path.join(ROOT, "assets", "items")
TMP = os.path.join(ROOT, "assets", "_icontmp")
VPK = r"F:\Steam\steamapps\common\dota 2 beta\game\dota\pak01_dir.vpk"
VRF = sys.argv[1] if len(sys.argv) > 1 else r"C:\Users\BUGAGA\AppData\Local\Temp\opencode\s2v\Source2Viewer-CLI.exe"
EVENT_DIR = "panorama/images/items/dark_carnival_game_mode/"

os.makedirs(ITEMS, exist_ok=True)
shutil.rmtree(TMP, ignore_errors=True)
os.makedirs(TMP, exist_ok=True)

data = json.load(open(os.path.join(ROOT, "data.json"), encoding="utf-8"))
ids = set()
for h in data["heroes"]:
    for it in h["items"]:
        ids.add(it["id"])
for a in data["antiques"]:
    ids.add(a["id"])
    for alt in a["alternatives"]:
        for c in alt:
            ids.add(c["id"])
for s in data["souvenirs"]:
    ids.add(s["id"])

v = vpk.open(VPK)
entries = set(v)

def event_candidates(item_id):
    out = []
    if item_id.startswith("item_dark_carnival_relic_"):
        out.append(item_id.replace("item_", ""))
    if item_id.startswith("item_dc_"):
        out.append("dc_" + item_id[len("item_dc_"):])
    if item_id == "item_devils_will":
        out.append("devils_will")
    if item_id == "item_necronomicon_4":
        out.append("necronomicon_4")
    if item_id == "item_treads_of_ermacor":
        out.append("treads_of_ermacor_agi")
    return out

# id -> (vpk path, output filename)
mapping = {}
# Khanda uses the "angels_demise" icon in the item definition.
if "item_dc_khanda" in ids:
    mapping["item_dc_khanda"] = ("panorama/images/items/angels_demise_png.vtex_c", "khanda.png")
for item_id in sorted(ids):
    if item_id in mapping:
        continue
    got = None
    for cand in event_candidates(item_id):
        path = EVENT_DIR + cand + "_png.vtex_c"
        if path in entries:
            got = (path, cand + "_png.png")
            break
    if not got:
        base = item_id[len("item_"):] if item_id.startswith("item_") else item_id
        path = "panorama/images/items/%s_png.vtex_c" % base
        if path in entries:
            got = (path, "base_%s.png" % item_id.replace("item_", ""))
    if got:
        mapping[item_id] = got

paths = sorted(set(p for p, _ in mapping.values()))
print("unique icons:", len(paths), "items mapped:", len(mapping))

def run_vrf(chunk, outdir):
    cmd = [VRF, "-i", VPK, "-f", ",".join(chunk), "-o", outdir, "-d", "-q"]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print("VRF error", r.returncode, r.stdout[-800:], r.stderr[-800:])

batch = 40
for i in range(0, len(paths), batch):
    chunk = paths[i:i + batch]
    outdir = os.path.join(TMP, "b%03d" % i)
    os.makedirs(outdir, exist_ok=True)
    run_vrf(chunk, outdir)

# flatten outputs
produced = {}
for root, dirs, files in os.walk(TMP):
    for fn in files:
        if fn.endswith(".png"):
            produced[fn] = os.path.join(root, fn)

icons = {}
for item_id, (path, outname) in mapping.items():
    src = produced.get(outname)
    if src:
        shutil.copy2(src, os.path.join(ITEMS, outname))
        icons[item_id] = outname
    else:
        print("missing output:", item_id, outname)

json.dump(icons, open(os.path.join(ROOT, "icons.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
shutil.rmtree(TMP, ignore_errors=True)
print("written", len(icons), "icons")
