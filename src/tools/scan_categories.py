from PIL import Image

sheet = Image.open('public/assets/tilesets/browserquest/tilesheet_32.png')
cols = 20
rows = sheet.size[1] // 32

print("=== TILES BY CATEGORY ===")
for r in range(rows):
    row_tiles = []
    for c in range(cols):
        tid = r * cols + c
        crop = sheet.crop((c * 32, r * 32, (c + 1) * 32, (r + 1) * 32)).convert('RGBA')
        pixels = list(crop.getdata())
        non_zero = sum(1 for p in pixels if p[3] > 20)
        if non_zero > 100:
            avg_r = sum(p[0] for p in pixels if p[3] > 20) // non_zero
            avg_g = sum(p[1] for p in pixels if p[3] > 20) // non_zero
            avg_b = sum(p[2] for p in pixels if p[3] > 20) // non_zero
            row_tiles.append((c, tid, (avg_r, avg_g, avg_b), non_zero))
    if row_tiles:
        print(f"Row {r:2d} (Tids {r*cols:4d}-{(r+1)*cols-1:4d}): {len(row_tiles)} tiles. Sample: {row_tiles[0]}")
