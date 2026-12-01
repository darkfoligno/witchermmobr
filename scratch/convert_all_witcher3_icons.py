import os
import glob
from PIL import Image

src_dir = 'public/assets/icons_raw/witcher3'
dst_dir = 'public/assets/icons/witcher3'
os.makedirs(dst_dir, exist_ok=True)

tga_files = glob.glob(os.path.join(src_dir, '*.tga'))
print(f"Found {len(tga_files)} .tga files. Starting conversion to 48x48 PNG...")

converted = 0
for filepath in tga_files:
    filename = os.path.basename(filepath)
    base_name = os.path.splitext(filename)[0]
    out_path = os.path.join(dst_dir, f"{base_name}.png")
    
    try:
        with Image.open(filepath) as img:
            # Ensure RGBA
            img_rgba = img.convert('RGBA')
            # Resize to 48x48 preserving crispness and alpha
            resized = img_rgba.resize((48, 48), Image.Resampling.LANCZOS)
            resized.save(out_path, format='PNG', optimize=True)
            converted += 1
    except Exception as e:
        print(f"Error converting {filename}: {e}")

print(f"Successfully converted {converted} icons to {dst_dir}/")
