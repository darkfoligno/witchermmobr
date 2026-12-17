import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const withoutDb = process.argv.includes("--without-db");
const distDir = path.join(rootDir, "dist");
const stagingDir = path.join(distDir, ".staging_squarecloud");
const outZip = path.join(distDir, withoutDb ? "witchermmo-squarecloud-no-db.zip" : "witchermmo-squarecloud.zip");

const IGNORE_TOP_DIRS = new Set([
  "node_modules", ".git", ".venv", "docs", "qa_screenshots", "scratch",
  "screenshots_mobile", "prints_mobile", "auditoria_claude", "temp_inspect",
  "tests", "test-results", "dist", ".agent", "__pycache__"
]);

// Carrega exatamente os áudios referenciados em AudioManager.js
const usedAudioRel = new Set();
try {
  const amSrc = fs.readFileSync(path.join(rootDir, "public", "js", "audio", "AudioManager.js"), "utf8");
  for (const m of amSrc.matchAll(/"\/assets\/audio\/([^"]+)"/g)) {
    usedAudioRel.add(m[1].replace(/\\/g, "/"));
  }
} catch {}

function shouldIgnore(relPath, isDir, absPath) {
  const norm = relPath.replace(/\\/g, "/");
  const base = path.basename(norm);
  const ext = path.extname(base).toLowerCase();

  if (base === "__pycache__" || ext === ".pyc") return true;
  if (isDir && IGNORE_TOP_DIRS.has(norm.split("/")[0])) return true;

  // Exclui scripts/, mantendo apenas scripts/backup_json.mjs (importado por server.js)
  if (norm.startsWith("scripts/") && norm !== "scripts/backup_json.mjs") return true;

  if (norm === "database/backups" || norm.startsWith("database/backups/")) return true;
  if (norm === "public/assets/maps/backups" || norm.startsWith("public/assets/maps/backups/")) return true;
  if (norm === "public/assets/icons_raw" || norm.startsWith("public/assets/icons_raw/")) return true;
  if (norm === "public/assets/uploads" || norm.startsWith("public/assets/uploads/")) return true;
  if (norm === "src/tools" || norm.startsWith("src/tools/")) return true;
  if (norm === ".env" || ext === ".log" || ext === ".bak" || ext === ".md" || ext === ".txt" || ext === ".py") return true;

  // Exclui imagens de debug/rascunho soltas na raiz do projeto ou na raiz de public/
  if (!isDir && !norm.includes("/") && (ext === ".png" || ext === ".jpg" || ext === ".jpeg" || ext === ".jfif" || ext === ".gif")) return true;
  if (!isDir && norm.startsWith("public/") && norm.split("/").length === 2 && (ext === ".png" || ext === ".jpg" || ext === ".jpeg" || ext === ".jfif" || ext === ".gif")) return true;

  // Exclui quaisquer .jpeg/.jpg/.jfif/.gif brutos dentro de public/assets/
  if (!isDir && norm.startsWith("public/assets/") && (ext === ".jpeg" || ext === ".jpg" || ext === ".jfif" || ext === ".gif")) return true;

  // Em tilesets, mantém apenas os 3 usados em runtime
  if (!isDir && norm.startsWith("public/assets/tilesets/") &&
      norm !== "public/assets/tilesets/browserquest/tilesheet_32.png" &&
      norm !== "public/assets/tilesets/vizima_base.png" &&
      norm !== "public/assets/tilesets/witcher_base.png") return true;

  if (norm.startsWith("public/assets/sprites/")) {
    const sub = norm.slice("public/assets/sprites/".length);
    if (!sub.startsWith("browserquest/") && sub !== "browserquest" && sub !== "gaunter.png") {
      return true;
    }
  }
  // Exclui QUALQUER .png onde já existe .webp correspondente
  if (!isDir && ext === ".png") {
    const webpSibling = absPath.slice(0, -4) + ".webp";
    if (fs.existsSync(webpSibling)) return true;
  }
  // Exclui .wav onde já existe .ogg correspondente ou que não seja referenciado
  if (!isDir && norm.startsWith("public/assets/audio/") && ext === ".wav") {
    const oggSibling = absPath.slice(0, -4) + ".ogg";
    if (fs.existsSync(oggSibling)) return true;
    const relAudio = norm.slice("public/assets/audio/".length);
    if (!usedAudioRel.has(relAudio)) return true;
  }
  if (norm.startsWith("database/") && (base.endsWith(".db-wal") || base.endsWith(".db-shm"))) return true;
  if (withoutDb && norm.startsWith("database/") && base.endsWith(".db")) return true;
  return false;
}

