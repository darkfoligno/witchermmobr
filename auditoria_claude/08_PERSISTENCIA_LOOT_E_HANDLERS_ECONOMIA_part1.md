# 08 - Persistência, LootSystem e Handlers de Economia

// FILE: src/db/persistence.js (L1-L543)
```js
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
 snap.gold = Math.min(1e9, Math.max(0, Math.floor(Number(snap.gold) || 0)));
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
 args.push(player.id);
 return {
 stmt: {
 sql: `UPDATE characters SET ${setClauses.join(", ")} WHERE id = ?`,
 args
 },
 snap,
 includeGold: false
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
 static async earnGold(player, amount, reason = "earn", { skipLock = false } = {}) {
 if (!player || !player.id) return { ok: false, gold: 0 };
 const amt = Math.floor(Number(amount));
 if (!Number.isFinite(amt) || amt <= 0) return { ok: false, gold: Number(player.gold || 0) };
 const run = async () => {
 const res = await db.execute({
 sql: "UPDATE characters SET gold = MIN(1000000000, gold + ?) WHERE id = ? RETURNING gold",
 args: [amt, player.id]
 });
 if (!res.rows || res.rows.length === 0) {
 return { ok: false, gold: Number(player.gold || 0) };
 }
 const nextGold = Number(res.rows[0].gold);
 player.gold = nextGold;
 player._goldPersistedValue = nextGold;
 return { ok: true, gold: nextGold, delta: amt, reason };
 };
 return skipLock ? run() : withPlayerLock(player.id, run);
 }
 static async spendGold(player, amount, reason = "spend", { skipLock = false } = {}) {
 if (!player || !player.id) return { ok: false, reason: "INVALID_PLAYER", gold: 0 };
 const amt = Math.floor(Number(amount));
 if (!Number.isFinite(amt) || amt <= 0) return { ok: false, reason: "INVALID_AMOUNT", gold: Number(player.gold || 0) };
 const run = async () => {
 const res = await db.execute({
 sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ? RETURNING gold",
 args: [amt, player.id, amt]
 });
 if (!res.rows || res.rows.length === 0) {
 return { ok: false, reason: "INSUFFICIENT_GOLD", gold: Number(player.gold || 0) };
 }
 const nextGold = Number(res.rows[0].gold);
 player.gold = nextGold;
 player._goldPersistedValue = nextGold;
 return { ok: true, gold: nextGold, delta: -amt, reason };
 };
 return skipLock ? run() : withPlayerLock(player.id, run);
 }
 static async addItemToInventory(characterId, itemId, quantity = 1, maxSlots = 60, { skipLock = false, meta = null } = {}) {
 const qtyToAdd = Math.max(1, Math.floor(Number(quantity) || 1));
 const run = async () => {
 try {
 const capSlots = Math.max(60, Math.min(120, Number(maxSlots || 60)));
 const itemDefRes = await db.execute({
 sql: "SELECT type, COALESCE(max_stack, 99) as max_stack FROM items WHERE id = ? LIMIT 1",
 args: [itemId]
 });
 const itemType = String(itemDefRes.rows?.[0]?.type || "").toLowerCase();
 const isEquip = ["weapon", "armor", "boots", "accessory", "gloves", "helm", "amulet", "ring", "equipment"].includes(itemType);
 const maxStack = isEquip ? 1 : Math.max(1, Number(itemDefRes.rows?.[0]?.max_stack || 99));
 const stackUpdates = [];
 let stackRoom = 0;
 if (!isEquip && maxStack > 1) {
 const existingRes = await db.execute({
 sql: `SELECT id, slot_index, quantity, COALESCE(upgrade_level, 0) as upgrade_level,
 COALESCE(durability, 100) as durability, COALESCE(max_durability, 100) as max_durability
 FROM inventory WHERE character_id = ? AND item_id = ? ORDER BY slot_index ASC`,
 args: [characterId, itemId]
 });
 for (const row of existingRes.rows) {
 if (stackRoom >= qtyToAdd) break;
 if (Number(row.upgrade_level || 0) > 0 || Number(row.durability) < Number(row.max_durability)) continue;
 const curQty = Number(row.quantity || 1);
 const room = maxStack - curQty;
 if (room <= 0) continue;
 const addNow = Math.min(qtyToAdd - stackRoom, room);
 stackUpdates.push({ id: row.id, slotIndex: row.slot_index, addNow, newQty: curQty + addNow });
 stackRoom += addNow;
 }
 }
 const remainingForNewSlots = qtyToAdd - stackRoom;
 const neededNewSlots = remainingForNewSlots > 0 ? Math.ceil(remainingForNewSlots / maxStack) : 0;
 const usedSlotsRes = await db.execute({
 sql: "SELECT slot_index FROM inventory WHERE character_id = ? ORDER BY slot_index ASC",
 args: [characterId]
 });
 const usedSlots = new Set(usedSlotsRes.rows.map((r) => Number(r.slot_index)));
 const freeSlots = [];
 for (let i = 0; i < capSlots; i++) {
 if (!usedSlots.has(i)) {
 freeSlots.push(i);
 if (freeSlots.length >= neededNewSlots) break;
 }
 }
 if (freeSlots.length < neededNewSlots) {
 return { success: false, reason: "FULL" };
 }
 let lastSlot = -1;
 let lastQty = qtyToAdd;
 for (const upd of stackUpdates) {
 await db.execute({
 sql: "UPDATE inventory SET quantity = quantity + ? WHERE id = ?",
 args: [upd.addNow, upd.id]
 });
 lastSlot = upd.slotIndex;
 lastQty = upd.newQty;
 }
 let rem = remainingForNewSlots;
 let slotCursor = 0;
 const dur = meta?.durability !== undefined ? Number(meta.durability) : 100;
 const maxDur = meta?.max_durability !== undefined ? Number(meta.max_durability) : 100;
 const upgLvl = meta?.upgrade_level !== undefined ? Number(meta.upgrade_level) : 0;
 while (rem > 0) {
 const freeSlot = freeSlots[slotCursor++];
 const addNow = Math.min(rem, maxStack);
 const invId = `inv_${crypto.randomUUID()}`;
 await db.execute({
 sql: "INSERT INTO inventory (id, character_id, item_id, slot_index, quantity, durability, max_durability, upgrade_level) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
 args: [invId, characterId, itemId, freeSlot, addNow, dur, maxDur, upgLvl]
 });
 rem -= addNow;
 lastSlot = freeSlot;
 lastQty = addNow;
 }
 return { success: true, slotIndex: lastSlot, newQty: lastQty };
 } catch (err) {
 console.error(`[Inventário] Erro ao adicionar item ${itemId} ao char ${characterId}:`, err.message);
 return { success: false, reason: err.message };
 }
 };
 return skipLock ? run() : withPlayerLock(characterId, run);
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
 args: [txId, characterId || null, userId || null, String(type || "unknown"), Number(goldDelta) || 0, itemId || null, Number(qtyDelta) || 0, balanceAfter !== null ? Number(balanceAfter) : null, ref ? String(ref).slice(0, 120) : null, ip || "127.0.0.1"]
 });
 } catch (err) {
 console.error("[Auditoria] Erro ao gravar audit_transactions:", err.message);
 }
 }
}
```

