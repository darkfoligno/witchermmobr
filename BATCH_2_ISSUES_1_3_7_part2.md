// FILE: src/network/socketHandlers.js (L3520-L3810)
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
