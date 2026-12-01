from PIL import Image

sheet = Image.open('public/assets/tilesets/browserquest/tilesheet_32.png')
cols = 20
rows = sheet.size[1] // 32
print(f"Sheet dimensions: {sheet.size[0]}x{sheet.size[1]}, Cols: {cols}, Rows: {rows}")

# Let's inspect rows 0 to 40 and see what each row contains
# We will create an indexed reference image so we know EVERY tile's ID!
annotated = Image.new('RGB', sheet.size, (255, 255, 255))
annotated.paste(sheet)

# Let's check some specific tiles
# e.g. grass, stone, cobblestone
tile_info = []
for y in range(rows):
    for x in range(cols):
        tid = y * cols + x
        crop = sheet.crop((x * 32, y * 32, (x + 1) * 32, (y + 1) * 32)).convert('RGBA')
        # calculate average RGB and alpha
        pixels = list(crop.getdata())
        non_transparent = [p for p in pixels if p[3] > 50]
        if not non_transparent:
            continue
        avg_r = sum(p[0] for p in non_transparent) // len(non_transparent)
        avg_g = sum(p[1] for p in non_transparent) // len(non_transparent)
        avg_b = sum(p[2] for p in non_transparent) // len(non_transparent)
        tile_info.append((tid, x, y, (avg_r, avg_g, avg_b), len(non_transparent)))

print(f"Total non-empty tiles: {len(tile_info)} out of {cols * rows}")

# Find green tiles (grass)
grass = [t for t in tile_info if t[3][1] > t[3][0] + 20 and t[3][1] > t[3][2] + 20 and t[4] == 1024]
print("Grass tiles sample:", [(t[0], t[3]) for t in grass[:10]])

# Find grey / beige / stone / cobblestone tiles
stone = [t for t in tile_info if abs(t[3][0] - t[3][1]) < 25 and abs(t[3][1] - t[3][2]) < 25 and t[3][0] > 70 and t[3][0] < 200 and t[4] == 1024]
print("Stone/Cobblestone tiles sample:", [(t[0], t[3]) for t in stone[:15]])

# Find water (blue)
water = [t for t in tile_info if t[3][2] > t[3][0] + 30 and t[3][2] > t[3][1] + 10]
print("Water tiles sample:", [(t[0], t[3]) for t in water[:10]])
