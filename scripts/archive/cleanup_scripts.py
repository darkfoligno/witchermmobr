import os
import shutil

scripts_dir = 'scripts'
archive_dir = os.path.join(scripts_dir, 'archive')
os.makedirs(archive_dir, exist_ok=True)

keep_official = {
    'process_spritesheet.py',
    'process_map.py',
    'process_all_maps.py',
    'archive'
}

all_entries = os.listdir(scripts_dir)
moved = []

for entry in all_entries:
    if entry in keep_official:
        continue
    src = os.path.join(scripts_dir, entry)
    dst = os.path.join(archive_dir, entry)
    try:
        shutil.move(src, dst)
        moved.append(entry)
    except Exception as e:
        print(f"Error moving {entry}: {e}")

print(f"Moved {len(moved)} temporary files to scripts/archive/:")
print(", ".join(moved[:15]), f"... and {len(moved) - 15} more.")
print("\nRemaining in scripts/:", os.listdir(scripts_dir))
