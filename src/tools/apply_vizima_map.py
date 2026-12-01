import sqlite3
import json

conn = sqlite3.connect('database/local.db')
c = conn.cursor()

W = 32
H = 24
COLS = 20

# 1. Ground Layer: Lush Grass + Cobblestone Plaza + Stone Avenues
ground = []
for y in range(H):
    for x in range(W):
        in_plaza = (8 <= x <= 23 and 5 <= y <= 18)
        in_main_st_h = (10 <= y <= 13)
        in_main_st_v = (14 <= x <= 17)
        
        if in_plaza:
            variant = (x * 7 + y * 13) % 4
            cobble_tiles = [125, 126, 145, 146]
            ground.append(cobble_tiles[variant])
        elif in_main_st_h or in_main_st_v:
            variant = (x + y) % 3
            st_tiles = [125, 145, 126]
            ground.append(st_tiles[variant])
        else:
            variant = (x * 3 + y * 5) % 4
            grass_tiles = [152, 153, 154, 155]
            ground.append(grass_tiles[variant])

# 2. Decor Layer & Collision
decor = [-1] * (W * H)
collision = [0] * (W * H)

WALL_TOP = 80
WALL_FACE = 100

# Perimeter stone walls (North, South, West, East with gates)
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

# Medieval Buildings
def stamp_building(bx, by, bw, bh, roof_type=300):
    for ry in range(bh - 2):
        for rx in range(bw):
            decor[(by + ry) * W + (bx + rx)] = roof_type + (rx % 4) + (ry * 20)
            collision[(by + ry) * W + (bx + rx)] = 1
    for rx in range(bw):
        decor[(by + bh - 2) * W + (bx + rx)] = 420 + (rx % 4)
        collision[(by + bh - 2) * W + (bx + rx)] = 1
    for rx in range(bw):
        if rx == bw // 2:
            decor[(by + bh - 1) * W + (bx + rx)] = 442 # Door
            collision[(by + bh - 1) * W + (bx + rx)] = 0
        else:
            decor[(by + bh - 1) * W + (bx + rx)] = 440 # Window wall
            collision[(by + bh - 1) * W + (bx + rx)] = 1

stamp_building(3, 3, 5, 4, 300)
stamp_building(24, 3, 5, 4, 300)
stamp_building(3, 16, 5, 4, 300)
stamp_building(24, 16, 5, 4, 300)

# Central Town Well / Fountain (15..16, 11..12)
decor[11 * W + 15] = 120
decor[11 * W + 16] = 121
decor[12 * W + 15] = 140
decor[12 * W + 16] = 141
collision[11 * W + 15] = 1
collision[11 * W + 16] = 1
collision[12 * W + 15] = 1
collision[12 * W + 16] = 1

# Over Layer
over = [-1] * (W * H)

map_data = {
    "width": W,
    "height": H,
    "tileSize": 32,
    "tilesetId": "bq_tilesheet",
    "tilesetColumns": COLS,
    "layers": {
        "ground": ground,
        "decor": decor,
        "over": over
    },
    "collision": collision,
    "playerSpawn": { "x": 512, "y": 448 },
    "spawns": [
        { "id": "sp1", "monsterId": "endriuga", "x": 224, "y": 384, "respawnSec": 15 },
        { "id": "sp2", "monsterId": "endriuga", "x": 256, "y": 448, "respawnSec": 15 },
        { "id": "sp3", "monsterId": "endriuga", "x": 800, "y": 384, "respawnSec": 15 },
        { "id": "sp4", "monsterId": "endriuga", "x": 832, "y": 448, "respawnSec": 15 }
    ],
    "events": [
        {
            "id": "notice_board",
            "name": "Mural de Contratos de Vizima",
            "x": 18 * 32,
            "y": 11 * 32,
            "trigger": "interact",
            "action": "open_quests"
        },
        {
            "id": "gate_kaer_morhen",
            "name": "Portão para Kaer Morhen",
            "x": 15 * 32 + 16,
            "y": 1 * 32,
            "trigger": "step",
            "action": "teleport_kaer_morhen"
        }
    ],
    "ambient": "vizima_capital",
    "bgm": "medieval_city"
}

json_str = json.dumps(map_data)

c.execute("""
    INSERT INTO maps (id, name, width, height, spawn_x, spawn_y, draft_data, published_data)
    VALUES ('vizima', 'Vizima (Capital Real de Teméria)', ?, ?, 512, 448, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
        name = 'Vizima (Capital Real de Teméria)', 
        width = excluded.width, height = excluded.height, 
        spawn_x = 512, spawn_y = 448,
        draft_data = excluded.draft_data, published_data = excluded.published_data
""", (W * 32, H * 32, json_str, json_str))

# Also ensure characters currently in Vizima are placed safely in the town center
c.execute("UPDATE characters SET pos_x = 512, pos_y = 448 WHERE map_id = 'vizima'")

conn.commit()
print("Vizima map successfully updated in SQLite database with 32x24 grid, valid tiles, and safe spawns!")
