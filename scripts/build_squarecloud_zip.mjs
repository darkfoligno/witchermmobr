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

function shouldIgnore(relPath, isDir) {
  const norm = relPath.replace(/\\/g, "/");
  const base = path.basename(norm);
  const ext = path.extname(base).toLowerCase();

  if (isDir && IGNORE_TOP_DIRS.has(norm.split("/")[0])) return true;
  if (norm === "database/backups" || norm.startsWith("database/backups/")) return true;
  if (norm === ".env" || ext === ".log" || ext === ".bak") return true;
  if (norm.startsWith("public/assets/maps/") && ext === ".jpeg") return true;
  if (norm.startsWith("public/assets/sprites/") && (ext === ".jpeg" || ext === ".jfif" || ext === ".jpg")) return true;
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
    if (shouldIgnore(rel, ent.isDirectory())) continue;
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
  console.warn(`⚠️ [SquareCloud] ALERTA: O pacote (${zipMb} MB) ultrapassou 100 MB! Considere servir mapas apenas em .webp (economiza ~107 MB) ou usar --without-db.`);
}
process.exit(0);
