from PIL import Image

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
px = im.load()

# Let's inspect along x=500 from y=800 to y=1300
print("Scanning vertical line x=500 from y=800 to y=1300 (Medallion & Vigor):")
for y in range(800, 1300, 15):
    r, g, b, a = px[500, y]
    print(f"y={y:4d} -> RGBA: ({r:3d}, {g:3d}, {b:3d}, {a:3d})")
