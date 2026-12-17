import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "../db/client.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "../..");

function sha256Hex(data) {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key, msg) {
  return crypto.createHmac("sha256", key).update(msg).digest();
}

export function getR2Config() {
  const accountId = (process.env.R2_ACCOUNT_ID || "").trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();
  const bucket = (process.env.R2_BUCKET || "").trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || "").trim().replace(/\/+$/, "");

  const enabled = Boolean(accountId && accessKeyId && secretAccessKey && bucket && publicUrl);
  return { enabled, accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}

export function isR2Enabled() {
  return getR2Config().enabled;
}

export function getStorageStatus() {
  const cfg = getR2Config();
  if (cfg.enabled) {
    return {
      mode: "r2",
      persistent: true,
      publicUrl: cfg.publicUrl,
      warning: null
    };
  }
  const isLocalDbMode = String(process.env.DB_MODE || "").trim().toLowerCase() === "local";
  if (isLocalDbMode) {
    return {
      mode: "local",
      persistent: true,
      publicUrl: null,
      warning: null
    };
  }
  return {
    mode: "local",
    persistent: false,
    publicUrl: null,
    warning: "uploads não persistem em produção"
  };
}

let bootWarningLogged = false;
export function logStorageBootStatus() {
  if (bootWarningLogged) return;
  bootWarningLogged = true;
  const st = getStorageStatus();
  if (st.mode === "r2") {
    console.log(`[MediaStorage] Cloudflare R2 ativo (${st.publicUrl}).`);
  } else if (st.persistent) {
    console.log("[MediaStorage] Storage local persistente ativo (DB_MODE=local).");
  } else {
    console.warn("⚠️ [MediaStorage] Cloudflare R2 não configurado (R2_* ausentes): usando disco local — uploads não persistem em produção.");
  }
}

/**
 * Assina e envia objeto para Cloudflare R2 usando AWS Signature V4 (zero dependências externas).
 */
async function uploadToR2(objectKey, buffer, contentType) {
  const cfg = getR2Config();
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const cleanKey = String(objectKey).replace(/^\/+/, "");
  const canonicalUri = `/${cfg.bucket}/${cleanKey.split("/").map(encodeURIComponent).join("/")}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = "auto";
  const service = "s3";

  const payloadHash = sha256Hex(buffer);
  const canonicalHeaders =
    `content-type:${contentType}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";

  const canonicalRequest = [
    "PUT",
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest)
  ].join("\n");

  const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  const authHeader = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const url = `https://${host}${canonicalUri}`;

  const res = await fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      Authorization: authHeader
    },
    body: buffer
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Falha ao enviar para Cloudflare R2 (HTTP ${res.status}): ${errText.slice(0, 200)}`);
  }

  return {
    storage: "r2",
    url: `${cfg.publicUrl}/${cleanKey}`,
    key: cleanKey
  };
}

/**
 * Remove objeto do Cloudflare R2 via AWS Signature V4 (usado para retenção de backups).
 */
export async function deleteFromR2(objectKey) {
  const cfg = getR2Config();
  if (!cfg.enabled) return false;
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const cleanKey = String(objectKey).replace(/^\/+/, "");
  const canonicalUri = `/${cfg.bucket}/${cleanKey.split("/").map(encodeURIComponent).join("/")}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = "auto";
  const service = "s3";

  const payloadHash = sha256Hex("");
  const canonicalHeaders =
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";

  const canonicalRequest = ["DELETE", canonicalUri, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, credentialScope, sha256Hex(canonicalRequest)].join("\n");

  const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  const res = await fetch(`https://${host}${canonicalUri}`, {
    method: "DELETE",
    headers: {
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
    }
  });
  return res.ok || res.status === 404;
}

/**
 * Fase 2.5 (Item E): Envia backup JSON para Cloudflare R2 e mantém apenas os últimos `maxKeep` (padrão 7).
 */
export async function uploadBackupToR2(filename, jsonString, maxKeep = 7) {
  const objectKey = `backups/${path.basename(filename)}`;
  const uploaded = await uploadToR2(objectKey, Buffer.from(jsonString, "utf8"), "application/json");

  let history = [];
  try {
    const prev = await db.execute({ sql: "SELECT meta FROM scheduler_runs WHERE job_key = 'r2_backups' LIMIT 1", args: [] });
    if (prev.rows[0]?.meta) history = JSON.parse(prev.rows[0].meta);
  } catch {}
  if (!Array.isArray(history)) history = [];
  history.unshift(objectKey);

  const toDelete = history.slice(maxKeep);
  const kept = history.slice(0, maxKeep);
  for (const oldKey of toDelete) {
    await deleteFromR2(oldKey).catch(() => {});
  }

  await db.execute({
    sql: `INSERT INTO scheduler_runs (job_key, last_run_at, meta) VALUES ('r2_backups', ?, ?)
          ON CONFLICT(job_key) DO UPDATE SET last_run_at = excluded.last_run_at, meta = excluded.meta`,
    args: [new Date().toISOString(), JSON.stringify(kept)]
  }).catch(() => {});

  return { ...uploaded, retainedCount: kept.length, prunedCount: toDelete.length };
}

