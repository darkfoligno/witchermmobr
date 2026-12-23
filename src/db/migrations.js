import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db, enableForeignKeys, runLocalSqliteBackup } from "./client.js";
import { enforceWalkabilityAndBfs } from "../utils/smartCollisionDetector.js";

const __migDir = path.dirname(fileURLToPath(import.meta.url));

function cleanMonsterName(rawName) {
  let name = String(rawName || "").trim();
  if (!name) return name;
  name = name.replace(/\s*[\(\[][^\)\]]*[\)\]]\s*/g, " ");
  name = name.replace(/\s*(?:[—–\/]|,\s*|\s+-\s+).*$/u, "");
  return name.replace(/\s{2,}/g, " ").trim();
}

/**
 * Migrações versionadas centralizadas (Fase 1 -> Fase 2).
 * Aplicadas automaticamente em ordem no boot / deploy do Turso.
 */
const MIGRATIONS = [
  {
    version: "001_phase1_security_user_columns",
    description: "Adiciona token_version e reset_token_expires_at na tabela users para revogação de sessão e reset seguro.",
    async up(client) {
      const info = await client.execute("PRAGMA table_info(users)");
      const cols = new Set(info.rows.map((r) => String(r.name)));

      if (!cols.has("token_version")) {
        await client.execute("ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1");
      }
      if (!cols.has("reset_token_expires_at")) {
        await client.execute("ALTER TABLE users ADD COLUMN reset_token_expires_at DATETIME");
      }
    }
  },
  {
    version: "002_normalize_implemented_legacy_json",
    description: "Normaliza use_effect dos 3 itens implementados e rule.actions da bruxaquatica",
    async up(client) {
      const itemUpdates = [
        { id: "item_swallow", use_effect: JSON.stringify([{ action: "healHp", amount: 180 }]) },
        { id: "item_thunderbolt", use_effect: JSON.stringify([{ action: "applyBuff", buff: "thunderbolt", durationMs: 30000, amount: 15 }]) },
        { id: "item_energy_pot", use_effect: JSON.stringify([{ action: "healEnergy", amount: 100 }]) }
      ];
      for (const it of itemUpdates) {
        await client.execute({ sql: "UPDATE items SET use_effect = ? WHERE id = ?", args: [it.use_effect, it.id] });
      }
      const bruxaRes = await client.execute({ sql: "SELECT id, special_behaviors FROM monsters WHERE code = 'bruxaquatica'" });
      if (bruxaRes.rows.length > 0 && bruxaRes.rows[0].special_behaviors) {
        try {
          const parsed = JSON.parse(bruxaRes.rows[0].special_behaviors);
          if (Array.isArray(parsed.rules)) {
            parsed.rules = parsed.rules.map((r) => {
              if (r.action && !r.actions) {
                const { action, ...rest } = r;
                return { ...rest, actions: [action] };
              }
              return r;
            });
            await client.execute({
              sql: "UPDATE monsters SET special_behaviors = ? WHERE id = ?",
              args: [JSON.stringify(parsed), bruxaRes.rows[0].id]
            });
          }
        } catch {}
      }
    }
  },
  {
    version: "003_items_status_hot_and_monster_buffs",
    description: "Adiciona items.status, normaliza 4 itens HoT, marca 48 unimplemented, normaliza grifo/urso/afogador",
    async up(client) {
      const info = await client.execute("PRAGMA table_info(items)");
      const cols = new Set(info.rows.map((r) => String(r.name)));
      if (!cols.has("status")) {
        await client.execute("ALTER TABLE items ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
      }
      const hotItems = [
        { id: "food_bread", use_effect: JSON.stringify([{ action: "healOverTime", hpPerSec: 10, durationMs: 10000 }]) },
        { id: "food_water", use_effect: JSON.stringify([{ action: "healOverTime", hpPerSec: 8, durationMs: 10000 }]) },
        { id: "food_wine_toussaint", use_effect: JSON.stringify([{ action: "healOverTime", hpPerSec: 25, durationMs: 15000 }]) },
        { id: "pot_swallow", use_effect: JSON.stringify([{ action: "healOverTime", hpPerSec: 30, durationMs: 10000 }]) }
      ];
      for (const it of hotItems) {
        await client.execute({
          sql: "UPDATE items SET use_effect = ?, status = 'active' WHERE id = ?",
          args: [it.use_effect, it.id]
        });
      }
      // Marca itens com use_effect legado (objeto JSON ao invés de array de ações) como 'unimplemented'
      const allItems = await client.execute("SELECT id, use_effect FROM items WHERE use_effect IS NOT NULL AND TRIM(use_effect) != ''");
      for (const row of allItems.rows) {
        try {
          const parsed = JSON.parse(row.use_effect);
          if (parsed && !Array.isArray(parsed)) {
            await client.execute({ sql: "UPDATE items SET status = 'unimplemented' WHERE id = ?", args: [row.id] });
          }
        } catch {}
      }
    }
  },
  {
    version: "004_phase2_integrity_and_hosting",
    description: "Fase 2: combat_log_seconds, corrige start_map, cria scheduler_runs, media_manifest e agregação em security_logs.",
    async up(client) {
      // 1. combat_log_seconds em game_settings (padrão 10s)
      await client.execute({
        sql: `INSERT OR IGNORE INTO game_settings (key, value) VALUES ('combat_log_seconds', '10')`,
        args: []
      });

      // 2. Corrige game_settings.start_map se apontar para mapa inexistente
      const mapsRes = await client.execute("SELECT id, is_default_spawn FROM maps");
      const mapIds = new Set(mapsRes.rows.map((r) => String(r.id)));
      const defaultMap = mapsRes.rows.find((r) => Number(r.is_default_spawn) === 1)?.id || mapsRes.rows[0]?.id || "pomarbranco";
      const startMapRes = await client.execute({ sql: "SELECT value FROM game_settings WHERE key = 'start_map' LIMIT 1", args: [] });
      let currentStart = null;
      if (startMapRes.rows.length > 0) {
        try {
          currentStart = JSON.parse(startMapRes.rows[0].value);
        } catch {
          currentStart = String(startMapRes.rows[0].value).replace(/^"|"$/g, "");
        }
      }
      if (!currentStart || !mapIds.has(String(currentStart))) {
        await client.execute({
          sql: `INSERT INTO game_settings (key, value) VALUES ('start_map', ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          args: [String(defaultMap)]
        });
      }

      // 3. Tabela scheduler_runs para persistir last_run de SCHEDULE_TIME, world_bosses e backup
      await client.execute(`
        CREATE TABLE IF NOT EXISTS scheduler_runs (
          job_key TEXT PRIMARY KEY,
          last_run_at TEXT NOT NULL,
          meta TEXT
        )
      `);

      // 4. Tabela media_manifest para manifesto persistente de sprites/animações/mapas (R2 ou local/Git)
      await client.execute(`
        CREATE TABLE IF NOT EXISTS media_manifest (
          id TEXT PRIMARY KEY,
          key TEXT NOT NULL UNIQUE,
          category TEXT NOT NULL,
          url TEXT NOT NULL,
          storage TEXT NOT NULL DEFAULT 'local',
          width INTEGER,
          height INTEGER,
          frame_width INTEGER,
          frame_height INTEGER,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // 5. Colunas de agregação em security_logs (count e last_seen_at)
      const slInfo = await client.execute("PRAGMA table_info(security_logs)");
      const slCols = new Set(slInfo.rows.map((r) => String(r.name)));
      if (!slCols.has("count")) {
        await client.execute("ALTER TABLE security_logs ADD COLUMN count INTEGER NOT NULL DEFAULT 1");
      }
      if (!slCols.has("last_seen_at")) {
        await client.execute("ALTER TABLE security_logs ADD COLUMN last_seen_at DATETIME");
      }
    }
  },
  {
    version: "005_phase3_drop_spawns_and_npc_placements",
    description: "Fase 3 (3.1/3.2): Remove tabela spawns e migra npcs.map_id/x/y para o JSON dos mapas.",
    async up(client) {
      // 3.1: Remove tabela spawns (0 linhas; spawns vivem apenas em maps.draft_data/published_data)
      await client.execute("DROP TABLE IF EXISTS spawns");

      // 3.2: Verifica se npcs ainda tem map_id/x/y
      const npcColsRes = await client.execute("PRAGMA table_info(npcs)");
      const npcCols = new Set(npcColsRes.rows.map((r) => String(r.name)));
      if (npcCols.has("map_id") || npcCols.has("x") || npcCols.has("y")) {
        const allNpcs = await client.execute("SELECT * FROM npcs");
        const allMaps = await client.execute("SELECT id, draft_data, published_data FROM maps");
        const mapsById = new Map(allMaps.rows.map((m) => [String(m.id), m]));

        // Migra cada NPC existente para dentro de draft_data e published_data do mapa correspondente
        for (const npc of allNpcs.rows) {
          const mId = String(npc.map_id || "pomarbranco");
          const mapRow = mapsById.get(mId);
          if (!mapRow) continue;

          for (const col of ["draft_data", "published_data"]) {
            let obj = {};
            try { obj = JSON.parse(mapRow[col] || "{}"); } catch { obj = {}; }
            if (!Array.isArray(obj.spawns)) obj.spawns = [];
            const already = obj.spawns.some((s) => (s.npcId || s.id) === npc.id);
            if (!already) {
              obj.spawns.push({
                id: `npc_${npc.id}`,
                type: "npc",
                npcId: npc.id,
                x: Math.round(Number(npc.x) || 500),
                y: Math.round(Number(npc.y) || 500),
                facing: npc.facing || "down"
              });
              mapRow[col] = JSON.stringify(obj);
            }
          }
        }

        for (const mapRow of mapsById.values()) {
          await client.execute({
            sql: "UPDATE maps SET draft_data = ?, published_data = ? WHERE id = ?",
            args: [mapRow.draft_data, mapRow.published_data, mapRow.id]
          });
        }

        // Recria tabela npcs sem map_id, x, y (definição pura)
        await client.execute("PRAGMA foreign_keys = OFF");
        await client.execute(`
          CREATE TABLE npcs_v3 (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            title TEXT DEFAULT '',
            sprite TEXT DEFAULT 'gaunter',
            scale REAL DEFAULT 0.24,
            facing TEXT DEFAULT 'down',
            avatar_url TEXT,
            interaction_radius REAL DEFAULT 60,
            is_active INTEGER DEFAULT 1,
            has_collision INTEGER DEFAULT 1,
            role_type TEXT DEFAULT 'dialogue',
            behavior TEXT DEFAULT 'static',
            dialogue_data TEXT,
            shop_items TEXT,
            quest_ids TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);
        await client.execute(`
          INSERT INTO npcs_v3 (id, name, title, sprite, scale, facing, avatar_url, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items, quest_ids, created_at, updated_at)
          SELECT id, name, title, sprite, scale, facing, avatar_url, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items, quest_ids, created_at, updated_at
          FROM npcs
        `);
        await client.execute("DROP TABLE npcs");
        await client.execute("ALTER TABLE npcs_v3 RENAME TO npcs");
        await client.execute("PRAGMA foreign_keys = ON");
      }
    }
  },
  {
    version: "006_phase3_tilesets_drop_legacy_cols",
    description: "Fase 3 (3.3a): Remove colunas legadas duplicadas (passability, overhead, names) de tilesets mantendo mode/tileset_names/flags.",
    async up(client) {
      const cols = new Set((await client.execute("PRAGMA table_info(tilesets)")).rows.map((r) => String(r.name)));
      if (cols.has("passability") || cols.has("overhead") || cols.has("names")) {
        await client.execute("PRAGMA foreign_keys = OFF");
        await client.execute(`
          CREATE TABLE tilesets_v3 (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            image_url TEXT,
            columns INTEGER DEFAULT 8,
            tile_size INTEGER DEFAULT 32,
            mode TEXT DEFAULT 'standard',
            tileset_names TEXT,
            flags TEXT
          )
        `);
        await client.execute(`
          INSERT INTO tilesets_v3 (id, name, image_url, columns, tile_size, mode, tileset_names, flags)
          SELECT id, name, image_url, columns, tile_size, mode, tileset_names, flags FROM tilesets
        `);
        await client.execute("DROP TABLE tilesets");
        await client.execute("ALTER TABLE tilesets_v3 RENAME TO tilesets");
        await client.execute("PRAGMA foreign_keys = ON");
      }
    }
  },
  {
    version: "007_phase3_skills_unify_slot",
    description: "Fase 3 (3.3b): Unifica key_slot/hotkey em slot (INTEGER) na tabela skills e remove colunas duplicadas.",
    async up(client) {
      const cols = new Set((await client.execute("PRAGMA table_info(skills)")).rows.map((r) => String(r.name)));
      if (cols.has("key_slot") || cols.has("hotkey")) {
        await client.execute("PRAGMA foreign_keys = OFF");
        await client.execute(`
          CREATE TABLE skills_v3 (
            id TEXT PRIMARY KEY,
            hero_id TEXT NOT NULL,
            slot INTEGER NOT NULL DEFAULT 1,
            name TEXT NOT NULL,
            description TEXT,
            energy_cost INTEGER DEFAULT 0,
            cooldown_ms INTEGER DEFAULT 1000,
            range REAL DEFAULT 60,
            damage_multiplier REAL DEFAULT 1.0,
            effect_type TEXT DEFAULT 'damage',
            duration_ms INTEGER DEFAULT 0,
            icon TEXT,
            radius REAL DEFAULT 0,
            target_mode TEXT DEFAULT 'single',
            cast_anim TEXT DEFAULT 'lunge',
            animation_id TEXT DEFAULT 'anim_slash',
            buff_key TEXT,
            crit_bonus REAL DEFAULT 0,
            icon_url TEXT,
            required_level INTEGER DEFAULT 1,
            formula TEXT
          )
        `);
        await client.execute(`
          INSERT INTO skills_v3 (id, hero_id, slot, name, description, energy_cost, cooldown_ms, range, damage_multiplier, effect_type, duration_ms, icon, radius, target_mode, cast_anim, animation_id, buff_key, crit_bonus, icon_url, required_level, formula)
          SELECT id, hero_id, COALESCE(slot, CAST(key_slot AS INTEGER), CAST(hotkey AS INTEGER), 1), name, description, energy_cost, cooldown_ms, range, damage_multiplier, effect_type, duration_ms, icon, radius, target_mode, cast_anim, animation_id, buff_key, crit_bonus, icon_url, required_level, formula
          FROM skills
        `);
        await client.execute("DROP TABLE skills");
        await client.execute("ALTER TABLE skills_v3 RENAME TO skills");
        await client.execute("PRAGMA foreign_keys = ON");
      }
    }
  },
  {
    version: "008_phase3_hero_classes_drop_base_speed",
    description: "Fase 3 (3.3c): Unifica base_speed em move_speed na tabela hero_classes e remove coluna duplicada base_speed.",
    async up(client) {
      const cols = new Set((await client.execute("PRAGMA table_info(hero_classes)")).rows.map((r) => String(r.name)));
      if (cols.has("base_speed")) {
        await client.execute("PRAGMA foreign_keys = OFF");
        await client.execute(`
          CREATE TABLE hero_classes_v3 (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            title TEXT,
            archetype TEXT,
            base_hp INTEGER DEFAULT 450,
            base_energy INTEGER DEFAULT 200,
            base_attack INTEGER DEFAULT 45,
            base_defense INTEGER DEFAULT 20,
            sprite_key TEXT,
            description TEXT,
            portrait_url TEXT,
            sprite_url TEXT,
            hp_per_level INTEGER DEFAULT 35,
            energy_per_level INTEGER DEFAULT 10,
            attack_per_level INTEGER DEFAULT 4,
            defense_per_level INTEGER DEFAULT 2,
            move_speed INTEGER DEFAULT 130,
            attack_speed_ms INTEGER DEFAULT 800,
            magic_attack INTEGER DEFAULT 35,
            magic_defense INTEGER DEFAULT 18,
            debuff_resistance INTEGER DEFAULT 15,
            crit_resistance INTEGER DEFAULT 15,
            subclass TEXT,
            initial_equipment TEXT,
            equip_restrictions TEXT,
            exp_curve TEXT,
            stat_curves TEXT
          )
        `);
        await client.execute(`
          INSERT INTO hero_classes_v3 (id, name, title, archetype, base_hp, base_energy, base_attack, base_defense, sprite_key, description, portrait_url, sprite_url, hp_per_level, energy_per_level, attack_per_level, defense_per_level, move_speed, attack_speed_ms, magic_attack, magic_defense, debuff_resistance, crit_resistance, subclass, initial_equipment, equip_restrictions, exp_curve, stat_curves)
          SELECT id, name, title, archetype, base_hp, base_energy, base_attack, base_defense, sprite_key, description, portrait_url, sprite_url, hp_per_level, energy_per_level, attack_per_level, defense_per_level, COALESCE(move_speed, base_speed, 130), attack_speed_ms, magic_attack, magic_defense, debuff_resistance, crit_resistance, subclass, initial_equipment, equip_restrictions, exp_curve, stat_curves
          FROM hero_classes
        `);
        await client.execute("DROP TABLE hero_classes");
        await client.execute("ALTER TABLE hero_classes_v3 RENAME TO hero_classes");
        await client.execute("PRAGMA foreign_keys = ON");
      }
    }
  },
  {
    version: "009_phase3_monsters_combat_stats",
    description: "Fase 3 (3.4): Adiciona magic_attack, magic_defense, crit_resistance e debuff_resistance em monsters (corrige assimetria de combate).",
    async up(client) {
      const cols = new Set((await client.execute("PRAGMA table_info(monsters)")).rows.map((r) => String(r.name)));
      if (!cols.has("magic_attack")) {
        await client.execute("ALTER TABLE monsters ADD COLUMN magic_attack INTEGER NOT NULL DEFAULT 15");
      }
      if (!cols.has("magic_defense")) {
        await client.execute("ALTER TABLE monsters ADD COLUMN magic_defense INTEGER NOT NULL DEFAULT 8");
      }
      if (!cols.has("crit_resistance")) {
        await client.execute("ALTER TABLE monsters ADD COLUMN crit_resistance REAL NOT NULL DEFAULT 5");
      }
      if (!cols.has("debuff_resistance")) {
        await client.execute("ALTER TABLE monsters ADD COLUMN debuff_resistance REAL NOT NULL DEFAULT 5");
      }
    }
  },
  {
    version: "010_phase35_indexes_manifest_status_drop_assets",
    description: "Fase 3.5 (A, I, K): Índices para eliminar SCANs em hot paths/admin/logs, coluna media_manifest.status e DROP TABLE assets.",
    async up(client) {
      // A) Índices que eliminam table SCAN em queries de hot path, mercado, correio, logs e admin
      await client.execute("CREATE INDEX IF NOT EXISTS idx_chars_map ON characters(map_id)");
      await client.execute("CREATE INDEX IF NOT EXISTS idx_inventory_char_item ON inventory(character_id, item_id)");
      await client.execute("CREATE INDEX IF NOT EXISTS idx_mail_to_created ON mail(to_character_id, created_at DESC)");
      await client.execute("CREATE INDEX IF NOT EXISTS idx_security_logs_created ON security_logs(created_at)");
      await client.execute("CREATE INDEX IF NOT EXISTS idx_security_logs_type_created ON security_logs(event_type, created_at DESC)");
      await client.execute("CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_log(created_at DESC)");
      await client.execute("CREATE INDEX IF NOT EXISTS idx_audit_tx_char_created ON audit_transactions(character_id, created_at DESC)");
      await client.execute("CREATE INDEX IF NOT EXISTS idx_skills_hero_slot ON skills(hero_id, slot)");
      await client.execute("CREATE INDEX IF NOT EXISTS idx_map_versions_map_ver ON map_versions(map_id, version DESC)");

      // I) Coluna status ('ok' | 'missing') em media_manifest (nunca apaga entradas sem arquivo)
      const mmCols = new Set((await client.execute("PRAGMA table_info(media_manifest)")).rows.map((r) => String(r.name)));
      if (!mmCols.has("status")) {
        await client.execute("ALTER TABLE media_manifest ADD COLUMN status TEXT NOT NULL DEFAULT 'ok'");
      }

      // K) Remove tabela legada assets (0 linhas; 13 blobs já migrados para public/assets/sprites/)
      await client.execute("DROP TABLE IF EXISTS assets");
    }
  },
  {
    version: "011_phase36_prune_write_heavy_indexes",
    description: "Fase 3.6 (Item D): Remove índices redundantes/não-hot-path em tabelas de escrita frequente (characters, inventory) para reduzir rows written.",
    async up(client) {
      // idx_chars_map só era usado em DELETE /maps/:id (admin raro), mas custava +1 write em cada autosave de characters
      await client.execute("DROP INDEX IF EXISTS idx_chars_map");
      // idx_inventory_char é 100% redundante com o prefixo esquerdo de idx_inventory_char_item (character_id, item_id)
      await client.execute("DROP INDEX IF EXISTS idx_inventory_char");
    }
  },
  {
    version: "012_phase4c_status_effects",
    description: "Fase 4C: Cria tabela status_effects (Estados/Buffs/Debuffs estilo RPG Maker) e semeia os estados base do combate.",
    async up(client) {
      await client.execute(`
        CREATE TABLE IF NOT EXISTS status_effects (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          type TEXT NOT NULL DEFAULT 'buff',
          icon TEXT DEFAULT '✨',
          duration_ms INTEGER NOT NULL DEFAULT 5000,
          tick_ms INTEGER NOT NULL DEFAULT 1000,
          dot_damage REAL NOT NULL DEFAULT 0,
          hot_heal REAL NOT NULL DEFAULT 0,
          defense_flat REAL NOT NULL DEFAULT 0,
          defense_mult REAL NOT NULL DEFAULT 1.0,
          attack_mult REAL NOT NULL DEFAULT 1.0,
          speed_mult REAL NOT NULL DEFAULT 1.0,
          shield_reflect REAL NOT NULL DEFAULT 0,
          blocks_action INTEGER NOT NULL DEFAULT 0,
          stackable INTEGER NOT NULL DEFAULT 0,
          description TEXT DEFAULT '',
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      const seeds = [
        ["iron_skin", "Pele de Ferro", "buff", "🛡️", 8000, 1000, 0, 0, 25, 1.0, 1.0, 1.0, 0, 0, 0, "Aumenta a defesa em +25 por 8s."],
        ["dwarf_fury", "Fúria Anã", "buff", "🪓", 6000, 1000, 0, 0, 0, 0.0, 1.35, 1.15, 0, 0, 0, "Zera a defesa mas amplia ataque em +35%."],
        ["quen_shield", "Escudo Quen", "buff", "🔰", 10000, 1000, 0, 0, 0, 1.0, 1.0, 1.0, 0.35, 0, 0, "Absorve dano e reflete 35% ao atacante."],
        ["igni_burn", "Queimadura de Igni", "dot", "🔥", 4000, 1000, 18, 0, 0, 1.0, 1.0, 1.0, 0, 0, 0, "Causa dano de fogo contínuo a cada segundo."],
        ["poison", "Veneno", "dot", "☠️", 6000, 1000, 12, 0, 0, 1.0, 1.0, 0.9, 0, 0, 1, "Envenena o alvo causando dano contínuo."],
        ["bleed", "Sangramento", "dot", "🩸", 5000, 1000, 15, 0, 0, 1.0, 1.0, 1.0, 0, 0, 1, "Hemorragia causada por lâminas."],
        ["slow", "Lentidão", "debuff", "❄️", 4000, 1000, 0, 0, 0, 1.0, 1.0, 0.6, 0, 0, 0, "Reduz a velocidade de movimento em 40%."],
        ["stun", "Atordoamento", "cc", "💫", 2000, 1000, 0, 0, 0, 1.0, 1.0, 0.0, 0, 1, 0, "Impede movimento e ações temporariamente."],
        ["haste", "Aceleração", "buff", "⚡", 6000, 1000, 0, 0, 0, 1.0, 1.0, 1.35, 0, 0, 0, "Aumenta velocidade de movimento em +35%."],
        ["regen", "Regeneração", "buff", "💚", 6000, 1000, 0, 20, 0, 1.0, 1.0, 1.0, 0, 0, 0, "Restaura HP continuamente a cada segundo."]
      ];
      for (const s of seeds) {
        await client.execute({
          sql: `INSERT OR IGNORE INTO status_effects
                (id, name, type, icon, duration_ms, tick_ms, dot_damage, hot_heal, defense_flat, defense_mult, attack_mult, speed_mult, shield_reflect, blocks_action, stackable, description)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: s
        });
      }
    }
  },
  {
    version: "013_phase5_character_quests_and_settings",
    description: "Fase 5 (5.8, 5.10, 5.11): Cria tabela character_quests e semeia game_settings de taxa do leilão e escala de HP de grupo.",
    async up(client) {
      await client.execute(`
        CREATE TABLE IF NOT EXISTS character_quests (
          id TEXT PRIMARY KEY,
          character_id TEXT NOT NULL,
          quest_id TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'active',
          progress INTEGER NOT NULL DEFAULT 0,
          target_count INTEGER NOT NULL DEFAULT 1,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(character_id, quest_id)
        )
      `);
      await client.execute("CREATE INDEX IF NOT EXISTS idx_char_quests_char ON character_quests(character_id, status)");

      const defaultSettings = [
        ["market_listing_fee_pct", "5"],
        ["party_hp_scaling_enabled", "false"],
        ["party_hp_scaling_per_player", "0.25"]
      ];
      for (const [k, v] of defaultSettings) {
        await client.execute({
          sql: "INSERT OR IGNORE INTO game_settings (key, value) VALUES (?, ?)",
          args: [k, v]
        });
      }
    }
  },
  {
    version: "014_phase5_extra_status_effects_and_skill_state_id",
    description: "Fechamento (Item 4): Migra bard_damage_boost, chaos_channeling e transformation para status_effects e adiciona skills.state_id.",
    async up(client) {
      const extraStates = [
        ["bard_damage_boost", "Balada do Bardo", "buff", "🎵", 10000, 1000, 0, 0, 0, 1.0, 1.4, 1.0, 0, 0, 0, "Aumenta o dano causado em +40%."],
        ["chaos_channeling", "Canalização do Caos", "buff", "🔮", 8000, 1000, 0, 0, 0, 1.0, 1.5, 1.0, 0, 0, 0, "Amplia o poder mágico em +50%."],
        ["transformation", "Transformação Bestial", "buff", "🐺", 15000, 1000, 0, 0, 0, 1.0, 1.6, 1.15, 0, 0, 0, "Transforma o herói aumentando dano em +60% e concedendo vampirismo."]
      ];
      for (const s of extraStates) {
        await client.execute({
          sql: `INSERT OR IGNORE INTO status_effects
                (id, name, type, icon, duration_ms, tick_ms, dot_damage, hot_heal, defense_flat, defense_mult, attack_mult, speed_mult, shield_reflect, blocks_action, stackable, description)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: s
        });
      }
      const skillCols = new Set((await client.execute("PRAGMA table_info(skills)")).rows.map(r => String(r.name)));
      if (!skillCols.has("state_id")) {
        await client.execute("ALTER TABLE skills ADD COLUMN state_id TEXT");
      }
    }
  },
  {
    version: "015_final_remaining_status_effects",
    description: "Correção Final (Item 5): Migra os 8 buffs restantes (dwarf_frenzy, shield, speed_boost, crit_boost, tavern_luck, heal_over_time, quen_reflect, death_prevention) para status_effects.",
    async up(client) {
      const remaining = [
        ["dwarf_frenzy", "Frenesi Anão", "buff", "🔥", 8000, 1000, 0, 0, 0, 1.0, 1.85, 1.0, 0, 0, 0, "Aumenta o dano conforme a vida perdida (até +85%)."],
        ["shield", "Barreira Protetora", "buff", "🛡️", 4500, 1000, 0, 0, 0, 1.0, 1.0, 1.0, 0, 0, 0, "Escudo que absorve dano recebido."],
        ["speed_boost", "Impulso de Velocidade", "buff", "💨", 4000, 1000, 0, 0, 0, 1.0, 1.0, 1.35, 0, 0, 0, "Aumenta velocidade de movimento em +35%."],
        ["crit_boost", "Golpe Certeiro", "buff", "🎯", 4000, 1000, 0, 0, 0, 1.0, 1.0, 1.0, 0, 0, 0, "Garante acerto crítico no próximo golpe."],
        ["tavern_luck", "Sorte de Taberna", "buff", "🍀", 6000, 1000, 0, 0, 0, 1.0, 1.0, 1.0, 0, 0, 0, "Dobra a chance de crítico e aumenta chance de drop em +80%."],
        ["heal_over_time", "Regeneração Contínua", "buff", "💚", 10000, 1000, 0, 10, 0, 1.0, 1.0, 1.0, 0, 0, 0, "Restaura vida continuamente ao longo do tempo."],
        ["quen_reflect", "Reflexão de Quen", "buff", "⚡", 8000, 1000, 0, 0, 0, 1.0, 1.0, 1.0, 0.35, 0, 0, "Reflete 35% do dano recebido de volta ao atacante."],
        ["death_prevention", "Último Suspiro", "buff", "🪽", 5000, 1000, 0, 0, 0, 1.0, 1.0, 1.0, 0, 0, 0, "Impede golpe fatal mantendo 1 HP."]
      ];
      for (const s of remaining) {
        await client.execute({
          sql: `INSERT OR IGNORE INTO status_effects
                (id, name, type, icon, duration_ms, tick_ms, dot_damage, hot_heal, defense_flat, defense_mult, attack_mult, speed_mult, shield_reflect, blocks_action, stackable, description)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: s
        });
      }
    }
  },
  {
    version: "016_migrate_ilhatarrafa_collision_to_rects",
    description: "Limpeza HD (Etapa 2): Migra as 9 células de layers.collision de ilhatarrafa para retângulo de colisão HD idêntico.",
    async up(client) {
      const rs = await client.execute({ sql: "SELECT id, width, height, map_scale, draft_data, published_data FROM maps WHERE id = 'ilhatarrafa' LIMIT 1" });
      if (rs.rows.length === 0) return;
      const row = rs.rows[0];
      const mapScale = Number(row.map_scale) || 1.0;
      const baseW = Number(row.width) > 200 ? Number(row.width) : (Number(row.width) * 32 || 1376);
      const baseH = Number(row.height) > 200 ? Number(row.height) : (Number(row.height) * 32 || 768);
      const srcTileW = Math.ceil(baseW / 32);
      const srcTileH = Math.ceil(baseH / 32);
      const scaledTileW = Math.ceil(Math.round(baseW * mapScale) / 32);
      const scaledTileH = Math.ceil(Math.round(baseH * mapScale) / 32);

      const migrateJson = (raw) => {
        if (!raw) return raw;
        let obj;
        try { obj = JSON.parse(raw); } catch { return raw; }
        const collArr = obj?.layers?.collision;
        if (!Array.isArray(collArr) || !collArr.some(v => v === 1)) return raw;

        // Reconstrói grade escalada exata que MapManager produzia a partir de layers.collision
        const scaledGrid = new Uint8Array(scaledTileW * scaledTileH);
        for (let ty = 0; ty < scaledTileH; ty++) {
          for (let tx = 0; tx < scaledTileW; tx++) {
            const sx = Math.min(srcTileW - 1, Math.floor(tx / mapScale));
            const sy = Math.min(srcTileH - 1, Math.floor(ty / mapScale));
            if (collArr[sy * srcTileW + sx] === 1) scaledGrid[ty * scaledTileW + tx] = 1;
          }
        }

        // Agrupa retângulos na grade escalada e converte de volta para coordenadas base (1/mapScale)
        const visited = new Uint8Array(scaledGrid.length);
        const rects = Array.isArray(obj.collisions) ? [...obj.collisions] : [];
        for (let ty = 0; ty < scaledTileH; ty++) {
          for (let tx = 0; tx < scaledTileW; tx++) {
            const idx = ty * scaledTileW + tx;
            if (scaledGrid[idx] !== 1 || visited[idx]) continue;
            let spanW = 1;
            while (tx + spanW < scaledTileW && scaledGrid[ty * scaledTileW + (tx + spanW)] === 1 && !visited[ty * scaledTileW + (tx + spanW)]) {
              spanW++;
            }
            let spanH = 1;
            let canGrow = true;
            while (ty + spanH < scaledTileH && canGrow) {
              for (let k = 0; k < spanW; k++) {
                const nIdx = (ty + spanH) * scaledTileW + (tx + k);
                if (scaledGrid[nIdx] !== 1 || visited[nIdx]) { canGrow = false; break; }
              }
              if (canGrow) spanH++;
            }
            for (let dy = 0; dy < spanH; dy++) {
              for (let dx = 0; dx < spanW; dx++) {
                visited[(ty + dy) * scaledTileW + (tx + dx)] = 1;
              }
            }
            const x = Math.ceil((tx * 32) / mapScale);
            const y = Math.ceil((ty * 32) / mapScale);
            const w = Math.max(1, Math.floor(((tx + spanW) * 32 - 1) / mapScale) - x);
            const h = Math.max(1, Math.floor(((ty + spanH) * 32 - 1) / mapScale) - y);
            rects.push({ x, y, w, h, type: "migrated_hd_rect" });
          }
        }
        obj.collisions = rects;
        if (obj.layers && Array.isArray(obj.layers.collision)) {
          obj.layers.collision = obj.layers.collision.map(() => 0);
        }
        return JSON.stringify(obj);
      };

      const newDraft = migrateJson(row.draft_data);
      const newPub = migrateJson(row.published_data);
      await client.execute({
        sql: "UPDATE maps SET draft_data = ?, published_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'ilhatarrafa'",
        args: [newDraft, newPub]
      });
    }
  },
  {
    version: "017_clean_empty_tile_layers_from_maps",
    description: "Limpeza HD (Etapa 4): Remove arrays vazios de tile (layers.ground/decor/over/collision zerados) de maps sem tocar em map_versions.",
    async up(client) {
      const stripEmptyTileLayers = (raw) => {
        if (!raw) return raw;
        let obj;
        try { obj = JSON.parse(raw); } catch { return raw; }
        if (!obj || typeof obj !== "object" || !obj.layers) return raw;
        const layers = { ...obj.layers };
        for (const k of ["ground", "decor", "over", "collision"]) {
          const arr = layers[k];
          if (Array.isArray(arr)) {
            const hasActive = arr.some(v => v !== 0 && v !== -1 && v !== null && v !== undefined);
            if (!hasActive) delete layers[k];
          }
        }
        if (Object.keys(layers).length === 0) {
          delete obj.layers;
        } else {
          obj.layers = layers;
        }
        return JSON.stringify(obj);
      };

      const mapsRes = await client.execute("SELECT id, draft_data, published_data FROM maps");
      for (const row of mapsRes.rows) {
        const cleanDraft = stripEmptyTileLayers(row.draft_data);
        const cleanPub = stripEmptyTileLayers(row.published_data);
        if (cleanDraft !== row.draft_data || cleanPub !== row.published_data) {
          await client.execute({
            sql: "UPDATE maps SET draft_data = ?, published_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            args: [cleanDraft, cleanPub, row.id]
          });
        }
      }
    }
  },
  {
    version: "018_drop_legacy_tilesets_table",
    description: "Limpeza HD (Etapa 5): Remove a tabela legada tilesets (não utilizada por mapas HD), com método down() para rollback.",
    async up(client) {
      await client.execute("DROP TABLE IF EXISTS tilesets");
    },
    async down(client) {
      await client.execute(`
        CREATE TABLE IF NOT EXISTS tilesets (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          image_url TEXT NOT NULL,
          columns INTEGER DEFAULT 8,
          tile_size INTEGER DEFAULT 32,
          mode INTEGER DEFAULT 1,
          tileset_names TEXT,
          flags TEXT
        )
      `);
    }
  },
  {
    version: "019_bugfix_speed_scale_setting",
    description: "P1.4: Semeia base_speed_scale (1.1, ~135 px/s) em game_settings para edição no /admin.",
    up: async (client) => {
      await client.execute({
        sql: "INSERT OR IGNORE INTO game_settings (key, value) VALUES ('base_speed_scale', '1.1')",
        args: []
      });
    },
    down: async (client) => {
      await client.execute({
        sql: "DELETE FROM game_settings WHERE key = 'base_speed_scale'",
        args: []
      });
    }
  },
  {
    version: "020_qa_fixes_ilhatarrafa_spawn",
    description: "QA #6: Move spawn padrão de ilhatarrafa para (688, 620) fora do aggro_radius imediato dos monstros.",
    up: async (client) => {
      await client.execute({
        sql: "UPDATE maps SET spawn_x = 688, spawn_y = 620 WHERE id = 'ilhatarrafa'",
        args: []
      });
    },
    down: async (client) => {
      await client.execute({
        sql: "UPDATE maps SET spawn_x = 688, spawn_y = 384 WHERE id = 'ilhatarrafa'",
        args: []
      });
    }
  },
  {
    version: "021_b1_b4_save_ts_and_unique_indexes",
    description: "B1/B4: Adiciona save_ts em characters, limpa duplicatas e cria índices únicos de characters/friends.",
    up: async (client) => {
      try {
        await client.execute("ALTER TABLE characters ADD COLUMN save_ts INTEGER DEFAULT 0");
      } catch {}

      const dupChars = await client.execute(`
        SELECT id, name FROM characters
        WHERE rowid NOT IN (
          SELECT MIN(rowid) FROM characters GROUP BY LOWER(name)
        )
      `).catch(() => ({ rows: [] }));
      for (const row of dupChars.rows || []) {
        const suffix = String(row.id || "").slice(-4) || Math.floor(Math.random() * 9999);
        await client.execute({
          sql: "UPDATE characters SET name = ? WHERE id = ?",
          args: [`${row.name}_${suffix}`, row.id]
        }).catch(() => {});
      }

      await client.execute(`
        DELETE FROM friends
        WHERE rowid NOT IN (
          SELECT MIN(rowid) FROM friends GROUP BY character_id, friend_id
        )
      `).catch(() => {});

      await client.execute("DROP INDEX IF EXISTS idx_characters_name_nocase");
      await client.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_friends_pair ON friends(character_id, friend_id)");
      await client.execute("CREATE INDEX IF NOT EXISTS idx_friends_friend_id ON friends(friend_id)");
    }
  },
  {
    version: "022_drop_char_name_unique",
    description: "Remove obrigatoriedade de nome único em characters (identificação apenas por user_id + hero_id + username).",
    up: async (client) => {
      await client.execute("DROP INDEX IF EXISTS idx_characters_name_nocase").catch(() => {});
    }
  },
  {
    version: "023_vip_florins_skins_boosters",
    description: "Adiciona colunas de Florins, VIP e Boosters em users, tabelas de VIP/Skins/Heróis VIP e catálogo de skins/boosters.",
    up: async (client) => {
      const userInfo = await client.execute("PRAGMA table_info(users)");
      const userCols = new Set(userInfo.rows.map((r) => String(r.name)));
      if (!userCols.has("florins")) await client.execute("ALTER TABLE users ADD COLUMN florins INTEGER NOT NULL DEFAULT 0");
      if (!userCols.has("vip_days_remaining")) await client.execute("ALTER TABLE users ADD COLUMN vip_days_remaining INTEGER NOT NULL DEFAULT 0");
      if (!userCols.has("vip_active")) await client.execute("ALTER TABLE users ADD COLUMN vip_active INTEGER NOT NULL DEFAULT 0");
      if (!userCols.has("vip_last_deducted_date")) await client.execute("ALTER TABLE users ADD COLUMN vip_last_deducted_date TEXT");
      if (!userCols.has("exp_booster_expires_at")) await client.execute("ALTER TABLE users ADD COLUMN exp_booster_expires_at INTEGER NOT NULL DEFAULT 0");
      if (!userCols.has("gold_booster_expires_at")) await client.execute("ALTER TABLE users ADD COLUMN gold_booster_expires_at INTEGER NOT NULL DEFAULT 0");

      await client.execute(`
        CREATE TABLE IF NOT EXISTS vip_payment_requests (
          id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          player_name TEXT,
          reference_code TEXT,
          picpay_payer TEXT,
          note TEXT,
          days_requested INTEGER NOT NULL DEFAULT 30,
          amount_brl REAL NOT NULL DEFAULT 20,
          status TEXT NOT NULL DEFAULT 'pending',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          reviewed_at DATETIME
        )
      `);
      await client.execute(`
        CREATE TABLE IF NOT EXISTS vip_vouchers (
          code TEXT PRIMARY KEY,
          days INTEGER NOT NULL DEFAULT 30,
          used_by TEXT,
          used_at DATETIME
        )
      `);
      await client.execute(`
        CREATE TABLE IF NOT EXISTS skin_catalog (
          id TEXT PRIMARY KEY,
          hero_id TEXT NOT NULL,
          name TEXT NOT NULL,
          sprite_key TEXT NOT NULL,
          description TEXT,
          price_florins INTEGER NOT NULL DEFAULT 0,
          vip_included INTEGER NOT NULL DEFAULT 1,
          is_active INTEGER NOT NULL DEFAULT 1
        )
      `);
      await client.execute(`
        CREATE TABLE IF NOT EXISTS player_skins (
          id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          hero_id TEXT NOT NULL,
          skin_id TEXT NOT NULL,
          source TEXT NOT NULL DEFAULT 'permanent',
          equipped INTEGER NOT NULL DEFAULT 0,
          acquired_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(account_id, hero_id, skin_id)
        )
      `);
      await client.execute(`
        CREATE TABLE IF NOT EXISTS player_unlocked_vip_heroes (
          id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          hero_id TEXT NOT NULL,
          unlocked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(account_id, hero_id)
        )
      `);

      const skins = [
        { id: "skin_ciri_01", hero_id: "ciri", name: "Ciri — Traje Alternativo I", sprite_key: "skin_ciri_01", desc: "Visual exclusivo para Ciri.", price: 150 },
        { id: "skin_geralt_01", hero_id: "geralt", name: "Geralt — Traje Alternativo I", sprite_key: "skin_geralt_01", desc: "Visual exclusivo para Geralt.", price: 150 },
        { id: "skin_triss_01", hero_id: "triss", name: "Triss — Traje Alternativo I", sprite_key: "skin_triss_01", desc: "Visual exclusivo para Triss.", price: 150 },
        { id: "skin_yennefer_01", hero_id: "yennefer", name: "Yennefer — Traje Alternativo I", sprite_key: "skin_yennefer_01", desc: "Visual exclusivo para Yennefer.", price: 150 },
        { id: "skin_lambert_01", hero_id: "lambert", name: "Lambert — Traje Alternativo I", sprite_key: "skin_lambert_01", desc: "Visual exclusivo para Lambert.", price: 150 }
      ];
      for (const s of skins) {
        await client.execute({
          sql: `INSERT INTO skin_catalog (id, hero_id, name, sprite_key, description, price_florins, vip_included, is_active)
                VALUES (?, ?, ?, ?, ?, ?, 1, 1)
                ON CONFLICT(id) DO UPDATE SET
                  hero_id = excluded.hero_id,
                  name = excluded.name,
                  sprite_key = excluded.sprite_key,
                  description = excluded.description,
                  price_florins = excluded.price_florins`,
          args: [s.id, s.hero_id, s.name, s.sprite_key, s.desc, s.price]
        });
        await client.execute({
          sql: `INSERT INTO items (id, code, name, type, description, value, stat_bonus, icon, rarity, equip_slot, use_effect, max_stack, tradeable, icon_url, allowed_heroes, status, max_durability, full_sell_value)
                VALUES (?, ?, ?, 'cosmetic', ?, 0, '{}', ?, 'epic', 'none', NULL, 1, 0, ?, ?, 'active', 0, 0)
                ON CONFLICT(id) DO UPDATE SET
                  name = excluded.name,
                  type = 'cosmetic',
                  description = excluded.description,
                  allowed_heroes = excluded.allowed_heroes,
                  tradeable = 0`,
          args: [s.id, s.id.toUpperCase(), s.name, s.desc, `/sprites_padronizados/${s.sprite_key}.png`, `/sprites_padronizados/${s.sprite_key}.png`, JSON.stringify([s.hero_id])]
        });
      }

      const catalogItems = [
        {
          id: "item_florins",
          code: "ITEM_FLORINS",
          name: "Florins",
          type: "currency",
          description: "Moeda especial de conta usada na Loja do GM para boosters, skins e heróis exclusivos.",
          value: 0,
          rarity: "legendary",
          icon: "/assets/icons/witcher3/icon_tw3_moeda_001.png",
          use_effect: null,
          max_stack: 999999
        },
        {
          id: "booster_exp_2h",
          code: "BOOSTER_EXP_2H",
          name: "Booster de EXP +50% (2h)",
          type: "consumable",
          description: "Concede +50% de Experiência recebida por 2 horas (persiste ao relogar).",
          value: 5,
          rarity: "epic",
          icon: "/assets/icons/witcher3/icon_tw3_pocion_001.png",
          use_effect: JSON.stringify([{ action: "expBooster", pct: 50, durationMs: 7200000 }]),
          max_stack: 99
        },
        {
          id: "booster_gold_2h",
          code: "BOOSTER_GOLD_2H",
          name: "Booster de Ouro +50% (2h)",
          type: "consumable",
          description: "Concede +50% de Ouro obtido por 2 horas (persiste ao relogar).",
          value: 5,
          rarity: "epic",
          icon: "/assets/icons/witcher3/icon_tw3_pocion_003.png",
          use_effect: JSON.stringify([{ action: "goldBooster", pct: 50, durationMs: 7200000 }]),
          max_stack: 99
        }
      ];
      for (const it of catalogItems) {
        await client.execute({
          sql: `INSERT INTO items (id, code, name, type, description, value, stat_bonus, icon, rarity, equip_slot, use_effect, max_stack, tradeable, icon_url, allowed_heroes, status, max_durability, full_sell_value)
                VALUES (?, ?, ?, ?, ?, ?, '{}', ?, ?, 'none', ?, ?, 0, ?, 'all', 'active', 0, 0)
                ON CONFLICT(id) DO UPDATE SET
                  name = excluded.name,
                  type = excluded.type,
                  description = excluded.description,
                  value = excluded.value,
                  rarity = excluded.rarity,
                  use_effect = excluded.use_effect,
                  tradeable = 0`,
          args: [it.id, it.code, it.name, it.type, it.description, it.value, it.icon, it.rarity, it.use_effect, it.max_stack, it.icon]
        });
      }
    }
  },
  {
    version: "018_clean_monster_names_and_smart_collisions",
    description: "Limpa nomes de criaturas (remove (Boss)/(Mini-Boss)/alcunhas sem alterar tier/is_boss/code) e aplica Auto-Colisão Inteligente MMO apenas nos mapas dos Capítulos 2–6.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 018] Backup aviso:", e.message));

      // 1. Limpar nomes em monsters (NUNCA altera is_boss, tier nem code)
      const monRes = await client.execute("SELECT id, code, name FROM monsters");
      let renamedCount = 0;
      for (const m of monRes.rows) {
        const cleaned = cleanMonsterName(m.name);
        if (cleaned && cleaned !== m.name) {
          await client.execute({
            sql: "UPDATE monsters SET name = ? WHERE id = ?",
            args: [cleaned, m.id]
          });
          renamedCount++;
        }
      }

      // Limpa também tabela bestiary legada se houver linhas
      const bstRes = await client.execute("SELECT id, name FROM bestiary").catch(() => ({ rows: [] }));
      for (const b of bstRes.rows) {
        const cleaned = cleanMonsterName(b.name);
        if (cleaned && cleaned !== b.name) {
          await client.execute({
            sql: "UPDATE bestiary SET name = ? WHERE id = ?",
            args: [cleaned, b.id]
          }).catch(() => {});
        }
      }

      // 2. Aplicar Auto-Colisão Inteligente apenas nos Capítulos 2–6 (Cap 1 intacto!)
      const CHAPTER_1_IDS = new Set([
        "ilhatarrafa", "pomarbranco", "encruzilhadadopomar", "pantanoretorcido",
        "poleirodocorvo", "ruinascarbonizadas", "undvik", "byways",
        "carvalhoancestral", "drakkar", "kaermorhen", "lindenvale",
        "minadoirmao", "midcopse"
      ]);

      const gridPath = path.join(__migDir, "cap2_6_smart_collisions.json");
      let updatedMaps = 0;
      let totalFreePct = 0;
      if (fs.existsSync(gridPath)) {
        const precomputed = JSON.parse(fs.readFileSync(gridPath, "utf8"));
        const mapsRes = await client.execute("SELECT id, width, height, spawn_x, spawn_y, published_data, draft_data FROM maps");
        for (const row of mapsRes.rows) {
          if (CHAPTER_1_IDS.has(row.id)) continue;
          const entry = precomputed[row.id];
          if (!entry || !entry.bits) continue;

          const baseGrid = Uint8Array.from(entry.bits, (ch) => (ch === "1" ? 1 : 0));
          const refRaw = row.published_data || row.draft_data;
          let refData = {};
          try { refData = refRaw ? JSON.parse(refRaw) : {}; } catch {}

          const bfsResult = enforceWalkabilityAndBfs(baseGrid, entry.w, entry.h, refData, 32, {
            x: Number(row.spawn_x ?? 5),
            y: Number(row.spawn_y ?? 7)
          });

          const applyToJson = (raw) => {
            if (!raw) return raw;
            try {
              const obj = JSON.parse(raw);
              obj.collisions = bfsResult.rects;
              return JSON.stringify(obj);
            } catch {
              return raw;
            }
          };

          const newPub = applyToJson(row.published_data);
          const newDraft = applyToJson(row.draft_data);
          await client.execute({
            sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            args: [newPub, newDraft, row.id]
          });
          updatedMaps++;
          totalFreePct += bfsResult.stats.freePct;
        }
      }

      const avgFree = updatedMaps > 0 ? (totalFreePct / updatedMaps).toFixed(1) : "0.0";
      console.log(`[Migration 018] Criaturas renomeadas: ${renamedCount} | Mapas Caps 2–6 atualizados: ${updatedMaps} (0 do Cap 1) | Área livre média: ${avgFree}%`);
    }
  },
  {
    version: "019_admin_users_panel_and_audit_logs",
    description: "Adiciona role/ban_reason/ban_expires_at em users e cria tabela admin_audit_logs com índices.",
    async up(client) {
      const uInfo = await client.execute("PRAGMA table_info(users)");
      const uCols = new Set(uInfo.rows.map((r) => String(r.name)));
      if (!uCols.has("role")) {
        await client.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'player'");
        await client.execute("UPDATE users SET role = 'admin' WHERE is_admin = 1");
      }
      if (!uCols.has("ban_reason")) {
        await client.execute("ALTER TABLE users ADD COLUMN ban_reason TEXT");
      }
      if (!uCols.has("ban_expires_at")) {
        await client.execute("ALTER TABLE users ADD COLUMN ban_expires_at DATETIME");
      }

      await client.execute(`
        CREATE TABLE IF NOT EXISTS admin_audit_logs (
          id TEXT PRIMARY KEY,
          admin_actor TEXT NOT NULL,
          action TEXT NOT NULL,
          target_user_id TEXT,
          target_username TEXT,
          details_json TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await client.execute("CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_target ON admin_audit_logs(target_user_id)");
      await client.execute("CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON admin_audit_logs(created_at DESC)");
      await client.execute("CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_action ON admin_audit_logs(action)");
    }
  },
  {
    version: "020_rebalance_economy_and_fishing",
    description: "Rebalanceia drops de moedas (item_gold) por capítulo/tier e valoriza Pesca (Pérola 120g, Pérola Negra 280g).",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 020] Backup aviso:", e.message));

      // 1. Valoriza Pérola (120g) e Pérola Negra (280g)
      await client.execute("UPDATE items SET value = 120, full_sell_value = 1 WHERE id = 'perola'");
      await client.execute("UPDATE items SET value = 280, full_sell_value = 1 WHERE id = 'perola_negra'");

      // 2. Rebalanceia item_gold em loot_tables mantendo proporção suave por level e tier
      const monRes = await client.execute("SELECT id, level, is_boss, tier FROM monsters");
      const monMap = new Map(monRes.rows.map((m) => [m.id, m]));
      const goldRes = await client.execute("SELECT rowid AS rid, monster_id FROM loot_tables WHERE item_id = 'item_gold'");

      const lerp = (a, b, t) => Math.round(a + (b - a) * Math.max(0, Math.min(1, t)));
      let updatedGoldRows = 0;

      for (const gr of goldRes.rows) {
        const m = monMap.get(gr.monster_id);
        if (!m) continue;
        const lv = Math.max(1, Number(m.level || 1));
        const tierRaw = String(m.tier || "").toLowerCase();
        const isWorldBoss = tierRaw === "world_boss" || lv >= 156;
        const isBoss = !isWorldBoss && (tierRaw === "boss" || (Number(m.is_boss) === 1 && tierRaw !== "miniboss"));
        const isMiniBoss = !isWorldBoss && !isBoss && tierRaw === "miniboss";

        let minQ = 15, maxQ = 35, chance = 20;
        if (isWorldBoss) {
          minQ = 1500; maxQ = 2800; chance = 100;
        } else {
          let t = 0;
          let cap = 1;
          if (lv <= 59) { cap = 1; t = (lv - 1) / 58; }
          else if (lv <= 79) { cap = 2; t = (lv - 60) / 19; }
          else if (lv <= 95) { cap = 3; t = (lv - 80) / 15; }
          else if (lv <= 101) { cap = 4; t = (lv - 96) / 5; }
          else { cap = 5; t = (lv - 102) / 53; }

          if (isBoss) {
            chance = 40;
            if (cap === 1) { minQ = lerp(150, 210, t); maxQ = lerp(290, 390, t); }
            else if (cap === 2) { minQ = lerp(260, 340, t); maxQ = lerp(480, 620, t); }
            else if (cap === 3) { minQ = lerp(380, 480, t); maxQ = lerp(700, 880, t); }
            else if (cap === 4) { minQ = lerp(500, 600, t); maxQ = lerp(920, 1100, t); }
            else { minQ = lerp(680, 920, t); maxQ = lerp(1280, 1720, t); }
          } else if (isMiniBoss) {
            chance = 25;
            if (cap === 1) { minQ = lerp(85, 115, t); maxQ = lerp(170, 230, t); }
            else if (cap === 2) { minQ = lerp(140, 180, t); maxQ = lerp(270, 350, t); }
            else if (cap === 3) { minQ = lerp(200, 250, t); maxQ = lerp(380, 480, t); }
            else if (cap === 4) { minQ = lerp(250, 290, t); maxQ = lerp(480, 560, t); }
            else { minQ = lerp(310, 390, t); maxQ = lerp(580, 720, t); }
          } else {
            chance = 20;
            if (cap === 1) { minQ = lerp(12, 20, t); maxQ = lerp(26, 40, t); }
            else if (cap === 2) { minQ = lerp(30, 40, t); maxQ = lerp(60, 80, t); }
            else if (cap === 3) { minQ = lerp(48, 62, t); maxQ = lerp(95, 125, t); }
            else if (cap === 4) { minQ = lerp(64, 76, t); maxQ = lerp(128, 152, t); }
            else { minQ = lerp(80, 110, t); maxQ = lerp(160, 220, t); }
          }
        }

        await client.execute({
          sql: "UPDATE loot_tables SET min_quantity = ?, max_quantity = ?, drop_chance_percent = ? WHERE rowid = ?",
          args: [minQ, maxQ, chance, gr.rid]
        });
        updatedGoldRows++;
      }

      console.log(`[Migration 020] Economia rebalanceada: ${updatedGoldRows} regras de moedas (item_gold) + Pérola (120g) e Pérola Negra (280g).`);
    }
  },
  {
    version: "021_add_taverna_and_move_pomar_entities",
    description: "Cria mapa taverna (1376x768), adiciona evento de teleporte com confirmação em pomarbranco (24,12..25,13) e move NPCs/verdum/lugubre para dentro da taverna.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 021] Backup aviso:", e.message));

      const MOVE_NPC_IDS = new Set([
        "lucius", "altair", "diana", "morvim", "magnus", "trevor",
        "ursulla", "eliah", "sigrith", "lysandro", "darko", "nargor"
      ]);
      const MOVE_MONSTER_IDS = new Set(["verdum", "lugubre"]);

      // Posições organizadas dentro da Taverna (43x24 tiles)
      const TAVERNA_POSITIONS = {
        sigrith:  { x: 8,  y: 7 },
        eliah:    { x: 11, y: 7 },
        ursulla:  { x: 14, y: 7 },
        trevor:   { x: 17, y: 7 },
        magnus:   { x: 25, y: 7 },
        morvim:   { x: 28, y: 7 },
        diana:    { x: 31, y: 7 },
        altair:   { x: 34, y: 7 },
        lucius:   { x: 10, y: 11 },
        lysandro: { x: 15, y: 11 },
        darko:    { x: 21, y: 10 },
        nargor:   { x: 27, y: 11 },
        verdum:   { x: 32, y: 11 },
        lugubre:  { x: 35, y: 11 }
      };

      const pomarRes = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'pomarbranco' LIMIT 1");
      if (pomarRes.rows.length === 0) return;

      const movedSpawns = [];
      const seenMovedKeys = new Set();

      const processPomarData = (raw) => {
        if (!raw) return raw;
        const d = JSON.parse(raw);
        const spawns = Array.isArray(d.spawns) ? d.spawns : [];
        const keptSpawns = [];
        for (const sp of spawns) {
          const npcKey = String(sp?.npcId || "").toLowerCase();
          const monKey = String(sp?.monsterId || "").toLowerCase();
          const shouldMove = (npcKey && MOVE_NPC_IDS.has(npcKey)) || (monKey && MOVE_MONSTER_IDS.has(monKey));
          if (shouldMove) {
            const key = npcKey || monKey;
            if (!seenMovedKeys.has(key)) {
              seenMovedKeys.add(key);
              const pos = TAVERNA_POSITIONS[key] || { x: 20, y: 10 };
              movedSpawns.push({
                ...sp,
                x: pos.x,
                y: pos.y,
                tileX: pos.x,
                tileY: pos.y,
                moveMode: sp.monsterId ? "stationary" : (sp.moveMode || "fixed"),
                wanderRadius: sp.monsterId ? 0 : 1
              });
            }
          } else {
            keptSpawns.push(sp);
          }
        }
        d.spawns = keptSpawns;

        const events = Array.isArray(d.events) ? d.events.filter((e) => e?.id !== "ev_pomar_to_taverna") : [];
        events.push({
          id: "ev_pomar_to_taverna",
          name: "Entrada da Taverna",
          x: 24,
          y: 12,
          width: 2,
          height: 2,
          trigger: 1,
          confirmTitle: "Taverna do Pomar Branco",
          confirmText: "Deseja Entrar na Taverna?",
          actions: [{ type: "teleport", mapId: "taverna", x: 21, y: 20 }]
        });
        d.events = events;
        return JSON.stringify(d);
      };

      const newPubPomar = processPomarData(pomarRes.rows[0].published_data);
      const newDraftPomar = processPomarData(pomarRes.rows[0].draft_data);

      await client.execute({
        sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'pomarbranco'",
        args: [newPubPomar, newDraftPomar]
      });

      const tavernaData = {
        id: "taverna",
        name: "Taverna do Pomar Branco",
        width: 43,
        height: 24,
        pixelWidth: 1376,
        pixelHeight: 768,
        tileSize: 32,
        map_scale: 1.0,
        bgImage: "/assets/maps/taverna.png",
        playerSpawn: { x: 21, y: 20 },
        spawn: { x: 21, y: 20 },
        spawns: movedSpawns,
        events: [
          {
            id: "ev_taverna_to_pomar",
            name: "Sair da Taverna",
            x: 20,
            y: 22,
            width: 3,
            height: 2,
            trigger: 1,
            confirmTitle: "Pomar Branco",
            confirmText: "Deseja sair da Taverna e voltar para Pomar Branco?",
            actions: [{ type: "teleport", mapId: "pomarbranco", x: 24, y: 14 }]
          }
        ],
        collisions: [
          { x: 0, y: 0, w: 1376, h: 64, type: "taverna_top_wall" },
          { x: 0, y: 0, w: 32, h: 768, type: "taverna_left_wall" },
          { x: 1344, y: 0, w: 32, h: 768, type: "taverna_right_wall" }
        ],
        safeZones: [{ x: 0, y: 0, w: 1376, h: 768 }],
        respawnZones: [],
        chestZones: [],
        fishingSpots: [],
        miningNodes: []
      };
      const tavernaJson = JSON.stringify(tavernaData);

      await client.execute({
        sql: `INSERT INTO maps (id, name, width, height, spawn_x, spawn_y, ambient_theme, draft_data, published_data, version, is_test_only, is_default_spawn, map_scale, updated_at)
              VALUES ('taverna', 'Taverna do Pomar Branco', 1376, 768, 21, 20, 'tavern', ?, ?, 1, 0, 0, 1.0, CURRENT_TIMESTAMP)
              ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                width = excluded.width,
                height = excluded.height,
                spawn_x = excluded.spawn_x,
                spawn_y = excluded.spawn_y,
                draft_data = excluded.draft_data,
                published_data = excluded.published_data,
                updated_at = CURRENT_TIMESTAMP`,
        args: [tavernaJson, tavernaJson]
      });

      console.log(`[Migration 021] Mapa 'taverna' criado e ${movedSpawns.length} entidades movidas de 'pomarbranco' para 'taverna'.`);
    }
  },
  {
    version: "022_update_taverna_positions_and_safezone",
    description: "Corrige safeZones (width/height) de taverna para salvar no /admin, ajusta posições exatas dos 14 NPCs/monstros e evento de saída (16,23..30,23).",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 022] Backup aviso:", e.message));

      const EXACT_POS = {
        lysandro: { x: 25, y: 6 },
        morvim:   { x: 37, y: 19 },
        nargor:   { x: 21, y: 6 },
        darko:    { x: 17, y: 6 },
        lugubre:  { x: 24, y: 7 },
        verdum:   { x: 18, y: 7 },
        ursulla:  { x: 11, y: 6 },
        magnus:   { x: 11, y: 10 },
        sigrith:  { x: 7,  y: 11 },
        trevor:   { x: 7,  y: 17 },
        eliah:    { x: 14, y: 20 },
        lucius:   { x: 29, y: 20 },
        altair:   { x: 34, y: 14 },
        diana:    { x: 32, y: 11 }
      };

      const res = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'taverna' LIMIT 1");
      if (res.rows.length === 0) return;

      const patchTaverna = (raw) => {
        if (!raw) return raw;
        const d = JSON.parse(raw);
        d.safeZones = [{ id: "sz_taverna_all", name: "Taverna", x: 0, y: 0, width: 1376, height: 768 }];
        d.spawns = (Array.isArray(d.spawns) ? d.spawns : []).map((sp) => {
          const key = String(sp?.npcId || sp?.monsterId || "").toLowerCase();
          const pos = EXACT_POS[key];
          if (!pos) return sp;
          return { ...sp, x: pos.x, y: pos.y, tileX: pos.x, tileY: pos.y };
        });
        const events = Array.isArray(d.events) ? d.events.filter((e) => e?.id !== "ev_taverna_to_pomar") : [];
        events.push({
          id: "ev_taverna_to_pomar",
          name: "Sair da Taverna",
          x: 16,
          y: 23,
          width: 15,
          height: 1,
          trigger: 1,
          confirmTitle: "Pomar Branco",
          confirmText: "Deseja sair da Taverna e voltar para Pomar Branco?",
          actions: [{ type: "teleport", mapId: "pomarbranco", x: 24, y: 14 }]
        });
        d.events = events;
        return JSON.stringify(d);
      };

      const newPub = patchTaverna(res.rows[0].published_data);
      const newDraft = patchTaverna(res.rows[0].draft_data);
      await client.execute({
        sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'taverna'",
        args: [newPub, newDraft]
      });

      console.log("[Migration 022] Taverna atualizada: safeZones corrigida, 14 posições exatas e saída 16,23..30,23.");
    }
  },
  {
    version: "023_move_dev_gm_to_taverna_and_add_5_skins",
    description: "Move Dev (GM) para taverna (22,12) e cadastra as 5 novas skins (Filippa, Ciri II, Yennefer II, Dandelion, Geralt II) em skin_catalog.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 023] Backup aviso:", e.message));

      // 1. Move npc_dev_gm de pomarbranco para taverna (22, 12)
      let devSpawn = null;
      const pomarRes = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'pomarbranco' LIMIT 1");
      if (pomarRes.rows.length > 0) {
        const removeDev = (raw) => {
          if (!raw) return raw;
          const d = JSON.parse(raw);
          const spawns = Array.isArray(d.spawns) ? d.spawns : [];
          d.spawns = spawns.filter((sp) => {
            if (String(sp?.npcId || "").toLowerCase() === "npc_dev_gm") {
              if (!devSpawn) devSpawn = { ...sp };
              return false;
            }
            return true;
          });
          return JSON.stringify(d);
        };
        const newPomarPub = removeDev(pomarRes.rows[0].published_data);
        const newPomarDraft = removeDev(pomarRes.rows[0].draft_data);
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'pomarbranco'",
          args: [newPomarPub, newPomarDraft]
        });
      }

      if (!devSpawn) {
        devSpawn = {
          id: "spawn_4636",
          type: "npc",
          npcId: "npc_dev_gm",
          name: "Dev (GM)",
          title: "Desenvolvedor & GM",
          sprite: "npc_dev_gm",
          scale: 0.24,
          facing: "down",
          movement: "look_player",
          wanderRadius: 1
        };
      }
      devSpawn.x = 22;
      devSpawn.y = 12;
      devSpawn.tileX = 22;
      devSpawn.tileY = 12;

      const tavRes = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'taverna' LIMIT 1");
      if (tavRes.rows.length > 0) {
        const addDev = (raw) => {
          if (!raw) return raw;
          const d = JSON.parse(raw);
          const spawns = Array.isArray(d.spawns) ? d.spawns.filter((sp) => String(sp?.npcId || "").toLowerCase() !== "npc_dev_gm") : [];
          spawns.push(devSpawn);
          d.spawns = spawns;
          return JSON.stringify(d);
        };
        const newTavPub = addDev(tavRes.rows[0].published_data);
        const newTavDraft = addDev(tavRes.rows[0].draft_data);
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'taverna'",
          args: [newTavPub, newTavDraft]
        });
      }

      // 2. Cadastra as 5 novas skins no catálogo (mesmo valor 150 Florins, exclusivas por herói)
      const newSkins = [
        { id: "skin_filippa_01", hero_id: "filippa", name: "Filippa — Traje Alternativo I", sprite_key: "skin_filippa_01", desc: "Visual exclusivo para Filippa.", price: 150 },
        { id: "skin_ciri_02", hero_id: "ciri", name: "Ciri — Traje Alternativo II", sprite_key: "skin_ciri_02", desc: "Visual exclusivo para Ciri.", price: 150 },
        { id: "skin_yennefer_02", hero_id: "yennefer", name: "Yennefer — Traje Alternativo II", sprite_key: "skin_yennefer_02", desc: "Visual exclusivo para Yennefer.", price: 150 },
        { id: "skin_dandelion_01", hero_id: "dandelion", name: "Dandelion — Traje Alternativo I", sprite_key: "skin_dandelion_01", desc: "Visual exclusivo para Dandelion.", price: 150 },
        { id: "skin_geralt_02", hero_id: "geralt", name: "Geralt — Traje Alternativo II", sprite_key: "skin_geralt_02", desc: "Visual exclusivo para Geralt.", price: 150 }
      ];
      for (const sk of newSkins) {
        await client.execute({
          sql: `INSERT INTO skin_catalog (id, hero_id, name, sprite_key, description, price_florins, vip_included, is_active)
                VALUES (?, ?, ?, ?, ?, ?, 1, 1)
                ON CONFLICT(id) DO UPDATE SET
                  hero_id = excluded.hero_id,
                  name = excluded.name,
                  sprite_key = excluded.sprite_key,
                  description = excluded.description,
                  price_florins = excluded.price_florins,
                  vip_included = 1,
                  is_active = 1`,
          args: [sk.id, sk.hero_id, sk.name, sk.sprite_key, sk.desc, sk.price]
        });
      }

      console.log("[Migration 023] Dev (GM) movido para taverna (22,12) e 5 novas skins cadastradas em skin_catalog.");
    }
  },
  {
    version: "021_hunt_event_config_and_schedule",
    description: "Cria tabela hunt_event_config com agendamento automático (12:00,21:00 BRT) e parâmetros endgame (Lv 100+).",
    async up(client) {
      await client.execute(`
        CREATE TABLE IF NOT EXISTS hunt_event_config (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          enabled INTEGER NOT NULL DEFAULT 1,
          schedule_hours TEXT NOT NULL DEFAULT '12:00,21:00',
          min_level INTEGER NOT NULL DEFAULT 100,
          normal_count INTEGER NOT NULL DEFAULT 24,
          miniboss_count INTEGER NOT NULL DEFAULT 5,
          lobby_seconds INTEGER NOT NULL DEFAULT 30,
          duration_seconds INTEGER NOT NULL DEFAULT 300,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await client.execute(`
        INSERT OR IGNORE INTO hunt_event_config (id, enabled, schedule_hours, min_level, normal_count, miniboss_count, lobby_seconds, duration_seconds)
        VALUES (1, 1, '12:00,21:00', 100, 24, 5, 30, 300)
      `);
      console.log("[Migration 021_hunt_event_config_and_schedule] Tabela hunt_event_config pronta (12:00,21:00 BRT, Lv 100+).");
    }
  },
  {
    version: "022_boss_scrolls_and_item_fixes",
    description: "Adiciona coluna inventory.metadata para Pergaminhos de Conjunção nominados, calibra valor do pergaminho para 25.000g e remove duplicatas em loot_tables.",
    async up(client) {
      const invCols = new Set((await client.execute("PRAGMA table_info(inventory)")).rows.map((r) => String(r.name)));
      if (!invCols.has("metadata")) {
        await client.execute("ALTER TABLE inventory ADD COLUMN metadata TEXT DEFAULT NULL");
      }
      await client.execute({
        sql: "UPDATE items SET value = 25000, updated_at = CURRENT_TIMESTAMP WHERE id = 'pergaminho_conjuncao_esferas'",
        args: []
      }).catch(async () => {
        await client.execute("UPDATE items SET value = 25000 WHERE id = 'pergaminho_conjuncao_esferas'");
      });
      await client.execute("DELETE FROM loot_tables WHERE item_id = 'pergaminho_conjuncao_esferas'");
      console.log("[Migration 022_boss_scrolls_and_item_fixes] inventory.metadata pronta, pergaminho_conjuncao_esferas=25000g, drops globais 4%/33% ativos.");
    }
  },
  {
    version: "023_auction_florins_support",
    description: "Adiciona suporte a moeda Florins (currency) e seller_user_id em market_listings para leilão seguro.",
    async up(client) {
      const cols = new Set((await client.execute("PRAGMA table_info(market_listings)")).rows.map((r) => String(r.name)));
      if (!cols.has("currency")) {
        await client.execute("ALTER TABLE market_listings ADD COLUMN currency TEXT NOT NULL DEFAULT 'gold'");
      }
      if (!cols.has("seller_user_id")) {
        await client.execute("ALTER TABLE market_listings ADD COLUMN seller_user_id TEXT DEFAULT NULL");
        await client.execute(`
          UPDATE market_listings
          SET seller_user_id = (SELECT c.user_id FROM characters c WHERE c.id = market_listings.seller_character_id LIMIT 1)
          WHERE seller_user_id IS NULL
        `).catch(() => {});
      }
      await client.execute("CREATE INDEX IF NOT EXISTS idx_market_currency ON market_listings(currency, status, ends_at)").catch(() => {});
      console.log("[Migration 023_auction_florins_support] market_listings pronta com currency e seller_user_id.");
    }
  },
  {
    version: "024_cap2_6_smart_zones_and_gather",
    description: "Substituída pela reversão 026 (zonas geradas apenas sob demanda via IA no /admin).",
    async up() {
      console.log("[Migration 024_cap2_6_smart_zones_and_gather] Pulada (geração em lote revertida pela 026).");
    }
  },
  {
    version: "025_dev_gm_discord_dialogue",
    description: "Adiciona opção 'Quero fazer parte do Discord' com link oficial no diálogo do NPC Dev (GM) na Taverna",
    async up(client) {
      const res = await client.execute({
        sql: "SELECT id, dialogue_data FROM npcs WHERE id = ?",
        args: ["npc_dev_gm"]
      });
      if (!res.rows || res.rows.length === 0) return;
      let dlg;
      try {
        dlg = JSON.parse(res.rows[0].dialogue_data || "{}");
      } catch {
        dlg = {};
      }
      if (!Array.isArray(dlg.pages)) dlg.pages = [];

      const intro = dlg.pages.find((p) => p && p.id === "page_intro");
      if (intro) {
        if (!Array.isArray(intro.options)) intro.options = [];
        const hasDiscordOpt = intro.options.some((o) => o && (o.target === "page_discord" || String(o.text || "").toLowerCase().includes("discord")));
        if (!hasDiscordOpt) {
          const closeIdx = intro.options.findIndex((o) => o && o.action === "close");
          const discordOpt = {
            text: "Quero fazer parte do Discord",
            action: "goto_page",
            target: "page_discord"
          };
          if (closeIdx >= 0) intro.options.splice(closeIdx, 0, discordOpt);
          else intro.options.push(discordOpt);
        }
      }

      const discordPageData = {
        id: "page_discord",
        speaker: "Dev (GM)",
        title: "Desenvolvedor & Game Master",
        avatar: "/assets/portraits/npc_dev_gm_bust.png",
        text: "Será uma honra ter você na nossa comunidade! Entre no Discord oficial do The Witcher MMO 2D pelo link abaixo para tirar dúvidas, acompanhar atualizações e conversar com outros jogadores:\nhttps://discord.gg/zS7UkAnqDV",
        options: [
          { text: "Abrir Discord Oficial", action: "open_url", url: "https://discord.gg/zS7UkAnqDV" },
          { text: "Voltar", action: "goto_page", target: "page_intro" },
          { text: "Até logo.", action: "close" }
        ]
      };
      const existingIdx = dlg.pages.findIndex((p) => p && p.id === "page_discord");
      if (existingIdx >= 0) dlg.pages[existingIdx] = discordPageData;
      else dlg.pages.push(discordPageData);

      await client.execute({
        sql: "UPDATE npcs SET dialogue_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        args: [JSON.stringify(dlg), "npc_dev_gm"]
      });
      console.log("[Migration 025_dev_gm_discord_dialogue] Diálogo do Dev (GM) atualizado com link oficial do Discord.");
    }
  },
  {
    version: "026_revert_cap2_6_smart_zones",
    description: "Reverte as zonas automáticas (Safe Zone, Baús, Pesca, Mineração) adicionadas em lote pela migração 024 nos 50 mapas dos Caps. 2-6.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 026] Backup aviso:", e.message));

      const jsonPath = path.join(__migDir, "cap2_6_smart_zones.json");
      if (!fs.existsSync(jsonPath)) {
        console.warn("[Migration 026] cap2_6_smart_zones.json não encontrado; pulando.");
        return;
      }
      const zonesByMap = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
      let revertedCount = 0;

      for (const [mapId, z] of Object.entries(zonesByMap)) {
        const mRes = await client.execute({
          sql: "SELECT published_data, draft_data FROM maps WHERE id = ? LIMIT 1",
          args: [mapId]
        });
        if (!mRes.rows?.length) continue;

        const stripBatch = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }

          const rmIds = (arr, batchArr) => {
            if (!Array.isArray(arr) || !Array.isArray(batchArr) || batchArr.length === 0) return arr;
            const idSet = new Set(batchArr.map((x) => x.id).filter(Boolean));
            const coordSet = new Set(batchArr.map((x) => `${Math.round(Number(x.x || 0))},${Math.round(Number(x.y || 0))}`));
            return arr.filter((item) => {
              if (item?.id && idSet.has(item.id)) return false;
              const k = `${Math.round(Number(item?.x || 0))},${Math.round(Number(item?.y || 0))}`;
              return !coordSet.has(k);
            });
          };

          d.safeZones = rmIds(d.safeZones, z.safeZones);
          d.chestZones = rmIds(d.chestZones, z.chestZones);
          d.fishingSpots = rmIds(d.fishingSpots, z.fishingSpots);
          d.miningNodes = rmIds(d.miningNodes, z.miningNodes);
          return JSON.stringify(d);
        };

        const newPub = stripBatch(mRes.rows[0].published_data);
        const newDraft = stripBatch(mRes.rows[0].draft_data);
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          args: [newPub, newDraft, mapId]
        });
        revertedCount++;
      }

      console.log(`[Migration 026_revert_cap2_6_smart_zones] ${revertedCount} mapas revertidos com sucesso (mantendo apenas botões sob demanda via IA no /admin).`);
    }
  },
  {
    version: "027_chapter_bgms",
    description: "Define BGMs oficiais por capítulo (Cap. 2 ao 6) e World Boss em Kaer Morhen.",
    async up(client) {
      const BGM_BY_MAP = {
        // World Boss em Kaer Morhen
        kaermorhen: "/assets/audio/bgm/bgmworldbosskaermorhen.ogg",
        // Capítulo 2
        encruzilhadadopomar: "/assets/audio/bgm/bgmcapitulo2.ogg",
        ilhatarrafa: "/assets/audio/bgm/bgmcapitulo2.ogg",
        midcopse: "/assets/audio/bgm/bgmcapitulo2.ogg",
        ruinascarbonizadas: "/assets/audio/bgm/bgmcapitulo2.ogg",
        lindenvale: "/assets/audio/bgm/bgmcapitulo2.ogg",
        byways: "/assets/audio/bgm/bgmcapitulo2.ogg",
        minadoirmao: "/assets/audio/bgm/bgmcapitulo2.ogg",
        carvalhoancestral: "/assets/audio/bgm/bgmcapitulo2.ogg",
        pantanoretorcido: "/assets/audio/bgm/bgmcapitulo2.ogg",
        poleirodocorvo: "/assets/audio/bgm/bgmcapitulo2.ogg",
        apiario_de_honeyfill: "/assets/audio/bgm/bgmcapitulo2.ogg",
        florestas_de_flotsam: "/assets/audio/bgm/bgmcapitulo2.ogg",
        margens_do_rio_pontar: "/assets/audio/bgm/bgmcapitulo2.ogg",
        cripta_real_de_vizima: "/assets/audio/bgm/bgmcapitulo2.ogg",
        esgotos_de_vizima: "/assets/audio/bgm/bgmcapitulo2.ogg",
        catacumbas_da_ilha_do_templo: "/assets/audio/bgm/bgmcapitulo2.ogg",
        ruas_e_esgotos_de_oxenfurt: "/assets/audio/bgm/bgmcapitulo2.ogg",
        planicie_da_nevoa_kaedwen: "/assets/audio/bgm/bgmcapitulo2.ogg",
        ruinas_de_kaer_morhen: "/assets/audio/bgm/bgmcapitulo2.ogg",
        mansao_von_everec: "/assets/audio/bgm/bgmcapitulo2.ogg",
        undvik: "/assets/audio/bgm/bgmcapitulo2.ogg",
        drakkar: "/assets/audio/bgm/bgmcapitulo2.ogg",
        // Capítulo 3
        moinho_de_dulcinea: "/assets/audio/bgm/bgmcapitulo3.ogg",
        arena_do_torneio_de_beauclair: "/assets/audio/bgm/bgmcapitulo3.ogg",
        vinhedos_de_coronata_e_vermentino: "/assets/audio/bgm/bgmcapitulo3.ogg",
        ruinas_de_trastamara: "/assets/audio/bgm/bgmcapitulo3.ogg",
        monte_gorgon: "/assets/audio/bgm/bgmcapitulo3.ogg",
        picos_de_sansretour: "/assets/audio/bgm/bgmcapitulo3.ogg",
        ruinas_do_castelo_de_zurbarran: "/assets/audio/bgm/bgmcapitulo3.ogg",
        tesham_mutna: "/assets/audio/bgm/bgmcapitulo3.ogg",
        caverna_do_sonegado_anciao: "/assets/audio/bgm/bgmcapitulo3.ogg",
        terra_das_mil_fabulas: "/assets/audio/bgm/bgmcapitulo3.ogg",
        // Capítulo 4
        costa_de_ard_skellig: "/assets/audio/bgm/bgmcapitulo4.ogg",
        penhascos_de_spikeroog: "/assets/audio/bgm/bgmcapitulo4.ogg",
        floresta_de_fayrlund: "/assets/audio/bgm/bgmcapitulo4.ogg",
        jardim_de_freya: "/assets/audio/bgm/bgmcapitulo4.ogg",
        ilha_de_eldberg: "/assets/audio/bgm/bgmcapitulo4.ogg",
        slorvag: "/assets/audio/bgm/bgmcapitulo4.ogg",
        undvik_skellige: "/assets/audio/bgm/bgmcapitulo4.ogg",
        montanhas_de_an_skellig: "/assets/audio/bgm/bgmcapitulo4.ogg",
        montanha_careca_ilha_sagrada: "/assets/audio/bgm/bgmcapitulo4.ogg",
        altar_submerso_de_skellige: "/assets/audio/bgm/bgmcapitulo4.ogg",
        // Capítulo 5
        dunas_da_costa_de_ofieri: "/assets/audio/bgm/bgmcapitulo5.ogg",
        oasis_de_zangvebar: "/assets/audio/bgm/bgmcapitulo5.ogg",
        deserto_de_korath: "/assets/audio/bgm/bgmcapitulo5.ogg",
        ruinas_do_templo_solar: "/assets/audio/bgm/bgmcapitulo5.ogg",
        canion_das_sombras_escaldantes: "/assets/audio/bgm/bgmcapitulo5.ogg",
        catacumbas_dos_sultoes_antigos: "/assets/audio/bgm/bgmcapitulo5.ogg",
        fortaleza_de_obsidiana: "/assets/audio/bgm/bgmcapitulo5.ogg",
        sea_of_sands: "/assets/audio/bgm/bgmcapitulo5.ogg",
        torre_dos_ventos_de_ofieri: "/assets/audio/bgm/bgmcapitulo5.ogg",
        palacio_astral_de_ofieri: "/assets/audio/bgm/bgmcapitulo5.ogg",
        // Capítulo 6
        dlc_daevon_kaedwen: "/assets/audio/bgm/bgmcapitulo6.ogg",
        dlc_vattweir: "/assets/audio/bgm/bgmcapitulo6.ogg",
        dlc_tauren_sodden: "/assets/audio/bgm/bgmcapitulo6.ogg",
        dlc_callejan: "/assets/audio/bgm/bgmcapitulo6.ogg",
        dlc_casa_das_lagrimas: "/assets/audio/bgm/bgmcapitulo6.ogg",
        dlc_kaer_levr: "/assets/audio/bgm/bgmcapitulo6.ogg",
        dlc_castelo_rhys: "/assets/audio/bgm/bgmcapitulo6.ogg",
        dlc_caed_myrkvid: "/assets/audio/bgm/bgmcapitulo6.ogg",
        dlc_gruta_do_diabo: "/assets/audio/bgm/bgmcapitulo6.ogg",
        dlc_fortaleza_primordial: "/assets/audio/bgm/bgmcapitulo6.ogg"
      };

      let updated = 0;
      for (const [mapId, bgmUrl] of Object.entries(BGM_BY_MAP)) {
        const res = await client.execute({
          sql: "SELECT published_data, draft_data FROM maps WHERE id = ? LIMIT 1",
          args: [mapId]
        });
        if (!res.rows?.length) continue;

        const patchBgm = (raw) => {
          if (!raw) return raw;
          try {
            const obj = JSON.parse(raw);
            obj.bgm = bgmUrl;
            return JSON.stringify(obj);
          } catch {
            return raw;
          }
        };

        await client.execute({
          sql: "UPDATE maps SET bgm_url = ?, published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          args: [bgmUrl, patchBgm(res.rows[0].published_data), patchBgm(res.rows[0].draft_data), mapId]
        });
        updated++;
      }
      console.log(`[Migration 027_chapter_bgms] ${updated} mapas atualizados com as BGMs dos Capítulos 2-6 e World Boss Kaer Morhen.`);
    }
  },
  {
    version: "028_taverna_portal_barrier",
    description: "Adiciona faixa animada de portais e colisão sólida de (18,9) até (44,9 -> cols-1=42) na Taverna, isolando 100% da área traseira.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 028] Backup aviso:", e.message));

      const res = await client.execute("SELECT id, width, height, published_data, draft_data FROM maps WHERE id = 'taverna' LIMIT 1");
      if (!res.rows?.length) return;
      const row = res.rows[0];
      const cols = Math.floor(Number(row.width || 1376) / 32);
      const xStart = 18;
      const xEnd = Math.min(44, cols - 1); // 42 para 1376px (43 cols)

      const newCols = [
        { x: xStart * 32, y: 9 * 32, w: (xEnd - xStart + 1) * 32, h: 32, type: "taverna_portal_barrier" },
        { x: 16 * 32, y: 2 * 32, w: 32, h: 8 * 32, type: "taverna_portal_enclosure" },
        { x: 17 * 32, y: 9 * 32, w: 32, h: 32, type: "taverna_portal_enclosure" }
      ];

      const portalEntry = {
        id: "taverna_portal_barrier",
        xStart,
        xEnd,
        y: 9,
        sheet: "/sprites_padronizados/portal.png",
        animKey: "anim_pomar_portal"
      };

      const patchData = (raw) => {
        if (!raw) return raw;
        let d = {};
        try { d = JSON.parse(raw); } catch { return raw; }
        const existingCols = Array.isArray(d.collisions) ? d.collisions : [];
        d.collisions = [
          ...existingCols.filter((c) => c?.type !== "taverna_portal_barrier" && c?.type !== "taverna_portal_enclosure"),
          ...newCols
        ];
        const existingPortals = Array.isArray(d.portals) ? d.portals : [];
        d.portals = [
          ...existingPortals.filter((p) => p?.id !== "taverna_portal_barrier"),
          portalEntry
        ];
        return JSON.stringify(d);
      };

      await client.execute({
        sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'taverna'",
        args: [patchData(row.published_data), patchData(row.draft_data)]
      });

      console.log(`[Migration 028_taverna_portal_barrier] Taverna (${cols}x${Math.floor(Number(row.height || 768) / 32)}) atualizada: portais (${xStart},9)..(${xEnd},9) + colisão e fechamento traseiro.`);
    }
  },
  {
    version: "029_taverna_stationary_monsters",
    description: "Marca os monstros do palanque da Taverna (y <= 8) como fixos (stationary/pinned) em published_data e draft_data.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 029] Backup aviso:", e.message));

      const res = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'taverna' LIMIT 1");
      if (!res.rows?.length) return;

      const patchSpawns = (raw) => {
        if (!raw) return raw;
        let d = {};
        try { d = JSON.parse(raw); } catch { return raw; }
        if (!Array.isArray(d.spawns)) return raw;
        d.spawns = d.spawns.map((sp) => {
          if (!sp || !sp.monsterId) return sp;
          const ty = Number.isFinite(Number(sp.tileY)) ? Number(sp.tileY) : (Number(sp.y) > 100 ? Math.floor(Number(sp.y) / 32) : Number(sp.y || 0));
          if (ty <= 8) {
            return {
              ...sp,
              stationary: true,
              pinned: true,
              moveMode: "stationary",
              roamRadius: 0,
              radius: 0,
              wanderRadius: 0,
              behavior: "passive"
            };
          }
          return sp;
        });
        return JSON.stringify(d);
      };

      await client.execute({
        sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'taverna'",
        args: [patchSpawns(res.rows[0].published_data), patchSpawns(res.rows[0].draft_data)]
      });
      console.log("[Migration 029_taverna_stationary_monsters] Monstros do palanque da Taverna marcados como stationary/pinned.");
    }
  },
  {
    version: "030_taverna_nargor_4x",
    description: "Define escala visual 4.0x para o NPC Nargor no palanque da Taverna (published_data e draft_data).",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 030] Backup aviso:", e.message));

      const res = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'taverna' LIMIT 1");
      if (!res.rows?.length) return;

      const patchNargor = (raw) => {
        if (!raw) return raw;
        let d = {};
        try { d = JSON.parse(raw); } catch { return raw; }
        if (!Array.isArray(d.spawns)) return raw;
        d.spawns = d.spawns.map((sp) => {
          if (!sp) return sp;
          const nid = String(sp.npcId || sp.id || "").toLowerCase();
          if (nid === "nargor" || nid.endsWith("_nargor")) {
            return { ...sp, scale: 4.0, visualScale: 4.0 };
          }
          return sp;
        });
        return JSON.stringify(d);
      };

      await client.execute({
        sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'taverna'",
        args: [patchNargor(res.rows[0].published_data), patchNargor(res.rows[0].draft_data)]
      });
      console.log("[Migration 030_taverna_nargor_4x] Nargor na Taverna atualizado com scale=4.0.");
    }
  },
  {
    version: "031_saskia_skill1_no_cd_and_pomar_fix",
    description: "Zera cooldown_ms da Skill 1 da Saskia (saskia_1) e limpa portais/imagem do Pomar Branco.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 031] Backup aviso:", e.message));

      await client.execute({
        sql: "UPDATE skills SET cooldown_ms = 0 WHERE id = 'saskia_1' OR (hero_id = 'saskia' AND slot = 1)"
      });

      const res = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'pomarbranco' LIMIT 1");
      if (res.rows?.length) {
        const ts = Date.now();
        const patchPomar = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          delete d.portals;
          d.bgImage = `/assets/maps/pomarbranco.webp?v=${ts}`;
          d.backgroundImage = `/assets/maps/pomarbranco.webp?v=${ts}`;
          d.image_version = ts;
          return JSON.stringify(d);
        };
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'pomarbranco'",
          args: [patchPomar(res.rows[0].published_data), patchPomar(res.rows[0].draft_data)]
        });
      }
      console.log("[Migration 031_saskia_skill1_no_cd_and_pomar_fix] saskia_1 cooldown_ms=0 e pomarbranco limpo.");
    }
  },
  {
    version: "032_oxenfurt_sewer_portals",
    description: "Adiciona 8 portais de teletransporte direto no mesmo mapa em ruas_e_esgotos_de_oxenfurt.",
    async up(client) {
      const mapId = "ruas_e_esgotos_de_oxenfurt";
      const portals = [
        { id: "ev_oxenfurt_tp_9_17", name: "Portal (9,17 -> 7,14)", x: 9, y: 17, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId, x: 7, y: 14 }] },
        { id: "ev_oxenfurt_tp_11_13", name: "Portal (11,13 -> 8,12)", x: 11, y: 13, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId, x: 8, y: 12 }] },
        { id: "ev_oxenfurt_tp_9_18", name: "Portal (9,18 -> 6,16)", x: 9, y: 18, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId, x: 6, y: 16 }] },
        { id: "ev_oxenfurt_tp_14_6", name: "Portal (14,6 -> 10,5)", x: 14, y: 6, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId, x: 10, y: 5 }] },
        { id: "ev_oxenfurt_tp_32_18", name: "Portal (32,18 -> 37,14)", x: 32, y: 18, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId, x: 37, y: 14 }] },
        { id: "ev_oxenfurt_tp_31_14", name: "Portal (31,14 -> 35,11)", x: 31, y: 14, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId, x: 35, y: 11 }] },
        { id: "ev_oxenfurt_tp_30_10", name: "Portal (30,10 -> 33,7)", x: 30, y: 10, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId, x: 33, y: 7 }] },
        { id: "ev_oxenfurt_tp_28_6", name: "Portal (28,6 -> 33,5)", x: 28, y: 6, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId, x: 33, y: 5 }] }
      ];
      const portalIds = new Set(portals.map((p) => p.id));
      const res = await client.execute({ sql: "SELECT published_data, draft_data FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
      if (res.rows?.length) {
        const patchMap = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          const existing = Array.isArray(d.events) ? d.events.filter((e) => !portalIds.has(e?.id)) : [];
          d.events = [...existing, ...portals];
          return JSON.stringify(d);
        };
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          args: [patchMap(res.rows[0].published_data), patchMap(res.rows[0].draft_data), mapId]
        });
      }
      console.log("[Migration 032_oxenfurt_sewer_portals] 8 portais adicionados em ruas_e_esgotos_de_oxenfurt.");
    }
  },
  {
    version: "033_fix_oxenfurt_to_vizima_portals",
    description: "Desfaz portais de ruas_e_esgotos_de_oxenfurt e adiciona os 8 portais em cripta_real_de_vizima + 2 portais em esgotos_de_vizima.",
    async up(client) {
      // 1. Desfaz portais em ruas_e_esgotos_de_oxenfurt
      const oxRes = await client.execute({ sql: "SELECT published_data, draft_data FROM maps WHERE id = ? LIMIT 1", args: ["ruas_e_esgotos_de_oxenfurt"] });
      if (oxRes.rows?.length) {
        const cleanOx = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          if (Array.isArray(d.events)) {
            d.events = d.events.filter((e) => !String(e?.id || "").startsWith("ev_oxenfurt_tp_"));
          }
          return JSON.stringify(d);
        };
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          args: [cleanOx(oxRes.rows[0].published_data), cleanOx(oxRes.rows[0].draft_data), "ruas_e_esgotos_de_oxenfurt"]
        });
      }

      // Helper para inserir portais sem duplicar
      const applyPortals = async (mapId, portals) => {
        const ids = new Set(portals.map((p) => p.id));
        const res = await client.execute({ sql: "SELECT published_data, draft_data FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
        if (!res.rows?.length) return;
        const patchMap = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          const existing = Array.isArray(d.events) ? d.events.filter((e) => !ids.has(e?.id)) : [];
          d.events = [...existing, ...portals];
          return JSON.stringify(d);
        };
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          args: [patchMap(res.rows[0].published_data), patchMap(res.rows[0].draft_data), mapId]
        });
      };

      // 2. 8 portais em cripta_real_de_vizima
      const criptaId = "cripta_real_de_vizima";
      await applyPortals(criptaId, [
        { id: "ev_cripta_vizima_tp_9_17", name: "Portal (9,17 -> 7,14)", x: 9, y: 17, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 7, y: 14 }] },
        { id: "ev_cripta_vizima_tp_11_13", name: "Portal (11,13 -> 8,12)", x: 11, y: 13, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 8, y: 12 }] },
        { id: "ev_cripta_vizima_tp_9_18", name: "Portal (9,18 -> 6,16)", x: 9, y: 18, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 6, y: 16 }] },
        { id: "ev_cripta_vizima_tp_14_6", name: "Portal (14,6 -> 10,5)", x: 14, y: 6, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 10, y: 5 }] },
        { id: "ev_cripta_vizima_tp_32_18", name: "Portal (32,18 -> 37,14)", x: 32, y: 18, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 37, y: 14 }] },
        { id: "ev_cripta_vizima_tp_31_14", name: "Portal (31,14 -> 35,11)", x: 31, y: 14, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 35, y: 11 }] },
        { id: "ev_cripta_vizima_tp_30_10", name: "Portal (30,10 -> 33,7)", x: 30, y: 10, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 33, y: 7 }] },
        { id: "ev_cripta_vizima_tp_28_6", name: "Portal (28,6 -> 33,5)", x: 28, y: 6, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 33, y: 5 }] }
      ]);

      // 3. 2 portais em esgotos_de_vizima
      const esgotosId = "esgotos_de_vizima";
      await applyPortals(esgotosId, [
        { id: "ev_esgotos_vizima_tp_6_6", name: "Portal (6,6 -> 3,4)", x: 6, y: 6, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: esgotosId, x: 3, y: 4 }] },
        { id: "ev_esgotos_vizima_tp_36_6", name: "Portal (36,6 -> 39,3)", x: 36, y: 6, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: esgotosId, x: 39, y: 3 }] }
      ]);

      console.log("[Migration 033_fix_oxenfurt_to_vizima_portals] Oxenfurt limpo; 8 portais em cripta_real_de_vizima e 2 em esgotos_de_vizima.");
    }
  },
  {
    version: "034_vizima_return_portals",
    description: "Adiciona os portais de volta (1 tile à frente do destino) em cripta_real_de_vizima e esgotos_de_vizima.",
    async up(client) {
      const applyPortals = async (mapId, portals) => {
        const ids = new Set(portals.map((p) => p.id));
        const res = await client.execute({ sql: "SELECT published_data, draft_data FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
        if (!res.rows?.length) return;
        const patchMap = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          const existing = Array.isArray(d.events) ? d.events.filter((e) => !ids.has(e?.id)) : [];
          d.events = [...existing, ...portals];
          return JSON.stringify(d);
        };
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          args: [patchMap(res.rows[0].published_data), patchMap(res.rows[0].draft_data), mapId]
        });
      };

      const criptaId = "cripta_real_de_vizima";
      await applyPortals(criptaId, [
        { id: "ev_cripta_vizima_ret_7_15", name: "Portal Volta (7,15 -> 10,17)", x: 7, y: 15, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 10, y: 17 }] },
        { id: "ev_cripta_vizima_ret_8_13", name: "Portal Volta (8,13 -> 11,14)", x: 8, y: 13, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 11, y: 14 }] },
        { id: "ev_cripta_vizima_ret_6_17", name: "Portal Volta (6,17 -> 10,18)", x: 6, y: 17, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 10, y: 18 }] },
        { id: "ev_cripta_vizima_ret_10_6", name: "Portal Volta (10,6 -> 14,7)", x: 10, y: 6, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 14, y: 7 }] },
        { id: "ev_cripta_vizima_ret_37_15", name: "Portal Volta (37,15 -> 32,19)", x: 37, y: 15, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 32, y: 19 }] },
        { id: "ev_cripta_vizima_ret_35_12", name: "Portal Volta (35,12 -> 31,15)", x: 35, y: 12, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 31, y: 15 }] },
        { id: "ev_cripta_vizima_ret_33_8", name: "Portal Volta (33,8 -> 30,11)", x: 33, y: 8, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 30, y: 11 }] },
        { id: "ev_cripta_vizima_ret_33_6", name: "Portal Volta (33,6 -> 28,7)", x: 33, y: 6, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: criptaId, x: 28, y: 7 }] }
      ]);

      const esgotosId = "esgotos_de_vizima";
      await applyPortals(esgotosId, [
        { id: "ev_esgotos_vizima_ret_3_5", name: "Portal Volta (3,5 -> 6,7)", x: 3, y: 5, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: esgotosId, x: 6, y: 7 }] },
        { id: "ev_esgotos_vizima_ret_39_4", name: "Portal Volta (39,4 -> 36,7)", x: 39, y: 4, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: esgotosId, x: 36, y: 7 }] }
      ]);

      console.log("[Migration 034_vizima_return_portals] Portais de volta adicionados em cripta_real_de_vizima (8) e esgotos_de_vizima (2).");
    }
  },
  {
    version: "035_chorabash_sprite_and_cap1_6_safezones",
    description: "Atualiza sprite do Chorabash para newchorabashe e garante Safe Zone (16-20 tiles livres) em todos os mapas de capítulos.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 035] Backup aviso:", e.message));

      // 1. Atualiza Chorabash em monsters
      await client.execute({
        sql: "UPDATE monsters SET sprite_key = 'newchorabashe' WHERE id = 'chorabash' OR LOWER(name) = 'chorabash'"
      });

      // 2. Atualiza referência em canion_das_sombras_escaldantes
      const canionRes = await client.execute({ sql: "SELECT published_data, draft_data FROM maps WHERE id = ? LIMIT 1", args: ["canion_das_sombras_escaldantes"] });
      if (canionRes.rows?.length) {
        const patchCanion = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          if (Array.isArray(d.spawns)) {
            d.spawns = d.spawns.map((sp) => (String(sp?.monsterId || "").toLowerCase() === "chorabash" ? { ...sp, sprite: "newchorabashe" } : sp));
          }
          return JSON.stringify(d);
        };
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          args: [patchCanion(canionRes.rows[0].published_data), patchCanion(canionRes.rows[0].draft_data), "canion_das_sombras_escaldantes"]
        });
      }

      // 3. Garante Safe Zone válida (>= 15 tiles livres) em todos os mapas de capítulos (Cap. 1 a 6)
      const mapsRes = await client.execute("SELECT id, width, height, published_data, draft_data FROM maps");
      const specialIds = new Set(["pomarbranco", "taverna", "mapa_cacada_wild_hunt", "ruinas_elficas_instancia"]);
      let fixedSafeZones = 0;

      for (const row of mapsRes.rows) {
        if (specialIds.has(row.id)) continue;
        let d = {};
        try { d = JSON.parse(row.published_data || row.draft_data || "{}"); } catch { continue; }
        if (d.isInstanceTemplate || d.isHuntEventMap) continue;
        const spawns = Array.isArray(d.spawns) ? d.spawns : [];
        if (!spawns.some((s) => s?.monsterId)) continue;

        const wTiles = Number(d.width) || Math.ceil((Number(row.width) || 1376) / 32);
        const hTiles = Number(d.height) || Math.ceil((Number(row.height) || 768) / 32);
        const colArr = Array.isArray(d.collisions) ? d.collisions : (Array.isArray(d.collisionGrid) ? d.collisionGrid : []);
        const blockedSet = new Set();
        if (colArr.length > 0 && typeof colArr[0] === "object" && colArr[0] !== null) {
          for (const c of colArr) {
            const cx = Number(c.tileX ?? (Number(c.x) > 100 ? Math.floor(Number(c.x) / 32) : c.x));
            const cy = Number(c.tileY ?? (Number(c.y) > 100 ? Math.floor(Number(c.y) / 32) : c.y));
            if (Number.isFinite(cx) && Number.isFinite(cy)) blockedSet.add(`${cx},${cy}`);
          }
        } else {
          for (let i = 0; i < colArr.length; i++) {
            if (colArr[i] === 1) blockedSet.add(`${i % wTiles},${Math.floor(i / wTiles)}`);
          }
        }
        const isFree = (tx, ty) => tx >= 1 && ty >= 1 && tx < wTiles - 1 && ty < hTiles - 1 && !blockedSet.has(`${tx},${ty}`);

        // Conta tiles livres atuais nas safeZones
        const szList = Array.isArray(d.safeZones) ? d.safeZones : [];
        const freeSzTiles = new Set();
        for (const sz of szList) {
          if (!sz) continue;
          const zx = Number(sz.x || 0);
          const zy = Number(sz.y || 0);
          const zw = Number(sz.w || sz.width || 0);
          const zh = Number(sz.h || sz.height || 0);
          if (zw <= 0 || zh <= 0) continue;
          const stx = Math.floor(zx / 32);
          const etx = Math.max(stx, Math.floor((zx + zw - 1) / 32));
          const sty = Math.floor(zy / 32);
          const ety = Math.max(sty, Math.floor((zy + zh - 1) / 32));
          for (let tx = stx; tx <= etx; tx++) {
            for (let ty = sty; ty <= ety; ty++) {
              if (isFree(tx, ty)) freeSzTiles.add(`${tx},${ty}`);
            }
          }
        }

        if (freeSzTiles.size >= 15) continue;

        // Evita sobrepor spawns de monstros e portais
        const avoidSet = new Set();
        for (const sp of spawns) {
          if (!sp?.monsterId) continue;
          const mx = Number(sp.tileX ?? (Number(sp.x) > 100 ? Math.floor(Number(sp.x) / 32) : sp.x));
          const my = Number(sp.tileY ?? (Number(sp.y) > 100 ? Math.floor(Number(sp.y) / 32) : sp.y));
          if (Number.isFinite(mx) && Number.isFinite(my)) avoidSet.add(`${mx},${my}`);
        }
        for (const ev of (d.events || [])) {
          if (Array.isArray(ev?.actions) && ev.actions.some((a) => a?.type === "teleport")) {
            avoidSet.add(`${Number(ev.x || 0)},${Number(ev.y || 0)}`);
          }
        }

        let startX = Number(d.playerSpawn?.tileX ?? (Number(d.playerSpawn?.x) > 100 ? Math.floor(Number(d.playerSpawn.x) / 32) : (d.playerSpawn?.x ?? Math.floor(wTiles / 2))));
        let startY = Number(d.playerSpawn?.tileY ?? (Number(d.playerSpawn?.y) > 100 ? Math.floor(Number(d.playerSpawn.y) / 32) : (d.playerSpawn?.y ?? Math.floor(hTiles / 2))));
        if (!isFree(startX, startY)) {
          outer: for (let r = 0; r < Math.max(wTiles, hTiles); r++) {
            for (let dy = -r; dy <= r; dy++) {
              for (let dx = -r; dx <= r; dx++) {
                const tx = startX + dx;
                const ty = startY + dy;
                if (isFree(tx, ty) && !avoidSet.has(`${tx},${ty}`)) {
                  startX = tx;
                  startY = ty;
                  break outer;
                }
              }
            }
          }
        }

        // BFS compacto para 18 tiles contíguos livres
        const queue = [[startX, startY]];
        const visited = new Set([`${startX},${startY}`]);
        const picked = [];
        while (queue.length > 0 && picked.length < 18) {
          const [cx, cy] = queue.shift();
          if (isFree(cx, cy) && !avoidSet.has(`${cx},${cy}`)) {
            picked.push({
              id: `sz_${cx}_${cy}`,
              name: `Safe (${cx},${cy})`,
              x: cx * 32,
              y: cy * 32,
              width: 32,
              height: 32,
              shape: "tile",
              tileX: cx,
              tileY: cy
            });
          }
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx;
            const ny = cy + dy;
            const k = `${nx},${ny}`;
            if (!visited.has(k) && isFree(nx, ny)) {
              visited.add(k);
              queue.push([nx, ny]);
            }
          }
        }

        if (picked.length > 0) {
          const applySz = (raw) => {
            if (!raw) return raw;
            let obj = {};
            try { obj = JSON.parse(raw); } catch { return raw; }
            obj.safeZones = picked;
            return JSON.stringify(obj);
          };
          await client.execute({
            sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            args: [applySz(row.published_data), applySz(row.draft_data), row.id]
          });
          fixedSafeZones++;
        }
      }

      console.log(`[Migration 035_chorabash_sprite_and_cap1_6_safezones] Chorabash=newchorabashe; SafeZones geradas em ${fixedSafeZones} mapas.`);
    }
  },
  {
    version: "036_76_monster_scales_and_nocnica_sprite",
    description: "Aplica reajuste proporcional de escala em 76 monstros (Cap. 1 a 6) e atualiza sprite da Nocnica para nocnicanova.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 036] Backup aviso:", e.message));

      // 1. Troca sprite da Nocnica para nocnicanova
      await client.execute({
        sql: "UPDATE monsters SET sprite_key = 'nocnicanova' WHERE id = 'nocnica' OR LOWER(name) = 'nocnica'"
      });

      // 2. Reajuste proporcional de escala para todos os 76 monstros
      const SCALE_ADJUSTMENTS = [
        ["grifo", 1.10], ["rato", 0.75], ["cocatriz", 1.20], ["golem", 1.15], ["liche", 1.10], ["fetulho", 0.70],
        ["armored_hound", 0.85], ["nekker_warrior", 0.80], ["fiend", 1.25], ["kayran", 1.60], ["zeugl", 1.35],
        ["draugir", 1.30], ["elemental_da_terra", 1.35], ["elemental_do_fogo", 1.35],
        ["golyat", 3.00], ["centopeia_gigante", 2.25], ["verme", 2.15], ["tordo", 2.50], ["liche_anciao", 2.00],
        ["basilisco", 1.70], ["arquegrifo", 2.00], ["pryskirniks", 1.50], ["korrigan", 1.70], ["plumard", 1.70],
        ["moola", 2.00], ["lamia", 0.80], ["bruxa_ma", 1.45], ["fantasma_da_cinderela", 0.75], ["lobo_mau", 2.00],
        ["ekhnidea", 2.25], ["abaya", 0.70], ["melusine", 1.55], ["ulfhedinn", 1.20], ["kernun", 1.50],
        ["chernobog", 2.15], ["hym", 1.30], ["gigante_de_gelo", 5.00], ["ciclope", 1.70], ["morvudd", 1.55],
        ["fugas", 1.60], ["kraken", 1.60], ["dagon", 1.25],
        ["caranguejo_das_dunas", 1.80], ["aeschna", 1.30], ["mosca_da_zerrikania", 1.15], ["vibora_de_zerrikania", 2.13],
        ["anfisbena", 1.75], ["verme_de_areia", 1.50], ["gigaescorpiao", 3.00], ["tatterwing", 1.40], ["chorabash", 1.50],
        ["hirikka", 1.20], ["therazane", 2.20], ["aranha_gigante_da_zerrikania", 2.00], ["dragao_vermelho", 4.00],
        ["dao", 1.60], ["manticora", 1.35], ["yghern", 1.20], ["vigilosaur", 1.40], ["peryton", 1.50], ["miasma", 1.40],
        ["dlc_grigori", 0.55], ["dlc_escuridao_templo", 2.25], ["dlc_mabel", 0.70], ["dlc_shaw_okami", 0.70],
        ["dlc_aspidochelone", 1.50], ["dlc_boss_nargor", 5.00], ["dlc_bassalto", 1.65], ["dlc_corvino", 0.80],
        ["dlc_boss_darko", 1.85], ["dlc_asper", 1.70], ["dlc_nightfall", 1.22], ["dlc_boss_verdum", 4.00],
        ["dlc_soldados_ordem", 0.70], ["dlc_karkan", 2.50], ["dlc_boss_lysandro", 1.20]
      ];

      const adjustedMap = new Map();
      for (const [id, mult] of SCALE_ADJUSTMENTS) {
        const res = await client.execute({ sql: "SELECT id, name, scale, canon_scale_pct FROM monsters WHERE id = ? LIMIT 1", args: [id] });
        if (!res.rows?.length) {
          console.warn(`[Migration 036] Monstro não encontrado: ${id}`);
          continue;
        }
        const row = res.rows[0];
        const oldScale = Number(row.scale || 0.256);
        const newScale = Number((oldScale * mult).toFixed(4));
        const oldPct = Number(row.canon_scale_pct || 100);
        const newPct = Math.max(25, Math.round(oldPct * mult));
        await client.execute({
          sql: "UPDATE monsters SET scale = ?, canon_scale_pct = ? WHERE id = ?",
          args: [newScale, newPct, id]
        });
        adjustedMap.set(id, newScale);
      }

      // 3. Sincroniza overrides de scale nos mapas + sprite da Nocnica em slorvag
      const mapsRes = await client.execute("SELECT id, published_data, draft_data FROM maps");
      for (const m of mapsRes.rows) {
        let changed = false;
        const patchMap = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          if (Array.isArray(d.spawns)) {
            d.spawns = d.spawns.map((sp) => {
              const mid = String(sp?.monsterId || "");
              if (!mid) return sp;
              let next = sp;
              if (mid === "nocnica" && sp.sprite !== "nocnicanova") {
                next = { ...next, sprite: "nocnicanova" };
                changed = true;
              }
              if (adjustedMap.has(mid) && (sp.scale !== undefined || sp.size_scale !== undefined)) {
                const { scale: _s, size_scale: _ss, ...rest } = next;
                next = rest;
                changed = true;
              }
              return next;
            });
          }
          return JSON.stringify(d);
        };
        const pub = patchMap(m.published_data);
        const drf = patchMap(m.draft_data);
        if (changed) {
          await client.execute({
            sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            args: [pub, drf, m.id]
          });
        }
      }

      console.log(`[Migration 036_76_monster_scales_and_nocnica_sprite] ${adjustedMap.size}/76 monstros reescalados e Nocnica=nocnicanova.`);
    }
  },
  {
    version: "037_fix_responsive_monster_scales",
    description: "Reverte inflação da 036 e recalibra os 76 monstros no intervalo responsivo 28px-240px mantendo Nocnica=nocnicanova.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 037] Backup aviso:", e.message));

      // Valores de Scale Antigo (anteriores à migração 036) + fator solicitado
      const RECALIBRATE_76 = [
        ["grifo", 0.4406, 1.10], ["rato", 0.1523, 0.75], ["cocatriz", 0.4336, 1.20], ["golem", 0.3281, 1.15],
        ["liche", 0.3844, 1.10], ["fetulho", 0.4336, 0.70],
        ["armored_hound", 0.3164, 0.85], ["nekker_warrior", 0.2906, 0.80], ["fiend", 0.5109, 1.25], ["kayran", 0.5508, 1.60],
        ["zeugl", 0.5109, 1.35], ["draugir", 0.45, 1.30], ["elemental_da_terra", 0.3703, 1.35], ["elemental_do_fogo", 0.3164, 1.35],
        ["golyat", 0.5273, 3.00], ["centopeia_gigante", 0.3094, 2.25], ["verme", 0.2672, 2.15], ["tordo", 0.2531, 2.50],
        ["liche_anciao", 0.3891, 2.00], ["basilisco", 0.3094, 1.70], ["arquegrifo", 0.4641, 2.00], ["pryskirniks", 0.3094, 1.50],
        ["korrigan", 0.4406, 1.70], ["plumard", 0.2625, 1.70], ["moola", 0.2484, 2.00], ["lamia", 0.3094, 0.80],
        ["bruxa_ma", 0.3703, 1.45], ["fantasma_da_cinderela", 0.293, 0.75], ["lobo_mau", 0.2953, 2.00],
        ["ekhnidea", 0.3844, 2.25], ["abaya", 0.3141, 0.70], ["melusine", 0.3891, 1.55], ["ulfhedinn", 0.3, 1.20],
        ["kernun", 0.4641, 1.50], ["chernobog", 0.4641, 2.15], ["hym", 0.3844, 1.30], ["gigante_de_gelo", 0.5578, 5.00],
        ["ciclope", 0.3867, 1.70], ["morvudd", 0.5203, 1.55], ["fugas", 0.3141, 1.60], ["kraken", 0.3937, 1.60], ["dagon", 0.5742, 1.25],
        ["caranguejo_das_dunas", 0.2672, 1.80], ["aeschna", 0.4547, 1.30], ["mosca_da_zerrikania", 0.3141, 1.15],
        ["vibora_de_zerrikania", 0.2578, 2.13], ["anfisbena", 0.3234, 1.75], ["verme_de_areia", 0.5578, 1.50],
        ["gigaescorpiao", 0.3703, 3.00], ["tatterwing", 0.2625, 1.40], ["chorabash", 0.5344, 1.50], ["hirikka", 0.2695, 1.20],
        ["therazane", 0.5508, 2.20], ["aranha_gigante_da_zerrikania", 0.3703, 2.00], ["dragao_vermelho", 0.6094, 4.00],
        ["dao", 0.375, 1.60], ["manticora", 0.4688, 1.35], ["yghern", 0.375, 1.20], ["vigilosaur", 0.2766, 1.40],
        ["peryton", 0.3563, 1.50], ["miasma", 0.2695, 1.40],
        ["dlc_grigori", 0.1758, 0.55], ["dlc_escuridao_templo", 0.4688, 2.25], ["dlc_mabel", 0.3, 0.70],
        ["dlc_shaw_okami", 0.3797, 0.70], ["dlc_aspidochelone", 0.3188, 1.50], ["dlc_boss_nargor", 0.4172, 5.00],
        ["dlc_bassalto", 0.3281, 1.65], ["dlc_corvino", 0.1758, 0.80], ["dlc_boss_darko", 0.3844, 1.85],
        ["dlc_asper", 0.3047, 1.70], ["dlc_nightfall", 0.3984, 1.22], ["dlc_boss_verdum", 0.4688, 4.00],
        ["dlc_soldados_ordem", 0.3, 0.70], ["dlc_karkan", 0.3188, 2.50], ["dlc_boss_lysandro", 0.3984, 1.20]
      ];

      const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
      let count = 0;
      for (const [id, oldScale, mult] of RECALIBRATE_76) {
        const oldPx = clamp(256 * oldScale, 28, 168);
        const rawNewPx = oldPx * mult;
        let newPx;
        if (mult < 2.0) {
          newPx = clamp(rawNewPx, 28, 240);
        } else if (mult <= 2.25) {
          // +100% a +125% -> 130px a 175px
          const t = clamp((rawNewPx - 125) / (310 - 125), 0, 1);
          newPx = Math.round(130 + t * 45);
        } else if (mult <= 3.0) {
          // +150% a +200% -> 175px a 205px
          const t = clamp((rawNewPx - 160) / (405 - 160), 0, 1);
          newPx = Math.round(175 + t * 30);
        } else {
          // +300% a +400% -> 215px a 240px
          const t = clamp((rawNewPx - 427) / (714 - 427), 0, 1);
          newPx = Math.round(215 + t * 25);
        }
        newPx = clamp(Math.round(newPx), 28, 240);
        const newScale = Number((newPx / 256).toFixed(4));
        const newPct = Math.round((newPx / 60) * 100);
        await client.execute({
          sql: "UPDATE monsters SET scale = ?, canon_scale_pct = ? WHERE id = ?",
          args: [newScale, newPct, id]
        });
        count++;
      }

      console.log(`[Migration 037_fix_responsive_monster_scales] ${count}/76 monstros recalibrados no intervalo 28px-240px.`);
    }
  },
  {
    version: "038_aggro_vlodimir_speeds_respawns",
    description: "Define apenas 9 monstros agressivos, ordena velocidades dos 26 heróis e calibra respawns (60-150s normais, 180-600s bosses).",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 038] Backup aviso:", e.message));

      // 1. Aggro seletivo: apenas os 9 monstros são 'aggressive'; todos os demais ficam 'passive'
      const AGGRO_9 = new Set([
        "lobo", "pantera", "barghest", "nekker", "dlc_corvino",
        "javali_selvagem", "javali_de_toussaint", "bruxaquatica", "dlc_grigori"
      ]);
      await client.execute("UPDATE monsters SET behavior = 'passive'");
      for (const aid of AGGRO_9) {
        await client.execute({ sql: "UPDATE monsters SET behavior = 'aggressive' WHERE id = ?", args: [aid] });
      }

      // 2. Ordem estritamente decrescente de velocidade dos 26 heróis (Geralt 13º = 128)
      const HERO_SPEEDS = [
        ["ciri", 151], ["dettlaff", 149], ["regis", 147], ["saskia", 145], ["olgierd", 143],
        ["vlodimir", 141], ["vivienne", 139], ["iorveth", 137], ["dandelion", 135], ["syanna", 133],
        ["cerys", 131], ["lambert", 129], ["geralt", 128], ["priscilla", 126], ["fringilla", 124],
        ["morkvarg", 123], ["filippa", 121], ["yennefer", 120], ["keira", 118], ["triss", 117],
        ["eskel", 115], ["zoltan", 114], ["hjalmar", 112], ["shani", 111], ["dijkstra", 110], ["letho", 109]
      ];
      for (const [hid, spd] of HERO_SPEEDS) {
        await client.execute({ sql: "UPDATE hero_classes SET move_speed = ? WHERE id = ?", args: [spd, hid] });
      }

      // 3. Respawns calibrados: Bosses/Mini-Bosses 180s-600s, Normais 60s-150s
      const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
      const allMons = (await client.execute("SELECT id, level, is_boss, tier FROM monsters")).rows;
      const respawnMap = new Map();
      for (const m of allMons) {
        const lvl = Math.max(1, Number(m.level || 1));
        const tier = String(m.tier || "").toLowerCase();
        const isBossOrMini = Boolean(m.is_boss) || tier === "boss" || tier === "miniboss" || tier === "world_boss";
        let sec;
        if (isBossOrMini) {
          if (tier === "world_boss" || lvl > 85) {
            sec = Math.round(480 + clamp((lvl - 85) / 70, 0, 1) * 120);
          } else if (lvl > 45 && tier !== "miniboss") {
            sec = Math.round(300 + clamp((lvl - 45) / 40, 0, 1) * 150);
          } else {
            sec = Math.round(180 + clamp((lvl - 1) / 45, 0, 1) * 120);
          }
          sec = clamp(sec, 180, 600);
        } else {
          sec = clamp(Math.round(60 + clamp((lvl - 1) / 149, 0, 1) * 90), 60, 150);
        }
        respawnMap.set(m.id, sec);
        await client.execute({ sql: "UPDATE monsters SET respawn_sec = ? WHERE id = ?", args: [sec, m.id] });
      }

      // 4. Sincroniza overrides de behavior e respawnTime nos mapas (preservando eventos fechados)
      const closedEventMaps = new Set(["mapa_cacada_wild_hunt", "ruinas_elficas_instancia"]);
      const mapsRes = await client.execute("SELECT id, published_data, draft_data FROM maps");
      for (const row of mapsRes.rows) {
        if (closedEventMaps.has(row.id)) continue;
        let changed = false;
        const patchMap = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          if (Array.isArray(d.spawns)) {
            d.spawns = d.spawns.map((sp) => {
              const mid = String(sp?.monsterId || "");
              if (!mid) return sp;
              let next = { ...sp };
              const targetBeh = AGGRO_9.has(mid) ? "aggressive" : "passive";
              if (next.behavior !== targetBeh) {
                next.behavior = targetBeh;
                changed = true;
              }
              const targetResp = respawnMap.get(mid);
              if (targetResp && Number(next.respawnTime) !== targetResp) {
                next.respawnTime = targetResp;
                changed = true;
              }
              return next;
            });
          }
          return JSON.stringify(d);
        };
        const pub = patchMap(row.published_data);
        const drf = patchMap(row.draft_data);
        if (changed) {
          await client.execute({
            sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            args: [pub, drf, row.id]
          });
        }
      }

      console.log(`[Migration 038_aggro_vlodimir_speeds_respawns] 9 agressivos, 26 velocidades e ${respawnMap.size} respawns calibrados.`);
    }
  },
  {
    version: "039_cap2_6_healers_and_vesemir_quests",
    description: "Adiciona 1 NPC de cura nas Safe Zones dos 50 mapas dos Caps 2-6 e estende as missões de Vesemir (q_vesemir_11..q_vesemir_60) até o fim do Cap 6.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 039] Backup aviso:", e.message));

      const HEALERS = [
        { npcId: "sarah", name: "Sarah", title: "Púero de Novigrad", sprite: "sarah", scale: 0.24 },
        { npcId: "johnny", name: "Johnny", title: "Púero do Pântano", sprite: "johnny", scale: 0.24 },
        { npcId: "damadolago", name: "Dama do Lago", title: "Guardiã das Águas", sprite: "damadolago", scale: 0.24 },
        { npcId: "trololo", name: "Trololo", title: "Troll Patriota de Redânia", sprite: "trololo", scale: 0.24 }
      ];
      const HEALER_IDS = new Set(["sarah", "johnny", "jhonny", "damadolago", "trololo", "puero"]);

      const CAP2_6_QUESTS = [
        // Capítulo 2 (11..20)
        { num: 11, chap: 2, mapId: "apiario_de_honeyfill", mapName: "Apiário de Honeyfill", boss: "o_fantasma_apiario", bossName: "O Fantasma do Apiário", lv: 68 },
        { num: 12, chap: 2, mapId: "florestas_de_flotsam", mapName: "Florestas de Flotsam", boss: "rainha_endriuga", bossName: "Rainha Endriúga", lv: 68 },
        { num: 13, chap: 2, mapId: "margens_do_rio_pontar", mapName: "Margens do Rio Pontar", boss: "kayran", bossName: "Kayran", lv: 68 },
        { num: 14, chap: 2, mapId: "catacumbas_da_ilha_do_templo", mapName: "Catacumbas da Ilha do Templo", boss: "katakan", bossName: "Katakan", lv: 78 },
        { num: 15, chap: 2, mapId: "cripta_real_de_vizima", mapName: "Cripta Real de Vizima", boss: "striga", bossName: "Striga", lv: 73 },
        { num: 16, chap: 2, mapId: "esgotos_de_vizima", mapName: "Esgotos de Vizima", boss: "zeugl", bossName: "Zeugl", lv: 73 },
        { num: 17, chap: 2, mapId: "planicie_da_nevoa_kaedwen", mapName: "Planície da Névoa de Kaedwen", boss: "draugir", bossName: "Draugir", lv: 78 },
        { num: 18, chap: 2, mapId: "ruas_e_esgotos_de_oxenfurt", mapName: "Ruas e Esgotos de Oxenfurt", boss: "sapo_principe", bossName: "Sapo Príncipe", lv: 78 },
        { num: 19, chap: 2, mapId: "mansao_von_everec", mapName: "Mansão von Everec", boss: "etereo", bossName: "Etéreo", lv: 85 },
        { num: 20, chap: 2, mapId: "ruinas_de_kaer_morhen", mapName: "Ruínas de Kaer Morhen", boss: "frightener", bossName: "Frightener", lv: 83 },
        // Capítulo 3 (21..30)
        { num: 21, chap: 3, mapId: "arena_do_torneio_de_beauclair", mapName: "Arena do Torneio de Beauclair", boss: "shaelmaar", bossName: "Shaelmaar", lv: 87 },
        { num: 22, chap: 3, mapId: "moinho_de_dulcinea", mapName: "Moinho de Dulcinea", boss: "golyat", bossName: "Golyat", lv: 86 },
        { num: 23, chap: 3, mapId: "vinhedos_de_coronata_e_vermentino", mapName: "Vinhedos de Coronata e Vermentino", boss: "gruteiro", bossName: "Gruteiro", lv: 88 },
        { num: 24, chap: 3, mapId: "monte_gorgon", mapName: "Monte Gorgon", boss: "basilisco_de_prata", bossName: "Basilisco de Prata", lv: 92 },
        { num: 25, chap: 3, mapId: "picos_de_sansretour", mapName: "Picos de Sansretour", boss: "arquegrifo", bossName: "Arquegrifo", lv: 93 },
        { num: 26, chap: 3, mapId: "ruinas_de_trastamara", mapName: "Ruínas de Trastamara", boss: "liche_anciao", bossName: "Liche Ancião", lv: 91 },
        { num: 27, chap: 3, mapId: "ruinas_do_castelo_de_zurbarran", mapName: "Ruínas do Castelo de Zurbarrán", boss: "korrigan", bossName: "Korrigan", lv: 94 },
        { num: 28, chap: 3, mapId: "caverna_do_sonegado_anciao", mapName: "Caverna do Sonegado Ancião", boss: "orianna", bossName: "Orianna", lv: 97 },
        { num: 29, chap: 3, mapId: "terra_das_mil_fabulas", mapName: "Terra das Mil Fábulas", boss: "bruxa_ma", bossName: "Bruxa Má", lv: 98 },
        { num: 30, chap: 3, mapId: "tesham_mutna", mapName: "Tesham Mutna", boss: "protofleder", bossName: "Protofleder", lv: 96 },
        // Capítulo 4 (31..40)
        { num: 31, chap: 4, mapId: "altar_submerso_de_skellige", mapName: "Altar Submerso de Skellige", boss: "dagon", bossName: "Dagon", lv: 101 },
        { num: 32, chap: 4, mapId: "costa_de_ard_skellig", mapName: "Costa de Ard Skellig", boss: "ekhnidea", bossName: "Ekhnidea", lv: 99 },
        { num: 33, chap: 4, mapId: "floresta_de_fayrlund", mapName: "Floresta de Fayrlund", boss: "kernun", bossName: "Kernun", lv: 99 },
        { num: 34, chap: 4, mapId: "ilha_de_eldberg", mapName: "Ilha de Eldberg", boss: "chernobog", bossName: "Chernobog", lv: 100 },
        { num: 35, chap: 4, mapId: "jardim_de_freya", mapName: "Jardim de Freya", boss: "boss_morkvarg", bossName: "Morkvarg", lv: 100 },
        { num: 36, chap: 4, mapId: "montanha_careca_ilha_sagrada", mapName: "Montanha Careca", boss: "sibilante", bossName: "Sibilante", lv: 101 },
        { num: 37, chap: 4, mapId: "montanhas_de_an_skellig", mapName: "Montanhas de An Skellig", boss: "morvudd", bossName: "Morvudd", lv: 100 },
        { num: 38, chap: 4, mapId: "penhascos_de_spikeroog", mapName: "Penhascos de Spikeroog", boss: "melusine", bossName: "Melusine", lv: 99 },
        { num: 39, chap: 4, mapId: "slorvag", mapName: "Svorlag", boss: "hym", bossName: "Hym", lv: 100 },
        { num: 40, chap: 4, mapId: "undvik_skellige", mapName: "Undvik", boss: "gigante_de_gelo", bossName: "Gigante de Gelo", lv: 100 },
        // Capítulo 5 (41..50)
        { num: 41, chap: 5, mapId: "dunas_da_costa_de_ofieri", mapName: "Dunas da Costa de Ofieri", boss: "aeschna", bossName: "Aeschna", lv: 116 },
        { num: 42, chap: 5, mapId: "oasis_de_zangvebar", mapName: "Oásis de Zangvebar", boss: "armadilha_solar", bossName: "Armadilha Solar", lv: 117 },
        { num: 43, chap: 5, mapId: "deserto_de_korath", mapName: "Deserto de Korath", boss: "verme_de_areia", bossName: "Verme de Areia", lv: 126 },
        { num: 44, chap: 5, mapId: "ruinas_do_templo_solar", mapName: "Ruínas do Templo Solar", boss: "ifrit", bossName: "Ifrit", lv: 127 },
        { num: 45, chap: 5, mapId: "canion_das_sombras_escaldantes", mapName: "Cânion das Sombras Escaldantes", boss: "chorabash", bossName: "Chorabash", lv: 136 },
        { num: 46, chap: 5, mapId: "catacumbas_dos_sultoes_antigos", mapName: "Catacumbas dos Sultões Antigos", boss: "therazane", bossName: "Therazane", lv: 137 },
        { num: 47, chap: 5, mapId: "fortaleza_de_obsidiana", mapName: "Fortaleza de Obsidiana", boss: "dragao_vermelho", bossName: "Dragão Vermelho", lv: 138 },
        { num: 48, chap: 5, mapId: "palacio_astral_de_ofieri", mapName: "Palácio Astral de Ofieri", boss: "gaunter_odimm_boss", bossName: "Gaunter O'Dimm", lv: 155 },
        { num: 49, chap: 5, mapId: "sea_of_sands", mapName: "Mar de Areias", boss: "manticora", bossName: "Mantícora", lv: 151 },
        { num: 50, chap: 5, mapId: "torre_dos_ventos_de_ofieri", mapName: "Torre dos Ventos de Ofieri", boss: "djinn", bossName: "Djinn", lv: 152 },
        // Capítulo 6 (51..60)
        { num: 51, chap: 6, mapId: "dlc_daevon_kaedwen", mapName: "Daevon", boss: "dlc_boss_lugubre", bossName: "Lúgubre", lv: 51 },
        { num: 52, chap: 6, mapId: "dlc_vattweir", mapName: "Vattweir", boss: "dlc_escuridao_templo", bossName: "Escuridão do Templo", lv: 53 },
        { num: 53, chap: 6, mapId: "dlc_tauren_sodden", mapName: "Tauren", boss: "dlc_rainha_branca", bossName: "Rainha Branca", lv: 54 },
        { num: 54, chap: 6, mapId: "dlc_callejan", mapName: "Calleján", boss: "dlc_shaw_okami", bossName: "Shaw Okami", lv: 55 },
        { num: 55, chap: 6, mapId: "dlc_casa_das_lagrimas", mapName: "Casa das Lágrimas", boss: "dlc_helel", bossName: "Helel", lv: 56 },
        { num: 56, chap: 6, mapId: "dlc_kaer_levr", mapName: "Kaer Levr", boss: "dlc_boss_nargor", bossName: "Nargor", lv: 57 },
        { num: 57, chap: 6, mapId: "dlc_castelo_rhys", mapName: "Castelo Rhys", boss: "dlc_boss_darko", bossName: "Darko", lv: 58 },
        { num: 58, chap: 6, mapId: "dlc_caed_myrkvid", mapName: "Caed Myrkvid", boss: "dlc_nightfall", bossName: "Nightfall", lv: 59 },
        { num: 59, chap: 6, mapId: "dlc_gruta_do_diabo", mapName: "Gruta do Diabo", boss: "dlc_boss_verdum", bossName: "Verdum", lv: 60 },
        { num: 60, chap: 6, mapId: "dlc_fortaleza_primordial", mapName: "Fortaleza Primordial", boss: "dlc_boss_lysandro", bossName: "Lysandro", lv: 62 }
      ];

      const toTile = (v, isPixelHint = false) => {
        const n = Number(v);
        if (!Number.isFinite(n)) return null;
        return (isPixelHint || n >= 64) ? Math.floor(n / 32) : Math.floor(n);
      };

      const pickHealerTile = (d) => {
        const w = Number(d.width) || 43;
        const h = Number(d.height) || 24;
        const blocked = new Set();
        if (Array.isArray(d.collisions)) {
          for (const c of d.collisions) {
            if (!c || !Number.isFinite(Number(c.x)) || !Number.isFinite(Number(c.y))) continue;
            const cw = Number(c.w ?? c.width);
            const ch = Number(c.h ?? c.height);
            const isPx = (Number.isFinite(cw) && cw >= 32) || Number(c.x) >= w || Number(c.y) >= h;
            const tx0 = isPx ? Math.floor(Number(c.x) / 32) : Math.floor(Number(c.x));
            const ty0 = isPx ? Math.floor(Number(c.y) / 32) : Math.floor(Number(c.y));
            const tw = Number.isFinite(cw) ? Math.max(1, Math.ceil((isPx ? cw : cw * 32) / 32)) : 1;
            const th = Number.isFinite(ch) ? Math.max(1, Math.ceil((isPx ? ch : ch * 32) / 32)) : 1;
            for (let dx = 0; dx < tw; dx++) {
              for (let dy = 0; dy < th; dy++) {
                blocked.add(`${tx0 + dx},${ty0 + dy}`);
              }
            }
          }
        }
        const occupied = new Set();
        const ps = d.playerSpawn || d.spawn;
        if (ps) {
          const sx = Number.isFinite(Number(ps.tileX)) ? Math.floor(Number(ps.tileX)) : toTile(ps.x, Number(ps.x) >= w);
          const sy = Number.isFinite(Number(ps.tileY)) ? Math.floor(Number(ps.tileY)) : toTile(ps.y, Number(ps.y) >= h);
          if (sx !== null && sy !== null) occupied.add(`${sx},${sy}`);
        }
        if (Array.isArray(d.spawns)) {
          for (const sp of d.spawns) {
            const sx = Number.isFinite(Number(sp.tileX)) ? Math.floor(Number(sp.tileX)) : toTile(sp.x, Number(sp.x) >= w);
            const sy = Number.isFinite(Number(sp.tileY)) ? Math.floor(Number(sp.tileY)) : toTile(sp.y, Number(sp.y) >= h);
            if (sx !== null && sy !== null) occupied.add(`${sx},${sy}`);
          }
        }
        if (Array.isArray(d.events)) {
          for (const ev of d.events) {
            const isPx = Number(ev.x) >= w || Number(ev.y) >= h;
            const ex = isPx ? Math.floor(Number(ev.x) / 32) : Math.floor(Number(ev.x) || 0);
            const ey = isPx ? Math.floor(Number(ev.y) / 32) : Math.floor(Number(ev.y) || 0);
            const ew = Math.max(1, Math.floor(Number(ev.width) || 1));
            const eh = Math.max(1, Math.floor(Number(ev.height) || 1));
            for (let dx = 0; dx < ew; dx++) {
              for (let dy = 0; dy < eh; dy++) {
                occupied.add(`${ex + dx},${ey + dy}`);
              }
            }
          }
        }

        const safeTiles = [];
        if (Array.isArray(d.safeZones)) {
          for (const z of d.safeZones) {
            if (!z) continue;
            const isPx = Number(z.width) >= 32 || Number(z.x) >= w || Number(z.y) >= h;
            const tx = Number.isFinite(Number(z.tileX)) ? Math.floor(Number(z.tileX)) : toTile(z.x, isPx);
            const ty = Number.isFinite(Number(z.tileY)) ? Math.floor(Number(z.tileY)) : toTile(z.y, isPx);
            if (tx !== null && ty !== null && tx >= 0 && ty >= 0 && tx < w && ty < h) {
              safeTiles.push({ x: tx, y: ty });
            }
          }
        }

        for (const z of safeTiles) {
          const key = `${z.x},${z.y}`;
          if (!blocked.has(key) && !occupied.has(key)) {
            return z;
          }
        }
        for (const z of safeTiles) {
          const key = `${z.x},${z.y}`;
          if (!blocked.has(key)) {
            return z;
          }
        }
        if (safeTiles.length > 0) return safeTiles[0];
        if (ps) {
          const sx = Number.isFinite(Number(ps.tileX)) ? Math.floor(Number(ps.tileX)) : (toTile(ps.x, Number(ps.x) >= w) ?? 15);
          const sy = Number.isFinite(Number(ps.tileY)) ? Math.floor(Number(ps.tileY)) : (toTile(ps.y, Number(ps.y) >= h) ?? 12);
          return { x: Math.min(w - 1, Math.max(0, sx + 1)), y: sy };
        }
        return { x: 15, y: 12 };
      };

      let placedCount = 0;
      for (let idx = 0; idx < CAP2_6_QUESTS.length; idx++) {
        const q = CAP2_6_QUESTS[idx];
        const healer = HEALERS[idx % HEALERS.length];
        const mapRes = await client.execute({
          sql: "SELECT id, published_data, draft_data FROM maps WHERE id = ?",
          args: [q.mapId]
        });
        if (mapRes.rows.length > 0) {
          const row = mapRes.rows[0];
          let chosenTile = null;
          const patchMapJson = (raw) => {
            if (!raw) return raw;
            let d = {};
            try { d = JSON.parse(raw); } catch { return raw; }
            if (!Array.isArray(d.spawns)) d.spawns = [];
            const alreadyHas = d.spawns.some((sp) => {
              if (!sp || (sp.type !== "npc" && !sp.npcId)) return false;
              const nid = String(sp.npcId || sp.id || sp.sprite || "").toLowerCase();
              return HEALER_IDS.has(nid);
            });
            if (alreadyHas) return raw;
            if (!chosenTile) chosenTile = pickHealerTile(d);
            d.spawns.push({
              id: `spawn_healer_${q.mapId}`,
              type: "npc",
              npcId: healer.npcId,
              name: healer.name,
              title: healer.title,
              sprite: healer.sprite,
              scale: healer.scale,
              tileX: chosenTile.x,
              tileY: chosenTile.y,
              x: chosenTile.x,
              y: chosenTile.y,
              facing: "down",
              movement: "look_player",
              wanderRadius: 1,
              moveMode: "fixed"
            });
            return JSON.stringify(d);
          };

          const pubNew = patchMapJson(row.published_data);
          const drfNew = patchMapJson(row.draft_data);
          if (pubNew !== row.published_data || drfNew !== row.draft_data) {
            await client.execute({
              sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
              args: [pubNew, drfNew, q.mapId]
            });
            placedCount++;
          }
        }

        // Inserir missão q_vesemir_11..q_vesemir_60
        const qId = `q_vesemir_${String(q.num).padStart(2, "0")}`;
        const prevId = `q_vesemir_${String(q.num - 1).padStart(2, "0")}`;
        const minLv = q.chap === 6 ? 50 : Math.max(1, q.lv - 4);
        const maxLv = q.chap === 6 ? 150 : q.lv;
        const levelReq = q.chap === 6 ? `Nv. ${q.lv}+ (Escala Dinâmica)` : `Nv. ${minLv}-${maxLv}`;
        const gold = q.chap === 6 ? 25000 + (q.num - 50) * 2500 : 6000 + (q.num - 10) * 950;
        const exp = q.chap === 6 ? 7000000 + (q.num - 50) * 800000 : 950000 + (q.num - 10) * 260000;
        const title = `Cap. ${q.chap}: Ameaça em ${q.mapName}`;
        const desc = `Vesemir ordenou a investigação de ${q.mapName}. Derrote ${q.bossName} para abrir caminho e registrar esta região nos arquivos de Kaer Morhen.`;
        const lore = `Missão de progressão do Bestiário de Vesemir no Capítulo ${q.chap}, enfrentando ${q.bossName} em ${q.mapName}.`;

        await client.execute({
          sql: `INSERT OR REPLACE INTO game_quests
            (id, category, title, level_req, description, lore, target_type, target_count, reward_gold, reward_exp, reward_item_id, map_id, status, npc_id, min_level, max_level, target_id, target_monster_code, reward_item_count, prerequisite_quest_id, target_item_id, required_count)
            VALUES (?, 'missoes', ?, ?, ?, ?, 'kill_monster', 1, ?, ?, NULL, ?, 'active', 'vesemir', ?, ?, ?, ?, 1, ?, NULL, 1)`,
          args: [qId, title, levelReq, desc, lore, gold, exp, q.mapId, minLv, maxLv, q.boss, q.boss, prevId]
        });
      }

      console.log(`[Migration 039_cap2_6_healers_and_vesemir_quests] ${placedCount} mapas receberam NPC de cura na Safe Zone e 50 missões (q_vesemir_11..q_vesemir_60) registradas.`);
    }
  },
  {
    version: "040_pomar_stores_vesemir_cap5_and_cow_event",
    description: "Remove Cap 6 de Vesemir (q_vesemir_51..60), move Avallac'h para (25,2), remove portais (21..33,3), adiciona vacas no Pomar Branco, diálogo de pesca do Rei Pescador e Chave de Baú na Tomira.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 040] Backup aviso:", e.message));

      // 1. Remover q_vesemir_51..q_vesemir_60 (Capítulo 6 é DLC, não progressão do Vesemir)
      const cap6VesIds = Array.from({ length: 10 }, (_, i) => `q_vesemir_${51 + i}`);
      const placeholders = cap6VesIds.map(() => "?").join(",");
      await client.execute({ sql: `DELETE FROM character_quests WHERE quest_id IN (${placeholders})`, args: cap6VesIds }).catch(() => {});
      await client.execute({ sql: `DELETE FROM player_quests WHERE quest_id IN (${placeholders})`, args: cap6VesIds }).catch(() => {});
      await client.execute({ sql: `DELETE FROM game_quests WHERE id IN (${placeholders})`, args: cap6VesIds });

      // 2. Pomar Branco: Avallac'h em (25, 2), remover portais/colisões em (21..33, 3) e adicionar vacas atacáveis no pasto
      const pomarRes = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'pomarbranco'");
      if (pomarRes.rows.length > 0) {
        const row = pomarRes.rows[0];
        const COW_SPAWNS = [
          { id: "spawn_vaca_pomar_1", type: "monster", monsterId: "vaca", tileX: 26, tileY: 18, x: 26, y: 18, behavior: "passive", respawnTime: 15, radius: 3 },
          { id: "spawn_vaca_pomar_2", type: "monster", monsterId: "vaca", tileX: 28, tileY: 18, x: 28, y: 18, behavior: "passive", respawnTime: 15, radius: 3 },
          { id: "spawn_vaca_pomar_3", type: "monster", monsterId: "vaca", tileX: 30, tileY: 18, x: 30, y: 18, behavior: "passive", respawnTime: 15, radius: 3 },
          { id: "spawn_vaca_pomar_4", type: "monster", monsterId: "vaca", tileX: 32, tileY: 18, x: 32, y: 18, behavior: "passive", respawnTime: 15, radius: 3 }
        ];

        const patchPomar = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }

          // a) Mover Avallac'h para (25, 2)
          if (!Array.isArray(d.spawns)) d.spawns = [];
          let foundAv = false;
          d.spawns = d.spawns.map((sp) => {
            const nid = String(sp?.npcId || sp?.id || "").toLowerCase();
            if (nid === "avalach" || nid === "avallach") {
              foundAv = true;
              return { ...sp, tileX: 25, tileY: 2, x: 25, y: 2 };
            }
            return sp;
          });
          if (!foundAv) {
            d.spawns.push({
              id: "spawn_4937",
              type: "npc",
              npcId: "avalach",
              name: "Avallac'h",
              title: "Sábio Aen Elle",
              sprite: "avalach",
              scale: 0.24,
              tileX: 25,
              tileY: 2,
              x: 25,
              y: 2,
              facing: "down",
              movement: "look_player",
              wanderRadius: 1,
              moveMode: "fixed"
            });
          }

          // b) Remover portais/eventos em (21..33, 3)
          if (Array.isArray(d.events)) {
            d.events = d.events.filter((ev) => {
              if (!ev) return false;
              const ex = Number(ev.x) > 43 ? Math.floor(Number(ev.x) / 32) : Math.floor(Number(ev.x) || 0);
              const ey = Number(ev.y) > 24 ? Math.floor(Number(ev.y) / 32) : Math.floor(Number(ev.y) || 0);
              const ew = Math.max(1, Math.floor(Number(ev.width) || 1));
              const eh = Math.max(1, Math.floor(Number(ev.height) || 1));
              const overlapsRow3 = ey <= 3 && (ey + eh - 1) >= 3 && (ex + ew - 1) >= 21 && ex <= 33;
              return !overlapsRow3;
            });
          }
          if (Array.isArray(d.portals)) {
            d.portals = d.portals.filter((p) => {
              const py = Number(p?.y ?? -1);
              const px0 = Number(p?.xStart ?? p?.x ?? -1);
              const px1 = Number(p?.xEnd ?? px0);
              return !(py === 3 && px1 >= 21 && px0 <= 33);
            });
          }

          // c) Remover colisões residuais de portal (coll_portal_pomar_*) e desobstruir ao redor de (25, 2)
          if (Array.isArray(d.collisions)) {
            d.collisions = d.collisions.filter((c) => {
              if (!c) return false;
              if (String(c.id || "").startsWith("coll_portal_pomar_")) return false;
              const isPx = Number(c.w || c.width) >= 32 || Number(c.x) >= 43 || Number(c.y) >= 24;
              const tx = isPx ? Math.floor(Number(c.x) / 32) : Math.floor(Number(c.x));
              const ty = isPx ? Math.floor(Number(c.y) / 32) : Math.floor(Number(c.y));
              if (ty === 3 && tx >= 21 && tx <= 33) return false;
              if (tx >= 24 && tx <= 26 && ty >= 2 && ty <= 3) return false;
              return true;
            });
          }

          // d) Adicionar vacas neutras atacáveis se ainda não houver
          const hasCow = d.spawns.some((s) => String(s?.monsterId || "").toLowerCase() === "vaca");
          if (!hasCow) {
            d.spawns.push(...COW_SPAWNS);
          }

          return JSON.stringify(d);
        };

        const pubNew = patchPomar(row.published_data);
        const drfNew = patchPomar(row.draft_data);
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'pomarbranco'",
          args: [pubNew, drfNew]
        });
      }

      // 3. Rei Pescador: diálogo explicativo sobre pesca
      const rpRes = await client.execute("SELECT dialogue_data FROM npcs WHERE id = 'rei_pescador'");
      if (rpRes.rows.length > 0) {
        let dlg = {};
        try { dlg = JSON.parse(rpRes.rows[0].dialogue_data || "{}"); } catch {}
        if (!Array.isArray(dlg.pages)) dlg.pages = [];
        const fishText = "Fique atento aos pontos brilhando e piscando onde há água pelos mapas! Basta ter uma Vara de Pesca equipada ou no inventário, aproximar-se da beira d'água e interagir com o ponto brilhante para tentar a sorte pescando.";
        const fishPageIdx = dlg.pages.findIndex((p) => p?.id === "page_fish");
        const fishPage = {
          id: "page_fish",
          speaker: "Rei Pescador",
          title: "Guardião das Águas",
          text: fishText,
          options: [
            { text: "Voltar", action: "goto_page", target: "page_intro" },
            { text: "Entendido", action: "close" }
          ]
        };
        if (fishPageIdx >= 0) dlg.pages[fishPageIdx] = fishPage;
        else dlg.pages.push(fishPage);

        const intro = dlg.pages.find((p) => p?.id === "page_intro");
        if (intro && Array.isArray(intro.options)) {
          const hasFishOpt = intro.options.some((o) => o?.target === "page_fish");
          if (!hasFishOpt) {
            intro.options.unshift({ text: "Como funciona a pesca?", action: "goto_page", target: "page_fish" });
          }
        }
        await client.execute({
          sql: "UPDATE npcs SET dialogue_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'rei_pescador'",
          args: [JSON.stringify(dlg)]
        });
      }

      // 4. Tomira: adicionar Chave de Baú (key_bau) pelo preço médio de itens raros (2200 Coroas)
      const tomRes = await client.execute("SELECT shop_items FROM npcs WHERE id = 'tomira'");
      if (tomRes.rows.length > 0) {
        let shop = [];
        try { shop = JSON.parse(tomRes.rows[0].shop_items || "[]"); } catch {}
        if (!Array.isArray(shop)) shop = [];
        const existingIdx = shop.findIndex((it) => String(it?.itemId || "") === "key_bau");
        const keyEntry = {
          itemId: "key_bau",
          price: 2200,
          name: "Chave de Baú",
          icon_url: "/assets/icons/witcher3/icon_tw3_llave_001.png",
          description: "Abre 1 Baú de Tesouro encontrado pelos mapas do Continente.",
          rarity: "uncommon",
          stat_bonus: "{}",
          equip_slot: "none",
          type: "consumable",
          value: 2200
        };
        if (existingIdx >= 0) shop[existingIdx] = keyEntry;
        else shop.push(keyEntry);

        await client.execute({
          sql: "UPDATE npcs SET shop_items = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'tomira'",
          args: [JSON.stringify(shop)]
        });
      }

      console.log("[Migration 040_pomar_stores_vesemir_cap5_and_cow_event] Concluída com sucesso.");
    }
  },
  {
    version: "041_map_portals_hazards_aeschna",
    description: "Portais bidirecionais em Undvik, Boss Aeschna em (9,10) nas Dunas de Ofieri, 17 poças de gosma em Callejan e 3 espelhos invisíveis + portal de retorno em Casa das Lágrimas.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 041] Backup aviso:", e.message));

      const clearCollisionTiles = (collisions, tiles, mapW = 43, mapH = 24) => {
        if (!Array.isArray(collisions)) return [];
        const tileSet = new Set(tiles.map(([tx, ty]) => `${tx},${ty}`));
        return collisions.filter((c) => {
          if (!c) return false;
          const isPx = Number(c.w || c.width) >= 32 || Number(c.x) >= mapW || Number(c.y) >= mapH;
          const x0 = isPx ? Math.floor(Number(c.x) / 32) : Math.floor(Number(c.x));
          const y0 = isPx ? Math.floor(Number(c.y) / 32) : Math.floor(Number(c.y));
          const cw = Math.max(1, Math.ceil((isPx ? Number(c.w || c.width || 32) : Number(c.w || 1) * 32) / 32));
          const ch = Math.max(1, Math.ceil((isPx ? Number(c.h || c.height || 32) : Number(c.h || 1) * 32) / 32));
          for (let dx = 0; dx < cw; dx++) {
            for (let dy = 0; dy < ch; dy++) {
              if (tileSet.has(`${x0 + dx},${y0 + dy}`)) return false;
            }
          }
          return true;
        });
      };

      // 1. Undvik (undvik_skellige): portais bidirecionais (33,11)->(38,7) e (37,6)->(32,11)
      const undRes = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'undvik_skellige'");
      if (undRes.rows.length > 0) {
        const patchUndvik = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          const w = Number(d.width) || 43, h = Number(d.height) || 24;
          d.collisions = clearCollisionTiles(d.collisions, [[33, 11], [38, 7], [37, 6], [32, 11]], w, h);
          const evs = Array.isArray(d.events) ? d.events.filter((e) => e?.id !== "ev_undvik_p1" && e?.id !== "ev_undvik_p2") : [];
          evs.push(
            { id: "ev_undvik_p1", name: "Portal (33,11)", x: 33, y: 11, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: "undvik_skellige", x: 38, y: 7 }] },
            { id: "ev_undvik_p2", name: "Portal Retorno (37,6)", x: 37, y: 6, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: "undvik_skellige", x: 32, y: 11 }] }
          );
          d.events = evs;
          return JSON.stringify(d);
        };
        const r = undRes.rows[0];
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'undvik_skellige'",
          args: [patchUndvik(r.published_data), patchUndvik(r.draft_data)]
        });
      }

      // 2. Dunas da Costa de Ofieri (dunas_da_costa_de_ofieri): Boss aeschna em (9, 10)
      const dunasRes = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'dunas_da_costa_de_ofieri'");
      if (dunasRes.rows.length > 0) {
        const patchDunas = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          const w = Number(d.width) || 43, h = Number(d.height) || 24;
          d.collisions = clearCollisionTiles(d.collisions, [[9, 10]], w, h);
          if (!Array.isArray(d.spawns)) d.spawns = [];
          const otherSpawns = d.spawns.filter((s) => String(s?.monsterId || "").toLowerCase() !== "aeschna");
          const prevAeschna = d.spawns.find((s) => String(s?.monsterId || "").toLowerCase() === "aeschna");
          const respawn = Math.min(600, Math.max(180, Number(prevAeschna?.respawnTime || 533)));
          otherSpawns.push({
            ...(prevAeschna || { id: "spawn_dunas_ofieri_boss1", monsterId: "aeschna", count: 1, moveMode: "roam", roamRadius: 2, radius: 2, behavior: "passive" }),
            tileX: 9,
            tileY: 10,
            x: 9,
            y: 10,
            respawnTime: respawn
          });
          d.spawns = otherSpawns;
          return JSON.stringify(d);
        };
        const r = dunasRes.rows[0];
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'dunas_da_costa_de_ofieri'",
          args: [patchDunas(r.published_data), patchDunas(r.draft_data)]
        });
      }

      // 3. Callejan (dlc_callejan): 17 tiles de gosma paralisante de 5s
      const SLIME_TILES_CALLEJAN = [
        [7, 10], [7, 11], [7, 13], [9, 15], [10, 16], [12, 7],
        [16, 13], [17, 13], [24, 13], [25, 13], [26, 13], [29, 17],
        [31, 16], [34, 13], [34, 10], [32, 9], [33, 9]
      ];
      const calRes = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'dlc_callejan'");
      if (calRes.rows.length > 0) {
        const patchCallejan = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          d.slimeTiles = SLIME_TILES_CALLEJAN.map(([x, y]) => ({ x, y }));
          return JSON.stringify(d);
        };
        const r = calRes.rows[0];
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'dlc_callejan'",
          args: [patchCallejan(r.published_data), patchCallejan(r.draft_data)]
        });
      }

      // 4. Casa das Lágrimas (dlc_casa_das_lagrimas): 3 espelhos invisíveis + portal de retorno em (22, 3)
      const casaRes = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'dlc_casa_das_lagrimas'");
      if (casaRes.rows.length > 0) {
        const MIRROR_TARGETS = [{ x: 19, y: 8 }, { x: 19, y: 7 }, { x: 21, y: 6 }, { x: 22, y: 5 }];
        const patchCasa = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          const w = Number(d.width) || 43, h = Number(d.height) || 24;
          d.collisions = clearCollisionTiles(d.collisions, [[19, 8], [19, 7], [21, 6], [22, 5], [22, 3], [5, 7]], w, h);
          const evs = Array.isArray(d.events)
            ? d.events.filter((e) => !String(e?.id || "").startsWith("ev_casa_mirror_") && e?.id !== "ev_casa_return_portal")
            : [];
          evs.push(
            { id: "ev_casa_mirror_1", name: "Espelho Oculto (4,16)", x: 4, y: 16, width: 1, height: 1, trigger: 1, invisible: true, actions: [{ type: "mirror_random_teleport", targets: MIRROR_TARGETS }] },
            { id: "ev_casa_mirror_2", name: "Espelho Oculto (8,4)", x: 8, y: 4, width: 1, height: 1, trigger: 1, invisible: true, actions: [{ type: "mirror_random_teleport", targets: MIRROR_TARGETS }] },
            { id: "ev_casa_mirror_3", name: "Espelho Oculto (41,15)", x: 41, y: 15, width: 1, height: 1, trigger: 1, invisible: true, actions: [{ type: "mirror_random_teleport", targets: MIRROR_TARGETS }] },
            { id: "ev_casa_return_portal", name: "Portal de Retorno (22,3)", x: 22, y: 3, width: 1, height: 1, trigger: 1, actions: [{ type: "teleport", mapId: "dlc_casa_das_lagrimas", x: 5, y: 7 }] }
          );
          d.events = evs;
          return JSON.stringify(d);
        };
        const r = casaRes.rows[0];
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'dlc_casa_das_lagrimas'",
          args: [patchCasa(r.published_data), patchCasa(r.draft_data)]
        });
      }

      console.log("[Migration 041_map_portals_hazards_aeschna] Concluída com sucesso.");
    }
  },
  {
    version: "042_hym_slorvag_and_junior_event",
    description: "Registra Udalryk, Nocnica (Mini Boss) e Filho da Puta Júnior em monsters e configura a mecânica do Hym em Slorvag.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 042] Backup aviso:", e.message));

      // 1. Cadastrar Udalryk (aliado protegido em Slorvag: 5 golpes da Nocnica Mini Boss = 760 * 5 = 3800 HP)
      await client.execute({
        sql: `INSERT OR REPLACE INTO monsters
          (id, code, name, type, max_hp, attack_power, magic_attack, defense, magic_defense, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, frame_w, frame_h, scale, is_boss, tier, respawn_sec, level)
          VALUES ('udalryk', 'udalryk', 'Udalryk', 'human', 3800, 0, 0, 0, 0, 0, 0, 0, 9999, 0, 'Udalryk', 'passive', 256, 256, 0.24, 0, 'normal', 999999, 98)`
      });

      // 2. Cadastrar Nocnica (Mini Boss) vinculada ao Hym em Slorvag
      await client.execute({
        sql: `INSERT OR REPLACE INTO monsters
          (id, code, name, type, max_hp, attack_power, magic_attack, defense, magic_defense, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, frame_w, frame_h, scale, is_boss, tier, respawn_sec, level)
          VALUES ('nocnica_hym_miniboss', 'nocnica_hym_miniboss', 'Nocnica (Mini Boss)', 'specter', 26000, 760, 980, 220, 240, 135, 360, 72, 1150, 12000, 'nocnicanova', 'passive', 256, 256, 0.3164, 1, 'miniboss', 999999, 98)`
      });

      // 3. Cadastrar Filho da Puta Júnior (evento global a cada 30 min)
      await client.execute({
        sql: `INSERT OR REPLACE INTO monsters
          (id, code, name, type, max_hp, attack_power, magic_attack, defense, magic_defense, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, frame_w, frame_h, scale, is_boss, tier, respawn_sec, level)
          VALUES ('filho_da_puta_junior', 'filho_da_puta_junior', 'Filho da Puta Júnior', 'human', 50000, 0, 0, 60, 60, 110, 0, 0, 9999, 0, 'filhodaputajunior', 'passive', 256, 256, 0.25, 1, 'boss', 0, 100)`
      });

      // 4. Atualizar Slorvag com 2 Udalryks em (14,4) e (27,5) + 4 Nocnicas (Mini Boss) em (11,3), (11,8), (31,8), (30,3)
      const slorRes = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'slorvag'");
      if (slorRes.rows.length > 0) {
        const clearTiles = [
          [14, 4], [27, 5], [11, 3], [11, 8], [31, 8], [30, 3],
          [12, 3], [13, 3], [13, 4], [12, 4], [11, 4], [11, 5], [11, 6], [11, 7], [12, 7], [13, 5], [14, 5],
          [28, 5], [29, 5], [30, 4], [30, 5], [29, 3], [28, 3], [27, 3], [27, 4], [31, 7], [31, 6], [30, 8], [29, 8], [28, 8], [27, 7], [27, 6]
        ];
        const tileSet = new Set(clearTiles.map(([x, y]) => `${x},${y}`));

        const patchSlorvag = (raw) => {
          if (!raw) return raw;
          let d = {};
          try { d = JSON.parse(raw); } catch { return raw; }
          const w = Number(d.width) || 43, h = Number(d.height) || 24;
          if (Array.isArray(d.collisions)) {
            d.collisions = d.collisions.filter((c) => {
              if (!c) return false;
              const isPx = Number(c.w || c.width) >= 32 || Number(c.x) >= w || Number(c.y) >= h;
              const x0 = isPx ? Math.floor(Number(c.x) / 32) : Math.floor(Number(c.x));
              const y0 = isPx ? Math.floor(Number(c.y) / 32) : Math.floor(Number(c.y));
              const cw = Math.max(1, Math.ceil((isPx ? Number(c.w || c.width || 32) : Number(c.w || 1) * 32) / 32));
              const ch = Math.max(1, Math.ceil((isPx ? Number(c.h || c.height || 32) : Number(c.h || 1) * 32) / 32));
              for (let dx = 0; dx < cw; dx++) {
                for (let dy = 0; dy < ch; dy++) {
                  if (tileSet.has(`${x0 + dx},${y0 + dy}`)) return false;
                }
              }
              return true;
            });
          }
          if (!Array.isArray(d.spawns)) d.spawns = [];
          d.spawns = d.spawns.filter((s) => {
            const sid = String(s?.id || "");
            const mid = String(s?.monsterId || "");
            return !sid.startsWith("spawn_slorvag_udalryk_")
              && !sid.startsWith("spawn_slorvag_nocnica_hym_")
              && mid !== "udalryk"
              && mid !== "nocnica_hym_miniboss";
          });
          d.spawns.push(
            { id: "spawn_slorvag_udalryk_1", monsterId: "udalryk", tileX: 14, tileY: 4, x: 14, y: 4, count: 1, moveMode: "stationary", stationary: true, pinned: true, behavior: "passive", respawnTime: 999999 },
            { id: "spawn_slorvag_udalryk_2", monsterId: "udalryk", tileX: 27, tileY: 5, x: 27, y: 5, count: 1, moveMode: "stationary", stationary: true, pinned: true, behavior: "passive", respawnTime: 999999 },
            { id: "spawn_slorvag_nocnica_hym_1", monsterId: "nocnica_hym_miniboss", tileX: 11, tileY: 3, x: 11, y: 3, count: 1, moveMode: "stationary", behavior: "passive", respawnTime: 999999, sprite: "nocnicanova" },
            { id: "spawn_slorvag_nocnica_hym_2", monsterId: "nocnica_hym_miniboss", tileX: 11, tileY: 8, x: 11, y: 8, count: 1, moveMode: "stationary", behavior: "passive", respawnTime: 999999, sprite: "nocnicanova" },
            { id: "spawn_slorvag_nocnica_hym_3", monsterId: "nocnica_hym_miniboss", tileX: 31, tileY: 8, x: 31, y: 8, count: 1, moveMode: "stationary", behavior: "passive", respawnTime: 999999, sprite: "nocnicanova" },
            { id: "spawn_slorvag_nocnica_hym_4", monsterId: "nocnica_hym_miniboss", tileX: 30, tileY: 3, x: 30, y: 3, count: 1, moveMode: "stationary", behavior: "passive", respawnTime: 999999, sprite: "nocnicanova" }
          );
          return JSON.stringify(d);
        };

        const r = slorRes.rows[0];
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'slorvag'",
          args: [patchSlorvag(r.published_data), patchSlorvag(r.draft_data)]
        });
      }

      console.log("[Migration 042_hym_slorvag_and_junior_event] Concluída com sucesso.");
    }
  },
  {
    version: "043_adm_test_arena_map",
    description: "Clona arena_do_torneio_de_beauclair para arena_de_testes_adm (exclusivo ADM, isTestOnly=true).",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 043] Backup aviso:", e.message));
      const srcRes = await client.execute({
        sql: "SELECT * FROM maps WHERE id = ?",
        args: ["arena_do_torneio_de_beauclair"]
      });
      if (!srcRes.rows || srcRes.rows.length === 0) {
        console.warn("[Migration 043_adm_test_arena_map] Mapa fonte arena_do_torneio_de_beauclair não encontrado.");
        return;
      }
      const src = srcRes.rows[0];
      let srcData = {};
      try { srcData = JSON.parse(src.published_data || src.draft_data || "{}"); } catch {}

      const playerSpawn = srcData.playerSpawn && Number.isFinite(Number(srcData.playerSpawn.x))
        ? { ...srcData.playerSpawn }
        : { x: Number(src.spawn_x || 176), y: Number(src.spawn_y || 240), tileX: 5, tileY: 7 };

      const safeZones = Array.isArray(srcData.safeZones) && srcData.safeZones.length > 0
        ? srcData.safeZones
        : [{
            id: "sz_adm_spawn",
            name: "Safe Zone ADM",
            x: Math.max(0, Number(playerSpawn.x || 176) - 64),
            y: Math.max(0, Number(playerSpawn.y || 240) - 64),
            width: 128,
            height: 128,
            shape: "rect"
          }];

      const exitEvent = {
        id: "evt_adm_arena_exit_taverna",
        name: "Voltar à Taverna",
        type: "teleport",
        x: 96,
        y: 224,
        tileX: 3,
        tileY: 7,
        width: 32,
        height: 32,
        targetMapId: "taverna",
        targetX: 608,
        targetY: 512,
        targetTileX: 19,
        targetTileY: 16,
        promptText: "Retornar à Taverna?"
      };

      const cloneData = {
        ...srcData,
        id: "arena_de_testes_adm",
        name: "Arena de Testes (ADM)",
        isTestOnly: true,
        isInstanceTemplate: false,
        isHuntEventMap: false,
        playerSpawn,
        safeZones,
        spawns: [],
        npcs: [],
        chests: [],
        chestZones: [],
        fishingSpots: [],
        miningNodes: [],
        huntSpawnTiles: [],
        events: [exitEvent],
        collisions: Array.isArray(srcData.collisions) ? srcData.collisions : []
      };
      const jsonStr = JSON.stringify(cloneData);

      await client.execute({
        sql: `INSERT INTO maps
          (id, name, width, height, spawn_x, spawn_y, ambient_theme, draft_data, published_data, version, is_test_only, updated_at, is_default_spawn, bgm_url, map_scale)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, CURRENT_TIMESTAMP, 0, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            width = excluded.width,
            height = excluded.height,
            spawn_x = excluded.spawn_x,
            spawn_y = excluded.spawn_y,
            ambient_theme = excluded.ambient_theme,
            draft_data = excluded.draft_data,
            published_data = excluded.published_data,
            is_test_only = 1,
            bgm_url = excluded.bgm_url,
            map_scale = excluded.map_scale,
            updated_at = CURRENT_TIMESTAMP`,
        args: [
          "arena_de_testes_adm",
          "Arena de Testes (ADM)",
          Number(src.width || 1376),
          Number(src.height || 768),
          Number(playerSpawn.x || src.spawn_x || 176),
          Number(playerSpawn.y || src.spawn_y || 240),
          src.ambient_theme || "toussaint_arena",
          jsonStr,
          jsonStr,
          src.bgm_url || "/assets/audio/bgm/bgmcapitulo3.ogg",
          Number(src.map_scale || 1.35)
        ]
      });
      console.log("[Migration 043_adm_test_arena_map] Mapa arena_de_testes_adm criado/atualizado com sucesso.");
    }
  },
  {
    version: "044_lugos_pvp_coliseum_and_rankings",
    description: "Cadastra Lugos Louco (15,21 Pomar Branco), Passe de Batalha, mapa arena_pvp_beauclair e tabelas pvp_pass_purchases / pvp_coliseum_stats.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 044] Backup aviso:", e.message));

      // 1. Cadastrar NPC Lugos Louco
      const lugosDialogue = {
        startPage: "page_intro",
        pages: [
          {
            id: "page_intro",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "Aço, sangue e honra de Skellige! O que traz você diante de Lugos Louco, forasteiro?",
            options: [
              { text: "Quem é você?", nextPage: "page_who" },
              { text: "Como faço para desafiar outro jogador para um PVP?", nextPage: "page_how_pvp" },
              { text: "Ver Salas / Criar Sala de PVP", action: "open_lugos_pvp_rooms" },
              { text: "Quero Comprar Passe de Batalha", nextPage: "page_pass" },
              { text: "Quero ver o Ranking de Personagens", nextPage: "page_rank_chars" },
              { text: "Quero ver o Ranking de PVP", nextPage: "page_rank_pvp" },
              { text: "Quero ver o Ranking de PVE", nextPage: "page_rank_pve" },
              { text: "Sair", action: "close" }
            ]
          },
          {
            id: "page_who",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "Lugos Louco, Jarl de Faroe! Filho de Skellige, senhor destas terras e homem que não deve explicações a qualquer estrangeiro. Alguns me chamam de louco, outros de cruel... pouco me importa. Enquanto houver sangue nas veias dos meus guerreiros, haverá aço cruzando aço sob meu comando. Agora diga, forasteiro: veio prestar respeito ou está procurando alguém que lhe ensine a lutar?",
            options: [{ text: "Voltar", nextPage: "page_intro" }]
          },
          {
            id: "page_how_pvp",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "HA! Finalmente alguém interessado em resolver suas diferenças com aço, e não com palavras! Escolha um jogador e envie-lhe um convite para um duelo individual. Se ele aceitar, ambos serão levados para uma arena reservada em Beauclair, onde ninguém poderá interferir na batalha. Terão cinco minutos para provar quem é o melhor. Mas preste atenção: o tempo só começa quando o primeiro golpe acertar seu adversário! Não haverá troca de combatentes, poções ou consumíveis. Se alguém se render, perder toda a vitalidade ou terminar o tempo com menos vida, será declarado derrotado. E não se preocupe, depois do combate ambos retornarão ao Pomar Branco. Que vença o mais forte!",
            options: [{ text: "Voltar", nextPage: "page_intro" }]
          },
          {
            id: "page_pass",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "Ah, o Passe de Batalha! Até mesmo os guerreiros mais ambiciosos precisam de recompensas para continuar afiando suas lâminas. Aqui você poderá adquirir seu passe e acompanhar sua progressão, desbloqueando recompensas conforme conquista experiência e completa os desafios da temporada. Não espere que os prêmios caiam do céu, forasteiro. Em Skellige, conquista-se tudo com esforço!",
            options: [
              { text: "Comprar Passe de Batalha (150 Coroas)", action: "open_lugos_battle_pass" },
              { text: "Voltar", nextPage: "page_intro" }
            ]
          },
          {
            id: "page_rank_chars",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "Quer descobrir quais guerreiros estão no topo da cadeia alimentar? Muito bem! Consulte o Ranking de Personagens e veja quem alcançou maior destaque entre os combatentes. Ali estão os nomes daqueles que construíram sua reputação através de suas conquistas e evolução. Estude seus nomes, forasteiro. Talvez um dia o seu também esteja gravado entre eles!",
            options: [
              { text: "Abrir Ranking de Personagens", action: "open_ranking_characters" },
              { text: "Voltar", nextPage: "page_intro" }
            ]
          },
          {
            id: "page_rank_pvp",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "HA! Agora estamos falando de verdadeiros guerreiros! No Ranking de PVP você encontrará aqueles que não temem enfrentar outros combatentes. Vitórias, derrotas e conquistas determinam quem merece ocupar os primeiros lugares. Não adianta contar histórias sobre suas façanhas nas tavernas: aqui, somente seus resultados falam por você. Quer seu nome no topo? Então vá lutar!",
            options: [
              { text: "Abrir Ranking de PVP", action: "open_ranking_pvp" },
              { text: "Voltar", nextPage: "page_intro" }
            ]
          },
          {
            id: "page_rank_pve",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "Nem toda batalha exige enfrentar outro homem, forasteiro. Alguns preferem caçar monstros, enfrentar criaturas amaldiçoadas e sobreviver aos horrores que espreitam nas terras selvagens. No Ranking de PVE você encontrará os caçadores que mais se destacaram em suas jornadas contra as criaturas deste mundo. Uma boa maneira de descobrir quem realmente merece ser chamado de matador de monstros!",
            options: [
              { text: "Abrir Ranking de PVE", action: "open_ranking_pve" },
              { text: "Voltar", nextPage: "page_intro" }
            ]
          }
        ]
      };

      await client.execute({
        sql: `INSERT OR REPLACE INTO npcs
          (id, name, title, sprite, scale, facing, avatar_url, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items, quest_ids, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 'dialogue', 'fixed', ?, '[]', '[]', CURRENT_TIMESTAMP)`,
        args: [
          "lugos_louco",
          "Lugos Louco",
          "Jarl de Faroe — Coliseu PVP",
          "lugosmaluco",
          0.24,
          "down",
          "/sprites_padronizados/lugosmaluco.png",
          64,
          JSON.stringify(lugosDialogue)
        ]
      });

      // 2. Posicionar Lugos Louco parado em (15, 21) de pomarbranco e liberar arredores
      const pomarRes = await client.execute({ sql: "SELECT published_data, draft_data FROM maps WHERE id = 'pomarbranco'" });
      if (pomarRes.rows?.length > 0) {
        const freeTiles = new Set(["15,21", "14,21", "16,21", "15,20", "15,22"]);
        const patchPomar = (rawStr) => {
          let data = {};
          try { data = JSON.parse(rawStr || "{}"); } catch { return rawStr; }
          const spawns = Array.isArray(data.spawns) ? data.spawns.filter((s) => s && s.npcId !== "lugos_louco") : [];
          spawns.push({
            id: "spawn_npc_lugos_louco",
            type: "npc",
            npcId: "lugos_louco",
            name: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            sprite: "lugosmaluco",
            scale: 0.24,
            tileX: 15,
            tileY: 21,
            x: 15,
            y: 21,
            facing: "down",
            behavior: "fixed",
            movement: "fixed",
            stationary: true,
            wanderRadius: 0
          });
          data.spawns = spawns;
          if (Array.isArray(data.collisions)) {
            data.collisions = data.collisions.filter((c) => {
              const cx = Number(c.tileX ?? c.x);
              const cy = Number(c.tileY ?? c.y);
              if (Number(c.width || c.w || 1) <= 2 && Number(c.height || c.h || 1) <= 2 && cx < 120 && cy < 120) {
                return !freeTiles.has(`${cx},${cy}`);
              }
              return true;
            });
          }
          return JSON.stringify(data);
        };
        const row = pomarRes.rows[0];
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'pomarbranco'",
          args: [patchPomar(row.published_data), patchPomar(row.draft_data)]
        });
      }

      // 3. Cadastrar Item passe_batalha_pvp (150 Coroas)
      await client.execute({
        sql: `INSERT OR REPLACE INTO items
          (id, code, name, type, description, value, icon, rarity, max_stack, tradeable, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'active')`,
        args: [
          "passe_batalha_pvp",
          "passe_batalha_pvp",
          "Passe de Batalha",
          "key",
          "Passe oficial do Coliseu de Beauclair. Necessário para criar ou entrar em salas de duelo PVP 1v1 com Lugos Louco.",
          150,
          "scroll",
          "rare",
          99
        ]
      });

      // 4. Clonar arena_do_torneio_de_beauclair -> arena_pvp_beauclair
      const srcRes = await client.execute({
        sql: "SELECT * FROM maps WHERE id = ?",
        args: ["arena_do_torneio_de_beauclair"]
      });
      if (srcRes.rows?.length > 0) {
        const src = srcRes.rows[0];
        let srcData = {};
        try { srcData = JSON.parse(src.published_data || src.draft_data || "{}"); } catch {}
        const arenaData = {
          ...srcData,
          id: "arena_pvp_beauclair",
          name: "Coliseu de Beauclair (PVP 1v1)",
          isTestOnly: true,
          isPvpArenaTemplate: true,
          isInstanceTemplate: true,
          isHuntEventMap: false,
          playerSpawn: { x: 256, y: 384, tileX: 8, tileY: 12 },
          safeZones: [],
          spawns: [],
          npcs: [],
          chests: [],
          chestZones: [],
          fishingSpots: [],
          miningNodes: [],
          huntSpawnTiles: [],
          events: [],
          collisions: Array.isArray(srcData.collisions) ? srcData.collisions : []
        };
        const arenaJson = JSON.stringify(arenaData);
        await client.execute({
          sql: `INSERT INTO maps
            (id, name, width, height, spawn_x, spawn_y, ambient_theme, draft_data, published_data, version, is_test_only, updated_at, is_default_spawn, bgm_url, map_scale)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, CURRENT_TIMESTAMP, 0, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              width = excluded.width,
              height = excluded.height,
              spawn_x = excluded.spawn_x,
              spawn_y = excluded.spawn_y,
              ambient_theme = excluded.ambient_theme,
              draft_data = excluded.draft_data,
              published_data = excluded.published_data,
              is_test_only = 1,
              bgm_url = excluded.bgm_url,
              map_scale = excluded.map_scale,
              updated_at = CURRENT_TIMESTAMP`,
          args: [
            "arena_pvp_beauclair",
            "Coliseu de Beauclair (PVP 1v1)",
            Number(src.width || 1376),
            Number(src.height || 768),
            256,
            384,
            src.ambient_theme || "toussaint_arena",
            arenaJson,
            arenaJson,
            src.bgm_url || "/assets/audio/bgm/bgmcapitulo3.ogg",
            Number(src.map_scale || 1.35)
          ]
        });
      }

      // 5. Tabelas persistentes: pvp_pass_purchases e pvp_coliseum_stats
      await client.execute(`
        CREATE TABLE IF NOT EXISTS pvp_pass_purchases (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id TEXT NOT NULL,
          brt_day TEXT NOT NULL,
          quantity INTEGER DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await client.execute("CREATE INDEX IF NOT EXISTS idx_pvp_pass_user_day ON pvp_pass_purchases(user_id, brt_day)");

      await client.execute(`
        CREATE TABLE IF NOT EXISTS pvp_coliseum_stats (
          user_id TEXT PRIMARY KEY,
          username TEXT NOT NULL,
          wins INTEGER DEFAULT 0,
          losses INTEGER DEFAULT 0,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      console.log("[Migration 044_lugos_pvp_coliseum_and_rankings] Concluída com sucesso.");
    }
  },
  {
    version: "045_fixes_cows_chorabash_lugos_gwent_taverna",
    description: "Reduz escala da vaca, garante drop de carne, remove portais visuais excessivos da taverna, corrige descrição de 50 cartas Gwent e action goto_page do Lugos.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 045] Backup aviso:", e.message));

      // 1. Vaca menor (~35% menor: 0.2461 -> 0.16), 100% passiva e dropando Carne (food_carne)
      await client.execute("UPDATE monsters SET scale = 0.16, behavior = 'passive' WHERE id = 'vaca' OR code = 'vaca'");
      await client.execute(`
        INSERT OR REPLACE INTO loot_tables (id, monster_id, item_id, drop_chance_percent, min_quantity, max_quantity)
        VALUES ('lt_vaca_4_food_carne', 'vaca', 'food_carne', 90, 1, 2)
      `);

      // 2. Taverna: remove os 25 portais visuais mantendo 100% das colisões atrás do palanque
      const tavRes = await client.execute("SELECT published_data, draft_data FROM maps WHERE id = 'taverna'");
      if (tavRes.rows?.length > 0) {
        const cleanTavPortals = (raw) => {
          let d = {};
          try { d = JSON.parse(raw || "{}"); } catch { return raw; }
          d.portals = [];
          return JSON.stringify(d);
        };
        const row = tavRes.rows[0];
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'taverna'",
          args: [cleanTavPortals(row.published_data), cleanTavPortals(row.draft_data)]
        });
      }

      // 3. Cartas de Gwent: corrige "5 unidades" -> "50 unidades" (alinhado com Gaunter O'Dimm >= 50)
      const gwentRows = (await client.execute("SELECT id, description FROM items WHERE id LIKE 'gwent_%'")).rows || [];
      for (const g of gwentRows) {
        const desc = String(g.description || "")
          .replace(/Junte\s+5\s+unidades/gi, "Junte 50 unidades")
          .replace(/Junte\s+5\s+cartas/gi, "Junte 50 cartas");
        if (desc !== g.description) {
          await client.execute({ sql: "UPDATE items SET description = ? WHERE id = ?", args: [desc, g.id] });
        }
      }

      // 4. Lugos Louco: garante action: "goto_page" + targetPage em todas as páginas de diálogo
      const lugosRes = await client.execute("SELECT dialogue_data FROM npcs WHERE id = 'lugos_louco'");
      if (lugosRes.rows?.length > 0) {
        try {
          const dlg = JSON.parse(lugosRes.rows[0].dialogue_data || "{}");
          if (Array.isArray(dlg.pages)) {
            for (const pg of dlg.pages) {
              if (!Array.isArray(pg.options)) continue;
              for (const opt of pg.options) {
                if (opt.nextPage && !opt.action) {
                  opt.action = "goto_page";
                  opt.targetPage = opt.nextPage;
                }
              }
            }
            await client.execute({
              sql: "UPDATE npcs SET dialogue_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'lugos_louco'",
              args: [JSON.stringify(dlg)]
            });
          }
        } catch {}
      }

      console.log("[Migration 045_fixes_cows_chorabash_lugos_gwent_taverna] Concluída com sucesso.");
    }
  },
  {
    version: "046_clean_hero_vfx_and_slot1",
    description: "Substitui combos exagerados de Slot 1 por golpes únicos limpos e corrige animações incoerentes/inválidas de Geralt, Iorveth, Saskia e Vivienne.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 046] Backup aviso:", e.message));

      const updates = [
        // Slot 1 limpos (sem sword-combo / quickdraw-slash / rapier-flurry)
        ["geralt_1", "pvfx:melee/dagger-slash"],
        ["eskel_1", "pvfx:melee/dagger-slash"],
        ["ciri_1", "pvfx:melee/dagger-slash"],
        ["cerys_1", "pvfx:melee/dagger-slash"],
        ["saskia_1", "pvfx:melee/dagger-slash"],
        ["olgierd_1", "pvfx:melee/dagger-slash"],
        ["vlodimir_1", "pvfx:melee/spear-thrust"],
        ["vivienne_1", "pvfx:wind/wind-blade"],
        // Geralt Aard
        ["geralt_3", "pvfx:wind/shock-cone"],
        // Iorveth flechas, marca e chuva verde
        ["iorveth_1", "pvfx:projectiles/arrow-flight"],
        ["iorveth_2", "pvfx:projectiles/arrow-flight"],
        ["iorveth_3", "pvfx:projectiles/arrow-flight"],
        ["iorveth_6", "pvfx:status/target-mark"],
        ["iorveth_7", "pvfx:nature/leaf-storm"],
        ["iorveth_8", "pvfx:projectiles/holy-lance-flight"],
        // Saskia & Vivienne chaves inválidas corrigidas
        ["saskia_2", "pvfx:fire/fire-breath"],
        ["saskia_7", "pvfx:fire/meteor-strike"],
        ["vivienne_4", "pvfx:status/charm-hearts"],
        ["vivienne_5", "pvfx:holy/holy-cast"],
        ["vivienne_8", "pvfx:wind/tornado"]
      ];

      for (const [skillId, animId] of updates) {
        await client.execute({
          sql: "UPDATE skills SET animation_id = ? WHERE id = ?",
          args: [animId, skillId]
        });
      }

      console.log(`[Migration 046_clean_hero_vfx_and_slot1] ${updates.length} skills atualizadas com sucesso.`);
    }
  },
  {
    version: "047_quests_audit_and_integrity_fixes",
    description: "Corrige map_id de q_roche_05, q_roche_06, q_roche_08 e q_trevor_wraiths para alinhar com os spawns reais dos monstros.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 047] Backup aviso:", e.message));

      await client.execute({
        sql: "UPDATE game_quests SET map_id = ?, description = ? WHERE id = ?",
        args: ["ruinascarbonizadas", "Derrote 20 Carniçais nas Ruínas Carbonizadas e retorne até Vernon Roche.", "q_roche_05"]
      });
      await client.execute({
        sql: "UPDATE game_quests SET map_id = ?, description = ? WHERE id = ?",
        args: ["lindenvale", "Derrote 25 Carniçais Atrozes em Lindenvale e retorne até Vernon Roche.", "q_roche_06"]
      });
      await client.execute({
        sql: "UPDATE game_quests SET map_id = ?, description = ? WHERE id = ?",
        args: ["pantanoretorcido", "Derrote 25 Endriúgas no Pântano Retorcido e retorne até Vernon Roche.", "q_roche_08"]
      });
      await client.execute({
        sql: "UPDATE game_quests SET map_id = ? WHERE id = ?",
        args: ["ilhatarrafa", "q_trevor_wraiths"]
      });

      console.log("[Migration 047_quests_audit_and_integrity_fixes] 4 missões alinhadas com sucesso.");
    }
  },
  {
    version: "048_unified_painted_vfx_heroes_and_monsters",
    description: "Unifica todas as 208 skills dos 26 heróis e skills/special_behaviors de monstros ao pack pintado 30FPS_FA01 + animations/*.webp, preservando os 5 sprites Gemini customizados e flechas.",
    async up(client) {
      await runLocalSqliteBackup().catch((e) => console.warn("[Migration 048] Backup aviso:", e.message));

      // 1. Mapa curado 1-para-1 das 208 skills dos 26 heróis
      const heroMap = {
        cerys: ["anim_30FPS_FA01_01_Slash", "anim_30FPS_FA01_03_Punch", "anim_Howl", "anim_30FPS_FA01_08_Shield", "anim_SlashSpecial1", "anim_30FPS_FA01_09_Barrier", "anim_HitSpecial2", "anim_SlashSpecial3"],
        ciri: ["anim_30FPS_FA01_01_Slash", "anim_SlashPhoton", "anim_SlashSpecial2", "anim_30FPS_FA01_06_Shimmer", "anim_30FPS_FA01_10_Burst", "anim_30FPS_FA01_04_Buff", "anim_Sonic", "anim_Special3"],
        dandelion: ["anim_song", "anim_StateUp1", "anim_30FPS_FA01_05_Debuff", "anim_Wind2", "anim_Sonic", "anim_Recovery2", "anim_30FPS_FA01_02_Thrust", "anim_Holy3"],
        dettlaff: ["anim_Claw", "anim_Mist", "pvfx:custom/bat-swarm", "anim_Darkness3", "anim_ClawSpecial1", "anim_Absorb", "anim_Howl", "anim_ClawSpecial2"],
        dijkstra: ["anim_Stick", "anim_StateDown1", "anim_StateDark", "anim_StateChaos", "anim_Explosion1", "anim_30FPS_FA01_04_Buff", "anim_30FPS_FA01_08_Shield", "anim_StickSpecial3"],
        eskel: ["anim_30FPS_FA01_01_Slash", "anim_Fire1", "anim_Wind3", "anim_30FPS_FA01_08_Shield", "anim_Magic1", "anim_Recovery1", "anim_30FPS_FA01_09_Barrier", "anim_StateChaos"],
        filippa: ["anim_Light1", "pvfx:custom/arcane-owl", "anim_Magic2", "anim_Wind2", "pvfx:custom/arcane-owl", "anim_30FPS_FA01_09_Barrier", "anim_StateSilent", "anim_Light4"],
        fringilla: ["anim_Darkness1", "anim_Darkness2", "anim_StateDark", "anim_Mist", "pvfx:custom/shattering-mirror", "anim_Curse", "anim_Darkness4", "pvfx:custom/shattering-mirror"],
        geralt: ["anim_30FPS_FA01_01_Slash", "anim_Breath", "anim_Wind4", "anim_30FPS_FA01_08_Shield", "anim_Magic1", "anim_StateUp1", "anim_StateChaos", "anim_SlashSpecial3"],
        hjalmar: ["anim_30FPS_FA01_01_Slash", "anim_HitSpecial1", "pvfx:custom/throwing-axe", "anim_Earth3", "anim_SlashSpecial2", "anim_StateUp2", "anim_HitSpecial2", "anim_Earth5"],
        iorveth: ["pvfx:projectiles/arrow-flight", "pvfx:projectiles/arrow-flight", "anim_30FPS_FA01_02_Thrust", "anim_Wind2", "anim_Earth2", "anim_StateDown1", "anim_Pollen", "anim_Light3"],
        keira: ["anim_Thunder1", "anim_30FPS_FA01_10_Burst", "anim_Flash", "anim_30FPS_FA01_09_Barrier", "anim_Thunder3", "anim_Cure2", "anim_Mist", "anim_Thunder5"],
        lambert: ["pvfx:projectiles/arrow-flight", "anim_Explosion1", "anim_Wind3", "anim_30FPS_FA01_08_Shield", "anim_Magic1", "anim_StateParalys", "anim_Fire3", "anim_Ice5"],
        letho: ["anim_30FPS_FA01_02_Thrust", "anim_Darkness3", "anim_Earth4", "anim_30FPS_FA01_09_Barrier", "anim_Fire2", "anim_Recovery1", "anim_Curse", "anim_StateDeath"],
        morkvarg: ["anim_Claw", "anim_ClawSpecial1", "anim_Howl", "anim_HitSpecial1", "anim_ClawSpecial2", "anim_30FPS_FA01_04_Buff", "anim_SlashSpecial2", "anim_StateUp2"],
        olgierd: ["anim_30FPS_FA01_01_Slash", "anim_SlashFire", "anim_SlashIce", "anim_SlashThunder", "anim_SlashSpecial2", "anim_30FPS_FA01_09_Barrier", "anim_Earth3", "anim_SlashSpecial3"],
        priscilla: ["anim_song", "anim_Recovery3", "anim_Sonic", "anim_30FPS_FA01_06_Shimmer", "anim_Holy2", "anim_30FPS_FA01_08_Shield", "anim_StateSilent", "anim_Revival2"],
        regis: ["anim_StatePoison", "anim_Claw", "anim_30FPS_FA01_09_Barrier", "anim_Mist", "pvfx:custom/bat-swarm", "anim_Recovery2", "anim_Absorb", "anim_Darkness5"],
        saskia: ["anim_30FPS_FA01_01_Slash", "anim_Breath", "anim_SlashFire", "anim_Earth4", "anim_30FPS_FA01_08_Shield", "anim_Howl", "anim_Fire3", "anim_Explosion2"],
        shani: ["anim_30FPS_FA01_02_Thrust", "anim_30FPS_FA01_07_Cure", "anim_HitSpecial1", "anim_Cure3", "anim_StatePoison", "anim_Cure4", "anim_SlashSpecial1", "anim_Holy5"],
        syanna: ["anim_30FPS_FA01_02_Thrust", "anim_StatePoison", "pvfx:projectiles/poison-dart", "anim_Mist", "anim_SlashSpecial1", "anim_30FPS_FA01_06_Shimmer", "anim_Darkness3", "anim_Darkness5"],
        triss: ["anim_Fire1", "anim_HitFire", "anim_Breath", "anim_30FPS_FA01_08_Shield", "anim_Explosion2", "anim_Cure1", "anim_Fire2", "anim_Meteor"],
        vivienne: ["anim_Wind2", "anim_Wind3", "anim_Wind4", "anim_Pollen", "anim_Holy1", "anim_Light2", "anim_30FPS_FA01_09_Barrier", "anim_Wind5"],
        vlodimir: ["anim_30FPS_FA01_02_Thrust", "anim_Mist", "anim_StateDown2", "anim_30FPS_FA01_06_Shimmer", "anim_SlashPhoton", "anim_SlashSpecial1", "anim_Ice3", "anim_Darkness5"],
        yennefer: ["anim_Thunder1", "pvfx:custom/obsidian-raven", "anim_Curse", "anim_Magic2", "anim_30FPS_FA01_10_Burst", "anim_Darkness4", "anim_Absorb", "anim_Thunder5"],
        zoltan: ["anim_30FPS_FA01_01_Slash", "anim_HitSpecial2", "anim_Howl", "anim_HitSpecial1", "anim_SlashSpecial2", "anim_StateUp2", "pvfx:custom/throwing-axe", "anim_Earth5"]
      };

      for (const [heroId, anims] of Object.entries(heroMap)) {
        for (let i = 0; i < anims.length; i++) {
          await client.execute({
            sql: "UPDATE skills SET animation_id = ? WHERE hero_id = ? AND slot = ?",
            args: [anims[i], heroId, i + 1]
          });
        }
      }

      // 2. Zerar aoe_radius = 0 nas skills não-AoE especificadas
      for (const sid of ["iorveth_4", "iorveth_6", "saskia_5", "vivienne_4", "vivienne_5", "vivienne_7"]) {
        await client.execute({ sql: "UPDATE skills SET aoe_radius = 0 WHERE id = ?", args: [sid] });
      }

      // 3. Unificação & correção das skills de monstros e bosses (monsters.skills e special_behaviors)
      const monsterVfxMap = {
        "anim_Fire4": "anim_Fire3",
        "pvfx:custom/crow-swarm": "pvfx:custom/obsidian-raven",
        "pvfx:custom/shattered-mirror": "pvfx:custom/shattering-mirror",
        "pvfx:status/poison-cloud": "anim_StatePoison",
        "pvfx:ground/acid-puddle": "anim_StatePoison",
        "pvfx:proj/acid-spray": "anim_StatePoison",
        "pvfx:proj/venom-needles": "anim_StatePoison",
        "pvfx:ground/fungal-bloom": "anim_Pollen",
        "pvfx:ground/dark-pool": "anim_Darkness4",
        "pvfx:shadow/shadow-bolt": "anim_Darkness4",
        "pvfx:shadow/hypnotic-spiral": "anim_StateChaos",
        "pvfx:ground/ice-patch": "anim_Ice4",
        "pvfx:ice/ice-shatter": "anim_Ice4",
        "pvfx:ground/quicksand-vortex": "anim_Earth5",
        "pvfx:earth/stone-spikes": "anim_Earth5",
        "pvfx:impacts/ground-slam": "anim_Earth5",
        "pvfx:ground/fire-trail": "anim_Fire3",
        "pvfx:fire/fire-dash": "anim_Fire3",
        "pvfx:fire/ash-rings": "anim_Fire3",
        "pvfx:fire/dragon-breath-cone": "anim_Breath",
        "pvfx:explode/ember-feathers": "anim_Explosion1",
        "pvfx:shadow/blood-slash": "anim_ClawSpecial1",
        "pvfx:melee/quickdraw-slash": "anim_SlashSpecial2",
        "pvfx:melee/heavy-charge": "anim_SlashSpecial2",
        "pvfx:melee/shield-bash": "anim_30FPS_FA01_03_Punch",
        "pvfx:telegraphs/boss-roar-wave": "anim_Howl",
        "pvfx:arcane/rune-trap": "anim_Magic2",
        "pvfx:arcane/blink-dash": "anim_Mist",
        "pvfx:arcane/blink-out": "anim_Mist",
        "pvfx:lightning/arc-discharge": "anim_Thunder4",
        "pvfx:holy/judgment-beam": "anim_Holy5",
        "pvfx:holy/shield-bubble": "anim_30FPS_FA01_08_Shield",
        "pvfx:wind/wind-slash-wave": "anim_Wind4",
        "pvfx:water/geyser-eruption": "anim_Water3",
        "pvfx:water/abyssal-wave": "anim_Water5",
        "pvfx:proj/mud-glob": "anim_Earth2",
        "pvfx:proj/boomerang-head": "anim_SlashSpecial3"
      };

      const mapVfxVal = (v) => (typeof v === "string" && monsterVfxMap[v] ? monsterVfxMap[v] : v);
      const deepPatchObj = (node) => {
        if (Array.isArray(node)) return node.map(deepPatchObj);
        if (node && typeof node === "object") {
          const out = {};
          for (const [k, val] of Object.entries(node)) {
            if ((k === "vfx" || k === "vfx_anim" || k === "animation_id" || k === "vfx_key") && typeof val === "string") {
              out[k] = mapVfxVal(val);
            } else {
              out[k] = deepPatchObj(val);
            }
          }
          return out;
        }
        return node;
      };

      const monRows = (await client.execute("SELECT id, skills, special_behaviors FROM monsters")).rows || [];
      let monUpdated = 0;
      for (const m of monRows) {
        let changed = false;
        let nextSkills = m.skills;
        let nextSb = m.special_behaviors;
        if (m.skills) {
          try {
            const parsed = JSON.parse(m.skills);
            const patched = JSON.stringify(deepPatchObj(parsed));
            if (patched !== m.skills) { nextSkills = patched; changed = true; }
          } catch {}
        }
        if (m.special_behaviors) {
          try {
            const parsed = JSON.parse(m.special_behaviors);
            const patched = JSON.stringify(deepPatchObj(parsed));
            if (patched !== m.special_behaviors) { nextSb = patched; changed = true; }
          } catch {}
        }
        if (changed) {
          await client.execute({
            sql: "UPDATE monsters SET skills = ?, special_behaviors = ? WHERE id = ?",
            args: [nextSkills, nextSb, m.id]
          });
          monUpdated++;
        }
      }

      console.log(`[Migration 048_unified_painted_vfx_heroes_and_monsters] 208 skills e ${monUpdated} monstros atualizados.`);
    }
  },
  {
    version: "049_steel_slash_global_melee",
    description: "Substitui anim_30FPS_FA01_01_Slash por anim_steel_slash (aço neutro prateado sem azul) em todas as skills físicas de espada/machado.",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_049_steel_slash");
      const res = await client.execute({
        sql: `UPDATE skills
              SET animation_id = 'anim_steel_slash'
              WHERE animation_id = 'anim_30FPS_FA01_01_Slash'`,
        args: []
      });
      console.log(`[Migration 049_steel_slash_global_melee] ${res.rowsAffected ?? 0} skills atualizadas para anim_steel_slash.`);
    }
  },
  {
    version: "050_skill_vfx_overrides",
    description: "Adiciona coluna vfx_override na tabela skills para variações visuais individuais por skill/herói.",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_050_skill_vfx_overrides");
      const info = await client.execute("PRAGMA table_info(skills)");
      const cols = new Set(info.rows.map((r) => String(r.name)));
      if (!cols.has("vfx_override")) {
        await client.execute("ALTER TABLE skills ADD COLUMN vfx_override TEXT DEFAULT NULL");
        console.log("[Migration 050_skill_vfx_overrides] Coluna vfx_override adicionada em skills.");
      } else {
        console.log("[Migration 050_skill_vfx_overrides] Coluna vfx_override já existente.");
      }
    }
  },
  {
    version: "051_hattori_dialogue_clean",
    description: "Atualiza diálogo do Éibhear Hattori (hathori) removendo emojis/Reparar e expondo Forja e Sintetizar Equipamentos.",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_051_hattori_dialogue_clean");
      const cleanDialogue = {
        startPage: "page_intro",
        pages: [
          {
            id: "page_intro",
            speaker: "Éibhear Hattori",
            title: "Mestre Armeiro Élfico",
            avatar: "/sprites_padronizados/hathori.png",
            text: "Antes eu forjava lâminas dignas de reis élficos e bruxos em Novigrad... até os Cleavers me forçarem a fazer bolinhos de massa. Mas minha bigorna voltou a cantar! Precisa de aço ou prata que não quebre no primeiro golpe?",
            options: [
              { text: "Forja: Melhorar (+1 a +10) e Desmontar Equipamentos", action: "open_hattori_forge" },
              { text: "Sintetizar Equipamentos (Sacrificar item da mochila p/ herdar até 20% dos status)", action: "open_hattori_synth" },
              { text: "Ver Arsenal (Loja de Armas)", action: "open_shop" },
              { text: "Por que deixou de forjar em Novigrad?", action: "goto_page", target: "page_lore" },
              { text: "Até logo, Hattori.", action: "close" }
            ]
          },
          {
            id: "page_lore",
            speaker: "Éibhear Hattori",
            title: "Mestre Armeiro Élfico",
            avatar: "/sprites_padronizados/hathori.png",
            text: "Os sindicatos do submundo controlam o ferro e os contatos em Novigrad. Um elfo que ousa trabalhar fora das guildas perde os fornecedores — ou coisa pior. Aqui em Pomar Branco posso voltar à minha verdadeira arte sem olhar por cima do ombro.",
            options: [
              { text: "Voltar", action: "goto_page", target: "page_intro" }
            ]
          }
        ]
      };
      await client.execute({
        sql: "UPDATE npcs SET dialogue_data = ? WHERE id IN ('hathori', 'hattori')",
        args: [JSON.stringify(cleanDialogue)]
      });
    }
  },
  {
    version: "052_crach_and_dama_drakkar_fixes",
    description: "Atualiza diálogo do Crach an Craite (opção informativa + Sala 3v3 sem TP direto), limpa Dama do Lago e posiciona Dama do Lago no mapa drakkar.",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_052_crach_and_dama_drakkar_fixes");

      const crachDialogue = {
        startPage: "page_intro",
        pages: [
          {
            id: "page_intro",
            speaker: "Crach an Craite",
            title: "Jarl de Skellige",
            avatar: "/sprites_padronizados/crach.png",
            text: "Pelas barbas de Modron Freya, um bruxo de verdade! Em Skellige valorizamos quem enfrenta a tempestade de frente e honra sua palavra com aço. Mostre-me sua disposição e treinaremos seu corpo até os ossos cantarem!",
            options: [
              { text: "Treinar um personagem (Offline)", action: "crach_train" },
              { text: "Resgatar herói em treinamento", action: "crach_claim" },
              { text: "Fale sobre o modo Battle Royale do Drakkar", action: "goto_page", target: "page_drakkar_info" },
              { text: "Entrar na Sala de Pareamento do Drakkar (3v3)", action: "open_drakkar_lobby" },
              { text: "Fale-me sobre Skellige e sua cultura.", action: "goto_page", target: "page_culture" },
              { text: "Até logo, Crach.", action: "close" }
            ]
          },
          {
            id: "page_drakkar_info",
            speaker: "Crach an Craite",
            title: "Jarl de Skellige",
            avatar: "/sprites_padronizados/crach.png",
            text: "No Battle Royale do Drakkar, dois grupos de 3 guerreiros (Time do Lobo contra Time do Corvo) disputam o convés de Skellige! A partida só começa quando todas as 6 vagas estiverem preenchidas e todos marcarem PRONTO na Sala de Pareamento — ninguém entra sozinho à toa. Você pode inscrever seu grupo de 3 ou completar um trio na sala para conquistar glória, pontos de Arena e recompensas!",
            options: [
              { text: "Voltar", action: "goto_page", target: "page_intro" }
            ]
          },
          {
            id: "page_culture",
            speaker: "Crach an Craite",
            title: "Jarl de Skellige",
            avatar: "/sprites_padronizados/crach.png",
            text: "Um an Craite nunca foge de um desafio, nem na mesa de hidromel, nem no convés de um drakkar sob flechas inimigas. Em Kaer Trolde, a glória não se compra com ouro — conquista-se com cicatrizes e coragem.",
            options: [
              { text: "Voltar", action: "goto_page", target: "page_intro" }
            ]
          }
        ]
      };
      await client.execute({
        sql: "UPDATE npcs SET dialogue_data = ? WHERE id = 'crach'",
        args: [JSON.stringify(crachDialogue)]
      });

      const damaDialogue = {
        startPage: "page_intro",
        pages: [
          {
            id: "page_intro",
            speaker: "Dama do Lago",
            title: "Guardiã das Águas",
            avatar: "/sprites_padronizados/damadolago.png",
            text: "As águas antigas refletem o peso da tua lâmina, bruxo. Fala com honra e respeito diante da guardiã do lago.",
            options: [
              { text: "Conversar sobre suas histórias", action: "goto_page", target: "page_lore" },
              { text: "Pode me curar?", action: "support_heal" },
              { text: "Retornar ao Pomar Branco", action: "teleport_pomar_branco" }
            ]
          },
          {
            id: "page_lore",
            speaker: "Dama do Lago",
            title: "Guardiã das Águas",
            avatar: "/sprites_padronizados/damadolago.png",
            text: "Há eras entrego o destino nas mãos dos dignos — não pelo poder da espada, mas pela virtude de quem a empunha. Só os puros de propósito merecem erguer Aerondight das profundezas.",
            options: [
              { text: "Voltar", action: "goto_page", target: "page_intro" }
            ]
          }
        ]
      };
      await client.execute({
        sql: "UPDATE npcs SET dialogue_data = ? WHERE id = 'damadolago'",
        args: [JSON.stringify(damaDialogue)]
      });

      const drakkarRes = await client.execute({
        sql: "SELECT published_data, draft_data FROM maps WHERE id = 'drakkar' LIMIT 1",
        args: []
      });
      if (drakkarRes.rows?.length > 0) {
        const row = drakkarRes.rows[0];
        const ensureDamaInMap = (raw) => {
          if (!raw) return raw;
          let obj = {};
          try { obj = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { return raw; }
          const npcs = Array.isArray(obj.npcs) ? obj.npcs : [];
          if (!npcs.some((n) => n && (n.npcId === "damadolago" || n.id === "damadolago"))) {
            npcs.push({
              id: "npc_drakkar_damadolago",
              npcId: "damadolago",
              name: "Dama do Lago",
              sprite: "damadolago",
              tileX: 8,
              tileY: 13,
              x: 272,
              y: 432
            });
          }
          obj.npcs = npcs;
          return JSON.stringify(obj);
        };
        const nextPub = ensureDamaInMap(row.published_data);
        const nextDraft = ensureDamaInMap(row.draft_data);
        await client.execute({
          sql: "UPDATE maps SET published_data = ?, draft_data = ? WHERE id = 'drakkar'",
          args: [nextPub, nextDraft]
        });
      }
    }
  },
  {
    version: "053_lugos_short_dialogues",
    description: "Resume as falas do Lugos Louco no Pomar Branco mantendo personalidade de Skellige e todas as ações/missões.",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_053_lugos_short_dialogues");
      const lugosDialogue = {
        startPage: "page_intro",
        pages: [
          {
            id: "page_intro",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "Aço, sangue e honra de Skellige! O que traz você diante de Lugos Louco, forasteiro?",
            options: [
              { text: "Quem é você?", nextPage: "page_who", action: "goto_page", targetPage: "page_who" },
              { text: "Como faço para desafiar outro jogador para um PVP?", nextPage: "page_how_pvp", action: "goto_page", targetPage: "page_how_pvp" },
              { text: "Ver Salas / Criar Sala de PVP", action: "open_lugos_pvp_rooms" },
              { text: "Quero Comprar Passe de Batalha", nextPage: "page_pass", action: "goto_page", targetPage: "page_pass" },
              { text: "Quero ver o Ranking de Personagens", nextPage: "page_rank_chars", action: "goto_page", targetPage: "page_rank_chars" },
              { text: "Quero ver o Ranking de PVP", nextPage: "page_rank_pvp", action: "goto_page", targetPage: "page_rank_pvp" },
              { text: "Quero ver o Ranking de PVE", nextPage: "page_rank_pve", action: "goto_page", targetPage: "page_rank_pve" },
              { text: "Sair", action: "close" }
            ]
          },
          {
            id: "page_who",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "Sou Lugos Louco, Jarl de Faroe e senhor destas lâminas. Aqui não há espaço para covardes — veio prestar respeito ou testar seu aço?",
            options: [
              { text: "Voltar", nextPage: "page_intro", action: "goto_page", targetPage: "page_intro" }
            ]
          },
          {
            id: "page_how_pvp",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "Desafie outro bruxo para um duelo 1v1 em arena fechada, sem poções e com 5 minutos no relógio. O tempo só corre após o primeiro golpe — quem ficar de pé volta honrado ao Pomar Branco!",
            options: [
              { text: "Voltar", nextPage: "page_intro", action: "goto_page", targetPage: "page_intro" }
            ]
          },
          {
            id: "page_pass",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "Em Skellige ninguém ganha glória de graça. Adquira o Passe de Batalha, cumpra os desafios da temporada e saqueie recompensas dignas de um guerreiro.",
            options: [
              { text: "Comprar Passe de Batalha (150 Coroas)", action: "open_lugos_battle_pass" },
              { text: "Voltar", nextPage: "page_intro", action: "goto_page", targetPage: "page_intro" }
            ]
          },
          {
            id: "page_rank_chars",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "Quer saber quem está no topo do Continente? Confira no Ranking de Personagens os guerreiros mais fortes e suas conquistas.",
            options: [
              { text: "Abrir Ranking de Personagens", action: "open_ranking_characters" },
              { text: "Voltar", nextPage: "page_intro", action: "goto_page", targetPage: "page_intro" }
            ]
          },
          {
            id: "page_rank_pvp",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "Conversa de taverna não vence duelos. Veja no Ranking de PVP quem realmente derrubou rivais na arena!",
            options: [
              { text: "Abrir Ranking de PVP", action: "open_ranking_pvp" },
              { text: "Voltar", nextPage: "page_intro", action: "goto_page", targetPage: "page_intro" }
            ]
          },
          {
            id: "page_rank_pve",
            speaker: "Lugos Louco",
            title: "Jarl de Faroe — Coliseu PVP",
            avatar: "/sprites_padronizados/lugosmaluco.png",
            text: "Nem só de aço contra homens vive um bruxo. Veja no Ranking de PVE os maiores caçadores de monstros e bestas amaldiçoadas.",
            options: [
              { text: "Abrir Ranking de PVE", action: "open_ranking_pve" },
              { text: "Voltar", nextPage: "page_intro", action: "goto_page", targetPage: "page_intro" }
            ]
          }
        ]
      };
      await client.execute({
        sql: "UPDATE npcs SET dialogue_data = ? WHERE id = 'lugos_louco'",
        args: [JSON.stringify(lugosDialogue)]
      });
    }
  },
  {
    version: "054_fase1_quests_npcs_cleanup",
    description: "Limpeza de diálogos (Barão sem duelo/!, Avallac'h 3 opções, Gaunter sem pacto/desejo, troca global perto da ponte -> dentro da taverna).",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_054_fase1_quests_npcs_cleanup");

      // 1. Barão Sanguinário (sem Desafiar valendo coroas, mantendo Horários dos World Bosses)
      const baraoDialogue = {
        startPage: "page_intro",
        pages: [
          {
            id: "page_intro",
            speaker: "Barão Sanguinário",
            title: "Governador de Velen",
            avatar: "/sprites_padronizados/baraosangrento.png",
            text: "Phillip Strenger, Barão do Poleiro do Corvo — ou só um velho bêbado tentando não afogar a própria culpa no vinho barato. Veio conferir os World Bosses em Kaer Morhen?",
            options: [
              { text: "Me Leve ao World Boss!", action: "barao_world_boss" },
              { text: "Horários dos World Bosses (Brasília)", action: "goto_page", target: "page_wb_schedule" },
              { text: "Fale-me sobre sua família, Anna e Tamara.", action: "goto_page", target: "page_family" },
              { text: "Até logo, Barão.", action: "close" }
            ]
          },
          {
            id: "page_wb_schedule",
            speaker: "Barão Sanguinário",
            title: "Governador de Velen",
            avatar: "/sprites_padronizados/baraosangrento.png",
            text: "Os portais de Kaer Morhen abrem por 5 minutos às 10:00, 14:00, 18:00 e 22:00 (Horário de Brasília):\n• Segundas e Quintas: Volet Meir (Mãe Imortal — 15x Fetulho)\n• Quartas e Sextas: Caseiro (Caretaker — 5x Fetulho)\n• Terças, Sábados e Domingos: Ruehin (30x Fetulho)",
            options: [
              { text: "Verificar World Boss Ativo Agora", action: "barao_world_boss" },
              { text: "Voltar", action: "goto_page", target: "page_intro" }
            ]
          },
          {
            id: "page_family",
            speaker: "Barão Sanguinário",
            title: "Governador de Velen",
            avatar: "/sprites_padronizados/baraosangrento.png",
            text: "Anna... Tamara... eu gritei, quebrei móveis, bebi até perder a razão e empurrei as duas únicas pessoas que me amavam para longe de mim. As bruxas do Pântano Retorcido cobraram o preço da minha covardia. Eu daria meu título inteiro para tê-las de volta.",
            options: [
              { text: "Voltar", action: "goto_page", target: "page_intro" }
            ]
          }
        ]
      };
      await client.execute({
        sql: "UPDATE npcs SET dialogue_data = ? WHERE id = 'baraosangrento'",
        args: [JSON.stringify(baraoDialogue)]
      });

      // 2. Gaunter O'Dimm (remove Quero fazer um pacto / desejo, mantém Me dê uma missão nova)
      const gaunterDialogue = {
        startPage: "page_intro",
        pages: [
          {
            id: "page_intro",
            speaker: "Gaunter O'Dimm",
            title: "Mestre dos Espelhos",
            avatar: "/sprites_padronizados/gaunter.png",
            text: "Ah, um viajante com cheiro de prata, sangue e escolhas mal feitas... Eu sou apenas um humilde mercador de espelhos — ou talvez o tempo que lhe resta. O que traz você à minha encruzilhada hoje?",
            options: [
              { text: "O que você sabe sobre mim?", action: "gaunter_meta" },
              { text: "Aceitar seu Desafio de Enigmas", action: "gaunter_riddle" },
              { text: "Trocar Cartas de Gwent por Heróis", action: "gaunter_cards" },
              { text: "Me dê uma missão nova", action: "gaunter_quest" },
              { text: "Prefiro não tentar a sorte hoje.", action: "close" }
            ]
          }
        ]
      };
      await client.execute({
        sql: "UPDATE npcs SET dialogue_data = ? WHERE id = 'gaunter'",
        args: [JSON.stringify(gaunterDialogue)]
      });

      // 3. Avallac'h (reorganizado em exatamente 3 opções principais + submenu Conversar com 5 opções)
      const avRes = await client.execute({ sql: "SELECT dialogue_data FROM npcs WHERE id = 'avalach' LIMIT 1", args: [] });
      let existingPages = [];
      try {
        existingPages = JSON.parse(avRes.rows?.[0]?.dialogue_data || "{}").pages || [];
      } catch {}
      const pomarPages = existingPages
        .filter((p) => p && /^page_pomar_\d+$/.test(p.id))
        .map((p) => ({
          ...p,
          title: String(p.title || "").replace(/^⚠️\s*/g, "")
        }));

      const avallachDialogue = {
        startPage: "page_intro",
        pages: [
          {
            id: "page_intro",
            speaker: "Avallac'h",
            title: "Sábio Aen Elle",
            avatar: "/sprites_padronizados/avalach.png",
            text: "Não desperdice meu tempo com trivialidades, bruxo. As fendas entre os mundos sangram e a Caçada Selvagem de Eredin observa cada passo que damos. Diga logo o que deseja.",
            options: [
              { text: "Conversar", action: "goto_page", target: "page_talk_menu" },
              { text: "Abra um portal para mim", action: "portal_hub" },
              { text: "Me leve até o próximo chefe da Caçada Selvagem!", action: "goto_page", target: "page_wild_hunt_generals" },
              { text: "Até logo.", action: "close" }
            ]
          },
          {
            id: "page_talk_menu",
            speaker: "Avallac'h",
            title: "Sábio Aen Elle",
            avatar: "/sprites_padronizados/avalach.png",
            text: "Poucos mortais compreendem a dimensão do que se aproxima. Pergunte com sabedoria.",
            options: [
              { text: "Quem é você?", action: "goto_page", target: "page_lore_who" },
              { text: "O que é a Caçada Selvagem?", action: "goto_page", target: "page_lore_wild_hunt" },
              { text: "Fale-me sobre os elfos da Caçada Selvagem", action: "goto_page", target: "page_lore_elves" },
              { text: "O que sabe sobre as pessoas aqui do Pomar?", action: "goto_page", target: "page_pomar_1" },
              { text: "Quem são aqueles bruxos e seres que estão na taverna?", action: "goto_page", target: "page_taverna_viajantes" },
              { text: "Voltar", action: "goto_page", target: "page_intro" }
            ]
          },
          {
            id: "page_lore_who",
            speaker: "Avallac'h",
            title: "Sábio Aen Elle",
            avatar: "/sprites_padronizados/avalach.png",
            text: "Chame-me de Avallac'h — ou Crevan Espane aep Caomhan Macha, se preferir a língua antiga dos Aen Elle. Como Sábio Élfo, estudei o Sangue Antigo de Lara Dorren muito antes de você segurar sua primeira lâmina de prata. Nossos objetivos coincidem apenas enquanto Eredin ameaçar este mundo.",
            options: [
              { text: "Voltar", action: "goto_page", target: "page_talk_menu" }
            ]
          },
          {
            id: "page_lore_wild_hunt",
            speaker: "Avallac'h",
            title: "A Caçada Selvagem",
            avatar: "/sprites_padronizados/avalach.png",
            text: "Para os camponeses, são espectros que anunciam guerra e inverno. Na verdade, trata-se dos Cavaleiros Vermelhos de Tir ná Lia — guerreiros de carne e osso dos Aen Elle liderados por Eredin Bréacc Glas, atravessando a Espiral entre os mundos para capturar o Sangue Antigo.",
            options: [
              { text: "Voltar", action: "goto_page", target: "page_talk_menu" }
            ]
          },
          {
            id: "page_lore_elves",
            speaker: "Avallac'h",
            title: "Os Elfos da Caçada Selvagem",
            avatar: "/sprites_padronizados/avalach.png",
            text: "Os Aen Seidhe deste mundo perderam seus palácios e hoje sangram nos guetos ou lutam nas florestas. Já os Aen Elle de Tir ná Lia jamais se curvaram — mas Eredin corrompeu esse orgulho com tirania e conquista. Imlerith traz a força bruta, Caranthir dobra o espaço e Ge'els governa na ausência do rei.",
            options: [
              { text: "Voltar", action: "goto_page", target: "page_talk_menu" }
            ]
          },
          ...pomarPages,
          {
            id: "page_taverna_viajantes",
            speaker: "Avallac'h",
            title: "Viajantes da Taverna",
            avatar: "/sprites_padronizados/avalach.png",
            text: "Aqueles que estão dentro da taverna são viajantes de outra dimensão lutando contra uma nova Conjunção das Esferas, tentando conter as fendas antes que rasguem este mundo. Todos vieram de uma antiga mesa de crônicas do criador desta terra.",
            options: [
              { text: "Voltar", action: "goto_page", target: "page_talk_menu" },
              { text: "Até logo.", action: "close" }
            ]
          },
          {
            id: "page_wild_hunt_generals",
            speaker: "Avallac'h",
            title: "Caçada Selvagem",
            avatar: "/sprites_padronizados/avalach.png",
            text: "Posso abrir uma fenda para o chefe da Caçada Selvagem disponível ao seu progresso, ou para um dos líderes supremos além dos portais:",
            options: [
              { text: "Enfrentar Próximo Chefe da Caçada Selvagem", action: "wild_hunt_boss" },
              { text: "Enfrentar Imlerith (Lv 90 — Requer Cap. 2)", action: "wild_hunt_tier", bossKey: "boss_imlerith" },
              { text: "Enfrentar Caranthir (Lv 105 — Requer Cap. 3)", action: "wild_hunt_tier", bossKey: "boss_caranthir" },
              { text: "Enfrentar Eredin (Lv 110 — Requer Cap. 4)", action: "wild_hunt_tier", bossKey: "boss_eredin" },
              { text: "Enfrentar Ge'els (Lv 160 — Requer Cap. 5)", action: "wild_hunt_tier", bossKey: "boss_geels" },
              { text: "Voltar", action: "goto_page", target: "page_intro" }
            ]
          }
        ]
      };
      await client.execute({
        sql: "UPDATE npcs SET dialogue_data = ? WHERE id = 'avalach'",
        args: [JSON.stringify(avallachDialogue)]
      });

      // 4. Troca global: "perto da ponte" / "próximo à ponte" -> "dentro da taverna" em todos os NPCs e missões
      const allNpcs = (await client.execute("SELECT id, dialogue_data FROM npcs")).rows || [];
      for (const n of allNpcs) {
        const s = String(n.dialogue_data || "");
        if (/perto da ponte|pr[oó]ximo [àa] ponte/i.test(s)) {
          const updated = s
            .replace(/Quem são aqueles perto da ponte\?/gi, "Quem são aqueles dentro da taverna?")
            .replace(/Aqueles perto da ponte/gi, "Aqueles dentro da taverna")
            .replace(/perto da ponte/gi, "dentro da taverna")
            .replace(/pr[oó]ximo [àa] ponte/gi, "dentro da taverna");
          await client.execute({ sql: "UPDATE npcs SET dialogue_data = ? WHERE id = ?", args: [updated, n.id] });
        }
      }
      const allQuests = (await client.execute("SELECT id, description, lore FROM game_quests")).rows || [];
      for (const q of allQuests) {
        const d = String(q.description || "");
        const l = String(q.lore || "");
        if (/perto da ponte|pr[oó]ximo [àa] ponte/i.test(d + l)) {
          await client.execute({
            sql: "UPDATE game_quests SET description = ?, lore = ? WHERE id = ?",
            args: [
              d.replace(/perto da ponte|pr[oó]ximo [àa] ponte/gi, "dentro da taverna"),
              l.replace(/perto da ponte|pr[oó]ximo [àa] ponte/gi, "dentro da taverna"),
              q.id
            ]
          });
        }
      }
    }
  },
  {
    version: "055_official_tutorial_chain",
    description: "Registra a cadeia oficial de 6 missões fixas do Tutorial (NPC Dev GM na Taverna do Pomar Branco).",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_055_official_tutorial_chain");

      const qCols = new Set((await client.execute("PRAGMA table_info(game_quests)")).rows.map((r) => String(r.name)));
      if (!qCols.has("is_fixed")) {
        await client.execute("ALTER TABLE game_quests ADD COLUMN is_fixed INTEGER DEFAULT 0");
      }

      const tutorialQuests = [
        {
          id: "q_tut_1",
          category: "tutorial",
          title: "Primeiro Passo",
          level_req: "Nv. 1+",
          min_level: 1,
          max_level: 99,
          description: "Vá até a Taverna do Pomar Branco e converse com o GM.",
          lore: "Todo grande bruxo começa conhecendo quem mantém o Continente de pé. Entre na Taverna do Pomar Branco e fale com o GM.",
          target_type: "interact_npc",
          target_id: "npc_dev_gm",
          target_monster_code: "",
          target_count: 1,
          reward_gold: 180,
          reward_exp: 60,
          reward_item_id: "",
          reward_item_count: 1,
          map_id: "taverna",
          npc_id: "npc_dev_gm",
          prerequisite_quest_id: null,
          is_fixed: 1
        },
        {
          id: "q_tut_2",
          category: "tutorial",
          title: "Melhorando Armas e Equipamentos",
          level_req: "Nv. 1+",
          min_level: 1,
          max_level: 99,
          description: "Melhore uma arma para +1 na Forja do Hattori em Pomar Branco.",
          lore: "O GM lhe entregou lingotes raros para temperar seu aço. Procure Éibhear Hattori em Pomar Branco e aprimore uma arma para +1.",
          target_type: "tutorial_forge",
          target_id: "hattori_upgrade_1",
          target_monster_code: "",
          target_count: 1,
          reward_gold: 120,
          reward_exp: 90,
          reward_item_id: "",
          reward_item_count: 1,
          map_id: "pomarbranco",
          npc_id: "npc_dev_gm",
          prerequisite_quest_id: "q_tut_1",
          is_fixed: 1
        },
        {
          id: "q_tut_3",
          category: "tutorial",
          title: "Usando o Laboratório",
          level_req: "Nv. 1+",
          min_level: 1,
          max_level: 99,
          description: "Vá até o Arminho em Pomar Branco e crie 1 Elixir Élfico.",
          lore: "Com os 8 Mutagênicos Azuis entregues pelo GM, visite o druida Arminho e sintetize um Elixir Élfico no Laboratório.",
          target_type: "tutorial_alchemy",
          target_id: "elixir_elfico",
          target_monster_code: "",
          target_count: 1,
          reward_gold: 150,
          reward_exp: 120,
          reward_item_id: "",
          reward_item_count: 1,
          map_id: "pomarbranco",
          npc_id: "npc_dev_gm",
          prerequisite_quest_id: "q_tut_2",
          is_fixed: 1
        },
        {
          id: "q_tut_4",
          category: "tutorial",
          title: "Pescando e Minerando",
          level_req: "Nv. 1+",
          min_level: 1,
          max_level: 99,
          description: "Conclua 1 pesca em um ponto de água de Pomar Branco.",
          lore: "Aproxime-se dos pontos brilhantes na água para pescar com sua Vara de Pesca, ou das rochas cintilantes para minerar com sua Picareta.",
          target_type: "tutorial_fish",
          target_id: "pomarbranco",
          target_monster_code: "",
          target_count: 1,
          reward_gold: 180,
          reward_exp: 150,
          reward_item_id: "",
          reward_item_count: 1,
          map_id: "pomarbranco",
          npc_id: "npc_dev_gm",
          prerequisite_quest_id: "q_tut_3",
          is_fixed: 1
        },
        {
          id: "q_tut_5",
          category: "tutorial",
          title: "Treinando Personagens",
          level_req: "Nv. 1+",
          min_level: 1,
          max_level: 99,
          description: "Coloque um personagem para treinar com o Crach an Craite.",
          lore: "Você pode deixar outro herói treinando offline com Crach an Craite para ganhar EXP e evolução enquanto joga (ele fica indisponível durante o treino).",
          target_type: "tutorial_train",
          target_id: "crach_train",
          target_monster_code: "",
          target_count: 1,
          reward_gold: 220,
          reward_exp: 180,
          reward_item_id: "",
          reward_item_count: 1,
          map_id: "pomarbranco",
          npc_id: "npc_dev_gm",
          prerequisite_quest_id: "q_tut_4",
          is_fixed: 1
        },
        {
          id: "q_tut_6",
          category: "tutorial",
          title: "Explorando os Conteúdos do Jogo",
          level_req: "Nv. 1+",
          min_level: 1,
          max_level: 99,
          description: "Fale com Crach (Drakkar), Lugos (PVP), Barão (World Bosses) e visite o Leilão no Vivaldi.",
          lore: "Conheça os pilares do Continente antes de partir para as grandes caçadas e garanta seu primeiro Level Up de recompensa no GM.",
          target_type: "tutorial_explore",
          target_id: "explore_4",
          target_monster_code: "",
          target_count: 4,
          reward_gold: 350,
          reward_exp: 0,
          reward_item_id: "",
          reward_item_count: 1,
          map_id: "pomarbranco",
          npc_id: "npc_dev_gm",
          prerequisite_quest_id: "q_tut_5",
          is_fixed: 1
        }
      ];

      for (const q of tutorialQuests) {
        await client.execute({
          sql: `INSERT INTO game_quests (
                  id, category, title, level_req, min_level, max_level, description, lore,
                  target_type, target_id, target_monster_code, target_count, required_count,
                  reward_gold, reward_exp, reward_item_id, reward_item_count, map_id, npc_id,
                  status, prerequisite_quest_id, is_fixed, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(id) DO UPDATE SET
                  category=excluded.category, title=excluded.title, level_req=excluded.level_req,
                  min_level=excluded.min_level, max_level=excluded.max_level,
                  description=excluded.description, lore=excluded.lore,
                  target_type=excluded.target_type, target_id=excluded.target_id,
                  target_monster_code=excluded.target_monster_code, target_count=excluded.target_count,
                  required_count=excluded.required_count, reward_gold=excluded.reward_gold,
                  reward_exp=excluded.reward_exp, reward_item_id=excluded.reward_item_id,
                  reward_item_count=excluded.reward_item_count, map_id=excluded.map_id,
                  npc_id=excluded.npc_id, status='active',
                  prerequisite_quest_id=excluded.prerequisite_quest_id, is_fixed=excluded.is_fixed`,
          args: [
            q.id, q.category, q.title, q.level_req, q.min_level, q.max_level, q.description, q.lore,
            q.target_type, q.target_id, q.target_monster_code, q.target_count, q.target_count,
            q.reward_gold, q.reward_exp, q.reward_item_id, q.reward_item_count, q.map_id, q.npc_id,
            q.prerequisite_quest_id, q.is_fixed
          ]
        });
      }
    }
  },
  {
    version: "056_vesemir_main_boss_and_bestiary",
    description: "Padroniza as 50 missões principais de Boss do Vesemir (Cap. 1 a 5, categoria main_boss) com lore TW3 e registra a cadeia progressiva do Bestiário (5, 10, 15... até 155).",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_056_vesemir_main_boss_and_bestiary");

      // 1. Atualiza q_vesemir_01..50 -> category = 'main_boss', lore imersiva TW3 e recompensas temáticas no fim de cada capítulo
      const LORE_UPDATES = {
        q_vesemir_01: { desc: "Na Encruzilhada do Pomar, um Grifo Real faminto abateu batedores. Atraia-o com iscas, corte suas asas com Aard e use Óleo de Híbrido na prata.", item: "pot_andorinha" },
        q_vesemir_02: { desc: "A Ilha Tarrafa guarda uma torre amaldiçoada onde a Dama da Peste espalha miasma e ratos famintos. Arme Yrden para fixar sua forma espectral antes de golpear.", item: "pot_trovoada" },
        q_vesemir_03: { desc: "Nos arredores de Midcopse, a aparição noturna conhecida como Jenny dos Bosques caça sob o luar. Use Poeira Lunar e o sinal Yrden para torná-la vulnerável.", item: "pot_coruja_mato" },
        q_vesemir_04: { desc: "Entre as Ruínas Carbonizadas, uma Cocatriz feroz transforma qualquer descuidado em presa. Derrube-a em pleno voo com Aard e proteja-se do veneno.", item: "pot_bosque_maribor" },
        q_vesemir_05: { desc: "No cemitério de Lindenvale, a Bruxa Sepulcral devora restos mortais com língua peçonhenta. Corte sua língua com ataques precisos e use Óleo de Necrófago.", item: "pot_andorinha" },
        q_vesemir_06: { desc: "Em Byways, desaparecimentos apontam para um Ekkimu sedento de sangue escondido nas ruínas élficas. Igni e Óleo de Vampiro são vitais contra sua regeneração.", item: "elixir_ekimmu" },
        q_vesemir_07: { desc: "Nos túneis da Mina do Irmão, a gigantesca aranha Harrisi tece teias mortais na escuridão. Queime seus ovos com Igni e aplique Óleo de Insectóide.", item: "elixir_aparicao_noturna" },
        q_vesemir_08: { desc: "Sob as raízes do Carvalho Ancestral, um Liche antigo comanda raízes e corvos contra intrusos. Destrua seus totens e use Igni para conter a floresta.", item: "elixir_aparicao_noturna" },
        q_vesemir_09: { desc: "Nas águas turvas do Pântano Retorcido, um Fiend colossal cega suas vítimas com o terceiro olho. Mantenha Quen ativo e interrompa sua investida.", item: "elixir_ekhidna" },
        q_vesemir_10: { desc: "No Poleiro do Corvo, a maldição do Fetulho ainda assombra as muralhas do Barão. Use Axii para acalmar sua fúria ou encare-o com aço e prata preparados.", item: "item_fragmento_elfico" },
        q_vesemir_11: { title: "O Fantasma do Apiário", desc: "No Apiário de Honeyfill, um espectro ligado à Caçada congela colmeias e trabalhadores. Use Yrden e golpes de prata rápidos antes que se teleporte." },
        q_vesemir_12: { title: "A Rainha de Flotsam", desc: "Nas Florestas de Flotsam, a Rainha Endriúga protege seus ninhos com carapaça espessa e veneno. Queime seus casulos com Igni e ataque pelos flancos." },
        q_vesemir_13: { title: "O Terror do Rio Pontar", desc: "Às margens do Rio Pontar, o colossal Kayran bloqueia o comércio com tentáculos venenosos. Prenda suas garras com Yrden e corte cada tentáculo na raiz." },
        q_vesemir_14: { title: "Sombra sob a Ilha do Templo", desc: "Nas Catacumbas da Ilha do Templo, um Katakan invisível espreita os becos subterrâneos. Use Poeira Lunar para revelar sua silhueta vampírica." },
        q_vesemir_15: { title: "A Maldição da Cripta Real", desc: "Na Cripta Real de Vizima, uma Estrige feroz guarda o sarcófago antigo até o amanhecer. Mantenha distância das garras e use prata com Óleo de Amaldiçoado." },
        q_vesemir_16: { title: "A Fera dos Esgotos de Vizima", desc: "Nos Esgotos de Vizima, um Zeugl pútrido emerge do lodo com tentáculos ácidos. Golpeie seu corpo central com Igni quando ele emergir para respirar." },
        q_vesemir_17: { title: "A Névoa de Kaedwen", desc: "Na Planície da Névoa de Kaedwen, o temível Draugir lidera guerreiros amaldiçoados. Quebre sua armadura espectral com Yrden e golpes pesados." },
        q_vesemir_18: { title: "O Príncipe dos Esgotos", desc: "Sob as Ruas e Esgotos de Oxenfurt, o Sapo Príncipe cospe veneno cáustico a longa distância. Esquive dos saltos e use Igni para incendiar seus gases." },
        q_vesemir_19: { title: "Pesadelos da Mansão von Everec", desc: "Na Mansão von Everec, o Etéreo materializa lembranças sombrias em sequência implacável. Enfrente um espectro por vez e bloqueie no tempo certo." },
        q_vesemir_20: { title: "O Guardião de Kaer Morhen", desc: "Nas Ruínas de Kaer Morhen, um Frightener gigante ameaça a velha fortaleza dos bruxos. Atraia-o para armadilhas e explore as brechas após seus golpes.", item: "elixir_ekimmu" },
        q_vesemir_21: { title: "O Colosso da Arena de Beauclair", desc: "Na Arena do Torneio de Beauclair, um Shaelmaar cego escava a pedra e investe pelo som. Engane-o para que colida contra as paredes e exponha o ventre." },
        q_vesemir_22: { title: "O Gigante do Moinho", desc: "No Moinho de Dulcinea, o gigante Golyat empunha uma clava capaz de rachar o chão. Mire em seu elmo frágil e desvie antes de cada esmagamento." },
        q_vesemir_23: { title: "Praga nos Vinhedos de Toussaint", desc: "Nos Vinhedos de Coronata e Vermentino, um Gruteiro corrompe as raízes e cospe espinhos. Use Óleo de Relicto e neutralize suas erupções do solo." },
        q_vesemir_24: { title: "Asas sobre o Monte Gorgon", desc: "Nos penhascos do Monte Gorgon, o raríssimo Basilisco de Prata mergulha dos céus. Derrube-o com Aard e proteja-se do veneno ácido." },
        q_vesemir_25: { title: "Senhor dos Picos de Sansretour", desc: "Nos Picos de Sansretour, um Arquegrifo ancestral domina os desfiladeiros. Use Quen para suportar as rajadas de vento e Óleo de Híbrido na prata." },
        q_vesemir_26: { title: "O Sussurro de Trastamara", desc: "Nas Ruínas de Trastamara, um Liche Ancião invoca matilhas e névoas sangrentas. Pressione o combate de perto com Igni para interromper seus rituais." },
        q_vesemir_27: { title: "A Sombra de Zurbarrán", desc: "Nas Ruínas do Castelo de Zurbarrán, Korrigan espreita entre pedras antigas e ilusões. Mantenha os sentidos aguçados e corte seus avanços com Yrden." },
        q_vesemir_28: { title: "A Vampira de Toussaint", desc: "Na Caverna do Sonegado Ancião, Orianna revela sua verdadeira natureza de vampiro superior. Use Sangue Negro e prata afiada contra sua velocidade." },
        q_vesemir_29: { title: "A Bruxa da Terra das Fábulas", desc: "Na Terra das Mil Fábulas, a Bruxa Má voa em sua vassoura lançando feitiços ilusórios. Quebre seu escudo mágico com Aard e evite seus raios." },
        q_vesemir_30: { title: "O Sangue de Tesham Mutna", desc: "Nas catacumbas de Tesham Mutna, o Protofleder sedento de sangue caça nas trevas. Use Poeira Lunar e mantenha Quen sempre erguido.", item: "elixir_aparicao_noturna" },
        q_vesemir_31: { title: "O Culto do Altar Submerso", desc: "No Altar Submerso de Skellige, o deus-peixe Dagon emerge das profundezas entre trovões. Elimine seus acólitos para quebrar sua invulnerabilidade." },
        q_vesemir_32: { title: "Fúria na Costa de Ard Skellig", desc: "Na Costa de Ard Skellig, a Ekhnidea lidera sereias sobre rochedos traiçoeiros. Derrube-a dos céus com Aard e evite ser cercado." },
        q_vesemir_33: { title: "O Espírito de Fayrlund", desc: "Na Floresta de Fayrlund, o ancestral Kernun exige respeito e cobra sangue dos caçadores. Queime os corvos ao redor com Igni e use Óleo de Relicto." },
        q_vesemir_34: { title: "O Flagelo de Eldberg", desc: "Na Ilha de Eldberg, Chernobog espalha terror e penitência perto do farol apagado. Use Yrden contra seus avanços espectrais e mantenha distância dos gritos." },
        q_vesemir_35: { title: "A Maldição de Morkvarg", desc: "No Jardim de Freya, o lobisomem Morkvarg ruge preso a uma fome eterna. Use Óleo de Amaldiçoado e neutralize sua regeneração frenética." },
        q_vesemir_36: { title: "A Sibilante da Montanha Careca", desc: "Na Montanha Careca, a Sibilante conspira entre rituais antigos da ilha sagrada. Esquive das poças venenosas e golpeie quando ela se materializar." },
        q_vesemir_37: { title: "O Terror de An Skellig", desc: "Nas Montanhas de An Skellig, o Fiend Morvudd hipnotiza presas na neve. Use Quen para resistir ao atordoamento e aço rápido nos flancos." },
        q_vesemir_38: { title: "A Melusina de Spikeroog", desc: "Nos Penhascos de Spikeroog, a gigantesca Melusina ataca barcos com gritos sônicos. Derrube-a com Aard e proteja-se das ondas de choque." },
        q_vesemir_39: { title: "O Parasita de Svorlag", desc: "Em Svorlag, o espectro Hym se alimenta da culpa para enlouquecer guerreiros. Prenda-o em Yrden e não dê trégua às sombras ao redor." },
        q_vesemir_40: { title: "O Gigante de Gelo de Undvik", desc: "Nas terras geladas de Undvik, o Gigante de Gelo ergue sua âncora colossal entre nevascas. Use Igni contra sua pele congelada e esquive do impacto.", item: "elixir_ekhidna" },
        q_vesemir_41: { title: "O Predador das Dunas de Ofieri", desc: "Nas Dunas da Costa de Ofieri, Aeschna desliza sob a areia escaldante para emboscar viajantes. Antecipe os tremores do solo e golpeie com prata." },
        q_vesemir_42: { title: "Fogo no Oásis de Zangvebar", desc: "No Oásis de Zangvebar, a Armadilha Solar drena a vitalidade sob o sol implacável. Quebre seus núcleos luminosos e evite as erupções térmicas." },
        q_vesemir_43: { title: "O Leviatã de Korath", desc: "No Deserto de Korath, um Verme de Areia titânico rasga as dunas por baixo. Use Aard para expor seu ponto fraco quando ele emergir." },
        q_vesemir_44: { title: "Chamas do Templo Solar", desc: "Nas Ruínas do Templo Solar, um Ifrit ardente incendeia cada coluna antiga. Resista ao calor com Quen e resfrie suas chamas com golpes contínuos." },
        q_vesemir_45: { title: "A Fera do Cânion Escaldante", desc: "No Cânion das Sombras Escaldantes, Chorabash ruge entre desfiladeiros estreitos. Use esquivas curtas para escapar das investidas e ataque pela retaguarda." },
        q_vesemir_46: { title: "O Guardião dos Sultões", desc: "Nas Catacumbas dos Sultões Antigos, Therazane ergue barreiras de pedra e magma. Quebre sua guarda pesada com bombas e ataques fortes." },
        q_vesemir_47: { title: "Asas sobre a Fortaleza de Obsidiana", desc: "Na Fortaleza de Obsidiana, um Dragão Vermelho cospe fogo capaz de derreter armaduras. Mantenha Quen ativo contra as labaredas e mire sob suas escamas." },
        q_vesemir_48: { title: "O Reflexo do Senhor Espelho", desc: "No Palácio Astral de Ofieri, a manifestação de Gaunter O'Dimm dobra tempo e espaço. Mantenha foco absoluto e não caia em suas armadilhas temporais." },
        q_vesemir_49: { title: "Veneno no Mar de Areias", desc: "No Mar de Areias, uma Mantícora real caça com ferrão letal e vôos rasantes. Use antídotos, derrube-a com Aard e aplique Óleo de Híbrido." },
        q_vesemir_50: { title: "A Tempestade da Torre dos Ventos", desc: "No topo da Torre dos Ventos de Ofieri, um Djinn ancestral comanda raios e furacões arcanos. Use Óleo de Elemental na prata e encerre a jornada de Ofieri!", item: "elixir_elfico" }
      };

      for (const [qid, info] of Object.entries(LORE_UPDATES)) {
        if (info.title && info.item) {
          await client.execute({
            sql: "UPDATE game_quests SET category = 'main_boss', title = ?, description = ?, reward_item_id = ? WHERE id = ?",
            args: [info.title, info.desc, info.item, qid]
          });
        } else if (info.title) {
          await client.execute({
            sql: "UPDATE game_quests SET category = 'main_boss', title = ?, description = ? WHERE id = ?",
            args: [info.title, info.desc, qid]
          });
        } else if (info.item) {
          await client.execute({
            sql: "UPDATE game_quests SET category = 'main_boss', description = ?, reward_item_id = ? WHERE id = ?",
            args: [info.desc, info.item, qid]
          });
        } else {
          await client.execute({
            sql: "UPDATE game_quests SET category = 'main_boss', description = ? WHERE id = ?",
            args: [info.desc, qid]
          });
        }
      }

      // 2. Registra os 31 marcos progressivos do Bestiário Cap. 1-5 (5, 10, 15... até 155)
      const toRoman = (num) => {
        const map = [[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];
        let n = num, out = "";
        for (const [v, s] of map) { while (n >= v) { out += s; n -= v; } }
        return out;
      };

      const TOTAL_CAP15 = 155;
      const targets = [];
      for (let t = 5; t < TOTAL_CAP15; t += 5) targets.push(t);
      targets.push(TOTAL_CAP15);

      let prevId = null;
      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        const idxStr = String(i + 1).padStart(2, "0");
        const qid = `q_ves_best_${idxStr}`;
        const title = `Bestiário do Continente ${toRoman(i + 1)} (${target} registros)`;
        const desc = `Desbloqueie ${target} espécies elegíveis dos Capítulos 1 a 5 no Bestiário (20 abates cada). Animais pacíficos, World Bosses e Caçada Selvagem não contam.`;
        const lore = "Cada anotação recuperada no Bestiário devolve aos bruxos o conhecimento perdido na queda de Kaer Morhen.";
        const rewardGold = 350 + target * 60;
        const rewardExp = Math.round(150 * Math.pow(target, 1.45));

        await client.execute({
          sql: `INSERT INTO game_quests (
                  id, category, title, level_req, min_level, max_level, description, lore,
                  target_type, target_id, target_monster_code, target_count, required_count,
                  reward_gold, reward_exp, reward_item_id, reward_item_count, map_id, npc_id,
                  status, prerequisite_quest_id, is_fixed, created_at
                ) VALUES (?, 'bestiary', ?, 'Nv. 1+', 1, 99, ?, ?, 'bestiary_count', 'cap1_5', '', ?, ?, ?, ?, '', 1, 'pomarbranco', 'vesemir', 'active', ?, 0, CURRENT_TIMESTAMP)
                ON CONFLICT(id) DO UPDATE SET
                  category='bestiary', title=excluded.title, description=excluded.description, lore=excluded.lore,
                  target_type='bestiary_count', target_id='cap1_5', target_count=excluded.target_count,
                  required_count=excluded.required_count, reward_gold=excluded.reward_gold,
                  reward_exp=excluded.reward_exp, npc_id='vesemir', status='active',
                  prerequisite_quest_id=excluded.prerequisite_quest_id`,
          args: [qid, title, desc, lore, target, target, rewardGold, rewardExp, prevId]
        });
        prevId = qid;
      }
    }
  }
  ,
  {
    version: "057_arminho_cap15_resources",
    description: "Registra cadeia fixa e progressiva de 50 missões do Arminho (Cap. 1 a Cap. 5, categoria arminho_resources) 100% validada contra drops reais.",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_057_arminho_cap15_resources");
      const ARMINHO_ROWS = [
        ["q_arminho_01","Recursos: Carne (Encruzilhada do Pomar)","encruzilhadadopomar","food_carne",12,null,430,320,"","Para estabilizar minha nova tintura de Skellige, preciso analisar 12x Carne. Cace Lobo Selvagem em Encruzilhada do Pomar para obter este ingrediente."],
        ["q_arminho_02","Recursos: Cérebro de Monstro (Ilha Tarrafa)","ilhatarrafa","alch_cerebro_monstro",8,"q_arminho_01",610,1154,"","Estou destilando um elixir contra maldições antigas usando 8x Cérebro de Monstro. Cace Aparição em Ilha Tarrafa para obter este ingrediente."],
        ["q_arminho_03","Recursos: Olho de Monstro (Midcopse)","midcopse","alch_olho_monstro",8,"q_arminho_02",790,2442,"","Os espíritos da natureza revelaram que preciso estudar 8x Olho de Monstro. Cace Barghest em Midcopse para obter este ingrediente."],
        ["q_arminho_04","Recursos: Olho de Monstro (Ruínas Carbonizadas)","ruinascarbonizadas","alch_olho_monstro",8,"q_arminho_03",970,4159,"","Para equilibrar meus compostos alquímicos de campo, traga-me 8x Olho de Monstro. Cace Carniçal em Ruínas Carbonizadas para obter este ingrediente."],
        ["q_arminho_05","Recursos: Prata Meteórica (Lindenvale)","lindenvale","mat_prata_meteorica",1,"q_arminho_04",1150,6284,"alch_mutagenico_azul","Preciso purificar uma essência rara para os bruxos usando 1x Prata Meteórica. Cace Bruxa Sepulcral em Lindenvale para obter este ingrediente."],
        ["q_arminho_06","Recursos: Essência Mágica (Byways)","byways","alch_essencia_magica",8,"q_arminho_05",1330,8805,"","Para estabilizar minha nova tintura de Skellige, preciso analisar 8x Essência Mágica. Cace Gárgula em Byways para obter este ingrediente."],
        ["q_arminho_07","Recursos: Cérebro de Monstro (Mina do Irmão Desaparecido)","minadoirmao","alch_cerebro_monstro",8,"q_arminho_06",1510,11711,"","Estou destilando um elixir contra maldições antigas usando 8x Cérebro de Monstro. Cace Nekker em Mina do Irmão Desaparecido para obter este ingrediente."],
        ["q_arminho_08","Recursos: Mutagênico Azul (Carvalho Ancestral)","carvalhoancestral","alch_mutagenico_azul",8,"q_arminho_07",1690,14992,"","Os espíritos da natureza revelaram que preciso estudar 8x Mutagênico Azul. Cace Pantera Negra em Carvalho Ancestral para obter este ingrediente."],
        ["q_arminho_09","Recursos: Éter (Pântano Retorcido)","pantanoretorcido","mat_eter",1,"q_arminho_08",1870,18642,"","Para equilibrar meus compostos alquímicos de campo, traga-me 1x Éter. Cace Demônio em Pântano Retorcido para obter este ingrediente."],
        ["q_arminho_10","Recursos: Prata Meteórica (Poleiro do Corvo)","poleirodocorvo","mat_prata_meteorica",1,"q_arminho_09",2050,22654,"alch_mutagenico_vermelho","Preciso purificar uma essência rara para os bruxos usando 1x Prata Meteórica. Cace Fetulho em Poleiro do Corvo para obter este ingrediente."],
        ["q_arminho_11","Recursos: Vitriol (Apiário de Honeyfill (Arredores de Novigrad))","apiario_de_honeyfill","mat_vitriol",8,"q_arminho_10",2230,27023,"","Para estabilizar minha nova tintura de Skellige, preciso analisar 8x Vitriol. Cace Javali Selvagem em Apiário de Honeyfill (Arredores de Novigrad) para obter este ingrediente."],
        ["q_arminho_12","Recursos: Rubedo (Florestas de Flotsam (Teméria))","florestas_de_flotsam","mat_rubedo",8,"q_arminho_11",2410,31742,"","Estou destilando um elixir contra maldições antigas usando 8x Rubedo. Cace Endriúga Macho em Florestas de Flotsam (Teméria) para obter este ingrediente."],
        ["q_arminho_13","Recursos: Coração de Monstro (Margens do Rio Pontar (Teméria))","margens_do_rio_pontar","alch_coracao_monstro",8,"q_arminho_12",2590,36808,"","Os espíritos da natureza revelaram que preciso estudar 8x Coração de Monstro. Cace Afogador Mortal em Margens do Rio Pontar (Teméria) para obter este ingrediente."],
        ["q_arminho_14","Recursos: Cérebro de Monstro (Catacumbas da Ilha do Templo (Novigrad))","catacumbas_da_ilha_do_templo","alch_cerebro_monstro",8,"q_arminho_13",2770,42217,"","Para equilibrar meus compostos alquímicos de campo, traga-me 8x Cérebro de Monstro. Cace Aracnomorfo em Catacumbas da Ilha do Templo (Novigrad) para obter este ingrediente."],
        ["q_arminho_15","Recursos: Prata Meteórica (Cripta Real de Vizima (Teméria))","cripta_real_de_vizima","mat_prata_meteorica",1,"q_arminho_14",2950,47964,"alch_mutagenico_vermelho","Preciso purificar uma essência rara para os bruxos usando 1x Prata Meteórica. Cace Bullvore em Cripta Real de Vizima (Teméria) para obter este ingrediente."],
        ["q_arminho_16","Recursos: Sangue de Monstro (Esgotos de Vizima (Teméria))","esgotos_de_vizima","alch_sangue_monstro",8,"q_arminho_15",3130,54047,"","Para estabilizar minha nova tintura de Skellige, preciso analisar 8x Sangue de Monstro. Cace Perfuroso em Esgotos de Vizima (Teméria) para obter este ingrediente."],
        ["q_arminho_17","Recursos: Couro de Monstro (Planície da Névoa (Kaedwen))","planicie_da_nevoa_kaedwen","alch_couro_monstro",8,"q_arminho_16",3310,60462,"","Estou destilando um elixir contra maldições antigas usando 8x Couro de Monstro. Cace Equinope em Planície da Névoa (Kaedwen) para obter este ingrediente."],
        ["q_arminho_18","Recursos: Essência Mágica (Ruas e Esgotos de Oxenfurt (Redânia))","ruas_e_esgotos_de_oxenfurt","alch_essencia_magica",8,"q_arminho_17",3490,67205,"","Os espíritos da natureza revelaram que preciso estudar 8x Essência Mágica. Cace Nevoloso em Ruas e Esgotos de Oxenfurt (Redânia) para obter este ingrediente."],
        ["q_arminho_19","Recursos: Olho de Monstro (Mundo Pintado da Mansão Von Everec (Redânia Oriental))","mansao_von_everec","alch_olho_monstro",1,"q_arminho_18",3670,74275,"","Para equilibrar meus compostos alquímicos de campo, traga-me 1x Olho de Monstro. Cace Koshchey em Mundo Pintado da Mansão Von Everec (Redânia Oriental) para obter este ingrediente."],
        ["q_arminho_20","Recursos: Essência Mágica (Ruínas de Kaer Morhen / Montanhas de Kaedwen)","ruinas_de_kaer_morhen","alch_essencia_magica",1,"q_arminho_19",3850,81669,"alch_mutagenico_verde","Preciso purificar uma essência rara para os bruxos usando 1x Essência Mágica. Cace Espanto em Ruínas de Kaer Morhen / Montanhas de Kaedwen para obter este ingrediente."],
        ["q_arminho_21","Recursos: Mutagênico Vermelho (Arena do Torneio de Beauclair)","arena_do_torneio_de_beauclair","alch_mutagenico_vermelho",8,"q_arminho_20",4030,89383,"","Para estabilizar minha nova tintura de Skellige, preciso analisar 8x Mutagênico Vermelho. Cace Centopeia Gigante em Arena do Torneio de Beauclair para obter este ingrediente."],
        ["q_arminho_22","Recursos: Mutagênico Azul (Moinho de Dulcinea)","moinho_de_dulcinea","alch_mutagenico_azul",8,"q_arminho_21",4210,97416,"","Estou destilando um elixir contra maldições antigas usando 8x Mutagênico Azul. Cace Javali de Toussaint em Moinho de Dulcinea para obter este ingrediente."],
        ["q_arminho_23","Recursos: Mutagênico Verde (Vinhedos de Coronata e Vermentino)","vinhedos_de_coronata_e_vermentino","alch_mutagenico_verde",8,"q_arminho_22",4390,105766,"","Os espíritos da natureza revelaram que preciso estudar 8x Mutagênico Verde. Cace Verme em Vinhedos de Coronata e Vermentino para obter este ingrediente."],
        ["q_arminho_24","Recursos: Vitriol (Monte Gorgon)","monte_gorgon","mat_vitriol",8,"q_arminho_23",4570,114430,"","Para equilibrar meus compostos alquímicos de campo, traga-me 8x Vitriol. Cace Royal Wyvern em Monte Gorgon para obter este ingrediente."],
        ["q_arminho_25","Recursos: Troféu de Monstro (Picos de Sansretour)","picos_de_sansretour","alch_trofeu_monstro",1,"q_arminho_24",4750,123407,"alch_mutagenico_verde","Preciso purificar uma essência rara para os bruxos usando 1x Troféu de Monstro. Cace Opinicus em Picos de Sansretour para obter este ingrediente."],
        ["q_arminho_26","Recursos: Éter (Ruínas de Trastamara)","ruinas_de_trastamara","mat_eter",8,"q_arminho_25",4930,132694,"","Para estabilizar minha nova tintura de Skellige, preciso analisar 8x Éter. Cace Tordo em Ruínas de Trastamara para obter este ingrediente."],
        ["q_arminho_27","Recursos: Coração de Monstro (Ruínas do Castelo de Zurbarrán)","ruinas_do_castelo_de_zurbarran","alch_coracao_monstro",8,"q_arminho_26",5110,142290,"","Estou destilando um elixir contra maldições antigas usando 8x Coração de Monstro. Cace Barbegazi em Ruínas do Castelo de Zurbarrán para obter este ingrediente."],
        ["q_arminho_28","Recursos: Cérebro de Monstro (Caverna do Sonegado Ancião)","caverna_do_sonegado_anciao","alch_cerebro_monstro",8,"q_arminho_27",5290,152192,"","Os espíritos da natureza revelaram que preciso estudar 8x Cérebro de Monstro. Cace Moola em Caverna do Sonegado Ancião para obter este ingrediente."],
        ["q_arminho_29","Recursos: Vitriol (Terra das Mil Fábulas)","terra_das_mil_fabulas","mat_vitriol",1,"q_arminho_28",5470,162400,"","Para equilibrar meus compostos alquímicos de campo, traga-me 1x Vitriol. Cace Cachinhos Dourados em Terra das Mil Fábulas para obter este ingrediente."],
        ["q_arminho_30","Recursos: Mutagênico Verde (Tesham Mutna)","tesham_mutna","alch_mutagenico_verde",1,"q_arminho_29",5650,172912,"pot_andorinha","Preciso purificar uma essência rara para os bruxos usando 1x Mutagênico Verde. Cace Protofleder em Tesham Mutna para obter este ingrediente."],
        ["q_arminho_31","Recursos: Poção Trovoada (Altar Submerso de Skellige)","altar_submerso_de_skellige","pot_trovoada",8,"q_arminho_30",5830,183725,"","Para estabilizar minha nova tintura de Skellige, preciso analisar 8x Poção Trovoada. Cace Guerreiro Vodyanoi em Altar Submerso de Skellige para obter este ingrediente."],
        ["q_arminho_32","Recursos: Sangue de Monstro (Costa de Ard Skellig)","costa_de_ard_skellig","alch_sangue_monstro",8,"q_arminho_31",6010,194840,"","Estou destilando um elixir contra maldições antigas usando 8x Sangue de Monstro. Cace Sereia em Costa de Ard Skellig para obter este ingrediente."],
        ["q_arminho_33","Recursos: Couro de Monstro (Floresta de Fayrlund)","floresta_de_fayrlund","alch_couro_monstro",8,"q_arminho_32",6190,206253,"","Os espíritos da natureza revelaram que preciso estudar 8x Couro de Monstro. Cace Ulfhedinn em Floresta de Fayrlund para obter este ingrediente."],
        ["q_arminho_34","Recursos: Cérebro de Monstro (Ilha de Eldberg)","ilha_de_eldberg","alch_cerebro_monstro",8,"q_arminho_33",6370,217965,"","Para equilibrar meus compostos alquímicos de campo, traga-me 8x Cérebro de Monstro. Cace Warg em Ilha de Eldberg para obter este ingrediente."],
        ["q_arminho_35","Recursos: Fragmento Élfico (Jardim de Freya)","jardim_de_freya","item_fragmento_elfico",1,"q_arminho_34",6550,229972,"pot_andorinha","Preciso purificar uma essência rara para os bruxos usando 1x Fragmento Élfico. Cace Sylvano em Jardim de Freya para obter este ingrediente."],
        ["q_arminho_36","Recursos: Mutagênico Vermelho (Montanha Careca — Ilha Sagrada)","montanha_careca_ilha_sagrada","alch_mutagenico_vermelho",8,"q_arminho_35",6730,242276,"","Para estabilizar minha nova tintura de Skellige, preciso analisar 8x Mutagênico Vermelho. Cace Fugas em Montanha Careca — Ilha Sagrada para obter este ingrediente."],
        ["q_arminho_37","Recursos: Mutagênico Azul (Montanhas de An Skellig)","montanhas_de_an_skellig","alch_mutagenico_azul",8,"q_arminho_36",6910,254873,"","Estou destilando um elixir contra maldições antigas usando 8x Mutagênico Azul. Cace Knocker em Montanhas de An Skellig para obter este ingrediente."],
        ["q_arminho_38","Recursos: Essência Mágica (Penhascos de Spikeroog)","penhascos_de_spikeroog","alch_essencia_magica",8,"q_arminho_37",7090,267762,"","Os espíritos da natureza revelaram que preciso estudar 8x Essência Mágica. Cace Erínia em Penhascos de Spikeroog para obter este ingrediente."],
        ["q_arminho_39","Recursos: Essência de Freya (Slorvag)","slorvag","ess_freya",1,"q_arminho_38",7270,280944,"","Para equilibrar meus compostos alquímicos de campo, traga-me 1x Essência de Freya. Cace Nocnica em Slorvag para obter este ingrediente."],
        ["q_arminho_40","Recursos: Troféu de Monstro (Undvik)","undvik_skellige","alch_trofeu_monstro",1,"q_arminho_39",7450,294416,"pot_trovoada","Preciso purificar uma essência rara para os bruxos usando 1x Troféu de Monstro. Cace Gigante de Gelo em Undvik para obter este ingrediente."],
        ["q_arminho_41","Recursos: Troféu de Monstro (Dunas da Costa de Ofieri)","dunas_da_costa_de_ofieri","alch_trofeu_monstro",8,"q_arminho_40",7630,308177,"","Para estabilizar minha nova tintura de Skellige, preciso analisar 8x Troféu de Monstro. Cace Caranguejo das Dunas em Dunas da Costa de Ofieri para obter este ingrediente."],
        ["q_arminho_42","Recursos: Mutagênico Vermelho (Oásis de Zangvebar)","oasis_de_zangvebar","alch_mutagenico_vermelho",8,"q_arminho_41",7810,322226,"","Estou destilando um elixir contra maldições antigas usando 8x Mutagênico Vermelho. Cace Víbora de Zerrikania em Oásis de Zangvebar para obter este ingrediente."],
        ["q_arminho_43","Recursos: Mutagênico Azul (Deserto de Korath)","deserto_de_korath","alch_mutagenico_azul",8,"q_arminho_42",7990,336563,"","Os espíritos da natureza revelaram que preciso estudar 8x Mutagênico Azul. Cace Tatterwing em Deserto de Korath para obter este ingrediente."],
        ["q_arminho_44","Recursos: Rubedo (Ruínas do Templo Solar)","ruinas_do_templo_solar","mat_rubedo",8,"q_arminho_43",8170,351186,"","Para equilibrar meus compostos alquímicos de campo, traga-me 8x Rubedo. Cace Assassino da Salamandra em Ruínas do Templo Solar para obter este ingrediente."],
        ["q_arminho_45","Recursos: Mutagênico Vermelho (Cânion das Sombras Escaldantes)","canion_das_sombras_escaldantes","alch_mutagenico_vermelho",1,"q_arminho_44",8350,366094,"pot_trovoada","Preciso purificar uma essência rara para os bruxos usando 1x Mutagênico Vermelho. Cace Esfinge em Cânion das Sombras Escaldantes para obter este ingrediente."],
        ["q_arminho_46","Recursos: Rubedo (Catacumbas dos Sultões Antigos)","catacumbas_dos_sultoes_antigos","mat_rubedo",8,"q_arminho_45",8530,381287,"","Para estabilizar minha nova tintura de Skellige, preciso analisar 8x Rubedo. Cace Cavaleiro Amaldiçoado em Catacumbas dos Sultões Antigos para obter este ingrediente."],
        ["q_arminho_47","Recursos: Prata Meteórica (Fortaleza de Obsidiana)","fortaleza_de_obsidiana","mat_prata_meteorica",8,"q_arminho_46",8710,396763,"","Estou destilando um elixir contra maldições antigas usando 8x Prata Meteórica. Cace Bés em Fortaleza de Obsidiana para obter este ingrediente."],
        ["q_arminho_48","Recursos: Lingote de Meteorito (Palácio Astral de Ofieri)","palacio_astral_de_ofieri","mat_lingote_meteorito",8,"q_arminho_47",8890,412521,"","Os espíritos da natureza revelaram que preciso estudar 8x Lingote de Meteorito. Cace Miasma em Palácio Astral de Ofieri para obter este ingrediente."],
        ["q_arminho_49","Recursos: Vitriol (Sea of Sands)","sea_of_sands","mat_vitriol",1,"q_arminho_48",9070,428561,"","Para equilibrar meus compostos alquímicos de campo, traga-me 1x Vitriol. Cace Yghern em Sea of Sands para obter este ingrediente."],
        ["q_arminho_50","Recursos: Fragmento Élfico (Torre dos Ventos de Ofieri)","torre_dos_ventos_de_ofieri","item_fragmento_elfico",1,"q_arminho_49",9250,444882,"alch_mutagenico_azul","Preciso purificar uma essência rara para os bruxos usando 1x Fragmento Élfico. Cace Djinn em Torre dos Ventos de Ofieri para obter este ingrediente."]
      ];
      for (const [id, title, map_id, target_item_id, target_count, prereq, reward_gold, reward_exp, reward_item_id, desc] of ARMINHO_ROWS) {
        await client.execute({
          sql: `INSERT INTO game_quests (
                  id, category, title, level_req, min_level, max_level, description, lore,
                  target_type, target_id, target_monster_code, target_count, required_count,
                  reward_gold, reward_exp, reward_item_id, reward_item_count, map_id, npc_id,
                  status, prerequisite_quest_id, target_item_id, is_fixed, created_at
                ) VALUES (?, 'arminho_resources', ?, 'Nv. 1+', 1, 99, ?, ?, 'collect_item', ?, '', ?, ?, ?, ?, ?, 1, ?, 'arminho', 'active', ?, ?, 0, CURRENT_TIMESTAMP)
                ON CONFLICT(id) DO UPDATE SET
                  category='arminho_resources', title=excluded.title, description=excluded.description,
                  lore=excluded.lore, target_type='collect_item', target_id=excluded.target_id,
                  target_count=excluded.target_count, required_count=excluded.required_count,
                  reward_gold=excluded.reward_gold, reward_exp=excluded.reward_exp,
                  reward_item_id=excluded.reward_item_id, map_id=excluded.map_id, npc_id='arminho',
                  status='active', prerequisite_quest_id=excluded.prerequisite_quest_id,
                  target_item_id=excluded.target_item_id`,
          args: [id, title, desc, desc, target_item_id, target_count, target_count, reward_gold, reward_exp, reward_item_id || '', map_id, prereq, target_item_id]
        });
      }
    }
  },
  {
    version: "058_daily_and_pact_templates",
    description: "Registra templates/missões oficiais no banco para Pactos de O'Dimm, Diária Vernon Roche (Cap. 1-5) e Diária Ves (100 inimigos).",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_058_daily_and_pact_templates");

      const entries = [
        {
          id: "q_ves_daily_100",
          category: "ves_daily",
          title: "Treino Diário da Ves (100 Inimigos)",
          description: "Mate 100 inimigos hostis em qualquer mapa de combate e retorne à Ves. Reset diário às 00:00 (America/Sao_Paulo).",
          lore: "Nos Listras Azuis ninguém enferruja a lâmina. Cem alvos por dia mantêm o braço firme.",
          target_type: "kill_any",
          target_id: "any",
          target_count: 100,
          reward_gold: 650,
          reward_exp: 900,
          map_id: "pomarbranco",
          npc_id: "ves"
        },
        {
          id: "q_roche_daily_cap1",
          category: "roche_daily",
          title: "Patrulha Diária — Capítulo 1",
          description: "Limpe os mapas já desbloqueados do Capítulo 1 (10 abates do monstro principal de cada mapa). Reset diário às 00:00 BRT.",
          lore: "Vernon Roche exige relatórios limpos de cada território liberado sob sua jurisdição.",
          target_type: "roche_patrol",
          target_id: "cap_1",
          target_count: 10,
          reward_gold: 800,
          reward_exp: 1200,
          map_id: "pomarbranco",
          npc_id: "vernonroche"
        },
        {
          id: "q_roche_daily_cap2",
          category: "roche_daily",
          title: "Patrulha Diária — Capítulo 2",
          description: "Limpe os mapas já desbloqueados do Capítulo 2 (10 abates do monstro principal de cada mapa). Reset diário às 00:00 BRT.",
          lore: "As estradas de Teméria e Redânia exigem aço constante contra as pragas locais.",
          target_type: "roche_patrol",
          target_id: "cap_2",
          target_count: 10,
          reward_gold: 2500,
          reward_exp: 18000,
          map_id: "pomarbranco",
          npc_id: "vernonroche"
        },
        {
          id: "q_roche_daily_cap3",
          category: "roche_daily",
          title: "Patrulha Diária — Capítulo 3",
          description: "Limpe os mapas já desbloqueados do Capítulo 3 (10 abates do monstro principal de cada mapa). Reset diário às 00:00 BRT.",
          lore: "Mesmo sob o sol de Toussaint, os Listras Azuis mantêm as rotas livres de monstros.",
          target_type: "roche_patrol",
          target_id: "cap_3",
          target_count: 10,
          reward_gold: 5500,
          reward_exp: 65000,
          map_id: "pomarbranco",
          npc_id: "vernonroche"
        },
        {
          id: "q_roche_daily_cap4",
          category: "roche_daily",
          title: "Patrulha Diária — Capítulo 4",
          description: "Limpe os mapas já desbloqueados do Capítulo 4 (10 abates do monstro principal de cada mapa). Reset diário às 00:00 BRT.",
          lore: "As ilhas de Skellige testam a disciplina de qualquer patrulha em mares gelados.",
          target_type: "roche_patrol",
          target_id: "cap_4",
          target_count: 10,
          reward_gold: 9500,
          reward_exp: 160000,
          map_id: "pomarbranco",
          npc_id: "vernonroche"
        },
        {
          id: "q_roche_daily_cap5",
          category: "roche_daily",
          title: "Patrulha Diária — Capítulo 5",
          description: "Limpe os mapas já desbloqueados do Capítulo 5 (10 abates do monstro principal de cada mapa). Reset diário às 00:00 BRT.",
          lore: "Nas areias escaldantes de Ofieri, apenas os mais preparados sobrevivem à patrulha.",
          target_type: "roche_patrol",
          target_id: "cap_5",
          target_count: 10,
          reward_gold: 16000,
          reward_exp: 380000,
          map_id: "pomarbranco",
          npc_id: "vernonroche"
        },
        {
          id: "q_gaunter_pact_tpl",
          category: "gaunter_pacts",
          title: "Pactos de O'Dimm (Dinâmico: Modelos A, B, C)",
          description: "Sorteio server-side: Modelo A (20/30/50 monstros sem morrer), Modelo B (10/20/30 inimigos com herói desbloqueado sorteado), Modelo C (10x Chefe de mapa <= nível).",
          lore: "Gaunter O'Dimm nunca oferece o mesmo contrato duas vezes sem cobrar atenção absoluta.",
          target_type: "gaunter_pact",
          target_id: "dynamic",
          target_count: 1,
          reward_gold: 1000,
          reward_exp: 2500,
          map_id: "pomarbranco",
          npc_id: "gaunter"
        }
      ];

      for (const e of entries) {
        await client.execute({
          sql: `INSERT INTO game_quests (
                  id, category, title, level_req, min_level, max_level, description, lore,
                  target_type, target_id, target_monster_code, target_count, required_count,
                  reward_gold, reward_exp, reward_item_id, reward_item_count, map_id, npc_id,
                  status, prerequisite_quest_id, is_fixed, created_at
                ) VALUES (?, ?, ?, 'Nv. 1+', 1, 99, ?, ?, ?, ?, '', ?, ?, ?, ?, '', 1, ?, ?, 'active', NULL, 0, CURRENT_TIMESTAMP)
                ON CONFLICT(id) DO UPDATE SET
                  category=excluded.category, title=excluded.title, description=excluded.description,
                  lore=excluded.lore, target_type=excluded.target_type, target_id=excluded.target_id,
                  target_count=excluded.target_count, required_count=excluded.required_count,
                  reward_gold=excluded.reward_gold, reward_exp=excluded.reward_exp,
                  npc_id=excluded.npc_id, status='active'`,
          args: [e.id, e.category, e.title, e.description, e.lore, e.target_type, e.target_id, e.target_count, e.target_count, e.reward_gold, e.reward_exp, e.map_id, e.npc_id]
        });
      }
    }
  },
  {
    version: "059_audit_pre_qa_cleanup",
    description: "Oculta missões legadas conflitantes (q_roche_00..10 e q_ves_daily_<mapa>) para evitar duplicatas com q_roche_daily_cap* e q_ves_daily_100.",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_059_audit_pre_qa_cleanup");
      await client.execute("UPDATE game_quests SET status = 'hidden' WHERE id IN ('q_roche_00','q_roche_01','q_roche_02','q_roche_03','q_roche_04','q_roche_05','q_roche_06','q_roche_07','q_roche_08','q_roche_09','q_roche_10')");
      await client.execute("UPDATE game_quests SET status = 'hidden' WHERE id LIKE 'q_ves_daily_%' AND id != 'q_ves_daily_100'");
    }
  },
  {
    version: "060_qa_emergency_quest_cleanup",
    description: "Oculta missões legadas órfãs (q_deliver_peles_ves, food_carne count=4, etc.) e limpa missões ocultas ativas em character_quests.",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_060_qa_emergency_quest_cleanup");
      await client.execute("UPDATE game_quests SET status = 'hidden' WHERE id IN ('q_deliver_peles_ves')");
      await client.execute("UPDATE game_quests SET status = 'hidden' WHERE (LOWER(COALESCE(target_id, '')) = 'food_carne' OR LOWER(COALESCE(target_item_id, '')) = 'food_carne') AND target_count = 4");
      await client.execute("DELETE FROM character_quests WHERE status = 'active' AND quest_id IN (SELECT id FROM game_quests WHERE status = 'hidden')");
    }
  },
  {
    version: "061_enable_maintenance_mode",
    description: "Ativa modo manutenção inicial (apenas ADM pode logar até ser desativado no painel).",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_061_enable_maintenance_mode");
      await client.execute({
        sql: "INSERT OR REPLACE INTO server_settings (key, value) VALUES (?, ?)",
        args: [
          "maintenance_mode",
          JSON.stringify({
            offline: true,
            preset: "maintenance",
            message: "Servidor em manutenção para ajustes finais. Apenas administradores podem acessar no momento."
          })
        ]
      });
    }
  },
  {
    version: "062_vfx_visual_bible_refactor",
    description: "Refatoração visual de VFX (Bíblia Visual Enxuta) para heróis e monstros/bosses sem alterar mecânicas.",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_062_vfx_visual_bible_refactor");

      // [hero_id, slot, animation_id, forceVfxMode]
      const heroUpdates = [
        ["cerys", 3, "anim_Howl", true],
        ["cerys", 5, "anim_30FPS_FA01_01_Slash", false],
        ["cerys", 6, "anim_StateUp1", false],
        ["cerys", 8, "anim_aw_slashes_slash_spin", true],
        ["ciri", 2, "anim_30FPS_FA01_01_Slash", false],
        ["ciri", 3, "anim_aw_impacts_hit_heavy_blood", true],
        ["ciri", 5, "anim_30FPS_FA01_10_Burst", true],
        ["dandelion", 8, "anim_Holy3", true],
        ["dettlaff", 1, "anim_aw_slashes_claw_swipe", false],
        ["dettlaff", 4, "anim_aw_explosions_explosion_dark_blood", false],
        ["dettlaff", 5, "anim_ClawSpecial2", false],
        ["dettlaff", 6, "anim_Absorb", true],
        ["dettlaff", 7, "anim_Howl", true],
        ["dettlaff", 8, "anim_aw_explosions_explosion_dark_blood", false],
        ["dijkstra", 3, "anim_Mist", false],
        ["eskel", 3, "anim_Wind2", false],
        ["filippa", 3, "anim_Ice4", false],
        ["filippa", 8, "anim_Thunder5", false],
        ["fringilla", 2, "anim_aw_explosions_explosion_dark_fire", false],
        ["fringilla", 6, "anim_Darkness4", false],
        ["fringilla", 7, "anim_aw_buffs_teleport_in", false],
        ["geralt", 2, "anim_Fire1", false],
        ["geralt", 3, "anim_Wind2", false],
        ["geralt", 8, "anim_aw_slashes_slash_heavy", false],
        ["hjalmar", 5, "anim_aw_slashes_slash_spin", true],
        ["hjalmar", 6, "anim_aw_buffs_buff_up", false],
        ["hjalmar", 8, "anim_aw_slashes_slash_heavy", false],
        ["iorveth", 7, "anim_StatePoison", false],
        ["keira", 5, "anim_Thunder4", false],
        ["lambert", 3, "anim_Wind2", false],
        ["lambert", 6, "anim_StateChaos", false],
        ["letho", 7, "anim_StateChaos", false],
        ["morkvarg", 1, "anim_aw_slashes_claw_swipe", false],
        ["morkvarg", 2, "anim_aw_impacts_hit_heavy_blood", false],
        ["morkvarg", 6, "anim_aw_buffs_buff_up", false],
        ["morkvarg", 7, "anim_ClawSpecial2", false],
        ["morkvarg", 8, "anim_aw_buffs_buff_up", false],
        ["olgierd", 5, "anim_SlashSpecial3", false],
        ["olgierd", 8, "anim_aw_slashes_slash_heavy", false],
        ["priscilla", 6, "anim_30FPS_FA01_08_Shield", true],
        ["priscilla", 8, "anim_Revival2", true],
        ["regis", 2, "anim_aw_slashes_claw_swipe", false],
        ["regis", 8, "anim_aw_explosions_explosion_dark_blood", true],
        ["shani", 1, "anim_aw_impacts_hit_heavy_toxic", false],
        ["shani", 3, "anim_aw_impacts_hit_heavy_blood", true],
        ["shani", 7, "anim_aw_impacts_hit_critical_blood", true],
        ["shani", 8, "anim_Holy5", true],
        ["syanna", 5, "anim_aw_slashes_slash_spin", true],
        ["triss", 3, "anim_Fire3", false],
        ["triss", 4, "anim_aw_explosions_explosion_energy_fire", false],
        ["triss", 6, "anim_Holy2", false],
        ["vivienne", 2, "anim_Wind2", false],
        ["vivienne", 3, "anim_Wind5", false],
        ["vivienne", 5, "anim_Darkness4", false],
        ["vivienne", 7, "anim_30FPS_FA01_08_Shield", false],
        ["vivienne", 8, "anim_Holy5", false],
        ["vlodimir", 6, "anim_SlashIce", false],
        ["vlodimir", 8, "anim_Darkness5", true],
        ["yennefer", 3, "anim_Darkness4", false],
        ["yennefer", 4, "anim_aw_buffs_teleport_in", false],
        ["yennefer", 6, "anim_Darkness5", false],
        ["zoltan", 3, "anim_Howl", true],
        ["zoltan", 5, "anim_aw_slashes_slash_spin", true],
        ["zoltan", 6, "anim_StateUp1", false],
        ["zoltan", 8, "anim_30FPS_FA01_08_Shield", false],
      ];

      for (const [heroId, slot, animId, forceVfxMode] of heroUpdates) {
        if (forceVfxMode) {
          const curRes = await client.execute({
            sql: "SELECT vfx_override FROM skills WHERE hero_id = ? AND slot = ?",
            args: [heroId, slot],
          });
          let ov = {};
          try {
            if (curRes.rows[0]?.vfx_override) {
              ov = JSON.parse(curRes.rows[0].vfx_override);
            }
          } catch {}
          ov.meleeEngine = { ...(ov.meleeEngine || {}), enabled: false };
          await client.execute({
            sql: "UPDATE skills SET animation_id = ?, vfx_override = ? WHERE hero_id = ? AND slot = ?",
            args: [animId, JSON.stringify(ov), heroId, slot],
          });
        } else {
          await client.execute({
            sql: "UPDATE skills SET animation_id = ? WHERE hero_id = ? AND slot = ?",
            args: [animId, heroId, slot],
          });
        }
      }

      const monsterSkillVfx = [
        ["afogador", "Garras de Lodo", "anim_aw_slashes_claw_swipe"],
        ["carnical", "Garras Vorazes", "anim_aw_slashes_claw_swipe"],
        ["lobo", "Mordida", "anim_aw_slashes_claw_swipe"],
        ["nekker", "Emboscada de Bando", "anim_aw_slashes_claw_swipe"],
        ["pantera", "Salto Felino", "anim_aw_slashes_claw_swipe"],
        ["harpia", "Rasante Inevitável", "anim_aw_slashes_claw_swipe"],
        ["ekkimu", "Garra Sangrenta", "anim_aw_impacts_hit_heavy_blood"],
        ["boss_morkvarg", "Estraçalhar", "anim_aw_impacts_hit_heavy_blood"],
        ["dlc_nightfall", "Eclipse Carmesim", "anim_aw_impacts_hit_heavy_blood"],
        ["dlc_denvis", "Investida Carmesim", "anim_aw_impacts_hit_heavy_blood"],
        ["dlc_boss_lysandro", "Corte Incurável", "anim_aw_impacts_hit_heavy_blood"],
        ["anfisbena", "Mordida Bilateral", "anim_aw_impacts_hit_heavy_blood"],
        ["berserker", "Frenesi de Garras", "anim_aw_impacts_hit_heavy_blood"],
        ["chorabash", "Sequência de Abate", "anim_aw_impacts_hit_heavy_blood"],
        ["esfinge", "Garras Soberanas", "anim_aw_impacts_hit_heavy_blood"],
        ["warg", "Mordida Rápida", "anim_aw_impacts_hit_heavy_blood"],
        ["carnical_atroz", "Garra Atroz", "anim_aw_impacts_hit_heavy_blood"],
        ["erinia", "Garra Cortante", "anim_aw_impacts_hit_heavy_blood"],
        ["ulfhedinn", "Mordida Feroz", "anim_aw_impacts_hit_heavy_blood"],
        ["cerberus_cacada", "Garra Gélida", "anim_SlashIce"],
        ["boss_eredin", "Corte Espectral", "anim_SlashIce"],
        ["boss_imlerith", "Ruptura Glacial", "anim_Ice5"],
        ["boss_imlerith", "Investida Devastadora", "anim_HitSpecial2"],
        ["protofleder", "Corte Relâmpago", "anim_SlashThunder"],
        ["geels_reflexo", "Raio Ilusório", "anim_Thunder4"],
        ["barghest", "Chama Espectral", "anim_aw_explosions_explosion_dark_fire"],
        ["sereia", "Investida Aquática", "anim_Water2"],
        ["guerreiro_vodyanoi", "Lança Abissal", "anim_Water2"],
        ["arachna", "Jato de Ácido", "anim_StatePoison"],
        ["harrisi", "Teia & Jato Ácido", "anim_StatePoison"],
        ["manticora", "Ferroada Letal", "anim_StatePoison"],
        ["rato", "Mordida Séptica", "anim_StatePoison"],
        ["harrisi", "Combustão Venenosa", "anim_aw_explosions_explosion_toxic"],
        ["kayran", "Jato Tóxico / Esmagamento de Arena", "anim_aw_explosions_explosion_toxic"],
        ["assassino_da_salamandra", "Lâmina Tóxica", "anim_aw_impacts_hit_heavy_toxic"],
        ["guerreiroendriuga", "Pinça Debilitante", "anim_aw_impacts_hit_heavy_toxic"],
        ["aracnaquintinosa", "Golpe Oportunista", "anim_aw_impacts_hit_heavy_toxic"],
        ["kikimore", "Grito de Enxame", "anim_Howl"],
        ["nekker_warrior", "Grito de Guerra", "anim_Howl"],
        ["rainha_endriuga", "Chamado da Colônia", "anim_Howl"],
        ["dlc_rainha_branca", "Fios de Osso e Sangue", "anim_aw_explosions_explosion_dark_blood"],
        ["tecela", "Teia de Sangue", "anim_aw_explosions_explosion_dark_blood"],
        ["chernobog", "Explosão de Maldição", "anim_Darkness4"],
        ["dlc_boss_darko", "Prisão Umbral", "anim_Darkness4"],
        ["dlc_etereo_darko", "Eco Sombrio", "anim_Darkness4"],
        ["damadapeste", "Maldição Pestilenta", "anim_Darkness4"],
        ["bruxa_ma", "Caldeirão Amaldiçoado", "anim_Darkness4"],
        ["dlc_nightfall", "Mortalha da Noite", "anim_Darkness4"],
        ["peryton", "Galope Espectral", "anim_Darkness4"],
        ["liche", "Sombra da Floresta Antiga", "anim_Darkness5"],
        ["liche_anciao", "Explosão do Abismo", "anim_Darkness5"],
        ["dlc_mabel", "Selo do Silêncio", "anim_StateSilent"],
        ["jenny_dos_bosques", "Lamento Paralisante", "anim_StateParalys"],
        ["aracnomorfo", "Teia Paralisante", "anim_StateParalys"],
        ["boss_geels", "Reflexo Ancestral", "anim_Magic1"],
        ["gaunter_odimm_boss", "Relógio Reverso", "anim_Magic1"],
        ["nevoloso", "Névoa Ilusória", "anim_Mist"],
        ["aranha_gigante_da_zerrikania", "Casulo de Teia", "anim_Mist"],
        ["djinn", "Vórtice Planar", "anim_Wind5"],
        ["basilisco_de_prata", "Mergulho Prateado", "anim_Wind2"],
        ["cocatriz", "Golpe de Asa e Cauda", "anim_Wind2"],
        ["ekhnidea", "Grito das Ondas", "anim_Wind2"],
        ["harpia_celaeno", "Chuva de Penas", "anim_Wind2"],
        ["opinicus", "Rajada de Asas", "anim_Wind2"],
        ["silfide_arcana", "Rajada Arcana", "anim_Wind2"],
        ["tatterwing", "Rasante das Dunas", "anim_Wind2"],
        ["gruteiro", "Raízes Perfurantes", "anim_aw_spells_earth_rockspike"],
        ["kernun", "Raízes do Relíquia", "anim_aw_spells_earth_rockspike"],
        ["verdum", "Raízes Profanas", "anim_aw_spells_earth_rockspike"],
        ["yghern", "Chuva de Espinhos", "anim_aw_spells_earth_rockspike"],
        ["perfuroso", "Rajada de Espinhos", "anim_aw_spells_earth_rockspike"],
        ["dlc_alex_tauren", "Lâmina Verdadeira", "anim_30FPS_FA01_01_Slash"],
        ["dlc_boss_nargor", "Investida de Rompimento", "anim_30FPS_FA01_01_Slash"],
        ["armored_hound", "Investida Blindada", "anim_30FPS_FA01_01_Slash"],
        ["cocatriz", "Investida Perfurante", "anim_30FPS_FA01_01_Slash"],
        ["grifo", "Golpe Físico Perfurante", "anim_30FPS_FA01_01_Slash"],
        ["hirikka", "Investida Feral", "anim_30FPS_FA01_01_Slash"],
        ["vigilosaur", "Investida Escamada", "anim_30FPS_FA01_01_Slash"],
        ["rainha_endriuga", "Ferroada Real", "anim_30FPS_FA01_01_Slash"],
        ["ekhnidea", "Investida Rasante", "anim_30FPS_FA01_01_Slash"],
        ["melusine", "Bote em Zigue-Zague", "anim_30FPS_FA01_01_Slash"],
        ["aeschna", "Arpão de Mandíbulas", "anim_30FPS_FA01_01_Slash"],
        ["dlc_soldados_ordem", "Estocada de Falange", "anim_30FPS_FA01_02_Thrust"],
        ["dlc_thalorien", "Estocada Disciplinada", "anim_30FPS_FA01_02_Thrust"],
        ["alquimista", "Esmagamento do Cutelo", "anim_HitSpecial2"],
        ["gargula", "Esmagar Armadura", "anim_HitSpecial2"],
        ["equinope", "Investida Violenta", "anim_HitSpecial2"],
        ["pryskirniks", "Salto Espinhoso", "anim_HitSpecial2"],
        ["javali_selvagem", "Carga Selvagem", "anim_30FPS_FA01_03_Punch"],
        ["javali_de_toussaint", "Investida de Manada", "anim_30FPS_FA01_03_Punch"],
      ];

      const byMob = new Map();
      for (const [mobId, skillName, vfxId] of monsterSkillVfx) {
        if (!byMob.has(mobId)) byMob.set(mobId, []);
        byMob.get(mobId).push([skillName, vfxId]);
      }

      for (const [mobId, pairs] of byMob.entries()) {
        const res = await client.execute({ sql: "SELECT skills FROM monsters WHERE id = ?", args: [mobId] });
        if (!res.rows.length) continue;
        let skillsObj = {};
        try {
          skillsObj = JSON.parse(res.rows[0].skills || "{}");
        } catch {
          continue;
        }
        let changed = false;
        for (const [skillName, vfxId] of pairs) {
          for (const sk of Object.values(skillsObj)) {
            if (sk && sk.name === skillName) {
              sk.vfx = vfxId;
              changed = true;
            }
          }
        }
        if (changed) {
          await client.execute({
            sql: "UPDATE monsters SET skills = ? WHERE id = ?",
            args: [JSON.stringify(skillsObj), mobId],
          });
        }
      }
    }
  },
  {
    version: "063_vfx_visual_inspection_pass",
    description: "Padronização visual real (Kit Enxuto) com projéteis em voo para magos/ranged/monstros e limpeza de vfx_override.",
    async up(client) {
      await runLocalSqliteBackup("pre_mig_063_vfx_visual_inspection_pass");

      // [hero_id, slot, animation_id, vfx_override_json_or_null]
      const heroPass = [
        // TRISS MERIGOLD (Padrão Ouro Fogo)
        ["triss", 1, "pvfx:projectiles/fireball-flight", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["triss", 2, "pvfx:projectiles/fireball-flight", JSON.stringify({ scale: 1.35, meleeEngine: { enabled: false } })],
        ["triss", 3, "pvfx:fire/fire-breath", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["triss", 4, "pvfx:fire/flame-ring", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["triss", 5, "pvfx:explosions/fire-nova", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["triss", 6, "pvfx:holy/holy-heal", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["triss", 7, "pvfx:fire/fire-dash", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["triss", 8, "pvfx:fire/meteor-strike", JSON.stringify({ meleeEngine: { enabled: false } })],

        // YENNEFER (Raio / Sombra / Corvo)
        ["yennefer", 1, "pvfx:projectiles/lightning-bolt-flight", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["yennefer", 3, "pvfx:shadow/shadow-burst", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["yennefer", 4, "pvfx:arcane/teleport-in", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["yennefer", 5, "pvfx:wind/wind-slash-wave", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["yennefer", 6, "pvfx:shadow/shadow-burst", JSON.stringify({ scale: 1.25, meleeEngine: { enabled: false } })],
        ["yennefer", 8, "pvfx:lightning/lightning-strike", JSON.stringify({ meleeEngine: { enabled: false } })],

        // KEIRA METZ (Raio / Luz / Barreira)
        ["keira", 1, "pvfx:projectiles/lightning-bolt-flight", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["keira", 2, "pvfx:wind/wind-slash-wave", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["keira", 3, "pvfx:holy/holy-heal", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["keira", 4, "pvfx:holy/shield-bubble", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["keira", 5, "pvfx:lightning/lightning-strike", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["keira", 6, "pvfx:holy/regen-aura", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["keira", 8, "pvfx:lightning/lightning-strike", JSON.stringify({ scale: 1.25, meleeEngine: { enabled: false } })],

        // FILIPPA EILHART (Arcano / Coruja / Cristal / Raio)
        ["filippa", 1, "pvfx:projectiles/arcane-bolt-flight", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["filippa", 3, "pvfx:ice/frost-nova", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["filippa", 4, "pvfx:wind/wind-slash-wave", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["filippa", 6, "pvfx:holy/shield-bubble", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["filippa", 8, "pvfx:lightning/lightning-strike", JSON.stringify({ meleeEngine: { enabled: false } })],

        // FRINGILLA VIGO (Sombra / Espelhos)
        ["fringilla", 1, "pvfx:projectiles/shadow-bolt-flight", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["fringilla", 2, "pvfx:projectiles/shadow-bolt-flight", JSON.stringify({ scale: 1.3, meleeEngine: { enabled: false } })],
        ["fringilla", 6, "pvfx:shadow/shadow-burst", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["fringilla", 7, "pvfx:arcane/teleport-in", JSON.stringify({ meleeEngine: { enabled: false } })],

        // VIVIENNE (Vento / Dourado)
        ["vivienne", 1, "pvfx:projectiles/holy-lance-flight", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["vivienne", 2, "pvfx:wind/wind-slash-wave", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["vivienne", 3, "pvfx:wind/tornado", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["vivienne", 5, "pvfx:projectiles/shadow-bolt-flight", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["vivienne", 6, "pvfx:projectiles/holy-lance-flight", JSON.stringify({ scale: 1.25, meleeEngine: { enabled: false } })],
        ["vivienne", 7, "pvfx:holy/shield-bubble", JSON.stringify({ meleeEngine: { enabled: false } })],

        // BRUXOS PADRONIZADOS (Igni, Aard, Quen, Yrden, Axii)
        ["geralt", 2, "pvfx:fire/fire-breath", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["geralt", 3, "pvfx:wind/wind-slash-wave", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["geralt", 4, "pvfx:holy/shield-bubble", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["geralt", 5, "pvfx:arcane/magic-circle", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["eskel", 2, "pvfx:fire/fire-breath", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["eskel", 3, "pvfx:wind/wind-slash-wave", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["eskel", 4, "pvfx:holy/shield-bubble", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["eskel", 5, "pvfx:arcane/magic-circle", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["lambert", 2, "pvfx:explosions/fire-nova", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["lambert", 3, "pvfx:wind/wind-slash-wave", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["lambert", 4, "pvfx:holy/shield-bubble", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["lambert", 5, "pvfx:arcane/magic-circle", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["lambert", 7, "pvfx:explosions/fire-nova", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["lambert", 8, "pvfx:ice/frost-nova", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["letho", 2, "pvfx:arcane/magic-circle", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["letho", 3, "pvfx:wind/wind-slash-wave", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["letho", 4, "pvfx:holy/shield-bubble", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["letho", 5, "pvfx:fire/fire-breath", JSON.stringify({ meleeEngine: { enabled: false } })],

        // ARQUEIRO & SUPORTE & SANGUE
        ["iorveth", 3, "pvfx:projectiles/arrow-flight", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["iorveth", 4, "pvfx:wind/wind-slash-wave", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["iorveth", 7, "pvfx:nature/poison-cloud", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["iorveth", 8, "pvfx:projectiles/arrow-flight", JSON.stringify({ scale: 1.3, meleeEngine: { enabled: false } })],
        ["shani", 2, "pvfx:holy/holy-heal", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["shani", 6, "pvfx:holy/holy-heal", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["priscilla", 5, "pvfx:holy/holy-heal", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["priscilla", 6, "pvfx:holy/shield-bubble", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["dandelion", 6, "pvfx:holy/regen-aura", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["regis", 1, "pvfx:projectiles/acid-glob-flight", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["regis", 6, "pvfx:holy/holy-heal", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["regis", 8, "pvfx:shadow/blood-nova", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["dettlaff", 4, "pvfx:shadow/blood-nova", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["dettlaff", 8, "pvfx:shadow/blood-nova", JSON.stringify({ scale: 1.25, meleeEngine: { enabled: false } })],
        ["saskia", 2, "pvfx:fire/fire-breath", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["saskia", 5, "pvfx:fire/flame-ring", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["saskia", 7, "pvfx:fire/meteor-strike", JSON.stringify({ meleeEngine: { enabled: false } })],
        ["saskia", 8, "pvfx:explosions/fire-nova", JSON.stringify({ meleeEngine: { enabled: false } })],
      ];

      for (const [heroId, slot, animId, ovJson] of heroPass) {
        await client.execute({
          sql: "UPDATE skills SET animation_id = ?, vfx_override = ? WHERE hero_id = ? AND slot = ?",
          args: [animId, ovJson, heroId, slot],
        });
      }

      // Monstros ranged que cospem/disparam projéteis + áreas coerentes
      const mobPass = [
        ["arachna", "Jato de Ácido", "pvfx:projectiles/acid-glob-flight"],
        ["manticora", "Ferroada Letal", "pvfx:projectiles/acid-glob-flight"],
        ["boss_caranthir", "Lança Glacial", "pvfx:projectiles/ice-shard-flight"],
        ["boss_imlerith", "Ruptura Glacial", "pvfx:ice/frost-nova"],
        ["geels_reflexo", "Raio Ilusório", "pvfx:projectiles/lightning-bolt-flight"],
        ["djinn", "Tempestade dos Desejos", "pvfx:lightning/lightning-strike"],
        ["djinn", "Vórtice Planar", "pvfx:wind/tornado"],
        ["sereia", "Investida Aquática", "pvfx:projectiles/water-bolt-flight"],
        ["guerreiro_vodyanoi", "Lança Abissal", "pvfx:projectiles/water-bolt-flight"],
        ["perfuroso", "Rajada de Espinhos", "pvfx:projectiles/thorn-shot-flight"],
        ["bruxa_ma", "Rasante de Fogo", "pvfx:projectiles/fireball-flight"],
        ["damadapeste", "Nuvem de Veneno", "pvfx:nature/poison-cloud"],
        ["liche", "Sombra da Floresta Antiga", "pvfx:shadow/shadow-burst"],
        ["liche_anciao", "Explosão do Abismo", "pvfx:shadow/shadow-burst"],
        ["boss_geels", "Reflexo Ancestral", "pvfx:arcane/magic-circle"],
        ["gaunter_odimm_boss", "Relógio Reverso", "pvfx:arcane/magic-circle"],
        ["dlc_rainha_branca", "Fios de Osso e Sangue", "pvfx:shadow/blood-nova"],
        ["tecela", "Teia de Sangue", "pvfx:shadow/blood-nova"],
      ];

      const byMob = new Map();
      for (const [mobId, skillName, vfxId] of mobPass) {
        if (!byMob.has(mobId)) byMob.set(mobId, []);
        byMob.get(mobId).push([skillName, vfxId]);
      }
      for (const [mobId, pairs] of byMob.entries()) {
        const res = await client.execute({ sql: "SELECT skills FROM monsters WHERE id = ?", args: [mobId] });
        if (!res.rows.length) continue;
        let obj = {};
        try { obj = JSON.parse(res.rows[0].skills || "{}"); } catch { continue; }
        let changed = false;
        for (const [skName, vfxId] of pairs) {
          for (const sk of Object.values(obj)) {
            if (sk && sk.name === skName) {
              sk.vfx = vfxId;
              changed = true;
            }
          }
        }
        if (changed) {
          await client.execute({
            sql: "UPDATE monsters SET skills = ? WHERE id = ?",
            args: [JSON.stringify(obj), mobId],
          });
        }
      }
    }
  }
];

export async function runMigrations() {
  await enableForeignKeys();

  try {
    await db.execute("DROP INDEX IF EXISTS idx_characters_name_nocase");
  } catch {}
  try {
    const charCols = new Set((await db.execute("PRAGMA table_info(characters)")).rows.map((r) => String(r.name)));
    if (!charCols.has("save_ts")) {
      await db.execute("ALTER TABLE characters ADD COLUMN save_ts INTEGER DEFAULT 0");
    }
  } catch (err) {
    console.warn("[Migrations] Aviso ao garantir save_ts em characters:", err.message);
  }

  try {
    const skillCols = new Set((await db.execute("PRAGMA table_info(skills)")).rows.map((r) => String(r.name)));
    if (!skillCols.has("max_targets")) {
      await db.execute("ALTER TABLE skills ADD COLUMN max_targets INTEGER DEFAULT 1");
      await db.execute("UPDATE skills SET max_targets = 3 WHERE target_mode = 'line'");
      await db.execute("UPDATE skills SET max_targets = 4 WHERE target_mode IN ('area_target', 'aoe_self', 'aoe_enemies')");
      await db.execute("UPDATE skills SET max_targets = 5 WHERE slot = 8 AND target_mode IN ('area_target', 'aoe_self', 'aoe_enemies', 'line')");
    }
    await db.execute(
      skillCols.has("aoe_radius")
        ? "UPDATE skills SET target_mode = 'single', max_targets = 1, radius = 0, aoe_radius = 0 WHERE slot = 1"
        : "UPDATE skills SET target_mode = 'single', max_targets = 1, radius = 0 WHERE slot = 1"
    );
  } catch (err) {
    console.warn("[Migrations] Aviso ao garantir max_targets em skills:", err.message);
  }

  try {
    const seCols = new Set((await db.execute("PRAGMA table_info(status_effects)")).rows.map((r) => String(r.name)));
    const seAdds = [
      ["category", "TEXT DEFAULT 'buff'"],
      ["default_duration_ms", "INTEGER DEFAULT 6000"],
      ["tick_interval_ms", "INTEGER DEFAULT 1000"],
      ["potency_pct", "REAL DEFAULT 0"],
      ["blocks_move", "INTEGER DEFAULT 0"],
      ["blocks_attack", "INTEGER DEFAULT 0"],
      ["blocks_skill", "INTEGER DEFAULT 0"],
      ["icon_url", "TEXT DEFAULT ''"],
      ["tint_color", "TEXT DEFAULT ''"],
      ["chat_message", "TEXT DEFAULT ''"]
    ];
    for (const [col, def] of seAdds) {
      if (!seCols.has(col)) await db.execute(`ALTER TABLE status_effects ADD COLUMN ${col} ${def}`);
    }
    await db.execute("UPDATE status_effects SET icon_url = '/assets/icons/status/' || id || '.svg' WHERE icon_url IS NULL OR icon_url = ''");
    await db.execute("UPDATE status_effects SET category = COALESCE(NULLIF(category,''), type, 'buff')");
    await db.execute("UPDATE status_effects SET default_duration_ms = COALESCE(NULLIF(default_duration_ms,0), duration_ms, 6000)");
    await db.execute("UPDATE status_effects SET tick_interval_ms = COALESCE(NULLIF(tick_interval_ms,0), tick_ms, 1000)");
  } catch (err) {
    console.warn("[Migrations] Aviso ao garantir schema status_effects:", err.message);
  }

  try {
    const curRows = await db.execute("SELECT inv.id, inv.character_id, inv.quantity FROM inventory inv LEFT JOIN items it ON inv.item_id = it.id WHERE inv.item_id = 'item_gold' OR inv.item_id LIKE 'coroa%' OR it.type = 'currency'");
    for (const r of curRows.rows) {
      const addG = Math.max(1, Number(r.quantity || 1));
      await db.execute({ sql: "UPDATE characters SET gold = COALESCE(gold, 0) + ? WHERE id = ?", args: [addG, r.character_id] });
      await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [r.id] });
    }
  } catch (err) {
    console.warn("[Migrations] Aviso ao converter moedas antigas da mochila:", err.message);
  }

  try {
    await db.execute("CREATE TABLE IF NOT EXISTS server_settings (key TEXT PRIMARY KEY, value TEXT)");
    await db.execute({
      sql: "INSERT OR IGNORE INTO server_settings (key, value) VALUES (?, ?)",
      args: ["maintenance_mode", JSON.stringify({ offline: false, preset: "beta", message: "Próxima etapa da fase Beta não está liberada ainda..." })]
    });
  } catch (err) {
    console.warn("[Migrations] Aviso ao criar server_settings:", err.message);
  }

  // Garante colunas e catálogo de Pesca, Mineração, Pérolas (full_sell_value = 1) e Rei Pescador
  try {
    const itInfo = await db.execute("PRAGMA table_info(items)");
    const itCols = new Set(itInfo.rows.map((r) => String(r.name)));
    if (!itCols.has("max_durability")) {
      await db.execute("ALTER TABLE items ADD COLUMN max_durability INTEGER NOT NULL DEFAULT 0");
    }
    if (!itCols.has("full_sell_value")) {
      await db.execute("ALTER TABLE items ADD COLUMN full_sell_value INTEGER NOT NULL DEFAULT 0");
    }

    const coreGatherItems = [
      { id: "vara_pesca", name: "Vara de Pesca", type: "tool", desc: "Vara rústica para pescar nos pontos com bolhas na beira da água.", value: 90, rarity: "common", icon: "/assets/items/vara_pesca.png", use_effect: null, max_stack: 1, max_durability: 10, full_sell_value: 0 },
      { id: "picareta", name: "Picareta", type: "tool", desc: "Picareta resistente usada para extrair minérios e cristais em rochas de cavernas.", value: 185, rarity: "common", icon: "/assets/items/picareta.png", use_effect: null, max_stack: 1, max_durability: 10, full_sell_value: 0 },
      { id: "pergaminho_viagem_rapida", name: "Pergaminho de Viagem Rápida", type: "consumable", desc: "Permite teleportar instantaneamente para qualquer mapa já desbloqueado sem precisar retornar ao Pomar Branco.", value: 300, rarity: "uncommon", icon: "📜", use_effect: "fast_travel_scroll", max_stack: 99, max_durability: 0, full_sell_value: 0 },
      { id: "holograma_kaen_glahel", name: "Holograma de Kaen Glahel", type: "key_item", desc: "Artefato arcano Aen Elle entregue após cumprir todos os contratos do Pomar Branco. Concede acesso ao Capítulo 6 — DLC Autoral (Daevon — Kaedwen, Lv 50+).", value: 0, rarity: "legendary", icon: "/assets/items/holograma_kaen_glahel.svg", use_effect: "kaen_hologram", max_stack: 1, max_durability: 0, full_sell_value: 0, tradeable: 0 },
      { id: "peixe", name: "Peixe", type: "consumable", desc: "Peixe fresco assado na brasa. Recupera 15% de HP e 15% de Energia.", value: 6, rarity: "common", icon: "/assets/icons/witcher3/icon_tw3_consumivel_001.png", use_effect: JSON.stringify([{ action: "healHpPct", pct: 15 }, { action: "healEnergyPct", pct: 15 }]), max_stack: 99, max_durability: 0, full_sell_value: 0 },
      { id: "perola", name: "Pérola", type: "material", desc: "Pérola luminosa encontrada ao pescar. Comerciantes pagam 100% do valor.", value: 120, rarity: "rare", icon: "/assets/icons/witcher3/icon_tw3_gema_010.png", use_effect: null, max_stack: 99, max_durability: 0, full_sell_value: 1 },
      { id: "perola_negra", name: "Pérola Negra", type: "material", desc: "Raríssima pérola negra abissal. Vale 100% na venda ou pode ser trocada por Gwent com o Rei Pescador.", value: 280, rarity: "epic", icon: "/assets/icons/witcher3/icon_tw3_gema_012.png", use_effect: null, max_stack: 99, max_durability: 0, full_sell_value: 1 },
      { id: "mat_lingote_dimeritio", name: "Lingote de Dimerítio", type: "material", desc: "Liga metálica rara capaz de conter energia mágica.", value: 1100, rarity: "epic", icon: "/assets/icons/witcher3/icon_tw3_pocion_002.png", use_effect: null, max_stack: 99, max_durability: 0, full_sell_value: 0 }
    ];
    await db.execute("DELETE FROM items WHERE id = 'mat_vermilion'");

    for (const it of coreGatherItems) {
      await db.execute({
        sql: `INSERT INTO items (id, code, name, type, description, value, stat_bonus, icon, rarity, equip_slot, use_effect, max_stack, tradeable, icon_url, allowed_heroes, status, max_durability, full_sell_value)
              VALUES (?, ?, ?, ?, ?, ?, '{}', ?, ?, NULL, ?, ?, 1, ?, '[]', 'active', ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                name = COALESCE(NULLIF(items.name, ''), excluded.name),
                icon = CASE WHEN excluded.id IN ('vara_pesca', 'picareta') THEN excluded.icon ELSE COALESCE(NULLIF(items.icon, ''), excluded.icon) END,
                icon_url = CASE WHEN excluded.id IN ('vara_pesca', 'picareta') THEN excluded.icon_url ELSE COALESCE(NULLIF(items.icon_url, ''), excluded.icon_url) END,
                value = CASE WHEN excluded.id IN ('peixe', 'perola', 'perola_negra') THEN excluded.value ELSE items.value END,
                use_effect = CASE WHEN excluded.id = 'peixe' THEN excluded.use_effect ELSE items.use_effect END,
                max_durability = CASE WHEN excluded.max_durability > 0 THEN excluded.max_durability ELSE COALESCE(items.max_durability, 0) END,
                full_sell_value = CASE WHEN excluded.full_sell_value = 1 THEN 1 ELSE COALESCE(items.full_sell_value, 0) END`,
        args: [it.id, it.id, it.name, it.type, it.desc, it.value, it.icon, it.rarity, it.use_effect, it.max_stack, it.icon, it.max_durability, it.full_sell_value]
      });
    }

    // Garante Vara de Pesca e Picareta na loja da Tomira
    const tomRes = await db.execute("SELECT shop_items FROM npcs WHERE id = 'tomira'");
    if (tomRes.rows[0]) {
      const tomShop = JSON.parse(tomRes.rows[0].shop_items || "[]");
      const tools = [
        { itemId: "vara_pesca", price: 90, name: "Vara de Pesca", icon_url: "/assets/items/vara_pesca.png", description: "Vara rústica para pescar nos pontos com bolhas na beira da água (10 usos).", rarity: "common", stat_bonus: "{}", equip_slot: "none", type: "tool", value: 90 },
        { itemId: "picareta", price: 185, name: "Picareta", icon_url: "/assets/items/picareta.png", description: "Picareta resistente usada para extrair minérios em rochas de cavernas (10 usos).", rarity: "common", stat_bonus: "{}", equip_slot: "none", type: "tool", value: 185 },
        { itemId: "pergaminho_viagem_rapida", price: 300, name: "Pergaminho de Viagem Rápida", icon_url: "📜", description: "Permite teleportar instantaneamente para qualquer mapa já desbloqueado sem precisar retornar ao Pomar Branco.", rarity: "uncommon", stat_bonus: "{}", equip_slot: "none", type: "consumable", value: 300 }

      ];
      let changed = false;
      for (const t of tools) {
        if (!tomShop.some((s) => s.itemId === t.itemId)) {
          tomShop.unshift(t);
          changed = true;
        }
      }
      if (changed) {
        await db.execute({ sql: "UPDATE npcs SET shop_items = ? WHERE id = 'tomira'", args: [JSON.stringify(tomShop)] });
      }
    }
  } catch (err) {
    console.warn("[Migrations] Aviso ao garantir itens de pesca/mineração:", err.message);
  }

  try {
    const monCols = await db.execute("PRAGMA table_info(monsters)");
    const colSet = new Set(monCols.rows.map((r) => String(r.name)));
    if (!colSet.has("canon_scale_pct")) {
      await db.execute("ALTER TABLE monsters ADD COLUMN canon_scale_pct REAL");
    }
    if (!colSet.has("tier")) {
      await db.execute("ALTER TABLE monsters ADD COLUMN tier TEXT DEFAULT 'normal'");
    }
  } catch (err) {
    console.warn("[Migrations] Aviso ao garantir colunas canon_scale_pct/tier:", err.message);
  }

  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS player_bestiary_kills (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL,
        account_id TEXT,
        monster_code TEXT NOT NULL,
        kills INTEGER NOT NULL DEFAULT 0,
        unlocked INTEGER NOT NULL DEFAULT 0,
        unlocked_at DATETIME,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(character_id, monster_code)
      )
    `);
    await db.execute("CREATE INDEX IF NOT EXISTS idx_pbk_char ON player_bestiary_kills(character_id)");
    await db.execute("CREATE INDEX IF NOT EXISTS idx_pbk_account_monster ON player_bestiary_kills(account_id, monster_code)");
    await db.execute("CREATE INDEX IF NOT EXISTS idx_pbk_char_monster ON player_bestiary_kills(character_id, monster_code)");
    await db.execute("CREATE INDEX IF NOT EXISTS idx_loot_tables_monster ON loot_tables(monster_id)");
    await db.execute("CREATE INDEX IF NOT EXISTS idx_loot_tables_item ON loot_tables(item_id)");
    await db.execute("CREATE INDEX IF NOT EXISTS idx_characters_user ON characters(user_id)");
    await db.execute("CREATE INDEX IF NOT EXISTS idx_inventory_char ON inventory(character_id)");
    await db.execute("CREATE INDEX IF NOT EXISTS idx_skills_hero ON skills(hero_id)");
    await db.execute("CREATE INDEX IF NOT EXISTS idx_bestiary_char_monster ON bestiary(character_id, monster_code)");
    await db.execute("CREATE INDEX IF NOT EXISTS idx_player_skins_user ON player_skins(user_id)");
    await db.execute("CREATE INDEX IF NOT EXISTS idx_player_vip_heroes_user ON player_unlocked_vip_heroes(user_id)");
  } catch (err) {
    console.warn("[Migrations] Aviso ao criar player_bestiary_kills:", err.message);
  }

  await db.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      description TEXT,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const appliedRes = await db.execute("SELECT version FROM schema_migrations");
  const applied = new Set(appliedRes.rows.map((r) => String(r.version)));

  for (const mig of MIGRATIONS) {
    if (applied.has(mig.version)) continue;
    console.log(`[Migrations] Aplicando migração ${mig.version}: ${mig.description}`);
    await mig.up(db);
    await db.execute({
      sql: "INSERT OR IGNORE INTO schema_migrations (version, description) VALUES (?, ?)",
      args: [mig.version, mig.description]
    });
    console.log(`[Migrations] Migração ${mig.version} aplicada com sucesso.`);
  }
}
