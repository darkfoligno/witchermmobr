from PIL import Image

im = Image.open('public/assets/UI/hud_witcher_v2.png').convert('RGB')
w, h = im.size

# Let's map each cavity by flood/scan of dark pixels (r < 15, g < 15, b < 15)
# 1. Top Bar (HP): around y in [380, 610]
hp_pixels = []
for y in range(370, 620, 2):
    for x in range(950, 3100, 2):
        r, g, b = im.getpixel((x, y))
        if r < 20 and g < 20 and b < 20:
            hp_pixels.append((x, y))

hp_min_x, hp_max_x = min(p[0] for p in hp_pixels), max(p[0] for p in hp_pixels)
hp_min_y, hp_max_y = min(p[1] for p in hp_pixels), max(p[1] for p in hp_pixels)
print(f"HP Cavity: X ({hp_min_x} to {hp_max_x}) [width={hp_max_x - hp_min_x}], Y ({hp_min_y} to {hp_max_y}) [height={hp_max_y - hp_min_y}]")
print(f"  In %: left={hp_min_x/w*100:.2f}%, top={hp_min_y/h*100:.2f}%, width={(hp_max_x - hp_min_x)/w*100:.2f}%, height={(hp_max_y - hp_min_y)/h*100:.2f}%")

# 2. Middle Bar (EXP): around y in [790, 930]
exp_pixels = []
for y in range(790, 930, 2):
    for x in range(1100, 2600, 2):
        r, g, b = im.getpixel((x, y))
        if r < 20 and g < 20 and b < 20:
            exp_pixels.append((x, y))

exp_min_x, exp_max_x = min(p[0] for p in exp_pixels), max(p[0] for p in exp_pixels)
exp_min_y, exp_max_y = min(p[1] for p in exp_pixels), max(p[1] for p in exp_pixels)
print(f"EXP Cavity: X ({exp_min_x} to {exp_max_x}) [width={exp_max_x - exp_min_x}], Y ({exp_min_y} to {exp_max_y}) [height={exp_max_y - exp_min_y}]")
print(f"  In %: left={exp_min_x/w*100:.2f}%, top={exp_min_y/h*100:.2f}%, width={(exp_max_x - exp_min_x)/w*100:.2f}%, height={(exp_max_y - exp_min_y)/h*100:.2f}%")

# 3. Bottom Bar (VIGOR/MANA): around y in [1100, 1210]
mana_pixels = []
for y in range(1100, 1220, 2):
    for x in range(300, 1200, 2):
        r, g, b = im.getpixel((x, y))
        if r < 20 and g < 20 and b < 20:
            mana_pixels.append((x, y))

mana_min_x, mana_max_x = min(p[0] for p in mana_pixels), max(p[0] for p in mana_pixels)
mana_min_y, mana_max_y = min(p[1] for p in mana_pixels), max(p[1] for p in mana_pixels)
print(f"MANA Cavity: X ({mana_min_x} to {mana_max_x}) [width={mana_max_x - mana_min_x}], Y ({mana_min_y} to {mana_max_y}) [height={mana_max_y - mana_min_y}]")
print(f"  In %: left={mana_min_x/w*100:.2f}%, top={mana_min_y/h*100:.2f}%, width={(mana_max_x - mana_min_x)/w*100:.2f}%, height={(mana_max_y - mana_min_y)/h*100:.2f}%")
