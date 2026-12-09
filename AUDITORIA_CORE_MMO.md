# AUDITORIA CORE MMO — The Witcher MMO 2D

## 1. RAIO-X DA ARQUITETURA & BANCO
### Arquivos JS (`src/` e `public/js/`)
- src/config/config.js (50L)
- src/db/client.js (72L)
- src/db/migrations.js (735L)
- src/db/persistence.js (439L)
- src/game/ArenaManager.js (428L)
- src/game/CombatSystem.js (1533L)
- src/game/data/heroes.js (488L)
- src/game/data/HeroStances.js (2L)
- src/game/data/items.js (68L)
- src/game/data/monsters.js (127L)
- src/game/data/skills.js (83L)
- src/game/GameData.js (109L)
- src/game/GameEngine.js (2772L)
- src/game/LootSystem.js (122L)
- src/game/MapManager.js (650L)
- src/game/Monster.js (1652L)
- src/game/Player.js (1067L)
- src/game/playerLock.js (22L)
- src/game/rpgMakerCurves.js (147L)
- src/game/shutdown.js (59L)
- src/game/SpatialHash.js (57L)
- src/game/WitcherItemEffects.js (628L)
- src/network/auth.js (474L)
- src/network/bcryptWorker.js (7L)
- src/network/socketHandlers.js (4828L)
- src/routes/admin/aiRouter.js (85L)
- src/routes/admin/catalogRouter.js (891L)
- src/routes/admin/entitiesRouter.js (859L)
- src/routes/admin/gmRouter.js (43L)
- src/routes/admin/helpers.js (365L)
- src/routes/admin/mapsRouter.js (1134L)
- src/routes/admin/mediaRouter.js (442L)
- src/routes/admin/systemRouter.js (381L)
- src/routes/adminRoutes.js (42L)
- src/security/formulaParser.js (266L)
- src/security/schemas.js (792L)
- src/security/uploadValidator.js (157L)
- src/server.js (590L)
- src/services/aiAssistant.js (457L)
- src/storage/mediaStorage.js (312L)
- public/js/admin/aiAssistantTab.js (132L)
- public/js/admin/animationsTab.js (691L)
- public/js/admin/bestiaryQuestsTab.js (454L)
- public/js/admin/gmTab.js (134L)
- public/js/admin/mapClonePatchTool.js (503L)
- public/js/admin/npcsTab.js (907L)
- public/js/admin/spriteManagerTab.js (737L)
- public/js/admin/statesTab.js (116L)
- public/js/admin/switchesVarsTab.js (252L)
- public/js/admin/ui.js (280L)
- public/js/admin/worldBossesUsersTab.js (635L)
- public/js/admin.js (7754L)
- public/js/config.js (37L)
- public/js/data/HeroStances.js (529L)
- public/js/i18n.js (234L)
- public/js/main.js (138L)
- public/js/scenes/BootScene.js (448L)
- public/js/scenes/GameScene.js (5948L)
- public/js/ui/LoadingScreen.js (252L)
- public/js/ui/safeRender.js (54L)
- public/js/ui/UIManager.js (6802L)
- public/js/vfx/VFXManager.js (1361L)

### Schema `database/local.db`
- admin_audit_log: id, admin_user_id, action, target, details, ip, created_at
- animations: id, name, sheet_url, cell_w, cell_h, columns, frame_count, fps, blend, anchor, procedural, tint, scale, range_px, origin, offset_x, offset_y, weapon_style, rotation, auto_rotate_to_target
- audit_transactions: id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref, ip, created_at
- bestiary: id, name, category, danger, icon, sprite, quote, lore, weaknesses, created_at, updated_at
- character_quests: id, character_id, quest_id, status, progress, target_count, updated_at
- character_switches: character_id, switch_id, is_active, updated_at
- character_variables: character_id, variable_id, value, updated_at
- characters: id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, is_online, created_at, updated_at, gold, flags
- friends: id, character_id, friend_id, status, created_at
- game_events: id, name, type, multiplier, starts_at, ends_at, message, enabled
- game_quests: id, category, title, level_req, description, lore, target_type, target_count, reward_gold, reward_exp, reward_item_id, map_id, status, created_at, npc_id, min_level, max_level, target_id, target_monster_code, reward_item_count, prerequisite_quest_id, target_item_id
- game_settings: key, value
- game_switches: id, name, value, updated_at
- game_variables: id, name, value, updated_at
- hero_classes: id, name, title, archetype, base_hp, base_energy, base_attack, base_defense, sprite_key, description, portrait_url, sprite_url, hp_per_level, energy_per_level, attack_per_level, defense_per_level, move_speed, attack_speed_ms, magic_attack, magic_defense, debuff_resistance, crit_resistance, subclass, initial_equipment, equip_restrictions, exp_curve, stat_curves, crit_chance, crit_damage, evasion, hp_regen, energy_regen, phys_resistance, elem_resistance
- inventory: id, character_id, item_id, slot_index, quantity, equipped, durability, max_durability, upgrade_level
- items: id, code, name, type, description, value, stat_bonus, icon, rarity, equip_slot, use_effect, max_stack, tradeable, icon_url, allowed_heroes, status
- loot_tables: id, monster_id, item_id, drop_chance_percent, min_quantity, max_quantity
- mail: id, to_character_id, from_name, subject, body, gold, items, read, claimed, created_at, expires_at
- map_versions: id, map_id, version, data, created_by, created_at
- maps: id, name, width, height, spawn_x, spawn_y, ambient_theme, draft_data, published_data, version, is_test_only, updated_at, is_default_spawn, bgm_url, map_scale
- market_bids: id, listing_id, bidder_character_id, amount, created_at
- market_listings: id, seller_character_id, seller_name, item_id, qty, min_price, buyout_price, current_bid, bidder_character_id, duration_h, created_at, ends_at, status, item_meta, highest_bidder_id, bid_count
- market_watchlist: character_id, listing_id, created_at
- media_manifest: id, key, category, url, storage, width, height, frame_width, frame_height, updated_at, status
- monsters: id, code, name, type, max_hp, attack_power, defense, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, frame_w, frame_h, scale, is_boss, icon_url, respawn_sec, level, skills, special_behaviors, magic_attack, magic_defense, crit_resistance, debuff_resistance
- npcs: id, name, title, sprite, scale, facing, avatar_url, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items, quest_ids, created_at, updated_at
- patch_notes: id, version, title, body, published, created_at
- scheduler_runs: job_key, last_run_at, meta
- schema_migrations: version, description, applied_at
- security_logs: id, user_id, character_id, event_type, details, ip_address, created_at, count, last_seen_at
- skills: id, hero_id, slot, name, description, energy_cost, cooldown_ms, range, damage_multiplier, effect_type, duration_ms, icon, radius, target_mode, cast_anim, animation_id, buff_key, crit_bonus, icon_url, required_level, formula, state_id
- status_effects: id, name, type, icon, duration_ms, tick_ms, dot_damage, hot_heal, defense_flat, defense_mult, attack_mult, speed_mult, shield_reflect, blocks_action, stackable, description, updated_at
- users: id, username, password_hash, email, is_admin, is_banned, created_at, last_login, email_verified, reset_token, token_version, reset_token_expires_at
- world_bosses: id, monster_id, map_id, x, y, interval_min, duration_min, announce_text, reward_gold, reward_item_id, enabled, last_spawn_at, fixed_time_brt

