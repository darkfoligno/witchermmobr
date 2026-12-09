# 08 - Persistência, LootSystem e Handlers de Economia (Part 2)

// FILE: src/network/socketHandlers.js (L2479-L2495) [event: market_watch]
```js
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
```

// FILE: src/network/socketHandlers.js (L2497-L2586) [event: market_list_item]
```js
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
 return withPlayerLock(currentPlayer.id, async () => {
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
 const spendRes = await PersistenceManager.spendGold(currentPlayer, listingFee, "market_listing_fee", { skipLock: true });
 if (!spendRes.ok) {
 return socket.emit("system_event", { category: "system", text: `Ouro insuficiente para a taxa de listagem (${listingFee} ouro).` });
 }
 await db.execute({
 sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
 VALUES (?, ?, ?, 'market_listing_fee', ?, ?, ?, ?, ?)`,
 args: [`tx_mfee_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, -listingFee, invRow.item_id, qty, currentPlayer.gold, `fee_${feePct}pct`]
 }).catch(() => {});
 }
 let remRes;
 if (invRow.quantity > qty) {
 remRes = await db.execute({
 sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?",
 args: [qty, invRow.id, currentPlayer.id, qty]
 });
 } else {
 remRes = await db.execute({
 sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?",
 args: [invRow.id, currentPlayer.id, qty]
 });
 }
 if (Number(remRes.rowsAffected || 0) !== 1) {
 if (listingFee > 0) await PersistenceManager.earnGold(currentPlayer, listingFee, "market_listing_fee_refund", { skipLock: true });
 return socket.emit("system_event", { category: "system", text: "Item indisponível no inventário." });
 }
 await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});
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
 });
```

// FILE: src/network/socketHandlers.js (L2588-L2686) [event: market_buyout]
```js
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
 const spendRes = await PersistenceManager.spendGold(currentPlayer, listing.buyout_price, "market_buyout", { skipLock: true });
 if (!spendRes.ok) {
 await db.execute({ sql: "UPDATE market_listings SET status = 'active' WHERE id = ?", args: [listingId] });
 return socket.emit("system_event", { category: "system", text: "Você não possui coroas suficientes para comprar este item." });
 }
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
 let parsedMeta = null;
 if (listing.item_meta) {
 try { parsedMeta = JSON.parse(listing.item_meta); } catch {}
 }
 const addRes = await PersistenceManager.addItemToInventory(
 currentPlayer.id,
 listing.item_id,
 listing.qty,
 currentPlayer.maxInventorySlots || 60,
 { skipLock: true, meta: parsedMeta }
 );
 if (!addRes?.success) {
 const payload = JSON.stringify([{ itemId: listing.item_id, qty: listing.qty, ...(parsedMeta ? { meta: parsedMeta } : {}) }]);
 await db.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
 VALUES (?, ?, 'Casa de Leilões', 'Compra no Mercado (Alforje Cheio)', 'Seu alforje estava cheio no momento da compra. Resgate o item aqui.', 0, ?, datetime('now', '+30 days'))`,
 args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, payload]
 });
 socket.emit("system_event", { category: "system", text: "📬 Alforje cheio! O item comprado foi enviado para o seu Correio." });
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
```

// FILE: src/network/socketHandlers.js (L2956-L3055) [event: shop_buy]
```js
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
```

// FILE: src/network/socketHandlers.js (L3058-L3129) [event: shop_sell]
```js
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
```

// FILE: src/network/socketHandlers.js (L3132-L3200) [event: market_bid]
```js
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
 const spendBid = await PersistenceManager.spendGold(currentPlayer, safeBid, "market_bid", { skipLock: true });
 if (!spendBid.ok) {
 return socket.emit("system_event", { category: "system", text: "Ouro insuficiente para este lance." });
 }
 const bidUpd = await db.execute({
 sql: "UPDATE market_listings SET current_bid = ?, highest_bidder_id = ?, bidder_character_id = ?, bid_count = COALESCE(bid_count, 0) + 1 WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP AND COALESCE(current_bid, 0) < ?",
 args: [safeBid, currentPlayer.id, currentPlayer.id, listingId, safeBid]
 });
 if (Number(bidUpd.rowsAffected || 0) !== 1) {
 await PersistenceManager.earnGold(currentPlayer, safeBid, "market_bid_refund", { skipLock: true });
 return socket.emit("system_event", { category: "system", text: "O anúncio foi encerrado ou recebeu um lance maior no mesmo instante." });
 }
 await db.execute({
 sql: "INSERT INTO market_bids (id, listing_id, bidder_character_id, amount) VALUES (?, ?, ?, ?)",
 args: [`bid_${crypto.randomUUID()}`, listingId, currentPlayer.id, safeBid]
 });
 const prevBidderId = listing.highest_bidder_id || listing.bidder_character_id;
 if (prevBidderId && Number(listing.current_bid || 0) > 0) {
 const refundAmt = Number(listing.current_bid);
 const onlinePrev = gameEngine.findPlayerById ? gameEngine.findPlayerById(prevBidderId) : Array.from(gameEngine.players.values()).find((p) => p.id === prevBidderId);
 if (onlinePrev) {
 await PersistenceManager.earnGold(onlinePrev, refundAmt, "market_bid_outbid");
 io.to(onlinePrev.socketId).emit("inventory_data", { items: onlinePrev.inventory, gold: onlinePrev.gold });
 io.to(onlinePrev.socketId).emit("self_stats", onlinePrev.toSelfStats());
 io.to(onlinePrev.socketId).emit("system_event", { category: "system", text: `💰 Seu lance de ${refundAmt} Coroas foi superado e devolvido automaticamente.` });
 } else {
 await db.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items)
 VALUES (?, ?, 'Casa de Leilões', 'Lance Superado', ?, ?, '[]')`,
 args: [`mail_ref_${crypto.randomUUID()}`, prevBidderId, `Seu lance de ${refundAmt} Coroas foi superado e devolvido.`, refundAmt]
 });
 }
 }
 await db.execute({
 sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
 VALUES (?, ?, ?, 'market_bid', ?, ?, ?, ?, ?)`,
 args: [`tx_mbid_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, -safeBid, listing.item_id, listing.qty, currentPlayer.gold, listingId]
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
```

// FILE: src/network/socketHandlers.js (L3202-L3250) [event: market_cancel]
```js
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
 await db.execute({ sql: "UPDATE market_listings SET status = 'active' WHERE id = ?", args: [listingId] });
 return socket.emit("system_event", { category: "system", text: "Inventário cheio! Libere espaço antes de cancelar o anúncio." });
 }
 currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
 await db.execute({
 sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, ref)
 VALUES (?, ?, ?, 'market_cancel', 0, ?, ?, ?)`,
 args: [`tx_mcan_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, listing.item_id, listing.qty, listingId]
 }).catch(() => {});
 socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
 socket.emit("system_event", { category: "system", text: "Anúncio cancelado! O item foi devolvido à sua mochila." });
 await emitMarketData();
 } catch (err) {
 console.error("[Market] Erro em market_cancel:", err.message);
 }
 });
 });
```

// FILE: src/network/socketHandlers.js (L4509-L4518) [event: arminho_heal]
```js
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
```

// FILE: src/network/socketHandlers.js (L4559-L4563) [event: arminho_collect_list]
```js
 socket.on("arminho_collect_list", async () => {
 if (!currentPlayer) return;
 const rs = await db.execute("SELECT id, title, description, map_id FROM game_quests WHERE id LIKE 'q_arminho_%' ORDER BY min_level ASC");
 socket.emit("arminho_collect_data", { quests: rs.rows || [] });
 });
```

// FILE: src/network/socketHandlers.js (L4890-L4893) [event: hattori_open]
```js
 socket.on("hattori_open", () => {
 if (!currentPlayer) return;
 socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
 });
```

// FILE: src/network/socketHandlers.js (L4895-L4913) [event: hattori_sell_weapon]
```js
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
```

// FILE: src/network/socketHandlers.js (L4915-L4936) [event: hattori_repair_weapon]
```js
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
```

// FILE: src/network/socketHandlers.js (L4938-L4974) [event: hattori_dismantle_weapon]
```js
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
 const addMatRes = await PersistenceManager.addItemToInventory(currentPlayer.id, chosenMat, qtyGain, currentPlayer.maxInventorySlots || 60, { skipLock: true });
 if (!addMatRes?.success) {
 await db.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
 VALUES (?, ?, 'Hattori', 'Materiais de Desmontagem (Alforje Cheio)', 'Seu alforje estava cheio. Os materiais da desmontagem foram enviados ao correio.', 0, ?, datetime('now', '+30 days'))`,
 args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify([{ itemId: chosenMat, qty: qtyGain }])]
 });
 }
 currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
 const matName = gameData.items.get(chosenMat)?.name || chosenMat;
 socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
 socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
 socket.emit("hattori_result", {
 ok: true,
 text: addMatRes?.success
 ? `⚒️ "${w.name}" desmontado! Recebeu ${qtyGain}x ${matName}.`
 : `⚒️ "${w.name}" desmontado! Alforje cheio: ${qtyGain}x ${matName} enviado ao Correio.`
 });
 });
 });
