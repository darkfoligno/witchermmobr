from PIL import Image

img = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
w, h = img.size
pixels = img.load()

# Let's sample colors in the regions:
# HP region is roughly x in [30%..97%], y in [27%..46%]
# 30% of 3168 = 950, 97% of 3168 = 3072
# 27% of 1344 = 362, 46% of 1344 = 618
print("Checking HP channel region around x=1000..3000, y=370..610...")

# Let's find dark or semi-dark pixels in that region
hp_points = []
for y in range(int(h * 0.25), int(h * 0.50)):
    for x in range(int(w * 0.28), int(w * 0.99)):
        r, g, b, a = pixels[x, y]
        # Check if it's interior dark channel
        if a > 50 and r < 40 and g < 40 and b < 40:
            hp_points.append((x, y))

if hp_points:
    xs = [p[0] for p in hp_points]
    ys = [p[1] for p in hp_points]
    print(f"HP dark interior: X:[{min(xs)}, {max(xs)}] ({(min(xs)/w)*100:.2f}%..{(max(xs)/w)*100:.2f}%), Y:[{min(ys)}, {max(ys)}] ({(min(ys)/h)*100:.2f}%..{(max(ys)/h)*100:.2f}%)")

# EXP region is roughly x in [34%..80%], y in [58%..70%]
exp_points = []
for y in range(int(h * 0.55), int(h * 0.72)):
    for x in range(int(w * 0.32), int(w * 0.82)):
        r, g, b, a = pixels[x, y]
        if a > 50 and r < 40 and g < 40 and b < 40:
            exp_points.append((x, y))

if exp_points:
    xs = [p[0] for p in exp_points]
    ys = [p[1] for p in exp_points]
    print(f"EXP dark interior: X:[{min(xs)}, {max(xs)}] ({(min(xs)/w)*100:.2f}%..{(max(xs)/w)*100:.2f}%), Y:[{min(ys)}, {max(ys)}] ({(min(ys)/h)*100:.2f}%..{(max(ys)/h)*100:.2f}%)")

# Mana/Vigor curved region is roughly x in [8%..28%], y in [75%..92%]
vigor_points = []
for y in range(int(h * 0.70), int(h * 0.95)):
    for x in range(int(w * 0.08), int(w * 0.30)):
        r, g, b, a = pixels[x, y]
        if a > 50 and r < 40 and g < 40 and b < 40:
            vigor_points.append((x, y))

if vigor_points:
    xs = [p[0] for p in vigor_points]
    ys = [p[1] for p in vigor_points]
    print(f"Vigor dark interior: X:[{min(xs)}, {max(xs)}] ({(min(xs)/w)*100:.2f}%..{(max(xs)/w)*100:.2f}%), Y:[{min(ys)}, {max(ys)}] ({(min(ys)/h)*100:.2f}%..{(max(ys)/h)*100:.2f}%)")
