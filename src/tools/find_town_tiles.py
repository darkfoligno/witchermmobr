from PIL import Image

sheet = Image.open('public/assets/tilesets/browserquest/tilesheet_32.png')
cols = 20
rows = sheet.size[1] // 32

def save_tile(tid, filename):
    x = (tid % cols) * 32
    y = (tid // cols) * 32
    sheet.crop((x, y, x + 32, y + 32)).save(filename)

# Let's inspect some candidate tiles
# Grass: 153
# Cobblestone: 125, 126
# Sand/Dirt: 17
# Let's find houses/walls:
# In BrowserQuest, houses are usually around rows 5 to 25.
# Let's write an index grid image of the first 25 rows (500 tiles) with IDs written on them!
preview = sheet.crop((0, 0, 640, 800)).copy()
preview.save('sheet_first_25_rows.png')
print("Saved sheet_first_25_rows.png (500 tiles)")
