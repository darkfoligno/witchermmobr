import sqlite3
import json

c = sqlite3.connect('database/local.db')
row = c.execute("SELECT published_data FROM maps WHERE id='vizima'").fetchone()
if row and row[0]:
    d = json.loads(row[0])
    ground = d['layers']['ground']
    print("Unique ground tiles:", sorted(list(set(ground))))
    w = d['width']
    h = d['height']
    print(f"\nGround grid ({w}x{h}):")
    for y in range(min(h, 20)):
        row_str = " ".join(f"{ground[y*w + x]:4d}" for x in range(w))
        print(f"y={y:2d}: {row_str}")
