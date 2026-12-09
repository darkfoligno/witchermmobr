# 09 - CombatSystem, Monster e Núcleo do GameEngine (Part 4)

// FILE: src/game/GameEngine.js (L920-L997) [handlePlayerDeath]
```js
 handlePlayerDeath(player, killerName = "Inimigo", killerMonster = null) {
 this.onGaunterPlayerDeath(player);
 if (player.deathHandled) return;
 player.deathHandled = true;
 player.buffs?.delete("necro_antiheal");
 player.buffs?.delete("charm_ally_attack");
 if (killerMonster && killerMonster.healOnKillPct > 0 && killerMonster.intangibleUntil > Date.now()) {
 const healAmt = Math.round(killerMonster.maxHp * (killerMonster.healOnKillPct / 100));
 killerMonster.hp = Math.min(killerMonster.maxHp, killerMonster.hp + healAmt);
 killerMonster.healOnKillPct = 0;
 killerMonster.intangibleUntil = 0;
 killerMonster.latestShout = { text: `Alma colhida! +${healAmt} HP!`, time: Date.now() };
 }
 for (const mon of this.monsters.values()) {
 if (mon.mapId === player.mapId && mon.state !== "DEAD" && (mon.targetPlayerId === player.id || mon.damageContributors?.has(player.id))) {
 mon.combatDeathsCount = (mon.combatDeathsCount || 0) + 1;
 }
 }
 console.log(`[Combate] O jogador ${player.name} foi abatido por ${killerName}.`);
 const isDuelDeath = Boolean(player._inBaraoDuel);
 const lostExp = isDuelDeath ? 0 : player.applyDeathPenalty();
 const duelBet = Number(player._baraoBet || 0);
 if (isDuelDeath) {
 player._inBaraoDuel = false;
 player._baraoBet = 0;
 player._baraoCheated = false;
 const duelMonId = `barao_duel_${player.id}`;
 if (this.monsters.has(duelMonId)) {
 this.monsters.delete(duelMonId);
 this.io.to(player.socketId).emit("monster_despawned", { instanceId: duelMonId });
 }
 this.io.to(player.socketId).emit("barao_duel_ended", {
 outcome: "loss",
 bet: duelBet,
 text: `Ha! Parece que o velho bêbado ainda sabe bater forte! Você caiu no chão — nenhuma das ${duelBet} Coroas vai para o seu bolso hoje, bruxo!`
 });
 }
 player.flags = player.flags || {};
 player.flags.deaths_total = Number(player.flags.deaths_total || 0) + 1;
 player.flags.deaths_by_map = player.flags.deaths_by_map || {};
 player.flags.deaths_by_map[player.mapId] = Number(player.flags.deaths_by_map[player.mapId] || 0) + 1;
 if (killerName && killerName !== "Inimigo") {
 player.flags.deaths_by_monster = player.flags.deaths_by_monster || {};
 player.flags.deaths_by_monster[killerName] = Number(player.flags.deaths_by_monster[killerName] || 0) + 1;
 player.flags.last_boss_loss = killerName;
 }
 const killerMonCode = killerMonster?.template?.code || killerMonster?.code || null;
 if (killerMonCode) {
 const deathKey = `deaths_by_${killerMonCode}`;
 player.flags[deathKey] = Number(player.flags[deathKey] || 0) + 1;
 }
 player.markDirty?.("flags");
 PersistenceManager.savePlayer(player);
 this.io.to(player.socketId).emit("self_stats", player.toSelfStats());
 this.io.to(player.socketId).emit("player_died", {
 killer: killerName,
 message: "Você foi derrotado em combate.",
 lostExp,
 currentExp: player.exp,
 respawnSeconds: 5
 });
 this.io.to(player.socketId).emit("self_stats", player.toSelfStats());
 this.io.to(player.mapId).emit("combat_event", {
 type: "player_death",
 playerId: player.id,
 killer: killerName
 });
 setTimeout(() => {
 player.deathHandled = false;
 if (this.players.has(player.socketId)) {
 this.respawnPlayer(player);
 }
 }, 5000);
 }
```

// FILE: src/game/GameEngine.js (L2097-L2136) [checkWorldBossSpawns]
```js
 async checkWorldBossSpawns() {
 try {
 const now = Date.now();
 if (this.activeWorldBoss && now >= this.activeWorldBoss.expiresAt) {
 this.activeWorldBoss = null;
 }
 const brtNow = new Date(now - 3 * 3600 * 1000);
 const hh = String(brtNow.getUTCHours()).padStart(2, "0");
 const mm = String(brtNow.getUTCMinutes()).padStart(2, "0");
 const curHHMM = `${hh}:${mm}`;
 const todayKey = `${brtNow.getUTCFullYear()}-${String(brtNow.getUTCMonth() + 1).padStart(2, "0")}-${String(brtNow.getUTCDate()).padStart(2, "0")}`;
 const bossRes = await db.execute("SELECT * FROM world_bosses WHERE enabled = 1");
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
```

