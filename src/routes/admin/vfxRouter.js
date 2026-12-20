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

function readAnimationsManifest(rootDir) {
  const mPath = path.join(rootDir, "public", "assets", "animations", "manifest.json");
  try {
    const raw = JSON.parse(fs.readFileSync(mPath, "utf8"));
    const clean = {};
    for (const [k, v] of Object.entries(raw || {})) {
      if (String(k).startsWith("60FPS_")) continue;
      clean[k] = v;
    }
    return { path: mPath, data: clean };
  } catch {
    return { path: mPath, data: {} };
  }
}

function readPvfxCatalog(rootDir) {
  const cPath = path.join(rootDir, "public", "assets", "vfx", "pvfx_catalog.json");
  try {
    return JSON.parse(fs.readFileSync(cPath, "utf8"));
  } catch {
    return { effects: [] };
  }
}

function validateAnimationAsset(rootDir, animId) {
  const raw = String(animId || "").trim();
  if (!raw) return { ok: false, error: "animation_id vazio." };
  if (raw.includes("60FPS_")) {
    return { ok: false, error: "Animações 60FPS_ estão desativadas." };
  }

  const { data: manifest } = readAnimationsManifest(rootDir);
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
    return { ok: false, error: `Animação '${raw}' não existe em manifest.json.` };
  }
  const rel = String(meta.file || meta.url || "").replace(/^\/+/, "");
  const abs = path.join(rootDir, "public", rel);
  if (!rel || !fs.existsSync(abs)) {
    return { ok: false, error: `Arquivo .webp de '${raw}' ausente no disco (${rel}).` };
  }
  return { ok: true, id: `anim_${clean}`, cleanKey: clean, isPvfx: false, meta, absPath: abs };
}

function sanitizeVfxOverride(raw = {}) {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "vfx_override deve ser um objeto JSON." };
  }
  const out = {};
  if (raw.scale !== undefined && raw.scale !== null && raw.scale !== "") {
    const v = Number(raw.scale);
    if (!Number.isFinite(v) || v < 0.15 || v > 3.0) {
      return { ok: false, error: "Escala inválida (permitido: 0.15 a 3.0)." };
    }
    out.scale = Math.round(v * 100) / 100;
  }
  if (raw.fps !== undefined && raw.fps !== null && raw.fps !== "") {
    const v = Number(raw.fps);
    if (!Number.isFinite(v) || v < 6 || v > 60) {
      return { ok: false, error: "FPS inválido (permitido: 6 a 60)." };
    }
    out.fps = Math.round(v);
  }
  if (raw.startFrame !== undefined && raw.startFrame !== null && raw.startFrame !== "") {
    const v = Math.max(0, Math.round(Number(raw.startFrame) || 0));
    out.startFrame = v;
  }
  if (raw.endFrame !== undefined && raw.endFrame !== null && raw.endFrame !== "") {
    const v = Math.max(0, Math.round(Number(raw.endFrame) || 0));
    out.endFrame = out.startFrame !== undefined ? Math.max(out.startFrame, v) : v;
  }
  if (raw.offsetX !== undefined && raw.offsetX !== null && raw.offsetX !== "") {
    const v = Number(raw.offsetX);
    if (!Number.isFinite(v) || v < -200 || v > 200) {
      return { ok: false, error: "Offset X inválido (permitido: -200 a 200)." };
    }
    out.offsetX = Math.round(v);
  }
  if (raw.offsetY !== undefined && raw.offsetY !== null && raw.offsetY !== "") {
    const v = Number(raw.offsetY);
    if (!Number.isFinite(v) || v < -200 || v > 200) {
      return { ok: false, error: "Offset Y inválido (permitido: -200 a 200)." };
    }
    out.offsetY = Math.round(v);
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
      return { ok: false, error: "Cor de rastro (trailColor) inválida. Use formato #RRGGBB." };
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
  if (raw.flipX !== undefined && raw.flipX !== null) {
    out.flipX = Boolean(raw.flipX);
  }
  if (raw.autoAim !== undefined && raw.autoAim !== null) {
    out.autoAim = Boolean(raw.autoAim);
  }
  if (raw.blendMode !== undefined && raw.blendMode !== null && raw.blendMode !== "") {
    const bm = String(raw.blendMode).toUpperCase();
    if (bm === "NORMAL" || bm === "ADD") out.blendMode = bm;
  }
  if (raw.followTarget !== undefined && raw.followTarget !== null) {
    out.followTarget = Boolean(raw.followTarget);
  }
  if (raw.range !== undefined && raw.range !== null && raw.range !== "") {
    const r = Number(raw.range);
    if (!Number.isFinite(r) || r < 20 || r > 1200) {
      return { ok: false, error: "Alcance inválido (permitido: 20 a 1200)." };
    }
    out.range = Math.round(r);
  }
  return { ok: true, value: Object.keys(out).length > 0 ? out : null };
}

