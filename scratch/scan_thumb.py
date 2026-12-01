from PIL import Image

im = Image.open('scratch/hud_v2_thumb.png').convert('RGB')
w, h = im.size

# Let's find bright / saturated / colored regions in the bottom left
# (x < 350, y > 150)
print("Scanning bottom left of thumbnail (x: 0..350, y: 150..336):")
# Let's inspect rows from y=160 to 330 in steps of 10
for y in range(160, 330, 10):
    row_desc = []
    for x in range(20, 340, 10):
        r, g, b = im.getpixel((x, y))
        if r > 230 and g > 230 and b > 230:
            row_desc.append("  ") # white bg
        elif r < 30 and g < 30 and b < 30:
            row_desc.append("..") # black
        elif r > 150 and g < 80:
            row_desc.append("RD") # red
        elif b > 150 and r < 100:
            row_desc.append("BL") # blue
        elif r > 150 and g > 120 and b < 80:
            row_desc.append("GL") # gold
        elif r > 80 and g > 80 and b > 80:
            row_desc.append("##") # metal/gray
        else:
            row_desc.append("??")
    print(f"y={y:3d}: " + "".join(row_desc))
