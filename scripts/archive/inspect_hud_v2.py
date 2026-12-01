from PIL import Image

img = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
w, h = img.size
print(f"Size: {w}x{h}")

# Scan pixels
pixels = img.load()
trans = 0
opaque = 0
semi = 0
min_x, max_x = w, 0
min_y, max_y = h, 0

for y in range(h):
    for x in range(w):
        r, g, b, a = pixels[x, y]
        if a == 0:
            trans += 1
        elif a == 255:
            opaque += 1
        else:
            semi += 1
        
        if a > 10:
            if x < min_x: min_x = x
            if x > max_x: max_x = x
            if y < min_y: min_y = y
            if y > max_y: max_y = y

total = w * h
print(f"Transparent: {trans} ({trans/total*100:.1f}%)")
print(f"Opaque: {opaque} ({opaque/total*100:.1f}%)")
print(f"Content bbox: X:[{min_x}, {max_x}], Y:[{min_y}, {max_y}]")
