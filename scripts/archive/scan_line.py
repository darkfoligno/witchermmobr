from PIL import Image

im = Image.open("public/assets/UI/hud_witcher_v2.png").convert("RGBA")
px = im.load()

# Let's inspect along a vertical line at x=1500 (middle of HP bar):
# From y=200 down to y=800:
print("Scanning vertical line x=1500 from y=250 to y=750:")
for y in range(250, 750, 10):
    r, g, b, a = px[1500, y]
    print(f"y={y:3d} -> RGBA: ({r:3d}, {g:3d}, {b:3d}, {a:3d})")
