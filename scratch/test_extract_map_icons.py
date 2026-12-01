import os
from PIL import Image

board = Image.open('public/assets/icons_raw/witcher3/map_icons_board.png').convert('RGB')
cw = 160
ch = 776 / 9

def extract_icon(r, c, name, target_size=(32, 32)):
    x1 = int(c * cw)
    y1 = int(r * ch)
    # Crop the icon region (upper 54 pixels of cell, centered)
    crop = board.crop((x1 + 35, y1, x1 + 125, y1 + 54))
    
    # Process transparency
    crop_rgba = crop.convert('RGBA')
    pixels = crop_rgba.load()
    
    # Find bounding box of content (brightness > 45)
    content_pixels = []
    for y in range(crop.height):
        for x in range(crop.width):
            r_val, g_val, b_val, _ = pixels[x, y]
            lum = (r_val + g_val + b_val) / 3.0
            if lum > 40:
                content_pixels.append((x, y))
                
    if not content_pixels:
        print(f"Warning: No content for {name} (R{r} C{c})")
        return None
        
    min_x = min(p[0] for p in content_pixels)
    max_x = max(p[0] for p in content_pixels)
    min_y = min(p[1] for p in content_pixels)
    max_y = max(p[1] for p in content_pixels)
    
    # Add 1px padding
    min_x = max(0, min_x - 1)
    min_y = max(0, min_y - 1)
    max_x = min(crop.width - 1, max_x + 1)
    max_y = min(crop.height - 1, max_y + 1)
    
    tight = crop.crop((min_x, min_y, max_x + 1, max_y + 1))
    tight_rgba = tight.convert('RGBA')
    t_pix = tight_rgba.load()
    
    # Clean dark background: smooth alpha threshold
    for y in range(tight.height):
        for x in range(tight.width):
            rv, gv, bv, _ = t_pix[x, y]
            lum = (rv + gv + bv) / 3.0
            if lum <= 28:
                t_pix[x, y] = (0, 0, 0, 0)
            elif lum < 60:
                # Alpha feathering
                alpha = int(((lum - 28) / (60 - 28)) * 255)
                # Boost brightness of edge pixel to counter dark halo
                t_pix[x, y] = (min(255, int(rv * 1.3)), min(255, int(gv * 1.3)), min(255, int(bv * 1.3)), alpha)
            else:
                t_pix[x, y] = (rv, gv, bv, 255)
                
    # Scale proportionally to fit inside target_size (e.g. 26x26 inside 32x32)
    max_dim = 26
    w, h = tight.size
    ratio = min(max_dim / w, max_dim / h)
    new_w = max(1, int(w * ratio))
    new_h = max(1, int(h * ratio))
    scaled = tight_rgba.resize((new_w, new_h), Image.Resampling.LANCZOS)
    
    # Center on 32x32 canvas
    final_img = Image.new('RGBA', target_size, (0, 0, 0, 0))
    paste_x = (target_size[0] - new_w) // 2
    paste_y = (target_size[1] - new_h) // 2
    final_img.paste(scaled, (paste_x, paste_y), scaled)
    
    return final_img

os.makedirs('scratch/test_map_icons', exist_ok=True)
test_icons = {
    'ferreiro': (0, 5),
    'armeiro': (0, 6),
    'mercador': (0, 4),
    'quadro_de_avisos': (1, 4),
    'ninho_de_monstro': (2, 1),
    'local_de_poder': (2, 7),
    'porto': (3, 3),
    'herbalista': (3, 5),
    'bau': (1, 6),
    'acampamento': (5, 6),
    'placa': (0, 0)
}

for name, (r, c) in test_icons.items():
    img = extract_icon(r, c, name)
    if img:
        img.save(f'scratch/test_map_icons/{name}.png')

print("Extracted test map icons!")