// FILE: src/game/LootSystem.js (L1-L122)
```js
import { db } from "../db/client.js";
import { PersistenceManager } from "../db/persistence.js";
export class LootSystem {
 constructor(gameEngine) {
 this.engine = gameEngine;
 this.lootTables = new Map();
 this.itemsCache = new Map();
 this.isLoaded = false;
 }
 async init() {
 try {
 const itemsRes = await db.execute("SELECT * FROM items");
 for (const it of itemsRes.rows) {
 this.itemsCache.set(it.id, it);
 }
 const lootRes = await db.execute("SELECT * FROM loot_tables");
 for (const row of lootRes.rows) {
 if (!this.lootTables.has(row.monster_id)) {
 this.lootTables.set(row.monster_id, []);
 }
 this.lootTables.get(row.monster_id).push(row);
 }
 this.isLoaded = true;
 console.log(`[LootSystem] Carregadas ${lootRes.rows.length} regras de loot e ${itemsRes.rows.length} itens do Turso.`);
 } catch (err) {
 console.error("[LootSystem] Erro ao carregar tabelas de loot do Turso:", err.message);
 }
 }
 async processMonsterDrop(monster, killerPlayer) {
 const rules = this.lootTables.get(monster.template.id) || [];
 if (rules.length === 0) return [];
 const hasZoltanLuck = killerPlayer.buffs && killerPlayer.buffs.has("tavern_luck");
 const luckMultiplier = hasZoltanLuck ? 1.8 : 1.0;
 const awardedDrops = [];
 for (const rule of rules) {
 const roll = Math.random() * 100;
 const effectiveChance = rule.drop_chance_percent * luckMultiplier;
 if (roll <= effectiveChance) {
 const item = this.itemsCache.get(rule.item_id);
 if (!item || item.status === "unimplemented") continue;
 const minQty = rule.min_quantity || 1;
 const maxQty = rule.max_quantity || 1;
 const qty = Math.floor(Math.random() * (maxQty - minQty + 1)) + minQty;
 const res = await PersistenceManager.addItemToInventory(killerPlayer.id, item.id, qty);
 if (res.success) {
 awardedDrops.push({
 itemId: item.id,
 name: item.name,
 code: item.code,
 type: item.type,
 icon: item.icon,
 quantity: qty,
 slotIndex: res.slotIndex
 });
 } else {
 const mailId = `mail_loot_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
 await db.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items)
 VALUES (?, ?, 'Espólio de Caça', ?, ?, 0, ?)`,
 args: [
 mailId,
 killerPlayer.id,
 `Mochila Cheia: ${item.name}`,
 `Sua mochila estava cheia ao derrotar o monstro. O item ${qty}x ${item.name} foi enviado ao seu correio.`,
 JSON.stringify([{ itemId: item.id, qty }])
 ]
 });
 await db.execute({
 sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, ref)
 VALUES (?, ?, ?, 'loot_to_mail', 0, ?, ?, ?)`,
 args: [
 `tx_ltm_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
 killerPlayer.id,
 killerPlayer.userId || null,
 item.id,
 qty,
 mailId
 ]
 }).catch(() => {});
 awardedDrops.push({
 itemId: item.id,
 name: item.name,
 code: item.code,
 type: item.type,
 icon: item.icon,
 quantity: qty,
 sentToMail: true,
 mailId
 });
 }
 }
 }
 return awardedDrops;
 }
}
```

// FILE: src/network/socketHandlers.js (L1521-L1638) [event: party_transfer_item]
```js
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
 const tx = await db.transaction("write");
 try {
 if (itemRow.quantity > 1) {
 const decRes = await tx.execute({
 sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND character_id = ? AND quantity >= 1",
 args: [itemRow.id, currentPlayer.id]
 });
 if (Number(decRes.rowsAffected || 0) !== 1) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Item já transferido ou indisponível." });
 }
 } else {
 const delRes = await tx.execute({
 sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= 1",
 args: [itemRow.id, currentPlayer.id]
 });
 if (Number(delRes.rowsAffected || 0) !== 1) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Item já transferido ou indisponível." });
 }
 }
 const existingTarget = await tx.execute({
 sql: "SELECT id, quantity FROM inventory WHERE character_id = ? AND item_id = ? LIMIT 1",
 args: [targetPlayer.id, transferItemId]
 });
 if (existingTarget.rows.length > 0) {
 await tx.execute({
 sql: "UPDATE inventory SET quantity = quantity + 1 WHERE id = ?",
 args: [existingTarget.rows[0].id]
 });
 } else {
 const usedRes = await tx.execute({
 sql: "SELECT slot_index FROM inventory WHERE character_id = ?",
 args: [targetPlayer.id]
 });
 const usedSlots = new Set(usedRes.rows.map(r => Number(r.slot_index)));
 const targetMaxSlots = Math.max(60, Number(targetPlayer.maxInventorySlots || 60));
 let freeSlot = -1;
 for (let i = 0; i < targetMaxSlots; i++) {
 if (!usedSlots.has(i)) { freeSlot = i; break; }
 }
 if (freeSlot === -1) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: `O inventário de ${targetPlayer.name} está cheio!` });
 }
 await tx.execute({
 sql: "INSERT INTO inventory (id, character_id, item_id, slot_index, quantity, equipped) VALUES (?, ?, ?, ?, 1, 0)",
 args: [`inv_pt_${crypto.randomUUID()}`, targetPlayer.id, transferItemId, freeSlot]
 });
 }
 await tx.execute({
 sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
 VALUES (?, ?, ?, 'party_transfer_item', 0, ?, -1, ?, ?)`,
 args: [`tx_pt_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, transferItemId, currentPlayer.gold || 0, targetPlayer.id]
 });
 await tx.commit();
 } catch (txErr) {
 await tx.rollback().catch(() => {});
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
```

// FILE: src/network/socketHandlers.js (L1908-L2050) [event: use_item]
```js
 socket.on("use_item", async ({ inventoryId, targetX, targetY } = {}) => {
 if (!currentPlayer || currentPlayer.hp <= 0) return;
 return withPlayerLock(currentPlayer.id, async () => {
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
 const consumePre = async (qtyToTake) => {
 const q = Math.max(1, Math.floor(Number(qtyToTake) || 1));
 const curQ = Number(itemRow.quantity || 0);
 if (curQ < q) return false;
 if (curQ > q) {
 const updRes = await db.execute({
 sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?",
 args: [q, itemRow.id, currentPlayer.id, q]
 });
 if (Number(updRes.rowsAffected || 0) !== 1) return false;
 itemRow.quantity = curQ - q;
 } else {
 const delRes = await db.execute({
 sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?",
 args: [itemRow.id, currentPlayer.id, q]
 });
 if (Number(delRes.rowsAffected || 0) !== 1) return false;
 currentPlayer.inventory = currentPlayer.inventory.filter((i) => i.id !== itemRow.id);
 }
 await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});
 return true;
 };
 let used = false;
 let message = "";
 const targetPos = (Number.isFinite(Number(targetX)) && Number.isFinite(Number(targetY)))
 ? { x: Number(targetX), y: Number(targetY) }
 : null;
 const effectRes = await WitcherItemEffects.onUseItem(currentPlayer, itemRow, itemDef, gameEngine, targetPos);
 if (effectRes.used) {
 const needConsume = effectRes.consume !== false;
 const consumeQty = Math.max(1, Number(effectRes.consumeQty || 1));
 if (needConsume) {
 const okConsumed = await consumePre(consumeQty);
 if (!okConsumed) return;
 }
 used = true;
 message = effectRes.message;
 } else if (itemRow.use_effect || itemDef?.use_effect) {
 let rawUseEff = itemRow.use_effect || itemDef?.use_effect;
 let parsedArr = null;
 try {
 const obj = typeof rawUseEff === "string" ? JSON.parse(rawUseEff) : rawUseEff;
 if (Array.isArray(obj)) parsedArr = obj;
 } catch {}
 if (parsedArr && parsedArr.length > 0) {
 const okConsumed = await consumePre(1);
 if (!okConsumed) return;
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
 });
```

// FILE: src/network/socketHandlers.js (L2052-L2179) [event: equip_item]
```js
 socket.on("equip_item", async ({ inventoryId, targetSlot } = {}) => {
 if (!currentPlayer) return;
 await withPlayerLock(currentPlayer.id, async () => {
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
 socket.emit("system_event", { category: "system", text: `Você equipou ${itemRow.name}!` });
 socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
 socket.emit("self_stats", currentPlayer.toSelfStats());
 } catch (err) {
 console.error("[Item] Erro ao equipar item:", err.message);
 socket.emit("system_event", { category: "system", text: `❌ Erro ao equipar item: ${err.message}` });
 }
 });
 await PersistenceManager.savePlayer(currentPlayer);
 });
```

// FILE: src/network/socketHandlers.js (L2195-L2281) [event: chest_open]
```js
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
 let keyRes;
 if (Number(keyRow.quantity || 0) > 1) {
 keyRes = await db.execute({
 sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND character_id = ? AND quantity >= 1",
 args: [keyRow.id, currentPlayer.id]
 });
 } else {
 keyRes = await db.execute({
 sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= 1",
 args: [keyRow.id, currentPlayer.id]
 });
 }
 if (Number(keyRes.rowsAffected || 0) !== 1) return;
 await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});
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
 await PersistenceManager.earnGold(currentPlayer, goldAmt, "chest_open", { skipLock: true });
 parts.push(`🪙 ${goldAmt} Coroas`);
 }
 if (roll >= 1 / 3) {
 const picked = pickRandomItem();
 if (picked) {
 const addRes = await PersistenceManager.addItemToInventory(currentPlayer.id, picked.id, 1, currentPlayer.maxInventorySlots || 60, { skipLock: true });
 if (addRes?.success) {
 parts.push(`${picked.icon || "✨"} 1x ${picked.name}`);
 } else {
 await db.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
 VALUES (?, ?, 'Baú de Tesouro', 'Item de Baú (Alforje Cheio)', 'Seu alforje estava cheio ao abrir o baú. O item foi enviado para o correio.', 0, ?, datetime('now', '+30 days'))`,
 args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify([{ itemId: picked.id, qty: 1 }])]
 });
 parts.push(`📬 1x ${picked.name} (Correio)`);
 }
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
```

// FILE: src/network/socketHandlers.js (L2283-L2307) [event: unequip_item]
```js
 socket.on("unequip_item", async ({ inventoryId }) => {
 if (!currentPlayer) return;
 await withPlayerLock(currentPlayer.id, async () => {
 try {
 const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
 if (!itemRow) {
 return socket.emit("system_event", { category: "system", text: "⚠️ Item não encontrado no inventário para desequipar." });
 }
 const updRes = await db.execute({ sql: "UPDATE inventory SET equipped = 0 WHERE id = ? AND character_id = ?", args: [itemRow.id, currentPlayer.id] });
 if (Number(updRes.rowsAffected || 0) !== 1) return;
 itemRow.equipped = 0;
 currentPlayer.recalculateStats();
 socket.emit("system_event", { category: "system", text: `Você desequipou ${itemRow.name}.` });
 socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
 socket.emit("self_stats", currentPlayer.toSelfStats());
 } catch (err) {
 console.error("[Item] Erro ao desequipar item:", err.message);
 socket.emit("system_event", { category: "system", text: `❌ Erro ao desequipar item: ${err.message}` });
 }
 });
 await PersistenceManager.savePlayer(currentPlayer);
 });
