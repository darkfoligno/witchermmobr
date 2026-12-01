import sqlite3
import json

conn = sqlite3.connect('database/local.db')
cur = conn.cursor()

cur.execute("""
CREATE TABLE IF NOT EXISTS bestiary (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  danger TEXT,
  icon TEXT,
  sprite TEXT,
  quote TEXT,
  lore TEXT,
  weaknesses TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
)
""")

creatures = [
  {
    "id": "afogador",
    "name": "Afogador",
    "category": "Necrófagos",
    "danger": "AMEAÇA MODERADA • ESPADA DE PRATA",
    "icon": "/assets/icons/witcher3/icon_tw3_monstruoso_001.png",
    "sprite": "/assets/icons/witcher3/icon_tw3_monstruoso_001.png",
    "quote": "À beira d'água, todo cuidado é pouco. Onde há carniça e lodo, haverá afogadores famintos.",
    "lore": "Criaturas imundas nascidas de corpos lançados aos pântanos e rios. Atacam em bandos ferozes e costumam arrastar suas vítimas para o fundo lodoso. Seus ataques são ágeis e desferem garras venenosas.",
    "weaknesses": json.dumps([
      { "name": "Óleo Necrófago", "icon": "/assets/icons/witcher3/icon_tw3_aceite_001.png" },
      { "name": "Sinal Igni", "icon": "/assets/icons/witcher3/icon_tw3_runa_001.png" },
      { "name": "Bomba Samum", "icon": "/assets/icons/witcher3/icon_tw3_bomba_002.png" }
    ], ensure_ascii=False)
  },
  {
    "id": "ghoul",
    "name": "Ghoul Voraz",
    "category": "Necrófagos",
    "danger": "AMEAÇA ELEVADA • COMBATE EM GRUPO",
    "icon": "/assets/icons/witcher3/icon_tw3_monstruoso_003.png",
    "sprite": "/assets/icons/witcher3/icon_tw3_monstruoso_003.png",
    "quote": "O cheiro de terra revolvida e carne em decomposição anuncia sua aproximação fétida.",
    "lore": "Carniçais que saqueiam campos de batalha e cemitérios esquecidos. Quando feridos, entram em frenesi violento regenerando parte de seu vigor se não forem incendiados pelo sinal Igni.",
    "weaknesses": json.dumps([
      { "name": "Óleo Necrófago", "icon": "/assets/icons/witcher3/icon_tw3_aceite_001.png" },
      { "name": "Sinal Igni", "icon": "/assets/icons/witcher3/icon_tw3_runa_001.png" },
      { "name": "Estrela Dançante", "icon": "/assets/icons/witcher3/icon_tw3_bomba_001.png" }
    ], ensure_ascii=False)
  },
  {
    "id": "nekker",
    "name": "Bando de Nekkers",
    "category": "Ogroides",
    "danger": "AMEAÇA COLETIVA • EMBOSCADA SUBTERRÂNEA",
    "icon": "/assets/icons/witcher3/icon_tw3_monstruoso_007.png",
    "sprite": "/assets/icons/witcher3/icon_tw3_monstruoso_007.png",
    "quote": "Um nekker sozinho é covarde; dez nekkers cercam um cavalo e o derrubam em segundos.",
    "lore": "Pequenos e ferozes ogroides que constroem tocas subterrâneas intrincadas. Cavam rapidamente sob a terra e atacam saltando em grupo sobre a presa desavisada.",
    "weaknesses": json.dumps([
      { "name": "Óleo de Ogroide", "icon": "/assets/icons/witcher3/icon_tw3_aceite_005.png" },
      { "name": "Vento do Norte", "icon": "/assets/icons/witcher3/icon_tw3_bomba_005.png" },
      { "name": "Sinal Aard", "icon": "/assets/icons/witcher3/icon_tw3_runa_003.png" }
    ], ensure_ascii=False)
  },
  {
    "id": "noonwraith",
    "name": "Dama do Meio-Dia",
    "category": "Espectros",
    "danger": "AMEAÇA INCÓRPOREA • MALDIÇÃO DO SOL",
    "icon": "/assets/icons/witcher3/icon_tw3_monstruoso_012.png",
    "sprite": "/assets/icons/witcher3/icon_tw3_monstruoso_012.png",
    "quote": "Dança nos campos de trigo sob o sol ardente, cegando os incautos com poeira e espelhismo.",
    "lore": "Espectro vingativo nascido de donzelas mortas violentamente antes do dia de seu matrimônio. Fica incorpórea e imune a danos físicos a menos que seja aprisionada no círculo mágico do sinal Yrden ou banhada por Poeira Lunar.",
    "weaknesses": json.dumps([
      { "name": "Sinal Yrden", "icon": "/assets/icons/witcher3/icon_tw3_runa_004.png" },
      { "name": "Poeira Lunar", "icon": "/assets/icons/witcher3/icon_tw3_bomba_004.png" },
      { "name": "Óleo de Espectro", "icon": "/assets/icons/witcher3/icon_tw3_aceite_002.png" }
    ], ensure_ascii=False)
  },
  {
    "id": "griffin",
    "name": "Grifo Real",
    "category": "Relíquias",
    "danger": "AMEAÇA LENDÁRIA • PREDADOR AÉREO",
    "icon": "/assets/icons/witcher3/icon_tw3_monstruoso_015.png",
    "sprite": "/assets/icons/witcher3/icon_tw3_monstruoso_015.png",
    "quote": "Metade leão, metade águia. O rei dos céus de Velen e o terror dos comboios reais.",
    "lore": "Fera majestosa e letal que nidifica em picos rochosos e desce em mergulho rasante para dilacerar alvos com suas garras pontiagudas. Pode ser forçado a pousar com virotes de besta ou pelo sinal Aard.",
    "weaknesses": json.dumps([
      { "name": "Óleo Híbrido", "icon": "/assets/icons/witcher3/icon_tw3_aceite_008.png" },
      { "name": "Sinal Aard", "icon": "/assets/icons/witcher3/icon_tw3_runa_003.png" },
      { "name": "Bomba Samum", "icon": "/assets/icons/witcher3/icon_tw3_bomba_002.png" }
    ], ensure_ascii=False)
  },
  {
    "id": "werewolf",
    "name": "Lobisomem de Velen",
    "category": "Feras",
    "danger": "ALTA REGENERAÇÃO • AMALDIÇOADO",
    "icon": "/assets/icons/witcher3/icon_tw3_monstruoso_020.png",
    "sprite": "/assets/icons/witcher3/icon_tw3_monstruoso_020.png",
    "quote": "O lobo dentro do homem é voraz; a besta amaldiçoada nunca dorme nem se sacia.",
    "lore": "Homens aprisionados sob a maldição da licantropia. Possuem força descomunal e capacidade de regeneração acelerada que pode ser bloqueada com bombas de Dimetrio ou prata ardente.",
    "weaknesses": json.dumps([
      { "name": "Óleo Amaldiçoado", "icon": "/assets/icons/witcher3/icon_tw3_aceite_004.png" },
      { "name": "Bomba Dimetrio", "icon": "/assets/icons/witcher3/icon_tw3_bomba_003.png" },
      { "name": "Sinal Igni", "icon": "/assets/icons/witcher3/icon_tw3_runa_001.png" }
    ], ensure_ascii=False)
  },
  {
    "id": "rat",
    "name": "Rato Gigante",
    "category": "Feras",
    "danger": "PRAGA DE ESGOTO • VETOR DE DOENÇAS",
    "icon": "/assets/icons/witcher3/icon_tw3_monstruoso_025.png",
    "sprite": "/assets/icons/witcher3/icon_tw3_monstruoso_025.png",
    "quote": "Roedores mutados por resíduos alquímicos que infestam as galerias de esgoto de Vizima.",
    "lore": "Criaturas mutadas pelo lixo de esgotos arcanos. Embora frágeis isoladamente, atacam em enxames vorazes mordendo pernas e calcanhares.",
    "weaknesses": json.dumps([
      { "name": "Óleo de Fera", "icon": "/assets/icons/witcher3/icon_tw3_aceite_006.png" },
      { "name": "Sinal Igni", "icon": "/assets/icons/witcher3/icon_tw3_runa_001.png" },
      { "name": "Espada de Aço", "icon": "/assets/icons/witcher3/icon_tw3_arma_001.png" }
    ], ensure_ascii=False)
  }
]

for c in creatures:
    cur.execute("""
      INSERT INTO bestiary (id, name, category, danger, icon, sprite, quote, lore, weaknesses)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name=excluded.name,
        category=excluded.category,
        danger=excluded.danger,
        icon=excluded.icon,
        sprite=excluded.sprite,
        quote=excluded.quote,
        lore=excluded.lore,
        weaknesses=excluded.weaknesses,
        updated_at=CURRENT_TIMESTAMP
    """, (c["id"], c["name"], c["category"], c["danger"], c["icon"], c["sprite"], c["quote"], c["lore"], c["weaknesses"]))

conn.commit()
print("Bestiary table initialized and seeded with", len(creatures), "creatures!")
