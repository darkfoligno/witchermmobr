from PIL import Image, ImageDraw

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
w, h = im.size
px = im.load()

# Let's inspect where pixels are NOT transparent and NOT pure background:
# In fact, let's create a visual image where:
# - Alpha == 0 is painted WHITE
# - Alpha > 0 with r,g,b is shown in its real color
# - We will save it so we can see the exact frame!
vis = Image.new("RGB", (w, h), (255, 255, 255))
vpx = vis.load()

for y in range(h):
    for x in range(w):
        r, g, b, a = px[x, y]
        if a > 20:
            vpx[x, y] = (r, g, b)

vis.resize((1056, 448), Image.Resampling.LANCZOS).save("scripts/vis_frame.png")
print("Saved vis_frame.png (white background)")
