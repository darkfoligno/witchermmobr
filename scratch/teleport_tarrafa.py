import sqlite3

conn = sqlite3.connect('database/local.db')
cursor = conn.cursor()
cursor.execute("UPDATE characters SET map_id = 'map_parallax_751277', pos_x = 432.0, pos_y = 304.0 WHERE user_id = 'usr_geralt_demo'")
conn.commit()
print("Updated characters of usr_geralt_demo to Ilha Tarrafa (map_parallax_751277)")
conn.close()
