# 10 - Admin, Helpers, UploadValidator, MapManager, DB e join_game (Part 7)

// FILE: src/db/migrations.js (L1-L709 of 735)
```js
import { db, enableForeignKeys } from "./client.js";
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
 await client.execute({
 sql: `INSERT OR IGNORE INTO game_settings (key, value) VALUES ('combat_log_seconds', '10')`,
 args: []
 });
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
 args: [JSON.stringify(defaultMap)]
 });
 }
 await client.execute(`
 CREATE TABLE IF NOT EXISTS scheduler_runs (
 job_key TEXT PRIMARY KEY,
 last_run_at TEXT NOT NULL,
 meta TEXT
 )
 `);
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
 await client.execute("DROP TABLE IF EXISTS spawns");
 const npcColsRes = await client.execute("PRAGMA table_info(npcs)");
 const npcCols = new Set(npcColsRes.rows.map((r) => String(r.name)));
 if (npcCols.has("map_id") || npcCols.has("x") || npcCols.has("y")) {
 const allNpcs = await client.execute("SELECT * FROM npcs");
 const allMaps = await client.execute("SELECT id, draft_data, published_data FROM maps");
 const mapsById = new Map(allMaps.rows.map((m) => [String(m.id), m]));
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
 await client.execute("CREATE INDEX IF NOT EXISTS idx_chars_map ON characters(map_id)");
 await client.execute("CREATE INDEX IF NOT EXISTS idx_inventory_char_item ON inventory(character_id, item_id)");
 await client.execute("CREATE INDEX IF NOT EXISTS idx_mail_to_created ON mail(to_character_id, created_at DESC)");
 await client.execute("CREATE INDEX IF NOT EXISTS idx_security_logs_created ON security_logs(created_at)");
 await client.execute("CREATE INDEX IF NOT EXISTS idx_security_logs_type_created ON security_logs(event_type, created_at DESC)");
 await client.execute("CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_log(created_at DESC)");
 await client.execute("CREATE INDEX IF NOT EXISTS idx_audit_tx_char_created ON audit_transactions(character_id, created_at DESC)");
 await client.execute("CREATE INDEX IF NOT EXISTS idx_skills_hero_slot ON skills(hero_id, slot)");
 await client.execute("CREATE INDEX IF NOT EXISTS idx_map_versions_map_ver ON map_versions(map_id, version DESC)");
 const mmCols = new Set((await client.execute("PRAGMA table_info(media_manifest)")).rows.map((r) => String(r.name)));
 if (!mmCols.has("status")) {
 await client.execute("ALTER TABLE media_manifest ADD COLUMN status TEXT NOT NULL DEFAULT 'ok'");
 }
 await client.execute("DROP TABLE IF EXISTS assets");
 }
 },
 {
 version: "011_phase36_prune_write_heavy_indexes",
 description: "Fase 3.6 (Item D): Remove índices redundantes/não-hot-path em tabelas de escrita frequente (characters, inventory) para reduzir rows written.",
 async up(client) {
 await client.execute("DROP INDEX IF EXISTS idx_chars_map");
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
 const scaledGrid = new Uint8Array(scaledTileW * scaledTileH);
 for (let ty = 0; ty < scaledTileH; ty++) {
 for (let tx = 0; tx < scaledTileW; tx++) {
 const sx = Math.min(srcTileW - 1, Math.floor(tx / mapScale));
 const sy = Math.min(srcTileH - 1, Math.floor(ty / mapScale));
 if (collArr[sy * srcTileW + sx] === 1) scaledGrid[ty * scaledTileW + tx] = 1;
 }
 }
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
 }
];
```

// FILE: src/db/migrations.js (L710-L735 of 735)
```js
export async function runMigrations() {
 await enableForeignKeys();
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
 sql: "INSERT INTO schema_migrations (version, description) VALUES (?, ?)",
 args: [mig.version, mig.description]
 });
 console.log(`[Migrations] Migração ${mig.version} aplicada com sucesso.`);
 }
}
```

