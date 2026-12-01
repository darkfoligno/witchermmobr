import sqlite3

conn = sqlite3.connect('database/local.db')
cursor = conn.cursor()
cursor.execute("SELECT id, user_id, hero_id, name, map_id, pos_x, pos_y FROM characters WHERE user_id = 'usr_geralt_demo'")
print("Characters for usr_geralt_demo:")
for row in cursor.fetchall():
    print(row)

cursor.execute("SELECT id, name, spawn_x, spawn_y FROM maps WHERE id LIKE '%tarrafa%'")
print("Tarrafa maps:")
for row in cursor.fetchall():
    print(row)

conn.close()
