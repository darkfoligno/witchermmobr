import sqlite3

conn = sqlite3.connect('database/local.db')
cursor = conn.cursor()
cursor.execute("SELECT id, name, spawn_x, spawn_y FROM maps")
for row in cursor.fetchall():
    print(row)
conn.close()
