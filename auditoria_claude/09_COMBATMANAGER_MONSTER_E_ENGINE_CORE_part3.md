# 09 - CombatSystem, Monster e Núcleo do GameEngine (Part 3)

// FILE: src/game/Monster.js (L312-L989 of 1656)
```js
 update(dt, playersMap, onMonsterAttack, spatialCtx = null) {
 const now = Date.now();
 if (this.state === "DEAD") {
 if (now >= this.respawnAt) {
 this.respawn();
 }
 return;
 }
 if (spatialCtx?.playerHash && this.state === "CHASE" && !this._scaledForEncounter) {
 const enabled = gameData.getSetting("party_hp_scaling_enabled", false);
 if (enabled === true || enabled === "true") {
 const perPlayer = Number(gameData.getSetting("party_hp_scaling_per_player", 0.25)) || 0.25;
 const nearby = spatialCtx.playerHash.queryRadius(this.x, this.y, 420);
 const extraPlayers = Math.max(0, nearby.length - 1);
 if (extraPlayers > 0) {
 const mult = 1 + Math.min(2.0, extraPlayers * perPlayer);
 const baseMax = Number(this.template?.max_hp || this.maxHp);
 const newMax = Math.round(baseMax * mult);
 if (newMax > this.maxHp) {
 const ratio = this.hp / Math.max(1, this.maxHp);
 this.maxHp = newMax;
 this.hp = Math.round(newMax * ratio);
 }
 this._scaledForEncounter = true;
 }
 }
 }
 const dtSec = dt / 1000;
 if (this.specialBehaviors.regenPerSec && this.specialBehaviors.regenPerSec > 0 && this.hp < this.maxHp) {
 const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
 this.hp = Math.min(this.maxHp, this.hp + (this.specialBehaviors.regenPerSec * antiHealMult * dtSec));
 }
 if (this.forceFieldUntil && now < this.forceFieldUntil) {
 const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
 const regenPct = Number(this.forceFieldRegenPctPerSec || 1.8);
 this.hp = Math.min(this.maxHp, this.hp + ((this.maxHp * regenPct) / 100) * antiHealMult * dtSec);
 } else if (this.forceFieldUntil && now >= this.forceFieldUntil) {
 this.forceFieldUntil = 0;
 this.forceFieldBreakRemaining = 0;
 }
 const invisDur = this.specialBehaviors.invisibilityDurationMs || 0;
 const invisCd = this.specialBehaviors.invisibilityCooldownMs || 15000;
 if (this.intangibleUntil && now < this.intangibleUntil) {
 this.isInvisible = true;
 } else if (this.invisibleUntil && now < this.invisibleUntil) {
 this.isInvisible = true;
 } else {
 if (this.invisibleUntil && now >= this.invisibleUntil) {
 this.invisibleUntil = 0;
 }
 if (this.intangibleUntil && now >= this.intangibleUntil) {
 this.intangibleUntil = 0;
 this.healOnKillPct = 0;
 }
 if (invisDur > 0) {
 if (!this.lastInvisTime) this.lastInvisTime = now;
 const cycle = (now - this.lastInvisTime) % (invisDur + invisCd);
 this.isInvisible = cycle < invisDur;
 } else {
 this.isInvisible = false;
 }
 }
 for (const [effect, expiresAt] of this.ccEffects.entries()) {
 if (now >= expiresAt) {
 this.ccEffects.delete(effect);
 if (effect === "taunt") this.tauntedByPlayerId = null;
 }
 }
 for (const [dotKey, dotData] of this.dotEffects.entries()) {
 if (now >= dotData.expiresAt) {
 this.dotEffects.delete(dotKey);
 } else {
 dotData.accumMs = (dotData.accumMs || 0) + dt;
 if (dotData.accumMs >= 1000 && this.state !== "DEAD") {
 const ticks = Math.floor(dotData.accumMs / 1000);
 dotData.accumMs -= ticks * 1000;
 const dotDmg = Math.max(1, Math.round(dotData.dps * ticks));
 const dotRes = this.takeDamage(dotDmg, dotData.attacker || null, dotKey === "burn", "dot", { isDot: true });
 if (spatialCtx?.onMonsterDotTick) {
 spatialCtx.onMonsterDotTick(this, dotDmg, dotKey, dotRes.isDead, dotData.attacker || null);
 }
 if (dotRes.isDead) return;
 }
 }
 }
 for (const [buffKey, expiresAt] of this.buffs.entries()) {
 if (now >= expiresAt) {
 this.buffs.delete(buffKey);
 }
 }
 if (this.ccEffects.has("taunt") && this.tauntedByPlayerId) {
 this.targetPlayerId = this.tauntedByPlayerId;
 if (this.state === "IDLE" || this.state === "RETURNING") {
 this.state = "CHASE";
 }
 }
 if (this.ccEffects.has("stun") || this.ccEffects.has("freeze")) {
 this.isMoving = false;
 return;
 }
 if (this.isAllyPet && this.ownerPlayerId) {
 let owner = null;
 for (const p of playersMap.values()) {
 if (p && p.id === this.ownerPlayerId) { owner = p; break; }
 }
 if (!owner || owner.isDead || owner.hp <= 0) {
 this.isMoving = false;
 return;
 }
 if (owner.mapId && this.mapId !== owner.mapId) {
 this.mapId = owner.mapId;
 this.x = owner.x + 36;
 this.y = owner.y + 18;
 }
 let enemyTarget = null;
 let bestDist = 340;
 const monMap = spatialCtx?.engine?.monsters;
 if (monMap) {
 for (const m of monMap.values()) {
 if (!m || m.isAllyPet || m.state === "DEAD" || m.hp <= 0 || m.mapId !== this.mapId) continue;
 if (m.ownerPlayerId && m.ownerPlayerId !== owner.id) continue;
 const fightingOwner = m.targetPlayerId === owner.id || m.damageContributors?.has(owner.id);
 const ownerInCombat = (now - Number(owner.lastCombatTime || 0)) < 6000;
 const dOwner = Math.hypot(m.x - owner.x, m.y - owner.y);
 if (fightingOwner || (ownerInCombat && dOwner <= 220)) {
 if (dOwner < bestDist) {
 bestDist = dOwner;
 enemyTarget = m;
 }
 }
 }
 }
 if (enemyTarget) {
 const dx = enemyTarget.x - this.x;
 const dy = enemyTarget.y - this.y;
 const dist = Math.hypot(dx, dy);
 this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
 if (dist > Math.max(48, this.attackRange || 55)) {
 this.isMoving = true;
 this.state = "CHASE";
 this.moveWithSliding(dx, dy, Math.max(this.moveSpeed, owner.moveSpeed || 120) * (dt / 1000));
 } else {
 this.isMoving = false;
 this.state = "ATTACK";
 if (now - (this.lastAttackTime || 0) >= (this.attackCooldown || 1200)) {
 this.lastAttackTime = now;
 const petDmg = Math.max(12, Math.round(this.attack || 25));
 const res = enemyTarget.takeDamage?.(petDmg, owner, false, "physical", {});
 spatialCtx?.engine?.io?.to(this.mapId).emit("combat_event", {
 type: "combat_hit",
 attackerId: owner.id,
 targetId: enemyTarget.instanceId,
 damage: res?.damageTaken ?? petDmg,
 isCrit: false,
 isDead: Boolean(res?.isDead || enemyTarget.hp <= 0),
 x: enemyTarget.x,
 y: enemyTarget.y
 });
 if (enemyTarget.hp <= 0 && spatialCtx?.engine?.handleMonsterDeath) {
 spatialCtx.engine.handleMonsterDeath(enemyTarget, owner).catch((err) => console.error("[DEATH ERR]", err));
 }
 }
 }
 } else {
 const followX = owner.x - 36;
 const followY = owner.y + 18;
 const dx = followX - this.x;
 const dy = followY - this.y;
 const dist = Math.hypot(dx, dy);
 if (dist > 280) {
 this.x = followX;
 this.y = followY;
 this.isMoving = false;
 } else if (dist > 28) {
 this.isMoving = true;
 this.state = "CHASE";
 this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
 this.moveWithSliding(dx, dy, Math.max(this.moveSpeed, owner.moveSpeed || 125) * (dt / 1000));
 } else {
 this.isMoving = false;
 this.state = "IDLE";
 }
 }
 return;
 }
 let target = this.resolveTargetPlayer(playersMap);
 const targetInSafeZone = Boolean(!this.ownerPlayerId && target && this.mapManager?.isInSafeZone(this.mapId, target.x, target.y));
 if (!target || target.hp <= 0 || target.isDead || target.mapId !== this.mapId || targetInSafeZone) {
 if (this.targetPlayerId) {
 this.targetPlayerId = null;
 this.damageContributors.clear();
 }
 target = null;
 const isAggro = (this.behavior === "aggressive" || (this.isBoss && this.behavior !== "passive" && this.behavior !== "neutral"));
 if (isAggro) {
 let closestDist = this.aggroRadius;
 const candidates = spatialCtx?.playerHash
 ? spatialCtx.playerHash.queryRadius(this.x, this.y, this.aggroRadius)
 : playersMap.values();
 for (const player of candidates) {
 if (this.ownerPlayerId && player.id !== this.ownerPlayerId) continue;
 if (player.hp <= 0 || player.isDead || player.mapId !== this.mapId) continue;
 if (player.buffs?.has("stealth")) continue;
 if (player.spawnProtectionUntil && now < player.spawnProtectionUntil) continue;
 if (!this.ownerPlayerId && this.mapManager?.isInSafeZone(this.mapId, player.x, player.y)) continue;
 const isLoboEncruzilhada = this.mapId === "encruzilhadadopomar"
 && String(this.template?.code || this.template?.id || this.code || this.id || "").toLowerCase().includes("lobo");
 if (isLoboEncruzilhada) {
 const mons = spatialCtx?.engine?.monsters || this.gameEngine?.monsters;
 if (mons) {
 let wolfAggroCount = 0;
 for (const om of mons.values()) {
 if (om !== this && om.state !== "DEAD" && om.mapId === "encruzilhadadopomar" && om.targetPlayerId === player.id) {
 const omCode = String(om.template?.code || om.template?.id || om.code || om.id || "").toLowerCase();
 if (omCode.includes("lobo")) wolfAggroCount++;
 }
 }
 if (wolfAggroCount >= 2) continue;
 }
 }
 const aggroMap = spatialCtx?.aggroCountByPlayer;
 const curAggro = aggroMap
 ? (aggroMap.get(player.id) || 0)
 : this.countMonstersTargetingPlayer(player.id, spatialCtx?.engine?.monsters);
 if (!this.isBoss && curAggro >= 3) {
 continue;
 }
 const dist = Math.hypot(player.x - this.x, player.y - this.y);
 if (dist <= closestDist) {
 closestDist = dist;
 target = player;
 }
 }
 if (target) {
 this.targetPlayerId = target.id;
 this.state = "CHASE";
 target.lastCombatTime = now;
 if (spatialCtx?.aggroCountByPlayer) {
 spatialCtx.aggroCountByPlayer.set(target.id, (spatialCtx.aggroCountByPlayer.get(target.id) || 0) + 1);
 }
 if (!this.combatStartTime) this.combatStartTime = now;
 this.onAcquireAggro(target, spatialCtx);
 }
 }
 if (!target && this.state !== "RETURNING" && this.state !== "IDLE" && this.state !== "DEAD") {
 this.targetPlayerId = null;
 this.damageContributors.clear();
 this.state = "RETURNING";
 this.isMoving = true;
 }
 }
 this.evaluateRules("onTimer", { playersMap, dtSec, engine: spatialCtx?.engine || this.gameEngine });
 if (target) {
 if (!this.combatStartTime) this.combatStartTime = now;
 if (!this.secretPhaseChecked && this.specialBehaviors.secretSkipToLastBarIfMapCleared && this.totalPhaseBars > 1) {
 this.secretPhaseChecked = true;
 const eng = spatialCtx?.engine || this.gameEngine;
 if (eng?.hasClearedMapMonsters?.(target, this.mapId)) {
 this.currentPhaseBar = this.totalPhaseBars;
 this.latestShout = { text: "O mapa foi purgado... Fase Final despertada!", time: now };
 }
 }
 if (this.specialBehaviors.regenIfNotKilledSec > 0 && (now - this.combatStartTime) >= this.specialBehaviors.regenIfNotKilledSec * 1000) {
 this.hp = this.maxHp;
 this.combatStartTime = now;
 this.latestShout = { text: "A pedra se recompõe por completo!", time: now };
 }
 if (this.specialBehaviors.critCheckRegenBar) {
 const { intervalSec = 40, windowSec = 30 } = this.specialBehaviors.critCheckRegenBar;
 if (!this.critCheckNextAt) this.critCheckNextAt = now + intervalSec * 1000;
 if (this.critCheckWindowEnd > 0) {
 if (now >= this.critCheckWindowEnd) {
 if (!this.critCheckHitCrit) {
 this.hp = this.maxHp;
 this.latestShout = { text: "Nenhum golpe crítico! Regeneração total!", time: now };
 }
 this.critCheckWindowEnd = 0;
 this.critCheckHitCrit = false;
 this.critCheckNextAt = now + intervalSec * 1000;
 }
 } else if (now >= this.critCheckNextAt) {
 this.critCheckWindowEnd = now + windowSec * 1000;
 this.critCheckHitCrit = false;
 this.latestShout = { text: `Acerte um CRÍTICO em ${windowSec}s ou me curarei!`, time: now };
 }
 }
 if (this.specialBehaviors.pullFleeingTarget && now - this.lastPullTime >= 6000) {
 const dPull = Math.hypot(target.x - this.x, target.y - this.y);
 if (dPull > this.attackRange + 55 && dPull <= 320) {
 this.lastPullTime = now;
 this.executeActions([{ type: "pull" }], { player: target, playersMap, engine: spatialCtx?.engine || this.gameEngine });
 }
 }
 if (this.specialBehaviors.poisonCombustion && !this.poisonCombustionTriggered) {
 const pc = this.specialBehaviors.poisonCombustion;
 if ((this.hp / Math.max(1, this.maxHp)) * 100 <= pc.hpBelowPct) {
 this.poisonCombustionTriggered = true;
 this.poisonCombustionUntil = now + (pc.durationMs || 15000);
 this.latestShout = { text: "Combustão tóxica!", time: now };
 }
 }
 if (this.specialBehaviors.sequentialCycle && !this.ccEffects.has("silence")) {
 const sc = this.specialBehaviors.sequentialCycle;
 const stepInterval = Number(sc.intervalMs) || 8000;
 if (!this.lastSequenceAt) this.lastSequenceAt = now;
 if (Array.isArray(sc.steps) && sc.steps.length > 0 && (now - this.lastSequenceAt) >= stepInterval) {
 this.lastSequenceAt = now;
 const step = sc.steps[this.sequenceIndex % sc.steps.length];
 this.sequenceIndex = (this.sequenceIndex + 1) % sc.steps.length;
 if (step && (!step.chance || Math.random() <= step.chance)) {
 this.executeActions(step.actions, { player: target, playersMap, engine: spatialCtx?.engine || this.gameEngine });
 }
 }
 }
 this.evaluateRules("onHpBelow", { player: target, playersMap, dtSec, engine: spatialCtx?.engine || this.gameEngine });
 this.evaluateRules("onTargetDistance", { player: target, playersMap, dtSec, engine: spatialCtx?.engine || this.gameEngine });
 }
 const fleeThreshold = this.specialBehaviors.fleeBelowHpPercent || 0;
 const shouldFlee = (fleeThreshold > 0 && target && (this.hp / this.maxHp) <= (fleeThreshold / 100));
 this.isFleeing = shouldFlee || (this.fleeUntil && now < this.fleeUntil) || this.ccEffects.has("fear");
 if (this.isFleeing && target && !this.ccEffects.has("root")) {
 const fx = this.x - target.x;
 const fy = this.y - target.y;
 const step = this.speed * 1.15 * dtSec;
 this.moveWithSliding(fx, fy, step);
 this.facing = Math.abs(fx) > Math.abs(fy) ? (fx > 0 ? "right" : "left") : (fy > 0 ? "down" : "up");
 this.isMoving = true;
 this.checkAntiStuck(dt);
 return;
 }
 const tpCd = this.specialBehaviors.teleportCooldownMs || 0;
 if (tpCd > 0 && target && this.state === "CHASE") {
 if (!this.lastTeleportTime) this.lastTeleportTime = now;
 if (now - this.lastTeleportTime >= tpCd) {
 this.lastTeleportTime = now;
 const angle = Math.random() * Math.PI * 2;
 const offset = 40 + Math.random() * 30;
 const rawTx = target.x + Math.cos(angle) * offset;
 const rawTy = target.y + Math.sin(angle) * offset;
 const freeTp = this.mapManager ? this.mapManager.findNearestWalkable(this.mapId, rawTx, rawTy, 6, { avoidSafeZone: true }) : { x: rawTx, y: rawTy };
 this.x = freeTp.x;
 this.y = freeTp.y;
 this.teleported = true;
 } else {
 this.teleported = false;
 }
 } else {
 this.teleported = false;
 }
 if (this.state === "CHASE" && target) {
 const dx = target.x - this.x;
 const dy = target.y - this.y;
 const dist = Math.hypot(dx, dy);
 const distFromSpawn = Math.hypot(this.x - this.spawnX, this.y - this.spawnY);
 const cfgLeash = Number(gameData.settings?.get("monster_max_leash_px"));
 const baseLeash = (Number.isFinite(cfgLeash) && cfgLeash >= 200)
 ? Math.max(cfgLeash, this.leashRange)
 : Math.max(650, this.leashRange * 1.5);
 const underRecentFire = (now - (this.lastDamageTime || 0)) < 8000;
 const maxLeashDist = underRecentFire ? (baseLeash + 320) : baseLeash;
 if (distFromSpawn > maxLeashDist) {
 this.targetPlayerId = null;
 this.damageContributors.clear();
 this.state = "RETURNING";
 this.isMoving = true;
 return;
 }
 if (Math.abs(dx) > Math.abs(dy)) {
 this.facing = dx > 0 ? "right" : "left";
 } else {
 this.facing = dy > 0 ? "down" : "up";
 }
 const readySkill = (now - this.lastAttackTime >= this.attackCooldown) ? this.pickReadySkill(dist, now) : null;
 const combatRingDist = Math.max(24, this.attackRange);
 if (readySkill || dist <= combatRingDist) {
 this.isMoving = false;
 if (now - this.lastAttackTime >= this.attackCooldown) {
 this.lastAttackTime = now;
 this.evaluateRules("onAttack", { player: target, playersMap, engine: spatialCtx?.engine || this.gameEngine });
 if (onMonsterAttack) {
 onMonsterAttack(this, target, readySkill);
 }
 if (target && !target.isDead && typeof target.applyCC === "function") {
 const mCode = String(this.template?.code || this.code || "").toLowerCase();
 let debuffSpec = null;
 if (/afogador|rato|damadapeste|arachna|aracna|bruxaquatica|carnical|endriuga|harrisi/.test(mCode)) {
 debuffSpec = { key: "poison", chance: 0.30, dur: 5000 };
 } else if (/aparicao|jenny|liche|bruxasepulcral|nithral/.test(mCode)) {
 debuffSpec = { key: "slow", chance: 0.25, dur: 4500 };
 } else if (/lobo|urso|grifo|cocatriz|ekkimu|fiend|fetulho|barghest/.test(mCode)) {
 debuffSpec = { key: "bleed", chance: 0.22, dur: 5000 };
 }
 if (debuffSpec && Math.random() < debuffSpec.chance) {
 const applied = target.applyCC(debuffSpec.key, debuffSpec.dur);
 if (applied) {
 const engIo = (spatialCtx?.engine || this.gameEngine)?.io;
 engIo?.to(this.mapId).emit("combat_event", {
 type: "debuff_applied",
 playerId: target.id,
 effect: debuffSpec.key,
 durationMs: debuffSpec.dur
 });
 if (target.socketId) {
 engIo?.to(target.socketId).emit("self_stats", target.toSelfStats());
 }
 }
 }
 }
 }
 } else if (!this.ccEffects.has("root")) {
 let currentSpeed = this.speed * 0.82;
 if (this.buffs.has("buff_speed")) currentSpeed *= 1.35;
 if (this.specialBehaviors.rushParalyzedTarget && (target.buffs?.has("paralyze") || target.buffs?.has("stun"))) {
 currentSpeed *= 1.85;
 }
 if (this.ccEffects.has("slow")) currentSpeed *= 0.5;
 const step = currentSpeed * dtSec;
 this.moveWithSliding(dx, dy, step);
 this.isMoving = true;
 } else {
 this.isMoving = false;
 }
 } else if (this.state === "RETURNING") {
 const dx = this.spawnX - this.x;
 const dy = this.spawnY - this.y;
 const dist = Math.hypot(dx, dy);
 if (now - this.lastDamageTime >= 3500) {
 const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
 this.hp = Math.min(this.maxHp, this.hp + (this.maxHp * 0.15 * antiHealMult) * dtSec);
 }
 if (dist < 10) {
 this.x = this.spawnX;
 this.y = this.spawnY;
 this.targetWanderX = this.spawnX;
 this.targetWanderY = this.spawnY;
 if (now - this.lastDamageTime >= 3500) {
 this.hp = this.maxHp;
 }
 this.state = "IDLE";
 this.isMoving = false;
 this.targetPlayerId = null;
 this.damageContributors.clear();
 this.resetCombatState();
 } else {
 const step = this.speed * 0.9 * dtSec;
 this.moveWithSliding(dx, dy, step);
 this.isMoving = true;
 this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
 }
 } else if (this.state === "IDLE") {
 const effectiveRoam = (this.roamRadius && this.roamRadius > 0)
 ? Math.min(120, Math.max(35, Number(this.roamRadius)))
 : (this.isBoss ? 45 : 70);
 this.idleTimer -= dt;
 if (this.idleTimer <= 0) {
 this.idleTimer = 2800 + Math.random() * 3200;
 const angle = Math.random() * Math.PI * 2;
 const radius = 35 + Math.random() * Math.max(10, effectiveRoam - 35);
 const candX = this.spawnX + Math.cos(angle) * radius;
 const candY = this.spawnY + Math.sin(angle) * radius;
 if (!this.isPositionBlocked(candX, candY)) {
 this.targetWanderX = candX;
 this.targetWanderY = candY;
 } else {
 this.targetWanderX = this.spawnX;
 this.targetWanderY = this.spawnY;
 }
 }
 const dx = (this.targetWanderX ?? this.spawnX) - this.x;
 const dy = (this.targetWanderY ?? this.spawnY) - this.y;
 const dist = Math.hypot(dx, dy);
 if (dist > 4) {
 const step = (this.speed * 0.36) * dtSec;
 const moved = this.moveWithSliding(dx, dy, step);
 if (moved < 0.05) {
 this.targetWanderX = this.spawnX;
 this.targetWanderY = this.spawnY;
 this.idleTimer = 1800 + Math.random() * 1500;
 this.isMoving = false;
 } else {
 this.isMoving = true;
 if (Math.abs(dx) > Math.abs(dy)) {
 this.facing = dx > 0 ? "right" : "left";
 } else {
 this.facing = dy > 0 ? "down" : "up";
 }
 }
 } else {
 this.isMoving = false;
 }
 }
 this.checkAntiStuck(dt);
 }
 applySoftMonsterSeparation(dtSec, monsterHash) {
 const minSep = 30;
 const neighbors = monsterHash.queryRadius(this.x, this.y, minSep + 8);
 if (neighbors.length <= 1) return;
 let pushX = 0;
 let pushY = 0;
 let maxOverlap = 0;
 for (let i = 0; i < neighbors.length; i++) {
 const other = neighbors[i];
 if (other === this || other.state === "DEAD" || other.mapId !== this.mapId) continue;
 let dx = this.x - other.x;
 let dy = this.y - other.y;
 let dist = Math.hypot(dx, dy);
 if (dist >= minSep) continue;
 if (dist < 0.01) {
 const seed = (String(this.instanceId).charCodeAt(String(this.instanceId).length - 1) || 1) * 1.618;
 dx = Math.cos(seed);
 dy = Math.sin(seed);
 dist = 1;
 }
 const overlap = minSep - dist;
 if (overlap > maxOverlap) maxOverlap = overlap;
 const strength = overlap / minSep;
 pushX += (dx / dist) * strength;
 pushY += (dy / dist) * strength;
 }
 const mag = Math.hypot(pushX, pushY);
 if (mag > 0.01) {
 const step = Math.min(20, Math.max(4.5, maxOverlap * 0.45, this.speed * 0.75 * dtSec * Math.min(1.8, mag)));
 const nx = this.x + (pushX / mag) * step;
 const ny = this.y + (pushY / mag) * step;
 if (!this.isPositionBlocked(nx, ny)) {
 this.x = nx;
 this.y = ny;
 } else if (!this.isPositionBlocked(nx, this.y)) {
 this.x = nx;
 } else if (!this.isPositionBlocked(this.x, ny)) {
 this.y = ny;
 }
 }
 }
 getActiveAttackersCount(contextPlayer = null) {
 const engaged = new Set();
 const partyIds = new Set();
 const playersMap = this.gameEngine?.players;
 const playersById = this.gameEngine?.playersById;
 if (contextPlayer && contextPlayer.id) {
 engaged.add(contextPlayer.id);
 if (contextPlayer.partyId) partyIds.add(contextPlayer.partyId);
 }
 if (this.damageContributors && this.damageContributors.size > 0) {
 for (const pid of this.damageContributors.keys()) {
 if (!playersMap && !playersById) {
 engaged.add(pid);
 continue;
 }
 const p = playersById?.get(pid) || playersMap?.get(pid);
 if (p && p.mapId === this.mapId && !p.isDead && p.hp > 0) {
 engaged.add(pid);
 if (p.partyId) partyIds.add(p.partyId);
 }
 }
 }
 if (playersMap && partyIds.size > 0) {
 for (const p of playersMap.values()) {
 if (!p || p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
 if (p.partyId && partyIds.has(p.partyId)) {
 if (Math.hypot(p.x - this.x, p.y - this.y) <= 650) {
 engaged.add(p.id);
 }
 }
 }
 }
 return Math.max(1, engaged.size);
 }
 getGroupDamageTakenMultiplier(attackerPlayer = null) {
 const count = this.getActiveAttackersCount(attackerPlayer);
 if (count <= 1) return 1.0;
 const isBoss = Boolean(this.isBoss || this.template?.is_boss);
 if (isBoss) {
 if (count === 2) return 0.65;
 if (count === 3) return 0.50;
 return 0.38;
 }
 if (count === 2) return 0.72;
 if (count === 3) return 0.56;
 return 0.44;
 }
 getGroupDamageDealtMultiplier(targetPlayer = null) {
 const count = this.getActiveAttackersCount(targetPlayer);
 if (count >= 2) {
 return 1 + Math.min(0.40, (count - 1) * 0.12);
 }
 const monLvl = Number(this.level || this.template?.level || 1);
 return monLvl >= 10 ? 1.15 : 1.0;
 }
```

