## 4. `src/db/persistence.js` — `savePlayer`, `batchSavePlayers`, `earnGold`, `spendGold`, `addItemToInventory` + `_buildPlayerSaveStatement`
```js
// FILE: src/db/persistence.js (L111-L185)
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

// FILE: src/db/persistence.js (L190-L218)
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

// FILE: src/db/persistence.js (L224-L265)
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

// FILE: src/db/persistence.js (L290-L308)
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

// FILE: src/db/persistence.js (L313-L331)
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

// FILE: src/db/persistence.js (L336-L435)
 static async addItemToInventory(characterId, itemId, quantity = 1, maxSlots = 60, { skipLock = false, meta = null } = {}) {
 const qtyToAdd = Math.max(1, Math.floor(Number(quantity) || 1));
 const run = async () => {
 try {
 const capSlots = Math.max(60, Math.min(120, Number(maxSlots || 60)));
 const itemDefRes = await db.execute({
 sql: "SELECT id, type, status, COALESCE(max_stack, 99) as max_stack FROM items WHERE id = ? LIMIT 1",
 args: [itemId]
 });
 if (!itemDefRes.rows?.length) {
 return { success: false, reason: "INVALID_ITEM" };
 }
 if (itemDefRes.rows[0].status === "unimplemented") {
 return { success: false, reason: "UNIMPLEMENTED" };
 }
 const itemType = String(itemDefRes.rows[0].type || "").toLowerCase();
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
```

## 5. `src/game/shutdown.js` (Completo)
```js
// FILE: src/game/shutdown.js (L1-L59)
import { closeDb } from "../db/client.js";
import { PersistenceManager } from "../db/persistence.js";
export async function executeGracefulShutdown({
 signal = "SIGTERM",
 exitCode = 0,
 gameEngine,
 io = null,
 server = null,
 intervals = [],
 skipCloseDb = false,
 exitFn = (code) => process.exit(code)
}) {
 const startedAt = Date.now();
 const timeoutMs = signal === "uncaughtException" ? 3000 : 8000;
 let forced = false;
 const forceTimer = setTimeout(() => {
 forced = true;
 console.error(`[Shutdown] Timeout de ${timeoutMs}ms atingido (${signal}), forçando encerramento.`);
 exitFn(exitCode || 1);
 }, timeoutMs);
 forceTimer.unref?.();
 let saveResult = { writes: 0, totalPlayers: 0 };
 try {
 for (const iv of intervals) {
 if (iv) clearInterval(iv);
 }
 if (gameEngine && typeof gameEngine.stop === "function") {
 gameEngine.stop();
 }
 if (gameEngine?.players) {
 saveResult = await PersistenceManager.batchSavePlayers(gameEngine.players, { forceAll: true });
 }
 await PersistenceManager.flushSecurityLogs({ forceAll: true });
 await PersistenceManager.resetAllOnlineFlags();
 if (io && server) {
 await new Promise((resolve) => {
 io.close(() => server.close(() => resolve()));
 });
 }
 if (!skipCloseDb) {
 closeDb();
 }
 } finally {
 clearTimeout(forceTimer);
 }
 const elapsedMs = Date.now() - startedAt;
 if (!forced) {
 exitFn(exitCode);
 }
 return { elapsedMs, saveResult, exitCode };
}
```
