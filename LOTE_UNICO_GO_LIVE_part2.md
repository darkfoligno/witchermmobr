## 2. `src/network/socketHandlers.js` — `safeOn`, `join_game`, `disconnect`, `switch_hero_in_game` e `market_buyout`
```js
// FILE: src/network/socketHandlers.js (L184-L219)
 const safeHandler = (eventName, handler) => async (...args) => {
 try {
 if (currentPlayer && eventName !== "ping" && eventName !== "disconnect") {
 currentPlayer.lastActivityAt = Date.now();
 }
 if (args.length > 0 && args[0] !== undefined && args[0] !== null) {
 const payloadStr = typeof args[0] === "string" ? args[0] : JSON.stringify(args[0]);
 if (payloadStr && payloadStr.length > 16384) {
 return socket.emit("system_event", { category: "system", text: "Payload excedeu o tamanho máximo permitido." });
 }
 }
 await handler(...args);
 } catch (err) {
 console.error(`[SOCKET ERR] ${eventName} (ip=${clientIp}):`, err);
 socket.emit("toast", { type: "error", text: "Erro interno ao processar ação." });
 }
 };
 const safeOn = (event, fn) => rawOn(event, safeHandler(event, async (payload = {}, ...rest) => fn(payload ?? {}, ...rest)));
 const rawOn = socket.on.bind(socket);
 socket.on = (eventName, handler) => safeOn(eventName, handler);
 const enforceLimit = (action, maxPerSocket, maxPerIp, windowMs, errorEvent = "system_event") => {
 const okSock = checkRateLimit(socketRateBuckets, action, maxPerSocket, windowMs);
 const okIp = checkRateLimit(ipRateBuckets, `${action}:${clientIp}`, maxPerIp, windowMs);
 if (!okSock || !okIp) {
 if (errorEvent === "auth_error") {
 socket.emit("auth_error", "Muitas requisições em pouco tempo. Aguarde alguns segundos.");
 } else {
 socket.emit("system_event", { category: "system", text: "Muitas ações em pouco tempo. Aguarde um instante." });
 }
 return false;
 }
 return true;
 };

// FILE: src/network/socketHandlers.js (L325-L741)
 socket.on("join_game", async (payload = {}) => {
 try {
 const { token, heroId, charName } = payload;
 let authPayload = token ? await AuthManager.verifySession(token) : null;
 if (!authPayload && authenticatedUser?.userId) {
 const checkRes = await db.execute({
 sql: "SELECT id, username, is_admin, is_banned, token_version FROM users WHERE id = ? LIMIT 1",
 args: [authenticatedUser.userId]
 });
 const u = checkRes.rows[0];
 if (u && !u.is_banned && Number(u.token_version || 1) === Number(authenticatedUser.tokenVersion || 1)) {
 authPayload = { userId: u.id, username: u.username, isAdmin: !!u.is_admin, tokenVersion: Number(u.token_version || 1) };
 }
 }
 if (!authPayload || !authPayload.userId) {
 return socket.emit("join_error", "Sessão inválida, revogada ou conta banida. Faça login novamente.");
 }
 authenticatedUser = authPayload;
 socket.data.userId = authPayload.userId;
 const hero = gameData.heroes.get(heroId);
 if (!hero) {
 return socket.emit("join_error", "Herói inválido! Selecione uma das lendas do universo The Witcher.");
 }
 const finalUserId = authPayload.userId;
 const normHeroId = String(heroId || "").toLowerCase();
 if (!authPayload.isAdmin && LOCKED_GWENT_HEROES.has(normHeroId)) {
 const unlockedSet = await getUnlockedGwentHeroesForUser(finalUserId);
 if (!unlockedSet.has(normHeroId)) {
 return socket.emit("join_error", `🔒 ${hero.name} está bloqueado! Desbloqueie trocando cartas de Gwent com Gaunter O'Dimm.`);
 }
 }
 const charId = `char_${finalUserId}_${heroId}`;
 const trainRes = await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [finalUserId] });
 const inActiveTraining = (trainRes.rows || []).some((r) => {
 try {
 const fl = JSON.parse(r.flags || "{}");
 return fl.crach_training && fl.crach_training.heroId === heroId && Date.now() < Number(fl.crach_training.endsAt || 0);
 } catch { return false; }
 });
 if (inActiveTraining) {
 return socket.emit("join_error", `Este herói está em treinamento com Crach an Craite! Entre com outro herói para resgatá-lo ao término.`);
 }
 return await withPlayerLock(finalUserId, async () => {
 let existingCombatLogEntry = null;
 for (const [oldSid, existingP] of gameEngine.players.entries()) {
 if (existingP.id === charId && existingP.isCombatLogging) {
 existingCombatLogEntry = { oldSid, player: existingP };
 break;
 }
 }
 if (existingCombatLogEntry) {
 const restored = existingCombatLogEntry.player;
 if (restored.combatLogTimer) {
 clearTimeout(restored.combatLogTimer);
 restored.combatLogTimer = null;
 }
 restored.isCombatLogging = false;
 gameEngine.players.delete(existingCombatLogEntry.oldSid);
 restored.socketId = socket.id;
 restored.isAdmin = !!authPayload.isAdmin;
 gameEngine.addPlayer(socket.id, restored);
 currentPlayer = restored;
 socket.join(restored.mapId);
 const restoredMap = gameEngine.mapManager.getMapStrict(restored.mapId) || gameEngine.mapManager.getDefaultMap();
 const heroSkills = gameData.getSkillsForHero(restored.heroId || heroId);
 return socket.emit("join_success", {
 reconnected: true,
 player: restored.toSnapshot(),
 movementConfig: {
 baseSpeedScale: Number(gameData.settings?.get("base_speed_scale")) || CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1,
 moveSpeed: restored.moveSpeed,
 speed: Math.round(restored.baseSpeed)
 },
 skills: heroSkills,
 inventory: restored.inventory || [],
 map: {
 id: restoredMap.id,
 name: restoredMap.name,
 version: restoredMap.version,
 nativeWidth: restoredMap.nativeWidth,
 nativeHeight: restoredMap.nativeHeight,
 mapScale: restoredMap.mapScale,
 map_scale: restoredMap.mapScale,
 requiredSprites: collectRequiredSpritesForMap(restoredMap),
 ...restoredMap.data
 }
 });
 }
 for (const [oldSid, existingPlayer] of Array.from(gameEngine.players.entries())) {
 if (oldSid !== socket.id && (existingPlayer.userId === finalUserId || existingPlayer.id === charId)) {
 if (existingPlayer.combatLogTimer) {
 clearTimeout(existingPlayer.combatLogTimer);
 existingPlayer.combatLogTimer = null;
 existingPlayer.isCombatLogging = false;
 }
 clearPlayerTimers(existingPlayer);
 try {
 await PersistenceManager.savePlayer(existingPlayer, { force: true });
 } catch (e) {}
 const oldSock = io.sockets.sockets.get(oldSid);
 if (oldSock) {
 oldSock.emit("kicked", "Sua conta foi conectada em outra aba/dispositivo.");
 oldSock.emit("system_event", { category: "system", text: "Sua conta foi conectada em outra aba/dispositivo." });
 oldSock.emit("session_replaced", { reason: "Sua conta foi conectada em outra aba/dispositivo." });
 oldSock.disconnect(true);
 }
 await gameEngine.removePlayer(oldSid);
 }
 }
 const defaultMap = gameEngine.mapManager.getDefaultMap ? gameEngine.mapManager.getDefaultMap() : gameEngine.mapManager.getMapStrict("pomarbranco");
 const defaultMapId = defaultMap?.id || "pomarbranco";
 const loadedBundle = await AuthManager.loadCharacterWithInventory(charId, finalUserId);
 let charRow = loadedBundle.charRow;
 let preloadedInventory = loadedBundle.inventory;
 let targetMapId = (charRow && charRow.map_id && !charRow.map_id.startsWith("map_parallax") && gameEngine.mapManager.getMapStrict(charRow.map_id)) ? charRow.map_id : defaultMapId;
 const testMapObj = (payload.testMap && authPayload.isAdmin) ? gameEngine.mapManager.getMapStrict(payload.testMap) : null;
 const allowTestMap = Boolean(testMapObj);
 if (allowTestMap) {
 targetMapId = testMapObj.id;
 }
 const mapInfo = gameEngine.mapManager.getMapStrict(targetMapId) || defaultMap;
 const freeStart = gameEngine.findFreeSpawnPoint(targetMapId, mapInfo.spawnX, mapInfo.spawnY, charId);
 let startPosX = freeStart.x;
 let startPosY = freeStart.y;
 if (allowTestMap && mapInfo) {
 if (mapInfo.spawnX && mapInfo.spawnY) {
 startPosX = mapInfo.spawnX;
 startPosY = mapInfo.spawnY;
 } else {
 const w = (mapInfo.data && mapInfo.data.width) || Math.ceil((mapInfo.width || 1600) / 32);
 const h = (mapInfo.data && mapInfo.data.height) || Math.ceil((mapInfo.height || 1280) / 32);
 const cols = (mapInfo.data && mapInfo.data.layers && mapInfo.data.layers.collision) || [];
 let centerTx = Math.floor(w / 2);
 let centerTy = Math.floor(h / 2);
 let foundFree = false;
 if (cols.length > 0) {
 for (let r = 0; r < Math.max(w, h); r++) {
 for (let dy = -r; dy <= r; dy++) {
 for (let dx = -r; dx <= r; dx++) {
 const tx = centerTx + dx;
 const ty = centerTy + dy;
 if (tx >= 0 && tx < w && ty >= 0 && ty < h) {
 const idx = ty * w + tx;
 if (cols[idx] !== 1) {
 centerTx = tx;
 centerTy = ty;
 foundFree = true;
 break;
 }
 }
 }
 if (foundFree) break;
 }
 if (foundFree) break;
 }
 }
 startPosX = centerTx * 32 + 16;
 startPosY = centerTy * 32 + 16;
 }
 if (charRow) {
 charRow.map_id = targetMapId;
 charRow.pos_x = startPosX;
 charRow.pos_y = startPosY;
 await db.execute({
 sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
 args: [targetMapId, startPosX, startPosY, charId]
 }).catch(console.error);
 }
 }
 if (!charRow) {
 if (charName !== undefined && charName !== null && String(charName).trim() !== "" && !isValidDisplayName(charName)) {
 return socket.emit("join_error", "Nome de personagem inválido! Use de 3 a 30 caracteres (apenas letras, números, acentos e espaços).");
 }
 const initialCharName = (charName && isValidDisplayName(charName)) ? String(charName).trim() : (authPayload.username || hero.name);
 const normName = initialCharName.toLowerCase();
 const RESERVED_NAMES = new Set(["admin", "administrator", "gm", "gamemaster", "moderador", "moderator", "sistema", "system", "suporte", "support"]);
 const isNpcName = Array.from(gameEngine.mapManager?.npcs?.values() || []).some((n) => String(n?.name || "").trim().toLowerCase() === normName);
 if (RESERVED_NAMES.has(normName) || isNpcName) {
 return socket.emit("join_error", "Este nome é reservado e não pode ser utilizado.");
 }
 const dupNameRes = await db.execute({
 sql: "SELECT id FROM characters WHERE name = ? COLLATE NOCASE LIMIT 1",
 args: [initialCharName]
 });
 if (dupNameRes.rows?.length > 0) {
 return socket.emit("join_error", "Já existe um personagem com este nome no Continente.");
 }
 try {
 await db.execute({
 sql: `INSERT INTO characters
 (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
 VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)`,
 args: [charId, finalUserId, heroId, initialCharName, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, startPosX, startPosY, targetMapId]
 });
 await PersistenceManager.grantInitialEquipment(charId, hero);
 preloadedInventory = await PersistenceManager.getInventory(charId);
 } catch (createErr) {
 await db.execute({ sql: "DELETE FROM characters WHERE id = ?", args: [charId] }).catch(() => {});
 throw createErr;
 }
 charRow = {
 id: charId,
 user_id: finalUserId,
 hero_id: heroId,
 name: initialCharName,
 level: 1,
 experience: 0,
 current_hp: hero.base_hp,
 max_hp: hero.base_hp,
 current_energy: hero.base_energy,
 max_energy: hero.base_energy,
 pos_x: startPosX,
 pos_y: startPosY,
 map_id: targetMapId,
 gold: 50
 };
 }
 if (!gameEngine.mapManager.getMapStrict(charRow.map_id)) {
 charRow.map_id = defaultMapId;
 charRow.pos_x = startPosX;
 charRow.pos_y = startPosY;
 await db.execute({
 sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
 args: [charRow.map_id, charRow.pos_x, charRow.pos_y, charRow.id]
 }).catch(() => {});
 }
 const activeMapInfo = gameEngine.mapManager.getMapStrict(charRow.map_id) || mapInfo;
 const mapMaxW = (activeMapInfo.width && activeMapInfo.width > 200) ? activeMapInfo.width : ((activeMapInfo.data?.width || 32) * 32);
 const mapMaxH = (activeMapInfo.height && activeMapInfo.height > 200) ? activeMapInfo.height : ((activeMapInfo.data?.height || 24) * 32);
 let finalPosX = Number(charRow.pos_x);
 let finalPosY = Number(charRow.pos_y);
 const posInvalid = !Number.isFinite(finalPosX) || !Number.isFinite(finalPosY)
 || finalPosX < 16 || finalPosX >= mapMaxW - 16 || finalPosY < 16 || finalPosY >= mapMaxH - 16
 || Boolean(gameEngine.mapManager?.isBlocked?.(charRow.map_id, finalPosX, finalPosY));
 if (posInvalid) {
 const safePos = gameEngine.findFreeSpawnPoint(charRow.map_id, activeMapInfo.spawnX || Math.floor(mapMaxW / 2), activeMapInfo.spawnY || Math.floor(mapMaxH / 2), charRow.id);
 finalPosX = safePos.x;
 finalPosY = safePos.y;
 charRow.pos_x = finalPosX;
 charRow.pos_y = finalPosY;
 await db.execute({
 sql: "UPDATE characters SET pos_x = ?, pos_y = ? WHERE id = ?",
 args: [finalPosX, finalPosY, charRow.id]
 }).catch(console.error);
 }
 for (const [existingSid, existingPlayer] of Array.from(gameEngine.players.entries())) {
 if (existingPlayer.userId === finalUserId && existingSid !== socket.id) {
 if (existingPlayer.combatLogTimer) {
 clearTimeout(existingPlayer.combatLogTimer);
 existingPlayer.combatLogTimer = null;
 }
 await PersistenceManager.savePlayer(existingPlayer, { force: true });
 const oldSock = io.sockets.sockets.get(existingSid);
 if (oldSock) {
 const dupMsg = "⚠️ Sua conta foi conectada em outro dispositivo.";
 oldSock.emit("auth_error", dupMsg);
 oldSock.emit("force_disconnect", { reason: dupMsg });
 oldSock.emit("system_event", { category: "system", text: dupMsg });
 setTimeout(() => {
 try { oldSock.disconnect(true); } catch {}
 }, 150);
 }
 await gameEngine.removePlayer(existingSid);
 }
 }
 if (currentPlayer) {
 socket.leave(currentPlayer.mapId);
 await gameEngine.removePlayer(socket.id);
 currentPlayer = null;
 }
 const player = new Player({
 id: charRow.id,
 socketId: socket.id,
 userId: finalUserId,
 name: charRow.name,
 heroId: heroId,
 x: finalPosX,
 y: finalPosY,
 mapId: charRow.map_id,
 hp: charRow.current_hp,
 energy: charRow.current_energy,
 level: charRow.level,
 exp: charRow.experience,
 gold: Number.isFinite(Number(charRow.gold)) ? Number(charRow.gold) : 50,
 flags: charRow.flags || "{}",
 inventory: preloadedInventory || [],
 gameEngine: gameEngine
 });
 player.gameEngine = gameEngine;
 player.isAdmin = !!authPayload.isAdmin;
 player.spawnProtectionUntil = Date.now() + 5000;
 const pendingDjinnExp = Number(player.flags?.pending_djinn_exp || 0);
 if (pendingDjinnExp > 0) {
 delete player.flags.pending_djinn_exp;
 player.addExp(pendingDjinnExp);
 }
 PersistenceManager.setCharacterOnline(player.id, true).catch(() => {});
 player.inventory = preloadedInventory || [];
 currentPlayer = player;
 gameEngine.addPlayer(socket.id, player);
 socket.join(player.mapId);
 const heroSkills = gameData.getSkillsForHero(heroId);
 socket.emit("join_success", {
 player: player.toSnapshot(),
 movementConfig: {
 baseSpeedScale: Number(gameData.settings?.get("base_speed_scale")) || CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1,
 moveSpeed: player.moveSpeed,
 speed: Math.round(player.baseSpeed)
 },
 skills: heroSkills,
 inventory: player.inventory,
 chests: gameEngine.getChestsForMap(player.mapId),
 map: {
 id: mapInfo.id,
 name: mapInfo.name,
 version: mapInfo.version,
 nativeWidth: mapInfo.nativeWidth,
 nativeHeight: mapInfo.nativeHeight,
 mapScale: mapInfo.mapScale,
 map_scale: mapInfo.mapScale,
 imageUrl: mapInfo.imageUrl,
 imageVersion: mapInfo.imageVersion,
 requiredSprites: collectRequiredSpritesForMap(mapInfo),
 ...mapInfo.data
 }
 });
 });
 } catch (err) {
 console.error("[Join] Erro ao entrar no jogo:", err);
 socket.emit("join_error", "Erro ao carregar personagem no banco.");
 }
 });
 safeOn("player_move_input", (targetPos = {}) => {
 if (!currentPlayer || currentPlayer.hp <= 0) return;
 const res = currentPlayer.validateAndMove(targetPos.x, targetPos.y);
 if (!res.valid && (res.collision || (res.speedViolation && res.attemptedDist > 48))) {
 socket.emit("correct_position", { x: currentPlayer.x, y: currentPlayer.y });
 if (res.speedViolation && res.attemptedDist > (CONFIG.ANTI_CHEAT.TELEPORT_THRESHOLD || 180)) {
 PersistenceManager.logSecurityViolation(
 currentPlayer.userId,
 currentPlayer.id,
 "SPEED_VIOLATION",
 `Deslocamento inválido: ${res.attemptedDist.toFixed(1)}px (Orçamento: ${res.maxAllowed.toFixed(1)}px)`,
 clientIp
 );
 }
 }
 });
 safeOn("player_unstuck_jump", () => {
 if (!currentPlayer || currentPlayer.hp <= 0 || currentPlayer.isDead) return;
 const now = Date.now();
 if (currentPlayer._lastUnstuckJump && now - currentPlayer._lastUnstuckJump < 10000) return;
 const safePos = gameEngine.mapManager?.findNearestWalkableTile(currentPlayer.mapId, currentPlayer.x, currentPlayer.y, 160);
 if (!safePos || !Number.isFinite(safePos.x) || !Number.isFinite(safePos.y)) return;
 currentPlayer._lastUnstuckJump = now;
 currentPlayer.x = safePos.x;
 currentPlayer.y = safePos.y;
 currentPlayer.lastMoveTime = now;
 socket.emit("correct_position", { x: safePos.x, y: safePos.y });
 });
 const getCombatLockRemainingSec = (player) => {
 if (!player) return 0;
 const now = Date.now();
 for (const mon of gameEngine.monsters.values()) {
 if (mon.mapId === player.mapId && mon.state !== "DEAD" && mon.targetPlayerId === player.id) {
 player.lastCombatTime = now;
 break;
 }
 }
 const elapsed = now - (player.lastCombatTime || 0);
 if (elapsed < 8000) {
 return Math.max(1, Math.ceil((8000 - elapsed) / 1000));
 }
 return 0;
 };

