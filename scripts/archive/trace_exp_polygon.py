from PIL import Image

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
px = im.load()

# EXP channel:
exp_poly_top = []
exp_poly_bot = []

for x in range(1050, 2600, 20):
    top_y = None
    bot_y = None
    for y in range(750, 830):
        is_metal = px[x, y][3] > 100 and (px[x, y][0] > 40 or px[x, y][1] > 40 or px[x, y][2] > 40)
        next_is_cav = px[x, y+1][3] < 50 or (px[x, y+1][0]<35 and px[x, y+1][1]<35 and px[x, y+1][2]<35)
        if is_metal and next_is_cav:
            top_y = y
            break
            
    for y in range(960, 880, -1):
        is_metal = px[x, y][3] > 100 and (px[x, y][0] > 40 or px[x, y][1] > 40 or px[x, y][2] > 40)
        prev_is_cav = px[x, y-1][3] < 50 or (px[x, y-1][0]<35 and px[x, y-1][1]<35 and px[x, y-1][2]<35)
        if is_metal and prev_is_cav:
            bot_y = y
            break
            
    if top_y and bot_y:
        exp_poly_top.append((x, top_y))
        exp_poly_bot.append((x, bot_y))

print("EXP Top edge samples:")
for pt in exp_poly_top[::5]:
    print(" ", pt)
print("EXP Top edge rightmost:")
for pt in exp_poly_top[-5:]:
    print(" ", pt)

print("EXP Bottom edge samples:")
for pt in exp_poly_bot[::5]:
    print(" ", pt)
print("EXP Bottom edge rightmost:")
for pt in exp_poly_bot[-5:]:
    print(" ", pt)
