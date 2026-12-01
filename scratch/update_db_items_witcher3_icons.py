import sqlite3
import os
import glob
import re

conn = sqlite3.connect('database/local.db')
cur = conn.cursor()

def get_files(category):
    files = sorted(glob.glob(f'public/assets/icons/witcher3/icon_tw3_{category}_*.png'))
    return [f"/assets/icons/witcher3/{os.path.basename(f)}" for f in files]

cats = {
    'pocion': get_files('pocion'),
    'aceite': get_files('aceite'),
    'bomba': get_files('bomba'),
    'arma': get_files('arma'),
    'ballesta': get_files('ballesta'),
    'coraza': get_files('coraza'),
    'guantes': get_files('guantes'),
    'botas': get_files('botas'),
    'joya': get_files('joya'),
    'gema': get_files('gema'),
    'monstruoso': get_files('monstruoso'),
    'hierba': get_files('hierba'),
    'metal': get_files('metal'),
    'cuero': get_files('cuero'),
    'libro': get_files('libro'),
    'carta': get_files('carta'),
    'llave': get_files('llave'),
    'comida': get_files('comida'),
    'alcohol': get_files('alcohol'),
    'alquimia': get_files('alquimia'),
    'runa': get_files('runa')
}

cur.execute('SELECT id, name, type, description, icon_url FROM items')
items = cur.fetchall()

