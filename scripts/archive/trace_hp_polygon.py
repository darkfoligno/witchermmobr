from PIL import Image

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
px = im.load()

# Let's inspect HP channel cavity from x=900 to 3120
# For each x, let's find the top metal edge and bottom metal edge
hp_poly_top = []
hp_poly_bot = []

for x in range(920, 3120, 20):
    # Scan from y=300 down to find top border of cavity
    top_y = None
    bot_y = None
    for y in range(320, 420):
        # metal to cavity transition
        is_metal = px[x, y][3] > 100 and (px[x, y][0] > 40 or px[x, y][1] > 40 or px[x, y][2] > 40)
        next_is_cav = px[x, y+1][3] < 50 or (px[x, y+1][0]<35 and px[x, y+1][1]<35 and px[x, y+1][2]<35)
        if is_metal and next_is_cav:
            top_y = y
            break
            
    for y in range(670, 520, -1):
        is_metal = px[x, y][3] > 100 and (px[x, y][0] > 40 or px[x, y][1] > 40 or px[x, y][2] > 40)
        prev_is_cav = px[x, y-1][3] < 50 or (px[x, y-1][0]<35 and px[x, y-1][1]<35 and px[x, y-1][2]<35)
        if is_metal and prev_is_cav:
            bot_y = y
            break
            
    if top_y and bot_y:
        hp_poly_top.append((x, top_y))
        hp_poly_bot.append((x, bot_y))

print("HP Top edge samples:")
for pt in hp_poly_top[::5]:
    print(" ", pt)
print("HP Top edge rightmost:")
for pt in hp_poly_top[-8:]:
    print(" ", pt)

print("HP Bottom edge samples:")
for pt in hp_poly_bot[::5]:
    print(" ", pt)
print("HP Bottom edge rightmost:")
for pt in hp_poly_bot[-8:]:
    print(" ", pt)
