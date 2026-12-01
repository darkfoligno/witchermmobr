from PIL import Image
import os
import json
import sqlite3

def process_one_map(input_path, map_id, map_name, default_spawn_x, default_spawn_y, spawns, collisions_custom=None):
    output_dir = "public/assets/maps"
    os.makedirs(output_dir, exist_ok=True)

    print(f"\n=======================================================")
    print(f"Processando mapa: {map_name} ({map_id})")
    print(f"Origem: {input_path}")
    
    img = Image.open(input_path).convert("RGB")
    w, h = img.size
    print(f"Dimensões: {w}x{h} px")

    out_png = os.path.join(output_dir, f"{map_id}.png")
    out_webp = os.path.join(output_dir, f"{map_id}.webp")
    out_json = os.path.join(output_dir, f"{map_id}.json")

    # Salva sem chroma key (100% integridade das cores originais)
    img.save(out_png, "PNG", optimize=True)
    img.save(out_webp, "WEBP", quality=95)
    print(f"Salvo PNG e WEBP em {output_dir}")

    tile_size = 32
    cols = int(round(w / tile_size))
    rows = int(round(h / tile_size))

    # Colisões leves (apenas bordas externas de 24px para manter liberdade de exploração)
    if collisions_custom:
        collisions = collisions_custom
    else:
        collisions = [
            {"x": 0, "y": 0, "w": w, "h": 24, "type": "border_top"},
            {"x": 0, "y": max(0, h - 24), "w": w, "h": 24, "type": "border_bottom"},
            {"x": 0, "y": 0, "w": 24, "h": h, "type": "border_left"},
            {"x": max(0, w - 24), "y": 0, "w": 24, "h": h, "type": "border_right"}
        ]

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
        "ambient": "temeria_forest",
        "version": 1
    }

    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(map_meta, f, indent=2, ensure_ascii=False)
    print(f"Metadados JSON salvos em: {out_json}")

    # Registra no banco SQLite local.db
    db_path = "database/local.db"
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
    print(f"Mapa registrado com sucesso na tabela maps: {map_id} ({cols}x{rows} tiles, spawn {default_spawn_x}, {default_spawn_y})")

