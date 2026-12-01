from PIL import Image

im = Image.open('public/assets/UI/hud_witcher_v2.png').convert('RGB')
w, h = im.size

# Check along horizontal scanlines through the center of left region (e.g. x from 100 to 1200, y around 400-800)
# to see where the inner white region is
# Let's find white pixels that are INSIDE the non-white frame (i.e. x > 150, y > 150)
inner_whites = []
for y in range(150, 1100, 10):
    for x in range(150, 1200, 10):
        r, g, b = im.getpixel((x, y))
        if r > 235 and g > 235 and b > 235:
            inner_whites.append((x, y))

if inner_whites:
    xs = [p[0] for p in inner_whites]
    ys = [p[1] for p in inner_whites]
    print(f"Inner white candidate region: X ({min(xs)} to {max(xs)}), Y ({min(ys)} to {max(ys)})")
    cx = (min(xs) + max(xs)) // 2
    cy = (min(ys) + max(ys)) // 2
    print(f"Center estimate: ({cx}, {cy}), radius ~ {(max(xs) - min(xs)) // 2}")

# Let's inspect colors in the right region (x > 1000) to find the bars
# Bar 1: Top larger bar (pointed arrow) - VIDA (HP)
# Bar 2: Middle bar (claw icon) - EXP
# Bar 3: Bottom-left curved bar (Sign icon) - MANA / VIGOR
# Let's scan columns x=1500, 2000, 2500 vertically
for test_x in [1200, 1600, 2000, 2400]:
    print(f"\n--- Column scan at x={test_x} ---")
    in_feature = False
    start_y = 0
    for y in range(0, h, 8):
        r, g, b = im.getpixel((test_x, y))
        is_bg = (r > 235 and g > 235 and b > 235)
        if not is_bg and not in_feature:
            in_feature = True
            start_y = y
        elif is_bg and in_feature:
            in_feature = False
            print(f"Feature at y={start_y} to {y} (height={y-start_y}, color={im.getpixel((test_x, (start_y+y)//2))})")
    if in_feature:
        print(f"Feature at y={start_y} to {h} (height={h-start_y})")