```

// FILE: src/network/socketHandlers.js (L4976-L5062) [event: hattori_upgrade_weapon]
```js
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
 if (!Array.isArray(materials) || materials.length > 20) {
 return socket.emit("hattori_result", { ok: false, text: "Limite máximo de 20 entradas de materiais por forja." });
 }
 const cat = getEquipForgeCategory(w);
 const mergedMats = new Map();
 for (const m of materials) {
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
 const spendRes = await PersistenceManager.spendGold(currentPlayer, tier.gold, "hattori_upgrade", { skipLock: true });
 if (!spendRes.ok) {
 return socket.emit("hattori_result", { ok: false, text: `Ouro insuficiente (${tier.gold} Coroas necessárias).` });
 }
 for (const { mid, reqQty } of rowsToConsume) {
 let rem = reqQty;
 const matchingRows = (currentPlayer.inventory || []).filter((i) => i.item_id === mid && Number(i.quantity || 0) > 0);
 for (const mr of matchingRows) {
 if (rem <= 0) break;
 const take = Math.min(rem, Number(mr.quantity || 0));
 let cRes;
 if (Number(mr.quantity) > take) {
 cRes = await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?", args: [take, mr.id, currentPlayer.id, take] });
 } else {
 cRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?", args: [mr.id, currentPlayer.id, take] });
 }
 if (Number(cRes.rowsAffected || 0) !== 1) return;
 rem -= take;
 }
 }
 await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});
 const roll = Math.random() * 100;
 const success = roll <= totalChance;
 if (success) {
 const nextLvl = curLvl + 1;
 await db.execute({ sql: "UPDATE inventory SET upgrade_level = ? WHERE id = ? AND character_id = ?", args: [nextLvl, w.id, currentPlayer.id] });
 w.upgrade_level = nextLvl;
 }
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
```

// FILE: src/network/socketHandlers.js (L5100-L5103) [event: arminho_lab_open]
```js
 socket.on("arminho_lab_open", () => {
 if (!currentPlayer) return;
 socket.emit("arminho_lab_data", buildArminhoPayload(currentPlayer));
 });
