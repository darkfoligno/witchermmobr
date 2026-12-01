import sys, json, os, math
from PIL import Image, ImageOps, ImageEnhance

def remove_checkerboard_and_bg(img, tolerance=25):
    img = img.convert("RGBA")
    w, h = img.size
    pix = img.load()
    
    # Check corners and borders to detect background colors
    samples = [
        pix[0, 0], pix[w - 1, 0], pix[0, h - 1], pix[w - 1, h - 1],
        pix[w // 2, 0], pix[w // 2, h - 1], pix[0, h // 2], pix[w - 1, h // 2]
    ]
    
    # Detect if image has faux checkerboard (typically pairs of neutral grays e.g. ~100-240 with r~=g~=b)
    for y in range(h):
        for x in range(w):
            r, g, b, a = pix[x, y]
            if a == 0:
                continue
            # Checkerboard gray detection
            is_gray = abs(r - g) <= 12 and abs(g - b) <= 12 and abs(r - b) <= 12
            if is_gray and (r >= 85 and r <= 245):
                # Sample neighborhood
                pix[x, y] = (r, g, b, 0)
            elif is_gray and (r < 25): # pure black background
                pix[x, y] = (r, g, b, 0)
            elif r > 245 and g > 245 and b > 245: # pure white background
                pix[x, y] = (r, g, b, 0)
            elif g > 180 and r < 80 and b < 80: # green screen
                pix[x, y] = (r, g, b, 0)
            elif b > 200 and r < 80 and g < 80: # blue screen
                pix[x, y] = (r, g, b, 0)
                
    return img

def create_4x4_spritesheet_from_image(input_path, output_path, category="monster", frame_w=32, frame_h=48):
    im = Image.open(input_path).convert("RGBA")
    im_clean = remove_checkerboard_and_bg(im)
    
    # Find bounding box of visible content
    bbox = im_clean.getbbox()
    if bbox:
        cropped = im_clean.crop(bbox)
    else:
        cropped = im_clean
        
    # Check if image is already a grid (e.g. 3x4 or 4x4)
    cw, ch = im.size
    is_already_sheet = (cw >= 96 and ch >= 128 and abs(cw/ch - 3/4) < 0.2 or abs(cw/ch - 4/4) < 0.2 or abs(cw/ch - 128/192) < 0.1)
    
    sheet = Image.new("RGBA", (frame_w * 4, frame_h * 4), (0, 0, 0, 0))
    
    if is_already_sheet and cw > 128:
        # Source has 3 or 4 columns, 4 rows (like the Endriuga sheet!)
        # Detect grid rows
        cols_src = 3 if abs(cw / 3 - ch / 4) < 15 or cw == 1024 else 4
        rows_src = 4
        src_cell_w = cw // cols_src
        src_cell_h = ch // rows_src
        
        # Row mapping:
        # Standard RPG Maker: Row 0 = Down, Row 1 = Left, Row 2 = Right, Row 3 = Up
        # Often source has Row 0 = Up, Row 1 = Right, Row 2 = Left, Row 3 = Down
        # We can map rows intelligently:
        row_map = [3, 2, 1, 0] if category == "monster" else [0, 1, 2, 3]
        
        for tgt_r in range(4):
            src_r = row_map[tgt_r]
            for tgt_c in range(4):
                src_c = min(tgt_c, cols_src - 1)
                cell = im_clean.crop((src_c * src_cell_w, src_r * src_cell_h, (src_c + 1) * src_cell_w, (src_r + 1) * src_cell_h))
                c_bbox = cell.getbbox()
                if c_bbox:
                    cell_cropped = cell.crop(c_bbox)
                    # Resize preserving aspect ratio to fit inside frame_w x frame_h (e.g. 30x42)
                    max_w = frame_w - 4
                    max_h = frame_h - 6
                    ratio = min(max_w / cell_cropped.width, max_h / cell_cropped.height)
                    new_w = max(1, int(cell_cropped.width * ratio))
                    new_h = max(1, int(cell_cropped.height * ratio))
                    cell_resized = cell_cropped.resize((new_w, new_h), Image.Resampling.NEAREST)
                    
                    # Center in frame
                    pos_x = tgt_c * frame_w + (frame_w - new_w) // 2
                    pos_y = tgt_r * frame_h + (frame_h - new_h) - 2 # align near feet
                    sheet.paste(cell_resized, (pos_x, pos_y), cell_resized)
    else:
        # Single sprite image: synthesize 4 directions and walking cadence!
        # Resize cropped subject to fit in single cell
        max_w = frame_w - 6
        max_h = frame_h - 8
        ratio = min(max_w / cropped.width, max_h / cropped.height)
        new_w = max(1, int(cropped.width * ratio))
        new_h = max(1, int(cropped.height * ratio))
        base_cell = cropped.resize((new_w, new_h), Image.Resampling.NEAREST)
        
        # 4 rows: 0=Down, 1=Left, 2=Right, 3=Up
        for r in range(4):
            for c in range(4):
                # Bobbing offset for walk cycle: frame 0 = idle, frame 1 = step right, frame 2 = idle, frame 3 = step left
                bob = -1 if c in [1, 3] else 0
                frame_img = base_cell.copy()
                
                if r == 1: # Left: flip horizontal
                    frame_img = ImageOps.mirror(frame_img)
                elif r == 2: # Right: regular
                    pass
                elif r == 3: # Up: darken slightly for back view
                    enhancer = ImageEnhance.Brightness(frame_img)
                    frame_img = enhancer.enhance(0.85)
                
                pos_x = c * frame_w + (frame_w - new_w) // 2
                pos_y = r * frame_h + (frame_h - new_h) + bob - 2
                sheet.paste(frame_img, (pos_x, pos_y), frame_img)
                
    sheet.save(output_path, "PNG")
    return output_path

if __name__ == "__main__":
    if len(sys.argv) > 2:
        in_p = sys.argv[1]
        out_p = sys.argv[2]
        cat = sys.argv[3] if len(sys.argv) > 3 else "monster"
        res = create_4x4_spritesheet_from_image(in_p, out_p, cat)
        print(f"SUCCESS:{res}")
