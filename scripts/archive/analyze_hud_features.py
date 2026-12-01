from PIL import Image

im = Image.open("public/assets/UI/hud_witcher_v2.png")
w, h = im.size
px = im.load()

# Let's inspect:
# 1. Portrait circle center & radius:
# We know the medallion is on the left. Let's find its center and outer/inner radius.
# In style.css:
# left: 8.30% * 3168 = 263
# top: 18.82% * 1344 = 253
# width: 20.08% * 3168 = 636
# height: 47.32% * 1344 = 636
# That is a circle around x=581, y=571, r ~ 318!
print(f"Medallion estimate: center ~ (581, 571), radius ~ 318")

# Let's verify the medallion center by looking for transparency or circular border around (581, 571)
center_x, center_y = 581, 571
for angle_deg in [0, 90, 180, 270]:
    import math
    rad = math.radians(angle_deg)
    # march outwards from center
    border_found = None
    for r in range(100, 500):
        x = int(center_x + r * math.cos(rad))
        y = int(center_y + r * math.sin(rad))
        if 0 <= x < w and 0 <= y < h:
            a = px[x, y][3]
            if a > 100: # border
                border_found = r
                break
    print(f"Angle {angle_deg}deg: border starts at r={border_found}")

# Now let's examine the curved track under the medallion:
# Where is the curved canaleta for Mana/Vigor?
# In style.css:
# left: 10.8% * 3168 = 342
# top: 79.8% * 1344 = 1072
# width: 15.5% * 3168 = 491
# height: 8.5% * 1344 = 114
# So around x in [340, 830], y in [1070, 1200]!
# Let's check this exact box:
print("\n--- Mana/Vigor Box (x=300..900, y=1000..1250) ---")
for y in range(1000, 1240, 20):
    row_chars = []
    for x in range(250, 950, 15):
        r, g, b, a = px[x, y]
        if a < 50:
            row_chars.append(".") # transparent
        elif r < 40 and g < 40 and b < 40:
            row_chars.append("#") # dark interior
        elif r > 150 and g > 150:
            row_chars.append("O") # gold / bright border
        else:
            row_chars.append("=") # metal
    print(f"y={y:4d}: " + "".join(row_chars))
