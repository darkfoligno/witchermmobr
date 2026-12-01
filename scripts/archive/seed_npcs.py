#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import sqlite3
import json

con = sqlite3.connect("database/local.db")
cur = con.cursor()

cur.execute("""
CREATE TABLE IF NOT EXISTS npcs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  title TEXT,
  sprite TEXT NOT NULL,
  scale REAL DEFAULT 0.24,
  facing TEXT DEFAULT 'down',
  avatar_url TEXT,
  map_id TEXT DEFAULT 'vila_teste_hd',
  x REAL DEFAULT 680,
  y REAL DEFAULT 650,
  interaction_radius REAL DEFAULT 60,
  is_active INTEGER DEFAULT 1,
  has_collision INTEGER DEFAULT 1,
  role_type TEXT DEFAULT 'dialogue',
  behavior TEXT DEFAULT 'static',
  dialogue_data TEXT,
  shop_items TEXT,
  quest_ids TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
)
""")

gaunter_dialogue = {
  "pages": [
    {
      "id": "page_intro",
      "speaker": "Gaunter O'Dimm",
      "title": "Mestre dos Espelhos",
      "text": "Saudações, viajante do tempo. Você não me reconhece? Poucos me conhecem pelo meu verdadeiro nome, mas muitos me chamam de Gaunter O'Dimm... ou o Mestre dos Espelhos. Eu realizo desejos... por um pequeno preço.",
      "avatar": "/sprites_padronizados/gaunter.png",
      "options": [
        { "text": "Quem é você exatamente?", "action": "goto_page", "target": "page_who" },
        { "text": "O que você tem a me oferecer?", "action": "goto_page", "target": "page_deal" },
        { "text": "Proponha-me um enigma.", "action": "goto_page", "target": "page_riddle" },
        { "text": "Não tenho tempo para charadas. Adeus.", "action": "close" }
      ]
    },
    {
      "id": "page_who",
      "speaker": "Gaunter O'Dimm",
      "title": "Mestre dos Espelhos",
      "text": "Um homem comum que viaja pelo mundo vendendo espelhos e concedendo às pessoas o que elas mais desejam. Mas lembre-se: deve-se tomar cuidado com o que deseja, pois o reflexo que você vê pode não ser o seu...",
      "avatar": "/sprites_padronizados/gaunter.png",
      "options": [
        { "text": "Voltar ao início", "action": "goto_page", "target": "page_intro" },
        { "text": "Adeus.", "action": "close" }
      ]
    },
    {
      "id": "page_deal",
      "speaker": "Gaunter O'Dimm",
      "title": "Mestre dos Espelhos",
      "text": "Posso lhe conceder riquezas incalculáveis, agilidade sem igual ou segredos sobre o passado e o futuro. Basta assinar o meu pacto... na encruzilhada, quando a lua cheia atingir o zênite.",
      "avatar": "/sprites_padronizados/gaunter.png",
      "options": [
        { "text": "Voltar ao início", "action": "goto_page", "target": "page_intro" },
        { "text": "Adeus.", "action": "close" }
      ]
    },
    {
      "id": "page_riddle",
      "speaker": "Gaunter O'Dimm",
      "title": "Mestre dos Espelhos",
      "text": "Eu ando com você sem nunca dar um passo. Não tenho peso, mas posso esmagar o homem mais forte. Eu tudo vejo, mas não tenho olhos. Quem sou eu? ... O TEMPO.",
      "avatar": "/sprites_padronizados/gaunter.png",
      "options": [
        { "text": "Impressionante... Voltar ao início", "action": "goto_page", "target": "page_intro" },
        { "text": "Adeus.", "action": "close" }
      ]
    }
  ]
}

gaunter_shop = [
  { "id": "item_pacto_espelho", "name": "Fragmento de Espelho Amaldiçoado", "price": 500, "desc": "Aumenta o dano crítico em 15%, mas custa uma gota de sua alma." },
  { "id": "item_relogio_areia", "name": "Ampulheta do Mestre", "price": 1200, "desc": "Permite desacelerar o tempo ao redor do conjurador por 4 segundos." }
]

cur.execute("""
INSERT INTO npcs (id, name, title, sprite, scale, facing, avatar_url, map_id, x, y, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items, quest_ids)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    title = excluded.title,
    sprite = excluded.sprite,
    scale = excluded.scale,
    dialogue_data = excluded.dialogue_data,
    shop_items = excluded.shop_items,
    quest_ids = excluded.quest_ids
""", (
    "gaunter", "Gaunter O'Dimm", "Mestre dos Espelhos", "gaunter", 0.24, "down",
    "/sprites_padronizados/gaunter.png", "vila_teste_hd", 680, 650, 60, 1, 1,
    "dialogue", "static", json.dumps(gaunter_dialogue, ensure_ascii=False), json.dumps(gaunter_shop, ensure_ascii=False), json.dumps(["quest_gaunter_pact"], ensure_ascii=False)
))

con.commit()
print("NPCs cadastrados no banco SQLite:")
for r in cur.execute("SELECT id, name, title, sprite, scale, map_id, x, y FROM npcs").fetchall():
    print(r)
con.close()
