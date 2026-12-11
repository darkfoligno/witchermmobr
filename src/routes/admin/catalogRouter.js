import fs from "fs";
import path from "path";
import { db } from "../../db/client.js";
import { gameData } from "../../game/GameData.js";
import { saveUploadedMedia, upsertMediaManifest } from "../../storage/mediaStorage.js";
import { validateSkillFormula } from "../../security/formulaParser.js";
import { UseEffectSchema, LegacyUseEffectSchema, validateWithSchema } from "../../security/schemas.js";
import { validateBase64Upload, sanitizeSafeKey, safeResolveInside } from "../../security/uploadValidator.js";
import { ensureSwitchesAndVariables } from "./helpers.js";

let catalogSchemaEnsured = false;
async function ensureCatalogSchema() {
  if (catalogSchemaEnsured) return;
  try {
    const skInfo = await db.execute("PRAGMA table_info(skills)");
    const skCols = new Set((skInfo.rows || []).map((r) => String(r.name)));
    if (!skCols.has("damage_base")) await db.execute("ALTER TABLE skills ADD COLUMN damage_base REAL DEFAULT 0");
    if (!skCols.has("scaling_stat")) await db.execute("ALTER TABLE skills ADD COLUMN scaling_stat TEXT DEFAULT 'attack'");
    if (!skCols.has("effect_chance")) await db.execute("ALTER TABLE skills ADD COLUMN effect_chance REAL DEFAULT 100");
    if (!skCols.has("aoe_radius")) await db.execute("ALTER TABLE skills ADD COLUMN aoe_radius INTEGER DEFAULT 0");
    if (!skCols.has("effect_duration_ms")) await db.execute("ALTER TABLE skills ADD COLUMN effect_duration_ms INTEGER DEFAULT 0");
    if (!skCols.has("vfx_config")) await db.execute("ALTER TABLE skills ADD COLUMN vfx_config TEXT DEFAULT '{}'");
    await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_skills_hero_slot ON skills(hero_id, slot)").catch(() => {});

    const qInfo = await db.execute("PRAGMA table_info(game_quests)");
    const qCols = new Set((qInfo.rows || []).map((r) => String(r.name)));
    if (!qCols.has("required_count")) await db.execute("ALTER TABLE game_quests ADD COLUMN required_count INTEGER DEFAULT 1");
    catalogSchemaEnsured = true;
  } catch (err) {
    console.warn("[Admin/Catalog] Aviso ao garantir schema extra:", err.message);
  }
}