### Mapa Socket.io & Red Flags Automáticas
- C->S eventos (44): arena_choose_card, arena_leave, auth_confirm_email, auth_forgot_password, auth_login, auth_register, chest_open, drop_item, equip_item, fast_travel_to_map, friend_accept, friend_add, friend_reject, friends_list, get_heroes, get_inventory, get_player_characters, hattori_dismantle_weapon, hattori_open, hattori_repair_weapon, hattori_sell_weapon, hattori_upgrade_weapon, join_game, mail_claim, mail_list, market_browse, market_list_item, party_accept, party_invite, party_leave, party_transfer_item, player_cast_skill, player_move_input, player_step_event, player_toggle_stance, quest_sync, request_map_chests, request_world_sync, send_chat, switch_hero_in_game, tile_interact, unequip_item, use_item, world_boss_teleport
- S->C eventos (93): arena_choose_card_result, arena_left, arena_rooms_data, arminho_collect_data, arminho_heal_result, arminho_lab_data, arminho_lab_result, auth_error, auth_success, avallach_portal_list_data, avallach_wild_hunt_result, barao_duel_ended, barao_duel_preview_result, barao_duel_result, barao_world_boss_result, bestiary_updated, boss_ranking_result, change_map, chat_broadcast, chest_opened, combat_event, correct_position, crach_claim_result, crach_drakkar_result, crach_train_data, crach_train_result, email_confirmed_error, email_confirmed_success, escort_sheep_removed, event_actions, exp_gained, fast_travel_error, fast_travel_success, forgot_password_error, forgot_password_success, friend_request_received, friends_data, gaunter_cards_data, gaunter_cards_trade_result, gaunter_meta_result, gaunter_quest_result, gaunter_quest_status_result, gaunter_riddle_answer_result, gaunter_riddle_data, gaunter_wish_result, gaunter_wish_status_result, gm_command_result, gold_gained, hattori_data, hattori_result, heroes_list, inventory_data, join_error, join_success, loot_collected, mail_data, map_chests, market_data, monster_despawned, npc_moved, npc_shop_data, npc_support_heal_result, open_shop_ui, party_invite_received, party_update, play_vfx, player_characters_error, player_characters_list, player_died, player_hero_switched, player_left, player_protection_ended, player_respawned, player_respawned_world, player_stance_changed, quest_accepted, quest_completed, quest_progress, quest_progress_updated, quest_sync_data, register_success, roche_daily_result, self_stats, shop_buy_success, skill_cast_failed, skill_executed, switch_hero_error, switch_hero_success, system_event, ves_daily_result, world_boss_announced, world_data_updated, world_update
- C->S sem listener no servidor: nenhum
- S->C sem listener no cliente: monster_despawned, boss_ranking_result, party_update, player_left, change_map, open_shop_ui, play_vfx, player_characters_error, skill_cast_failed, party_invite_received, friends_data, avallach_portal_list_data, avallach_wild_hunt_result, roche_daily_result, ves_daily_result, gaunter_meta_result, gaunter_riddle_data, gaunter_riddle_answer_result, gaunter_quest_status_result, gaunter_quest_result, gaunter_wish_status_result, gaunter_wish_result, gaunter_cards_data, gaunter_cards_trade_result, barao_duel_preview_result, barao_duel_result, barao_world_boss_result, arminho_heal_result, npc_support_heal_result, arminho_collect_data, crach_train_data, crach_train_result, crach_claim_result, crach_drakkar_result, arena_rooms_data, arena_choose_card_result, gm_command_result
- Listeners duplicados (servidor): nenhum
- Listeners duplicados (cliente): quest_sync_data (public/js/scenes/GameScene.js:631, public/js/ui/UIManager.js:4750); quest_accepted (public/js/scenes/GameScene.js:635, public/js/ui/UIManager.js:4768); quest_completed (public/js/scenes/GameScene.js:638, public/js/ui/UIManager.js:4822); quest_progress (public/js/scenes/GameScene.js:641, public/js/ui/UIManager.js:4807); arena_left (public/js/ui/UIManager.js:3152, public/js/ui/UIManager.js:3194); arena_match_ended (public/js/ui/UIManager.js:3155, public/js/ui/UIManager.js:3201)
- Red flags (25):
  - async handler sem try/catch: src/network/socketHandlers.js:218
  - async handler sem try/catch: src/network/socketHandlers.js:239
  - async handler sem try/catch: src/network/socketHandlers.js:1484
  - async handler sem try/catch: src/network/socketHandlers.js:2607
  - async handler sem try/catch: src/network/socketHandlers.js:2633
  - db.execute sem await/catch: src/network/socketHandlers.js:2992
  - db.execute sem await/catch: src/network/socketHandlers.js:3002
  - async handler sem try/catch: src/network/socketHandlers.js:3612
  - async handler sem try/catch: src/network/socketHandlers.js:3667
  - async handler sem try/catch: src/network/socketHandlers.js:4028
  - async handler sem try/catch: src/network/socketHandlers.js:4076
  - async handler sem try/catch: src/network/socketHandlers.js:4199
  - async handler sem try/catch: src/network/socketHandlers.js:4204
  - async handler sem try/catch: src/network/socketHandlers.js:4211
  - async handler sem try/catch: src/network/socketHandlers.js:4230
  - async handler sem try/catch: src/network/socketHandlers.js:4263
  - async handler sem try/catch: src/network/socketHandlers.js:4287
  - async handler sem try/catch: src/network/socketHandlers.js:4356
  - async handler sem try/catch: src/network/socketHandlers.js:4490
  - async handler sem try/catch: src/network/socketHandlers.js:4510
  - async handler sem try/catch: src/network/socketHandlers.js:4533
  - async handler sem try/catch: src/network/socketHandlers.js:4559
  - async handler sem try/catch: src/network/socketHandlers.js:4679
  - async handler sem try/catch: src/network/socketHandlers.js:4754
  - async handler sem try/catch: src/network/socketHandlers.js:4765

