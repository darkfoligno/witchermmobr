# 03 — Banco, Inventário, Lojas, Forja Hattori, Laboratório Arminho, Leilão, Baús e Correio



## Schema Completo de `database/local.db`
- **admin_audit_log**: id:TEXT(PK), admin_user_id:TEXT, action:TEXT, target:TEXT, details:TEXT, ip:TEXT, created_at:DATETIME | indexes: [idx_admin_audit_created, sqlite_autoindex_admin_audit_log_1(UNIQUE)]
- **animations**: id:TEXT(PK), name:TEXT, sheet_url:TEXT, cell_w:INTEGER, cell_h:INTEGER, columns:INTEGER, frame_count:INTEGER, fps:INTEGER, blend:TEXT, anchor:TEXT, procedural:TEXT, tint:TEXT, scale:REAL, range_px:INTEGER, origin:TEXT, offset_x:INTEGER, offset_y:INTEGER, weapon_style:TEXT, rotation:REAL, auto_rotate_to_target:INTEGER | indexes: [sqlite_autoindex_animations_1(UNIQUE)]
- **audit_transactions**: id:TEXT(PK), character_id:TEXT, user_id:TEXT, type:TEXT, gold_delta:INTEGER, item_id:TEXT, qty_delta:INTEGER, balance_after:INTEGER, ref:TEXT, ip:TEXT, created_at:DATETIME | indexes: [idx_audit_tx_char_created, sqlite_autoindex_audit_transactions_1(UNIQUE)]
- **bestiary**: id:TEXT(PK), name:TEXT, category:TEXT, danger:TEXT, icon:TEXT, sprite:TEXT, quote:TEXT, lore:TEXT, weaknesses:TEXT, created_at:DATETIME, updated_at:DATETIME | indexes: [sqlite_autoindex_bestiary_1(UNIQUE)]
- **character_quests**: id:TEXT(PK), character_id:TEXT, quest_id:TEXT, status:TEXT, progress:INTEGER, target_count:INTEGER, updated_at:DATETIME | indexes: [idx_char_quests_char, sqlite_autoindex_character_quests_2(UNIQUE), sqlite_autoindex_character_quests_1(UNIQUE)]
- **character_switches**: character_id:TEXT(PK), switch_id:INTEGER(PK), is_active:INTEGER, updated_at:DATETIME | indexes: [sqlite_autoindex_character_switches_1(UNIQUE)]
- **character_variables**: character_id:TEXT(PK), variable_id:INTEGER(PK), value:REAL, updated_at:DATETIME | indexes: [sqlite_autoindex_character_variables_1(UNIQUE)]
- **characters**: id:TEXT(PK), user_id:TEXT, hero_id:TEXT, name:TEXT, level:INTEGER, experience:INTEGER, current_hp:INTEGER, max_hp:INTEGER, current_energy:INTEGER, max_energy:INTEGER, pos_x:REAL, pos_y:REAL, map_id:TEXT, is_online:INTEGER, created_at:DATETIME, updated_at:DATETIME, gold:INTEGER, flags:TEXT | indexes: [idx_chars_user, sqlite_autoindex_characters_1(UNIQUE)]
- **friends**: id:TEXT(PK), character_id:TEXT, friend_id:TEXT, status:TEXT, created_at:DATETIME | indexes: [sqlite_autoindex_friends_1(UNIQUE)]
- **game_events**: id:TEXT(PK), name:TEXT, type:TEXT, multiplier:REAL, starts_at:DATETIME, ends_at:DATETIME, message:TEXT, enabled:INTEGER | indexes: [sqlite_autoindex_game_events_1(UNIQUE)]
- **game_quests**: id:TEXT(PK), category:TEXT, title:TEXT, level_req:TEXT, description:TEXT, lore:TEXT, target_type:TEXT, target_count:INTEGER, reward_gold:INTEGER, reward_exp:INTEGER, reward_item_id:TEXT, map_id:TEXT, status:TEXT, created_at:DATETIME, npc_id:TEXT, min_level:INTEGER, max_level:INTEGER, target_id:TEXT, target_monster_code:TEXT, reward_item_count:INTEGER, prerequisite_quest_id:TEXT, target_item_id:TEXT | indexes: [sqlite_autoindex_game_quests_1(UNIQUE)]
- **game_settings**: key:TEXT(PK), value:TEXT | indexes: [sqlite_autoindex_game_settings_1(UNIQUE)]
- **game_switches**: id:INTEGER(PK), name:TEXT, value:INTEGER, updated_at:DATETIME
- **game_variables**: id:INTEGER(PK), name:TEXT, value:INTEGER, updated_at:DATETIME
- **hero_classes**: id:TEXT(PK), name:TEXT, title:TEXT, archetype:TEXT, base_hp:INTEGER, base_energy:INTEGER, base_attack:INTEGER, base_defense:INTEGER, sprite_key:TEXT, description:TEXT, portrait_url:TEXT, sprite_url:TEXT, hp_per_level:INTEGER, energy_per_level:INTEGER, attack_per_level:INTEGER, defense_per_level:INTEGER, move_speed:INTEGER, attack_speed_ms:INTEGER, magic_attack:INTEGER, magic_defense:INTEGER, debuff_resistance:INTEGER, crit_resistance:INTEGER, subclass:TEXT, initial_equipment:TEXT, equip_restrictions:TEXT, exp_curve:TEXT, stat_curves:TEXT, crit_chance:REAL, crit_damage:REAL, evasion:REAL, hp_regen:REAL, energy_regen:REAL, phys_resistance:REAL, elem_resistance:REAL | indexes: [sqlite_autoindex_hero_classes_1(UNIQUE)]
- **inventory**: id:TEXT(PK), character_id:TEXT, item_id:TEXT, slot_index:INTEGER, quantity:INTEGER, equipped:INTEGER, durability:INTEGER, max_durability:INTEGER, upgrade_level:INTEGER | indexes: [idx_inventory_char_slot(UNIQUE), idx_inventory_char_item, sqlite_autoindex_inventory_1(UNIQUE)]
- **items**: id:TEXT(PK), code:TEXT, name:TEXT, type:TEXT, description:TEXT, value:INTEGER, stat_bonus:TEXT, icon:TEXT, rarity:TEXT, equip_slot:TEXT, use_effect:TEXT, max_stack:INTEGER, tradeable:INTEGER, icon_url:TEXT, allowed_heroes:TEXT, status:TEXT | indexes: [sqlite_autoindex_items_2(UNIQUE), sqlite_autoindex_items_1(UNIQUE)]
- **loot_tables**: id:TEXT(PK), monster_id:TEXT, item_id:TEXT, drop_chance_percent:REAL, min_quantity:INTEGER, max_quantity:INTEGER | indexes: [idx_loot_monster, sqlite_autoindex_loot_tables_1(UNIQUE)]
- **mail**: id:TEXT(PK), to_character_id:TEXT, from_name:TEXT, subject:TEXT, body:TEXT, gold:INTEGER, items:TEXT, read:INTEGER, claimed:INTEGER, created_at:DATETIME, expires_at:DATETIME | indexes: [idx_mail_to_created, idx_mail_to, sqlite_autoindex_mail_1(UNIQUE)]
- **map_versions**: id:TEXT(PK), map_id:TEXT, version:INTEGER, data:TEXT, created_by:TEXT, created_at:DATETIME | indexes: [idx_map_versions_map_ver, sqlite_autoindex_map_versions_1(UNIQUE)]
- **maps**: id:TEXT(PK), name:TEXT, width:INTEGER, height:INTEGER, spawn_x:REAL, spawn_y:REAL, ambient_theme:TEXT, draft_data:TEXT, published_data:TEXT, version:INTEGER, is_test_only:INTEGER, updated_at:DATETIME, is_default_spawn:INTEGER, bgm_url:TEXT, map_scale:REAL | indexes: [sqlite_autoindex_maps_1(UNIQUE)]
- **market_bids**: id:TEXT(PK), listing_id:TEXT, bidder_character_id:TEXT, amount:INTEGER, created_at:DATETIME | indexes: [sqlite_autoindex_market_bids_1(UNIQUE)]
- **market_listings**: id:TEXT(PK), seller_character_id:TEXT, seller_name:TEXT, item_id:TEXT, qty:INTEGER, min_price:INTEGER, buyout_price:INTEGER, current_bid:INTEGER, bidder_character_id:TEXT, duration_h:INTEGER, created_at:DATETIME, ends_at:DATETIME, status:TEXT, item_meta:TEXT, highest_bidder_id:TEXT, bid_count:INTEGER | indexes: [idx_market_status_ends, idx_market_status, sqlite_autoindex_market_listings_1(UNIQUE)]
- **market_watchlist**: character_id:TEXT(PK), listing_id:TEXT(PK), created_at:DATETIME | indexes: [sqlite_autoindex_market_watchlist_1(UNIQUE)]
- **media_manifest**: id:TEXT(PK), key:TEXT, category:TEXT, url:TEXT, storage:TEXT, width:INTEGER, height:INTEGER, frame_width:INTEGER, frame_height:INTEGER, updated_at:DATETIME, status:TEXT | indexes: [sqlite_autoindex_media_manifest_2(UNIQUE), sqlite_autoindex_media_manifest_1(UNIQUE)]
- **monsters**: id:TEXT(PK), code:TEXT, name:TEXT, type:TEXT, max_hp:INTEGER, attack_power:INTEGER, defense:INTEGER, move_speed:INTEGER, aggro_radius:INTEGER, attack_range:INTEGER, attack_cooldown_ms:INTEGER, exp_reward:INTEGER, sprite_key:TEXT, behavior:TEXT, frame_w:INTEGER, frame_h:INTEGER, scale:REAL, is_boss:INTEGER, icon_url:TEXT, respawn_sec:INTEGER, level:INTEGER, skills:TEXT, special_behaviors:TEXT, magic_attack:INTEGER, magic_defense:INTEGER, crit_resistance:REAL, debuff_resistance:REAL | indexes: [sqlite_autoindex_monsters_2(UNIQUE), sqlite_autoindex_monsters_1(UNIQUE)]
- **npcs**: id:TEXT(PK), name:TEXT, title:TEXT, sprite:TEXT, scale:REAL, facing:TEXT, avatar_url:TEXT, interaction_radius:REAL, is_active:INTEGER, has_collision:INTEGER, role_type:TEXT, behavior:TEXT, dialogue_data:TEXT, shop_items:TEXT, quest_ids:TEXT, created_at:DATETIME, updated_at:DATETIME | indexes: [sqlite_autoindex_npcs_1(UNIQUE)]
- **patch_notes**: id:TEXT(PK), version:TEXT, title:TEXT, body:TEXT, published:INTEGER, created_at:DATETIME | indexes: [sqlite_autoindex_patch_notes_1(UNIQUE)]
- **scheduler_runs**: job_key:TEXT(PK), last_run_at:TEXT, meta:TEXT | indexes: [sqlite_autoindex_scheduler_runs_1(UNIQUE)]
- **schema_migrations**: version:TEXT(PK), description:TEXT, applied_at:DATETIME | indexes: [sqlite_autoindex_schema_migrations_1(UNIQUE)]
- **security_logs**: id:TEXT(PK), user_id:TEXT, character_id:TEXT, event_type:TEXT, details:TEXT, ip_address:TEXT, created_at:DATETIME, count:INTEGER, last_seen_at:DATETIME | indexes: [idx_security_logs_type_created, idx_security_logs_created, idx_security_char, sqlite_autoindex_security_logs_1(UNIQUE)]
- **skills**: id:TEXT(PK), hero_id:TEXT, slot:INTEGER, name:TEXT, description:TEXT, energy_cost:INTEGER, cooldown_ms:INTEGER, range:REAL, damage_multiplier:REAL, effect_type:TEXT, duration_ms:INTEGER, icon:TEXT, radius:REAL, target_mode:TEXT, cast_anim:TEXT, animation_id:TEXT, buff_key:TEXT, crit_bonus:REAL, icon_url:TEXT, required_level:INTEGER, formula:TEXT, state_id:TEXT | indexes: [idx_skills_hero_slot, sqlite_autoindex_skills_1(UNIQUE)]
- **status_effects**: id:TEXT(PK), name:TEXT, type:TEXT, icon:TEXT, duration_ms:INTEGER, tick_ms:INTEGER, dot_damage:REAL, hot_heal:REAL, defense_flat:REAL, defense_mult:REAL, attack_mult:REAL, speed_mult:REAL, shield_reflect:REAL, blocks_action:INTEGER, stackable:INTEGER, description:TEXT, updated_at:DATETIME | indexes: [sqlite_autoindex_status_effects_1(UNIQUE)]
- **users**: id:TEXT(PK), username:TEXT, password_hash:TEXT, email:TEXT, is_admin:INTEGER, is_banned:INTEGER, created_at:DATETIME, last_login:DATETIME, email_verified:INTEGER, reset_token:TEXT, token_version:INTEGER, reset_token_expires_at:DATETIME | indexes: [sqlite_autoindex_users_3(UNIQUE), sqlite_autoindex_users_2(UNIQUE), sqlite_autoindex_users_1(UNIQUE)]
- **world_bosses**: id:TEXT(PK), monster_id:TEXT, map_id:TEXT, x:REAL, y:REAL, interval_min:INTEGER, duration_min:INTEGER, announce_text:TEXT, reward_gold:INTEGER, reward_item_id:TEXT, enabled:INTEGER, last_spawn_at:DATETIME, fixed_time_brt:TEXT | indexes: [sqlite_autoindex_world_bosses_1(UNIQUE)]

