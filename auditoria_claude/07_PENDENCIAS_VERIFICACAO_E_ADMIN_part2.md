## src/routes/admin/entitiesRouter.js
```js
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
 map_id, x, y, interaction_radius, is_active, has_collision,
 role_type, behavior, dialogue_data, shop_items, quest_ids
 } = req.body;
 const npcId = id || `npc_${String(name || "npc").toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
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
 parseFloat(scale) || 0.24, facing || "down", avatar_url || null,
 parseFloat(interaction_radius) || 60, is_active ? 1 : 0, has_collision ? 1 : 0,
 role_type || "dialogue", behavior || "static",
 dialogueStr, shopStr, questStr
 ]
 });
 if (gameEngine && gameEngine.mapManager) {
 await gameEngine.mapManager.syncWorldDataFromDB("npcs", map_id);
 }
 const npcScale = parseFloat(scale) || 0.24;
 const placedNpc = gameEngine?.mapManager?.npcs?.get(npcId);
 if (gameEngine && gameEngine.io) {
 gameEngine.io.emit("npc_scale_updated", {
 npcId,
 mapId: placedNpc?.mapId || map_id || null,
 sprite: sprite || "gaunter",
 scale: npcScale,
 name
 });
 }
 res.json({ ok: true, id: npcId, message: "NPC salvo com sucesso!" });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.delete("/npcs/:id", checkAdminAuth, async (req, res) => {
 try {
 await db.execute({
 sql: "DELETE FROM npcs WHERE id = ?",
 args: [req.params.id]
 });
 res.json({ ok: true, message: "NPC removido com sucesso!" });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.get("/monsters", checkAdminAuth, async (req, res) => {
 try {
 const result = await db.execute("SELECT * FROM monsters ORDER BY name ASC");
 res.json(result.rows);
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.post("/monsters", checkAdminAuth, async (req, res) => {
 try {
 const { id, code, name, type, max_hp, attack_power, defense, magic_attack, magic_defense, crit_resistance, debuff_resistance, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, scale, is_boss, icon_url, skills, level, special_behaviors } = req.body;
 const monsterId = id || `m_${String(code || "mon").toLowerCase().replace(/\s+/g, "_")}`;
 const monsterLevel = parseInt(level, 10) || 1;
 const magicAtkVal = magic_attack !== undefined && magic_attack !== null ? Number(magic_attack) : Math.round((Number(attack_power) || 20) * 0.6);
 const magicDefVal = magic_defense !== undefined && magic_defense !== null ? Number(magic_defense) : Math.round((Number(defense) || 8) * 0.8);
 const critResVal = crit_resistance !== undefined && crit_resistance !== null ? Number(crit_resistance) : 5;
 const debuffResVal = debuff_resistance !== undefined && debuff_resistance !== null ? Number(debuff_resistance) : 5;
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
 move_speed, aggro_radius, attack_range || 35, attack_cooldown_ms || 1400,
 exp_reward, sprite_key || "canoleta", behavior || "passive", scale || 1.0, is_boss || 0, icon_url || null, skills || null, monsterLevel, specialBehaviorsStr
 ]
 });
 await gameData.loadAll();
 const newScale = parseFloat(scale);
 if (gameEngine && gameEngine.monsters) {
 for (const m of gameEngine.monsters.values()) {
 if (m.templateId === monsterId || m.template?.id === monsterId || m.template?.code === code || m.sprite === sprite_key) {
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
 await db.execute({
 sql: `INSERT INTO loot_tables (id, monster_id, item_id, drop_chance_percent, min_quantity, max_quantity)
 VALUES (?, ?, ?, ?, ?, ?)
 ON CONFLICT(id) DO UPDATE SET
 monster_id = excluded.monster_id,
 item_id = excluded.item_id,
 drop_chance_percent = excluded.drop_chance_percent,
 min_quantity = excluded.min_quantity,
 max_quantity = excluded.max_quantity`,
 args: [dropId, monster_id, item_id, drop_chance_percent, min_quantity || 1, max_quantity || 1]
 });
 if (gameEngine?.loot) await gameEngine.loot.init();
 res.json({ ok: true, id: dropId });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.delete("/loot-tables/:id", checkAdminAuth, async (req, res) => {
 try {
 await db.execute({ sql: "DELETE FROM loot_tables WHERE id = ?", args: [req.params.id] });
 if (gameEngine?.loot) await gameEngine.loot.init();
 res.json({ ok: true, message: "Regra de drop removida." });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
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
 args: [bossId, monster_id, safeMapId, x, y, interval_min || 60, duration_min || 20, announce_text || "", reward_gold || 500, reward_item_id || null, enabled !== undefined ? enabled : 1, safeFixedBrt]
 });
 res.json({ ok: true, id: bossId });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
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
 const MMO_AI_PRESETS = [
 {
 id: "pack_hunter",
 name: "Predador Agressivo em Bando",
 icon: "🐺",
 behavior: "aggressive_pack",
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
 defaults: {
 aggro_radius: 0,
 attack_range: 20,
 attack_cooldown_ms: 2000,
 move_speed: 85,
 behavior: "passive_grazer"
 }
 },
 {
 id: "witcher_construct",
 name: "1. Construtos (Golens, Djinns & Cérberos do Gelo)",
 icon: "🗿",
 family: "Construtos",
 behavior: "witcher_construct",
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
 description: "<texto>",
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
}
```

## src/routes/admin/gmRouter.js
```js
import { db } from "../../db/client.js";
export function registerGmRoutes(router, { gameEngine, checkAdminAuth }) {
 router.get("/gm/online", checkAdminAuth, (_req, res) => {
 try {
 const players = gameEngine?.getOnlinePlayersSummary ? gameEngine.getOnlinePlayersSummary() : [];
 res.json({ ok: true, count: players.length, players });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.post("/gm/action", checkAdminAuth, async (req, res) => {
 try {
 const { command, params } = req.body || {};
 const actor = {
 isAdmin: true,
 userId: req.adminUser?.userId || "admin_key",
 username: req.adminUser?.username || "admin_key",
 characterId: null
 };
 const result = await gameEngine.executeGmAction({
 actor,
 command,
 params: params || {},
 ip: req.ip || "127.0.0.1"
 });
 return res.status(result.ok ? 200 : (result.status || 400)).json(result);
 } catch (err) {
 return res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.get("/gm/audit", checkAdminAuth, async (_req, res) => {
 try {
 const rs = await db.execute("SELECT * FROM admin_audit_log WHERE action LIKE 'GM:%' ORDER BY created_at DESC LIMIT 50");
 res.json({ ok: true, logs: rs.rows });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
}
```

## src/routes/admin/helpers.js
```js
import crypto from "crypto";
import path from "path";
import { execFile } from "child_process";
import { fileURLToPath } from "url";
import { db } from "../../db/client.js";
import { AuthManager } from "../../network/auth.js";
import {
 SafeIdParamSchema,
 MonsterPayloadSchema,
 NpcPayloadSchema,
 ItemPayloadSchema,
 SkillPayloadSchema,
 LootTablePayloadSchema,
 WorldBossPayloadSchema,
 HeroPayloadSchema,
 AnimationPayloadSchema,
 QuestPayloadSchema,
 BestiaryPayloadSchema,
 PatchNotePayloadSchema,
 SwitchPayloadSchema,
 VariablePayloadSchema,
 MapCreatePayloadSchema,
 MapBgmPayloadSchema,
 ResetPasswordAdminSchema,
 TilesetFlagsPayloadSchema,
 AiPresetApplySchema,
 AnimationCloneSchema,
 GmActionPayloadSchema,
 AiDraftPayloadSchema,
 AiApplyPayloadSchema,
 AiUndoPayloadSchema,
 StatusEffectPayloadSchema,
 GameEventPayloadSchema,
 HeroSkillsBatchSchema,
 MapUpdatePayloadSchema,
 GameSettingPayloadSchema,
 MapUploadHdSchema,
 MapPatchImageSchema
} from "../../security/schemas.js";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const rootDir = path.resolve(__dirname, "../../..");
let heavyTaskChain = Promise.resolve();
export function runHeavyTask(fn) {
 const next = heavyTaskChain.catch(() => {}).then(() => fn());
 heavyTaskChain = next.catch(() => {});
 return next;
}
export function execFileAsync(cmd, args, options = {}) {
 return new Promise((resolve, reject) => {
 execFile(cmd, args, { maxBuffer: 10 * 1024 * 1024, timeout: 30000, ...options }, (err, stdout, stderr) => {
 if (err) return reject(new Error(stderr || err.message));
 resolve({ stdout, stderr });
 });
 });
}
export function createAdminAuthMiddleware(ADMIN_KEY) {
 return async function checkAdminAuth(req, res, next) {
 const key = req.headers["x-admin-key"] || req.query.key;
 if (key === ADMIN_KEY) {
 return next();
 }
 const authHeader = req.headers["authorization"];
 if (authHeader && authHeader.startsWith("Bearer ")) {
 const token = authHeader.slice(7);
 const user = await AuthManager.verifySession(token);
 if (user && user.isAdmin) {
 req.adminUser = user;
 return next();
 }
 }
 return res.status(401).json({ ok: false, error: "Acesso negado: Chave Administrativa ou sessão de Admin inválida." });
 };
}
export function createAdminValidationAndAuditMiddleware() {
 const ADMIN_MUTATION_SCHEMAS = [
 { method: "POST", re: /^\/npcs$/, schema: NpcPayloadSchema },
 { method: "POST", re: /^\/monsters$/, schema: MonsterPayloadSchema },
 { method: "POST", re: /^\/items$/, schema: ItemPayloadSchema },
 { method: "POST", re: /^\/users\/[^/]+\/reset-password$/, schema: ResetPasswordAdminSchema },
 { method: "POST", re: /^\/loot-tables$/, schema: LootTablePayloadSchema },
 { method: "POST", re: /^\/skills\/[^/]+$/, schema: SkillPayloadSchema },
 { method: "POST", re: /^\/world-bosses$/, schema: WorldBossPayloadSchema },
 { method: "POST", re: /^\/patch-notes$/, schema: PatchNotePayloadSchema },
 { method: "PUT",  re: /^\/maps\/[^/]+\/bgm$/, schema: MapBgmPayloadSchema },
 { method: "POST", re: /^\/maps$/, schema: MapCreatePayloadSchema },
 { method: "POST", re: /^\/switches\/[^/]+$/, schema: SwitchPayloadSchema },
 { method: "POST", re: /^\/variables\/[^/]+$/, schema: VariablePayloadSchema },
 { method: "POST", re: /^\/ai-presets\/apply$/, schema: AiPresetApplySchema },
 { method: "POST", re: /^\/heroes$/, schema: HeroPayloadSchema },
 { method: "POST", re: /^\/animations$/, schema: AnimationPayloadSchema },
 { method: "POST", re: /^\/animations\/clone$/, schema: AnimationCloneSchema },
 { method: "POST", re: /^\/bestiary$/, schema: BestiaryPayloadSchema },
 { method: "POST", re: /^\/quests$/, schema: QuestPayloadSchema },
 { method: "POST", re: /^\/gm\/action$/, schema: GmActionPayloadSchema },
 { method: "POST", re: /^\/ai\/draft$/, schema: AiDraftPayloadSchema },
 { method: "POST", re: /^\/ai\/apply$/, schema: AiApplyPayloadSchema },
 { method: "POST", re: /^\/ai\/undo$/, schema: AiUndoPayloadSchema },
 { method: "POST", re: /^\/status-effects$/, schema: StatusEffectPayloadSchema },
 { method: "POST", re: /^\/game-events$/, schema: GameEventPayloadSchema },
 { method: "POST", re: /^\/heroes\/[^/]+\/skills$/, schema: HeroSkillsBatchSchema },
 { method: "PUT",  re: /^\/maps\/[^/]+$/, schema: MapUpdatePayloadSchema },
 { method: "PUT",  re: /^\/maps\/[^/]+\/draft$/, schema: MapUpdatePayloadSchema },
 { method: "POST", re: /^\/maps\/upload-hd$/, schema: MapUploadHdSchema },
 { method: "POST", re: /^\/maps\/[^/]+\/patch-image$/, schema: MapPatchImageSchema },
 { method: "PUT",  re: /^\/settings$/, schema: GameSettingPayloadSchema }
 ];
 return (req, res, next) => {
 if (!["POST", "PUT", "DELETE", "PATCH"].includes(req.method)) return next();
 const idMatch = req.path.match(/^\/(?:npcs|monsters|items|users|loot-tables|skills|world-bosses|maps|tilesets|switches|variables|sprites|heroes|animations|bestiary|quests)\/([^/]+)/);
 if (idMatch) {
 const seg = decodeURIComponent(idMatch[1]);
 if (!["ai-generate", "ai-behavior", "generate-script-ai", "upload-parallax", "upload-hd", "upload", "repair-ai", "clone", "upload-icon", "apply"].includes(seg)) {
 const idCheck = SafeIdParamSchema.safeParse(seg);
 if (!idCheck.success) {
 return res.status(400).json({ ok: false, error: `ID inválido na rota: ${idCheck.error.issues[0]?.message}` });
 }
 }
 }
 const rule = ADMIN_MUTATION_SCHEMAS.find((r) => r.method === req.method && r.re.test(req.path));
 if (rule) {
 const parsed = rule.schema.safeParse(req.body || {});
 if (!parsed.success) {
 const first = parsed.error.issues[0];
 const pathStr = first?.path?.length ? ` (${first.path.join(".")})` : "";
 return res.status(400).json({ ok: false, error: `Payload inválido${pathStr}: ${first?.message || "dados fora do schema"}` });
 }
 }
 if (["POST", "PUT", "DELETE", "PATCH"].includes(req.method)) {
 res.on("finish", () => {
 if (res.statusCode >= 400) return;
 const logId = `aud_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
 const adminId = req.adminUser?.username || req.adminUser?.userId || "admin_key";
 const target = req.body?.id || req.params?.id || req.path;
 const SENSITIVE_RE = /password|token|secret|hash|apikey|api_key/i;
 const redactDeep = (val, depth = 0) => {
 if (depth > 4 || val === null || val === undefined) return val;
 if (typeof val === "string") return val.length > 200 ? `${val.slice(0, 120)}...(${val.length}B)` : val;
 if (Array.isArray(val)) return val.slice(0, 15).map((item) => redactDeep(item, depth + 1));
 if (typeof val === "object") {
 const out = {};
 for (const [k, v] of Object.entries(val)) {
 out[k] = SENSITIVE_RE.test(k) ? "[REDACTED]" : redactDeep(v, depth + 1);
 }
 return out;
 }
 return val;
 };
 let detailsObj;
 if (/^\/maps(\/|$)/.test(req.path)) {
 const rawBody = JSON.stringify(req.body || {});
 const hash = crypto.createHash("sha256").update(rawBody).digest("hex");
 detailsObj = { status: res.statusCode, path: req.path, bytes: Buffer.byteLength(rawBody, "utf8"), sha256: hash };
 } else {
 detailsObj = { status: res.statusCode, path: req.path, body: redactDeep(req.body || {}) };
 }
 let detailsStr = JSON.stringify(detailsObj);
 if (Buffer.byteLength(detailsStr, "utf8") > 2048) {
 const fallback = { status: res.statusCode, path: req.path, truncated: true, bytes: Buffer.byteLength(detailsStr, "utf8") };
 detailsStr = JSON.stringify(fallback).slice(0, 2048);
 }
 db.execute({
 sql: `INSERT INTO admin_audit_log (id, admin_user_id, action, target, details, ip)
 VALUES (?, ?, ?, ?, ?, ?)`,
 args: [logId, String(adminId), `${req.method} ${req.path}`, String(target).slice(0, 120), detailsStr, req.ip || "127.0.0.1"]
 }).catch(() => {});
 });
 }
 return next();
 };
}
export async function ensureSwitchesAndVariables() {
 try {
 await db.execute(`
 CREATE TABLE IF NOT EXISTS game_switches (
 id INTEGER PRIMARY KEY,
 name TEXT NOT NULL,
 value INTEGER DEFAULT 0,
 updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
 )
 `);
 await db.execute(`
 CREATE TABLE IF NOT EXISTS game_variables (
 id INTEGER PRIMARY KEY,
 name TEXT NOT NULL,
 value INTEGER DEFAULT 0,
 updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
 )
 `);
 const sCount = await db.execute("SELECT COUNT(*) as c FROM game_switches");
 if (sCount.rows[0].c === 0) {
 const defaultSwitches = [
 "0001: Portao_Valdren_Aberto", "0002: Contrato_Grifo_Aceito", "0003: Grifo_Derrotado",
 "0004: Tesouro_Submerso_Aberto", "0005: Guarda_Subornado", "0006: Feiticeira_Localizada",
 "0007: Ninho_Afogadores_Queimado", "0008: Prata_Entregue", "0009: Modo_Combate_Arena_PVP",
 "0010: Alerta_Vermelho_Invasao", "0011: Teleporte_Kaer_Morhen_Ativo", "0012: Forja_Mestre_Habilitada",
 "0013: Evento_Mundial_Lua_Cheia", "0014: Bau_Vip_Coletado", "0015: Zona_Segura_Vila",
 "0016: Armadilha_Urso_Ativada", "0017: Alquimia_Avancada_Desbloqueada", "0018: Chefe_Covil_Despertado",
 "0019: Nevoeiro_Maldito_Ativo", "0020: Paz_Temporaria_Guarda", "0021: Portal_Dimensional_Aberto",
 "0022: Clima_Tempestade_Raio", "0023: Buff_Global_Exp_Dobrada", "0024: Ponte_Levadica_Baixada",
 "0025: Santuario_Vitalidade_Abencoado"
 ];
 for (let i = 1; i <= 100; i++) {
 const name = defaultSwitches[i - 1] || `${String(i).padStart(4, "0")}: Switch_${i}`;
 await db.execute({
 sql: "INSERT OR IGNORE INTO game_switches (id, name, value) VALUES (?, ?, 0)",
 args: [i, name]
 });
 }
 }
 const vCount = await db.execute("SELECT COUNT(*) as c FROM game_variables");
 if (vCount.rows[0].c === 0) {
 const defaultVars = [
 "0001: Reputacao_Valdren", "0002: Bestas_Eliminadas", "0003: Ouro_Tributo_Pago",
 "0004: Nivel_Afinidade_Cintra", "0005: Fragmentos_Medalhao", "0006: Nivel_Minimo_Dungeon",
 "0007: Monstros_Restantes_Wave", "0008: Multiplicador_Drop_Servidor", "0009: Tempo_Restante_Invasao",
 "0010: Ouro_Pedagio_Portao", "0011: Clima_Codigo", "0012: Contrato_Ativo_Id",
 "0013: Chaves_Masmorra_Coletadas", "0014: Pontos_Honra_PVP", "0015: Nivel_Dificuldade_Mundo"
 ];
 for (let i = 1; i <= 100; i++) {
 const name = defaultVars[i - 1] || `${String(i).padStart(4, "0")}: Variavel_${i}`;
 await db.execute({
 sql: "INSERT OR IGNORE INTO game_variables (id, name, value) VALUES (?, ?, 0)",
 args: [i, name]
 });
 }
 }
 } catch (err) {
 console.error("[Admin] Erro ao garantir switches/variáveis:", err.message);
 }
}
export async function ensureNpcTable() {
 try {
 await db.execute(`
 CREATE TABLE IF NOT EXISTS npcs (
 id TEXT PRIMARY KEY,
 name TEXT NOT NULL,
 title TEXT,
 sprite TEXT NOT NULL,
 scale REAL DEFAULT 0.24,
 facing TEXT DEFAULT 'down',
 avatar_url TEXT,
 map_id TEXT DEFAULT 'pomarbranco',
 x REAL DEFAULT 680,
 y REAL DEFAULT 650,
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
 const npcCount = await db.execute("SELECT COUNT(*) as c FROM npcs");
 if (npcCount.rows[0].c === 0) {
 const gaunterDialogue = {
 pages: [
 {
 id: "page_intro",
 speaker: "Gaunter O'Dimm",
 title: "Mestre dos Espelhos",
 text: "<texto>",
 avatar: "/sprites_padronizados/gaunter.png",
 options: [
 { text: "Quem é você exatamente?", action: "goto_page", target: "page_who" },
 { text: "O que você tem a me oferecer?", action: "goto_page", target: "page_deal" },
 { text: "Proponha-me um enigma.", action: "goto_page", target: "page_riddle" },
 { text: "Não tenho tempo para charadas. Adeus.", action: "close" }
 ]
 },
 {
 id: "page_who",
 speaker: "Gaunter O'Dimm",
 title: "Mestre dos Espelhos",
 text: "<texto>",
 avatar: "/sprites_padronizados/gaunter.png",
 options: [
 { text: "Voltar ao início", action: "goto_page", target: "page_intro" },
 { text: "Adeus.", action: "close" }
 ]
 },
 {
 id: "page_deal",
 speaker: "Gaunter O'Dimm",
 title: "Mestre dos Espelhos",
 text: "<texto>",
 avatar: "/sprites_padronizados/gaunter.png",
 options: [
 { text: "Voltar ao início", action: "goto_page", target: "page_intro" },
 { text: "Adeus.", action: "close" }
 ]
 },
 {
 id: "page_riddle",
 speaker: "Gaunter O'Dimm",
 title: "Mestre dos Espelhos",
 text: "<texto>",
 avatar: "/sprites_padronizados/gaunter.png",
 options: [
 { text: "Impressionante... Voltar ao início", action: "goto_page", target: "page_intro" },
 { text: "Adeus.", action: "close" }
 ]
 }
 ]
 };
 const gaunterShop = [
 { id: "item_pacto_espelho", name: "Fragmento de Espelho Amaldiçoado", price: 500, desc: "Aumenta o dano crítico em 15%, mas custa uma gota de sua alma." },
 { id: "item_relogio_areia", name: "Ampulheta do Mestre", price: 1200, desc: "Permite desacelerar o tempo ao redor do conjurador por 4 segundos." }
 ];
 await db.execute({
 sql: `INSERT INTO npcs (id, name, title, sprite, scale, facing, avatar_url, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items, quest_ids)
 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
 args: [
 "gaunter",
 "Gaunter O'Dimm",
 "Mestre dos Espelhos",
 "gaunter",
 0.24,
 "down",
 "/sprites_padronizados/gaunter.png",
 60,
 1,
 1,
 "dialogue",
 "static",
 JSON.stringify(gaunterDialogue),
 JSON.stringify(gaunterShop),
 JSON.stringify(["quest_gaunter_pact"])
 ]
 });
 console.log("[Admin] Gaunter O'Dimm cadastrado com sucesso na tabela npcs!");
 }
 } catch (err) {
 console.error("[Admin] Erro ao garantir tabela de NPCs:", err.message);
 }
}
```
