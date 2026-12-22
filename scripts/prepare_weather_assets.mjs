import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const particlesDir = path.join(rootDir, "public", "assets", "particles");
const outDir = path.join(rootDir, "public", "assets", "weather");
fs.mkdirSync(outDir, { recursive: true });

const OVERLAYS = [
  "cloud_shadow",
  "fog",
  "rain_near",
  "rain_far",
  "snow_near",
  "snow_far"
];

const STRIPS = [
  "wind_gust",
  "rain_splash",
  "lightning_strike",
  "lightning_strike_forked",
  "lightning_ground_hit"
];

const LIGHTS = [
  { src: "God ray linear 45 wide.png", out: "godray_45.webp" },
  { src: "God ray linear 0 tall.png", out: "godray_0.webp" },
  { src: "fairy lights wide.png", out: "fairy_lights.webp" }
];

const tasks = [];

for (const name of OVERLAYS) {
  const srcPath = path.join(particlesDir, "overlays", name, `${name}.png`);
  const dstPath = path.join(outDir, `${name}.webp`);
  if (fs.existsSync(srcPath)) {
    tasks.push({ kind: "overlay", name, src: srcPath, dst: dstPath, width: 512, height: 512 });
  } else {
    console.warn(`[WeatherPrep] Overlay ausente: ${srcPath}`);
  }
}

const stripMetaMap = {};
for (const name of STRIPS) {
  const dir = path.join(particlesDir, "effects", name);
  const srcPath = path.join(dir, "effect.png");
  const jsonPath = path.join(dir, `${name}.json`);
  const dstPath = path.join(outDir, `${name}.webp`);
  if (!fs.existsSync(srcPath)) {
    console.warn(`[WeatherPrep] Strip ausente: ${srcPath}`);
    continue;
  }
  const metaJson = fs.existsSync(jsonPath) ? JSON.parse(fs.readFileSync(jsonPath, "utf8")) : {};
  const clip = metaJson?.clips?.effect || {};
  const frames = Math.max(1, Number(clip.frames || 6));
  const fps = Math.max(1, Number(clip.fps || 12));
  stripMetaMap[name] = { frames, fps, loop: Boolean(clip.loop) };
  tasks.push({ kind: "strip", name, src: srcPath, dst: dstPath, frames });
}

for (const item of LIGHTS) {
  const srcPath = path.join(particlesDir, item.src);
  const dstPath = path.join(outDir, item.out);
  if (fs.existsSync(srcPath)) {
    tasks.push({ kind: "light", name: item.out.replace(/\.webp$/, ""), src: srcPath, dst: dstPath, maxWidth: 512 });
  } else {
    console.warn(`[WeatherPrep] Luz ausente: ${srcPath}`);
  }
}

const pyScript = `
import sys, json
from PIL import Image

tasks = json.loads(sys.stdin.read())
results = []

for t in tasks:
    im = Image.open(t["src"]).convert("RGBA")
    kind = t["kind"]
    if kind == "overlay":
        im = im.resize((t["width"], t["height"]), Image.Resampling.LANCZOS)
        im.save(t["dst"], "WEBP", quality=82, method=4)
        w, h = im.size
        results.append({"kind": kind, "name": t["name"], "w": w, "h": h})
    elif kind == "strip":
        w, h = im.size
        frames = max(1, int(t["frames"]))
        if w > 1536:
            scale = 1536.0 / float(w)
            fw = max(16, round((w / frames) * scale))
            nw = fw * frames
            nh = max(16, round(h * scale))
            im = im.resize((nw, nh), Image.Resampling.LANCZOS)
            w, h = nw, nh
        im.save(t["dst"], "WEBP", quality=84, method=4)
        results.append({"kind": kind, "name": t["name"], "w": w, "h": h, "frames": frames})
    elif kind == "light":
        w, h = im.size
        mw = int(t.get("maxWidth", 512))
        if w > mw:
            nh = max(16, round(h * (mw / float(w))))
            im = im.resize((mw, nh), Image.Resampling.LANCZOS)
            w, h = mw, nh
        im.save(t["dst"], "WEBP", quality=82, method=4)
        results.append({"kind": kind, "name": t["name"], "w": w, "h": h})

print(json.dumps(results))
`;

const pyRes = spawnSync("python", ["-c", pyScript], {
  input: JSON.stringify(tasks),
  encoding: "utf8"
});

if (pyRes.status !== 0) {
  console.error("[WeatherPrep] Falha no Python/Pillow:", pyRes.stderr || pyRes.stdout);
  process.exit(1);
}

const processed = JSON.parse(String(pyRes.stdout || "[]").trim() || "[]");
const manifest = {
  generatedAt: new Date().toISOString(),
  overlays: {},
  strips: {},
  lights: {}
};

for (const r of processed) {
  if (r.kind === "overlay") {
    const bytes = fs.statSync(path.join(outDir, `${r.name}.webp`)).size;
    manifest.overlays[r.name] = {
      url: `/assets/weather/${r.name}.webp`,
      width: r.w,
      height: r.h,
      bytes
    };
  } else if (r.kind === "strip") {
    const bytes = fs.statSync(path.join(outDir, `${r.name}.webp`)).size;
    const sm = stripMetaMap[r.name] || { frames: r.frames || 6, fps: 12, loop: false };
    manifest.strips[r.name] = {
      url: `/assets/weather/${r.name}.webp`,
      frames: sm.frames,
      fps: sm.fps,
      frameWidth: Math.floor(r.w / sm.frames),
      frameHeight: r.h,
      loop: sm.loop,
      bytes
    };
  } else if (r.kind === "light") {
    const bytes = fs.statSync(path.join(outDir, `${r.name}.webp`)).size;
    manifest.lights[r.name] = {
      url: `/assets/weather/${r.name}.webp`,
      width: r.w,
      height: r.h,
      bytes
    };
  }
}

fs.writeFileSync(path.join(outDir, "weather_manifest.json"), JSON.stringify(manifest, null, 2));

const allFiles = fs.readdirSync(outDir);
let totalBytes = 0;
for (const f of allFiles) {
  totalBytes += fs.statSync(path.join(outDir, f)).size;
}
console.log(`[WeatherPrep] Gerados ${allFiles.length} arquivos em public/assets/weather/ (${(totalBytes / 1024).toFixed(1)} KB total).`);
for (const f of allFiles) {
  const sz = fs.statSync(path.join(outDir, f)).size;
  console.log(`  - ${f}: ${(sz / 1024).toFixed(1)} KB`);
}
