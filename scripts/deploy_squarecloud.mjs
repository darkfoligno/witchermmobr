import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile(path.join(rootDir, ".env"));

const apiKey = String(process.env.SQUARECLOUD_API_KEY || "").trim();
const appId = String(process.env.SQUARECLOUD_APP_ID || "").trim();
if (!apiKey || !appId) {
  console.error("[SquareCloud] SQUARECLOUD_API_KEY ou SQUARECLOUD_APP_ID ausente no .env.");
  process.exit(1);
}

const distDir = path.join(rootDir, "dist");
const stagingDir = path.join(distDir, ".staging_patch");
const patchZip = path.join(distDir, "patch-squarecloud.zip");

if (fs.existsSync(stagingDir)) fs.rmSync(stagingDir, { recursive: true, force: true });
fs.mkdirSync(stagingDir, { recursive: true });
if (fs.existsSync(patchZip)) fs.rmSync(patchZip, { force: true });

let fileCount = 0;
function copyFiltered(srcRel, filterFn = null) {
  const srcFull = path.join(rootDir, srcRel);
  if (!fs.existsSync(srcFull)) return;
  const st = fs.statSync(srcFull);
  if (st.isFile()) {
    const dst = path.join(stagingDir, srcRel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(srcFull, dst);
    fileCount++;
    return;
  }
  for (const ent of fs.readdirSync(srcFull, { withFileTypes: true })) {
    const childRel = `${srcRel}/${ent.name}`;
    if (ent.name === "__pycache__" || ent.name.endsWith(".pyc") || ent.name.endsWith(".bak") || ent.name === "tools") continue;
    if (filterFn && !filterFn(childRel, ent.isDirectory())) continue;
    if (ent.isDirectory()) copyFiltered(childRel, filterFn);
    else if (ent.isFile()) {
      const dst = path.join(stagingDir, childRel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(path.join(rootDir, childRel), dst);
      fileCount++;
    }
  }
}

// Compacta APENAS código + animações leves .webp (nunca database/local.db nem 60FPS_*/png/jpeg)
copyFiltered("src");
copyFiltered("public/js");
copyFiltered("public/css");
copyFiltered("public/index.html");
copyFiltered("public/admin.html");
copyFiltered("public/robots.txt");
copyFiltered("public/sitemap.xml");
copyFiltered("public/manifest.webmanifest");
copyFiltered("public/assets/animations", (rel, isDir) => {
  if (isDir) {
    return (
      rel === "public/assets/animations/vfx" ||
      rel.startsWith("public/assets/animations/vfx/") ||
      rel === "public/assets/animations/aw_vfx" ||
      rel === "public/assets/animations/larchrow-16x16-effects-projectiles" ||
      rel === "public/assets/animations/larchrow-16x16-effects-projectiles/Spritesheet" ||
      rel === "public/assets/animations/larchrow-16x16-effects-projectiles/Spritesheet/per_effect"
    );
  }
  const name = path.posix.basename(rel);
  if (name === "manifest.json" || name === "pvfx_catalog.json" || name === "animation_index.json") return true;
  if (rel.startsWith("public/assets/animations/larchrow-16x16-effects-projectiles/Spritesheet/per_effect/") && name.endsWith("_3x.png")) return true;
  return name.endsWith(".webp") && !name.startsWith("60FPS_");
});
copyFiltered("public/assets/weapons", (rel, isDir) => {
  if (isDir) return false;
  const name = path.posix.basename(rel);
  return name === "weapons_manifest.json" || name.endsWith(".webp");
});
copyFiltered("public/assets/weather", (rel, isDir) => {
  if (isDir) return false;
  const name = path.posix.basename(rel);
  return name === "weather_manifest.json" || name.endsWith(".webp");
});
copyFiltered("public/assets/tilesets/browserquest/tilesheet_32.webp");
copyFiltered("package.json");
copyFiltered("scripts/backup_json.mjs");

// Suporte opcional a --extra-files <relPath...> (proibido database/local.db)
const extraIdx = process.argv.indexOf("--extra-files");
if (extraIdx !== -1) {
  for (const extraRel of process.argv.slice(extraIdx + 1)) {
    if (extraRel.startsWith("-")) break;
    const norm = extraRel.replace(/\\/g, "/").replace(/^\/+/, "");
    if (norm.includes("local.db")) {
      console.error("[SquareCloud] PROIBIDO incluir local.db no patch!");
      process.exit(1);
    }
    copyFiltered(norm);
  }
}

if (process.platform === "win32") {
  const res = spawnSync("powershell", [
    "-NoProfile", "-Command",
    `Compress-Archive -Path '${stagingDir}\\*' -DestinationPath '${patchZip}' -CompressionLevel Optimal -Force`
  ], { stdio: "inherit" });
  if (res.status !== 0) process.exit(res.status || 1);
} else {
  const res = spawnSync("zip", ["-r", "-q", patchZip, "."], { cwd: stagingDir, stdio: "inherit" });
  if (res.status !== 0) process.exit(res.status || 1);
}
fs.rmSync(stagingDir, { recursive: true, force: true });

const patchBytes = fs.readFileSync(patchZip);
const patchMb = (patchBytes.byteLength / 1048576).toFixed(2);
console.log(`[SquareCloud] Patch de código gerado: ${fileCount} arquivos (${patchMb} MB). Enviando commit...`);

const form = new FormData();
form.append("file", new Blob([patchBytes], { type: "application/zip" }), "patch-squarecloud.zip");

const commitRes = await fetch(`https://api.squarecloud.app/v2/apps/${appId}/commit`, {
  method: "POST",
  headers: { Authorization: apiKey },
  body: form
});
const commitJson = await commitRes.json().catch(() => ({}));
console.log(`[SquareCloud] Commit HTTP ${commitRes.status}:`, JSON.stringify(commitJson));
if (!commitRes.ok || commitJson.status === "error") {
  process.exit(1);
}

console.log("[SquareCloud] Reiniciando aplicação...");
const restartRes = await fetch(`https://api.squarecloud.app/v2/apps/${appId}/restart`, {
  method: "POST",
  headers: { Authorization: apiKey }
});
const restartJson = await restartRes.json().catch(() => ({}));
console.log(`[SquareCloud] Restart HTTP ${restartRes.status}:`, JSON.stringify(restartJson));

for (let i = 1; i <= 12; i++) {
  await new Promise((r) => setTimeout(r, 2500));
  const stRes = await fetch(`https://api.squarecloud.app/v2/apps/${appId}/status`, {
    headers: { Authorization: apiKey }
  });
  const stJson = await stRes.json().catch(() => ({}));
  const running = Boolean(stJson?.response?.running);
  const statusStr = stJson?.response?.status || "?";
  console.log(`[SquareCloud] Status (${i}/12): running=${running} status=${statusStr} ram=${stJson?.response?.ram || "?"}`);
  if (running) {
    console.log("[SquareCloud] Aplicação ONLINE e atualizada com sucesso!");
    process.exit(0);
  }
}

console.error("[SquareCloud] Timeout aguardando running: true.");
process.exit(1);