```

// FILE: src/network/socketHandlers.js (L2309-L2338) [event: drop_item]
```js
 socket.on("drop_item", async ({ inventoryId }) => {
 if (!currentPlayer) return;
 let shouldSave = false;
 await withPlayerLock(currentPlayer.id, async () => {
 try {
 const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
 if (!itemRow) {
 return socket.emit("system_event", { category: "system", text: "⚠️ Item não encontrado no inventário para desequipar." });
 }
 const delRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?", args: [itemRow.id, currentPlayer.id] });
 if (Number(delRes.rowsAffected || 0) !== 1) return;
 currentPlayer.inventory = currentPlayer.inventory.filter((i) => i.id !== itemRow.id);
 if (itemRow.equipped === 1) {
 currentPlayer.recalculateStats();
 shouldSave = true;
 socket.emit("self_stats", currentPlayer.toSelfStats());
 }
 socket.emit("system_event", { category: "system", text: `Você largou ${itemRow.name} no chão do Continente.` });
 socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
 } catch (err) {
 console.error("[Item] Erro ao largar item:", err.message);
 }
 });
 if (shouldSave) {
 await PersistenceManager.savePlayer(currentPlayer);
 }
 });
```

// FILE: src/network/socketHandlers.js (L2341-L2356) [event: mail_list]
```js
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
```

// FILE: src/network/socketHandlers.js (L2358-L2434) [event: mail_claim]
```js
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
 await PersistenceManager.earnGold(currentPlayer, mail.gold, "mail_claim", { skipLock: true });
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
 const unaddedItems = [];
 for (const it of items) {
 const addRes = await PersistenceManager.addItemToInventory(
 currentPlayer.id,
 it.itemId,
 it.qty || 1,
 currentPlayer.maxInventorySlots || 60,
 { skipLock: true, meta: it.meta || null }
 );
 if (!addRes?.success) {
 unaddedItems.push(it);
 }
 }
 if (unaddedItems.length > 0) {
 await db.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
 VALUES (?, ?, 'Correio (Devolução)', 'Alforje Cheio — Itens Mantidos', 'Alguns itens não couberam na mochila e foram mantidos no correio.', 0, ?, datetime('now', '+30 days'))`,
 args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify(unaddedItems)]
 });
 }
 currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
 socket.emit("system_event", {
 category: "system",
 text: unaddedItems.length > 0
 ? "Mochila cheia para parte dos itens! Os itens restantes continuam no Correio."
 : "Recompensas da carta resgatadas com sucesso!"
 });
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
```

// FILE: src/network/socketHandlers.js (L2470-L2477) [event: market_browse]
```js
 socket.on("market_browse", async () => {
 if (!enforceLimit("market_browse", 10, 30, 15000)) return;
 try {
 await emitMarketData();
 } catch (err) {
 console.error("[Market] Erro ao listar leilões:", err.message);
 }
 });
```

