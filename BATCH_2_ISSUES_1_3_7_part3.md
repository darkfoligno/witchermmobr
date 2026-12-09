// FILE: src/network/socketHandlers.js (L3128-L3953)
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
 const spendRes = await PersistenceManager.spendGold(currentPlayer, goldCost, "shop_buy", { skipLock: true });
 if (!spendRes.ok) {
 return socket.emit("system_event", { category: "system", text: "Você não possui coroas suficientes para comprar este item." });
 }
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
 const addRes = await PersistenceManager.addItemToInventory(currentPlayer.id, itemId, safeQty, currentPlayer.maxInventorySlots || 60, { skipLock: true });
 if (!addRes?.success) {
 await PersistenceManager.earnGold(currentPlayer, goldCost, "shop_buy_refund", { skipLock: true });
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
 const invRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
 if (!invRow || Number(invRow.quantity || 0) < safeQty) {
 return socket.emit("system_event", { category: "system", text: "Item ou quantidade insuficiente no inventário." });
 }
 if (invRow.equipped || invRow.is_equipped) {
 return socket.emit("system_event", { category: "system", text: "Desequipe o item antes de vendê-lo." });
 }
 const itemDef = gameData.items?.get(invRow.item_id);
 const sellType = String(itemDef?.type || invRow.type || "").toLowerCase();
 const isSellBlocked = Number(itemDef?.tradeable ?? invRow.tradeable ?? 1) === 0
 || sellType === "quest"
 || String(invRow.equip_slot || "").toLowerCase() === "quest"
 || invRow.item_id === "key_bau"
 || String(invRow.item_id || "").startsWith("card_")
 || sellType === "gwent_card"
 || sellType === "card";
 if (isSellBlocked) {
 return socket.emit("system_event", { category: "system", text: "Este item não pode ser vendido a comerciantes." });
 }
 const dbValue = Number(itemDef?.value ?? invRow.value ?? 0);
 const unitSellPrice = Math.max(1, Math.floor(dbValue * 0.10));
 const totalGold = unitSellPrice * safeQty;
 let sellRes;
 if (Number(invRow.quantity) > safeQty) {
 sellRes = await db.execute({
 sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?",
 args: [safeQty, invRow.id, currentPlayer.id, safeQty]
 });
 } else {
 sellRes = await db.execute({
 sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?",
 args: [invRow.id, currentPlayer.id, safeQty]
 });
 }
 if (Number(sellRes?.rowsAffected || 0) !== 1) {
 return socket.emit("system_event", { category: "system", text: "Item ou quantidade insuficiente para venda." });
 }
 await PersistenceManager.earnGold(currentPlayer, totalGold, "shop_sell", { skipLock: true });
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
 socket.emit("system_event", { category: "reward", text: `💰 Vendido ${safeQty}x ${itemDef?.name || invRow.name || invRow.item_id} por ${totalGold} Coroas (10%).` });
 } catch (err) {
 console.error("[Shop] Erro ao vender item:", err.message);
 socket.emit("system_event", { category: "system", text: `❌ Erro ao vender item: ${err.message}` });
 }
 });
 });
 socket.on("market_bid", async ({ listingId, bidAmount } = {}) => {
 if (!currentPlayer) return;
 const safeBid = Math.floor(Number(bidAmount));
 if (!Number.isFinite(safeBid) || safeBid <= 0 || safeBid > 10000000) {
 return socket.emit("system_event", { category: "system", text: "Valor de lance inválido." });
 }
 return withPlayerLock(currentPlayer.id, async () => {
 try {
 let nextBidderGold = currentPlayer.gold;
 let prevBidderId = null;
 let refundAmt = 0;
 let prevBidderNextGold = null;
 const tx = await db.transaction("write");
 try {
 const listRes = await tx.execute({
 sql: "SELECT * FROM market_listings WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP LIMIT 1",
 args: [listingId]
 });
 if (listRes.rows.length === 0) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Anúncio não encontrado ou encerrado." });
 }
 const listing = listRes.rows[0];
 if (listing.seller_character_id === currentPlayer.id) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Você não pode dar lance no próprio anúncio." });
 }
 if (listing.buyout_price && safeBid >= Number(listing.buyout_price)) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Use a compra imediata (buyout) para valores iguais ou acima do preço de buyout." });
 }
 const minRequired = Math.max(Number(listing.min_price || 1), Number(listing.current_bid || 0) + 1);
 if (safeBid < minRequired) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: `Lance mínimo necessário: ${minRequired} ouro.` });
 }
 const gRes = await tx.execute({
 sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ? RETURNING gold",
 args: [safeBid, currentPlayer.id, safeBid]
 });
 if (!gRes.rows?.length) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Ouro insuficiente para este lance." });
 }
 nextBidderGold = Number(gRes.rows[0].gold);
 const bidUpd = await tx.execute({
 sql: "UPDATE market_listings SET current_bid = ?, highest_bidder_id = ?, bidder_character_id = ?, bid_count = COALESCE(bid_count, 0) + 1 WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP AND COALESCE(current_bid, 0) < ?",
 args: [safeBid, currentPlayer.id, currentPlayer.id, listingId, safeBid]
 });
 if (Number(bidUpd.rowsAffected || 0) !== 1) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "O anúncio foi encerrado ou recebeu um lance maior no mesmo instante." });
 }
 await tx.execute({
 sql: "INSERT INTO market_bids (id, listing_id, bidder_character_id, amount) VALUES (?, ?, ?, ?)",
 args: [`bid_${crypto.randomUUID()}`, listingId, currentPlayer.id, safeBid]
 });
 prevBidderId = listing.highest_bidder_id || listing.bidder_character_id || null;
 refundAmt = Number(listing.current_bid || 0);
 if (prevBidderId && refundAmt > 0) {
 const refRes = await tx.execute({
 sql: "UPDATE characters SET gold = MIN(1000000000, gold + ?) WHERE id = ? RETURNING gold",
 args: [refundAmt, prevBidderId]
 });
 if (refRes.rows?.length) {
 prevBidderNextGold = Number(refRes.rows[0].gold);
 }
 }
 await tx.execute({
 sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
 VALUES (?, ?, ?, 'market_bid', ?, ?, ?, ?, ?)`,
 args: [`tx_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, -safeBid, listing.item_id, listing.qty, nextBidderGold, listingId]
 });
 await tx.commit();
 } catch (txErr) {
 await tx.rollback().catch(() => {});
 throw txErr;
 }
 currentPlayer.gold = nextBidderGold;
 currentPlayer._goldPersistedValue = nextBidderGold;
 if (prevBidderId && prevBidderNextGold !== null) {
 const onlinePrev = gameEngine.findPlayerById ? gameEngine.findPlayerById(prevBidderId) : Array.from(gameEngine.players.values()).find((p) => p.id === prevBidderId);
 if (onlinePrev) {
 onlinePrev.gold = prevBidderNextGold;
 onlinePrev._goldPersistedValue = prevBidderNextGold;
 io.to(onlinePrev.socketId).emit("inventory_data", { items: onlinePrev.inventory, gold: onlinePrev.gold });
 io.to(onlinePrev.socketId).emit("self_stats", onlinePrev.toSelfStats());
 io.to(onlinePrev.socketId).emit("system_event", { category: "system", text: `💰 Seu lance de ${refundAmt} Coroas foi superado e devolvido automaticamente.` });
 }
 }
 socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
 socket.emit("self_stats", currentPlayer.toSelfStats());
 socket.emit("system_event", { category: "system", text: `Lance de ${safeBid} Coroas registrado com sucesso!` });
 await emitMarketData();
 } catch (err) {
 console.error("[Market] Erro em market_bid:", err.message);
 }
 });
 });
 socket.on("market_cancel", async ({ listingId } = {}) => {
 if (!currentPlayer) return;
 return withPlayerLock(currentPlayer.id, async () => {
 try {
 let listing = null;
 const tx = await db.transaction("write");
 try {
 const listRes = await tx.execute({
 sql: "SELECT * FROM market_listings WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP LIMIT 1",
 args: [listingId]
 });
 if (listRes.rows.length === 0) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Anúncio não encontrado." });
 }
 listing = listRes.rows[0];
 if (listing.seller_character_id !== currentPlayer.id) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Apenas o vendedor pode cancelar este anúncio." });
 }
 if (Number(listing.bid_count || 0) > 0 || listing.highest_bidder_id || listing.bidder_character_id) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Não é possível cancelar um anúncio que já recebeu lances." });
 }
 const cancelRes = await tx.execute({
 sql: "UPDATE market_listings SET status = 'cancelled' WHERE id = ? AND status = 'active' AND COALESCE(bid_count, 0) = 0",
 args: [listingId]
 });
 if (Number(cancelRes.rowsAffected || 0) !== 1) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Este anúncio já foi encerrado, recebeu lance ou foi cancelado." });
 }
 await tx.execute({
 sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, ref)
 VALUES (?, ?, ?, 'market_cancel', 0, ?, ?, ?)`,
 args: [`tx_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, listing.item_id, listing.qty, listingId]
 });
 await tx.commit();
 } catch (txErr) {
 await tx.rollback().catch(() => {});
 throw txErr;
 }
 let cancelMeta = null;
 if (listing.item_meta) {
 try { cancelMeta = JSON.parse(listing.item_meta); } catch {}
 }
 const addCancelRes = await PersistenceManager.addItemToInventory(
 currentPlayer.id,
 listing.item_id,
 Number(listing.qty || 1),
 currentPlayer.maxInventorySlots || 60,
 { skipLock: true, meta: cancelMeta }
 );
 if (!addCancelRes?.success) {
 const payload = JSON.stringify([{ itemId: listing.item_id, qty: Number(listing.qty || 1), ...(cancelMeta ? { meta: cancelMeta } : {}) }]);
 await db.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
 VALUES (?, ?, 'Casa de Leilões', 'Anúncio Cancelado (Alforje Cheio)', 'Seu alforje estava cheio ao cancelar o anúncio. O item foi enviado ao seu Correio.', 0, ?, datetime('now', '+30 days'))`,
 args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, payload]
 });
 socket.emit("system_event", { category: "system", text: "📬 Inventário cheio! O item cancelado foi enviado para o seu Correio." });
 } else {
 socket.emit("system_event", { category: "system", text: "Anúncio cancelado! O item foi devolvido à sua mochila." });
 }
 currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
 socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
 await emitMarketData();
 } catch (err) {
 console.error("[Market] Erro em market_cancel:", err.message);
 }
 });
 });
 socket.on("quest_sync", async () => {
 if (!currentPlayer) return;
 try {
 const [res, gqRes] = await Promise.all([
 db.execute({
 sql: `SELECT cq.quest_id, cq.status, cq.progress, cq.target_count,
 COALESCE(gq.title, cq.quest_id) AS title,
 COALESCE(gq.description, '') AS description,
 COALESCE(gq.npc_id, '') AS npc_id
 FROM character_quests cq
 LEFT JOIN game_quests gq ON gq.id = cq.quest_id
 WHERE cq.character_id = ?`,
 args: [currentPlayer.id]
 }),
 db.execute("SELECT id, npc_id, min_level, max_level, target_count FROM game_quests")
 ]);
 const gaunterQ = currentPlayer.flags?.gaunterActiveQuest;
 const enrichedQuests = (res.rows || []).map((r) => {
 let title = r.title;
 if ((!title || title === r.quest_id) && gaunterQ && gaunterQ.id === r.quest_id && gaunterQ.title) {
 title = gaunterQ.title;
 }
 return { ...r, title: title || r.quest_id };
 });
 const progMap = new Map((res.rows || []).map((r) => [r.quest_id, r]));
 const npcIndicators = {};
 const lvl = Number(currentPlayer.level || 1);
 for (const gq of (gqRes.rows || [])) {
 let npcKey = gq.npc_id || null;
 if (!npcKey && String(gq.id || "").startsWith("q_ves_")) npcKey = "ves";
 if (!npcKey && gq.id === "q_barao_world_boss") npcKey = "baraosangrento";
 if (!npcKey) continue;
 const cq = progMap.get(gq.id);
 if (cq && cq.status === "active") {
 const req = Number(cq.target_count || gq.target_count || 1);
 if (Number(cq.progress || 0) >= req) {
 npcIndicators[npcKey] = "turn_in";
 }
 } else if (!cq) {
 const minL = Number(gq.min_level || 1);
 const maxL = Number(gq.max_level || 99);
 if (lvl >= minL && (maxL >= 99 || lvl <= maxL)) {
 if (npcIndicators[npcKey] !== "turn_in") npcIndicators[npcKey] = "available";
 }
 }
 }
 const today = getBrtResetKey();
 const f = currentPlayer.flags || {};
 if (f.roche_daily_date !== today && npcIndicators.vernonroche !== "turn_in") {
 npcIndicators.vernonroche = "available";
 }
 if (f.ves_daily_date !== today && npcIndicators.ves !== "turn_in") {
 npcIndicators.ves = "available";
 }
 if (!progMap.has("q_barao_world_boss") && npcIndicators.baraosangrento !== "turn_in") {
 npcIndicators.baraosangrento = "available";
 }
 socket.emit("quest_sync_data", { quests: enrichedQuests, npcIndicators });
 } catch (err) {
 console.error("[Quest] Erro em quest_sync:", err.message);
 socket.emit("quest_sync_data", { quests: [], npcIndicators: {} });
 }
 });
 socket.on("quest_accept", async ({ questId } = {}) => {
 if (!currentPlayer || !questId) return;
 try {
 const qRes = await db.execute({ sql: "SELECT * FROM game_quests WHERE id = ? LIMIT 1", args: [questId] });
 if (qRes.rows.length === 0) return socket.emit("system_event", { category: "system", text: "Missão não encontrada." });
 const q = qRes.rows[0];
 const minLvl = Number(q.min_level || 1);
 const maxLvl = Number(q.max_level || 99);
 if (currentPlayer.level < minLvl) {
 return socket.emit("system_event", { category: "system", text: `Nível ${minLvl} necessário para aceitar "${q.title}".` });
 }
 if (currentPlayer.level > maxLvl && maxLvl < 99) {
 return socket.emit("system_event", { category: "system", text: `Esta missão é recomendada para níveis ${minLvl}–${maxLvl}.` });
 }
 if (q.prerequisite_quest_id) {
 const preRes = await db.execute({
 sql: "SELECT status FROM character_quests WHERE character_id = ? AND quest_id = ? AND status = 'completed' LIMIT 1",
 args: [currentPlayer.id, String(q.prerequisite_quest_id)]
 });
 if (preRes.rows.length === 0) {
 return socket.emit("system_event", { category: "system", text: `Você precisa concluir a missão anterior (${q.prerequisite_quest_id}) antes de aceitar "${q.title}".` });
 }
 }
 const targetCount = Math.max(1, Number(q.target_count || q.required_count || 1));
 const insRes = await db.execute({
 sql: `INSERT OR IGNORE INTO character_quests (id, character_id, quest_id, status, progress, target_count)
 VALUES (?, ?, ?, 'active', 0, ?)`,
 args: [`cq_${currentPlayer.id}_${questId}`, currentPlayer.id, questId, targetCount]
 });
 if (Number(insRes.rowsAffected || 0) === 0) {
 return socket.emit("system_event", { category: "system", text: "Você já possui ou concluiu esta missão." });
 }
 socket.emit("quest_accepted", {
 questId,
 targetCount,
 status: "active",
 progress: 0,
 npcId: q.npc_id || null,
 mapId: q.map_id || null,
 title: q.title || questId,
 description: q.description || "",
 levelReq: q.level_req || "Nv. 1+",
 lore: q.lore || "",
 rewardGold: Number(q.reward_gold || 0),
 rewardExp: Number(q.reward_exp || 0)
 });
 } catch (err) {
 console.error("[Quest] Erro em quest_accept:", err.message);
 socket.emit("system_event", { category: "system", text: `❌ Erro ao aceitar missão: ${err.message}` });
 }
 });
 socket.on("quest_turn_in", async ({ questId, npcId } = {}) => {
 if (!currentPlayer) {
 return socket.emit("system_event", { category: "system", text: "⚠️ Sessão não sincronizada. Recarregue a página para entregar a missão." });
 }
 if (!questId) {
 return socket.emit("system_event", { category: "system", text: "⚠️ ID da missão inválido ao tentar entregar." });
 }
 console.log(`[QuestTurnIn] Tentativa: char=${currentPlayer.name} (${currentPlayer.id}) quest=${questId} npc=${npcId} map=${currentPlayer.mapId} pos=(${Math.round(currentPlayer.x)},${Math.round(currentPlayer.y)})`);
 return withPlayerLock(currentPlayer.id, async () => {
 try {
 const cqRes = await db.execute({
 sql: "SELECT * FROM character_quests WHERE character_id = ? AND quest_id = ? AND status = 'active' LIMIT 1",
 args: [currentPlayer.id, questId]
 });
 if (cqRes.rows.length === 0) {
 console.log(`[QuestTurnIn] BLOQUEADO (não ativa): char=${currentPlayer.id} quest=${questId}`);
 return socket.emit("system_event", { category: "system", text: "Esta missão não está ativa para este herói." });
 }
 const cq = cqRes.rows[0];
 const qRes = await db.execute({ sql: "SELECT * FROM game_quests WHERE id = ? LIMIT 1", args: [questId] });
 const q = qRes.rows[0] || {};
 const normNpc = (v) => String(v || "").trim().replace(/^npc_/i, "").toLowerCase();
 const requiredNpcId = String(q.npc_id || "").trim();
 const reqNorm = normNpc(requiredNpcId);
 if (reqNorm && npcId && normNpc(npcId) !== reqNorm) {
 return socket.emit("system_event", { category: "system", text: `Volte até o NPC (${requiredNpcId}) para validar e resgatar a recompensa.` });
 }
 const needed = Math.max(1, Number(cq.target_count || 1));
 let invStacksToConsume = [];
 if (q.target_item_id) {
 const matchingStacks = (currentPlayer.inventory || []).filter((i) => i.item_id === q.target_item_id && Number(i.quantity || 0) > 0);
 const totalOwned = matchingStacks.reduce((acc, i) => acc + Number(i.quantity || 0), 0);
 if (totalOwned < needed) {
 return socket.emit("system_event", { category: "system", text: `Itens necessários para entrega insuficientes (${totalOwned}/${needed}).` });
 }
 invStacksToConsume = matchingStacks;
 } else if (Number(cq.progress || 0) < needed) {
 return socket.emit("system_event", { category: "system", text: `Progresso insuficiente (${cq.progress}/${needed}). Derrote o alvo antes de retornar.` });
 }
 const rewardGold = Number.isFinite(Number(q.reward_gold)) ? Math.max(0, Number(q.reward_gold)) : 0;
 const rewardExp = Number.isFinite(Number(q.reward_exp)) ? Math.max(0, Number(q.reward_exp)) : 0;
 const rewardItemId = String(q.reward_item_id || "").trim();
 const rewardItemCount = Math.max(1, Number(q.reward_item_count || 1));
 if (String(questId).startsWith("q_roche_")) {
 currentPlayer.flags = currentPlayer.flags || {};
 currentPlayer.flags.roche_daily_date = getBrtResetKey();
 currentPlayer.flags.roche_daily_done = true;
 } else if (String(questId).startsWith("q_ves_daily_")) {
 currentPlayer.flags = currentPlayer.flags || {};
 currentPlayer.flags.ves_daily_date = getBrtResetKey();
 currentPlayer.flags.ves_daily_done = true;
 }
 if (rewardExp > 0) currentPlayer.addExp(rewardExp, { skipImmediateSave: true });
 const tx = await db.transaction("write");
 try {
 const updRes = q.target_item_id
 ? await tx.execute({
 sql: "UPDATE character_quests SET status = 'completed', progress = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = ? AND status = 'active'",
 args: [needed, currentPlayer.id, questId]
 })
 : await tx.execute({
 sql: "UPDATE character_quests SET status = 'completed', progress = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = ? AND status = 'active' AND progress >= ?",
 args: [needed, currentPlayer.id, questId, needed]
 });
 if (Number(updRes.rowsAffected || 0) !== 1) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Esta missão já foi concluída ou o progresso ainda é insuficiente." });
 }
 if (invStacksToConsume.length > 0) {
 let rem = needed;
 for (const stackRow of invStacksToConsume) {
 if (rem <= 0) break;
 const rowQty = Number(stackRow.quantity || 0);
 const take = Math.min(rem, rowQty);
 const cRes = rowQty > take
 ? await tx.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?", args: [take, stackRow.id, currentPlayer.id, take] })
 : await tx.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?", args: [stackRow.id, currentPlayer.id, take] });
 if (Number(cRes.rowsAffected || 0) !== 1) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Itens necessários para entrega insuficientes." });
 }
 rem -= take;
 }
 await tx.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] });
 }
 await tx.execute({
 sql: "UPDATE characters SET experience = ?, level = ?, max_hp = ?, max_energy = ?, flags = ? WHERE id = ?",
 args: [currentPlayer.exp || 0, currentPlayer.level || 1, currentPlayer.maxHp, currentPlayer.maxEnergy, JSON.stringify(currentPlayer.flags || {}), currentPlayer.id]
 });
 await tx.commit();
 } catch (txErr) {
 await tx.rollback().catch(() => {});
 throw txErr;
 }
 if (rewardGold > 0) {
 await PersistenceManager.earnGold(currentPlayer, rewardGold, "quest_turn_in", { skipLock: true });
 }
 currentPlayer.markSaved?.(currentPlayer.getSaveSnapshot(), true);
 if (rewardItemId) {
 await PersistenceManager.addItemToInventory(currentPlayer.id, rewardItemId, rewardItemCount, currentPlayer.maxInventorySlots || 60, { skipLock: true });
 }
 currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
 await db.execute({
 sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
 VALUES (?, ?, ?, 'quest_turn_in', ?, ?, ?, ?, ?)`,
 args: [`tx_qti_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, rewardGold, rewardItemId || null, rewardItemId ? rewardItemCount : 0, currentPlayer.gold, questId]
 }).catch(() => {});
 const VESEMIR_NEXT_MAP = {
 q_vesemir_01: "ilhatarrafa",
 q_vesemir_02: "midcopse",
 q_vesemir_03: "ruinascarbonizadas",
 q_vesemir_04: "lindenvale",
 q_vesemir_05: "byways",
 q_vesemir_06: "minadoirmao",
 q_vesemir_07: "carvalhoancestral",
 q_vesemir_08: "pantanoretorcido",
 q_vesemir_09: "poleirodocorvo",
 q_vesemir_10: "undvik"
 };
 const nextUnlockMap = VESEMIR_NEXT_MAP[questId] || null;
 if (nextUnlockMap) {
 currentPlayer.flags = currentPlayer.flags || {};
 currentPlayer.flags[`unlock_ready_${nextUnlockMap}`] = true;
 currentPlayer.markDirty?.("flags");
 await db.execute({
 sql: "UPDATE characters SET flags = ? WHERE id = ?",
 args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
 }).catch(() => {});
 const nextMapInfo = gameEngine.mapManager.getMap(nextUnlockMap);
 const nextMapName = nextMapInfo?.name || nextUnlockMap;
 socket.emit("system_event", {
 category: "system",
 text: `✨ Vesemir aprovou seu contrato! Fale com Avallac'h em Pomar Branco para desbloquear "${nextMapName}" no Atlas [M]!`
 });
 }
 console.log(`[QuestTurnIn] SUCESSO: char=${currentPlayer.name} quest=${questId} +${rewardGold}g +${rewardExp}exp`);
 socket.emit("quest_completed", { questId, rewardGold, rewardExp, rewardItemId, rewardItemCount });
 socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
 socket.emit("self_stats", currentPlayer.toSelfStats());
 } catch (err) {
 console.error("[Quest] Erro em quest_turn_in:", err.message);
 socket.emit("system_event", { category: "system", text: `❌ Erro ao entregar missão: ${err.message}` });
 }
 });
 });
 socket.on("avallach_portal_list", async () => {
 if (!currentPlayer) return;
 try {
 currentPlayer.flags = currentPlayer.flags || {};
 if (!Array.isArray(currentPlayer.flags.unlocked_maps)) {
 currentPlayer.flags.unlocked_maps = ["pomarbranco", "encruzilhadadopomar"];
 }
 const newlyUnlockedNames = [];
 for (const key of Object.keys(currentPlayer.flags)) {
 if (key.startsWith("unlock_ready_") && currentPlayer.flags[key]) {
 const targetMapId = key.replace("unlock_ready_", "");
 if (!currentPlayer.flags.unlocked_maps.includes(targetMapId)) {
 currentPlayer.flags.unlocked_maps.push(targetMapId);
 }
 delete currentPlayer.flags[key];
 const mInfo = gameEngine.mapManager.getMap(targetMapId);
 newlyUnlockedNames.push(mInfo?.name || targetMapId);
 }
 }
 if (newlyUnlockedNames.length > 0) {
 currentPlayer.markDirty?.("flags");
 await db.execute({
 sql: "UPDATE characters SET flags = ? WHERE id = ?",
 args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
 }).catch(() => {});
 socket.emit("self_stats", currentPlayer.toSelfStats());
 socket.emit("system_event", {
 category: "system",
 text: `🌀 Avallac'h ativou os portais arcanos! Desbloqueado no Atlas [M]: ${newlyUnlockedNames.join(", ")}!`
 });
 }
 const cqRes = await db.execute({
 sql: `SELECT cq.quest_id, cq.status, gq.title, gq.map_id, gq.category
 FROM character_quests cq
 JOIN game_quests gq ON gq.id = cq.quest_id
 WHERE cq.character_id = ?`,
 args: [currentPlayer.id]
 });
 const portalsMap = new Map();
 for (const mid of currentPlayer.flags.unlocked_maps) {
 if (!mid || mid === "pomarbranco") continue;
 const mInfo = gameEngine.mapManager.getMap(mid);
 if (mInfo && !portalsMap.has(mInfo.id)) {
 portalsMap.set(mInfo.id, {
 mapId: mInfo.id,
 name: mInfo.name,
 questTitle: "Portal Desbloqueado por Avallac'h",
 status: "unlocked"
 });
 }
 }
 for (const r of cqRes.rows || []) {
 const mid = String(r.map_id || "").trim();
 if (!mid || mid === "pomarbranco") continue;
 const mInfo = gameEngine.mapManager.getMap(mid);
 if (mInfo && !portalsMap.has(mInfo.id)) {
 portalsMap.set(mInfo.id, {
 mapId: mInfo.id,
 name: mInfo.name,
 questTitle: r.title,
 status: r.status
 });
 }
 }
 const hasWbQuest = (cqRes.rows || []).some((r) =>
 r.status === "active" && (String(r.map_id) === "kaermorhen" || String(r.category).toLowerCase().includes("boss") || String(r.title).toLowerCase().includes("kaer morhen"))
 );
 if (hasWbQuest && !portalsMap.has("kaermorhen")) {
 const km = gameEngine.mapManager.getMap("kaermorhen");
 if (km) portalsMap.set(km.id, { mapId: km.id, name: km.name, questTitle: "World Boss: Kaer Morhen", status: "active" });
 }
 socket.emit("avallach_portal_list_data", { portals: Array.from(portalsMap.values()) });
 } catch (err) {
 console.error("[Avallach] Erro ao listar portais:", err.message);
 socket.emit("avallach_portal_list_data", { portals: [] });
 }
 });
 socket.on("avallach_wild_hunt_boss", async () => {
 if (!currentPlayer || currentPlayer.isDead) return;
 return withPlayerLock(currentPlayer.id, async () => {
 try {
 const killsFetulho = Number(currentPlayer.flags?.kills_fetulho || 0);
 const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
 if (combatRemainingSec > 0 || currentPlayer.arenaRoomId || currentPlayer._inBaraoDuel) {
 return socket.emit("avallach_wild_hunt_result", {
 ok: false,
 killsFetulho,
 fragQty: 0,
 missing: [],
 message: "Não é possível abrir o portal da Caçada Selvagem durante combate, duelo ou Arena."
 });
 }
 const fragRows = (currentPlayer.inventory || []).filter((i) => i.item_id === "item_fragmento_elfico" && Number(i.quantity || 0) > 0);
 const fragQty = fragRows.reduce((acc, i) => acc + Number(i.quantity || 0), 0);
 const missing = [];
 if (killsFetulho < 10) {
 missing.push(`Derrotar o boss Fetulho em Poleiro do Corvo ${10 - killsFetulho}x (atual: ${killsFetulho}/10)`);
 }
 if (fragQty < 200) {
 missing.push(`Possuir ${200 - fragQty}x Fragmento Élfico a mais no inventário (atual: ${fragQty}/200)`);
 }
 if (missing.length > 0) {
 const msg = `Ainda não estás pronto para enfrentar Nithral em Undvik. Falta:\n• ${missing.join("\n• ")}`;
 socket.emit("avallach_wild_hunt_result", { ok: false, killsFetulho, fragQty, missing, message: msg });
 return;
 }
 let remFrag = 200;
 for (const fr of fragRows) {
 if (remFrag <= 0) break;
 const rq = Number(fr.quantity || 0);
 const take = Math.min(remFrag, rq);
 const fRes = rq > take
 ? await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?", args: [take, fr.id, currentPlayer.id, take] })
 : await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?", args: [fr.id, currentPlayer.id, take] });
 if (Number(fRes.rowsAffected || 0) !== 1) return;
 remFrag -= take;
 }
 await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});
 currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
 socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
 socket.emit("avallach_wild_hunt_result", { ok: true, message: "Os 200 Fragmentos Élficos ressoaram! Portal aberto para Undvik — Campo de Gelo!" });
 await doFastTravel("undvik");
 } catch (err) {
 console.error("[Avallach] Erro ao abrir portal da Caçada Selvagem:", err.message);
 }
 });
 });
 const getBrtResetKey = () => {
 const now = new Date();
 const brStr = now.toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" });
 const [datePart, timePart] = brStr.split(" ");
 const [hh, mm] = (timePart || "00:00").split(":").map(Number);
 if (hh === 0 && mm < 1) {
 const yest = new Date(now.getTime() - 24 * 3600 * 1000);
 return yest.toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).split(" ")[0];
 }
 return datePart;
 };