// FILE: src/game/Monster.js (L990-L1656 of 1656)
```js
 takeDamage(amount, attackerPlayer, isMagic = false, damageType = "physical", options = {}) {
 if (this.state === "DEAD" || this.hp <= 0 || this._deathHandled) {
 return { damageTaken: 0, isDead: false };
 }
 if (this.intangibleUntil && Date.now() < this.intangibleUntil) {
 return { damageTaken: 0, intangible: true, isDead: false };
 }
 if (attackerPlayer && !options.levelScaled) {
 const monLvl = Number(this.level || this.template?.level || 1);
 const plyLvl = Number(attackerPlayer.level || 1);
 if (monLvl > plyLvl) {
 const diff = Math.min(10, monLvl - plyLvl);
 amount = Math.max(1, Math.round(amount * (1 - diff * 0.04)));
 }
 }
 if (this.forceFieldUntil && Date.now() < this.forceFieldUntil) {
 const redPct = Math.min(95, Math.max(0, Number(this.forceFieldReductionPct || 80)));
 amount = Math.max(1, Math.round(amount * (1 - redPct / 100)));
 this.forceFieldBreakRemaining = Math.max(0, Number(this.forceFieldBreakRemaining || 0) - amount);
 if (this.forceFieldBreakRemaining <= 0) {
 this.forceFieldUntil = 0;
 this.latestShout = { text: "Campo de Força rompido! A regeneração foi interrompida!", time: Date.now() };
 }
 }
 const immunities = this.specialBehaviors.immunities || [];
 if (immunities.length > 0 && !options.isDot) {
 if (isMagic && immunities.includes("magic")) {
 return { damageTaken: 0, immune: true, isDead: false };
 }
 if (immunities.includes("physical") && (!isMagic || damageType === "physical")) {
 return { damageTaken: 0, immune: true, isDead: false };
 }
 if (attackerPlayer?.weaponType && immunities.includes(attackerPlayer.weaponType)) {
 return { damageTaken: 0, immune: true, isDead: false };
 }
 }
 if (this.isWrongClone && this.parentBossId && !options.isDot) {
 const parent = this.gameEngine?.monsters?.get(this.parentBossId);
 if (parent && parent.state !== "DEAD") {
 parent.hp = Math.min(parent.maxHp, parent.hp + Math.round(parent.maxHp * 0.15));
 parent.latestShout = { text: "Ilusão! Sua lâmina me fortalece!", time: Date.now() };
 }
 this.hp = 0;
 this.state = "DEAD";
 this.isMoving = false;
 this.summonExpiresAt = Date.now();
 return { damageTaken: 0, immune: true, isDead: false, wrongClone: true };
 }
 if (this.specialBehaviors.fireInstantKillExplode && options.isFire && !options.isDot) {
 this.fireExploded = true;
 const lethal = Math.max(1, Math.round(this.hp));
 this.hp = 0;
 this.state = "DEAD";
 this.isMoving = false;
 this.evaluateRules("onDeath", { player: attackerPlayer, engine: this.gameEngine });
 const jitter = (Math.random() * 0.4 - 0.2) * this.respawnSec;
 this.respawnAt = Date.now() + Math.max(5, this.respawnSec + jitter) * 1000;
 return { damageTaken: lethal, isDead: true, reflected: 0, fireExploded: true };
 }
 if (!isMagic && !options.isDot) {
 if (this.specialBehaviors.physBlockChance > 0 && Math.random() * 100 < this.specialBehaviors.physBlockChance) {
 return { damageTaken: 0, blocked: true, isDead: false };
 }
 if (this.specialBehaviors.physDodgeChance > 0 && Math.random() * 100 < this.specialBehaviors.physDodgeChance) {
 return { damageTaken: 0, dodged: true, isDead: false };
 }
 }
 const rawDefBase = isMagic ? (this.magicDef ?? this.defense) : this.defense;
 let effectiveDefense = this.buffs.has("buff_defense") ? Math.round(rawDefBase * 1.5) : rawDefBase;
 if (!isMagic && this.ccEffects.has("armor_shred")) {
 effectiveDefense = Math.round(effectiveDefense * 0.55);
 }
 if (isMagic && this.ccEffects.has("magic_shred")) {
 effectiveDefense = Math.round(effectiveDefense * 0.55);
 }
 if (options.ignoreDef) {
 effectiveDefense = 0;
 } else if (options.armorPenPct && options.armorPenPct > 0) {
 effectiveDefense = Math.max(0, Math.round(effectiveDefense * (1 - Math.min(1, options.armorPenPct))));
 }
 const reduction = effectiveDefense / (effectiveDefense + 70);
 let netDamage = Math.max(1, Math.round(amount * (1 - reduction)));
 if (isMagic && this.specialBehaviors.magicDmgReductionPct > 0) {
 netDamage = Math.max(1, Math.round(netDamage * (1 - Math.min(95, this.specialBehaviors.magicDmgReductionPct) / 100)));
 }
 if (!options.isCrit && this.specialBehaviors.nonCritDmgMult > 0 && !options.isDot) {
 netDamage = Math.max(1, Math.round(netDamage * this.specialBehaviors.nonCritDmgMult));
 }
 if (this.ccEffects.has("vulnerability")) {
 netDamage = Math.round(netDamage * 1.30);
 }
 const groupResMult = this.getGroupDamageTakenMultiplier(attackerPlayer);
 if (groupResMult < 1) {
 netDamage = Math.max(1, Math.round(netDamage * groupResMult));
 }
 if (isMagic && this.specialBehaviors.magicHitStackAtkPct > 0 && !options.isDot) {
 this.magicHitStacks = Math.min(20, (this.magicHitStacks || 0) + 1);
 }
 if (options.isCrit && this.critCheckWindowEnd > Date.now()) {
 this.critCheckHitCrit = true;
 }
 if (attackerPlayer && !options.isDot && this.specialBehaviors.counterPoisonChance > 0 && Math.random() * 100 < this.specialBehaviors.counterPoisonChance) {
 attackerPlayer.applyCC?.("poison", 4000);
 }
 this.hp -= netDamage;
 this.lastDamageTime = Date.now();
 if (attackerPlayer) {
 const prev = this.damageContributors.get(attackerPlayer.id) || 0;
 this.damageContributors.set(attackerPlayer.id, prev + netDamage);
 }
 let reflectedDamage = 0;
 const reflectActive = this.totalPhaseBars <= 1 || this.currentPhaseBar === 1;
 if (reflectActive && this.specialBehaviors.reflectDamagePercent && this.specialBehaviors.reflectDamagePercent > 0 && attackerPlayer) {
 reflectedDamage = Math.round(netDamage * (this.specialBehaviors.reflectDamagePercent / 100));
 if (reflectedDamage > 0) {
 if (this.gameEngine?.damagePlayer) {
 this.gameEngine.damagePlayer(attackerPlayer, reflectedDamage, {}, this.name || "Reflexão");
 } else {
 attackerPlayer.takeDamage(reflectedDamage);
 }
 }
 }
 if (attackerPlayer && this.state !== "DEAD") {
 const wasIdle = this.state === "IDLE" || !this.targetPlayerId;
 const alreadyTargeting = this.targetPlayerId === attackerPlayer.id;
 const underCap = this.isBoss || alreadyTargeting || this.countMonstersTargetingPlayer(attackerPlayer.id) < 3;
 if (underCap) {
 if (!this.ccEffects.has("taunt") || !this.tauntedByPlayerId) {
 this.targetPlayerId = attackerPlayer.id;
 }
 this.state = "CHASE";
 if (!this.combatStartTime) this.combatStartTime = Date.now();
 if (wasIdle) this.onAcquireAggro(attackerPlayer, { engine: this.gameEngine });
 }
 }
 if (this.hp <= 0) {
 if (this.currentPhaseBar < this.totalPhaseBars) {
 this.currentPhaseBar += 1;
 this.hp = this.maxHp;
 this.latestShout = { text: `FASE ${this.currentPhaseBar} / ${this.totalPhaseBars}!`, time: Date.now() };
 if (this.currentPhaseBar === 2 && this.specialBehaviors.phaseBars >= 3) {
 this.executeActions([{ type: "summon", durationSec: 30, maxActive: 2 }], { player: attackerPlayer, engine: this.gameEngine });
 }
 return { damageTaken: netDamage, isDead: false, phaseChanged: this.currentPhaseBar, reflected: reflectedDamage };
 }
 this.hp = 0;
 this.state = "DEAD";
 this.isMoving = false;
 this.targetPlayerId = null;
 this.ccEffects.clear();
 this.dotEffects.clear();
 this.forceFieldUntil = 0;
 this.evaluateRules("onDeath", { player: attackerPlayer, engine: this.gameEngine });
 const jitter = (Math.random() * 0.4 - 0.2) * this.respawnSec;
 const finalSec = Math.max(5, this.respawnSec + jitter);
 this.respawnAt = Date.now() + finalSec * 1000;
 return { damageTaken: netDamage, isDead: true, reflected: reflectedDamage };
 }
 this.evaluateRules("onHit", { player: attackerPlayer, damage: netDamage, engine: this.gameEngine });
 return { damageTaken: netDamage, isDead: false, reflected: reflectedDamage };
 }
 executeActions(actions, context) {
 if (!Array.isArray(actions)) return;
 const { player, playersMap } = context || {};
 const now = Date.now();
 for (const act of actions) {
 if (!act || !act.type) continue;
 switch (act.type) {
 case "teleport": {
 const tgt = player || this.resolveTargetPlayer(playersMap);
 if (tgt) {
 const offset = 45;
 let destX = null;
 let destY = null;
 for (let attempt = 0; attempt < 8; attempt++) {
 const angle = (Math.PI * 2 * attempt) / 8 + Math.random() * 0.4;
 const cx = tgt.x + Math.cos(angle) * offset;
 const cy = tgt.y + Math.sin(angle) * offset;
 if (!this.isPositionBlocked(cx, cy) && !this.mapManager?.isInSafeZone?.(this.mapId, cx, cy)) {
 destX = cx;
 destY = cy;
 break;
 }
 }
 if (destX === null && this.mapManager?.findNearestWalkable) {
 const safePos = this.mapManager.findNearestWalkable(this.mapId, tgt.x, tgt.y, 6);
 if (safePos && !this.mapManager.isInSafeZone?.(this.mapId, safePos.x, safePos.y)) {
 destX = safePos.x;
 destY = safePos.y;
 }
 }
 if (destX !== null && destY !== null) {
 this.x = destX;
 this.y = destY;
 this.teleported = true;
 }
 }
 break;
 }
 case "teleport_center": {
 let cx = this.spawnX;
 let cy = this.spawnY;
 if (this.isPositionBlocked(cx, cy) || this.mapManager?.isInSafeZone?.(this.mapId, cx, cy)) {
 const fb = this.mapManager?.findNearestWalkable?.(this.mapId, cx, cy, 8);
 if (fb && !this.mapManager?.isInSafeZone?.(this.mapId, fb.x, fb.y)) {
 cx = fb.x;
 cy = fb.y;
 }
 }
 this.x = cx;
 this.y = cy;
 this.teleported = true;
 break;
 }
 case "force_field": {
 const dur = Number(act.durationMs) || 10000;
 this.forceFieldUntil = now + dur;
 this.forceFieldReductionPct = Number(act.damageReductionPct ?? 80);
 this.forceFieldRegenPctPerSec = Number(act.regenPctPerSec ?? 1.8);
 this.forceFieldBreakRemaining = Number(act.breakDamage ?? 1800);
 if (this.gameEngine?.io) {
 this.gameEngine.io.to(this.mapId).emit("combat_event", {
 type: "boss_vfx",
 monsterId: this.instanceId,
 x: this.x,
 y: this.y,
 vfx: act.vfx || "anim_30FPS_FA01_09_Barrier"
 });
 }
 break;
 }
 case "apply_status": {
 const st = act.status || act.effect;
 if (player && st && typeof player.applyCC === "function") {
 player.applyCC(st, Number(act.durationMs) || 2200);
 }
 break;
 }
 case "invisibility": {
 const dur = Number(act.durationMs) || 3000;
 this.invisibleUntil = now + dur;
 this.isInvisible = true;
 this.lastInvisTime = now;
 break;
 }
 case "intangible": {
 const dur = Number(act.durationMs) || 20000;
 this.intangibleUntil = now + dur;
 this.isInvisible = true;
 this.healOnKillPct = Number(act.healOnKillPct) || 0;
 break;
 }
 case "retreat_grids": {
 const tgt = player || this.resolveTargetPlayer(playersMap);
 if (tgt) {
 const grids = Number(act.grids) || 3;
 const fx = this.x - tgt.x;
 const fy = this.y - tgt.y;
 this.moveWithSliding(fx, fy, grids * 32);
 }
 break;
 }
 case "flee": {
 this.isFleeing = true;
 this.fleeUntil = now + (act.durationMs || 4000);
 break;
 }
 case "healPercent": {
 const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
 const pct = (act.minPct !== undefined && act.maxPct !== undefined)
 ? Math.floor(Number(act.minPct) + Math.random() * (Number(act.maxPct) - Number(act.minPct) + 1))
 : (Number(act.amount) || 10);
 const amt = ((this.maxHp * pct) / 100) * antiHealMult;
 this.hp = Math.min(this.maxHp, this.hp + amt);
 break;
 }
 case "shout": {
 this.latestShout = { text: act.text || "...", time: now };
 break;
 }
 case "applyEffect": {
 if (player && act.effect && typeof player.applyCC === "function") {
 player.applyCC(act.effect, act.durationMs || 3000);
 }
 break;
 }
 case "buff_speed": {
 this.buffs.set("buff_speed", now + (Number(act.durationMs) || 8000));
 break;
 }
 case "buff_defense": {
 this.buffs.set("buff_defense", now + (Number(act.durationMs) || 8000));
 break;
 }
 case "explode": {
 const rad = act.radius || 100;
 const dmg = act.damage || 50;
 if (playersMap) {
 for (const p of playersMap.values()) {
 if (p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
 if (p.spawnProtectionUntil && now < p.spawnProtectionUntil) continue;
 if (this.mapManager?.isInSafeZone(p.mapId, p.x, p.y)) continue;
 if (!this.isPlayerEngagedInFight(p, playersMap)) continue;
 if (Math.hypot(p.x - this.x, p.y - this.y) <= rad) {
 const eng = context?.engine || this.gameEngine;
 if (eng?.damagePlayer) {
 eng.damagePlayer(p, dmg, {}, this.name || "Inimigo");
 } else {
 p.takeDamage(dmg);
 }
 }
 }
 }
 break;
 }
 case "increase_cooldown": {
 const tgt = player || this.resolveTargetPlayer(playersMap);
 if (tgt && typeof tgt.increaseSkillCooldowns === "function") {
 tgt.increaseSkillCooldowns(Number(act.seconds) || 4, Boolean(act.doubleOneSkill));
 }
 break;
 }
 case "force_hero_switch": {
 const tgt = player || this.resolveTargetPlayer(playersMap);
 const eng = context?.engine || this.gameEngine;
 if (tgt && eng?.forcePlayerHeroSwitch) {
 eng.forcePlayerHeroSwitch(tgt, this);
 }
 break;
 }
 case "charm_ally_attack": {
 const tgt = player || this.resolveTargetPlayer(playersMap);
 if (tgt && this.damageContributors.size > 1) {
 tgt.buffs.set("charm_ally_attack", {
 expiresAt: now + (Number(act.durationMs) || 10000),
 lastTickAt: 0
 });
 }
 break;
 }
 case "necro_antiheal": {
 const tgt = player || this.resolveTargetPlayer(playersMap);
 if (tgt) {
 tgt.buffs.set("necro_antiheal", { expiresAt: now + 300000, sourceMonsterId: this.instanceId });
 }
 break;
 }
 case "pull": {
 const tgt = player || this.resolveTargetPlayer(playersMap);
 if (tgt && !tgt.isDead) {
 const angle = Math.atan2(tgt.y - this.y, tgt.x - this.x);
 const destX = Math.round(this.x + Math.cos(angle) * 34);
 const destY = Math.round(this.y + Math.sin(angle) * 34);
 const free = this.mapManager ? this.mapManager.findNearestWalkable(this.mapId, destX, destY, 4) : { x: destX, y: destY };
 tgt.x = free.x;
 tgt.y = free.y;
 tgt.resetMovementBudget?.();
 const eng = context?.engine || this.gameEngine;
 const sock = eng?.io?.sockets?.sockets?.get(tgt.socketId);
 sock?.emit("correct_position", { x: tgt.x, y: tgt.y });
 }
 break;
 }
 case "knockback": {
 const tgt = player || this.resolveTargetPlayer(playersMap);
 if (tgt && !tgt.isDead && !tgt.getStanceMods?.()?.knockbackImmune) {
 const angle = Math.atan2(tgt.y - this.y, tgt.x - this.x);
 const destX = Math.round(tgt.x + Math.cos(angle) * 70);
 const destY = Math.round(tgt.y + Math.sin(angle) * 70);
 const free = this.mapManager ? this.mapManager.findNearestWalkable(this.mapId, destX, destY, 4) : { x: destX, y: destY };
 tgt.x = free.x;
 tgt.y = free.y;
 tgt.resetMovementBudget?.();
 const eng = context?.engine || this.gameEngine;
 const sock = eng?.io?.sockets?.sockets?.get(tgt.socketId);
 sock?.emit("correct_position", { x: tgt.x, y: tgt.y });
 }
 break;
 }
 case "lifesteal_rng": {
 const tgt = player || this.resolveTargetPlayer(playersMap);
 if (tgt && !tgt.isDead) {
 const minP = Number(act.minPct) || 5;
 const maxP = Number(act.maxPct) || 20;
 const pct = minP + Math.random() * Math.max(0, maxP - minP);
 const drainAmt = Math.max(10, Math.round(tgt.hp * (pct / 100)));
 const engDrain = context?.engine || this.gameEngine;
 const res = engDrain?.damagePlayer
 ? engDrain.damagePlayer(tgt, drainAmt, { ignoreArmor: true }, this.name || "Dreno")
 : tgt.takeDamage(drainAmt, true);
 if (res.damageTaken > 0) {
 this.hp = Math.min(this.maxHp, this.hp + res.damageTaken);
 }
 }
 break;
 }
 case "summon": {
 const eng = context?.engine || this.gameEngine;
 if (eng?.spawnTemporarySummon) {
 const safeAct = act.templateId
 ? act
 : { ...act, templateId: this.isBoss ? "lobo" : (this.templateId || "lobo") };
 eng.spawnTemporarySummon(this, safeAct);
 }
 break;
 }
 case "clone": {
 const eng = context?.engine || this.gameEngine;
 if (eng?.spawnBossClone) {
 eng.spawnBossClone(this, act);
 }
 break;
 }
 }
 }
 }
 isPlayerEngagedInFight(player, playersMap) {
 if (!player) return false;
 if (!this.isBoss && this.damageContributors.size === 0 && !this.targetPlayerId) return true;
 if (player.id === this.targetPlayerId || this.damageContributors.has(player.id)) return true;
 if (player.partyId && playersMap) {
 for (const other of playersMap.values()) {
 if (other.partyId === player.partyId && (other.id === this.targetPlayerId || this.damageContributors.has(other.id))) {
 return true;
 }
 }
 }
 return false;
 }
 onAcquireAggro(targetPlayer, ctx = {}) {
 if (!this.specialBehaviors.assistNearbyOnAggro || !targetPlayer) return;
 const eng = ctx?.engine || this.gameEngine;
 if (!eng?.monsters) return;
 const aggroMap = ctx?.aggroCountByPlayer;
 let activeCount = aggroMap
 ? (aggroMap.get(targetPlayer.id) || 1)
 : (1 + this.countMonstersTargetingPlayer(targetPlayer.id, eng.monsters));
 if (activeCount >= 3) return;
 for (const other of eng.monsters.values()) {
 if (activeCount >= 3) break;
 if (other === this || other.state === "DEAD" || other.mapId !== this.mapId) continue;
 if (other.templateId !== this.templateId) continue;
 if (other.targetPlayerId) continue;
 if (Math.hypot(other.x - this.x, other.y - this.y) <= 320) {
 other.targetPlayerId = targetPlayer.id;
 other.state = "CHASE";
 other.combatStartTime = Date.now();
 activeCount++;
 if (aggroMap) aggroMap.set(targetPlayer.id, activeCount);
 }
 }
 }
 evaluateRules(trigger, context) {
 if (this.ccEffects.has("silence")) return;
 const rules = this.specialBehaviors?.rules;
 if (!Array.isArray(rules) || rules.length === 0) return;
 const now = Date.now();
 for (const rule of rules) {
 if (rule.trigger !== trigger) continue;
 if (rule.phaseBar && Number(rule.phaseBar) !== this.currentPhaseBar) continue;
 if (rule._executedOnce && rule.once) continue;
 if (rule.trigger === "onHpBelow") {
 const threshold = rule.threshold || rule.condition?.hpPercentBelow || 30;
 if ((this.hp / this.maxHp) * 100 > threshold) continue;
 }
 if (rule.trigger === "onTimer") {
 const interval = rule.intervalMs || rule.condition?.intervalMs || 8000;
 if (!rule._lastTriggerTime) rule._lastTriggerTime = now;
 if (now - rule._lastTriggerTime < interval) continue;
 rule._lastTriggerTime = now;
 }
 if (rule.trigger === "onHit") {
 const chance = rule.chance || rule.condition?.chance || 1.0;
 if (Math.random() > chance) continue;
 }
 if (rule.trigger === "onAttack") {
 const chance = rule.chance || rule.condition?.chance || 1.0;
 if (Math.random() > chance) continue;
 }
 if (rule.trigger === "onTargetDistance") {
 const tgt = context?.player || this.resolveTargetPlayer(context?.playersMap);
 if (!tgt) continue;
 const d = Math.hypot(tgt.x - this.x, tgt.y - this.y);
 if (rule.condition?.distanceAbove && d <= rule.condition.distanceAbove) continue;
 if (rule.condition?.distanceBelow && d >= rule.condition.distanceBelow) continue;
 }
 this.executeActions(rule.actions, context);
 if (rule.once) rule._executedOnce = true;
 }
 }
 applyCC(effectType, durationMs, extra = {}) {
 const exp = Date.now() + durationMs;
 this.ccEffects.set(effectType, exp);
 if (effectType === "taunt" && extra.tauntedByPlayerId) {
 this.tauntedByPlayerId = extra.tauntedByPlayerId;
 this.targetPlayerId = extra.tauntedByPlayerId;
 if (this.state !== "DEAD") this.state = "CHASE";
 }
 if (["burn", "bleed", "poison"].includes(effectType)) {
 const dps = Math.max(4, Number(extra.dps) || 14);
 this.dotEffects.set(effectType, {
 dps,
 expiresAt: exp,
 attacker: extra.attacker || null,
 accumMs: 0
 });
 }
 }
 resetCombatState() {
 this.ccEffects.clear();
 this.dotEffects.clear();
 this.tauntedByPlayerId = null;
 this.buffs.clear();
 this.damageContributors.clear();
 this.respawnAt = 0;
 this.combatStartTime = 0;
 this.magicHitStacks = 0;
 this.currentPhaseBar = 1;
 this.secretPhaseChecked = false;
 this.critCheckNextAt = 0;
 this.critCheckWindowEnd = 0;
 this.critCheckHitCrit = false;
 this.combatDeathsCount = 0;
 this.poisonCombustionUntil = 0;
 this.poisonCombustionTriggered = false;
 this.fireExploded = false;
 this.intangibleUntil = 0;
 this.invisibleUntil = 0;
 this.forceFieldUntil = 0;
 this.forceFieldBreakRemaining = 0;
 this._deathHandled = false;
 this.healOnKillPct = 0;
 this.isInvisible = false;
 this.sequenceIndex = 0;
 this.lastSequenceAt = 0;
 this.skillCooldowns.clear();
 if (Array.isArray(this.specialBehaviors?.rules)) {
 for (const r of this.specialBehaviors.rules) {
 r._executedOnce = false;
 r._lastTriggerTime = 0;
 }
 }
 this.gameEngine?.onBossReset?.(this);
 this.activeSummonIds.clear();
 }
 respawn() {
 const angle = Math.random() * Math.PI * 2;
 const offset = 35 + Math.random() * 45;
 const rawX = Math.round(this.spawnX + Math.cos(angle) * offset);
 const rawY = Math.round(this.spawnY + Math.sin(angle) * offset);
 const freePos = this.mapManager
 ? this.mapManager.findNearestWalkable(this.mapId, rawX, rawY, 10)
 : { x: rawX, y: rawY };
 this.x = freePos.x;
 this.y = freePos.y;
 this.lastSpawnX = this.x;
 this.lastSpawnY = this.y;
 this._stuckTimer = 0;
 this._stuckCheckX = this.x;
 this._stuckCheckY = this.y;
 this.hp = this.maxHp;
 this.state = "IDLE";
 this.targetPlayerId = null;
 this.isMoving = false;
 this.resetCombatState();
 }
 toSnapshot() {
 const now = Date.now();
 let specialTimer = null;
 if (this.state !== "DEAD" && this.targetPlayerId) {
 if (this.critCheckWindowEnd > now && this.specialBehaviors.critCheckRegenBar) {
 const totalMs = (Number(this.specialBehaviors.critCheckRegenBar.windowSec) || 30) * 1000;
 specialTimer = { label: "CRÍTICO!", remainingMs: Math.max(0, this.critCheckWindowEnd - now), totalMs, type: "crit" };
 } else if (this.specialBehaviors.regenIfNotKilledSec > 0 && this.combatStartTime > 0) {
 const totalMs = Number(this.specialBehaviors.regenIfNotKilledSec) * 1000;
 const rem = Math.max(0, totalMs - (now - this.combatStartTime));
 specialTimer = { label: "REGEN", remainingMs: rem, totalMs, type: "regen" };
 }
 }
 return {
 instanceId: this.instanceId,
 templateId: this.templateId,
 name: this.template.name,
 type: this.template.type,
 sprite: this.sprite,
 frameW: this.frameW,
 frameH: this.frameH,
 scale: this.scale,
 isBoss: this.isBoss,
 level: this.level,
 x: Math.round(this.x),
 y: Math.round(this.y),
 facing: this.facing,
 isMoving: this.isMoving,
 hp: Math.round(this.hp),
 maxHp: this.maxHp,
 phaseBar: this.currentPhaseBar,
 totalPhaseBars: this.totalPhaseBars,
 specialTimer,
 state: this.state,
 isInvisible: !!this.isInvisible,
 isIntangible: Boolean(this.intangibleUntil && now < this.intangibleUntil),
 isFleeing: !!this.isFleeing,
 teleported: !!this.teleported,
 shout: (this.latestShout && (now - this.latestShout.time < 3500)) ? this.latestShout.text : null
 };
 }
}
```

// FILE: src/game/GameEngine.js (L587-L730) [tick]
```js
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
```

// FILE: src/game/GameEngine.js (L910-L918) [damagePlayer]
```js
 damagePlayer(player, amount, opts = {}, source = "Inimigo") {
 if (!player) return { damageTaken: 0, absorbed: true, isDead: false };
 const isMagic = Boolean(opts?.isMagic);
 const res = player.takeDamage(amount, isMagic, opts);
 if (res.isDead && !player.deathHandled) {
 this.handlePlayerDeath(player, source);
 }
 return res;
 }
```