// FILE: src/network/socketHandlers.js (L325-L666) [event: join_game]
```js
 socket.on("join_game", async (payload = {}) => {
 try {
 const { token, heroId, charName } = payload;
 let authPayload = token ? await AuthManager.verifySession(token) : null;
 if (!authPayload && authenticatedUser?.userId) {
 const checkRes = await db.execute({
 sql: "SELECT id, username, is_admin, is_banned, token_version FROM users WHERE id = ? LIMIT 1",
 args: [authenticatedUser.userId]
 });
 const u = checkRes.rows[0];
 if (u && !u.is_banned && Number(u.token_version || 1) === Number(authenticatedUser.tokenVersion || 1)) {
 authPayload = { userId: u.id, username: u.username, isAdmin: !!u.is_admin, tokenVersion: Number(u.token_version || 1) };
 }
 }
 if (!authPayload || !authPayload.userId) {
 return socket.emit("join_error", "Sessão inválida, revogada ou conta banida. Faça login novamente.");
 }
 authenticatedUser = authPayload;
 socket.data.userId = authPayload.userId;
 const hero = gameData.heroes.get(heroId);
 if (!hero) {
 return socket.emit("join_error", "Herói inválido! Selecione uma das lendas do universo The Witcher.");
 }
 const finalUserId = authPayload.userId;
 const normHeroId = String(heroId || "").toLowerCase();
 if (!authPayload.isAdmin && LOCKED_GWENT_HEROES.has(normHeroId)) {
 const unlockedSet = await getUnlockedGwentHeroesForUser(finalUserId);
 if (!unlockedSet.has(normHeroId)) {
 return socket.emit("join_error", `🔒 ${hero.name} está bloqueado! Desbloqueie trocando cartas de Gwent com Gaunter O'Dimm.`);
 }
 }
 const charId = `char_${finalUserId}_${heroId}`;
 const trainRes = await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [finalUserId] });
 const inActiveTraining = (trainRes.rows || []).some((r) => {
 try {
 const fl = JSON.parse(r.flags || "{}");
 return fl.crach_training && fl.crach_training.heroId === heroId && Date.now() < Number(fl.crach_training.endsAt || 0);
 } catch { return false; }
 });
 if (inActiveTraining) {
 return socket.emit("join_error", `Este herói está em treinamento com Crach an Craite! Entre com outro herói para resgatá-lo ao término.`);
 }
 return withPlayerLock(finalUserId, async () => {
 for (const [oldSid, existingPlayer] of Array.from(gameEngine.players.entries())) {
 if (oldSid !== socket.id && (existingPlayer.userId === finalUserId || existingPlayer.id === charId)) {
 if (existingPlayer.combatLogTimer) {
 clearTimeout(existingPlayer.combatLogTimer);
 existingPlayer.combatLogTimer = null;
 existingPlayer.isCombatLogging = false;
 }
 clearPlayerTimers(existingPlayer);
 try {
 await PersistenceManager.savePlayer(existingPlayer, { force: true });
 } catch (e) {}
 const oldSock = io.sockets.sockets.get(oldSid);
 if (oldSock) {
 oldSock.emit("kicked", "Sua conta foi conectada em outra aba/dispositivo.");
 oldSock.emit("system_event", { category: "system", text: "Sua conta foi conectada em outra aba/dispositivo." });
 oldSock.emit("session_replaced", { reason: "Sua conta foi conectada em outra aba/dispositivo." });
 oldSock.disconnect(true);
 }
 await gameEngine.removePlayer(oldSid);
 }
 }
 const defaultMap = gameEngine.mapManager.getDefaultMap ? gameEngine.mapManager.getDefaultMap() : gameEngine.mapManager.getMap("pomarbranco");
 const defaultMapId = defaultMap?.id || "pomarbranco";
 const loadedBundle = await AuthManager.loadCharacterWithInventory(charId, finalUserId);
 let charRow = loadedBundle.charRow;
 let preloadedInventory = loadedBundle.inventory;
 let targetMapId = (charRow && charRow.map_id && !charRow.map_id.startsWith("map_parallax") && gameEngine.mapManager.maps.has(charRow.map_id)) ? charRow.map_id : defaultMapId;
 const allowTestMap = Boolean(payload.testMap && authPayload.isAdmin && gameEngine.mapManager.getMap(payload.testMap));
 if (allowTestMap) {
 targetMapId = gameEngine.mapManager.getMap(payload.testMap).id;
 }
 const mapInfo = gameEngine.mapManager.getMap(targetMapId);
 const freeStart = gameEngine.findFreeSpawnPoint(targetMapId, mapInfo.spawnX, mapInfo.spawnY, charId);
 let startPosX = freeStart.x;
 let startPosY = freeStart.y;
 if (allowTestMap && mapInfo) {
 if (mapInfo.spawnX && mapInfo.spawnY) {
 startPosX = mapInfo.spawnX;
 startPosY = mapInfo.spawnY;
 } else {
 const w = (mapInfo.data && mapInfo.data.width) || Math.ceil((mapInfo.width || 1600) / 32);
 const h = (mapInfo.data && mapInfo.data.height) || Math.ceil((mapInfo.height || 1280) / 32);
 const cols = (mapInfo.data && mapInfo.data.layers && mapInfo.data.layers.collision) || [];
 let centerTx = Math.floor(w / 2);
 let centerTy = Math.floor(h / 2);
 let foundFree = false;
 if (cols.length > 0) {
 for (let r = 0; r < Math.max(w, h); r++) {
 for (let dy = -r; dy <= r; dy++) {
 for (let dx = -r; dx <= r; dx++) {
 const tx = centerTx + dx;
 const ty = centerTy + dy;
 if (tx >= 0 && tx < w && ty >= 0 && ty < h) {
 const idx = ty * w + tx;
 if (cols[idx] !== 1) {
 centerTx = tx;
 centerTy = ty;
 foundFree = true;
 break;
 }
 }
 }
 if (foundFree) break;
 }
 if (foundFree) break;
 }
 }
 startPosX = centerTx * 32 + 16;
 startPosY = centerTy * 32 + 16;
 }
 if (charRow) {
 charRow.map_id = targetMapId;
 charRow.pos_x = startPosX;
 charRow.pos_y = startPosY;
 await db.execute({
 sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
 args: [targetMapId, startPosX, startPosY, charId]
 }).catch(console.error);
 }
 }
 if (!charRow) {
 if (charName !== undefined && charName !== null && String(charName).trim() !== "" && !isValidDisplayName(charName)) {
 return socket.emit("join_error", "Nome de personagem inválido! Use de 3 a 30 caracteres (apenas letras, números, acentos e espaços).");
 }
 const initialCharName = (charName && isValidDisplayName(charName)) ? String(charName).trim() : (authPayload.username || hero.name);
 await db.execute({
 sql: `INSERT INTO characters
 (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
 VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)`,
 args: [charId, finalUserId, heroId, initialCharName, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, startPosX, startPosY, targetMapId]
 });
 await PersistenceManager.grantInitialEquipment(charId, hero);
 charRow = {
 id: charId,
 user_id: finalUserId,
 hero_id: heroId,
 name: authPayload.username || hero.name,
 level: 1,
 experience: 0,
 current_hp: hero.base_hp,
 max_hp: hero.base_hp,
 current_energy: hero.base_energy,
 max_energy: hero.base_energy,
 pos_x: startPosX,
 pos_y: startPosY,
 map_id: targetMapId,
 gold: 50
 };
 }
 const mapMaxW = (mapInfo.width && mapInfo.width > 200) ? mapInfo.width : ((mapInfo.data?.width || 32) * 32);
 const mapMaxH = (mapInfo.height && mapInfo.height > 200) ? mapInfo.height : ((mapInfo.data?.height || 24) * 32);
 let finalPosX = Number(charRow.pos_x);
 let finalPosY = Number(charRow.pos_y);
 if (!finalPosX || !finalPosY || finalPosX < 16 || finalPosX >= mapMaxW - 16 || finalPosY < 16 || finalPosY >= mapMaxH - 16) {
 finalPosX = mapInfo.spawnX || Math.floor(mapMaxW / 2);
 finalPosY = mapInfo.spawnY || Math.floor(mapMaxH / 2);
 charRow.pos_x = finalPosX;
 charRow.pos_y = finalPosY;
 await db.execute({
 sql: "UPDATE characters SET pos_x = ?, pos_y = ? WHERE id = ?",
 args: [finalPosX, finalPosY, charRow.id]
 }).catch(console.error);
 }
 for (const [existingSid, existingPlayer] of Array.from(gameEngine.players.entries())) {
 if (existingPlayer.userId === finalUserId && existingSid !== socket.id) {
 if (existingPlayer.combatLogTimer) {
 clearTimeout(existingPlayer.combatLogTimer);
 existingPlayer.combatLogTimer = null;
 }
 await PersistenceManager.savePlayer(existingPlayer, { force: true });
 const oldSock = io.sockets.sockets.get(existingSid);
 if (oldSock) {
 const dupMsg = "⚠️ Sua conta foi conectada em outro dispositivo.";
 oldSock.emit("auth_error", dupMsg);
 oldSock.emit("force_disconnect", { reason: dupMsg });
 oldSock.emit("system_event", { category: "system", text: dupMsg });
 setTimeout(() => {
 try { oldSock.disconnect(true); } catch {}
 }, 150);
 }
 await gameEngine.removePlayer(existingSid);
 }
 }
 if (!gameEngine.mapManager.getMap(charRow.map_id)) {
 const fallbackMapId = gameEngine.defaultStartMapId || "pomarbranco";
 const fbMap = gameEngine.mapManager.getMap(fallbackMapId);
 charRow.map_id = fallbackMapId;
 charRow.pos_x = fbMap?.spawnX || 400;
 charRow.pos_y = fbMap?.spawnY || 400;
 await db.execute({
 sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
 args: [charRow.map_id, charRow.pos_x, charRow.pos_y, charRow.id]
 }).catch(() => {});
 }
 let existingCombatLogEntry = null;
 for (const [oldSid, existingP] of gameEngine.players.entries()) {
 if (existingP.id === charRow.id) {
 existingCombatLogEntry = { oldSid, player: existingP };
 break;
 }
 }
 if (existingCombatLogEntry && existingCombatLogEntry.player.isCombatLogging) {
 const restored = existingCombatLogEntry.player;
 if (restored.combatLogTimer) {
 clearTimeout(restored.combatLogTimer);
 restored.combatLogTimer = null;
 }
 restored.isCombatLogging = false;
 gameEngine.players.delete(existingCombatLogEntry.oldSid);
 restored.socketId = socket.id;
 restored.isAdmin = !!authPayload.isAdmin;
 gameEngine.addPlayer(socket.id, restored);
 currentPlayer = restored;
 socket.join(restored.mapId);
 const restoredMap = gameEngine.mapManager.getMap(restored.mapId) || mapInfo;
 const heroSkills = gameData.getSkillsForHero(restored.heroId || heroId);
 return socket.emit("join_success", {
 reconnected: true,
 player: restored.toSnapshot(),
 movementConfig: {
 baseSpeedScale: Number(gameData.settings?.get("base_speed_scale")) || CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1,
 moveSpeed: restored.moveSpeed,
 speed: Math.round(restored.baseSpeed)
 },
 skills: heroSkills,
 inventory: restored.inventory || preloadedInventory || [],
 map: {
 id: restoredMap.id,
 name: restoredMap.name,
 version: restoredMap.version,
 nativeWidth: restoredMap.nativeWidth,
 nativeHeight: restoredMap.nativeHeight,
 mapScale: restoredMap.mapScale,
 map_scale: restoredMap.mapScale,
 requiredSprites: collectRequiredSpritesForMap(restoredMap),
 ...restoredMap.data
 }
 });
 }
 const player = new Player({
 id: charRow.id,
 socketId: socket.id,
 userId: finalUserId,
 name: charRow.name,
 heroId: heroId,
 x: finalPosX,
 y: finalPosY,
 mapId: charRow.map_id,
 hp: charRow.current_hp,
 energy: charRow.current_energy,
 level: charRow.level,
 exp: charRow.experience,
 gold: Number.isFinite(Number(charRow.gold)) ? Number(charRow.gold) : 50,
 flags: charRow.flags || "{}",
 inventory: preloadedInventory || [],
 gameEngine: gameEngine
 });
 player.gameEngine = gameEngine;
 player.isAdmin = !!authPayload.isAdmin;
 player.spawnProtectionUntil = Date.now() + 5000;
 const pendingDjinnExp = Number(player.flags?.pending_djinn_exp || 0);
 if (pendingDjinnExp > 0) {
 delete player.flags.pending_djinn_exp;
 player.addExp(pendingDjinnExp);
 }
 PersistenceManager.setCharacterOnline(player.id, true).catch(() => {});
 if (currentPlayer) {
 socket.leave(currentPlayer.mapId);
 gameEngine.removePlayer(socket.id);
 currentPlayer = null;
 }
 player.inventory = preloadedInventory || [];
 currentPlayer = player;
 gameEngine.addPlayer(socket.id, player);
 socket.join(player.mapId);
 const heroSkills = gameData.getSkillsForHero(heroId);
 socket.emit("join_success", {
 player: player.toSnapshot(),
 movementConfig: {
 baseSpeedScale: Number(gameData.settings?.get("base_speed_scale")) || CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1,
 moveSpeed: player.moveSpeed,
 speed: Math.round(player.baseSpeed)
 },
 skills: heroSkills,
 inventory: player.inventory,
 chests: gameEngine.getChestsForMap(player.mapId),
 map: {
 id: mapInfo.id,
 name: mapInfo.name,
 version: mapInfo.version,
 nativeWidth: mapInfo.nativeWidth,
 nativeHeight: mapInfo.nativeHeight,
 mapScale: mapInfo.mapScale,
 map_scale: mapInfo.mapScale,
 imageUrl: mapInfo.imageUrl,
 imageVersion: mapInfo.imageVersion,
 requiredSprites: collectRequiredSpritesForMap(mapInfo),
 ...mapInfo.data
 }
 });
 });
 } catch (err) {
 console.error("[Join] Erro ao entrar no jogo:", err);
 socket.emit("join_error", "Erro ao carregar personagem no banco.");
 }
 });
```

