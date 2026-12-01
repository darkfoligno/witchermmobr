from PIL import Image

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
px = im.load()

# Let's inspect HP channel at x=1500
hp_1500 = [y for y in range(300, 700) if px[1500, y][3] == 0 or (px[1500, y][0]<40 and px[1500, y][1]<40 and px[1500, y][2]<40)]
print(f"HP at x=1500: top={min(hp_1500)}, bot={max(hp_1500)}")

# Check across x=900 to 3150:
valid_cols = []
for x in range(900, 3150, 10):
    ys = [y for y in range(300, 700) if px[x, y][3] == 0 or (px[x, y][0]<40 and px[x, y][1]<40 and px[x, y][2]<40)]
    if ys and (max(ys) - min(ys)) > 100:
        valid_cols.append((x, min(ys), max(ys)))

print(f"HP valid columns: from x={valid_cols[0][0]} to x={valid_cols[-1][0]}")
print(f"Start: {valid_cols[0]}")
print(f"Mid: {valid_cols[len(valid_cols)//2]}")
print(f"End 5 cols:")
for c in valid_cols[-5:]:
    print(" ", c)
