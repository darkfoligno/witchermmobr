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
  "tests", "test-results", "dist", ".agent"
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

  if (isDir && IGNORE_TOP_DIRS.has(norm.split("/")[0])) return true;
  if (norm === "database/backups" || norm.startsWith("database/backups/")) return true;
  if (norm === "public/assets/icons_raw" || norm.startsWith("public/assets/icons_raw/")) return true;
  if (norm === "public/assets/tilesets/rpgmaker" || norm.startsWith("public/assets/tilesets/rpgmaker/")) return true;
  if (norm === ".env" || ext === ".log" || ext === ".bak") return true;
  if (norm.startsWith("public/assets/maps/") && ext === ".jpeg") return true;
  if (norm.startsWith("public/assets/sprites/")) {
    const sub = norm.slice("public/assets/sprites/".length);
    if (!sub.startsWith("browserquest/") && sub !== "browserquest" && sub !== "gaunter.png") {
      return true;
    }
  }
  if (!isDir && ext === ".png" && (norm.startsWith("public/assets/maps/") || norm.startsWith("public/sprites_padronizados/") || norm.startsWith("public/assets/animations/"))) {
    const webpSibling = absPath.slice(0, -4) + ".webp";
    if (fs.existsSync(webpSibling)) return true;
  }
  if (!isDir && norm.startsWith("public/assets/audio/") && ext === ".wav") {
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
      fileCount++;
      rawBytes += fs.statSync(srcPath).size;
    }
  }
}

console.log(`[SquareCloud] Empacotando projeto (${withoutDb ? "SEM database/local.db" : "COM database/local.db"})...`);
copyTree(rootDir);
console.log(`[SquareCloud] ${fileCount} arquivos copiados (${(rawBytes / 1048576).toFixed(2)} MB sem compressão). Compactando .zip...`);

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