// FILE: src/network/socketHandlers.js (L1024-L1204)
 safeOn("switch_hero_in_game", async ({ heroId } = {}) => {
 if (!currentPlayer) return;
 if (currentPlayer.arenaRoomId) {
 return socket.emit("switch_hero_error", "⚔️ Não é possível trocar de herói durante uma partida na Arena 3v3 de Drakkar!");
 }
 const tr = currentPlayer.flags?.crach_training;
 if (tr && tr.heroId === heroId && Date.now() < Number(tr.endsAt || 0)) {
 return socket.emit("switch_hero_error", `Este herói está em treinamento com Crach an Craite! Resgate-o ao término.`);
 }
 return withPlayerLock(currentPlayer.id, async () => {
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
 return socket.emit("switch_hero_error", `Aguarde ${remaining}s de recarga para trocar de herói novamente!`);
 }
 const hero = gameData.heroes.get(heroId);
 if (!hero) {
 return socket.emit("switch_hero_error", "Herói inválido!");
 }
 const isAdminSwitch = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
 const normSwitchHero = String(heroId || "").toLowerCase();
 if (!isAdminSwitch && LOCKED_GWENT_HEROES.has(normSwitchHero)) {
 const unlockedSet = await getUnlockedGwentHeroesForUser(currentPlayer.userId);
 if (!unlockedSet.has(normSwitchHero)) {
 return socket.emit("switch_hero_error", `🔒 ${hero.name} está bloqueado! Troque cartas de Gwent com Gaunter O'Dimm para desbloqueá-lo.`);
 }
 }
 currentPlayer.lastHeroSwitch = now;
 await PersistenceManager.savePlayer(currentPlayer);
 const oldCharId = currentPlayer.id;
 const userId = currentPlayer.userId;
 const charId = `char_${userId}_${heroId}`;
 let charRow = await AuthManager.loadCharacter(charId, userId);
 if (!charRow) {
 let safeHeroCharName = String(hero.name || heroId).trim();
 if (!isValidDisplayName(safeHeroCharName)) {
 safeHeroCharName = safeHeroCharName
 .replace(/[^\p{L}\p{N} ]+/gu, "")
 .replace(/\s+/g, " ")
 .trim()
 .slice(0, 20)
 .trim();
 if (!isValidDisplayName(safeHeroCharName)) {
 safeHeroCharName = "Bruxo";
 }
 }
 await db.execute({
 sql: `INSERT INTO characters
 (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
 VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)`,
 args: [charId, userId, heroId, safeHeroCharName, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, currentPlayer.x, currentPlayer.y, currentPlayer.mapId]
 });
 await PersistenceManager.grantInitialEquipment(charId, hero);
 charRow = {
 id: charId,
 user_id: userId,
 hero_id: heroId,
 name: safeHeroCharName,
 level: 1,
 experience: 0,
 current_hp: hero.base_hp,
 max_hp: hero.base_hp,
 current_energy: hero.base_energy,
 max_energy: hero.base_energy,
 pos_x: currentPlayer.x,
 pos_y: currentPlayer.y,
 map_id: currentPlayer.mapId,
 gold: 50
 };
 }
 currentPlayer.id = charRow.id;
 currentPlayer.name = charRow.name || hero.name;
 currentPlayer.switchHero(heroId, charRow);
 currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
 currentPlayer.invalidatePassivesCache?.();
 currentPlayer.recalculateStats();
 const pendingDjinnSwitchExp = Number(currentPlayer.flags?.pending_djinn_exp || 0);
 if (pendingDjinnSwitchExp > 0) {
 delete currentPlayer.flags.pending_djinn_exp;
 currentPlayer.addExp(pendingDjinnSwitchExp);
 }
 if (oldCharId !== currentPlayer.id) {
 if (gameEngine.playersById?.get(oldCharId) === currentPlayer) {
 gameEngine.playersById.delete(oldCharId);
 }
 gameEngine.playersById?.set(currentPlayer.id, currentPlayer);
 if (gameEngine.partyReconnectTimers?.has(oldCharId)) {
 const oldGrace = gameEngine.partyReconnectTimers.get(oldCharId);
 gameEngine.partyReconnectTimers.delete(oldCharId);
 gameEngine.partyReconnectTimers.set(currentPlayer.id, oldGrace);
 }
 if (currentPlayer.partyId && gameEngine.parties.has(currentPlayer.partyId)) {
 const party = gameEngine.parties.get(currentPlayer.partyId);
 if (party.members.has(oldCharId)) {
 const orderedMembers = Array.from(party.members).map((id) => (id === oldCharId ? currentPlayer.id : id));
 party.members = new Set(orderedMembers);
 } else {
 party.members.add(currentPlayer.id);
 }
 if (party.leaderId === oldCharId) {
 party.leaderId = currentPlayer.id;
 }
 const partySnap = gameEngine.buildPartySnapshot(party);
 for (const memId of party.members) {
 const mp = gameEngine.findPlayerById(memId);
 if (mp) {
 io.to(mp.socketId).emit("party_update", partySnap);
 }
 }
 }
 }
 const heroSkills = gameData.getSkillsForHero(heroId);
 gameEngine.resetPlayerAoi(socket.id);
 gameEngine.invalidatePlayerInAllAoi(oldCharId);
 gameEngine.invalidatePlayerInAllAoi(currentPlayer.id);
 io.to(currentPlayer.mapId).emit("player_left", { id: oldCharId });
 gameEngine.onGaunterHeroSwitch?.(currentPlayer);
 socket.emit("switch_hero_success", {
 player: currentPlayer.toSnapshot(),
 skills: heroSkills,
 inventory: currentPlayer.inventory,
 cooldownMs: 10000
 });
 io.to(currentPlayer.mapId).emit("player_hero_switched", {
 id: currentPlayer.id,
 oldId: oldCharId,
 socketId: socket.id,
 userId: currentPlayer.userId,
 heroId: currentPlayer.heroId,
 heroName: currentPlayer.hero?.name || hero.name,
 spriteKey: hero.sprite_key || heroId,
 name: currentPlayer.name,
 level: currentPlayer.level,
 x: currentPlayer.x,
 y: currentPlayer.y,
 facing: currentPlayer.facing
 });
 } catch (err) {
 console.error("[switch_hero_in_game] Erro:", err);
 socket.emit("switch_hero_error", "Erro ao alternar de herói.");
 }
 });
 });