if (fs.existsSync(stagingDir)) fs.rmSync(stagingDir, { recursive: true, force: true });
fs.mkdirSync(stagingDir, { recursive: true });
if (fs.existsSync(outZip)) fs.rmSync(outZip, { force: true });

let fileCount = 0;
let rawBytes = 0;
const folderStats = {};

function copyTree(srcDir, relBase = "") {
  for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const rel = relBase ? `${relBase}/${ent.name}` : ent.name;
    const srcPath = path.join(srcDir, ent.name);
    if (shouldIgnore(rel, ent.isDirectory(), srcPath)) continue;
    const dstPath = path.join(stagingDir, rel);
    if (ent.isDirectory()) {
      fs.mkdirSync(dstPath, { recursive: true });
      copyTree(srcPath, rel);
    } else if (ent.isFile()) {
      fs.mkdirSync(path.dirname(dstPath), { recursive: true });
      fs.copyFileSync(srcPath, dstPath);
      const sz = fs.statSync(srcPath).size;
      fileCount++;
      rawBytes += sz;
      const parts = rel.split("/");
      const k = parts.length >= 3 ? parts.slice(0, 3).join("/") : (parts.length === 2 ? parts.slice(0, 2).join("/") : "(root)");
      if (!folderStats[k]) folderStats[k] = { bytes: 0, count: 0 };
      folderStats[k].bytes += sz;
      folderStats[k].count++;
    }
  }
}

console.log(`[SquareCloud] Empacotando projeto (${withoutDb ? "SEM database/local.db" : "COM database/local.db"})...`);
copyTree(rootDir);
console.log(`[SquareCloud] ${fileCount} arquivos copiados (${(rawBytes / 1048576).toFixed(2)} MB sem compressão).`);

// Otimiza .wav dentro do staging (stereo/44k -> mono/22k) se .venv Python + scipy existir
const pyExe = path.join(rootDir, ".venv", "Scripts", "python.exe");
if (fs.existsSync(pyExe)) {
  const pyCode = [
    "import pathlib, numpy as np",
    "from scipy.io import wavfile",
    "for p in pathlib.Path(r'" + path.join(stagingDir, "public", "assets", "audio").replace(/\\/g, "\\\\") + "').rglob('*.wav'):",
    "    try:",
    "        sr, d = wavfile.read(p)",
    "        if d.ndim > 1: d = d.mean(axis=1).astype(d.dtype)",
    "        if sr > 22050: d = d[::max(1, sr // 22050)]; sr = sr // max(1, sr // 22050)",
    "        wavfile.write(p, sr, d)",
    "    except Exception: pass"
  ].join("\n");
  spawnSync(pyExe, ["-c", pyCode], { stdio: "ignore" });
}
console.log("=== TOP 10 PASTAS NO PACOTE ===");
for (const [k, v] of Object.entries(folderStats).sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 10)) {
  console.log(`  ${k.padEnd(36)} ${(v.bytes / 1048576).toFixed(2).padStart(7)} MB  (${v.count} files)`);
}

if (process.platform === "win32") {
  const res = spawnSync("powershell", [
    "-NoProfile", "-Command",
    `Compress-Archive -Path '${stagingDir}\\*' -DestinationPath '${outZip}' -CompressionLevel Optimal -Force`
  ], { stdio: "inherit" });
  if (res.status !== 0) process.exit(res.status || 1);
} else {
  const res = spawnSync("zip", ["-r", "-q", outZip, "."], { cwd: stagingDir, stdio: "inherit" });
  if (res.status !== 0) process.exit(res.status || 1);
}

fs.rmSync(stagingDir, { recursive: true, force: true });
const zipMb = +(fs.statSync(outZip).size / 1048576).toFixed(2);
console.log(`[SquareCloud] Pacote gerado: ${outZip} (${zipMb} MB)`);
if (zipMb > 100) {
  console.warn(`⚠️ [SquareCloud] ALERTA: O pacote (${zipMb} MB) ultrapassou 100 MB!`);
}
process.exit(0);
