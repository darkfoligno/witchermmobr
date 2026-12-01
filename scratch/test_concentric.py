from PIL import Image
import math

im = Image.open('public/assets/UI/hud_witcher_v2.png').convert('RGBA')
w, h = im.size # 3168 x 1344

# Medallion center: (581, 571)
cx, cy = 581, 571

# Let's check angles from 80 deg (bottom) to 180 deg (left)
# and radii from 350 to 650
print("Testing concentric arc around (581, 571):")
for deg in range(80, 175, 10):
    rad = math.radians(deg)
    # Scan along radius
    cavity_r = []
    for r in range(350, 700, 5):
        px = int(cx + r * math.cos(rad))
        py = int(cy + r * math.sin(rad))
        if 0 <= px < w and 0 <= py < h:
            # Check if this pixel is in the cavity (in our clean image, alpha == 0)
            # or in original image, was it dark?
            if im.getpixel((px, py))[3] == 0:
                cavity_r.append(r)
    if cavity_r:
        print(f"Angle {deg:3d}°: cavity from r={min(cavity_r)} to r={max(cavity_r)} (thickness={max(cavity_r)-min(cavity_r)})")
