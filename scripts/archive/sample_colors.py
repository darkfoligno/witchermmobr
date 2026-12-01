from PIL import Image

img = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
pixels = img.load()

for x in range(900, 2000, 100):
    print(f"x={x}, y=450 -> RGBA: {pixels[x, 450]}")

for x in range(1100, 2000, 100):
    print(f"x={x}, y=850 -> RGBA: {pixels[x, 850]}")