const LEGACY_RPGM_PREFIXES = ["!$", "!door", "!gate", "!chest", "!crystal"];
const LEGACY_ORPHAN_KEYS = new Set([
  "enemies",
  "enemies_removebg_preview",
  "enemysprite2sheet2_p1",
  "porcoeoutrosanimais",
  "rat-charset"
]);

function isLegacyRpgMakerAsset(value) {
  const base = path.basename(String(value || "").trim()).toLowerCase();
  if (!base) return false;
  const baseNoExt = base.replace(/\.[^./\\]+$/, "");
  if (LEGACY_ORPHAN_KEYS.has(baseNoExt)) return true;
  if (LEGACY_RPGM_PREFIXES.some((prefix) => base.startsWith(prefix))) return true;
  if (/^animal_(?:[0-9]|1[0-2])(?:\.[^.]+)?$/i.test(base)) return true;
  return false;
}

async function getReferencedMediaTokens() {
  const tokens = new Set();
  const add = (val) => {
    const s = String(val || "").trim().toLowerCase();
    if (!s) return;
    tokens.add(s);
    const base = path.basename(s.split("?")[0]).replace(/\.[^./\\]+$/, "");
    if (base) tokens.add(base);
  };
  try {
    const [mRes, nRes, iRes, sRes, hRes, skRes, mapRes] = await Promise.all([
      db.execute("SELECT sprite_key, icon_url FROM monsters"),
      db.execute("SELECT sprite, avatar_url FROM npcs"),
      db.execute("SELECT icon, icon_url FROM items"),
      db.execute("SELECT icon, icon_url FROM skills"),
      db.execute("SELECT sprite_key, sprite_url, portrait_url FROM hero_classes"),
      db.execute("SELECT sprite_key FROM skin_catalog WHERE COALESCE(is_active, 1) = 1").catch(() => ({ rows: [] })),
      db.execute("SELECT published_data, draft_data FROM maps")
    ]);
    for (const r of mRes.rows) { add(r.sprite_key); add(r.icon_url); }
    for (const r of nRes.rows) { add(r.sprite); add(r.avatar_url); }
    for (const r of iRes.rows) { add(r.icon); add(r.icon_url); }
    for (const r of sRes.rows) { add(r.icon); add(r.icon_url); }
    for (const r of hRes.rows) { add(r.sprite_key); add(r.sprite_url); add(r.portrait_url); }
    for (const r of skRes.rows) { add(r.sprite_key); }
    for (const r of mapRes.rows) {
      const raw = r.published_data || r.draft_data;
      if (!raw) continue;
      try {
        const d = JSON.parse(raw);
        add(d.bgImage); add(d.imageUrl);
        if (Array.isArray(d.npcs)) d.npcs.forEach((n) => { add(n?.sprite); add(n?.avatar_url); });
      } catch {}
    }
  } catch (_) {}
  return tokens;
}

function isReferencedInDb(row, refTokens) {
  if (!refTokens || refTokens.size === 0) return true;
  const k = String(row.key || "").trim().toLowerCase();
  const u = String(row.url || "").trim().toLowerCase();
  const baseUrl = path.basename(u.split("?")[0]).replace(/\.[^./\\]+$/, "");
  return refTokens.has(k) || refTokens.has(u) || (baseUrl && refTokens.has(baseUrl));
}

