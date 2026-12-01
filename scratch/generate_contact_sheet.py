import os
from PIL import Image

# Let's inspect the original map_icons_board image
board = Image.open('public/assets/icons_raw/witcher3/map_icons_board.png')
cw = 160
ch = 776 / 9

# Create an index html
os.makedirs('scratch/map_icons_web', exist_ok=True)

html = ['''<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
body { background: #1a1a1a; color: #eee; font-family: sans-serif; padding: 20px; }
.grid { display: grid; grid-template-columns: repeat(8, 140px); gap: 12px; }
.card { background: #2a2a2a; border: 1px solid #444; border-radius: 6px; padding: 8px; text-align: center; }
.card img { max-width: 100%; height: 50px; object-fit: contain; }
.label { font-size: 11px; margin-top: 4px; color: #ffcc00; }
</style>
</head>
<body>
<h1>The Witcher 3 Map Icons Grid (8 cols x 9 rows)</h1>
<div class="grid">
''']

for r in range(9):
    for c in range(8):
        x1 = int(c * cw)
        y1 = int(r * ch)
        cell = board.crop((x1, y1, x2 := int((c+1)*cw), y2 := int((r+1)*ch)))
        img_name = f'icon_r{r}_c{c}.png'
        cell.save(os.path.join('scratch/map_icons_web', img_name))
        html.append(f'''<div class="card">
          <img src="{img_name}">
          <div class="label">R{r} C{c}</div>
        </div>''')

html.append('''</div></body></html>''')

with open('scratch/map_icons_web/index.html', 'w', encoding='utf-8') as f:
    f.write('\n'.join(html))

print("Created scratch/map_icons_web/index.html with all 72 cells!")
