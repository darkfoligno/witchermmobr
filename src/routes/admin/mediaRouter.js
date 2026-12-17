import fs from "fs";
import path from "path";
import { db } from "../../db/client.js";
import {
  saveUploadedMedia,
  upsertMediaManifest,
  deleteMediaManifest,
  deleteFromR2,
  listMediaManifest,
  listMissingMediaManifest,
  getStorageStatus
} from "../../storage/mediaStorage.js";
import { validateBase64Upload, sanitizeSafeKey, safeResolveInside } from "../../security/uploadValidator.js";

let manifestWriteChain = Promise.resolve();
function withManifestLock(fn) {
  const next = manifestWriteChain.catch(() => {}).then(fn);
  manifestWriteChain = next.catch(() => {});
  return next;
}

function readImageDimensions(filePath) {
  try {
    const fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(32);
    const bytesRead = fs.readSync(fd, buf, 0, 32, 0);
    fs.closeSync(fd);
    if (bytesRead >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { totalW: buf.readUInt32BE(16), totalH: buf.readUInt32BE(20) };
    }
    if (bytesRead >= 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
      const chunk = buf.toString("ascii", 12, 16);
      if (chunk === "VP8X" && bytesRead >= 30) {
        const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return { totalW: w, totalH: h };
      }
      if (chunk === "VP8L" && bytesRead >= 25) {
        const b1 = buf[21], b2 = buf[22], b3 = buf[23], b4 = buf[24];
        const w = 1 + (((b2 & 0x3f) << 8) | b1);
        const h = 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
        return { totalW: w, totalH: h };
      }
      if (chunk === "VP8 " && bytesRead >= 30) {
        const w = buf.readUInt16LE(26) & 0x3fff;
        const h = buf.readUInt16LE(28) & 0x3fff;
        return { totalW: w, totalH: h };
      }
    }
  } catch (_) {}
  return { totalW: 128, totalH: 192 };
}

function dedupeMediaFiles(files) {
  const byKey = new Map();
  for (const f of files) {
    if (!/\.(png|webp)$/i.test(f)) continue;
    const key = f.replace(/\.(png|webp)$/i, "");
    const existing = byKey.get(key);
    if (!existing || f.toLowerCase().endsWith(".webp")) {
      byKey.set(key, f);
    }
  }
  return Array.from(byKey.entries());
}

