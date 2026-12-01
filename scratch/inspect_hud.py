from PIL import Image

im = Image.open('public/assets/UI/hud_witcher_v2.png').convert('RGB')
w, h = im.size
print(f"Original size: {w}x{h}")

# Downscale to 792x336 (factor of 4) for quick inspection and preview
thumb = im.resize((w // 4, h // 4), Image.Resampling.LANCZOS)
thumb.save('scratch/hud_v2_thumb.png')

# Let's inspect the circular medallion and runic ring
# Find exact center and radius of the inner circular hole
# At center ~ (670, 620), let's trace radii in 8 directions to find the inner ring boundary
cx, cy = 670, 620
import math

radii = []
for deg in range(0, 360, 15):
    rad = math.radians(deg)
    # Step outwards from center until color is not white
    r = 0
    while r < 800:
        px = int(cx + r * math.cos(rad))
        py = int(cy + r * math.sin(rad))
        if px < 0 or px >= w or py < 0 or py >= h:
            break
        p = im.getpixel((px, py))
        if not (p[0] > 230 and p[1] > 230 and p[2] > 230):
            radii.append((deg, r, px, py))
            break
        r += 2

print("\nInner ring boundary search around (670, 620):")
print(f"Min radius: {min(r[1] for r in radii)}, Max radius: {max(r[1] for r in radii)}, Avg: {sum(r[1] for r in radii)/len(radii):.1f}")
for r in radii[::3]:
    print(f"  {r[0]} deg: r={r[1]} at ({r[2]}, {r[3]})")
