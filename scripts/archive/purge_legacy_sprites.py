import sqlite3
import json

# 1. Inspect & Clean database monsters table
con = sqlite3.connect('database/local.db')
cur = con.cursor()
cur.execute("UPDATE monsters SET sprite_key = 'afogador' WHERE sprite_key IN ('m_afogador', 'm_m_afogador')")
cur.execute("UPDATE monsters SET frame_w = 256, frame_h = 256, scale = 0.27 WHERE code = 'afogador'")
con.commit()

monsters = cur.execute("SELECT id, code, sprite_key, scale, frame_w, frame_h FROM monsters WHERE code = 'afogador'").fetchall()
print("Updated monster row:", monsters)

# 2. Clean sprites_manifest.json
manifest_path = 'public/sprites_padronizados/sprites_manifest.json'
with open(manifest_path, 'r', encoding='utf-8') as f:
    manifest = json.load(f)

removed = []
for k in ['m_afogador', 'm_m_afogador']:
    if k in manifest:
        del manifest[k]
        removed.append(k)

with open(manifest_path, 'w', encoding='utf-8') as f:
    json.dump(manifest, f, indent=2, ensure_ascii=False)

print("Purged legacy sprite keys from manifest:", removed)
