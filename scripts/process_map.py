#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Processador de Mapa 2D HD para The Witcher MMO
Converte ilustrações e mapas conceituais para texturas de alta definição no Phaser
SEM CHROMA KEY (preserva 100% das cores de vegetação, grama, água e edificações).
Gera metadados JSON com colisões e pontos de spawn.
"""

import os
import sys
import json
import argparse
import sqlite3
from PIL import Image

def process_map(input_path="public/assets/sprites/tilesetmap.jfif", output_dir="public/assets/maps", map_id="vila_teste_hd", map_name="Vila de Teste (HD)"):
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Arquivo não encontrado: {input_path}")

    print(f"[1/4] Carregando mapa de entrada: {input_path}")
    img = Image.open(input_path).convert('RGB')
    w, h = img.size
    print(f"      Dimensões originais: {w}x{h} px")

    os.makedirs(output_dir, exist_ok=True)
    out_png = os.path.join(output_dir, f"{map_id}.png")
    out_webp = os.path.join(output_dir, f"{map_id}.webp")
    out_json = os.path.join(output_dir, f"{map_id}.json")

    print(f"[2/4] Salvando imagem em alta fidelidade (sem chroma key) em: {out_png}")
    img.save(out_png, "PNG", optimize=True)
    img.save(out_webp, "WEBP", quality=95)

    print("[3/4] Gerando metadados de colisão e spawns do mapa...")
    tile_size = 32
    cols = int(round(w / tile_size))
    rows = int(round(h / tile_size))

    # Caixas de colisão delineadas a partir do layout visual
    if map_id == "vila_teste_hd":
        collisions = [
            {"x": 0, "y": 0, "w": 1376, "h": 24, "type": "border_top"},
            {"x": 0, "y": 744, "w": 1376, "h": 24, "type": "border_bottom"},
            {"x": 0, "y": 0, "w": 24, "h": 768, "type": "border_left"},
            {"x": 1352, "y": 0, "w": 24, "h": 768, "type": "border_right"},
            {"x": 310, "y": 24, "w": 90, "h": 140, "type": "river_deep"},
            {"x": 24, "y": 380, "w": 60, "h": 360, "type": "river_deep"},
            {"x": 120, "y": 580, "w": 170, "h": 90, "type": "house_southwest_base"},
            {"x": 780, "y": 290, "w": 110, "h": 170, "type": "tavern_base"},
            {"x": 1050, "y": 180, "w": 100, "h": 90, "type": "house_northeast_base"},
            {"x": 1260, "y": 140, "w": 80, "h": 90, "type": "windmill_base"}
        ]
        spawns = [
            {
                "id": "spawn_gaunter",
                "npcId": "gaunter",
                "name": "Gaunter O'Dimm",
                "title": "Mestre dos Espelhos",
                "type": "npc",
                "x": 680,
                "y": 650,
                "facing": "down",
                "sprite": "gaunter",
                "scale": 0.24,
                "dialogueId": "dialogue_gaunter_default"
            },
            {
                "id": "spawn_aparicao_1",
                "monsterId": "aparicao",
                "name": "Aparição da Lavoura",
                "type": "monster",
                "x": 1050,
                "y": 550,
                "respawnSeconds": 45,
                "scale": 0.24
            },
            {
                "id": "spawn_aparicao_2",
                "monsterId": "aparicao",
                "name": "Aparição dos Campos",
                "type": "monster",
                "x": 950,
                "y": 350,
                "respawnSeconds": 45,
                "scale": 0.24
            },
            {
                "id": "spawn_damadapeste_boss",
                "monsterId": "damadapeste",
                "name": "Dama da Peste",
                "title": "Senhora da Praga",
                "type": "boss",
                "x": 1080,
                "y": 320,
                "respawnSeconds": 180,
                "scale": 0.42
            }
        ]
        default_spawn_x = 600
        default_spawn_y = 620
    else:
        # Mapa genérico recém-enviado: bordas externas sólidas e spawn central livre
        collisions = [
            {"x": 0, "y": 0, "w": w, "h": 24, "type": "border_top"},
            {"x": 0, "y": max(0, h - 24), "w": w, "h": 24, "type": "border_bottom"},
            {"x": 0, "y": 0, "w": 24, "h": h, "type": "border_left"},
            {"x": max(0, w - 24), "y": 0, "w": 24, "h": h, "type": "border_right"}
        ]
        spawns = []
        default_spawn_x = int(w / 2)
        default_spawn_y = int(h / 2)

    map_meta = {
        "id": map_id,
        "name": map_name,
        "width": cols,
        "height": rows,
        "tileSize": tile_size,
        "pixelWidth": w,
        "pixelHeight": h,
        "filter": "linear",
        "bgImage": f"/assets/maps/{map_id}.png",
        "backgroundImage": f"/assets/maps/{map_id}.png",
        "overlayImage": None,
        "playerSpawn": {"x": default_spawn_x, "y": default_spawn_y},
        "collisions": collisions,
        "spawns": spawns,
        "events": [
            {
                "id": "notice_board_vila",
                "name": "Quadro de Avisos da Vila",
                "x": int(490 / tile_size),
                "y": int(520 / tile_size),
                "trigger": "click",
                "commands": [
                    {
                        "type": "show_text",
                        "speaker": "Aviso da Aldeia",
                        "text": "ATENÇÃO VIAJANTES: Criaturas espectrais assombram o moinho e as margens do rio. Um mercador enigmático aguarda na encruzilhada."
                    }
                ]
            }
        ],
        "ambient": "temeria_forest",
        "version": 1
    }

    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(map_meta, f, indent=2, ensure_ascii=False)
    print(f"      Metadados salvos em: {out_json}")

    print("[4/4] Sincronizando com o banco de dados do jogo (database/local.db)...")
    db_path = "database/local.db"
    if os.path.exists(db_path):
        try:
            conn = sqlite3.connect(db_path)
            cur = conn.cursor()
            pub_json = json.dumps(map_meta, ensure_ascii=False)
            
            cur.execute("""
                INSERT INTO maps (id, name, width, height, spawn_x, spawn_y, ambient_theme, published_data, version, is_test_only, is_default_spawn)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 0)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    width = excluded.width,
                    height = excluded.height,
                    spawn_x = excluded.spawn_x,
                    spawn_y = excluded.spawn_y,
                    ambient_theme = excluded.ambient_theme,
                    published_data = excluded.published_data,
                    version = excluded.version
            """, (map_id, map_name, cols, rows, float(default_spawn_x), float(default_spawn_y), "temeria_forest", pub_json))
            conn.commit()
            conn.close()
            print(f"      Mapa registrado no banco SQLite ({map_id}) com sucesso!")
        except Exception as e:
            print(f"      [Aviso] Falha ao atualizar banco de dados: {e}")

    print("\nProcessamento do mapa 2D HD concluído com sucesso!")

def main():
    parser = argparse.ArgumentParser(description="Processador de Mapa 2D HD para The Witcher MMO.")
    parser.add_argument("positional_input", nargs="?", default=None, help="Caminho do arquivo de mapa.")
    parser.add_argument("--input", "-i", dest="flag_input", default=None)
    parser.add_argument("--output-dir", "-o", default="public/assets/maps")
    parser.add_argument("--map-id", default="vila_teste_hd")
    parser.add_argument("--map-name", default="Vila de Teste (HD)")
    args = parser.parse_args()

    input_file = args.positional_input or args.flag_input or "public/assets/sprites/tilesetmap.jfif"
    process_map(input_file, args.output_dir, args.map_id, args.map_name)

if __name__ == "__main__":
    main()
