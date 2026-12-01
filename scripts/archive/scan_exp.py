from PIL import Image

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
px = im.load()

print("Scanning vertical line x=1500 from y=700 to y=1100 (EXP):")
for y in range(700, 1050, 10):
    r, g, b, a = px[1500, y]
    print(f"y={y:3d} -> RGBA: ({r:3d}, {g:3d}, {b:3d}, {a:3d})")
