import { db } from "../../db/client.js";
import { gameData } from "../../game/GameData.js";
import {
  SpecialBehaviorsSchema,
  DialogueDataSchema,
  ShopItemsSchema,
  validateWithSchema
} from "../../security/schemas.js";
import { ensureNpcTable } from "./helpers.js";

export function registerEntitiesRoutes(router, { gameEngine, checkAdminAuth }) {
  // 0. GERENCIADOR DE NPCS & DIÁLOGOS
  router.get("/npcs", checkAdminAuth, async (req, res) => {
    try {
      await ensureNpcTable();
      const result = await db.execute("SELECT * FROM npcs ORDER BY name ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/npcs/:id", checkAdminAuth, async (req, res) => {
    try {
      await ensureNpcTable();
      const result = await db.execute({
        sql: "SELECT * FROM npcs WHERE id = ?",
        args: [req.params.id]
      });
      if (result.rows.length === 0) {
        return res.status(404).json({ ok: false, error: "NPC não encontrado" });
      }
      res.json(result.rows[0]);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/npcs", checkAdminAuth, async (req, res) => {
    try {
      await ensureNpcTable();
      const {
        id, name, title, sprite, scale, facing, avatar_url,
        interaction_radius, is_active, has_collision,
        role_type, behavior, dialogue_data, shop_items, quest_ids
      } = req.body;

      const npcId = id || `npc_${String(name || "npc").toLowerCase().replace(/[^a-z0-9]/g, "_")}`;

      // 1.2 Validação Zod de dialogue_data e shop_items (rejeita com 400 se inválido)
      const dlgCheck = validateWithSchema(DialogueDataSchema, dialogue_data, 128 * 1024);
      if (!dlgCheck.ok) {
        return res.status(400).json({ ok: false, error: `dialogue_data inválido: ${dlgCheck.error}` });
      }
      const shopCheck = validateWithSchema(ShopItemsSchema, shop_items, 64 * 1024);
      if (!shopCheck.ok) {
        return res.status(400).json({ ok: false, error: `shop_items inválido: ${shopCheck.error}` });
      }

      const dialogueStr = dlgCheck.value !== null ? JSON.stringify(dlgCheck.value) : "{}";
      const shopStr = shopCheck.value !== null ? JSON.stringify(shopCheck.value) : "[]";
      const questStr = typeof quest_ids === "object" ? JSON.stringify(quest_ids) : (quest_ids || "[]");

      await db.execute({
        sql: `INSERT INTO npcs (id, name, title, sprite, scale, facing, avatar_url, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items, quest_ids, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
              ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                title = excluded.title,
                sprite = excluded.sprite,
                scale = excluded.scale,
                facing = excluded.facing,
                avatar_url = excluded.avatar_url,
                interaction_radius = excluded.interaction_radius,
                is_active = excluded.is_active,
                has_collision = excluded.has_collision,
                role_type = excluded.role_type,
                behavior = excluded.behavior,
                dialogue_data = excluded.dialogue_data,
                shop_items = excluded.shop_items,
                quest_ids = excluded.quest_ids,
                updated_at = CURRENT_TIMESTAMP`,
        args: [
          npcId, name, title || "", sprite || "gaunter",
          Number(scale ?? 0.24) || 0.24, facing || "down", avatar_url || null,
          Number(interaction_radius ?? 60) || 60, (is_active ?? 1) ? 1 : 0, (has_collision ?? 1) ? 1 : 0,
          role_type || "dialogue", behavior || "static",
          dialogueStr, shopStr, questStr
        ]
      });

      if (gameEngine && gameEngine.mapManager) {
        await gameEngine.mapManager.syncWorldDataFromDB("npcs");
      }

      const npcScale = Number(scale ?? 0.24) || 0.24;
      const placedNpc = Array.from(gameEngine?.mapManager?.npcs?.values() || []).find((n) => n.npcId === npcId);
      if (gameEngine && gameEngine.io) {
        gameEngine.io.emit("npc_scale_updated", {
          npcId,
          mapId: placedNpc?.mapId || null,
          sprite: sprite || "gaunter",
          scale: npcScale,
          name
        });
      }

      res.json({ ok: true, id: npcId, message: "NPC salvo com sucesso!" });
    } catch (err) {
      console.error("[Admin/NPCs] Erro ao salvar NPC:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao salvar NPC." });
    }
  });

  router.delete("/npcs/:id", checkAdminAuth, async (req, res) => {
    try {
      const npcId = req.params.id;
      const qRef = await db.execute({ sql: "SELECT COUNT(*) as c FROM game_quests WHERE npc_id = ?", args: [npcId] });
      if (Number(qRef.rows?.[0]?.c || 0) > 0) {
        return res.status(409).json({ ok: false, error: `Não é possível excluir o NPC '${npcId}': referenciado em game_quests.` });
      }
      await db.execute({
        sql: "DELETE FROM npcs WHERE id = ?",
        args: [npcId]
      });
      if (gameEngine && gameEngine.mapManager) {
        await gameEngine.mapManager.syncWorldDataFromDB("npcs");
      }
      res.json({ ok: true, message: "NPC removido com sucesso!" });
    } catch (err) {
      console.error("[Admin/NPCs] Erro ao excluir NPC:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao excluir NPC." });
    }
  });

  // 0.1 ASSISTENTE IA GEMINI PARA GERAR CONFIGURAÇÃO E DIÁLOGOS DE NPC

  // 0.2 ASSISTENTE IA GEMINI PARA GERAR EVENTO NO-CODE (GATILHOS, CONDIÇÕES E AÇÕES)

  // 1. MONSTROS & BESTIÁRIO
  router.get("/monsters", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM monsters ORDER BY name ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 1.1 ASSISTENTE IA GEMINI PARA COMPORTAMENTOS ESPECIAIS & PASSIVAS DE MONSTROS

  router.post("/monsters", checkAdminAuth, async (req, res) => {
    try {
      const { id, code, name, type, max_hp, attack_power, defense, magic_attack, magic_defense, crit_resistance, debuff_resistance, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, scale, is_boss, icon_url, skills, level, special_behaviors } = req.body;
      const monsterId = id || `m_${String(code || "mon").toLowerCase().replace(/\s+/g, "_")}`;
      const monsterLevel = parseInt(level, 10) || 1;
      const magicAtkVal = magic_attack !== undefined && magic_attack !== null ? Number(magic_attack) : Math.round((Number(attack_power) || 20) * 0.6);
      const magicDefVal = magic_defense !== undefined && magic_defense !== null ? Number(magic_defense) : Math.round((Number(defense) || 8) * 0.8);
      const critResVal = crit_resistance !== undefined && crit_resistance !== null ? Number(crit_resistance) : 5;
      const debuffResVal = debuff_resistance !== undefined && debuff_resistance !== null ? Number(debuff_resistance) : 5;

      // 1.2 Validação Zod de special_behaviors (whitelist de ações e limites)
      const sbCheck = validateWithSchema(SpecialBehaviorsSchema, special_behaviors, 64 * 1024);
      if (!sbCheck.ok) {
        return res.status(400).json({ ok: false, error: `special_behaviors inválido: ${sbCheck.error}` });
      }
      const specialBehaviorsStr = sbCheck.value !== null ? JSON.stringify(sbCheck.value) : null;

      await db.execute({
        sql: `INSERT INTO monsters (id, code, name, type, max_hp, attack_power, defense, magic_attack, magic_defense, crit_resistance, debuff_resistance, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, scale, is_boss, icon_url, skills, level, special_behaviors)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                code = excluded.code,
                name = excluded.name,
                type = excluded.type,
                max_hp = excluded.max_hp,
                attack_power = excluded.attack_power,
                defense = excluded.defense,
                magic_attack = excluded.magic_attack,
                magic_defense = excluded.magic_defense,
                crit_resistance = excluded.crit_resistance,
                debuff_resistance = excluded.debuff_resistance,
                move_speed = excluded.move_speed,
                aggro_radius = excluded.aggro_radius,
                attack_range = excluded.attack_range,
                attack_cooldown_ms = excluded.attack_cooldown_ms,
                exp_reward = excluded.exp_reward,
                sprite_key = excluded.sprite_key,
                behavior = excluded.behavior,
                scale = excluded.scale,
                is_boss = excluded.is_boss,
                icon_url = excluded.icon_url,
                skills = excluded.skills,
                level = excluded.level,
                special_behaviors = excluded.special_behaviors`,
        args: [
          monsterId, code, name, type || "necrophage", max_hp, attack_power, defense,
          magicAtkVal, magicDefVal, critResVal, debuffResVal,
          move_speed, aggro_radius, attack_range ?? 35, attack_cooldown_ms ?? 1400,
          exp_reward, sprite_key || "canoleta", behavior || "passive", scale ?? 1.0, is_boss ?? 0, icon_url || null, skills || null, monsterLevel, specialBehaviorsStr
        ]
      });

      await gameData.loadAll();

      // Sincroniza em tempo real apenas instâncias do mesmo templateId
      const newScale = parseFloat(scale);
      if (gameEngine && gameEngine.monsters) {
        for (const m of gameEngine.monsters.values()) {
          if (m.templateId === monsterId) {
            if (!isNaN(newScale)) m.scale = newScale;
            m.maxHp = Number(max_hp) || m.maxHp;
            m.hp = Math.min(m.hp, m.maxHp);
            m.attack = Number(attack_power) || m.attack;
            m.defense = Number(defense) || m.defense;
            m.magicAtk = magicAtkVal;
            m.magicDef = magicDefVal;
            m.critResistance = critResVal;
            m.debuffResistance = debuffResVal;
            if (m.template) {
              if (!isNaN(newScale)) m.template.scale = newScale;
              m.template.name = name || m.template.name;
              m.template.sprite_key = sprite_key || m.template.sprite_key;
              m.template.magic_attack = magicAtkVal;
              m.template.magic_defense = magicDefVal;
              m.template.crit_resistance = critResVal;
              m.template.debuff_resistance = debuffResVal;
            }
            if (is_boss !== undefined) m.isBoss = !!is_boss;
          }
        }
        // Emite evento Socket.io imediato para todos os clientes atualizarem o tamanho na hora
        if (gameEngine.io) {
          gameEngine.io.emit("monster_scale_updated", {
            monsterId,
            code,
            sprite: sprite_key,
            scale: newScale,
            isBoss: !!is_boss
          });
        }
      }

      res.json({ ok: true, id: monsterId });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/monsters/:id", checkAdminAuth, async (req, res) => {
    try {
      const monsterId = req.params.id;
      const monRes = await db.execute({ sql: "SELECT id, code FROM monsters WHERE id = ? LIMIT 1", args: [monsterId] });
      const monCode = monRes.rows[0]?.code || monsterId;
      const refs = [];

      const lt = await db.execute({ sql: "SELECT COUNT(*) as c FROM loot_tables WHERE monster_id = ?", args: [monsterId] });
      if (Number(lt.rows[0]?.c || 0) > 0) refs.push(`loot_tables (${lt.rows[0].c})`);
      const wb = await db.execute({ sql: "SELECT COUNT(*) as c FROM world_bosses WHERE monster_id = ?", args: [monsterId] });
      if (Number(wb.rows[0]?.c || 0) > 0) refs.push(`world_bosses (${wb.rows[0].c})`);
      const bst = await db.execute({ sql: "SELECT COUNT(*) as c FROM bestiary WHERE id IN (?, ?)", args: [monsterId, monCode] });
      if (Number(bst.rows[0]?.c || 0) > 0) refs.push(`bestiary (${bst.rows[0].c})`);
      const qst = await db.execute({ sql: "SELECT COUNT(*) as c FROM game_quests WHERE target_id IN (?, ?) OR target_monster_code IN (?, ?)", args: [monsterId, monCode, monsterId, monCode] });
      if (Number(qst.rows[0]?.c || 0) > 0) refs.push(`game_quests (${qst.rows[0].c})`);
      const mapsRes = await db.execute("SELECT id, draft_data, published_data FROM maps");
      for (const m of mapsRes.rows) {
        const raw = `${m.draft_data || ""} ${m.published_data || ""}`;
        if (raw.includes(`"${monsterId}"`) || raw.includes(`"${monCode}"`)) {
          refs.push(`mapa:${m.id}`);
        }
      }
      if (refs.length > 0) {
        return res.status(409).json({ ok: false, error: `Não é possível excluir o monstro '${monsterId}': em uso em ${refs.join(", ")}.` });
      }

      await db.execute({ sql: "DELETE FROM monsters WHERE id = ?", args: [monsterId] });
      await gameData.loadAll();
      res.json({ ok: true, message: "Monstro excluído com sucesso." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });


  // 3.1 TABELA DE LOOT (DROPS) - MANTIDA PARA COMPATIBILIDADE DE BACKEND
  router.get("/loot-tables", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute(`
        SELECT lt.*, m.name as monster_name, i.name as item_name, i.icon_url
        FROM loot_tables lt
        LEFT JOIN monsters m ON lt.monster_id = m.id
        LEFT JOIN items i ON lt.item_id = i.id
        ORDER BY lt.monster_id ASC, lt.drop_chance_percent DESC
      `);
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/loot-tables", checkAdminAuth, async (req, res) => {
    try {
      const { id, monster_id, item_id, drop_chance_percent, min_quantity, max_quantity } = req.body;
      const dropId = id || `drop_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const safeChance = Math.max(0, Math.min(100, Number(drop_chance_percent ?? 0)));
      const safeMin = Math.max(1, Number(min_quantity ?? 1));
      const safeMax = Math.max(safeMin, Number(max_quantity ?? safeMin));

      await db.execute({
        sql: `INSERT INTO loot_tables (id, monster_id, item_id, drop_chance_percent, min_quantity, max_quantity)
              VALUES (?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                monster_id = excluded.monster_id,
                item_id = excluded.item_id,
                drop_chance_percent = excluded.drop_chance_percent,
                min_quantity = excluded.min_quantity,
                max_quantity = excluded.max_quantity`,
        args: [dropId, monster_id, item_id, safeChance, safeMin, safeMax]
      });

      if (gameEngine?.loot) await (gameEngine.loot.reload ? gameEngine.loot.reload() : gameEngine.loot.init());
      res.json({ ok: true, id: dropId });
    } catch (err) {
      console.error("[Admin/Loot] Erro ao salvar drop:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao salvar regra de drop." });
    }
  });

  router.delete("/loot-tables/:id", checkAdminAuth, async (req, res) => {
    try {
      await db.execute({ sql: "DELETE FROM loot_tables WHERE id = ?", args: [req.params.id] });
      if (gameEngine?.loot) await (gameEngine.loot.reload ? gameEngine.loot.reload() : gameEngine.loot.init());
      res.json({ ok: true, message: "Regra de drop removida." });
    } catch (err) {
      console.error("[Admin/Loot] Erro ao remover drop:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao remover regra de drop." });
    }
  });


  // 5. WORLD BOSSES
  router.get("/world-bosses", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute(`
        SELECT wb.*, m.name as monster_name, m.sprite_key
        FROM world_bosses wb
        LEFT JOIN monsters m ON wb.monster_id = m.id
        ORDER BY wb.interval_min ASC
      `);
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/world-bosses", checkAdminAuth, async (req, res) => {
    try {
      const { id, monster_id, map_id, x, y, interval_min, duration_min, announce_text, reward_gold, reward_item_id, enabled, fixed_time_brt } = req.body;
      const bossId = id || `wb_${Date.now()}`;
      const safeMapId = map_id || "kaermorhen";
      const safeFixedBrt = String(fixed_time_brt || "").trim();
      if (safeFixedBrt && !/^([01]\d|2[0-3]):[0-5]\d$/.test(safeFixedBrt)) {
        return res.status(400).json({ ok: false, error: "fixed_time_brt inválido (use HH:MM entre 00:00 e 23:59)." });
      }

      await db.execute({
        sql: `INSERT INTO world_bosses (id, monster_id, map_id, x, y, interval_min, duration_min, announce_text, reward_gold, reward_item_id, enabled, fixed_time_brt)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                monster_id = excluded.monster_id,
                map_id = excluded.map_id,
                x = excluded.x,
                y = excluded.y,
                interval_min = excluded.interval_min,
                duration_min = excluded.duration_min,
                announce_text = excluded.announce_text,
                reward_gold = excluded.reward_gold,
                reward_item_id = excluded.reward_item_id,
                enabled = excluded.enabled,
                fixed_time_brt = excluded.fixed_time_brt`,
        args: [bossId, monster_id, safeMapId, x ?? null, y ?? null, interval_min ?? 60, duration_min ?? 20, announce_text || "", reward_gold ?? 500, reward_item_id || null, enabled ?? 1, safeFixedBrt]
      });

      res.json({ ok: true, id: bossId });
    } catch (err) {
      console.error("[Admin/WorldBoss] Erro ao salvar World Boss:", err.message);
      res.status(500).json({ ok: false, error: "Erro interno ao salvar World Boss." });
    }
  });

  // Disparo manual imediato do World Boss em Kaer Morhen + aviso global
  router.post("/world-bosses/:id/trigger", checkAdminAuth, async (req, res) => {
    try {
      if (!gameEngine || typeof gameEngine.triggerWorldBoss !== "function") {
        return res.status(500).json({ ok: false, error: "GameEngine indisponível." });
      }
      const result = await gameEngine.triggerWorldBoss(req.params.id, { manual: true });
      if (!result.ok) return res.status(400).json(result);
      res.json(result);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/world-bosses/:id", checkAdminAuth, async (req, res) => {
    try {
      await db.execute({ sql: "DELETE FROM world_bosses WHERE id = ?", args: [req.params.id] });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/hunt-event/status", checkAdminAuth, async (req, res) => {
    try {
      const config = await gameEngine?.getHuntEventConfig?.();
      res.json({ ok: true, state: gameEngine?.getHuntEventState?.() || null, config: config || null });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.put("/hunt-event/config", checkAdminAuth, async (req, res) => {
    try {
      const b = req.body || {};
      const enabled = (b.enabled === true || Number(b.enabled) === 1) ? 1 : 0;
      const scheduleHours = String(b.schedule_hours ?? "12:00,21:00")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => /^\d{2}:\d{2}$/.test(s))
        .join(",");
      const minLevel = Math.max(1, Math.min(150, Number(b.min_level ?? 100)));
      const normalCount = Math.max(1, Math.min(40, Number(b.normal_count ?? 24)));
      const miniBossCount = Math.max(0, Math.min(12, Number(b.miniboss_count ?? 5)));
      const lobbySeconds = Math.max(0, Math.min(180, Number(b.lobby_seconds ?? 30)));
      const durationSeconds = Math.max(30, Math.min(600, Number(b.duration_seconds ?? 300)));

      await db.execute({
        sql: `INSERT INTO hunt_event_config (id, enabled, schedule_hours, min_level, normal_count, miniboss_count, lobby_seconds, duration_seconds, updated_at)
              VALUES (1, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
              ON CONFLICT(id) DO UPDATE SET
                enabled = excluded.enabled,
                schedule_hours = excluded.schedule_hours,
                min_level = excluded.min_level,
                normal_count = excluded.normal_count,
                miniboss_count = excluded.miniboss_count,
                lobby_seconds = excluded.lobby_seconds,
                duration_seconds = excluded.duration_seconds,
                updated_at = CURRENT_TIMESTAMP`,
        args: [enabled, scheduleHours, minLevel, normalCount, miniBossCount, lobbySeconds, durationSeconds]
      });

      const config = await gameEngine?.reloadHuntEventConfig?.();
      res.json({ ok: true, config });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/hunt-event/start", checkAdminAuth, async (req, res) => {
    try {
      if (!gameEngine || typeof gameEngine.startHuntEvent !== "function") {
        return res.status(500).json({ ok: false, error: "GameEngine indisponível." });
      }
      const result = await gameEngine.startHuntEvent({ ...(req.body || {}), manual: true });
      if (!result?.ok) return res.status(400).json(result);
      res.json(result);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });


  // 10. PRESETS DE IA DE MONSTROS MMO (18 COMPORTAMENTOS CLÁSSICOS)
  const MMO_AI_PRESETS = [
    {
      id: "pack_hunter",
      name: "Predador Agressivo em Bando",
      icon: "🐺",
      behavior: "aggressive_pack",
      description: "Detecta jogadores no raio de visão (180px), convoca aliados da mesma espécie em até 250px e persegue até o leash limit (350px). Reseta e regenera ao desengajar.",
      defaults: {
        aggro_radius: 180,
        attack_range: 35,
        attack_cooldown_ms: 1200,
        move_speed: 75,
        behavior: "aggressive_pack"
      }
    },
    {
      id: "territorial_tank",
      name: "Guardião Territorial (Patrulha & Provocação)",
      icon: "🛡️",
      behavior: "territorial_tank",
      description: "Patrulha pontos fixos da área, possui alta defesa e usa rugido de Provocação (Taunt) a cada 12 segundos, forçando os jogadores a focá-lo.",
      defaults: {
        aggro_radius: 140,
        attack_range: 45,
        attack_cooldown_ms: 1500,
        move_speed: 55,
        behavior: "territorial_tank"
      }
    },
    {
      id: "ranged_kiter",
      name: "Atirador Tático à Distância (Kiting Inteligente)",
      icon: "🏹",
      behavior: "ranged_kiter",
      description: "Ataca de longe com projéteis (180px). Se um jogador se aproximar a menos de 70px (corpo a corpo), o monstro recua para trás atirando continuamente.",
      defaults: {
        aggro_radius: 220,
        attack_range: 180,
        attack_cooldown_ms: 1100,
        move_speed: 80,
        behavior: "ranged_kiter"
      }
    },
    {
      id: "support_healer",
      name: "Suporte / Curandeiro Místico",
      icon: "🧪",
      behavior: "support_healer",
      description: "Posiciona-se na retaguarda, cura aliados feridos com HP < 50% e lança elixires místicos de regeneração e bênçãos arcanas.",
      defaults: {
        aggro_radius: 150,
        attack_range: 120,
        attack_cooldown_ms: 1600,
        move_speed: 65,
        behavior: "support_healer"
      }
    },
    {
      id: "lurker_ambush",
      name: "Furtivo de Emboscada (Subterrâneo)",
      icon: "👤",
      behavior: "lurker_ambush",
      description: "Permanece camuflado ou enterrado. Revela-se quando o jogador pisa perto (60px), desferindo ataque crítico surpresa com 1.5s de atordoamento.",
      defaults: {
        aggro_radius: 60,
        attack_range: 40,
        attack_cooldown_ms: 1300,
        move_speed: 90,
        behavior: "lurker_ambush"
      }
    },
    {
      id: "world_boss_phases",
      name: "World Boss Titânico (Múltiplas Fases de HP)",
      icon: "👑",
      behavior: "world_boss_phases",
      description: "Chefe monumental em escala 2.2x. Fase 1: Escudo Quen periódico. Fase 2 (<70% HP): Enrage (+40% dano) e invoca 3 minions. Fase 3 (<30% HP): Tempestade em área contínua.",
      defaults: {
        aggro_radius: 320,
        attack_range: 65,
        attack_cooldown_ms: 1600,
        move_speed: 85,
        scale: 2.2,
        behavior: "world_boss_phases",
        is_boss: 1
      }
    },
    {
      id: "coward_runner",
      name: "Covarde em Pânico (Fuga & Reforços)",
      icon: "🏃",
      behavior: "coward_runner",
      description: "Luta normalmente até atingir 30% de HP. Quando gravemente ferido, entra em pânico, dispara a fugir em direção a outros monstros e alerta aliados próximos.",
      defaults: {
        aggro_radius: 140,
        attack_range: 35,
        attack_cooldown_ms: 1300,
        move_speed: 95,
        behavior: "coward_runner"
      }
    },
    {
      id: "berserker_frenzy",
      name: "Berserker Sangrento (Fúria Escalonada)",
      icon: "🪓",
      behavior: "berserker_frenzy",
      description: "Quanto menor a vida, mais perigoso se torna. Ganha bônus progressivo de velocidade de movimento e dano conforme recebe dano dos heróis.",
      defaults: {
        aggro_radius: 170,
        attack_range: 40,
        attack_cooldown_ms: 950,
        move_speed: 85,
        behavior: "berserker_frenzy"
      }
    },
    {
      id: "summoner_master",
      name: "Mestre Invocador / Necromante",
      icon: "💀",
      behavior: "summoner_master",
      description: "Evita combate corpo a corpo direto. Conjura periodicamente 2 a 3 esqueletos ou crias menores a cada 10 segundos enquanto canaliza maldições à distância.",
      defaults: {
        aggro_radius: 200,
        attack_range: 160,
        attack_cooldown_ms: 1800,
        move_speed: 60,
        behavior: "summoner_master"
      }
    },
    {
      id: "patrol_sentry",
      name: "Sentinela de Patrulha (Vigilância Estrita)",
      icon: "👁️",
      behavior: "patrol_sentry",
      description: "Segue um circuito fixo de patrulha com passos medidos. Ao avistar qualquer jogador, emite um alarme sonoro que expande o raio de agressividade de todos os guardas vizinhos.",
      defaults: {
        aggro_radius: 250,
        attack_range: 45,
        attack_cooldown_ms: 1200,
        move_speed: 65,
        behavior: "patrol_sentry"
      }
    },
    {
      id: "leaper_assassin",
      name: "Saltador / Predador de Bote Aéreo",
      icon: "🦅",
      behavior: "leaper_assassin",
      description: "Molda-se a criaturas voadoras ou insetos gigantes. Salta em linha reta atravessando obstáculos para pousar violentamente nas costas do alvo mais frágil.",
      defaults: {
        aggro_radius: 230,
        attack_range: 50,
        attack_cooldown_ms: 1100,
        move_speed: 90,
        behavior: "leaper_assassin"
      }
    },
    {
      id: "poison_spitter",
      name: "Cuspidor Tóxico de Podridão",
      icon: "🧪",
      behavior: "poison_spitter",
      description: "Dispara globos ácidos que explodem no chão criando poças de veneno permanente por 6s. Jogadores na poça sofrem dano por segundo e 40% de lentidão.",
      defaults: {
        aggro_radius: 210,
        attack_range: 170,
        attack_cooldown_ms: 1400,
        move_speed: 65,
        behavior: "poison_spitter"
      }
    },
    {
      id: "spell_caster",
      name: "Feiticeiro das Sombras (Canalizador AoE)",
      icon: "🔮",
      behavior: "spell_caster",
      description: "Inicia canalização de grandes feitiços de dano em área com aviso visual no piso. Se não for atordoado a tempo, detona uma explosão de dano massivo.",
      defaults: {
        aggro_radius: 240,
        attack_range: 190,
        attack_cooldown_ms: 2000,
        move_speed: 55,
        behavior: "spell_caster"
      }
    },
    {
      id: "vampiric_drain",
      name: "Sanguessuga Vampírica (Roubo de Vida)",
      icon: "🩸",
      behavior: "vampiric_drain",
      description: "Especialista em sustentação de combate. Converte 60% de todo dano físico ou espectral infligido aos bruxos diretamente em regeneração para sua própria vida.",
      defaults: {
        aggro_radius: 160,
        attack_range: 40,
        attack_cooldown_ms: 1250,
        move_speed: 80,
        behavior: "vampiric_drain"
      }
    },
    {
      id: "disrupter_debuffer",
      name: "Inquisidor Disruptivo (Dreno de Vigor)",
      icon: "⛓️",
      behavior: "disrupter_debuffer",
      description: "Gera uma aura desoladora que esvazia o vigor e mana dos conjuradores próximos, além de silenciar temporariamente o uso de sinais arcanos por 2.5s.",
      defaults: {
        aggro_radius: 160,
        attack_range: 45,
        attack_cooldown_ms: 1400,
        move_speed: 70,
        behavior: "disrupter_debuffer"
      }
    },
    {
      id: "kamikaze_exploder",
      name: "Necrófago Suicida (Detonação Póstuma)",
      icon: "💣",
      behavior: "kamikaze_exploder",
      description: "Ao atingir 20% de HP ou após 8s de combate contínuo, infla seu torso de bile podre e corre freneticamente para detonar uma explosão letal no grupo.",
      defaults: {
        aggro_radius: 190,
        attack_range: 30,
        attack_cooldown_ms: 1000,
        move_speed: 100,
        behavior: "kamikaze_exploder"
      }
    },
    {
      id: "illusionist_trickster",
      name: "Espírito Ilusionista (Clones Espectrais)",
      icon: "✨",
      behavior: "illusionist_trickster",
      description: "Quando engajado em combate, divide-se em 3 espectros idênticos com 1 de HP. Apenas o verdadeiro desfere dano e concede pilhagem de monstros.",
      defaults: {
        aggro_radius: 170,
        attack_range: 40,
        attack_cooldown_ms: 1350,
        move_speed: 75,
        behavior: "illusionist_trickster"
      }
    },
    {
      id: "passive_grazer",
      name: "Criatura Pacífica / Fauna Selvagem",
      icon: "🦌",
      behavior: "passive_grazer",
      description: "Não hostil. Vagueia tranquilamente pelos prados e matagais alimentando-se da relva. Ao sofrer qualquer golpe, foge velozmente na direção oposta ao agressor.",
      defaults: {
        aggro_radius: 0,
        attack_range: 20,
        attack_cooldown_ms: 2000,
        move_speed: 85,
        behavior: "passive_grazer"
      }
    },
    // =========================================================================
    // OS 11 ARQUÉTIPOS OFICIAIS DO BESTIÁRIO DE THE WITCHER 3
    // =========================================================================
    {
      id: "witcher_construct",
      name: "1. Construtos (Golens, Djinns & Cérberos do Gelo)",
      icon: "🗿",
      family: "Construtos",
      behavior: "witcher_construct",
      description: "Criaturas inanimadas animadas por magia. Armadura natural de pedra/gelo que reduz 40% do dano físico, pisões sísmicos em área e vulnerabilidade a bombas de Dimertium.",
      defaults: {
        aggro_radius: 140,
        attack_range: 45,
        attack_cooldown_ms: 1700,
        move_speed: 48,
        behavior: "witcher_construct"
      }
    },
    {
      id: "witcher_draconid",
      name: "2. Draconídeos (Grifos Reais, Basiliscos & Cocatrizes)",
      icon: "🐉",
      family: "Draconídeos",
      behavior: "witcher_draconid",
      description: "Predadores alados de topo de cadeia. Rasantes aéreos de alta velocidade, cuspes venenosos ácidos e atordoamento de cauda. Derrubados pelo sinal Aard ou Besta.",
      defaults: {
        aggro_radius: 200,
        attack_range: 65,
        attack_cooldown_ms: 1250,
        move_speed: 82,
        behavior: "witcher_draconid"
      }
    },
    {
      id: "witcher_specter",
      name: "3. Espectros (Aparições do Meio-Dia, Donzelas & Aparições Noturnas)",
      icon: "👻",
      family: "Espectros",
      behavior: "witcher_specter",
      description: "Almas amaldiçoadas presas ao mundo material. Eterealidade total (imunidade a dano físico) fora do sinal Yrden, teletransporte nas costas do alvo e cópias ilusórias.",
      defaults: {
        aggro_radius: 170,
        attack_range: 40,
        attack_cooldown_ms: 1300,
        move_speed: 70,
        behavior: "witcher_specter"
      }
    },
    {
      id: "witcher_beast",
      name: "4. Feras (Lobos Temerianos, Ursos Brancos & Panteras)",
      icon: "🐺",
      family: "Feras",
      behavior: "witcher_beast",
      description: "Predadores naturais de quatro patas. Táticas de matilha com flanqueamento, uivo que chama reforços próximos e mordidas que causam sangramento contínuo.",
      defaults: {
        aggro_radius: 180,
        attack_range: 35,
        attack_cooldown_ms: 1100,
        move_speed: 80,
        behavior: "witcher_beast"
      }
    },
    {
      id: "witcher_hybrid",
      name: "5. Híbridos (Harpias, Sirenes das Ilhas & Sucubos)",
      icon: "🦅",
      family: "Híbridos",
      behavior: "witcher_hybrid",
      description: "Mistura alada de humano e animal. Mergulhos rasantes com garras afiadas, gritos ensurdecedores que causam confusão e recuo tático após golpear.",
      defaults: {
        aggro_radius: 210,
        attack_range: 50,
        attack_cooldown_ms: 1200,
        move_speed: 88,
        behavior: "witcher_hybrid"
      }
    },
    {
      id: "witcher_insectoid",
      name: "6. Insetoides (Endriúgas Operárias/Guerreiras & Aracnas)",
      icon: "🦂",
      family: "Insetoides",
      behavior: "witcher_insectoid",
      description: "Criaturas articuladas com exoesqueleto de quitina. Disparo de teias que prendem os pés, ferrões com veneno corrosivo e casca espinhosa que reflete dano físico.",
      defaults: {
        aggro_radius: 160,
        attack_range: 38,
        attack_cooldown_ms: 1150,
        move_speed: 72,
        behavior: "witcher_insectoid"
      }
    },
    {
      id: "witcher_necrophage",
      name: "7. Necrófagos (Afogadores, Ghouls & Nevoeiros)",
      icon: "🧟",
      family: "Necrófagos",
      behavior: "witcher_necrophage",
      description: "Monstros atraídos pelo cheiro de morte e putrefação. Ataques furiosos em grupos lamacentos, frenesi quando feridos e regeneração ao se alimentar de carniça.",
      defaults: {
        aggro_radius: 165,
        attack_range: 36,
        attack_cooldown_ms: 1050,
        move_speed: 78,
        behavior: "witcher_necrophage"
      }
    },
    {
      id: "witcher_ogroid",
      name: "8. Ogroides (Trolls de Pedra, Nekkers & Gigantes do Gelo)",
      icon: "🧌",
      family: "Ogroides",
      behavior: "witcher_ogroid",
      description: "Brutamontes de força colossal e baixa inteligência. Arremesso de pedregulhos à distância, clavas esmagadoras que quebram defesas e atordoam por 2s.",
      defaults: {
        aggro_radius: 150,
        attack_range: 55,
        attack_cooldown_ms: 1800,
        move_speed: 52,
        behavior: "witcher_ogroid"
      }
    },
    {
      id: "witcher_cursed",
      name: "9. Criaturas Amaldiçoadas (Lobisomens & Berserkers)",
      icon: "🌕",
      family: "Amaldiçoados",
      behavior: "witcher_cursed",
      description: "Humanos transformados por maldições ancestrais. Ao atingir menos de 50% de HP, entram em uivo de regeneração rápida (+10% HP/s). Bloqueado por bombas de Prata Lunar.",
      defaults: {
        aggro_radius: 190,
        attack_range: 40,
        attack_cooldown_ms: 1100,
        move_speed: 84,
        behavior: "witcher_cursed"
      }
    },
    {
      id: "witcher_relict",
      name: "10. Relictos (Leshens Ancestrais, Silvanos & Chorts)",
      icon: "🌲",
      family: "Relictos",
      behavior: "witcher_relict",
      description: "Entidades antiquíssimas das florestas primordiais. Convocam raízes do chão para imobilizar o grupo, teleportam-se em nuvens de fumaça e convocam corvos espectrais.",
      defaults: {
        aggro_radius: 190,
        attack_range: 50,
        attack_cooldown_ms: 1400,
        move_speed: 60,
        behavior: "witcher_relict"
      }
    },
    {
      id: "witcher_vampire",
      name: "11. Vampiros (Katakans, Ekkimaras & Vampiros Superiores)",
      icon: "🦇",
      family: "Vampiros",
      behavior: "witcher_vampire",
      description: "Lords das trevas pós-Conjunção das Esferas. Invisibilidade completa durante o movimento, ataques com roubo de vida (Lifesteal 30%) e mordidas que drenam vigor.",
      defaults: {
        aggro_radius: 200,
        attack_range: 42,
        attack_cooldown_ms: 950,
        move_speed: 92,
        behavior: "witcher_vampire"
      }
    }
  ];

  router.get("/ai-presets", checkAdminAuth, (req, res) => {
    res.json(MMO_AI_PRESETS);
  });

  router.post("/ai-presets/apply", checkAdminAuth, async (req, res) => {
    try {
      const { monsterId, presetId } = req.body;
      const preset = MMO_AI_PRESETS.find(p => p.id === presetId);
      if (!preset) return res.status(404).json({ ok: false, error: "Preset de IA não encontrado." });

      const d = preset.defaults;
      await db.execute({
        sql: `UPDATE monsters SET
                behavior = ?,
                aggro_radius = ?,
                attack_range = ?,
                attack_cooldown_ms = ?,
                move_speed = ?,
                scale = COALESCE(?, scale),
                is_boss = COALESCE(?, is_boss)
              WHERE id = ?`,
        args: [
          d.behavior,
          d.aggro_radius,
          d.attack_range,
          d.attack_cooldown_ms,
          d.move_speed,
          d.scale !== undefined ? d.scale : null,
          d.is_boss !== undefined ? d.is_boss : null,
          monsterId
        ]
      });

      await gameData.loadAll();
      res.json({ ok: true, message: `Preset '${preset.name}' aplicado ao monstro com sucesso!`, monsterId });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Redimensionar inimigo ou NPC diretamente no Editor de Mapas (valida e persiste no banco + memória ao vivo)
  router.patch("/entities/scale", checkAdminAuth, async (req, res) => {
    try {
      const { kind, entityId, mapId, spawnId, tileX, tileY, scale } = req.body || {};
      const k = String(kind || "").toLowerCase();
      if (k !== "monster" && k !== "npc") {
        return res.status(400).json({ ok: false, error: "Tipo inválido (use 'monster' ou 'npc')." });
      }
      const eid = String(entityId || "").trim();
      if (!eid) {
        return res.status(400).json({ ok: false, error: "ID da entidade é obrigatório." });
      }
      const numScale = Number(scale);
      const minScale = k === "npc" ? 0.5 : 0.05;
      const maxScale = k === "npc" ? 5.0 : 8.0;
      if (!Number.isFinite(numScale) || numScale < minScale || numScale > maxScale) {
        return res.status(400).json({ ok: false, error: `Escala inválida. Permitido entre ${minScale} e ${maxScale}.` });
      }
      const cleanScale = Math.round(numScale * 1000) / 1000;

      if (k === "monster") {
        await db.execute({
          sql: "UPDATE monsters SET scale = ? WHERE id = ? OR code = ?",
          args: [cleanScale, eid, eid]
        });
        await gameData.loadAll();
        if (gameEngine?.monsters) {
          for (const mon of gameEngine.monsters.values()) {
            if (mon && (mon.templateId === eid || mon.code === eid || mon.template?.id === eid || mon.template?.code === eid)) {
              mon.scale = cleanScale;
              if (mon.template) mon.template.scale = cleanScale;
            }
          }
        }
      } else {
        await db.execute({
          sql: "UPDATE npcs SET scale = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          args: [cleanScale, eid]
        }).catch(() => {});
      }

      if (mapId) {
        const mRes = await db.execute({ sql: "SELECT draft_data, published_data FROM maps WHERE id = ? LIMIT 1", args: [String(mapId)] });
        if (mRes.rows?.length > 0) {
          const patchSpawns = (rawStr) => {
            let obj = {};
            try { obj = JSON.parse(rawStr || "{}"); } catch { return rawStr; }
            if (Array.isArray(obj.spawns)) {
              for (const sp of obj.spawns) {
                if (!sp) continue;
                const sameId = spawnId && sp.id === spawnId;
                const sameEntity = (k === "monster" ? sp.monsterId === eid : sp.npcId === eid);
                const sameTile = Number.isFinite(Number(tileX)) && Number.isFinite(Number(tileY))
                  && Number(sp.tileX ?? sp.x) === Number(tileX)
                  && Number(sp.tileY ?? sp.y) === Number(tileY);
                if (sameId || (sameEntity && sameTile) || (sameEntity && !spawnId && !Number.isFinite(Number(tileX)))) {
                  sp.scale = cleanScale;
                  if (k === "npc") sp.visualScale = cleanScale;
                }
              }
            }
            return JSON.stringify(obj);
          };
          const row = mRes.rows[0];
          await db.execute({
            sql: "UPDATE maps SET draft_data = ?, published_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            args: [patchSpawns(row.draft_data), patchSpawns(row.published_data), String(mapId)]
          });
          if (typeof gameEngine?.mapManager?.reloadMap === "function") {
            await gameEngine.mapManager.reloadMap(String(mapId)).catch(() => {});
          }
          if (k === "npc" && typeof gameEngine?.mapManager?.loadNpcsFromDB === "function") {
            await gameEngine.mapManager.loadNpcsFromDB().catch(() => {});
          }
        }
      }

      res.json({ ok: true, kind: k, entityId: eid, scale: cleanScale });
    } catch (err) {
      console.error("[PATCH /api/admin/entities/scale] Erro:", err);
      res.status(500).json({ ok: false, error: err?.message || "Erro ao salvar escala." });
    }
  });

}