async function callGeminiJson(promptText) {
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
  for (const modelName of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2 }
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
    const { data: manifest } = readAnimationsManifest(rootDir);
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
          monsterBehaviors.push({
            id: m.id,
            name: m.name,
            sprite: mSprite,
            spriteUrl: mSpriteUrl,
            scale: Number(m.scale || 1.0),
            isBoss: Number(m.is_boss || 0) === 1,
            sourceType: "monster_skill",
            skillKey: skKey,
            ruleName: skObj.name || skKey,
            range: Number(skObj.range || 85),
            vfx: vfxId,
            vfx_override: skObj.vfx_override || null
          });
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

    return { manifest, pvfx, usageMap, heroes, monsters, allHeroSkills, monsterBehaviors, testTargets, simMaps };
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
        const { path: mPath, data: manifest } = readAnimationsManifest(rootDir);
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
      const { skillId, animation_id, vfx_override, range } = req.body || {};
      const sid = String(skillId || "").trim();
      if (!sid) return res.status(400).json({ ok: false, error: "skillId obrigatório." });

      const sRes = await db.execute({ sql: "SELECT id, hero_id, slot, name, animation_id, range FROM skills WHERE id = ? LIMIT 1", args: [sid] });
      if (sRes.rows.length === 0) return res.status(404).json({ ok: false, error: `Skill '${sid}' não encontrada.` });
      const prevSkill = sRes.rows[0];

      let nextAnimId = prevSkill.animation_id;
      if (animation_id !== undefined && animation_id !== null && String(animation_id).trim() !== "") {
        const check = validateAnimationAsset(rootDir, animation_id);
        if (!check.ok) return res.status(400).json({ ok: false, error: check.error });
        nextAnimId = check.id;
      }

      const ovCheck = sanitizeVfxOverride(vfx_override);
      if (!ovCheck.ok) return res.status(400).json({ ok: false, error: ovCheck.error });
      const cleanOv = ovCheck.value;

      const nextRange = (range !== undefined && range !== null && range !== "")
        ? Math.max(20, Math.min(1200, Math.round(Number(range) || prevSkill.range || 85)))
        : Number(prevSkill.range || 85);

      const upd = await db.execute({
        sql: "UPDATE skills SET animation_id = ?, range = ?, vfx_override = ? WHERE id = ?",
        args: [nextAnimId, nextRange, cleanOv ? JSON.stringify(cleanOv) : null, sid]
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
        range: nextRange,
        vfx_override: cleanOv,
        timestamp: Date.now()
      });

      res.json({
        ok: true,
        message: `DB OK • Cache OK • Jogo Sincronizado (${prevSkill.hero_id} [${prevSkill.slot}])`,
        skillId: sid,
        animation_id: nextAnimId,
        range: nextRange,
        vfx_override: cleanOv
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

  router.post("/vfx/gemini-suggest", checkAdminAuth, async (req, res) => {
    try {
      const { skillId, hero_class, name, description, target_mode, range, aoe_radius, current_animation_id, userPrompt } = req.body || {};
      const { data: manifest } = readAnimationsManifest(rootDir);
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

      const { data: manifest } = readAnimationsManifest(rootDir);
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

      const { animation_id, skillName, heroName, userPrompt } = req.body || {};
      const chk = validateAnimationAsset(rootDir, animation_id || "anim_steel_slash");
      if (!chk.ok) return res.status(400).json({ ok: false, error: chk.error });

      const meta = chk.isPvfx ? chk.entry : chk.meta;
      const cols = Math.max(1, Number(meta?.cols || meta?.columns || 5));
      const rows = Math.max(1, Number(meta?.rows || Math.ceil(Number(meta?.frames || meta?.frameCount || 10) / cols)));
      const fw = Math.max(32, Number(meta?.frameWidth || 192));
      const fh = Math.max(32, Number(meta?.frameHeight || 192));
      const imgBuf = fs.readFileSync(chk.absPath);
      const mimeType = chk.absPath.toLowerCase().endsWith(".png") ? "image/png" : "image/webp";

      const redrawPrompt = [
        "Redraw and restyle this 2D game VFX spritesheet while keeping the EXACT grid layout and frame timing.",
        `Grid layout: EXACTLY ${cols} columns by ${rows} rows (each cell ${fw}x${fh}px, centered inside each cell, zero overlap across cell borders).`,
        "Background MUST be solid pure chroma-key green #00FF00 (RGB 0, 255, 0) with NO grid lines, NO text, NO numbers, NO watermarks.",
        "Art style: 2D dark-fantasy painted RPG VFX (The Witcher aesthetic), crisp readable silhouette.",
        skillName ? `Skill: ${skillName} (${heroName || "Witcher"}).` : "",
        userPrompt ? `User instruction: ${String(userPrompt).trim()}` : "Enhance visual impact, clarity, and dark-fantasy polish."
      ].filter(Boolean).join("\n");

      let lastErr = "Nenhum modelo de imagem Gemini disponível retornou imagem.";
      for (const modelName of IMAGE_GEMINI_MODELS) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const gemRes = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{
                parts: [
                  { text: redrawPrompt },
                  { inlineData: { mimeType, data: imgBuf.toString("base64") } }
                ]
              }],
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
          const parts = gemJson?.candidates?.[0]?.content?.parts || [];
          const imgPart = parts.find((p) => p?.inlineData?.data);
          if (imgPart?.inlineData?.data) {
            return res.json({
              ok: true,
              model: modelName,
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
        skillId, monsterId, sourceType, skillKey, ruleIndex, actionIndex,
        imageBase64, frameWidth, frameHeight, cols, rows, startFrame, endFrame, fps
      } = req.body || {};
      const b64 = String(imageBase64 || "").replace(/^data:image\/\w+;base64,/, "");
      if (!b64 || b64.length < 100) {
        return res.status(400).json({ ok: false, error: "Imagem base64 inválida ou vazia." });
      }

      const fw = Math.max(32, Math.min(512, Math.round(Number(frameWidth || 192))));
      const fh = Math.max(32, Math.min(512, Math.round(Number(frameHeight || 192))));
      const c = Math.max(1, Math.min(16, Math.round(Number(cols || 5))));
      const r = Math.max(1, Math.min(16, Math.round(Number(rows || 3))));
      const total = c * r;
      const sF = Math.max(0, Math.min(total - 1, Math.round(Number(startFrame ?? 0))));
      const eF = Math.max(sF, Math.min(total - 1, Math.round(Number(endFrame ?? (total - 1)))));
      const safeFps = Math.max(6, Math.min(45, Math.round(Number(fps || 24))));

      const slug = String(skillId || monsterId || "vfx").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40);
      const cleanKey = `custom_${slug}_${Date.now()}`;
      const fileName = `${cleanKey}.webp`;
      const absOut = path.join(rootDir, "public", "assets", "animations", fileName);
      fs.writeFileSync(absOut, Buffer.from(b64, "base64"));

      const { path: mPath, data: manifest } = readAnimationsManifest(rootDir);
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
      manifest[cleanKey] = manifestEntry;
      fs.writeFileSync(mPath, JSON.stringify(manifest, null, 2), "utf8");

      const animId = `anim_${cleanKey}`;
      if (skillId) {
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
            }
          } else {
            const sb = mRow.special_behaviors ? JSON.parse(mRow.special_behaviors) : null;
            if (sb?.rules?.[Number(ruleIndex)]?.actions?.[Number(actionIndex)]) {
              sb.rules[Number(ruleIndex)].actions[Number(actionIndex)].vfx = animId;
              await db.execute({ sql: "UPDATE monsters SET special_behaviors = ? WHERE id = ?", args: [JSON.stringify(sb), String(monsterId)] });
            }
          }
        }
      }

      await gameData.loadAll();
      gameEngine?.io?.emit("vfx_runtime_updated", {
        type: skillId ? "skill" : "global",
        skillId: skillId || null,
        animId,
        cleanKey,
        manifestEntry,
        animation_id: animId,
        timestamp: Date.now()
      });

      res.json({
        ok: true,
        message: `Nova VFX gerada, salva e sincronizada (${animId})`,
        animId,
        cleanKey,
        manifestEntry
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });
}
