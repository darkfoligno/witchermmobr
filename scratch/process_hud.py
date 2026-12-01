from PIL import Image, ImageDraw, ImageFilter
from collections import deque
import math

def process_hud():
    src_path = 'public/assets/UI/hud_witcher_v2.png'
    out_path = 'public/assets/UI/hud_witcher_v2_clean.png'
    
    im = Image.open(src_path).convert('RGBA')
    w, h = im.size
    print(f"Processing HUD image: {w}x{h}")
    
    # 1. Flood fill from outside to detect external background
    # White background threshold:
    # Most bg pixels are ~ (253-255, 253-255, 250-255)
    visited = set()
    queue = deque()
    
    # Seed corners and borders
    for x in range(w):
        queue.append((x, 0))
        queue.append((x, h - 1))
        visited.add((x, 0))
        visited.add((x, h - 1))
    for y in range(h):
        queue.append((0, y))
        queue.append((w - 1, y))
        visited.add((0, y))
        visited.add((w - 1, y))
        
    def is_white_bg(px):
        r, g, b, a = px
        # If r,g,b are all high, it's the white background
        return min(r, g, b) >= 220 and (r + g + b) / 3 >= 228

    bg_mask = Image.new('L', (w, h), 0)
    
    while queue:
        cx, cy = queue.popleft()
        px = im.getpixel((cx, cy))
        if is_white_bg(px):
            bg_mask.putpixel((cx, cy), 255)
            # Check 4 neighbors
            for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in visited:
                    visited.add((nx, ny))
                    queue.append((nx, ny))

    print(f"External white background flooded.")
    
    # 2. Inner ring white area around (581, 571)
    # Circular mask for inner portrait:
    center_x, center_y = 581, 571
    radius = 317
    
    # Flood fill inner white from center_x, center_y
    inner_queue = deque([(center_x, center_y)])
    inner_visited = {(center_x, center_y)}
    inner_mask = Image.new('L', (w, h), 0)
    
    while inner_queue:
        cx, cy = inner_queue.popleft()
        px = im.getpixel((cx, cy))
        # Within reasonable distance of center to prevent spilling
        dist = math.hypot(cx - center_x, cy - center_y)
        if dist <= radius + 5 and is_white_bg(px):
            inner_mask.putpixel((cx, cy), 255)
            for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in inner_visited:
                    inner_visited.add((nx, ny))
                    inner_queue.append((nx, ny))
                    
    print(f"Inner medallion white area flooded.")
    
    # 3. Cavities of the 3 bars:
    # HP Cavity: X (954 to 3098), Y (370 to 618)
    # EXP Cavity: X (1100 to 2518), Y (790 to 928)
    # MANA Cavity: X (300 to 1104), Y (1100 to 1218)
    # In the cavities, pixels are black (r < 25, g < 25, b < 25).
    # We want them transparent so the CSS bars show through!
    cavity_mask = Image.new('L', (w, h), 0)
    
    # HP cavity flood from inside (e.g. 1500, 490)
    def flood_cavity(start_x, start_y, max_box):
        q = deque([(start_x, start_y)])
        vis = {(start_x, start_y)}
        min_bx, max_bx, min_by, max_by = max_box
        while q:
            x, y = q.popleft()
            r, g, b, a = im.getpixel((x, y))
            # Black cavity pixel
            if r < 35 and g < 35 and b < 35:
                cavity_mask.putpixel((x, y), 255)
                for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                    nx, ny = x + dx, y + dy
                    if min_bx <= nx <= max_bx and min_by <= ny <= max_by and (nx, ny) not in vis:
                        vis.add((nx, ny))
                        q.append((nx, ny))

    flood_cavity(1800, 490, (940, 3110, 360, 630))
    flood_cavity(1800, 860, (1080, 2530, 780, 940))
    flood_cavity(700, 1150, (290, 1115, 1090, 1225))
    print(f"Cavities flooded.")
    
    # 4. Anti-aliasing / edge blending for smooth transparency
    # Combine bg_mask, inner_mask, and cavity_mask
    full_mask = Image.new('L', (w, h), 0)
    for y in range(h):
        for x in range(w):
            if bg_mask.getpixel((x, y)) > 0 or inner_mask.getpixel((x, y)) > 0 or cavity_mask.getpixel((x, y)) > 0:
                full_mask.putpixel((x, y), 255)
                
    # Smooth edges with 1px gaussian blur on mask
    # To avoid white halo on the borders of the frame, we also despill edge pixels
    smoothed_mask = full_mask.filter(ImageFilter.GaussianBlur(radius=0.8))
    
    # Build clean output image
    result = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    
    for y in range(h):
        for x in range(w):
            transparency_val = smoothed_mask.getpixel((x, y)) # 255 = fully transparent, 0 = fully opaque
            if transparency_val >= 250:
                # Fully transparent
                continue
            r, g, b, a = im.getpixel((x, y))
            alpha = int(255 - transparency_val)
            
            # If on the outer border, remove white fringing by clamping towards frame border colors
            if transparency_val > 10 and min(r, g, b) > 180:
                # Despill white halo
                factor = (255 - transparency_val) / 255.0
                r = int(r * factor)
                g = int(g * factor)
                b = int(b * factor)
                
            result.putpixel((x, y), (r, g, b, alpha))

    result.save(out_path, 'PNG')
    print(f"Saved processed HUD to {out_path}!")
    
    # Also save a downscaled preview for verification
    preview = result.resize((w // 4, h // 4), Image.Resampling.LANCZOS)
    preview.save('scratch/hud_v2_processed_preview.png')
    print("Saved preview to scratch/hud_v2_processed_preview.png")

if __name__ == '__main__':
    process_hud()
