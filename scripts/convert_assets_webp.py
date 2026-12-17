import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

root = Path(r"d:\witchermmo")
workers = os.cpu_count() or 4

def convert_one(args):
    png, quality, force_rgba = args
    webp = png.with_suffix(".webp")
    try:
        with Image.open(png) as im:
            if force_rgba and im.mode != "RGBA":
                im = im.convert("RGBA")
            im.save(webp, "WEBP", quality=quality, method=3)
        return True, webp.stat().st_size
    except Exception as e:
        print(f"ERR {png}: {e}")
        return False, 0

def run_batch(label, folder, quality, force_rgba, recursive=False):
    if not folder.exists():
        return
    pattern = "**/*.png" if recursive else "*.png"
    jobs = [(p, quality, force_rgba) for p in folder.glob(pattern) if "backups" not in p.parts]
    converted = 0
    total_bytes = 0
    with ThreadPoolExecutor(max_workers=workers) as ex:
        for did, sz in ex.map(convert_one, jobs):
            if did:
                converted += 1
            total_bytes += sz
    print(f"[{label}] {converted}/{len(jobs)} .webp (q={quality}) -> {total_bytes/1048576:.2f} MB")

QUALITY = int(os.environ.get("WEBP_Q", "78"))
HEAVY_Q = int(os.environ.get("WEBP_HEAVY_Q", "68"))
run_batch("MAPS", root / "public" / "assets" / "maps", HEAVY_Q, False, False)
run_batch("SPRITES_PADRONIZADOS", root / "public" / "sprites_padronizados", HEAVY_Q, True, False)
run_batch("ANIMATIONS", root / "public" / "assets" / "animations", HEAVY_Q, True, False)
run_batch("ASSETS_ROOT", root / "public" / "assets", QUALITY, True, False)
run_batch("TILESETS", root / "public" / "assets" / "tilesets", QUALITY, True, True)
run_batch("UI", root / "public" / "assets" / "UI", QUALITY, True, True)
run_batch("VFX", root / "public" / "assets" / "vfx", QUALITY, True, True)
run_batch("ICONS", root / "public" / "assets" / "icons", QUALITY, True, True)
run_batch("ICONS_WITCHER3", root / "public" / "assets" / "icons_witcher3", QUALITY, True, True)
run_batch("WEAPONS", root / "public" / "assets" / "weapons", QUALITY, True, True)
run_batch("CHARACTERS", root / "public" / "assets" / "characters", QUALITY, True, True)
run_batch("PORTRAITS", root / "public" / "assets" / "portraits", QUALITY, True, True)
