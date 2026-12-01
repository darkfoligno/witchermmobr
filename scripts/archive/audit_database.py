import sqlite3, json, os
from PIL import Image

conn = sqlite3.connect('database/local.db')
cursor = conn.cursor()

print('=== 1. TABELAS E CONTAGEM ===')
cursor.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
tables = [r[0] for r in cursor.fetchall()]
for t in tables:
    cursor.execute(f'SELECT COUNT(*) FROM {t}')
    cnt = cursor.fetchone()[0]
    print(f'Tabela {t}: {cnt} registros')

print('\n=== 2. MAPAS E SPAWNS ORFÃOS ===')
cursor.execute('SELECT id, name FROM maps')
maps = cursor.fetchall()
map_ids = set([m[0] for m in maps])
print(f'Mapas cadastrados: {len(map_ids)} -> {map_ids}')

for m in maps:
    mid = m[0]
    cursor.execute('SELECT published_data, draft_data FROM maps WHERE id = ?', (mid,))
    row = cursor.fetchone()
    raw_data = row[0] or row[1]
    try:
        pdata = json.loads(raw_data) if raw_data else {}
        spawns = pdata.get('spawns', [])
        events = pdata.get('events', [])
        print(f'Mapa {mid} ({m[1]}): {len(spawns)} spawns, {len(events)} eventos')
    except Exception as e:
        print(f'Erro no JSON do mapa {mid}: {e}')

print('\n=== 3. ANIMAIS EM NPCS VS MONSTROS ===')
cursor.execute('SELECT id, name, sprite FROM npcs')
npcs = cursor.fetchall()
print('NPCs atuais:')
for n in npcs:
    print(' ', n)

cursor.execute('SELECT code, name, sprite_key, type FROM monsters')
mons = cursor.fetchall()
print('Monstros/Criaturas atuais:')
for m in mons:
    print(' ', m)

print('\n=== 4. AUDITORIA DE SPRITESHEETS HD VS ARQUIVOS REAIS ===')
with open('public/sprites_padronizados/sprites_manifest.json') as f:
    manifest = json.load(f)

for key, meta in manifest.items():
    url = meta.get('url', '')
    path = os.path.join('public', url.lstrip('/'))
    if os.path.exists(path):
        im = Image.open(path)
        fw = meta.get('frameWidth', 0)
        fh = meta.get('frameHeight', 0)
        cols = meta.get('cols', 0)
        rows = meta.get('rows', 0)
        calc_w = fw * cols if cols else fw
        calc_h = fh * rows if rows else fh
        if im.size != (calc_w, calc_h) and cols and rows:
            print(f'DISCREPÂNCIA: {key} -> meta: {cols}x{rows} de {fw}x{fh} = ({calc_w}, {calc_h}), mas arquivo real tem {im.size}!')
    else:
        print(f'ARQUIVO AUSENTE: {key} -> {path}')
print('Verificação de spritesheets concluída.')
