from PIL import Image

im = Image.open('public/assets/UI/hud_witcher_v2.png').convert('RGB')
w, h = im.size

# Let's inspect Region 1 (Top bar)
print("=== Region 1: Top Bar (HP) ===")
# Scan across x from 900 to 3100
# Look at y=480 (middle of 324-664)
# What colors are along this line?
colors_1 = {}
for x in range(900, 3100, 20):
    c = im.getpixel((x, 490))
    # bucket
    b = (c[0]//20*20, c[1]//20*20, c[2]//20*20)
    colors_1[b] = colors_1.get(b, 0) + 1
print("Sample colors along y=490:", sorted(colors_1.items(), key=lambda x: -x[1])[:5])

# Find exact start X and end X of the inner cavity for Bar 1 (HP)
# Inside the frame there should be an inner fill or dark/cavity region
print("\nInspecting vertical column at x=1800 from y=320 to 670:")
for y in range(320, 670, 10):
    print(f"y={y}: {im.getpixel((1800, y))}")

print("\n=== Region 2: Middle Bar (EXP) ===")
print("Inspecting vertical column at x=1800 from y=760 to 960:")
for y in range(760, 960, 10):
    print(f"y={y}: {im.getpixel((1800, y))}")

print("\n=== Region 3: Bottom Bar (VIGOR/MANA) ===")
print("Inspecting vertical column at x=700 from y=950 to 1250:")
for y in range(950, 1250, 10):
    print(f"y={y}: {im.getpixel((700, y))}")
