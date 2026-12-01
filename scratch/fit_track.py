from PIL import Image

im = Image.open('public/assets/UI/hud_witcher_v2.png').convert('RGBA')
w, h = im.size # 3168 x 1344

# Find all cavity pixels in this lower-left region:
# x in [60, 900], y in [850, 1250]
cavity_pts = []
for y in range(880, 1220, 2):
    for x in range(60, 900, 2):
        if im.getpixel((x, y))[3] == 0:
            cavity_pts.append((x, y))

print(f"Total cavity pixels found: {len(cavity_pts)}")
if cavity_pts:
    min_x = min(p[0] for p in cavity_pts)
    max_x = max(p[0] for p in cavity_pts)
    min_y = min(p[1] for p in cavity_pts)
    max_y = max(p[1] for p in cavity_pts)
    print(f"Cavity Bounding Box: X ({min_x} to {max_x}) [w={max_x-min_x}], Y ({min_y} to {max_y}) [h={max_y-min_y}]")
    print(f"In percent: left={min_x/w*100:.2f}%, top={min_y/h*100:.2f}%, width={(max_x-min_x)/w*100:.2f}%, height={(max_y-min_y)/h*100:.2f}%")

    # Center of mass of the cavity
    avg_x = sum(p[0] for p in cavity_pts) / len(cavity_pts)
    avg_y = sum(p[1] for p in cavity_pts) / len(cavity_pts)
    print(f"Center of mass: ({avg_x:.1f}, {avg_y:.1f}) -> ({avg_x/w*100:.2f}%, {avg_y/h*100:.2f}%)")
