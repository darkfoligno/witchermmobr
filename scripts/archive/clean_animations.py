import os
import re
import json

anim_dir = "public/assets/animations"
files = os.listdir(anim_dir)

generic_targets = {
    'aard', 'arrow', 'arrowspecial', 'axii', 'blink', 'blow',
    'fire', 'heal', 'heavy_slash', 'hit', 'ice', 'quen',
    'vines', 'whirl', 'yrden'
}

deleted_numeric = []
deleted_generic = []

for f in files:
    full_path = os.path.join(anim_dir, f)
    if os.path.isdir(full_path):
        continue
    name_no_ext, ext = os.path.splitext(f)
    
    # 1. Numeric check
    if re.match(r'^\d+$', name_no_ext):
        os.remove(full_path)
        deleted_numeric.append(f)
    # 2. Generic old target check
    elif name_no_ext.lower() in generic_targets:
        os.remove(full_path)
        deleted_generic.append(f)

print(f"Deleted {len(deleted_numeric)} numeric animation files.")
print(f"Deleted {len(deleted_generic)} generic animation files:")
for f in deleted_generic:
    print(f" - {f}")

# Update manifest.json if exists
manifest_path = os.path.join(anim_dir, "manifest.json")
if os.path.exists(manifest_path):
    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest = json.load(f)
    new_manifest = {k: v for k, v in manifest.items() if k.lower() not in generic_targets and not re.match(r'^\d+$', k)}
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(new_manifest, f, indent=2)
    print(f"Updated manifest.json: reduced from {len(manifest)} to {len(new_manifest)} entries.")

remaining_files = os.listdir(anim_dir)
print(f"Remaining files in {anim_dir}: {len(remaining_files)}")
