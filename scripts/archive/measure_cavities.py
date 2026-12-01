from PIL import Image

img = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
w, h = img.size
pixels = img.load()

# Let's inspect HP channel cavity:
# Left boundary, right arrow tip, top boundary, bottom boundary
hp_trans_xs = []
hp_trans_ys = []
hp_dark_xs = []
hp_dark_ys = []

for y in range(int(h * 0.25), int(h * 0.50)):
    for x in range(int(w * 0.28), int(w * 0.99)):
        r, g, b, a = pixels[x, y]
        if a == 0:
            hp_trans_xs.append(x)
            hp_trans_ys.append(y)
        elif r < 40 and g < 40 and b < 40 and a > 50:
            hp_dark_xs.append(x)
            hp_dark_ys.append(y)

print(f"HP transparent: {len(hp_trans_xs)} pixels, X:[{min(hp_trans_xs)}, {max(hp_trans_xs)}], Y:[{min(hp_trans_ys)}, {max(hp_trans_ys)}]")
if hp_dark_xs:
    print(f"HP dark: {len(hp_dark_xs)} pixels, X:[{min(hp_dark_xs)}, {max(hp_dark_xs)}], Y:[{min(hp_dark_ys)}, {max(hp_dark_ys)}]")

# EXP channel cavity
exp_trans_xs = []
exp_trans_ys = []
exp_dark_xs = []
exp_dark_ys = []

for y in range(int(h * 0.55), int(h * 0.72)):
    for x in range(int(w * 0.32), int(w * 0.82)):
        r, g, b, a = pixels[x, y]
        if a == 0:
            exp_trans_xs.append(x)
            exp_trans_ys.append(y)
        elif r < 40 and g < 40 and b < 40 and a > 50:
            exp_dark_xs.append(x)
            exp_dark_ys.append(y)

print(f"EXP transparent: {len(exp_trans_xs)} pixels, X:[{min(exp_trans_xs)}, {max(exp_trans_xs)}], Y:[{min(exp_trans_ys)}, {max(exp_trans_ys)}]")
if exp_dark_xs:
    print(f"EXP dark: {len(exp_dark_xs)} pixels, X:[{min(exp_dark_xs)}, {max(exp_dark_xs)}], Y:[{min(exp_dark_ys)}, {max(exp_dark_ys)}]")

# Vigor channel cavity
vig_trans_xs = []
vig_trans_ys = []
vig_dark_xs = []
vig_dark_ys = []

for y in range(int(h * 0.70), int(h * 0.95)):
    for x in range(int(w * 0.08), int(w * 0.30)):
        r, g, b, a = pixels[x, y]
        if a == 0:
            vig_trans_xs.append(x)
            vig_trans_ys.append(y)
        elif r < 40 and g < 40 and b < 40 and a > 50:
            vig_dark_xs.append(x)
            vig_dark_ys.append(y)

if vig_trans_xs:
    print(f"VIGOR transparent: {len(vig_trans_xs)} pixels, X:[{min(vig_trans_xs)}, {max(vig_trans_xs)}], Y:[{min(vig_trans_ys)}, {max(vig_trans_ys)}]")
else:
    print("VIGOR transparent: 0 pixels!")
if vig_dark_xs:
    print(f"VIGOR dark: {len(vig_dark_xs)} pixels, X:[{min(vig_dark_xs)}, {max(vig_dark_xs)}], Y:[{min(vig_dark_ys)}, {max(vig_dark_ys)}]")
