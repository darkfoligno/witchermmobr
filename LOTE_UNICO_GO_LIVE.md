# Lote Único de Go-Live — Auditoria Sênior

## 0. Verificações Rápidas (Banco, Grep & .gitignore)
### 0.1 Banco (`database/local.db`)
- `PRAGMA foreign_keys;` => `[{"foreign_keys":1}]`
- `PRAGMA index_list(inventory);` => `[{"seq":0,"name":"uq_equip_slot","unique":1,"origin":"c","partial":1},{"seq":1,"name":"idx_inventory_char_slot","unique":1,"origin":"c","partial":0},{"seq":2,"name":"idx_inventory_char_item","unique":0,"origin":"c","partial":0},{"seq":3,"name":"sqlite_autoindex_inventory_1","unique":1,"origin":"pk","partial":0}]`
- `SELECT COUNT(*) AS online_count FROM characters WHERE is_online = 1;` => `[{"online_count":0}]`
```sql
-- friends
CREATE TABLE friends (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL,
      friend_id TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
-- inventory
CREATE TABLE inventory (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    slot_index INTEGER NOT NULL,
    quantity INTEGER DEFAULT 1, equipped INTEGER DEFAULT 0, durability INTEGER DEFAULT 100, max_durability INTEGER DEFAULT 100, upgrade_level INTEGER DEFAULT 0, equipped_slot TEXT,
    FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES items(id)
);
```

### 0.2 Busca em `public/js/` (`onAny` / `socket.on(\``: 0)
- (nenhuma ocorrência encontrada)

### 0.3 Ocorrências de `party_update`, `friends_data`, `toast`, `change_map`, `open_shop_ui` em `public/js/` (35)
- `public/js/admin/ui.js:15: let container = document.getElementById("admin-toast-container");`
- `public/js/admin/ui.js:18: container.id = "admin-toast-container";`
- `public/js/admin/ui.js:22: const toast = document.createElement("div");`
- `public/js/admin/ui.js:26: toast.style.cssText = `background: ${bg}; border: 1px solid ${border}; color: ${color}; padding: 10px 14px; border-radius: 6px; font-size: 1`
- `public/js/admin/ui.js:27: toast.innerText = msg;`
- `public/js/admin/ui.js:28: container.appendChild(toast);`
- `public/js/admin/ui.js:30: toast.style.opacity = "0";`
- `public/js/admin/ui.js:31: setTimeout(() => toast.remove(), 300);`
- `public/js/ui/UIManager.js:48: let toastContainer = document.getElementById("tw3-toast-container");`
- `public/js/ui/UIManager.js:51: toastContainer.id = "tw3-toast-container";`
- `public/js/ui/UIManager.js:58: const toast = document.createElement("div");`
- `public/js/ui/UIManager.js:61: toast.style.cssText = `background: rgba(18, 14, 11, 0.94); border: 1px solid ${borderColor}; box-shadow: 0 4px 15px rgba(0,0,0,0.7), 0 0 10p`
- `public/js/ui/UIManager.js:62: toast.innerHTML = `<span style="font-size: 16px; line-height: 1;">${icon}</span><div style="flex: 1; line-height: 1.4; word-break: break-wor`
- `public/js/ui/UIManager.js:63: toastContainer.appendChild(toast);`
- `public/js/ui/UIManager.js:65: toast.style.opacity = "1";`
- `public/js/ui/UIManager.js:66: toast.style.transform = "translateY(0)";`
- `public/js/ui/UIManager.js:69: toast.style.opacity = "0";`
- `public/js/ui/UIManager.js:70: toast.style.transform = "translateY(-10px)";`
- `public/js/ui/UIManager.js:71: setTimeout(() => toast.remove(), 300);`
- `public/js/ui/UIManager.js:3716: let toast = document.getElementById("combat-travel-toast");`
- `public/js/ui/UIManager.js:3717: if (!toast) {`
- `public/js/ui/UIManager.js:3718: toast = document.createElement("div");`
- `public/js/ui/UIManager.js:3719: toast.id = "combat-travel-toast";`
- `public/js/ui/UIManager.js:3720: toast.style.cssText = [`
- `public/js/ui/UIManager.js:3739: document.body.appendChild(toast);`
- `public/js/ui/UIManager.js:3741: toast.textContent = text;`
- `public/js/ui/UIManager.js:3742: toast.style.opacity = "1";`
- `public/js/ui/UIManager.js:3743: toast.style.display = "block";`
- `public/js/ui/UIManager.js:3744: clearTimeout(toast._hideTimer);`
- `public/js/ui/UIManager.js:3745: toast._hideTimer = setTimeout(() => {`
- `public/js/ui/UIManager.js:3746: toast.style.opacity = "0";`
- `public/js/ui/UIManager.js:3747: setTimeout(() => { toast.style.display = "none"; }, 260);`
- `public/js/ui/UIManager.js:4415: this.socket?.off("party_update");`
- `public/js/ui/UIManager.js:4416: this.socket?.on("party_update", (members) => {`
- `public/js/ui/UIManager.js:4450: this.socket?.on("friends_data", (friends) => {`

