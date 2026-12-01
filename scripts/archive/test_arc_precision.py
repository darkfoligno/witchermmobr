from PIL import Image
import math

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
px = im.load()

# Let's test the arc fit at several key angles: 120 deg, 105 deg, 90 deg, 75 deg, 60 deg
cx, cy = 581, 571
r = 580

print("Testing arc points against original image:")
for deg in [125, 115, 105, 95, 90, 85, 75, 65, 55]:
    rad = math.radians(deg)
    x = int(cx + r * math.cos(rad))
    y = int(cy + r * math.sin(rad))
    
    # Check 45px up and 45px down along the normal
    # normal is along (cos, sin)
    r_in = r - 45
    r_out = r + 45
    x_in = int(cx + r_in * math.cos(rad))
    y_in = int(cy + r_in * math.sin(rad))
    x_out = int(cx + r_out * math.cos(rad))
    y_out = int(cy + r_out * math.sin(rad))
    
    print(f"Angle {deg:3d}°: center=({x}, {y}) [RGBA {px[x,y]}], inner=({x_in}, {y_in}) [RGBA {px[x_in, y_in]}], outer=({x_out}, {y_out}) [RGBA {px[x_out, y_out]}]")
