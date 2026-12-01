import os
import json
from PIL import Image

def generate_walk_frames(src_img, direction):
    """
    Gera uma animação procedural de caminhada em pixel art (4 frames por direção):
    [Frame 0: parado, Frame 1: passo esquerdo, Frame 2: parado, Frame 3: passo direito]

    Preserva 100% da transparência com manipulação exata de pixels inteiros (sem blur).
    """
    w, h = src_img.size  # 48, 48
    frames = []

    # Frame 0: Original (parado)
    frames.append(src_img.copy())

    def make_frame(body_dy, left_dx, left_dy, right_dx, right_dy):
        out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        # Corpo / Tronco / Cabeça: Y de 0 a 35 (últimos 12px são botas/pernas em Y >= 36)
        body = src_img.crop((0, 0, w, 36))
        # Metade inferior esquerda: X in [0, 24), Y in [36, 48)
        left_foot = src_img.crop((0, 36, 24, h))
        # Metade inferior direita: X in [24, 48), Y in [36, 48)
        right_foot = src_img.crop((24, 36, w, h))

        # Colagem com máscara de transparência exata
        out.paste(body, (0, body_dy), body)
        out.paste(left_foot, (left_dx, 36 + left_dy), left_foot)
        out.paste(right_foot, (24 + right_dx, 36 + right_dy), right_foot)
        return out

    if direction in ["south", "north"]:
        # Frame 1: Passo esquerdo
        # - Metade inferior esquerda (perna/bota esquerda) 2px para cima (dy = -2)
        # - Tronco/cabeça 1px para baixo (dy = 1) para sensação de peso/passada
        # - Perna direita apoia no chão acompanhando o peso do corpo (dy = 1)
        f1 = make_frame(body_dy=1, left_dx=0, left_dy=-2, right_dx=0, right_dy=1)
        frames.append(f1)

        # Frame 2: Original (parado / transição neutra)
        frames.append(src_img.copy())

        # Frame 3: Passo direito
        # - Metade inferior direita (perna/bota direita) 2px para cima (dy = -2)
        # - Tronco/cabeça 1px para baixo (dy = 1)
        # - Perna esquerda apoia no chão acompanhando o corpo (dy = 1)
        f3 = make_frame(body_dy=1, left_dx=0, left_dy=1, right_dx=0, right_dy=-2)
        frames.append(f3)

    elif direction == "west":
        # West: virado para a esquerda.
        # X < 24 é o pé dianteiro (frente), X >= 24 é o pé traseiro (trás).
        # Frame 1: Pé dianteiro avança 2px para esquerda (-2) e 1px para cima (-1), pé traseiro recua (+1) e apoia (+1), corpo +1px Y
        f1 = make_frame(body_dy=1, left_dx=-2, left_dy=-1, right_dx=1, right_dy=1)
        frames.append(f1)

        # Frame 2: Original (parado)
        frames.append(src_img.copy())

        # Frame 3: Pé traseiro avança (-2) e 1px para cima (-1), pé dianteiro recua (+1) e apoia (+1), corpo +1px Y
        f3 = make_frame(body_dy=1, left_dx=1, left_dy=1, right_dx=-2, right_dy=-1)
        frames.append(f3)

    elif direction == "east":
        # East: virado para a direita.
        # X >= 24 é o pé dianteiro (frente), X < 24 é o pé traseiro (trás).
        # Frame 1: Pé dianteiro avança 2px para direita (+2) e 1px para cima (-1), pé traseiro recua (-1) e apoia (+1), corpo +1px Y
        f1 = make_frame(body_dy=1, left_dx=-1, left_dy=1, right_dx=2, right_dy=-1)
        frames.append(f1)

        # Frame 2: Original (parado)
        frames.append(src_img.copy())

        # Frame 3: Pé traseiro avança (+2) e 1px para cima (-1), pé dianteiro recua (-1) e apoia (+1), corpo +1px Y
        f3 = make_frame(body_dy=1, left_dx=2, left_dy=-1, right_dx=-1, right_dy=1)
        frames.append(f3)

    return frames