```js
// FILE: src/db/client.js (L1-L83)
import { createClient } from "@libsql/client";
import dotenv from "dotenv";
dotenv.config();
const url = process.env.TURSO_DATABASE_URL || "file:./database/local.db";
const authToken = process.env.TURSO_AUTH_TOKEN || "";
const rawClient = createClient({
 url,
 authToken: url.startsWith("file:") ? undefined : authToken
});
const fakeLatencyMs = Math.max(0, Number(process.env.DB_FAKE_LATENCY_MS || 0));
function sleepLatency() {
 return fakeLatencyMs > 0 ? new Promise((r) => setTimeout(r, fakeLatencyMs)) : null;
}
export const db = fakeLatencyMs > 0
 ? new Proxy(rawClient, {
   get(target, prop, receiver) {
    if (prop === "execute") {
     return async (...args) => {
      await sleepLatency();
      return target.execute(...args);
     };
    }
    if (prop === "batch") {
     return async (...args) => {
      await sleepLatency();
      return target.batch(...args);
     };
    }
    const val = Reflect.get(target, prop, receiver);
    return typeof val === "function" ? val.bind(target) : val;
   }
  })
 : rawClient;
if (fakeLatencyMs > 0) {
 console.log(`[Turso DB] Modo de latência simulada ativo: DB_FAKE_LATENCY_MS=${fakeLatencyMs}ms`);
}
export async function enableForeignKeys() {
 try {
  await db.execute("PRAGMA foreign_keys = ON");
  if (url.startsWith("file:")) {
   await db.execute("PRAGMA journal_mode = WAL");
   await db.execute("PRAGMA busy_timeout = 5000");
  }
  await db.execute(`
   DELETE FROM inventory
   WHERE rowid NOT IN (
    SELECT MIN(rowid) FROM inventory GROUP BY character_id, slot_index
   )
  `).catch(() => {});
  await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_char_slot ON inventory(character_id, slot_index)").catch(() => {});
  await db.execute("CREATE INDEX IF NOT EXISTS idx_inventory_char_item ON inventory(character_id, item_id)").catch(() => {});
  await db.execute("CREATE INDEX IF NOT EXISTS idx_market_status_ends ON market_listings(status, ends_at)").catch(() => {});
  await db.execute("CREATE INDEX IF NOT EXISTS idx_char_quests_char ON character_quests(character_id)").catch(() => {});
 } catch (err) {
  console.warn("[Turso DB] Aviso ao ativar PRAGMAs/índices:", err.message);
 }
}
export function closeDb() {
 try {
  if (typeof db.close === "function") {
   db.close();
  }
 } catch (err) {
  console.warn("[Turso DB] Aviso ao fechar conexão:", err.message);
 }
}
if (url.startsWith("file:")) {
 db.execute("PRAGMA busy_timeout = 5000").catch(() => {});
}
console.log(`[Turso DB] Conectado ao banco: ${url}`);
```

