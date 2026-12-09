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
