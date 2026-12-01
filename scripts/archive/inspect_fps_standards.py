import os
from PIL import Image

anim_dir = "public/assets/animations"
for prefix in ["30FPS", "60FPS"]:
    print(f"\n--- Standards for {prefix} ---")
    files = [f for f in os.listdir(anim_dir) if f.startswith(prefix)]
    for f in sorted(files):
        img_path = os.path.join(anim_dir, f)
        with Image.open(img_path) as im:
            w, h = im.size
            # RPG Maker standard is 5 columns
            frame_w = 192 # standard RPG Maker MV/MZ is 192x192
            frame_h = 192
            cols = w // frame_w
            rows = h // frame_h
            print(f"{f}: {w}x{h} -> frame: {frame_w}x{frame_h}, cols: {w // frame_w}, rows: {h // frame_h}, frames: {(w//frame_w)*(h//frame_h)}")
