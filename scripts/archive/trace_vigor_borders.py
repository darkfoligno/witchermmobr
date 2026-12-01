from PIL import Image

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
px = im.load()

# For each x in [250..850], find:
# 1. inner border (top metallic border of vigor track)
# 2. outer border (bottom metallic border of vigor track)
print("Tracing metallic borders of Vigor track:")
vigor_track = []
for x in range(300, 840, 20):
    # Search from y=1050 to y=1230
    # The top metallic border has high opacity (a > 150) and r,g,b > 50
    # Below it is the cavity (a == 0 or dark)
    # Below cavity is the bottom metallic border (a > 150 and r,g,b > 50)
    top_metal_y = None
    bot_metal_y = None
    
    # scan downwards from 1050 to find the last pixel of top metal
    for y in range(1060, 1160):
        r, g, b, a = px[x, y]
        is_metal = (a > 100 and (r > 40 or g > 40 or b > 40))
        next_is_cavity = (px[x, y+1][3] < 50 or (px[x, y+1][0]<35 and px[x, y+1][1]<35 and px[x, y+1][2]<35))
        if is_metal and next_is_cavity:
            top_metal_y = y
            break
            
    # scan upwards from 1230 to find the first pixel of bottom metal
    for y in range(1230, 1140, -1):
        r, g, b, a = px[x, y]
        is_metal = (a > 100 and (r > 40 or g > 40 or b > 40))
        prev_is_cavity = (px[x, y-1][3] < 50 or (px[x, y-1][0]<35 and px[x, y-1][1]<35 and px[x, y-1][2]<35))
        if is_metal and prev_is_cavity:
            bot_metal_y = y
            break
            
    if top_metal_y and bot_metal_y and bot_metal_y > top_metal_y:
        mid_y = (top_metal_y + bot_metal_y) / 2
        thick = bot_metal_y - top_metal_y
        vigor_track.append((x, mid_y, top_metal_y, bot_metal_y, thick))
        print(f"  x={x:3d}: top_metal_edge={top_metal_y:4d}, bot_metal_edge={bot_metal_y:4d}, mid={mid_y:6.1f}, cavity_h={thick:3d}")