// FILE: src/game/GameEngine.js (L1365-L1396)
 const monCodeForQuest = monster.template?.code || monster.code || "";
 const monIdForQuest = monster.template?.id || monCodeForQuest;
 if (monCodeForQuest || monIdForQuest) {
 await Promise.all(allEligible.map(async (p) => {
 try {
 const qRes = await db.execute({
 sql: `UPDATE character_quests
 SET progress = MIN(target_count, progress + 1), updated_at = CURRENT_TIMESTAMP
 WHERE character_id = ? AND status = 'active' AND progress < target_count
 AND quest_id IN (
 SELECT id FROM game_quests
 WHERE target_monster_code IN (?, ?) OR target_id IN (?, ?) OR target_type IN (?, ?)
 OR (target_type = 'kill_any_in_map' AND map_id = ?)
 )
 RETURNING quest_id, progress, target_count`,
 args: [p.id, monCodeForQuest, monIdForQuest, monCodeForQuest, monIdForQuest, monCodeForQuest, monIdForQuest, monster.mapId]
 });
 for (const qr of qRes?.rows || []) {
 this.io.to(p.socketId).emit("quest_progress", {
 questId: qr.quest_id,
 progress: Number(qr.progress || 0),
 targetCount: Number(qr.target_count || 1)
 });
 }
 } catch (qErr) {
 console.warn("[Quest] Erro ao atualizar progresso de abate:", qErr.message);
 }
 }));
 }
 this._lastLootOwner = topDamagePlayer;