## 2. CÓDIGO-FONTE COMPACTADO DOS SISTEMAS CRÍTICOS

### 2.1 Loop do Mundo, Loot & Mascotes (`GameEngine.js`)
```js
// src/game/GameEngine.js:586-661 (tick/loop)
  tick() {
  const t0 = performance.now();
  const now = Date.now();
  const dt = now - this.lastTickTime;
  this.lastTickTime = now;
  for (const player of this.players.values()) {
  try {
  player.update(dt);
  WitcherItemEffects.onTick(player, dt / 1000);
  } catch (err) {
  console.error(`[GameEngine] Erro no tick do jogador ${player?.id}:`, err.message);
  }
  }
  this._rebuildSpatialHashes();
  for (const p of this.players.values()) {
  if (p.isDead || !p.buffs?.has("charm_ally_attack")) continue;
  const charm = p.buffs.get("charm_ally_attack");
  if (now - (charm.lastTickAt || 0) >= 1200) {
  charm.lastTickAt = now;
  let nearestAlly = null;
  let bestD = 260;
  for (const other of this.players.values()) {
  if (other.id === p.id || other.mapId !== p.mapId || other.isDead) continue;
  if (other.spawnProtectionUntil && now < other.spawnProtectionUntil) continue;
  if (this.mapManager?.isInSafeZone(other.mapId, other.x, other.y)) continue;
  const d = Math.hypot(other.x - p.x, other.y - p.y);
  if (d < bestD) { bestD = d; nearestAlly = other; }
  }
  if (nearestAlly) {
  const charmDmg = Math.max(10, Math.round((p.attack || 30) * 0.75));
  const cRes = nearestAlly.takeDamage(charmDmg);
  this.io.to(p.mapId).emit("combat_event", {
  type: "monster_attack",
  monsterId: p.id,
  monsterName: `${p.name} (Encantado)`,
  targetPlayerId: nearestAlly.id,
  damage: cRes.damageTaken,
  absorbed: cRes.absorbed
  });
  if (cRes.isDead) this.handlePlayerDeath(nearestAlly, `${p.name} (Encantado)`);
  }
  }
  }
  const aggroCountByPlayer = new Map();
  for (const m of this.monsters.values()) {
  if (m.state !== "DEAD" && m.targetPlayerId) {
  aggroCountByPlayer.set(m.targetPlayerId, (aggroCountByPlayer.get(m.targetPlayerId) || 0) + 1);
  }
  }
  for (const [mId, monster] of Array.from(this.monsters.entries())) {
  try {
  if (!monster.gameEngine) monster.gameEngine = this;
  if (monster.isTemporarySummon && monster.summonExpiresAt > 0 && now >= monster.summonExpiresAt) {
  this.monsters.delete(mId);
  continue;
  }
  const spatialCtx = {
  engine: this,
  aggroCountByPlayer,
  playerHash: this.playerHashByMap.get(monster.mapId) || null,
  monsterHash: this.monsterHashByMap.get(monster.mapId) || null,
  onMonsterDotTick: (mon, dmg, dotKey, isDead, attacker) => {
  this.io?.to(mon.mapId).emit("combat_event", {
  type: "combat_hit",
  targetId: mon.instanceId,
  damage: dmg,
  isCrit: false,
  isDead,

// src/game/GameEngine.js:1073-1156 (rollWeightedMonsterDrops)
  async rollWeightedMonsterDrops(monster, recipient) {
  const monId = monster?.template?.id || monster?.code || "";
  const rules = this.loot?.lootTables?.get(monId) || [];
  if (!rules.length) return [];
  const goldRules = rules.filter((r) => r.item_id === "item_gold");
  const itemRules = rules.filter((r) => r.item_id !== "item_gold");
  const totalItemWeight = itemRules.reduce((acc, r) => acc + Number(r.drop_chance_percent || 0), 0);
  if (totalItemWeight > 100.5) {
  return this.loot.processMonsterDrop(monster, recipient);
  }
  const awardedDrops = [];
  const eqPassives = recipient.getEquippedPassives ? recipient.getEquippedPassives() : {};
  const hasAssassinoBoots = (recipient.inventory || []).some((i) => Number(i.equipped) === 1 && i.item_id === "bot_assassino");
  const hasMilFloresBoots = (recipient.inventory || []).some((i) => Number(i.equipped) === 1 && i.item_id === "bot_mil_flores");
  const isBoss = Boolean(monster.isBoss || monster.template?.is_boss);
  for (const gr of goldRules) {
  if (Math.random() * 100 <= Number(gr.drop_chance_percent || 0)) {
  const minQ = Number(gr.min_quantity || 1);
  const maxQ = Number(gr.max_quantity || minQ);
  let qty = Math.floor(Math.random() * (maxQ - minQ + 1)) + minQ;
  if (eqPassives.goldPlus10) qty = Math.round(qty * 1.10);
  if (hasAssassinoBoots) qty = Math.round(qty * 1.10);
  if (qty > 0) awardedDrops.push({ itemId: "item_gold", quantity: qty });
  }
  }
  if (itemRules.length > 0 && totalItemWeight > 0) {
  let dropBoost = 1.0;
  const dropBuff = recipient.buffs?.get?.("drop_rate_boost");
  if (dropBuff && dropBuff.bonusPct) dropBoost += Number(dropBuff.bonusPct) / 100;
  if (recipient.buffs?.has?.("tavern_luck")) dropBoost += 0.25;
  if (isBoss && hasMilFloresBoots) dropBoost += 0.04;
  const maxScale = totalItemWeight < 99.9 ? (98 / totalItemWeight) : 1.0;
  const effectiveScale = Math.min(maxScale, dropBoost);
  const roll = Math.random() * 100;
  let acc = 0;
  let chosenRule = null;
  for (const rule of itemRules) {
  acc += Number(rule.drop_chance_percent || 0) * effectiveScale;
  if (roll <= acc) {
  chosenRule = rule;
  break;
  }
  }
  if (chosenRule) {
  const item = this.loot.itemsCache.get(chosenRule.item_id) || gameData.items?.get(chosenRule.item_id);
  if (item && item.status !== "unimplemented") {
  const minQ = Number(chosenRule.min_quantity || 1);
  const maxQ = Number(chosenRule.max_quantity || minQ);
  const qty = Math.floor(Math.ra
// ... [truncado para caber no teto de 45 KB]
```

