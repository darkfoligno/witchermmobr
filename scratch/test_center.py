from PIL import Image
import math

im = Image.open('public/assets/UI/hud_witcher_v2.png').convert('RGB')
w, h = im.size

cx, cy = 581, 571
radii = []
for deg in range(0, 360, 10):
    rad = math.radians(deg)
    r = 0
    while r < 600:
        px = int(cx + r * math.cos(rad))
        py = int(cy + r * math.sin(rad))
        if px < 0 or px >= w or py < 0 or py >= h:
            break
        p = im.getpixel((px, py))
        if not (p[0] > 230 and p[1] > 230 and p[2] > 230):
            radii.append((deg, r, px, py))
            break
        r += 2

print("Around (581, 571):")
print(f"Min radius: {min(r[1] for r in radii)}, Max radius: {max(r[1] for r in radii)}, Avg: {sum(r[1] for r in radii)/len(radii):.1f}")
for r in radii[::4]:
    print(f"  {r[0]} deg: r={r[1]} at ({r[2]}, {r[3]})")