def main():
    # 1. Encruzilhada do Pomar
    spawns_encruzilhada = [
        {"id": "sp_roche", "npcId": "vernonroche", "name": "Vernon Roche", "title": "Comandante dos Listras Azuis", "type": "npc", "x": 530, "y": 440, "facing": "down", "sprite": "vernonroche", "scale": 0.24},
        {"id": "sp_ves", "npcId": "ves", "name": "Ves", "title": "Tenente dos Listras Azuis", "type": "npc", "x": 390, "y": 460, "facing": "down", "sprite": "ves", "scale": 0.24},
        {"id": "sp_lobo_1", "monsterId": "lobo", "name": "Lobo Selvagem", "type": "monster", "x": 950, "y": 250, "respawnSeconds": 18, "scale": 0.34},
        {"id": "sp_lobo_2", "monsterId": "lobo", "name": "Lobo Selvagem", "type": "monster", "x": 1050, "y": 300, "respawnSeconds": 18, "scale": 0.34},
        {"id": "sp_afogador_1", "monsterId": "afogador", "name": "Afogador", "type": "monster", "x": 250, "y": 550, "respawnSeconds": 15, "scale": 0.34},
        {"id": "sp_afogador_2", "monsterId": "afogador", "name": "Afogador", "type": "monster", "x": 320, "y": 620, "respawnSeconds": 15, "scale": 0.34},
        {"id": "sp_bruxaquatica_1", "monsterId": "bruxaquatica", "name": "Bruxa Aquática", "type": "monster", "x": 200, "y": 300, "respawnSeconds": 25, "scale": 0.34}
    ]
    process_one_map(
        input_path="public/assets/sprites/encruzilhadadopomar.jfif",
        map_id="encruzilhadadopomar",
        map_name="Encruzilhada do Pomar",
        default_spawn_x=680,
        default_spawn_y=380,
        spawns=spawns_encruzilhada
    )

    # 2. Ilha Tarrafa
    spawns_tarrafa = [
        {"id": "sp_avalach", "npcId": "avalach", "name": "Avallac'h", "title": "Sábio Aen Elle", "type": "npc", "x": 500, "y": 320, "facing": "down", "sprite": "avalach", "scale": 0.24},
        {"id": "sp_urso_1", "monsterId": "urso", "name": "Urso Pardo Enfurecido", "type": "monster", "x": 980, "y": 480, "respawnSeconds": 35, "scale": 0.42},
        {"id": "sp_grifo_boss", "monsterId": "grifo", "name": "Grifo Real de Pomar Branco", "type": "boss", "x": 1050, "y": 260, "respawnSeconds": 60, "scale": 0.48},
        {"id": "sp_afogador_t1", "monsterId": "afogador", "name": "Afogador", "type": "monster", "x": 300, "y": 220, "respawnSeconds": 15, "scale": 0.34},
        {"id": "sp_afogador_t2", "monsterId": "afogador", "name": "Afogador", "type": "monster", "x": 350, "y": 550, "respawnSeconds": 15, "scale": 0.34}
    ]
    process_one_map(
        input_path="public/assets/ilhatarrafa.jfif",
        map_id="ilhatarrafa",
        map_name="Ilha Tarrafa",
        default_spawn_x=650,
        default_spawn_y=420,
        spawns=spawns_tarrafa
    )

    # 3. Pomar Branco
    spawns_pomar = [
        {"id": "sp_vesemir", "npcId": "vesemir", "name": "Vesemir", "title": "Mestre Bruxo", "type": "npc", "x": 560, "y": 380, "facing": "down", "sprite": "vesemir", "scale": 0.24},
        {"id": "sp_tomira", "npcId": "tomira", "name": "Tomira", "title": "Herborista", "type": "npc", "x": 320, "y": 400, "facing": "down", "sprite": "tomira", "scale": 0.24},
        {"id": "sp_hathori", "npcId": "hathori", "name": "Éibhear Hattori", "title": "Mestre Armeiro", "type": "npc", "x": 520, "y": 450, "facing": "down", "sprite": "hathori", "scale": 0.24},
        {"id": "sp_vivaldi", "npcId": "vivaldi", "name": "Vimme Vivaldi", "title": "Banqueiro Anão", "type": "npc", "x": 420, "y": 370, "facing": "down", "sprite": "vivaldi", "scale": 0.20},
        {"id": "sp_gato", "npcId": "gato_tomira", "name": "Gato de Tomira", "type": "npc", "x": 260, "y": 440, "facing": "down", "sprite": "gato", "scale": 0.85},
        {"id": "sp_galinha", "npcId": "galinha_pomar", "name": "Galinha", "type": "npc", "x": 350, "y": 430, "facing": "down", "sprite": "galinha", "scale": 0.85},
        {"id": "sp_vaca", "npcId": "vaca_pomar", "name": "Vaca Malhada", "type": "npc", "x": 780, "y": 480, "facing": "down", "sprite": "vaca", "scale": 1.25},
        {"id": "sp_porco", "npcId": "porco_pomar", "name": "Porco", "type": "npc", "x": 820, "y": 510, "facing": "down", "sprite": "porco", "scale": 1.0},
        {"id": "sp_aparicao_pomar", "monsterId": "aparicao", "name": "Aparição do Meio-Dia", "type": "monster", "x": 1080, "y": 350, "respawnSeconds": 45, "scale": 0.34},
        {"id": "sp_lobo_pomar", "monsterId": "lobo", "name": "Lobo Selvagem", "type": "monster", "x": 1120, "y": 520, "respawnSeconds": 18, "scale": 0.34}
    ]
    process_one_map(
        input_path="public/assets/pomarbranco.jfif",
        map_id="pomarbranco",
        map_name="Pomar Branco",
        default_spawn_x=680,
        default_spawn_y=400,
        spawns=spawns_pomar
    )

if __name__ == "__main__":
    main()
