import sqlite3

con = sqlite3.connect('database/local.db')
cur = con.cursor()

# Create character_switches table
cur.execute('''
CREATE TABLE IF NOT EXISTS character_switches (
    character_id TEXT NOT NULL,
    switch_id INTEGER NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (character_id, switch_id)
)
''')

# Create character_variables table
cur.execute('''
CREATE TABLE IF NOT EXISTS character_variables (
    character_id TEXT NOT NULL,
    variable_id INTEGER NOT NULL,
    value REAL NOT NULL DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (character_id, variable_id)
)
''')

con.commit()
print("Tables character_switches and character_variables ensured successfully.")

# Verify
tables = [t[0] for t in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
print("Tables in DB:", [t for t in tables if 'switch' in t or 'var' in t])
