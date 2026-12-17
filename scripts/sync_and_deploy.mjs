import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";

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
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function runStep(cmd, args, label) {
  console.log(`\n[Deploy] Executando: ${label} (${cmd} ${args.join(" ")})`);
  const res = spawnSync(cmd, args, {
    cwd: rootDir,
    env: process.env,
    stdio: "inherit",
    shell: false
  });
  if (res.error) {
    console.error(`[Deploy] Erro ao iniciar ${label}:`, res.error.message);
    process.exit(1);
  }
  if (res.status !== 0) {
    console.error(`[Deploy] Falha em ${label} (exit code ${res.status}). Abortando.`);
    process.exit(res.status || 1);
  }
}

loadEnvFile(path.join(rootDir, ".env"));

const tursoUrl = String(process.env.TURSO_DATABASE_URL || "").trim();
const tursoToken = String(process.env.TURSO_AUTH_TOKEN || "").trim();
let localDbChanged = process.env.FORCE_TURSO_SYNC === "1";
if (!localDbChanged) {
  try {
    const st = execFileSync("git", ["status", "--porcelain", "database/local.db"], { cwd: rootDir, encoding: "utf8" });
    localDbChanged = Boolean(String(st || "").trim());
  } catch {}
}

if (tursoUrl && tursoToken && localDbChanged) {
  runStep(process.execPath, [path.join(rootDir, "scripts", "pull_turso_newer_maps.mjs")], "Preservar Mapas Mais Novos do Turso");
  runStep(process.execPath, [path.join(rootDir, "scripts", "push_local_to_turso.mjs")], "Sync Turso");
} else if (!localDbChanged) {
  console.log("[Deploy] Modo econômico: database/local.db sem alterações locais — pulando sync completo do Turso.");
} else {
  console.log("[Deploy] TURSO_DATABASE_URL ou TURSO_AUTH_TOKEN ausentes no .env — pulando sync Turso.");
}

runStep("git", ["add", "."], "Git Add");

const statusOut = execFileSync("git", ["status", "--porcelain"], {
  cwd: rootDir,
  encoding: "utf8"
}).trim();

if (!statusOut) {
  console.log("[Deploy] Nenhuma alteração pendente no Git para commit/push.");
  process.exit(0);
}

const commitMsg = process.argv.slice(2).join(" ").trim() || "Atualizacao automatica Witcher MMO";
runStep("git", ["commit", "-m", commitMsg], "Git Commit");
runStep("git", ["push", "origin", "main"], "Git Push");
console.log("\n[Deploy] Sincronização Turso + Git Push concluídos com sucesso!");
