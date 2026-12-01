from PIL import Image

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
w, h = im.size
px = im.load()

# Let's inspect the HP bar in detail:
# Top bar:
# What are the exact (x, y) coordinates of the HP cavity vertices?
# Let's find:
# 1. Left-most x of HP cavity
# 2. Top-left corner (x, y)
# 3. Bottom-left corner (x, y)
# 4. Top-right shoulder before arrow (x, y)
# 5. Bottom-right shoulder before arrow (x, y)
# 6. Arrow tip (x, y)

print("=== HP CHANNEL DETAILS ===")
# Let's search around x=950..3110, y=340..660
# At x=1000:
top_y = min(y for y in range(300, 500) if px[1000, y][3] == 0)
bot_y = max(y for y in range(500, 700) if px[1000, y][3] == 0)
print(f"At x=1000: top={top_y}, bottom={bot_y}, height={bot_y - top_y}")

# Find left-most transparent pixel in HP bar:
min_hp_x = min(x for x in range(850, 1100) if any(px[x, y][3] == 0 for y in range(350, 650)))
print(f"Left-most x in HP: {min_hp_x}")

# Find right-most transparent pixel in HP bar (arrow tip):
max_hp_x = max(x for x in range(3000, 3168) if any(px[x, y][3] == 0 for y in range(350, 650)))
arrow_tip_y = [y for y in range(350, 650) if px[max_hp_x, y][3] == 0]
print(f"Arrow tip: x={max_hp_x}, y={arrow_tip_y}")

# Let's scan from x=2800 to max_hp_x to find top shoulder and bottom shoulder
shoulders = []
for x in range(2850, max_hp_x + 1, 5):
    ys = [y for y in range(330, 670) if px[x, y][3] == 0]
    if ys:
        shoulders.append((x, min(ys), max(ys), max(ys) - min(ys)))
for pt in shoulders[-20:]:
    print(f"x={pt[0]}: top_y={pt[1]}, bot_y={pt[2]}, h={pt[3]}")

print("\n=== EXP CHANNEL DETAILS ===")
# EXP channel:
# Left-most x (after claw), right-most x, top_y, bot_y
exp_xs = []
exp_ys = []
for x in range(1000, 2700):
    for y in range(700, 1000):
        if px[x, y][3] == 0:
            exp_xs.append(x)
            exp_ys.append(y)
print(f"EXP transparent bounds: X:[{min(exp_xs)}, {max(exp_xs)}], Y:[{min(exp_ys)}, {max(exp_ys)}]")

# Let's check x=1500 for EXP top and bottom
exp_top_y = min(y for y in range(700, 900) if px[1500, y][3] == 0)
exp_bot_y = max(y for y in range(800, 1000) if px[1500, y][3] == 0)
print(f"At x=1500: EXP top={exp_top_y}, bottom={exp_bot_y}, h={exp_bot_y - exp_top_y}")