```js
// FILE: src/db/persistence.js (L1-L491)
import crypto from "node:crypto";
import { db } from "./client.js";
import { withPlayerLock } from "../game/playerLock.js";
const securityLogBuffer = new Map();
const SECURITY_WINDOW_MS = 60_000;
export class PersistenceManager {
 static metrics = {
  totalWrites: 0,
  cycles: 0,
  lastCycleWrites: 0,
  startedAt: Date.now()
 };
 static validatePlayerForSave(player, snap) {
  if (!player || !player.id || player._corrupted) return { ok: false, reason: "jogador marcado como inconsistente" };
  if (!Number.isFinite(snap.x) || snap.x < 0 || snap.x > 50000) return { ok: false, reason: `x fora de faixa (${snap.x})` };
  if (!Number.isFinite(snap.y) || snap.y < 0 || snap.y > 50000) return { ok: false, reason: `y fora de faixa (${snap.y})` };
  if (!Number.isFinite(snap.maxHp) || snap.maxHp < 1 || snap.maxHp > 1000000) return { ok: false, reason: `maxHp inválido (${snap.maxHp})` };
  if (!Number.isFinite(snap.hp) || snap.hp < 0 || snap.hp > Math.max(100000, snap.maxHp * 2)) return { ok: false, reason: `hp fora de faixa (${snap.hp})` };
  if (!Number.isFinite(snap.maxEnergy) || snap.maxEnergy < 1 || snap.maxEnergy > 1000000) return { ok: false, reason: `maxEnergy inválido (${snap.maxEnergy})` };
  if (!Number.isFinite(snap.energy) || snap.energy < 0 || snap.energy > Math.max(100000, snap.maxEnergy * 2)) return { ok: false, reason: `energy fora de faixa (${snap.energy})` };
  if (!Number.isInteger(snap.level) || snap.level < 1 || snap.level > 200) return { ok: false, reason: `level fora de faixa (${snap.level})` };
  if (!Number.isFinite(snap.exp) || snap.exp < 0 || snap.exp > 1e12) return { ok: false, reason: `exp fora de faixa (${snap.exp})` };
  if (!Number.isFinite(snap.gold) || snap.gold < 0 || snap.gold > 1e9) return { ok: false, reason: `gold fora de faixa (${snap.gold})` };
  if (!snap.mapId || typeof snap.mapId !== "string" || snap.mapId.length > 100) return { ok: false, reason: `mapId inválido (${snap.mapId})` };
  return { ok: true };
 }
 static _buildPlayerSaveStatement(player, { force = false } = {}) {
  if (!player || !player.id) return null;
  const snap = typeof player.getSaveSnapshot === "function" ? player.getSaveSnapshot() : {
   x: Math.round(player.x || 0),
   y: Math.round(player.y || 0),
   hp: Math.round(player.hp || 0),
   maxHp: player.maxHp || 100,
   energy: Math.round(player.energy || 0),
   maxEnergy: player.maxEnergy || 100,
   level: player.level || 1,
   exp: player.exp || 0,
   gold: player.gold ?? 0,
   mapId: player.mapId || "pomarbranco",
   flags: typeof player.flags === "object" ? JSON.stringify(player.flags) : (player.flags || "{}")
  };
  const maxUnlockedLvl = Number(player.flags?.max_unlocked_level || 1);
  if (Number(snap.level || 1) < maxUnlockedLvl) {
   snap.level = maxUnlockedLvl;
   player.level = maxUnlockedLvl;
  }
  const rangeCheck = this.validatePlayerForSave(player, snap);
  if (!rangeCheck.ok) {
   console.warn(`[Persistência] Save abortado para ${player.name || player.id}: ${rangeCheck.reason}`);
   return null;
  }
  const dirtyFields = typeof player.getDirtyFields === "function"
   ? player.getDirtyFields(snap)
   : null;
  if (!force && dirtyFields && dirtyFields.length === 0) {
   return null;
  }
  const includeGold = player._goldPersistedValue === undefined
   ? force
   : Number(snap.gold) !== Number(player._goldPersistedValue);
  const setClauses = [
   "pos_x = ?",
   "pos_y = ?",
   "current_hp = ?",
   "max_hp = ?",
   "current_energy = ?",
   "max_energy = ?",
   "level = ?",
   "experience = ?",
   "map_id = ?",
   "flags = ?",
   "updated_at = CURRENT_TIMESTAMP"
  ];
  const args = [
   snap.x,
   snap.y,
   snap.hp,
   snap.maxHp,
   snap.energy,
   snap.maxEnergy,
   snap.level,
   snap.exp,
   snap.mapId,
   snap.flags
  ];
  if (includeGold) {
   setClauses.splice(8, 0, "gold = ?");
   args.splice(8, 0, snap.gold);
  }
  args.push(player.id);
  return {
   stmt: {
    sql: `UPDATE characters SET ${setClauses.join(", ")} WHERE id = ?`,
    args
   },
   snap,
   includeGold
  };
 }
 static async savePlayer(player, { force = false } = {}) {
  if (!player || !player.id) return false;
  return withPlayerLock(player.id, async () => {
   const built = this._buildPlayerSaveStatement(player, { force });
   if (!built) return false;
   const backoffs = [100, 250, 500];
   for (let attempt = 0; attempt <= backoffs.length; attempt++) {
    try {
     await db.execute(built.stmt);
     if (typeof player.markSaved === "function") {
      player.markSaved(built.snap, built.includeGold);
     }
     this.metrics.totalWrites += 1;
     return true;
    } catch (err) {
     const isBusy = String(err?.code || err?.message || "").includes("SQLITE_BUSY");
     if (isBusy && attempt < backoffs.length) {
      await new Promise((r) => setTimeout(r, backoffs[attempt]));
      continue;
     }
     console.error(`[Persistência][ALERTA CRÍTICO] Falha ao salvar jogador ${player.name} (${player.id}) após ${attempt + 1} tentativa(s):`, err.message);
     return false;
    }
   }
   return false;
  });
 }
 static async batchSavePlayers(playersMap, { forceAll = false } = {}) {
  if (!playersMap || playersMap.size === 0) {
   this.metrics.cycles += 1;
   this.metrics.lastCycleWrites = 0;
   return { writes: 0, totalPlayers: 0 };
  }
  const candidates = Array.from(playersMap.values());
  const prepared = [];
  for (const player of candidates) {
   await withPlayerLock(player.id, async () => {
    const built = this._buildPlayerSaveStatement(player, { force: forceAll });
    if (built) {
     prepared.push({ player, ...built });
    }
   });
  }
  this.metrics.cycles += 1;
  if (prepared.length === 0) {
   this.metrics.lastCycleWrites = 0;
   return { writes: 0, totalPlayers: candidates.length };
  }
  try {
   await db.batch(prepared.map((p) => p.stmt), "write");
   for (const item of prepared) {
    if (typeof item.player.markSaved === "function") {
     item.player.markSaved(item.snap, item.includeGold);
    }
   }
   this.metrics.totalWrites += prepared.length;
   this.metrics.lastCycleWrites = prepared.length;
   console.log(`[Persistência] Autosave batch: ${prepared.length} write(s) (${prepared.length}/${candidates.length} jogadores modificados).`);
   return { writes: prepared.length, totalPlayers: candidates.length };
  } catch (err) {
   console.error("[Persistência] Erro no salvamento em lote:", err.message);
   return { writes: 0, totalPlayers: candidates.length, error: err.message };
  }
 }
 static async resetAllOnlineFlags() {
  try {
   await db.execute("UPDATE characters SET is_online = 0");
  } catch (err) {
   console.error("[Persistência] Erro ao zerar is_online:", err.message);
  }
 }
 static async setCharacterOnline(characterId, isOnline) {
  if (!characterId) return;
  try {
   await db.execute({
    sql: "UPDATE characters SET is_online = ? WHERE id = ?",
    args: [isOnline ? 1 : 0, characterId]
   });
  } catch (err) {
   console.error(`[Persistência] Erro ao atualizar is_online (${characterId}):`, err.message);
  }
 }
 static async addItemToInventory(characterId, itemId, quantity = 1, maxSlots = 60) {
  const qtyToAdd = Math.max(1, Math.floor(Number(quantity) || 1));
  return withPlayerLock(characterId, async () => {
   try {
    const capSlots = Math.max(60, Math.min(120, Number(maxSlots || 60)));
    const itemDefRes = await db.execute({
     sql: "SELECT type, COALESCE(max_stack, 99) as max_stack FROM items WHERE id = ? LIMIT 1",
     args: [itemId]
    });
    const itemType = String(itemDefRes.rows?.[0]?.type || "").toLowerCase();
    const isEquip = ["weapon", "armor", "boots", "accessory", "equipment"].includes(itemType);
    const maxStack = isEquip ? 1 : Math.max(1, Number(itemDefRes.rows?.[0]?.max_stack || 99));
    let remaining = qtyToAdd;
    let lastSlot = -1;
    let lastQty = qtyToAdd;
    if (!isEquip && maxStack > 1) {
     const existingRes = await db.execute({
      sql: `SELECT id, slot_index, quantity, COALESCE(upgrade_level, 0) as upgrade_level,
      COALESCE(durability, 100) as durability, COALESCE(max_durability, 100) as max_durability
      FROM inventory WHERE character_id = ? AND item_id = ? ORDER BY slot_index ASC`,
      args: [characterId, itemId]
     });
     for (const row of existingRes.rows) {
      if (remaining <= 0) break;
      if (Number(row.upgrade_level || 0) > 0 || Number(row.durability) < Number(row.max_durability)) continue;
      const curQty = Number(row.quantity || 1);
      const room = maxStack - curQty;
      if (room <= 0) continue;
      const addNow = Math.min(remaining, room);
      await db.execute({
      sql: "UPDATE inventory SET quantity = quantity + ? WHERE id = ?",
      args: [addNow, row.id]
      });
      remaining -= addNow;
      lastSlot = row.slot_index;
      lastQty = curQty + addNow;
     }
    }
    if (remaining > 0) {
     const usedSlotsRes = await db.execute({
      sql: "SELECT slot_index FROM inventory WHERE character_id = ? ORDER BY slot_index ASC",
      args: [characterId]
     });
     const usedSlots = new Set(usedSlotsRes.rows.map((r) => Number(r.slot_index)));
     while (remaining > 0) {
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
      const addNow = Math.min(remaining, maxStack);
      const invId = `inv_${crypto.randomUUID()}`;
      await db.execute({
      sql: "INSERT INTO inventory (id, character_id, item_id, slot_index, quantity) VALUES (?, ?, ?, ?, ?)",
      args: [invId, characterId, itemId, freeSlot, addNow]
      });
      usedSlots.add(freeSlot);
      remaining -= addNow;
      lastSlot = freeSlot;
      lastQty = addNow;
     }
    }
    return { success: true, slotIndex: lastSlot, newQty: lastQty };
   } catch (err) {
    console.error(`[Inventário] Erro ao adicionar item ${itemId} ao char ${characterId}:`, err.message);
    return { success: false, reason: err.message };
   }
  });
 }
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
    const existsRes = await db.execute({
     sql: "SELECT id FROM inventory WHERE character_id = ? AND item_id = ? LIMIT 1",
     args: [characterId, String(itemId)]
    });
    if (existsRes.rows.length > 0) continue;
    const usedRes = await db.execute({
     sql: "SELECT slot_index FROM inventory WHERE character_id = ?",
     args: [characterId]
    });
    const usedSet = new Set(usedRes.rows.map((r) => Number(r.slot_index)));
    while (usedSet.has(slotIdx)) slotIdx++;
    const invId = `inv_init_${crypto.randomUUID()}`;
    await db.execute({
     sql: `INSERT INTO inventory (id, character_id, item_id, slot_index, quantity, equipped)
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
 static async logSecurityViolation(userId, characterId, eventType, details, ipAddress = "127.0.0.1") {
  const now = Date.now();
  const key = `${characterId || userId || ipAddress}:${eventType}`;
  const existing = securityLogBuffer.get(key);
  if (existing && (now - existing.windowStart) < SECURITY_WINDOW_MS) {
   existing.count += 1;
   existing.lastDetails = details;
   existing.lastSeenAt = new Date(now).toISOString();
   return;
  }
  if (existing) {
   await this._flushSingleSecurityEntry(key, existing);
  }
  securityLogBuffer.set(key, {
   userId: userId || null,
   characterId: characterId || null,
   eventType,
   lastDetails: details,
   ipAddress,
   count: 1,
   windowStart: now,
   lastSeenAt: new Date(now).toISOString()
  });
 }
 static async _flushSingleSecurityEntry(key, entry) {
  securityLogBuffer.delete(key);
  try {
   const logId = `sec_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
   const summaryDetails = entry.count > 1
    ? `[x${entry.count} em 60s] ${entry.lastDetails}`
    : entry.lastDetails;
   await db.execute({
    sql: `INSERT INTO security_logs (id, user_id, character_id, event_type, details, ip_address, count, last_seen_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [logId, entry.userId, entry.characterId, entry.eventType, summaryDetails, entry.ipAddress, entry.count, entry.lastSeenAt]
   });
   console.warn(`[Anti-Cheat] Violação agregada: [${entry.eventType}] Char: ${entry.characterId} | x${entry.count} | ${entry.lastDetails}`);
  } catch (err) {
   console.error("[Segurança] Falha ao gravar log agregado:", err.message);
  }
 }
 static async flushSecurityLogs({ forceAll = false } = {}) {
  const now = Date.now();
  const toFlush = [];
  for (const [key, entry] of securityLogBuffer.entries()) {
   if (forceAll || (now - entry.windowStart) >= SECURITY_WINDOW_MS) {
    toFlush.push([key, entry]);
   }
  }
  for (const [key, entry] of toFlush) {
   await this._flushSingleSecurityEntry(key, entry);
  }
  return toFlush.length;
 }
 static async pruneSecurityLogs(retentionDays = 14, maxRows = 5000) {
  try {
   await db.execute({
    sql: `DELETE FROM security_logs WHERE created_at < datetime('now', '-' || ? || ' days')`,
    args: [Math.max(1, Math.floor(retentionDays))]
   });
   const cntRes = await db.execute("SELECT COUNT(*) as cnt FROM security_logs");
   const total = Number(cntRes.rows[0]?.cnt || 0);
   if (total > maxRows) {
    const excess = total - maxRows;
    await db.execute({
     sql: `DELETE FROM security_logs WHERE id IN (SELECT id FROM security_logs ORDER BY created_at ASC LIMIT ?)`,
     args: [excess]
    });
   }
  } catch (err) {
   console.error("[Segurança] Erro na retenção de security_logs:", err.message);
  }
 }
 static async logAuditTransaction({ characterId, userId = null, type, goldDelta = 0, itemId = null, qtyDelta = 0, balanceAfter = null, ref = null, ip = "127.0.0.1" }) {
  try {
   const txId = `tx_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
   await db.execute({
    sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref, ip)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [txId, characterId || null, userId || null, String(type || "unknown"), Number(goldDelta) || 0, itemId || nul..."127.0.0.1"]
   });
  } catch (err) {
   console.error("[Auditoria] Erro ao gravar audit_transactions:", err.message);
  }
 }
}
```

```js
// FILE: src/network/socketHandlers.js (L1408-L1524)
  socket.on("party_transfer_item", async ({ inventoryId, targetPlayerId }) => {
   if (!currentPlayer || currentPlayer.isDead || !inventoryId || !targetPlayerId || targetPlayerId === currentPlayer.id) return;
   const [firstId, secondId] = [String(currentPlayer.id), String(targetPlayerId)].sort();
   return withPlayerLock(firstId, () => withPlayerLock(secondId, async () => {
    if (!currentPlayer.partyId || !gameEngine.parties.has(currentPlayer.partyId)) {
     return socket.emit("system_event", { category: "system", text: "Você precisa pertencer a um grupo para transferir itens." });
    }
    const party = gameEngine.parties.get(currentPlayer.partyId);
    if (!party.members.has(targetPlayerId)) {
     return socket.emit("system_event", { category: "system", text: "O destinatário não faz parte do seu grupo." });
    }
    let targetPlayer = null;
    for (const p of gameEngine.players.values()) {
     if (p.id === targetPlayerId) {
      targetPlayer = p;
      break;
     }
    }
    if (!targetPlayer) {
     return socket.emit("system_event", { category: "system", text: "O aliado do grupo está offline no momento." });
    }
    try {
     currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
     const itemRow = (currentPlayer.inventory || []).find(i => i.id === inventoryId);
     if (!itemRow) {
      return socket.emit("system_event", { category: "system", text: "Item não encontrado no seu inventário." });
     }
     if (itemRow.equipped === 1) {
      return socket.emit("system_event", { category: "system", text: "Desequipe o item antes de enviá-lo para um aliado." });
     }
     const itemName = itemRow.name || itemRow.code || "Item";
     const transferItemId = itemRow.item_id || itemRow.code;
     await db.execute("BEGIN");
     try {
      if (itemRow.quantity > 1) {
      const decRes = await db.execute({
      sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND character_id = ? AND quantity >= 1",
      args: [itemRow.id, currentPlayer.id]
      });
      if (Number(decRes.rowsAffected || 0) !== 1) {
      await db.execute("ROLLBACK");
      return socket.emit("system_event", { category: "system", text: "Item já transferido ou indisponível." });
      }
      } else {
      const delRes = await db.execute({
      sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= 1",
      args: [itemRow.id, currentPlayer.id]
      });
      if (Number(delRes.rowsAffected || 0) !== 1) {
      await db.execute("ROLLBACK");
      return socket.emit("system_event", { category: "system", text: "Item já transferido ou indisponível." });
      }
      }
      const existingTarget = await db.execute({
      sql: "SELECT id, quantity FROM inventory WHERE character_id = ? AND item_id = ? LIMIT 1",
      args: [targetPlayer.id, transferItemId]
      });
      if (existingTarget.rows.length > 0) {
      await db.execute({
      sql: "UPDATE inventory SET quantity = quantity + 1 WHERE id = ?",
      args: [existingTarget.rows[0].id]
      });
      } else {
      const usedRes = await db.execute({
      sql: "SELECT slot_index FROM inventory WHERE character_id = ?",
      args: [targetPlayer.id]
      });
      const usedSlots = new Set(usedRes.rows.map(r => Number(r.slot_index)));
      let freeSlot = -1;
      for (let i = 0; i < 60; i++) {
      if (!usedSlots.has(i)) { freeSlot = i; break; }
      }
      if (freeSlot === -1) {
      await db.execute("ROLLBACK");
      return socket.emit("system_event", { category: "system", text: `O inventário de ${targetPlayer.name} está cheio!` });
      }
      await db.execute({
      sql: "INSERT INTO inventory (id, character_id, item_id, slot_index, quantity, equipped) VALUES (?, ?, ?, ?, 1, 0)",
      args: [`inv_pt_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`, targetPlayer.id, transferItemId, freeSlot]
      });
      }
      await db.execute({
      sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
      VALUES (?, ?, ?, 'party_transfer_item', 0, ?, -1, ?, ?)`,
      args: [`tx_pt_${Date.now()}_${Math.floor(Math.random() * 10000)}`, currentPlayer.id, currentPlayer.userId || null, transferItemId, currentPlayer.gold || 0, targetPlayer.id]
      });
      await db.execute("COMMIT");
     } catch (txErr) {
      await db.execute("ROLLBACK").catch(() => {});
      throw txErr;
     }
     targetPlayer.inventory = await PersistenceManager.getInventory(targetPlayer.id);
     currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
     socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
     socket.emit("self_stats", currentPlayer.toSelfStats());
     io.to(targetPlayer.socketId).emit("inventory_data", { items: targetPlayer.inventory, gold: targetPlayer.gold });
     io.to(targetPlayer.socketId).emit("self_stats", targetPlayer.toSelfStats());
     socket.emit("system_event", { category: "system", text: `🎁 Você enviou [${itemName}] para seu aliado ${targetPlayer.name}!` });
     io.to(targetPlayer.socketId).emit("system_event", { category: "system", text: `🎁 ${currentPlayer.name} enviou [${itemName}] para o seu inventário!` });
    } catch (err) {
     console.error("[Party] Erro na transferência de item:", err.message);
     socket.emit("system_event", { category: "system", text: "Erro ao transferir item para o aliado." });
    }
   }));
  });

