// FILE: src/network/socketHandlers.js (L1044-L1224)
 });
 safeOn("switch_hero_in_game", async ({ heroId } = {}) => {
 if (!currentPlayer) return;
 if (currentPlayer.arenaRoomId) {
 return socket.emit("switch_hero_error", "⚔️ Não é possível trocar de herói durante uma partida na Arena 3v3 de Drakkar!");
 }
 const tr = currentPlayer.flags?.crach_training;
 if (tr && tr.heroId === heroId && Date.now() < Number(tr.endsAt || 0)) {
 return socket.emit("switch_hero_error", `Este herói está em treinamento com Crach an Craite! Resgate-o ao término.`);
 }
 const lockedId = currentPlayer.id;
 return withPlayerLock(lockedId, async () => {
 try {
 if (!currentPlayer || currentPlayer.id !== lockedId || currentPlayer.hp <= 0) {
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
 const saved = await PersistenceManager.savePlayer(currentPlayer, { force: true });
 if (!saved?.ok) {
 return socket.emit("switch_hero_error", "Falha ao salvar o progresso do herói atual. Tente novamente.");
 }
 currentPlayer.lastHeroSwitch = now;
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
 const swTx = await db.transaction("write");
 try {
 await swTx.execute({
 sql: `INSERT INTO characters
 (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
 VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)`,
 args: [charId, userId, heroId, safeHeroCharName, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, currentPlayer.x, currentPlayer.y, currentPlayer.mapId]
 });
 await swTx.commit();
 } catch (swTxErr) {
 await swTx.rollback().catch(() => {});
 throw swTxErr;
 }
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
 const newInventory = await PersistenceManager.getInventory(charRow.id);
 if (!currentPlayer || currentPlayer.id !== lockedId) return;
 currentPlayer.id = charRow.id;
 currentPlayer.name = charRow.name || hero.name;
 currentPlayer.switchHero(heroId, charRow);
 currentPlayer.inventory = newInventory;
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

// FILE: src/network/socketHandlers.js (L2275-L2278)
 socket.on("request_world_sync", () => {
 if (!currentPlayer) return;
 gameEngine.resetPlayerAoi(socket.id);
 });

// FILE: src/network/socketHandlers.js (L5510-L5563)
 socket.on("gm_command", async (payload = {}) => {
 const isAdmin = Boolean(authenticatedUser?.isAdmin && currentPlayer?.isAdmin);
 const actor = {
 isAdmin,
 userId: authenticatedUser?.userId || null,
 username: authenticatedUser?.username || currentPlayer?.name || "unknown",
 characterId: currentPlayer?.id || null
 };
 const res = await gameEngine.executeGmAction({
 actor,
 command: payload.command,
 params: payload.params || {},
 ip: socket.handshake?.address || "127.0.0.1"
 });
 socket.emit("gm_command_result", res);
 if (res.message || res.error) {
 socket.emit("system_event", { category: "system", text: res.ok ? `⚡ [GM] ${res.message}` : `⛔ [GM] ${res.error}` });
 }
 });
 socket.on("disconnect", async () => {
 if (gameEngine?.shuttingDown) return;
 if (!currentPlayer) {
 await gameEngine.removePlayer(socket.id).catch((err) => console.error("[Disconnect]", err));
 return;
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
 await gameEngine.removePlayer(sid).catch((err) => console.error("[Disconnect]", err));
 }
 }, combatLogSec * 1000);
 return;
 }
 await gameEngine.removePlayer(socket.id).catch((err) => console.error("[Disconnect]", err));
 });
 });
}

// FILE: src/network/socketHandlers.js (L5531-L5563)
 socket.on("disconnect", async () => {
 if (gameEngine?.shuttingDown) return;
 if (!currentPlayer) {
 await gameEngine.removePlayer(socket.id).catch((err) => console.error("[Disconnect]", err));
 return;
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
 await gameEngine.removePlayer(sid).catch((err) => console.error("[Disconnect]", err));
 }
 }, combatLogSec * 1000);
 return;
 }
 await gameEngine.removePlayer(socket.id).catch((err) => console.error("[Disconnect]", err));
 });
 });
}

// FILE: src/game/GameEngine.js (L420-L440)
 this.tickInterval = setInterval(() => {
 this.tick();
 }, CONFIG.TICK_INTERVAL_MS);
 this.autoSaveInterval = setInterval(() => {
 PersistenceManager.batchSavePlayers(this.players);
 }, CONFIG.AUTO_SAVE_INTERVAL_MS);
 this.marketJobInterval = setInterval(() => {
 this.processMarketSettlement();
 }, 30000);
 this.bossJobInterval = setInterval(() => {
 this.checkWorldBossSpawns();
 }, 60000);