```

// FILE: src/network/socketHandlers.js (L5105-L5188) [event: arminho_lab_craft]
```js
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
 let cRes;
 if (Number(row.quantity) > take) {
 cRes = await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND character_id = ? AND quantity >= ?", args: [take, row.id, currentPlayer.id, take] });
 } else {
 cRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ? AND quantity >= ?", args: [row.id, currentPlayer.id, take] });
 }
 if (Number(cRes.rowsAffected || 0) !== 1) return;
 rem -= take;
 }
 }
 await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ? AND quantity <= 0", args: [currentPlayer.id] }).catch(() => {});
 const finalChance = somaPct >= recipe.costPct ? 100 : Math.min(99, Math.round((somaPct / recipe.costPct) * 100));
 const success = Math.random() * 100 <= finalChance;
 let resultMsg = "";
 if (success) {
 const now = Date.now();
 if (recipe.id === "elixir_elfico") {
 const addElixirRes = await PersistenceManager.addItemToInventory(currentPlayer.id, "elixir_elfico", 1, currentPlayer.maxInventorySlots || 60, { skipLock: true });
 if (addElixirRes?.success) {
 resultMsg = `🧪 Síntese perfeita (${finalChance}%)! Você recebeu 1x Elixir Élfico!`;
 } else {
 await db.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
 VALUES (?, ?, 'Laboratório do Arminho', 'Elixir Élfico (Alforje Cheio)', 'Seu alforje estava cheio. Seu Elixir Élfico foi enviado ao correio.', 0, ?, datetime('now', '+30 days'))`,
 args: [`mail_${crypto.randomUUID()}`, currentPlayer.id, JSON.stringify([{ itemId: "elixir_elfico", qty: 1 }])]
 });
 resultMsg = `🧪 Síntese perfeita (${finalChance}%)! Alforje cheio: 1x Elixir Élfico enviado ao Correio.`;
 }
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
 currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
 socket.emit("self_stats", currentPlayer.toSelfStats());
 socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
 socket.emit("arminho_lab_data", buildArminhoPayload(currentPlayer));
 socket.emit("arminho_lab_result", { ok: success, text: resultMsg });
 });
 });
```

