from PIL import Image

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
w, h = im.size
px = im.load()

# Let's inspect along vertical slices x from 250 to 900
# to find the top border, bottom border, and center of the vigor track
track_points = []
for x in range(250, 950, 10):
    # find cavity between y=1000 and 1260
    # look for inner border (silver/gold) and outer border (steel)
    cavity_ys = []
    for y in range(1000, 1260):
        r, g, b, a = px[x, y]
        if a == 0 or (r < 35 and g < 35 and b < 35):
            cavity_ys.append(y)
    
    # Check if there is a distinct band of cavity
    if cavity_ys:
        # group into contiguous segments
        segments = []
        cur_seg = [cavity_ys[0]]
        for y in cavity_ys[1:]:
            if y == cur_seg[-1] + 1:
                cur_seg.append(y)
            else:
                if len(cur_seg) >= 20: # significant thickness
                    segments.append(cur_seg)
                cur_seg = [y]
        if len(cur_seg) >= 20:
            segments.append(cur_seg)
        
        # We want the segment corresponding to the vigor track
        # (the lowest one or near y=1100..1220)
        vigor_seg = None
        for s in segments:
            mid = (s[0] + s[-1]) / 2
            if 1050 <= mid <= 1240:
                vigor_seg = s
                break
        
        if vigor_seg:
            top_y = vigor_seg[0]
            bot_y = vigor_seg[-1]
            mid_y = (top_y + bot_y) / 2
            thick = bot_y - top_y
            track_points.append((x, mid_y, top_y, bot_y, thick))

print(f"Traced {len(track_points)} points on Vigor track:")
for pt in track_points:
    print(f"  x={pt[0]:3d}: mid_y={pt[1]:6.1f}, top={pt[2]:4d}, bot={pt[3]:4d}, thick={pt[4]:3d}")
