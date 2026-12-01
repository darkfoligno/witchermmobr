from PIL import Image

im = Image.open("scripts/debug_lower_left.png")
w, h = im.size
px = im.load()

# Let's find all pixels with a > 50 (non-transparent)
# and identify the curved metallic border
print(f"debug_lower_left size: {w}x{h} (offset in original: x+0, y+600)")

# Let's sample horizontal slices across this image at y_orig = 1000, 1050, 1100, 1150, 1200
for y_rel in [300, 350, 400, 450, 500, 550, 600, 650, 700]:
    y_orig = y_rel + 600
    if y_rel >= h: continue
    # find segments where a > 100
    opaque_segments = []
    in_op = False
    start_x = 0
    for x in range(w):
        r, g, b, a = px[x, y_rel]
        if a > 100 and not in_op:
            in_op = True
            start_x = x
        elif a <= 100 and in_op:
            in_op = False
            opaque_segments.append((start_x, x - 1))
    if in_op:
        opaque_segments.append((start_x, w - 1))
    print(f"y_orig={y_orig} (y_rel={y_rel}): opaque segments={opaque_segments}")
