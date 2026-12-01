import sqlite3
c = sqlite3.connect('database/local.db')
tables = [r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table'")]
print("Tables in local.db:", tables)
