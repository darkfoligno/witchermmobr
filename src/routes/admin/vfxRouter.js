import fs from "node:fs";
import path from "node:path";
import { db } from "../../db/client.js";
import { gameData } from "../../game/GameData.js";

const CUSTOM_GEMINI_SPRITES = new Set([
  "pvfx:custom/arcane-owl",
  "pvfx:custom/obsidian-raven",
  "pvfx:custom/bat-swarm",
  "pvfx:custom/throwing-axe",
  "pvfx:custom/shattering-mirror"
]);
const PRESERVED_PROJECTILES = new Set([
  "pvfx:projectiles/arrow-flight",
  "pvfx:projectiles/poison-dart"
]);

const GEMINI_ENV_KEYS = ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GEMINI_API_KEY", "AI_API_KEY"];
const PRIMARY_GEMINI_MODEL = "gemini-2.5-flash";
const FALLBACK_GEMINI_MODEL = "gemini-3.5-flash-lite";
const IMAGE_GEMINI_MODELS = [
  "gemini-2.5-flash-image",
  "gemini-2.5-flash-image-preview",
  "gemini-2.0-flash-exp-image-generation"
];

function getGeminiApiKey() {
  for (const k of GEMINI_ENV_KEYS) {
    const val = String(process.env[k] || "").trim();
    if (val) return { apiKey: val, envVarName: k };
  }
  return { apiKey: "", envVarName: "GEMINI_API_KEY" };
}

function resolveSpriteUrl(rootDir, rawKey, fallbackUrl = null) {
  const clean = String(rawKey || "").trim().toLowerCase().replace(/^hero_/, "");
  if (clean) {
    const webp = path.join(rootDir, "public", "sprites_padronizados", `${clean}.webp`);
    if (fs.existsSync(webp)) return `/sprites_padronizados/${clean}.webp`;
    const png = path.join(rootDir, "public", "sprites_padronizados", `${clean}.png`);
    if (fs.existsSync(png)) return `/sprites_padronizados/${clean}.png`;
  }
  if (fallbackUrl && String(fallbackUrl).trim()) return String(fallbackUrl).trim();
  return "/sprites_padronizados/geralt.webp";
}

