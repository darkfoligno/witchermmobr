from PIL import Image
from collections import deque

img = Image.open('public/assets/ui/hudmobiletw.png').convert('RGBA')
w, h = img.size
pix = img.load()

# Check outer edges for white or light background and flood fill transparency
edge_pts = []
for x in range(w):
    edge_pts.append((x, 0))
    edge_pts.append((x, h - 1))
for y in range(h):
    edge_pts.append((0, y))
    edge_pts.append((w - 1, y))

visited = set(edge_pts)
q = deque(edge_pts)

while q:
    x, y = q.popleft()
    r, g, b, a = pix[x, y]
    lum = (r + g + b) / 3.0
    if a == 0 or lum >= 220:
        pix[x, y] = (0, 0, 0, 0)
        for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in visited:
                visited.add((nx, ny))
                q.append((nx, ny))

# Also ensure any remaining isolated white pixels near borders are transparent
for y in range(h):
    for x in range(w):
        r, g, b, a = pix[x, y]
        if a > 0 and (r + g + b) / 3.0 > 235:
            pix[x, y] = (0, 0, 0, 0)

img.save('public/assets/ui/hudmobiletw.png')
print("Successfully cleaned public/assets/ui/hudmobiletw.png!")
