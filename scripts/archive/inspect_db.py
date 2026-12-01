import sqlite3

con = sqlite3.connect('database/local.db')
cur = con.cursor()
tables = [t[0] for t in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
print("Tables:", tables)

for t in ['game_switches', 'game_variables', 'characters', 'shops', 'shop_items', 'maps', 'npcs', 'monsters']:
    if t in tables:
        schema = cur.execute(f"PRAGMA table_info({t})").fetchall()
        print(f"Table {t}:", [(col[1], col[2]) for col in schema])
    else:
        print(f"Table {t} does not exist.")