// FILE: src/network/socketHandlers.js (L1774-L1778)
  socket.on("get_inventory", async () => {
   if (!currentPlayer) return;
   currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
   socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
  });

// FILE: src/network/socketHandlers.js (L1780-L1902)
  socket.on("use_item", async ({ inventoryId, targetX, targetY } = {}) => {
   if (!currentPlayer || currentPlayer.hp <= 0) return;
   try {
    const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
    if (!itemRow) {
     return socket.emit("system_event", { category: "system", text: "⚠️ Item não encontrado no inventário." });
    }
    const itemDef = gameData.items?.get(itemRow.item_id) || gameData.items?.get(itemRow.code);
    if (itemRow.status === "unimplemented" || itemDef?.status === "unimplemented") {
     return socket.emit("system_event", { category: "system", text: "Este item ainda não está disponível para uso." });
    }
    const rawUseAllowed = itemDef?.allowed_heroes ?? itemRow?.allowed_heroes ?? "all";
    if (rawUseAllowed && String(rawUseAllowed).trim().toLowerCase() !== "all" && String(rawUseAllowed).trim() !== "*") {
     const allowedUseList = String(rawUseAllowed).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
     const curHeroId = String(currentPlayer.heroId || "").trim().toLowerCase();
     if (allowedUseList.length > 0 && !allowedUseList.includes(curHeroId)) {
      const heroDisplay = currentPlayer.hero?.name || currentPlayer.name || "Seu herói";
      return socket.emit("system_event", {
      category: "system",
      text: `${heroDisplay} não pode consumir "${itemRow.name}" — restrito a outra linhagem/classe.`
      });
     }
    }
    let used = false;
    let consume = true;
    let consumeQty = 1;
    let message = "";
    const targetPos = (Number.isFinite(Number(targetX)) && Number.isFinite(Number(targetY)))
     ? { x: Number(targetX), y: Number(targetY) }
     : null;
    const effectRes = await WitcherItemEffects.onUseItem(currentPlayer, itemRow, itemDef, gameEngine, targetPos);
    if (effectRes.used) {
     used = true;
     consume = effectRes.consume !== false;
     consumeQty = Math.max(1, Number(effectRes.consumeQty || 1));
     message = effectRes.message;
    } else if (itemRow.use_effect || itemDef?.use_effect) {
     let rawUseEff = itemRow.use_effect || itemDef?.use_effect;
     let parsedArr = null;
     try {
      const obj = typeof rawUseEff === "string" ? JSON.parse(rawUseEff) : rawUseEff;
      if (Array.isArray(obj)) parsedArr = obj;
     } catch {}
     if (parsedArr && parsedArr.length > 0) {
      const notes = [];
      for (const act of parsedArr) {
      if (act.action === "healHpPct" && Number(act.pct) > 0) {
      const amt = Math.max(1, Math.round(currentPlayer.maxHp * (Number(act.pct) / 100)));
      currentPlayer.heal(amt);
      notes.push(`+${amt} HP (${act.pct}%)`);
      } else if (act.action === "healEnergyPct" && Number(act.pct) > 0) {
      const amt = Math.max(1, Math.round(currentPlayer.maxEnergy * (Number(act.pct) / 100)));
      currentPlayer.energy = Math.min(currentPlayer.maxEnergy, currentPlayer.energy + amt);
      notes.push(`+${amt} Energia (${act.pct}%)`);
      } else if (act.action === "healHp") {
      currentPlayer.heal(act.amount);
      notes.push(`+${act.amount} HP`);
      } else if (act.action === "healEnergy") {
      currentPlayer.energy = Math.min(currentPlayer.maxEnergy, currentPlayer.energy + act.amount);
      notes.push(`+${act.amount} Vigor`);
      } else if (act.action === "healOverTime") {
      currentPlayer.buffs.set("heal_over_time", {
      expiresAt: Date.now() + act.durationMs,
      hpPerSec: act.hpPerSec
      });
      notes.push(`+${act.hpPerSec} HP/s por ${Math.round(act.durationMs / 1000)}s`);
      } else if (act.action === "applyBuff") {
      currentPlayer.buffs.set(act.buff, { expiresAt: Date.now() + act.durationMs, amount: act.amount || 0 });
      notes.push(`Buff ${act.buff}`);
      } else if (act.action === "setSwitch") {
      if (act.scope === "global") {
      await db.execute({ sql: "UPDATE game_switches SET value = ? WHERE id = ?", args: [act.value ? 1 : 0, act.switchId] });
      } else {
      await db.execute({
      sql: "INSERT INTO character_switches (character_id, switch_id, is_active) VALUES (?, ?, ?) ON CONFLICT(character_id, switch_id) DO UPDATE SET is_active = excluded.is_active",
      args: [currentPlayer.id, act.switchId, act.value ? 1 : 0]
      });
      }
      } else if (act.action === "addVar") {
      if (act.scope === "global") {
      await db.execute({ sql: "UPDATE game_variables SET value = value + ? WHERE id = ?", args: [act.delta, act.variableId] });
      } else {
      await db.execute({
      sql: "INSERT INTO character_variables (character_id, variable_id, value) VALUES (?, ?, ?) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = value + excluded.value",
      args: [currentPlayer.id, act.variableId, act.delta]
      });
      }
      }
      }
      if (notes.length > 0) {
      used = true;
      message = `Você usou ${itemRow.name || "item"} (${notes.join(", ")})!`;
      }
     }
    }
    if (used) {
     if (consume) {
      if (itemRow.quantity > consumeQty) {
      await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ?", args: [consumeQty, itemRow.id] });
      itemRow.quantity -= consumeQty;
      } else {
      await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [itemRow.id] });
      currentPlayer.inventory = currentPlayer.inventory.filter((i) => i.id !== itemRow.id);
      }
     }
     socket.emit("system_event", { category: "system", text: message });
     if (["potion", "food", "elixir", "consumable"].includes(String(itemRow.type || "").toLowerCase())) {
      gameEngine.onGaunterPlayerHeal?.(currentPlayer);
     }
     socket.emit("self_stats", currentPlayer.toSelfStats());
     socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    }
   } catch (err) {
    console.error("[Item] Erro ao consumir item:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L1904-L2029)
  socket.on("equip_item", async ({ inventoryId, targetSlot } = {}) => {
   if (!currentPlayer) return;
   try {
    const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
    const itemTpl = itemRow ? (gameData?.items?.get?.(itemRow.item_id) || itemRow) : null;
    const rawSlot = String(itemTpl?.equip_slot || itemRow?.equip_slot || "").trim().toLowerCase();
    const nonEquipSlots = new Set(["", "none", "consumable", "material", "currency", "quest"]);
    let resolvedSlot = !nonEquipSlots.has(rawSlot) ? rawSlot : null;
    if (!resolvedSlot && itemTpl?.type) {
     const t = String(itemTpl.type).toLowerCase();
     if (t === "weapon") resolvedSlot = "arma_primaria";
     else if (t === "armor") resolvedSlot = "vestimenta";
     else if (t === "boots") resolvedSlot = "botas";
     else if (t === "gloves") resolvedSlot = "luvas";
     else if (t === "accessory") resolvedSlot = "acessorio_1";
    }
    if (!itemRow || !resolvedSlot) {
     return socket.emit("system_event", { category: "system", text: "Este item não pode ser equipado em nenhum slot de armadura ou arma." });
    }
    const isDualSlotSword = resolvedSlot === "weapon_any" || /^sw_(steel|silver)_/i.test(String(itemRow.item_id || ""));
    if (isDualSlotSword) {
     const reqTarget = String(targetSlot || "").trim().toLowerCase();
     if (reqTarget === "arma_secundaria" || reqTarget === "offhand" || reqTarget === "weapon_off") {
      resolvedSlot = "arma_secundaria";
     } else if (reqTarget === "arma_primaria" || reqTarget === "mainhand" || reqTarget === "weapon_main") {
      resolvedSlot = "arma_primaria";
     } else {
      const hasMain = (currentPlayer.inventory || []).some((i) => i.equipped === 1 && i.id !== itemRow.id && ["arma_primaria", "mainhand", "weapon", "steel_sword"].includes(String(i.equip_slot || "").toLowerCase()));
      const hasOff = (currentPlayer.inventory || []).some((i) => i.equipped === 1 && i.id !== itemRow.id && ["arma_secundaria", "offhand", "silver_sword"].includes(String(i.equip_slot || "").toLowerCase()));
      resolvedSlot = (hasMain && !hasOff) ? "arma_secundaria" : "arma_primaria";
     }
    }
    itemRow.equip_slot = resolvedSlot;
    let itemBonus = {};
    try {
     const rawB = itemTpl.stat_bonus ?? itemTpl.stats_bonus ?? itemRow.stat_bonus;
     itemBonus = typeof rawB === "string" ? JSON.parse(rawB) : (rawB || {});
    } catch (e) {}
    const reqLevel = Number(itemTpl.required_level ?? itemTpl.min_level ?? itemRow.required_level ?? itemRow.min_level ?? itemBonus.required_level ?? itemBonus.min_level ?? 0);
    if (reqLevel > 0 && Number(currentPlayer.level || 1) < reqLevel) {
     return socket.emit("system_event", { category: "system", text: `Nível insuficiente para equipar ${itemRow.name} (requer Nv. ${reqLevel}).` });
    }
    const isUniversalSlot = ["boots", "botas", "accessory", "acessorio", "acessorio_1", "acessorio_2", "acessorio_3", "helm", "medallion", "amulet", "trophy", "ring"].includes(String(resolvedSlot || "").toLowerCase());
    const rawAllowed = isUniversalSlot ? null : (itemTpl.allowed_heroes ?? itemTpl.hero_id ?? itemTpl.required_class ?? itemRow.allowed_heroes ?? itemRow.hero_id ?? itemRow.required_class ?? itemBonus.allowed_heroes ?? itemBonus.hero_id ?? itemBonus.required_class ?? null);
    if (rawAllowed) {
     let allowedList = [];
     if (Array.isArray(rawAllowed)) {
      allowedList = rawAllowed;
     } else if (typeof rawAllowed === "string") {
      const trimmed = rawAllowed.trim();
      if (trimmed.startsWith("[")) {
      try { allowedList = JSON.parse(trimmed); } catch (e) { allowedList = [trimmed]; }
      } else if (trimmed) {
      allowedList = trimmed.split(",").map(s => s.trim()).filter(Boolean);
      }
     }
     const normalizedAllowed = allowedList.map(v => String(v).trim().toLowerCase()).filter(Boolean);
     const curHero = String(currentPlayer.heroId || "").trim().toLowerCase();
     const heroClassMeta = gameData?.getHeroClass ? gameData.getHeroClass(currentPlayer.heroId) : null;
     const curArch = String(heroClassMeta?.archetype || currentPlayer.hero?.archetype || "").trim().toLowerCase();
     const isUniversal = normalizedAllowed.includes("all") || normalizedAllowed.includes("*");
     const isOwnInitWeapon = String(itemRow.item_id || "").toLowerCase() === `wpn_init_${curHero}`;
     if (!isUniversal && !isOwnInitWeapon && normalizedAllowed.length > 0 && !normalizedAllowed.includes(curHero) && (!curArch || !normalizedAllowed.includes(curArch))) {
      const heroDisplay = currentPlayer.hero?.name || currentPlayer.name || "Seu herói";
      const archDisplay = heroClassMeta?.archetype || currentPlayer.hero?.archetype || "esta classe";
      return socket.emit("system_event", {
      category: "system",
      text: `${heroDisplay} (${archDisplay}) não pode equipar "${itemRow.name}" — equipamento incompatível com este arquétipo.`
      });
     }
    }
    const getSlotGroup = (slot) => {
     const s = String(slot || "").toLowerCase();
     if (["acessorio", "acessorio_1", "acessorio_2", "acessorio_3", "accessory", "helm", "medallion", "amulet", "trophy", "ring"].includes(s)) return "accessory";
     if (["arma_primaria", "mainhand", "weapon", "steel_sword"].includes(s)) return "weapon_main";
     if (["arma_secundaria", "offhand", "silver_sword"].includes(s)) return "weapon_off";
     if (["arma_alcance", "ranged", "crossbow"].includes(s)) return "weapon_ranged";
     if (["vestimenta", "armor"].includes(s)) return "armor";
     if (["luvas", "gloves"].includes(s)) return "gloves";
     if (["botas", "boots"].includes(s)) return "boots";
     return s;
    };
    const targetGroup = getSlotGroup(itemRow.equip_slot);
    if (targetGroup === "accessory") {
     const equippedAccs = (currentPlayer.inventory || []).filter(i => i.equipped === 1 && getSlotGroup(i.equip_slot) === "accessory" && i.id !== itemRow.id);
     if (equippedAccs.length >= 2) {
      const toUnequip = equippedAccs[0];
      await db.execute({ sql: "UPDATE inventory SET equipped = 0 WHERE id = ?", args: [toUnequip.id] });
      toUnequip.equipped = 0;
     }
     const remainingSlots = new Set(
      (currentPlayer.inventory || []).filter(i => i.equipped === 1 && getSlotGroup(i.equip_slot) === "accessory" && i.id !== itemRow.id).map(i => i.equip_slot)
     );
     itemRow.equip_slot = remainingSlots.has("acessorio_1") ? "acessorio_2" : "acessorio_1";
    } else {
     const sameGroupEquipped = (currentPlayer.inventory || []).filter(
      (i) => getSlotGroup(i.equip_slot) === targetGroup && i.equipped === 1 && i.id !== itemRow.id
     );
     for (const prevItem of sameGroupEquipped) {
      await db.execute({ sql: "UPDATE inventory SET equipped = 0 WHERE id = ?", args: [prevItem.id] });
      prevItem.equipped = 0;
     }
    }
    await db.execute({ sql: "UPDATE inventory SET equipped = 1 WHERE id = ?", args: [itemRow.id] });
    itemRow.equipped = 1;
    currentPlayer.recalculateStats();
    await PersistenceManager.savePlayer(currentPlayer);
    socket.emit("system_event", { category: "system", text: `Você equipou ${itemRow.name}!` });
    socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    socket.emit("self_stats", currentPlayer.toSelfStats());
   } catch (err) {
    console.error("[Item] Erro ao equipar item:", err.message);
    socket.emit("system_event", { category: "system", text: `❌ Erro ao equipar item: ${err.message}` });
   }
  });

// FILE: src/network/socketHandlers.js (L2045-L2115)
  socket.on("chest_open", async ({ chestId } = {}) => {
   if (!currentPlayer || !chestId) return;
   if (!enforceLimit("chest_open", 4, 8, 5000)) return;
   return withPlayerLock(currentPlayer.id, async () => {
    const chest = gameEngine.chests.get(chestId);
    if (!chest || chest.opening || chest.mapId !== currentPlayer.mapId) {
     return socket.emit("system_event", { category: "system", text: "Este baú já foi aberto por outro aventureiro." });
    }
    const dist = Math.hypot(currentPlayer.x - chest.x, currentPlayer.y - chest.y);
    if (dist > 90) {
     return socket.emit("system_event", { category: "system", text: "Chegue mais perto do baú (<= 90px) para abri-lo." });
    }
    const keyRow = (currentPlayer.inventory || []).find((i) => i.item_id === "key_bau" && Number(i.quantity || 0) >= 1);
    if (!keyRow) {
     return socket.emit("system_event", { category: "system", text: "🔑 Você precisa de 1 Chave de Baú para abrir este baú!" });
    }
    if (Number(keyRow.quantity || 0) > 1) {
     await db.execute({ sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND character_id = ?", args: [keyRow.id, currentPlayer.id] });
    } else {
     await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?", args: [keyRow.id, currentPlayer.id] });
    }
    chest.opening = true;
    gameEngine.chests.delete(chestId);
    io.to(chest.mapId).emit("chest_opened", {
     chestId,
     openedBy: currentPlayer.name,
     x: chest.x,
     y: chest.y
    });
    try {
     const validItems = Array.from(gameData.items.values()).filter((it) => it && it.status !== "unimplemented");
     const pickRandomItem = () => (validItems.length ? validItems[Math.floor(Math.random() * validItems.length)] : null);
     const roll = Math.random();
     const parts = [];
     if (roll < 2 / 3) {
      const goldAmt = 50 + Math.floor(Math.random() * 251);
      currentPlayer.gold = Number(currentPlayer.gold || 0) + goldAmt;
      currentPlayer.markDirty?.("gold");
      await PersistenceManager.savePlayer(currentPlayer, { force: true });
      parts.push(`🪙 ${goldAmt} Coroas`);
     }
     if (roll >= 1 / 3) {
      const picked = pickRandomItem();
      if (picked) {
      await PersistenceManager.addItemToInventory(currentPlayer.id, picked.id, 1);
      parts.push(`${picked.icon || "✨"} 1x ${picked.name}`);
      }
     }
     const rewardText = parts.join(" + ") || "🪙 50 Coroas";
     currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
     socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
     socket.emit("self_stats", currentPlayer.toSelfStats());
     socket.emit("system_event", { category: "loot", text: `🧰 Baú aberto (1x Chave de Baú usada)! Você ganhou: ${rewardText}` });
    } catch (err) {
     console.error("[TreasureChest] Erro ao abrir baú:", err.message);
    }
   });
  });

// FILE: src/network/socketHandlers.js (L2117-L2138)
  socket.on("unequip_item", async ({ inventoryId }) => {
   if (!currentPlayer) return;
   try {
    const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
    if (!itemRow) {
     return socket.emit("system_event", { category: "system", text: "⚠️ Item não encontrado no inventário para desequipar." });
    }
    await db.execute({ sql: "UPDATE inventory SET equipped = 0 WHERE id = ?", args: [itemRow.id] });
    itemRow.equipped = 0;
    currentPlayer.recalculateStats();
    await PersistenceManager.savePlayer(currentPlayer);
    socket.emit("system_event", { category: "system", text: `Você desequipou ${itemRow.name}.` });
    socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    socket.emit("self_stats", currentPlayer.toSelfStats());
   } catch (err) {
    console.error("[Item] Erro ao desequipar item:", err.message);
    socket.emit("system_event", { category: "system", text: `❌ Erro ao desequipar item: ${err.message}` });
   }
  });

// FILE: src/network/socketHandlers.js (L2140-L2162)
  socket.on("drop_item", async ({ inventoryId }) => {
   if (!currentPlayer) return;
   try {
    const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
    if (!itemRow) {
     return socket.emit("system_event", { category: "system", text: "⚠️ Item não encontrado no inventário para desequipar." });
    }
    await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [itemRow.id] });
    currentPlayer.inventory = currentPlayer.inventory.filter((i) => i.id !== itemRow.id);
    if (itemRow.equipped === 1) {
     currentPlayer.recalculateStats();
     await PersistenceManager.savePlayer(currentPlayer);
     socket.emit("self_stats", currentPlayer.toSelfStats());
    }
    socket.emit("system_event", { category: "system", text: `Você largou ${itemRow.name} no chão do Continente.` });
    socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
   } catch (err) {
    console.error("[Item] Erro ao largar item:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L2165-L2180)
  socket.on("mail_list", async () => {
   if (!currentPlayer) return;
   try {
    const res = await db.execute({
     sql: "SELECT * FROM mail WHERE to_character_id = ? ORDER BY created_at DESC",
     args: [currentPlayer.id]
    });
    const mails = res.rows.map((m) => ({
     ...m,
     items: JSON.parse(m.items || "[]")
    }));
    socket.emit("mail_data", mails);
   } catch (err) {
    console.error("[Mail] Erro ao listar mensagens:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L2182-L2237)
  socket.on("mail_claim", async ({ mailId }) => {
   if (!currentPlayer) return;
   return withPlayerLock(currentPlayer.id, async () => {
   try {
     const claimRes = await db.execute({
      sql: "UPDATE mail SET claimed = 1, read = 1 WHERE id = ? AND to_character_id = ? AND claimed = 0",
      args: [mailId, currentPlayer.id]
     });
     if (claimRes.rowsAffected === 0) return;
     const mailRes = await db.execute({
      sql: "SELECT * FROM mail WHERE id = ? AND to_character_id = ? LIMIT 1",
      args: [mailId, currentPlayer.id]
     });
     if (mailRes.rows.length === 0) return;
     const mail = mailRes.rows[0];
     if (mail.gold > 0) {
      await db.execute({ sql: "UPDATE characters SET gold = gold + ? WHERE id = ?", args: [mail.gold, currentPlayer.id] });
      currentPlayer.applyGoldAtomic(mail.gold);
      PersistenceManager.logAuditTransaction({
      characterId: currentPlayer.id,
      userId: currentPlayer.userId,
      type: "mail_claim",
      goldDelta: mail.gold,
      balanceAfter: currentPlayer.gold,
      ref: mailId,
      ip: clientIp
      });
      socket.emit("gold_gained", { amount: mail.gold });
     }
     const items = JSON.parse(mail.items || "[]");
     for (const it of items) {
      await PersistenceManager.addItemToInventory(currentPlayer.id, it.itemId, it.qty || 1);
     }
     currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
     socket.emit("system_event", { category: "system", text: "Recompensas da carta resgatadas com sucesso!" });
     socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
     const updatedMails = await db.execute({
      sql: "SELECT * FROM mail WHERE to_character_id = ? ORDER BY created_at DESC",
      args: [currentPlayer.id]
     });
     socket.emit("mail_data", updatedMails.rows.map((m) => ({ ...m, items: JSON.parse(m.items || "[]") })));
    } catch (err) {
     console.error("[Mail] Erro ao resgatar carta:", err.message);
    }
   });
  });

// FILE: src/network/socketHandlers.js (L2273-L2280)
  socket.on("market_browse", async () => {
   if (!enforceLimit("market_browse", 10, 30, 15000)) return;
   try {
    await emitMarketData();
   } catch (err) {
    console.error("[Market] Erro ao listar leilões:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L2282-L2298)
  socket.on("market_watch", async ({ listingId } = {}) => {
   if (!currentPlayer || !listingId) return;
   try {
    const ex = await db.execute({
     sql: "SELECT 1 FROM market_watchlist WHERE character_id = ? AND listing_id = ?",
     args: [currentPlayer.id, listingId]
    });
    if (ex.rows.length > 0) {
     await db.execute({ sql: "DELETE FROM market_watchlist WHERE character_id = ? AND listing_id = ?", args: [currentPlayer.id, listingId] });
    } else {
     await db.execute({ sql: "INSERT OR IGNORE INTO market_watchlist (character_id, listing_id) VALUES (?, ?)", args: [currentPlayer.id, listingId] });
    }
    await emitMarketData();
   } catch (err) {
    console.error("[Market] Erro em market_watch:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L2300-L2377)
  socket.on("market_list_item", async ({ inventoryId, qty = 1, minPrice, buyoutPrice, durationHours = 24 } = {}) => {
   if (!currentPlayer) return;
   if (!enforceLimit("market_list_item", 5, 15, 30000)) return;
   const safeQty = Math.floor(Number(qty));
   const safeMinPrice = Math.floor(Number(minPrice));
   const safeBuyout = buyoutPrice ? Math.floor(Number(buyoutPrice)) : null;
   const safeDur = Math.max(1, Math.min(72, Math.floor(Number(durationHours) || 24)));
   if (!Number.isInteger(safeQty) || safeQty <= 0 || safeQty > 999 || !Number.isFinite(safeMinPrice) || safeMinPrice <= 0 || safeMinPrice > 10000000) {
    return socket.emit("system_event", { category: "system", text: "Quantidade ou preço inválido para o leilão." });
   }
   if (safeBuyout !== null && (!Number.isFinite(safeBuyout) || safeBuyout < safeMinPrice || safeBuyout > 10000000)) {
    return socket.emit("system_event", { category: "system", text: "O preço de compra imediata (buyout) deve ser maior ou igual ao lance mínimo." });
   }
   qty = safeQty; minPrice = safeMinPrice; buyoutPrice = safeBuyout; durationHours = safeDur;
   try {
    const cntRes = await db.execute({
     sql: "SELECT COUNT(*) as c FROM market_listings WHERE seller_character_id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP",
     args: [currentPlayer.id]
    });
    if (Number(cntRes.rows?.[0]?.c || 0) >= 5) {
     return socket.emit("system_event", { category: "system", text: "Você atingiu o limite máximo de 5 anúncios ativos ao mesmo tempo." });
    }
    const invRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
    if (!invRow || Number(invRow.quantity || 0) < qty) {
     return socket.emit("system_event", { category: "system", text: "Item não encontrado ou quantidade insuficiente no alforje." });
    }
    if (Number(invRow.equipped || invRow.is_equipped || 0) === 1) {
     return socket.emit("system_event", { category: "system", text: "Desequipe o item antes de anunciá-lo no leilão." });
    }
    const itemMetaJson = JSON.stringify({
     durability: Number(invRow.durability ?? 100),
     max_durability: Number(invRow.max_durability ?? 100),
     upgrade_level: Number(invRow.upgrade_level ?? 0)
    });
    const feePct = Number(gameData.getSetting("market_listing_fee_pct", 5)) || 0;
    const listingFee = feePct > 0 ? Math.max(1, Math.ceil(minPrice * (feePct / 100))) : 0;
    if (listingFee > 0) {
     if (Number(currentPlayer.gold || 0) < listingFee) {
      return socket.emit("system_event", { category: "system", text: `Ouro insuficiente para a taxa de listagem (${listingFee} ouro).` });
     }
     currentPlayer.gold -= listingFee;
     currentPlayer.markDirty?.("gold");
     await PersistenceManager.savePlayer(currentPlayer, { force: true });
     await db.execute({
      sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
      VALUES (?, ?, ?, 'market_listing_fee', ?, ?, ?, ?, ?)`,
      args: [`tx_mfee_${Date.now()}_${Math.floor(Math.random() * 10000)}`, currentPlayer.id, currentPlayer.userId || null, -listingFee, invRow.item_id, qty, currentPlayer.gold, `fee_${feePct}pct`]
     }).catch(() => {});
    }
    if (invRow.quantity > qty) {
     await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ?", args: [qty, invRow.id] });
    } else {
     await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [invRow.id] });
    }
    currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
    const listingId = `list_${crypto.randomUUID()}`;
    await db.execute({
     sql: `INSERT INTO market_listings
      (id, seller_character_id, seller_name, item_id, qty, min_price, buyout_price, duration_h, ends_at, item_meta)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '+' || ? || ' hours'), ?)`,
     args: [listingId, currentPlayer.id, currentPlayer.name, invRow.item_id, qty, minPrice, buyoutPrice || null, durationHours, durationHours, itemMetaJson]
    });
    socket.emit("system_event", { category: "system", text: "Seu item foi colocado em leilão com sucesso!" });
    socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    socket.emit("self_stats", currentPlayer.toSelfStats());
    await emitMarketData();
   } catch (err) {
    console.error("[Market] Erro ao criar anúncio:", err.message);
   }
  });

// FILE: src/network/socketHandlers.js (L2379-L2471)
  socket.on("market_buyout", async ({ listingId }) => {
   if (!currentPlayer) return;
   return withPlayerLock(currentPlayer.id, async () => {
   try {
     const listRes = await db.execute({
      sql: "SELECT * FROM market_listings WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP LIMIT 1",
      args: [listingId]
     });
     if (listRes.rows.length === 0) {
      return socket.emit("system_event", { category: "system", text: "Este anúncio já foi vendido ou expirou." });
     }
     const listing = listRes.rows[0];
     if (listing.seller_character_id === currentPlayer.id) {
      return socket.emit("system_event", { category: "system", text: "Você não pode comprar o próprio anúncio." });
     }
     if (!listing.buyout_price || currentPlayer.gold < listing.buyout_price) {
      return socket.emit("system_event", { category: "system", text: "Você não possui coroas suficientes para comprar este item." });
     }
     const markRes = await db.execute({
      sql: "UPDATE market_listings SET status = 'sold' WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP",
      args: [listingId]
     });
     if (markRes.rowsAffected === 0) {
      return socket.emit("system_event", { category: "system", text: "Outro jogador arrematou este item instantes antes." });
     }
     const deductRes = await db.execute({
      sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ?",
      args: [listing.buyout_price, currentPlayer.id, listing.buyout_price]
     });
     if (deductRes.rowsAffected === 0) {
      await db.execute({ sql: "UPDATE market_listings SET status = 'active' WHERE id = ?", args: [listingId] });
      return socket.emit("system_event", { category: "system", text: "Você não possui coroas suficientes para comprar este item." });
     }
     currentPlayer.applyGoldAtomic(-listing.buyout_price);
     PersistenceManager.logAuditTransaction({
      characterId: currentPlayer.id,
      userId: currentPlayer.userId,
      type: "market_buyout",
      goldDelta: -listing.buyout_price,
      itemId: listing.item_id,
      qtyDelta: listing.qty,
      balanceAfter: currentPlayer.gold,
      ref: listingId,
      ip: clientIp
     });
     socket.emit("gold_gained", { amount: -listing.buyout_price });
     await PersistenceManager.addItemToInventory(currentPlayer.id, listing.item_id, listing.qty);
     if (listing.item_meta) {
      try {
      const meta = JSON.parse(listing.item_meta);
      await db.execute({
      sql: "UPDATE inventory SET durability = ?, max_durability = ?, upgrade_level = ? WHERE character_id = ? AND item_id = ?",
      args: [Number(meta.durability ?? 100), Number(meta.max_durability ?? 100), Number(meta.upgrade_level ?? 0), currentPlayer.id, listing.item_id]
      });
      } catch {}
     }
     currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
     socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
     const prevBidder = listing.highest_bidder_id || listing.bidder_character_id || null;
     if (prevBidder && Number(listing.current_bid || 0) > 0) {
      await db.execute({
      sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
      VALUES (?, ?, 'Casa de Leilões', 'Leilão Encerrado (Reembolso de Lance)', ?, ?, '[]', datetime('now', '+30 days'))`,
      args: [`mail_${crypto.randomUUID()}`, prevBidder, `Outro jogador comprou o item imediatamente. Seu lance de ${listing.current_bid} ouro foi devolvido.`, Number(listing.current_bid)]
      });
     }
     const payout = Math.round(listing.buyout_price * 0.95);
     const mailId = `mail_${crypto.randomUUID()}`;
     await db.execute({
      sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
      VALUES (?, ?, 'Casa de Leilões', 'Item Vendido!', 'Seu item foi arrematado. Segue o pagamento após dedução de 5% de taxa.', ?, '[]', datetime('now', '+30 days'))`,
      args: [mailId, listing.seller_character_id, payout]
     });
     socket.emit("system_event", { category: "system", text: "Compra realizada com sucesso! O item está no seu alforje." });
    } catch (err) {
     console.error("[Market] Erro na compra imediata:", err.message);
    }
   });
  });

// FILE: src/network/socketHandlers.js (L2710-L2739)
  socket.on("npc_shop_open", ({ npcId } = {}) => {
   if (!currentPlayer || !npcId) return;
   const npc = gameEngine.mapManager.npcs.get(npcId)
    || Array.from(gameEngine.mapManager.npcs.values()).find((n) => n.id === npcId || n.npcId === npcId || n.code === npcId);
   if (!npc) return;
   const isTomira = String(npc.id || npcId).toLowerCase() === "tomira";
   const rawList = Array.isArray(npc.shopItems) ? npc.shopItems : [];
   const enriched = rawList
    .filter((entry) => {
     const iid = String(entry.itemId || entry.item_id || entry.id || "");
     return iid && (!isTomira || !iid.startsWith("bomb_"));
    })
    .map((entry) => {
     const iid = String(entry.itemId || entry.item_id || entry.id || "");
     const def = gameData.items?.get(iid);
     return {
      ...entry,
      itemId: iid,
      name: def?.name || entry.name || iid,
      icon_url: def?.icon_url || entry.icon_url || def?.icon || "",
      description: def?.description || entry.description || "",
      rarity: def?.rarity || entry.rarity || "common",
      stat_bonus: def?.stat_bonus || entry.stat_bonus || "{}",
      equip_slot: def?.equip_slot || entry.equip_slot || "none",
      type: def?.type || entry.type || "consumable",
      value: def?.value ?? entry.value ?? entry.price ?? 0
     };
    });
   socket.emit("npc_shop_data", { npcId: npc.id || npcId, npcName: npc.name || "Mercador", shopItems: enriched });
  });

// FILE: src/network/socketHandlers.js (L2741-L2841)
  socket.on("shop_buy", async ({ npcId, itemId, qty = 1 } = {}) => {
   if (!currentPlayer || currentPlayer.isDead) return;
   if (!enforceLimit("shop_buy", 10, 30, 10000)) return;
   return withPlayerLock(currentPlayer.id, async () => {
   try {
     const safeQty = Math.floor(Number(qty ?? 1));
     if (!Number.isInteger(safeQty) || safeQty <= 0 || safeQty > 99) {
      return socket.emit("system_event", { category: "system", text: "Quantidade de compra inválida (1 a 99)." });
     }
     if (!npcId || !itemId) {
      return socket.emit("system_event", { category: "system", text: "Dados da loja inválidos." });
     }
     const npc = gameEngine.mapManager.npcs.get(npcId)
      || Array.from(gameEngine.mapManager.npcs.values()).find((n) => n.id === npcId || n.npcId === npcId || n.code === npcId);
     if (!npc) {
      return socket.emit("system_event", { category: "system", text: "Comerciante não encontrado." });
     }
     const shopList = Array.isArray(npc.shopItems) ? npc.shopItems : [];
     const shopEntry = shopList.find((s) => (s.item_id || s.itemId || s.id) === itemId);
     if (!shopEntry) {
      return socket.emit("system_event", { category: "system", text: "Este item não está à venda nesta loja." });
     }
     const itemDef = gameData.items?.get(itemId);
     if (itemDef && itemDef.status === "unimplemented") {
      return socket.emit("system_event", { category: "system", text: "Este item está temporariamente indisponível para compra." });
     }
     const reqLevel = Number(shopEntry.required_level || 1);
     if (currentPlayer.level < reqLevel) {
      return socket.emit("system_event", { category: "system", text: `Nível ${reqLevel} necessário para comprar este item.` });
     }
     const fakeRichActive = currentPlayer._gaunterFakeRichUntil && Date.now() < currentPlayer._gaunterFakeRichUntil;
     const unitPrice = fakeRichActive ? 999999999 : Number(shopEntry.price);
     if (!Number.isFinite(unitPrice) || unitPrice < 0 || (!fakeRichActive && unitPrice > 10000000)) {
      return socket.emit("system_event", { category: "system", text: "Preço do item inválido na loja." });
     }
     const goldCost = unitPrice * safeQty;
     if (!Number.isSafeInteger(goldCost) || goldCost < 0) {
      return socket.emit("system_event", { category: "system", text: "Valor total inválido." });
     }
     const deductRes = await db.execute({
      sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ?",
      args: [goldCost, currentPlayer.id, goldCost]
     });
     if (deductRes.rowsAffected === 0) {
      return socket.emit("system_event", { category: "system", text: "Você não possui coroas suficientes para comprar este item." });
     }
     currentPlayer.applyGoldAtomic(-goldCost);
     PersistenceManager.logAuditTransaction({
      characterId: currentPlayer.id,
      userId: currentPlayer.userId,
      type: "shop_buy",
      goldDelta: -goldCost,
      itemId,
      qtyDelta: safeQty,
      balanceAfter: currentPlayer.gold,
      ref: npcId,
      ip: clientIp
     });
     socket.emit("gold_gained", { amount: -goldCost });
     const addRes = await PersistenceManager.addItemToInventory(currentPlayer.id, itemId, safeQty);
     if (!addRes?.success) {
      await db.execute({ sql: "UPDATE characters SET gold = gold + ? WHERE id = ?", args: [goldCost, currentPlayer.id] });
      currentPlayer.applyGoldAtomic(goldCost);
      socket.emit("gold_gained", { amount: goldCost });
      socket.emit("self_stats", currentPlayer.toSelfStats());
      return socket.emit("system_event", { category: "system", text: addRes?.reason || "Inventário cheio! Compra estornada." });
     }
     currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
     socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
     socket.emit("self_stats", currentPlayer.toSelfStats());
     const boughtRow = currentPlayer.inventory.find((i) => i.item_id === itemId);
     const boughtTpl = gameData.items.get(itemId);
     socket.emit("shop_buy_success", {
      inventoryId: boughtRow?.id || null,
      itemId,
      name: boughtTpl?.name || boughtRow?.name || itemId,
      type: boughtTpl?.type || boughtRow?.type || "consumable",
      icon_url: boughtTpl?.icon_url || boughtTpl?.icon || "",
      quantity: boughtRow?.quantity || safeQty
     });
     socket.emit("system_event", { category: "system", text: `Compra concluída (${safeQty}x) por ${goldCost} Coroas!` });
    } catch (err) {
     console.error("[Shop] Erro ao comprar item da loja:", err.message);
     socket.emit("system_event", { category: "system", text: `❌ Erro ao comprar item: ${err.message}` });
    }
   });
  });

// FILE: src/network/socketHandlers.js (L2844-L2915)
  socket.on("shop_sell", async ({ npcId, inventoryId, qty = 1 } = {}) => {
   if (!currentPlayer || currentPlayer.isDead) return;
   if (!enforceLimit("shop_sell", 10, 30, 10000)) return;
   return withPlayerLock(currentPlayer.id, async () => {
   try {
     const safeQty = Math.floor(Number(qty ?? 1));
     if (!Number.isInteger(safeQty) || safeQty <= 0 || safeQty > 999) {
      return socket.emit("system_event", { category: "system", text: "Quantidade de venda inválida." });
     }
     const npc = gameEngine.mapManager.npcs.get(npcId)
      || Array.from(gameEngine.mapManager.npcs.values()).find((n) => n.id === npcId || n.npcId === npcId || n.code === npcId);
     if (!npc) {
      return socket.emit("system_event", { category: "system", text: "Comerciante não encontrado." });
     }
     const cntRes = await db.execute({
     sql: "SELECT COUNT(*) as c FROM market_listings WHERE seller_character_id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP",
     args: [currentPlayer.id]
    });
    if (Number(cntRes.rows?.[0]?.c || 0) >= 5) {
     return socket.emit("system_event", { category: "system", text: "Você atingiu o limite máximo de 5 anúncios ativos ao mesmo tempo." });
    }
    const invRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
     if (!invRow || Number(invRow.quantity || 0) < safeQty) {
      return socket.emit("system_event", { category: "system", text: "Item ou quantidade insuficiente no inventário." });
     }
     if (invRow.equipped || invRow.is_equipped) {
      return socket.emit("system_event", { category: "system", text: "Desequipe o item antes de vendê-lo." });
     }
     const itemDef = gameData.items?.get(invRow.item_id);
     const dbValue = Number(itemDef?.value ?? invRow.value ?? 0);
     const unitSellPrice = Math.max(1, Math.floor(dbValue * 0.10));
     const totalGold = unitSellPrice * safeQty;
     if (Number(invRow.quantity) > safeQty) {
      await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ?", args: [safeQty, invRow.id] });
     } else {
      await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [invRow.id] });
     }
     await db.execute({
      sql: "UPDATE characters SET gold = gold + ? WHERE id = ?",
      args: [totalGold, currentPlayer.id]
     });
     currentPlayer.applyGoldAtomic(totalGold);
     currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
     PersistenceManager.logAuditTransaction({
      characterId: currentPlayer.id,
      userId: currentPlayer.userId,
      type: "shop_sell",
      goldDelta: totalGold,
      itemId: invRow.item_id,
      qtyDelta: -safeQty,
      balanceAfter: currentPlayer.gold,
      ref: npcId,
      ip: clientIp
     });
     socket.emit("gold_gained", { amount: totalGold });
     socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
     socket.emit("self_stats", currentPlayer.toSelfStats());
     socket.emit("system_event", { category: "reward", text: `💰 Vendido ${safeQty}x ${itemDef?.name || invRow.name || invRow.item_id} por ${totalGold} Coroas (50%).` });
    } catch (err) {
     console.error("[Shop] Erro ao vender item:", err.message);
     socket.emit("system_event", { category: "system", text: `❌ Erro ao vender item: ${err.message}` });
    }
   });
  });

// FILE: src/network/socketHandlers.js (L2918-L2992)
  socket.on("market_bid", async ({ listingId, bidAmount } = {}) => {
   if (!currentPlayer) return;
   const safeBid = Math.floor(Number(bidAmount));
   if (!Number.isFinite(safeBid) || safeBid <= 0 || safeBid > 10000000) {
    return socket.emit("system_event", { category: "system", text: "Valor de lance inválido." });
   }
   return withPlayerLock(currentPlayer.id, async () => {
   try {
     const listRes = await db.execute({ sql: "SELECT * FROM market_listings WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP LIMIT 1", args: [listingId] });
     if (listRes.rows.length === 0) return socket.emit("system_event", { category: "system", text: "Anúncio não encontrado ou encerrado." });
     const listing = listRes.rows[0];
     if (listing.seller_character_id === currentPlayer.id) {
      return socket.emit("system_event", { category: "system", text: "Você não pode dar lance no próprio anúncio." });
     }
     const minRequired = Math.max(Number(listing.min_price || 1), Number(listing.current_bid || 0) + 1);
     if (safeBid < minRequired) {
      return socket.emit("system_event", { category: "system", text: `Lance mínimo necessário: ${minRequired} ouro.` });
     }
     if (Number(currentPlayer.gold || 0) < safeBid) {
      return socket.emit("system_event", { category: "system", text: "Ouro insuficiente para este lance." });
     }
     currentPlayer.gold -= safeBid;
     currentPlayer.markDirty?.("gold");
     await PersistenceManager.savePlayer(currentPlayer, { force: true });
     const bidUpd = await db.execute({
      sql: "UPDATE market_listings SET current_bid = ?, highest_bidder_id = ?, bidder_character_id = ?, bid_count = COALESCE(bid_count, 0) + 1 WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP AND COALESCE(current_bid, 0) < ?",
      args: [safeBid, currentPlayer.id, currentPlayer.id, listingId, safeBid]
     });
     if (Number(bidUpd.rowsAffected || 0) !== 1) {
      currentPlayer.gold += safeBid;
      currentPlayer.markDirty?.("gold");
      await PersistenceManager.savePlayer(currentPlayer, { force: true });
      return socket.emit("system_event", { category: "system", text: "O anúncio foi encerrado ou recebeu um lance maior no mesmo instante." });
     }
     await db.execute({
      sql: "INSERT INTO market_bids (id, listing_id, bidder_character_id, amount) VALUES (?, ?, ?, ?)",
      args: [`bid_${Date.now()}_${Math.floor(Math.random() * 10000)}`, listingId, currentPlayer.id, safeBid]
     });
     const prevBidderId = listing.highest_bidder_id || listing.bidder_character_id;
     if (prevBidderId && Number(listing.current_bid || 0) > 0) {
      const refundAmt = Number(listing.current_bid);
      const onlinePrev = Array.from(gameEngine.players.values()).find((p) => p.id === prevBidderId);
      if (onlinePrev) {
      onlinePrev.gold = Number(onlinePrev.gold || 0) + refundAmt;
      onlinePrev.markDirty?.("gold");
      await PersistenceManager.savePlayer(onlinePrev, { force: true });
      io.to(onlinePrev.socketId).emit("inventory_data", { items: onlinePrev.inventory, gold: onlinePrev.gold });
      io.to(onlinePrev.socketId).emit("self_stats", onlinePrev.toSelfStats());
      io.to(onlinePrev.socketId).emit("system_event", { category: "system", text: `💰 Seu lance de ${refundAmt} Coroas foi superado e devolvido automaticamente.` });
      } else {
      await db.execute({
      sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items)
      VALUES (?, ?, 'Casa de Leilões', 'Lance Superado', ?, ?, '[]')`,
      args: [`mail_ref_${Date.now()}_${Math.floor(Math.random() * 10000)}`, prevBidderId, `Seu lance de ${refundAmt} Coroas foi superado e devolvido.`, refundAmt]
      });
      }
     }
     await db.execute({
      sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
      VALUES (?, ?, ?, 'market_bid', ?, ?, ?, ?, ?)`,
      args: [`tx_mbid_${Date.now()}_${Math.floor(Math.random() * 10000)}`, currentPlayer.id, currentPlayer.userId || null, -safeBid, listing.item_id, listing.qty, currentPlayer.gold, listingId]
     }).catch(() => {});
     socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
     socket.emit("self_stats", currentPlayer.toSelfStats());
     socket.emit("system_event", { category: "system", text: `Lance de ${safeBid} Coroas registrado com sucesso!` });
     await emitMarketData();
    } catch (err) {
     console.error("[Market] Erro em market_bid:", err.message);
    }
   });
  });

// FILE: src/network/socketHandlers.js (L2994-L3028)
  socket.on("market_cancel", async ({ listingId } = {}) => {
   if (!currentPlayer) return;
   return withPlayerLock(currentPlayer.id, async () => {
   try {
     const listRes = await db.execute({ sql: "SELECT * FROM market_listings WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP LIMIT 1", args: [listingId] });
     if (listRes.rows.length === 0) return socket.emit("system_event", { category: "system", text: "Anúncio não encontrado." });
     const listing = listRes.rows[0];
     if (listing.seller_character_id !== currentPlayer.id) {
      return socket.emit("system_event", { category: "system", text: "Apenas o vendedor pode cancelar este anúncio." });
     }
     if (Number(listing.bid_count || 0) > 0 || listing.highest_bidder_id || listing.bidder_character_id) {
      return socket.emit("system_event", { category: "system", text: "Não é possível cancelar um anúncio que já recebeu lances." });
     }
     const cancelRes = await db.execute({
      sql: "UPDATE market_listings SET status = 'cancelled' WHERE id = ? AND status = 'active' AND COALESCE(bid_count, 0) = 0",
      args: [listingId]
     });
     if (Number(cancelRes.rowsAffected || 0) !== 1) {
      return socket.emit("system_event", { category: "system", text: "Este anúncio já foi encerrado, recebeu lance ou foi cancelado." });
     }
     await PersistenceManager.addItemToInventory(currentPlayer.id, listing.item_id, Number(listing.qty || 1));
     currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
     await db.execute({
      sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, ref)
      VALUES (?, ?, ?, 'market_cancel', 0, ?, ?, ?)`,
      args: [`tx_mcan_${Date.now()}_${Math.floor(Math.random() * 10000)}`, currentPlayer.id, currentPlayer.userId || null, listing.item_id, listing.qty, listingId]
     }).catch(() => {});
     socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
     socket.emit("system_event", { category: "system", text: "Anúncio cancelado! O item foi devolvido à sua mochila." });
     await emitMarketData();
    } catch (err) {
     console.error("[Market] Erro em market_cancel:", err.message);
    }
   });
  });

// FILE: src/network/socketHandlers.js (L4209-L4218)
  socket.on("arminho_heal", () => {
   if (!currentPlayer || currentPlayer.isDead) return;
   if (currentPlayer._gaunterNoHealUntil && Date.now() < currentPlayer._gaunterNoHealUntil) {
    return socket.emit("arminho_heal_result", { ok: false, text: "Que estranho... minha magia de cura recua diante de uma sombra de espelho sobre você. Nenhuma cura pode tocá-lo agora!" });
   }
   currentPlayer.hp = currentPlayer.maxHp;
   currentPlayer.energy = currentPlayer.maxEnergy;
   socket.emit("self_stats", currentPlayer.toSelfStats());
   socket.emit("arminho_heal_result", { ok: true, text: "Que a brisa de Skellige feche suas feridas, bruxo. Sua vitalidade e energia estão 100% restauradas!" });
  });

// FILE: src/network/socketHandlers.js (L4247-L4251)
  socket.on("arminho_collect_list", async () => {
   if (!currentPlayer) return;
   const rs = await db.execute("SELECT id, title, description, map_id FROM game_quests WHERE id LIKE 'q_arminho_%' ORDER BY min_level ASC");
   socket.emit("arminho_collect_data", { quests: rs.rows || [] });
  });

// FILE: src/network/socketHandlers.js (L4528-L4531)
  socket.on("hattori_open", () => {
   if (!currentPlayer) return;
   socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
  });

// FILE: src/network/socketHandlers.js (L4533-L4551)
  socket.on("hattori_sell_weapon", async ({ inventoryId } = {}) => {
   if (!currentPlayer || !inventoryId) return;
   return withPlayerLock(currentPlayer.id, async () => {
    const w = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && isHattoriWeapon(i));
    if (!w) return socket.emit("hattori_result", { ok: false, text: "Arma não encontrada no inventário." });
    if (Number(w.equipped || 0) === 1) return socket.emit("hattori_result", { ok: false, text: "Desequipe a arma antes de vendê-la." });
    const delRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?", args: [w.id, currentPlayer.id] });
    if (Number(delRes.rowsAffected || 0) !== 1) return socket.emit("hattori_result", { ok: false, text: "Item já vendido." });
    const baseValue = Number(w.value ?? gameData.items?.get(w.item_id)?.value ?? 0);
    const gain = Math.max(1, Math.floor(baseValue * 0.10));
    currentPlayer.gold = Number(currentPlayer.gold || 0) + gain;
    currentPlayer.markDirty?.("gold");
    await PersistenceManager.savePlayer(currentPlayer, { force: true });
    currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
    socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
    socket.emit("hattori_result", { ok: true, text: `💰 Arma "${w.name}" vendida por ${gain} Coroas!` });
   });
  });

// FILE: src/network/socketHandlers.js (L4553-L4574)
  socket.on("hattori_repair_weapon", async ({ inventoryId } = {}) => {
   if (!currentPlayer || !inventoryId) return;
   return withPlayerLock(currentPlayer.id, async () => {
    const w = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && isHattoriWeapon(i));
    if (!w) return socket.emit("hattori_result", { ok: false, text: "Arma não encontrada." });
    const dur = Number(w.durability ?? 100);
    const maxDur = Number(w.max_durability ?? 100);
    if (dur >= maxDur) return socket.emit("hattori_result", { ok: false, text: "Esta arma já está com 100% de durabilidade." });
    const cost = Math.max(10, Math.round((maxDur - dur) * 1.5));
    if (Number(currentPlayer.gold || 0) < cost) return socket.emit("hattori_result", { ok: false, text: `Ouro insuficiente (${cost} Coroas necessárias).` });
    currentPlayer.gold -= cost;
    currentPlayer.markDirty?.("gold");
    w.durability = maxDur;
    await db.execute({ sql: "UPDATE inventory SET durability = ? WHERE id = ? AND character_id = ?", args: [maxDur, w.id, currentPlayer.id] });
    await PersistenceManager.savePlayer(currentPlayer, { force: true });
    currentPlayer.recalculateStats();
    socket.emit("self_stats", currentPlayer.toSelfStats());
    socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
    socket.emit("hattori_result", { ok: true, text: `🛠️ "${w.name}" reparada (${maxDur}/${maxDur}) por ${cost} Coroas!` });
   });
  });

// FILE: src/network/socketHandlers.js (L4576-L4600)
  socket.on("hattori_dismantle_weapon", async ({ inventoryId } = {}) => {
   if (!currentPlayer || !inventoryId) return;
   return withPlayerLock(currentPlayer.id, async () => {
    const w = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && isHattoriWeapon(i));
    if (!w) return socket.emit("hattori_result", { ok: false, text: "Arma não encontrada." });
    if (Number(w.equipped || 0) === 1) return socket.emit("hattori_result", { ok: false, text: "Desequipe a arma antes de desmontar." });
    const delRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?", args: [w.id, currentPlayer.id] });
    if (Number(delRes.rowsAffected || 0) !== 1) return socket.emit("hattori_result", { ok: false, text: "Arma já removida." });
    const rar = String(w.rarity || "common").toLowerCase();
    const pool = rar === "legendary" || rar === "epic"
     ? ["mat_lingote_meteorito", "mat_prata_meteorica", "mat_eter"]
     : rar === "rare"
      ? ["mat_vitriol", "mat_rubedo", "mat_prata_meteorica"]
      : ["mat_lingote_aco_negro", "mat_vermillion", "mat_vitriol"];
    const chosenMat = pool[Math.floor(Math.random() * pool.length)];
    const qtyGain = 2 + Math.min(3, Math.floor(Number(w.upgrade_level || 0) / 3));
    await PersistenceManager.addItemToInventory(currentPlayer.id, chosenMat, qtyGain);
    currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
    const matName = gameData.items.get(chosenMat)?.name || chosenMat;
    socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
    socket.emit("hattori_result", { ok: true, text: `⚒️ "${w.name}" desmontado! Recebeu ${qtyGain}x ${matName}.` });
   });
  });

// FILE: src/network/socketHandlers.js (L4602-L4679)
  socket.on("hattori_upgrade_weapon", async ({ inventoryId, materials = [] } = {}) => {
   if (!currentPlayer || !inventoryId) return;
   return withPlayerLock(currentPlayer.id, async () => {
    const w = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && isHattoriWeapon(i));
    if (!w) return socket.emit("hattori_result", { ok: false, text: "Equipamento não encontrado." });
    const curLvl = Math.max(0, Math.min(10, Number(w.upgrade_level || 0)));
    if (curLvl >= 10) return socket.emit("hattori_result", { ok: false, text: "Este equipamento já atingiu o aprimoramento máximo (+10)!" });
    const tier = getHattoriUpgradeSpec(w, curLvl + 1);
    if (Number(currentPlayer.gold || 0) < tier.gold) {
     return socket.emit("hattori_result", { ok: false, text: `Ouro insuficiente (${tier.gold} Coroas necessárias).` });
    }
    const cat = getEquipForgeCategory(w);
    const mergedMats = new Map();
    for (const m of (Array.isArray(materials) ? materials : [])) {
     const mid = String(m?.itemId || "").trim();
     const qty = Math.floor(Number(m?.qty || 0));
     if (!mid || qty <= 0) continue;
     if (!FORGE_MAT_CHANCE[mid] || !isMatCompatibleForCategory(mid, cat)) {
      return socket.emit("hattori_result", { ok: false, text: `Material "${getForgeMatName(mid)}" não é compatível com este equipamento.` });
     }
     mergedMats.set(mid, (mergedMats.get(mid) || 0) + qty);
    }
    if (mergedMats.size === 0) {
     return socket.emit("hattori_result", { ok: false, text: "Selecione pelo menos 1 material compatível para tentar o aprimoramento." });
    }
    let totalChance = 0;
    const rowsToConsume = [];
    for (const [mid, reqQty] of mergedMats.entries()) {
     const ownedTotal = (currentPlayer.inventory || []).filter((i) => i.item_id === mid).reduce((acc, i) => acc + Number(i.quantity || 0), 0);
     if (ownedTotal < reqQty) {
      return socket.emit("hattori_result", { ok: false, text: `Quantidade insuficiente de ${getForgeMatName(mid)} (${ownedTotal}/${reqQty}).` });
     }
     totalChance += reqQty * FORGE_MAT_CHANCE[mid];
     rowsToConsume.push({ mid, reqQty });
    }
    totalChance = Math.min(100, totalChance);
    for (const { mid, reqQty } of rowsToConsume) {
     let rem = reqQty;
     const matchingRows = (currentPlayer.inventory || []).filter((i) => i.item_id === mid && Number(i.quantity || 0) > 0);
     for (const mr of matchingRows) {
      if (rem <= 0) break;
      const take = Math.min(rem, Number(mr.quantity || 0));
      if (Number(mr.quantity) > take) {
      await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND quantity >= ?", args: [take, mr.id, take] });
      } else {
      await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND quantity >= ?", args: [mr.id, take] });
      }
      rem -= take;
     }
    }
    currentPlayer.gold -= tier.gold;
    currentPlayer.markDirty?.("gold");
    const roll = Math.random() * 100;
    const success = roll <= totalChance;
    if (success) {
     const nextLvl = curLvl + 1;
     await db.execute({ sql: "UPDATE inventory SET upgrade_level = ? WHERE id = ? AND character_id = ?", args: [nextLvl, w.id, currentPlayer.id] });
     w.upgrade_level = nextLvl;
    }
    await PersistenceManager.savePlayer(currentPlayer, { force: true });
    currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
    currentPlayer.recalculateStats();
    socket.emit("self_stats", currentPlayer.toSelfStats());
    socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
    socket.emit("hattori_result", {
     ok: success,
     text: success
      ? `🔥 Forja concluída (${totalChance}% de chance)! "${w.name}" agora é +${curLvl + 1} (+${(curLvl + 1) * 12}% bônus)!`
      : `💨 A forja falhou (${totalChance}% de chance). Os materiais foram consumidos, mas "${w.name}" permanece em +${curLvl}.`
    });
   });
  });

// FILE: src/network/socketHandlers.js (L4717-L4720)
  socket.on("arminho_lab_open", () => {
   if (!currentPlayer) return;
   socket.emit("arminho_lab_data", buildArminhoPayload(currentPlayer));
  });

// FILE: src/network/socketHandlers.js (L4722-L4794)
  socket.on("arminho_lab_craft", async ({ recipeId, materials = [] } = {}) => {
   if (!currentPlayer || !recipeId) return;
   return withPlayerLock(currentPlayer.id, async () => {
    const recipe = ARMINHO_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return socket.emit("arminho_lab_result", { ok: false, text: "Fórmula alquímica desconhecida." });
    const merged = new Map();
    for (const m of (Array.isArray(materials) ? materials : [])) {
     const mid = String(m?.itemId || "").trim();
     const qty = Math.floor(Number(m?.qty || 0));
     if (!mid || qty <= 0 || !ARMINHO_MAT_PCT[mid]) continue;
     merged.set(mid, (merged.get(mid) || 0) + qty);
    }
    if (merged.size === 0) {
     return socket.emit("arminho_lab_result", { ok: false, text: "Selecione pelo menos 1 material alquímico." });
    }
    let somaPct = 0;
    for (const [mid, reqQty] of merged.entries()) {
     const owned = (currentPlayer.inventory || []).filter((i) => i.item_id === mid).reduce((acc, i) => acc + Number(i.quantity || 0), 0);
     if (owned < reqQty) {
      return socket.emit("arminho_lab_result", { ok: false, text: `Material insuficiente: ${gameData.items.get(mid)?.name || mid} (${owned}/${reqQty}).` });
     }
     somaPct += reqQty * ARMINHO_MAT_PCT[mid];
    }
    for (const [mid, reqQty] of merged.entries()) {
     let rem = reqQty;
     const rows = (currentPlayer.inventory || []).filter((i) => i.item_id === mid && Number(i.quantity || 0) > 0);
     for (const row of rows) {
      if (rem <= 0) break;
      const take = Math.min(rem, Number(row.quantity || 0));
      if (Number(row.quantity) > take) {
      await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND quantity >= ?", args: [take, row.id, take] });
      } else {
      await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND quantity >= ?", args: [row.id, take] });
      }
      rem -= take;
     }
    }
    const finalChance = somaPct >= recipe.costPct ? 100 : Math.min(99, Math.round((somaPct / recipe.costPct) * 100));
    const success = Math.random() * 100 <= finalChance;
    let resultMsg = "";
    if (success) {
     const now = Date.now();
     if (recipe.id === "elixir_elfico") {
      await PersistenceManager.addItemToInventory(currentPlayer.id, "elixir_elfico", 1);
      resultMsg = `🧪 Síntese perfeita (${finalChance}%)! Você recebeu 1x Elixir Élfico!`;
     } else {
      currentPlayer.buffs.set(recipe.id, { expiresAt: now + recipe.durationSec * 1000, color: recipe.color });
      if (recipe.id === "aura_necromancia") {
      const pet = gameEngine.spawnNecromancyPet?.(currentPlayer);
      resultMsg = `💀 ${recipe.name} ativa (${finalChance}%)! Mascote aliado ${pet?.name || ""} invocado por ${recipe.durationSec}s!`;
      } else {
      currentPlayer.recalculateStats?.();
      resultMsg = `✨ ${recipe.name} ativada (${finalChance}%)! (${recipe.effect})`;
      }
     }
    } else {
     resultMsg = `💨 A síntese falhou (${finalChance}% de chance). Os materiais foram consumidos.`;
    }
    await PersistenceManager.savePlayer(currentPlayer, { force: true });
    currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
    socket.emit("self_stats", currentPlayer.toSelfStats());
    socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    socket.emit("arminho_lab_data", buildArminhoPayload(currentPlayer));
    socket.emit("arminho_lab_result", { ok: success, text: resultMsg });
   });
  });
```