// FILE: src/game/GameEngine.js (L1637-L1663)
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
 const memberSnapshots = this.buildPartySnapshot(party);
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

// FILE: src/game/GameEngine.js (L1665-L1786)
 async removePlayer(socketId) {
 const player = this.players.get(socketId);
 if (!player) return;
 await withPlayerLock(player.id, async () => {
 if (this.players.get(socketId) !== player) return;
 this.arenaManager?.leaveRoom?.(player);
 if (player.combatLogTimer) {
 clearTimeout(player.combatLogTimer);
 player.combatLogTimer = null;
 }
 player.isCombatLogging = false;
 if (player.timers && player.timers.size > 0) {
 for (const t of player.timers) clearTimeout(t);
 player.timers.clear();
 }
 for (const [mid, m] of this.monsters.entries()) {
 if (m?.ownerPlayerId === player.id) {
 this.monsters.delete(mid);
 }
 }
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
 await PersistenceManager.setCharacterOnline(player.id, false).catch(() => {});
 this.players.delete(socketId);
 this.socketAoiState.delete(socketId);
 if (this.playersById.get(player.id) === player) {
 this.playersById.delete(player.id);
 }
 console.log(`[GameEngine] Jogador ${player.name} desconectado e persistido no Turso.`);
 this.io.to(player.mapId).emit("player_left", { id: player.id });
 });
 }

