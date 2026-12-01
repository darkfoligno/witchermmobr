from PIL import Image

im = Image.open('public/assets/UI/hud_witcher_v2.png').convert('RGB')
w, h = im.size

# Let's inspect horizontal stripes on the right (x > 900)
# Look at several vertical lines across the bars: x=1100, 1400, 1800, 2200, 2600, 2900
for x in [1000, 1400, 1800, 2200, 2600, 2900]:
    print(f"\n--- Vertical slice at x={x} ---")
    prev_type = "bg"
    start_y = 0
    for y in range(0, h, 2):
        r, g, b = im.getpixel((x, y))
        is_bg = (r > 240 and g > 240 and b > 240)
        curr_type = "bg" if is_bg else "fg"
        if curr_type != prev_type:
            if prev_type == "fg":
                print(f"  FG segment: y={start_y} to {y} (height={y-start_y})")
            prev_type = curr_type
            start_y = y
    if prev_type == "fg":
        print(f"  FG segment: y={start_y} to {h} (height={h-start_y})")
