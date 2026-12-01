import os
import glob
import json
import math
from PIL import Image, ImageDraw

ARTIFACT_DIR = r"C:\Users\Guilherme\.gemini\antigravity\brain\dd22a0a4-02c6-4e41-9237-da85cdbaf861"
PUBLIC_DIR = r"D:\witchermmo\public"
ASSETS_DIR = os.path.join(PUBLIC_DIR, "assets")
ICONS_DIR = os.path.join(ASSETS_DIR, "icons")
ANIMS_DIR = os.path.join(ASSETS_DIR, "animations")
TILESETS_DIR = os.path.join(ASSETS_DIR, "tilesets")

for d in [ASSETS_DIR, ICONS_DIR, ANIMS_DIR, TILESETS_DIR]:
    os.makedirs(d, exist_ok=True)

# 1. Processar Backdrops (bg_loading e bg_login)
def process_backgrounds():
    loading_files = glob.glob(os.path.join(ARTIFACT_DIR, "bg_loading_*.jpg"))
    login_files = glob.glob(os.path.join(ARTIFACT_DIR, "bg_login_*.jpg"))

    if loading_files:
        latest_loading = max(loading_files, key=os.path.getctime)
        img = Image.open(latest_loading).convert("RGB")
        img.save(os.path.join(ASSETS_DIR, "bg_loading.jpg"), quality=92)
        img.save(os.path.join(ASSETS_DIR, "bg_loading.png"))
        print("[Assets] bg_loading salvo com sucesso.")

    if login_files:
        latest_login = max(login_files, key=os.path.getctime)
        img = Image.open(latest_login).convert("RGB")
        img.save(os.path.join(ASSETS_DIR, "bg_login.jpg"), quality=92)
        img.save(os.path.join(ASSETS_DIR, "bg_login.png"))
        print("[Assets] bg_login salvo com sucesso.")

# 2. Cortar grids de ícones
def slice_grid(image_path, names, cols, rows, target_size=(64, 64)):
    img = Image.open(image_path).convert("RGBA")
    w, h = img.size
    cell_w = w / cols
    cell_h = h / rows

    for idx, name in enumerate(names):
        if not name:
            continue
        c = idx % cols
        r = idx // cols
        if r >= rows:
            break

        left = int(c * cell_w)
        top = int(r * cell_h)
        right = int((c + 1) * cell_w)
        bottom = int((r + 1) * cell_h)

        crop = img.crop((left, top, right, bottom))
        # Remove fundo preto puro se presente
        datas = crop.getdata()
        new_data = []
        for item in datas:
            # Se for bem escuro (fundo preto da imagem gerada), torna transparente
            if item[0] < 18 and item[1] < 18 and item[2] < 18:
                new_data.append((0, 0, 0, 0))
            else:
                new_data.append(item)
        crop.putdata(new_data)
        resized = crop.resize(target_size, Image.Resampling.NEAREST)
        resized.save(os.path.join(ICONS_DIR, f"{name}.png"))

