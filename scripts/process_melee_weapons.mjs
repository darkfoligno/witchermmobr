import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const weaponsDir = path.join(rootDir, "public", "assets", "weapons");
fs.mkdirSync(weaponsDir, { recursive: true });

const sheetPath = fs.existsSync(path.join(weaponsDir, "sheet_9_weapons.jpeg"))
  ? path.join(weaponsDir, "sheet_9_weapons.jpeg")
  : path.join(weaponsDir, "heet_9_weapons.jpeg");

if (!fs.existsSync(sheetPath)) {
  console.error("Sheet 3x3 não encontrada em public/assets/weapons/");
  process.exit(1);
}

const pyCode = String.raw`
import json, os, sys
from PIL import Image

weapons_dir = sys.argv[1]
sheet_path = sys.argv[2]

def chroma_despill_rgba(im):
    im = im.convert("RGBA")
    w, h = im.size
    px = list(im.getdata())
    out = []
    green_removed = 0
    for r, g, b, a in px:
        if a == 0:
            out.append((0, 0, 0, 0))
            continue
        max_rb = r if r > b else b
        excess = g - max_rb
        # Fundo verde puro ou furos internos (#00FF00 e variações JPEG)
        if (g > 85 and excess > 42 and g > max_rb * 1.32) or (excess > 68):
            out.append((0, 0, 0, 0))
            green_removed += 1
        elif excess > 10 and g > 50:
            # Borda anti-aliased: despill + alpha suave
            new_g = min(g, max_rb)
            alpha_f = max(0.0, min(1.0, 1.0 - (excess - 10) / 34.0))
            new_a = int(a * alpha_f)
            if new_a <= 8:
                out.append((0, 0, 0, 0))
                green_removed += 1
            else:
                out.append((r, new_g, b, new_a))
        else:
            out.append((r, g, b, a))
    res = Image.new("RGBA", (w, h))
    res.putdata(out)
    return res, green_removed

def trim_and_export(im, out_name, max_h=192, margin=2):
    # Bounding box com alpha > 12
    alpha = im.split()[3]
    mask = alpha.point(lambda p: 255 if p > 12 else 0)
    bbox = mask.getbbox()
    if bbox:
        x0 = max(0, bbox[0] - margin)
        y0 = max(0, bbox[1] - margin)
        x1 = min(im.width, bbox[2] + margin)
        y1 = min(im.height, bbox[3] + margin)
        im = im.crop((x0, y0, x1, y1))
    if im.height > max_h:
        ratio = max_h / float(im.height)
        nw = max(1, int(round(im.width * ratio)))
        im = im.resize((nw, max_h), Image.Resampling.LANCZOS)
    out_path = os.path.join(weapons_dir, out_name)
    im.save(out_path, "WEBP", quality=92, method=4)
    return im.width, im.height

sheet = Image.open(sheet_path)
sw, sh = sheet.size
cw = sw // 3
ch = sh // 3

sheet_specs = [
    (0, 0, "weapon_steel_sword",   "Espada de Aço",      44, 0.84, False, False),
    (1, 0, "weapon_silver_sword",  "Espada de Prata",    44, 0.84, False, False),
    (2, 0, "weapon_curved_saber",  "Sabre Curvo",        44, 0.84, False, False),
    (0, 1, "weapon_zireael_basic", "Zireael (Clássica)", 46, 0.84, False, False),
    (1, 1, "weapon_dagger",        "Adaga",              30, 0.84, False, False),
    (2, 1, "weapon_axe",           "Machado",            38, 0.85, False, False),
    (0, 2, "weapon_shield",        "Escudo",             26, 0.50, True,  False),
    (1, 2, "weapon_spear",         "Lança",              58, 0.78, False, False),
    (2, 2, "weapon_staff",         "Cajado Arcano",      56, 0.78, False, False),
]

manifest = {}

for col, row, wid, wname, tlen, py, is_shield, is_arc in sheet_specs:
    cell = sheet.crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch))
    # Remove 4px internos das bordas da célula para evitar sangramento de linha da grade
    cell = cell.crop((4, 4, max(8, cell.width - 4), max(8, cell.height - 4)))
    clean, rem = chroma_despill_rgba(cell)
    w, h = trim_and_export(clean, f"{wid}.webp", max_h=192, margin=2)
    manifest[wid] = {
        "id": wid,
        "name": wname,
        "url": f"/assets/weapons/{wid}.webp",
        "width": w,
        "height": h,
        "pivotX": 0.5,
        "pivotY": py,
        "targetLength": tlen,
        "isShield": is_shield,
        "isArc": is_arc
    }
    print(f"[OK] {wid}.webp -> {w}x{h} (pixels verdes removidos: {rem})")

single_specs = [
    ("aerondight.jpeg",    "weapon_aerondight",    "Aerondight",       48, 0.84, False, False),
    ("zirael.jpeg",        "weapon_zireael",       "Zireael",          48, 0.84, False, False),
    ("sabre_olgierd.jpeg", "weapon_sabre_olgierd", "Sabre de Olgierd", 48, 0.84, False, False),
    ("slash_arc.jpeg",     "vfx_slash_arc",        "Arco de Corte",    64, 0.50, False, True),
]

for fname, wid, wname, tlen, py, is_shield, is_arc in single_specs:
    fpath = os.path.join(weaponsDir if False else weapons_dir, fname)
    if not os.path.exists(fpath):
        print(f"[WARN] Arquivo ausente: {fpath}")
        continue
    im = Image.open(fpath)
    clean, rem = chroma_despill_rgba(im)
    # Verifica também se o centro (furos) tem algum pixel verde residual
    w, h = trim_and_export(clean, f"{wid}.webp", max_h=192, margin=2)
    manifest[wid] = {
        "id": wid,
        "name": wname,
        "url": f"/assets/weapons/{wid}.webp",
        "width": w,
        "height": h,
        "pivotX": 0.5,
        "pivotY": py,
        "targetLength": tlen,
        "isShield": is_shield,
        "isArc": is_arc
    }
    print(f"[OK] {wid}.webp -> {w}x{h} (pixels verdes removidos: {rem})")

manifest_path = os.path.join(weapons_dir, "weapons_manifest.json")
with open(manifest_path, "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2, ensure_ascii=False)
print(f"[MANIFEST] {len(manifest)} itens salvos em {manifest_path}")
`;

const res = spawnSync("python", ["-c", pyCode, weaponsDir, sheetPath], {
  stdio: "inherit"
});
if (res.status !== 0) {
  process.exit(res.status || 1);
}
