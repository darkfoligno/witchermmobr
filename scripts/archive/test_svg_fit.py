from PIL import Image, ImageDraw
import math

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
draw = ImageDraw.Draw(im)

cx, cy = 581, 571
r = 580

# Trace points on arc from 126 deg to 54 deg (sweep downwards)
pts = []
for deg in range(126, 53, -2):
    rad = math.radians(deg)
    x = cx + r * math.cos(rad)
    y = cy + r * math.sin(rad)
    pts.append((x, y))

# Draw the arc on the image with thickness 100
for i in range(len(pts) - 1):
    draw.line([pts[i], pts[i+1]], fill=(0, 255, 255, 180), width=90)

# Also draw HP polygon
hp_pts = [(920, 365), (2940, 365), (3105, 492), (2940, 620), (920, 620)]
draw.polygon(hp_pts, outline=(255, 0, 0, 255), width=4)

# Also draw EXP polygon
exp_pts = [(1080, 785), (2420, 785), (2520, 856), (2420, 925), (1080, 925)]
draw.polygon(exp_pts, outline=(255, 215, 0, 255), width=4)

im.resize((1056, 448)).save("scripts/debug_svg_fit.png")
print("Saved scripts/debug_svg_fit.png!")
