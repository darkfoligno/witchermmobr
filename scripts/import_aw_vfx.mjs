import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const animDir = path.join(rootDir, "public", "assets", "animations");
const outDir = path.join(animDir, "aw_vfx");
const manifestPath = path.join(animDir, "manifest.json");

fs.mkdirSync(outDir, { recursive: true });

const CATEGORIES = [
  { folder: "01_Explosions", slug: "explosions", label: "Explosões" },
  { folder: "02_Impacts", slug: "impacts", label: "Impactos" },
  { folder: "03_Slashes", slug: "slashes", label: "Cortes" },
  { folder: "04_Spells", slug: "spells", label: "Magias" },
  { folder: "05_Charges", slug: "charges", label: "Cargas" },
  { folder: "06_Heal_Shield_Buffs", slug: "buffs", label: "Cura e Buffs" },
  { folder: "07_Smoke_Dust", slug: "smoke", label: "Fumaça" },
  { folder: "08_Status", slug: "status", label: "Status" },
  { folder: "09_Pickups_Sparkles", slug: "pickups", label: "Pickups" },
  { folder: "10_UI_Symbols", slug: "ui", label: "Símbolos UI" }
];

function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/_(large|medium|small)_sheet$/i, "")
    .replace(/_sheet$/i, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function collectSheets(dirAbs) {
  const found = [];
  if (!fs.existsSync(dirAbs)) return found;
  const walk = (cur) => {
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      if (ent.isDirectory()) {
        if (ent.name.toLowerCase() === "frames") continue;
        walk(path.join(cur, ent.name));
      } else if (ent.isFile() && /_sheet\.png$/i.test(ent.name)) {
        found.push(path.join(cur, ent.name));
      }
    }
  };
  walk(dirAbs);
  return found;
}

const jobs = [];
for (const cat of CATEGORIES) {
  const catAbs = path.join(animDir, cat.folder);
  const sheets = collectSheets(catAbs);
  const bySlug = new Map();

  for (const sPath of sheets) {
    const rel = path.relative(catAbs, sPath).replace(/\\/g, "/");
    const baseName = path.basename(sPath, ".png");
    const effectSlug = slugify(baseName);
    const isLarge = /\/Large\//i.test(rel) || /_Large_sheet\.png$/i.test(sPath);
    const isSmall = /\/Small\//i.test(rel) || /_Small_sheet\.png$/i.test(sPath);
    const priority = isLarge ? 3 : (isSmall ? 1 : 2);
    const prev = bySlug.get(effectSlug);
    if (!prev || priority > prev.priority) {
      bySlug.set(effectSlug, { sPath, effectSlug, priority });
    }
  }

  for (const entry of bySlug.values()) {
    const fileName = `${cat.slug}_${entry.effectSlug}.webp`;
    const dstPath = path.join(outDir, fileName);
    const key = `anim_aw_${cat.slug}_${entry.effectSlug}`;
    jobs.push({
      key,
      catSlug: cat.slug,
      category: cat.label,
      effectSlug: entry.effectSlug,
      fileName,
      src: entry.sPath,
      dst: dstPath
    });
  }
}

const pyCode = `
import sys, json
from PIL import Image

jobs = json.loads(sys.stdin.read())
out = []

for j in jobs:
    im = Image.open(j["src"]).convert("RGBA")
    w, h = im.size
    frames = max(1, round(w / float(h))) if h > 0 else 1
    fw = w // frames
    fh = h
    if fw * frames != w:
        im = im.resize((fw * frames, fh), Image.Resampling.LANCZOS)
        w = fw * frames

    # Detecta primeiro e último frame não-vazio
    start_f = 0
    end_f = frames - 1
    non_empty = []
    alpha = im.getchannel("A")
    for fi in range(frames):
        box = (fi * fw, 0, (fi + 1) * fw, fh)
        ext = alpha.crop(box).getextrema()
        if ext and ext[1] > 8:
            non_empty.append(fi)
    if non_empty:
        start_f = non_empty[0]
        end_f = non_empty[-1]

    im.save(j["dst"], "WEBP", quality=85, method=4)
    out.append({
        "key": j["key"],
        "category": j["category"],
        "fileName": j["fileName"],
        "frames": frames,
        "fw": fw,
        "fh": fh,
        "startFrame": start_f,
        "endFrame": end_f
    })

print(json.dumps(out))
`;

const pyRes = spawnSync("python", ["-c", pyCode], {
  input: JSON.stringify(jobs),
  encoding: "utf8",
  maxBuffer: 25 * 1024 * 1024
});

if (pyRes.status !== 0) {
  console.error("[AW-VFX] Erro ao processar spritesheets:", pyRes.stderr || pyRes.stdout);
  process.exit(1);
}

const processed = JSON.parse(String(pyRes.stdout || "[]").trim() || "[]");
const existingManifest = fs.existsSync(manifestPath)
  ? JSON.parse(fs.readFileSync(manifestPath, "utf8"))
  : {};

const countsByCat = {};
for (const item of processed) {
  const url = `/assets/animations/aw_vfx/${item.fileName}`;
  existingManifest[item.key] = {
    url,
    file: url,
    pack: "aw_vfx",
    category: item.category,
    frameWidth: item.fw,
    frameHeight: item.fh,
    cell_w: item.fw,
    cell_h: item.fh,
    cols: item.frames,
    rows: 1,
    columns: item.frames,
    frames: item.frames,
    frame_count: item.frames,
    startFrame: item.startFrame,
    endFrame: item.endFrame,
    anchorOffsetX: 0,
    anchorOffsetY: 0,
    visualFillRatio: 0.78,
    fps: 15
  };
  countsByCat[item.category] = (countsByCat[item.category] || 0) + 1;
}

fs.writeFileSync(manifestPath, JSON.stringify(existingManifest, null, 2), "utf8");

let totalBytes = 0;
for (const f of fs.readdirSync(outDir)) {
  totalBytes += fs.statSync(path.join(outDir, f)).size;
}

console.log(`[AW-VFX] Importação concluída: ${processed.length} animações otimizadas em public/assets/animations/aw_vfx/ (${(totalBytes / (1024 * 1024)).toFixed(2)} MB).`);
for (const [cat, cnt] of Object.entries(countsByCat)) {
  console.log(`  - ${cat}: ${cnt}`);
}
console.log(`[AW-VFX] Total de entradas no manifest.json: ${Object.keys(existingManifest).length}`);
