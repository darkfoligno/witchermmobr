from PIL import Image
import os

os.makedirs('scratch/labeled_cells', exist_ok=True)
im = Image.open('public/assets/icons_raw/witcher3/map_icons_board.webp.webp')
cw = 3004 / 8
ch = 1817 / 9

for r in range(9):
    for c in range(8):
        x1 = int(c * cw)
        y1 = int(r * ch)
        x2 = int((c + 1) * cw)
        y2 = int((r + 1) * ch)
        cell = im.crop((x1, y1, x2, y2))
        cell.save(f'scratch/labeled_cells/cell_r{r}_c{c}.png')

print("Saved all 72 labeled cells!")