// FILE: src/game/GameEngine.js (L1842-L1991)
 broadcastWorldState() {
 if (!this.io) return;
 const now = Date.now();
 for (const sid of this.socketAoiState.keys()) {
 if (!this.players.has(sid)) this.socketAoiState.delete(sid);
 }
 const pubSnapshotCache = new Map();
 for (const p of this.players.values()) {
 pubSnapshotCache.set(p.id, p.toPublicSnapshot ? p.toPublicSnapshot() : p);
 }
 for (const [socketId, viewer] of this.players.entries()) {
 let prev = this.socketAoiState.get(socketId);
 if (!prev || prev.mapId !== viewer.mapId) {
 prev = { mapId: viewer.mapId, players: new Map(), monsters: new Map() };
 this.socketAoiState.set(socketId, prev);
 }
 const pHash = this.playerHashByMap.get(viewer.mapId);
 const mHash = this.monsterHashByMap.get(viewer.mapId);
 const visiblePlayers = pHash ? pHash.queryRadius(viewer.x, viewer.y, this.aoiRadius) : [viewer];
 const visibleMonsters = mHash ? mHash.queryRadius(viewer.x, viewer.y, this.aoiRadius) : [];
 const pDeltas = [];
 const seenP = new Set();
 for (let i = 0; i < visiblePlayers.length; i++) {
 const p = visiblePlayers[i];
 if (p.id !== viewer.id && p.userId && viewer.userId && p.userId === viewer.userId) continue;
 if (p.gmInvisible && !viewer.isAdmin && p.id !== viewer.id) continue;
 const pub = pubSnapshotCache.get(p.id) || (p.toPublicSnapshot ? p.toPublicSnapshot() : p);
 seenP.add(pub.id);
 const rx = pub.x;
 const ry = pub.y;
 const rhp = pub.hp;
 const sp = pub.sprite || "geralt";
 const mov = p.isMoving ? 1 : 0;
 const dead = p.isDead ? 1 : 0;
 const au = pub.activeAura || null;
 const auSig = au ? `${au.type}:${au.color}` : "";
 const old = prev.players.get(pub.id);
 if (!old) {
 pDeltas.push({
 i: pub.id, n: pub.name, s: sp, x: rx, y: ry,
 f: pub.facing || "down", m: mov, h: rhp, mh: pub.maxHp, l: pub.level, d: dead, au
 });
 prev.players.set(pub.id, { n: pub.name, x: rx, y: ry, f: pub.facing || "down", m: mov, h: rhp, mh: pub.maxHp, l: pub.level, d: dead, s: sp, auSig });
 } else {
 const diff = {};
 let changed = false;
 if (old.n !== pub.name) { diff.n = pub.name; old.n = pub.name; changed = true; }
 if (old.x !== rx) { diff.x = rx; old.x = rx; changed = true; }
 if (old.y !== ry) { diff.y = ry; old.y = ry; changed = true; }
 if (old.f !== (pub.facing || "down")) { diff.f = pub.facing || "down"; old.f = diff.f; changed = true; }
 if (old.m !== mov) { diff.m = mov; old.m = mov; changed = true; }
 if (old.h !== rhp) { diff.h = rhp; old.h = rhp; changed = true; }
 if (old.mh !== pub.maxHp) { diff.mh = pub.maxHp; old.mh = pub.maxHp; changed = true; }
 if (old.l !== pub.level) { diff.l = pub.level; old.l = pub.level; changed = true; }
 if (old.d !== dead) { diff.d = dead; old.d = dead; changed = true; }
 if (old.s !== sp) { diff.s = sp; old.s = sp; changed = true; }
 if (old.auSig !== auSig) { diff.au = au; old.auSig = auSig; changed = true; }
 if (changed) {
 diff.i = pub.id;
 pDeltas.push(diff);
 }
 }
 }
 const rp = [];
 for (const oldId of prev.players.keys()) {
 if (!seenP.has(oldId)) {
 prev.players.delete(oldId);
 rp.push(oldId);
 }
 }
 const mDeltas = [];
 const seenM = new Set();
 for (let i = 0; i < visibleMonsters.length; i++) {
 const mon = visibleMonsters[i];
 if (!mon.isAllyPet && mon.ownerPlayerId && mon.ownerPlayerId !== viewer.id) continue;
 const mid = mon.instanceId;
 seenM.add(mid);
 const rx = Math.round(mon.x);
 const ry = Math.round(mon.y);
 const rhp = Math.round(mon.hp);
 const mov = mon.isMoving ? 1 : 0;
 const pb = mon.currentPhaseBar || 1;
 const it = (mon.intangibleUntil && now < mon.intangibleUntil) ? 1 : 0;
 let tmObj = null;
 if (mon.state !== "DEAD" && mon.targetPlayerId) {
 if (mon.critCheckWindowEnd > now && mon.specialBehaviors?.critCheckRegenBar) {
 const totalMs = (Number(mon.specialBehaviors.critCheckRegenBar.windowSec) || 30) * 1000;
 tmObj = { label: "CRÍTICO!", remainingMs: Math.ceil(Math.max(0, mon.critCheckWindowEnd - now) / 1000) * 1000, totalMs, type: "crit" };
 } else if (mon.specialBehaviors?.regenIfNotKilledSec > 0 && mon.combatStartTime > 0) {
 const totalMs = Number(mon.specialBehaviors.regenIfNotKilledSec) * 1000;
 tmObj = { label: "REGEN", remainingMs: Math.ceil(Math.max(0, totalMs - (now - mon.combatStartTime)) / 1000) * 1000, totalMs, type: "regen" };
 }
 }
 const tmSig = tmObj ? `${tmObj.type}:${tmObj.remainingMs}` : "";
 const old = prev.monsters.get(mid);
 if (!old) {
 mDeltas.push({
 i: mid, c: mon.code || mon.template?.code, n: mon.template?.name || mon.name || mon.code || "Monstro", s: mon.spriteKey || mon.template?.sprite_key || mon.code,
 sc: mon.scale || mon.template?.scale || 0.28, x: rx, y: ry, f: mon.facing || "down",
 mv: mov, h: rhp, mh: mon.maxHp, l: mon.level || mon.template?.level || 1, st: mon.state, ib: mon.isBoss ? 1 : 0,
 pb, it, tm: tmObj
 });
 prev.monsters.set(mid, { x: rx, y: ry, f: mon.facing || "down", mv: mov, h: rhp, mh: mon.maxHp, st: mon.state, pb, it, tmSig });
 } else {
 const diff = {};
 let changed = false;
 if (old.x !== rx) { diff.x = rx; old.x = rx; changed = true; }
 if (old.y !== ry) { diff.y = ry; old.y = ry; changed = true; }
 if (old.f !== (mon.facing || "down")) { diff.f = mon.facing || "down"; old.f = diff.f; changed = true; }
 if (old.mv !== mov) { diff.mv = mov; old.mv = mov; changed = true; }
 if (old.h !== rhp) { diff.h = rhp; old.h = rhp; changed = true; }
 if (old.mh !== mon.maxHp) { diff.mh = mon.maxHp; old.mh = mon.maxHp; changed = true; }
 if (old.st !== mon.state) { diff.st = mon.state; old.st = mon.state; changed = true; }
 if (old.pb !== pb) { diff.pb = pb; old.pb = pb; changed = true; }
 if (old.it !== it) { diff.it = it; old.it = it; changed = true; }
 if (old.tmSig !== tmSig) { diff.tm = tmObj; old.tmSig = tmSig; changed = true; }
 if (changed) {
 diff.i = mid;
 mDeltas.push(diff);
 }
 }
 }
 const rm = [];
 for (const oldId of prev.monsters.keys()) {
 if (!seenM.has(oldId)) {
 prev.monsters.delete(oldId);
 rm.push(oldId);
 }
 }
 if (pDeltas.length > 0 || mDeltas.length > 0 || rp.length > 0 || rm.length > 0) {
 const pkt = { t: now, d: 1 };
 if (pDeltas.length > 0) pkt.p = pDeltas;
 if (mDeltas.length > 0) pkt.m = mDeltas;
 if (rp.length > 0) pkt.rp = rp;
 if (rm.length > 0) pkt.rm = rm;
 this.io.to(socketId).emit("world_update", pkt);
 }
 }
 }