updated = 0
for item_id, name, itype, desc, old_icon in items:
    name_lower = (name or '').lower()
    desc_lower = (desc or '').lower()
    t_lower = (itype or '').lower()
    
    new_icon = None
    
    # 1. Bombs
    if t_lower == 'bomb' or 'bomba' in name_lower:
        # specific known bombs
        if 'estrela' in name_lower: new_icon = cats['bomba'][0]
        elif 'samum' in name_lower: new_icon = cats['bomba'][1]
        elif 'dimetrio' in name_lower or 'dimerítio' in name_lower: new_icon = cats['bomba'][2]
        elif 'lunar' in name_lower: new_icon = cats['bomba'][3]
        elif 'norte' in name_lower: new_icon = cats['bomba'][4]
        elif 'dragão' in name_lower or 'dragao' in name_lower: new_icon = cats['bomba'][5]
        else:
            idx = abs(hash(item_id)) % len(cats['bomba'])
            new_icon = cats['bomba'][idx]
            
    # 2. Oils
    elif t_lower == 'oil' or 'óleo' in name_lower or 'oleo' in name_lower:
        idx = abs(hash(item_id)) % len(cats['aceite'])
        new_icon = cats['aceite'][idx]
        
    # 3. Potions & Elixirs
    elif t_lower in ('potion', 'elixir') or 'poção' in name_lower or 'elixir' in name_lower:
        if 'andorinha' in name_lower: new_icon = cats['pocion'][0]
        elif 'trovoada' in name_lower: new_icon = cats['pocion'][1]
        elif 'coruja' in name_lower: new_icon = cats['pocion'][2]
        elif 'gato' in name_lower: new_icon = cats['pocion'][3]
        elif 'maribor' in name_lower: new_icon = cats['pocion'][4]
        elif 'mel' in name_lower: new_icon = cats['pocion'][5]
        elif 'neve' in name_lower: new_icon = cats['pocion'][6]
        elif 'orca' in name_lower: new_icon = cats['pocion'][7]
        else:
            idx = abs(hash(item_id)) % len(cats['pocion'])
            new_icon = cats['pocion'][idx]
            
    # 4. Weapons
    elif t_lower == 'weapon' or 'espada' in name_lower or 'lâmina' in name_lower:
        if 'arco' in name_lower or 'balesta' in name_lower or 'besta' in name_lower or 'crossbow' in item_id:
            new_icon = cats['ballesta'][abs(hash(item_id)) % len(cats['ballesta'])]
        else:
            idx = abs(hash(item_id)) % len(cats['arma'])
            new_icon = cats['arma'][idx]
            
    # 5. Boots
    elif t_lower == 'boots' or 'bota' in name_lower:
        idx = abs(hash(item_id)) % len(cats['botas'])
        new_icon = cats['botas'][idx]
        
    # 6. Armor (Vestimentas, Luvas, Capacetes, Acessórios)
    elif t_lower == 'armor':
        if 'luva' in name_lower:
            new_icon = cats['guantes'][abs(hash(item_id)) % len(cats['guantes'])]
        elif 'bota' in name_lower:
            new_icon = cats['botas'][abs(hash(item_id)) % len(cats['botas'])]
        elif 'anel' in name_lower or 'rubi' in name_lower or 'safira' in name_lower:
            new_icon = cats['joya'][abs(hash(item_id)) % len(cats['joya'])]
        elif 'amuleto' in name_lower or 'talismã' in name_lower or 'medalhão' in name_lower:
            new_icon = cats['joya'][(abs(hash(item_id)) + 5) % len(cats['joya'])]
        elif 'diadema' in name_lower or 'elmo' in name_lower or 'ametista' in name_lower:
            new_icon = cats['gema'][abs(hash(item_id)) % len(cats['gema'])]
        else:
            idx = abs(hash(item_id)) % len(cats['coraza'])
            new_icon = cats['coraza'][idx]
            
    # 7. Accessories
    elif t_lower == 'accessory':
        if 'anel' in name_lower or 'ring' in item_id:
            new_icon = cats['joya'][abs(hash(item_id)) % len(cats['joya'])]
        elif 'amuleto' in name_lower or 'amulet' in item_id:
            new_icon = cats['joya'][(abs(hash(item_id)) + 3) % len(cats['joya'])]
        elif 'gema' in name_lower or 'cristal' in name_lower or 'pedra' in name_lower:
            new_icon = cats['gema'][abs(hash(item_id)) % len(cats['gema'])]
        else:
            new_icon = cats['joya'][abs(hash(item_id)) % len(cats['joya'])]
            
    # 8. Materials
    elif t_lower == 'material':
        if any(w in name_lower for w in ['cérebro', 'cerebro', 'sangue', 'pele', 'olho', 'dente', 'garra', 'pena', 'osso', 'coração', 'essência']):
            new_icon = cats['monstruoso'][abs(hash(item_id)) % len(cats['monstruoso'])]
        elif any(w in name_lower for w in ['flor', 'erva', 'raiz', 'folha', 'fruto', 'semente', 'cogumelo']):
            new_icon = cats['hierba'][abs(hash(item_id)) % len(cats['hierba'])]
        elif any(w in name_lower for w in ['lingote', 'minério', 'ferro', 'prata', 'aço', 'dimerítio', 'metal']):
            new_icon = cats['metal'][abs(hash(item_id)) % len(cats['metal'])]
        elif any(w in name_lower for w in ['couro', 'corda', 'tecido', 'seda']):
            new_icon = cats['cuero'][abs(hash(item_id)) % len(cats['cuero'])]
        elif 'runa' in name_lower:
            new_icon = cats['runa'][abs(hash(item_id)) % len(cats['runa'])]
        else:
            new_icon = cats['monstruoso'][abs(hash(item_id)) % len(cats['monstruoso'])]
            
    # 9. Quest items
    elif t_lower == 'quest':
        if any(w in name_lower for w in ['carta', 'contrato', 'bilhete', 'mapa']):
            new_icon = cats['carta'][abs(hash(item_id)) % len(cats['carta'])]
        elif any(w in name_lower for w in ['chave', 'key']):
            new_icon = cats['llave'][abs(hash(item_id)) % len(cats['llave'])]
        elif any(w in name_lower for w in ['livro', 'tomo', 'diário', 'pergaminho', 'diagrama']):
            new_icon = cats['libro'][abs(hash(item_id)) % len(cats['libro'])]
        else:
            new_icon = cats['carta'][abs(hash(item_id)) % len(cats['carta'])]
            
    # 10. Consumables
    elif t_lower == 'consumable':
        if any(w in name_lower for w in ['vinho', 'cerveja', 'hidromel', 'álcool', 'vodka']):
            new_icon = cats['alcohol'][abs(hash(item_id)) % len(cats['alcohol'])]
        else:
            new_icon = cats['comida'][abs(hash(item_id)) % len(cats['comida'])]
            
    # 11. Currency
    elif t_lower == 'currency':
        # Coroa Temeriana: keep it_gold.png or use authentic tw3 coin/bag
        new_icon = '/assets/icons/it_gold.png'
        
    if new_icon and new_icon != old_icon:
        cur.execute('UPDATE items SET icon_url = ? WHERE id = ?', (new_icon, item_id))
        updated += 1

conn.commit()
print(f"Updated {updated} items with authentic The Witcher 3 icons in database!")
conn.close()
