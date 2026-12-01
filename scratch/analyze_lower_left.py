from PIL import Image

crop = Image.open('scratch/lower_left_hud.png').convert('RGB')
w, h = crop.size

# Let's inspect where the sign circle and the curved track are:
# In crop coordinates (y_orig = y + 150):
# Let's find:
# 1. Any circular badge/ornament
# 2. The exact start and end of the curved track
for y in range(0, h, 8):
    for x in range(0, w, 8):
        r, g, b = crop.getpixel((x, y))
        # look for bright gold, bright red, or distinctive borders
        if r > 160 and g > 130 and b < 80: # gold
            # print gold pixels
            pass

# Let's check where non-white, non-black pixels are along horizontal slices
print("Horizontal slices across lower left crop:")
for y in range(20, h, 15):
    features = []
    in_feat = False
    start_x = 0
    for x in range(w):
        r, g, b = crop.getpixel((x, y))
        is_bg = (r > 230 and g > 230 and b > 230)
        is_cav = (r < 25 and g < 25 and b < 25)
        is_frame = not is_bg and not is_cav
        if is_cav and not in_feat:
            in_feat = True
            start_x = x
        elif not is_cav and in_feat:
            in_feat = False
            if x - start_x > 15: # significant cavity
                features.append((start_x, x, x - start_x))
    if in_feat and w - start_x > 15:
        features.append((start_x, w, w - start_x))
    print(f"y={y+150} (crop y={y}): cavities -> {features}")
