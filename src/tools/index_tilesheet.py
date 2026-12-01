from PIL import Image, ImageDraw, ImageFont

sheet = Image.open('public/assets/tilesets/browserquest/tilesheet_32.png')
cols = 20
rows = sheet.size[1] // 32

print(f"Sheet: {sheet.size}, {cols} cols x {rows} rows")

# Let's create an indexed image showing tile ID on each 32x32 cell
annotated = sheet.copy()
draw = ImageDraw.Draw(annotated)

for y in range(rows):
    for x in range(cols):
        tid = y * cols + x
        draw.rectangle([x*32, y*32, (x+1)*32-1, (y+1)*32-1], outline=(0, 0, 0, 80))
        # draw text
        draw.text((x*32 + 2, y*32 + 2), str(tid), fill=(255, 255, 255))

annotated.save('sheet_indexed.png')
print("Saved sheet_indexed.png")
