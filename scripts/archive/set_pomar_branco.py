import sqlite3

con = sqlite3.connect('database/local.db')
cur = con.cursor()

# 1. Update start_map in game_settings
cur.execute('UPDATE game_settings SET value = ? WHERE key = ?', ('"map_parallax_751753"', 'start_map'))

# 2. Update is_default_spawn in maps
cur.execute('UPDATE maps SET is_default_spawn = CASE WHEN id = "map_parallax_751753" THEN 1 ELSE 0 END')

# 3. Update existing characters
cur.execute('UPDATE characters SET map_id = "map_parallax_751753", pos_x = 1024, pos_y = 800 WHERE user_id = "usr_geralt_demo" AND (map_id = "map_parallax_751277" OR map_id IS NULL)')
updated_chars = cur.rowcount
con.commit()

cur.execute('SELECT key, value FROM game_settings WHERE key = "start_map"')
print('game_settings start_map:', cur.fetchall())

cur.execute('SELECT id, name, is_default_spawn, spawn_x, spawn_y FROM maps WHERE is_default_spawn = 1')
print('Default spawn map:', cur.fetchall())
print(f'Updated {updated_chars} character rows for usr_geralt_demo.')

con.close()
