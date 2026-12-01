from PIL import Image
import sqlite3
import json

c = sqlite3.connect('database/local.db')
row = c.execute("SELECT published_data FROM maps WHERE id='vizima'").fetchone()
data = json.loads(row[0])
w = data['width']
h = data['height']
tileset = Image.open('public/assets/tilesets/browserquest/tilesheet_32.png')
cols = 20

# Render ground layer
canvas = Image.new('RGBA', (w * 32, h * 32), (0, 0, 0, 255))
ground = data['layers']['ground']
for y in range(h):
    for x in range(w):
        tid = ground[y * w + x]
        if tid >= 0:
            tx = (tid % cols) * 32
            ty = (tid // cols) * 32
            tile = tileset.crop((tx, ty, tx + 32, ty + 32))
            canvas.paste(tile, (x * 32, y * 32), tile if tile.mode == 'RGBA' else None)

canvas.save('test_rendered_vizima.png')
print("Rendered test_rendered_vizima.png with dimensions", canvas.size)
