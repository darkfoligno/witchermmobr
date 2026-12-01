import os
import sqlite3
from PIL import Image

HERO_KEYS = [
    'geralt', 'triss', 'ciri', 'yennefer', 'keira', 'dandelion',
    'lambert', 'eskel', 'zoltan', 'cerys', 'filippa', 'priscilla',
    'shani', 'syanna', 'fringilla', 'olgierd', 'dijkstra', 'dettlaff',
    'hjalmar', 'letho', 'morkvarg', 'regis', 'vlodimir'
]

def generate_bust(hero_id, sheet_path, out_path):
    sheet = Image.open(sheet_path).convert('RGBA')
    cols = 4
    rows = 4
    cw = sheet.width // cols
    ch = sheet.height // rows
    f0 = sheet.crop((0, 0, cw, ch))
    bbox = f0.getbbox()
    if not bbox:
        print(f'[WARN] Empty bbox for {hero_id} in {sheet_path}')
        return False
    min_x, min_y, max_x, max_y = bbox
    char_h = max_y - min_y
    center_x = (min_x + max_x) // 2

    # Upper body/head
    box_size = max(int(char_h * 0.58), 32)
    top_y = max(0, min_y - int(box_size * 0.05))
    left_x = max(0, center_x - box_size // 2)
    right_x = min(cw, left_x + box_size)
    bottom_y = min(ch, top_y + box_size)

    crop = f0.crop((left_x, top_y, right_x, bottom_y))
    sq = Image.new('RGBA', (box_size, box_size), (0, 0, 0, 0))
    sq.paste(crop, (0, 0))
    bust = sq.resize((128, 128), Image.Resampling.LANCZOS)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bust.save(out_path)
    print(f'[OK] {hero_id}: 128x128 bust salvo em {out_path}')
    return True

con = sqlite3.connect('database/local.db')
cur = con.cursor()
cur.execute('SELECT id, sprite_key FROM hero_classes')
db_heroes = cur.fetchall()

for hid, spkey in db_heroes:
    sp = spkey or hid
    # Search in sprites_padronizados
    sheet_candidates = [
        f'public/sprites_padronizados/{sp}.png',
        f'public/sprites_padronizados/{hid}.png',
        f'public/assets/sprites/{sp}.png',
        f'public/assets/sprites/{hid}.png'
    ]
    found_sheet = None
    for cand in sheet_candidates:
        if os.path.exists(cand):
            found_sheet = cand
            break
    
    if found_sheet:
        out1 = f'public/assets/portraits/{hid}_bust.png'
        out2 = f'public/assets/portraits/{sp}_bust.png'
        generate_bust(hid, found_sheet, out1)
        if out1 != out2:
            generate_bust(sp, found_sheet, out2)
        cur.execute('UPDATE hero_classes SET portrait_url = ? WHERE id = ?', (f'/assets/portraits/{hid}_bust.png', hid))
    else:
        print(f'[ERR] Nenhuma spritesheet encontrada para {hid} / {sp}')

con.commit()
con.close()
print('\nTodos os retratos foram gerados com sucesso e atualizados no banco local.db!')