def build_hero_spritesheets():
    base_dir = r"d:\witchermmo"
    sprites_src_dir = os.path.join(base_dir, "public", "assets", "sprites")
    padronizados_dir = os.path.join(base_dir, "public", "sprites_padronizados")
    assets_sprites_dir = os.path.join(base_dir, "public", "assets", "sprites")
    manifest_path = os.path.join(padronizados_dir, "sprites_manifest.json")

    os.makedirs(padronizados_dir, exist_ok=True)
    os.makedirs(assets_sprites_dir, exist_ok=True)

    mapping = {
        "geralt": "Geralt_of_Rivia_from_The",
        "ciri": "Ciri_from_The_Witcher_3-Idle",
        "yennefer": "Yennefer_of_Vengerberg_from_The",
        "triss": "Triss_Merigold_from_The_Witcher",
        "keira": "Keira_Metz_from_The_Witcher",
        "lambert": "Lambert_from_The_Witcher_3",
        "eskel": "Eskel_from_The_Witcher_3",
        "zoltan": "Zoltan_Chivay_from_The_Witcher",
        "dandelion": "Dandelion_from_The_Witcher_3"
    }

    # Carrega manifest existente se houver
    manifest = {}
    if os.path.exists(manifest_path):
        try:
            with open(manifest_path, "r", encoding="utf-8") as f:
                manifest = json.load(f)
        except Exception as e:
            print(f"[Aviso] Erro ao carregar manifest: {e}")
            manifest = {}

    summary = []

    for hero_key, folder_name in mapping.items():
        folder_path = os.path.join(sprites_src_dir, folder_name)
        rotations_dir = None
        for cand in [os.path.join(folder_path, "Idle", "rotations"), os.path.join(folder_path, "rotations")]:
            if os.path.exists(cand):
                rotations_dir = cand
                break

        if not rotations_dir:
            print(f"[ERRO] Pasta de rotacoes nao encontrada para {hero_key} em {folder_path}")
            continue

        # Direções e linhas esperadas na grade 4x4 do Phaser:
        # Linha 0: south (Baixo)
        # Linha 1: west (Esquerda)
        # Linha 2: east (Direita)
        # Linha 3: north (Cima)
        dir_rows = [
            ("south", 0),
            ("west", 1),
            ("east", 2),
            ("north", 3)
        ]

        frame_w = 48
        frame_h = 48
        cols = 4
        rows = 4
        sheet_w = cols * frame_w  # 192
        sheet_h = rows * frame_h  # 192

        sheet = Image.new("RGBA", (sheet_w, sheet_h), (0, 0, 0, 0))

        for dir_name, row_idx in dir_rows:
            file_name = f"{dir_name}.png"
            file_path = os.path.join(rotations_dir, file_name)
            if not os.path.exists(file_path):
                print(f"[ERRO] Arquivo {file_name} nao encontrado em {rotations_dir}")
                continue

            src_img = Image.open(file_path).convert("RGBA")
            if src_img.size != (frame_w, frame_h):
                src_img = src_img.resize((frame_w, frame_h), Image.NEAREST)

            # Gera os 4 frames da animação procedural: [parado, passo 1, parado, passo 2]
            walk_frames = generate_walk_frames(src_img, dir_name)

            for col_idx, frame_img in enumerate(walk_frames):
                pos_x = col_idx * frame_w
                pos_y = row_idx * frame_h
                sheet.paste(frame_img, (pos_x, pos_y), frame_img)

        # Destinos para salvar
        targets = [
            os.path.join(padronizados_dir, f"{hero_key}.png"),
            os.path.join(padronizados_dir, f"hero_{hero_key}.png"),
            os.path.join(assets_sprites_dir, f"{hero_key}.png"),
            os.path.join(assets_sprites_dir, f"hero_{hero_key}.png")
        ]

        for t in targets:
            sheet.save(t, "PNG")

        # Atualiza o manifesto de sprites com metadados 48x48
        manifest[hero_key] = {
            "key": hero_key,
            "url": f"/sprites_padronizados/{hero_key}.png",
            "cols": cols,
            "rows": rows,
            "frameWidth": frame_w,
            "frameHeight": frame_h,
            "pattern": "4x4",
            "scale": 1,
            "category": "hero"
        }
        manifest[f"hero_{hero_key}"] = {
            "key": f"hero_{hero_key}",
            "url": f"/sprites_padronizados/hero_{hero_key}.png",
            "cols": cols,
            "rows": rows,
            "frameWidth": frame_w,
            "frameHeight": frame_h,
            "pattern": "4x4",
            "scale": 1,
            "category": "hero"
        }

        summary.append({
            "hero": hero_key,
            "size": (sheet_w, sheet_h),
            "frame": (frame_w, frame_h),
            "rotations_dir": rotations_dir
        })
        print(f"[OK] {hero_key.upper()}: spritesheet 4x4 gerada com animacao de passos ({sheet_w}x{sheet_h} px).")

    # Salva manifest atualizado
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    print(f"[OK] Manifesto {manifest_path} atualizado com os 9 herois em 48x48.")

    return summary

if __name__ == "__main__":
    build_hero_spritesheets()