### 2.2 Combate, Fórmulas & Status (`CombatSystem.js`, `Player.js`, `Monster.js`)
```js
// src/game/CombatSystem.js:846-847 (evaluateSkillFormula)
  rawDmg = this.evaluateFormula(fStr, weightedAttacker, mon);
  } else {

// src/game/CombatSystem.js:40-125 (applySkillEffect)
  "dash_stun",
  "dash_shield",
  "dash_crit_ready",
  "leap_slow",
  "retreat_slow",
  "retreat_cleanse",
  "knockback_and_retreat"
]);
const MAGIC_HEROES = new Set([
  "dandelion", "filippa", "fringilla", "keira", "priscilla", "regis", "shani", "triss", "yennefer"
]);
export class CombatSystem {
  constructor(gameEngine) {
  this.engine = gameEngine;
  }
  isFriendlyTarget(attacker, target) {
  if (!attacker || !target) return false;
  if (attacker.id === target.id) return true;
  if (attacker.arenaRoomId && target.arenaRoomId && attacker.arenaRoomId === target.arenaRoomId && attacker.arenaTeam === target.arenaTeam) {
  return true;
  }
  if (attacker.partyId && target.partyId && attacker.partyId === target.partyId) {
  return true;
  }
  return false;
  }
  handlePlayerSkillCast(player, slot, targetData = {}) {
  const slotNum = Number(slot);
  let skill = gameData.getSkill(player.heroId, slotNum);
  if (!skill && slotNum === 1) {
  skill = {
  id: `${player.heroId || "geralt"}_1`,
  hero_id: player.heroId || "geralt",
  slot: 1,
  name: "Ataque Básico",
  description: "Ataque corpo-a-corpo veloz.",
  energy_cost: 0,
  cooldown_ms: 950,
  range: 85,
  damage_multiplier: 1.15,
  target_mode: "nearest",
  effect_type: "damage",
  cast_anim: "lunge",
  animation_id: "anim_slash",
  formula: "a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2"
  };
  } else if (!skill) {
  return { success: false, reason: `Habilidade inválida para o slot ${slotNum}!` };
  }
  const effLower = String(skill.effect_type || "").toLowerCase();
  const isFriendlySkill = ["heal", "shield", "buff", "meditate", "cleanse", "speed_buff", "heal_and_atk_buff", "cleanse_and_shield", "cleanse_heal_aoe", "mass_heal_immunity", "heal_and_cc_immune", "shield_cc_immune", "undying", "lifesteal_buff", "poison_weapon_buff", "blood_transfusion"].includes(effLower) || /medit/i.test(String(skill.name || ""));
  if (!isFriendlySkill && !player._inBaraoDuel && player.mapId !== "drakkar" && this.engine.mapManager?.isInSafeZone?.(player.mapId, player.x, player.y)) {
  return { success: false, reason: "🛡️ Combate bloqueado em Zona Segura." };
  }
  if (player._gaunterImmortalUntil && Date.now() < player._gaunterImmortalUntil && slotNum > 1) {
  return { success: false, reason: "A forma de Aparição bloqueia suas habilidades — use apenas ataque básico!" };
  }
  const check = player.canCastSkill(skill);
  if (!check.canCast) {
  return { success: false, reason: check.reason };
  }
  const stanceMods = typeof player.getStanceMods === "function" ? player.getStanceMods() : {};
  const isBasicAttack = (slotNum === 1);
  const cost = isBasicAttack ? 0 : (Number(skill.energy_cost) || 0);
  player.energy = Math.max(0, player.energy - cost);
  let effectiveCd = Number(skill.cooldown_ms) || 1000;
  if (stanceMods.cdMult) effectiveCd *= Number(stanceMods.cdMult);
  if (stanceMods.mobilityCdMult && (MOBILITY_EFFECTS.has(skill.effect_type) || (skill.effect_type === "invulnerable" && skill.target_mode === "line"))) {
  effectiveCd *= Number(stanceMods.mobilityCdMult);
  }

// src/game/Player.js:309-394 (recalculateStats)
  recalculateStats() {
  const heroClass = gameData?.getHeroClass ? (gameData.getHeroClass(this.heroId) || this.hero) : this.hero;
  const baseStats = calculateHeroBaseStats(this.level, heroClass);
  let bonusAtk = 0;
  let bonusMagicAtk = 0;
  let bonusDef = 0;
  let bonusMagicDef = 0;
  let bonusHp = 0;
  let bonusEnergy = 0;
  let bonusSpeed = 0;
  let bonusResDebuff = 0;
  let bonusResCrit = 0;
  let bonusCritChance = 0;
  let bonusCritDamage = 0;
  let bonusEvasion = 0;
  let bonusHpRegen = 0;
  let bonusEnergyRegen = 0;
  let bonusPhysRes = 0;
  let bonusElemRes = 0;
  let bonusExpPct = 0;
  let bonusInvSlots = 0;
  const isWeaponItem = (it) => {
  const slot = String(it?.equip_slot || "").toLowerCase();
  const t = String(it?.type || "").toLowerCase();
  return t === "weapon" || slot.includes("weapon") || slot.includes("arma") || slot.includes("sword") || slot.includes("espada");
  };
  for (const item of (this.inventory || [])) {
  if (item.equipped === 1 && item.stat_bonus) {
  try {
  const stats = typeof item.stat_bonus === "string" ? JSON.parse(item.stat_bonus) : item.stat_bonus;
  const isWeapon = isWeaponItem(item);
  const dur = Number(item.durability ?? 100);
  const brokenWeapon = isWeapon && dur <= 0;
  const upgLvl = Math.max(0, Math.min(10, Number(item.upgrade_level || 0)));
  const upgMult = 1 + upgLvl * 0.12;
  if (!brokenWeapon) {
  const rawAtk = Number(stats.attack || stats.atk || stats.physAtk || 0);
  const rawMag = Number(stats.magic_atk || stats.magicAtk || stats.matk || 0);
  if (rawAtk) bonusAtk += Math.round(rawAtk * upgMult);
  if (rawMag) bonusMagicAtk += Math.round(rawMag * upgMult);
  }
  if (stats.defense || stats.def) bonusDef += Math.round
// ... [truncado para caber no teto de 45 KB]
```

