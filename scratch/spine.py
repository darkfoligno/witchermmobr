from PIL import Image
import math

im = Image.open('public/assets/UI/hud_witcher_v2.png').convert('RGBA')
w, h = im.size

# Let's inspect the spine of this cavity: for each x from 100 to 850 in steps of 25, find min_y, max_y, and center_y
print("Spine of the Mana/Vigor cavity:")
spine = []
for x in range(100, 880, 25):
    ys = [y for y in range(880, 1220) if im.getpixel((x, y))[3] == 0]
    if ys:
        spine.append((x, min(ys), max(ys), (min(ys)+max(ys))//2, max(ys)-min(ys)))

for s in spine[::2]:
    print(f"x={s[0]} ({s[0]/w*100:.1f}%): y={s[1]}..{s[2]} (h={s[4]}), center_y={s[3]} ({s[3]/h*100:.1f}%)")

# Linear fit of the center line from x=200 to 800
fit_pts = [(s[0], s[3]) for s in spine if 200 <= s[0] <= 800]
dx = fit_pts[-1][0] - fit_pts[0][0]
dy = fit_pts[-1][1] - fit_pts[0][1]
angle_deg = math.degrees(math.atan2(dy, dx))
print(f"\nMain slot orientation: dx={dx}, dy={dy}, angle={angle_deg:.2f}°")