export function registerCatalogRoutes(router, { checkAdminAuth, rootDir }) {
  ensureCatalogSchema().catch(() => {});
  router.get("/game-events", checkAdminAuth, async (_req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM game_events ORDER BY starts_at DESC");
      res.json(rs.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/game-events", checkAdminAuth, async (req, res) => {
    try {
      const { id, name, type, multiplier, starts_at, ends_at, message, enabled } = req.body || {};
      if (!name || typeof name !== "string") return res.status(400).json({ ok: false, error: "Nome do evento é obrigatório." });
      const evId = id || `gev_${Date.now()}`;
      const rawMult = Number(multiplier ?? 1.5);
      const safeMult = Number.isFinite(rawMult) ? Math.max(0.1, Math.min(10, rawMult)) : 1.5;
      await db.execute({
        sql: `INSERT INTO game_events (id, name, type, multiplier, starts_at, ends_at, message, enabled)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                name = excluded.name, type = excluded.type, multiplier = excluded.multiplier,
                starts_at = excluded.starts_at, ends_at = excluded.ends_at, message = excluded.message, enabled = excluded.enabled`,
        args: [evId, name.slice(0, 120), type || "exp_boost", safeMult, starts_at || new Date().toISOString(), ends_at || null, message || "", enabled ? 1 : 0]
      });
      res.json({ ok: true, id: evId });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/game-events/:id", checkAdminAuth, async (req, res) => {
    try {
      await db.execute({ sql: "DELETE FROM game_events WHERE id = ?", args: [req.params.id] });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });


  // 2. ITENS & ALQUIMIA
  router.get("/items", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM items ORDER BY name ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/items", checkAdminAuth, async (req, res) => {
    try {
      const { id, code, name, type, description, value, stat_bonus, icon, rarity, equip_slot, use_effect, max_stack, tradeable, icon_url, allowed_heroes, status } = req.body;
      const itemId = id || `it_${String(code || "item").toLowerCase().replace(/\s+/g, "_")}`;

      let itemStatus = status === "unimplemented" ? "unimplemented" : (status === "active" ? "active" : null);
      if (!itemStatus) {
        const existingRes = await db.execute({ sql: "SELECT status FROM items WHERE id = ?", args: [itemId] });
        itemStatus = existingRes.rows?.[0]?.status === "unimplemented" ? "unimplemented" : "active";
      }

      // 1.1 / 1.7 Validação estrita de items.use_effect (permite chaves nativas [A-Z0-9_:-] ou formato legado quando status === 'unimplemented')
      let validatedUseEffect = null;
      if (use_effect !== null && use_effect !== undefined && String(use_effect).trim() !== "") {
        const effStr = String(use_effect).trim();
        if (typeof use_effect === "string" && /^[A-Z0-9_:-]{2,80}$/.test(effStr)) {
          validatedUseEffect = effStr;
        } else {
          const effCheck = validateWithSchema(UseEffectSchema, use_effect, 16 * 1024);
          if (effCheck.ok) {
            validatedUseEffect = JSON.stringify(effCheck.value);
          } else if (itemStatus === "unimplemented") {
            const legacyCheck = validateWithSchema(LegacyUseEffectSchema, use_effect, 16 * 1024);
            if (!legacyCheck.ok) {
              return res.status(400).json({ ok: false, error: `use_effect legado inválido: ${legacyCheck.error}` });
            }
            validatedUseEffect = JSON.stringify(legacyCheck.value);
          } else {
            return res.status(400).json({ ok: false, error: `use_effect inválido (use ações predefinidas JSON): ${effCheck.error}` });
          }
        }
      }

      await db.execute({
        sql: `INSERT INTO items (id, code, name, type, description, value, stat_bonus, icon, rarity, equip_slot, use_effect, max_stack, tradeable, icon_url, allowed_heroes, status)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                code = excluded.code,
                name = excluded.name,
                type = excluded.type,
                description = excluded.description,
                value = excluded.value,
                stat_bonus = excluded.stat_bonus,
                icon = excluded.icon,
                rarity = excluded.rarity,
                equip_slot = excluded.equip_slot,
                use_effect = excluded.use_effect,
                max_stack = excluded.max_stack,
                tradeable = excluded.tradeable,
                icon_url = excluded.icon_url,
                allowed_heroes = excluded.allowed_heroes,
                status = excluded.status`,
        args: [
          itemId, code, name, type, description, value ?? 1,
          typeof stat_bonus === "object" ? JSON.stringify(stat_bonus) : stat_bonus || "{}",
          icon || "potion", rarity || "comum", equip_slot || null, validatedUseEffect,
          max_stack ?? 20, tradeable ?? 1, icon_url || null,
          allowed_heroes || "all", itemStatus
        ]
      });

      await gameData.loadAll();
      if (gameEngine?.io) {
        gameEngine.io.emit("world_data_updated", { type: "items", itemId });
      }
      res.json({ ok: true, id: itemId, status: itemStatus });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/items/:id", checkAdminAuth, async (req, res) => {
    try {
      const itemId = req.params.id;
      const refs = [];

      const inv = await db.execute({ sql: "SELECT COUNT(*) as c FROM inventory WHERE item_id = ?", args: [itemId] });
      if (Number(inv.rows[0]?.c || 0) > 0) refs.push(`inventory (${inv.rows[0].c})`);

      const lt = await db.execute({ sql: "SELECT COUNT(*) as c FROM loot_tables WHERE item_id = ?", args: [itemId] });
      if (Number(lt.rows[0]?.c || 0) > 0) refs.push(`loot_tables (${lt.rows[0].c})`);

      const gq = await db.execute({ sql: "SELECT COUNT(*) as c FROM game_quests WHERE reward_item_id = ? OR target_item_id = ?", args: [itemId, itemId] });
      if (Number(gq.rows[0]?.c || 0) > 0) refs.push(`game_quests (${gq.rows[0].c})`);

      const wb = await db.execute({ sql: "SELECT COUNT(*) as c FROM world_bosses WHERE reward_item_id = ?", args: [itemId] });
      if (Number(wb.rows[0]?.c || 0) > 0) refs.push(`world_bosses (${wb.rows[0].c})`);

      const mailRs = await db.execute("SELECT id, items FROM mail WHERE items IS NOT NULL AND items != '[]'");
      let mailCount = 0;
      for (const mr of mailRs.rows || []) {
        try {
          const arr = JSON.parse(mr.items || "[]");
          if (Array.isArray(arr) && arr.some((x) => (x?.itemId || x?.id) === itemId)) mailCount++;
        } catch {}
      }
      if (mailCount > 0) refs.push(`mail (${mailCount})`);

      const npcsRs = await db.execute("SELECT id, shop_items FROM npcs WHERE shop_items IS NOT NULL AND shop_items != '[]'");
      const npcMatches = [];
      for (const nr of npcsRs.rows || []) {
        try {
          const arr = JSON.parse(nr.shop_items || "[]");
          if (Array.isArray(arr) && arr.some((x) => (typeof x === "string" ? x : (x?.itemId || x?.id)) === itemId)) {
            npcMatches.push(nr.id);
          }
        } catch {}
      }
      if (npcMatches.length > 0) refs.push(`npcs.shop_items (${npcMatches.join(",")})`);

      const heroesRs = await db.execute("SELECT id, initial_equipment FROM hero_classes WHERE initial_equipment IS NOT NULL");
      const heroMatches = [];
      for (const hr of heroesRs.rows || []) {
        try {
          const raw = JSON.parse(hr.initial_equipment || "{}");
          const vals = Array.isArray(raw) ? raw : Object.values(raw || {});
          if (vals.includes(itemId)) heroMatches.push(hr.id);
        } catch {}
      }
      if (heroMatches.length > 0) refs.push(`hero_classes.initial_equipment (${heroMatches.join(",")})`);

      if (refs.length > 0) {
        return res.status(409).json({
          ok: false,
          error: `Não é possível excluir o item '${itemId}': item em uso em ${refs.join(", ")}.`
        });
      }

      await db.execute({ sql: "DELETE FROM items WHERE id = ?", args: [itemId] });
      await gameData.loadAll();
      res.json({ ok: true, message: "Item excluído com sucesso." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 2.1 GERADOR DE SCRIPTS E EFEITOS DE ITENS COM GEMINI IA


  // 4. HABILIDADES [1..8]
  router.get("/skills", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM skills ORDER BY hero_id ASC, slot ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/skills/:id", checkAdminAuth, async (req, res) => {
    try {
      await ensureCatalogSchema();
      const {
        name, energy_cost, cooldown_ms, damage_multiplier, description,
        animation_id, icon_url, required_level, range, range_px,
        formula, damage_formula, effect_type, duration_ms, state_id,
        hero_id, key_slot, type, damage_base, scaling_stat, effect_chance, aoe_radius, effect_duration_ms
      } = req.body || {};

      // #37: Valida tanto `formula` quanto `damage_formula` contra a whitelist segura (rejeita process.exit, eval, require, etc.)
      const rawFormula = (formula !== undefined && formula !== null && String(formula).trim() !== "")
        ? formula
        : ((damage_formula !== undefined && damage_formula !== null && String(damage_formula).trim() !== "") ? damage_formula : null);
      if (rawFormula !== null) {
        const fCheck = validateSkillFormula(rawFormula);
        if (!fCheck.valid) {
          return res.status(400).json({ ok: false, error: `Fórmula inválida: ${fCheck.error}` });
        }
      }
      // Se ambos vierem preenchidos, valida ambos para nunca aceitar expressão maliciosa em nenhum campo
      if (damage_formula !== undefined && damage_formula !== null && String(damage_formula).trim() !== "" && damage_formula !== rawFormula) {
        const fCheck2 = validateSkillFormula(damage_formula);
        if (!fCheck2.valid) {
          return res.status(400).json({ ok: false, error: `Fórmula inválida: ${fCheck2.error}` });
        }
      }

      const toNumOrNull = (v) => (v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
      const toIntOrNull = (v) => (v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v)) ? parseInt(v, 10) : null);
      const effRange = toIntOrNull(range ?? range_px);

      const existsRes = await db.execute({ sql: "SELECT id FROM skills WHERE id = ? LIMIT 1", args: [req.params.id] });
      if (existsRes.rows.length > 0) {
        await db.execute({
          sql: `UPDATE skills SET
                  name = COALESCE(?, name),
                  hero_id = COALESCE(?, hero_id),
                  slot = COALESCE(?, slot),
                  energy_cost = COALESCE(?, energy_cost),
                  cooldown_ms = COALESCE(?, cooldown_ms),
                  damage_multiplier = COALESCE(?, damage_multiplier),
                  description = COALESCE(?, description),
                  animation_id = COALESCE(?, animation_id),
                  icon_url = COALESCE(?, icon_url),
                  required_level = COALESCE(?, required_level),
                  range = COALESCE(?, range),
                  formula = COALESCE(?, formula),
                  target_mode = COALESCE(?, target_mode),
                  effect_type = COALESCE(?, effect_type),
                  duration_ms = COALESCE(?, duration_ms),
                  state_id = CASE WHEN ? IS NOT NULL THEN ? ELSE state_id END,
                  damage_base = COALESCE(?, damage_base),
                  scaling_stat = COALESCE(?, scaling_stat),
                  effect_chance = COALESCE(?, effect_chance),
                  aoe_radius = COALESCE(?, aoe_radius),
                  effect_duration_ms = COALESCE(?, effect_duration_ms)
                WHERE id = ?`,
          args: [
            name ?? null,
            hero_id ?? null,
            toIntOrNull(req.body?.slot ?? key_slot),
            toNumOrNull(energy_cost),
            toIntOrNull(cooldown_ms),
            toNumOrNull(damage_multiplier),
            description ?? null,
            animation_id ?? null,
            icon_url ?? null,
            toIntOrNull(required_level),
            effRange,
            rawFormula ?? null,
            req.body?.target_mode ?? null,
            effect_type ?? null,
            toIntOrNull(duration_ms ?? effect_duration_ms),
            state_id !== undefined ? state_id : null,
            state_id !== undefined ? state_id : null,
            toNumOrNull(damage_base),
            scaling_stat ?? null,
            toNumOrNull(effect_chance),
            toIntOrNull(aoe_radius ?? req.body?.radius),
            toIntOrNull(effect_duration_ms ?? duration_ms),
            req.params.id
          ]
        });
      } else {
        await db.execute({
          sql: `INSERT INTO skills (
                  id, hero_id, slot, name, energy_cost, cooldown_ms, damage_multiplier,
                  description, animation_id, icon_url, required_level, range, formula, target_mode, effect_type, duration_ms, state_id,
                  damage_base, scaling_stat, effect_chance, aoe_radius, effect_duration_ms
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            req.params.id,
            hero_id ?? "generic",
            toIntOrNull(req.body?.slot ?? key_slot) ?? 1,
            name ?? req.params.id,
            toNumOrNull(energy_cost) ?? 10,
            toIntOrNull(cooldown_ms) ?? 1500,
            toNumOrNull(damage_multiplier) ?? 1.0,
            description ?? "",
            animation_id ?? "anim_slash",
            icon_url ?? "/assets/icons/sk_sword.png",
            toIntOrNull(required_level) ?? 1,
            effRange ?? 80,
            rawFormula ?? null,
            req.body?.target_mode ?? "single_enemy",
            effect_type ?? "damage",
            toIntOrNull(duration_ms ?? effect_duration_ms) ?? 0,
            state_id ?? null,
            toNumOrNull(damage_base) ?? 0,
            scaling_stat ?? "attack",
            toNumOrNull(effect_chance) ?? 100,
            toIntOrNull(aoe_radius ?? req.body?.radius) ?? 0,
            toIntOrNull(effect_duration_ms ?? duration_ms) ?? 0
          ]
        });
      }

      await gameData.loadAll();
      res.json({ ok: true, id: req.params.id, message: "Habilidade salva com sucesso!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });


  // 6. PATCH NOTES
  router.get("/patch-notes", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM patch_notes ORDER BY created_at DESC LIMIT 20");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/patch-notes", checkAdminAuth, async (req, res) => {
    try {
      const { version, title, body } = req.body;
      const stripHtml = (s) => String(s || "").replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "").replace(/<[^>]*>/g, "").trim();
      const safeVer = stripHtml(version).slice(0, 40);
      const safeTitle = stripHtml(title).slice(0, 120);
      const safeBody = stripHtml(body).slice(0, 8000);
      if (!safeVer || !safeTitle || !safeBody) {
        return res.status(400).json({ ok: false, error: "Versão, título e conteúdo são obrigatórios." });
      }
      const id = `pn_${Date.now()}`;
      await db.execute({
        sql: "INSERT INTO patch_notes (id, version, title, body) VALUES (?, ?, ?, ?)",
        args: [id, safeVer, safeTitle, safeBody]
      });
      res.json({ ok: true, id });
    } catch (err) {
      console.error("[Admin/PatchNotes] Erro:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao salvar patch note." });
    }
  });


  // 9. SWITCHES & VARIÁVEIS (RPG MAKER DATABASE)
  router.get("/switches", checkAdminAuth, async (req, res) => {
    try {
      await ensureSwitchesAndVariables();
      const r = await db.execute("SELECT * FROM game_switches ORDER BY id ASC");
      res.json(r.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/switches/:id", checkAdminAuth, async (req, res) => {
    try {
      await ensureSwitchesAndVariables();
      const { name, value } = req.body;
      const id = parseInt(req.params.id, 10);
      await db.execute({
        sql: "UPDATE game_switches SET name = COALESCE(?, name), value = COALESCE(?, value), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        args: [name !== undefined ? name : null, value !== undefined ? (value ? 1 : 0) : null, id]
      });
      res.json({ ok: true, id, name, value });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/variables", checkAdminAuth, async (req, res) => {
    try {
      await ensureSwitchesAndVariables();
      const r = await db.execute("SELECT * FROM game_variables ORDER BY id ASC");
      res.json(r.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/variables/:id", checkAdminAuth, async (req, res) => {
    try {
      await ensureSwitchesAndVariables();
      const { name, value } = req.body;
      const id = parseInt(req.params.id, 10);
      await db.execute({
        sql: "UPDATE game_variables SET name = COALESCE(?, name), value = COALESCE(?, value), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        args: [name !== undefined ? name : null, value !== undefined ? parseInt(value, 10) : null, id]
      });
      res.json({ ok: true, id, name, value });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });


  // 13. GERENCIADOR DE HERÓIS & PERSONAGENS (CLASSES)
  router.get("/heroes", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM hero_classes ORDER BY name ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/heroes/:id/skills", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const result = await db.execute({
        sql: "SELECT * FROM skills WHERE hero_id = ? ORDER BY slot ASC",
        args: [id]
      });
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/heroes/:id/skills", checkAdminAuth, async (req, res) => {
    try {
      await ensureCatalogSchema();
      const { id } = req.params;
      const skills = req.body.skills;
      if (Array.isArray(skills)) {
        for (const s of skills) {
          if (s.formula !== undefined && s.formula !== null && String(s.formula).trim() !== "") {
            const fCheck = validateSkillFormula(s.formula);
            if (!fCheck.valid) {
              return res.status(400).json({ ok: false, error: `Fórmula inválida na skill '${s.name || s.slot}': ${fCheck.error}` });
            }
          }
        }
        const stmts = skills.map((s) => {
          const slotNum = Number(s.slot ?? 1) || 1;
          const skillId = `${id}_${slotNum}`;
          const vfxCfgStr = typeof s.vfx_config === "string"
            ? s.vfx_config
            : JSON.stringify(s.vfx_config || {});
          return {
            sql: `INSERT INTO skills (id, hero_id, slot, name, energy_cost, cooldown_ms, range, damage_multiplier, target_mode, effect_type, duration_ms, animation_id, cast_anim, icon_url, required_level, description, formula, damage_base, scaling_stat, effect_chance, aoe_radius, effect_duration_ms, vfx_config)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                  ON CONFLICT(id) DO UPDATE SET
                    hero_id = excluded.hero_id,
                    slot = excluded.slot,
                    name = excluded.name,
                    energy_cost = excluded.energy_cost,
                    cooldown_ms = excluded.cooldown_ms,
                    range = excluded.range,
                    damage_multiplier = excluded.damage_multiplier,
                    target_mode = excluded.target_mode,
                    effect_type = excluded.effect_type,
                    duration_ms = excluded.duration_ms,
                    animation_id = excluded.animation_id,
                    cast_anim = excluded.cast_anim,
                    icon_url = excluded.icon_url,
                    required_level = excluded.required_level,
                    description = excluded.description,
                    formula = excluded.formula,
                    damage_base = excluded.damage_base,
                    scaling_stat = excluded.scaling_stat,
                    effect_chance = excluded.effect_chance,
                    aoe_radius = excluded.aoe_radius,
                    effect_duration_ms = excluded.effect_duration_ms,
                    vfx_config = excluded.vfx_config`,
            args: [
              skillId, id, slotNum, s.name || `Habilidade ${slotNum}`,
              Number(s.energy_cost ?? 0), Number(s.cooldown_ms ?? 1000), Number(s.range ?? 60),
              Number(s.damage_multiplier ?? 1.0), s.target_mode || "single_enemy", s.effect_type || "damage",
              Number(s.duration_ms ?? s.effect_duration_ms ?? 0), s.animation_id || "anim_slash",
              s.cast_anim || "lunge", s.icon_url || "/assets/icons/sk_sword.png",
              Number(s.required_level ?? 1), s.description || "", s.formula || "",
              Number(s.damage_base ?? 0), s.scaling_stat || "attack",
              Number(s.effect_chance ?? 100), Number(s.aoe_radius ?? s.radius ?? 0),
              Number(s.effect_duration_ms ?? s.duration_ms ?? 0),
              vfxCfgStr
            ]
          };
        });
        if (stmts.length > 0) await db.batch(stmts, "write");
        await gameData.loadAll();
      }
      res.json({ ok: true, message: "Habilidades salvas com sucesso!" });
    } catch (err) {
      console.error("[Admin/HeroSkills] Erro:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao salvar habilidades." });
    }
  });

  router.post("/heroes", checkAdminAuth, async (req, res) => {
    try {
      const {
        id, name, title, archetype, base_hp, base_energy,
        base_attack, base_defense, base_speed, sprite_key, description,
        move_speed, attack_speed_ms, magic_attack, magic_defense, debuff_resistance, crit_resistance,
        subclass, initial_equipment, equip_restrictions,
        hp_per_level, energy_per_level, attack_per_level, defense_per_level,
        exp_curve, stat_curves
      } = req.body;

      if (!id || !name) {
        return res.status(400).json({ ok: false, error: "ID e Nome do personagem são obrigatórios." });
      }

      const cleanId = id.toLowerCase().replace(/[^a-z0-9_]/g, "_");
      const spriteKey = sprite_key || cleanId;
      const portraitUrl = `/sprites_padronizados/${spriteKey}.png`;
      const spriteUrl = `/sprites_padronizados/${spriteKey}.png`;

      const existingSkills = await db.execute({ sql: "SELECT COUNT(*) as c FROM skills WHERE hero_id = ?", args: [cleanId] });
      const batchStmts = [{
        sql: `INSERT INTO hero_classes 
              (id, name, title, archetype, base_hp, base_energy, base_attack, base_defense, sprite_key, description, portrait_url, sprite_url, move_speed, attack_speed_ms, magic_attack, magic_defense, debuff_resistance, crit_resistance, subclass, initial_equipment, equip_restrictions, hp_per_level, energy_per_level, attack_per_level, defense_per_level, exp_curve, stat_curves)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                title = excluded.title,
                archetype = excluded.archetype,
                base_hp = excluded.base_hp,
                base_energy = excluded.base_energy,
                base_attack = excluded.base_attack,
                base_defense = excluded.base_defense,
                sprite_key = excluded.sprite_key,
                description = excluded.description,
                portrait_url = excluded.portrait_url,
                sprite_url = excluded.sprite_url,
                move_speed = excluded.move_speed,
                attack_speed_ms = excluded.attack_speed_ms,
                magic_attack = excluded.magic_attack,
                magic_defense = excluded.magic_defense,
                debuff_resistance = excluded.debuff_resistance,
                crit_resistance = excluded.crit_resistance,
                subclass = excluded.subclass,
                initial_equipment = excluded.initial_equipment,
                equip_restrictions = excluded.equip_restrictions,
                hp_per_level = excluded.hp_per_level,
                energy_per_level = excluded.energy_per_level,
                attack_per_level = excluded.attack_per_level,
                defense_per_level = excluded.defense_per_level,
                exp_curve = excluded.exp_curve,
                stat_curves = excluded.stat_curves`,
        args: [
          cleanId, name, title || "Aventureiro de Teméria", archetype || "Bruxo Combatente",
          Number(base_hp ?? 450), Number(base_energy ?? 200),
          Number(base_attack ?? 45), Number(base_defense ?? 20),
          spriteKey, description || "",
          portraitUrl, spriteUrl,
          Number(move_speed ?? base_speed ?? 130),
          Number(attack_speed_ms ?? 800),
          Number(magic_attack ?? 35),
          Number(magic_defense ?? 18),
          Number(debuff_resistance ?? 15),
          Number(crit_resistance ?? 15),
          subclass || "Escola do Lobo",
          typeof initial_equipment === "object" ? JSON.stringify(initial_equipment) : (initial_equipment || "{}"),
          equip_restrictions || "all",
          Number(hp_per_level ?? 35),
          Number(energy_per_level ?? 10),
          Number(attack_per_level ?? 4),
          Number(defense_per_level ?? 2),
          typeof exp_curve === "object" ? JSON.stringify(exp_curve) : (exp_curve || '{"base":30,"extra":20,"accA":30,"accB":30}'),
          typeof stat_curves === "object" ? JSON.stringify(stat_curves) : (stat_curves || "{}")
        ]
      }];

      if (Number(existingSkills.rows[0].c || 0) === 0) {
        const defaultSkillNames = ["Golpe Primário", "Golpe Pesado", "Sinal Rúnico", "Impacto Mágico", "Defesa Arcana", "Armadilha", "Controle Mental", "Canalização"];
        for (let s = 1; s <= 8; s++) {
          batchStmts.push({
            sql: `INSERT INTO skills (id, hero_id, slot, name, energy_cost, cooldown_ms, range, damage_multiplier, effect_type, animation_id, cast_anim, icon_url, required_level, description)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              `${cleanId}_${s}`, cleanId, s, `${defaultSkillNames[s - 1]} (${name})`,
              s === 1 ? 0 : s * 8, s === 1 ? 800 : s * 1200, 60,
              1.0 + s * 0.3, "damage", "anim_slash", "lunge",
              "/assets/icons/sk_sword.png", [1, 2, 3, 5, 7, 10, 13, 16][s - 1] || 1,
              `Habilidade ${s} treinada de ${name}.`
            ]
          });
        }
      }
      await db.batch(batchStmts, "write");

      await gameData.loadAll();
      res.json({ ok: true, message: `Personagem '${name}' salvo com sucesso!`, id: cleanId });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });


  // Upload Direto de Ícone / Imagem para o Bestiário ou Monstros
  router.post("/bestiary/upload-icon", checkAdminAuth, async (req, res) => {
    try {
      const { filename, base64Data, monsterId } = req.body;
      if (!filename || !base64Data) {
        return res.status(400).json({ ok: false, error: "Nome do arquivo e base64Data são obrigatórios." });
      }

      const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 4 * 1024 * 1024 });
      if (!upCheck.ok) {
        return res.status(400).json({ ok: false, error: upCheck.error });
      }
      const cleanName = `${sanitizeSafeKey(filename, "icon")}${upCheck.ext}`;
      const buffer = upCheck.buffer;

      const targetDir = path.join(process.cwd(), "public", "assets", "icons", "witcher3");
      if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

      const finalFilename = `bestiary_${Date.now()}_${cleanName}`;
      const targetPath = safeResolveInside(targetDir, finalFilename);
      if (!targetPath) return res.status(400).json({ ok: false, error: "Nome de arquivo inválido." });
      fs.writeFileSync(targetPath, buffer);

      const iconUrl = `/assets/icons/witcher3/${finalFilename}`;

      if (monsterId) {
        // Atualiza imediatamente a tabela bestiary se o monsterId foi fornecido
        try {
          await db.execute({
            sql: "UPDATE bestiary SET icon_url = ? WHERE id = ?",
            args: [iconUrl, monsterId]
          });
        } catch (dbErr) {
          console.warn("[Bestiary Upload] Erro ao atualizar banco:", dbErr.message);
        }
      }

      res.json({
        ok: true,
        url: iconUrl,
        filename: finalFilename,
        message: "Ícone do Bestiário carregado com sucesso!"
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/heroes/:id", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const chars = await db.execute({ sql: "SELECT COUNT(*) as c FROM characters WHERE hero_id = ?", args: [id] });
      if (Number(chars.rows[0]?.c || 0) > 0) {
        return res.status(409).json({
          ok: false,
          error: `Não é possível excluir o herói '${id}': em uso por ${chars.rows[0].c} personagem(ns) em characters.`
        });
      }
      await db.batch([
        { sql: "DELETE FROM skills WHERE hero_id = ?", args: [id] },
        { sql: "DELETE FROM hero_classes WHERE id = ?", args: [id] }
      ], "write");
      await gameData.loadAll();
      res.json({ ok: true, message: `Personagem '${id}' e suas habilidades foram removidos com sucesso.` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 14. ANIMAÇÕES RPG MAKER (VFX) - CRUD COMPLETO
  router.get("/animations", checkAdminAuth, async (req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM animations ORDER BY name ASC");
      const list = rs.rows.map(r => ({
        ...r,
        url: r.sheet_url || `/assets/animations/${r.name}.png`,
        frame_w: r.cell_w || 192,
        frame_h: r.cell_h || 192,
        scale: r.scale ?? 1.0,
        range_px: r.range_px ?? 160,
        origin: r.origin || "target",
        offset_x: r.offset_x ?? 0,
        offset_y: r.offset_y ?? 0,
        weapon_style: r.weapon_style || "none",
        rotation: r.rotation ?? 0,
        auto_rotate_to_target: r.auto_rotate_to_target ?? 0
      }));
      res.json(list);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  async function upsertAnimationHandler(req, res) {
    try {
      const body = req.body || {};
      const id = String(req.params?.id || body.id || "").trim();
      const name = String(body.name || "").trim();
      if (!id || !name) return res.status(400).json({ ok: false, error: "ID e Nome são obrigatórios." });

      const cellW = Number(body.cell_w ?? body.frameWidth ?? body.frame_w ?? 192) || 192;
      const cellH = Number(body.cell_h ?? body.frameHeight ?? body.frame_h ?? 192) || 192;
      const frameCount = Number(body.frame_count ?? body.frameCount ?? 15) || 15;
      const columns = Number(body.columns ?? (id.startsWith("pvfx:") ? frameCount : 5)) || 5;
      const fps = Number(body.fps ?? 16) || 16;
      const scale = body.scale !== undefined ? Number(body.scale) : 1.0;
      const rangePx = Number(body.range_px ?? body.range ?? 160) || 160;
      const origin = String(body.origin || "target");
      const offsetX = Number(body.offset_x ?? body.offsetX ?? 0) || 0;
      const offsetY = Number(body.offset_y ?? body.offsetY ?? 0) || 0;
      const weaponStyle = String(body.weapon_style || "none");
      const rotation = Number(body.rotation ?? 0) || 0;
      const autoRotate = body.auto_rotate_to_target ? 1 : 0;
      const sheetUrl = String(body.sheet_url || body.url || "");

      await db.execute({
        sql: `INSERT INTO animations (
                id, name, sheet_url, cell_w, cell_h, columns, frame_count, fps,
                scale, range_px, origin, offset_x, offset_y, weapon_style, rotation, auto_rotate_to_target
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                name=excluded.name, sheet_url=excluded.sheet_url, cell_w=excluded.cell_w, cell_h=excluded.cell_h,
                columns=excluded.columns, frame_count=excluded.frame_count, fps=excluded.fps,
                scale=excluded.scale, range_px=excluded.range_px, origin=excluded.origin,
                offset_x=excluded.offset_x, offset_y=excluded.offset_y, weapon_style=excluded.weapon_style,
                rotation=excluded.rotation, auto_rotate_to_target=excluded.auto_rotate_to_target`,
        args: [
          id, name, sheetUrl, cellW, cellH, columns, frameCount, fps,
          scale, rangePx, origin, offsetX, offsetY, weaponStyle, rotation, autoRotate
        ]
      });

      await gameData.loadAll();
      const savedRs = await db.execute({ sql: "SELECT * FROM animations WHERE id = ?", args: [id] });
      const r = savedRs.rows?.[0] || {};
      const animation = {
        ...r,
        url: r.sheet_url || `/assets/animations/${r.name}.png`,
        frame_w: r.cell_w || cellW,
        frame_h: r.cell_h || cellH,
        frameWidth: r.cell_w || cellW,
        frameHeight: r.cell_h || cellH,
        frameCount: r.frame_count || frameCount,
        scale: r.scale ?? scale,
        range_px: r.range_px ?? rangePx,
        origin: r.origin || origin,
        offset_x: r.offset_x ?? offsetX,
        offset_y: r.offset_y ?? offsetY,
        weapon_style: r.weapon_style || weaponStyle,
        rotation: r.rotation ?? rotation,
        auto_rotate_to_target: r.auto_rotate_to_target ?? autoRotate
      };
      res.json({ ok: true, message: "Animação VFX salva com sucesso!", animation });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  }

  router.post("/animations", checkAdminAuth, upsertAnimationHandler);
  router.put("/animations/:id", checkAdminAuth, upsertAnimationHandler);

  router.post("/animations/clone", checkAdminAuth, async (req, res) => {
    try {
      const { sourceId, newId, newName } = req.body;
      if (!sourceId || !newId || !newName) {
        return res.status(400).json({ ok: false, error: "ID de origem, novo ID e novo Nome são obrigatórios." });
      }
      const src = await db.execute({ sql: "SELECT * FROM animations WHERE id = ?", args: [sourceId] });
      if (src.rows.length === 0) return res.status(404).json({ ok: false, error: "Animação de origem não encontrada." });

      const s = src.rows[0];
      await db.execute({
        sql: `INSERT INTO animations (
                id, name, sheet_url, cell_w, cell_h, columns, frame_count, fps,
                scale, range_px, origin, offset_x, offset_y, weapon_style, rotation, auto_rotate_to_target
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          newId, newName, s.sheet_url, s.cell_w, s.cell_h, s.columns, s.frame_count, s.fps,
          s.scale ?? 1.0, s.range_px ?? 160, s.origin || "target", s.offset_x ?? 0, s.offset_y ?? 0,
          s.weapon_style || "none", s.rotation ?? 0, s.auto_rotate_to_target ?? 0
        ]
      });

      await gameData.loadAll();
      res.json({ ok: true, message: `Animação clonada com sucesso como '${newName}'!` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/animations/:id", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const skRef = await db.execute({ sql: "SELECT COUNT(*) as c FROM skills WHERE animation_id = ?", args: [id] });
      if (Number(skRef.rows?.[0]?.c || 0) > 0) {
        return res.status(409).json({ ok: false, error: `Não é possível excluir a animação '${id}': em uso por ${skRef.rows[0].c} skill(s).` });
      }
      await db.execute({ sql: "DELETE FROM animations WHERE id = ?", args: [id] });
      await gameData.loadAll();
      res.json({ ok: true, message: "Animação excluída com sucesso!" });
    } catch (err) {
      console.error("[Admin/Animations] Erro:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao excluir animação." });
    }
  });


  // 16. BESTIÁRIO DO CONTINENTE (CRUD)
  router.get("/bestiary", checkAdminAuth, async (req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM bestiary ORDER BY category ASC, name ASC");
      const list = rs.rows.map(r => ({
        ...r,
        weaknesses: typeof r.weaknesses === "string" ? JSON.parse(r.weaknesses || "[]") : (r.weaknesses || [])
      }));
      res.json(list);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/bestiary", checkAdminAuth, async (req, res) => {
    try {
      const { id, name, category, danger, icon, sprite, quote, lore, weaknesses } = req.body;
      if (!id || !name || !category) {
        return res.status(400).json({ ok: false, error: "ID, Nome e Categoria são obrigatórios." });
      }
      const weakStr = typeof weaknesses === "object" ? JSON.stringify(weaknesses) : (weaknesses || "[]");
      await db.execute({
        sql: `INSERT INTO bestiary (id, name, category, danger, icon, sprite, quote, lore, weaknesses, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
              ON CONFLICT(id) DO UPDATE SET
                name=excluded.name, category=excluded.category, danger=excluded.danger,
                icon=excluded.icon, sprite=excluded.sprite, quote=excluded.quote,
                lore=excluded.lore, weaknesses=excluded.weaknesses, updated_at=CURRENT_TIMESTAMP`,
        args: [id, name, category, danger || "", icon || "", sprite || "", quote || "", lore || "", weakStr]
      });
      res.json({ ok: true, message: "Criatura do Bestiário salva com sucesso no banco de dados!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/bestiary/:id", checkAdminAuth, async (req, res) => {
    try {
      await db.execute({
        sql: "DELETE FROM bestiary WHERE id = ?",
        args: [req.params.id]
      });
      res.json({ ok: true, message: "Criatura removida do Bestiário." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 17. QUADRO DE AVISOS E MISSÕES (CRUD)
  router.get("/quests", checkAdminAuth, async (req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM game_quests ORDER BY category ASC, level_req ASC, created_at ASC");
      res.json(rs.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/quests", checkAdminAuth, async (req, res) => {
    try {
      await ensureCatalogSchema();
      const {
        id, category, title, level_req, min_level, max_level,
        description, lore, target_type, target_id, target_monster_code, target_count,
        reward_gold, reward_exp, reward_item_id, reward_item_count, map_id, npc_id, status,
        target_item_id, prerequisite_quest_id, required_count
      } = req.body;
      if (!id || !title || !category) {
        return res.status(400).json({ ok: false, error: "ID, Título e Categoria são obrigatórios." });
      }
      await db.execute({
        sql: `INSERT INTO game_quests (id, category, title, level_req, min_level, max_level, description, lore, target_type, target_id, target_monster_code, target_count, reward_gold, reward_exp, reward_item_id, reward_item_count, map_id, npc_id, status, target_item_id, prerequisite_quest_id, required_count, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
              ON CONFLICT(id) DO UPDATE SET
                category=excluded.category, title=excluded.title, level_req=excluded.level_req,
                min_level=excluded.min_level, max_level=excluded.max_level,
                description=excluded.description, lore=excluded.lore, target_type=excluded.target_type,
                target_id=excluded.target_id, target_monster_code=excluded.target_monster_code,
                target_count=excluded.target_count, reward_gold=excluded.reward_gold, reward_exp=excluded.reward_exp,
                reward_item_id=excluded.reward_item_id, reward_item_count=excluded.reward_item_count,
                map_id=excluded.map_id, npc_id=excluded.npc_id, status=excluded.status,
                target_item_id=excluded.target_item_id, prerequisite_quest_id=excluded.prerequisite_quest_id,
                required_count=excluded.required_count`,
        args: [
          id, category, title, level_req || "Nv. 1+",
          Number(min_level ?? 1), Number(max_level ?? 99),
          description || "", lore || "",
          target_type || "kill_monster", target_id || target_monster_code || "", target_monster_code || target_id || "",
          Number(target_count ?? required_count ?? 1), Number(reward_gold ?? 0),
          Number(reward_exp ?? 0), reward_item_id || "", Math.max(1, Number(reward_item_count ?? 1)),
          map_id || "pomarbranco", npc_id || "", status || "active",
          target_item_id || null, prerequisite_quest_id || null, Number(required_count ?? target_count ?? 1)
        ]
      });
      res.json({ ok: true, message: "Missão salva com sucesso no banco de dados!" });
    } catch (err) {
      console.error("[Admin/Quests] Erro:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao salvar missão." });
    }
  });

  router.delete("/quests/:id", checkAdminAuth, async (req, res) => {
    try {
      await db.execute({
        sql: "DELETE FROM game_quests WHERE id = ?",
        args: [req.params.id]
      });
      res.json({ ok: true, message: "Missão removida do Quadro de Avisos com sucesso." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 18. ESTADOS / BUFFS / DEBUFFS (Fase 4C)
  router.get("/status-effects", checkAdminAuth, async (_req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM status_effects ORDER BY type ASC, name ASC");
      res.json(rs.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  const upsertStatusEffect = async (req, res, forcedId = null) => {
    try {
      const b = req.body || {};
      const id = String(forcedId || b.id || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
      const name = String(b.name || "").trim();
      if (!id || !name) return res.status(400).json({ ok: false, error: "ID (slug) e Nome são obrigatórios." });
      const type = ["buff", "debuff", "dot", "cc"].includes(b.category || b.type) ? (b.category || b.type) : "buff";
      const clamp = (v, min, max, def) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
      };
      const dotDmg = clamp(b.dot_damage, 0, 10000, 0);
      const hotHeal = clamp(b.hot_heal, 0, 10000, 0);
      const isPeriodic = type === "dot" || dotDmg > 0 || hotHeal > 0;
      const tickMs = isPeriodic
        ? Math.trunc(clamp(b.tick_interval_ms ?? b.tick_ms, 250, 60000, 1000))
        : Math.trunc(clamp(b.tick_interval_ms ?? b.tick_ms, 0, 60000, 0));
      const durMs = Math.trunc(clamp(b.default_duration_ms ?? b.duration_ms, 500, 600000, 6000));
      const iconUrl = String(b.icon_url || `/assets/icons/status/${id}.svg`).trim().slice(0, 200);
      const tintColor = String(b.tint_color || "").trim().slice(0, 24);
      const chatMsg = String(b.chat_message || "").trim().slice(0, 200);
      await db.execute({
        sql: `INSERT INTO status_effects
              (id, name, type, category, icon, duration_ms, default_duration_ms, tick_ms, tick_interval_ms, dot_damage, hot_heal, potency_pct, defense_flat, defense_mult, attack_mult, speed_mult, shield_reflect, blocks_action, blocks_move, blocks_attack, blocks_skill, stackable, icon_url, tint_color, chat_message, description, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
              ON CONFLICT(id) DO UPDATE SET
                name=excluded.name, type=excluded.type, category=excluded.category, icon=excluded.icon,
                duration_ms=excluded.duration_ms, default_duration_ms=excluded.default_duration_ms,
                tick_ms=excluded.tick_ms, tick_interval_ms=excluded.tick_interval_ms,
                dot_damage=excluded.dot_damage, hot_heal=excluded.hot_heal, potency_pct=excluded.potency_pct,
                defense_flat=excluded.defense_flat, defense_mult=excluded.defense_mult,
                attack_mult=excluded.attack_mult, speed_mult=excluded.speed_mult,
                shield_reflect=excluded.shield_reflect, blocks_action=excluded.blocks_action,
                blocks_move=excluded.blocks_move, blocks_attack=excluded.blocks_attack, blocks_skill=excluded.blocks_skill,
                stackable=excluded.stackable, icon_url=excluded.icon_url, tint_color=excluded.tint_color,
                chat_message=excluded.chat_message, description=excluded.description,
                updated_at=CURRENT_TIMESTAMP`,
        args: [
          id, name.slice(0, 80), type, type, String(b.icon || "").slice(0, 16),
          durMs, durMs, tickMs, tickMs, dotDmg, hotHeal, clamp(b.potency_pct, 0, 500, 0),
          clamp(b.defense_flat, -500, 500, 0), clamp(b.defense_mult, 0, 5, 1),
          clamp(b.attack_mult, 0, 5, 1), clamp(b.speed_mult, 0, 3, 1), clamp(b.shield_reflect, 0, 2, 0),
          b.blocks_action ? 1 : 0, b.blocks_move ? 1 : 0, b.blocks_attack ? 1 : 0, b.blocks_skill ? 1 : 0,
          b.stackable ? 1 : 0, iconUrl, tintColor, chatMsg, String(b.description || "").slice(0, 400)
        ]
      });
      await gameData.loadAll();
      res.json({ ok: true, id, message: `Estado '${name}' salvo e recarregado no servidor!` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  };

  router.post("/status-effects", checkAdminAuth, (req, res) => upsertStatusEffect(req, res, null));
  router.put("/status-effects/:id", checkAdminAuth, (req, res) => upsertStatusEffect(req, res, req.params.id));

  router.delete("/status-effects/:id", checkAdminAuth, async (req, res) => {
    try {
      const stateId = req.params.id;
      const skRef = await db.execute({ sql: "SELECT COUNT(*) as c FROM skills WHERE state_id = ?", args: [stateId] });
      if (Number(skRef.rows?.[0]?.c || 0) > 0) {
        return res.status(409).json({ ok: false, error: `Não é possível excluir o estado '${stateId}': em uso por ${skRef.rows[0].c} skill(s).` });
      }
      await db.execute({ sql: "DELETE FROM status_effects WHERE id = ?", args: [stateId] });
      await gameData.loadAll();
      res.json({ ok: true, message: "Estado removido com sucesso." });
    } catch (err) {
      console.error("[Admin/StatusEffects] Erro:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao remover estado." });
    }
  });

}
