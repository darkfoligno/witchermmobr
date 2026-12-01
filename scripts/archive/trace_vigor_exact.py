from PIL import Image

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
px = im.load()

track_points = []
for x in range(250, 850, 10):
    cavity_ys = [y for y in range(1090, 1240) if px[x, y][3] == 0 or (px[x, y][0]<40 and px[x, y][1]<40 and px[x, y][2]<40)]
    if cavity_ys and (max(cavity_ys) - min(cavity_ys)) >= 30:
        top_y = min(cavity_ys)
        bot_y = max(cavity_ys)
        mid_y = (top_y + bot_y) / 2
        thick = bot_y - top_y
        track_points.append((x, mid_y, top_y, bot_y, thick))

print(f"Traced {len(track_points)} continuous points on the lower curved track:")
for pt in track_points:
    print(f"  x={pt[0]:3d}: center_y={pt[1]:6.1f}, top={pt[2]:4d}, bot={pt[3]:4d}, thickness={pt[4]:3d}")
