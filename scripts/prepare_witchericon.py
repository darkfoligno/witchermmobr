import os
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public" / "assets" / "icons" / "witchericon.jpeg"

if not SRC.exists():
    raise FileNotFoundError(f"Arquivo de origem não encontrado: {SRC}")

img = Image.open(SRC).convert("RGBA")
w, h = img.size
if w != h:
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    img = img.crop((left, top, left + side, top + side))

targets = [
    (ROOT / "public" / "assets" / "favicon.png", (64, 64), "PNG", {}),
    (ROOT / "public" / "assets" / "favicon.webp", (64, 64), "WEBP", {"quality": 92, "method": 3}),
    (ROOT / "public" / "assets" / "icons" / "witchericon.png", (128, 128), "PNG", {}),
    (ROOT / "public" / "assets" / "icons" / "witchericon.webp", (128, 128), "WEBP", {"quality": 92, "method": 3}),
]

for out_path, size, fmt, kwargs in targets:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    resized = img.resize(size, Image.Resampling.LANCZOS)
    resized.save(out_path, format=fmt, **kwargs)

ico_path = ROOT / "public" / "favicon.ico"
img.resize((64, 64), Image.Resampling.LANCZOS).save(
    ico_path, format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)]
)

# Validação
for out_path, expected_size, _, _ in targets:
    with Image.open(out_path) as check:
        assert check.size == expected_size, f"{out_path} tamanho inválido: {check.size}"
        assert out_path.stat().st_size > 0
        print(f"OK: {out_path.relative_to(ROOT)} -> {check.size} {check.format} ({out_path.stat().st_size} bytes)")

with Image.open(ico_path) as check_ico:
    assert ico_path.stat().st_size > 0
    print(f"OK: {ico_path.relative_to(ROOT)} -> {check_ico.format} ({ico_path.stat().st_size} bytes)")