// FILE: src/network/socketHandlers.js (L2699-L2997)
 socket.on("market_buyout", async ({ listingId }) => {
 if (!currentPlayer) return;
 return withPlayerLock(currentPlayer.id, async () => {
 try {
 let listing = null;
 let nextBuyerGold = currentPlayer.gold;
 let prevBidderId = null;
 let prevBidRefund = 0;
 let prevBidderNextGold = null;
 const tx = await db.transaction("write");
 try {
 const listRes = await tx.execute({
 sql: "SELECT * FROM market_listings WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP LIMIT 1",
 args: [listingId]
 });
 if (listRes.rows.length === 0) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Este anúncio já foi vendido ou expirou." });
 }
 listing = listRes.rows[0];
 if (listing.seller_character_id === currentPlayer.id) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Você não pode comprar o próprio anúncio." });
 }
 const buyoutPrice = Number(listing.buyout_price || 0);
 const curBid = Number(listing.current_bid || 0);
 if (buyoutPrice <= 0 || buyoutPrice < curBid) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Este anúncio não permite compra imediata válida." });
 }
 const gRes = await tx.execute({
 sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ? RETURNING gold",
 args: [buyoutPrice, currentPlayer.id, buyoutPrice]
 });
 if (!gRes.rows?.length) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Você não possui coroas suficientes para comprar este item." });
 }
 nextBuyerGold = Number(gRes.rows[0].gold);
 const markRes = await tx.execute({
 sql: "UPDATE market_listings SET status = 'sold' WHERE id = ? AND status = 'active' AND ends_at > CURRENT_TIMESTAMP",
 args: [listingId]
 });
 if (Number(markRes.rowsAffected || 0) !== 1) {
 await tx.rollback();
 return socket.emit("system_event", { category: "system", text: "Outro jogador arrematou este item instantes antes." });
 }
 prevBidderId = listing.highest_bidder_id || listing.bidder_character_id || null;
 prevBidRefund = curBid;
 if (prevBidderId && prevBidRefund > 0) {
 const refRes = await tx.execute({
 sql: "UPDATE characters SET gold = MIN(1000000000, gold + ?) WHERE id = ? RETURNING gold",
 args: [prevBidRefund, prevBidderId]
 });
 if (refRes.rows?.length) {
 prevBidderNextGold = Number(refRes.rows[0].gold);
 }
 }
 const payout = Math.round(buyoutPrice * 0.95);
 await tx.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
 VALUES (?, ?, 'Casa de Leilões', 'Item Vendido!', 'Seu item foi arrematado. Segue o pagamento após dedução de 5% de taxa.', ?, '[]', datetime('now', '+30 days'))`,
 args: [`mail_${crypto.randomUUID()}`, listing.seller_character_id, payout]
 });
 await tx.execute({
 sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref, ip)
 VALUES (?, ?, ?, 'market_buyout', ?, ?, ?, ?, ?, ?)`,
 args: [`tx_${crypto.randomUUID()}`, currentPlayer.id, currentPlayer.userId || null, -buyoutPrice, listing.item_id, listing.qty, nextBuyerGold, listingId, clientIp || "127.0.0.1"]
 });
 await tx.commit();
 } catch (txErr) {
 await tx.rollback().catch(() => {});
 throw txErr;
 }
 currentPlayer.gold = nextBuyerGold;
 currentPlayer._goldPersistedValue = nextBuyerGold;
 socket.emit("gold_gained", { amount: -Number(listing.buyout_price) });
 if (prevBidderId && prevBidderNextGold !== null) {
 const onlinePrev = gameEngine.findPlayerById ? gameEngine.findPlayerById(prevBidderId) : Array.from(gameEngine.players.values()).find((p) => p.id === prevBidderId);
 if (onlinePrev) {
 onlinePrev.gold = prevBidderNextGold;
 onlinePrev._goldPersistedValue = prevBidderNextGold;
 io.to(onlinePrev.socketId).emit("inventory_data", { items: onlinePrev.inventory, gold: onlinePrev.gold });
 io.to(onlinePrev.socketId).emit("self_stats", onlinePrev.toSelfStats());
 io.to(onlinePrev.socketId).emit("system_event", { category: "system", text: `💰 Outro jogador comprou o item. Seu lance de ${prevBidRefund} ouro foi devolvido.` });
 }
 }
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
 socket.emit("self_stats", currentPlayer.toSelfStats());
 socket.emit("system_event", { category: "system", text: "Compra realizada com sucesso! O item está no seu alforje." });
 } catch (err) {
 console.error("[Market] Erro na compra imediata:", err.message);
 }
 });
 });
 const handleAuthoritativeEvent = async (ev, triggerSource) => {
 if (!currentPlayer || !ev) return;
 try {
 const { db } = await import("../db/client.js");
 let conditionsPassed = true;
 const condList = ev.conditions || ev.pages?.[0]?.conditions;
 if (Array.isArray(condList) && condList.length > 0) {
 for (const c of condList) {
 if (c.type === "level") {
 const pLvl = currentPlayer.level || 1;
 if (c.op === ">=" && pLvl < c.value) { conditionsPassed = false; break; }
 if (c.op === "<=" && pLvl > c.value) { conditionsPassed = false; break; }
 if (c.op === "==" && pLvl !== c.value) { conditionsPassed = false; break; }
 } else if (c.type === "gold") {
 const pGold = currentPlayer.gold || 0;
 if (pGold < c.qty) { conditionsPassed = false; break; }
 } else if (c.type === "item") {
 const itemRow = await db.execute({
 sql: "SELECT quantity FROM inventory WHERE character_id = ? AND item_id = ?",
 args: [currentPlayer.id, c.itemId]
 });
 const qty = itemRow.rows[0]?.quantity || 0;
 if (qty < (c.qty || 1)) { conditionsPassed = false; break; }
 } else if (c.type === "switch") {
 const swScope = c.scope || "player";
 let isActive = false;
 if (swScope === "global") {
 const swRow = await db.execute({
 sql: "SELECT value, is_active FROM game_switches WHERE id = ?",
 args: [c.switchId]
 });
 isActive = !!(swRow.rows[0]?.value || swRow.rows[0]?.is_active);
 } else {
 const swRow = await db.execute({
 sql: "SELECT is_active FROM character_switches WHERE character_id = ? AND switch_id = ?",
 args: [currentPlayer.id, c.switchId]
 });
 isActive = !!swRow.rows[0]?.is_active;
 }
 const expected = (c.state === "ON" || c.state === 1);
 if (isActive !== expected) { conditionsPassed = false; break; }
 } else if (c.type === "variable") {
 const varScope = c.scope || "player";
 let curVal = 0;
 if (varScope === "global") {
 const varRow = await db.execute({
 sql: "SELECT value FROM game_variables WHERE id = ?",
 args: [c.variableId]
 });
 curVal = Number(varRow.rows[0]?.value) || 0;
 } else {
 const varRow = await db.execute({
 sql: "SELECT value FROM character_variables WHERE character_id = ? AND variable_id = ?",
 args: [currentPlayer.id, c.variableId]
 });
 curVal = Number(varRow.rows[0]?.value) || 0;
 }
 const targetVal = Number(c.value) || 0;
 const op = c.op || ">=";
 if (op === ">=" && curVal < targetVal) { conditionsPassed = false; break; }
 if (op === "<=" && curVal > targetVal) { conditionsPassed = false; break; }
 if (op === "==" && curVal !== targetVal) { conditionsPassed = false; break; }
 if (op === ">" && curVal <= targetVal) { conditionsPassed = false; break; }
 if (op === "<" && curVal >= targetVal) { conditionsPassed = false; break; }
 } else if (c.type === "party") {
 if (c.inParty && !currentPlayer.partyId) { conditionsPassed = false; break; }
 if (!c.inParty && currentPlayer.partyId) { conditionsPassed = false; break; }
 } else if (c.type === "rng") {
 const roll = Math.random() * 100;
 if (roll > (c.chance || 50)) { conditionsPassed = false; break; }
 }
 }
 }
 const actionsToRun = conditionsPassed
 ? (ev.thenActions || ev.commands || ev.pages?.[0]?.commands || [])
 : (ev.elseActions || []);
 const clientActions = [];
 for (const act of actionsToRun) {
 if (act.type === "give_reward" || act.code === "MMO_GIVE_REWARD") {
 const addGold = Number(act.gold) || 0;
 const addExp = Number(act.exp) || 0;
 if (addGold > 0) {
 await PersistenceManager.earnGold(currentPlayer, addGold, "event_give_reward");
 socket.emit("system_event", { category: "reward", text: `+${addGold} Coroas obtidas pelo evento!` });
 }
 if (addExp > 0) {
 currentPlayer.experience = (currentPlayer.experience || 0) + addExp;
 await db.execute({ sql: "UPDATE characters SET experience = experience + ? WHERE id = ?", args: [addExp, currentPlayer.id] });
 socket.emit("system_event", { category: "reward", text: `+${addExp} EXP obtida pelo evento!` });
 }
 clientActions.push({ type: "reward_received", gold: addGold, exp: addExp });
 } else if (act.type === "teleport" || act.code === "TRANSFER_PLAYER") {
 const destMap = act.mapId || currentPlayer.mapId;
 const destTx = act.x !== undefined ? act.x : 15;
 const destTy = act.y !== undefined ? act.y : 15;
 if (destMap !== currentPlayer.mapId) {
 await doFastTravel(destMap);
 } else {
 const curMapInfo = gameEngine.mapManager.getMap(currentPlayer.mapId);
 const mScale = Number(curMapInfo?.mapScale || 1.0);
 const px = Math.round((destTx * 32 + 16) * mScale);
 const py = Math.round((destTy * 32 + 16) * mScale);
 currentPlayer.x = px;
 currentPlayer.y = py;
 currentPlayer.resetMovementBudget?.();
 clientActions.push({ type: "teleport", x: px, y: py });
 }
 } else if (act.type === "open_shop" || act.code === "MMO_OPEN_SHOP") {
 clientActions.push({ type: "open_market", shopId: act.shopId });
 } else if (act.type === "show_dialog" || act.code === "SHOW_TEXT") {
 clientActions.push({ type: "show_text", speaker: act.speaker || "NPC", text: act.text });
 } else if (act.type === "play_fx" || act.code === "PLAY_FX") {
 clientActions.push({ type: "play_anim", animKey: act.animKey || "anim_heal", sound: act.sound });
 } else if (act.type === "toggle_switch" || act.code === "CONTROL_SWITCHES") {
 const sId = act.switchId || 1;
 const sVal = (act.state === "ON" || act.value === 1) ? 1 : 0;
 const sScope = act.scope || "player";
 if (sScope === "global") {
 await db.execute({
 sql: "INSERT INTO game_switches (id, name, value, updated_at) VALUES (?, 'Switch_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
 args: [sId, sId, sVal, sVal]
 });
 } else {
 await db.execute({
 sql: "INSERT INTO character_switches (character_id, switch_id, is_active, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, switch_id) DO UPDATE SET is_active = ?, updated_at = CURRENT_TIMESTAMP",
 args: [currentPlayer.id, sId, sVal, sVal]
 });
 }
 } else if (act.type === "set_variable" || act.code === "CONTROL_VARIABLES") {
 const vId = act.variableId || 1;
 const vOp = act.op || "=";
 const vVal = Number(act.value) || 0;
 const vScope = act.scope || "player";
 if (vScope === "global") {
 const curRow = await db.execute({ sql: "SELECT value FROM game_variables WHERE id = ?", args: [vId] });
 const curVal = curRow.rows.length > 0 ? (Number(curRow.rows[0].value) || 0) : 0;
 let finalVal = vVal;
 if (vOp === "+") finalVal = curVal + vVal;
 else if (vOp === "-") finalVal = curVal - vVal;
 await db.execute({
 sql: "INSERT INTO game_variables (id, name, value, updated_at) VALUES (?, 'Var_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
 args: [vId, vId, finalVal, finalVal]
 });
 } else {
 const curRow = await db.execute({ sql: "SELECT value FROM character_variables WHERE character_id = ? AND variable_id = ?", args: [currentPlayer.id, vId] });
 const curVal = curRow.rows.length > 0 ? (Number(curRow.rows[0].value) || 0) : 0;
 let finalVal = vVal;
 if (vOp === "+") finalVal = curVal + vVal;
 else if (vOp === "-") finalVal = curVal - vVal;
 await db.execute({
 sql: "INSERT INTO character_variables (character_id, variable_id, value, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
 args: [currentPlayer.id, vId, finalVal, finalVal]
 });
 }
 } else {
 clientActions.push(act);
 }
 }
 socket.emit("event_actions", {
 eventId: ev.id,
 actions: clientActions
 });
 } catch (err) {
 console.error("[Socket] Erro na execução autoritativa de evento:", err.message);
 }
 };

