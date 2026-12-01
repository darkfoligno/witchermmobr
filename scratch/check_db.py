import sqlite3

conn = sqlite3.connect('database/local.db')
cursor = conn.cursor()
cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = cursor.fetchall()
print("Tables:", [t[0] for t in tables])

for t in ["users", "players", "characters", "maps"]:
    if (t,) in tables:
        cursor.execute(f"PRAGMA table_info({t})")
        cols = [c[1] for c in cursor.fetchall()]
        print(f"Cols of {t}:", cols)
        cursor.execute(f"SELECT * FROM {t} LIMIT 3")
        print(f"Data in {t}:", cursor.fetchall())

conn.close()
