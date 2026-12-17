import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

root = Path(r"d:\witchermmo")

def convert_one(args):
    png, quality, force_rgba = args
    webp = png.with_suffix(".webp")
    if webp.exists() and webp.stat().st_mtime >= png.stat().st_mtime:
        return False, webp.stat().st_size
    try:
        with Image.open(png) as im:
            if force_rgba and im.mode != "RGBA":
                im = im.convert("RGBA")
            im.save(webp, "WEBP", quality=quality, method=3)
        return True, webp.stat().st_size
    except Exception as e:
        print(f"ERR {png.name}: {e}")
        return False, 0

workers = os.cpu_count() or 4

def run_batch(label, folder, quality, force_rgba):
    jobs = [(p, quality, force_rgba) for p in folder.glob("*.png")]
    converted = 0
    total_bytes = 0
    with ThreadPoolExecutor(max_workers=workers) as ex:
        for did, sz in ex.map(convert_one, jobs):
            if did:
                converted += 1
            total_bytes += sz
    print(f"[{label}] Converted {converted} new .webp (total {len(jobs)} files, {total_bytes/1048576:.2f} MB)")

run_batch("MAPS", root / "public" / "assets" / "maps", 88, False)
run_batch("SPRITES_PADRONIZADOS", root / "public" / "sprites_padronizados", 90, True)
run_batch("ANIMATIONS", root / "public" / "assets" / "animations", 88, True)