// FILE: src/game/GameEngine.js (L1320-L1415)
 return true;
 }
 }
 }
 return false;
 };
 for (const pId of monster.damageContributors.keys()) {
 const p = this.findPlayerById(pId);
 if (p && isPlayerQualified(p)) {
 eligiblePlayersMap.set(p.id, p);
 }
 }
 for (const player of Array.from(eligiblePlayersMap.values())) {
 if (player.partyId && this.parties.has(player.partyId)) {
 const party = this.parties.get(player.partyId);
 for (const memId of party.members) {
 const p = this.findPlayerById(memId);
 if (p && isPlayerQualified(p)) {
 eligiblePlayersMap.set(p.id, p);
 }
 }
 }
 }
 const allEligible = Array.from(eligiblePlayersMap.values());
 const monLvl = Number(monster.level || monster.template?.level || 1);
 const partyBonus = allEligible.length > 1 ? 1 + Math.min(0.4, (allEligible.length - 1) * 0.1) : 1.0;
 const baseSplitExp = allEligible.length > 0 ? ((monster.exp * partyBonus) / allEligible.length) : 0;
 let topDamagePlayer = killerPlayer || allEligible[0] || null;
 let topDamageVal = -1;
 for (const [pId, dmgVal] of monster.damageContributors.entries()) {
 if (dmgVal > topDamageVal && eligiblePlayersMap.has(pId)) {
 topDamageVal = dmgVal;
 topDamagePlayer = eligiblePlayersMap.get(pId);
 }
 }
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
 const monCode = monster.template?.code || monster.code || "";
 for (const p of allEligible) {
 try {
 const diff = Number(p.level || 1) - monLvl;
 const underLvlDiff = monLvl - Number(p.level || 1);
 let playerExpRatio = 1.0;
 if (diff >= 5) {
 playerExpRatio = Math.max(0.05, 1.0 - (diff - 4) * 0.15);
 } else if (underLvlDiff >= 15) {
 playerExpRatio = Math.max(0.10, 1.0 - (underLvlDiff - 14) * 0.10);
 }
 const eqPassives = p.getEquippedPassives ? p.getEquippedPassives() : {};
 const splitExp = Math.max(1, Math.round(baseSplitExp * playerExpRatio));
 const expRes = p.addExp(splitExp);
 if (eqPassives.shareExpDjinns && p.userId && splitExp >= 4) {
 const sharedAmt = Math.max(1, Math.round(splitExp * 0.25));
```
- `SELECT id, name, hero_id, level, experience, gold, map_id, updated_at FROM characters LIMIT 5;` => `[{"id":"char_usr_1796596950805_05db43_geralt","name":"folao","hero_id":"geralt","level":1,"experience":0,"gold":50,"map_id":"pomarbranco","updated_at":"2026-12-06 22:52:50"},{"id":"char_usr_1796596973976_b4cecb_lambert","name":"shadowheartwr","hero_id":"lambert","level":8,"experience":2511,"gold":2584,"map_id":"ilhatarrafa","updated_at":"2026-12-07 00:54:12"},{"id":"char_usr_1796596980914_289e40_yennefer","name":"Felipe","hero_id":"yennefer","level":5,"experience":856,"gold":1017,"map_id":"pomarbranco","updated_at":"2026-12-07 00:25:34"},{"id":"char_usr_1796597465145_14ebfb_ciri","name":"EventualPoppy33","hero_id":"ciri","level":6,"experience":400,"gold":2613,"map_id":"pomarbranco","updated_at":"2026-12-07 01:08:43"},{"id":"char_usr_1796596950805_05db43_keira","name":"Keira Metz","hero_id":"keira","level":11,"experience":680,"gold":3231,"map_id":"midcopse","updated_at":"2026-12-07 04:44:16"}]`
