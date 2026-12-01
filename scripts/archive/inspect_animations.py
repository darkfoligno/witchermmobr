import os
import re
from PIL import Image

anim_dir = "public/assets/animations"
files = os.listdir(anim_dir)
print(f"Total files in {anim_dir}: {len(files)}")

numeric_files = []
generic_targets = {'aard', 'arrow', 'arrowspecial', 'axii', 'blink', 'blow', 'fire', 'heal', 'heavy_slash', 'hit', 'ice', 'quen', 'vines', 'whirl', 'yrden'}
generic_files = []
fps_30 = []
fps_60 = []
others = []

for f in sorted(files):
    name_no_ext, ext = os.path.splitext(f)
    if re.match(r'^\d+$', name_no_ext):
        numeric_files.append(f)
    elif name_no_ext.lower() in generic_targets:
        generic_files.append(f)
    elif "30FPS" in f.upper():
        fps_30.append(f)
    elif "60FPS" in f.upper():
        fps_60.append(f)
    else:
        others.append(f)

print(f"\n1. Numeric files to delete ({len(numeric_files)}):")
for f in numeric_files[:15]:
    print("  ", f)
if len(numeric_files) > 15:
    print(f"   ... and {len(numeric_files)-15} more")

print(f"\n2. Generic targets to delete ({len(generic_files)}):")
for f in generic_files:
    print("  ", f)

print(f"\n3. 30FPS files to KEEP ({len(fps_30)}):")
for f in fps_30[:10]:
    print("  ", f)

print(f"\n4. 60FPS files to KEEP ({len(fps_60)}):")
for f in fps_60[:10]:
    print("  ", f)

print(f"\n5. Other files ({len(others)}):")
for f in others:
    print("  ", f)