// FILE: src/game/GameEngine.js (L2519-L2692) [executeGmAction]
```js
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
```

// FILE: src/game/GameEngine.js (L1596-L1633) [addPlayer]
```js
 addPlayer(socketId, player) {
 this.players.set(socketId, player);
 if (player?.id) this.playersById.set(player.id, player);
 console.log(`[GameEngine] Jogador ${player.name} (${player.heroId}) online. Conectados: ${this.players.size}`);
 const grace = this.partyReconnectTimers?.get(player.id);
 if (grace) {
 clearTimeout(grace.timer);
 this.partyReconnectTimers.delete(player.id);
 const party = this.parties.get(grace.partyId);
 if (party && party.members.has(player.id)) {
 player.partyId = grace.partyId;
 const memberSnapshots = [];
 for (const memId of party.members) {
 for (const p of this.players.values()) {
 if (p.id === memId) {
 memberSnapshots.push({
 id: p.id, name: p.name, heroName: p.hero?.name || "Bruxo",
 level: p.level, hp: p.hp, maxHp: p.maxHp,
 energy: p.energy, maxEnergy: p.maxEnergy, isLeader: memId === party.leaderId
 });
 }
 }
 }
 for (const memId of party.members) {
 for (const p of this.players.values()) {
 if (p.id === memId) {
 this.io?.to(p.socketId).emit("party_update", memberSnapshots);
 if (p.id !== player.id) {
 this.io?.to(p.socketId).emit("system_event", { category: "system", text: `✅ ${player.name} reconectou-se ao grupo!` });
 }
 }
 }
 }
 }
 }
 return player;
 }
```

// FILE: src/game/GameEngine.js (L1635-L1725) [removePlayer]
```js
 async removePlayer(socketId) {
 const player = this.players.get(socketId);
 if (!player) return;
 await withPlayerLock(player.id, async () => {
 if (this.players.get(socketId) !== player) return;
 const duelMonId = `barao_duel_${player.id}`;
 if (this.monsters.has(duelMonId)) {
 this.monsters.delete(duelMonId);
 }
 player._inBaraoDuel = false;
 player._baraoBet = 0;
 player._baraoCheated = false;
 for (const monster of this.monsters.values()) {
 if (monster.targetPlayerId === player.id) {
 monster.targetPlayerId = null;
 monster.state = "RETURNING";
 monster.isMoving = true;
 }
 monster.damageContributors.delete(player.id);
 }
 if (player.partyId && this.parties.has(player.partyId)) {
 const partyId = player.partyId;
 const playerId = player.id;
 const playerName = player.name;
 const party = this.parties.get(partyId);
 if (this.partyReconnectTimers.has(playerId)) {
 clearTimeout(this.partyReconnectTimers.get(playerId).timer);
 }
 for (const memId of party.members) {
 if (memId === playerId) continue;
 for (const p of this.players.values()) {
 if (p.id === memId) {
 this.io.to(p.socketId).emit("system_event", { category: "system", text: `${playerName} desconectou (90s de carência para reconectar ao grupo).` });
 }
 }
 }
 const timer = setTimeout(() => {
 this.partyReconnectTimers.delete(playerId);
 for (const p of this.players.values()) {
 if (p.id === playerId) return;
 }
 const curParty = this.parties.get(partyId);
 if (!curParty) return;
 curParty.members.delete(playerId);
 if (curParty.members.size <= 1) {
 for (const remainingId of curParty.members) {
 for (const p of this.players.values()) {
 if (p.id === remainingId) {
 p.partyId = null;
 this.io.to(p.socketId).emit("party_update", []);
 this.io.to(p.socketId).emit("system_event", { category: "system", text: "O grupo foi desfeito após expirar a carência de reconexão." });
 }
 }
 }
 this.parties.delete(partyId);
 } else {
 if (curParty.leaderId === playerId) {
 curParty.leaderId = Array.from(curParty.members)[0];
 }
 const snap = this.buildPartySnapshot(curParty);
 for (const memId of curParty.members) {
 for (const p of this.players.values()) {
 if (p.id === memId) {
 this.io.to(p.socketId).emit("party_update", snap);
 this.io.to(p.socketId).emit("system_event", { category: "system", text: `${playerName} foi removido do grupo após 90s offline.` });
 }
 }
 }
 }
 }, 90000);
 this.partyReconnectTimers.set(playerId, { partyId, timer });
 }
 await PersistenceManager.savePlayer(player, { force: true }).catch((err) => {
 console.error(`[GameEngine] Erro ao salvar jogador ${player.name} no removePlayer:`, err.message);
 });
 this.players.delete(socketId);
 if (this.playersById.get(player.id) === player) {
 this.playersById.delete(player.id);
 }
 console.log(`[GameEngine] Jogador ${player.name} desconectado e persistido no Turso.`);
 this.io.to(player.mapId).emit("player_left", { id: player.id });
 });
 }
```

