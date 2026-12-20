import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const animDir = path.resolve("public/assets/animations");
const pyScript = `
import os, json
from PIL import Image

anim_dir = r"${animDir.replace(/\\/g, "\\\\")}"

# 1. Gerar steel_slash.webp (aco neutro prateado sem azul/ciano, preservando alpha)
slash_src = os.path.join(anim_dir, "30FPS_FA01_01_Slash.webp")
steel_dst = os.path.join(anim_dir, "steel_slash.webp")
if os.path.exists(slash_src):
    with Image.open(slash_src) as src_im:
        rgba = src_im.convert("RGBA")
        r, g, b, a = rgba.split()
        # Luminancia metalica neutra com leve brilho especular prateado
        px = rgba.load()
        w0, h0 = rgba.size
        for y in range(h0):
            for x in range(w0):
                pr, pg, pb, pa = px[x, y]
                if pa == 0:
                    continue
                lum = int(min(255, round(0.28 * pr + 0.52 * pg + 0.20 * pb + 18)))
                # Prata neutro limpo (sem saturacao azul/ciano)
                sr = min(255, lum)
                sg = min(255, lum)
                sb = min(255, int(lum * 0.98))
                px[x, y] = (sr, sg, sb, pa)
        rgba.save(steel_dst, "WEBP", quality=92, method=3)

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
        elif w % 128 == 0 and h % 128 == 0:
            fw, fh = 128, 128
        elif w % 96 == 0 and h % 96 == 0:
            fw, fh = 96, 96
        else:
            fw, fh = w, h

        cols = max(1, w // fw)
        rows = max(1, h // fh)
        total_cells = cols * rows

        alpha = rgba.getchannel("A")
        active_indices = []
        off_xs = []
        off_ys = []
        fills = []

        for idx in range(total_cells):
            c = idx % cols
            r = idx // cols
            cell = alpha.crop((c * fw, r * fh, (c + 1) * fw, (r + 1) * fh))
            extrema = cell.getextrema()
            max_a = extrema[1] if isinstance(extrema, tuple) else 255
            if max_a > 10:
                active_indices.append(idx)
                # Bounding box dos pixels com alpha > 10
                mask = cell.point(lambda p: 255 if p > 10 else 0)
                bbox = mask.getbbox()
                if bbox:
                    bx0, by0, bx1, by1 = bbox
                    cx = (bx0 + bx1) / 2.0
                    cy = (by0 + by1) / 2.0
                    off_xs.append((cx - (fw / 2.0)) / float(fw))
                    off_ys.append((cy - (fh / 2.0)) / float(fh))
                    bw = (bx1 - bx0) / float(fw)
                    bh = (by1 - by0) / float(fh)
                    fills.append(max(bw, bh))

        if active_indices:
            start_frame = active_indices[0]
            end_frame = active_indices[-1]
        else:
            start_frame = 0
            end_frame = max(0, total_cells - 1)

        trimmed_frames = end_frame + 1
        avg_off_x = round(sum(off_xs) / len(off_xs), 4) if off_xs else 0.0
        avg_off_y = round(sum(off_ys) / len(off_ys), 4) if off_ys else 0.0
        avg_fill = round(max(0.25, min(1.0, sum(fills) / len(fills))), 4) if fills else 0.75

        if base == "steel_slash":
            fps = 30
        elif base.startswith("30FPS_FA01_"):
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
            "startFrame": start_frame,
            "endFrame": end_frame,
            "anchorOffsetX": avg_off_x,
            "anchorOffsetY": avg_off_y,
            "visualFillRatio": avg_fill,
            "fps": fps
        }

out_path = os.path.join(anim_dir, "manifest.json")
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2, ensure_ascii=False)
print(json.dumps({
    "ok": True,
    "totalEntries": len(manifest),
    "steelSlash": manifest.get("steel_slash"),
    "outPath": out_path
}))
`;

const out = execFileSync("python", ["-c", pyScript], { encoding: "utf8" });
console.log(out.trim());