def process_icons():
    # Icons A: 4x4
    icons_a_names = [
        "menu_character", "menu_inventory", "menu_skills", "menu_quests",
        "menu_map", "menu_friends", "menu_party", "menu_mail",
        "menu_market", "menu_settings", "menu_guild", "menu_achievements",
        "sk_sword", "sk_heavy_slash", "sk_aard", "sk_igni"
    ]
    a_files = glob.glob(os.path.join(ARTIFACT_DIR, "icons_a_*.jpg"))
    if a_files:
        slice_grid(max(a_files, key=os.path.getctime), icons_a_names, 4, 4)
        print("[Assets] icons_a fatiados com sucesso.")

    # Icons B: 4x4
    icons_b_names = [
        "sk_quen", "sk_yrden", "sk_axii", "sk_meditate",
        "sk_fireball", "sk_meteor", "sk_heal", "sk_lightning",
        "sk_ravens", "sk_portal", "sk_arcane", "sk_vines",
        "sk_illusion", "sk_lute", "sk_satire", "sk_crossbow"
    ]
    b_files = glob.glob(os.path.join(ARTIFACT_DIR, "icons_b_*.jpg"))
    if b_files:
        slice_grid(max(b_files, key=os.path.getctime), icons_b_names, 4, 4)
        print("[Assets] icons_b fatiados com sucesso.")

    # Icons C: 4x4
    icons_c_names = [
        "sk_bolt_rain", "sk_ice_bomb", "sk_potion", "sk_taunt",
        "sk_axe", "sk_war_cry", "sk_luck", "sk_whirl",
        "sk_blink", "sk_time", "sk_dimension", "sk_dagger",
        "it_gold", "it_potion_red", "it_potion_blue", "it_oil"
    ]
    c_files = glob.glob(os.path.join(ARTIFACT_DIR, "icons_c_*.jpg"))
    if c_files:
        slice_grid(max(c_files, key=os.path.getctime), icons_c_names, 4, 4)
        print("[Assets] icons_c fatiados com sucesso.")

    # Icons D: 4x2
    icons_d_names = [
        "it_brain", "it_blood", "it_pelt", "it_silver_sword",
        "it_steel_sword", "it_armor", "it_amulet", "it_ring"
    ]
    d_files = glob.glob(os.path.join(ARTIFACT_DIR, "icons_d_*.jpg"))
    if d_files:
        slice_grid(max(d_files, key=os.path.getctime), icons_d_names, 4, 2)
        print("[Assets] icons_d fatiados com sucesso.")