function mediaFileExistsOnDisk(relUrl) {
  const rel = String(relUrl || "").replace(/^\/+/, "").split("?")[0];
  if (!rel) return false;
  if (fs.existsSync(path.join(rootDir, "public", rel))) return true;
  const webpRel = rel.replace(/\.[^./\\]+$/, ".webp");
  if (webpRel !== rel && fs.existsSync(path.join(rootDir, "public", webpRel))) return true;
  if (rel.startsWith("assets/sprites/")) {
    const base = path.basename(rel).replace(/\.[^./\\]+$/, "");
    if (
      fs.existsSync(path.join(rootDir, "public", "sprites_padronizados", `${base}.webp`)) ||
      fs.existsSync(path.join(rootDir, "public", "sprites_padronizados", `${base}.png`))
    ) {
      return true;
    }
  }
  if (rel.startsWith("assets/uploads/")) {
    const base = path.basename(rel).replace(/\.[^./\\]+$/, "");
    if (
      fs.existsSync(path.join(rootDir, "public", "assets", "maps", `${base}.webp`)) ||
      fs.existsSync(path.join(rootDir, "public", "sprites_padronizados", `${base}.webp`))
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Fase 3.5 (Item I): Reconcilia media_manifest no boot com o disco local/Git,
 * marcando entradas sem arquivo como status='missing' (NUNCA apaga registros).
 */
export async function reconcileMediaManifest() {
  try {
    const res = await db.execute("SELECT id, key, url, storage, status FROM media_manifest");
    const refTokens = await getReferencedMediaTokens();
    let markedMissing = 0;
    let markedOk = 0;
    for (const row of res.rows) {
      if (row.storage === "r2") continue;
      const ignoredLegacy = isLegacyRpgMakerAsset(row.key) || isLegacyRpgMakerAsset(row.url);
      const existsOnDisk = mediaFileExistsOnDisk(row.url);
      const unreferencedOrphan = !existsOnDisk && !isReferencedInDb(row, refTokens);
      const exists = ignoredLegacy || existsOnDisk || unreferencedOrphan;
      const nextStatus = exists ? "ok" : "missing";
      if (row.status !== nextStatus) {
        await db.execute({
          sql: "UPDATE media_manifest SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          args: [nextStatus, row.id]
        });
      }
      if (!exists) markedMissing++;
      else markedOk++;
    }
    if (markedMissing > 0) {
      console.warn(`[MediaStorage] Reconciliação no boot: ${markedMissing} entrada(s) marcada(s) como 'missing' em media_manifest.`);
    }
    return { checked: res.rows.length, ok: markedOk, missing: markedMissing };
  } catch (err) {
    console.warn("[MediaStorage] Aviso na reconciliação de media_manifest:", err.message);
    return { checked: 0, ok: 0, missing: 0 };
  }
}

export async function listMissingMediaManifest() {
  const res = await db.execute("SELECT id, key, category, url, storage, status, updated_at FROM media_manifest WHERE status = 'missing' ORDER BY key ASC");
  const rows = res.rows || [];
  if (rows.length === 0) return [];
  const refTokens = await getReferencedMediaTokens();
  return rows.filter((row) =>
    !isLegacyRpgMakerAsset(row.key) &&
    !isLegacyRpgMakerAsset(row.url) &&
    !mediaFileExistsOnDisk(row.url) &&
    isReferencedInDb(row, refTokens)
  );
}

/**
 * Salva um arquivo de mídia enviado pelo /admin.
 * - Com R2_* configurado: envia ao R2 e retorna URL pública direta de R2_PUBLIC_URL.
 * - Sem R2_*: salva em public/assets/<subdir>/<filename> (apenas desenvolvimento) com aviso.
 */
export async function saveUploadedMedia({ subdir, filename, buffer, contentType = "application/octet-stream" }) {
  const safeSubdir = String(subdir || "uploads").replace(/[^a-zA-Z0-9_/-]/g, "").replace(/^\/+|\/+$/g, "");
  const safeName = path.basename(String(filename));

  if (isR2Enabled()) {
    const objectKey = `${safeSubdir}/${safeName}`;
    return await uploadToR2(objectKey, buffer, contentType);
  }

  const targetDir = path.join(rootDir, "public", "assets", safeSubdir);
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
  const targetPath = path.join(targetDir, safeName);
  const tmpPath = `${targetPath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, targetPath);

  return {
    storage: "local",
    url: `/assets/${safeSubdir}/${safeName}`,
    localPath: targetPath,
    warning: "uploads não persistem em produção"
  };
}

/**
 * Registra/atualiza entrada no manifesto persistente do banco (media_manifest).
 */
export async function upsertMediaManifest({ key, category, url, storage = "local", width = null, height = null, frameWidth = null, frameHeight = null }) {
  const id = `mm_${category}_${key}`;
  await db.execute({
    sql: `INSERT INTO media_manifest (id, key, category, url, storage, width, height, frame_width, frame_height, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(key) DO UPDATE SET
            category = excluded.category,
            url = excluded.url,
            storage = excluded.storage,
            width = COALESCE(excluded.width, media_manifest.width),
            height = COALESCE(excluded.height, media_manifest.height),
            frame_width = COALESCE(excluded.frame_width, media_manifest.frame_width),
            frame_height = COALESCE(excluded.frame_height, media_manifest.frame_height),
            updated_at = CURRENT_TIMESTAMP`,
    args: [id, key, category, url, storage, width, height, frameWidth, frameHeight]
  });
}

export async function deleteMediaManifest(key) {
  await db.execute({
    sql: "DELETE FROM media_manifest WHERE key = ? OR id = ?",
    args: [key, `mm_spritesheet_${key}`]
  });
}

export async function listMediaManifest(category = null) {
  if (category) {
    const res = await db.execute({
      sql: "SELECT * FROM media_manifest WHERE category = ? ORDER BY key ASC",
      args: [category]
    });
    return res.rows;
  }
  const res = await db.execute("SELECT * FROM media_manifest ORDER BY category ASC, key ASC");
  return res.rows;
}
