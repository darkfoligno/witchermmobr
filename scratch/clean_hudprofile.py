from PIL import Image
from collections import deque

img = Image.open('public/assets/ui/hudprofile.png').convert('RGBA')
w, h = img.size
pix = img.load()

# 1. Flood fill inner black aperture from center (261, 239)
cx, cy = w // 2, h // 2
visited = set()
q = deque([(cx, cy)])
visited.add((cx, cy))

while q:
    x, y = q.popleft()
    r, g, b, a = pix[x, y]
    lum = (r + g + b) / 3.0
    if lum <= 38: # Black core
        pix[x, y] = (0, 0, 0, 0)
        for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in visited:
                visited.add((nx, ny))
                q.append((nx, ny))

# 2. Flood fill outer white from edges
edge_pts = []
for x in range(w):
    edge_pts.append((x, 0))
    edge_pts.append((x, h - 1))
for y in range(h):
    edge_pts.append((0, y))
    edge_pts.append((w - 1, y))

visited_outer = set()
q_outer = deque(edge_pts)
for pt in edge_pts:
    visited_outer.add(pt)

while q_outer:
    x, y = q_outer.popleft()
    r, g, b, a = pix[x, y]
    lum = (r + g + b) / 3.0
    if a == 0 or lum >= 225: # Transparent or white outer border
        pix[x, y] = (0, 0, 0, 0)
        for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in visited_outer:
                visited_outer.add((nx, ny))
                q_outer.append((nx, ny))

# Also clean any stray almost-white pixels on outside (distance from center > 180)
for y in range(h):
    for x in range(w):
        r, g, b, a = pix[x, y]
        if a > 0 and (r + g + b) / 3.0 > 230:
            dist_sq = (x - cx)**2 + (y - cy)**2
            if dist_sq > 170**2:
                pix[x, y] = (0, 0, 0, 0)

img.save('public/assets/ui/hudprofile.png')
print("Successfully cleaned public/assets/ui/hudprofile.png!")