# 3. Gerar Folhas de Animações RPG Maker (96x96, 5 colunas, transparentes)
def generate_animations():
    anim_configs = {
        "slash": {"color": (255, 255, 255), "type": "arc", "frames": 10},
        "heavy_slash": {"color": (255, 215, 0), "type": "slam", "frames": 10},
        "hit": {"color": (255, 50, 50), "type": "burst", "frames": 8},
        "fire": {"color": (255, 100, 20), "type": "flame", "frames": 10},
        "lightning": {"color": (100, 200, 255), "type": "bolt", "frames": 10},
        "heal": {"color": (50, 255, 120), "type": "sparkle", "frames": 10},
        "aard": {"color": (80, 180, 255), "type": "wave", "frames": 10},
        "quen": {"color": (255, 215, 50), "type": "shield", "frames": 10},
        "yrden": {"color": (180, 70, 255), "type": "rune_circle", "frames": 10},
        "axii": {"color": (100, 255, 150), "type": "spiral", "frames": 10},
        "arrow": {"color": (220, 220, 200), "type": "projectile", "frames": 8},
        "blink": {"color": (140, 255, 220), "type": "flash", "frames": 10},
        "whirl": {"color": (200, 180, 140), "type": "spin", "frames": 10},
        "vines": {"color": (60, 160, 50), "type": "root", "frames": 10},
        "song": {"color": (255, 230, 100), "type": "notes", "frames": 10},
        "ice": {"color": (180, 230, 255), "type": "frost", "frames": 10},
        "meditate": {"color": (220, 190, 100), "type": "aura", "frames": 10},
        "arcane": {"color": (210, 80, 255), "type": "orb", "frames": 10}
    }

    manifest = {}

    for name, cfg in anim_configs.items():
        cell_size = 96
        cols = 5
        total_frames = cfg["frames"]
        rows = math.ceil(total_frames / cols)

        sheet = Image.new("RGBA", (cols * cell_size, rows * cell_size), (0, 0, 0, 0))
        draw = ImageDraw.Draw(sheet)
        col = cfg["color"]

        for f in range(total_frames):
            fx = (f % cols) * cell_size
            fy = (f // cols) * cell_size
            cx = fx + cell_size // 2
            cy = fy + cell_size // 2
            prog = f / max(1, total_frames - 1)

            if cfg["type"] == "arc":
                # Arco de espada
                r = int(15 + prog * 28)
                angle = int(prog * 160 - 80)
                draw.arc([cx - r, cy - r, cx + r, cy + r], start=angle-30, end=angle+30, fill=col + (int(255 * (1 - prog * 0.4)),), width=4)
                draw.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=(255, 255, 255, int(200 * (1 - prog))))

            elif cfg["type"] == "slam":
                # Golpe pesado vertical
                h_line = int(prog * 40)
                draw.line([cx, cy - 25, cx, cy - 25 + h_line], fill=col + (255,), width=6)
                if prog > 0.4:
                    impact_r = int((prog - 0.4) * 35)
                    draw.ellipse([cx - impact_r, cy + 15 - impact_r // 2, cx + impact_r, cy + 15 + impact_r // 2], outline=(255, 255, 255, 200), width=3)

            elif cfg["type"] == "burst":
                # Estilhaços
                for i in range(8):
                    ang = i * (math.pi / 4)
                    dist = int(prog * 36)
                    px = int(cx + math.cos(ang) * dist)
                    py = int(cy + math.sin(ang) * dist)
                    draw.rectangle([px - 2, py - 2, px + 2, py + 2], fill=col + (int(255 * (1 - prog)),))

            elif cfg["type"] == "flame":
                # Expansão de fogo
                r = int(10 + prog * 30)
                alpha = int(255 * (1 - prog * 0.7))
                draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col + (alpha // 2,), outline=(255, 200, 50, alpha), width=3)
                draw.ellipse([cx - r // 2, cy - r // 2, cx + r // 2, cy + r // 2], fill=(255, 255, 100, alpha))

            elif cfg["type"] == "bolt":
                # Raio zig-zag
                points = [(cx, cy - 35)]
                for step in range(1, 5):
                    jitter = (step % 2 * 2 - 1) * 12 * (1 - prog * 0.5)
                    points.append((cx + jitter, cy - 35 + step * 16))
                draw.line(points, fill=col + (int(255 * (1 - prog * 0.3)),), width=4)
                draw.line(points, fill=(255, 255, 255, 255), width=2)

            elif cfg["type"] == "shield":
                # Bolha mágica de Quen
                r = int(26 + math.sin(prog * math.pi) * 6)
                draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=col + (int(255 * (1 - prog * 0.3)),), width=4)
                draw.ellipse([cx - r + 3, cy - r + 3, cx + r - 3, cy + r - 3], fill=col + (int(70 * (1 - prog)),))

            elif cfg["type"] == "wave":
                # Onda Aard
                r = int(12 + prog * 34)
                draw.arc([cx - r, cy - r, cx + r, cy + r], start=120, end=240, fill=col + (int(255 * (1 - prog)),), width=5)
                draw.arc([cx - r + 6, cy - r + 6, cx + r - 6, cy + r - 6], start=130, end=230, fill=(255, 255, 255, int(200 * (1 - prog))), width=2)

            else:
                # Efeito genérico esférico / rúnico pulsante
                r = int(8 + prog * 28)
                alpha = int(255 * (1 - prog * 0.5))
                draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=col + (alpha,), width=3)
                draw.ellipse([cx - r // 3, cy - r // 3, cx + r // 3, cy + r // 3], fill=col + (alpha // 2,))

        sheet_path = os.path.join(ANIMS_DIR, f"{name}.png")
        sheet.save(sheet_path)
        manifest[name] = {
            "file": f"/assets/animations/{name}.png",
            "cell_w": 96,
            "cell_h": 96,
            "columns": 5,
            "frame_count": total_frames,
            "fps": 18
        }

    with open(os.path.join(ANIMS_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    print(f"[Assets] {len(anim_configs)} animações geradas com sucesso.")

# 4. Gerar Tileset Base (256x512, 8 colunas de 32x32, 16 linhas = 128 tiles)
def generate_tileset():
    tile_size = 32
    cols = 8
    rows = 16
    img = Image.new("RGBA", (cols * tile_size, rows * tile_size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Cores temáticas The Witcher
    colors = {
        "grass": (42, 58, 34),
        "grass_dark": (32, 44, 26),
        "grass_light": (52, 72, 42),
        "dirt": (82, 64, 46),
        "dirt_light": (102, 80, 58),
        "stone": (68, 68, 72),
        "stone_dark": (50, 50, 54),
        "water": (24, 52, 78),
        "water_light": (36, 76, 112),
        "wood": (90, 60, 36),
        "roof": (130, 42, 34),
        "thatch": (140, 115, 60),
        "wall": (95, 90, 82),
        "snow": (210, 220, 230)
    }

    names = {}
    passability = [0] * 128
    overhead = []

    def draw_tile(idx, bg_color, detail_func=None):
        c = idx % cols
        r = idx // cols
        tx = c * tile_size
        ty = r * tile_size
        draw.rectangle([tx, ty, tx + tile_size - 1, ty + tile_size - 1], fill=bg_color)
        if detail_func:
            detail_func(tx, ty)

    # Linha 0: 0..7
    names["0"] = "Grama Normal"
    draw_tile(0, colors["grass"], lambda x, y: [
        draw.point((x + 6, y + 10), fill=colors["grass_light"]),
        draw.point((x + 20, y + 18), fill=colors["grass_light"]),
        draw.point((x + 14, y + 26), fill=colors["grass_dark"])
    ])

    names["1"] = "Grama Clara"
    draw_tile(1, colors["grass_light"])

    names["2"] = "Grama com Flores"
    draw_tile(2, colors["grass"], lambda x, y: [
        draw.ellipse([x + 10, y + 10, x + 13, y + 13], fill=(220, 50, 50)),
        draw.ellipse([x + 22, y + 18, x + 25, y + 21], fill=(230, 210, 40))
    ])

    names["3"] = "Grama Alta"
    draw_tile(3, colors["grass"], lambda x, y: [
        draw.line([x + 8, y + 24, x + 10, y + 8], fill=colors["grass_light"], width=2),
        draw.line([x + 18, y + 28, x + 20, y + 12], fill=colors["grass_light"], width=2)
    ])

    names["4"] = "Estrada de Terra"
    draw_tile(4, colors["dirt"], lambda x, y: [
        draw.point((x + 8, y + 12), fill=colors["dirt_light"]),
        draw.point((x + 22, y + 24), fill=colors["dirt_light"])
    ])

    names["5"] = "Terra Seca"
    draw_tile(5, colors["dirt_light"])

    names["6"] = "Estrada de Pedra"
    draw_tile(6, colors["stone"], lambda x, y: [
        draw.rectangle([x + 2, y + 2, x + 14, y + 14], outline=colors["stone_dark"]),
        draw.rectangle([x + 16, y + 2, x + 29, y + 14], outline=colors["stone_dark"]),
        draw.rectangle([x + 8, y + 16, x + 24, y + 29], outline=colors["stone_dark"])
    ])

    names["7"] = "Estrada de Pedra Clara"
    draw_tile(7, (85, 85, 90))

    # Linha 1: 8..15
    names["8"] = "Água Profunda"
    draw_tile(8, colors["water"], lambda x, y: [
        draw.line([x + 4, y + 12, x + 26, y + 12], fill=colors["water_light"], width=1),
        draw.line([x + 8, y + 22, x + 22, y + 22], fill=colors["water_light"], width=1)
    ])
    passability[8] = 1 # Bloqueado

    names["9"] = "Água Rasa"
    draw_tile(9, (35, 70, 95))

    names["10"] = "Areia"
    draw_tile(10, (145, 128, 85))

    names["11"] = "Lama"
    draw_tile(11, (55, 42, 30))

    names["12"] = "Piso de Madeira"
    draw_tile(12, colors["wood"], lambda x, y: [
        draw.line([x, y + 10, x + 31, y + 10], fill=(60, 40, 25)),
        draw.line([x, y + 21, x + 31, y + 21], fill=(60, 40, 25))
    ])

    names["13"] = "Piso de Pedra Lapidada"
    draw_tile(13, (60, 60, 65))

    names["14"] = "Paralelepípedo"
    draw_tile(14, (75, 70, 68))

    names["15"] = "Neve"
    draw_tile(15, colors["snow"])

    # Linha 2: 16..23 (Arbusto, Rocha, Cerca, Flores...)
    names["16"] = "Arbusto Selvagem"
    draw_tile(16, colors["grass"], lambda x, y: [
        draw.ellipse([x + 4, y + 4, x + 27, y + 27], fill=(25, 45, 20), outline=(15, 30, 10))
    ])
    passability[16] = 1

    names["17"] = "Rocha de Granito"
    draw_tile(17, colors["grass"], lambda x, y: [
        draw.polygon([(x + 6, y + 24), (x + 12, y + 8), (x + 24, y + 10), (x + 26, y + 26)], fill=colors["stone"], outline=colors["stone_dark"])
    ])
    passability[17] = 1

    names["18"] = "Toco de Árvore"
    draw_tile(18, colors["grass"], lambda x, y: [
        draw.ellipse([x + 8, y + 8, x + 24, y + 24], fill=(70, 45, 25), outline=(50, 30, 15))
    ])
    passability[18] = 1

    names["19"] = "Cerca Horizontal"
    draw_tile(19, colors["grass"], lambda x, y: [
        draw.rectangle([x, y + 12, x + 31, y + 18], fill=colors["wood"])
    ])
    passability[19] = 1

    names["20"] = "Cerca Vertical"
    draw_tile(20, colors["grass"], lambda x, y: [
        draw.rectangle([x + 12, y, x + 18, y + 31], fill=colors["wood"])
    ])
    passability[20] = 1

    names["21"] = "Flores Vermelhas"
    draw_tile(21, colors["grass"], lambda x, y: [
        draw.ellipse([x + 12, y + 12, x + 18, y + 18], fill=(200, 40, 40))
    ])

    names["22"] = "Flores Amarelas"
    draw_tile(22, colors["grass"], lambda x, y: [
        draw.ellipse([x + 12, y + 12, x + 18, y + 18], fill=(230, 200, 30))
    ])

    names["23"] = "Cogumelos Alquímicos"
    draw_tile(23, colors["grass"], lambda x, y: [
        draw.ellipse([x + 10, y + 12, x + 20, y + 20], fill=(160, 50, 180))
    ])

    # Linha 3: 24..31 (Copas de árvores e muros/telhados)
    names["24"] = "Copa Árvore Sup-Esq"
    draw_tile(24, (0, 0, 0, 0), lambda x, y: draw.ellipse([x + 4, y + 4, x + 31, y + 31], fill=(25, 55, 25)))
    overhead.append(24)

    names["25"] = "Copa Árvore Sup-Dir"
    draw_tile(25, (0, 0, 0, 0), lambda x, y: draw.ellipse([x, y + 4, x + 27, y + 31], fill=(25, 55, 25)))
    overhead.append(25)

    names["26"] = "Pinheiro Sup-Esq"
    draw_tile(26, (0, 0, 0, 0), lambda x, y: draw.polygon([(x + 31, y + 4), (x + 8, y + 31), (x + 31, y + 31)], fill=(20, 45, 30)))
    overhead.append(26)

    names["27"] = "Pinheiro Sup-Dir"
    draw_tile(27, (0, 0, 0, 0), lambda x, y: draw.polygon([(x, y + 4), (x, y + 31), (x + 23, y + 31)], fill=(20, 45, 30)))
    overhead.append(27)

    names["28"] = "Muro de Pedra da Vila"
    draw_tile(28, colors["wall"], lambda x, y: [
        draw.line([x, y + 16, x + 31, y + 16], fill=(50, 50, 50)),
        draw.line([x + 16, y, x + 16, y + 16], fill=(50, 50, 50)),
        draw.line([x + 8, y + 16, x + 8, y + 31], fill=(50, 50, 50))
    ])
    passability[28] = 1

    names["29"] = "Parede de Madeira"
    draw_tile(29, colors["wood"])
    passability[29] = 1

    names["30"] = "Telhado Telhas Vermelhas"
    draw_tile(30, colors["roof"])
    passability[30] = 1

    names["31"] = "Telhado de Palha"
    draw_tile(31, colors["thatch"])
    passability[31] = 1

    # Linha 4: 32..39 (Troncos, portas, poço, barril)
    names["32"] = "Tronco Árvore Inf-Esq"
    draw_tile(32, colors["grass"], lambda x, y: draw.rectangle([x + 18, y, x + 31, y + 26], fill=(65, 42, 22)))
    passability[32] = 1

    names["33"] = "Tronco Árvore Inf-Dir"
    draw_tile(33, colors["grass"], lambda x, y: draw.rectangle([x, y, x + 13, y + 26], fill=(65, 42, 22)))
    passability[33] = 1

    names["34"] = "Pinheiro Tronco Inf-Esq"
    draw_tile(34, colors["grass"], lambda x, y: draw.rectangle([x + 20, y, x + 31, y + 26], fill=(55, 35, 20)))
    passability[34] = 1

    names["35"] = "Pinheiro Tronco Inf-Dir"
    draw_tile(35, colors["grass"], lambda x, y: draw.rectangle([x, y, x + 11, y + 26], fill=(55, 35, 20)))
    passability[35] = 1

    names["36"] = "Porta de Madeira"
    draw_tile(36, colors["wall"], lambda x, y: draw.rectangle([x + 6, y + 4, x + 25, y + 31], fill=(45, 28, 15)))

    names["37"] = "Parede com Janela"
    draw_tile(37, colors["wall"], lambda x, y: draw.rectangle([x + 8, y + 8, x + 23, y + 22], fill=(130, 180, 210), outline=(40, 25, 15)))
    passability[37] = 1

    names["38"] = "Poço de Água"
    draw_tile(38, colors["dirt"], lambda x, y: draw.ellipse([x + 4, y + 4, x + 27, y + 27], fill=colors["stone"], outline=(30, 30, 30)))
    passability[38] = 1

    names["39"] = "Barril de Cerveja"
    draw_tile(39, colors["dirt"], lambda x, y: draw.ellipse([x + 6, y + 4, x + 25, y + 27], fill=colors["wood"], outline=(30, 20, 10)))
    passability[39] = 1

    # Linha 5: 40..47 (Caixote, fogueira, placa, ponte...)
    names["40"] = "Caixote de Suprimentos"
    draw_tile(40, colors["dirt"], lambda x, y: draw.rectangle([x + 4, y + 4, x + 27, y + 27], fill=colors["wood"], outline=(50, 30, 15)))
    passability[40] = 1

    names["41"] = "Carroça Destruída"
    draw_tile(41, colors["dirt"], lambda x, y: draw.rectangle([x + 2, y + 8, x + 29, y + 24], fill=(75, 48, 25)))
    passability[41] = 1

    names["42"] = "Fogueira Acesa"
    draw_tile(42, colors["dirt"], lambda x, y: [
        draw.ellipse([x + 6, y + 18, x + 25, y + 27], fill=(40, 30, 25)),
        draw.polygon([(x + 16, y + 4), (x + 8, y + 20), (x + 24, y + 20)], fill=(240, 100, 20))
    ])
    passability[42] = 1

    names["43"] = "Placa de Sinalização"
    draw_tile(43, colors["grass"], lambda x, y: [
        draw.rectangle([x + 14, y + 10, x + 17, y + 31], fill=colors["wood"]),
        draw.rectangle([x + 4, y + 6, x + 27, y + 16], fill=(120, 80, 50))
    ])
    passability[43] = 1

    names["44"] = "Túmulo / Lápide"
    draw_tile(44, colors["grass"], lambda x, y: draw.rectangle([x + 8, y + 6, x + 23, y + 28], fill=colors["stone"]))
    passability[44] = 1

    names["45"] = "Pilar em Ruínas"
    draw_tile(45, colors["grass"], lambda x, y: draw.rectangle([x + 8, y + 2, x + 23, y + 29], fill=colors["stone"]))
    passability[45] = 1

    names["46"] = "Ponte de Madeira Horizontal"
    draw_tile(46, colors["wood"], lambda x, y: draw.line([x, y + 16, x + 31, y + 16], fill=(50, 35, 20)))

    names["47"] = "Ponte de Madeira Vertical"
    draw_tile(47, colors["wood"], lambda x, y: draw.line([x + 16, y, x + 16, y + 31], fill=(50, 35, 20)))

    # Linha 6: 48..55 (Eventos interativos: Balcão de Leilão, Caixa de Correio, Quadro de Avisos...)
    names["48"] = "Balcão do Leiloeiro"
    draw_tile(48, colors["wood"], lambda x, y: [
        draw.rectangle([x + 2, y + 6, x + 29, y + 25], fill=(120, 75, 45), outline=(60, 35, 20)),
        draw.rectangle([x + 10, y + 10, x + 21, y + 18], fill=(210, 175, 60))
    ])
    passability[48] = 1

    names["49"] = "Caixa de Correio Imperial"
    draw_tile(49, colors["grass"], lambda x, y: [
        draw.rectangle([x + 13, y + 14, x + 18, y + 31], fill=(50, 30, 20)),
        draw.rectangle([x + 6, y + 4, x + 25, y + 18], fill=(150, 40, 40), outline=(220, 180, 50))
    ])
    passability[49] = 1

    names["50"] = "Quadro de Avisos da Aldeia"
    draw_tile(50, colors["dirt"], lambda x, y: [
        draw.rectangle([x + 4, y + 4, x + 27, y + 24], fill=(110, 75, 45), outline=(50, 30, 15)),
        draw.rectangle([x + 8, y + 8, x + 14, y + 14], fill=(230, 220, 190)),
        draw.rectangle([x + 17, y + 10, x + 23, y + 16], fill=(230, 220, 190))
    ])
    passability[50] = 1

    names["51"] = "Tenda de Campanha"
    draw_tile(51, colors["dirt"], lambda x, y: draw.polygon([(x + 16, y + 4), (x + 2, y + 28), (x + 29, y + 28)], fill=(150, 135, 110)))
    passability[51] = 1

    names["52"] = "Lanterna de Ferro"
    draw_tile(52, colors["stone"], lambda x, y: [
        draw.rectangle([x + 14, y + 12, x + 17, y + 31], fill=(40, 40, 40)),
        draw.rectangle([x + 10, y + 4, x + 21, y + 14], fill=(255, 220, 100), outline=(30, 30, 30))
    ])
    passability[52] = 1

    names["53"] = "Fardo de Feno"
    draw_tile(53, colors["dirt"], lambda x, y: draw.rectangle([x + 4, y + 6, x + 27, y + 26], fill=(170, 150, 60)))
    passability[53] = 1

    names["54"] = "Bigorna de Ferreiro"
    draw_tile(54, colors["stone"], lambda x, y: draw.rectangle([x + 6, y + 8, x + 25, y + 24], fill=(50, 50, 55)))
    passability[54] = 1

    names["55"] = "Baú de Tesouro Trancado"
    draw_tile(55, colors["stone"], lambda x, y: [
        draw.rectangle([x + 4, y + 8, x + 27, y + 25], fill=(100, 65, 35), outline=(190, 155, 60))
    ])
    passability[55] = 1

    # Linhas 7 a 15: Variações adicionais (56..127)
    for i in range(56, 128):
        names[str(i)] = f"Terreno Variante {i}"
        draw_tile(i, colors["grass"], lambda x, y, idx=i: draw.point((x + (idx * 7) % 30, y + (idx * 13) % 30), fill=colors["grass_light"]))

    tileset_png_path = os.path.join(TILESETS_DIR, "witcher_base.png")
    img.save(tileset_png_path)

    tileset_json_path = os.path.join(TILESETS_DIR, "witcher_base.json")
    tileset_meta = {
        "id": "witcher_base",
        "name": "Terras Selvagens de Temeria",
        "image": "/assets/tilesets/witcher_base.png",
        "tileSize": 32,
        "columns": cols,
        "count": 128,
        "names": names,
        "passability": passability,
        "overhead": overhead
    }
    with open(tileset_json_path, "w", encoding="utf-8") as f:
        json.dump(tileset_meta, f, indent=2, ensure_ascii=False)

    print("[Assets] Tileset witcher_base gerado com sucesso (256x512, 128 tiles).")

if __name__ == "__main__":
    print("Iniciando processamento de assets The Witcher MMO...")
    process_backgrounds()
    process_icons()
    generate_animations()
    generate_tileset()
    print("Todos os assets foram gerados com sucesso!")
