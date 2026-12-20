import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const animDir = path.resolve("public/assets/animations");
const pyScript = `
import os, json
from PIL import Image

anim_dir = r"${animDir.replace(/\\/g, "\\\\")}"
manifest = {}

files = sorted(os.listdir(anim_dir))
for fname in files:
    if not fname.lower().endswith(".webp"):
        continue
    if fname.startswith("60FPS_"):
        continue
    base = os.path.splitext(fname)[0]
    full = os.path.join(anim_dir, fname)
    with Image.open(full) as im:
        rgba = im.convert("RGBA")
        w, h = rgba.size

        if base in ("arcane", "lightning", "meditate") and w == 480 and h == 192:
            fw, fh = 96, 192
        elif w % 192 == 0 and h % 192 == 0:
            fw, fh = 192, 192
        elif w % 96 == 0 and h % 96 == 0:
            fw, fh = 96, 96
        else:
            fw, fh = w, h

        cols = max(1, w // fw)
        rows = max(1, h // fh)
        total_cells = cols * rows

        # Auto-trim trailing empty cells (maxAlpha <= 8)
        alpha = rgba.getchannel("A")
        trimmed_frames = total_cells
        while trimmed_frames > 1:
            idx = trimmed_frames - 1
            c = idx % cols
            r = idx // cols
            cell = alpha.crop((c * fw, r * fh, (c + 1) * fw, (r + 1) * fh))
            extrema = cell.getextrema()
            max_a = extrema[1] if isinstance(extrema, tuple) else 255
            if max_a <= 8:
                trimmed_frames -= 1
            else:
                break

        if base.startswith("30FPS_FA01_"):
            fps = 26
        elif any(base.startswith(p) for p in ("Slash", "Claw", "Hit", "Stick", "Sonic", "Howl", "slash")):
            fps = 22
        else:
            fps = 20

        manifest[base] = {
            "url": f"/assets/animations/{fname}",
            "file": f"/assets/animations/{fname}",
            "frameWidth": fw,
            "frameHeight": fh,
            "cell_w": fw,
            "cell_h": fh,
            "cols": cols,
            "rows": rows,
            "columns": cols,
            "frames": trimmed_frames,
            "frame_count": trimmed_frames,
            "fps": fps
        }

out_path = os.path.join(anim_dir, "manifest.json")
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2, ensure_ascii=False)
print(json.dumps({"ok": True, "totalEntries": len(manifest), "outPath": out_path}))
`;

const out = execFileSync("python", ["-c", pyScript], { encoding: "utf8" });
console.log(out.trim());