// FILE: src/routes/admin/catalogRouter.js (L850-L935)
 });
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
 router.get("/status-effects", checkAdminAuth, async (_req, res) => {
 try {
 const rs = await db.execute("SELECT * FROM status_effects ORDER BY type ASC, name ASC");
 res.json(rs.rows);
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.post("/status-effects", checkAdminAuth, async (req, res) => {
 try {
 const b = req.body || {};
 const id = String(b.id || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
 const name = String(b.name || "").trim();
 if (!id || !name) return res.status(400).json({ ok: false, error: "ID (slug) e Nome são obrigatórios." });
 const type = ["buff", "debuff", "dot", "cc"].includes(b.type) ? b.type : "buff";
 const clamp = (v, min, max, def) => {
 const n = Number(v);

// FILE: src/security/schemas.js (L575-L620)
 offset_x: z.coerce.number().finite().min(-1000).max(1000).optional(),
 offset_y: z.coerce.number().finite().min(-1000).max(1000).optional(),
 weapon_style: z.string().max(40).optional(),
 rotation: z.coerce.number().finite().min(-360).max(360).optional(),
 auto_rotate_to_target: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional()
});
export const QuestPayloadSchema = z.object({
 id: z.string().max(100).optional(),
 category: z.string().max(40).optional(),
 title: z.string().min(1).max(160),
 level_req: z.string().max(40).optional(),
 description: z.string().min(1).max(2000),
 lore: z.string().max(4000).nullable().optional(),
 target_type: z.string().max(80).nullable().optional(),
 target_count: intRange(1, 10000).optional(),
 reward_gold: numNonNeg(10000000).optional(),
 reward_exp: numNonNeg(10000000).optional(),
 reward_item_id: z.string().max(100).nullable().optional(),
 map_id: z.string().max(100).optional(),
 status: z.string().max(40).optional()
});
export const BestiaryPayloadSchema = z.object({
 id: z.string().max(100).optional(),
 name: z.string().min(1).max(120),
 category: z.string().min(1).max(80),
 danger: z.string().max(60).nullable().optional(),
 icon: z.string().max(300).nullable().optional(),
 sprite: z.string().max(120).nullable().optional(),
 quote: z.string().max(500).nullable().optional(),
 lore: z.string().max(4000).nullable().optional(),
 weaknesses: z.union([
 z.string().max(4000),
 z.array(z.union([
 z.string().max(120),
 z.object({ name: z.string().max(120), icon: z.string().max(300).optional() })
 ])).max(15)
 ]).nullable().optional()
});
export const PatchNotePayloadSchema = z.object({
 id: z.string().max(100).optional(),
 version: z.string().min(1).max(40),
 title: z.string().min(1).max(160),
 body: z.string().min(1).max(10000),

// MISSING: public/js/ui/UIManager.js (/^\s*renderQuestsList\(/)
