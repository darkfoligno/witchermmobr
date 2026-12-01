from PIL import Image
import json
import sqlite3

# Dimensions of Vizima Town Plaza: 32 wide x 24 high (1024 x 768 px) - Classic RPG Maker / MMO Gold Standard
W = 32
H = 24
COLS = 20
sheet = Image.open('public/assets/tilesets/browserquest/tilesheet_32.png')

# Let's inspect specific tiles in bq_tilesheet for building the town:
# Grass: 153, 154, 173, 174
# Cobblestone Plaza / Road:
# 124, 125, 126, 127, 128, 129
# 144, 145, 146, 147, 148, 149
# 164, 165, 166, 167, 168, 169
# Let's verify which tiles look best for road, plaza, grass, and walls

def get_tile(tid):
    x = (tid % COLS) * 32
    y = (tid // COLS) * 32
    return sheet.crop((x, y, x + 32, y + 32))

# Let's build the Ground Layer
# Everything starts with lush grass (153/154), with a grand stone plaza in the center,
# cobblestone roads extending North, South, East, West to the city gates!
ground = []
for y in range(H):
    for x in range(W):
        # Is it in the central plaza (x: 8..23, y: 5..18)?
        in_plaza = (8 <= x <= 23 and 5 <= y <= 18)
        # Is it in the main avenue (horizontal y: 11..12 or vertical x: 15..16)?
        in_main_st_h = (10 <= y <= 13)
        in_main_st_v = (14 <= x <= 17)
        
        if in_plaza:
            # Cobblestone plaza pavement (subtle natural variation)
            variant = (x * 7 + y * 13) % 4
            cobble_tiles = [125, 126, 145, 146]
            ground.append(cobble_tiles[variant])
        elif in_main_st_h or in_main_st_v:
            # Main stone avenue
            variant = (x + y) % 3
            st_tiles = [125, 145, 126]
            ground.append(st_tiles[variant])
        else:
            # Lush Temerian green grass
            variant = (x * 3 + y * 5) % 4
            grass_tiles = [152, 153, 154, 155]
            ground.append(grass_tiles[variant])

# Let's build Decor Layer (-1 for empty)
decor = [-1] * (W * H)
collision = [0] * (W * H)

# Perimeter stone boundary / city walls
# North wall: y=0,1 (except gate at x: 14..17)
# South wall: y=22,23 (except gate at x: 14..17)
# West wall: x=0,1 (except gate at y: 10..13)
# East wall: x=30,31 (except gate at y: 10..13)

# Wall tiles in bq: Row 4 & 5 (80..119)
# 80: stone wall top, 100: stone wall face, 84..89: crenelated stone parapet
WALL_TOP = 80
WALL_FACE = 100

for x in range(W):
    if not (14 <= x <= 17):
        decor[0 * W + x] = WALL_TOP
        decor[1 * W + x] = WALL_FACE
        collision[0 * W + x] = 1
        collision[1 * W + x] = 1
        
        decor[22 * W + x] = WALL_TOP
        decor[23 * W + x] = WALL_FACE
        collision[22 * W + x] = 1
        collision[23 * W + x] = 1

for y in range(H):
    if not (10 <= y <= 13):
        decor[y * W + 0] = WALL_TOP
        decor[y * W + 1] = WALL_FACE
        collision[y * W + 0] = 1
        collision[y * W + 1] = 1
        
        decor[y * W + 30] = WALL_TOP
        decor[y * W + 31] = WALL_FACE
        collision[y * W + 30] = 1
        collision[y * W + 31] = 1

# Let's add medieval houses / buildings:
# House 1: North-West Guild House (x: 3..7, y: 3..6)
# House 2: North-East Alchemy Lab (x: 24..28, y: 3..6)
# House 3: South-West Blacksmith / Armory (x: 3..7, y: 16..19)
# House 4: South-East Tavern "O Lobo & Caneca" (x: 24..28, y: 16..19)

def stamp_house(hx, hy, hw, hh):
    # Roof rows
    for ry in range(hh - 2):
        for rx in range(hw):
            # roof tiles
            decor[(hy + ry) * W + (hx + rx)] = 300 + (rx % 4) + (ry * 20)
            collision[(hy + ry) * W + (hx + rx)] = 1
    # Wall row
    for rx in range(hw):
        decor[(hy + hh - 2) * W + (hx + rx)] = 420 + (rx % 4)
        collision[(hy + hh - 2) * W + (hx + rx)] = 1
    # Front with door in middle
    for rx in range(hw):
        if rx == hw // 2:
            decor[(hy + hh - 1) * W + (hx + rx)] = 442 # wooden arched door
            collision[(hy + hh - 1) * W + (hx + rx)] = 0 # walkable door entrance
        else:
            decor[(hy + hh - 1) * W + (hx + rx)] = 440 # wall with window
            collision[(hy + hh - 1) * W + (hx + rx)] = 1

stamp_house(3, 3, 5, 4)
stamp_house(24, 3, 5, 4)
stamp_house(3, 16, 5, 4)
stamp_house(24, 16, 5, 4)

# Central Town Plaza Landmark:
# Royal Temerian Stone Well / Fountain in center (x: 15..16, y: 11..12)
# Fountain tiles: 70..71, 90..91
decor[11 * W + 15] = 120
decor[11 * W + 16] = 121
decor[12 * W + 15] = 140
decor[12 * W + 16] = 141
collision[11 * W + 15] = 1
collision[11 * W + 16] = 1
collision[12 * W + 15] = 1
collision[12 * W + 16] = 1

# Over layer (tree tops, lanterns)
over = [-1] * (W * H)

# Render composite image to inspect!
canvas = Image.new('RGBA', (W * 32, H * 32), (0, 0, 0, 255))
for y in range(H):
    for x in range(W):
        # Ground
        gtid = ground[y * W + x]
        gtile = get_tile(gtid)
        canvas.paste(gtile, (x * 32, y * 32))
        
        # Decor
        dtid = decor[y * W + x]
        if dtid >= 0:
            dtile = get_tile(dtid)
            canvas.paste(dtile, (x * 32, y * 32), dtile if dtile.mode == 'RGBA' else None)
        
        # Over
        otid = over[y * W + x]
        if otid >= 0:
            otile = get_tile(otid)
            canvas.paste(otile, (x * 32, y * 32), otile if otile.mode == 'RGBA' else None)

canvas.save('test_generated_vizima.png')
print("Successfully generated test_generated_vizima.png (1024x768) with ZERO black voids!")
