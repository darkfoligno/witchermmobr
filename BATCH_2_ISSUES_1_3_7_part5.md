// FILE: src/network/socketHandlers.js (L1975-L2601)
 socket.on("get_inventory", async () => {
 if (!currentPlayer) return;
 currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
 socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
 });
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
 const VALID_ACTIONS = new Set(["healHp", "healHpPct", "healEnergy", "healEnergyPct", "healOverTime", "applyBuff", "setSwitch", "addVar"]);
 const validActs = Array.isArray(parsedArr) ? parsedArr.filter((a) => a && VALID_ACTIONS.has(a.action)) : [];
 if (validActs.length > 0) {
 const hasHealAction = validActs.some((a) => ["healHp", "healHpPct", "healOverTime"].includes(a.action));
 if (hasHealAction && currentPlayer.canHeal && !currentPlayer.canHeal(true)) {
 return socket.emit("system_event", {
 category: "system",
 text: currentPlayer.getEquippedPassives?.().blocksHealItems
 ? "O Amuleto das Moiras bloqueia o uso de itens de cura!"
 : "Uma maldição impede qualquer cura agora!"
 });
 }
 const okConsumed = await consumePre(1);
 if (!okConsumed) return;
 const notes = [];
 for (const act of validActs) {
 if (act.action === "healHpPct" && Number(act.pct) > 0) {
 const amt = Math.max(1, Math.round(currentPlayer.maxHp * (Number(act.pct) / 100)));
 currentPlayer.heal(amt, { isItem: true });
 notes.push(`+${amt} HP (${act.pct}%)`);
 } else if (act.action === "healEnergyPct" && Number(act.pct) > 0) {
 const amt = Math.max(1, Math.round(currentPlayer.maxEnergy * (Number(act.pct) / 100)));
 currentPlayer.energy = Math.min(currentPlayer.maxEnergy, currentPlayer.energy + amt);
 notes.push(`+${amt} Energia (${act.pct}%)`);
 } else if (act.action === "healHp") {
 currentPlayer.heal(act.amount, { isItem: true });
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
 notes.push("Gatilho ativado");
 } else if (act.action === "addVar") {
 if (act.scope === "global") {
 await db.execute({ sql: "UPDATE game_variables SET value = value + ? WHERE id = ?", args: [act.delta, act.variableId] });
 } else {
 await db.execute({
 sql: "INSERT INTO character_variables (character_id, variable_id, value) VALUES (?, ?, ?) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = value + excluded.value",
 args: [currentPlayer.id, act.variableId, act.delta]
 });
 }
 notes.push("Progresso atualizado");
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
 const tx = await db.transaction("write");
 try {
 if (targetGroup === "accessory") {
 const equippedAccs = (currentPlayer.inventory || []).filter(i => Number(i.equipped) === 1 && getSlotGroup(i.equipped_slot || i.equip_slot) === "accessory" && i.id !== itemRow.id);
 if (equippedAccs.length >= 2) {
 const toUnequip = equippedAccs[0];
 await tx.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE id = ? AND character_id = ?", args: [toUnequip.id, currentPlayer.id] });
 toUnequip.equipped = 0;
 toUnequip.equipped_slot = null;
 }
 const remainingSlots = new Set(
 (currentPlayer.inventory || []).filter(i => Number(i.equipped) === 1 && getSlotGroup(i.equipped_slot || i.equip_slot) === "accessory" && i.id !== itemRow.id).map(i => i.equipped_slot || i.equip_slot)
 );
 resolvedSlot = remainingSlots.has("acessorio_1") ? "acessorio_2" : "acessorio_1";
 itemRow.equip_slot = resolvedSlot;
 } else {
 const sameGroupEquipped = (currentPlayer.inventory || []).filter(
 (i) => getSlotGroup(i.equipped_slot || i.equip_slot) === targetGroup && Number(i.equipped) === 1 && i.id !== itemRow.id
 );
 for (const prevItem of sameGroupEquipped) {
 await tx.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE id = ? AND character_id = ?", args: [prevItem.id, currentPlayer.id] });
 prevItem.equipped = 0;
 prevItem.equipped_slot = null;
 }
 }
 await tx.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE character_id = ? AND equipped = 1 AND equipped_slot = ? AND id != ?", args: [currentPlayer.id, resolvedSlot, itemRow.id] });
 await tx.execute({ sql: "UPDATE inventory SET equipped = 1, equipped_slot = ? WHERE id = ? AND character_id = ?", args: [resolvedSlot, itemRow.id, currentPlayer.id] });
 await tx.commit();
 } catch (txErr) {
 await tx.rollback().catch(() => {});
 throw txErr;
 }
 itemRow.equipped = 1;
 itemRow.equipped_slot = resolvedSlot;
 itemRow.equip_slot = resolvedSlot;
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
 socket.on("request_world_sync", () => {
 if (!currentPlayer) return;
 gameEngine.resetPlayerAoi(socket.id);
 });
 socket.on("request_map_chests", () => {
 if (!currentPlayer) return;
 socket.emit("map_chests", {
 mapId: currentPlayer.mapId,
 chests: gameEngine.getChestsForMap(currentPlayer.mapId)
 });
 });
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
 chest.opening = true;
 gameEngine.chests.delete(chestId);
 let keyRes;
 try {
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
 } catch (kErr) {
 chest.opening = false;
 gameEngine.chests.set(chestId, chest);
 throw kErr;
 }
 if (Number(keyRes?.rowsAffected || 0) !== 1) {
 chest.opening = false;
 gameEngine.chests.set(chestId, chest);
 return;
 }
 await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});
 io.to(chest.mapId).emit("chest_opened", {
 chestId,
 openedBy: currentPlayer.name,
 x: chest.x,
 y: chest.y
 });
 try {
 const validItems = Array.from(gameData.items.values()).filter((it) => {
 if (!it || it.status === "unimplemented") return false;
 if (it.id === "item_gold" || it.id === "key_bau") return false;
 if (String(it.type || "").toLowerCase() === "quest") return false;
 if (Number(it.tradeable ?? 1) === 0) return false;
 return true;
 });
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
 socket.on("unequip_item", async ({ inventoryId }) => {
 if (!currentPlayer) return;
 await withPlayerLock(currentPlayer.id, async () => {
 try {
 const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
 if (!itemRow) {
 return socket.emit("system_event", { category: "system", text: "⚠️ Item não encontrado no inventário para desequipar." });
 }
 const updRes = await db.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE id = ? AND character_id = ?", args: [itemRow.id, currentPlayer.id] });
 if (Number(updRes.rowsAffected || 0) !== 1) return;
 itemRow.equipped = 0;
 itemRow.equipped_slot = null;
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
 socket.on("mail_claim", async ({ mailId }) => {
 if (!currentPlayer) return;
 return withPlayerLock(currentPlayer.id, async () => {
 try {
 let mail = null;
 let nextGold = currentPlayer.gold;
 const tx = await db.transaction("write");
 try {
 const claimRes = await tx.execute({
 sql: "UPDATE mail SET claimed = 1, read = 1 WHERE id = ? AND to_character_id = ? AND claimed = 0",
 args: [mailId, currentPlayer.id]
 });
 if (Number(claimRes.rowsAffected || 0) !== 1) {
 await tx.rollback();
 return;
 }
 const mailRes = await tx.execute({
 sql: "SELECT * FROM mail WHERE id = ? AND to_character_id = ? LIMIT 1",
 args: [mailId, currentPlayer.id]
 });
 if (mailRes.rows.length === 0) {
 await tx.rollback();
 return;
 }
 mail = mailRes.rows[0];
 if (Number(mail.gold || 0) > 0) {
 const gRes = await tx.execute({
 sql: "UPDATE characters SET gold = MIN(1000000000, gold + ?) WHERE id = ? RETURNING gold",
 args: [Number(mail.gold), currentPlayer.id]
 });
 if (gRes.rows?.length) {
 nextGold = Number(gRes.rows[0].gold);
 }
 await tx.execute({
 sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, balance_after, ref, ip)
 VALUES (?, ?, ?, 'mail_claim', ?, ?, ?, ?)`,
 args: [`tx_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, Number(mail.gold), nextGold, mailId, clientIp || "127.0.0.1"]
 });
 }
 await tx.commit();
 } catch (txErr) {
 await tx.rollback().catch(() => {});
 throw txErr;
 }
 if (Number(mail.gold || 0) > 0) {
 currentPlayer.gold = nextGold;
 currentPlayer._goldPersistedValue = nextGold;
 socket.emit("gold_gained", { amount: Number(mail.gold) });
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
 const emitMarketData = async () => {
 if (!currentPlayer) return;
 await gameEngine.processMarketSettlement?.();
 const res = await db.execute({
 sql: `SELECT ml.*, it.name, it.icon_url, it.rarity, it.type, it.description, it.stat_bonus, it.equip_slot, it.value
 FROM market_listings ml
 JOIN items it ON ml.item_id = it.id
 WHERE ml.status = 'active' AND ml.ends_at > CURRENT_TIMESTAMP
 ORDER BY ml.created_at DESC LIMIT 200`,
 args: []
 });
 const watchRes = await db.execute({
 sql: "SELECT listing_id FROM market_watchlist WHERE character_id = ?",
 args: [currentPlayer.id]
 });
 const watchSet = new Set(watchRes.rows.map((r) => r.listing_id));
 const myBidsRes = await db.execute({
 sql: "SELECT listing_id, MAX(amount) as max_bid FROM market_bids WHERE bidder_character_id = ? GROUP BY listing_id",
 args: [currentPlayer.id]
 });
 const myBidMap = new Map(myBidsRes.rows.map((r) => [r.listing_id, Number(r.max_bid || 0)]));
 const listings = res.rows.map((r) => ({
 ...r,
 bid_count: Number(r.bid_count || 0),
 highest_bidder_id: r.highest_bidder_id || r.bidder_character_id || null,
 is_watching: watchSet.has(r.id),
 my_bid: myBidMap.get(r.id) || 0,
 ends_at_ms: r.ends_at ? Date.parse(String(r.ends_at).replace(" ", "T") + (String(r.ends_at).includes("Z") ? "" : "Z")) : Date.now()
 }));
 socket.emit("market_data", { listings, serverNow: Date.now(), gold: Number(currentPlayer.gold || 0) });
 };

// FILE: src/network/socketHandlers.js (L2135-L2430)
 });
 });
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
 const tx = await db.transaction("write");
 try {
 if (targetGroup === "accessory") {
 const equippedAccs = (currentPlayer.inventory || []).filter(i => Number(i.equipped) === 1 && getSlotGroup(i.equipped_slot || i.equip_slot) === "accessory" && i.id !== itemRow.id);
 if (equippedAccs.length >= 2) {
 const toUnequip = equippedAccs[0];
 await tx.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE id = ? AND character_id = ?", args: [toUnequip.id, currentPlayer.id] });
 toUnequip.equipped = 0;
 toUnequip.equipped_slot = null;
 }
 const remainingSlots = new Set(
 (currentPlayer.inventory || []).filter(i => Number(i.equipped) === 1 && getSlotGroup(i.equipped_slot || i.equip_slot) === "accessory" && i.id !== itemRow.id).map(i => i.equipped_slot || i.equip_slot)
 );
 resolvedSlot = remainingSlots.has("acessorio_1") ? "acessorio_2" : "acessorio_1";
 itemRow.equip_slot = resolvedSlot;
 } else {
 const sameGroupEquipped = (currentPlayer.inventory || []).filter(
 (i) => getSlotGroup(i.equipped_slot || i.equip_slot) === targetGroup && Number(i.equipped) === 1 && i.id !== itemRow.id
 );
 for (const prevItem of sameGroupEquipped) {
 await tx.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE id = ? AND character_id = ?", args: [prevItem.id, currentPlayer.id] });
 prevItem.equipped = 0;
 prevItem.equipped_slot = null;
 }
 }
 await tx.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE character_id = ? AND equipped = 1 AND equipped_slot = ? AND id != ?", args: [currentPlayer.id, resolvedSlot, itemRow.id] });
 await tx.execute({ sql: "UPDATE inventory SET equipped = 1, equipped_slot = ? WHERE id = ? AND character_id = ?", args: [resolvedSlot, itemRow.id, currentPlayer.id] });
 await tx.commit();
 } catch (txErr) {
 await tx.rollback().catch(() => {});
 throw txErr;
 }
 itemRow.equipped = 1;
 itemRow.equipped_slot = resolvedSlot;
 itemRow.equip_slot = resolvedSlot;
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
 socket.on("request_world_sync", () => {
 if (!currentPlayer) return;
 gameEngine.resetPlayerAoi(socket.id);
 });
 socket.on("request_map_chests", () => {
 if (!currentPlayer) return;
 socket.emit("map_chests", {
 mapId: currentPlayer.mapId,
 chests: gameEngine.getChestsForMap(currentPlayer.mapId)
 });
 });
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
 chest.opening = true;
 gameEngine.chests.delete(chestId);
 let keyRes;
 try {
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
 } catch (kErr) {
 chest.opening = false;
 gameEngine.chests.set(chestId, chest);
 throw kErr;
 }
 if (Number(keyRes?.rowsAffected || 0) !== 1) {
 chest.opening = false;
 gameEngine.chests.set(chestId, chest);
 return;
 }
 await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});
 io.to(chest.mapId).emit("chest_opened", {
 chestId,
 openedBy: currentPlayer.name,
 x: chest.x,
 y: chest.y
 });
 try {
 const validItems = Array.from(gameData.items.values()).filter((it) => {
 if (!it || it.status === "unimplemented") return false;
 if (it.id === "item_gold" || it.id === "key_bau") return false;
 if (String(it.type || "").toLowerCase() === "quest") return false;
 if (Number(it.tradeable ?? 1) === 0) return false;
 return true;
 });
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
 socket.on("unequip_item", async ({ inventoryId }) => {
 if (!currentPlayer) return;
 await withPlayerLock(currentPlayer.id, async () => {
 try {
 const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
 if (!itemRow) {
 return socket.emit("system_event", { category: "system", text: "⚠️ Item não encontrado no inventário para desequipar." });
 }
 const updRes = await db.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE id = ? AND character_id = ?", args: [itemRow.id, currentPlayer.id] });
 if (Number(updRes.rowsAffected || 0) !== 1) return;
 itemRow.equipped = 0;
 itemRow.equipped_slot = null;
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
 socket.on("drop_item", async ({ inventoryId }) => {
 if (!currentPlayer) return;
 let shouldSave = false;
 await withPlayerLock(currentPlayer.id, async () => {
 try {
 const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
 if (!itemRow) {
 return socket.emit("system_event", { category: "system", text: "⚠️ Item não encontrado no inventário para desequipar." });