### 2.3 Persistência & Inventário Atômico (`persistence.js`)
```js
// src/db/persistence.js:223-270 (addItemToInventory)
  static async addItemToInventory(characterId, itemId, quantity = 1, maxSlots = 60) {
  try {
  const capSlots = Math.max(60, Math.min(120, Number(maxSlots || 60)));
  const existing = await db.execute({
  sql: `SELECT id, slot_index, quantity FROM inventory WHERE character_id = ? AND item_id = ? LIMIT 1`,
  args: [characterId, itemId]
  });
  if (existing.rows.length > 0) {
  const row = existing.rows[0];
  const newQty = (row.quantity || 1) + quantity;
  await db.execute({
  sql: `UPDATE inventory SET quantity = ? WHERE id = ?`,
  args: [newQty, row.id]
  });
  return { success: true, slotIndex: row.slot_index, newQty };
  }
  const usedSlotsRes = await db.execute({
  sql: `SELECT slot_index FROM inventory WHERE character_id = ? ORDER BY slot_index ASC`,
  args: [characterId]
  });
  const usedSlots = new Set(usedSlotsRes.rows.map((r) => r.slot_index));
  let freeSlot = -1;
  for (let i = 0; i < capSlots; i++) {
  if (!usedSlots.has(i)) {
  freeSlot = i;
  break;
  }
  }
  if (freeSlot === -1) {
  return { success: false, reason: "Inventário cheio!" };
  }
  const invId = `inv_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  await db.execute({
  sql: `INSERT INTO inventory (id, character_id, item_id, slot_index, quantity) VALUES (?, ?, ?, ?, ?)`,
  args: [invId, characterId, itemId, freeSlot, quantity]
  });
  return { success: true, slotIndex: freeSlot, newQty: quantity };
  } catch (err) {
  console.error(`[Inventário] Erro ao adicionar item ${itemId} ao char ${characterId}:`, err.message);
  return { success: false, reason: err.message };
  }
  }

// src/db/persistence.js:275-295 (getInventory)
  static async getInventory(characterId) {
  try {
  const res = await db.execute({
  sql: `SELECT inv.id, inv.slot_index, inv.quantity, COALESCE(inv.equipped, 0) as equipped,
  COALESCE(inv.durability, 100) as durability,
  COALESCE(inv.max_durability, 100) as max_durability,
  COALESCE(inv.upgrade_level, 0) as upgrade_level,
  it.id as item_id, it.code, it.name, it.type, it.description, it.icon, it.value,
  it.stat_bonus, it.equip_slot, it.icon_url, it.rarity, it.use_effect, it.status
  FROM inventory inv
  JOIN items it ON inv.item_id = it.id
  WHERE inv.character_id = ?
  ORDER BY inv.slot_index ASC`,
  args: [characterId]
  });
  return res.rows;
  } catch (err) {
  console.error(`[Inventário] Erro ao carregar inventário de ${characterId}:`, err.message);
  return [];
  }
  }

// src/db/persistence.js:300-333 (grantInitialEquipment)
  static async grantInitialEquipment(characterId, heroClass) {
  if (!characterId || !heroClass?.initial_equipment) return [];
  let raw = heroClass.initial_equipment;
  if (typeof raw === "string") {
  try { raw = JSON.parse(raw); } catch { return []; }
  }
  const itemIds = Array.isArray(raw)
  ? raw.filter(Boolean)
  : (raw && typeof raw === "object" ? Object.values(raw).filter(Boolean) : []);
  if (itemIds.length === 0) return [];
  const granted = [];
  let slotIdx = 0;
  for (const itemId of itemIds) {
  try {
  const itRes = await db.execute({
  sql: "SELECT id, status FROM items WHERE id = ? LIMIT 1",
  args: [String(itemId)]
  });
  if (itRes.rows.length === 0 || itRes.rows[0].status === "unimplemented") continue;
  const invId = `inv_init_${characterId}_${slotIdx}_${Date.now()}`;
  await db.execute({
  sql: `INSERT OR IGNORE INTO inventory (id, character_id, item_id, slot_index, quantity, equipped)
  VALUES (?, ?, ?, ?, 1, 1)`,
  args: [invId, characterId, String(itemId), slotIdx]
  });
  granted.push(String(itemId));
  slotIdx++;
  } catch (err) {
  console.warn(`[InitialEquip] Aviso ao equipar ${itemId} em ${characterId}:`, err.message);
  }
  }
  return granted;
  }

