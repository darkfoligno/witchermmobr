## src/game/GameEngine.js (Parte 1)
```js
import crypto from "node:crypto";
import { CombatSystem } from "./CombatSystem.js";
import { ArenaManager } from "./ArenaManager.js";
import { LootSystem } from "./LootSystem.js";
import { MapManager } from "./MapManager.js";
import { Monster } from "./Monster.js";
import { SpatialHash } from "./SpatialHash.js";
import { gameData } from "./GameData.js";
import { PersistenceManager } from "../db/persistence.js";
import { withPlayerLock } from "./playerLock.js";
import { CONFIG } from "../config/config.js";
import { db } from "../db/client.js";
import WitcherItemEffects from "./WitcherItemEffects.js";
import { evaluateSafeFormula } from "../security/formulaParser.js";
import { performance } from "perf_hooks";
export class GameEngine {
 constructor(io) {
 this.io = io;
 this.players = new Map();
 this.playersById = new Map();
 this.monsters = new Map();
 this.parties = new Map();
 this.partyReconnectTimers = new Map();
 this.combat = new CombatSystem(this);
 this.arenaManager = new ArenaManager(this);
 this.loot = new LootSystem(this);
 this.mapManager = new MapManager(this);
 this.tickInterval = null;
 this.autoSaveInterval = null;
 this.marketJobInterval = null;
 this.bossJobInterval = null;
 this.brasiliaSchedulerInterval = null;
 this.lastScheduledMinute = null;
 this.lastTickTime = Date.now();
 this.lastBroadcastTime = 0;
 this.lastSelfStatsTime = 0;
 this.playerHashByMap = new Map();
 this.monsterHashByMap = new Map();
 this.socketAoiState = new Map();
 this.tickSamples = [];
 this.maxTickSamples = 1200;
 this.aoiRadius = 950;
 this.chests = new Map();
 this._chestSeq = 1;
 this.escortSheep = new Map();
 this._lastSheepBroadcast = 0;
 }
 applySoftMonsterSeparation() {
 const minSep = 28;
 const maxPush = 4;
 for (const a of this.monsters.values()) {
 if (!a || a.state === "DEAD" || a.hp <= 0) continue;
 const hash = this.monsterHashByMap.get(a.mapId);
 if (!hash) continue;
 const nearby = hash.queryRadius(a.x, a.y, minSep);
 for (let i = 0; i < nearby.length; i++) {
 const b = nearby[i];
 if (!b || b === a || b.state === "DEAD" || b.hp <= 0) continue;
 if (String(a.instanceId) >= String(b.instanceId)) continue;
 let dx = b.x - a.x;
 let dy = b.y - a.y;
 let dist = Math.hypot(dx, dy);
 if (dist >= minSep) continue;
 let nx;
 let ny;
 if (dist < 0.01) {
 const angle = ((String(a.instanceId).length * 73 + i * 137) % 360) * (Math.PI / 180);
 nx = Math.cos(angle);
 ny = Math.sin(angle);
 dist = 0;
 } else {
 nx = dx / dist;
 ny = dy / dist;
 }
 const push = Math.min(maxPush, (minSep - dist) * 0.35);
 const ax = a.x - nx * push;
 const ay = a.y - ny * push;
 const bx = b.x + nx * push;
 const by = b.y + ny * push;
 if (!this.mapManager?.isPositionBlocked?.(a.mapId, ax, ay) && !this.mapManager?.isInSafeZone?.(a.mapId, ax, ay)) {
 a.x = ax;
 a.y = ay;
 }
 if (!this.mapManager?.isPositionBlocked?.(b.mapId, bx, by) && !this.mapManager?.isInSafeZone?.(b.mapId, bx, by)) {
 b.x = bx;
 b.y = by;
 }
 }
 }
 }
 persistGaunterQuest(player) {
 if (!player) return;
 player.markDirty?.("flags");
 db.execute({
 sql: "UPDATE characters SET flags = ? WHERE id = ?",
 args: [JSON.stringify(player.flags || {}), player.id]
 }).catch(() => {});
 }
 onGaunterMonsterKill(player, monster) {
 const gq = player?.flags?.gaunter_quest;
 if (!gq || gq.completed) return;
 const monId = String(monster.template?.id || monster.code || "");
 let matched = false;
 if (gq.kind === "hunt") {
 matched = monId === gq.monsterId;
 } else if (["no_death", "no_heal", "no_switch"].includes(gq.kind)) {
 matched = String(monster.mapId) === String(gq.mapId);
 }
 if (!matched) return;
 gq.progress = Math.min(Number(gq.targetCount || 1), Number(gq.progress || 0) + 1);
 if (gq.progress >= Number(gq.targetCount || 1)) {
 gq.completed = true;
 this.io?.to(player.socketId).emit("system_event", {
 category: "quest",
 text: `<texto>`
 });
 } else if (gq.progress % 5 === 0 || gq.targetCount <= 12) {
 this.io?.to(player.socketId).emit("system_event", {
 category: "quest",
 text: `⏳ [O'Dimm] ${gq.title}: ${gq.progress}/${gq.targetCount}`
 });
 }
 this.persistGaunterQuest(player);
 }
 onGaunterPlayerDeath(player) {
 const gq = player?.flags?.gaunter_quest;
 if (!gq || gq.completed || gq.kind !== "no_death") return;
 if (Number(gq.progress || 0) > 0) {
 gq.progress = 0;
 this.persistGaunterQuest(player);
 this.io?.to(player.socketId).emit("system_event", {
 category: "system",
 text: `<texto>`
 });
 }
 }
 onGaunterPlayerHeal(player) {
 const gq = player?.flags?.gaunter_quest;
 if (!gq || gq.completed || gq.kind !== "no_heal") return;
 if (Number(gq.progress || 0) > 0) {
 gq.progress = 0;
 this.persistGaunterQuest(player);
 this.io?.to(player.socketId).emit("system_event", {
 category: "system",
 text: `<texto>`
 });
 }
 }
 onGaunterHeroSwitch(player) {
 const gq = player?.flags?.gaunter_quest;
 if (!gq || gq.completed || gq.kind !== "no_switch") return;
 if (Number(gq.progress || 0) > 0) {
 gq.progress = 0;
 this.persistGaunterQuest(player);
 this.io?.to(player.socketId).emit("system_event", {
 category: "system",
 text: `<texto>`
 });
 }
 }
 updateEscortSheep(dt) {
 const now = Date.now();
 const dtSec = Math.max(0.01, Number(dt || 50) / 1000);
 const activeOwners = new Set();
 for (const player of this.players.values()) {
 const gq = player.flags?.gaunter_quest;
 if (!gq || gq.completed || gq.kind !== "escort_sheep") continue;
 if (player.mapId !== gq.mapId) continue;
 activeOwners.add(player.id);
 const inSafe = Boolean(this.mapManager?.isInSafeZone?.(player.mapId, player.x, player.y));
 let sheep = this.escortSheep.get(player.id);
 if (!sheep && !inSafe && !player.isDead) {
 const maxHp = 180 + Number(player.level || 1) * 15;
 sheep = {
 id: `sheep_${player.id}`,
 ownerId: player.id,
 ownerSocketId: player.socketId,
 mapId: player.mapId,
 x: Math.round(player.x + 28),
 y: Math.round(player.y + 12),
 hp: maxHp,
 maxHp,
 elapsedSec: 0,
 paused: false,
 lastSafeWarnAt: 0,
 lastHitAt: 0
 };
 this.escortSheep.set(player.id, sheep);
 this.io?.to(player.socketId).emit("system_event", {
 category: "quest",
 text: "🐑 A Ovelha Amaldiçoada de O'Dimm apareceu! Proteja-a fora da Zona Segura por 60 segundos!"
 });
 }
 if (!sheep) continue;
 sheep.ownerSocketId = player.socketId;
 const dx = player.x - sheep.x;
 const dy = player.y - sheep.y;
 const dist = Math.hypot(dx, dy);
 if (dist > 46) {
 const step = Math.min(dist - 42, 118 * dtSec);
 const nx = sheep.x + (dx / dist) * step;
 const ny = sheep.y + (dy / dist) * step;
 if (!this.mapManager?.isPositionBlocked?.(sheep.mapId, nx, ny)) {
 sheep.x = nx;
 sheep.y = ny;
 }
 }
 if (inSafe) {
 sheep.paused = true;
 if (now - sheep.lastSafeWarnAt >= 5000) {
 sheep.lastSafeWarnAt = now;
 this.io?.to(player.socketId).emit("system_event", {
 category: "system",
 text: "<texto>"
 });
 }
 } else {
 sheep.paused = false;
 sheep.elapsedSec += dtSec;
 gq.progress = Math.min(60, Math.floor(sheep.elapsedSec));
 if (now - sheep.lastHitAt >= 1800) {
 const hash = this.monsterHashByMap.get(sheep.mapId);
 const nearby = hash ? hash.queryRadius(sheep.x, sheep.y, 68) : [];
 const attacker = nearby.find((m) => m && m.state !== "DEAD" && m.hp > 0 && m.behavior !== "passive" && m.behavior !== "fauna");
 if (attacker) {
 sheep.lastHitAt = now;
 const dmg = Math.max(8, Math.round((attacker.attack || 20) * 0.5));
 sheep.hp = Math.max(0, sheep.hp - dmg);
 }
 }
 if (sheep.hp <= 0) {
 this.escortSheep.delete(player.id);
 gq.progress = 0;
 this.persistGaunterQuest(player);
 this.io?.to(sheep.mapId).emit("escort_sheep_removed", { ownerId: player.id, success: false });
 this.io?.to(player.socketId).emit("system_event", {
 category: "system",
 text: "💀 A Ovelha Amaldiçoada morreu! Saia novamente da Zona Segura para invocar outra."
 });
 continue;
 }
 if (sheep.elapsedSec >= 60) {
 this.escortSheep.delete(player.id);
 gq.progress = 60;
 gq.completed = true;
 this.persistGaunterQuest(player);
 this.io?.to(sheep.mapId).emit("escort_sheep_removed", { ownerId: player.id, success: true });
 this.io?.to(player.socketId).emit("system_event", {
 category: "quest",
 text: "<texto>"
 });
 continue;
 }
 }
 }
 for (const [ownerId, sheep] of Array.from(this.escortSheep.entries())) {
 if (!activeOwners.has(ownerId)) {
 this.escortSheep.delete(ownerId);
 this.io?.to(sheep.mapId).emit("escort_sheep_removed", { ownerId, success: false });
 }
 }
 if (this.escortSheep.size > 0 && now - this._lastSheepBroadcast >= 200) {
 this._lastSheepBroadcast = now;
 for (const sheep of this.escortSheep.values()) {
 this.io?.to(sheep.mapId).emit("escort_sheep_update", {
 ownerId: sheep.ownerId,
 mapId: sheep.mapId,
 x: Math.round(sheep.x),
 y: Math.round(sheep.y),
 hp: sheep.hp,
 maxHp: sheep.maxHp,
 elapsedSec: Math.min(60, Math.floor(sheep.elapsedSec)),
 paused: sheep.paused
 });
 }
 }
 }
 getPerformanceStats() {
 const n = this.tickSamples.length;
 if (n === 0) return { avg: 0, p95: 0, p99: 0, max: 0, samples: 0 };
 const sorted = [...this.tickSamples].sort((a, b) => a - b);
 const sum = sorted.reduce((acc, v) => acc + v, 0);
 const p95 = sorted[Math.min(n - 1, Math.floor(n * 0.95))];
 const p99 = sorted[Math.min(n - 1, Math.floor(n * 0.99))];
 return {
 avg: Number((sum / n).toFixed(2)),
 p95: Number(p95.toFixed(2)),
 p99: Number(p99.toFixed(2)),
 max: Number(sorted[n - 1].toFixed(2)),
 samples: n
 };
 }
 _rebuildSpatialHashes() {
 for (const h of this.playerHashByMap.values()) h.clear();
 for (const h of this.monsterHashByMap.values()) h.clear();
 for (const p of this.players.values()) {
 let h = this.playerHashByMap.get(p.mapId);
 if (!h) {
 h = new SpatialHash(160);
 this.playerHashByMap.set(p.mapId, h);
 }
 h.insert(p);
 }
 for (const m of this.monsters.values()) {
 if (m.state === "DEAD") continue;
 let h = this.monsterHashByMap.get(m.mapId);
 if (!h) {
 h = new SpatialHash(160);
 this.monsterHashByMap.set(m.mapId, h);
 }
 h.insert(m);
 }
 }
 async init() {
 await gameData.loadAll();
 await this.mapManager.loadAllMaps();
 await this.loot.init();
 this.combatLogSeconds = 10;
 this.defaultStartMapId = "pomarbranco";
 this.schedulerLastRuns = new Map();
 try {
 const gsRes = await db.execute("SELECT key, value FROM game_settings WHERE key IN ('combat_log_seconds', 'start_map')");
 let configuredStart = null;
 for (const row of gsRes.rows) {
 if (row.key === "combat_log_seconds") {
 const parsed = Number(row.value);
 if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 120) {
 this.combatLogSeconds = parsed;
 }
 } else if (row.key === "start_map") {
 try { configuredStart = JSON.parse(row.value); } catch { configuredStart = String(row.value).replace(/^"|"$/g, ""); }
 }
 }
 if (configuredStart && this.mapManager.getMap(configuredStart)) {
 this.defaultStartMapId = configuredStart;
 } else {
 const defaultMapRes = await db.execute("SELECT id FROM maps WHERE is_default_spawn = 1 LIMIT 1");
 const fallbackId = defaultMapRes.rows[0]?.id || Array.from(this.mapManager.maps.keys())[0] || "pomarbranco";
 this.defaultStartMapId = fallbackId;
 if (configuredStart && configuredStart !== fallbackId) {
 console.warn(`[GameEngine] start_map '${configuredStart}' inválido; corrigido para '${fallbackId}'.`);
 await db.execute({
 sql: "INSERT INTO game_settings (key, value) VALUES ('start_map', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
 args: [JSON.stringify(fallbackId)]
 }).catch(() => {});
 }
 }
 const srRes = await db.execute("SELECT job_key, last_run_at FROM scheduler_runs").catch(() => ({ rows: [] }));
 for (const row of srRes.rows) {
 this.schedulerLastRuns.set(String(row.job_key), String(row.last_run_at));
 }
 } catch (err) {
 console.warn("[GameEngine] Aviso ao carregar game_settings/scheduler_runs:", err.message);
 }
 }
 async _persistSchedulerRun(jobKey, runStamp, meta = null) {
 this.schedulerLastRuns.set(jobKey, runStamp);
 await db.execute({
 sql: `INSERT INTO scheduler_runs (job_key, last_run_at, meta) VALUES (?, ?, ?)
 ON CONFLICT(job_key) DO UPDATE SET last_run_at = excluded.last_run_at, meta = excluded.meta`,
 args: [jobKey, runStamp, meta ? JSON.stringify(meta) : null]
 }).catch(() => {});
 }
 start() {
 console.log(`[GameEngine] Loop autoritativo a ${CONFIG.TICK_RATE} Hz (${CONFIG.TICK_INTERVAL_MS}ms).`);
 this.lastTickTime = Date.now();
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
 this.brasiliaSchedulerInterval = setInterval(() => {
 this.checkBrasiliaScheduledEvents();
 }, 20000);
 this.afkCheckInterval = setInterval(() => {
 this.checkAfkPlayers();
 }, 60000);
 this.spawnTreasureChestsAllMaps();
 this.chestSpawnInterval = setInterval(() => {
 this.spawnTreasureChestsAllMaps();
 }, 1800000);
 }
 stop() {
 if (this.tickInterval) clearInterval(this.tickInterval);
 if (this.autoSaveInterval) clearInterval(this.autoSaveInterval);
 if (this.marketJobInterval) clearInterval(this.marketJobInterval);
 if (this.bossJobInterval) clearInterval(this.bossJobInterval);
 if (this.brasiliaSchedulerInterval) clearInterval(this.brasiliaSchedulerInterval);
 if (this.afkCheckInterval) clearInterval(this.afkCheckInterval);
 if (this.chestSpawnInterval) clearInterval(this.chestSpawnInterval);
 }
 getChestsForMap(mapId) {
 const out = [];
 for (const ch of this.chests.values()) {
 if (ch.mapId === mapId && !ch.opening) {
 out.push({ id: ch.id, mapId: ch.mapId, x: ch.x, y: ch.y });
 }
 }
 return out;
 }
 spawnTreasureChestsAllMaps() {
 if (!this.mapManager?.maps) return 0;
 let totalSpawned = 0;
 const MAX_PER_MAP = 4;
 for (const map of this.mapManager.maps.values()) {
 const mapId = String(map.id || "");
 if (!mapId || mapId === "drakkar" || mapId.toLowerCase().includes("arena")) continue;
 const existing = this.getChestsForMap(mapId);
 const needed = Math.max(0, MAX_PER_MAP - existing.length);
 if (needed === 0) continue;
 const worldW = Math.max(400, Number(map.worldWidth || map.nativeWidth || 1600));
 const worldH = Math.max(400, Number(map.worldHeight || map.nativeHeight || 1200));
 const margin = 96;
 const anchors = [];
 for (const mon of this.monsters.values()) {
 if (mon.mapId === mapId && Number.isFinite(mon.spawnX) && Number.isFinite(mon.spawnY)) {
 anchors.push({ x: mon.spawnX, y: mon.spawnY });
 }
 }
 if (Number.isFinite(map.spawnX) && Number.isFinite(map.spawnY)) {
 anchors.push({ x: map.spawnX, y: map.spawnY });
 }
 const isClearArea = (cx, cy) => {
 if (cx < margin || cy < margin || cx > worldW - margin || cy > worldH - margin) return false;
 for (const ox of [-24, 0, 24]) {
 for (const oy of [-24, 0, 24]) {
 if (this.mapManager.isPositionBlocked?.(mapId, cx + ox, cy + oy)) return false;
 }
 }
 return true;
 };
 for (let i = 0; i < needed; i++) {
 let chosenX = null;
 let chosenY = null;
 for (let attempt = 0; attempt < 60; attempt++) {
 let rx;
 let ry;
 if (anchors.length > 0 && attempt < 45) {
 const anc = anchors[Math.floor(Math.random() * anchors.length)];
 const ang = Math.random() * Math.PI * 2;
 const rad = 55 + Math.random() * 145;
 rx = Math.round(anc.x + Math.cos(ang) * rad);
 ry = Math.round(anc.y + Math.sin(ang) * rad);
 } else {
 rx = Math.round(margin + Math.random() * Math.max(100, worldW - margin * 2));
 ry = Math.round(margin + Math.random() * Math.max(100, worldH - margin * 2));
 }
 if (!isClearArea(rx, ry)) continue;
 if (attempt < 40 && this.mapManager.isInSafeZone?.(mapId, rx, ry)) continue;
 const tooClose = existing.some((c) => Math.hypot(c.x - rx, c.y - ry) < 120);
 if (tooClose) continue;
 chosenX = rx;
 chosenY = ry;
 break;
 }
 if (chosenX === null || chosenY === null) {
 const fallbackAnc = anchors[i % Math.max(1, anchors.length)] || { x: map.spawnX || 400, y: map.spawnY || 400 };
 chosenX = Math.round(fallbackAnc.x);
 chosenY = Math.round(fallbackAnc.y);
 }
 const chestId = `chest_${mapId}_${Date.now()}_${this._chestSeq++}`;
 const chest = { id: chestId, mapId, x: chosenX, y: chosenY, spawnedAt: Date.now(), opening: false };
 this.chests.set(chestId, chest);
 existing.push(chest);
 totalSpawned++;
 this.io?.to(mapId).emit("chest_spawned", { id: chest.id, mapId, x: chest.x, y: chest.y });
 }
 }
 if (totalSpawned > 0) {
 console.log(`<texto>`);
 }
 return totalSpawned;
 }
 async checkAfkPlayers() {
 const now = Date.now();
 const AFK_LIMIT_MS = 15 * 60 * 1000;
 for (const [sid, p] of Array.from(this.players.entries())) {
 if (!p || p.isCombatLogging) continue;
 const lastAct = Number(p.lastActivityAt || now);
 if (now - lastAct >= AFK_LIMIT_MS) {
 try {
 if (p.timers && p.timers.size > 0) {
 for (const t of p.timers) clearTimeout(t);
 p.timers.clear();
 }
 await PersistenceManager.savePlayer(p, { force: true });
 await PersistenceManager.setCharacterOnline(p.id, false);
 } catch (err) {
 console.error("[AFK] Erro ao salvar jogador inativo:", err.message);
 }
 const sock = this.io?.sockets?.sockets?.get(sid);
 if (sock) {
 sock.emit("system_event", { category: "system", text: "Desconectado por inatividade (AFK)." });
 sock.emit("afk_kick", { reason: "Desconectado por inatividade (AFK)." });
 sock.disconnect(true);
 }
 this.removePlayer(sid);
 }
 }
 }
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
 disconnectUser(userId, reason = "Sua sessão foi encerrada pela administração.") {
 if (!userId) return 0;
 let disconnected = 0;
 for (const [socketId, p] of Array.from(this.players.entries())) {
 if (p.userId === userId) {
 const sock = this.io?.sockets?.sockets?.get(socketId);
 if (sock) {
 try {
 sock.emit("auth_error", reason);
 sock.disconnect(true);
 } catch {}
 }
 this.removePlayer(socketId);
 disconnected++;
 }
 }
 if (this.io?.sockets?.sockets) {
 for (const sock of this.io.sockets.sockets.values()) {
 if (sock.data?.userId === userId) {
 try {
 sock.emit("auth_error", reason);
 sock.disconnect(true);
 disconnected++;
 } catch {}
 }
 }
 }
 return disconnected;
 }
 handleMonsterAttack(monster, player, chosenSkill = null) {
 if (player.spawnProtectionUntil && Date.now() < player.spawnProtectionUntil) {
 return;
 }
 if (this.mapManager?.isInSafeZone(player.mapId, player.x, player.y)) {
 return;
 }
 player.lastCombatTime = Date.now();
 if (monster.ccEffects?.has("blind") && Math.random() < 0.55) {
 this.io.to(player.mapId).emit("combat_event", {
 type: "monster_attack",
 monsterId: monster.instanceId,
 monsterName: monster.template.name,
 targetPlayerId: player.id,
 damage: 0,
 absorbed: true,
 missed: true
 });
 return;
 }
 const monLvl = Number(monster.level || monster.template?.level || 1);
 const plyLvl = Number(player.level || 1);
 const lvlDiff = monLvl - plyLvl;
 const lvlMult = Math.max(0.25, Math.min(2.5, 1 + lvlDiff * 0.05));
 const weakenMult = monster.ccEffects?.has("weaken") ? 0.70 : 1.0;
 let baseAtkValue = monster.attack;
 let isMagicAttack = false;
 let hasFormulaDef = false;
 if (chosenSkill) {
 isMagicAttack = /a\.mat|magic|darkness|curse|fire|thunder|ice|earth|poison|absorb/i.test(`${chosenSkill.formula || ""} ${chosenSkill.vfx || ""}`);
 if (chosenSkill.formula) {
 hasFormulaDef = /b\.(def|mdf|defense)/i.test(String(chosenSkill.formula));
 try {
 const calc = evaluateSafeFormula(chosenSkill.formula, monster, player);
 if (Number.isFinite(calc)) baseAtkValue = calc <= 0 ? 1 : calc;
 } catch {}
 }
 if (chosenSkill.status && chosenSkill.status !== "none") {
 player.applyCC?.(chosenSkill.status, 3500);
 }
 }
 const groupAtkMult = typeof monster.getGroupDamageDealtMultiplier === "function"
 ? monster.getGroupDamageDealtMultiplier(player)
 : 1.0;
 let effectiveAtk = Math.max(1, Math.round(baseAtkValue * lvlMult * weakenMult * groupAtkMult));
 const sb = monster.specialBehaviors || {};
 if (sb.magicHitStackAtkPct > 0 && monster.magicHitStacks > 0) {
 effectiveAtk = Math.round(effectiveAtk * (1 + (monster.magicHitStacks * sb.magicHitStackAtkPct) / 100));
 }
 if (sb.waterTerrainDmgMult && sb.waterTerrainDmgMult !== 1) {
 const mData = this.mapManager?.getMap?.(monster.mapId);
 const waterZones = mData?.waterZones || mData?.data?.waterZones || [];
 const isWater = Boolean(waterZones.some?.(z => monster.x >= z.x && monster.x <= z.x + z.w && monster.y >= z.y && monster.y <= z.y + z.h));
 if (isWater) effectiveAtk = Math.round(effectiveAtk * sb.waterTerrainDmgMult);
 }
 if (sb.bleedBonusDmgPct > 0 && player.buffs?.has("bleed")) {
 effectiveAtk = Math.round(effectiveAtk * (1 + sb.bleedBonusDmgPct / 100));
 }
 if (sb.fullHpBonusDmgPct > 0 && player.hp >= player.maxHp) {
 effectiveAtk = Math.round(effectiveAtk * (1 + sb.fullHpBonusDmgPct / 100));
 }
 if (sb.defenseScaling > 0) {
 effectiveAtk += Math.round((player.defense || 0) * sb.defenseScaling);
 }
 if (sb.speedScaling > 0) {
 effectiveAtk += Math.round((player.moveSpeed || 120) * sb.speedScaling);
 }
 if (sb.debuffBonus > 0 && player.hasAnyDebuff?.()) {
 effectiveAtk = Math.round(effectiveAtk * (1 + sb.debuffBonus / 100));
 }
 if (sb.multiTargetDeathDoubleDmg && monster.damageContributors.size > 1 && monster.combatDeathsCount > 0) {
 effectiveAtk = Math.round(effectiveAtk * 2.0);
 }
 if (sb.poisonCombustion && monster.poisonCombustionUntil > Date.now()) {
 effectiveAtk = Math.round(effectiveAtk * (Number(sb.poisonCombustion.mult) || 3));
 }
 if (sb.lowHpDoubleCrit && (monster.hp / Math.max(1, monster.maxHp)) <= 0.40 && Math.random() < 0.35) {
 effectiveAtk = Math.round(effectiveAtk * 1.85);
 }
 const mitigatedAtk = WitcherItemEffects.onTakeDamage(player, monster, effectiveAtk);
 const ignoreDodge = Boolean(sb.ignoreDodge || chosenSkill?.ignoreDodge);
 const res = this.damagePlayer(player, mitigatedAtk, { isMagic: isMagicAttack, ignoreDodge, ignoreArmor: hasFormulaDef }, monster.template?.name || "Inimigo");
 const totalRetaliation = (Number(res.reflectedDamage) || 0) + (Number(res.counterDamage) || 0);
 if (totalRetaliation > 0 && monster.state !== "DEAD") {
 const retRes = monster.takeDamage(totalRetaliation, player, false, "retaliation");
 this.io.to(player.mapId).emit("combat_event", {
 type: "combat_hit",
 targetId: monster.instanceId,
 damage: retRes.damageTaken,
 isCrit: false,
 isDead: retRes.isDead,
 x: monster.x,
 y: monster.y,
 effect: res.counterDamage > 0 ? "parry" : "reflect"
 });
 if (retRes.isDead) {
 this.handleMonsterDeath(monster, player).catch((err) => console.error("[DEATH ERR]", err));
 }
 }
 if (monster.specialBehaviors && monster.specialBehaviors.lifestealPercent > 0 && res.damageTaken > 0) {
 const healAmt = Math.round(res.damageTaken * (monster.specialBehaviors.lifestealPercent / 100));
 if (healAmt > 0) {
 monster.hp = Math.min(monster.maxHp, monster.hp + healAmt);
 }
 }
 this.io.to(player.mapId).emit("combat_event", {
 type: "monster_attack",
 monsterId: monster.instanceId,
 monsterName: chosenSkill ? `${monster.template.name}: ${chosenSkill.name}` : monster.template.name,
 targetPlayerId: player.id,
 damage: res.damageTaken,
 absorbed: res.absorbed,
 vfx: chosenSkill?.vfx || null
 });
 if (res.isDead) {
 monster.targetPlayerId = null;
 monster.damageContributors.clear();
 monster.state = "RETURNING";
 monster.isMoving = true;
 this.handlePlayerDeath(player, monster.template.name, monster);
 }
 }
 damagePlayer(player, amount, opts = {}, source = "Inimigo") {
 if (!player) return { damageTaken: 0, absorbed: true, isDead: false };
 const isMagic = Boolean(opts?.isMagic);
 const res = player.takeDamage(amount, isMagic, opts);
 if (res.isDead && !player.deathHandled) {
 this.handlePlayerDeath(player, source);
 }
 return res;
 }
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
 text: `<texto>`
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
 findFreeSpawnPoint(mapId, baseX, baseY, _excludePlayerId = null) {
 const mm = this.mapManager;
 if (!mm) return { x: Math.round(baseX), y: Math.round(baseY) };
 return mm.findNearestWalkableTile(mapId, baseX, baseY);
 }
 respawnPlayer(player) {
 const map = this.mapManager.getMap(player.mapId);
 const freePos = this.findFreeSpawnPoint(player.mapId, map?.spawnX || 600, map?.spawnY || 620, player.id);
 const spawnX = freePos.x;
 const spawnY = freePos.y;
 player.respawn(spawnX, spawnY);
 this.io.to(player.socketId).emit("player_respawned", {
 ...player.toSnapshot(),
 spawnProtectionUntil: player.spawnProtectionUntil,
 protectionSeconds: 2
 });
 this.io.to(player.socketId).emit("self_stats", player.toSelfStats());
 this.io.to(player.mapId).emit("player_respawned_world", {
 playerId: player.id,
 x: player.x,
 y: player.y,
 spawnProtectionUntil: player.spawnProtectionUntil
 });
 PersistenceManager.savePlayer(player);
 console.log(`<texto>`);
 this.arenaManager?.onPlayerRespawnInArena(player);
 }
 spawnNecromancyPet(player) {
 if (!player) return null;
 for (const [mid, m] of this.monsters.entries()) {
 if (m && m.isAllyPet && m.ownerPlayerId === player.id) {
 this.monsters.delete(mid);
 }
 }
 const maxLvl = Math.max(2, Number(player.level || 1));
 const pool = Array.from(gameData.monsters?.values?.() || []).filter(
 (t) => t && !t.is_boss && Number(t.level || 1) < maxLvl && Number(t.attack_power || 0) > 0
 );
 const tpl = pool.length > 0
 ? pool[Math.floor(Math.random() * pool.length)]
 : (gameData.monsters?.get("lobo") || { id: "lobo", code: "lobo", name: "Lobo Selvagem", level: 2, max_hp: 260, attack_power: 28, defense: 8, move_speed: 115, sprite_key: "lobo", scale: 0.25 });
 const petId = `pet_necro_${player.id}_${Date.now()}`;
 const petTemplate = {
 ...tpl,
 name: `💀 ${tpl.name} (${player.name})`,
 is_boss: 0
 };
 const pet = new Monster(
 petId,
 tpl.id || tpl.code || "lobo",
 Math.round(player.x - 36),
 Math.round(player.y + 18),
 player.mapId,
 petTemplate,
 this.mapManager
 );
 pet.gameEngine = this;
 pet.isAllyPet = true;
 pet.ownerPlayerId = player.id;
 pet.isTemporarySummon = true;
 pet.summonExpiresAt = Date.now() + 360000;
 pet.moveSpeed = Math.max(Number(pet.moveSpeed || 100), Number(player.moveSpeed || 125));
 this.monsters.set(petId, pet);
 return pet;
 }
```