### 0.4 `.gitignore`
```gitignore
node_modules/
.env
database/backups/
database/*.db
database/*.db-wal
database/*.db-shm
*.log
.DS_Store
Thumbs.db
```

## 1. `src/game/GameEngine.js` — `tick()`, `broadcastWorldState()` + Helpers Diretos
```js
// FILE: src/game/GameEngine.js (L589-L739)
 tick() {
 const t0 = performance.now();
 const now = Date.now();
 const dt = Math.min(100, Math.max(0, now - this.lastTickTime));
 this.lastTickTime = now;
 for (const player of this.players.values()) {
 try {
 player.update(dt);
 WitcherItemEffects.onTick(player, dt / 1000);
 } catch (err) {
 console.error(`[GameEngine] Erro no tick do jogador ${player?.id}:`, err.message);
 }
 }
 this._rebuildSpatialHashes();
 for (const p of this.players.values()) {
 try {
 if (p.isDead || !p.buffs?.has("charm_ally_attack")) continue;
 const charm = p.buffs.get("charm_ally_attack");
 if (now - (charm.lastTickAt || 0) >= 1200) {
 charm.lastTickAt = now;
 let nearestAlly = null;
 let bestD = 260;
 for (const other of this.players.values()) {
 if (other.id === p.id || other.mapId !== p.mapId || other.isDead) continue;
 if (other.spawnProtectionUntil && now < other.spawnProtectionUntil) continue;
 if (this.mapManager?.isInSafeZone(other.mapId, other.x, other.y)) continue;
 const sameParty = Boolean(p.partyId && other.partyId && p.partyId === other.partyId);
 const inCombat = (now - Number(other.lastCombatTime || 0)) <= 10000;
 if (!sameParty && !inCombat) continue;
 const d = Math.hypot(other.x - p.x, other.y - p.y);
 if (d < bestD) { bestD = d; nearestAlly = other; }
 }
 if (nearestAlly) {
 const charmDmg = Math.max(10, Math.round((p.attack || 30) * 0.75));
 const cRes = this.damagePlayer(nearestAlly, charmDmg, {}, `${p.name} (Encantado)`);
 this.io.to(p.mapId).emit("combat_event", {
 type: "monster_attack",
 monsterId: p.id,
 monsterName: `${p.name} (Encantado)`,
 targetPlayerId: nearestAlly.id,
 damage: cRes.damageTaken,
 absorbed: cRes.absorbed
 });
 if (cRes.isDead) this.handlePlayerDeath(nearestAlly, `${p.name} (Encantado)`);
 }
 }
 } catch (charmErr) {
 console.error(`[GameEngine] Erro no charm_ally_attack de ${p?.id}:`, charmErr.message);
 }
 }
 const aggroCountByPlayer = new Map();
 for (const m of this.monsters.values()) {
 if (m.state !== "DEAD" && m.targetPlayerId) {
 aggroCountByPlayer.set(m.targetPlayerId, (aggroCountByPlayer.get(m.targetPlayerId) || 0) + 1);
 }
 }
 for (const [mId, monster] of this.monsters.entries()) {
 try {
 if (!monster.gameEngine) monster.gameEngine = this;
 if (monster.isTemporarySummon && monster.summonExpiresAt > 0 && now >= monster.summonExpiresAt) {
 this.monsters.delete(mId);
 continue;
 }
 const spatialCtx = {
 engine: this,
 aggroCountByPlayer,
 playerHash: this.playerHashByMap.get(monster.mapId) || null,
 monsterHash: this.monsterHashByMap.get(monster.mapId) || null,
 onMonsterDotTick: (mon, dmg, dotKey, isDead, attacker) => {
 this.io?.to(mon.mapId).emit("combat_event", {
 type: "combat_hit",
 targetId: mon.instanceId,
 damage: dmg,
 isCrit: false,
 isDead,
 x: mon.x,
 y: mon.y,
 effect: dotKey
 });
 if (isDead && attacker) {
 this.handleMonsterDeath(mon, attacker).catch((err) => console.error("[DEATH ERR]", err));
 }
 }
 };
 monster.update(dt, this.players, (mon, targetPlayer, chosenSkill = null) => {
 this.handleMonsterAttack(mon, targetPlayer, chosenSkill);
 }, spatialCtx);
 } catch (err) {
 console.error(`[GameEngine] Erro no tick do monstro ${monster?.instanceId}:`, err.message);
 }
 }
 try {
 this.applySoftMonsterSeparation();
 } catch (err) {
 console.error("[GameEngine] Erro na separação suave de monstros:", err.message);
 }
 try {
 this.updateNpcs(dt);
 this.arenaManager?.update(dt);
 this.updateEscortSheep(dt);
 } catch (err) {
 console.error("[GameEngine] Erro no tick de NPCs/Arena:", err.message);
 }
 if (now - this.lastBroadcastTime >= CONFIG.SNAPSHOT_BROADCAST_MS) {
 this.lastBroadcastTime = now;
 try {
 this.broadcastWorldState();
 } catch (err) {
 console.error("[GameEngine] Erro no broadcastWorldState:", err.message);
 }
 }
 if (now - this.lastSelfStatsTime >= 200) {
 this.lastSelfStatsTime = now;
 try {
 this.broadcastSelfStats();
 } catch (err) {
 console.error("[GameEngine] Erro no broadcastSelfStats:", err.message);
 }
 }
 if (!this.lastPartyBroadcastTime || now - this.lastPartyBroadcastTime >= 1000) {
 this.lastPartyBroadcastTime = now;
 try {
 this.broadcastPartyStates();
 } catch (err) {
 console.error("[GameEngine] Erro no broadcastPartyStates:", err.message);
 }
 }
 const elapsedMs = performance.now() - t0;
 this.tickSamples.push(elapsedMs);
 if (this.tickSamples.length > this.maxTickSamples) {
 this.tickSamples.shift();
 }
 }

// FILE: src/game/GameEngine.js (L1825-L1970)
 broadcastWorldState() {
 if (!this.io) return;
 const now = Date.now();
 for (const sid of this.socketAoiState.keys()) {
 if (!this.players.has(sid)) this.socketAoiState.delete(sid);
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
 const pub = p.toPublicSnapshot ? p.toPublicSnapshot() : p;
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
```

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

