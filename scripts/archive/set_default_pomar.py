import sqlite3

con = sqlite3.connect('database/local.db')
cur = con.cursor()
cur.execute("UPDATE characters SET map_id = 'pomarbranco', pos_x = 756, pos_y = 756 WHERE map_id = 'ilhatarrafa' OR map_id IS NULL")
cur.execute("UPDATE maps SET is_default_spawn = 0")
cur.execute("UPDATE maps SET is_default_spawn = 1 WHERE id = 'pomarbranco'")
con.commit()
chars = cur.execute("SELECT id, name, map_id, pos_x, pos_y FROM characters").fetchall()
print("Characters updated:", chars)
