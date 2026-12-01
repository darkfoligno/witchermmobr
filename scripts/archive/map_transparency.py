from PIL import Image

img = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
w, h = img.size
pixels = img.load()

# Let's inspect the 3 areas:
# 1. HP channel
# 2. EXP channel
# 3. Vigor channel

# Let's write a visual debug script that paints:
# - Transparent pixels as BLUE
# - Metallic borders / opaque pixels as GREY
# - Dark pixels inside channels as RED
# - Colored decorative elements (claws, runes, gems) as GREEN
debug_img = Image.new("RGBA", (w, h), (0, 0, 0, 255))
dpx = debug_img.load()

for y in range(h):
    for x in range(w):
        r, g, b, a = pixels[x, y]
        if a == 0:
            dpx[x, y] = (0, 100, 255, 255) # Transparent = Blue
        elif r < 40 and g < 40 and b < 40:
            dpx[x, y] = (255, 0, 0, 255) # Dark interior = Red
        else:
            dpx[x, y] = (r, g, b, 255)

debug_img.resize((1056, 448)).save("scripts/debug_map.png")
print("Saved scripts/debug_map.png")
