from PIL import Image
import math

im = Image.open("public/assets/UI/hud_witcher_v2.png")
w, h = im.size
px = im.load()

cx, cy = 581, 571

# Let's inspect angles from 45 degrees to 135 degrees (where 90 degrees is straight down)
# Note: standard math angle: 0 = right (+x), 90 = down (+y in image coords), 180 = left (-x)
print("Scanning polar coordinates around cx=581, cy=571:")
for angle_deg in range(40, 145, 5):
    rad = math.radians(angle_deg)
    # march radius from 300 to 700
    features = []
    # find where channel inner and outer radii are
    trans_r = []
    dark_r = []
    metal_r = []
    for r in range(320, 700):
        x = int(cx + r * math.cos(rad))
        y = int(cy + r * math.sin(rad))
        if 0 <= x < w and 0 <= y < h:
            color = px[x, y]
            a = color[3]
            if a < 50:
                trans_r.append(r)
            elif color[0] < 40 and color[1] < 40 and color[2] < 40:
                dark_r.append(r)
    all_channel = sorted(trans_r + dark_r)
    if all_channel:
        # find continuous segments
        # channel is typically between r_in and r_out
        print(f"Angle {angle_deg:3d} deg: channel r from {min(all_channel)} to {max(all_channel)}, span={max(all_channel)-min(all_channel)}")