// FILE: src/network/socketHandlers.js (L5466-L5508)
 socket.on("disconnect", () => {
 if (!currentPlayer) {
 gameEngine.removePlayer(socket.id);
 return;
 }
 clearPlayerTimers(currentPlayer);
 if (currentPlayer.arenaRoomId) {
 gameEngine.arenaManager?.leaveRoom(currentPlayer);
 }
 const combatLogSec = Number(gameEngine.combatLogSeconds || 10);
 const inCombat = !currentPlayer.isDead && (
 getCombatLockRemainingSec(currentPlayer) > 0 ||
 (Date.now() - (currentPlayer.lastCombatTime || 0)) < combatLogSec * 1000
 );
 if (inCombat && combatLogSec > 0) {
 const p = currentPlayer;
 const sid = socket.id;
 p.isCombatLogging = true;
 console.log(`[Combat-Log] ${p.name} desconectou em combate; permanecendo no mundo por ${combatLogSec}s.`);
 p.combatLogTimer = registerPlayerTimer(p, async () => {
 p.combatLogTimer = null;
 p.isCombatLogging = false;
 if (gameEngine.players.get(sid) === p) {
 await PersistenceManager.savePlayer(p, { force: true });
 await PersistenceManager.setCharacterOnline(p.id, false);
 gameEngine.removePlayer(sid);
 }
 }, combatLogSec * 1000);
 return;
 }
 const p = currentPlayer;
 PersistenceManager.savePlayer(p, { force: true })
 .then(() => PersistenceManager.setCharacterOnline(p.id, false))
 .catch(() => {});
 gameEngine.removePlayer(socket.id);
 });
 });
}
```

## 3. `src/game/GameEngine.js` — `addPlayer()` e `removePlayer()`
```js
// FILE: src/game/GameEngine.js (L1628-L1665)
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

// FILE: src/game/GameEngine.js (L1667-L1769)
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
 if (monster.dotEffects && monster.dotEffects.size > 0) {
 for (const [dk, dv] of monster.dotEffects.entries()) {
 if (dv?.attacker?.id === player.id) {
 monster.dotEffects.delete(dk);
 }
 }
 }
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
 await PersistenceManager.savePlayer(player, { force: true, skipLock: true }).catch((err) => {
 console.error(`[GameEngine] Erro ao salvar jogador ${player.name} no removePlayer (agendando retry):`, err.message);
 setTimeout(() => {
 PersistenceManager.savePlayer(player, { force: true, skipLock: true }).catch((retryErr) => {
 console.error(`[GameEngine] Retry de save falhou para ${player.name}:`, retryErr.message);
 });
 }, 3000);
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
