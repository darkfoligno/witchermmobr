import sqlite3
c = sqlite3.connect('database/local.db')
for col in c.execute("PRAGMA table_info(game_events)"):
    print(col)
for r in c.execute("SELECT * FROM game_events"):
    print(r)