// src/db/persistence.js:132-151 (savePlayer)
  static async savePlayer(player, { force = false } = {}) {
  if (!player || !player.id) return false;
  return withPlayerLock(player.id, async () => {
  try {
  const built = this._buildPlayerSaveStatement(player, { force });
  if (!built) return false;
  await db.execute(built.stmt);
  if (typeof player.markSaved === "function") {
  player.markSaved(built.snap, built.includeGold);
  }
  this.metrics.totalWrites += 1;
  return true;
  } catch (err) {
  console.error(`[Persistência] Erro ao salvar jogador ${player.name} (${player.id}):`, err.message);
  return false;
  }
  });
  }
```

### 2.4 Handlers Críticos do Servidor (`socketHandlers.js`)
```js
// src/network/socketHandlers.js:690-775 (doFastTravel)
  const doFastTravel = async (targetMapId, { bypassCombatCheck = false } = {}) => {
  if (!currentPlayer) return;
  if (currentPlayer.hp <= 0 || currentPlayer.isDead) {
  socket.emit("fast_travel_error", "💀 Você não pode viajar enquanto estiver derrotado!");
  return;
  }
  if (!bypassCombatCheck) {
  if (currentPlayer.buffs?.has("necro_antiheal")) {
  const msg = "☠️ Não é possível usar Viagem Rápida sob a maldição do Fetulho!";
  socket.emit("fast_travel_error", msg);
  socket.emit("system_event", { category: "combat", text: msg });
  return;
  }
  const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
  if (combatRemainingSec > 0) {
  const msg = `⚔️ Não é possível usar Viagem Rápida em combate! Aguarde ${combatRemainingSec}s.`;
  socket.emit("fast_travel_error", msg);
  socket.emit("system_event", { category: "combat", text: msg });
  return;
  }
  }
  const targetMap = gameEngine.mapManager.getMap(targetMapId);
  if (!targetMap) {
  socket.emit("fast_travel_error", "Mapa de destino não encontrado no Continente.");
  return;
  }
  if (targetMap.isTestOnly && !authenticatedUser?.isAdmin) {
  socket.emit("fast_travel_error", "Este mapa é restrito à área de testes da administração.");
  return;
  }
  const w = (targetMap.data && targetMap.data.width) || Math.ceil((targetMap.width || 1600) / 32);
  const h = (targetMap.data && targetMap.data.height) || Math.ceil((targetMap.height || 1280) / 32);
  const cols = (targetMap.data && targetMap.data.layers && targetMap.data.layers.collision) || [];
  let centerTx = Math.floor(w / 2);
  let centerTy = Math.floor(h / 2);
  let foundX = centerTx;
  let foundY = centerTy;
  let found = false;
  for (let r = 0; r < Math.max(w, h); r++) {
  for (let dx = -r; dx <= r; dx++) {
  for (let dy = -r; dy <= r; dy++) {
  const tx = centerTx + dx;
  const ty = centerTy + dy;
  if (tx >= 1 && tx < w - 1 && ty >= 1 && ty < h - 1) {
  const idx = ty * w + tx;
  if (cols[idx] === 0 || cols[idx] === undefined) {
  foundX = tx;
  foundY = ty;
  found = true;
  break;
  }
  }
  }
  if (found) break;
  }
  if (found) break;
  }
  const maxMapW = (targetMap.width && targetMap.width > 200) ? targetMap.width : (w * 32);
  const maxMapH = (targetMap.height && targetMap.height > 200) ? targetMap.height : (h * 32);
  const mapScale = Number(targetMap.mapScale || targetMap.data?.map_scale || 1.0);
  const safeZones = targetMap.safeZones || targetMap.data?.safeZones || targetMap.data?.safe_zones || [];
  let rawSpawnX = (targetMap.spawnX && targetMap.spawnX >= 16 && targetMap.spawnX < maxMapW) ? targetMap.spawnX : (foundX * 32 + 16);
  let rawSpawnY = (targetMap.spawnY && targetMap.spawnY >= 16 && targetMap.spawnY < maxMapH) ? targetMap.spawnY : (foundY * 32 + 16);
  let finalTravelPos = null;
  if (Array.isArray(safeZones) && safeZones.length > 0) {
  for (const sz of safeZones) {
  const rawX = Number(sz.x || 0);
  const rawY = Number(sz.y || 0);
  const rawW = Number(sz.w || sz.width || 0);
  const rawH = Number(sz.h || sz.height || 0);
  if (rawW <= 0 || rawH <= 0) continue;
  const isTileUnits = rawW <= 120 && rawH <= 120 && rawX <= 120 && rawY <= 120;
  const zx = isTileUnits ? Math.round(rawX * 32 * mapScale) : Math.round(rawX * mapScale);
  const zy = isTileUnits ? Math.round(rawY * 32 * mapScale) : Math.round(rawY * mapScale);
  const zw = isTileUnits ? Math.round(rawW * 32 * mapScale) : Math.round(rawW * mapScale);
  const zh = isTileUnits ? Math.round(rawH * 32 * mapScale) : Math.round(rawH * mapScale);
  const cx = Math.round(zx + zw * 0.5);
  const cy = Math.round(zy + zh * 0.5);

// src/network/socketHandlers.js:915-1010 (switch_hero_in_game)
  socket.on("switch_hero_in_game", async ({ heroId }) => {
  if (currentPlayer?.arenaRoomId) {
  return socket.emit("switch_hero_error", "⚔️ Não é possível trocar de herói durante uma partida na Arena 3v3 de Drakkar!");
  }
  const tr = currentPlayer.flags?.crach_training;
  if (tr && tr.heroId === heroId && Date.now() < Number(tr.endsAt || 0)) {
  return socket.emit("switch_hero_error", `Este herói está em treinamento com Crach an Craite! Resgate-o ao término.`);
  }
  try {
  if (!currentPlayer || currentPlayer.hp <= 0) {
  return socket.emit("switch_hero_error", "Você precisa estar vivo e conectado para trocar de herói.");
  }
  const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
  if (combatRemainingSec > 0) {
  return socket.emit("switch_hero_error", `⚔️ Você não pode trocar de herói durante o combate! Aguarde ${combatRemainingSec}s.`);
  }
  if (currentPlayer.heroId === heroId) {
  return socket.emit("switch_hero_error", "Você já está em batalha com este herói!");
  }
  const now = Date.now();
  if (currentPlayer.lastHeroSwitch && (now - currentPlayer.lastHeroSwitch < 10000)) {
  const remaining = Math.ceil((10000 - (now - currentPlayer.lastHeroSwitch)) / 1000);
  return socket.emit("switch_hero_error", `Aguarde ${remaining}s de recarga para trocar 
// ... [truncado para caber no teto de 45 KB]
```

### 2.5 Pipeline de Mapa, Loading & Input (`GameScene.js`, `main.js`, `LoadingScreen.js`)
```js
// public/js/main.js:79-124 (join_success)
socket.on("join_success", (data) => {
  if (uiManager._joinTimeout) {
  clearTimeout(uiManager._joinTimeout);
  uiManager._joinTimeout = null;
  }
  console.log(`[MMO] Entrada confirmada como ${data.player.name} (${data.player.heroId}).`);
  const regionElem = document.getElementById("minimap-region");
  if (regionElem) {
  regionElem.textContent = (data.map && data.map.name) ? data.map.name.toUpperCase() : "POMAR BRANCO";
  }
  uiManager.setupHotbar(data.skills, data.player.heroId);
  if (window.WitcherLoading) {
  window.WitcherLoading.show({
  title: `Entrando em ${(data.map && data.map.name) ? data.map.name : "Pomar Branco"}...`,
  subtitle: "Carregando mapa, eventos, NPCs e sprites..."
  });
  }
  window.__pendingJoinData = {
  socket,
  player: data.player,
  map: data.map,
  chests: data.chests || []
  };
  const gameScene = game.scene.getScene("GameScene");
  if (gameScene && gameScene._sceneCreated) {
  window.__pendingJoinData = null;
  gameScene.setSocket(socket, data.player, data.map, data.chests || []);
  game.scene.bringToTop("GameScene");
  } else {
  const bootScene = game.scene.getScene("BootScene");
  const bootRunning = Boolean(bootScene && bootScene.sys?.isActive?.());
  if (!bootRunning) {
  game.scene.start("GameScene");
  }
  }

// public/js/ui/LoadingScreen.js:204-219 (LoadingScreen.show/hide)
  show({ title = "Entrando em Pomar Branco...", subtitle = "Carregando o Mundo..." } = {}) {
  if (this._hideTimer) {
  clearTimeout(this._hideTimer);
  this._hideTimer = null;
  }
  if (this.titleEl) this.titleEl.innerText = title;
  if (this.subtitleEl) this.subtitleEl.innerText = subtitle;
  this.progress(0);
  this.container.classList.remove("hidden");
  if (this.tipTimer) clearInterval(this.tipTimer);
  this.tipTimer = setInterval(() => {
  this.tipIndex = (this.tipIndex + 1) % this.tips.length;
  if (this.tipEl) this.tipEl.innerText = this.tips[this.tipIndex];
  }, 4500);
  }

// public/js/scenes/GameScene.js:206-218 (pointerdown)
  this.input.on("pointerdown", (pointer) => {
  if (pointer?.event?.target && pointer.event.target !== this.game.canvas) return;
  if (this._hasOpenHtmlModal()) return;
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
  const cvsH = this.scale.height || window.innerHeight;
  if (isMobile && pointer.x < 180 && pointer.y > cvsH - 180) {
  return;
  }
  const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
  this.handleWorldClick(worldPoint.x, worldPoint.y, pointer.x, pointer.y);
  });

// public/js/scenes/GameScene.js:825-895 (local_player_hero_switched + mapTransition)
  this._boundOnLocalHeroSwitched = async (e) => {
  const p = e.detail?.player;
  if (!p || !this.localPlayer) {
  if (window.WitcherLoading) window.WitcherLoading.hide();
  return;
  }
  if (window.WitcherLoading) {
  window.WitcherLoading.show({
  title: `Trocando para ${p.heroName || p.name || "Herói"}`,
  subtitle: "Carregando spritesheet do herói..."
  });
  }
  this._isLoadingMapAssets = true;
  this.cleanupBeforeHeroSwitch(p);
  const heroKey = String(p.sprite || "").trim();
  const heroMeta = heroKey ? (window.SPRITES_MANIFEST || {})[heroKey] : null;
  if (heroKey && heroMeta?.url && !this.isSlicedSpriteReady(heroKey)) {
  if (this.load.isLoading()) {
  await new Promise((r) => this.load.once("complete", r));
  }
  if (this.textures.exists(heroKey) && !this._hasValidTexture(heroKey)) {
  this.textures.remove(heroKey);
  }
  const fw = Number(heroMeta.frameWidth || 256);
  const fh = Number(heroMeta.frameHeight || 256);
  this.load.spritesheet(heroKey, `${heroMeta.url}?v=20261206`, { frameWidth: fw, frameHeight: fh });
  await this._awaitPhaserLoad(1, `Carregando sprite de ${p.heroName || p.name || heroKey}...`);
  if (this.isSlicedSpriteReady(heroKey)) {
  if (window.enableHeroMipmap) window.enableHeroMipmap(heroKey);
  this.ensureHeroAnimations(heroKey);
  }
  }
  this.localPlayer.id = p.id || this.localPlayer.id;
  this.localPlayer.heroId = p.heroId;
  this.localPlayer.sprite = p.sprite;
  this.localPlayer.name = p.name;
  this.localPlayer.level = p.level;
  if (e.detail?.map && e.detail.map.id && e.detail.map.id !== this.currentMapId) {
  this.clearOtherEntities();
  await this.loadAndRenderMap(e.detail.map);
  }
  if (this.localPlayerSprite) {
  if (Number.isFinite(p.x) && Number.isFinite(p.y)) {
  this.localPlayerSprite.setPosition(p.x, p.y);
  if (this.localPlayerShadow) this.localPlayerShadow.setPosition(p.x, p.y);
  }
  this.applyHeroAppearance(this.localPlayerSprite, p.sprite, this.localPlayer.facing || p.facing || "down");
  if (this.localPlayerNameText) {
  this.localPlayerNameText.setText(`${p.heroName || p.name} [Nv.${p.level}]`);
  this.localPlayerNameText.setPosition(this.localPlayerSprite.x, this.localPlayerSprite.y - this.localPlayerSprite.displayHeight - 6);
  }
  this.cameras.main.startFollow(thi
// ... [truncado para caber no teto de 45 KB]
```

### 2.6 Lógica de Modais (`UIManager.js`)
```js
// public/js/ui/UIManager.js:336-359 (switch_hero_success)
  this.socket.on("switch_hero_success", (data) => {
  if (this._switchHeroTimeout) {
  clearTimeout(this._switchHeroTimeout);
  this._switchHeroTimeout = null;
  }
  const swBtn = document.getElementById("btn-switch-hero");
  if (swBtn) swBtn.disabled = false;
  this.closeModal("modal-switch-hero");
  if (data.player) {
  this.localPlayerState = data.player;
  this.updatePlayerHUD(data.player);
  this.updateCharacterSheet(data.player);
  if (data.skills) {
  this.setupHotbar(data.skills, data.player.heroId);
  }
  if (data.inventory) {
  this.inventory = data.inventory;
  this.cachedInventory = data.inventory;
  this.renderInventory(data.inventory);
  }
  }
  this.startHeroSwitchCooldown(data.cooldownMs || 10000);
  window.dispatchEvent(new CustomEvent("local_player_hero_switched", { detail: data }));
  });

// public/js/ui/UIManager.js:4395-4420 (friend_request_received)
  this.socket.on("friend_request_received", ({ fromUserId, fromName } = {}) => {
  if (!fromUserId) return;
  let box = document.getElementById("friend-request-popup");
  if (box) box.remove();
  box = document.createElement("div");
  box.id = "friend-request-popup";
  box.style.cssText = "position:fixed;top:76px;right:18px;z-index:9999;background:#14100c;border:2px solid #c89b3c;border-radius:8px;padding:12px 14px;color:#f0e6d2;box-shadow:0 8px 24px rgba(0,0,0,0.85);max-width:300px;font-family:'Inter','Segoe UI',sans-serif;";
  box.innerHTML = ``;
  document.body.appendChild(box);
  box.querySelector("#btn-pop-friend-accept")?.addEventListener("click", () => {
  this.socket.emit("friend_accept", { friendUserId: fromUserId });
  this.socket.emit("friends_list");
  box.remove();
  });
  box.querySelector("#btn-pop-friend-reject")?.addEventListener("click", () => {
  this.socket.emit("friend_reject", { friendUserId: fromUserId });
  this.socket.emit("friends_list");
  box.remove();
  });

// public/js/ui/UIManager.js:3229-3232 (openHattoriModal)
  this.openHattoriModal = () => {
  this.closeNpcDialog?.();
  this.socket.emit("hattori_open");
  };

// public/js/ui/UIManager.js:3433-3436 (openArminhoLabModal)
  this.openArminhoLabModal = () => {
  this.closeNpcDialog?.();
  this.socket?.emit("arminho_lab_open");
  };

// public/js/ui/UIManager.js:5141-5196 (renderMarketBrowse)
  renderMarketBrowse(listings) {
  const modal = document.getElementById("modal-market");
  const winEl = modal?.querySelector(".witcher-window");
  if (!modal || !winEl) return;
  winEl.style.maxWidth = "980px";
  winEl.style.width = "96vw";
  this._marketListings = Array.isArray(listings) ? listings : (this._marketListings || []);
  this._marketTab = this._marketTab || "explore";
  this._marketSearch = this._marketSearch || "";
  this._marketCategory = this._marketCategory || "all";
  this._marketPage = Math.max(1, Number(this._marketPage || 1));
  const myId = this.localPlayerState?.id || this.localPlayerState?.characterId || "";
  const liveGold = Number(this.localPlayerState?.gold ?? this.currentGold ?? 0);
  const inv = (Array.isArray(this.inventory) && this.inventory.length > 0)
  ? this.inventory
  : (Array.isArray(this.cachedInventory) ? this.cachedInventory : []);
  const sellableInv = inv.filter((i) => !Number(i.equipped || i.is_equipped || 0) && Number(i.quantity || 0) > 0);
  const rarColors = {
  common: "#9ca3af",
  uncommon: "#22c55e",
  rare: "#3b82f6",
  epic: "#a855f7",
  legendary: "#f59e0b"
  };
  const rarLabels = {
  common: "Comum",
  uncommon: "Incomum",
  rare: "Raro",
  epic: "Épico",
  legendary: "Lendário"
  };
  const getCat = (l) => {
  const id = String(l.item_id || "").toLowerCase();
  const t = String(l.type || "").toLowerCase();
  const s = String(l.equip_slot || "").toLowerCase();
  if (id.startsWith("gwent_") || t === "quest") return "gwent";
  if (t === "weapon" || s.includes("weapon") || s.includes("arma")) return "weapons";
  if (t === "boots" || s === "botas" || s === "boots") return "boots";
  if (t === "accessory" || s.includes("acessorio") || s === "accessory") return "amulets";
  if (t === "armor" || s === "armor" || s === "vestimenta") return "armors";
  if (["potion", "elixir", "consumable", "food", "oil", "bomb", "ammo"].includes(t)) return "consumables";
  if (t === "material") return "materials";
  return "other";
  };
  const formatRemaining = (endsAtMs) => {
  const diffMs = Math.max(0, Number(endsAtMs || 0) - Date.now());
  const minsTotal = Math.floor(diffMs / 60000);
  const h = Math.floor(minsTotal / 60);
  const m = minsTotal % 60;
  return `Termina em ${h}h ${m}m`;

// public/js/ui/UIManager.js:5467-5493 (toggleModal)
  toggleModal(modalId) {
  const el = document.getElementById(modalId);
  if (!el) return;
  const isHidden = el.classList.contains("hidden");
  document.querySelectorAll(".witcher-modal").forEach((m) => m.classList.add("hidden"));
  if (isHidden) {
  el.classList.remove("hidden");
  if (modalId === "modal-inventory") {
  this.renderInventory(
// ... [truncado para caber no teto de 45 KB]
```