function resolveSpriteAbsPath(rootDir, rawKey) {
  const clean = String(rawKey || "").trim().toLowerCase().replace(/^hero_/, "");
  if (!clean) return null;
  for (const ext of [".webp", ".png"]) {
    const p = path.join(rootDir, "public", "sprites_padronizados", `${clean}${ext}`);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function readImageDimensions(absPath) {
  try {
    const buf = fs.readFileSync(absPath);
    // PNG header
    if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    // WebP RIFF header
    if (buf.length >= 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
      const chunk = buf.toString("ascii", 12, 16);
      if (chunk === "VP8X" && buf.length >= 30) {
        const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return { width: w, height: h };
      }
      if (chunk === "VP8L" && buf.length >= 25) {
        const bits = buf.readUInt32LE(21);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
      if (chunk === "VP8 " && buf.length >= 30) {
        return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      }
    }
  } catch {}
  return { width: 960, height: 576 };
}

function readAnimationsManifest(rootDir) {
  const mPath = path.join(rootDir, "public", "assets", "animations", "manifest.json");
  try {
    return { path: mPath, data: JSON.parse(fs.readFileSync(mPath, "utf8")) || {} };
  } catch {
    return { path: mPath, data: {} };
  }
}

function scanAllAnimations(rootDir) {
  const { path: mPath, data: manifest } = readAnimationsManifest(rootDir);
  const animDir = path.join(rootDir, "public", "assets", "animations");
  const combined = { ...manifest };

  const computeGrid = (abs, base) => {
    const { width, height } = readImageDimensions(abs);
    let fw = 192;
    let fh = 192;
    if (["arcane", "lightning", "meditate"].includes(base) && width === 480 && height === 192) {
      fw = 96;
      fh = 192;
    } else if (width % 192 === 0 && height % 192 === 0) {
      fw = 192;
      fh = 192;
    } else if (width % 128 === 0 && height % 128 === 0) {
      fw = 128;
      fh = 128;
    } else if (width % 96 === 0 && height % 96 === 0) {
      fw = 96;
      fh = 96;
    } else {
      fw = width;
      fh = height;
    }
    const cols = Math.max(1, Math.floor(width / fw));
    const rows = Math.max(1, Math.floor(height / fh));
    return { fw, fh, cols, rows, total: cols * rows };
  };

  if (fs.existsSync(animDir)) {
    const files = fs.readdirSync(animDir).filter((f) => /\.(webp|png)$/i.test(f));
    const dedup = new Map();
    for (const f of files) {
      const base = f.replace(/\.(webp|png)$/i, "");
      const normKey = base.replace(/\s+/g, "_");
      if (normKey !== base && combined[normKey]) continue;
      if (!dedup.has(base) || f.toLowerCase().endsWith(".webp")) {
        dedup.set(base, f);
      }
    }

    for (const [base, fname] of dedup.entries()) {
      if (combined[base]) continue;
      const abs = path.join(animDir, fname);
      const { fw, fh, cols, rows, total } = computeGrid(abs, base);
      combined[base] = {
        url: `/assets/animations/${fname}`,
        file: `/assets/animations/${fname}`,
        frameWidth: fw,
        frameHeight: fh,
        cell_w: fw,
        cell_h: fh,
        cols,
        rows,
        columns: cols,
        frames: total,
        frame_count: total,
        startFrame: 0,
        endFrame: Math.max(0, total - 1),
        anchorOffsetX: 0,
        anchorOffsetY: 0,
        visualFillRatio: 0.75,
        fps: base.startsWith("60FPS_") ? 30 : (base.startsWith("30FPS_") ? 26 : 20)
      };
    }

    // Subpasta larchrow-16x16-effects-projectiles
    const larchDir = path.join(animDir, "larchrow-16x16-effects-projectiles");
    const larchIdxPath = path.join(larchDir, "animation_index.json");
    if (fs.existsSync(larchIdxPath)) {
      try {
        const larchIdx = JSON.parse(fs.readFileSync(larchIdxPath, "utf8"));
        for (const eff of (larchIdx.effects || [])) {
          if (!eff?.name) continue;
          const cleanName = String(eff.name).trim();
          const key = `larchrow_${cleanName}`;
          const fsz = Array.isArray(eff.frame_size) ? eff.frame_size : [16, 16];
          const baseFw = Number(fsz[0] || 16);
          const baseFh = Number(fsz[1] || 16);
          const sheet3xRel = `Spritesheet/per_effect/${cleanName}_${baseFw * 3}x${baseFh * 3}_3x.png`;
          const sheet3xAbs = path.join(larchDir, sheet3xRel);
          const has3x = fs.existsSync(sheet3xAbs);
          const relInsideLarch = has3x ? sheet3xRel : String(eff.sheet || "");
          const absSheet = path.join(larchDir, relInsideLarch);
          if (!relInsideLarch || !fs.existsSync(absSheet)) continue;

          const fw = has3x ? baseFw * 3 : baseFw;
          const fh = has3x ? baseFh * 3 : baseFh;
          const { width, height } = readImageDimensions(absSheet);
          const cols = Math.max(1, Math.floor(width / fw));
          const rows = Math.max(1, Math.floor(height / fh));
          const firstAnim = Array.isArray(eff.animations) && eff.animations[0] ? eff.animations[0] : null;
          const framesInRow = firstAnim ? Math.min(cols, Number(firstAnim.frames || cols)) : cols * rows;
          const url = `/assets/animations/larchrow-16x16-effects-projectiles/${relInsideLarch.replace(/\\/g, "/")}`;
          combined[key] = {
            url,
            file: url,
            pack: "larchrow-16x16",
            category: eff.category || "effects",
            description: eff.description || "",
            tags: [eff.category, cleanName, ...(String(eff.description || "").toLowerCase().split(/[^a-z0-9]+/))].filter(Boolean),
            frameWidth: fw,
            frameHeight: fh,
            cell_w: fw,
            cell_h: fh,
            cols,
            rows,
            columns: cols,
            frames: Math.max(1, framesInRow),
            frame_count: Math.max(1, framesInRow),
            startFrame: 0,
            endFrame: Math.max(0, framesInRow - 1),
            anchorOffsetX: 0,
            anchorOffsetY: 0,
            visualFillRatio: 0.78,
            fps: Number(firstAnim?.fps || 12)
          };
        }
      } catch {}
    }

    // Varredura recursiva de segurança para quaisquer outras subpastas futuras em animations/
    const walkExtra = (dirAbs, relPrefix) => {
      for (const ent of fs.readdirSync(dirAbs, { withFileTypes: true })) {
        if (ent.isDirectory()) {
          if (relPrefix === "" && (
            ent.name === "vfx" ||
            ent.name === "larchrow-16x16-effects-projectiles" ||
            ent.name === "aw_vfx" ||
            /^\d{2}_/.test(ent.name)
          )) continue;
          walkExtra(path.join(dirAbs, ent.name), relPrefix ? `${relPrefix}/${ent.name}` : ent.name);
        } else if (/\.(webp|png)$/i.test(ent.name)) {
          if (!relPrefix) continue;
          const base = `${relPrefix}/${ent.name.replace(/\.(webp|png)$/i, "")}`.replace(/[^a-zA-Z0-9_/-]/g, "_");
          if (combined[base]) continue;
          const abs = path.join(dirAbs, ent.name);
          const { fw, fh, cols, rows, total } = computeGrid(abs, base);
          const url = `/assets/animations/${relPrefix}/${ent.name}`.replace(/\\/g, "/");
          combined[base] = {
            url,
            file: url,
            pack: relPrefix,
            frameWidth: fw,
            frameHeight: fh,
            cell_w: fw,
            cell_h: fh,
            cols,
            rows,
            columns: cols,
            frames: total,
            frame_count: total,
            startFrame: 0,
            endFrame: Math.max(0, total - 1),
            anchorOffsetX: 0,
            anchorOffsetY: 0,
            visualFillRatio: 0.75,
            fps: 20
          };
        }
      }
    };
    walkExtra(animDir, "");
  }

  return { path: mPath, manifestOnDisk: manifest, data: combined };
}

function readPvfxCatalog(rootDir) {
  const candidates = [
    path.join(rootDir, "public", "assets", "animations", "vfx", "pvfx_catalog.json"),
    path.join(rootDir, "public", "assets", "vfx", "pvfx_catalog.json")
  ];
  const cPath = candidates.find((p) => fs.existsSync(p));
  if (!cPath) return { effects: [] };
  try {
    const parsed = JSON.parse(fs.readFileSync(cPath, "utf8")) || { effects: [] };
    const effects = Array.isArray(parsed.effects) ? parsed.effects.map((eff) => {
      if (!eff || !eff.url) return eff;
      let rel = String(eff.url).replace(/^\/+/, "");
      if (rel.startsWith("assets/vfx/")) {
        rel = `assets/animations/vfx/${rel.slice("assets/vfx/".length)}`;
      }
      const webpRel = rel.replace(/\.(png|jpe?g)$/i, ".webp");
      const webpAbs = path.join(rootDir, "public", webpRel);
      const origAbs = path.join(rootDir, "public", rel);
      const finalRel = fs.existsSync(webpAbs) ? webpRel : (fs.existsSync(origAbs) ? rel : rel);
      const finalAbs = path.join(rootDir, "public", finalRel);
      let cols = Number(eff.cols || 0);
      let rows = Number(eff.rows || 0);
      if ((!cols || !rows) && fs.existsSync(finalAbs)) {
        const { width, height } = readImageDimensions(finalAbs);
        const fw = Math.max(1, Number(eff.frameWidth || 128));
        const fh = Math.max(1, Number(eff.frameHeight || 128));
        cols = Math.max(1, Math.floor(width / fw));
        rows = Math.max(1, Math.floor(height / fh));
      }
      return {
        ...eff,
        url: `/${finalRel.replace(/\\/g, "/")}`,
        cols: cols || Math.max(1, Number(eff.frameCount || 1)),
        rows: rows || 1
      };
    }) : [];
    return { ...parsed, effects };
  } catch {
    return { effects: [] };
  }
}

function validateAnimationAsset(rootDir, animId) {
  const raw = String(animId || "").trim();
  if (!raw) return { ok: false, error: "animation_id vazio." };

  const { path: mPath, manifestOnDisk, data: manifest } = scanAllAnimations(rootDir);
  const pvfx = readPvfxCatalog(rootDir);

  if (raw.startsWith("pvfx:")) {
    const entry = (pvfx.effects || []).find((e) => e.id === raw);
    if (!entry) return { ok: false, error: `Efeito PVFX '${raw}' não encontrado em pvfx_catalog.json.` };
    const rel = String(entry.url || "").replace(/^\/+/, "");
    const abs = path.join(rootDir, "public", rel);
    if (!rel || !fs.existsSync(abs)) {
      return { ok: false, error: `Arquivo físico de '${raw}' ausente em ${rel}.` };
    }
    return { ok: true, id: raw, isPvfx: true, entry, absPath: abs };
  }

  const clean = raw.replace(/^anim_/, "");
  const meta = manifest[clean];
  if (!meta) {
    return { ok: false, error: `Animação '${raw}' não existe em public/assets/animations/.` };
  }
  const rel = String(meta.file || meta.url || "").replace(/^\/+/, "");
  const abs = path.join(rootDir, "public", rel);
  if (!rel || !fs.existsSync(abs)) {
    return { ok: false, error: `Arquivo de '${raw}' ausente no disco (${rel}).` };
  }
  // Garante que fique registrado no manifest.json se veio do scan de pasta
  if (!manifestOnDisk[clean]) {
    manifestOnDisk[clean] = meta;
    try { fs.writeFileSync(mPath, JSON.stringify(manifestOnDisk, null, 2), "utf8"); } catch {}
  }
  return { ok: true, id: `anim_${clean}`, cleanKey: clean, isPvfx: false, meta, absPath: abs };
}

function sanitizeVfxOverride(raw = {}) {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "vfx_override deve ser um objeto JSON." };
  }
  const out = {};
  const clampScale = (val, label) => {
    const v = Number(val);
    if (!Number.isFinite(v) || v < 0.15 || v > 4.0) {
      return { err: `${label} inválida (permitido: 0.15 a 4.0).` };
    }
    return { val: Math.round(v * 100) / 100 };
  };

  if (raw.scale !== undefined && raw.scale !== null && raw.scale !== "") {
    const r = clampScale(raw.scale, "Escala");
    if (r.err) return { ok: false, error: r.err };
    out.scale = r.val;
  }
  if (raw.scaleX !== undefined && raw.scaleX !== null && raw.scaleX !== "") {
    const r = clampScale(raw.scaleX, "Largura (scaleX)");
    if (r.err) return { ok: false, error: r.err };
    out.scaleX = r.val;
  }
  if (raw.scaleY !== undefined && raw.scaleY !== null && raw.scaleY !== "") {
    const r = clampScale(raw.scaleY, "Altura (scaleY)");
    if (r.err) return { ok: false, error: r.err };
    out.scaleY = r.val;
  }
  if (raw.fps !== undefined && raw.fps !== null && raw.fps !== "") {
    const v = Number(raw.fps);
    if (!Number.isFinite(v) || v < 6 || v > 60) {
      return { ok: false, error: "Velocidade (FPS) inválida (permitido: 6 a 60)." };
    }
    out.fps = Math.round(v);
  }
  if (raw.startFrame !== undefined && raw.startFrame !== null && raw.startFrame !== "") {
    out.startFrame = Math.max(0, Math.round(Number(raw.startFrame) || 0));
  }
  if (raw.endFrame !== undefined && raw.endFrame !== null && raw.endFrame !== "") {
    const v = Math.max(0, Math.round(Number(raw.endFrame) || 0));
    out.endFrame = out.startFrame !== undefined ? Math.max(out.startFrame, v) : v;
  }

  const checkOffset = (val, label, lim = 300) => {
    const v = Number(val);
    if (!Number.isFinite(v) || v < -lim || v > lim) {
      return { err: `${label} inválido (permitido: -${lim} a ${lim}).` };
    }
    return { val: Math.round(v) };
  };
  for (const [k, lbl] of [
    ["offsetX", "Offset X"],
    ["offsetY", "Offset Y"],
    ["startOffsetX", "Partida X"],
    ["startOffsetY", "Partida Y"],
    ["endOffsetX", "Chegada X"],
    ["endOffsetY", "Chegada Y"]
  ]) {
    if (raw[k] !== undefined && raw[k] !== null && raw[k] !== "") {
      const r = checkOffset(raw[k], lbl, 300);
      if (r.err) return { ok: false, error: r.err };
      out[k] = r.val;
    }
  }

  if (raw.rotation !== undefined && raw.rotation !== null && raw.rotation !== "") {
    const v = Number(raw.rotation);
    if (!Number.isFinite(v) || v < -360 || v > 360) {
      return { ok: false, error: "Rotação inválida (permitido: -360 a 360)." };
    }
    out.rotation = Math.round(v);
  }
  if (raw.tint !== undefined && raw.tint !== null && String(raw.tint).trim() !== "") {
    const t = String(raw.tint).trim();
    if (!/^#[0-9a-fA-F]{6}$/.test(t)) {
      return { ok: false, error: "Cor (tint) inválida. Use formato #RRGGBB." };
    }
    if (t.toLowerCase() !== "#ffffff") out.tint = t.toLowerCase();
  }
  if (raw.trailColor !== undefined && raw.trailColor !== null && String(raw.trailColor).trim() !== "") {
    const tc = String(raw.trailColor).trim();
    if (!/^#[0-9a-fA-F]{6}$/.test(tc)) {
      return { ok: false, error: "Cor de rastro inválida." };
    }
    out.trailColor = tc.toLowerCase();
  }
  if (raw.originMode !== undefined && raw.originMode !== null && raw.originMode !== "") {
    const allowedOrigins = new Set(["auto", "target", "caster", "caster_ground", "front", "ground", "projectile"]);
    const om = String(raw.originMode).trim().toLowerCase();
    if (!allowedOrigins.has(om)) {
      return { ok: false, error: "originMode inválido." };
    }
    if (om !== "auto") out.originMode = om;
  }
  if (raw.flipX !== undefined && raw.flipX !== null) out.flipX = Boolean(raw.flipX);
  if (raw.flipY !== undefined && raw.flipY !== null) out.flipY = Boolean(raw.flipY);
  if (raw.behindHero !== undefined && raw.behindHero !== null) out.behindHero = Boolean(raw.behindHero);
  if (raw.autoAim !== undefined && raw.autoAim !== null) out.autoAim = Boolean(raw.autoAim);

  if (raw.directionalMode !== undefined && raw.directionalMode !== null && raw.directionalMode !== "") {
    const dm = String(raw.directionalMode).trim();
    if (!["none", "auto4", "sheet4x4"].includes(dm)) {
      return { ok: false, error: "directionalMode inválido (use none, auto4 ou sheet4x4)." };
    }
    if (dm !== "none") out.directionalMode = dm;
  }
  if (raw.baseDirection !== undefined && raw.baseDirection !== null && raw.baseDirection !== "") {
    const bd = String(raw.baseDirection).trim().toLowerCase();
    if (!["down", "left", "right", "up"].includes(bd)) {
      return { ok: false, error: "baseDirection inválido." };
    }
    out.baseDirection = bd;
  }
  if (raw.nativeFacing !== undefined && raw.nativeFacing !== null && raw.nativeFacing !== "") {
    const nf = String(raw.nativeFacing).trim().toLowerCase();
    if (!["down", "left", "right", "up"].includes(nf)) {
      return { ok: false, error: "nativeFacing inválido." };
    }
    out.nativeFacing = nf;
  }
  if (raw.leftMirrorMode !== undefined && raw.leftMirrorMode !== null && raw.leftMirrorMode !== "") {
    const lm = String(raw.leftMirrorMode).trim();
    if (!["flipX", "rotate180"].includes(lm)) {
      return { ok: false, error: "leftMirrorMode inválido." };
    }
    out.leftMirrorMode = lm;
  }
  for (const [ck, lbl] of [["forward", "Distância à frente"], ["side", "Deslocamento lateral"], ["torsoY", "Altura do tronco"], ["torsoPivotY", "Pivô do tronco"]]) {
    if (raw[ck] !== undefined && raw[ck] !== null && raw[ck] !== "") {
      const r = checkOffset(raw[ck], lbl, 240);
      if (r.err) return { ok: false, error: r.err };
      out[ck] = r.val;
    }
  }
  if (raw.perspectiveY !== undefined && raw.perspectiveY !== null && raw.perspectiveY !== "") {
    const py = Number(raw.perspectiveY);
    if (!Number.isFinite(py) || py < 0.5 || py > 1.2) {
      return { ok: false, error: "perspectiveY inválido (0.5 a 1.2)." };
    }
    out.perspectiveY = Math.round(py * 100) / 100;
  }
  if (raw.angle !== undefined && raw.angle !== null && raw.angle !== "") {
    const av = Number(raw.angle);
    if (!Number.isFinite(av) || av < -360 || av > 360) {
      return { ok: false, error: "angle inválido (-360 a 360)." };
    }
    out.angle = Math.round(av);
  }
  if (raw.dirOverrides !== undefined && raw.dirOverrides !== null) {
    if (typeof raw.dirOverrides !== "object" || Array.isArray(raw.dirOverrides)) {
      return { ok: false, error: "dirOverrides deve ser um objeto." };
    }
    const cleanDirs = {};
    for (const dir of ["down", "left", "right", "up"]) {
      const sub = raw.dirOverrides[dir];
      if (!sub || typeof sub !== "object" || Array.isArray(sub)) continue;
      const dOut = {};
      if (sub.locked !== undefined && sub.locked !== null) dOut.locked = Boolean(sub.locked);
      for (const okKey of ["offsetX", "offsetY"]) {
        if (sub[okKey] !== undefined && sub[okKey] !== null && sub[okKey] !== "") {
          const r = checkOffset(sub[okKey], `${dir}.${okKey}`, 300);
          if (r.err) return { ok: false, error: r.err };
          dOut[okKey] = r.val;
        }
      }
      if (sub.rotation !== undefined && sub.rotation !== null && sub.rotation !== "") {
        const rv = Number(sub.rotation);
        if (!Number.isFinite(rv) || rv < -360 || rv > 360) {
          return { ok: false, error: `${dir}.rotation inválida.` };
        }
        dOut.rotation = Math.round(rv);
      }
      for (const skKey of ["scaleX", "scaleY"]) {
        if (sub[skKey] !== undefined && sub[skKey] !== null && sub[skKey] !== "") {
          const r = clampScale(sub[skKey], `${dir}.${skKey}`);
          if (r.err) return { ok: false, error: r.err };
          dOut[skKey] = r.val;
        }
      }
      if (sub.flipX !== undefined && sub.flipX !== null) dOut.flipX = Boolean(sub.flipX);
      if (sub.flipY !== undefined && sub.flipY !== null) dOut.flipY = Boolean(sub.flipY);
      if (sub.behindHero !== undefined && sub.behindHero !== null) dOut.behindHero = Boolean(sub.behindHero);
      if (Object.keys(dOut).length > 0) cleanDirs[dir] = dOut;
    }
    if (Object.keys(cleanDirs).length > 0) out.dirOverrides = cleanDirs;
  }
  if (raw.blendMode !== undefined && raw.blendMode !== null && raw.blendMode !== "") {
    const bm = String(raw.blendMode).toUpperCase();
    if (bm === "NORMAL" || bm === "ADD") out.blendMode = bm;
  }
  if (raw.frameTweaks !== undefined && raw.frameTweaks !== null) {
    if (typeof raw.frameTweaks !== "object" || Array.isArray(raw.frameTweaks)) {
      return { ok: false, error: "frameTweaks deve ser um objeto." };
    }
    const cleanTweaks = {};
    for (const [fKey, fVal] of Object.entries(raw.frameTweaks)) {
      if (!/^\d+$/.test(String(fKey)) || !fVal || typeof fVal !== "object" || Array.isArray(fVal)) continue;
      const tOut = {};
      if (fVal.dx !== undefined && fVal.dx !== null && fVal.dx !== "") {
        const r = checkOffset(fVal.dx, `frameTweaks.${fKey}.dx`, 150);
        if (r.err) return { ok: false, error: r.err };
        tOut.dx = r.val;
      }
      if (fVal.dy !== undefined && fVal.dy !== null && fVal.dy !== "") {
        const r = checkOffset(fVal.dy, `frameTweaks.${fKey}.dy`, 150);
        if (r.err) return { ok: false, error: r.err };
        tOut.dy = r.val;
      }
      if (fVal.scaleMult !== undefined && fVal.scaleMult !== null && fVal.scaleMult !== "") {
        const sm = Number(fVal.scaleMult);
        if (!Number.isFinite(sm) || sm < 0.2 || sm > 3.0) {
          return { ok: false, error: `frameTweaks.${fKey}.scaleMult inválido (0.2 a 3.0).` };
        }
        tOut.scaleMult = Math.round(sm * 100) / 100;
      }
      if (fVal.rot !== undefined && fVal.rot !== null && fVal.rot !== "") {
        const rv = Number(fVal.rot);
        if (!Number.isFinite(rv) || rv < -180 || rv > 180) {
          return { ok: false, error: `frameTweaks.${fKey}.rot inválido (-180 a 180).` };
        }
        tOut.rot = Math.round(rv);
      }
      if (Object.keys(tOut).length > 0) cleanTweaks[String(fKey)] = tOut;
    }
    if (Object.keys(cleanTweaks).length > 0) out.frameTweaks = cleanTweaks;
  }
  if (raw.meleeEngine !== undefined && raw.meleeEngine !== null) {
    if (typeof raw.meleeEngine !== "object" || Array.isArray(raw.meleeEngine)) {
      return { ok: false, error: "meleeEngine deve ser um objeto JSON." };
    }
    const me = raw.meleeEngine;
    const motion = ["slash", "thrust", "spin", "slam"].includes(me.motion) ? me.motion : "slash";
    const arcTint = /^#[0-9a-fA-F]{6}$/.test(String(me.arcTint || "").trim())
      ? String(me.arcTint).trim().toLowerCase()
      : "#ffffff";
    out.meleeEngine = {
      enabled: Boolean(me.enabled),
      weaponId: String(me.weaponId || "weapon_steel_sword").slice(0, 80),
      offhandId: String(me.offhandId || "").slice(0, 80),
      motion,
      lengthPx: Math.max(16, Math.min(64, Math.round(Number(me.lengthPx || 38)))),
      durationMs: Math.max(110, Math.min(400, Math.round(Number(me.durationMs || 220)))),
      arcEnabled: Boolean(me.arcEnabled),
      arcTint,
      arcScale: Math.max(0.4, Math.min(2.0, Math.round(Number(me.arcScale || 1.0) * 100) / 100)),
      lungePx: Math.max(0, Math.min(14, Math.round(Number(me.lungePx ?? 6)))),
      handOffsetX: Math.max(-25, Math.min(25, Math.round(Number(me.handOffsetX || 0)))),
      handOffsetY: Math.max(-25, Math.min(25, Math.round(Number(me.handOffsetY || 0)))),
      hitFlash: me.hitFlash !== false
    };
  }
  if (raw.followTarget !== undefined && raw.followTarget !== null) out.followTarget = Boolean(raw.followTarget);
  if (raw.range !== undefined && raw.range !== null && raw.range !== "") {
    const r = Number(raw.range);
    if (!Number.isFinite(r) || r < 0 || r > 1200) {
      return { ok: false, error: "Alcance inválido (permitido: 0 a 1200)." };
    }
    out.range = Math.round(r);
  }
  return { ok: true, value: Object.keys(out).length > 0 ? out : null };
}

async function callGeminiJson(promptText, extraParts = [], temperature = 0.2) {
  const { apiKey, envVarName } = getGeminiApiKey();
  if (!apiKey) {
    return {
      ok: false,
      status: 400,
      missingKey: true,
      error: `${envVarName} não configurada no servidor (.env ou variáveis de ambiente da Square Cloud).`
    };
  }
  const models = [PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL];
  let lastErr = "Falha ao consultar Gemini.";
  const parts = [{ text: promptText }, ...(Array.isArray(extraParts) ? extraParts : [])];
  for (const modelName of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: "application/json", temperature }
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        lastErr = json?.error?.message || `HTTP ${res.status} (${modelName})`;
        if (res.status === 429) {
          return { ok: false, status: 429, error: `Cota Gemini atingida: ${lastErr}` };
        }
        continue;
      }
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (!rawText) {
        lastErr = `Resposta vazia do modelo ${modelName}.`;
        continue;
      }
      const parsed = JSON.parse(rawText);
      return { ok: true, model: modelName, data: parsed };
    } catch (err) {
      lastErr = err?.message || String(err);
    }
  }
  return { ok: false, status: 502, error: lastErr };
}