export function registerMediaRoutes(router, { checkAdminAuth, rootDir }) {
  // Fase 3.5 (Item I): Lista entradas marcadas como 'missing' em media_manifest
  router.get("/media-manifest/missing", checkAdminAuth, async (_req, res) => {
    try {
      const missing = await listMissingMediaManifest();
      res.json({ ok: true, count: missing.length, missing });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });


  // Fase 2 (Item 2.10 & 2.7): Status de storage (R2 vs local) e download de backup JSON completo
  router.get("/storage-status", checkAdminAuth, (_req, res) => {
    res.json({ ok: true, ...getStorageStatus() });
  });


  // 11. GERENCIADOR DE SPRITES (IMPORTADOR & PREVIEW 4-DIREÇÕES)
  router.get("/sprites", checkAdminAuth, async (req, res) => {
    try {
      const spritesDir = path.join(rootDir, "public", "sprites_padronizados");
      const manifestPath = path.join(spritesDir, "sprites_manifest.json");
      let manifest = {};
      if (fs.existsSync(manifestPath)) {
        try { manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")); } catch(e) {}
      }
      
      const spriteList = [];
      const rawFiles = fs.existsSync(spritesDir) ? fs.readdirSync(spritesDir) : [];
      const files = dedupeMediaFiles(rawFiles);
      
      for (const [key, f] of files) {
        if (manifest[key]) {
          spriteList.push({
            ...manifest[key],
            filename: f,
            frame_w: manifest[key].frameWidth,
            frame_h: manifest[key].frameHeight
          });
        } else {
          const { totalW, totalH } = readImageDimensions(path.join(spritesDir, f));
          const cols = (totalW / 3 === totalH / 4) ? 3 : 4;
          const rows = 4;
          const frameWidth = Math.floor(totalW / cols);
          const frameHeight = Math.floor(totalH / rows);
          spriteList.push({
            key,
            filename: f,
            url: `/sprites_padronizados/${f}`,
            cols,
            rows,
            frame_w: frameWidth,
            frame_h: frameHeight,
            frameWidth,
            frameHeight,
            pattern: cols === 3 ? "3x4" : "4x4",
            scale: 1.0,
            category: "monster",
            totalW,
            totalH
          });
        }
      }

      // Adiciona character sheets de RPG Maker de /assets/characters/
      const charsDir = path.join(rootDir, "public", "assets", "characters");
      if (fs.existsSync(charsDir)) {
        const charFiles = dedupeMediaFiles(fs.readdirSync(charsDir).filter(f => !f.startsWith("!")));
        charFiles.forEach(([key, f]) => {
          try {
            const { totalW, totalH } = readImageDimensions(path.join(charsDir, f));
            let frame_w = 48;
            let frame_h = 48;
            let charsCount = 8;
            let sheetType = "rpgmaker_8chars";

            if (f.startsWith("$") || (totalW <= 384 && totalH <= 384 && totalW / 3 === totalH / 4)) {
              frame_w = Math.round(totalW / 3);
              frame_h = Math.round(totalH / 4);
              charsCount = 1;
              sheetType = "single_3x4";
            } else if (totalW === 576 && totalH === 384) {
              frame_w = 48;
              frame_h = 48;
              charsCount = 8;
              sheetType = "rpgmaker_8chars";
            } else if (totalW === 384 && totalH === 256) {
              frame_w = 32;
              frame_h = 32;
              charsCount = 8;
              sheetType = "rpgmaker_8chars";
            } else {
              frame_w = Math.round(totalW / 12);
              frame_h = Math.round(totalH / 8);
              charsCount = 8;
              sheetType = "rpgmaker_8chars";
            }

            spriteList.push({
              key,
              filename: f,
              url: `/assets/characters/${f}`,
              frame_w,
              frame_h,
              frameWidth: frame_w,
              frameHeight: frame_h,
              rows: 4,
              cols: 3,
              total_w: totalW,
              total_h: totalH,
              totalW,
              totalH,
              pattern: "3x4",
              type: sheetType,
              characters_count: charsCount
            });
          } catch (e) {}
        });
      }

      // Fase 2 (Item 2.10): Mescla entradas persistidas no manifesto do banco (media_manifest) — nunca depende só do disco efêmero
      const dbManifest = await listMediaManifest("spritesheet").catch(() => []);
      const existingKeys = new Set(spriteList.map((s) => s.key));
      for (const row of dbManifest) {
        if (existingKeys.has(row.key)) {
          // Se estiver no R2, prioriza URL pública direta de R2_PUBLIC_URL
          if (row.storage === "r2" && row.url) {
            const match = spriteList.find((s) => s.key === row.key);
            if (match) match.url = row.url;
          }
          continue;
        }
        spriteList.push({
          key: row.key,
          filename: `${row.key}.png`,
          url: row.url,
          storage: row.storage,
          frame_w: row.frame_width || 32,
          frame_h: row.frame_height || 48,
          frameWidth: row.frame_width || 32,
          frameHeight: row.frame_height || 48,
          total_w: row.width || 128,
          total_h: row.height || 192,
          totalW: row.width || 128,
          totalH: row.height || 192,
          rows: 4,
          cols: 4,
          pattern: "4x4"
        });
      }

      res.json(spriteList);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/sprites/upload", checkAdminAuth, async (req, res) => {
    try {
      let { key, base64Data, cols, rows, frame_w, frame_h, pattern, scale, category } = req.body;
      if (!key || !base64Data) {
        return res.status(400).json({ ok: false, error: "Chave do sprite e dados base64 são obrigatórios." });
      }

      const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 8 * 1024 * 1024 });
      if (!upCheck.ok) {
        return res.status(400).json({ ok: false, error: upCheck.error });
      }
      const cleanKey = sanitizeSafeKey(key, "sprite");
      const buffer = upCheck.buffer;

      let totalW = 128;
      let totalH = 192;
      try {
        if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
          totalW = buffer.readUInt32BE(16);
          totalH = buffer.readUInt32BE(20);
        }
      } catch(e) {}

      // Detecção inteligente de padrão RPG Maker
      const ratio = totalW / totalH;
      if (!cols && !pattern) {
        if (Math.abs(ratio - 1.5) < 0.08 || (totalW === 384 && totalH === 256) || (totalW === 576 && totalH === 384)) {
          // Folha com 8 personagens (12 colunas x 8 linhas)
          cols = 12;
          rows = 8;
          pattern = "8chars_12x8";
        } else if (Math.abs(ratio - 0.75) < 0.08 || (totalW === 96 && totalH === 128) || (totalW === 144 && totalH === 192)) {
          // Personagem único VX Ace / MV (3 colunas x 4 linhas)
          cols = 3;
          rows = 4;
          pattern = "3x4";
        } else if (totalW === 128 && totalH === 192) {
          // Padrão 4x4
          cols = 4;
          rows = 4;
          pattern = "4x4";
        }
      }

      cols = Number(cols) || (pattern === "3x4" ? 3 : (pattern === "8chars_12x8" ? 12 : 4));
      rows = Number(rows) || (pattern === "8chars_12x8" ? 8 : 4);
      if (!Number.isInteger(cols) || cols < 1 || cols > 64 || !Number.isInteger(rows) || rows < 1 || rows > 64) {
        return res.status(400).json({ ok: false, error: "cols e rows devem ser inteiros entre 1 e 64." });
      }
      const frameWidth = frame_w !== undefined ? Number(frame_w) : Math.floor(totalW / cols);
      const frameHeight = frame_h !== undefined ? Number(frame_h) : Math.floor(totalH / rows);
      if (!Number.isFinite(frameWidth) || frameWidth < 1 || !Number.isFinite(frameHeight) || frameHeight < 1) {
        return res.status(400).json({ ok: false, error: "Dimensões do frame (frameWidth/frameHeight) devem ser >= 1." });
      }
      pattern = pattern || (cols === 3 ? "3x4" : (cols === 12 ? "8chars_12x8" : "4x4"));
      scale = Number(scale) || 1.0;
      category = category || "hero";

      const spritesDir = path.join(rootDir, "public", "sprites_padronizados");
      if (!fs.existsSync(spritesDir)) fs.mkdirSync(spritesDir, { recursive: true });

      const filePath = safeResolveInside(spritesDir, `${cleanKey}.png`);
      if (!filePath) return res.status(400).json({ ok: false, error: "Chave de sprite inválida." });
      fs.writeFileSync(filePath, buffer);

      const metadata = {
        key: cleanKey,
        url: `/sprites_padronizados/${cleanKey}.png`,
        cols,
        rows,
        frameWidth,
        frameHeight,
        pattern,
        scale,
        category,
        totalW,
        totalH,
        updatedAt: new Date().toISOString()
      };

      const manifestPath = path.join(spritesDir, "sprites_manifest.json");
      const manifestOk = await withManifestLock(async () => {
        let manifest = {};
        if (fs.existsSync(manifestPath)) {
          try {
            manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
            if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
              throw new Error("Manifesto inválido");
            }
          } catch {
            return false;
          }
        }
        manifest[cleanKey] = metadata;
        const tmpManifest = `${manifestPath}.${Date.now()}.tmp`;
        fs.writeFileSync(tmpManifest, JSON.stringify(manifest, null, 2), "utf8");
        fs.renameSync(tmpManifest, manifestPath);
        return true;
      });
      if (!manifestOk) {
        return res.status(500).json({ ok: false, error: "sprites_manifest.json corrompido; operação abortada para evitar perda de dados." });
      }

      // Fase 2 (Item 2.10): Não grava mais na tabela `assets`; envia para R2 (se configurado) ou local e registra em media_manifest
      const uploaded = await saveUploadedMedia({
        subdir: "sprites",
        filename: `${cleanKey}.png`,
        buffer,
        contentType: "image/png"
      });
      await upsertMediaManifest({
        key: cleanKey,
        category: "spritesheet",
        url: uploaded.storage === "r2" ? uploaded.url : `/sprites_padronizados/${cleanKey}.png`,
        storage: uploaded.storage,
        width: totalW,
        height: totalH,
        frameWidth,
        frameHeight
      });

      res.json({
        ok: true,
        key: cleanKey,
        url: uploaded.storage === "r2" ? uploaded.url : `/sprites_padronizados/${cleanKey}.png`,
        storage: uploaded.storage,
        warning: uploaded.warning || null,
        metadata,
        message: `Sprite '${cleanKey}' salvo com sucesso! (${pattern}, ${frameWidth}x${frameHeight} px, Escala ${scale}x)`
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 11.6 EXCLUIR SPRITE (DELETE /sprites/:key) — Blindado contra path traversal e referências ativas (409)
  router.delete("/sprites/:key", checkAdminAuth, async (req, res) => {
    try {
      const rawKey = req.params.key;
      if (!rawKey || rawKey.includes("..") || rawKey.includes("/") || rawKey.includes("\\")) {
        return res.status(400).json({ ok: false, error: "Chave de sprite inválida." });
      }
      const cleanKey = sanitizeSafeKey(rawKey, "");
      if (!cleanKey) return res.status(400).json({ ok: false, error: "Chave do sprite inválida." });

      // Bloqueia com 409 Conflict se o sprite estiver referenciado em monsters, hero_classes, npcs ou bestiary
      const [monRefs, heroRefs, npcRefs, bestRefs] = await Promise.all([
        db.execute({ sql: "SELECT id, name FROM monsters WHERE sprite_key = ?", args: [cleanKey] }),
        db.execute({ sql: "SELECT id, name FROM hero_classes WHERE sprite_key = ?", args: [cleanKey] }),
        db.execute({ sql: "SELECT id, name FROM npcs WHERE sprite = ?", args: [cleanKey] }),
        db.execute({ sql: "SELECT id, name FROM bestiary WHERE sprite = ?", args: [cleanKey] })
      ]);

      const references = [
        ...monRefs.rows.map(r => ({ table: "monsters", id: r.id, name: r.name })),
        ...heroRefs.rows.map(r => ({ table: "hero_classes", id: r.id, name: r.name })),
        ...npcRefs.rows.map(r => ({ table: "npcs", id: r.id, name: r.name })),
        ...bestRefs.rows.map(r => ({ table: "bestiary", id: r.id, name: r.name }))
      ];

      if (references.length > 0) {
        return res.status(409).json({
          ok: false,
          error: `Sprite '${cleanKey}' está em uso por ${references.length} registro(s) e não pode ser excluído.`,
          references
        });
      }

      // Consulta media_manifest antes de apagar para remover arquivo local ou objeto R2
      let manifestRow = null;
      try {
        const mRes = await db.execute({
          sql: "SELECT key, url, storage FROM media_manifest WHERE key = ? OR id = ? LIMIT 1",
          args: [cleanKey, `mm_spritesheet_${cleanKey}`]
        });
        manifestRow = mRes.rows[0] || null;
      } catch {}

      const spritesDir = path.join(rootDir, "public", "sprites_padronizados");
      const assetsSpritesDir = path.join(rootDir, "public", "assets", "sprites");
      const publicDir = path.join(rootDir, "public");

      const candidatePaths = [
        safeResolveInside(spritesDir, `${cleanKey}.png`),
        safeResolveInside(spritesDir, `${cleanKey}.webp`),
        safeResolveInside(assetsSpritesDir, `${cleanKey}.png`),
        safeResolveInside(assetsSpritesDir, `${cleanKey}.webp`)
      ].filter(Boolean);

      if (manifestRow?.storage === "local" && manifestRow.url) {
        const rel = String(manifestRow.url).replace(/^\/+/, "");
        const resolvedPublic = path.resolve(publicDir);
        const absCandidate = path.resolve(resolvedPublic, rel);
        if (absCandidate.startsWith(resolvedPublic + path.sep)) {
          const checked = safeResolveInside(path.dirname(absCandidate), path.basename(absCandidate));
          if (checked && !candidatePaths.includes(checked)) candidatePaths.push(checked);
        }
      }

      for (const filePath of candidatePaths) {
        if (fs.existsSync(filePath)) {
          try { fs.unlinkSync(filePath); } catch (e) { console.error("[Delete Sprite] Erro ao excluir arquivo:", filePath, e); }
        }
      }

      if (manifestRow?.storage === "r2") {
        const r2PublicBase = String(process.env.R2_PUBLIC_URL || "").replace(/\/+$/, "");
        let objectKey = "";
        if (manifestRow.url && r2PublicBase && manifestRow.url.startsWith(r2PublicBase + "/")) {
          objectKey = manifestRow.url.slice(r2PublicBase.length + 1);
        } else if (manifestRow.url && /^https?:\/\//i.test(manifestRow.url)) {
          try { objectKey = new URL(manifestRow.url).pathname.replace(/^\/+/, ""); } catch {}
        }
        if (objectKey) {
          await deleteFromR2(objectKey).catch(e => console.error("[Delete Sprite] Erro ao excluir do R2:", e));
        }
      }

      // Remove do manifest legado em disco (se existir)
      const manifestPath = path.join(spritesDir, "sprites_manifest.json");
      if (fs.existsSync(manifestPath)) {
        try {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
          if (manifest[cleanKey]) {
            delete manifest[cleanKey];
            fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
          }
        } catch (e) {
          console.error("[Delete Sprite] Erro ao atualizar manifest:", e);
        }
      }

      // Remove do media_manifest (fonte da verdade no banco)
      await deleteMediaManifest(cleanKey);

      return res.json({ ok: true, message: `Sprite '${cleanKey}' excluído com sucesso.` });
    } catch (err) {
      console.error("[Delete Sprite] Erro:", err);
      return res.status(500).json({ ok: false, error: err.message });
    }
  });


  // ÍCONES & RETRATOS DISPONÍVEIS NO SERVIDOR (Busca recursiva em subpastas)
  router.get("/icons", checkAdminAuth, async (req, res) => {
    try {
      const iconsBaseDir = path.join(process.cwd(), "public", "assets", "icons");
      const portraitsDir = path.join(process.cwd(), "public", "assets", "portraits");
      const results = [];

      function scanDirRecursive(dir, relPrefix = "/assets/icons", cat = "Ícone") {
        if (!fs.existsSync(dir)) return;
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            scanDirRecursive(fullPath, `${relPrefix}/${entry.name}`, cat);
          } else if (/\.(png|webp|jpg)$/i.test(entry.name)) {
            results.push({
              name: entry.name.replace(/\.[^/.]+$/, ""),
              path: `${relPrefix}/${entry.name}`,
              category: cat
            });
          }
        }
      }

      scanDirRecursive(iconsBaseDir, "/assets/icons", "Ícone");

      if (fs.existsSync(portraitsDir)) {
        const portraitFiles = fs.readdirSync(portraitsDir).filter(f => /\.(png|webp|jpg)$/i.test(f));
        for (const file of portraitFiles) {
          results.push({
            name: file.replace(/\.[^/.]+$/, ""),
            path: `/assets/portraits/${file}`,
            category: "Retrato"
          });
        }
      }

      res.json(results);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

}
