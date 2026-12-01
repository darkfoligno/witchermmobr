import os
from PIL import Image, ImageDraw, ImageFont

src_board = 'public/assets/icons_raw/witcher3/map_icons_board.png'
out_dir = 'public/assets/icons/map'
os.makedirs(out_dir, exist_ok=True)

board = Image.open(src_board).convert('RGB')
cw = 160.0
ch = 776.0 / 9.0

# Exact row & col coordinates
map_items = {
    'ferreiro.png': (0, 5),
    'armeiro.png': (0, 6),
    'mercador.png': (0, 4),
    'quadro_de_avisos.png': (1, 4),
    'ninho_de_monstro.png': (2, 1),
    'local_de_poder.png': (2, 7),
    'porto.png': (3, 3),
    'herbalista.png': (3, 5),
    'bau.png': (1, 6),
    'acampamento.png': (5, 6),
    'placa.png': (0, 0),
}

for filename, (r, c) in map_items.items():
    x1 = int(c * cw)
    y1 = int(r * ch)
    # Crop the icon region (the upper 54 pixels)
    crop = board.crop((x1 + 30, y1, x1 + 130, y1 + 54))
    crop_rgba = crop.convert('RGBA')
    pix = crop_rgba.load()
    
    # 1. Detect content bounding box
    content_pts = []
    for y in range(crop.height):
        for x in range(crop.width):
            r_v, g_v, b_v, _ = pix[x, y]
            lum = (r_v + g_v + b_v) / 3.0
            if lum > 38:
                content_pts.append((x, y))
                
    if not content_pts:
        print(f"Warning: No content for {filename}")
        continue
        
    min_x = max(0, min(p[0] for p in content_pts) - 1)
    max_x = min(crop.width - 1, max(p[0] for p in content_pts) + 1)
    min_y = max(0, min(p[1] for p in content_pts) - 1)
    max_y = min(crop.height - 1, max(p[1] for p in content_pts) + 1)
    
    tight = crop.crop((min_x, min_y, max_x + 1, max_y + 1))
    tight_rgba = tight.convert('RGBA')
    t_pix = tight_rgba.load()
    
    # 2. Transparent background separation with anti-aliasing
    for y in range(tight.height):
        for x in range(tight.width):
            r_v, g_v, b_v, _ = t_pix[x, y]
            lum = (r_v + g_v + b_v) / 3.0
            if lum <= 26:
                t_pix[x, y] = (0, 0, 0, 0)
            elif lum < 58:
                alpha = int(((lum - 26) / (58 - 26)) * 255)
                # Counteract dark edge fringe
                boost = 1.35
                t_pix[x, y] = (min(255, int(r_v * boost)), min(255, int(g_v * boost)), min(255, int(b_v * boost)), alpha)
            else:
                t_pix[x, y] = (r_v, g_v, bv := b_v, 255)
                
    # 3. Scale to 32x32 canvas (maximum 26x26 inside for nice breathing padding)
    max_d = 26
    w, h = tight.size
    ratio = min(max_d / w, max_d / h)
    nw = max(1, int(w * ratio))
    nh = max(1, int(h * ratio))
    scaled = tight_rgba.resize((nw, nh), Image.Resampling.LANCZOS)
    
    canvas = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    px = (32 - nw) // 2
    py = (32 - nh) // 2
    canvas.paste(scaled, (px, py), scaled)
    
    out_file = os.path.join(out_dir, filename)
    canvas.save(out_file, 'PNG')
    print(f"Saved {filename} -> {out_file}")

# Also create 'interrogacao.png' in authentic Witcher 3 map style:
# A crisp silver/white ? marker with subtle dark drop shadow / outline
interrogacao = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
draw = ImageDraw.Draw(interrogacao)

# Try to use standard sans/serif or draw clean vector-like glyph
try:
    font = ImageFont.truetype("arialbd.ttf", 24)
except:
    font = ImageFont.load_default()

# Shadow / outline in dark charcoal (22, 22, 22)
bbox = draw.textbbox((0, 0), "?", font=font)
tw = bbox[2] - bbox[0]
th = bbox[3] - bbox[1]
tx = (32 - tw) // 2 - bbox[0]
ty = (32 - th) // 2 - bbox[1]

for ox in [-1, 0, 1]:
    for oy in [-1, 0, 1]:
        if ox != 0 or oy != 0:
            draw.text((tx + ox, ty + oy), "?", font=font, fill=(15, 15, 20, 230))
# Foreground in Witcher silver/light-yellow
draw.text((tx, ty), "?", font=font, fill=(235, 225, 185, 255))
interrogacao_path = os.path.join(out_dir, 'interrogacao.png')
interrogacao.save(interrogacao_path, 'PNG')
print(f"Saved interrogacao.png -> {interrogacao_path}")