export function registerVfxRoutes(router, { gameEngine, checkAdminAuth, rootDir }) {
  async function buildUsageSnapshot() {
    const { data: manifest } = scanAllAnimations(rootDir);
    const pvfx = readPvfxCatalog(rootDir);
    const [heroesRes, skillsRes, monstersRes, mapsRes] = await Promise.all([
      db.execute("SELECT id, name, sprite_key, sprite_url FROM hero_classes ORDER BY name ASC"),
      db.execute("SELECT * FROM skills ORDER BY hero_id ASC, slot ASC"),
      db.execute("SELECT id, code, name, sprite_key, is_boss, scale, skills, special_behaviors FROM monsters ORDER BY is_boss DESC, name ASC"),
      db.execute("SELECT id, name, width, height, published_data FROM maps WHERE id IN ('pomarbranco', 'arena_do_torneio_de_beauclair', 'slorvag')")
    ]);

    const heroes = heroesRes.rows.map((h) => ({
      id: h.id,
      name: h.name,
      sprite: h.sprite_key || h.id,
      spriteUrl: resolveSpriteUrl(rootDir, h.sprite_key || h.id, h.sprite_url)
    }));
    const heroNameById = new Map(heroes.map((h) => [h.id, h]));

    const usageMap = {};
    const ensureBucket = (animId) => {
      if (!usageMap[animId]) usageMap[animId] = { heroes: [], monsters: [] };
      return usageMap[animId];
    };

    const allHeroSkills = [];
    for (const s of skillsRes.rows) {
      let parsedOv = null;
      if (s.vfx_override) {
        try { parsedOv = typeof s.vfx_override === "string" ? JSON.parse(s.vfx_override) : s.vfx_override; } catch { parsedOv = null; }
      }
      const hMeta = heroNameById.get(s.hero_id) || { name: s.hero_id, sprite: s.hero_id, spriteUrl: resolveSpriteUrl(rootDir, s.hero_id) };
      const skillItem = {
        id: s.id,
        hero_id: s.hero_id,
        heroName: hMeta.name,
        heroSprite: hMeta.sprite,
        heroSpriteUrl: hMeta.spriteUrl,
        slot: Number(s.slot || 1),
        name: s.name,
        description: s.description || "",
        target_mode: s.target_mode || "nearest",
        range: Number(s.range || 85),
        aoe_radius: Number(s.aoe_radius || 0),
        animation_id: s.animation_id || "anim_steel_slash",
        vfx_override: parsedOv
      };
      allHeroSkills.push(skillItem);
      if (skillItem.animation_id) {
        ensureBucket(skillItem.animation_id).heroes.push(skillItem);
      }
    }

    const monsters = [];
    const monsterBehaviors = [];
    const testTargets = [];
    const wantedTargets = new Set(["vaca", "lobo", "grifo", "abaya", "hym"]);

    for (const m of monstersRes.rows) {
      const mSprite = m.sprite_key || m.code || m.id;
      const mSpriteUrl = resolveSpriteUrl(rootDir, mSprite);
      if (wantedTargets.has(String(m.id).toLowerCase()) || wantedTargets.has(String(mSprite).toLowerCase())) {
        testTargets.push({ id: m.id, name: m.name, sprite: mSprite, spriteUrl: mSpriteUrl, scale: Number(m.scale || 1.0) });
      }

      const monSkillsList = [];
      let parsedSkills = null;
      if (m.skills) {
        try { parsedSkills = typeof m.skills === "string" ? JSON.parse(m.skills) : m.skills; } catch { parsedSkills = null; }
      }
      if (parsedSkills && typeof parsedSkills === "object") {
        const entries = Array.isArray(parsedSkills)
          ? parsedSkills.map((sk, idx) => [`skill${idx + 1}`, sk])
          : Object.entries(parsedSkills);
        for (const [skKey, skObj] of entries) {
          if (!skObj || typeof skObj !== "object") continue;
          const vfxId = String(skObj.animation_id || skObj.vfx || "anim_Claw").trim();
          const item = {
            sourceType: "monster_skill",
            monsterId: m.id,
            monsterName: m.name,
            monsterSprite: mSprite,
            monsterSpriteUrl: mSpriteUrl,
            monsterScale: Number(m.scale || 1.0),
            isBoss: Number(m.is_boss || 0) === 1,
            skillKey: skKey,
            skillName: skObj.name || skKey,
            range: Number(skObj.range || 85),
            vfx: vfxId,
            vfx_override: skObj.vfx_override || null
          };
          monSkillsList.push(item);
          monsterBehaviors.push(item);
          ensureBucket(vfxId).monsters.push({ id: m.id, name: m.name, sprite: mSprite, ruleName: skObj.name || skKey, skillKey: skKey, sourceType: "monster_skill", vfx: vfxId });
        }
      }

      let sb = null;
      if (m.special_behaviors) {
        try { sb = typeof m.special_behaviors === "string" ? JSON.parse(m.special_behaviors) : m.special_behaviors; } catch { sb = null; }
      }
      if (sb && Array.isArray(sb.rules)) {
        sb.rules.forEach((rule, rIdx) => {
          (rule.actions || []).forEach((act, aIdx) => {
            if (act && typeof act.vfx === "string" && act.vfx.trim()) {
              const vfxKey = act.vfx.trim();
              const beh = {
                id: m.id,
                name: m.name,
                sprite: mSprite,
                spriteUrl: mSpriteUrl,
                scale: Number(m.scale || 1.0),
                isBoss: Number(m.is_boss || 0) === 1,
                sourceType: "behavior",
                ruleIndex: rIdx,
                ruleId: rule.id || `rule_${rIdx}`,
                ruleName: rule.name || rule.trigger || `Regra ${rIdx + 1}`,
                actionIndex: aIdx,
                range: 180,
                vfx: vfxKey
              };
              monSkillsList.push(beh);
              monsterBehaviors.push(beh);
              ensureBucket(vfxKey).monsters.push(beh);
            }
          });
        });
      }

      if (monSkillsList.length > 0) {
        monsters.push({
          id: m.id,
          code: m.code || m.id,
          name: m.name,
          isBoss: Number(m.is_boss || 0) === 1,
          sprite: mSprite,
          spriteUrl: mSpriteUrl,
          scale: Number(m.scale || 1.0),
          skills: monSkillsList
        });
      }
    }

    const simMaps = mapsRes.rows.map((mr) => {
      let pd = {};
      try { pd = mr.published_data ? JSON.parse(mr.published_data) : {}; } catch {}
      const rawUrl = pd.bgImage || pd.backgroundImage || pd.imageUrl || `/assets/maps/${mr.id}.webp`;
      const base = path.basename(String(rawUrl).split("?")[0]).replace(/\.[^./\\]+$/, "");
      const webpAbs = path.join(rootDir, "public", "assets", "maps", `${base}.webp`);
      const pngAbs = path.join(rootDir, "public", "assets", "maps", `${base}.png`);
      const imageUrl = fs.existsSync(webpAbs)
        ? `/assets/maps/${base}.webp`
        : (fs.existsSync(pngAbs) ? `/assets/maps/${base}.png` : `/assets/maps/${mr.id}.webp`);
      return {
        id: mr.id,
        name: mr.name || mr.id,
        imageUrl,
        fallbackUrl: `/assets/maps/${mr.id}.png`,
        width: Number(mr.width) > 200 ? Number(mr.width) : 1376,
        height: Number(mr.height) > 200 ? Number(mr.height) : 768
      };
    });

    let weapons = {};
    try {
      const wManifestPath = path.join(rootDir, "public", "assets", "weapons", "weapons_manifest.json");
      if (fs.existsSync(wManifestPath)) {
        weapons = JSON.parse(fs.readFileSync(wManifestPath, "utf8"));
      }
    } catch (_) {}

    return { manifest, pvfx, weapons, usageMap, heroes, monsters, allHeroSkills, monsterBehaviors, testTargets, simMaps };
  }

  router.get("/vfx/gemini-status", checkAdminAuth, (req, res) => {
    const { apiKey, envVarName } = getGeminiApiKey();
    res.json({
      ok: true,
      configured: Boolean(apiKey),
      envVarName,
      model: PRIMARY_GEMINI_MODEL,
      fallbackModel: FALLBACK_GEMINI_MODEL,
      imageModels: IMAGE_GEMINI_MODELS
    });
  });

  router.get("/vfx/usage", checkAdminAuth, async (req, res) => {
    try {
      const snap = await buildUsageSnapshot();
      res.json({ ok: true, ...snap });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/vfx/studio-data", checkAdminAuth, async (req, res) => {
    try {
      const snap = await buildUsageSnapshot();
      res.json({ ok: true, ...snap });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/vfx/usage/:animId", checkAdminAuth, async (req, res) => {
    try {
      const snap = await buildUsageSnapshot();
      const animId = decodeURIComponent(req.params.animId || "");
      res.json({
        ok: true,
        animId,
        usage: snap.usageMap[animId] || { heroes: [], monsters: [] }
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/vfx/save-global", checkAdminAuth, async (req, res) => {
    try {
      const { id, name, fps, scale, offsetX, offsetY, rotation, originMode, range } = req.body || {};
      const check = validateAnimationAsset(rootDir, id);
      if (!check.ok) return res.status(400).json({ ok: false, error: check.error });

      const ovCheck = sanitizeVfxOverride({ fps, scale, offsetX, offsetY, rotation, originMode, range });
      if (!ovCheck.ok) return res.status(400).json({ ok: false, error: ovCheck.error });
      const cleanVals = ovCheck.value || {};

      let manifestEntry = null;
      if (!check.isPvfx) {
        const { path: mPath, data: manifest } = scanAllAnimations(rootDir);
        const entry = manifest[check.cleanKey];
        if (cleanVals.fps !== undefined) entry.fps = cleanVals.fps;
        if (cleanVals.scale !== undefined) entry.scale = cleanVals.scale;
        if (cleanVals.offsetX !== undefined) entry.defaultOffsetX = cleanVals.offsetX;
        if (cleanVals.offsetY !== undefined) entry.defaultOffsetY = cleanVals.offsetY;
        if (cleanVals.rotation !== undefined) entry.defaultRotation = cleanVals.rotation;
        if (cleanVals.originMode !== undefined) entry.defaultOriginMode = cleanVals.originMode;
        fs.writeFileSync(mPath, JSON.stringify(manifest, null, 2), "utf8");
        manifestEntry = entry;
      }

      const dbId = check.id;
      const existing = await db.execute({ sql: "SELECT id FROM animations WHERE id = ? LIMIT 1", args: [dbId] });
      const sheetUrl = check.isPvfx ? check.entry.url : (manifestEntry?.url || manifestEntry?.file || `/assets/animations/${check.cleanKey}.webp`);
      const fw = check.isPvfx ? Number(check.entry.frameWidth || 128) : Number(manifestEntry?.frameWidth || 192);
      const fh = check.isPvfx ? Number(check.entry.frameHeight || 128) : Number(manifestEntry?.frameHeight || 192);
      const frames = check.isPvfx ? Number(check.entry.frameCount || 10) : Number(manifestEntry?.frames || 10);
      const finalFps = cleanVals.fps ?? (check.isPvfx ? Number(check.entry.fps || 20) : Number(manifestEntry?.fps || 20));
      const finalScale = cleanVals.scale ?? 1.0;
      const finalOrigin = cleanVals.originMode || "target";
      const finalRange = cleanVals.range ?? 160;
      const finalOffX = cleanVals.offsetX ?? 0;
      const finalOffY = cleanVals.offsetY ?? 0;
      const finalRot = cleanVals.rotation ?? 0;
      const safeName = String(name || check.cleanKey || dbId).trim();

      let dbRes;
      if (existing.rows.length > 0) {
        dbRes = await db.execute({
          sql: `UPDATE animations
                SET name = ?, sheet_url = ?, frame_width = ?, frame_height = ?, frame_count = ?, fps = ?, scale = ?, origin = ?, range_px = ?, offset_x = ?, offset_y = ?, rotation = ?
                WHERE id = ?`,
          args: [safeName, sheetUrl, fw, fh, frames, finalFps, finalScale, finalOrigin, finalRange, finalOffX, finalOffY, finalRot, dbId]
        });
      } else {
        dbRes = await db.execute({
          sql: `INSERT INTO animations (id, name, sheet_url, frame_width, frame_height, frame_count, fps, scale, origin, range_px, offset_x, offset_y, rotation)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [dbId, safeName, sheetUrl, fw, fh, frames, finalFps, finalScale, finalOrigin, finalRange, finalOffX, finalOffY, finalRot]
        });
      }
      if ((dbRes?.rowsAffected ?? 0) < 1) {
        return res.status(500).json({ ok: false, error: "Falha ao confirmar gravação na tabela animations." });
      }

      await gameData.loadAll();
      gameEngine?.io?.emit("vfx_runtime_updated", {
        type: "global",
        animId: dbId,
        cleanKey: check.cleanKey || null,
        manifestEntry,
        timestamp: Date.now()
      });

      res.json({
        ok: true,
        message: `DB OK • Cache OK • Jogo Sincronizado (${dbId})`,
        animId: dbId,
        manifestEntry
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/vfx/save-skill-override", checkAdminAuth, async (req, res) => {
    try {
      const { skillId, animation_id, vfx_override, range, target_mode, aoe_radius } = req.body || {};
      const sid = String(skillId || "").trim();
      if (!sid) return res.status(400).json({ ok: false, error: "skillId obrigatório." });

      const sRes = await db.execute({ sql: "SELECT id, hero_id, slot, name, animation_id, range, target_mode, aoe_radius FROM skills WHERE id = ? LIMIT 1", args: [sid] });
      if (sRes.rows.length === 0) return res.status(404).json({ ok: false, error: `Skill '${sid}' não encontrada.` });
      const prevSkill = sRes.rows[0];

      let nextAnimId = prevSkill.animation_id;
      let cleanKey = null;
      let manifestEntry = null;
      if (animation_id !== undefined && animation_id !== null && String(animation_id).trim() !== "") {
        const check = validateAnimationAsset(rootDir, animation_id);
        if (!check.ok) return res.status(400).json({ ok: false, error: check.error });
        nextAnimId = check.id;
        cleanKey = check.cleanKey || null;
        manifestEntry = check.meta || null;
      }

      const ovCheck = sanitizeVfxOverride(vfx_override);
      if (!ovCheck.ok) return res.status(400).json({ ok: false, error: ovCheck.error });
      const cleanOv = ovCheck.value;

      const nextRange = (range !== undefined && range !== null && range !== "")
        ? Math.max(0, Math.min(1200, Math.round(Number(range) ?? prevSkill.range ?? 85)))
        : Number(prevSkill.range || 85);

      const allowedTargetModes = new Set(["self", "ally", "single", "nearest", "line", "cone", "dash", "projectile", "aoe_self", "area_target"]);
      let nextTargetMode = String(prevSkill.target_mode || "single");
      if (target_mode !== undefined && target_mode !== null && String(target_mode).trim() !== "") {
        const tm = String(target_mode).trim().toLowerCase();
        if (!allowedTargetModes.has(tm)) {
          return res.status(400).json({ ok: false, error: `target_mode inválido: '${tm}'.` });
        }
        nextTargetMode = tm;
      }

      const nextAoeRadius = (aoe_radius !== undefined && aoe_radius !== null && aoe_radius !== "")
        ? Math.max(0, Math.min(600, Math.round(Number(aoe_radius) || 0)))
        : Number(prevSkill.aoe_radius || 0);

      const upd = await db.execute({
        sql: "UPDATE skills SET animation_id = ?, range = ?, target_mode = ?, aoe_radius = ?, vfx_override = ? WHERE id = ?",
        args: [nextAnimId, nextRange, nextTargetMode, nextAoeRadius, cleanOv ? JSON.stringify(cleanOv) : null, sid]
      });
      if ((upd?.rowsAffected ?? 0) < 1) {
        return res.status(500).json({ ok: false, error: "Nenhuma linha atualizada na tabela skills." });
      }

      await gameData.loadAll();
      gameEngine?.io?.emit("vfx_runtime_updated", {
        type: "skill",
        skillId: sid,
        heroId: prevSkill.hero_id,
        slot: Number(prevSkill.slot || 1),
        animation_id: nextAnimId,
        cleanKey,
        manifestEntry,
        range: nextRange,
        target_mode: nextTargetMode,
        aoe_radius: nextAoeRadius,
        vfx_override: cleanOv,
        timestamp: Date.now()
      });

      res.json({
        ok: true,
        message: `DB OK • Cache OK • Jogo Sincronizado (${prevSkill.hero_id} [${prevSkill.slot}])`,
        skillId: sid,
        animation_id: nextAnimId,
        range: nextRange,
        target_mode: nextTargetMode,
        aoe_radius: nextAoeRadius,
        vfx_override: cleanOv
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/vfx/clone-skill-override", checkAdminAuth, async (req, res) => {
    try {
      const { sourceSkillId, targetSkillIds } = req.body || {};
      const srcId = String(sourceSkillId || "").trim();
      const targets = Array.isArray(targetSkillIds)
        ? [...new Set(targetSkillIds.map((x) => String(x || "").trim()).filter((x) => x && x !== srcId))]
        : [];
      if (!srcId) return res.status(400).json({ ok: false, error: "sourceSkillId obrigatório." });
      if (targets.length === 0) return res.status(400).json({ ok: false, error: "Selecione ao menos 1 skill de destino." });

      const srcRes = await db.execute({
        sql: "SELECT id, hero_id, slot, animation_id, range, vfx_override FROM skills WHERE id = ? LIMIT 1",
        args: [srcId]
      });
      if (srcRes.rows.length === 0) {
        return res.status(404).json({ ok: false, error: `Skill origem '${srcId}' não encontrada.` });
      }
      const src = srcRes.rows[0];
      let parsedOv = null;
      if (src.vfx_override) {
        try { parsedOv = JSON.parse(src.vfx_override); } catch { parsedOv = null; }
      }
      const cleanOv = parsedOv ? sanitizeVfxOverride(parsedOv) : { ok: true, value: null };
      if (!cleanOv.ok) return res.status(400).json({ ok: false, error: cleanOv.error });

      const animCheck = validateAnimationAsset(rootDir, src.animation_id);
      const ovJson = cleanOv.value ? JSON.stringify(cleanOv.value) : null;
      const updatedSkills = [];

      await db.execute("BEGIN");
      try {
        for (const tid of targets) {
          const tRes = await db.execute({ sql: "SELECT id, hero_id, slot FROM skills WHERE id = ? LIMIT 1", args: [tid] });
          if (tRes.rows.length === 0) continue;
          const tRow = tRes.rows[0];
          await db.execute({
            sql: "UPDATE skills SET animation_id = ?, range = ?, vfx_override = ? WHERE id = ?",
            args: [src.animation_id, Number(src.range || 85), ovJson, tid]
          });
          updatedSkills.push(tRow);
        }
        await db.execute("COMMIT");
      } catch (txErr) {
        try { await db.execute("ROLLBACK"); } catch {}
        throw txErr;
      }

      await gameData.loadAll();
      for (const u of updatedSkills) {
        gameEngine?.io?.emit("vfx_runtime_updated", {
          type: "skill",
          skillId: u.id,
          heroId: u.hero_id,
          slot: Number(u.slot || 1),
          animation_id: src.animation_id,
          cleanKey: animCheck.ok ? (animCheck.cleanKey || null) : null,
          manifestEntry: animCheck.ok ? (animCheck.meta || null) : null,
          range: Number(src.range || 85),
          vfx_override: cleanOv.value,
          timestamp: Date.now()
        });
      }

      res.json({
        ok: true,
        updatedCount: updatedSkills.length,
        message: `Ajuste copiado para ${updatedSkills.length} habilidade(s) e sincronizado em tempo real.`
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/vfx/save-monster-skill", checkAdminAuth, async (req, res) => {
    try {
      const { monsterId, sourceType, skillKey, ruleIndex, actionIndex, vfx, vfx_override } = req.body || {};
      const mid = String(monsterId || "").trim();
      if (!mid) return res.status(400).json({ ok: false, error: "monsterId obrigatório." });

      const check = validateAnimationAsset(rootDir, vfx);
      if (!check.ok) return res.status(400).json({ ok: false, error: check.error });
      const ovCheck = sanitizeVfxOverride(vfx_override);
      if (!ovCheck.ok) return res.status(400).json({ ok: false, error: ovCheck.error });

      const mRes = await db.execute({ sql: "SELECT id, name, skills, special_behaviors FROM monsters WHERE id = ? LIMIT 1", args: [mid] });
      if (mRes.rows.length === 0) return res.status(404).json({ ok: false, error: `Monstro '${mid}' não encontrado.` });
      const row = mRes.rows[0];

      if (sourceType === "monster_skill" && skillKey) {
        let skObj = {};
        try { skObj = row.skills ? JSON.parse(row.skills) : {}; } catch { skObj = {}; }
        if (!skObj[skillKey]) return res.status(400).json({ ok: false, error: `Skill '${skillKey}' não encontrada no monstro.` });
        skObj[skillKey].vfx = check.id;
        skObj[skillKey].animation_id = check.id;
        if (ovCheck.value) skObj[skillKey].vfx_override = ovCheck.value;
        else delete skObj[skillKey].vfx_override;
        await db.execute({
          sql: "UPDATE monsters SET skills = ? WHERE id = ?",
          args: [JSON.stringify(skObj), mid]
        });
      } else {
        let sb = null;
        try { sb = row.special_behaviors ? JSON.parse(row.special_behaviors) : null; } catch { sb = null; }
        const rIdx = Number(ruleIndex);
        const aIdx = Number(actionIndex);
        if (!sb || !Array.isArray(sb.rules) || !sb.rules[rIdx] || !Array.isArray(sb.rules[rIdx].actions) || !sb.rules[rIdx].actions[aIdx]) {
          return res.status(400).json({ ok: false, error: "Regra/ação de special_behaviors não encontrada." });
        }
        sb.rules[rIdx].actions[aIdx].vfx = check.id;
        await db.execute({
          sql: "UPDATE monsters SET special_behaviors = ? WHERE id = ?",
          args: [JSON.stringify(sb), mid]
        });
      }

      await gameData.loadAll();
      gameEngine?.io?.emit("vfx_runtime_updated", {
        type: "monster",
        monsterId: mid,
        vfx: check.id,
        timestamp: Date.now()
      });

      res.json({
        ok: true,
        message: `DB OK • Cache OK • Jogo Sincronizado (${row.name})`,
        monsterId: mid,
        vfx: check.id
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/vfx/gemini-vision-align", checkAdminAuth, async (req, res) => {
    try {
      const {
        imageBase64,
        mode,
        meleeConfig,
        heroClass,
        skillCode,
        skillName,
        skillDescription,
        targetMode,
        range,
        animId,
        animMeta,
        currentOverride,
        userNote
      } = req.body || {};

      const rawB64 = String(imageBase64 || "").trim();
      const b64Match = rawB64.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
      const cleanB64 = b64Match ? b64Match[1] : rawB64;
      if (!cleanB64 || cleanB64.length < 100) {
        return res.status(400).json({ ok: false, error: "imageBase64 diagnóstica obrigatória." });
      }

      if (mode === "meleeEngine") {
        const curM = (meleeConfig && typeof meleeConfig === "object") ? meleeConfig : {};
        const meleePrompt = [
          "Você é o Diretor Técnico de Animação 2D de um MMORPG (The Witcher, estilo chibi 3/4).",
          "Analise a imagem diagnóstica 512x512 (4 quadrantes 256x256: DOWN, LEFT, RIGHT, UP) com ZOOM 3x e GRADE MILIMETRADA onde cada quadrado fino = 10px reais (linha forte = 20px).",
          "Os 4 quadrantes mostram o herói no ÁPICE do golpe melee (progress = 0.45) segurando a arma estática.",
          `Herói: ${heroClass || "?"} | Skill: ${skillName || "?"} (${skillCode || "?"})`,
          `Configuração atual meleeEngine: ${JSON.stringify(curM)}`,
          userNote ? `OBSERVAÇÃO DO DONO DO JOGO: "${String(userNote).trim()}"` : "",
          "REGRAS DE INSPEÇÃO:",
          "1) Meça na grade de 10px a distância entre a luva/mão real do sprite do herói e o cabo/punho da arma nas 4 direções.",
          "2) Verifique se a arma está proporcional ao corpo chibi (nem gigante nem minúscula) e se o cabo está firme na mão (sem flutuar longe).",
          "3) Ajuste cirurgicamente handOffsetX (-25..25), handOffsetY (-25..25), lengthPx (18..42), lungePx (3..12) e durationMs (160..280).",
          "Retorne JSON ESTRITO: {\"diagnosis\":\"resumo curto em PT-BR explicando o desvio medido em pixels e o ajuste feito\",\"patch\":{\"meleeEngine\":{\"handOffsetX\":0,\"handOffsetY\":0,\"lengthPx\":34,\"lungePx\":6,\"durationMs\":220}}}"
        ].filter(Boolean).join("\n");

        const gemM = await callGeminiJson(
          meleePrompt,
          [{ inlineData: { mimeType: "image/png", data: cleanB64 } }],
          0.15
        );
        if (!gemM.ok) {
          return res.status(gemM.status || 500).json({ ok: false, missingKey: gemM.missingKey, error: gemM.error });
        }
        const rawM = gemM.data || {};
        const pm = (rawM.patch?.meleeEngine && typeof rawM.patch.meleeEngine === "object")
          ? rawM.patch.meleeEngine
          : (rawM.patch && typeof rawM.patch === "object" ? rawM.patch : {});
        const clampM = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v))));
        const nextMelee = {
          handOffsetX: Number.isFinite(Number(pm.handOffsetX)) ? clampM(pm.handOffsetX, -25, 25) : Number(curM.handOffsetX || 0),
          handOffsetY: Number.isFinite(Number(pm.handOffsetY)) ? clampM(pm.handOffsetY, -25, 25) : Number(curM.handOffsetY || 0),
          lengthPx: Number.isFinite(Number(pm.lengthPx)) ? clampM(pm.lengthPx, 18, 42) : Number(curM.lengthPx || 34),
          lungePx: Number.isFinite(Number(pm.lungePx)) ? clampM(pm.lungePx, 3, 12) : Number(curM.lungePx ?? 6),
          durationMs: Number.isFinite(Number(pm.durationMs)) ? clampM(pm.durationMs, 160, 280) : Number(curM.durationMs || 220)
        };
        return res.json({
          ok: true,
          model: gemM.model,
          diagnosis: String(rawM.diagnosis || "Alinhamento 60 FPS calculado pelo Gemini Vision."),
          patch: { meleeEngine: nextMelee }
        });
      }

      const isSheet4x4 = Number(animMeta?.cols) === 4 && Number(animMeta?.rows) === 4 && /gemini/i.test(String(animId || ""));
      const prompt = [
        "Você é o Diretor Técnico de VFX de um MMORPG 2D top-down (The Witcher, estilo 3/4).",
        "GEOMETRIA EXATA DO HERÓI NO CANVAS DIAGNÓSTICO:",
        "- Pés do herói = (0, 0) [cruz vermelha]",
        "- Centro do tronco / mão = (0, -28) [ponto ciano]",
        "- Topo da cabeça = (0, -58) | Altura total do herói = 60px | Cada quadrado fino da grade = 10px reais (linha forte = 20px).",
        "Analise visualmente a imagem diagnóstica 512x640:",
        "- PARTE SUPERIOR (512x384, 4 quadrantes 256x192): DOWN, LEFT, RIGHT, UP mostrando o herói + quadro mais visível da VFX.",
        "- FAIXA INFERIOR (512x256): tira com TODOS os frames ativos (F0, F1, F2...) desenhados sobre o herói na direção atual.",
        `Skill: heroClass=${heroClass || "?"}, code=${skillCode || "?"}, name=${skillName || "?"}, targetMode=${targetMode || "nearest"}, range=${range || 85}, animId=${animId || "?"}.`,
        skillDescription ? `Descrição: ${skillDescription}` : "",
        `Tipo de folha: ${isSheet4x4 ? "FOLHA 4x4 DIRECIONAL (sheet4x4): a célula inteira deve medir ~78-88px centrada em (0, -28) para a arma ficar nas mãos e nunca sobre a cabeça!" : `1 direção (frameWidth=${animMeta?.frameWidth || 192}, cols=${animMeta?.cols || 1}, rows=${animMeta?.rows || 1}): em golpes melee, o ataque sai à frente do tronco (forward ~18..28px) com tamanho visual 50-65px.`}`,
        `Estado atual (JSON): ${JSON.stringify(currentOverride || {})}`,
        userNote ? `OBSERVAÇÃO DO DONO DO JOGO: "${String(userNote).trim()}"` : "",
        "INSTRUÇÕES OBRIGATÓRIAS (NÃO repita valores se houver qualquer desalinhamento na imagem!):",
        isSheet4x4
          ? "1) Mantenha directionalMode='sheet4x4', offsetX=0, forward=0, side=0, torsoY=-28 e ajuste scaleX/scaleY (~0.78..1.1) para a arma encaixar nas mãos. Coloque dirOverrides.up.behindHero=true."
          : "1) Use directionalMode='auto4', ajuste nativeFacing ('right'|'left'|'down'|'up'), leftMirrorMode ('flipX'|'rotate180'), angle (-180..180), forward (14..32), torsoY (-30..-22) e scaleX/scaleY para ficar proporcional ao herói de 60px.",
        "2) Analise a FAIXA INFERIOR (F0, F1, ...): se algum frame específico estiver torto, deslocado ou desproporcional aos demais, retorne frameTweaks: {\"0\": {\"dx\": 0, \"dy\": 0, \"scaleMult\": 1.0, \"rot\": 0}} corrigindo-o!",
        "Retorne JSON ESTRITO: {\"diagnosis\":\"resumo curto em PT-BR do que estava errado e o que foi corrigido\",\"patch\":{\"directionalMode\":\"auto4\",\"nativeFacing\":\"right\",\"leftMirrorMode\":\"flipX\",\"forward\":22,\"side\":0,\"torsoY\":-26,\"perspectiveY\":0.85,\"angle\":0,\"scaleX\":0.85,\"scaleY\":0.85,\"originMode\":\"front\",\"behindHero\":false,\"dirOverrides\":{},\"frameTweaks\":{}}}"
      ].filter(Boolean).join("\n");

      const gem = await callGeminiJson(
        prompt,
        [{ inlineData: { mimeType: "image/png", data: cleanB64 } }],
        0.15
      );
      if (!gem.ok) {
        return res.status(gem.status || 500).json({ ok: false, missingKey: gem.missingKey, error: gem.error });
      }

      const raw = gem.data || {};
      const p = (raw.patch && typeof raw.patch === "object") ? { ...raw.patch } : {};
      const clamp = (v, min, max) => Math.max(min, Math.min(max, Number(v)));
      if (p.scaleX !== undefined) p.scaleX = clamp(p.scaleX, 0.2, 3.0);
      if (p.scaleY !== undefined) p.scaleY = clamp(p.scaleY, 0.2, 3.0);
      if (p.forward !== undefined) p.forward = clamp(p.forward, -120, 160);
      if (p.side !== undefined) p.side = clamp(p.side, -120, 120);
      if (p.torsoY !== undefined) p.torsoY = clamp(p.torsoY, -100, 40);
      if (p.perspectiveY !== undefined) p.perspectiveY = clamp(p.perspectiveY, 0.5, 1.2);
      if (p.angle !== undefined) p.angle = clamp(p.angle, -180, 180);
      if (p.frameTweaks && typeof p.frameTweaks === "object" && !Array.isArray(p.frameTweaks)) {
        const clampedTweaks = {};
        for (const [fk, fv] of Object.entries(p.frameTweaks)) {
          if (!/^\d+$/.test(fk) || !fv || typeof fv !== "object") continue;
          const ct = {};
          if (fv.dx !== undefined) ct.dx = Math.round(clamp(fv.dx, -150, 150));
          if (fv.dy !== undefined) ct.dy = Math.round(clamp(fv.dy, -150, 150));
          if (fv.scaleMult !== undefined) ct.scaleMult = Math.round(clamp(fv.scaleMult, 0.2, 3.0) * 100) / 100;
          if (fv.rot !== undefined) ct.rot = Math.round(clamp(fv.rot, -180, 180));
          if (Object.keys(ct).length > 0) clampedTweaks[fk] = ct;
        }
        p.frameTweaks = clampedTweaks;
      }

      const ov = sanitizeVfxOverride(p);
      if (!ov.ok) {
        return res.status(400).json({ ok: false, error: `Patch do Gemini inválido: ${ov.error}` });
      }

      res.json({
        ok: true,
        model: gem.model,
        diagnosis: String(raw.diagnosis || "Alinhamento visual calculado pelo Gemini Vision."),
        patch: ov.value || {}
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/vfx/gemini-suggest", checkAdminAuth, async (req, res) => {
    try {
      const { skillId, hero_class, name, description, target_mode, range, aoe_radius, current_animation_id, userPrompt } = req.body || {};
      const { data: manifest } = scanAllAnimations(rootDir);
      const paintedKeys = Object.keys(manifest).map((k) => `anim_${k}`);
      const allAllowed = [...paintedKeys, ...CUSTOM_GEMINI_SPRITES, ...PRESERVED_PROJECTILES];

      const prompt = [
        "Você é o Diretor de VFX de um MMORPG 2D de The Witcher.",
        "Escolha a melhor animação e ajuste fino coerente com a lore do personagem, alcance, descrição e pedido do usuário.",
        `Habilidade: hero_class=${hero_class || "?"}, name=${name || "?"}, target_mode=${target_mode || "nearest"}, range=${range || 85}, aoe_radius=${aoe_radius || 0}, current_animation_id=${current_animation_id || ""}.`,
        `Descrição: ${description || "(sem descrição)"}`,
        userPrompt ? `Pedido explícito do administrador: "${String(userPrompt).trim()}"` : "",
        `IDs permitidos (use EXATAMENTE um destes): ${allAllowed.join(", ")}`,
        "Retorne JSON estrito: {\"animation_id\":\"...\",\"scale\":1.0,\"fps\":24,\"startFrame\":0,\"endFrame\":10,\"tint\":\"#ffffff\",\"offsetX\":0,\"offsetY\":0,\"rotation\":0,\"originMode\":\"target|front|caster|caster_ground|ground|projectile\",\"reason\":\"explicação curta em português\"}"
      ].filter(Boolean).join("\n");

      const gem = await callGeminiJson(prompt);
      if (!gem.ok) return res.status(gem.status || 500).json({ ok: false, missingKey: gem.missingKey, error: gem.error });

      const raw = gem.data || {};
      const chk = validateAnimationAsset(rootDir, raw.animation_id || current_animation_id);
      const finalAnimId = chk.ok ? chk.id : (current_animation_id || "anim_steel_slash");
      const ov = sanitizeVfxOverride({
        scale: raw.scale,
        fps: raw.fps,
        startFrame: raw.startFrame,
        endFrame: raw.endFrame,
        tint: raw.tint,
        offsetX: raw.offsetX,
        offsetY: raw.offsetY,
        rotation: raw.rotation,
        originMode: raw.originMode
      });

      res.json({
        ok: true,
        model: gem.model,
        skillId: skillId || null,
        suggestion: {
          animation_id: finalAnimId,
          ...(ov.ok && ov.value ? ov.value : {}),
          reason: String(raw.reason || "Ajuste sugerido conforme lore e alcance da skill.")
        }
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/vfx/gemini-optimize-hero", checkAdminAuth, async (req, res) => {
    try {
      const heroId = String(req.body?.heroId || "").trim();
      const userPrompt = String(req.body?.userPrompt || "").trim();
      if (!heroId) return res.status(400).json({ ok: false, error: "heroId obrigatório." });

      const skillsRes = await db.execute({
        sql: "SELECT id, hero_id, slot, name, description, target_mode, range, aoe_radius, animation_id FROM skills WHERE hero_id = ? ORDER BY slot ASC",
        args: [heroId]
      });
      if (skillsRes.rows.length === 0) {
        return res.status(404).json({ ok: false, error: `Nenhuma skill encontrada para '${heroId}'.` });
      }

      const { data: manifest } = scanAllAnimations(rootDir);
      const paintedKeys = Object.keys(manifest).map((k) => `anim_${k}`);
      const allAllowed = [...paintedKeys, ...CUSTOM_GEMINI_SPRITES, ...PRESERVED_PROJECTILES];

      const compactSkills = skillsRes.rows.map((s) => ({
        skillId: s.id,
        slot: Number(s.slot),
        name: s.name,
        description: s.description || "",
        target_mode: s.target_mode,
        range: Number(s.range || 85),
        aoe_radius: Number(s.aoe_radius || 0),
        currentAnimationId: s.animation_id,
        lockedCustom: CUSTOM_GEMINI_SPRITES.has(s.animation_id) || PRESERVED_PROJECTILES.has(s.animation_id)
      }));

      const prompt = [
        `Você é o Diretor de VFX de um MMORPG 2D de The Witcher. Revise as ${compactSkills.length} habilidades do herói '${heroId}' de uma só vez.`,
        "REGRA OBRIGATÓRIA: se lockedCustom=true, PRESERVE EXATAMENTE o currentAnimationId.",
        userPrompt ? `Diretriz do administrador: "${userPrompt}"` : "",
        `IDs permitidos: ${allAllowed.join(", ")}`,
        `Skills: ${JSON.stringify(compactSkills)}`,
        "Retorne JSON estrito: {\"proposals\":[{\"skillId\":\"...\",\"animation_id\":\"...\",\"scale\":1.0,\"fps\":24,\"tint\":\"#ffffff\",\"offsetX\":0,\"offsetY\":0,\"originMode\":\"target\",\"reason\":\"...\"}]}"
      ].filter(Boolean).join("\n");

      const gem = await callGeminiJson(prompt);
      if (!gem.ok) return res.status(gem.status || 500).json({ ok: false, missingKey: gem.missingKey, error: gem.error });

      const rawList = Array.isArray(gem.data?.proposals) ? gem.data.proposals : [];
      const proposalsById = new Map(rawList.map((p) => [String(p.skillId || ""), p]));

      const proposals = compactSkills.map((sk) => {
        const p = proposalsById.get(sk.skillId) || {};
        let nextAnim = sk.currentAnimationId;
        if (!sk.lockedCustom && p.animation_id) {
          const chk = validateAnimationAsset(rootDir, p.animation_id);
          if (chk.ok) nextAnim = chk.id;
        }
        const ov = sanitizeVfxOverride({
          scale: p.scale,
          fps: p.fps,
          tint: p.tint,
          offsetX: p.offsetX,
          offsetY: p.offsetY,
          originMode: p.originMode
        });
        return {
          skillId: sk.skillId,
          slot: sk.slot,
          name: sk.name,
          lockedCustom: sk.lockedCustom,
          currentAnimationId: sk.currentAnimationId,
          proposed: {
            animation_id: nextAnim,
            ...(ov.ok && ov.value ? ov.value : {})
          },
          reason: String(p.reason || "Otimizado conforme kit do herói.")
        };
      });

      res.json({ ok: true, model: gem.model, heroId, proposals });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/vfx/gemini-redraw", checkAdminAuth, async (req, res) => {
    try {
      const { apiKey, envVarName } = getGeminiApiKey();
      if (!apiKey) {
        return res.status(400).json({
          ok: false,
          missingKey: true,
          error: `${envVarName} não configurada no servidor.`
        });
      }

      const { animation_id, skillName, heroName, heroClass, referenceMode = "vfx", mode = "edit_copy", userPrompt } = req.body || {};
      const isCreateNew = mode === "create_new";
      const refMode = isCreateNew ? "hero" : (["vfx", "hero", "both"].includes(String(referenceMode)) ? String(referenceMode) : "vfx");

      const chk = validateAnimationAsset(rootDir, animation_id || "anim_steel_slash");
      const meta = isCreateNew
        ? { cols: 4, rows: 4, frameWidth: 192, frameHeight: 192, startFrame: 0, endFrame: 15, fps: 12 }
        : (chk.ok ? (chk.isPvfx ? chk.entry : chk.meta) : { cols: 5, rows: 3, frameWidth: 192, frameHeight: 192, startFrame: 0, endFrame: 11, fps: 24 });
      const cols = Math.max(1, Number(meta?.cols || meta?.columns || (isCreateNew ? 4 : 5)));
      const rows = Math.max(1, Number(meta?.rows || Math.ceil(Number(meta?.frames || meta?.frameCount || 10) / cols)));
      const fw = Math.max(32, Number(meta?.frameWidth || 192));
      const fh = Math.max(32, Number(meta?.frameHeight || 192));

      const parts = [];
      let modeContext = "";
      if (refMode === "vfx") {
        if (!chk.ok) return res.status(400).json({ ok: false, error: chk.error });
        const imgBuf = fs.readFileSync(chk.absPath);
        const mimeType = chk.absPath.toLowerCase().endsWith(".png") ? "image/png" : "image/webp";
        parts.push({ inlineData: { mimeType, data: imgBuf.toString("base64") } });
        modeContext = "Reference image provided: the current VFX spritesheet. Redraw and restyle this VFX spritesheet while keeping its grid timing.";
      } else if (refMode === "hero") {
        const heroAbs = resolveSpriteAbsPath(rootDir, heroClass || "geralt");
        if (!heroAbs) return res.status(400).json({ ok: false, error: `Spritesheet do herói '${heroClass}' não encontrada no disco.` });
        const hBuf = fs.readFileSync(heroAbs);
        const hMime = heroAbs.toLowerCase().endsWith(".png") ? "image/png" : "image/webp";
        parts.push({ inlineData: { mimeType: hMime, data: hBuf.toString("base64") } });
        modeContext = `Reference image provided: the playable hero spritesheet (${heroName || heroClass}). Create a brand new skill VFX spritesheet matching this hero's weapon, outfit, colors, and combat identity (draw ONLY the VFX effect frames, NOT the hero character itself).`;
      } else {
        const heroAbs = resolveSpriteAbsPath(rootDir, heroClass || "geralt");
        if (chk.ok) {
          const imgBuf = fs.readFileSync(chk.absPath);
          const mimeType = chk.absPath.toLowerCase().endsWith(".png") ? "image/png" : "image/webp";
          parts.push({ inlineData: { mimeType, data: imgBuf.toString("base64") } });
        }
        if (heroAbs) {
          const hBuf = fs.readFileSync(heroAbs);
          const hMime = heroAbs.toLowerCase().endsWith(".png") ? "image/png" : "image/webp";
          parts.push({ inlineData: { mimeType: hMime, data: hBuf.toString("base64") } });
        }
        modeContext = `Two reference images provided: the current VFX spritesheet and the hero spritesheet (${heroName || heroClass}). Adapt and restyle the VFX animation to match the hero's palette, weapon, and theme (draw ONLY the VFX frames).`;
      }

      const redrawPrompt = [
        modeContext,
        `Grid layout: EXACTLY ${cols} columns by ${rows} rows (each cell ${fw}x${fh}px, effect centered inside each cell, zero overlap across cell borders).`,
        "Background MUST be solid pure chroma-key green #00FF00 (RGB 0, 255, 0) with NO grid lines, NO text, NO numbers, NO watermarks.",
        "Art style: 2D dark-fantasy painted RPG VFX (The Witcher aesthetic), crisp readable silhouette.",
        skillName ? `Skill: ${skillName} (${heroName || heroClass || "Witcher"}).` : "",
        userPrompt ? `User instruction: ${String(userPrompt).trim()}` : "Enhance visual impact, clarity, and dark-fantasy polish."
      ].filter(Boolean).join("\n");

      parts.unshift({ text: redrawPrompt });

      let lastErr = "Nenhum modelo de imagem Gemini disponível retornou imagem.";
      for (const modelName of IMAGE_GEMINI_MODELS) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const gemRes = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: {
                responseModalities: ["IMAGE", "TEXT"],
                temperature: 0.35
              }
            })
          });
          const gemJson = await gemRes.json().catch(() => ({}));
          if (!gemRes.ok) {
            lastErr = gemJson?.error?.message || `HTTP ${gemRes.status} (${modelName})`;
            if (gemRes.status === 429) {
              return res.status(429).json({ ok: false, error: `Cota Gemini atingida: ${lastErr}` });
            }
            continue;
          }
          const respParts = gemJson?.candidates?.[0]?.content?.parts || [];
          const imgPart = respParts.find((p) => p?.inlineData?.data);
          if (imgPart?.inlineData?.data) {
            return res.json({
              ok: true,
              model: modelName,
              referenceMode: refMode,
              imageBase64: imgPart.inlineData.data,
              mimeType: imgPart.inlineData.mimeType || "image/png",
              cols,
              rows,
              frameWidth: fw,
              frameHeight: fh,
              startFrame: Number(meta?.startFrame ?? 0),
              endFrame: Number(meta?.endFrame ?? Math.max(0, cols * rows - 1)),
              fps: Number(meta?.fps || 24)
            });
          }
          lastErr = `Modelo ${modelName} não retornou inlineData de imagem.`;
        } catch (err) {
          lastErr = err?.message || String(err);
        }
      }
      return res.status(502).json({ ok: false, error: lastErr });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/vfx/save-generated-sheet", checkAdminAuth, async (req, res) => {
    try {
      const {
        skillId, skillCode, monsterId, sourceType, skillKey, ruleIndex, actionIndex,
        imageBase64, dataUrl, frameWidth, frameHeight, cols, rows, startFrame, endFrame, fps, prefix,
        applyScope, sourceAnimId
      } = req.body || {};
      const rawImgStr = String(imageBase64 || dataUrl || "");
      const b64 = rawImgStr.replace(/^data:image\/\w+;base64,/, "");
      if (!b64 || b64.length < 100) {
        return res.status(400).json({ ok: false, error: "Imagem base64 inválida ou vazia." });
      }

      const fw = Math.max(16, Math.min(512, Math.round(Number(frameWidth || 192))));
      const fh = Math.max(16, Math.min(512, Math.round(Number(frameHeight || 192))));
      const c = Math.max(1, Math.min(32, Math.round(Number(cols || 5))));
      const r = Math.max(1, Math.min(32, Math.round(Number(rows || 3))));
      const total = c * r;
      const sF = Math.max(0, Math.min(total - 1, Math.round(Number(startFrame ?? 0))));
      const eF = Math.max(sF, Math.min(total - 1, Math.round(Number(endFrame ?? (total - 1)))));
      const safeFps = Math.max(6, Math.min(45, Math.round(Number(fps || 24))));
      const scope = applyScope === "all" && sourceAnimId ? "all" : "single";

      const slugSource = scope === "all"
        ? String(sourceAnimId).replace(/^anim_/, "")
        : String(skillCode || skillId || monsterId || "vfx");
      const slug = slugSource.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48);
      const safePrefix = scope === "all"
        ? "custom_shared"
        : (["erased", "copy", "new"].includes(String(prefix)) ? `custom_${prefix}` : "custom");
      const cleanKey = `${safePrefix}_${slug}_${Date.now()}`;
      const fileName = `${cleanKey}.webp`;
      const absOut = path.join(rootDir, "public", "assets", "animations", fileName);
      fs.writeFileSync(absOut, Buffer.from(b64, "base64"));

      const { path: mPath, manifestOnDisk } = scanAllAnimations(rootDir);
      const manifestEntry = {
        url: `/assets/animations/${fileName}`,
        file: `/assets/animations/${fileName}`,
        frameWidth: fw,
        frameHeight: fh,
        cell_w: fw,
        cell_h: fh,
        cols: c,
        rows: r,
        columns: c,
        frames: eF + 1,
        frame_count: eF + 1,
        startFrame: sF,
        endFrame: eF,
        anchorOffsetX: 0,
        anchorOffsetY: 0,
        visualFillRatio: 0.75,
        fps: safeFps
      };
      manifestOnDisk[cleanKey] = manifestEntry;
      fs.writeFileSync(mPath, JSON.stringify(manifestOnDisk, null, 2), "utf8");

      const animId = `anim_${cleanKey}`;
      let updatedSkillIds = [];
      let updatedMonstersCount = 0;

      if (scope === "all") {
        const srcId = String(sourceAnimId);
        const skMatch = await db.execute({ sql: "SELECT id FROM skills WHERE animation_id = ?", args: [srcId] });
        updatedSkillIds = skMatch.rows.map((row) => String(row.id));
        if (updatedSkillIds.length > 0) {
          await db.execute({ sql: "UPDATE skills SET animation_id = ? WHERE animation_id = ?", args: [animId, srcId] });
        }
        const mAll = await db.execute("SELECT id, skills, special_behaviors FROM monsters");
        for (const mRow of mAll.rows) {
          let dirtySk = false;
          let dirtySb = false;
          let skObj = null;
          let sbObj = null;
          if (mRow.skills && String(mRow.skills).includes(srcId)) {
            try {
              skObj = JSON.parse(mRow.skills);
              for (const k of Object.keys(skObj || {})) {
                if (skObj[k] && (skObj[k].vfx === srcId || skObj[k].animation_id === srcId)) {
                  if (skObj[k].vfx === srcId) skObj[k].vfx = animId;
                  if (skObj[k].animation_id === srcId) skObj[k].animation_id = animId;
                  dirtySk = true;
                }
              }
            } catch (_) {}
          }
          if (mRow.special_behaviors && String(mRow.special_behaviors).includes(srcId)) {
            try {
              sbObj = JSON.parse(mRow.special_behaviors);
              for (const rule of (sbObj?.rules || [])) {
                for (const act of (rule?.actions || [])) {
                  if (act && act.vfx === srcId) {
                    act.vfx = animId;
                    dirtySb = true;
                  }
                }
              }
            } catch (_) {}
          }
          if (dirtySk || dirtySb) {
            updatedMonstersCount += 1;
            if (dirtySk && dirtySb) {
              await db.execute({ sql: "UPDATE monsters SET skills = ?, special_behaviors = ? WHERE id = ?", args: [JSON.stringify(skObj), JSON.stringify(sbObj), String(mRow.id)] });
            } else if (dirtySk) {
              await db.execute({ sql: "UPDATE monsters SET skills = ? WHERE id = ?", args: [JSON.stringify(skObj), String(mRow.id)] });
            } else {
              await db.execute({ sql: "UPDATE monsters SET special_behaviors = ? WHERE id = ?", args: [JSON.stringify(sbObj), String(mRow.id)] });
            }
          }
        }
      } else if (skillId) {
        updatedSkillIds = [String(skillId)];
        await db.execute({
          sql: "UPDATE skills SET animation_id = ? WHERE id = ?",
          args: [animId, String(skillId)]
        });
      } else if (monsterId) {
        const mRes = await db.execute({ sql: "SELECT skills, special_behaviors FROM monsters WHERE id = ? LIMIT 1", args: [String(monsterId)] });
        if (mRes.rows.length > 0) {
          const mRow = mRes.rows[0];
          if (sourceType === "monster_skill" && skillKey) {
            const skObj = mRow.skills ? JSON.parse(mRow.skills) : {};
            if (skObj[skillKey]) {
              skObj[skillKey].vfx = animId;
              skObj[skillKey].animation_id = animId;
              await db.execute({ sql: "UPDATE monsters SET skills = ? WHERE id = ?", args: [JSON.stringify(skObj), String(monsterId)] });
              updatedMonstersCount = 1;
            }
          } else {
            const sb = mRow.special_behaviors ? JSON.parse(mRow.special_behaviors) : null;
            if (sb?.rules?.[Number(ruleIndex)]?.actions?.[Number(actionIndex)]) {
              sb.rules[Number(ruleIndex)].actions[Number(actionIndex)].vfx = animId;
              await db.execute({ sql: "UPDATE monsters SET special_behaviors = ? WHERE id = ?", args: [JSON.stringify(sb), String(monsterId)] });
              updatedMonstersCount = 1;
            }
          }
        }
      }

      await gameData.loadAll();
      gameEngine?.io?.emit("vfx_runtime_updated", {
        type: scope === "all" ? "all" : (skillId ? "skill" : "global"),
        applyScope: scope,
        sourceAnimId: sourceAnimId || null,
        updatedSkillIds,
        skillId: skillId || null,
        animId,
        cleanKey,
        manifestEntry,
        animation_id: animId,
        timestamp: Date.now()
      });

      res.json({
        ok: true,
        message: scope === "all"
          ? `Spritesheet atualizada para ${updatedSkillIds.length} skill(s) e ${updatedMonstersCount} monstro(s) (${animId})`
          : `Nova spritesheet salva e sincronizada (${animId})`,
        animId,
        cleanKey,
        manifestEntry,
        updatedSkillIds,
        updatedMonstersCount
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Conversão segura e reversível: aplica Armas 60 FPS canônicas apenas em skills melee físicas (preserva animation_id antigo)
  router.post("/vfx/apply-canonical-melee", checkAdminAuth, async (req, res) => {
    try {
      const skRes = await db.execute("SELECT id, hero_id, slot, code, name, description, target_mode, range, aoe_radius, animation_id, vfx_override FROM skills");
      const magicRe = /igni|aard|quen|yrden|axii|sinal|sign|cura|heal|buff|escudo mágico|shield|barreira|projétil|projetil|flecha|arrow|arco|bow|tiro|disparo|veneno|poison|bomba|bomb|meteoro|meteor|fogo|fire|gelo|ice|frost|raio|lightning|thunder|arcano|arcane|magia|magic|feitiç|spell|maldiç|curse|teleporte|blink|invoc|summon|totem|armadilha|trap|grito|warcry|aura/i;
      const thrustRe = /estocada|punhal|perfura|lança|lanca|investida|thrust|pierce|stab|lunge|rapier/i;
      const spinRe = /redemoinho|giro|ciclone|whirl|spin|tornado|furacão/i;
      const slamRe = /esmagar|golpe pesado|martelo|impacto|slam|crush|smash|cleave|heavy|devast/i;
      const casterMages = new Set(["yennefer", "triss", "keira", "philippa", "fringilla"]);

      const pickHeroWeapon = (heroId, skName) => {
        const h = String(heroId || "").toLowerCase();
        if (h === "geralt") return { weaponId: "weapon_aerondight", offhandId: "", lengthPx: 46, arcTint: "#ffffff" };
        if (h === "ciri") return { weaponId: "weapon_zireael", offhandId: "", lengthPx: 46, arcTint: "#4fd1c5" };
        if (h === "olgierd") {
          const isBlood = /rubro|sangue|blood|fúria|furia|crimson/i.test(skName);
          return { weaponId: "weapon_sabre_olgierd", offhandId: "", lengthPx: 46, arcTint: isBlood ? "#ff3b30" : "#ffffff" };
        }
        if (h === "eskel" || h === "lambert" || h === "vesemir") return { weaponId: "weapon_silver_sword", offhandId: "", lengthPx: 44, arcTint: "#ffffff" };
        if (h === "cerys") return { weaponId: "weapon_steel_sword", offhandId: "weapon_shield", lengthPx: 42, arcTint: "#ffffff" };
        if (h === "zoltan" || h === "hjalmar") return { weaponId: "weapon_axe", offhandId: "", lengthPx: 40, arcTint: "#ffffff" };
        if (h === "syanna" || h === "letho") return { weaponId: "weapon_dagger", offhandId: "", lengthPx: 32, arcTint: "#ffffff", defaultMotion: "thrust" };
        if (casterMages.has(h)) return { weaponId: "weapon_staff", offhandId: "", lengthPx: 48, arcTint: "#9f7aea" };
        if (h === "iorveth" || h === "roche" || h === "vernon" || h === "dandelion") return { weaponId: "weapon_curved_saber", offhandId: "", lengthPx: 44, arcTint: "#ffffff" };
        return { weaponId: "weapon_steel_sword", offhandId: "", lengthPx: 44, arcTint: "#ffffff" };
      };

      const updatedHeroes = new Set();
      let updatedCount = 0;

      for (const sk of skRes.rows) {
        const heroLower = String(sk.hero_id || "").toLowerCase();
        if (heroLower === "saskia" || heroLower === "morkvarg") {
          let sOv = {};
          try { sOv = sk.vfx_override ? JSON.parse(sk.vfx_override) : {}; } catch { sOv = {}; }
          if (sOv && typeof sOv === "object" && sOv.meleeEngine) {
            delete sOv.meleeEngine;
            const nextStr = Object.keys(sOv).length > 0 ? JSON.stringify(sOv) : null;
            await db.execute({ sql: "UPDATE skills SET vfx_override = ? WHERE id = ?", args: [nextStr, sk.id] });
          }
          continue;
        }
        const slotNum = Number(sk.slot || 0);
        const rng = Number(sk.range ?? 85);
        const tm = String(sk.target_mode || "single").toLowerCase();
        const txt = `${sk.name || ""} ${sk.code || ""}`;

        if (tm === "self" || tm === "ally" || tm === "projectile") continue;
        if (rng > 95 && slotNum !== 1) continue;
        if (magicRe.test(txt)) continue;
        if (casterMages.has(String(sk.hero_id || "").toLowerCase()) && slotNum !== 1) continue;

        let ov = {};
        try { ov = sk.vfx_override ? JSON.parse(sk.vfx_override) : {}; } catch { ov = {}; }
        if (!ov || typeof ov !== "object" || Array.isArray(ov)) ov = {};

        const spec = pickHeroWeapon(sk.hero_id, sk.name || "");
        let motion = spec.defaultMotion || "slash";
        if (thrustRe.test(txt)) motion = "thrust";
        else if (spinRe.test(txt)) motion = "spin";
        else if (slamRe.test(txt)) motion = "slam";

        ov.meleeEngine = {
          enabled: true,
          weaponId: spec.weaponId,
          offhandId: spec.offhandId || "",
          motion,
          lengthPx: spec.lengthPx,
          durationMs: motion === "slam" ? 260 : (motion === "spin" ? 240 : 200),
          arcEnabled: true,
          arcTint: spec.arcTint || "#ffffff",
          arcScale: 1.0,
          lungePx: motion === "thrust" ? 8 : 6,
          handOffsetX: 0,
          handOffsetY: 0,
          hitFlash: true
        };

        await db.execute({
          sql: "UPDATE skills SET vfx_override = ? WHERE id = ?",
          args: [JSON.stringify(ov), String(sk.id)]
        });
        updatedCount += 1;
        updatedHeroes.add(String(sk.hero_id || ""));
      }

      await gameData.loadAll();
      gameEngine?.io?.emit("vfx_runtime_updated", {
        type: "global",
        timestamp: Date.now()
      });

      res.json({
        ok: true,
        updatedCount,
        heroesCount: updatedHeroes.size,
        message: `${updatedCount} skills melee atualizadas para 60 FPS em ${updatedHeroes.size} heróis.`
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Limpeza automática única ao iniciar: remove meleeEngine errado (Morkvarg/garras/magias) e ajusta tamanhos chibi
  setTimeout(async () => {
    try {
      const skRes = await db.execute("SELECT id, hero_id, slot, name, target_mode, range, animation_id, vfx_override FROM skills WHERE vfx_override IS NOT NULL AND vfx_override LIKE '%meleeEngine%'");
      const exclPrefixes = ["anim_thunder", "anim_fire", "anim_breath", "anim_wind", "anim_magic", "anim_cure", "anim_recovery", "anim_state", "anim_mist", "anim_earth", "anim_30fps_fa01_"];
      const exclRe = /garra|mordida|dilacera|ulvo|claw|bite|faro|salto predat|igni|aard|quen|yrden|axii|sinal|cura|heal|buff|escudo|barreira|projétil|projetil|flecha|arrow|arco|bow|tiro|disparo|veneno|poison|bomba|meteoro|fogo|fire|gelo|ice|frost|raio|relampago|lightning|thunder|arcano|arcane|magia|magic|feitiç|spell|maldiç|curse|teleporte|blink|invoc|summon|totem|armadilha|trap|grito|warcry|aura|centelha/i;
      const mages = new Set(["yennefer", "triss", "keira", "philippa", "fringilla"]);
      let fixed = 0;

      for (const sk of skRes.rows) {
        let ov = null;
        try { ov = JSON.parse(sk.vfx_override); } catch { continue; }
        if (!ov || typeof ov !== "object" || !ov.meleeEngine) continue;

        const h = String(sk.hero_id || "").toLowerCase();
        const tm = String(sk.target_mode || "single").toLowerCase();
        const rng = Number(sk.range ?? 85);
        const animId = String(sk.animation_id || "").toLowerCase();
        const txt = `${sk.name || ""} ${sk.id || ""} ${animId}`;
        const isExcluded = (
          h === "morkvarg" ||
          mages.has(h) ||
          tm === "self" || tm === "ally" || tm === "ranged" || tm === "projectile" ||
          rng > 105 ||
          exclPrefixes.some((p) => animId.startsWith(p)) ||
          exclRe.test(txt)
        );

        let dirty = false;
        if (isExcluded && ov.meleeEngine.enabled === true) {
          delete ov.meleeEngine;
          dirty = true;
        } else if (ov.meleeEngine.enabled === true) {
          if (h.includes("vlodimir") && ov.meleeEngine.weaponId === "weapon_dagger") {
            ov.meleeEngine.weaponId = "weapon_sabre_olgierd";
            ov.meleeEngine.lengthPx = 38;
            dirty = true;
          }
          const wid = String(ov.meleeEngine.weaponId || "");
          const targetLen = wid === "weapon_dagger" ? 27 : (wid === "weapon_axe" ? 33 : (wid === "weapon_spear" || wid === "weapon_staff" ? 42 : 38));
          if (Number(ov.meleeEngine.lengthPx || 0) !== targetLen) {
            ov.meleeEngine.lengthPx = targetLen;
            dirty = true;
          }
          if (Number(ov.meleeEngine.durationMs || 0) < 200) {
            ov.meleeEngine.durationMs = 220;
            dirty = true;
          }
          if (ov.meleeEngine.arcEnabled === true) {
            ov.meleeEngine.arcEnabled = false;
            dirty = true;
          }
        }
        if (dirty) {
          const nextJson = Object.keys(ov).length > 0 ? JSON.stringify(ov) : null;
          await db.execute({ sql: "UPDATE skills SET vfx_override = ? WHERE id = ?", args: [nextJson, String(sk.id)] });
          fixed += 1;
        }
      }
      if (fixed > 0) {
        await gameData.loadAll();
        console.log(`[VFX Cleanup] ${fixed} override(s) meleeEngine ajustado(s) para padrão chibi limpo.`);
      }
    } catch (err) {
      console.warn("[VFX Cleanup] Aviso:", err.message);
    }
  }, 1500);
}
