from PIL import Image

im = Image.open('scratch/hud_v2_thumb.png').convert('RGB')
w, h = im.size

# Look for sign icon or circular badge in bottom left
# Scan for colorful or distinct feature
for y in range(180, 330, 5):
    for x in range(10, 200, 5):
        r, g, b = im.getpixel((x, y))
        # Look for sign icon (often blue, teal, orange, or distinct symbol)
        # or gold ring
        if (r > 180 and g > 140 and b < 80) or (b > 180 and g < 150):
            pass

# Let's inspect the thumbnail directly: crop the lower left quadrant (0..350, 150..336)
# and save it as an image so we can inspect it!
crop = im.crop((0, 150, 350, 336))
crop.save('scratch/lower_left_hud.png')
print("Saved scratch/lower_left_hud.png, size:", crop.size)