// FILE: src/network/socketHandlers.js (L325-L325)
 socket.on("join_game", async (payload = {}) => {

// FILE: src/network/socketHandlers.js (L1024-L1024)
 safeOn("switch_hero_in_game", async ({ heroId } = {}) => {

// FILE: src/network/socketHandlers.js (L2699-L2699)
 socket.on("market_buyout", async ({ listingId }) => {

// FILE: src/network/socketHandlers.js (L5466-L5505)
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

## 4. `src/db/persistence.js` — `savePlayer`, `batchSavePlayers`, `earnGold`, `spendGold`, `addItemToInventory` + `_buildPlayerSaveStatement`
```js
// FILE: src/db/persistence.js (L111-L111)
 static _buildPlayerSaveStatement(player, { force = false } = {}) {

// FILE: src/db/persistence.js (L190-L190)
 static async savePlayer(player, { force = false } = {}) {

// FILE: src/db/persistence.js (L224-L224)
 static async batchSavePlayers(playersMap, { forceAll = false } = {}) {

// FILE: src/db/persistence.js (L290-L290)
 static async earnGold(player, amount, reason = "earn", { skipLock = false } = {}) {

// FILE: src/db/persistence.js (L313-L313)
 static async spendGold(player, amount, reason = "spend", { skipLock = false } = {}) {

// FILE: src/db/persistence.js (L336-L336)
 static async addItemToInventory(characterId, itemId, quantity = 1, maxSlots = 60, { skipLock = false, meta = null } = {}) {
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
