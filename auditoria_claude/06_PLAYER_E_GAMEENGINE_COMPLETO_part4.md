## src/game/GameEngine.js (Parte 3)
```js
 for (const row of bossRes.rows) {
 const jobKey = `world_boss:${row.id}`;
 const lastRunIso = this.schedulerLastRuns?.get(jobKey);
 const lastRunMs = lastRunIso ? Date.parse(lastRunIso) : 0;
 const fixedTime = String(row.fixed_time_brt || "").trim();
 if (fixedTime && /^\d{2}:\d{2}$/.test(fixedTime)) {
 if (curHHMM !== fixedTime) continue;
 const lastBrtDay = lastRunMs ? new Date(lastRunMs - 3 * 3600 * 1000).toISOString().slice(0, 10) : "";
 if (lastBrtDay === todayKey) continue;
 await this.triggerWorldBoss(row, { manual: false });
 continue;
 }
 const intervalMs = Math.max(1, Number(row.interval_min || 60)) * 60 * 1000;
 if (lastRunMs && (now - lastRunMs) < intervalMs) continue;
 const monInstance = this.monsters.get(`wb_${row.map_id || "kaermorhen"}_${row.id}`);
 if (!monInstance || monInstance.state === "DEAD") {
 await this.triggerWorldBoss(row, { manual: false });
 }
 }
 } catch (err) {
 console.error("[BossJob] Erro ao verificar chefes do mundo:", err.message);
 }
 }
 /**
 * Motor de Movimentação Autoritativa de NPCs (wander, patrol, look_at_player)
 */
 updateNpcs(dt) {
 if (!this.mapManager || !this.mapManager.npcs) return;
 const now = Date.now();
 for (const npc of this.mapManager.npcs.values()) {
 if (npc.behavior === "wander") {
 if (!npc.isMoving && now >= npc.nextMoveTime) {
 const angle = Math.random() * Math.PI * 2;
 const dist = 32 + Math.random() * (npc.wanderRadius - 32);
 const candX = Math.round(npc.baseX + Math.cos(angle) * dist);
 const candY = Math.round(npc.baseY + Math.sin(angle) * dist);
 if (!this.mapManager.isBlocked(npc.mapId, candX, candY)) {
 npc.targetX = candX;
 npc.targetY = candY;
 npc.isMoving = true;
 const dx = candX - npc.x;
 const dy = candY - npc.y;
 if (Math.abs(dx) > Math.abs(dy)) {
 npc.facing = dx > 0 ? "right" : "left";
 } else {
 npc.facing = dy > 0 ? "down" : "up";
 }
 }
 npc.nextMoveTime = now + 3000 + Math.random() * 4000;
 }
 if (npc.isMoving) {
 const dx = npc.targetX - npc.x;
 const dy = npc.targetY - npc.y;
 const dist = Math.hypot(dx, dy);
 const step = npc.moveSpeed * (dt / 1000);
 if (dist <= step || dist < 2) {
 npc.x = npc.targetX;
 npc.y = npc.targetY;
 npc.isMoving = false;
 } else {
 npc.x += (dx / dist) * step;
 npc.y += (dy / dist) * step;
 }
 if (now - (npc._lastBroadcast || 0) >= 120) {
 npc._lastBroadcast = now;
 this.io.to(npc.mapId).emit("npc_moved", {
 npcId: npc.id,
 x: Math.round(npc.x),
 y: Math.round(npc.y),
 facing: npc.facing,
 isMoving: npc.isMoving
 });
 }
 }
 } else if (npc.behavior === "look_at_player") {
 let closestDist = 96;
 let targetP = null;
 for (const p of this.players.values()) {
 if (p.mapId === npc.mapId) {
 const d = Math.hypot(p.x - npc.x, p.y - npc.y);
 if (d < closestDist) {
 closestDist = d;
 targetP = p;
 }
 }
 }
 if (targetP) {
 const dx = targetP.x - npc.x;
 const dy = targetP.y - npc.y;
 const newFacing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
 if (npc.facing !== newFacing) {
 npc.facing = newFacing;
 this.io.to(npc.mapId).emit("npc_moved", {
 npcId: npc.id,
 x: Math.round(npc.x),
 y: Math.round(npc.y),
 facing: npc.facing,
 isMoving: false
 });
 }
 }
 }
 }
 }
 checkBrasiliaScheduledEvents() {
 try {
 const now = new Date();
 const brDate = now.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
 const brTime = now.toLocaleTimeString("en-GB", {
 timeZone: "America/Sao_Paulo",
 hour: "2-digit",
 minute: "2-digit",
 hour12: false
 });
 const brStamp = `${brDate} ${brTime}`;
 if (this.lastScheduledMinute === brStamp) return;
 this.lastScheduledMinute = brStamp;
 for (const [mapId, mapInfo] of this.mapManager.maps.entries()) {
 const events = mapInfo.data?.events;
 if (!Array.isArray(events)) continue;
 for (const ev of events) {
 if (ev.trigger === "AUTO_SCHEDULE_TIME" || ev.triggerType === "time") {
 const scheduleTarget = ev.triggerConfig?.scheduleTime || ev.triggerConfig?.param || ev.scheduleTime || ev.time;
 if (scheduleTarget && scheduleTarget.trim() === brTime) {
 const jobKey = `schedule_time:${mapId}:${ev.id || ev.name}`;
 if (this.schedulerLastRuns?.get(jobKey) === brStamp) continue;
 this._persistSchedulerRun(jobKey, brStamp, { mapId, event: ev.name });
 console.log(`<texto>`);
 this.executeEventActionsServerSide(ev, null, mapId);
 }
 }
 }
 }
 } catch (err) {
 console.error("[Scheduler] Erro ao verificar eventos agendados de Brasília:", err.message);
 }
 }
 /**
 * Executa ações de eventos autoritativas no servidor (Fase 3.6 - Item A:
 * inclui teleport/TRANSFER_PLAYER, give_item/MMO_GIVE_ITEM, set_variable/CONTROL_VARIABLES,
 * open_shop, play_fx, show_dialog, give_reward, spawn_monster e toggle_switch sob withPlayerLock).
 */
 async executeEventActionsServerSide(ev, triggerPlayer, mapId) {
 if (!ev) return { ok: false, executed: [] };
 const runBody = async () => {
 const executed = [];
 const actions = ev.thenActions || ev.commands || [];
 for (const act of actions) {
 const type = act.type || act.code;
 if (type === "show_dialog" || type === "SHOW_TEXT") {
 const text = act.text || `[Evento] ${ev.name} foi disparado!`;
 const speaker = act.speaker || "Continente";
 this.io.to(mapId).emit("system_event", {
 category: "announcement",
 text: `[${speaker}]: ${text}`
 });
 executed.push("show_dialog");
 } else if (type === "teleport" || type === "TRANSFER_PLAYER") {
 if (!triggerPlayer || triggerPlayer.isDead) continue;
 const destMapId = String(act.mapId || act.targetMapId || mapId);
 const destMap = this.mapManager.getMap(destMapId);
 if (!destMap) {
 this.io.to(triggerPlayer.socketId).emit("system_event", { category: "system", text: "Destino de teleporte indisponível." });
 continue;
 }
 if (destMap.isTestOnly && !triggerPlayer.isAdmin) {
 this.io.to(triggerPlayer.socketId).emit("system_event", { category: "system", text: "Este mapa é restrito a administradores." });
 continue;
 }
 const combatLogMs = Number(this.combatLogSeconds || 10) * 1000;
 const inCombat = !act.forced && (Date.now() - (triggerPlayer.lastCombatTime || 0)) < Math.min(8000, combatLogMs);
 if (inCombat) {
 this.io.to(triggerPlayer.socketId).emit("system_event", { category: "combat", text: "⚔️ Você não pode usar este teleporte durante o combate!" });
 continue;
 }
 const rawX = act.x !== undefined ? (Number(act.x) > 100 ? Number(act.x) : Number(act.x) * 32 + 16) : (destMap.spawnX || 400);
 const rawY = act.y !== undefined ? (Number(act.y) > 100 ? Number(act.y) : Number(act.y) * 32 + 16) : (destMap.spawnY || 400);
 const safe = this.mapManager.findNearestWalkable(destMapId, rawX, rawY, 20);
 const sock = this.io?.sockets?.sockets?.get(triggerPlayer.socketId);
 if (sock && triggerPlayer.mapId !== destMapId) {
 sock.leave(triggerPlayer.mapId);
 sock.join(destMapId);
 }
 triggerPlayer.mapId = destMapId;
 triggerPlayer.x = safe.x;
 triggerPlayer.y = safe.y;
 triggerPlayer.spawnProtectionUntil = Date.now() + 2500;
 if (typeof triggerPlayer.resetMovementBudget === "function") triggerPlayer.resetMovementBudget();
 this.io.to(triggerPlayer.socketId).emit("change_map", {
 mapId: destMapId,
 spawnX: safe.x,
 spawnY: safe.y,
 map: { id: destMap.id, name: destMap.name, version: destMap.version, ...destMap.data }
 });
 executed.push("teleport");
 } else if (type === "give_item" || type === "MMO_GIVE_ITEM") {
 if (!triggerPlayer) continue;
 const itemId = String(act.itemId || act.item_id || "");
 const qty = Math.floor(Number(act.qty ?? act.quantity ?? 1));
 const itemDef = gameData.items?.get(itemId);
 if (!itemDef || itemDef.status === "unimplemented") {
 this.io.to(triggerPlayer.socketId).emit("system_event", { category: "system", text: "Item de evento indisponível." });
 continue;
 }
 if (!Number.isInteger(qty) || qty < 1 || qty > 999) continue;
 const addRes = await PersistenceManager.addItemToInventory(triggerPlayer.id, itemId, qty, triggerPlayer.maxInventorySlots || 60);
 if (addRes.success) {
 triggerPlayer.inventory = await PersistenceManager.getInventory(triggerPlayer.id);
 this.io.to(triggerPlayer.socketId).emit("inventory_data", { items: triggerPlayer.inventory, gold: triggerPlayer.gold });
 this.io.to(triggerPlayer.socketId).emit("system_event", { category: "system", text: `🎁 Você recebeu ${qty}x ${itemDef.name}!` });
 } else {
 const mailId = `mail_ev_${crypto.randomUUID()}`;
 await db.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
 VALUES (?, ?, 'Evento do Continente', ?, 'Seu alforje estava cheio. Resgate seu item aqui!', 0, ?, datetime('now', '+30 days'))`,
 args: [mailId, triggerPlayer.id, `Recompensa: ${itemDef.name}`, JSON.stringify([{ itemId, qty }])]
 });
 this.io.to(triggerPlayer.socketId).emit("system_event", { category: "system", text: `📬 Alforje cheio! ${qty}x ${itemDef.name} enviado ao seu Correio.` });
 }
 await PersistenceManager.logAuditTransaction({
 characterId: triggerPlayer.id,
 userId: triggerPlayer.userId,
 type: "event_give_item",
 goldDelta: 0,
 itemId,
 qtyDelta: qty,
 balanceAfter: triggerPlayer.gold,
 ref: ev.id || ev.name || "event"
 });
 executed.push("give_item");
 } else if (type === "give_reward" || type === "MMO_GIVE_REWARD") {
 const gold = Number(act.gold) || 0;
 const exp = Number(act.exp) || 0;
 const recipients = triggerPlayer ? [triggerPlayer] : Array.from(this.players.values()).filter(p => p.mapId === mapId);
 for (const p of recipients) {
 if (gold > 0) {
 await PersistenceManager.earnGold(p, gold, "event_give_reward");
 await PersistenceManager.logAuditTransaction({
 characterId: p.id,
 userId: p.userId,
 type: "event_give_reward",
 goldDelta: gold,
 balanceAfter: p.gold,
 ref: ev.id || ev.name || "event"
 });
 this.io.to(p.socketId).emit("gold_gained", { amount: gold });
 }
 if (exp > 0) {
 p.exp = (p.exp || 0) + exp;
 await db.execute({ sql: "UPDATE characters SET experience = experience + ? WHERE id = ?", args: [exp, p.id] });
 this.io.to(p.socketId).emit("exp_gained", { amount: exp, level: p.level });
 }
 this.io.to(p.socketId).emit("system_event", { category: "reward", text: `+${gold} Coroas e +${exp} EXP recebidos pelo evento "${ev.name}"!` });
 }
 executed.push("give_reward");
 } else if (type === "open_shop" || type === "OPEN_SHOP") {
 if (triggerPlayer) {
 this.io.to(triggerPlayer.socketId).emit("open_shop_ui", { npcId: act.npcId || act.shopId || null });
 }
 executed.push("open_shop");
 } else if (type === "spawn_monster" || type === "MMO_SPAWN_MONSTER") {
 const monCode = act.monsterId || "afogador";
 const count = Math.min(10, Math.max(1, Number(act.count) || 1));
 const template = gameData.monsters.get(monCode);
 if (template) {
 const map = this.mapManager.getMap(mapId);
 const bx = (ev.x ? ev.x * 32 + 16 : (map?.spawnX || 600));
 const by = (ev.y ? ev.y * 32 + 16 : (map?.spawnY || 600));
 for (let i = 0; i < count; i++) {
 const instId = `spawn_ev_${Date.now()}_${i}`;
 const monster = new Monster(instId, monCode, bx + (i * 20), by + (i * 20), mapId, template, this.mapManager);
 this.monsters.set(instId, monster);
 }
 this.io.to(mapId).emit("system_event", { category: "combat", text: `⚠️ ${count}x ${template.name} invocado(s) pelo evento "${ev.name}"!` });
 }
 executed.push("spawn_monster");
 } else if (type === "toggle_switch" || type === "CONTROL_SWITCHES") {
 const sId = Math.max(1, Math.min(100, Math.floor(Number(act.switchId) || 1)));
 const sVal = (act.state === "ON" || act.value === 1 || act.value === true) ? 1 : 0;
 const sScope = act.scope || "player";
 if (sScope === "global" || !triggerPlayer) {
 await db.execute({
 sql: "INSERT INTO game_switches (id, name, value, updated_at) VALUES (?, 'Switch_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
 args: [sId, sId, sVal, sVal]
 });
 } else {
 await db.execute({
 sql: "INSERT INTO character_switches (character_id, switch_id, is_active, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, switch_id) DO UPDATE SET is_active = ?, updated_at = CURRENT_TIMESTAMP",
 args: [triggerPlayer.id, sId, sVal, sVal]
 });
 }
 executed.push("toggle_switch");
 } else if (type === "set_variable" || type === "CONTROL_VARIABLES") {
 const vId = Math.max(1, Math.min(100, Math.floor(Number(act.variableId ?? act.varId) || 1)));
 const op = String(act.operation || act.op || "set").toLowerCase();
 const numVal = Number(act.value ?? act.delta ?? 0);
 if (!Number.isFinite(numVal) || Math.abs(numVal) > 1e9) continue;
 const vScope = act.scope || "player";
 if (vScope === "global" || !triggerPlayer) {
 if (op === "add") {
 await db.execute({
 sql: "INSERT INTO game_variables (id, name, value, updated_at) VALUES (?, 'Var_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = value + ?, updated_at = CURRENT_TIMESTAMP",
 args: [vId, vId, numVal, numVal]
 });
 } else if (op === "sub") {
 await db.execute({
 sql: "INSERT INTO game_variables (id, name, value, updated_at) VALUES (?, 'Var_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = value - ?, updated_at = CURRENT_TIMESTAMP",
 args: [vId, vId, -numVal, numVal]
 });
 } else {
 await db.execute({
 sql: "INSERT INTO game_variables (id, name, value, updated_at) VALUES (?, 'Var_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
 args: [vId, vId, numVal, numVal]
 });
 }
 } else {
 if (op === "add") {
 await db.execute({
 sql: "INSERT INTO character_variables (character_id, variable_id, value, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = value + ?, updated_at = CURRENT_TIMESTAMP",
 args: [triggerPlayer.id, vId, numVal, numVal]
 });
 } else if (op === "sub") {
 await db.execute({
 sql: "INSERT INTO character_variables (character_id, variable_id, value, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = value - ?, updated_at = CURRENT_TIMESTAMP",
 args: [triggerPlayer.id, vId, -numVal, numVal]
 });
 } else {
 await db.execute({
 sql: "INSERT INTO character_variables (character_id, variable_id, value, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
 args: [triggerPlayer.id, vId, numVal, numVal]
 });
 }
 }
 executed.push("set_variable");
 } else if (type === "play_fx" || type === "PLAY_FX") {
 const fxX = ev.x ? ev.x * 32 + 16 : (triggerPlayer?.x || 400);
 const fxY = ev.y ? ev.y * 32 + 16 : (triggerPlayer?.y || 400);
 this.io.to(mapId).emit("play_vfx", { anim: act.fx || act.anim || "anim_slash", x: fxX, y: fxY });
 executed.push("play_fx");
 }
 }
 return { ok: true, executed };
 };
 try {
 return triggerPlayer ? await withPlayerLock(triggerPlayer.id, runBody) : await runBody();
 } catch (err) {
 console.error("[EventEngine] Erro ao executar ações no servidor:", err.message);
 return { ok: false, error: err.message, executed: [] };
 }
 }
 getOnlinePlayersSummary() {
 const out = [];
 for (const p of this.players.values()) {
 out.push({
 id: p.id,
 userId: p.userId,
 name: p.name,
 heroId: p.heroId,
 level: p.level,
 mapId: p.mapId,
 x: Math.round(p.x),
 y: Math.round(p.y),
 hp: Math.round(p.hp),
 maxHp: p.maxHp,
 gold: Number(p.gold || 0),
 isAdmin: !!p.isAdmin,
 gmGodMode: !!p.gmGodMode,
 gmInvisible: !!p.gmInvisible
 });
 }
 return out;
 }
 async executeGmAction({ actor, command, params = {}, ip = "127.0.0.1" }) {
 const cmd = String(command || "").trim().toLowerCase();
 if (!actor || actor.isAdmin !== true) {
 const logId = `sec_gm_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
 await db.execute({
 sql: `INSERT INTO security_logs (id, user_id, character_id, event_type, details, ip_address)
 VALUES (?, ?, ?, 'GM_UNAUTHORIZED', ?, ?)`,
 args: [logId, actor?.userId || null, actor?.characterId || null, `Tentativa não autorizada de comando GM: ${cmd}`, ip]
 }).catch(() => {});
 return { ok: false, status: 403, error: "Acesso negado: ferramenta exclusiva para GM (is_admin)." };
 }
 const findTargetPlayer = (targetKey) => {
 if (!targetKey) return null;
 const needle = String(targetKey).trim().toLowerCase();
 for (const p of this.players.values()) {
 if (String(p.id).toLowerCase() === needle || String(p.name || "").toLowerCase() === needle) {
 return p;
 }
 }
 return null;
 };
 let result = { ok: false, error: `Comando GM desconhecido: ${cmd}` };
 let targetLabel = String(params.target || params.mapId || cmd).slice(0, 120);
 try {
 if (cmd === "announce") {
 const message = String(params.message || "").trim().slice(0, 300);
 if (!message) return { ok: false, status: 400, error: "Mensagem de anúncio obrigatória." };
 this.io?.emit("chat_message", {
 sender: "[GM ANÚNCIO]",
 text: message,
 channel: "system",
 time: new Date().toLocaleTimeString()
 });
 targetLabel = "all_players";
 result = { ok: true, message: `Anúncio enviado: "${message}"` };
 } else if (cmd === "heal") {
 const target = findTargetPlayer(params.target || actor.characterId);
 if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
 target.isDead = false;
 target.hp = target.maxHp;
 target.energy = target.maxEnergy;
 target.markDirty?.("stats");
 this.io?.to(target.socketId).emit("system_event", { category: "system", text: "✨ Um GM restaurou completamente sua vida e vigor!" });
 targetLabel = target.id;
 result = { ok: true, message: `${target.name} curado para ${target.hp}/${target.maxHp} HP.` };
 } else if (cmd === "god") {
 const target = findTargetPlayer(params.target || actor.characterId);
 if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
 target.gmGodMode = params.enabled !== undefined ? Boolean(params.enabled) : !target.gmGodMode;
 targetLabel = target.id;
 result = { ok: true, gmGodMode: target.gmGodMode, message: `Modo God de ${target.name}: ${target.gmGodMode ? "ATIVO" : "DESATIVADO"}.` };
 } else if (cmd === "invis") {
 const target = findTargetPlayer(params.target || actor.characterId);
 if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
 target.gmInvisible = params.enabled !== undefined ? Boolean(params.enabled) : !target.gmInvisible;
 targetLabel = target.id;
 result = { ok: true, gmInvisible: target.gmInvisible, message: `Invisibilidade GM de ${target.name}: ${target.gmInvisible ? "ATIVA" : "DESATIVADA"}.` };
 } else if (cmd === "give_gold") {
 const target = findTargetPlayer(params.target || actor.characterId);
 if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
 const amount = Math.trunc(Number(params.amount));
 if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 1000000) {
 return { ok: false, status: 400, error: "Quantidade de ouro inválida (-1.000.000 a +1.000.000)." };
 }
 await withPlayerLock(target.id, async () => {
 if (amount > 0) {
 await PersistenceManager.earnGold(target, amount, "gm_give_gold", { skipLock: true });
 } else {
 await PersistenceManager.spendGold(target, Math.abs(amount), "gm_give_gold", { skipLock: true });
 }
 await db.execute({
 sql: `INSERT INTO audit_transactions (id, actor_char_id, target_char_id, action, gold_delta, details)
 VALUES (?, ?, ?, 'gm_give_gold', ?, ?)`,
 args: [`tx_gm_${crypto.randomUUID()}`, actor.characterId || actor.username || "gm", target.id, amount, JSON.stringify({ by: actor.username || "gm" })]
 }).catch(() => {});
 this.io?.to(target.socketId).emit("inventory_data", { items: target.inventory || [], gold: target.gold });
 });
 targetLabel = target.id;
 result = { ok: true, gold: target.gold, message: `${amount > 0 ? "+" : ""}${amount} ouro aplicado a ${target.name} (total: ${target.gold}).` };
 } else if (cmd === "give_item") {
 const target = findTargetPlayer(params.target || actor.characterId);
 if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
 const itemId = String(params.itemId || "").trim();
 const qty = Math.max(1, Math.min(999, Math.trunc(Number(params.qty || 1))));
 const itemDef = gameData.itemsById?.get(itemId) || gameData.itemsByCode?.get(itemId);
 if (!itemDef) return { ok: false, status: 404, error: `Item '${itemId}' não encontrado.` };
 await withPlayerLock(target.id, async () => {
 await PersistenceManager.addItemToInventory(target.id, itemDef.id, qty, target.maxInventorySlots || 60, { skipLock: true });
 target.inventory = await PersistenceManager.getInventory(target.id);
 await db.execute({
 sql: `INSERT INTO audit_transactions (id, actor_char_id, target_char_id, action, item_id, qty, details)
 VALUES (?, ?, ?, 'gm_give_item', ?, ?, ?)`,
 args: [`tx_gm_${crypto.randomUUID()}`, actor.characterId || actor.username || "gm", target.id, itemDef.id, qty, JSON.stringify({ by: actor.username || "gm" })]
 }).catch(() => {});
 this.io?.to(target.socketId).emit("inventory_data", { items: target.inventory, gold: target.gold });
 });
 targetLabel = target.id;
 result = { ok: true, message: `${qty}x [${itemDef.name}] entregue a ${target.name}.` };
 } else if (cmd === "teleport") {
 const target = findTargetPlayer(params.target || actor.characterId);
 if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
 const destMapId = String(params.mapId || target.mapId).trim();
 const destMap = this.mapManager.getMap(destMapId);
 if (!destMap) return { ok: false, status: 404, error: `Mapa '${destMapId}' não encontrado.` };
 const rawX = Number.isFinite(Number(params.x)) ? Number(params.x) : (destMap.spawnX || 400);
 const rawY = Number.isFinite(Number(params.y)) ? Number(params.y) : (destMap.spawnY || 400);
 const safePos = this.mapManager.findNearestWalkable(destMapId, rawX, rawY) || { x: rawX, y: rawY };
 await withPlayerLock(target.id, async () => {
 const oldMap = target.mapId;
 const sock = this.io?.sockets?.sockets?.get(target.socketId);
 if (sock && oldMap !== destMapId) {
 sock.leave(oldMap);
 sock.to(oldMap).emit("player_left", target.id);
 sock.join(destMapId);
 }
 target.mapId = destMapId;
 target.x = safePos.x;
 target.y = safePos.y;
 target.spawnProtectionUntil = Date.now() + 3000;
 target.markDirty?.("position");
 if (sock) {
 sock.emit("fast_travel_success", {
 player: target.toSnapshot(),
 map: { id: destMap.id, name: destMap.name, version: destMap.version, ...destMap.data }
 });
 }
 });
 targetLabel = target.id;
 result = { ok: true, mapId: destMapId, x: safePos.x, y: safePos.y, message: `${target.name} teletransportado para ${destMap.name} (${safePos.x}, ${safePos.y}).` };
 } else if (cmd === "spawn_monster") {
 const monsterId = String(params.monsterId || "").trim();
 const mapId = String(params.mapId || "pomarbranco").trim();
 const tpl = gameData.monstersById?.get(monsterId) || gameData.monstersByCode?.get(monsterId);
 const mapObj = this.mapManager.getMap(mapId);
 if (!tpl) return { ok: false, status: 404, error: `Monstro '${monsterId}' não encontrado.` };
 if (!mapObj) return { ok: false, status: 404, error: `Mapa '${mapId}' não encontrado.` };
 const x = Number.isFinite(Number(params.x)) ? Number(params.x) : (mapObj.spawnX || 500);
 const y = Number.isFinite(Number(params.y)) ? Number(params.y) : (mapObj.spawnY || 500);
 const spawned = this.mapManager.spawnDynamicMonster
 ? this.mapManager.spawnDynamicMonster(mapId, tpl, x, y)
 : null;
 targetLabel = `${mapId}:${tpl.id}`;
 result = { ok: true, monsterId: tpl.id, mapId, x, y, spawnedId: spawned?.id || null, message: `Monstro [${tpl.name}] invocado em ${mapObj.name} (${x}, ${y}).` };
 } else if (cmd === "kick") {
 const target = findTargetPlayer(params.target);
 if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
 const reason = String(params.reason || "Desconectado por um Game Master.").slice(0, 200);
 await PersistenceManager.savePlayer(target, { force: true });
 const sock = this.io?.sockets?.sockets?.get(target.socketId);
 if (sock) {
 sock.emit("kicked", { reason });
 sock.disconnect(true);
 }
 targetLabel = target.id;
 result = { ok: true, message: `${target.name} desconectado (${reason}).` };
 }
 } catch (err) {
 return { ok: false, status: 500, error: err.message };
 }
 if (result.ok) {
 const audId = `aud_gm_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
 const detailsStr = JSON.stringify({ command: cmd, params, message: result.message }).slice(0, 2000);
 await db.execute({
 sql: `INSERT INTO admin_audit_log (id, admin_user_id, action, target, details, ip)
 VALUES (?, ?, ?, ?, ?, ?)`,
 args: [audId, String(actor.username || actor.userId || "admin_key"), `GM:${cmd}`, targetLabel, detailsStr, ip]
 }).catch(() => {});
 }
 return result;
 }
 hasClearedMapMonsters(player, mapId) {
 if (!player || !mapId) return false;
 const mapTemplates = new Set();
 for (const mon of this.monsters.values()) {
 if (mon.mapId === mapId && !mon.isTemporarySummon && !mon.isBoss) {
 mapTemplates.add(mon.templateId);
 }
 }
 if (mapTemplates.size === 0) return false;
 const candidates = [player];
 if (player.partyId && this.parties.has(player.partyId)) {
 const party = this.parties.get(player.partyId);
 for (const p of this.players.values()) {
 if (p.id !== player.id && party.members.has(p.id)) candidates.push(p);
 }
 }
 for (const p of candidates) {
 const killed = p.killedTemplatesByMap?.get(mapId);
 if (killed && Array.from(mapTemplates).every((tid) => killed.has(tid))) {
 return true;
 }
 }
 return false;
 }
 spawnTemporarySummon(summoner, act = {}) {
 if (!summoner) return;
 const now = Date.now();
 for (const sid of Array.from(summoner.activeSummonIds || [])) {
 const ex = this.monsters.get(sid);
 if (!ex || ex.state === "DEAD") summoner.activeSummonIds.delete(sid);
 }
 const maxActive = Number(act.maxActive) || (act.templateId ? 6 : 2);
 const count = Math.min(Number(act.count) || 1, Math.max(0, maxActive - summoner.activeSummonIds.size));
 if (count <= 0) return;
 const durationMs = (Number(act.durationSec) || 30) * 1000;
 const defaultBossPool = ["ekkmimu", "liche", "jennybosque", "cocatriz", "demonio", "sucubo", "bruxasepulcral", "golem"];
 const pool = Array.isArray(act.bossPool) && act.bossPool.length > 0 ? act.bossPool : defaultBossPool;
 for (let i = 0; i < count; i++) {
 const tplKey = act.templateId || pool[Math.floor(Math.random() * pool.length)];
 const tpl = gameData.monsters.get(tplKey) || gameData.monsters.get("lobo");
 if (!tpl) continue;
 const angle = (Math.PI * 2 * i) / Math.max(1, count) + Math.random() * 0.5;
 const rawX = Math.round(summoner.x + Math.cos(angle) * 58);
 const rawY = Math.round(summoner.y + Math.sin(angle) * 58);
 const pos = this.mapManager ? this.mapManager.findNearestWalkable(summoner.mapId, rawX, rawY, 6) : { x: rawX, y: rawY };
 const instId = `summon_${summoner.instanceId}_${now}_${i}`;
 const m = new Monster(instId, tpl.id || tplKey, pos.x, pos.y, summoner.mapId, tpl, this.mapManager, {
 isTemporarySummon: true,
 summonExpiresAt: now + durationMs,
 gameEngine: this
 });
 m.targetPlayerId = summoner.targetPlayerId;
 m.state = m.targetPlayerId ? "CHASE" : "IDLE";
 this.monsters.set(instId, m);
 summoner.activeSummonIds.add(instId);
 }
 }
 cleanupBossMinionsAndClones(boss) {
 if (!boss) return;
 for (const sid of Array.from(boss.activeSummonIds || [])) {
 this.monsters.delete(sid);
 }
 boss.activeSummonIds?.clear?.();
 for (const [mid, m] of this.monsters.entries()) {
 if (m.parentBossId === boss.instanceId) {
 this.monsters.delete(mid);
 }
 }
 }
 onBossReset(boss) {
 if (!boss) return;
 this.cleanupBossMinionsAndClones(boss);
 for (const p of this.players.values()) {
 if (p.buffs?.get("necro_antiheal")?.sourceMonsterId === boss.instanceId) {
 p.buffs.delete("necro_antiheal");
 }
 }
 }
 spawnBossClone(boss, act = {}) {
 if (!boss || boss.isTemporarySummon) return;
 let activeClones = 0;
 for (const m of this.monsters.values()) {
 if (m.parentBossId === boss.instanceId && m.state !== "DEAD") activeClones++;
 }
 if (activeClones >= 2) return;
 const cfg = boss.specialBehaviors?.cloneMechanic || {};
 const splitHp = act.splitHp ?? cfg.splitHp ?? false;
 const wrongCloneHeals = act.wrongCloneHeals ?? cfg.wrongCloneHeals ?? false;
 const now = Date.now();
 const angle = Math.random() * Math.PI * 2;
 const rawX = Math.round(boss.x + Math.cos(angle) * 64);
 const rawY = Math.round(boss.y + Math.sin(angle) * 64);
 const pos = this.mapManager ? this.mapManager.findNearestWalkable(boss.mapId, rawX, rawY, 6) : { x: rawX, y: rawY };
 const instId = `clone_${boss.instanceId}_${now}`;
 const clone = new Monster(instId, boss.templateId, pos.x, pos.y, boss.mapId, boss.template, this.mapManager, {
 isTemporarySummon: true,
 summonExpiresAt: now + ((Number(act.durationSec) || 25) * 1000),
 isWrongClone: Boolean(wrongCloneHeals),
 parentBossId: boss.instanceId,
 gameEngine: this
 });
 if (splitHp) {
 const halfHp = Math.max(10, Math.round(boss.hp / 2));
 boss.hp = halfHp;
 clone.hp = halfHp;
 clone.maxHp = boss.maxHp;
 } else {
 clone.hp = Math.max(10, Math.round(boss.maxHp * 0.35));
 }
 clone.targetPlayerId = boss.targetPlayerId;
 clone.state = clone.targetPlayerId ? "CHASE" : "IDLE";
 this.monsters.set(instId, clone);
 }
 async forcePlayerHeroSwitch(player, sourceMonster) {
 if (!player || !player.userId) return;
 try {
 const res = await db.execute({
 sql: "SELECT * FROM characters WHERE user_id = ? AND hero_id != ? ORDER BY RANDOM() LIMIT 1",
 args: [player.userId, player.heroId]
 });
 if (!res.rows || res.rows.length === 0) return;
 const charRow = res.rows[0];
 const newHeroId = charRow.hero_id;
 const oldId = player.id;
 player.id = charRow.id;
 this.playersById.delete(oldId);
 this.playersById.set(player.id, player);
 player.switchHero(newHeroId, charRow);
 player.lastHeroSwitch = Date.now() + 10000;
 player.inventory = await PersistenceManager.getInventory(player.id);
 player.recalculateStats();
 const heroSkills = gameData.getSkillsForHero(newHeroId);
 const sock = this.io?.sockets?.sockets?.get(player.socketId);
 if (sock) {
 sock.emit("switch_hero_success", {
 player: player.toSnapshot(),
 skills: heroSkills,
 inventory: player.inventory,
 cooldownMs: 20000,
 forcedBy: sourceMonster?.template?.name || "Hipnose"
 });
 }
 this.io?.to(player.mapId).emit("player_hero_switched", {
 id: player.id,
 oldId,
 socketId: player.socketId,
 userId: player.userId,
 heroId: player.heroId,
 heroName: player.hero?.name || newHeroId,
 spriteKey: player.hero?.sprite_key || newHeroId,
 name: player.name,
 level: player.level,
 x: player.x,
 y: player.y,
 facing: player.facing
 });
 } catch {}
 }
}
```
