from PIL import Image

img = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
w, h = img.size
pixels = img.load()

# Let's inspect HP channel column by column:
hp_cols = {}
for x in range(900, 3120, 10):
    ys = []
    for y in range(340, 660):
        r, g, b, a = pixels[x, y]
        if a == 0 or (r < 45 and g < 45 and b < 45):
            ys.append(y)
    if ys:
        hp_cols[x] = (min(ys), max(ys))

if hp_cols:
    first_x = min(hp_cols.keys())
    last_x = max(hp_cols.keys())
    print(f"HP Channel: X from {first_x} to {last_x}")
    print(f"At X={first_x}: Y=[{hp_cols[first_x][0]}, {hp_cols[first_x][1]}] (height = {hp_cols[first_x][1] - hp_cols[first_x][0]})")
    # Let's print points to see the arrow shape:
    print("HP points across X:")
    for x in [1000, 1500, 2000, 2500, 2900, 2950, 3000, 3020, 3040, 3060, 3080, 3100, 3110]:
        if x in hp_cols:
            print(f"  HP X={x}: Y={hp_cols[x]}, h={hp_cols[x][1]-hp_cols[x][0]}")

# EXP Channel:
exp_cols = {}
for x in range(1050, 2600, 10):
    ys = []
    for y in range(740, 960):
        r, g, b, a = pixels[x, y]
        if a == 0 or (r < 45 and g < 45 and b < 45):
            ys.append(y)
    if ys:
        exp_cols[x] = (min(ys), max(ys))

if exp_cols:
    first_x = min(exp_cols.keys())
    last_x = max(exp_cols.keys())
    print(f"\nEXP Channel: X from {first_x} to {last_x}")
    for x in [first_x, 1200, 1500, 1800, 2100, 2400, 2450, 2500, last_x]:
        if x in exp_cols:
            print(f"  EXP X={x}: Y={exp_cols[x]}, h={exp_cols[x][1]-exp_cols[x][0]}")

# Vigor Curved Channel:
print("\nVigor Curved Channel analysis:")
for y in range(950, 1260, 20):
    xs = []
    for x in range(250, 950):
        r, g, b, a = pixels[x, y]
        if a == 0 or (r < 45 and g < 45 and b < 45):
            xs.append(x)
    if xs:
        track_w = max(xs) - min(xs)
        center_x = (min(xs) + max(xs)) / 2
        print(f"  Vigor Y={y}: X=[{min(xs)}, {max(xs)}], center={center_x:.1f}, width={track_w}")
