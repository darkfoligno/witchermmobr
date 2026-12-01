from PIL import Image
import os
import json

def main():
    sprites_dir = "public/sprites_padronizados"
    assets_dir = "public/assets/sprites"
    os.makedirs(sprites_dir, exist_ok=True)

    # 1. Extrair animais de porcoeoutrosanimais.png (384x256, 4x2 blocos de 96x128, cada um com 3x4 frames de 32x32)
    porco_sheet = Image.open(os.path.join(assets_dir, "porcoeoutrosanimais.png")).convert("RGBA")
    
    animal_crops = {
        "porco": (0, 0, 96, 128),      # Col 0, Row 0: Porco
        "galinha": (192, 0, 288, 128), # Col 2, Row 0: Galinha
        "ovelha": (0, 128, 96, 256),   # Col 0, Row 1: Ovelha
        "gato": (192, 128, 288, 256)   # Col 2, Row 1: Gato
    }

    manifest_entries = {}

    for name, box in animal_crops.items():
        crop = porco_sheet.crop(box)
        p1 = os.path.join(sprites_dir, f"{name}.png")
        p2 = os.path.join(assets_dir, f"{name}.png")
        crop.save(p1, "PNG")
        crop.save(p2, "PNG")
        print(f"Salvo animal: {name} ({crop.size}) em {p1}")
        
        scale_val = 0.85 if name in ["galinha", "gato"] else 1.0
        manifest_entries[name] = {
            "key": name,
            "url": f"/sprites_padronizados/{name}.png",
            "cols": 3,
            "rows": 4,
            "frameWidth": 32,
            "frameHeight": 32,
            "pattern": "3x4",
            "scale": scale_val,
            "filter": "nearest",
            "category": "npc"
        }

    # 2. Extrair vaca de vaca.png (480x320, 4x2 blocos de 120x160, cada um com 3x4 frames de 40x40)
    vaca_sheet = Image.open(os.path.join(assets_dir, "vaca.png")).convert("RGBA")
    vaca_crop = vaca_sheet.crop((0, 0, 120, 160)) # Bloco 0, 0
    v1 = os.path.join(sprites_dir, "vaca.png")
    v2 = os.path.join(assets_dir, "vaca.png") # preserva vaca.png
    vaca_crop.save(v1, "PNG")
    print(f"Salva vaca: ({vaca_crop.size}) em {v1}")

    manifest_entries["vaca"] = {
        "key": "vaca",
        "url": "/sprites_padronizados/vaca.png",
        "cols": 3,
        "rows": 4,
        "frameWidth": 40,
        "frameHeight": 40,
        "pattern": "3x4",
        "scale": 1.25,
        "filter": "nearest",
        "category": "npc"
    }

    # 3. Rato (rato.png, 284x232, 4 cols x 4 rows, frames de 71x58)
    rato_sheet = Image.open(os.path.join(assets_dir, "rato.png")).convert("RGBA")
    r1 = os.path.join(sprites_dir, "rato.png")
    rato_sheet.save(r1, "PNG")
    print(f"Salvo rato: ({rato_sheet.size}) em {r1}")

    manifest_entries["rato"] = {
        "key": "rato",
        "url": "/sprites_padronizados/rato.png",
        "cols": 4,
        "rows": 4,
        "frameWidth": 71,
        "frameHeight": 58,
        "pattern": "4x4",
        "scale": 0.45,
        "filter": "nearest",
        "category": "monster"
    }

    # Atualiza sprites_manifest.json
    manifest_path = "public/sprites_padronizados/sprites_manifest.json"
    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest_data = json.load(f)

    for k, v in manifest_entries.items():
        manifest_data[k] = v

    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest_data, f, indent=2, ensure_ascii=False)

    print("Manifesto atualizado com sucesso com todos os animais!")

if __name__ == "__main__":
    main()
