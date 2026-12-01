from PIL import Image, ImageDraw
import math

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
w, h = im.size
print(f"Original image size: {w}x{h}")
px = im.load()

# Create a backup just in case
im.save("public/assets/UI/hud_witcher_v2_backup.png")

# Let's clean the 3 cavities:
# Inside each cavity, any pixel that is very dark (r<45, g<45, b<45) or semi-dark should be made (0, 0, 0, 0).
# Also, let's make sure the interior is completely cleared so the underlying SVG shines through without any black residue!

cleaned_hp = 0
cleaned_exp = 0
cleaned_vigor = 0

# 1. HP Cavity:
# x from 920 to 3110, y from 360 to 630 (and tapering towards arrow tip at 3105, 492)
for y in range(350, 640):
    for x in range(920, 3110):
        # check if within arrow polygon
        # right boundary at y:
        # arrow starts tapering from x=2940 at y=365 down to (3105, 492) and from y=620 up to (3105, 492)
        in_hp_poly = False
        if x <= 2940:
            if 365 <= y <= 620:
                in_hp_poly = True
        else:
            # tapering arrow
            dy = abs(y - 492)
            max_x_at_y = 3105 - (dy / 127.0) * (3105 - 2940)
            if x <= max_x_at_y and 365 <= y <= 620:
                in_hp_poly = True
                
        if in_hp_poly:
            r, g, b, a = px[x, y]
            # If not strong metallic border (i.e. if dark or semi-transparent)
            if a > 0 and (r < 50 and g < 50 and b < 50):
                px[x, y] = (0, 0, 0, 0)
                cleaned_hp += 1

# 2. EXP Cavity:
# x from 1080 to 2520, y from 780 to 930
for y in range(775, 935):
    for x in range(1080, 2525):
        in_exp_poly = False
        if x <= 2420:
            if 785 <= y <= 925:
                in_exp_poly = True
        else:
            dy = abs(y - 855)
            max_x_at_y = 2520 - (dy / 70.0) * (2520 - 2420)
            if x <= max_x_at_y and 785 <= y <= 925:
                in_exp_poly = True
                
        if in_exp_poly:
            r, g, b, a = px[x, y]
            # Don't touch claw (claw has strong red: r > 100, r > 2*b)
            is_claw = (r > 80 and r > g * 1.5)
            if not is_claw and a > 0 and (r < 50 and g < 50 and b < 50):
                px[x, y] = (0, 0, 0, 0)
                cleaned_exp += 1

# 3. Curved Vigor Cavity:
# Arc from x=330 to x=830, y from 1070 to 1230
# Center around (581, 571).
# Radius of cavity:
# Inner border radius ~ 525, Outer border radius ~ 645
cx, cy = 581, 571
for y in range(1060, 1240):
    for x in range(320, 840):
        # calculate distance from center
        dist = math.hypot(x - cx, y - cy)
        # Check angle
        # math.atan2(y - cy, x - cx)
        angle = math.degrees(math.atan2(y - cy, x - cx))
        # angle goes from ~50 deg to ~130 deg
        if 50 <= angle <= 130 and 520 <= dist <= 645:
            r, g, b, a = px[x, y]
            # don't touch metallic border, runes, or sign icon
            # sign icon is near angle 50..65 or x>800 and has bright colors
            is_icon = (r > 70 or g > 70 or b > 70) and a > 150
            if not is_icon and a > 0 and (r < 50 and g < 50 and b < 50):
                px[x, y] = (0, 0, 0, 0)
                cleaned_vigor += 1

print(f"Cleaned pixels -> HP: {cleaned_hp}, EXP: {cleaned_exp}, VIGOR: {cleaned_vigor}")

# Save prepared moldura
im.save("public/assets/UI/hud_witcher_v2.png")
print("Saved cleaned public/assets/UI/hud_witcher_v2.png successfully!")
