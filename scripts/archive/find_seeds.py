from PIL import Image
from collections import deque

img = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
w, h = img.size
pixels = img.load()

# Let's test candidate seeds for HP:
# HP is between x=1000..3000, y=370..610
# Let's inspect rows across y=450 to see colors from x=900 to x=3050
print("--- HP Slice at y=450 ---")
dark_segments = []
in_dark = False
start_x = 0
for x in range(850, 3100):
    r, g, b, a = pixels[x, 450]
    is_dark = (a > 100 and r < 35 and g < 35 and b < 35)
    if is_dark and not in_dark:
        in_dark = True
        start_x = x
    elif not is_dark and in_dark:
        in_dark = False
        dark_segments.append((start_x, x - 1))
print("HP dark segments at y=450:", dark_segments)

# EXP Slice at y=850
print("--- EXP Slice at y=850 ---")
exp_dark_segments = []
in_dark = False
for x in range(1000, 2600):
    r, g, b, a = pixels[x, 850]
    is_dark = (a > 100 and r < 35 and g < 35 and b < 35)
    if is_dark and not in_dark:
        in_dark = True
        start_x = x
    elif not is_dark and in_dark:
        in_dark = False
        exp_dark_segments.append((start_x, x - 1))
print("EXP dark segments at y=850:", exp_dark_segments)

# Vigor Slice at y=1100
print("--- Vigor Slice at y=1100 ---")
vig_dark_segments = []
in_dark = False
for x in range(250, 950):
    r, g, b, a = pixels[x, 1100]
    is_dark = (a > 100 and r < 35 and g < 35 and b < 35)
    if is_dark and not in_dark:
        in_dark = True
        start_x = x
    elif not is_dark and in_dark:
        in_dark = False
        vig_dark_segments.append((start_x, x - 1))
print("Vigor dark segments at y=1100:", vig_dark_segments)
